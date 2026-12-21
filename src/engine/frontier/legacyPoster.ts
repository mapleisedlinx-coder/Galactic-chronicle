import type { CharacterState, EconomyHistoryPoint, GameCatalog } from '../types';
import { ensureDailyLifeState, getHobbyMasteryRank } from '../dailyLife';
import { ensureFrontierState, getActiveCabinAmenity, getShadowRelics } from './state';

export interface LegacyPosterSummary {
  characterName: string;
  speciesName: string;
  eraName: string;
  factionName: string;
  age: number;
  alive: boolean;
  flagshipName: string;
  cabinAmenityName: string | null;
  topCareerTitle: string;
  peakCredits: number;
  currentCredits: number;
  relicNames: string[];
  relicLegacyPoints: number;
  weddingsCount: number;
  childrenCount: number;
  completedPersonalArcs: number;
  completedContracts: number;
  sabaccWins: number;
  swoopWins: number;
  topHobbySummary: string;
  economyHistory: EconomyHistoryPoint[];
  legacyRankTitle: string;
}

export function getLegacyPosterSummary(
  state: CharacterState,
  catalog: GameCatalog
): LegacyPosterSummary {
  const frontier = ensureFrontierState(state);
  const daily = ensureDailyLifeState(state);
  const era = catalog.eras.find((e) => e.id === state.eraId);
  const faction = catalog.factions.find((f) => f.id === state.factionId);
  const amenity = getActiveCabinAmenity(state, catalog);
  const allRelics = getShadowRelics(catalog);
  const ownedRelics = allRelics.filter((r) => frontier.ownedRelicIds.includes(r.id));
  const relicLegacyPoints = ownedRelics.reduce((sum, r) => sum + r.legacyPoints, 0);

  const highestJob = [...(state.careerHistory ?? [])].sort(
    (a, b) => (b.rankTier ?? 1) - (a.rankTier ?? 1)
  )[0];
  const activeJob = catalog.jobs.find((j) => j.id === state.currentJobId);
  const topCareerTitle = highestJob?.title ?? activeJob?.title ?? 'Free Citizen of the Galaxy';

  const hobbyEntries = Object.entries(daily.hobbyMastery) as Array<[keyof typeof daily.hobbyMastery, number]>;
  hobbyEntries.sort((a, b) => b[1] - a[1]);
  const topHobby = hobbyEntries[0];
  const topHobbyDef = catalog.dailyLife?.hobbies.find((h) => h.id === topHobby?.[0]);
  const topHobbySummary =
    topHobby && topHobby[1] > 0 && topHobbyDef
      ? `${topHobbyDef.name} · ${getHobbyMasteryRank(topHobby[1]).title} (${topHobby[1]}/100)`
      : 'Explorer of Local Cantinas';

  const childrenCount = state.relationships.filter((r) => r.isChild).length;
  const weddingsCount = daily.weddingHistory.length;

  const scoreIndex =
    Math.min(40, Math.floor(state.peakCredits / 2500)) +
    relicLegacyPoints +
    frontier.completedPersonalArcIds.length * 14 +
    frontier.completedContractsCount * 4 +
    (frontier.sabaccWins + frontier.swoopWins) * 3 +
    weddingsCount * 10 +
    (state.highestRankTier ?? 1) * 6;

  const legacyRankTitle =
    scoreIndex >= 130
      ? 'Mythic Holocron Legend'
      : scoreIndex >= 85
        ? 'Galactic Trailblazer'
        : scoreIndex >= 45
          ? 'Renowned Sector Pioneer'
          : 'Rising Frontier Citizen';

  return {
    characterName: state.name,
    speciesName: state.speciesName,
    eraName: era?.name ?? state.eraId,
    factionName: faction?.shortName ?? state.factionId,
    age: state.age,
    alive: state.alive,
    flagshipName:
      (state.ownedStarshipIds ?? []).length > 0 ? frontier.flagshipName : 'Commercial Starliner Passenger',
    cabinAmenityName: amenity?.name ?? null,
    topCareerTitle,
    peakCredits: state.peakCredits,
    currentCredits: state.credits,
    relicNames: ownedRelics.map((r) => r.name),
    relicLegacyPoints,
    weddingsCount,
    childrenCount,
    completedPersonalArcs: frontier.completedPersonalArcIds.length,
    completedContracts: frontier.completedContractsCount,
    sabaccWins: frontier.sabaccWins,
    swoopWins: frontier.swoopWins,
    topHobbySummary,
    economyHistory: frontier.economyHistory,
    legacyRankTitle,
  };
}
