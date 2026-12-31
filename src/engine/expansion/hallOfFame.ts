import {isReplayLife} from '../replay/model';
import {getLifeDifficulty} from '../difficulty';
import { formatGalacticYear as formatYear } from '../enginePrimitives';
import type { CharacterState, GameCatalog, HallOfFameEntry, LegacyHeirloomDef } from '../types';

export const HALL_OF_FAME_STORAGE_KEY = 'sw_life_sim_hall_of_fame_v1';

// ---------------------------------------------------------------------------
// 4. CROSS-LIFE DYNASTY HALL OF FAME & HEIRLOOM PERKS
// ---------------------------------------------------------------------------

export const LEGACY_HEIRLOOMS: LegacyHeirloomDef[] = [
  {
    id: 'heirloom_beskar_signet',
    name: 'Ancestral Beskar Signet',
    tagline: 'Forged in Honor',
    summary: '+6 Combat · +4 Health · +1,500 cr',
    unlockRequirementLabel: 'Archive any 1 life in the Hall of Fame',
    startingCreditsBonus: 1500,
    startingRepBonus: 5,
    startingMeritBonus: 0,
    statBonuses: { combat: 6, health: 4 },
  },
  {
    id: 'heirloom_dynasty_trust',
    name: 'Corellian Dynasty Trust',
    tagline: 'Enduring Family Capital',
    summary: '+8,000 cr · +5 Charisma',
    unlockRequirementLabel: 'Reach 50,000+ Peak Credits in any archived life',
    startingCreditsBonus: 8000,
    startingRepBonus: 0,
    startingMeritBonus: 0,
    statBonuses: { charisma: 5 },
  },
  {
    id: 'heirloom_temple_holocron',
    name: 'Archived Temple Holocron',
    tagline: 'Echoes of Masterwork',
    summary: '+8 Intellect · +10 Starting Force (if sensitive)',
    unlockRequirementLabel: 'Reach 1,000+ Legacy Score in an archived life',
    startingCreditsBonus: 1000,
    startingRepBonus: 0,
    startingMeritBonus: 4,
    statBonuses: { intellect: 8, forceLevel: 10 },
  },
  {
    id: 'heirloom_diplomatic_seal',
    name: 'Galactic Immunity Charter',
    tagline: 'High-Command Credentials',
    summary: '+15 Starting Rep · +6 Charisma · +5 Merit',
    unlockRequirementLabel: 'Reach Rank Tier 5+ in any archived life',
    startingCreditsBonus: 2500,
    startingRepBonus: 15,
    startingMeritBonus: 5,
    statBonuses: { charisma: 6 },
  },
  {
    id: 'heirloom_divergence_compass',
    name: 'Chrono-Divergence Astrolabe',
    tagline: 'Timeline Architect’s Relic',
    summary: '+4 Intellect/Combat/Charisma · +10 Starting Merit',
    unlockRequirementLabel: 'Trigger a Timeline Divergence or complete a Story Arc',
    startingCreditsBonus: 4000,
    startingRepBonus: 5,
    startingMeritBonus: 10,
    statBonuses: { intellect: 4, combat: 4, charisma: 4 },
  },
  {
    id: 'heirloom_grand_sovereign',
    name: 'Sovereign’s Laurel',
    tagline: 'Galactic Pantheon',
    summary: '+15,000 cr · +6 Intellect/Combat/Charisma · +15 Rep',
    unlockRequirementLabel: 'Reach 2,500+ Legacy Score in any archived life',
    startingCreditsBonus: 15000,
    startingRepBonus: 15,
    startingMeritBonus: 8,
    statBonuses: { intellect: 6, combat: 6, charisma: 6 },
  },
  {
    id: 'heirloom_odan_urr_codex',
    name: 'Odan-Urr’s Ossus Codex',
    tagline: 'Great Library Illumination',
    summary: '+10 Intellect · +8 Force (if sensitive) · +6 Merit',
    unlockRequirementLabel: 'Reach 600+ Legacy Score in any archived life',
    startingCreditsBonus: 2000,
    startingRepBonus: 5,
    startingMeritBonus: 6,
    statBonuses: { intellect: 10, forceLevel: 8 },
  },
  {
    id: 'heirloom_star_forge_core',
    name: 'Star Forge Rakatan Core',
    tagline: 'Infinite Empire Alloy',
    summary: '+12,000 cr · +8 Combat · +6 Intellect',
    unlockRequirementLabel: 'Reach 75,000+ Peak Credits or Rank Tier 6+ in an archived life',
    startingCreditsBonus: 12000,
    startingRepBonus: 5,
    startingMeritBonus: 5,
    statBonuses: { combat: 8, intellect: 6 },
  },
  {
    id: 'heirloom_bane_rule_scroll',
    name: 'Scroll of the Rule of Two',
    tagline: 'Whispered Supremacy',
    summary: '+9 Combat · +9 Charisma · +12 Force (if sensitive)',
    unlockRequirementLabel: 'Reach Rank Tier 7+ or 1,500+ Legacy Score in an archived life',
    startingCreditsBonus: 3500,
    startingRepBonus: 10,
    startingMeritBonus: 8,
    statBonuses: { combat: 9, charisma: 9, forceLevel: 12 },
  },
  {
    id: 'heirloom_imperial_knight_blade',
    name: 'Bastion Silver Kyber Hilt',
    tagline: 'Triumvirate Vanguard',
    summary: '+8 Combat/Charisma/Health · +12 Starting Rep · +6,000 cr',
    unlockRequirementLabel: 'Reach 2,000+ Legacy Score or complete a Galactic Story Arc',
    startingCreditsBonus: 6000,
    startingRepBonus: 12,
    startingMeritBonus: 8,
    statBonuses: { combat: 8, charisma: 8, health: 8, forceLevel: 10 },
  },
];

