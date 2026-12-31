import {simulationIdentityKey} from '../replay/model';
import { AGE_GATES } from '../ageAndRoleGates';
import { prependChronicle } from '../chronicle/entries';
import { getCurrentPlanet, getEraById, getFactionById, getJobById } from '../catalogIndex';
import { clamp, makeLogId } from '../enginePrimitives';
import { getTierAuthorityProfile } from '../governance/authority';
import { ensureGalacticTimelineState } from '../governance/timeline';
import type { CareerAuthorityTrack, CharacterState, ChronicleEntry, GameCatalog } from '../types';
import {
  SOVEREIGN_AGENDA_MIN_TIER,
  getSovereignStabilityBand,
  ensureSovereignAgendaState,
} from './stability';
import type {
  SovereignAgendaHistoryEntry,
  SovereignAgendaState,
  SovereignAgendaChoice,
  YearlySovereignAgendaSnapshot,
} from './stability';
import { EMERGENCY_AGENDAS, TRACK_AGENDAS } from './templates';
import type { AgendaTemplate } from './templates';

function deterministicHash(seed: string): number {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i += 1) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

function getTierScaleFactor(effectiveTier: number): number {
  if (effectiveTier >= 18) return 2.2;
  if (effectiveTier >= 15) return 1.65;
  if (effectiveTier >= 14) return 1.3;
  return 1;
}

function formatChoicePreviews(choice: {
  creditDelta: number;
  stabilityDelta: number;
  hegemonyDelta: number;
  repDelta: number;
  heatDelta: number;
  moraleDelta: number;
}): string[] {
  const parts: string[] = [];
  if (choice.stabilityDelta !== 0) {
    parts.push(`${choice.stabilityDelta > 0 ? '+' : ''}${choice.stabilityDelta} Stability`);
  }
  if (choice.creditDelta !== 0) {
    const abs = Math.abs(choice.creditDelta).toLocaleString();
    parts.push(choice.creditDelta > 0 ? `+${abs} cr` : `-${abs} cr`);
  }
  if (choice.hegemonyDelta !== 0) {
    parts.push(`${choice.hegemonyDelta > 0 ? '+' : ''}${choice.hegemonyDelta}% Hegemony`);
  }
  if (choice.repDelta !== 0) {
    parts.push(`${choice.repDelta > 0 ? '+' : ''}${choice.repDelta} Rep`);
  }
  if (choice.heatDelta !== 0) {
    parts.push(`${choice.heatDelta > 0 ? '+' : ''}${choice.heatDelta} Heat`);
  }
  if (choice.moraleDelta !== 0) {
    parts.push(`${choice.moraleDelta > 0 ? '+' : ''}${choice.moraleDelta} Morale`);
  }
  return parts;
}

function pickAgendaTemplate(
  state: CharacterState,
  track: CareerAuthorityTrack,
  stabilityScore: number,
  lastAgendaId: string | null
): { template: AgendaTemplate; isEmergency: boolean } {
  const isEmergency = stabilityScore < 40;
  const pool = isEmergency
    ? EMERGENCY_AGENDAS
    : TRACK_AGENDAS[track] ?? TRACK_AGENDAS.corporate_science;
  const baseIdx = deterministicHash(`${simulationIdentityKey(state)}:${state.currentYear}:${track}:${isEmergency ? 'e' : 'n'}`) % pool.length;
  let chosen = pool[baseIdx];
  if (pool.length > 1 && lastAgendaId && chosen.id === lastAgendaId) {
    chosen = pool[(baseIdx + 1) % pool.length];
  }
  return { template: chosen, isEmergency };
}

