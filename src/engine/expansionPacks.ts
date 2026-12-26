import expansionCatalog from '../data/expansion_packs.json';
import { spendActionPoint } from './actionPoints';
import { makeUniqueChronicleId } from './chronicleIds';
import { finishedCloseTies } from './closeTies';
import { clamp, formatGalacticYear } from './enginePrimitives';
import { recordNpcMemory } from './npcMemory';
import type {
  CharacterState,
  ExpansionPackProgressState,
  GameCatalog,
} from './types';

export interface ExpansionPackChoice {
  id: string;
  label: string;
  detail: string;
  costCredits?: number;
  effects: {
    credits?: number;
    morale?: number;
    intellect?: number;
    combat?: number;
    charisma?: number;
    factionRep?: number;
    promotionMerit?: number;
    heat?: number;
    contestedRouteTag?: string;
    npcMemory?: {
      npcId: string;
      npcName: string;
      role: string;
      relation: 'ally' | 'favor' | 'rival';
      note: string;
    };
  };
}

export interface ExpansionPackStep {
  id: string;
  prompt: string;
  choices: ExpansionPackChoice[];
}

export interface ExpansionPackEntryCondition {
  minAge?: number;
  maxRankTier?: number;
  speciesIds?: string[];
  orHomeworldIds?: string[];
  orFactionIds?: string[];
  orMinRankTier?: number;
  requiresCareerOrCrisis?: boolean;
}

export interface ExpansionPackDef {
  id: string;
  category: 'species_homeworld' | 'civilian_career' | 'bounty_syndicate';
  title: string;
  subtitle: string;
  entryCondition: ExpansionPackEntryCondition;
  repeatLimit: number;
  eraFallback: string;
  outcomeEffect: string;
  steps: ExpansionPackStep[];
}

export interface ActiveExpansionPackCard {
  pack: ExpansionPackDef;
  stepIndex: number;
  step: ExpansionPackStep;
  completedCount: number;
  totalSteps: number;
}

export interface LegacyScenarioStatus {
  id: string;
  title: string;
  badgeTitle: string;
  description: string;
  startingRuleSummary: string;
  unlocked: boolean;
  progressText: string;
  winningYear?: number;
}

export function ensureExpansionPackState(state: CharacterState): ExpansionPackProgressState {
  const existing = state.expansionPackState;
  return {
    completedCounts: { ...(existing?.completedCounts ?? {}) },
    activeChains: { ...(existing?.activeChains ?? {}) },
    contestedRouteTags: [...(existing?.contestedRouteTags ?? [])],
    unlockedLegacyBadges: [...(existing?.unlockedLegacyBadges ?? [])],
  };
}

function matchesEntryCondition(
  state: CharacterState,
  cond: ExpansionPackEntryCondition
): boolean {
  if (cond.minAge !== undefined && state.age < cond.minAge) return false;
  if (cond.maxRankTier !== undefined && (state.highestRankTier ?? 1) > cond.maxRankTier) {
    return false;
  }

  const hasAlternates =
    Boolean(cond.speciesIds?.length) ||
    Boolean(cond.orHomeworldIds?.length) ||
    Boolean(cond.orFactionIds?.length) ||
    cond.orMinRankTier !== undefined;

  if (hasAlternates) {
    const matchesSpecies = Boolean(cond.speciesIds?.includes(state.speciesId));
    const matchesHome = Boolean(
      cond.orHomeworldIds?.includes(state.birthPlanetId ?? '') ||
        cond.orHomeworldIds?.includes(state.currentPlanetId)
    );
    const matchesFaction = Boolean(cond.orFactionIds?.includes(state.factionId));
    const matchesTier =
      cond.orMinRankTier !== undefined && (state.highestRankTier ?? 1) >= cond.orMinRankTier;
    if (!matchesSpecies && !matchesHome && !matchesFaction && !matchesTier) {
      return false;
    }
  }

  if (cond.requiresCareerOrCrisis) {
    const hasCareerOrCrisis =
      Boolean(state.currentJobId) || (state.galacticState?.activeCrises?.length ?? 0) > 0;
    if (!hasCareerOrCrisis) return false;
  }

  return true;
}

