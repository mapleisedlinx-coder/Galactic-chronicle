import { afterInteraction } from './sharedLife';
import { clampInteger as clamp } from './limits';
import { makeUniqueChronicleId } from './chronicleIds';
import {
  canTakeFreeRoutine,
  isOutOfActions,
  markFreeRoutineUsed,
  scaleRewardByMultiplier,
  spendActionPoint,
} from './actionPoints';
import { generateInLawsForSpouse } from './livingGalaxyOverhaul';
import { enforceAttributeHardCaps } from './statGrowth';
import {
  getActiveLivingSpouse,
  isAdultCompanion,
  isKinIneligibleForRomance,
  isLivingSpouseRelationship,
  syncDeepLifeMilestones,
} from './deepLifeEngine';
import type {
  CharacterState,
  ChronicleEntry,
  CurfewLevel,
  DailyLifeCatalogData,
  DailyLifeState,
  DailyRoutineDef,
  DailyRoutineId,
  DailySceneChoiceDef,
  DailySceneChoiceEffects,
  DailySceneDef,
  EraCivicProfileData,
  GameCatalog,
  HobbyId,
  HobbyTrackDef,
  HousingTierId,
  PlanetData,
  PlanetaryFestivalDef,
  PlanetLivingProfileData,
  RelationshipRecord,
  WeddingStyleId,
} from './types';
import { getHousingTierById } from './everydayLife';
import { getCombinedWorldCostDiscounts } from './worldStoryEngine';
import {
  AGE_GATES,
  checkHobbyAccess,
  checkMeetNeighborAccess,
  checkPlanetaryDateAccess,
  checkRoommateAccess,
  getDefaultRoutineIdForAge,
  isRoutineAllowedForAge,
} from './ageAndRoleGates';

const ROUTINE_AGE_BOUNDS: Record<DailyRoutineId, { min: number; max: number }> = {
  family_homestead_care: { min: 0, max: 5 },
  youngling_school_rhythm: { min: 6, max: 11 },
  youth_club_schedule: { min: 12, max: 15 },
  quiet_contemplative: { min: 10, max: 999 },
  garage_tinkerer: { min: 12, max: 999 },
  holo_night_owl: { min: 14, max: 999 },
  dawn_commuter: { min: 16, max: 999 },
  cantina_regular: { min: 18, max: 999 },
};

function normalizeRoutineIdForAge(
  routineId: DailyRoutineId | undefined,
  age: number
): DailyRoutineId {
  if (!routineId) return getDefaultRoutineIdForAge(age);
  const bounds = ROUTINE_AGE_BOUNDS[routineId];
  if (!bounds || age < bounds.min || age > bounds.max) {
    return getDefaultRoutineIdForAge(age);
  }
  return routineId;
}

export const ROOMMATE_RENT_DISCOUNT_RATIO = 0.35;
export const MEET_NEIGHBOR_COST = 40;
export const ROOMMATE_ELIGIBLE_HOUSING: ReadonlySet<HousingTierId> = new Set([
  'spacer_berth',
  'sector_apartment',
]);

export interface WeddingStyleOption {
  id: WeddingStyleId;
  name: string;
  cost: number;
  moraleDelta: number;
  repDelta: number;
  affinityDelta: number;
  description: string;
}

export const WEDDING_STYLE_OPTIONS: WeddingStyleOption[] = [
  {
    id: 'intimate_rite',
    name: 'Intimate Local Rite',
    cost: 250,
    moraleDelta: 12,
    repDelta: 2,
    affinityDelta: 14,
    description: 'Private vows before parents, roommates, and closest friends.',
  },
  {
    id: 'cantina_banquet',
    name: 'Cantina Feast & Band',
    cost: 900,
    moraleDelta: 18,
    repDelta: 6,
    affinityDelta: 18,
    description: 'Reserve your favorite local cantina with modal music and endless rounds.',
  },
  {
    id: 'planetary_gala',
    name: 'Grand Planetary Gala',
    cost: 2600,
    moraleDelta: 24,
    repDelta: 12,
    affinityDelta: 22,
    description: 'A luminous sector-wide celebration remembered across local HoloNet feeds.',
  },
];

export interface PlanetaryLivingAlmanac {
  planetId: string;
  planetName: string;
  region: string;
  weather: string;
  streetSight: string;
  housingName: string;
  housingView: string;
  curfewLevel: CurfewLevel;
  curfewLabel: string;
  patrolPresence: string;
  trendingHoloDrama: string;
  streetMood: string;
  cantinaName: string;
  localCustoms: string;
  localDish: PlanetLivingProfileData['localDish'];
  dateSpot: PlanetLivingProfileData['dateSpot'];
  weddingTradition: PlanetLivingProfileData['weddingTradition'];
  activeFestival: PlanetaryFestivalDef | null;
  roommate: RelationshipRecord | null;
  effectiveAnnualRent: number;
  rentSavings: number;
  sensoryDispatch: string;
}

export interface ResolvedDailySceneView {
  id: string;
  category: DailySceneDef['category'];
  categoryLabel: string;
  title: string;
  prompt: string;
  choices: Array<
    DailySceneChoiceDef & {
      checkChancePct: number | null;
    }
  >;
}

const DEFAULT_DAILY_LIFE_STATE: DailyLifeState = {
  routineId: 'dawn_commuter',
  roommateRelationshipId: null,
  hobbyMastery: {
    swoop_racing: 0,
    sabacc_nights: 0,
    holodramas: 0,
    tinkering: 0,
  },
  resolvedSceneYear: null,
  lastSceneSummary: null,
  lastMealYear: null,
  lastFestivalYear: null,
  lastHobbyYear: null,
  lastDateYear: null,
  lastNeighborYear: null,
  weddingHistory: [],
};

function isParentRel(rel: RelationshipRecord): boolean {
  return rel.role === 'Parent' || rel.role === 'Guardian';
}

function applyFactionRepDelta(
  factionRep: Record<string, number>,
  factionId: string,
  delta: number
): Record<string, number> {
  if (!delta) return factionRep;
  return {
    ...factionRep,
    [factionId]: clamp((factionRep[factionId] ?? 0) + delta, -100, 100),
  };
}

