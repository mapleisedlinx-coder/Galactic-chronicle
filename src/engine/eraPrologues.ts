import eraProloguesData from '../data/era_prologues.json';
import { spendActionPoint } from './actionPoints';
import { makeUniqueChronicleId } from './chronicleIds';
import { clamp, formatGalacticYear } from './enginePrimitives';
import { recordNpcMemory } from './npcMemory';
import type {
  CharacterState,
  EraPrologueCareerLens,
  EraPrologueDecisionRecord,
  GameCatalog,
  NpcMemoryKind,
} from './types';

export interface EraPrologueChoiceDef {
  id: string;
  label: string;
  careerLabels?: Partial<Record<EraPrologueCareerLens, string>>;
  detail: string;
  costCredits?: number;
  immediate: {
    credits?: number;
    morale?: number;
    intellect?: number;
    combat?: number;
    charisma?: number;
    factionRep?: number;
    promotionMerit?: number;
    heat?: number;
    forceAlignment?: number;
  };
  carryover: {
    headline: string;
    body: string;
    credits: number;
    morale: number;
    factionRep: number;
    promotionMerit: number;
    heat: number;
    npcMemory?: {
      npcId: string;
      npcName: string;
      role: string;
      kind: NpcMemoryKind;
      summary: string;
    };
  };
}

export interface EraPrologueDef {
  id: string;
  year: number;
  windowYears: number[];
  eraIds: string[];
  nextEraLabel: string;
  title: string;
  kicker: string;
  summary: string;
  careerBriefings: Record<EraPrologueCareerLens, string>;
  choices: EraPrologueChoiceDef[];
}

export interface ActiveEraPrologueView {
  prologue: EraPrologueDef;
  careerLens: EraPrologueCareerLens;
  careerLensLabel: string;
  tailoredBriefing: string;
  choices: Array<
    EraPrologueChoiceDef & {
      displayLabel: string;
      canAfford: boolean;
    }
  >;
}

const CAREER_LENS_LABELS: Record<EraPrologueCareerLens, string> = {
  jedi_force: 'Force & Jedi Lens',
  senator_diplomat: 'Senate & Diplomatic Lens',
  military_officer: 'Command & Fleet Lens',
  courier_spacer: 'Courier & Pilot Lens',
  underworld_intel: 'Underworld & Intel Lens',
  civilian: 'Citizen & Household Lens',
};

export function resolveEraPrologueCareerLens(
  state: CharacterState,
  catalog?: GameCatalog
): EraPrologueCareerLens {
  const job = state.currentJobId
    ? catalog?.jobs?.find((j) => j.id === state.currentJobId)
    : undefined;
  const title = (job?.title ?? '').toLowerCase();
  const faction = (state.factionId ?? '').toLowerCase();

  if (
    faction === 'jedi_order' ||
    faction === 'sith_empire' ||
    faction === 'new_jedi_order' ||
    /jedi|padawan|knight|master|sith|inquisitor|acolyte/.test(title) ||
    (state.forceSensitive && state.forceLevel >= 35)
  ) {
    return 'jedi_force';
  }
  if (
    /senat|chancellor|governor|moff|ambassador|diplomat|minister|consul|delegate|aide|archivist|clerk/.test(
      title
    )
  ) {
    return 'senator_diplomat';
  }
  if (
    /admiral|general|commander|captain|colonel|major|lieutenant|trooper|soldier|marine|guard|marshal|officer|commando|cadet|fleet/.test(
      title
    )
  ) {
    return 'military_officer';
  }
  if (
    /courier|pilot|freighter|navigator|spacer|captain|trader|smuggler|hauler|mechanic|dock|ship/.test(
      title
    ) ||
    (state.ownedStarshipIds?.length ?? 0) > 0
  ) {
    return 'courier_spacer';
  }
  if (
    faction === 'hutt_cartel' ||
    faction === 'crimson_dawn' ||
    faction === 'black_sun' ||
    faction === 'pyke_syndicate' ||
    faction === 'bounty_hunters_guild' ||
    /bounty|slicer|spy|agent|assassin|enforcer|syndicate|broker|scoundrel/.test(title)
  ) {
    return 'underworld_intel';
  }
  return 'civilian';
}

export function getAllEraPrologues(): EraPrologueDef[] {
  return (eraProloguesData.prologues ?? []) as EraPrologueDef[];
}

/**
 * Returns the active, unresolved Era Prologue for the character's current turning-point year
 * (Order 66 in 19 BBY, Endor in 4 ABY, Yuuzhan Vong in 25 ABY, Starkiller in 34 ABY).
 */
