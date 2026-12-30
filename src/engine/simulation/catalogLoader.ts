import { withCivilianInstitutionJobs } from '../civilianCareerCatalog';
import type {
  ActivityData,
  CareerMilestoneData,
  EraTransition,
  EventData,
  ForcePowerData,
  GameCatalog,
  JobData,
  LoadEraDataOptions,
  PlanetData,
  StarshipData,
} from '../types';
import { getEraById } from '../catalogIndex';
import { withServiceJobs } from '../serviceJobCatalog';

export const DEFAULT_DATA_BASE_PATH = './data';

export const DEFAULT_JOBS_BASE_PATH = DEFAULT_DATA_BASE_PATH;

const eraJobs = new Map<string, JobData[]>();
const eraEvents = new Map<string, EventData[]>();

// The cache is private. Career continuity may read previous postings but cannot invalidate them.
export function cachedEraJobs(eraId: string): JobData[] | undefined {
  return eraJobs.get(eraId);
}

export function findCachedJob(jobId: string): JobData | undefined {
  for (const jobs of eraJobs.values()) {
    const job = jobs.find(item => item.id === jobId);
    if (job) return job;
  }
}

export function clearEraJobsCache(eraId?: string): void {
  if (eraId) eraJobs.delete(eraId);
  else eraJobs.clear();
}

export function clearEraDataCaches(eraId?: string): void {
  clearEraJobsCache(eraId);
  if (eraId) {
    eraEvents.delete(eraId);
  } else {
    eraEvents.clear();
    for (const resource of sharedCatalogs) resource.clear();
  }
}

function dataUrl(file: string, basePath = DEFAULT_DATA_BASE_PATH): string {
  return basePath.replace(/\/+$/, '') + '/' + file + '.json';
}

export function getEraJobsUrl(eraId: string, basePath = DEFAULT_DATA_BASE_PATH): string {
  return dataUrl('jobs_' + encodeURIComponent(eraId.trim()), basePath);
}

export function getEraEventsUrl(eraId: string, basePath = DEFAULT_DATA_BASE_PATH): string {
  return dataUrl('events_' + encodeURIComponent(eraId.trim()), basePath);
}

function readLocalJsonViaXhr(url: string): Promise<unknown> {
  return new Promise((resolve, reject) => {
    if (typeof XMLHttpRequest === 'undefined') {
      reject(new Error(`XMLHttpRequest unavailable for local asset ${url}`));
      return;
    }
    const xhr = new XMLHttpRequest();
    xhr.open('GET', url, true);
    xhr.overrideMimeType?.('application/json');
    xhr.onload = () => {
      if (xhr.status === 0 || (xhr.status >= 200 && xhr.status < 300)) {
        try {
          resolve(JSON.parse(xhr.responseText));
        } catch (parseErr) {
          reject(parseErr);
        }
      } else {
        reject(new Error(`Local XHR failed for ${url} (status ${xhr.status})`));
      }
    };
    xhr.onerror = () => reject(new Error(`Local XHR network error for ${url}`));
    xhr.send();
  });
}

async function fetchJsonArray<T>(
  url: string,
  label: string,
  fetcher?: (url: string) => Promise<unknown>
): Promise<T[]> {
  let payload: unknown;
  if (fetcher) {
    payload = await fetcher(url);
  } else {
    try {
      const response = await fetch(url, {
        headers: { Accept: 'application/json' },
      });
      if (!response.ok && response.status !== 0) {
        throw new Error(`Failed to fetch ${label} from ${url} (HTTP ${response.status})`);
      }
      payload = await response.json();
    } catch (fetchErr) {
      // Android WebView offline APKs running on file:// can block fetch() while permitting XHR
      const isFileProtocol =
        typeof window !== 'undefined' && window.location?.protocol === 'file:';
      if (isFileProtocol) {
        payload = await readLocalJsonViaXhr(url);
      } else {
        throw fetchErr;
      }
    }
  }
  if (!Array.isArray(payload)) {
    throw new Error(`Invalid ${label} payload at ${url}: expected JSON array.`);
  }
  if (payload.length === 0 || payload.some(row => !row || typeof row !== 'object' ||
      typeof (row as { id?: unknown }).id !== 'string' || !(row as { id: string }).id.trim())) {
    throw new Error(`Invalid ${label} payload at ${url}: expected nonempty registry rows with IDs.`);
  }
  return payload as T[];
}

async function loadEraRows<T>(
  eraId: string,
  kind: 'jobs' | 'events',
  cache: Map<string, T[]>,
  urlFor: (eraId: string, basePath?: string) => string,
  options: LoadEraDataOptions
): Promise<T[]> {
  if (!eraId) throw new Error(`Cannot load era ${kind} without a valid eraId.`);
  const cached = cache.get(eraId);
  if (cached && !options.forceReload) return cached;

  const url = urlFor(eraId, options.basePath);
  const raw = await fetchJsonArray<T>(url, `${kind} for era "${eraId}"`, options.fetcher);
  const rows = kind === 'jobs' ? withCivilianInstitutionJobs(eraId,withServiceJobs(eraId,raw as JobData[])) as T[] : raw;
  cache.set(eraId, rows);
  return rows;
}

export function loadJobsForEra(eraId: string, options: LoadEraDataOptions = {}): Promise<JobData[]> {
  return loadEraRows(eraId, 'jobs', eraJobs, getEraJobsUrl, options);
}

