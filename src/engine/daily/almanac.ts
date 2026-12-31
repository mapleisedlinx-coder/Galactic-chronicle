import { generatedLocalFestival, planetIdentity, localIdentityPolicy } from '../planetIdentity';
import { planetEconomy } from '../regions';
import { isAdultCompanion } from '../personal/relationships';
import {propertyResidencePlanet} from '../propertyIntegrity';
import { clampInteger as clamp } from '../limits';
import type {
  CharacterState,
  CurfewLevel,
  DailyLifeCatalogData,
  DailyLifeState,
  DailyRoutineId,
  DailySceneChoiceDef,
  DailySceneDef,
  EraCivicProfileData,
  GameCatalog,
  HousingTierId,
  PlanetData,
  PlanetaryFestivalDef,
  PlanetLivingProfileData,
  RelationshipRecord,
  WeddingStyleId,
} from '../types';
import { getHousingTierById } from '../everydayLife';
import { getCombinedWorldCostDiscounts } from '../worldStoryEngine';
import { AGE_GATES, getDefaultRoutineIdForAge } from '../ageAndRoleGates';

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
  festivalLockReason?: string;
  roommate: RelationshipRecord | null;
  effectiveAnnualRent: number;
  rentSavings: number;
  sensoryDispatch: string;
}

