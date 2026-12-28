import { namedPlanetVisual } from './loreVisuals';
import { activityArtFor } from './experienceArt';
import { eventStill } from './starlight';
import type { CharacterState, EventCategory, GameCatalog } from './types';
import type { AnimatedSceneKey } from './animatedEventScenes';
import { getCurrentPlanet, getFactionById } from './catalogIndex';
import { getEffectiveEraData } from './governance/timeline';
import {
  PLANET_BIOME_META,
  resolveActivitySceneKey,
  resolveOperationSceneKey,
  resolvePlanetBiomeKey,
  type ActivitySceneKey,
  type PlanetBiomeKey,
} from './visualCatalog';

import hubCareersBridge from '../assets/images/hub_careers_bridge_1796242961513.jpg';
import hubActivitiesSpaceport from '../assets/images/hub_activities_spaceport_1796242960150.jpg';
import hubLifeHangar from '../assets/images/hub_life_hangar_1796242959630.jpg';
import aaaTitleGalacticOverlook from '../assets/images/aaa_title_galactic_overlook_1797283829537.jpg';
import aaaTacticalWarRoom from '../assets/images/aaa_tactical_warroom_holotable_1797283830483.jpg';
import aaaDatapadHangarOverlook from '../assets/images/aaa_datapad_hangar_overlook_1797283831907.jpg';
import sceneEventUnderworld from '../assets/images/scene_event_underworld_1796242961225.jpg';
import sceneWarFleetClash from '../assets/images/scene_war_fleet_clash_1796680597855.jpg';
import sceneEraTransitionDawn from '../assets/images/scene_era_transition_dawn_1796680598275.jpg';
import sceneEventForce from '../assets/images/scene_event_force_1796242964058.jpg';
import sceneEventGalactic from '../assets/images/scene_event_galactic_1796242962270.jpg';
const sceneHolocronSanctum = './src/assets/images/scene_holocron_tutorial_1796596831056.jpg';
const sceneGroundWar = './src/assets/images/era_clone_wars_1795898382835.jpg';
const sceneCharterSpire = './src/assets/images/era_high_republic_1795899566823.jpg';
import sceneSenateChamber from '../assets/images/scene_senate_rotunda_chamber_1797101743147.jpg';
const sceneSithCitadel = './src/assets/images/era_new_sith_wars_1797101742145.jpg';
const sceneUnknownNebula = './src/assets/images/era_legacy_galaxy_1797101740103.jpg';
import biomeCoreEcumenopolis from '../assets/images/biome_core_ecumenopolis_1797101741363.jpg';
import sceneFrontierHomestead from '../assets/images/scene_frontier_homestead_meadow_1797101745251.jpg';

import biomeDesertDunes from '../assets/images/biome_desert_dunes_1797007228161.webp';
import biomeOceanIce from '../assets/images/biome_ocean_ice_1797007229397.webp';
import biomeForestCanopy from '../assets/images/biome_forest_canopy_1797007228208.webp';
import biomeVolcanicForge from '../assets/images/biome_volcanic_forge_1797007230078.webp';
import sceneCantinaBazaar from '../assets/images/scene_cantina_bazaar_1797007229897.webp';
import sceneMedbaySanctum from '../assets/images/scene_medbay_sanctum_1797007231033.webp';
import activityCoruscantOpera from '../assets/images/activity_coruscant_opera_1797008380652.webp';
import activityPodraceArena from '../assets/images/activity_podrace_arena_1797008381982.webp';
import activityHolonetArchives from '../assets/images/activity_holonet_archives_1797008385113.webp';
import activityMilitaryOps from '../assets/images/activity_military_ops_1797008394126.webp';
import sceneOrbitalShipyards from '../assets/images/scene_orbital_shipyards_1797013679246.webp';
import sceneFleetCommandBridge from '../assets/images/scene_fleet_command_bridge_1797013682160.webp';

