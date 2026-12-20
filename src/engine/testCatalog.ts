// Node-only fixtures for full careers and multigeneration simulations.
import fs from 'node:fs';
import path from 'node:path';
import { BASE_CATALOG } from './catalog';
import type { ActivityData, CareerMilestoneData, EraTransition, EventData, ForcePowerData, GameCatalog,
  JobData, PlanetData, StarshipData } from './types';

const DATA_DIR = path.resolve(process.cwd(), 'public', 'data');

function readJson<T>(filename: string): T {
  return JSON.parse(fs.readFileSync(path.join(DATA_DIR, filename), 'utf8')) as T;
}

export const PLANETS = readJson<PlanetData[]>('planets.json');
const STARSHIPS = readJson<StarshipData[]>('starships.json');
const ACTIVITIES = readJson<ActivityData[]>('activities.json');
export const TRANSITIONS = readJson<EraTransition[]>('transitions.json');
export const MILESTONES = readJson<CareerMilestoneData[]>('career_milestones.json');
export const FORCE_POWERS = readJson<ForcePowerData[]>('force_powers.json');

export const JOBS_BY_ERA: Record<string, JobData[]> = {};
const EVENTS_BY_ERA: Record<string, EventData[]> = {};
for (const era of BASE_CATALOG.eras) {
  JOBS_BY_ERA[era.id] = readJson<JobData[]>(`jobs_${era.id}.json`);
  EVENTS_BY_ERA[era.id] = readJson<EventData[]>(`events_${era.id}.json`);
}

export function buildCatalogForEra(eraId: string, extraJobs: JobData[] = []): GameCatalog {
  return {
    ...BASE_CATALOG,
    jobs: [...JOBS_BY_ERA[eraId], ...extraJobs],
    events: [...BASE_CATALOG.events, ...EVENTS_BY_ERA[eraId]],
    planets: PLANETS,
    starships: STARSHIPS,
    activities: ACTIVITIES,
    transitions: TRANSITIONS,
    careerMilestones: MILESTONES,
    forcePowers: FORCE_POWERS,
  };
}

export function makeSeededRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}
