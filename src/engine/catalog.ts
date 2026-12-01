import erasJson from '../data/eras.json';
import factionsJson from '../data/factions.json';
import lifeJson from '../data/life.json';
import crimesJson from '../data/crimes.json';
import minigamesJson from '../data/minigames.json';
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
  dawn_of_jedi: 36,
  mandalorian_wars: 39,
  old_republic: 161,
  high_republic: 120,
  late_republic: 56,
  clone_wars: 162,
  reign_of_empire: 150,
  age_of_rebellion: 156,
  new_republic: 131,
  rise_of_first_order: 129,
  new_jedi_order: 68,
};

export const TOTAL_PLAYABLE_JOBS = Object.values(ERA_JOB_COUNTS).reduce(
  (sum, count) => sum + count,
  0
);

export const ERA_EVENT_COUNTS: Record<string, number> = {
  dawn_of_jedi: 20,
  old_republic: 19,
  mandalorian_wars: 20,
  high_republic: 19,
  late_republic: 20,
  clone_wars: 43,
  reign_of_empire: 21,
  age_of_rebellion: 20,
  new_republic: 19,
  rise_of_first_order: 19,
  new_jedi_order: 20,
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