export const CINEMATIC_SCENES = {
  titleOverlook: aaaTitleGalacticOverlook,
  tacticalWarRoom: aaaTacticalWarRoom,
  hangarOverlook: aaaDatapadHangarOverlook,
  careersBridge: aaaTacticalWarRoom,
  activitiesSpaceport: hubActivitiesSpaceport,
  lifeHangar: aaaDatapadHangarOverlook,
  legacyCareersBridge: hubCareersBridge,
  legacyLifeHangar: hubLifeHangar,
  eventForce: sceneEventForce,
  sithCitadel: sceneSithCitadel,
  holocronSanctum: sceneHolocronSanctum,
  eventUnderworld: sceneEventUnderworld,
  eventGalactic: sceneEventGalactic,
  warFleetClash: sceneWarFleetClash,
  eraTransitionDawn: sceneEraTransitionDawn,
  groundWarAssault: sceneGroundWar,
  careerCharterSpire: sceneCharterSpire,
  careerSenateChamber: sceneSenateChamber,
  senateRotunda: sceneSenateChamber,
  frontierHomestead: sceneFrontierHomestead,
  unknownNebula: sceneUnknownNebula,
  biomeCore: biomeCoreEcumenopolis,
  biomeDesert: biomeDesertDunes,
  biomeIce: biomeOceanIce,
  biomeForest: biomeForestCanopy,
  biomeVolcanic: biomeVolcanicForge,
  cantinaBazaar: sceneCantinaBazaar,
  medbaySanctum: sceneMedbaySanctum,
  activityOpera: activityCoruscantOpera,
  activityPodrace: activityPodraceArena,
  activityArchives: activityHolonetArchives,
  activityMilitaryOps: activityMilitaryOps,
  orbitalShipyards: sceneOrbitalShipyards,
  fleetCommandBridge: sceneFleetCommandBridge,
} as const;

export interface ActivitySceneVisual {
  sceneKey: ActivitySceneKey;
  imageUrl: string;
  accentHex: string;
  label: string;
  altText: string;
}

const ACTIVITY_SCENE_VISUALS: Record<
  ActivitySceneKey,
  { imageUrl: string; accentHex: string; label: string }
> = {
  opera_gala: {
    imageUrl: activityCoruscantOpera,
    accentHex: '#E0A43E',
    label: 'Galaxies Opera & Gala',
  },
  podrace_arena: {
    imageUrl: activityPodraceArena,
    accentHex: '#F59E0B',
    label: 'Podrace & Swoop Circuit',
  },
  holonet_archives: {
    imageUrl: activityHolonetArchives,
    accentHex: '#38BDF8',
    label: 'Galactic HoloNet Archives',
  },
  military_ops: {
    imageUrl: activityMilitaryOps,
    accentHex: '#56CCF2',
    label: 'Tactical Operations Desk',
  },
  medbay_wellness: {
    imageUrl: sceneMedbaySanctum,
    accentHex: '#5EEAD4',
    label: 'Med-Bay & Wellness',
  },
  cantina_gambling: {
    imageUrl: sceneCantinaBazaar,
    accentHex: '#E0A43E',
    label: 'Cantina & Gaming Tables',
  },
  underworld_ops: {
    imageUrl: sceneEventUnderworld,
    accentHex: '#F07171',
    label: 'Undercity Shadow Network',
  },
  force_sanctum: {
    imageUrl: sceneEventForce,
    accentHex: '#7DD3FC',
    label: 'Force Sanctum & Kata Hall',
  },
  dark_sanctum: {
    imageUrl: sceneSithCitadel,
    accentHex: '#F05252',
    label: 'Dark Side Citadel & Crucible',
  },
  spaceport_hangar: {
    imageUrl: sceneOrbitalShipyards,
    accentHex: '#56CCF2',
    label: 'Orbital Shipyards & Hangar',
  },
  ground_assault: {
    imageUrl: sceneGroundWar,
    accentHex: '#4EBA87',
    label: 'Planetary Ground Theater',
  },
  diplomatic_senate: {
    imageUrl: sceneSenateChamber,
    accentHex: '#60A5FA',
    label: 'Grand Senate Rotunda',
  },
  wilderness_frontier: {
    imageUrl: biomeForestCanopy,
    accentHex: '#4EBA87',
    label: 'Frontier Wilderness',
  },
  homestead_life: {
    imageUrl: sceneFrontierHomestead,
    accentHex: '#E6AD47',
    label: 'Frontier Homestead & Courtyard',
  },
  deep_space_frontier: {
    imageUrl: sceneUnknownNebula,
    accentHex: '#8B9CF8',
    label: 'Unknown Regions Frontier',
  },
};