export function getActiveEraPrologue(
  state: CharacterState,
  catalog?: GameCatalog
): ActiveEraPrologueView | null {
  if (!state.alive || state.prison || state.age < 14) return null;
  const resolvedMap = state.eraPrologueDecisions ?? {};

  const match = getAllEraPrologues().find((p) => {
    if (resolvedMap[p.id]) return false;
    const inYear = p.year === state.currentYear || p.windowYears.includes(state.currentYear);
    return inYear;
  });

  if (!match) return null;

  const careerLens = resolveEraPrologueCareerLens(state, catalog);
  const tailoredBriefing =
    match.careerBriefings[careerLens] ?? match.careerBriefings.civilian ?? match.summary;

  return {
    prologue: match,
    careerLens,
    careerLensLabel: CAREER_LENS_LABELS[careerLens],
    tailoredBriefing,
    choices: match.choices.map((ch) => ({
      ...ch,
      displayLabel: ch.careerLabels?.[careerLens] ?? ch.label,
      canAfford: state.credits >= (ch.costCredits ?? 0),
    })),
  };
}

export function getPendingEraPrologueCarryovers(
  state: CharacterState
): EraPrologueDecisionRecord[] {
  const decisions = state.eraPrologueDecisions ?? {};
  return Object.values(decisions).filter((d) => Boolean(d) && !d.carryoverApplied);
}

/**
 * Resolves an Era Prologue choice, applies immediate consequences, records a persistent
 * opening-year carryover, and marks any legacy fieldNotes turningPoint as handled to avoid duplicates.
 */
export function resolveEraPrologueChoice(
  state: CharacterState,
  prologueId: string,
  choiceId: string,
  catalog?: GameCatalog
): { state: CharacterState; success: boolean; message: string } {
  const active = getActiveEraPrologue(state, catalog);
  if (!active || active.prologue.id !== prologueId) {
    return { state, success: false, message: 'No matching Era Prologue is active right now.' };
  }
  if (state.actionsRemaining <= 0 && !state.sandboxRules?.unlimitedActions) {
    return { state, success: false, message: 'Requires 1 annual action to act on this turning point.' };
  }
  const choice = active.choices.find((c) => c.id === choiceId);
  if (!choice) {
    return { state, success: false, message: 'Invalid Era Prologue choice.' };
  }
  const cost = choice.costCredits ?? 0;
  if (cost > 0 && state.credits < cost) {
    return { state, success: false, message: `Requires ${cost.toLocaleString()} cr.` };
  }

  const imm = choice.immediate;
  const nextCredits = Math.max(0, state.credits - cost + (imm.credits ?? 0));
  const nextStats = {
    ...state.stats,
    morale: clamp((state.stats?.morale ?? 50) + (imm.morale ?? 0), 0, 100),
    intellect: clamp((state.stats?.intellect ?? 50) + (imm.intellect ?? 0), 0, 100),
    combat: clamp((state.stats?.combat ?? 50) + (imm.combat ?? 0), 0, 100),
    charisma: clamp((state.stats?.charisma ?? 50) + (imm.charisma ?? 0), 0, 100),
  };
  const nextFactionRep = {
    ...(state.factionRep ?? {}),
    [state.factionId]: clamp(
      (state.factionRep?.[state.factionId] ?? 0) + (imm.factionRep ?? 0),
      -100,
      100
    ),
  };
  const apSpend = spendActionPoint(state, `era_prologue:${prologueId}`);
  if (!apSpend.allowed) {
    return { state, success: false, message: apSpend.message };
  }
  const nextActions = apSpend.state.actionsRemaining;

  const carryoverYear = state.currentYear + 1;
  const record: EraPrologueDecisionRecord = {
    prologueId: active.prologue.id,
    title: active.prologue.title,
    resolvedYear: state.currentYear,
    carryoverYear,
    carryoverApplied: false,
    careerLens: active.careerLens,
    choiceId: choice.id,
    choiceLabel: choice.displayLabel,
    carryoverHeadline: choice.carryover.headline,
    carryoverBody: choice.carryover.body,
    carryoverCredits: choice.carryover.credits,
    carryoverRep: choice.carryover.factionRep,
    carryoverMorale: choice.carryover.morale,
    carryoverMerit: choice.carryover.promotionMerit,
    carryoverHeat: choice.carryover.heat,
    npcMemory: choice.carryover.npcMemory,
  };

  const chronicle = Array.isArray(state.chronicle) ? state.chronicle : [];
  const msg = `${active.prologue.title}: ${choice.displayLabel}. Its consequences will carry into ${formatGalacticYear(carryoverYear)}.`;

  return {
    success: true,
    message: msg,
    state: {
      ...apSpend.state,
      credits: nextCredits,
      peakCredits: Math.max(state.peakCredits ?? 0, nextCredits),
      actionsRemaining: nextActions,
      galactic_heat: clamp((state.galactic_heat ?? 0) + (imm.heat ?? 0), 0, 100),
      promotionMerit: clamp((state.promotionMerit ?? 0) + (imm.promotionMerit ?? 0), 0, 100),
      forceAlignment: clamp((state.forceAlignment ?? 0) + (imm.forceAlignment ?? 0), -100, 100),
      stats: nextStats,
      factionRep: nextFactionRep,
      eraPrologueDecisions: {
        ...(state.eraPrologueDecisions ?? {}),
        [active.prologue.id]: record,
      },
      chronicle: [
        {
          id: makeUniqueChronicleId('era_prologue', state.currentYear, chronicle, state.age),
          year: state.currentYear,
          age: state.age,
          type: 'milestone' as const,
          title: `${active.prologue.title} · ${active.careerLensLabel}`,
          body: `${choice.displayLabel}. ${choice.detail} Carryover queued for ${formatGalacticYear(carryoverYear)}.`,
        },
        ...chronicle,
      ].slice(0, 140),
    },
  };
}

