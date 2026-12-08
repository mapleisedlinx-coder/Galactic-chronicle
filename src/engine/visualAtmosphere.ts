import type { CharacterState, EventCategory, GameCatalog } from './types';
import type { AnimatedSceneKey } from './animatedEventScenes';
import { getCurrentPlanet, getEffectiveEraData, getFactionById } from './engine';

import hubCareersBridge from '../assets/images/hub_careers_bridge_1796242961513.jpg';
import hubActivitiesSpaceport from '../assets/images/hub_activities_spaceport_1796242960150.jpg';
import hubLifeHangar from '../assets/images/hub_life_hangar_1796242959630.jpg';
import sceneEventUnderworld from '../assets/images/scene_event_underworld_1796242961225.jpg';
import sceneWarFleetClash from '../assets/images/scene_war_fleet_clash_1796680597855.jpg';
import sceneEraTransitionDawn from '../assets/images/scene_era_transition_dawn_1796680598275.jpg';

const SCENE_EVENT_FORCE_SRC = './src/assets/images/scene_event_force_1796242964058.jpg';
const SCENE_EVENT_GALACTIC_SRC = './src/assets/images/scene_event_galactic_1796242962270.jpg';
const SCENE_GROUND_WAR_SRC = './src/assets/images/era_clone_wars_1795898382835.jpg';
const SCENE_CHARTER_SPIRE_SRC = './src/assets/images/era_high_republic_1795899566823.jpg';
const SCENE_SENATE_CHAMBER_SRC = './src/assets/images/era_late_republic_1796146397498.jpg';

export const CINEMATIC_SCENES = {
  careersBridge: hubCareersBridge,
  activitiesSpaceport: hubActivitiesSpaceport,
  lifeHangar: hubLifeHangar,
  eventForce: SCENE_EVENT_FORCE_SRC,
  eventUnderworld: sceneEventUnderworld,
  eventGalactic: SCENE_EVENT_GALACTIC_SRC,
  warFleetClash: sceneWarFleetClash,
  eraTransitionDawn: sceneEraTransitionDawn,
  groundWarAssault: SCENE_GROUND_WAR_SRC,
  careerCharterSpire: SCENE_CHARTER_SPIRE_SRC,
  careerSenateChamber: SCENE_SENATE_CHAMBER_SRC,
} as const;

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
      return CINEMATIC_SCENES.careersBridge;
    case 'career_charter_spire':
      return CINEMATIC_SCENES.careerCharterSpire;
    case 'career_senate_chamber':
      return CINEMATIC_SCENES.careerSenateChamber;
    case 'career_force_sanctum':
      return CINEMATIC_SCENES.eventForce;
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

interface BiomeGlowSpec {
  biomeName: string;
  glowTop: string;
  glowBottom: string;
}

const BIOME_GLOWS: Record<string, BiomeGlowSpec> = {
  core: {
    biomeName: 'Core Ecumenopolis',
    glowTop: 'rgba(66, 133, 212, 0.16)',
    glowBottom: 'rgba(224, 164, 62, 0.12)',
  },
  desert: {
    biomeName: 'Dune Frontier',
    glowTop: 'rgba(218, 138, 62, 0.16)',
    glowBottom: 'rgba(138, 72, 34, 0.12)',
  },
  ice: {
    biomeName: 'Glacial Expanse',
    glowTop: 'rgba(86, 204, 242, 0.16)',
    glowBottom: 'rgba(38, 92, 146, 0.12)',
  },
  forest: {
    biomeName: 'Verdant Wilds',
    glowTop: 'rgba(58, 168, 122, 0.15)',
    glowBottom: 'rgba(34, 96, 84, 0.12)',
  },
  volcanic: {
    biomeName: 'Obsidian Ashworld',
    glowTop: 'rgba(214, 78, 72, 0.16)',
    glowBottom: 'rgba(196, 102, 42, 0.12)',
  },
  unknown: {
    biomeName: 'Unknown Regions',
    glowTop: 'rgba(116, 98, 224, 0.15)',
    glowBottom: 'rgba(56, 164, 218, 0.12)',
  },
};

