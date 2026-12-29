import test from 'node:test';
import assert from 'node:assert/strict';
import { BASE_CATALOG } from './catalog';
import { checkAssetEligibility, createCharacter } from './engine';
import { inventoryItems, itemTypes } from './inventory';
import { searchEntries, routes } from './wayfinder';
import { computeNextTurnDirective } from './navigation';
import { actionLocations } from './locations';
import { journey } from './destinies';

const assets = BASE_CATALOG.life.assets;
const state = {
  ...createCharacter(BASE_CATALOG, {
    name: 'Arden',
    eraId: 'old_republic',
    startingAge: 21,
    forceSensitive: false,
  }),
  credits: 5000,
  ownedAssetIds: [assets[0].id],
};
const options = { category: 'all', mode: 'All', query: '', order: 'Recommended' } as const;

test('every item belongs to one category and can be found by name without reordering the catalog', () => {
  const order = assets.map((a) => a.id);
  assert(assets.length >= 130);
  const grouped = itemTypes.flatMap(([category]) =>
    inventoryItems(assets, state, { ...options, category }),
  );
  assert.deepEqual(grouped.map((x) => x.id).sort(), [...order].sort());
  for (const a of assets)
    assert(inventoryItems(assets, state, { ...options, query: a.name }).includes(a));
  assert.deepEqual(
    order,
    assets.map((a) => a.id),
  );
});

test('inventory separates possessions from eligible purchases and respects age and price', () => {
  assert.deepEqual(
    inventoryItems(assets, state, { ...options, mode: 'Owned' }).map((x) => x.id),
    state.ownedAssetIds,
  );
  for (const age of [5, 16, 25]) {
    const player = { ...state, age };
    const eligible = inventoryItems(assets, player, { ...options, order: 'Price', mode: 'Can buy' });
    assert.deepEqual(
      new Set(eligible),
      new Set(assets.filter((a) => checkAssetEligibility(player, a).eligible)),
    );
    assert(eligible.every((a, i) => i === 0 || a.price >= eligible[i - 1].price));
  }
  assert.equal(inventoryItems(assets, state, options)[0].id, state.ownedAssetIds[0]);
  assert.equal(inventoryItems(assets, state, { ...options, query: 'not-in-this-galaxy' }).length, 0);
});

test('the health warning and bacta search reach treatment before similarly named merchandise', () => {
  const warning = computeNextTurnDirective(
    { ...state, actionsRemaining: 0, stats: { ...state.stats, health: 12 } },
    BASE_CATALOG,
  );
  assert.equal(warning?.targetSubTab, 'health');
  const links = [
    ...routes.map(([id, category, label, , , hint]) => ({ id, category, label, hint, keywords: id })),
    ...assets.map((a) => ({ id: a.id, label: a.name, category: 'Items', keywords: a.type })),
  ];
  assert.equal(searchEntries(links, 'bacta')[0].id, 'bacta');
  const investment = assets.find((a) => a.name.includes('Bacta'))!;
  assert.equal(searchEntries(links, investment.name)[0].id, investment.id);
});

test('existing shortcuts have a single destination after moving sections', () => {
  const targets = new Map(routes.map(([key, , , tab, view]) => [key, tab + '/' + view]));
  for (const [key, view] of Object.entries({
    homes: 'self/living',
    bacta: 'self/living',
    winds: 'assets/wealth',
    rackets: 'assets/wealth',
    adventures: 'self/adventures',
    auto: 'self/year',
    dispatch: 'galaxy/news',
    codex: 'galaxy/codex',
    'story-maker': 'chronicle/archive',
    'people-of-the-galaxy': 'self/overview',
    letters: 'self/family',
    service: 'path/duty',
  }))
    assert.equal(targets.get(key), view);
  for (const [key, [, view]] of Object.entries(actionLocations)) assert(!targets.has(key) && view);
});

 test('retired flight campaign leaves no finder shortcut and the pilot destiny uses genuine travel', () => {
  assert.equal(routes.some(([id])=>id==='afterlight'), false);
  const visited={...state,birthPlanetId:'coruscant',currentPlanetId:'coruscant'};
  const before=journey(visited,'wing')[1];
  assert.equal(before.route,'odyssey');
  assert.equal(before.done,false);
  const after=journey({...visited,currentPlanetId:'naboo'},'wing')[1];
  assert.equal(after.done,true);
 });
