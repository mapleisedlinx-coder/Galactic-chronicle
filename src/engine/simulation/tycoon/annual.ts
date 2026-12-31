import {usablePropertyRecords} from '../../propertyIntegrity';
import { clampInteger as clamp } from '../../limits';
import type { RngFn } from '../../enginePrimitives';
import type { CharacterState, EventChoice, EventData } from '../../types';
import { SUBSIDIARY_TARGETS } from './catalog';
import { ensureTycoonEmpireState, getTycoonAnnualEconomy } from './valuation';

export function tickTycoonEmpireYear(state: CharacterState): CharacterState {
  if (!state.alive || state.prison) return state;
  if (!state.tycoonEmpire) return state;
  const emp = ensureTycoonEmpireState(state);
  const econ = getTycoonAnnualEconomy(state);
  if (econ.annualCloutYield <= 0 && econ.annualMoraleBonus <= 0) return state;

  return {
    ...state,
    stats: {
      ...state.stats,
      morale: clamp(state.stats.morale + econ.annualMoraleBonus, 0, 100),
    },
    tycoonEmpire: {
      ...emp,
      houseClout: emp.houseClout + econ.annualCloutYield,
    },
  };
}

export function inheritTycoonEmpireForHeir(
  parent: CharacterState,
  heir: CharacterState,
  authorized = true
): CharacterState {
  if (!parent.tycoonEmpire) return heir;
  const p = ensureTycoonEmpireState(parent);
  const inheritedSeatId =
    p.ancestralSeatPropertyId &&
    usablePropertyRecords(heir).some((prop) => prop.id === p.ancestralSeatPropertyId)
      ? p.ancestralSeatPropertyId
      : null;

  // A real inherited seat may carry its family name and status without
  // copying income-producing subsidiaries or public equity to another heir.
  if (!authorized && !inheritedSeatId) return heir;
  return {
    ...heir,
    tycoonEmpire: {
      ...p,
      ...(!authorized ? {acquiredSubsidiaryIds:[],enactedCharterIds:[],alliedHouseIds:[],ipoPublic:false,ipoYear:undefined,ipoValuation:undefined,totalAcquisitions:0,backedCandidatesCount:0,lastCandidateBackedYear:undefined,lastGalaYear:undefined}:{}),
      ancestralSeatPropertyId: inheritedSeatId,
      ancestralSeatTier: inheritedSeatId ? p.ancestralSeatTier : 0,
      houseClout: Math.round(p.houseClout * 0.65),
      // An heir may not repeat an annual house decision in the same year.
      lastNpcAutonomyYear: undefined,
      lastBetrayalYear: undefined,
    },
  };
}

function makeTycoonChoice(
  id: string,
  label: string,
  text: string,
  opts: {
    credits_delta?: number;
    stat_changes?: Partial<{ health: number; morale: number; intellect: number; combat: number; charisma: number }>;
    reputation_delta?: Record<string, number>;
    risk_hint?: string;
  } = {}
): EventChoice {
  return {
    id,
    label,
    risk_hint: opts.risk_hint,
    success_outcome: {
      text,
      credits_delta: opts.credits_delta ?? 0,
      stat_changes: opts.stat_changes ?? {},
      reputation_delta: opts.reputation_delta ?? {},
      death_chance: 0,
    },
  };
}

/**
 * Generates an interactive rival magnate proxy-raid event when the player owns subsidiaries or ran an IPO.
 */
export function evaluateTycoonRivalEvent(
  state: CharacterState,
  rng: RngFn
): EventData | null {
  if (!state.alive || state.prison || state.age < 18 || !state.tycoonEmpire) return null;
  const emp = ensureTycoonEmpireState(state);
  if (emp.acquiredSubsidiaryIds.length === 0) return null;
  if (emp.lastBetrayalYear && state.currentYear - emp.lastBetrayalYear < 6) return null;
  if (rng() > 0.16) return null;

  const targetSub =
    SUBSIDIARY_TARGETS.find((s) => s.id === emp.acquiredSubsidiaryIds[emp.acquiredSubsidiaryIds.length - 1]) ??
    SUBSIDIARY_TARGETS[0];
  const defenseCost = Math.min(Math.round(targetSub.annualDividend * 1.1), Math.max(2000, Math.round(state.credits * 0.15)));
  const counterGain = Math.round(targetSub.annualDividend * 1.8);

  return {
    id: `tycoon_proxy_raid_${state.currentYear}`,
    title: `Hostile Proxy Raid on ${targetSub.name}`,
    category: 'career',
    min_age: 18,
    max_age: 150,
    force_sensitive_only: false,
    weight: 9,
    prompt: `A rival Muunilinst syndicate quietly bought 19% of voting shares tied to ${targetSub.name} and called an emergency board vote to oust your directors before dawn.`,
    choices: [
      makeTycoonChoice(
        'tycoon_raid_counter',
        `Launch Counter-Buyback (-${defenseCost.toLocaleString()} cr)`,
        `You corner the short-sellers at market open—forcing them to cover at a steep loss and netting +${counterGain.toLocaleString()} cr in profit!`,
        {
          credits_delta: counterGain - defenseCost,
          stat_changes: { intellect: 4, morale: 10 },
          reputation_delta: { [state.factionId]: 6 },
          risk_hint: 'Squeeze rivals for profit',
        }
      ),
      makeTycoonChoice(
        'tycoon_raid_senate',
        'Invoke Senate Antitrust Inquiry',
        `Your political allies freeze the hostile proxy ballots overnight, leaving your board untouched and warning off rivals.`,
        {
          stat_changes: { charisma: 4, morale: 6 },
          reputation_delta: { [state.factionId]: 8 },
          risk_hint: 'Zero credit cost · builds standing',
        }
      ),
      makeTycoonChoice(
        'tycoon_raid_settle',
        `Negotiate Quiet Standstill (+${Math.round(targetSub.annualDividend * 0.5).toLocaleString()} cr)`,
        `You grant them a non-voting supply slice in exchange for a 5-year standstill fee.`,
        {
          credits_delta: Math.round(targetSub.annualDividend * 0.5),
          stat_changes: { morale: 3 },
        }
      ),
    ],
  };
}
