import type { RngFn } from './enginePrimitives';
import expansionCatalog from '../data/expansion_packs.json';
import { spendActionPoint } from './actionPoints';
import { makeUniqueChronicleId } from './chronicleIds';
import { clamp, formatGalacticYear } from './enginePrimitives';
import { resolvePlanetFactionController } from './galacticCrises';
import type {
  ActiveSenateCoalitionMeasure,
  CharacterState,
  GameCatalog,
  PlanetData,
  SenateCoalitionMeasureId,
} from './types';

export interface SenateCoalitionMeasureCatalogItem {
  id: SenateCoalitionMeasureId;
  title: string;
  summary: string;
  durationYears: number;
  baseVotePct: number;
  confidenceRiskPct: number;
  creditCost: number;
  effects: ActiveSenateCoalitionMeasure['effects'];
}

export interface SenateCoalitionMeasurePreview extends SenateCoalitionMeasureCatalogItem {
  projectedVotePct: number;
  projectedExpiresYear: number;
  activeRecord: ActiveSenateCoalitionMeasure | null;
  canPropose: boolean;
  lockReason?: string;
}

export interface AggregateCoalitionEffects {
  militaryReadinessBonus: number;
  tariffModifierPct: number;
  crisisEscalationRelief: number;
  heatSuppression: number;
  activeCount: number;
}

export function getActiveSenateCoalitionMeasures(
  state: CharacterState
): ActiveSenateCoalitionMeasure[] {
  return (state.senateCoalitionMeasures ?? []).filter((m) => m.expiresYear > state.currentYear);
}

export function aggregateSenateCoalitionEffects(state: CharacterState): AggregateCoalitionEffects {
  const active = getActiveSenateCoalitionMeasures(state);
  return active.reduce<AggregateCoalitionEffects>(
    (acc, m) => ({
      militaryReadinessBonus: acc.militaryReadinessBonus + m.effects.militaryReadinessBonus,
      tariffModifierPct: clamp(acc.tariffModifierPct + m.effects.tariffModifierPct, -50, 35),
      crisisEscalationRelief: acc.crisisEscalationRelief + m.effects.crisisEscalationRelief,
      heatSuppression: acc.heatSuppression + m.effects.heatSuppression,
      activeCount: acc.activeCount + 1,
    }),
    {
      militaryReadinessBonus: 0,
      tariffModifierPct: 0,
      crisisEscalationRelief: 0,
      heatSuppression: 0,
      activeCount: 0,
    }
  );
}

export function getSenateCoalitionMeasurePreviews(
  state: CharacterState,
  _catalog?: GameCatalog
): SenateCoalitionMeasurePreview[] {
  const active = getActiveSenateCoalitionMeasures(state);
  const rep = state.factionRep?.[state.factionId] ?? 0;
  const pactVotes = state.activeMarriagePact?.votesBonus ?? 0;
  const crisisPressure = (state.galacticState?.activeCrises ?? []).length * 4;

  return (expansionCatalog.senateCoalitionMeasures as SenateCoalitionMeasureCatalogItem[]).map(
    (item) => {
      const existing = active.find((a) => a.measureId === item.id) ?? null;
      const projectedVotePct = clamp(
        item.baseVotePct +
          Math.round(((state.stats?.charisma ?? 50) - 50) * 0.25) +
          Math.round(rep * 0.14) +
          Math.round(pactVotes * 0.5) +
          (item.id === 'emergency_conscription' || item.id === 'ceasefire_indemnity'
            ? crisisPressure
            : 0),
        18,
        94
      );

      let lockReason: string | undefined;
      if (!state.alive || state.prison) {
        lockReason = 'Unavailable while deceased or imprisoned.';
      } else if (existing) {
        lockReason = `Active until ${formatGalacticYear(existing.expiresYear)}.`;
      } else if (state.actionsRemaining <= 0 && !state.sandboxRules?.unlimitedActions) {
        lockReason = 'Requires 1 annual action.';
      } else if (state.credits < item.creditCost) {
        lockReason = `Requires ${item.creditCost.toLocaleString()} cr coalition sponsorship.`;
      }

      return {
        ...item,
        projectedVotePct,
        projectedExpiresYear: state.currentYear + item.durationYears,
        activeRecord: existing,
        canPropose: !lockReason,
        lockReason,
      };
    }
  );
}

