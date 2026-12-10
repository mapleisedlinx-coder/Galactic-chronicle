import erasJson from '../data/eras.json';
import factionsJson from '../data/factions.json';
import lifeJson from '../data/life.json';
import crimesJson from '../data/crimes.json';
import minigamesJson from '../data/minigames.json';
import loreJson from '../data/lore.json';
import dailyLifeJson from '../data/daily_life.json';
import frontierContentJson from '../data/frontier_content.json';
import decreeDoctrinesJson from '../data/decree_doctrines.json';
import underworldRoutesJson from '../data/underworld_routes.json';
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
  UnderworldRouteDef,
} from './types';

export const ERA_JOB_COUNTS: Record<string, number> = {
  dawn_of_jedi: 142,
  great_hyperspace_war: 181,
  mandalorian_wars: 141,
  jedi_civil_war: 181,
  old_republic: 310,
  new_sith_wars: 181,
  high_republic: 257,
  late_republic: 194,
  clone_wars: 321,
  reign_of_empire: 302,
  age_of_rebellion: 311,
  new_republic: 261,
  new_jedi_order: 194,
  rise_of_first_order: 272,
  legacy_era: 217,
};

export const TOTAL_PLAYABLE_JOBS = Object.values(ERA_JOB_COUNTS).reduce(
  (sum, count) => sum + count,
  0
);

export const ERA_EVENT_COUNTS: Record<string, number> = {
  dawn_of_jedi: 23,
  great_hyperspace_war: 13,
  old_republic: 22,
  mandalorian_wars: 23,
  jedi_civil_war: 13,
  new_sith_wars: 11,
  high_republic: 22,
  late_republic: 23,
  clone_wars: 46,
  reign_of_empire: 27,
  age_of_rebellion: 23,
  new_republic: 22,
  new_jedi_order: 23,
  rise_of_first_order: 22,
  legacy_era: 11,
};

export const TOTAL_PLAYABLE_EVENTS = Object.values(ERA_EVENT_COUNTS).reduce(
  (sum, count) => sum + count,
  0
);

export const TOTAL_CHARTED_WORLDS = 178;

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
  underworldRoutes: (underworldRoutesJson as unknown as { routes: UnderworldRouteDef[] }).routes,
};

export const GAME_CATALOG: GameCatalog = BASE_CATALOG;