export function resolveActivitySceneVisual(params: {
  id?: string | null;
  name?: string | null;
  category?: string | null;
  description?: string | null;
}): ActivitySceneVisual {
  const sceneKey = resolveActivitySceneKey(params);
  const spec = ACTIVITY_SCENE_VISUALS[sceneKey];
  return {
    sceneKey,
    imageUrl: activityArtFor(params.id)?.art ?? spec.imageUrl,
    accentHex: spec.accentHex,
    label: activityArtFor(params.id)?.title ?? spec.label,
    altText: `${params.name || spec.label} scene`,
  };
}

export function resolveOperationSceneVisual(params: {
  id?: string | null;
  title?: string | null;
  loreTag?: string | null;
  riskTier?: string | null;
  theater?: 'space' | 'ground' | null;
}): ActivitySceneVisual {
  const sceneKey = resolveOperationSceneKey(params);
  const spec = ACTIVITY_SCENE_VISUALS[sceneKey];
  return {
    sceneKey,
    imageUrl: spec.imageUrl,
    accentHex: spec.accentHex,
    label: spec.label,
    altText: `${params.title || spec.label} operation visual`,
  };
}

export const PLANET_BIOME_IMAGES: Record<PlanetBiomeKey, string> = {
  core: biomeCoreEcumenopolis,
  desert: biomeDesertDunes,
  ice: biomeOceanIce,
  forest: biomeForestCanopy,
  volcanic: biomeVolcanicForge,
  unknown: sceneUnknownNebula,
};

export interface PlanetBiomeVisual {
  biomeKey: PlanetBiomeKey;
  biomeLabel: string;
  imageUrl: string;
  accentHex: string;
  fallbackGradient: string;
  altText: string;
}

export function resolvePlanetBiomeVisual(
  planetId?: string | null,
  planetName?: string | null,
  region?: string | null,
  biomeHint?: string | null
): PlanetBiomeVisual {
  const biomeKey = resolvePlanetBiomeKey(planetId, region, biomeHint);
  const meta = PLANET_BIOME_META[biomeKey];
  const worldLabel = planetName || planetId || 'Galactic World';
  const named=namedPlanetVisual(planetId);
  return {
    biomeKey,
    biomeLabel: named?.label??meta.label,
    imageUrl: named?.art??PLANET_BIOME_IMAGES[biomeKey],
    accentHex: meta.accentHex,
    fallbackGradient: meta.fallbackGradient,
    altText: named?`${worldLabel} — ${named.label} (original lore-inspired illustration)`:`${worldLabel} — ${meta.label} (generic regional illustration)`,
  };
}

export function resolveAnimatedSceneImageUrl(
  sceneKey: AnimatedSceneKey,
  eraBannerFallback?: string
): string {
  switch (sceneKey) {
    case 'war_fleet_clash':
      return CINEMATIC_SCENES.warFleetClash;
    case 'era_transition_dawn':
      return CINEMATIC_SCENES.eraTransitionDawn;
    case 'ground_war_assault':
      return CINEMATIC_SCENES.groundWarAssault;
    case 'career_command_hall':
      return CINEMATIC_SCENES.fleetCommandBridge;
    case 'orbital_shipyards':
      return CINEMATIC_SCENES.orbitalShipyards;
    case 'career_charter_spire':
      return CINEMATIC_SCENES.careerCharterSpire;
    case 'career_senate_chamber':
    case 'senate_rotunda':
      return CINEMATIC_SCENES.senateRotunda;
    case 'career_force_sanctum':
      return CINEMATIC_SCENES.eventForce;
    case 'sith_citadel':
      return CINEMATIC_SCENES.sithCitadel;
    case 'frontier_homestead':
      return CINEMATIC_SCENES.frontierHomestead;
    case 'undercity_alley':
      return CINEMATIC_SCENES.eventUnderworld;
    case 'unknown_nebula':
      return CINEMATIC_SCENES.unknownNebula;
    case 'biome_core':
      return CINEMATIC_SCENES.biomeCore;
    case 'cantina_bazaar':
      return CINEMATIC_SCENES.cantinaBazaar;
    case 'medbay_sanctum':
      return CINEMATIC_SCENES.medbaySanctum;
    case 'biome_desert':
      return CINEMATIC_SCENES.biomeDesert;
    case 'biome_ice':
      return CINEMATIC_SCENES.biomeIce;
    case 'biome_forest':
      return CINEMATIC_SCENES.biomeForest;
    case 'biome_volcanic':
      return CINEMATIC_SCENES.biomeVolcanic;
    case 'era_banner':
      return eraBannerFallback || CINEMATIC_SCENES.eraTransitionDawn;
    case 'galactic_crisis':
    default:
      return CINEMATIC_SCENES.eventGalactic;
  }
}