export function proposeSenateCoalitionMeasure(
  state: CharacterState,
  measureId: SenateCoalitionMeasureId,
  catalog: GameCatalog,
  rng: RngFn = Math.random
): {
  state: CharacterState;
  success: boolean;
  passed: boolean;
  confidenceVoteTriggered: boolean;
  message: string;
} {
  const preview = getSenateCoalitionMeasurePreviews(state, catalog).find((m) => m.id === measureId);
  if (!preview) {
    return {
      state,
      success: false,
      passed: false,
      confidenceVoteTriggered: false,
      message: 'Coalition measure not found.',
    };
  }
  if (!preview.canPropose) {
    return {
      state,
      success: false,
      passed: false,
      confidenceVoteTriggered: false,
      message: preview.lockReason ?? 'Cannot sponsor this coalition measure right now.',
    };
  }

  const apSpend = spendActionPoint(state, `senate_coalition:${measureId}`);
  if (!apSpend.allowed) {
    return {
      state,
      success: false,
      passed: false,
      confidenceVoteTriggered: false,
      message: apSpend.message,
    };
  }
  const spentState = apSpend.state;
  const nextActions = spentState.actionsRemaining;
  const voteRoll = rng() * 100;
  const passed = voteRoll < preview.projectedVotePct;
  const confidenceVoteTriggered = rng() * 100 < preview.confidenceRiskPct;

  let nextGalacticState = state.galacticState;
  if (passed && preview.effects.crisisEscalationRelief > 0 && nextGalacticState?.activeCrises?.length) {
    nextGalacticState = {
      ...nextGalacticState,
      activeCrises: nextGalacticState.activeCrises.map((c) => ({
        ...c,
        escalation: clamp(c.escalation - preview.effects.crisisEscalationRelief, 0, 100),
      })),
    };
  }

  const repDelta = (passed ? 6 : -3) + (confidenceVoteTriggered ? -8 : 0);
  const nextFactionRep = {
    ...(state.factionRep ?? {}),
    [state.factionId]: clamp((state.factionRep?.[state.factionId] ?? 0) + repDelta, -100, 100),
  };

  const activeList = getActiveSenateCoalitionMeasures(state);
  const nextMeasures: ActiveSenateCoalitionMeasure[] = passed
    ? [
        ...activeList.filter((m) => m.measureId !== preview.id),
        {
          measureId: preview.id,
          title: preview.title,
          enactedYear: state.currentYear,
          expiresYear: preview.projectedExpiresYear,
          votePct: preview.projectedVotePct,
          confidenceRiskPct: preview.confidenceRiskPct,
          confidenceVoteTriggered,
          effects: preview.effects,
        },
      ]
    : activeList;

  const heatShift = passed ? -preview.effects.heatSuppression : 0;
  const moraleShift = (passed ? preview.effects.moraleDelta : -3) + (confidenceVoteTriggered ? -4 : 0);

  const outcomeLine = passed
    ? `${preview.title} PASSED (${preview.projectedVotePct}% coalition support, active for ${preview.durationYears} yrs).`
    : `${preview.title} FAILED on the floor (${preview.projectedVotePct}% projected support).`;
  const confidenceLine = confidenceVoteTriggered
    ? ' Opposition blocs triggered a formal Confidence Vote (-8 Faction Rep).'
    : '';
  const msg = `${outcomeLine}${confidenceLine}`;

  return {
    success: true,
    passed,
    confidenceVoteTriggered,
    message: msg,
    state: {
      ...spentState,
      credits: state.credits - preview.creditCost,
      actionsRemaining: nextActions,
      galactic_heat: clamp((state.galactic_heat ?? 0) + heatShift, 0, 100),
      stats: {
        ...state.stats,
        morale: clamp(state.stats.morale + moraleShift, 0, 100),
      },
      factionRep: nextFactionRep,
      galacticState: nextGalacticState,
      senateCoalitionMeasures: nextMeasures,
      chronicle: [
        {
          id: makeUniqueChronicleId('senate_coalition', state.currentYear, state.chronicle ?? [], state.age),
          year: state.currentYear,
          age: state.age,
          type: 'faction' as const,
          title: passed ? `Coalition Law: ${preview.title}` : `Coalition Defeat: ${preview.title}`,
          body: msg,
        },
        ...(state.chronicle ?? []),
      ].slice(0, 140),
    },
  };
}