export interface ResolvedDailySceneView {
  /** Unique current life/year/place offer, not the reusable authored scene ID. */
  id: string;
  templateId:string;
  category: DailySceneDef['category'];
  categoryLabel: string;
  title: string;
  prompt: string;
  choices: Array<
    DailySceneChoiceDef & {
      checkChancePct: number | null;
      requiredCredits:number;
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

export function isParentRel(rel: RelationshipRecord): boolean {
  return rel.role === 'Parent' || rel.role === 'Guardian';
}

export function applyFactionRepDelta(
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

export function hashSeed(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

const knownInterest = (h:unknown)=>['swoop_racing','sabacc_nights','holodramas','tinkering'].includes(String(h));
const validLocalYear = (year:unknown,state:CharacterState)=>Number.isSafeInteger(year)&&Number(year)<=state.currentYear;
const nonempty = (s:unknown)=>typeof s==='string'&&s.length>0&&s.length<=240;
function readLocalCustoms(state:CharacterState, existing:DailyLifeState):Partial<DailyLifeState> {
  const g=existing.annualInterest;
  const annualInterest=g?.ownerId===state.id && g.year===state.currentYear && knownInterest(g.hobbyId)
    && nonempty(g.planetId) && ['active','completed','declined'].includes(g.status) ? {...g} : undefined;
  const u=existing.usualRoutine;
  const usualRoutine=u?.ownerId===state.id && (u.routineId===null||['rest','club','family_checkin','interest_practice'].includes(u.routineId))
    ? {...u,lastRunYear:validLocalYear(u.lastRunYear,state)?u.lastRunYear:undefined,recap:typeof u.recap==='string'?u.recap.slice(0,400):undefined}:undefined;
  const seen=new Set<string>();
  const interestMementos=Array.isArray(existing.interestMementos)?existing.interestMementos.filter(m=>{
    if(!m||m.ownerId!==state.id||!validLocalYear(m.year,state)||!knownInterest(m.hobbyId)||!nonempty(m.planetId)||!nonempty(m.planetName)
       ||!nonempty(m.title)||!nonempty(m.evidenceId)||seen.has(m.evidenceId)) return false;
    seen.add(m.evidenceId); return (!m.contactId&&!m.contactName)||(nonempty(m.contactId)&&nonempty(m.contactName));
  }).slice(0,12).map(m=>({...m})):undefined;
  return {annualInterest,usualRoutine,interestMementos};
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
    ...readLocalCustoms(state,existing),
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

export function getDailyLifeData(catalog?: GameCatalog): DailyLifeCatalogData | null {
  return catalog?.dailyLife ?? null;
}

export function resolveCurrentPlanet(state: CharacterState, catalog?: GameCatalog): PlanetData | null {
  if (!catalog?.planets?.length) return null;
  // A current location ID is authoritative. An unresolved ID must not turn
  // into a visit to the birthplace or whichever catalog row appears first.
  if(state.currentPlanetId)return catalog.planets.find((p)=>p.id===state.currentPlanetId)??null;
  return catalog.planets.find((p)=>p.name.toLowerCase()===state.homeworld.toLowerCase())??null;
}

export function localActivityLocationLock(state:CharacterState,catalog?:GameCatalog){
  if(catalog?.planets?.length&&!resolveCurrentPlanet(state,catalog))return 'Current world is unresolved; no local visit can be recorded.';
  return '';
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
  if (!data || !planet || (state.activeSieges ?? []).some(siege=>siege.planetId===planet.id)) return null;
  // Market availability is a world-level question; individual clearance is
  // checked separately so one traveler never cancels everyone else's festival.
  const quote=catalog?planetEconomy(state,catalog,planet.id):undefined;
  const policy=quote?localIdentityPolicy(state,planet,quote.controller):undefined;
  if(policy?.restricted&&['urban','trade','scholarly'].includes(policy.profile.kind)&&(quote?.severity??0)>=10)return null;

  // Prefer planet-specific or era-specific festivals before broad regional festivals
  const matching = data.festivals.filter((fest) => {
    if (fest.id==='coruscant_night_market'&&planet.id!=='coruscant')return false;
    if (fest.id==='empire_day'&&quote&&!/imperial|empire/.test(quote.controller))return false;
    if (fest.id==='republic_fair'&&quote&&!/republic/.test(quote.controller))return false;
    if (planetIdentity(planet).isolated && !fest.planetIds?.includes(planet.id)) return false;
    const mod = Math.max(1, fest.yearMod);
    if ((state.currentYear-fest.yearOffset)%mod!==0) return false;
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

  const local=generatedLocalFestival(planet,state);
  if (local?.id==='pasaana_festival_ancestors'&&!matching.some(fest=>fest.planetIds?.includes(planet.id))) return local;
  if (matching.length === 0) return local;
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
  if (!rel || rel.isChild || isParentRel(rel) || !isAdultCompanion(rel)) return null;
  if (!rel.currentPlanetId||rel.currentPlanetId !== state.currentPlanetId) return null;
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
  const tier = getHousingTierById(state.realEstate?.accommodationTier??state.housingTierId);
  const home=propertyResidencePlanet(state);
  const roommate = getActiveRoommate(home&&home!==state.currentPlanetId?{...state,currentPlanetId:home}:state);
  const eligible =
    Boolean(roommate) &&
    ROOMMATE_ELIGIBLE_HOUSING.has(tier.id) &&
    tier.annualCost > 0;
  const worldDiscounts = getCombinedWorldCostDiscounts(state, propertyResidencePlanet(state), catalog);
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

/** Preserve local food identity without presenting adult drinks as a child's meal. */
function familyDishName(name: string): string {
  const food = name.split(/ & |, /).filter(part => !/\b(ale|wine|spotchka|reserve|spirit|port|brew|caf|champagne|vintage|brandy|cider)\b/i.test(part));
  return food.length ? food.join(' & ') + ' with fruit juice' : 'Local family provisions & fruit juice';
}

export function getPlanetaryLivingAlmanac(
  state: CharacterState,
  catalog?: GameCatalog
): PlanetaryLivingAlmanac {
  const planet = resolveCurrentPlanet(state, catalog);
  const planetName=planet?.name??(catalog?.planets?.length&&state.currentPlanetId?'Unresolved location':state.homeworld);
  const profile = getPlanetLivingProfile(planet, catalog);
  const eraCivic = getEraCivicProfile(state.eraId, catalog);
  const data = getDailyLifeData(catalog);
  const housing = getHousingTierById(state.housingTierId);
  const rentInfo = getEffectiveAnnualHousingCost(state, catalog);
  const roommate = getActiveRoommate(state);
  const globalFestival = getActivePlanetFestival(planet, state, catalog);
  const feeQuote=planet&&catalog?planetEconomy(state,catalog,planet.id):undefined;
  const permission=planet&&feeQuote?localIdentityPolicy(state,planet,feeQuote.controller):undefined;
  const festivalLockReason=globalFestival&&permission?.permitLock?permission.permitLock:undefined;
  const rawFestival=festivalLockReason?null:globalFestival;
  const young = state.age < AGE_GATES.ADULT_LOCAL_LEISURE;
  const activeFestival = young && rawFestival ? {
    ...rawFestival,
    name: rawFestival.id === 'smugglers_moon_gala' ? 'Promenade Daytime Fair' : rawFestival.id === 'coruscant_night_market' ? 'Monument Plaza Daytime Market' : rawFestival.name,
    subtitle: 'Family-friendly public festivities, food stalls and cultural displays.',
  } : rawFestival;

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
    planetName,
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
    localDish: young ? {
      ...discountedLocalDish,
      name: state.age < 3 ? 'Infant care and family provisions' : familyDishName(discountedLocalDish.name),
    } : discountedLocalDish,
    dateSpot: profile.dateSpot,
    weddingTradition: profile.weddingTradition,
    activeFestival,
    festivalLockReason,
    roommate,
    effectiveAnnualRent: rentInfo.effectiveCost,
    rentSavings: rentInfo.rentSavings,
    sensoryDispatch,
  };
}