export interface GalacticAtmosphere {
  accentHex: string;
  accentRgb: string;
  secondaryHex: string;
  secondaryRgb: string;
  accentLabel: string;
  biomeName: string;
  biomeKey?: PlanetBiomeKey;
  biomeImageUrl?: string;
  biomeGlowTop: string;
  biomeGlowBottom: string;
  portraitRingColor: string;
  portraitGlowRgba: string;
  eraBannerImage?: string;
}

interface PaletteSpec {
  accentHex: string;
  accentRgb: string;
  secondaryHex: string;
  secondaryRgb: string;
  label: string;
}

const PALETTE_LIGHT_FORCE: PaletteSpec = {
  accentHex: '#56CCF2',
  accentRgb: '86, 204, 242',
  secondaryHex: '#E0A43E',
  secondaryRgb: '224, 164, 62',
  label: 'Light Side Resonance',
};

const PALETTE_DARK_FORCE: PaletteSpec = {
  accentHex: '#F06464',
  accentRgb: '240, 100, 100',
  secondaryHex: '#E08A3E',
  secondaryRgb: '224, 138, 62',
  label: 'Dark Side Crucible',
};

const PALETTE_BALANCED_FORCE: PaletteSpec = {
  accentHex: '#4FD1C5',
  accentRgb: '79, 209, 197',
  secondaryHex: '#E0A43E',
  secondaryRgb: '224, 164, 62',
  label: 'Kyber Harmony',
};

const PALETTE_IMPERIAL: PaletteSpec = {
  accentHex: '#94C5F8',
  accentRgb: '148, 197, 248',
  secondaryHex: '#E85D68',
  secondaryRgb: '232, 93, 104',
  label: 'Imperial Command',
};

const PALETTE_MANDALORIAN: PaletteSpec = {
  accentHex: '#E6AD47',
  accentRgb: '230, 173, 71',
  secondaryHex: '#D97742',
  secondaryRgb: '217, 119, 66',
  label: 'Beskar Creed',
};

const PALETTE_SYNDICATE: PaletteSpec = {
  accentHex: '#E89B42',
  accentRgb: '232, 155, 66',
  secondaryHex: '#4EBA87',
  secondaryRgb: '78, 186, 135',
  label: 'Outer Rim Syndicate',
};

const PALETTE_REBEL_REPUBLIC: PaletteSpec = {
  accentHex: '#E0A43E',
  accentRgb: '224, 164, 62',
  secondaryHex: '#4EA8DE',
  secondaryRgb: '78, 168, 222',
  label: 'Starbird Beacon',
};

