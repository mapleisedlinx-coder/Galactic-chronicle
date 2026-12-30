import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { BASE_CATALOG } from './catalog';
import { createCharacter, getEraById, hydrateCatalogForEra } from './engine';
import {
  buildJobRequirements,
  CLONE_WARS_ERA_ID,
  filterAndSortJobs,
  formatJobSalary,
  GALACTIC_CIVIL_WAR_ERA_ID,
  MobileJobBoardView,
} from '../ui.js';

async function loadEraCatalogFromDisk(eraId: string) {
  const fetcher = async (url: string) => {
    const cleanRel = url.replace(/^(?:\.\/|\/)+/, '');
    const filePath = path.resolve(process.cwd(), 'public', cleanRel);
    const raw = await fs.readFile(filePath, 'utf8');
    return JSON.parse(raw);
  };
  return hydrateCatalogForEra(BASE_CATALOG, eraId, { fetcher, forceReload: true });
}

test('ui.js filterAndSortJobs, buildJobRequirements, and formatJobSalary handle Clone Wars and Galactic Civil War catalogs', async () => {
  const cwCatalog = await loadEraCatalogFromDisk(CLONE_WARS_ERA_ID);
  const gcwCatalog = await loadEraCatalogFromDisk(GALACTIC_CIVIL_WAR_ERA_ID);

  const cwChar = createCharacter(cwCatalog, {
    name: 'Rex Voss',
    eraId: CLONE_WARS_ERA_ID,
    speciesId: 'human',
    factionId: 'galactic_republic',
    startingAge: 22,
  });

  const cwFiltered = filterAndSortJobs({
    jobs: cwCatalog.jobs,
    state: cwChar,
    catalog: cwCatalog,
  });
  assert.ok(cwFiltered.length > 50, 'Clone Wars era has job cards');
  const mixed = [...cwCatalog.jobs, ...gcwCatalog.jobs];
  const current = filterAndSortJobs({jobs:mixed,state:cwChar,catalog:{...cwCatalog,jobs:mixed}});
  assert.ok(current.every(job=>job.era.includes(cwChar.eraId)));
  assert.ok(!current.some(job=>job.era.includes(GALACTIC_CIVIL_WAR_ERA_ID)&&!job.era.includes(cwChar.eraId)));

  assert.equal(cwFiltered[0].faction, 'galactic_republic', 'Player faction roles sort first');

  const cwJob = cwFiltered[0];
  const cwReqs = buildJobRequirements(cwJob, cwChar, cwCatalog);
  assert.ok(cwReqs.length >= 1, 'Job card exposes requirement items');
  assert.ok(
    formatJobSalary(cwJob, getEraById(cwCatalog, CLONE_WARS_ERA_ID)).includes('Republic Credits/yr')
  );

  const gcwChar = createCharacter(gcwCatalog, {
    name: 'Wedge Antilles',
    eraId: GALACTIC_CIVIL_WAR_ERA_ID,
    speciesId: 'human',
    factionId: 'rebel_alliance',
    startingAge: 22,
  });
  const gcwFiltered = filterAndSortJobs({
    jobs: gcwCatalog.jobs,
    state: gcwChar,
    catalog: gcwCatalog,
  });
  assert.ok(gcwFiltered.length > 50, 'Galactic Civil War era has job cards');
  assert.ok(
    formatJobSalary(gcwFiltered[0], getEraById(gcwCatalog, GALACTIC_CIVIL_WAR_ERA_ID)).includes(
      'Imperial Credits/yr'
    )
  );
});

test('MobileJobBoardView renders mobile cards with title, requirements, salary, and current-era category controls', async () => {
  const cwCatalog = await loadEraCatalogFromDisk(CLONE_WARS_ERA_ID);
  const cwChar = createCharacter(cwCatalog, {
    name: 'Aayla Voss',
    eraId: CLONE_WARS_ERA_ID,
    speciesId: 'human',
    factionId: 'galactic_republic',
    startingAge: 24,
  });

  const htmlCw = renderToStaticMarkup(
    React.createElement(MobileJobBoardView, {
      state: cwChar,
      catalog: cwCatalog,
      onApplyJob: () => {},
      onTravelPlanet: () => {},
    })
  );

  assert.ok(!htmlCw.includes('job-era-'));
  assert.ok(!htmlCw.includes('Era Registry Filter'));
  assert.ok(!htmlCw.includes('Era preview'));
  assert.ok(htmlCw.includes('data-testid="job-category-select"'));
  assert.ok(htmlCw.includes('data-testid="job-faction-select"'));
  assert.ok(htmlCw.includes('data-testid="job-tier-select"'));
  assert.ok(htmlCw.includes('Available now'));
  assert.ok(htmlCw.includes('All roles'));
  assert.ok(htmlCw.includes('data-testid="job-cards-list"'));
  assert.ok(htmlCw.includes('Requirements'));
  assert.ok(htmlCw.includes('Republic Credits/yr'));

  const gcwCatalog = await loadEraCatalogFromDisk(GALACTIC_CIVIL_WAR_ERA_ID);
  const gcwChar = createCharacter(gcwCatalog, {
    name: 'Iden Versio',
    eraId: GALACTIC_CIVIL_WAR_ERA_ID,
    speciesId: 'human',
    factionId: 'galactic_empire',
    startingAge: 24,
  });
  const htmlGcw = renderToStaticMarkup(
    React.createElement(MobileJobBoardView, {
      state: gcwChar,
      catalog: gcwCatalog,
      onApplyJob: () => {},
      onTravelPlanet: () => {},
    })
  );
  assert.ok(htmlGcw.includes('Imperial Credits/yr'));
  assert.ok(!htmlGcw.includes('Switch to Clone Wars'));
  assert.ok(!htmlGcw.includes('job-era-'));
});