export function getYearlySovereignAgenda(
  state: CharacterState,
  catalog: GameCatalog
): YearlySovereignAgendaSnapshot {
  const profile = getTierAuthorityProfile(state, catalog);
  const gState = ensureGalacticTimelineState(state, catalog);
  const hasDivergentThrone = Boolean(
    gState.timelineMode === 'divergent' &&
      gState.activeAlternateEra &&
      gState.activeAlternateEra.sovereignClaimed !== false
  );
  const effectiveTier = Math.max(
    profile.rankTier,
    profile.effectiveAuthorityTier,
    hasDivergentThrone ? 15 : 0
  );
  const agendaState = ensureSovereignAgendaState(state, catalog);
  const stabilityBand = getSovereignStabilityBand(agendaState.stabilityScore);

  const unlocked =
    state.age >= AGE_GATES.SENATE_FLOOR_POLITICS &&
    state.alive &&
    !state.prison &&
    (effectiveTier >= SOVEREIGN_AGENDA_MIN_TIER || profile.isTrackApex || hasDivergentThrone);

  if (!unlocked) {
    const unlockReason = !state.alive
      ? 'Chronicle concluded.'
      : state.prison
        ? 'Unavailable while incarcerated.'
        : state.age < AGE_GATES.SENATE_FLOOR_POLITICS ? `Requires Age ${AGE_GATES.SENATE_FLOOR_POLITICS}+` : `Reach Rank Tier X (High Command) to convene the Yearly Sovereign Agenda (currently Tier ${effectiveTier}).`;
    return {
      unlocked: false,
      unlockReason,
      effectiveTier,
      stabilityScore: agendaState.stabilityScore,
      stabilityBand,
      stableYearsStreak: agendaState.stableYearsStreak,
      resolvedThisYear: false,
      resolvedChoiceId: null,
      resolvedOutcomeSummary: null,
      agenda: null,
      recentHistory: agendaState.history,
    };
  }

  const resolvedThisYear = agendaState.resolvedYear === state.currentYear;
  const lastDifferentYearAgendaId =
    agendaState.history.find((h) => h.year !== state.currentYear)?.agendaId ?? null;

  const { template, isEmergency } = pickAgendaTemplate(
    state,
    profile.trackCategory,
    agendaState.stabilityScore,
    lastDifferentYearAgendaId
  );

  const factionName = getFactionById(catalog, state.factionId)?.name ?? state.factionId;
  const planetName = getCurrentPlanet(state, catalog)?.name ?? 'the capital sector';
  const eraName = getEraById(catalog, state.eraId)?.name ?? 'this era';
  const office = getJobById(catalog, state.currentJobId)?.title ?? profile.trackTitle;
  const scale = getTierScaleFactor(effectiveTier);

  const choices: SovereignAgendaChoice[] = template.choices.map((c) => {
    const scaledCredits =
      c.baseCredits === 0 ? 0 : Math.round((c.baseCredits * scale) / 100) * 100;
    const affordable = scaledCredits >= 0 || state.credits >= Math.abs(scaledCredits);
    const previewParts = formatChoicePreviews({
      creditDelta: scaledCredits,
      stabilityDelta: c.stabilityDelta,
      hegemonyDelta: c.hegemonyDelta,
      repDelta: c.repDelta,
      heatDelta: c.heatDelta,
      moraleDelta: c.moraleDelta,
    });
    return {
      id: c.id,
      label: c.label,
      stance: c.stance,
      detail: c.detail,
      creditDelta: scaledCredits,
      stabilityDelta: c.stabilityDelta,
      hegemonyDelta: c.hegemonyDelta,
      repDelta: c.repDelta,
      heatDelta: c.heatDelta,
      moraleDelta: c.moraleDelta,
      affordable,
      previewParts,
    };
  });

  return {
    unlocked: true,
    unlockReason: null,
    effectiveTier,
    stabilityScore: agendaState.stabilityScore,
    stabilityBand,
    stableYearsStreak: agendaState.stableYearsStreak,
    resolvedThisYear,
    resolvedChoiceId: resolvedThisYear ? agendaState.resolvedChoiceId : null,
    resolvedOutcomeSummary: resolvedThisYear ? agendaState.resolvedOutcomeSummary : null,
    agenda: {
      id: template.id,
      title: template.title,
      kicker: template.kicker,
      briefing: template.buildBriefing({
        faction: factionName,
        planet: planetName,
        era: eraName,
        office,
      }),
      isEmergency,
      track: profile.trackCategory,
      choices,
    },
    recentHistory: agendaState.history,
  };
}