export function loadEventsForEra(eraId: string, options: LoadEraDataOptions = {}): Promise<EventData[]> {
  return loadEraRows(eraId, 'events', eraEvents, getEraEventsUrl, options);
}

// Only successful reads replace the cache. Failed refreshes leave the last good data available.
function sharedCatalog<T>(file: string, label: string) {
  let cached: T[] | undefined;
  const url = (basePath = DEFAULT_DATA_BASE_PATH) => dataUrl(file, basePath);
  async function load(options: LoadEraDataOptions = {}): Promise<T[]> {
    if (cached && !options.forceReload) return cached;
    cached = await fetchJsonArray<T>(url(options.basePath), label, options.fetcher);
    return cached;
  }
  return { url, load, clear: () => { cached = undefined; } };
}

const transitions = sharedCatalog<EraTransition>('transitions', 'galactic transitions');
const planets = sharedCatalog<PlanetData>('planets', 'galactic planets');
const starships = sharedCatalog<StarshipData>('starships', 'galactic starships');
const forcePowers = sharedCatalog<ForcePowerData>('force_powers', 'Force powers');
const careerMilestones = sharedCatalog<CareerMilestoneData>('career_milestones', 'career milestones');
const activities = sharedCatalog<ActivityData>('activities', 'galactic activities');
const sharedCatalogs = [transitions, planets, starships, forcePowers, careerMilestones, activities];

export const { load: loadTransitions, url: getTransitionsUrl } = transitions;
export const { load: loadPlanets, url: getPlanetsUrl } = planets;
export const { load: loadStarships, url: getStarshipsUrl } = starships;
export const { load: loadForcePowers, url: getForcePowersUrl } = forcePowers;
export const { load: loadCareerMilestones, url: getCareerMilestonesUrl } = careerMilestones;
export const { load: loadActivities, url: getActivitiesUrl } = activities;

/**
 * Hydrates a base catalog with ONLY the requested era's `data/jobs_[era_id].json`,
 * `data/events_[era_id].json`, `data/transitions.json`, and expansion catalogs
 * (`planets.json`, `starships.json`, `force_powers.json`, `career_milestones.json`, `activities.json`).
 */
export async function hydrateCatalogForEra(
  baseCatalog: GameCatalog,
  eraId: string,
  options: LoadEraDataOptions = {}
): Promise<GameCatalog> {
  if (!getEraById(baseCatalog, eraId)) throw new Error('Unknown galactic era: ' + eraId);
  const [
    eraJobs,
    eraEvents,
    transitions,
    planets,
    starships,
    forcePowers,
    careerMilestones,
    activities,
  ] = await Promise.all([
    loadJobsForEra(eraId, options),
    loadEventsForEra(eraId, options),
    loadTransitions(options),
    loadPlanets(options),
    loadStarships(options),
    loadForcePowers(options),
    loadCareerMilestones(options),
    loadActivities(options),
  ]);

  const invalidJobs = eraJobs.some(job => !Array.isArray(job.era) || !job.era.includes(eraId) ||
    typeof job.title !== 'string' || !Number.isFinite(job.rankTier) || !job.requirements || !job.riskLevel);
  const invalidEvents = eraEvents.some(event => typeof event.title !== 'string' || !Array.isArray(event.choices) || event.choices.length === 0);
  if (invalidJobs || invalidEvents) {
    clearEraDataCaches(eraId);
    throw new Error('Malformed jobs or events for ' + eraId + '.');
  }
  const invalidShared =
    transitions.some(row => !row.from_era || !row.to_era || !Array.isArray(row.faction_outcomes) && !row.faction_outcomes) ||
    planets.some(row => typeof row.name !== 'string' || !row.controlling_faction_by_era) ||
    starships.some(row => typeof row.name !== 'string' || !Array.isArray(row.eras) || !Number.isFinite(row.price)) ||
    forcePowers.some(row => typeof row.name !== 'string' || !Number.isFinite(row.min_force_stat)) ||
    careerMilestones.some(row => !Array.isArray(row.choices) || !row.choices.length) ||
    activities.some(row => typeof row.name !== 'string' || !Number.isFinite(row.cost));
  if (invalidShared) {
    for (const resource of sharedCatalogs) resource.clear();
    throw new Error('Malformed shared galactic registries.');
  }

  return {
    ...baseCatalog,
    jobs: eraJobs,
    events: eraEvents,
    transitions,
    planets,
    starships,
    forcePowers,
    careerMilestones,
    activities,
  };
}

/**
 * Startup helper that resolves the target era and dynamically fetches
 * `data/jobs_[era_id].json`, `data/events_[era_id].json`, and `data/transitions.json`.
 */
export async function initializeEngineForEra(
  baseCatalog: GameCatalog,
  eraId: string,
  options: LoadEraDataOptions = {}
): Promise<{
  catalog: GameCatalog;
  jobs: JobData[];
  events: EventData[];
  transitions: EraTransition[];
  eraId: string;
}> {
  const validEra = getEraById(baseCatalog, eraId) ?? baseCatalog.eras[0];
  if (!validEra) {
    throw new Error('Catalog must contain at least one era.');
  }
  const catalog = await hydrateCatalogForEra(baseCatalog, validEra.id, options);
  return {
    eraId: validEra.id,
    jobs: catalog.jobs,
    events: catalog.events,
    transitions: catalog.transitions,
    catalog,
  };
}
