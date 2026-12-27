import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as game from './engine';
import { ageUpYear } from './simulation/advanceYear';
import { migrateCharacterState } from './simulation/saveGame';
import { loadPlanets, loadJobsForEra, findCachedJob } from './simulation/catalogLoader';
import { clampRange, clampInteger } from './limits';
import { hasNavigationModal, INITIAL_UI_MODAL_FLAGS, uiModalReducer } from './uiModalReducer';

test('the public entry point and individual systems share the same implementations', () => {
  assert.equal(game.ageUpYear, ageUpYear);
  assert.equal(game.migrateCharacterState, migrateCharacterState);
  assert.equal(game.loadPlanets, loadPlanets);
  assert.equal(game.loadJobsForEra, loadJobsForEra);
});

test('continuous values retain fractions and discrete values round before applying limits', () => {
  assert.equal(clampRange(0.73, 0, 1), 0.73);
  assert.equal(clampRange(-8, -4, 1), -4);
  assert.equal(clampInteger(1.5, 0, 5), 2);
  assert.equal(clampInteger(-1.5, -4, 1), -1);
  assert.equal(clampInteger(3.8, 0, 3.5), 3.5);
});

test('clearing one era keeps other postings and shared travel catalogs available', async t => {
  game.clearEraDataCaches();
  t.after(() => game.clearEraDataCaches());
  const calls: string[] = [];
  const fetcher = async (url: string) => {
    calls.push(url);
    return [{ id: url }];
  };
  const options = { fetcher, basePath: 'data///' };
  await loadJobsForEra('a', options);
  const second = await loadJobsForEra('b', options);
  const planets = await loadPlanets(options);
  await game.loadEventsForEra('a', options);
  game.clearEraDataCaches('a');
  assert.equal(findCachedJob('data/jobs_a.json'), undefined);
  assert.equal(findCachedJob('data/jobs_b.json'), second[0]);
  assert.equal(await game.loadJobsForEra('b', options), second);
  assert.equal(await game.loadPlanets(options), planets);
  await game.loadEventsForEra('a', options);
  await game.loadJobsForEra('a', options);
  assert.deepEqual(calls, [
    'data/jobs_a.json', 'data/jobs_b.json', 'data/planets.json',
    'data/events_a.json', 'data/events_a.json', 'data/jobs_a.json',
  ]);
});

test('invalid refreshes preserve the last good catalog until a full reset', async t => {
  game.clearEraDataCaches();
  t.after(() => game.clearEraDataCaches());
  const previous = await loadPlanets({ fetcher: async () => [{ id: 'home' }] });
  const broken = { fetcher: async () => ({ error: true }) };
  await assert.rejects(loadPlanets({ ...broken, forceReload: true }), /expected JSON array/);
  assert.equal(await loadPlanets(broken), previous);
  game.clearEraDataCaches();
  await assert.rejects(loadPlanets(broken), /expected JSON array/);
});

test('closing a view group preserves unrelated overlays and leaves previous flags intact', () => {
  const initial = { ...INITIAL_UI_MODAL_FLAGS, bountyModal: true, hallOfFame: true, saveSlots: true };
  const heir = uiModalReducer(initial, { type: 'close_group', group: 'expansion' });
  assert.deepEqual(heir, { ...initial, bountyModal: false });
  assert.ok(initial.bountyModal);
  const back = uiModalReducer(heir, { type: 'close_group', group: 'navigation' });
  assert.deepEqual(back, { ...INITIAL_UI_MODAL_FLAGS, saveSlots: true });
  assert.equal(uiModalReducer(back, { type: 'close_group', group: 'navigation' }), back);
});

test('Done and Escape dismiss succession and release menus without closing unrelated overlays', () => {
  for (const modal of ['successionPreview', 'releaseNotes', 'quickJump', 'hallOfFame'] as const) {
    let flags = { ...INITIAL_UI_MODAL_FLAGS, saveSlots: true };
    for (let cycle = 0; cycle < 3; cycle++) {
      flags = uiModalReducer(flags, { type: 'open', modal });
      assert.ok(hasNavigationModal(flags));
      flags = uiModalReducer(flags, { type: 'close_group', group: 'navigation' });
      assert.equal(flags[modal], false);
      assert.equal(hasNavigationModal(flags), false);
      assert.ok(flags.saveSlots);
    }
  }
});

test('older JavaScript and TypeScript clients use the same event and promotion implementations', async () => {
  const legacy = await import('../engine.js');
  const cycle = await import('./simulation/eraCycle.js');
  const promotion = await import('./simulation/promotionOffer');
  const narrative = await import('./narrative/sagaProse.js');
  assert.equal(legacy.normalizeEraCycleEvent, cycle.normalizeEraCycleEvent);
  for (const api of [legacy, game]) {
    assert.equal(api.ageUpYear, ageUpYear);
    assert.equal(api.handleAgeUpEraEvent, cycle.handleAgeUpEraEvent);
    assert.equal(api.evaluateAgeUpPromotionCheck, promotion.evaluateAgeUpPromotionCheck);
    assert.equal(api.applyAgeUpPromotionCheck, promotion.applyAgeUpPromotionCheck);
    assert.equal(api.composeCharacterChronicleSynopsis, narrative.composeCharacterChronicleSynopsis);
  }
});

test('save, fleet, relationship and workplace entry points preserve their public functions', async () => {
  const slots = await import('./saveSlots');
  const fleet = await import('./fleetExpansion');
  const personal = await import('./deepLifeEngine');
  const workplace = await import('./workplaceStories');
  assert.equal(slots.parseImportedSaveJson, (await import('./saves/importSave')).parseImportedSaveJson);
  assert.equal(slots.saveCharacterToSlot, (await import('./saves/slots')).saveCharacterToSlot);
  assert.equal(slots.restoreFullDynastyBundle, (await import('./saves/backups')).restoreFullDynastyBundle);
  assert.equal(fleet.resolveTacticalBattlePhase, (await import('./fleet/battle')).resolveTacticalBattlePhase);
  assert.equal(personal.careForAgingParentOrSibling, (await import('./personal/family')).careForAgingParentOrSibling);
  assert.equal(workplace.conductPromotionReview, (await import('./workplace/review')).conductPromotionReview);
});
