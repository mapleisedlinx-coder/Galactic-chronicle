import type { CharacterState, EventCategory, GameCatalog } from './types';
import type { AnimatedSceneKey } from './animatedEventScenes';
import { getCurrentPlanet, getEffectiveEraData, getFactionById } from './engine';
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
import sceneEventUnderworld from '../assets/images/scene_event_underworld_1796242961225.jpg';
import sceneWarFleetClash from '../assets/images/scene_war_fleet_clash_1796680597855.jpg';
import sceneEraTransitionDawn from '../assets/images/scene_era_transition_dawn_1796680598275.jpg';
import sceneEventForce from '../assets/images/scene_event_force_1796242964058.jpg';
import sceneEventGalactic from '../assets/images/scene_event_galactic_1796242962270.jpg';
import sceneGroundWar from '../assets/images/era_clone_wars_1795898382835.jpg';
import sceneCharterSpire from '../assets/images/era_high_republic_1795899566823.jpg';
import sceneSenateChamber from '../assets/images/era_late_republic_1796146397498.jpg';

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
  careersBridge: hubCareersBridge,
  activitiesSpaceport: hubActivitiesSpaceport,
  lifeHangar: hubLifeHangar,
  eventForce: sceneEventForce,
  eventUnderworld: sceneEventUnderworld,
  eventGalactic: sceneEventGalactic,
  warFleetClash: sceneWarFleetClash,
  eraTransitionDawn: sceneEraTransitionDawn,
  groundWarAssault: sceneGroundWar,
  careerCharterSpire: sceneCharterSpire,
  careerSenateChamber: sceneSenateChamber,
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
    label: 'Civic & Diplomatic Hall',
  },
  wilderness_frontier: {
    imageUrl: biomeForestCanopy,
    accentHex: '#4EBA87',
    label: 'Frontier Wilderness',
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
    imageUrl: spec.imageUrl,
    accentHex: spec.accentHex,
    label: spec.label,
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
  core: sceneSenateChamber,
  desert: biomeDesertDunes,
  ice: biomeOceanIce,
  forest: biomeForestCanopy,
  volcanic: biomeVolcanicForge,
  unknown: sceneEraTransitionDawn,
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
  return {
    biomeKey,
    biomeLabel: meta.label,
    imageUrl: PLANET_BIOME_IMAGES[biomeKey],
    accentHex: meta.accentHex,
    fallbackGradient: meta.fallbackGradient,
    altText: `${worldLabel} — ${meta.label} vista`,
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
      return CINEMATIC_SCENES.careerSenateChamber;
    case 'career_force_sanctum':
      return CINEMATIC_SCENES.eventForce;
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
  // Strong Force alignment takes visual lead for Force-sensitive characters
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
    biomeName: biomeMeta.label,
    biomeKey,
    biomeImageUrl: PLANET_BIOME_IMAGES[biomeKey],
    biomeGlowTop: biomeMeta.glowTop,
    biomeGlowBottom: biomeMeta.glowBottom,
    portraitRingColor: palette.accentHex,
    portraitGlowRgba: `rgba(${palette.accentRgb}, 0.32)`,
    eraBannerImage: era?.bannerImage,
  };
}

export function getEventSceneImage(
  category: EventCategory,
  eraBannerImage?: string,
  eventContext?: { title?: string; prompt?: string; planetId?: string; region?: string }
): string {
  const text = `${eventContext?.title ?? ''} ${eventContext?.prompt ?? ''}`.toLowerCase();
  if (/(opera|gala|banquet|holodrama|ballroom|concert|symphony)/i.test(text)) {
    return CINEMATIC_SCENES.activityOpera;
  }
  if (/(podrace|swoop|boonta|fathier|racetrack|racing circuit)/i.test(text)) {
    return CINEMATIC_SCENES.activityPodrace;
  }
  if (/(archive|library|university|holonet|academy|symposium|scholarship|holocron study)/i.test(text)) {
    return CINEMATIC_SCENES.activityArchives;
  }
  if (/(bacta|medbay|hospital|clinic|injury|wounded|surgery|cybernetic|virus|plague|healer|illness|poison|burn)/i.test(text)) {
    return CINEMATIC_SCENES.medbaySanctum;
  }
  if (/(cantina|sabacc|bazaar|market|tavern|smuggl|black market|spice|broker|auction|exchange|bar brawl|gambl)/i.test(text)) {
    return CINEMATIC_SCENES.cantinaBazaar;
  }
  if (/(shipyard|drydock|starfighter|hangar|prototype|hyperdrive|interceptor|shipwright)/i.test(text)) {
    return CINEMATIC_SCENES.orbitalShipyards;
  }
  if (/(command bridge|war-game|wargame|flagship|commendation|admiral|armada)/i.test(text)) {
    return CINEMATIC_SCENES.fleetCommandBridge;
  }
  if (/(fleet|war room|tactical|blockade|dreadnought|briefing|deployment|offensive)/i.test(text)) {
    return CINEMATIC_SCENES.activityMilitaryOps;
  }
  switch (category) {
    case 'force':
      return CINEMATIC_SCENES.eventForce;
    case 'underworld':
      return CINEMATIC_SCENES.cantinaBazaar;
    case 'galactic':
      return CINEMATIC_SCENES.eventGalactic;
    case 'career':
      return CINEMATIC_SCENES.fleetCommandBridge;
    case 'faction':
      return eraBannerImage || CINEMATIC_SCENES.eventGalactic;
    case 'personal':
    default: {
      if (eventContext?.planetId) {
        return resolvePlanetBiomeVisual(eventContext.planetId, undefined, eventContext.region).imageUrl;
      }
      return CINEMATIC_SCENES.activitiesSpaceport;
    }
  }
}
