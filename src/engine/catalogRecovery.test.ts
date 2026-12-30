import test from 'node:test';
import assert from 'node:assert/strict';
import { BASE_CATALOG } from './catalog';
import { clearEraDataCaches, hydrateCatalogForEra } from './simulation/catalogLoader';
import { createLocalFileFetcher } from '../testing/catalogFetcher';

test('a required registry failure rejects hydration; retry can load all data without replacing a good source era', async (t) => {
  clearEraDataCaches();
  t.after(() => clearEraDataCaches());
  const file = createLocalFileFetcher();
  const source = await hydrateCatalogForEra(BASE_CATALOG, 'clone_wars', { fetcher: file });
  const target = 'reign_of_empire';
  let unavailable = true;
  const fetcher = async (url: string) => {
    if (unavailable && url.endsWith('events_reign_of_empire.json')) throw new Error('offline');
    return file(url);
  };
  await assert.rejects(hydrateCatalogForEra(BASE_CATALOG, target, { fetcher }), /offline/);
  assert.equal(source.jobs.every(job => job.era.includes('clone_wars')), true);
  assert.equal(source.planets.length, 178);
  unavailable = false;
  const restored = await hydrateCatalogForEra(BASE_CATALOG, target, { fetcher });
  assert.ok(restored.jobs.length > 0 && restored.events.length > 0);
  assert.ok(restored.jobs.every(job => job.era.includes(target)));
});

test('empty required shared data is rejected before caching and can be retried', async (t) => {
  clearEraDataCaches();
  t.after(() => clearEraDataCaches());
  const file = createLocalFileFetcher();
  let empty = true;
  let planetReads = 0;
  const fetcher = async (url: string) => {
    if (url.endsWith('planets.json')) {
      planetReads++;
      if (empty) return [];
    }
    return file(url);
  };
  await assert.rejects(hydrateCatalogForEra(BASE_CATALOG, 'clone_wars', { fetcher }), /nonempty registry/);
  empty = false;
  const restored = await hydrateCatalogForEra(BASE_CATALOG, 'clone_wars', { fetcher });
  assert.equal(restored.planets.length, 178);
  assert.equal(planetReads, 2);
});

test('wrong-era or malformed rows cannot become the active catalog and do not poison retry', async (t) => {
  clearEraDataCaches();
  t.after(() => clearEraDataCaches());
  const file = createLocalFileFetcher();
  let wrongEra = true;
  const fetcher = async (url: string) => {
    if (wrongEra && url.endsWith('jobs_clone_wars.json')) return file('./data/jobs_reign_of_empire.json');
    return file(url);
  };
  await assert.rejects(hydrateCatalogForEra(BASE_CATALOG, 'clone_wars', { fetcher }), /Malformed jobs/);
  wrongEra = false;
  const restored = await hydrateCatalogForEra(BASE_CATALOG, 'clone_wars', { fetcher });
  assert.ok(restored.jobs.every(job => job.era.includes('clone_wars')));
  await assert.rejects(hydrateCatalogForEra(BASE_CATALOG, 'not_an_era', { fetcher }), /Unknown galactic era/);
});
