import { clampRange as clamp } from '../limits';
import type {
  CharacterState,
  GameCatalog,
  HomeworldRootTraitDef,
  PlanetWorldRecord,
  WorldNarrativeProfileDef,
  WorldRegimeAssessment,
  WorldStandingTierDef,
  WorldStoryState,
} from '../types';
import {
  getStandingTierForScore,
  getNextStandingTier,
  resolvePlanetFromCatalog,
  resolvePlanetControllerId,
  resolveFactionDisplayName,
  resolveWorldProfile,
  assessWorldRegime,
  resolveHomeworldPlanetId,
} from './profile';

export function createInitialPlanetRecord(
  planetId: string,
  planetName: string,
  controllerId: string,
  year: number,
  options?: { standing?: number; yearsLived?: number; visits?: number; storyChapter?: 0 | 1 | 2 | 3 }
): PlanetWorldRecord {
  return {
    planetId,
    planetName,
    standing: clamp(options?.standing ?? 0, -100, 100),
    yearsLived: Math.max(0, options?.yearsLived ?? 0),
    visits: Math.max(0, options?.visits ?? 1),
    lastSeenControllerId: controllerId,
    storyChapter: options?.storyChapter ?? 1,
    storyCompleted: false,
    notableMemories: [],
    firstVisitYear: year,
    lastVisitYear: year,
  };
}

export function ensureWorldStoryState(
  state: CharacterState,
  catalog?: GameCatalog
): WorldStoryState {
  const homeworldPlanetId = resolveHomeworldPlanetId(state, catalog);
  const homePlanet = resolvePlanetFromCatalog(homeworldPlanetId, catalog);
  const homeControllerId = resolvePlanetControllerId(state, homeworldPlanetId, catalog);
  const homeControllerName = resolveFactionDisplayName(homeControllerId, catalog);
  const homeProfile = resolveWorldProfile(homePlanet, homeControllerName);
  const homeworldName = homePlanet?.name ?? state.homeworld ?? 'Coruscant';

  const currentPlanetId = state.currentPlanetId || homeworldPlanetId;
  const currentPlanet = resolvePlanetFromCatalog(currentPlanetId, catalog);
  const currentControllerId = resolvePlanetControllerId(state, currentPlanetId, catalog);
  const currentPlanetName = currentPlanet?.name ?? (currentPlanetId === homeworldPlanetId ? homeworldName : currentPlanetId);

  if (state.worldStory) {
    const existingRecords = { ...state.worldStory.worldRecords };
    if (!existingRecords[homeworldPlanetId]) {
      existingRecords[homeworldPlanetId] = createInitialPlanetRecord(
        homeworldPlanetId,
        homeworldName,
        homeControllerId,
        state.currentYear - Math.max(0, state.age),
        { standing: 20, yearsLived: Math.max(0, state.age), visits: 1, storyChapter: 1 }
      );
    }
    if (!existingRecords[currentPlanetId]) {
      existingRecords[currentPlanetId] = createInitialPlanetRecord(
        currentPlanetId,
        currentPlanetName,
        currentControllerId,
        state.currentYear,
        { standing: currentPlanetId === homeworldPlanetId ? 20 : 0, yearsLived: 0, visits: 1, storyChapter: 1 }
      );
    }
    return {
      ...state.worldStory,
      homeworldPlanetId: state.worldStory.homeworldPlanetId || homeworldPlanetId,
      homeworldName: state.worldStory.homeworldName || homeworldName,
      homeworldTraitId: state.worldStory.homeworldTraitId || homeProfile.homeworldTrait.id,
      homeworldTraitName: state.worldStory.homeworldTraitName || homeProfile.homeworldTrait.name,
      worldRecords: existingRecords,
    };
  }

  const birthYear = state.currentYear - Math.max(0, state.age);
  const worldRecords: Record<string, PlanetWorldRecord> = {
    [homeworldPlanetId]: createInitialPlanetRecord(
      homeworldPlanetId,
      homeworldName,
      homeControllerId,
      birthYear,
      {
        standing: 20,
        yearsLived: currentPlanetId === homeworldPlanetId ? Math.max(0, state.age) : Math.max(1, Math.min(state.age, 16)),
        visits: 1,
        storyChapter: 1,
      }
    ),
  };

  if (currentPlanetId !== homeworldPlanetId) {
    worldRecords[currentPlanetId] = createInitialPlanetRecord(
      currentPlanetId,
      currentPlanetName,
      currentControllerId,
      state.currentYear,
      { standing: 0, yearsLived: 1, visits: 1, storyChapter: 1 }
    );
  }

  return {
    homeworldPlanetId,
    homeworldName,
    homeworldTraitId: homeProfile.homeworldTrait.id,
    homeworldTraitName: homeProfile.homeworldTrait.name,
    worldRecords,
    pendingArrival: null,
    lastStoryStepYear: null,
    lastRegimeAlertYear: null,
  };
}