export function getAvailableExpansionPacks(
  state: CharacterState,
  _catalog?: GameCatalog
): ActiveExpansionPackCard[] {
  if (!state.alive || state.prison) return [];
  const progress = ensureExpansionPackState(state);
  const packs = expansionCatalog.packs as ExpansionPackDef[];

  const cards: ActiveExpansionPackCard[] = [];
  for (const pack of packs) {
    const completedCount = progress.completedCounts[pack.id] ?? 0;
    if (completedCount >= pack.repeatLimit) continue;
    if (!matchesEntryCondition(state, pack.entryCondition)) continue;

    const stepIndex = clamp(progress.activeChains[pack.id] ?? 0, 0, pack.steps.length - 1);
    cards.push({
      pack,
      stepIndex,
      step: pack.steps[stepIndex],
      completedCount,
      totalSteps: pack.steps.length,
    });
  }
  return cards;
}

export function advanceExpansionPackStep(
  state: CharacterState,
  packId: string,
  choiceId: string,
  catalog: GameCatalog
): { state: CharacterState; success: boolean; completed: boolean; message: string } {
  const card = getAvailableExpansionPacks(state, catalog).find((c) => c.pack.id === packId);
  if (!card) {
    return { state, success: false, completed: false, message: 'Expansion dispatch is unavailable.' };
  }
  if (state.actionsRemaining <= 0 && !state.sandboxRules?.unlimitedActions) {
    return { state, success: false, completed: false, message: 'Requires 1 annual action.' };
  }
  const choice = card.step.choices.find((ch) => ch.id === choiceId);
  if (!choice) {
    return { state, success: false, completed: false, message: 'Invalid expansion choice.' };
  }
  const cost = choice.costCredits ?? 0;
  if (cost > 0 && state.credits < cost) {
    return {
      state,
      success: false,
      completed: false,
      message: `Requires ${cost.toLocaleString()} cr.`,
    };
  }

  const progress = ensureExpansionPackState(state);
  const eff = choice.effects;
  const nextCredits = Math.max(0, state.credits - cost + (eff.credits ?? 0));
  const nextStats = {
    ...state.stats,
    morale: clamp(state.stats.morale + (eff.morale ?? 0), 0, 100),
    intellect: clamp(state.stats.intellect + (eff.intellect ?? 0), 0, 100),
    combat: clamp(state.stats.combat + (eff.combat ?? 0), 0, 100),
    charisma: clamp(state.stats.charisma + (eff.charisma ?? 0), 0, 100),
  };
  const nextFactionRep = {
    ...(state.factionRep ?? {}),
    [state.factionId]: clamp(
      (state.factionRep?.[state.factionId] ?? 0) + (eff.factionRep ?? 0),
      -100,
      100
    ),
  };

  const nextTags = eff.contestedRouteTag
    ? Array.from(new Set([...progress.contestedRouteTags, eff.contestedRouteTag]))
    : progress.contestedRouteTags;

  const isFinalStep = card.stepIndex + 1 >= card.totalSteps;
  const nextActiveChains = { ...progress.activeChains };
  const nextCompletedCounts = { ...progress.completedCounts };

  if (isFinalStep) {
    delete nextActiveChains[packId];
    nextCompletedCounts[packId] = (nextCompletedCounts[packId] ?? 0) + 1;
  } else {
    nextActiveChains[packId] = card.stepIndex + 1;
  }

  const apSpend = spendActionPoint(state, `expansion_pack:${packId}`);
  if (!apSpend.allowed) {
    return { state, success: false, completed: false, message: apSpend.message };
  }
  const nextActions = apSpend.state.actionsRemaining;

  const msg = isFinalStep
    ? `${card.pack.title} resolved: ${choice.label}. ${card.pack.outcomeEffect}`
    : `${card.pack.title} advanced to Beat ${card.stepIndex + 2} of ${card.totalSteps}.`;

  let updated: CharacterState = {
    ...apSpend.state,
    credits: nextCredits,
    peakCredits: Math.max(state.peakCredits, nextCredits),
    actionsRemaining: nextActions,
    galactic_heat: clamp((state.galactic_heat ?? 0) + (eff.heat ?? 0), 0, 100),
    promotionMerit: clamp((state.promotionMerit ?? 0) + (eff.promotionMerit ?? 0), 0, 100),
    stats: nextStats,
    factionRep: nextFactionRep,
    expansionPackState: {
      ...progress,
      completedCounts: nextCompletedCounts,
      activeChains: nextActiveChains,
      contestedRouteTags: nextTags,
    },
    chronicle: [
      {
        id: makeUniqueChronicleId('exp_pack', state.currentYear, state.chronicle ?? [], state.age),
        year: state.currentYear,
        age: state.age,
        type: 'milestone' as const,
        title: `${card.pack.title}: ${choice.label}`,
        body: msg,
      },
      ...(state.chronicle ?? []),
    ].slice(0, 140),
  };

  if (eff.npcMemory) {
    const m = eff.npcMemory;
    updated = recordNpcMemory(updated, {
      id: m.npcId,
      npcName: m.npcName,
      role: m.role,
      factionId: state.factionId,
      planetId: state.currentPlanetId,
      kind: m.relation === 'rival' ? 'rivalry' : m.relation === 'favor' ? 'favor' : 'alliance',
      intensity: m.relation === 'rival' ? 72 : 65,
      originAge: state.age,
      originYear: state.currentYear,
      summary: m.note,
      minWaitYears: 4,
    });
  }

  updated = syncLegacyScenarioBadges(updated, catalog);

  return {
    state: updated,
    success: true,
    completed: isFinalStep,
    message: msg,
  };
}