export function getHeirloomById(heirloomId: string | null | undefined): LegacyHeirloomDef | undefined {
  if (!heirloomId) return undefined;
  return LEGACY_HEIRLOOMS.find((h) => h.id === heirloomId);
}

export function getUnlockedHeirlooms(
  entries: HallOfFameEntry[]
): Array<{ heirloom: LegacyHeirloomDef; unlocked: boolean }> {
  const hasAny = entries.length >= 1;
  const maxPeak = entries.reduce((m, e) => Math.max(m, e.peakCredits), 0);
  const maxLegacy = entries.reduce((m, e) => Math.max(m, e.legacyScore), 0);
  const maxRank = entries.reduce((m, e) => Math.max(m, e.highestRankTier), 0);
  const hasDivergenceOrArc = entries.some(
    (e) => e.divergenceCount >= 1 || e.completedArcsCount >= 1
  );

  return LEGACY_HEIRLOOMS.map((heirloom) => {
    let unlocked = false;
    switch (heirloom.id) {
      case 'heirloom_beskar_signet':
        unlocked = hasAny;
        break;
      case 'heirloom_dynasty_trust':
        unlocked = maxPeak >= 50000;
        break;
      case 'heirloom_temple_holocron':
        unlocked = maxLegacy >= 1000;
        break;
      case 'heirloom_diplomatic_seal':
        unlocked = maxRank >= 5;
        break;
      case 'heirloom_divergence_compass':
        unlocked = hasDivergenceOrArc;
        break;
      case 'heirloom_grand_sovereign':
        unlocked = maxLegacy >= 2500;
        break;
      case 'heirloom_odan_urr_codex':
        unlocked = maxLegacy >= 600;
        break;
      case 'heirloom_star_forge_core':
        unlocked = maxPeak >= 75000 || maxRank >= 6;
        break;
      case 'heirloom_bane_rule_scroll':
        unlocked = maxRank >= 7 || maxLegacy >= 1500;
        break;
      case 'heirloom_imperial_knight_blade':
        unlocked = maxLegacy >= 2000 || hasDivergenceOrArc;
        break;
    }
    return { heirloom, unlocked };
  });
}

