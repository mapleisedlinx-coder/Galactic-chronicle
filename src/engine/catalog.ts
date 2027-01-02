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
import electionsJson from '../data/elections.json';
import type {
  CrimeSidegig,
  DailyLifeCatalogData,
  DecreeDoctrineDef,
  ElectionCatalogData,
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

import { additionalJobCount } from './serviceJobCatalog';
import { civilianInstitutionJobCount } from './civilianCareerCatalog';

export const ERA_JOB_COUNTS: Record<string, number> = {
  dawn_of_jedi: 508,
  great_hyperspace_war: 585,
  mandalorian_wars: 510,
  jedi_civil_war: 585,
  old_republic: 818,
  new_sith_wars: 585,
  high_republic: 695,
  late_republic: 611,
  clone_wars: 768,
  reign_of_empire: 782,
  age_of_rebellion: 775,
  new_republic: 658,
  new_jedi_order: 537,
  rise_of_first_order: 709,
  legacy_era: 665,
};

for (const era of Object.keys(ERA_JOB_COUNTS)) ERA_JOB_COUNTS[era] += additionalJobCount(era)+civilianInstitutionJobCount(era);

export const TOTAL_PLAYABLE_JOBS = Object.values(ERA_JOB_COUNTS).reduce(
  (sum, count) => sum + count,
  0
);

export const ERA_EVENT_COUNTS: Record<string, number> = {
  dawn_of_jedi: 29,
  great_hyperspace_war: 29,
  old_republic: 28,
  mandalorian_wars: 29,
  jedi_civil_war: 29,
  new_sith_wars: 27,
  high_republic: 28,
  late_republic: 29,
  clone_wars: 52,
  reign_of_empire: 33,
  age_of_rebellion: 29,
  new_republic: 28,
  new_jedi_order: 29,
  rise_of_first_order: 28,
  legacy_era: 27,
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
  elections: electionsJson as unknown as ElectionCatalogData,
};

export const GAME_CATALOG: GameCatalog = BASE_CATALOG;
