import {isReplayLife} from '../replay/model';
import { clampInteger as clamp } from '../limits';
import type { CharacterState, GameCatalog } from '../types';
import { getConsortiumValuation, ensureTycoonEmpireState } from './tycoonEmpire';
import { getMomentumState } from './addictiveLoops';

export type LegacyGrade = 'S+' | 'S' | 'A+' | 'A' | 'B+' | 'B' | 'C';

export interface ScorecardAxis {
  id: 'wealth' | 'career' | 'dynasty' | 'momentum';
  label: string;
  score: number; // 0-100
  highlight: string;
}

export interface LifeScorecardSummary {
  grade: LegacyGrade;
  totalScore: number; // 0-100
  tokensEarned: number;
  headline: string;
  axes: ScorecardAxis[];
  stats: {
    valuation: number;
    subsidiaries: number;
    ipoPublic: boolean;
    seatTier: number;
    houseClout: number;
    bestStreak: number;
    jackpots: number;
    grandchildren: number;
    ribbons: number;
  };
}

export interface LegacyPerkDef {
  id: string;
  name: string;
  cost: number;
  shortEffect: string;
  description: string;
}

export interface LegacyPerkVault {
  version: 1;
  tokens: number;
  lifetimeTokens: number;
  unlockedPerkIds: string[];
  activePerkIds: string[];
  claimedLifeIds: string[];
  livesCompleted: number;
  bestGrade: LegacyGrade | null;
  highestValuation: number;
  longestStreak: number;
}

export const LEGACY_PERKS: readonly LegacyPerkDef[] = [
  {
    id: 'perk_old_money',
    name: 'Old Money Credit Line',
    cost: 40,
    shortEffect: '+6,500 cr starting capital',
    description: 'Begin every new life with an inherited Core banking trust already cleared.',
  },
  {
    id: 'perk_silver_tongue',
    name: 'Core Diplomat Pedigree',
    cost: 50,
    shortEffect: '+8 Charisma · +10 Faction Rep',
    description: 'Doors open faster across senates, boardrooms, and noble houses.',
  },
  {
    id: 'perk_streak_savant',
    name: 'Streak Savant',
    cost: 55,
    shortEffect: 'Start with 1 Clutch Save Shield',
    description: 'Pre-arms a Momentum Clutch Save shield at birth to protect early hot streaks.',
  },
  {
    id: 'perk_academy_prodigy',
    name: 'Academy Prodigy',
    cost: 60,
    shortEffect: '+8 Intellect · +12 Career Merit',
    description: 'Accelerates early rank promotions and technical mastery across every career.',
  },
  {
    id: 'perk_consortium_charter',
    name: 'Consortium Founder’s Seal',
    cost: 65,
    shortEffect: '+12 starting House Clout',
    description: 'Start with recognized commercial standing ready for charters and noble pacts.',
  },
  {
    id: 'perk_iron_bloodline',
    name: 'Iron Bloodline',
    cost: 75,
    shortEffect: '+8 Combat · +6 Health · +10 Morale',
    description: 'Resilient physiology and martial instincts carried across generations.',
  },
];

const VAULT_STORAGE_KEY = 'galactic_chronicle_legacy_vault_v1';

const GRADE_ORDER: Record<LegacyGrade, number> = {
  'S+': 7,
  S: 6,
  'A+': 5,
  A: 4,
  'B+': 3,
  B: 2,
  C: 1,
};

export function createEmptyLegacyVault(): LegacyPerkVault {
  return {
    version: 1,
    tokens: 0,
    lifetimeTokens: 0,
    unlockedPerkIds: [],
    activePerkIds: [],
    claimedLifeIds: [],
    livesCompleted: 0,
    bestGrade: null,
    highestValuation: 0,
    longestStreak: 0,
  };
}

