import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { BASE_CATALOG } from './catalog';
import { clearEraDataCaches, createCharacter, hydrateCatalogForEra } from './engine';
import {
  computeStateEventDeltas,
  detectAgeUpEventSignal,
  formatEventDeltaItems,
  getDatapadVisualMode,
} from './eventSignals';

const fixedRng = (value: number) => () => value;

function createLocalFileFetcher() {
  return async (url: string): Promise<unknown> => {
    const rel = url.replace(/^(?:\.\/|\/)+/, '');
    const fullPath = path.resolve(process.cwd(), 'public', rel);
    const raw = await fs.readFile(fullPath, 'utf-8');
    return JSON.parse(raw);
  };
}

test('eventSignals computes accurate Character Event deltas and derives category-specific Datapad visual modes', async () => {
  clearEraDataCaches();
  const catalog = await hydrateCatalogForEra(BASE_CATALOG, 'clone_wars', {
    fetcher: createLocalFileFetcher(),
  });

  const before = createCharacter(
    catalog,
    {
      name: 'Aayla Vane',
      eraId: 'clone_wars',
      speciesId: 'twilek',
      factionId: 'jedi_order',
      forceSensitive: true,
      startingAge: 22,
    },
    fixedRng(0.5)
  );

  const after = {
    ...before,
    credits: before.credits + 1800,
    forceLevel: before.forceLevel + 7,
    stats: {
      ...before.stats,
      health: before.stats.health - 6,
      intellect: before.stats.intellect + 5,
    },
  };

  const signal = computeStateEventDeltas(
    before,
    after,
    {
      kind: 'character',
      source: 'random_event',
      category: 'force',
      title: 'Kyber Resonance Vision',
      summary: 'You attuned to an ancient crystal hidden beneath Ilum.',
    },
    catalog
  );

  assert.equal(signal.kind, 'character');
  assert.equal(signal.creditsDelta, 1800);
  assert.equal(signal.statDeltas.health, -6);
  assert.equal(signal.statDeltas.intellect, 5);
  assert.equal(signal.statDeltas.forceLevel, 7);

  const chips = formatEventDeltaItems(signal);
  assert.ok(chips.some((c) => c.key === 'credits' && c.formatted === '+1,800 cr' && c.tone === 'positive'));
  assert.ok(chips.some((c) => c.key === 'health' && c.formatted === '-6 Health' && c.tone === 'negative'));
  assert.ok(chips.some((c) => c.key === 'forceLevel' && c.formatted === '+7 Force' && c.tone === 'positive'));

  assert.equal(getDatapadVisualMode(after, signal, catalog), 'character_force');
  assert.equal(getDatapadVisualMode(after, null, catalog), 'normal');
});

test('detectAgeUpEventSignal surfaces non-modal Galactic Milestones and switches Datapad to galactic alert mode', async () => {
  clearEraDataCaches();
  const catalog = await hydrateCatalogForEra(BASE_CATALOG, 'clone_wars', {
    fetcher: createLocalFileFetcher(),
  });

  const prev = createCharacter(
    catalog,
    {
      name: 'Rex Ordo',
      eraId: 'clone_wars',
      speciesId: 'human',
      factionId: 'galactic_republic',
      forceSensitive: false,
      startingAge: 24,
    },
    fixedRng(0.5)
  );

  const next = {
    ...prev,
    currentYear: prev.currentYear + 1,
    age: prev.age + 1,
    chronicle: [
      {
        id: 'ms_geonosis',
        year: -22,
        age: 25,
        title: 'First Battle of Geonosis',
        body: 'The Grand Army of the Republic deploys to Geonosis as the Clone Wars erupt across the galaxy.',
        type: 'milestone' as const,
      },
      ...prev.chronicle,
    ],
  };

  const galacticSignal = detectAgeUpEventSignal(prev, next, catalog);
  assert.ok(galacticSignal, 'Expected non-modal galactic milestone to produce an EventImpactSignal');
  assert.equal(galacticSignal.kind, 'galactic');
  assert.equal(galacticSignal.source, 'galactic_milestone');
  assert.equal(galacticSignal.title, 'First Battle of Geonosis');
  assert.ok(galacticSignal.matchedLoreId, 'Expected galactic milestone to resolve matching archive lore');
  assert.equal(getDatapadVisualMode(next, galacticSignal, catalog), 'galactic');

  // Pending Era Transition always forces galactic Datapad visual mode
  const transitionState = { ...prev, pendingTransitionId: 'trans_order_66' };
  assert.equal(getDatapadVisualMode(transitionState, null, catalog), 'galactic');
});