function hashSeed(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function makeChronicle(
  state: CharacterState,
  prefix: string,
  type: ChronicleEntry['type'],
  title: string,
  body: string
): ChronicleEntry {
  return {
    id: makeUniqueChronicleId(prefix, state.currentYear, state.chronicle, state.age),
    year: state.currentYear,
    age: state.age,
    type,
    title,
    body,
  };
}

export function ensureDailyLifeState(state: CharacterState): DailyLifeState {
  const age = state.age ?? 18;
  const existing = state.dailyLife;
  if (!existing) {
    return {
      ...DEFAULT_DAILY_LIFE_STATE,
      routineId: getDefaultRoutineIdForAge(age),
      hobbyMastery: { ...DEFAULT_DAILY_LIFE_STATE.hobbyMastery },
      weddingHistory: [],
    };
  }
  return {
    routineId: normalizeRoutineIdForAge(existing.routineId, age),
    roommateRelationshipId:
      age >= AGE_GATES.ROOMMATE_SHARING ? existing.roommateRelationshipId ?? null : null,
    hobbyMastery: {
      swoop_racing: existing.hobbyMastery?.swoop_racing ?? 0,
      sabacc_nights: existing.hobbyMastery?.sabacc_nights ?? 0,
      holodramas: existing.hobbyMastery?.holodramas ?? 0,
      tinkering: existing.hobbyMastery?.tinkering ?? 0,
    },
    resolvedSceneYear: existing.resolvedSceneYear ?? null,
    lastSceneSummary: existing.lastSceneSummary ?? null,
    lastMealYear: existing.lastMealYear ?? null,
    lastFestivalYear: existing.lastFestivalYear ?? null,
    lastHobbyYear: existing.lastHobbyYear ?? null,
    lastDateYear: existing.lastDateYear ?? null,
    lastNeighborYear: existing.lastNeighborYear ?? null,
    weddingHistory: Array.isArray(existing.weddingHistory) ? existing.weddingHistory : [],
  };
}

function getDailyLifeData(catalog?: GameCatalog): DailyLifeCatalogData | null {
  return catalog?.dailyLife ?? null;
}

function resolveCurrentPlanet(state: CharacterState, catalog?: GameCatalog): PlanetData | null {
  if (!catalog?.planets?.length) return null;
  return (
    catalog.planets.find((p) => p.id === state.currentPlanetId) ??
    catalog.planets.find((p) => p.name.toLowerCase() === state.homeworld.toLowerCase()) ??
    catalog.planets[0] ??
    null
  );
}

export function getPlanetLivingProfile(
  planet: PlanetData | null,
  catalog?: GameCatalog
): PlanetLivingProfileData {
  const data = getDailyLifeData(catalog);
  if (data) {
    if (planet && data.planetProfiles[planet.id]) {
      return data.planetProfiles[planet.id];
    }
    if (planet && data.regionFallbacks[planet.region]) {
      return data.regionFallbacks[planet.region];
    }
    if (data.regionFallbacks['Outer Rim']) {
      return data.regionFallbacks['Outer Rim'];
    }
  }
  return {
    weatherOptions: ['Clear Starport Horizon'],
    localDish: {
      name: 'Spiced Spacer Stew & Caf',
      price: 35,
      description: 'Warm starport comfort food served fresh from the corner stall.',
      healthDelta: 3,
      moraleDelta: 4,
    },
    streetSights: ['Freighters drift above local market canopies as commuters bustle past.'],
    cantinaName: 'Starport Commons Cantina',
    dateSpot: {
      title: 'Evening Starport Overlook',
      description: 'Watch starliners arc into hyperspace beneath twilight clouds.',
      cost: 110,
    },
    weddingTradition: {
      name: 'Starlight Lantern Vows',
      vowSnippet: 'Through every hyperlane and season, we share one home.',
      description: 'A heartfelt vows exchange beneath open evening skies.',
    },
    localCustoms: 'Treat local mechanics fairly and always check the weather beacon.',
    neighborNames: [
      { name: 'Kael Voss', occupation: 'Dock Technician', species: 'Human' },
    ],
  };
}

export function getEraCivicProfile(
  eraId: string,
  catalog?: GameCatalog
): EraCivicProfileData {
  const data = getDailyLifeData(catalog);
  if (data?.eraCivicProfiles[eraId]) {
    return data.eraCivicProfiles[eraId];
  }
  return {
    curfewLevel: 'open',
    curfewLabel: 'Standard Civic Watch',
    patrolPresence: 'Local planetary security constables',
    trendingHoloDrama: 'The Rim Runners',
    streetMood: 'Everyday commerce hums along the transit concourses.',
  };
}

export function getActivePlanetFestival(
  planet: PlanetData | null,
  state: CharacterState,
  catalog?: GameCatalog
): PlanetaryFestivalDef | null {
  const data = getDailyLifeData(catalog);
  if (!data || !planet) return null;
  const absYear = Math.abs(state.currentYear);

  // Prefer planet-specific or era-specific festivals before broad regional festivals
  const matching = data.festivals.filter((fest) => {
    const mod = Math.max(1, fest.yearMod);
    if (absYear % mod !== fest.yearOffset % mod) return false;
    if (fest.eraIds && fest.eraIds.length > 0 && !fest.eraIds.includes(state.eraId)) {
      return false;
    }
    if (fest.planetIds && fest.planetIds.length > 0 && !fest.planetIds.includes(planet.id)) {
      return false;
    }
    if (fest.regions && fest.regions.length > 0 && !fest.regions.includes(planet.region)) {
      return false;
    }
    return true;
  });

  if (matching.length === 0) return null;
  matching.sort((a, b) => {
    const aSpecific = (a.planetIds?.length ? 2 : 0) + (a.eraIds?.length ? 1 : 0);
    const bSpecific = (b.planetIds?.length ? 2 : 0) + (b.eraIds?.length ? 1 : 0);
    return bSpecific - aSpecific;
  });
  return matching[0];
}

export function getActiveRoommate(state: CharacterState): RelationshipRecord | null {
  const daily = ensureDailyLifeState(state);
  if (!daily.roommateRelationshipId) return null;
  const rel = state.relationships.find((r) => r.id === daily.roommateRelationshipId) ?? null;
  if (!rel || rel.isChild || isParentRel(rel) || rel.alive === false) return null;
  if (rel.currentPlanetId && rel.currentPlanetId !== state.currentPlanetId) return null;
  return rel;
}

export function getEffectiveAnnualHousingCost(
  state: CharacterState,
  catalog?: GameCatalog
): {
  baseCost: number;
  effectiveCost: number;
  rentSavings: number;
  hasRoommateSplit: boolean;
} {
  const tier = getHousingTierById(state.housingTierId);
  const roommate = getActiveRoommate(state);
  const eligible =
    Boolean(roommate) &&
    ROOMMATE_ELIGIBLE_HOUSING.has(tier.id) &&
    tier.annualCost > 0;
  const worldDiscounts = getCombinedWorldCostDiscounts(state, state.currentPlanetId, catalog);
  const worldDiscountRatio = Math.min(0.4, (worldDiscounts.rentDiscountPct ?? 0) / 100);
  const roommateRatio = eligible ? ROOMMATE_RENT_DISCOUNT_RATIO : 0;
  const totalDiscountRatio = Math.min(0.55, roommateRatio + worldDiscountRatio);
  const rentSavings = Math.round(tier.annualCost * totalDiscountRatio);
  return {
    baseCost: tier.annualCost,
    effectiveCost: Math.max(0, tier.annualCost - rentSavings),
    rentSavings,
    hasRoommateSplit: eligible,
  };
}

export function getPlanetaryLivingAlmanac(
  state: CharacterState,
  catalog?: GameCatalog
): PlanetaryLivingAlmanac {
  const planet = resolveCurrentPlanet(state, catalog);
  const profile = getPlanetLivingProfile(planet, catalog);
  const eraCivic = getEraCivicProfile(state.eraId, catalog);
  const data = getDailyLifeData(catalog);
  const housing = getHousingTierById(state.housingTierId);
  const rentInfo = getEffectiveAnnualHousingCost(state, catalog);
  const roommate = getActiveRoommate(state);
  const activeFestival = getActivePlanetFestival(planet, state, catalog);

  const seed = hashSeed(`${planet?.id ?? state.currentPlanetId}:${state.currentYear}:${state.age}`);
  const weather = profile.weatherOptions[seed % profile.weatherOptions.length] ?? profile.weatherOptions[0];
  const streetSight =
    profile.streetSights[(seed >>> 3) % profile.streetSights.length] ?? profile.streetSights[0];
  const housingView =
    data?.housingViews[housing.id] ??
    'You look out from your living quarters at the passing lights of the spaceport.';

  // Escalate civic curfew if the planet is actively under orbital siege
  const localSiege = (state.activeSieges ?? []).find((s) => s.planetId === (planet?.id ?? state.currentPlanetId));
  const curfewLevel: CurfewLevel = localSiege
    ? 'martial'
    : eraCivic.curfewLevel;
  const curfewLabel = localSiege
    ? localSiege.blockadeActive
      ? 'Orbital Blockade & Emergency Blackout'
      : 'Siege Front Martial Law'
    : eraCivic.curfewLabel;

  const sensoryDispatch = activeFestival
    ? `${housingView} Outside, ${weather.toLowerCase()} frames ${activeFestival.name} banners across ${planet?.name ?? state.homeworld}—${streetSight}`
    : `${housingView} ${streetSight}`;

  const worldDiscounts = getCombinedWorldCostDiscounts(state, planet?.id ?? state.currentPlanetId, catalog);
  const discountedLocalDish =
    worldDiscounts.mealDiscountPct > 0
      ? {
          ...profile.localDish,
          price: Math.max(5, Math.round(profile.localDish.price * (1 - worldDiscounts.mealDiscountPct / 100))),
        }
      : profile.localDish;

  return {
    planetId: planet?.id ?? state.currentPlanetId,
    planetName: planet?.name ?? state.homeworld,
    region: planet?.region ?? 'Outer Rim',
    weather,
    streetSight,
    housingName: housing.name,
    housingView,
    curfewLevel,
    curfewLabel,
    patrolPresence: eraCivic.patrolPresence,
    trendingHoloDrama: eraCivic.trendingHoloDrama,
    streetMood: eraCivic.streetMood,
    cantinaName: profile.cantinaName,
    localCustoms: profile.localCustoms,
    localDish: discountedLocalDish,
    dateSpot: profile.dateSpot,
    weddingTradition: profile.weddingTradition,
    activeFestival,
    roommate,
    effectiveAnnualRent: rentInfo.effectiveCost,
    rentSavings: rentInfo.rentSavings,
    sensoryDispatch,
  };
}

const SCENE_CATEGORY_LABELS: Record<DailySceneDef['category'], string> = {
  checkpoint_law: 'Local Law & Checkpoint',
  street_encounter: 'Street Encounter',
  cantina_life: 'Cantina & Regulars',
  hobby_moment: 'Local Pastime',
  roommate_home: 'Home & Roommate',
  festival_moment: 'Planetary Festival',
  family_childhood: 'Family & Childhood',
};

function interpolateSceneText(text: string, almanac: PlanetaryLivingAlmanac): string {
  return text
    .replace(/\{planet\}/g, almanac.planetName)
    .replace(/\{weather\}/g, almanac.weather.toLowerCase())
    .replace(/\{curfew\}/g, almanac.curfewLabel)
    .replace(/\{cantina\}/g, almanac.cantinaName)
    .replace(/\{dish\}/g, almanac.localDish.name)
    .replace(/\{holodrama\}/g, almanac.trendingHoloDrama)
    .replace(/\{roommate\}/g, almanac.roommate?.name ?? 'your neighbor')
    .replace(/\{festival\}/g, almanac.activeFestival?.name ?? 'the local festival');
}

function computeChoiceCheckChance(
  state: CharacterState,
  statCheck?: DailySceneChoiceDef['statCheck']
): number | null {
  if (!statCheck) return null;
  const val = state.stats[statCheck.stat] ?? 30;
  return clamp(55 + (val - statCheck.threshold) * 2.2, 20, 96);
}

export function getAnnualSliceOfLifeScene(
  state: CharacterState,
  catalog?: GameCatalog
): ResolvedDailySceneView | null {
  if (!state.alive || state.prison) return null;
  const daily = ensureDailyLifeState(state);
  if (daily.resolvedSceneYear === state.currentYear) return null;

  const data = getDailyLifeData(catalog);
  if (!data || data.scenes.length === 0) return null;

  const almanac = getPlanetaryLivingAlmanac(state, catalog);
  const eligible = data.scenes.filter((scene) => {
    if (scene.minAge !== undefined && state.age < scene.minAge) return false;
    if (scene.maxAge !== undefined && state.age > scene.maxAge) return false;
    if (scene.requiresFestival && !almanac.activeFestival) return false;
    if (scene.requiresRoommate && !almanac.roommate) return false;
    if (scene.requiresCurfew && !scene.requiresCurfew.includes(almanac.curfewLevel)) {
      return false;
    }
    return true;
  });

  if (eligible.length === 0) return null;

  // Give high contextual priority to childhood family scenes for minors, or Festival / Roommate / Curfew checkpoints for adults
  const seed = hashSeed(`${state.id}:${almanac.planetId}:${state.currentYear}:${state.age}:scene`);
  let chosen: DailySceneDef;

  const childhoodScenes = eligible.filter((s) => s.category === 'family_childhood');
  const festivalScene = eligible.find((s) => s.requiresFestival);
  const roommateScene = eligible.find((s) => s.requiresRoommate);
  const checkpointScenes = eligible.filter((s) => s.requiresCurfew && s.requiresCurfew.length > 0);

  if (state.age < 12 && childhoodScenes.length > 0) {
    chosen = childhoodScenes[seed % childhoodScenes.length];
  } else if (state.age < 16 && childhoodScenes.length > 0 && seed % 2 === 0) {
    chosen = childhoodScenes[seed % childhoodScenes.length];
  } else if (festivalScene && seed % 3 === 0) {
    chosen = festivalScene;
  } else if (roommateScene && seed % 4 === 1) {
    chosen = roommateScene;
  } else if (checkpointScenes.length > 0 && (almanac.curfewLevel === 'curfew' || almanac.curfewLevel === 'martial') && seed % 2 === 0) {
    chosen = checkpointScenes[seed % checkpointScenes.length];
  } else {
    chosen = eligible[seed % eligible.length];
  }

  return {
    id: chosen.id,
    category: chosen.category,
    categoryLabel: SCENE_CATEGORY_LABELS[chosen.category] ?? 'Everyday Life',
    title: interpolateSceneText(chosen.title, almanac),
    prompt: interpolateSceneText(chosen.prompt, almanac),
    choices: chosen.choices.map((c) => ({
      ...c,
      label: interpolateSceneText(c.label, almanac),
      successText: interpolateSceneText(c.successText, almanac),
      failText: interpolateSceneText(c.failText, almanac),
      checkChancePct: computeChoiceCheckChance(state, c.statCheck),
    })),
  };
}

function applySceneEffects(
  state: CharacterState,
  effects: DailySceneChoiceEffects
): { nextState: CharacterState; deltaTags: string[] } {
  const deltaTags: string[] = [];
  const nextStats = { ...state.stats };
  let credits = state.credits;
  let factionRep = state.factionRep;
  let heat = state.galactic_heat;
  let relationships = state.relationships;
  const daily = ensureDailyLifeState(state);

  if (effects.credits) {
    credits = Math.max(0, credits + effects.credits);
    deltaTags.push(`${effects.credits > 0 ? '+' : ''}${effects.credits} cr`);
  }
  if (effects.health) {
    nextStats.health = clamp(nextStats.health + effects.health, 1, 100);
    deltaTags.push(`${effects.health > 0 ? '+' : ''}${effects.health} Health`);
  }
  if (effects.morale) {
    nextStats.morale = clamp(nextStats.morale + effects.morale, 0, 100);
    deltaTags.push(`${effects.morale > 0 ? '+' : ''}${effects.morale} Morale`);
  }
  if (effects.intellect) {
    nextStats.intellect = clamp(nextStats.intellect + effects.intellect, 0, 100);
    deltaTags.push(`${effects.intellect > 0 ? '+' : ''}${effects.intellect} Intellect`);
  }
  if (effects.combat) {
    nextStats.combat = clamp(nextStats.combat + effects.combat, 0, 100);
    deltaTags.push(`${effects.combat > 0 ? '+' : ''}${effects.combat} Combat`);
  }
  if (effects.charisma) {
    nextStats.charisma = clamp(nextStats.charisma + effects.charisma, 0, 100);
    deltaTags.push(`${effects.charisma > 0 ? '+' : ''}${effects.charisma} Charisma`);
  }
  if (effects.reputation) {
    factionRep = applyFactionRepDelta(factionRep, state.factionId, effects.reputation);
    deltaTags.push(`${effects.reputation > 0 ? '+' : ''}${effects.reputation} Rep`);
  }
  if (effects.heat) {
    heat = clamp(heat + effects.heat, 0, 100);
    deltaTags.push(`${effects.heat > 0 ? '+' : ''}${effects.heat} Heat`);
  }
  if (effects.roommateAffinity && daily.roommateRelationshipId) {
    relationships = relationships.map((r) =>
      r.id === daily.roommateRelationshipId
        ? { ...r, affinity: clamp(r.affinity + effects.roommateAffinity!, 0, 100) }
        : r
    );
    deltaTags.push(`+${effects.roommateAffinity} Roommate Bond`);
  }

  return {
    nextState: enforceAttributeHardCaps({
      ...state,
      credits,
      factionRep,
      galactic_heat: heat,
      stats: nextStats,
      relationships,
    }),
    deltaTags,
  };
}

export function resolveSliceOfLifeScene(
  state: CharacterState,
  sceneId: string,
  choiceId: string,
  catalog?: GameCatalog,
  rng: () => number = Math.random
): { state: CharacterState; success: boolean; passed: boolean; message: string } {
  const activeScene = getAnnualSliceOfLifeScene(state, catalog);
  if (!activeScene || activeScene.id !== sceneId) {
    return {
      state,
      success: false,
      passed: false,
      message: 'This year’s slice-of-life scene has already been resolved.',
    };
  }
  const choice = activeScene.choices.find((c) => c.id === choiceId);
  if (!choice) {
    return { state, success: false, passed: false, message: 'Choice not found.' };
  }
  const upfrontCost = Math.max(0, choice.creditCost ?? 0);
  if (upfrontCost > 0 && state.credits < upfrontCost) {
    return {
      state,
      success: false,
      passed: false,
      message: `Need ${upfrontCost.toLocaleString()} cr for this choice.`,
    };
  }

  const passed =
    choice.checkChancePct === null ? true : rng() * 100 < choice.checkChancePct;
  const effects = passed ? choice.successEffects : choice.failEffects;
  const narrative = passed ? choice.successText : choice.failText;
  const { nextState, deltaTags } = applySceneEffects(state, effects);
  const daily = ensureDailyLifeState(nextState);

  const summary =
    deltaTags.length > 0 ? `${narrative} (${deltaTags.join(' · ')})` : narrative;

  const entry = makeChronicle(
    nextState,
    'daily_scene',
    'life',
    activeScene.title,
    summary
  );

  return {
    state: enforceAttributeHardCaps({
      ...nextState,
      dailyLife: {
        ...daily,
        resolvedSceneYear: state.currentYear,
        lastSceneSummary: summary,
      },
      chronicle: [entry, ...nextState.chronicle],
    }),
    success: true,
    passed,
    message: summary,
  };
}

export function getDailyRoutines(catalog?: GameCatalog): DailyRoutineDef[] {
  return getDailyLifeData(catalog)?.routines ?? [];
}

export function selectDailyRoutine(
  state: CharacterState,
  routineId: DailyRoutineId,
  catalog?: GameCatalog
): { state: CharacterState; success: boolean; message: string } {
  const routines = getDailyRoutines(catalog);
  const found = routines.find((r) => r.id === routineId);
  if (!found) {
    return { state, success: false, message: 'Routine not found.' };
  }
  if (!isRoutineAllowedForAge(found, state.age)) {
    const min = found.minAge ?? 0;
    const max = found.maxAge ?? 999;
    const msg =
      state.age < min
        ? `${found.name} requires Age ${min}+.`
        : `${found.name} is a childhood routine (Ages ${min}–${max}).`;
    return { state, success: false, message: msg };
  }
  const daily = ensureDailyLifeState(state);
  if (daily.routineId === routineId) {
    return { state, success: true, message: `Already living by the ${found.name} routine.` };
  }
  return {
    state: {
      ...state,
      dailyLife: {
        ...daily,
        routineId,
      },
    },
    success: true,
    message: `Daily rhythm set to ${found.name} (${found.annualEffectSummary}).`,
  };
}

export function applyAnnualDailyRoutineEffects(
  state: CharacterState,
  catalog?: GameCatalog
): { state: CharacterState; routineSummary: string | null } {
  if (!state.alive || state.prison) return { state, routineSummary: null };
  const daily = ensureDailyLifeState(state);
  const routine = getDailyRoutines(catalog).find((r) => r.id === daily.routineId);
  if (!routine) return { state, routineSummary: null };

  const d = routine.annualDeltas;
  const nextStats = { ...state.stats };
  let credits = state.credits;
  let forceLevel = state.forceLevel;

  if (d.health) nextStats.health = clamp(nextStats.health + d.health, 1, 100);
  if (d.morale) nextStats.morale = clamp(nextStats.morale + d.morale, 0, 100);
  if (d.intellect) nextStats.intellect = clamp(nextStats.intellect + d.intellect, 0, 100);
  if (d.charisma) nextStats.charisma = clamp(nextStats.charisma + d.charisma, 0, 100);
  if (d.credits) credits = Math.max(0, credits + d.credits);
  if (d.forceIfSensitive && state.forceSensitive) {
    forceLevel = clamp(forceLevel + d.forceIfSensitive, 0, 100);
  }

  return {
    state: enforceAttributeHardCaps({
      ...state,
      stats: nextStats,
      credits,
      forceLevel,
    }),
    routineSummary: `${routine.name}: ${routine.annualEffectSummary}`,
  };
}

export function enjoyLocalPlanetaryMeal(
  state: CharacterState,
  catalog?: GameCatalog
): { state: CharacterState; success: boolean; message: string } {
  if (!state.alive || state.prison) {
    return { state, success: false, message: 'Cannot visit local cantinas while detained.' };
  }
  const daily = ensureDailyLifeState(state);
  const mealCheck = canTakeFreeRoutine(state, 'meal');
  if (!mealCheck.allowed || daily.lastMealYear === state.currentYear) {
    return {
      state,
      success: false,
      message: mealCheck.message ?? 'You already enjoyed your signature local meal this year.',
    };
  }
  const almanac = getPlanetaryLivingAlmanac(state, catalog);
  const dish = almanac.localDish;
  const isChildFamilyMeal = state.age < AGE_GATES.ADULT_ROUTINES;
  const worldDiscounts = getCombinedWorldCostDiscounts(state, state.currentPlanetId, catalog);
  const mealDiscountPct = worldDiscounts.mealDiscountPct ?? 0;
  const cost = dish.price;

  if (state.credits < cost) {
    return {
      state,
      success: false,
      message: `Need ${cost} cr for ${dish.name}.`,
    };
  }

  const nextStats = {
    ...state.stats,
    health: clamp(state.stats.health + dish.healthDelta, 1, 100),
    morale: clamp(state.stats.morale + dish.moraleDelta, 0, 100),
  };
  const regularNote = mealDiscountPct > 0 ? ` (${mealDiscountPct}% local-standing discount)` : '';
  const body = isChildFamilyMeal
    ? `Shared a warm family meal of ${dish.name} from ${almanac.cantinaName} on ${almanac.planetName} (-${cost} cr${regularNote}, +${dish.healthDelta} Health, +${dish.moraleDelta} Morale).`
    : `Stopped by ${almanac.cantinaName} on ${almanac.planetName} for ${dish.name} (-${cost} cr${regularNote}, +${dish.healthDelta} Health, +${dish.moraleDelta} Morale).`;
  const title = isChildFamilyMeal
    ? `Family Table: ${dish.name}`
    : `Local Table: ${almanac.cantinaName}`;

  const marked = markFreeRoutineUsed(
    enforceAttributeHardCaps({
      ...state,
      credits: state.credits - cost,
      stats: nextStats,
      dailyLife: {
        ...daily,
        lastMealYear: state.currentYear,
      },
      chronicle: [
        makeChronicle(state, 'local_meal', 'life', title, body),
        ...state.chronicle,
      ],
    }),
    'meal'
  );
  return {
    state: marked,
    success: true,
    message: `${body} (Free Annual Meal · 0 AP)`,
  };
}

export function celebrateActiveFestival(
  state: CharacterState,
  catalog?: GameCatalog
): { state: CharacterState; success: boolean; message: string } {
  if (!state.alive || state.prison) {
    return { state, success: false, message: 'Unable to attend public festivals right now.' };
  }
  const daily = ensureDailyLifeState(state);
  if (daily.lastFestivalYear === state.currentYear) {
    return { state, success: false, message: 'You already celebrated this year’s planetary festival.' };
  }
  const almanac = getPlanetaryLivingAlmanac(state, catalog);
  const festival = almanac.activeFestival;
  if (!festival) {
    return { state, success: false, message: 'No major planetary festival is active this cycle.' };
  }
  const isChildFamilyOuting = state.age < AGE_GATES.ADULT_ROUTINES;
  const cost = festival.cost;

  if (state.credits < cost) {
    return { state, success: false, message: `Need ${cost} cr to join ${festival.name}.` };
  }

  const nextRelationships = state.relationships.map((rel) =>
    !rel.currentPlanetId || rel.currentPlanetId === state.currentPlanetId
      ? { ...rel, affinity: clamp(rel.affinity + festival.affinityDelta, 0, 100) }
      : rel
  );

  const nextStats = {
    ...state.stats,
    morale: clamp(state.stats.morale + festival.moraleDelta, 0, 100),
    charisma: clamp(state.stats.charisma + 2, 0, 100),
  };

  const body = isChildFamilyOuting
    ? `Attended the daytime ${festival.name} family outing on ${almanac.planetName} with loved ones (-${cost} cr, +${festival.moraleDelta} Morale, +2 Charisma, +${festival.affinityDelta} family bonds).`
    : `Celebrated ${festival.name} across ${almanac.planetName} with local music, food stalls, and loved ones (-${cost} cr, +${festival.moraleDelta} Morale, +2 Charisma, +${festival.affinityDelta} local bonds).`;

  return {
    state: enforceAttributeHardCaps({
      ...state,
      credits: state.credits - cost,
      stats: nextStats,
      relationships: nextRelationships,
      dailyLife: {
        ...daily,
        lastFestivalYear: state.currentYear,
      },
      chronicle: [
        makeChronicle(state, 'festival', 'life', `${festival.name} on ${almanac.planetName}`, body),
        ...state.chronicle,
      ],
    }),
    success: true,
    message: body,
  };
}

export function getHobbyTracks(catalog?: GameCatalog): HobbyTrackDef[] {
  return getDailyLifeData(catalog)?.hobbies ?? [];
}

export function getHobbyMasteryRank(xp: number): {
  title: string;
  tier: number;
  nextThreshold: number | null;
} {
  if (xp >= 80) return { title: 'Local Legend', tier: 4, nextThreshold: null };
  if (xp >= 50) return { title: 'Circuit Veteran', tier: 3, nextThreshold: 80 };
  if (xp >= 22) return { title: 'Regular', tier: 2, nextThreshold: 50 };
  return { title: 'Novice', tier: 1, nextThreshold: 22 };
}

export function practiceHobby(
  state: CharacterState,
  hobbyId: HobbyId,
  catalog?: GameCatalog,
  rng: () => number = Math.random
): { state: CharacterState; success: boolean; message: string } {
  if (!state.alive || state.prison) {
    return { state, success: false, message: 'Cannot pursue hobbies while detained.' };
  }
  if (isOutOfActions(state)) {
    return { state, success: false, message: 'No actions remaining this year.' };
  }
  const track = getHobbyTracks(catalog).find((h) => h.id === hobbyId);
  if (!track) {
    return { state, success: false, message: 'Hobby track not found.' };
  }
  const hobbyGate = checkHobbyAccess(track, state.age);
  if (!hobbyGate.allowed) {
    return {
      state,
      success: false,
      message: `${track.name} ${hobbyGate.reason?.toLowerCase() ?? 'is locked at your current age.'}`,
    };
  }
  if (state.credits < track.cost) {
    return { state, success: false, message: `Need ${track.cost} cr for ${track.name}.` };
  }

  const daily = ensureDailyLifeState(state);
  const almanac = getPlanetaryLivingAlmanac(state, catalog);
  const prevXp = daily.hobbyMastery[hobbyId] ?? 0;
  const prevRank = getHobbyMasteryRank(prevXp);

  const statVal = state.stats[track.primaryStat] ?? 30;
  const winOdds = clamp(42 + statVal * 0.45 + prevXp * 0.3, 25, 92);
  const won = track.winCredits > 0 ? rng() * 100 < winOdds : true;

  const payout =
    track.winCredits > 0 && won
      ? Math.round(track.winCredits * (1 + prevXp * 0.008))
      : 0;

  let headline = '';
  let detail = '';
  if (hobbyId === 'swoop_racing') {
    headline = `Swoop Heat on ${almanac.planetName}`;
    detail = won
      ? `You nailed the canyon chicane under ${almanac.weather.toLowerCase()} and took the checkered flag (+${payout - track.cost} net cr, +2 Combat, +${track.baseMorale + 2} Morale).`
      : `Your repulsor stabilizer drifted wide on lap three, costing ${track.cost} cr entry—but you learned the circuit (+1 Combat, +${track.baseMorale} Morale).`;
  } else if (hobbyId === 'sabacc_nights') {
    headline = `Sabacc Night at ${almanac.cantinaName}`;
    detail = won
      ? `You held an Idiot's Array through the final shift at ${almanac.cantinaName} and dragged a crisp pot (+${payout - track.cost} net cr, +2 Charisma, +${track.baseMorale + 2} Morale).`
      : `A veteran spacer out-bluffed your Corellian Spike hand (-${track.cost} cr buy-in, +1 Charisma, +${track.baseMorale} Morale).`;
  } else if (hobbyId === 'holodramas') {
    headline = `Holo-Drama & Music Night`;
    detail = `Caught the latest arc of "${almanac.trendingHoloDrama}" and swapped theories with fans at ${almanac.cantinaName} (-${track.cost} cr, +${track.baseMorale + 2} Morale, +2 Charisma).`;
  } else {
    headline = `Garage Tinkering & Salvage`;
    detail = won
      ? `Restored a burnt-out astromech motivator and sold spare couplings on ${almanac.planetName} (+${payout - track.cost} net cr, +2 Intellect, +${track.baseMorale + 2} Morale).`
      : `Spent a satisfying evening soldering speeder relays and organizing tools (-${track.cost} cr parts, +1 Intellect, +${track.baseMorale} Morale).`;
  }

  const apSpend = spendActionPoint(state, `hobby:${hobbyId}`);
  if (!apSpend.allowed) {
    return { state, success: false, message: apSpend.message };
  }
  const scaledPayout = scaleRewardByMultiplier(payout, apSpend.multiplier);
  const adjustedCredits = Math.max(0, state.credits - track.cost + scaledPayout);
  const scaledXpGain = Math.max(1, scaleRewardByMultiplier(track.xpPerSession, apSpend.multiplier));
  const adjustedXp = clamp(prevXp + scaledXpGain, 0, 100);
  const adjustedRank = getHobbyMasteryRank(adjustedXp);
  const adjustedStats = { ...apSpend.state.stats };
  const moraleGain = scaleRewardByMultiplier(track.baseMorale + (won ? 2 : 0), apSpend.multiplier);
  const primaryGain = Math.max(1, scaleRewardByMultiplier(won ? 2 : 1, apSpend.multiplier));
  adjustedStats.morale = clamp(adjustedStats.morale + moraleGain, 0, 100);
  adjustedStats[track.primaryStat] = clamp(adjustedStats[track.primaryStat] + primaryGain, 0, 100);

  if (adjustedRank.tier > prevRank.tier) {
    detail += ` Reached ${adjustedRank.title} mastery in ${track.name}!`;
  }
  if ((apSpend.priorUses > 0 || apSpend.overtimePenaltyApplied) && apSpend.multiplier < 1) {
    const tag = apSpend.priorUses > 0 ? `Repeat ${apSpend.nextUseNumber}/yr` : 'Overtime #2';
    detail += ` (${tag} · ${Math.round(apSpend.multiplier * 100)}% gain)`;
  }

  return {
    state: enforceAttributeHardCaps({
      ...apSpend.state,
      credits: adjustedCredits,
      stats: adjustedStats,
      factionRep: applyFactionRepDelta(
        apSpend.state.factionRep,
        state.factionId,
        adjustedRank.tier > prevRank.tier ? 3 : 1
      ),
      dailyLife: {
        ...daily,
        lastHobbyYear: state.currentYear,
        hobbyMastery: {
          ...daily.hobbyMastery,
          [hobbyId]: adjustedXp,
        },
      },
      chronicle: [
        makeChronicle(state, `hobby_${hobbyId}`, 'life', headline, detail),
        ...state.chronicle,
      ],
    }),
    success: true,
    message: detail,
  };
}

export function meetLocalNeighbor(
  state: CharacterState,
  catalog?: GameCatalog,
  rng: () => number = Math.random
): { state: CharacterState; success: boolean; message: string } {
  if (!state.alive || state.prison) {
    return { state, success: false, message: 'Cannot meet local neighbors right now.' };
  }
  const neighborGate = checkMeetNeighborAccess(state.age);
  if (!neighborGate.allowed) {
    return { state, success: false, message: neighborGate.reason! };
  }
  const daily = ensureDailyLifeState(state);
  if (daily.lastNeighborYear === state.currentYear) {
    return { state, success: false, message: 'You already made a new neighborhood acquaintance this year.' };
  }
  const almanac = getPlanetaryLivingAlmanac(state, catalog);
  const planet = resolveCurrentPlanet(state, catalog);
  const profile = getPlanetLivingProfile(planet, catalog);

  const existingNames = new Set(state.relationships.map((r) => r.name.toLowerCase()));
  const candidates = profile.neighborNames.filter(
    (n) => !existingNames.has(n.name.toLowerCase())
  );
  const picked =
    candidates.length > 0
      ? candidates[Math.floor(rng() * candidates.length) % candidates.length]
      : {
          name: `${profile.neighborNames[0]?.name.split(' ')[0] ?? 'Renn'} ${['Korr', 'Vane', 'Solis', 'Tane'][Math.floor(rng() * 4) % 4]}`,
          occupation: profile.neighborNames[0]?.occupation ?? 'Local Resident',
          species: profile.neighborNames[0]?.species ?? 'Human',
        };

  const isChildFriend = state.age < AGE_GATES.ADULT_ROUTINES;
  const cost = MEET_NEIGHBOR_COST;
  if (state.credits < cost) {
    return {
      state,
      success: false,
      message: `Need ${cost} cr to grab caf and meet locals at ${almanac.cantinaName}.`,
    };
  }

  const newRel: RelationshipRecord = {
    id: `neighbor_${almanac.planetId}_${state.currentYear}_${state.relationships.length + 1}`,
    name: picked.name,
    role: isChildFriend ? 'Neighborhood Friend' : `Neighbor · ${picked.occupation}`,
    species: picked.species,
    affinity: 52,
    currentPlanetId: almanac.planetId,
    currentHomeworld: almanac.planetName,
  };

  const body = isChildFriend
    ? `Shared snacks and made friends with ${picked.name} (${picked.species} neighborhood peer) at the local courtyard plaza on ${almanac.planetName} (-${cost} cr).`
    : `Met ${picked.name} (${picked.species} ${picked.occupation}) over caf at ${almanac.cantinaName} on ${almanac.planetName} (-${cost} cr). You swapped comm-codes and neighborhood tips.`;

  return {
    state: enforceAttributeHardCaps({
      ...state,
      credits: state.credits - cost,
      stats: {
        ...state.stats,
        morale: clamp(state.stats.morale + 3, 0, 100),
      },
      relationships: [...state.relationships, newRel],
      dailyLife: {
        ...daily,
        lastNeighborYear: state.currentYear,
      },
      chronicle: [
        makeChronicle(state, 'neighbor', 'life', `New Neighbor on ${almanac.planetName}`, body),
        ...state.chronicle,
      ],
    }),
    success: true,
    message: body,
  };
}

export function toggleRoommate(
  state: CharacterState,
  relationshipId: string,
  catalog?: GameCatalog
): { state: CharacterState; success: boolean; message: string } {
  if (!state.alive || state.prison) {
    return { state, success: false, message: 'Cannot change living arrangements right now.' };
  }
  const roommateGate = checkRoommateAccess(state.age);
  if (!roommateGate.allowed) {
    return { state, success: false, message: roommateGate.reason! };
  }
  const daily = ensureDailyLifeState(state);
  const rel = state.relationships.find((r) => r.id === relationshipId);
  if (!rel || rel.isChild || isParentRel(rel) || rel.alive === false) {
    return { state, success: false, message: 'Select an eligible friend or neighbor to share quarters.' };
  }

  const isSpouse = isLivingSpouseRelationship(rel);
  const samePlanet = !rel.currentPlanetId || rel.currentPlanetId === state.currentPlanetId;

  if (daily.roommateRelationshipId === relationshipId && samePlanet) {
    const msg = isSpouse
      ? `${rel.name} arranged separate quarters for now. You are back to paying full housing upkeep.`
      : `${rel.name} packed up their speeder trunk and moved into their own place. You are back to paying full housing upkeep.`;
    return {
      state: {
        ...state,
        dailyLife: {
          ...daily,
          roommateRelationshipId: null,
        },
        chronicle: [
          makeChronicle(state, 'roommate_end', 'life', 'Roommate Moved Out', msg),
          ...state.chronicle,
        ],
      },
      success: true,
      message: msg,
    };
  }

  if (!isSpouse && rel.affinity < 50) {
    return {
      state,
      success: false,
      message: `Build at least 50% bond with ${rel.name} before inviting them to move in.`,
    };
  }
  if (!isSpouse && !samePlanet) {
    return {
      state,
      success: false,
      message: `${rel.name} currently lives on ${rel.currentHomeworld ?? rel.currentPlanetId}.`,
    };
  }

  const tier = getHousingTierById(state.housingTierId);
  const almanac = getPlanetaryLivingAlmanac(state, catalog);
  const savings = ROOMMATE_ELIGIBLE_HOUSING.has(tier.id)
    ? Math.round(tier.annualCost * ROOMMATE_RENT_DISCOUNT_RATIO)
    : 0;

  const msg = isSpouse
    ? savings > 0
      ? `Your spouse ${rel.name} moved into your ${tier.name} on ${almanac.planetName}! Sharing quarters saves ${savings.toLocaleString()} cr/yr.`
      : `Your spouse ${rel.name} moved into your ${tier.name} on ${almanac.planetName} to share a home together.`
    : savings > 0
      ? `${rel.name} moved into your ${tier.name} on ${almanac.planetName}! Splitting utilities and rent saves ${savings.toLocaleString()} cr/yr.`
      : `${rel.name} moved into your ${tier.name} on ${almanac.planetName} as a housemate, bringing lively company home.`;

  return {
    state: {
      ...state,
      relationships: state.relationships.map((r) =>
        r.id === relationshipId
          ? {
              ...r,
              affinity: clamp(r.affinity + 6, 0, 100),
              currentPlanetId: state.currentPlanetId,
              currentHomeworld: almanac.planetName,
            }
          : r
      ),
      dailyLife: {
        ...daily,
        roommateRelationshipId: relationshipId,
      },
      chronicle: [
        makeChronicle(
          state,
          'roommate_join',
          'life',
          isSpouse ? `Shared Quarters: ${rel.name}` : `New Roommate: ${rel.name}`,
          msg
        ),
        ...state.chronicle,
      ],
    },
    success: true,
    message: msg,
  };
}

export function goOnPlanetaryDate(
  state: CharacterState,
  relationshipId: string,
  catalog?: GameCatalog
): { state: CharacterState; success: boolean; message: string } {
  if (!state.alive || state.prison) {
    return { state, success: false, message: 'Cannot go on a date right now.' };
  }
  const dateGate = checkPlanetaryDateAccess(state.age);
  if (!dateGate.allowed) {
    return { state, success: false, message: dateGate.reason! };
  }
  const rel = state.relationships.find((r) => r.id === relationshipId);
  if (!rel || !isAdultCompanion(rel) || isKinIneligibleForRomance(rel)) {
    return { state, success: false, message: 'Select a friend, partner, or spouse for an outing.' };
  }
  const daily = ensureDailyLifeState(state);
  if (daily.lastDateYear === state.currentYear) {
    return { state, success: false, message: 'You already planned a signature planetary date this year.' };
  }

  const almanac = getPlanetaryLivingAlmanac(state, catalog);
  const spot = almanac.dateSpot;
  if (state.credits < spot.cost) {
    return { state, success: false, message: `Need ${spot.cost} cr for ${spot.title}.` };
  }

  const nextAffinity = clamp(rel.affinity + 12, 0, 100);
  const promotedToPartner =
    !rel.married &&
    nextAffinity >= 72 &&
    !/partner|spouse/i.test(rel.role);

  const nextRole = promotedToPartner ? 'Partner' : rel.role;
  const body = `Took ${rel.name} to ${spot.title} on ${almanac.planetName}—${spot.description} (-${spot.cost} cr, +12 Bond, +8 Morale${
    promotedToPartner ? `, ${rel.name} is now your Partner` : ''
  }).`;

  return {
    state: {
      ...state,
      credits: state.credits - spot.cost,
      stats: {
        ...state.stats,
        morale: clamp(state.stats.morale + 8, 0, 100),
      },
      relationships: state.relationships.map((r) =>
        r.id === relationshipId
          ? afterInteraction(state, { ...r, affinity: nextAffinity, role: nextRole }, 'date', body)
          : r
      ),
      dailyLife: {
        ...daily,
        lastDateYear: state.currentYear,
      },
      chronicle: [
        makeChronicle(state, 'planet_date', 'life', `Evening Out: ${spot.title}`, body),
        ...state.chronicle,
      ],
    },
    success: true,
    message: body,
  };
}

export function hostCulturalWedding(
  state: CharacterState,
  relationshipId: string,
  styleId: WeddingStyleId,
  catalog?: GameCatalog
): { state: CharacterState; success: boolean; message: string } {
  if (!state.alive || state.prison) {
    return { state, success: false, message: 'Cannot host a wedding ceremony while detained.' };
  }
  if (state.age < 18) {
    return { state, success: false, message: 'Must be at least Age 18 to host a wedding ceremony.' };
  }
  const rel = state.relationships.find((r) => r.id === relationshipId);
  if (!rel || !isAdultCompanion(rel) || isKinIneligibleForRomance(rel)) {
    return { state, success: false, message: 'Select an eligible partner or spouse.' };
  }
  const activeSpouse = getActiveLivingSpouse(state);
  if (!rel.married && activeSpouse && activeSpouse.id !== relationshipId) {
    return {
      state,
      success: false,
      message: `You are already married to ${activeSpouse.name}. Divorce first before celebrating a wedding with another partner.`,
    };
  }
  if (!rel.married && rel.affinity < 75) {
    return {
      state,
      success: false,
      message: `Reach at least 75% bond with ${rel.name} before celebrating your wedding.`,
    };
  }
  const style = WEDDING_STYLE_OPTIONS.find((s) => s.id === styleId);
  if (!style) {
    return { state, success: false, message: 'Wedding style not found.' };
  }
  if (state.credits < style.cost) {
    return { state, success: false, message: `Need ${style.cost.toLocaleString()} cr for ${style.name}.` };
  }

  const daily = ensureDailyLifeState(state);
  const almanac = getPlanetaryLivingAlmanac(state, catalog);
  const tradition = almanac.weddingTradition;
  const isRenewal = Boolean(rel.married);

  const guestNames = state.relationships
    .filter((r) => r.id !== relationshipId && r.alive !== false)
    .slice(0, 4)
    .map((r) => r.name);
  const guestLine =
    guestNames.length > 0
      ? ` Guests including ${guestNames.join(', ')} raised their glasses in celebration.`
      : '';

  const headline = isRenewal
    ? `Vow Renewal: ${tradition.name} on ${almanac.planetName}`
    : `Wedding Ceremony: ${tradition.name} on ${almanac.planetName}`;
  const body = `You and ${rel.name} celebrated a ${style.name} following ${almanac.planetName}'s ${tradition.name}: "${tradition.vowSnippet}"${guestLine} (-${style.cost.toLocaleString()} cr, +${style.moraleDelta} Morale, +${style.repDelta} Rep).`;

  const nextRelationships = state.relationships.map((r) => {
    if (r.id === relationshipId) {
      return afterInteraction(state, {
        ...r,
        married: true,
        role: 'Spouse',
        alive: true,
        affinity: clamp(r.affinity + style.affinityDelta, 0, 100),
      }, 'wedding', body);
    }
    if (r.alive !== false) {
      return { ...r, affinity: clamp(r.affinity + 4, 0, 100) };
    }
    return r;
  });
  if (!isRenewal) {
    const marriedRel = nextRelationships.find((r) => r.id === relationshipId);
    if (marriedRel) {
      const inLaws = generateInLawsForSpouse({ ...state, relationships: nextRelationships }, marriedRel);
      if (inLaws.length > 0) nextRelationships.push(...inLaws);
    }
  }

  const updated = syncDeepLifeMilestones({
    ...state,
    credits: state.credits - style.cost,
    factionRep: applyFactionRepDelta(state.factionRep, state.factionId, style.repDelta),
    stats: {
      ...state.stats,
      morale: clamp(state.stats.morale + style.moraleDelta, 0, 100),
    },
    relationships: nextRelationships,
    dailyLife: {
      ...daily,
      weddingHistory: [
        ...daily.weddingHistory,
        {
          year: state.currentYear,
          partnerName: rel.name,
          planetName: almanac.planetName,
          traditionName: tradition.name,
          styleId,
        },
      ],
    },
    chronicle: [
      makeChronicle(state, 'cultural_wedding', 'milestone', headline, body),
      ...state.chronicle,
    ],
  });

  return {
    state: updated,
    success: true,
    message: body,
  };
}