export function loadLegacyVault(): LegacyPerkVault {
  try {
    if (typeof window !== 'undefined' && typeof window.localStorage !== 'undefined') {
      const raw = window.localStorage.getItem(VAULT_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<LegacyPerkVault>;
        return {
          ...createEmptyLegacyVault(),
          ...parsed,
          version: 1,
          unlockedPerkIds: Array.isArray(parsed.unlockedPerkIds) ? parsed.unlockedPerkIds : [],
          activePerkIds: Array.isArray(parsed.activePerkIds) ? parsed.activePerkIds : [],
          claimedLifeIds: Array.isArray(parsed.claimedLifeIds) ? parsed.claimedLifeIds.slice(-60) : [],
        };
      }
    }
  } catch {
    // Ignore restricted frame / SSR storage errors
  }
  return createEmptyLegacyVault();
}

export function saveLegacyVault(vault: LegacyPerkVault): void {
  try {
    if (typeof window !== 'undefined' && typeof window.localStorage !== 'undefined') {
      window.localStorage.setItem(VAULT_STORAGE_KEY, JSON.stringify(vault));
    }
  } catch {
    // Ignore storage quota errors
  }
}

export function computeLifeScorecard(
  state: CharacterState,
  catalog: GameCatalog
): LifeScorecardSummary {
  const val = getConsortiumValuation(state, catalog);
  const emp = ensureTycoonEmpireState(state);
  const mom = getMomentumState(state);

  const effectivePeakVal = Math.max(val.totalValuation, state.peakCredits);
  const wealthScore = clamp(
    Math.round(
      Math.min(68, Math.log10(Math.max(100, effectivePeakVal) / 100) * 19.5) +
        emp.acquiredSubsidiaryIds.length * 8 +
        (emp.ipoPublic ? 14 : 0) +
        emp.ancestralSeatTier * 5
    ),
    10,
    100
  );

  const highestTier = Math.max(1, state.highestRankTier ?? 1);
  const totalCareerYears = (state.careerHistory ?? []).reduce((acc, c) => acc + Math.max(1, c.yearsServed ?? 0), 0);
  const careerScore = clamp(
    Math.round(
      Math.min(68, highestTier * 6.8 + Math.min(18, Math.floor(totalCareerYears * 0.7))) +
        emp.enactedCharterIds.length * 7 +
        emp.alliedHouseIds.length * 6 +
        Math.min(15, Math.floor(emp.houseClout / 6))
    ),
    10,
    100
  );

  const kidsCount = (state.relationships ?? []).filter((r) => r.isChild).length;
  const grandkidsCount = (state.relationships ?? []).filter((r) => r.role === 'Grandchild').length;
  const hadSpouse = (state.relationships ?? []).some((r) => r.married || r.role === 'Spouse');
  const dynastyScore = clamp(
    Math.round(
      Math.min(36, (state.relationships?.length ?? 0) * 4.5) +
        (hadSpouse ? 18 : 0) +
        kidsCount * 16 +
        grandkidsCount * 14 +
        Math.min(20, ((state.generation ?? 1) - 1) * 9)
    ),
    12,
    100
  );

  const ribbons = (state.unlockedRibbonIds ?? []).length;
  const momentumScore = clamp(
    Math.round(
      Math.min(48, mom.bestStreak * 6) +
        mom.totalJackpots * 14 +
        ribbons * 7 +
        Math.min(24, Math.floor((state.age ?? 0) / 3.4))
    ),
    10,
    100
  );

  const totalScore = Math.round(
    wealthScore * 0.30 + careerScore * 0.28 + dynastyScore * 0.24 + momentumScore * 0.18
  );

  let grade: LegacyGrade = 'C';
  let headline = 'A quiet galactic chapter closes.';
  if (totalScore >= 87) {
    grade = 'S+';
    headline = 'Immortal Sovereign of the Golden Consortium!';
  } else if (totalScore >= 79) {
    grade = 'S';
    headline = 'Legendary Magnate whose house shaped the era.';
  } else if (totalScore >= 71) {
    grade = 'A+';
    headline = 'Commanding Dynasty Architect with lasting clout.';
  } else if (totalScore >= 62) {
    grade = 'A';
    headline = 'Distinguished citizen remembered across sectors.';
  } else if (totalScore >= 50) {
    grade = 'B+';
    headline = 'Respected rise with promising bloodline roots.';
  } else if (totalScore >= 38) {
    grade = 'B';
    headline = 'Steady life weathered through shifting eras.';
  }

  const tokensEarned = Math.max(
    12,
    Math.round(totalScore * 0.65 + emp.acquiredSubsidiaryIds.length * 5 + (emp.ipoPublic ? 12 : 0) + grandkidsCount * 6)
  );

  return {
    grade,
    totalScore,
    tokensEarned,
    headline,
    axes: [
      {
        id: 'wealth',
        label: 'Wealth & Consortium',
        score: wealthScore,
        highlight: `${effectivePeakVal.toLocaleString()} cr valuation${emp.ipoPublic ? ' · Public IPO' : ''}`,
      },
      {
        id: 'career',
        label: 'Career & Politics',
        score: careerScore,
        highlight: `Tier ${highestTier} · ${emp.houseClout} House Clout · ${emp.enactedCharterIds.length} charters`,
      },
      {
        id: 'dynasty',
        label: 'Dynasty & Circle',
        score: dynastyScore,
        highlight: `Gen ${state.generation ?? 1} · ${kidsCount} heir${kidsCount === 1 ? '' : 's'} · ${grandkidsCount} grandkid${grandkidsCount === 1 ? '' : 's'}`,
      },
      {
        id: 'momentum',
        label: 'Momentum & Honors',
        score: momentumScore,
        highlight: `Best x${mom.bestStreak} streak · ${mom.totalJackpots} jackpot${mom.totalJackpots === 1 ? '' : 's'} · ${ribbons} ribbons`,
      },
    ],
    stats: {
      valuation: effectivePeakVal,
      subsidiaries: emp.acquiredSubsidiaryIds.length,
      ipoPublic: emp.ipoPublic,
      seatTier: emp.ancestralSeatTier,
      houseClout: emp.houseClout,
      bestStreak: mom.bestStreak,
      jackpots: mom.totalJackpots,
      grandchildren: grandkidsCount,
      ribbons,
    },
  };
}