function resolveFactionForcePalette(
  state: CharacterState,
  factionId: string,
  factionName: string
): PaletteSpec {
  if (state.forceSensitive) {
    if (state.forceAlignment <= -25) return PALETTE_DARK_FORCE;
    if (state.forceAlignment >= 25) return PALETTE_LIGHT_FORCE;
    if (state.forceLevel >= 35) return PALETTE_BALANCED_FORCE;
  }

  const key = `${factionId} ${factionName}`.toLowerCase();
  if (key.includes('sith') || key.includes('eternal')) return PALETTE_DARK_FORCE;
  if (key.includes('jedi')) return PALETTE_LIGHT_FORCE;
  if (key.includes('empire') || key.includes('imperial') || key.includes('first_order') || key.includes('first order')) {
    return PALETTE_IMPERIAL;
  }
  if (key.includes('mandalor')) return PALETTE_MANDALORIAN;
  if (key.includes('hutt') || key.includes('cartel') || key.includes('syndicate') || key.includes('bounty') || key.includes('crimson')) {
    return PALETTE_SYNDICATE;
  }
  return PALETTE_REBEL_REPUBLIC;
}

export function resolveGalacticAtmosphere(
  state: CharacterState,
  catalog: GameCatalog
): GalacticAtmosphere {
  const planet = getCurrentPlanet(state, catalog);
  const faction = getFactionById(catalog, state.factionId);
  const era = getEffectiveEraData(state, catalog);

  const palette = resolveFactionForcePalette(state, state.factionId, faction?.name ?? '');
  const biomeKey = resolvePlanetBiomeKey(planet?.id ?? state.currentPlanetId, planet?.region);
  const biomeMeta = PLANET_BIOME_META[biomeKey];

  return {
    accentHex: palette.accentHex,
    accentRgb: palette.accentRgb,
    secondaryHex: palette.secondaryHex,
    secondaryRgb: palette.secondaryRgb,
    accentLabel: palette.label,
    biomeName: namedPlanetVisual(planet?.id??state.currentPlanetId)?.label??biomeMeta.label,
    biomeKey,
    biomeImageUrl: namedPlanetVisual(planet?.id??state.currentPlanetId)?.art??PLANET_BIOME_IMAGES[biomeKey],
    biomeGlowTop: biomeMeta.glowTop,
    biomeGlowBottom: biomeMeta.glowBottom,
    portraitRingColor: palette.accentHex,
    portraitGlowRgba: `rgba(${palette.accentRgb}, 0.32)`,
    eraBannerImage: era?.bannerImage,
  };
}