export function evaluateLegacyScenarioStatuses(
  state: CharacterState,
  _catalog?: GameCatalog
): LegacyScenarioStatus[] {
  const progress = ensureExpansionPackState(state);
  const existingMap = new Map(progress.unlockedLegacyBadges.map((b) => [b.id, b]));

  const fugitiveYears = state.forceSensitive && state.currentYear >= -19
    ? Math.max(0, Math.min(state.age, state.currentYear - -19))
    : 0;
  const borderShifts = Object.keys(state.galacticState?.planetControlOverrides ?? {}).length;
  const hasShip = (state.ownedStarshipIds?.length ?? 0) >= 1;
  const bactaArchive = state.winds?.archive ?? [];
  const hasBactaClinicOrInherited = bactaArchive.some((m) => m.visited || m.inherited);
  const completedCloseTieCount = finishedCloseTies(state).length;

  return (
    expansionCatalog.legacyScenarios as Array<{
      id: string;
      title: string;
      badgeTitle: string;
      description: string;
      startingRuleSummary: string;
    }>
  ).map((sc) => {
    const saved = existingMap.get(sc.id);
    let achievedNow = false;
    let progressText = '';

    if (sc.id === 'legacy_fugitive_padawan') {
      achievedNow = state.alive && state.forceSensitive && fugitiveYears >= 30;
      progressText = state.forceSensitive
        ? `${Math.min(30, fugitiveYears)}/30 yrs post-19 BBY`
        : 'Requires Force-sensitive citizen';
    } else if (sc.id === 'legacy_rim_trade_dynasty') {
      achievedNow = state.peakCredits >= 50_000 && hasShip;
      progressText = `${Math.min(50_000, state.peakCredits).toLocaleString()}/50,000 cr peak · ${hasShip ? 'Ship owned' : 'Need 1 starship'}`;
    } else if (sc.id === 'legacy_bacta_lifeline') {
      achievedNow = hasBactaClinicOrInherited;
      progressText = hasBactaClinicOrInherited
        ? 'Relief convoy archived & clinic visited'
        : bactaArchive.length > 0
          ? 'Convoy delivered · Visit the clinic or pass the ledger on'
          : '0/1 Bacta Line convoy archived';
    } else if (sc.id === 'legacy_circle_of_trust') {
      achievedNow = completedCloseTieCount >= 3;
      progressText = `${Math.min(3, completedCloseTieCount)}/3 Close Ties completed`;
    } else {
      achievedNow = borderShifts >= 10;
      progressText = `${Math.min(10, borderShifts)}/10 planetary borders reshaped`;
    }

    return {
      ...sc,
      unlocked: Boolean(saved) || achievedNow,
      progressText: saved ? `Earned in ${formatGalacticYear(saved.winningYear)}` : progressText,
      winningYear: saved?.winningYear ?? (achievedNow ? state.currentYear : undefined),
    };
  });
}

export function syncLegacyScenarioBadges(
  state: CharacterState,
  catalog: GameCatalog
): CharacterState {
  const progress = ensureExpansionPackState(state);
  const statuses = evaluateLegacyScenarioStatuses(state, catalog);
  const nextBadges = [...progress.unlockedLegacyBadges];
  let changed = false;

  for (const st of statuses) {
    if (st.unlocked && !nextBadges.some((b) => b.id === st.id)) {
      nextBadges.push({
        id: st.id,
        title: st.badgeTitle,
        startingRuleSummary: st.startingRuleSummary,
        seed: state.id,
        winningYear: state.currentYear,
      });
      changed = true;
    }
  }

  if (!changed) return state;
  return {
    ...state,
    expansionPackState: {
      ...progress,
      unlockedLegacyBadges: nextBadges,
    },
  };
}