export function resolveYearlySovereignAgenda(
  state: CharacterState,
  catalog: GameCatalog,
  choiceId: string
): {
  success: boolean;
  state: CharacterState;
  message: string;
  stabilityDelta: number;
} {
  const snapshot = getYearlySovereignAgenda(state, catalog);
  if (!snapshot.unlocked || !snapshot.agenda) {
    return {
      success: false,
      state,
      message: snapshot.unlockReason ?? 'Yearly Sovereign Agenda is not unlocked yet.',
      stabilityDelta: 0,
    };
  }
  if (snapshot.resolvedThisYear) {
    return {
      success: false,
      state,
      message: 'This year’s Sovereign Agenda has already been enacted. Advance to next year for the next docket.',
      stabilityDelta: 0,
    };
  }
  const choice = snapshot.agenda.choices.find((c) => c.id === choiceId);
  if (!choice) {
    return {
      success: false,
      state,
      message: 'Selected agenda decree not found.',
      stabilityDelta: 0,
    };
  }
  if (!choice.affordable) {
    return {
      success: false,
      state,
      message: `Requires ${Math.abs(choice.creditDelta).toLocaleString()} credits in treasury.`,
      stabilityDelta: 0,
    };
  }

  const prevAgenda = ensureSovereignAgendaState(state, catalog);
  const gState = ensureGalacticTimelineState(state, catalog);
  const nextStability = clamp(prevAgenda.stabilityScore + choice.stabilityDelta, 0, 100);
  const nextStreak = nextStability >= 55 ? prevAgenda.stableYearsStreak + 1 : 0;
  const nextCredits = Math.max(0, state.credits + choice.creditDelta);
  const nextHegemony = clamp(
    (gState.factionPowerBalance[state.factionId] ?? 50) + choice.hegemonyDelta,
    5,
    100
  );
  const nextFactionRep = {
    ...state.factionRep,
    [state.factionId]: clamp((state.factionRep[state.factionId] ?? 0) + choice.repDelta, -100, 100),
  };
  const nextHeat = clamp((state.galactic_heat ?? 0) + choice.heatDelta, 0, 100);
  const nextMorale = clamp(state.stats.morale + choice.moraleDelta, 0, 100);

  const nextBand = getSovereignStabilityBand(nextStability);
  const summary = `${choice.label} (${choice.previewParts.join(' · ')}) — Stability ${nextStability}% (${nextBand.label})`;

  const historyEntry: SovereignAgendaHistoryEntry = {
    year: state.currentYear,
    age: state.age,
    agendaId: snapshot.agenda.id,
    agendaTitle: snapshot.agenda.title,
    choiceId: choice.id,
    choiceLabel: choice.label,
    stabilityDelta: choice.stabilityDelta,
    outcomeSummary: summary,
  };

  const nextAgendaState: SovereignAgendaState = {
    stabilityScore: nextStability,
    resolvedYear: state.currentYear,
    resolvedAgendaId: snapshot.agenda.id,
    resolvedChoiceId: choice.id,
    resolvedOutcomeSummary: summary,
    stableYearsStreak: nextStreak,
    history: [historyEntry, ...prevAgenda.history].slice(0, 12),
  };

  const entry: ChronicleEntry = {
    id: makeLogId('sovereign_agenda', state.currentYear, state.age, state.chronicle.length + 1),
    year: state.currentYear,
    age: state.age,
    type: 'faction',
    title: `Sovereign Agenda: ${snapshot.agenda.title}`,
    body: `Enacted "${choice.label}" (${choice.stance}). ${choice.previewParts.join(', ')}. Regime stability is now ${nextStability}% (${nextBand.label}).`,
  };

  return {
    success: true,
    stabilityDelta: choice.stabilityDelta,
    message: `Agenda enacted: ${summary}.`,
    state: {
      ...state,
      credits: nextCredits,
      peakCredits: Math.max(state.peakCredits, nextCredits),
      factionRep: nextFactionRep,
      galactic_heat: nextHeat,
      stats: {
        ...state.stats,
        morale: nextMorale,
      },
      galacticState: {
        ...gState,
        factionPowerBalance: {
          ...gState.factionPowerBalance,
          [state.factionId]: nextHegemony,
        },
      },
      sovereignAgenda: nextAgendaState,
      chronicle: prependChronicle(entry, state.chronicle),
    },
  };
}

/**
 * Helper used when Fortify Sector runs so both War Room fortification and
 * Yearly Sovereign Agenda decisions feed the same unified stability meter.
 */
export function applyRegimeStabilityBoost(
  state: CharacterState,
  catalog: GameCatalog,
  delta: number
): SovereignAgendaState {
  const prev = ensureSovereignAgendaState(state, catalog);
  return {
    ...prev,
    stabilityScore: clamp(prev.stabilityScore + delta, 0, 100),
  };
}