function stableSceneHash(input: string): number {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function pickFromScenePool(seed: string, pool: readonly string[]): string {
  return pool[stableSceneHash(seed || 'scene') % pool.length] ?? pool[0]!;
}

export function getEventSceneImage(
  category: EventCategory,
  eraBannerImage?: string,
  eventContext?: { title?: string; prompt?: string; planetId?: string; region?: string }
): string {
  const still = eventStill(eventContext?.title ?? '') ?? eventStill(eventContext?.prompt ?? '');
  if (still) return still;
  const text = `${eventContext?.title ?? ''} ${eventContext?.prompt ?? ''}`.toLowerCase();
  const seed = `${category}:${eventContext?.title ?? ''}:${eventContext?.planetId ?? ''}`;

  if (/(opera|gala|banquet|holodrama|ballroom|concert|symphony)/i.test(text)) {
    return CINEMATIC_SCENES.activityOpera;
  }
  if (/(podrace|swoop|boonta|fathier|racetrack|racing circuit)/i.test(text)) {
    return CINEMATIC_SCENES.activityPodrace;
  }
  if (/(senate|senator|chancellor|treaty|diplom|embassy|parliament|council vote|summit|legislat)/i.test(text)) {
    return CINEMATIC_SCENES.senateRotunda;
  }
  if (/(sith|dark side|korriban|exegol|inquisitor|darth|alchemy|crimson blade|dathomir|nightsister|malachor|purge)/i.test(text)) {
    return CINEMATIC_SCENES.sithCitadel;
  }
  if (/(holocron|ancient scroll|jedi archives|temple library|force vision|kyber crystal)/i.test(text)) {
    return pickFromScenePool(seed, [CINEMATIC_SCENES.holocronSanctum, CINEMATIC_SCENES.eventForce]);
  }
  if (/(archive|library|university|holonet|academy|symposium|scholarship)/i.test(text)) {
    return CINEMATIC_SCENES.activityArchives;
  }
  if (/(bacta|medbay|hospital|clinic|injury|wounded|surgery|cybernetic|virus|plague|healer|illness|poison|burn)/i.test(text)) {
    return CINEMATIC_SCENES.medbaySanctum;
  }
  if (/(unknown regions|nebula|uncharted|hyperspace anomaly|deep space|wild space|beacon|void)/i.test(text)) {
    return CINEMATIC_SCENES.unknownNebula;
  }
  if (/(family|mother|father|parent|child|youngling|homestead|marriage|wedding|spouse|courtyard|childhood|schoolyard|friend|pet|neighbor|harvest)/i.test(text)) {
    return CINEMATIC_SCENES.frontierHomestead;
  }
  if (/(bounty|assassin|slicer|heist|prison|detention|escape|undercity|alley|syndicate|cartel|hutt|pirate|extort|contraband|tracker)/i.test(text)) {
    return CINEMATIC_SCENES.eventUnderworld;
  }
  if (/(cantina|sabacc|bazaar|market|tavern|smuggl|black market|spice|broker|auction|exchange|bar brawl|gambl)/i.test(text)) {
    return CINEMATIC_SCENES.cantinaBazaar;
  }
  if (/(shipyard|drydock|starfighter|prototype|hyperdrive|interceptor|shipwright)/i.test(text)) {
    return CINEMATIC_SCENES.orbitalShipyards;
  }
  if (/(hangar|freighter bay|docking bay|starport|spaceport|shuttle launch|cargo dock)/i.test(text)) {
    return pickFromScenePool(seed, [CINEMATIC_SCENES.lifeHangar, CINEMATIC_SCENES.activitiesSpaceport]);
  }
  if (/(command bridge|war-game|wargame|flagship|commendation|admiral|armada)/i.test(text)) {
    return pickFromScenePool(seed, [CINEMATIC_SCENES.fleetCommandBridge, CINEMATIC_SCENES.careersBridge]);
  }
  if (/(fleet|war room|tactical|blockade|dreadnought|briefing|deployment|offensive)/i.test(text)) {
    return pickFromScenePool(seed, [CINEMATIC_SCENES.activityMilitaryOps, CINEMATIC_SCENES.warFleetClash]);
  }
  if (/(siege|ground battle|trench|infantry|garrison|invasion|frontline)/i.test(text)) {
    return CINEMATIC_SCENES.groundWarAssault;
  }
  if (/(coruscant|skylane|ecumenopolis|upper levels|penthouse|core world|metropolis)/i.test(text)) {
    return CINEMATIC_SCENES.biomeCore;
  }

  switch (category) {
    case 'force':
      return pickFromScenePool(seed, [CINEMATIC_SCENES.eventForce, CINEMATIC_SCENES.holocronSanctum]);
    case 'underworld':
      return pickFromScenePool(seed, [CINEMATIC_SCENES.eventUnderworld, CINEMATIC_SCENES.cantinaBazaar]);
    case 'galactic':
      return pickFromScenePool(seed, [
        CINEMATIC_SCENES.eventGalactic,
        CINEMATIC_SCENES.eraTransitionDawn,
        CINEMATIC_SCENES.warFleetClash,
      ]);
    case 'career':
      return pickFromScenePool(seed, [
        CINEMATIC_SCENES.careersBridge,
        CINEMATIC_SCENES.fleetCommandBridge,
        CINEMATIC_SCENES.orbitalShipyards,
        CINEMATIC_SCENES.biomeCore,
      ]);
    case 'faction':
      return eraBannerImage || pickFromScenePool(seed, [CINEMATIC_SCENES.senateRotunda, CINEMATIC_SCENES.eventGalactic]);
    case 'personal':
    default: {
      if (eventContext?.planetId) {
        const biomeImg = resolvePlanetBiomeVisual(eventContext.planetId, undefined, eventContext.region).imageUrl;
        return pickFromScenePool(seed, [biomeImg, CINEMATIC_SCENES.frontierHomestead, CINEMATIC_SCENES.activitiesSpaceport]);
      }
      return pickFromScenePool(seed, [
        CINEMATIC_SCENES.frontierHomestead,
        CINEMATIC_SCENES.activitiesSpaceport,
        CINEMATIC_SCENES.lifeHangar,
      ]);
    }
  }
}
