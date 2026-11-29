import erasJson from '../data/eras.json';
import factionsJson from '../data/factions.json';
import lifeJson from '../data/life.json';
import crimesJson from '../data/crimes.json';
import minigamesJson from '../data/minigames.json';
import schemasJson from '../data/schemas.json';
import loreJson from '../data/lore.json';
import type {
  CrimeSidegig,
  EraData,
  FactionData,
  GameCatalog,
  LifeData,
  LoreEntry,
  MinigameCatalogData,
  PrisonFacility,
} from './types';

export const ERA_JOB_COUNTS: Record<string, number> = {
  dawn_of_jedi: 21,
  mandalorian_wars: 21,
  old_republic: 113,
  high_republic: 81,
  clone_wars: 117,
  reign_of_empire: 110,
  age_of_rebellion: 116,
  new_republic: 87,
  rise_of_first_order: 101,
  new_jedi_order: 24,
};

export const TOTAL_PLAYABLE_JOBS = Object.values(ERA_JOB_COUNTS).reduce(
  (sum, count) => sum + count,
  0
);

export const ERA_EVENT_COUNTS: Record<string, number> = {
  dawn_of_jedi: 14,
  old_republic: 13,
  mandalorian_wars: 14,
  high_republic: 13,
  clone_wars: 37,
  reign_of_empire: 15,
  age_of_rebellion: 14,
  new_republic: 13,
  rise_of_first_order: 13,
  new_jedi_order: 14,
};

export const TOTAL_PLAYABLE_EVENTS = Object.values(ERA_EVENT_COUNTS).reduce(
  (sum, count) => sum + count,
  0
);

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
};

export const GAME_CATALOG: GameCatalog = BASE_CATALOG;

export const MASTER_SCHEMAS = schemasJson;