/**
 * Records a finished life into the persistent Legacy Perk Vault (idempotent per character ID).
 */
export function recordCompletedLifeToVault(
  vault: LegacyPerkVault,
  state: CharacterState,
  scorecard: LifeScorecardSummary
): { vault: LegacyPerkVault; newlyAwarded: boolean } {
  if (isReplayLife(state)||vault.claimedLifeIds.includes(state.id)) {
    return { vault, newlyAwarded: false };
  }
  const bestGrade =
    !vault.bestGrade || GRADE_ORDER[scorecard.grade] > GRADE_ORDER[vault.bestGrade]
      ? scorecard.grade
      : vault.bestGrade;

  const updated: LegacyPerkVault = {
    ...vault,
    tokens: vault.tokens + scorecard.tokensEarned,
    lifetimeTokens: vault.lifetimeTokens + scorecard.tokensEarned,
    claimedLifeIds: [...vault.claimedLifeIds, state.id].slice(-60),
    livesCompleted: vault.livesCompleted + 1,
    bestGrade,
    highestValuation: Math.max(vault.highestValuation, scorecard.stats.valuation),
    longestStreak: Math.max(vault.longestStreak, scorecard.stats.bestStreak),
  };
  return { vault: updated, newlyAwarded: true };
}

export function unlockLegacyPerk(
  vault: LegacyPerkVault,
  perkId: string
): { vault: LegacyPerkVault; success: boolean; message: string } {
  const perk = LEGACY_PERKS.find((p) => p.id === perkId);
  if (!perk) return { vault, success: false, message: 'Legacy perk not found.' };
  if (vault.unlockedPerkIds.includes(perkId)) {
    return { vault, success: false, message: `${perk.name} is already unlocked.` };
  }
  if (vault.tokens < perk.cost) {
    return {
      vault,
      success: false,
      message: `Need ${perk.cost} Legacy Tokens (have ${vault.tokens}).`,
    };
  }
  const updated: LegacyPerkVault = {
    ...vault,
    tokens: vault.tokens - perk.cost,
    unlockedPerkIds: [...vault.unlockedPerkIds, perk.id],
    activePerkIds: [...vault.activePerkIds, perk.id],
  };
  return {
    vault: updated,
    success: true,
    message: `Unlocked ${perk.name}! Active for all future lives.`,
  };
}