export function getHomeworldRootTrait(
  state: CharacterState,
  catalog?: GameCatalog
): {
  homeworldPlanetId: string;
  homeworldName: string;
  trait: HomeworldRootTraitDef;
  isCurrentlyHome: boolean;
} {
  const ws = ensureWorldStoryState(state, catalog);
  const homePlanet = resolvePlanetFromCatalog(ws.homeworldPlanetId, catalog);
  const homeControllerId = resolvePlanetControllerId(state, ws.homeworldPlanetId, catalog);
  const profile = resolveWorldProfile(homePlanet, resolveFactionDisplayName(homeControllerId, catalog));
  return {
    homeworldPlanetId: ws.homeworldPlanetId,
    homeworldName: ws.homeworldName,
    trait: profile.homeworldTrait,
    isCurrentlyHome: state.currentPlanetId === ws.homeworldPlanetId,
  };
}

export function getCombinedWorldCostDiscounts(
  state: CharacterState,
  planetId: string,
  catalog?: GameCatalog
): {
  rentDiscountPct: number;
  mealDiscountPct: number;
  travelDiscountPct: number;
  standingGainBonusPct: number;
} {
  const ws = ensureWorldStoryState(state, catalog);
  const record = ws.worldRecords[planetId];
  const tier = getStandingTierForScore(record?.standing ?? 0);
  const { trait } = getHomeworldRootTrait(state, catalog);
  const localGrant = state.horizons?.pages[planetId]?.choice === 'public' ? 15 : 0;

  return {
    rentDiscountPct: clamp(localGrant + (tier.rentDiscountPct ?? 0) + (trait.bonuses.rentDiscountPct ?? 0), 0, 40),
    mealDiscountPct: clamp(tier.mealDiscountPct ?? 0, 0, 45),
    travelDiscountPct: clamp(trait.bonuses.travelDiscountPct ?? 0, 0, 30),
    standingGainBonusPct: clamp(trait.bonuses.standingGainBonus ?? 0, 0, 35),
  };
}

export interface ActiveWorldStandingInfo {
  planetId: string;
  planetName: string;
  region: string;
  record: PlanetWorldRecord;
  standing: number;
  tier: WorldStandingTierDef;
  nextTier: WorldStandingTierDef | null;
  progressPct: number;
  isHomeworld: boolean;
  profile: WorldNarrativeProfileDef;
  regime: WorldRegimeAssessment;
  discounts: {
    rentDiscountPct: number;
    mealDiscountPct: number;
    travelDiscountPct: number;
    standingGainBonusPct: number;
  };
}

export function getActiveWorldStandingInfo(
  state: CharacterState,
  planetId: string,
  catalog?: GameCatalog
): ActiveWorldStandingInfo {
  const ws = ensureWorldStoryState(state, catalog);
  const planet = resolvePlanetFromCatalog(planetId, catalog);
  const regime = assessWorldRegime(state, planetId, catalog);
  const profile = resolveWorldProfile(planet, regime.controllerName);
  const record =
    ws.worldRecords[planetId] ??
    createInitialPlanetRecord(
      planetId,
      planet?.name ?? planetId,
      regime.controllerId,
      state.currentYear,
      { standing: 0, yearsLived: 0, visits: 0, storyChapter: 0 }
    );
  const tier = getStandingTierForScore(record.standing);
  const nextTier = getNextStandingTier(tier);
  const progressPct = nextTier
    ? clamp(
        Math.round(((record.standing - tier.minScore) / Math.max(1, nextTier.minScore - tier.minScore)) * 100),
        0,
        100
      )
    : 100;

  return {
    planetId,
    planetName: planet?.name ?? record.planetName,
    region: planet?.region ?? 'Outer Rim',
    record,
    standing: record.standing,
    tier,
    nextTier,
    progressPct,
    isHomeworld: ws.homeworldPlanetId === planetId,
    profile,
    regime,
    discounts: getCombinedWorldCostDiscounts(state, planetId, catalog),
  };
}
