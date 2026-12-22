import { arcade, wings, type Wing } from './arcade';
import { makeUniqueChronicleId } from './chronicleIds';
import { clamp } from './enginePrimitives';
import type { CharacterState, ChronicleEntry, MinigameType } from './types';

export type ArcadeMasteryRankId = 'initiate' | 'spacer' | 'specialist' | 'ace' | 'legend';

export interface ArcadeWingProgress {
  wing: Wing;
  label: string;
  color: string;
  masteredGames: number;
  totalGames: number;
  perkLabel: string;
  unlocked: boolean;
}

export interface ArcadeMasterySummary {
  rankId: ArcadeMasteryRankId;
  rankLabel: string;
  rankIndex: number;
  played: number;
  wins: number;
  masteries: number;
  dutyCreditBonusPct: number;
  dutyMeritBonus: number;
  annualStipend: number;
  nextRankLabel: string | null;
  nextRequirementText: string | null;
  wings: ArcadeWingProgress[];
  unlockedWingCount: number;
  canClaimFocusSurge: boolean;
  focusSurgeUsedThisYear: boolean;
}

const WING_PERK_LABELS: Record<Wing, string> = {
  flight: '+3% duty credits on piloting & tech shifts',
  combat: '+2 bonus promotion merit on tactical wins',
  table: '+3% duty credits on trade & diplomacy shifts',
  craft: '+1 bonus morale resilience on crafting wins',
  field: '+2% duty credits on field engineering shifts',
  deep: '+2 bonus promotion merit on deep-space missions',
};

const RANK_TIERS: Array<{
  id: ArcadeMasteryRankId;
  label: string;
  minWins: number;
  minMasteries: number;
  dutyCreditBonusPct: number;
  dutyMeritBonus: number;
  annualStipend: number;
}> = [
  { id: 'initiate', label: 'Initiate', minWins: 0, minMasteries: 0, dutyCreditBonusPct: 0, dutyMeritBonus: 0, annualStipend: 0 },
  { id: 'spacer', label: 'Spacer', minWins: 2, minMasteries: 1, dutyCreditBonusPct: 5, dutyMeritBonus: 2, annualStipend: 0 },
  { id: 'specialist', label: 'Specialist', minWins: 5, minMasteries: 2, dutyCreditBonusPct: 10, dutyMeritBonus: 4, annualStipend: 0 },
  { id: 'ace', label: 'Ace', minWins: 10, minMasteries: 5, dutyCreditBonusPct: 15, dutyMeritBonus: 6, annualStipend: 250 },
  { id: 'legend', label: 'Galactic Legend', minWins: 18, minMasteries: 10, dutyCreditBonusPct: 22, dutyMeritBonus: 10, annualStipend: 600 },
];

export function resolveArcadeMasteryRank(wins: number, masteries: number) {
  let idx = 0;
  for (let i = 1; i < RANK_TIERS.length; i++) {
    const tier = RANK_TIERS[i];
    if (wins >= tier.minWins || masteries >= tier.minMasteries) {
      idx = i;
    }
  }
  return { index: idx, tier: RANK_TIERS[idx], next: RANK_TIERS[idx + 1] ?? null };
}

export function getArcadeMasterySummary(state: CharacterState): ArcadeMasterySummary {
  const stats = state.minigameStats;
  const played = stats?.played ?? 0;
  const wins = stats?.won ?? 0;
  const masteries = stats?.masteries ?? 0;
  const bestByType = stats?.bestScoreByType ?? {};

  const { index, tier, next } = resolveArcadeMasteryRank(wins, masteries);

  const wingOrder = Object.keys(wings) as Wing[];
  const wingSummaries: ArcadeWingProgress[] = wingOrder.map((wing) => {
    const gameKeys = (Object.keys(arcade) as MinigameType[]).filter((k) => arcade[k].wing === wing);
    const masteredGames = gameKeys.filter((k) => (bestByType[k] ?? 0) >= 90).length;
    return {
      wing,
      label: wings[wing][0],
      color: wings[wing][1],
      masteredGames,
      totalGames: gameKeys.length,
      perkLabel: WING_PERK_LABELS[wing],
      unlocked: masteredGames >= 1,
    };
  });

  const unlockedWingCount = wingSummaries.filter((w) => w.unlocked).length;
  const focusSurgeUsedThisYear = state.unifiedHorizon?.lastFocusSurgeYear === state.currentYear;
  const canClaimFocusSurge =
    state.alive &&
    !state.prison &&
    index >= 2 &&
    !focusSurgeUsedThisYear;

  const nextRequirementText = next
    ? `${Math.max(0, next.minWins - wins)} more ${next.minWins - wins === 1 ? 'win' : 'wins'} or ${Math.max(0, next.minMasteries - masteries)} more 90+ ${next.minMasteries - masteries === 1 ? 'mastery' : 'masteries'}`
    : null;

  return {
    rankId: tier.id,
    rankLabel: tier.label,
    rankIndex: index,
    played,
    wins,
    masteries,
    dutyCreditBonusPct: tier.dutyCreditBonusPct + Math.min(8, unlockedWingCount * 2),
    dutyMeritBonus: tier.dutyMeritBonus + (unlockedWingCount >= 3 ? 2 : 0),
    annualStipend: tier.annualStipend,
    nextRankLabel: next?.label ?? null,
    nextRequirementText,
    wings: wingSummaries,
    unlockedWingCount,
    canClaimFocusSurge,
    focusSurgeUsedThisYear,
  };
}

export function getArcadeMasteryStipend(state: CharacterState): number {
  if (!state.alive || state.prison || state.age < 16) return 0;
  return getArcadeMasterySummary(state).annualStipend;
}

export function claimArcadeFocusSurge(
  state: CharacterState
): { state: CharacterState; success: boolean; message: string } {
  const summary = getArcadeMasterySummary(state);
  if (!state.alive) return { state, success: false, message: 'Character is deceased.' };
  if (state.prison) return { state, success: false, message: 'Focus Surge is unavailable while detained.' };
  if (summary.rankIndex < 2) {
    return {
      state,
      success: false,
      message: 'Reach Specialist rank (5 minigame wins or 2 masteries) to unlock annual Focus Surge.',
    };
  }
  if (summary.focusSurgeUsedThisYear) {
    return { state, success: false, message: 'Focus Surge already claimed this year.' };
  }

  const nextAp = (state.actionsRemaining ?? 0) + 1;
  const chronicle = Array.isArray(state.chronicle) ? state.chronicle : [];
  const entry: ChronicleEntry = {
    id: makeUniqueChronicleId('arcade_surge', state.currentYear, chronicle, state.age),
    year: state.currentYear,
    age: state.age,
    type: 'life',
    title: `Arcade Mastery Focus Surge (${summary.rankLabel})`,
    body: `Your honed instincts across ${summary.wins} career minigame wins unlocked +1 extra action point and +4 morale this year.`,
  };

  return {
    success: true,
    message: `Focus Surge active: +1 Action Point (${nextAp} left) and +4 morale.`,
    state: {
      ...state,
      actionsRemaining: nextAp,
      stats: { ...state.stats, morale: clamp(state.stats.morale + 4, 0, 100) },
      unifiedHorizon: {
        ...state.unifiedHorizon,
        lastFocusSurgeYear: state.currentYear,
      },
      chronicle: [entry, ...chronicle].slice(0, 140),
    },
  };
}
