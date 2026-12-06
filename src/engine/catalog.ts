import erasJson from '../data/eras.json';
import factionsJson from '../data/factions.json';
import lifeJson from '../data/life.json';
import crimesJson from '../data/crimes.json';
import minigamesJson from '../data/minigames.json';
import loreJson from '../data/lore.json';
import dailyLifeJson from '../data/daily_life.json';
import frontierContentJson from '../data/frontier_content.json';
import decreeDoctrinesJson from '../data/decree_doctrines.json';
import type {
  CrimeSidegig,
  DailyLifeCatalogData,
  DecreeDoctrineDef,
  EraData,
  FactionData,
  FrontierCatalogData,
  GameCatalog,
  LifeData,
  LoreEntry,
  MinigameCatalogData,
  PrisonFacility,
} from './types';

export const ERA_JOB_COUNTS: Record<string, number> = {
  dawn_of_jedi: 69,
  great_hyperspace_war: 57,
  mandalorian_wars: 71,
  jedi_civil_war: 57,
  old_republic: 190,
  new_sith_wars: 57,
  high_republic: 152,
  late_republic: 94,
  clone_wars: 193,
  reign_of_empire: 186,
  age_of_rebellion: 195,
  new_republic: 162,
  new_jedi_order: 103,
  rise_of_first_order: 170,
  legacy_era: 69,
};

export const TOTAL_PLAYABLE_JOBS = Object.values(ERA_JOB_COUNTS).reduce(
  (sum, count) => sum + count,
  0
);

export const ERA_EVENT_COUNTS: Record<string, number> = {
  dawn_of_jedi: 20,
  great_hyperspace_war: 8,
  old_republic: 19,
  mandalorian_wars: 20,
  jedi_civil_war: 8,
  new_sith_wars: 6,
  high_republic: 19,
  late_republic: 20,
  clone_wars: 43,
  reign_of_empire: 21,
  age_of_rebellion: 20,
  new_republic: 19,
  new_jedi_order: 20,
  rise_of_first_order: 19,
  legacy_era: 6,
};

export const TOTAL_PLAYABLE_EVENTS = Object.values(ERA_EVENT_COUNTS).reduce(
  (sum, count) => sum + count,
  0
);

export const TOTAL_CHARTED_WORLDS = 73;

export const TOTAL_MINIGAME_TYPES = new Set([
  ...(minigamesJson as MinigameCatalogData).funMinigames.map((m) => m.type),
  ...Object.values((minigamesJson as MinigameCatalogData).jobArchetypes)
    .flat()
    .map((m) => m.type),
]).size;

export const TOTAL_PLAYABLE_CRIMES = crimesJson.crimes.length;
export const TOTAL_SHOP_ASSETS = lifeJson.assets.length;

/**
 * Base data-driven catalog without bundled per-era job/event/transition/expansion arrays.
 * Era-specific careers, random events, galactic transitions, planets, starships, and Force powers
 * are fetched on demand via `hydrateCatalogForEra(BASE_CATALOG, eraId)` from `./data/*.json`.
 */
export const BASE_CATALOG: GameCatalog = {
  eras: erasJson as EraData[],
  factions: factionsJson as FactionData[],
  jobs: [],
  events: [],
  transitions: [],
  planets: [],
  starships: [],
  forcePowers: [],
  careerMilestones: [],
  activities: [],
  crimes: crimesJson.crimes as CrimeSidegig[],
  prisonsByEra: crimesJson.prisonsByEra as Record<string, PrisonFacility>,
  minigames: minigamesJson as MinigameCatalogData,
  life: lifeJson as LifeData,
  lore: loreJson as LoreEntry[],
  dailyLife: dailyLifeJson as DailyLifeCatalogData,
  frontier: frontierContentJson as FrontierCatalogData,
  decreeDoctrines: decreeDoctrinesJson as DecreeDoctrineDef[],
};

export const GAME_CATALOG: GameCatalog = BASE_CATALOG;