export function toggleLegacyPerk(vault: LegacyPerkVault, perkId: string): LegacyPerkVault {
  if (!vault.unlockedPerkIds.includes(perkId)) return vault;
  const active = vault.activePerkIds.includes(perkId)
    ? vault.activePerkIds.filter((id) => id !== perkId)
    : [...vault.activePerkIds, perkId];
  return { ...vault, activePerkIds: active };
}

/**
 * Applies active unlocked Legacy Perks to a newly created character.
 */
export function applyActiveLegacyPerksToNewLife(
  state: CharacterState,
  vault: LegacyPerkVault = loadLegacyVault()
): CharacterState {
  if(isReplayLife(state))return state;
  const active = vault.activePerkIds ?? [];
  if (active.length === 0) return state;

  let next = { ...state };
  const appliedNames: string[] = [];

  if (active.includes('perk_old_money')) {
    next.credits += 6500;
    next.peakCredits = Math.max(next.peakCredits, next.credits);
    appliedNames.push('Old Money (+6,500 cr)');
  }
  if (active.includes('perk_silver_tongue')) {
    next.stats = { ...next.stats, charisma: clamp(next.stats.charisma + 8, 0, 100) };
    next.factionRep = {
      ...next.factionRep,
      [next.factionId]: clamp((next.factionRep[next.factionId] ?? 0) + 10, -100, 100),
    };
    appliedNames.push('Diplomat Pedigree');
  }
  if (active.includes('perk_streak_savant')) {
    const mom = getMomentumState(next);
    next.momentum = { ...mom, shields: clamp(mom.shields + 1, 0, 2) };
    appliedNames.push('Streak Savant (+1 Shield)');
  }
  if (active.includes('perk_academy_prodigy')) {
    next.stats = { ...next.stats, intellect: clamp(next.stats.intellect + 8, 0, 100) };
    next.promotionMerit = clamp((next.promotionMerit ?? 0) + 12, 0, 100);
    appliedNames.push('Academy Prodigy');
  }
  if (active.includes('perk_consortium_charter')) {
    const emp = ensureTycoonEmpireState(next);
    next.tycoonEmpire = { ...emp, houseClout: emp.houseClout + 12 };
    appliedNames.push('Consortium Seal (+12 Clout)');
  }
  if (active.includes('perk_iron_bloodline')) {
    next.stats = {
      ...next.stats,
      combat: clamp(next.stats.combat + 8, 0, 100),
      health: clamp(next.stats.health + 6, 0, 100),
      morale: clamp(next.stats.morale + 10, 0, 100),
    };
    appliedNames.push('Iron Bloodline');
  }

  if (appliedNames.length > 0 && next.chronicle.length > 0) {
    next.chronicle = [
      {
        id: `legacy_perks_${next.id}`,
        year: next.currentYear,
        age: next.age,
        type: 'milestone',
        title: 'Dynasty Legacy Perks Active',
        body: `Carried forward from previous lives: ${appliedNames.join(' · ')}.`,
      },
      ...next.chronicle,
    ];
  }

  return next;
}