const DESERT_WORLDS = new Set([
  'tatooine',
  'jakku',
  'geonosis',
  'ryloth',
  'nevarro',
  'jedha',
  'cantonica',
  'crait',
  'pasaana',
  'arvala_7',
  'utapau',
  'rattatak',
  'hypori',
  'mapuzo',
  'ambria',
]);
const ICE_WORLDS = new Set([
  'hoth',
  'ilum',
  'csilla',
  'mygeeto',
  'kamino',
  'mon_cala',
  'manaan',
  'arkania',
  'pantora',
  'krownest',
  'ojom',
  'narkina_5',
  'ahch_to',
  'kef_bir',
  'champala',
  'obroa_skai',
  'aquaris',
  'kaller',
  'zeffo',
]);
const FOREST_WORLDS = new Set([
  'endor',
  'kashyyyk',
  'dagobah',
  'naboo',
  'yavin_4',
  'tython',
  'dantooine',
  'onderon',
  'felucia',
  'takodana',
  'odessen',
  'lothal',
  'thyferra',
  'ithor',
  'bimmisaari',
  'ossus',
  'aldhani',
  'bogano',
  'tanalorr',
  'wayland',
  'raxus',
  'serenno',
  'lira_san',
  'cerea',
  'taanab',
  'thustra',
  'rishi',
  'bakura',
  'zonama_sekot',
  'rakata_prime',
]);
const VOLCANIC_WORLDS = new Set([
  'mustafar',
  'korriban',
  'dathomir',
  'malachor',
  'exegol',
  'kessel',
  'sullust',
  'umbara',
  'nevarro',
  'byss',
  'prakith',
  'nkllon',
  'vjun',
  'bracca',
  'lahmu',
  'florrum',
  'nal_hutta',
  'mimban',
  'peridea',
  'mortis',
]);

function resolveBiomeGlow(planetId: string | undefined, region: string | undefined): BiomeGlowSpec {
  const id = (planetId ?? '').toLowerCase();
  if (VOLCANIC_WORLDS.has(id)) return BIOME_GLOWS.volcanic;
  if (ICE_WORLDS.has(id)) return BIOME_GLOWS.ice;
  if (DESERT_WORLDS.has(id)) return BIOME_GLOWS.desert;
  if (FOREST_WORLDS.has(id)) return BIOME_GLOWS.forest;
  if ((region ?? '').toLowerCase().includes('unknown')) return BIOME_GLOWS.unknown;
  return BIOME_GLOWS.core;
}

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
  const biome = resolveBiomeGlow(planet?.id ?? state.currentPlanetId, planet?.region);

  return {
    accentHex: palette.accentHex,
    accentRgb: palette.accentRgb,
    secondaryHex: palette.secondaryHex,
    secondaryRgb: palette.secondaryRgb,
    accentLabel: palette.label,
    biomeName: biome.biomeName,
    biomeGlowTop: biome.glowTop,
    biomeGlowBottom: biome.glowBottom,
    portraitRingColor: palette.accentHex,
    portraitGlowRgba: `rgba(${palette.accentRgb}, 0.32)`,
    eraBannerImage: era?.bannerImage,
  };
}

export function getEventSceneImage(
  category: EventCategory,
  eraBannerImage?: string
): string {
  switch (category) {
    case 'force':
      return CINEMATIC_SCENES.eventForce;
    case 'underworld':
      return CINEMATIC_SCENES.eventUnderworld;
    case 'galactic':
      return CINEMATIC_SCENES.eventGalactic;
    case 'career':
      return CINEMATIC_SCENES.careersBridge;
    case 'faction':
      return eraBannerImage || CINEMATIC_SCENES.eventGalactic;
    case 'personal':
    default:
      return CINEMATIC_SCENES.activitiesSpaceport;
  }
}
