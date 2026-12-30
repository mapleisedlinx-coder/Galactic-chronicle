import { withCivilianInstitutionJobs } from './civilianCareerCatalog';
// Node-only fixtures for full careers and multigeneration simulations.
import fs from 'node:fs';
import path from 'node:path';
import { BASE_CATALOG } from './catalog';
import { withServiceJobs } from './serviceJobCatalog';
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

// Each test file runs in its own process. Most only play one era.
function eraLoader<T>(kind: 'jobs' | 'events') {
  const rows = new Map<string, T[]>();
  return (eraId: string): T[] => {
    const cached = rows.get(eraId);
    if (cached) return cached;
    if (!BASE_CATALOG.eras.some(era => era.id === eraId)) throw new Error('Unknown test era ' + eraId);
    const raw = readJson<T[]>(kind + '_' + eraId + '.json');
    const data = kind === 'jobs' ? withCivilianInstitutionJobs(eraId,withServiceJobs(eraId,raw as JobData[])) as T[] : raw;
    rows.set(eraId, data);
    return data;
  };
}

export const jobsForEra = eraLoader<JobData>('jobs');
const eventsForEra = eraLoader<EventData>('events');

export function buildCatalogForEra(eraId: string, extraJobs: JobData[] = []): GameCatalog {
  return {
    ...BASE_CATALOG,
    jobs: [...jobsForEra(eraId), ...extraJobs],
    events: [...BASE_CATALOG.events, ...eventsForEra(eraId)],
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