/**
 * Fires any queued Era Prologue opening-year carryover exactly once when the timeline reaches
 * `carryoverYear` (preserving idempotency across reloads, fast-forwards, and era transitions).
 */
export function applyEraPrologueCarryoversOnAgeUp(
  state: CharacterState,
  nextYear: number
): CharacterState {
  if (!state.alive) return state;
  const decisions = state.eraPrologueDecisions;
  if (!decisions) return state;

  const due = Object.values(decisions).filter(
    (d) => Boolean(d) && !d.carryoverApplied && nextYear >= d.carryoverYear
  );
  if (due.length === 0) return state;

  let nextState: CharacterState = {
    ...state,
    eraPrologueDecisions: { ...decisions },
  };

  for (const rec of due) {
    const updatedCredits = Math.max(0, nextState.credits + (rec.carryoverCredits ?? 0));
    const updatedFactionRep = {
      ...(nextState.factionRep ?? {}),
      [nextState.factionId]: clamp(
        (nextState.factionRep?.[nextState.factionId] ?? 0) + (rec.carryoverRep ?? 0),
        -100,
        100
      ),
    };
    const chronicle = Array.isArray(nextState.chronicle) ? nextState.chronicle : [];

    nextState = {
      ...nextState,
      credits: updatedCredits,
      peakCredits: Math.max(nextState.peakCredits ?? 0, updatedCredits),
      galactic_heat: clamp((nextState.galactic_heat ?? 0) + (rec.carryoverHeat ?? 0), 0, 100),
      promotionMerit: clamp((nextState.promotionMerit ?? 0) + (rec.carryoverMerit ?? 0), 0, 100),
      stats: {
        ...nextState.stats,
        morale: clamp((nextState.stats?.morale ?? 50) + (rec.carryoverMorale ?? 0), 0, 100),
      },
      factionRep: updatedFactionRep,
      eraPrologueDecisions: {
        ...nextState.eraPrologueDecisions,
        [rec.prologueId]: {
          ...rec,
          carryoverApplied: true,
        },
      },
      chronicle: [
        {
          id: makeUniqueChronicleId('prologue_carry', nextYear, chronicle, nextState.age),
          year: nextYear,
          age: nextState.age,
          type: 'milestone' as const,
          title: rec.carryoverHeadline,
          body: `${rec.carryoverBody} (${rec.carryoverCredits ? `+${rec.carryoverCredits.toLocaleString()} cr · ` : ''}${rec.carryoverRep >= 0 ? `+${rec.carryoverRep}` : rec.carryoverRep} Rep)`,
        },
        ...chronicle,
      ].slice(0, 140),
    };

    if (rec.npcMemory) {
      nextState = recordNpcMemory(nextState, {
        id: rec.npcMemory.npcId,
        npcName: rec.npcMemory.npcName,
        role: rec.npcMemory.role,
        factionId: nextState.factionId,
        planetId: nextState.currentPlanetId,
        kind: rec.npcMemory.kind,
        intensity: 74,
        originAge: nextState.age,
        originYear: nextYear,
        summary: rec.npcMemory.summary,
        minWaitYears: 4,
      });
    }
  }

  return nextState;
}
