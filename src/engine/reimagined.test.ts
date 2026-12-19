import assert from 'node:assert/strict';
import { test } from 'node:test';
import { existsSync, readFileSync } from 'node:fs';
import { BASE_CATALOG } from './catalog';
import { createCharacter, migrateCharacterState } from './engine';
import { getLifeStageProfile, migrateLegacyTabId, PRIMARY_TAB_LABELS, PRIMARY_TAB_ORDER } from './navigation';
import { resolveLivingGalaxy5Decision } from './livingGalaxy5';
import { lifePriorities } from './lifePriorities';
import { landscape, orderPriorities, resumeFocus, surroundings } from './reimagined';
import { routes } from './wayfinder';
import type { GameCatalog } from './types';

const catalog: GameCatalog = {
  ...BASE_CATALOG,
  planets: JSON.parse(readFileSync('public/data/planets.json', 'utf8')),
};
const start = (startingAge = 18) => createCharacter(catalog, {
  name: 'Orin Dale', homeworld: 'Corellia', startingAge, startingYear: -22,
  factionId: 'independent_civilian', speciesId: 'human', eraId: 'clone_wars',
}, () => 0.82);

test('five hubs keep existing save keys and adapt for children', () => {
  assert.deepEqual(PRIMARY_TAB_ORDER.map(id => PRIMARY_TAB_LABELS[id]),
    ['My Life', 'Career', 'Galaxy', 'Empire', 'Chronicle']);
  assert.deepEqual(['life','career','factions','assets','story'].map(migrateLegacyTabId), PRIMARY_TAB_ORDER);
  assert.equal(migrateLegacyTabId('empire'), 'assets');
  assert.equal(getLifeStageProfile(start(4), false).tabLabels.path, 'Grow');
  assert.deepEqual(getLifeStageProfile(start(), false).tabLabels, PRIMARY_TAB_LABELS);
});

test('every world has a bundled landscape, and home and ship follow the save', () => {
  const art = new Set(catalog.planets.map(landscape));
  assert.ok(art.size >= 10);
  for (const file of art) assert.ok(existsSync('public/' + file), file);
  const s = start();
  const basic = surroundings({ ...s, ownedStarshipIds: [] }, catalog);
  assert.equal(basic.views.length, 2);
  const rich = surroundings({ ...s, housingTierId: 'planetary_estate', ownedStarshipIds: ['test'] },
    { ...catalog, starships: [{ ...catalog.starships[0], id: 'test', name: 'Dawn' }] });
  assert.notEqual(rich.views[1].art, basic.views[1].art);
  assert.equal(rich.views[2].label, 'Dawn');
  for (const v of rich.views) assert.ok(routes.some(([key]) => key === v.route));
  const remote = surroundings({ ...s, currentPlanetId: 'hoth' }, catalog);
  assert.notEqual(remote.views[0].art, basic.views[0].art);
  assert.equal(remote.local, s.livingGalaxy5?.worldConditions.hoth);
});

test('resume reflects a pending 5.0 decision and never spends it while viewing the dashboard', () => {
  const s = start();
  const before = JSON.stringify(s);
  const loaded = migrateCharacterState(JSON.parse(before))!;
  const focus = resumeFocus(loaded);
  assert.equal(focus?.key, 'living-galaxy');
  assert.equal(focus?.title, s.livingGalaxy5?.activeBeat?.title);
  const list = lifePriorities(s, catalog);
  const ordered = orderPriorities(s, list);
  assert.equal(ordered[0].key, focus?.key);
  assert.equal(ordered.length, list.length);
  assert.equal(JSON.stringify(s), before);
  const beat = loaded.livingGalaxy5!.activeBeat!;
  const result = resolveLivingGalaxy5Decision(loaded, beat.choices[1].id, catalog);
  assert.ok(result.resolved);
  assert.notEqual(resumeFocus(result.state)?.title, beat.title);
});

test('resume respects pending modals, injuries, legacy saves and unavailable links', () => {
  const s = start();
  assert.equal(resumeFocus(null), undefined);
  assert.equal(resumeFocus({ ...s, livingGalaxy5: undefined }), undefined);
  assert.equal(resumeFocus({ ...s, alive: false }), undefined);
  assert.equal(resumeFocus({ ...s, pendingEventId: 'choice' }), undefined);
  const hurt = { ...s, stats: { ...s.stats, health: 30 } };
  assert.equal(resumeFocus(hurt)?.key, 'bacta');
  const visible = lifePriorities(hurt, catalog, key => key !== 'bacta');
  assert.ok(!orderPriorities(hurt, visible).some(v => v.key === 'bacta'));
  assert.deepEqual(orderPriorities(hurt, []), []);
});