export function buildHallOfFameEntry(
  state: CharacterState,
  catalog: GameCatalog,
  legacyScore: number,
  outcome?: HallOfFameEntry['outcome']
): HallOfFameEntry {
  const era = catalog.eras.find((e) => e.id === state.eraId);
  const faction = catalog.factions.find((f) => f.id === state.factionId);
  const bestCareer = state.careerHistory.reduce(
    (best, cur) => {
      const effectiveTier =
        cur.jobId?.startsWith('alt_sovereign_') ? Math.max(cur.rankTier, 15) : cur.rankTier;
      return effectiveTier > best.rankTier ? { title: cur.title, rankTier: effectiveTier } : best;
    },
    { title: 'Independent Citizen', rankTier: state.highestRankTier ?? 1 }
  );
  const crisisRewardTitle =
    state.galacticState?.activeAlternateEra?.crisisCampaign?.status === 'resolved'
      ? state.galacticState.activeAlternateEra.crisisCampaign.rewardTitle
      : undefined;
  const totalDivergences = Math.max(
    state.galacticState?.divergenceCount ?? 0,
    (state.canonDivergences ?? []).length
  );
  const derivedOutcome: HallOfFameEntry['outcome'] =
    outcome ??
    (!state.alive
      ? 'fallen'
      : totalDivergences > 0 || (state.highestRankTier ?? 1) >= 10
        ? 'ascended'
        : 'retired');

  return {
    id: state.id,
    ...(isReplayLife(state)?{replayOnly:true as const}:{}),
    difficulty:getLifeDifficulty(state),
    name: state.name,
    gender: state.gender,
    speciesName: state.speciesName,
    eraId: state.eraId,
    eraName: state.galacticState?.activeAlternateEra?.name ?? era?.name ?? state.eraId,
    dynastyName: state.dynastyName ?? state.name.split(' ').slice(-1)[0] ?? 'Chronicle',
    parentEntryId: state.parentEntryId ?? null,
    parentName: state.parentSummary?.name ?? null,
    generation: state.generation ?? 1,
    archetypeName: state.statProfile?.archetypeName,
    heirloomUsedId: state.heirloomId ?? null,
    highestJobTitle: crisisRewardTitle
      ? `${bestCareer.title} · ${crisisRewardTitle}`
      : bestCareer.title,
    highestRankTier: Math.max(state.highestRankTier ?? 1, bestCareer.rankTier),
    factionName: faction?.shortName ?? state.factionId,
    ageReached: state.age,
    finalYear: state.currentYear,
    peakCredits: state.peakCredits,
    legacyScore,
    ribbonsCount: (state.unlockedRibbonIds ?? []).length,
    completedArcsCount: (state.completedStoryArcIds ?? []).length,
    divergenceCount: totalDivergences,
    outcome: derivedOutcome,
    recordedAt: formatYear(state.currentYear),
  };
}

export function loadHallOfFame(): HallOfFameEntry[] {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return [];
    const raw = window.localStorage.getItem(HALL_OF_FAME_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed as HallOfFameEntry[];
  } catch {
    return [];
  }
}

export function saveHallOfFameEntry(entry: HallOfFameEntry): HallOfFameEntry[] {
  const existing = loadHallOfFame();
  if(entry.replayOnly)return existing;
  const filtered = existing.filter((e) => e.id !== entry.id);
  const next = [entry, ...filtered]
    .sort((a, b) => b.legacyScore - a.legacyScore)
    .slice(0, 30);
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(HALL_OF_FAME_STORAGE_KEY, JSON.stringify(next));
    }
  } catch {
    // ignore storage quota failures
  }
  return next;
}

export function clearHallOfFame(): HallOfFameEntry[] {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.removeItem(HALL_OF_FAME_STORAGE_KEY);
    }
  } catch {
    // ignore
  }
  return [];
}