export function tickSenateCoalitionMeasuresOnAgeUp(
  state: CharacterState,
  nextYear: number
): CharacterState {
  const active = state.senateCoalitionMeasures ?? [];
  if (active.length === 0) return state;
  const stillActive = active.filter((m) => m.expiresYear > nextYear);
  if (stillActive.length === active.length) return state;
  return {
    ...state,
    senateCoalitionMeasures: stillActive,
  };
}

// ============================================================================
// 2. CONSISTENT BORDER AUTHORITY QUOTE (TRAVEL, CUSTOMS & CAREERS)
// ============================================================================

export interface BorderAuthorityQuote {
  planetId: string;
  planetName: string;
  controllerFactionId: string;
  controllerName: string;
  stance: 'allied' | 'neutral' | 'hostile';
  tariffPct: number;
  inspectionRiskPct: number;
  customsNote: string;
}

/**
 * Single consistent border-control quote using `resolvePlanetFactionController`,
 * active Senate Coalition Tariff Freeze, and character heat/reputation.
 */
export function getBorderAuthorityQuote(
  state: CharacterState,
  planet: PlanetData,
  catalog: GameCatalog
): BorderAuthorityQuote {
  const overrides = state.sandboxRules?.history==='fixed'?{}:state.galacticState?.planetControlOverrides ?? {};
  const controllerFactionId = resolvePlanetFactionController(
    planet,
    state.eraId,
    overrides,
    state.sandboxRules?.history==='fixed'?undefined:state.galacticState?.activeAlternateEra?.rulingFactionId
  );
  const controller = catalog.factions.find((f) => f.id === controllerFactionId);
  const controllerName = controller?.name ?? controllerFactionId.replaceAll('_', ' ');
  const playerRep = state.factionRep?.[controllerFactionId] ?? 0;
  const isSameFaction = state.factionId === controllerFactionId;
  const isRival = controller?.rivals?.includes(state.factionId) ?? false;

  const stance: BorderAuthorityQuote['stance'] =
    isSameFaction || playerRep >= 25
      ? 'allied'
      : isRival || playerRep <= -25
        ? 'hostile'
        : 'neutral';

  const coalition = aggregateSenateCoalitionEffects(state);
  const baseTariff = stance === 'allied' ? 4 : stance === 'hostile' ? 28 : 12;
  const tariffPct = clamp(
    Math.round(baseTariff * (1 + coalition.tariffModifierPct / 100)),
    0,
    45
  );

  const baseInspection =
    (stance === 'hostile' ? 42 : stance === 'neutral' ? 18 : 6) +
    Math.round((state.galactic_heat ?? 0) * 0.35) -
    Math.round(coalition.heatSuppression * 0.4);
  const inspectionRiskPct = clamp(baseInspection, 2, 95);

  const customsNote =
    coalition.tariffModifierPct < 0
      ? `Senate Tariff Freeze active (${coalition.tariffModifierPct}% port fees). Authority: ${controllerName}.`
      : stance === 'hostile'
        ? `Hostile checkpoint under ${controllerName} — elevated inspections & surcharges.`
        : `Port cleared under ${controllerName} customs authority.`;

  return {
    planetId: planet.id,
    planetName: planet.name,
    controllerFactionId,
    controllerName,
    stance,
    tariffPct,
    inspectionRiskPct,
    customsNote,
  };
}
