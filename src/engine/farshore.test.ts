import test from 'node:test';
import assert from 'node:assert/strict';
import { BASE_CATALOG as catalog } from './catalog';
import {
  ageUpYear,
  continueAsChild,
  createCharacter,
  fastForwardYears,
  getAnnualEconomyBreakdown,
  migrateCharacterState,
} from './engine';
import { runSmartYears } from './annualRoutine';
import {
  sectorFor,
  perform,
  planet,
  advanceFarshore,
  circuit,
  powered,
  canReach,
  forecast,
  production,
  restoreSector,
  alertFarshore,
  crisis,
  logCount,
  crewRank,
  type Base,
} from './farshore';
import type { CharacterState } from './types';

function player() {
  const s = createCharacter(
    catalog,
    {
      name: 'Ari',
      eraId: 'old_republic',
      homeworld: 'Coruscant',
      speciesId: 'human',
      startingAge: 21,
      forceSensitive: false,
    },
    () => 0.5,
  );
  return { ...s, credits: 15000, actionsRemaining: 25 };
}
const board = (s: CharacterState, site = 0, crew = 0) => perform(s, { do: 'board', site, crew });
const solve = (s: CharacterState, site = 0, crew = 0, choice = 0) => {
  let u = board(s, site, crew);
  for (let j = 0; j < 9 && u.farshore?.mission?.logs !== 7; j++) u = perform(u, { do: 'assist' });
  assert.equal(u.farshore?.mission?.logs, 7);
  return perform(u, { do: 'resolve', choice });
};
const build = (s: CharacterState, site = 0, kind: Base = 'Colony') =>
  perform(s, { do: 'build', site, kind, name: '  North  ' });
const year = (s: CharacterState) =>
  advanceFarshore({ ...s, currentYear: s.currentYear + 1, age: s.age + 1 });
test('pre-3.8 characters need no world, ship or new save and cannot bypass locks', () => {
  const s = player();
  assert(!s.world && !s.farshore);
  assert(!migrateCharacterState(s)?.farshore);
  for (const a of [
    { ...s, age: 15 },
    { ...s, alive: false },
    { ...s, pendingEventId: 'decision' },
    { ...s, actionsRemaining: 0 },
  ]) {
    assert.equal(board(a), a);
  }
  assert.equal(board(s, 1), s);
  assert.equal(board(s, 0, -1), s);
  const a = board(s);
  assert.equal(board(a), a);
  assert.equal(a.actionsRemaining, s.actionsRemaining - 1);
  assert.equal(perform(a, { do: 'resolve', choice: 0 }), a);
  assert.equal(perform(a, { do: 'turn', tile: 9 }), a);
  assert(!s.farshore);
});
test('seven distinct worlds and all 700 generated ship layouts are solvable, including the last gate', () => {
  const s = player();
  for (let seed = 0; seed < 100; seed++) {
    const f = { ...sectorFor(s), seed };
    const worlds = f.sites.map((_, i) => planet(f, i));
    for (const names of [
      worlds.map((w) => w.name),
      worlds.map((w) => w.biome),
      worlds.map((w) => w.story.ship),
    ])
      assert.equal(new Set<number | string>(names).size, 7);
    let life: CharacterState = { ...s, farshore: f };
    for (let i = 0; i < 7; i++) {
      assert.equal(canReach(life.farshore!, 6), i === 6);
      assert.equal(powered(circuit(f, i)).size, 9);
      life = solve(life, i, i % 3, i % 3);
      assert(life.farshore!.sites[i]);
      assert.equal(board(life, i), life);
    }
    assert.equal(crewRank(life.farshore!, 0), 3);
  }
});
test('manual rotation, recovered feeds and valid partial progress persist across migration', () => {
  let a = board(player());
  const initial = a.farshore!.mission!.tiles;
  for (let j = 0; j < 4; j++) a = perform(a, { do: 'turn', tile: 1 });
  assert.deepEqual(a.farshore!.mission!.tiles, initial);
  a = perform(a, { do: 'assist' });
  assert.deepEqual(migrateCharacterState(JSON.parse(JSON.stringify(a)))?.farshore, a.farshore);
  assert.equal(restoreSector({ ...a.farshore!, sites: [] }), undefined);
  a.farshore!.mission!.tiles = [0];
  assert.deepEqual(restoreSector(a.farshore)?.mission?.tiles, initial);
  for (let j = 0; j < 9 && logCount(a.farshore!.mission!.logs) < 2; j++)
    a = perform(a, { do: 'assist' });
  const m = a.farshore!.mission!;
  m.logs = 5;
  assert.equal(perform(a, { do: 'resolve', choice: 1 }), a);
  const b = perform(a, { do: 'resolve', choice: 2 });
  assert.equal(b.farshore!.sites[0]?.logs, 5);
  assert.equal(perform(b, { do: 'resolve', choice: 2 }), b);
});
test('specialists, ship ownership and endings change rewards, growth and construction', () => {
  const s = player(),
    historian = solve(s),
    engineer = solve(s, 0, 1),
    pilot = solve(s, 0, 2);
  assert.equal(historian.credits - engineer.credits, 450);
  assert.equal(engineer.farshore!.alloy - pilot.farshore!.alloy, 1);
  assert.equal(
    solve({ ...s, ownedStarshipIds: ['ship'] }).farshore!.alloy,
    historian.farshore!.alloy + 1,
  );
  assert.equal(build(pilot).credits - build(engineer).credits, 400);
  const trade = solve(s, 0, 0, 1);
  assert.equal(trade.credits - historian.credits, 600);
  assert.equal(forecast(build(trade).farshore!, 0).growth, 10);
  assert.equal(forecast(build(historian).farshore!, 0).growth, 15);
  assert.equal(forecast(build(solve(s, 0, 0, 2)).farshore!, 0).alloy, 1);
});

test('neighboring colonies and stations trade both ways, upgrades cost resources and stop at tier three', () => {
  const a = build(solve(player()));
  assert.equal(build(a), a);
  const second = solve(a, 1, 1, 2);
  const poor = { ...second, credits: 0 };
  assert.equal(build(poor, 1), poor);
  const b = build(second, 1, 'Station');
  assert.equal(forecast(b.farshore!, 0).credits, forecast(a.farshore!, 0).credits + 95);
  assert.equal(production(b.farshore!).alloy, 2);
  const upgrade = (s: CharacterState) => perform(s, { do: 'upgrade', site: 1 });
  const c = upgrade(b);
  assert.equal(c.farshore!.sites[1]?.base?.tier, 2);
  assert.equal(upgrade(c), c);
  const d = upgrade(year(c));
  assert.equal(d.farshore!.sites[1]?.base?.tier, 3);
  assert.equal(upgrade(d), d);
});
test('annual report matches actual receipts once per year and carries through save and reload', () => {
  const a = build(solve(player()));
  const b = { ...a, farshore: undefined };
  const amount = production(a.farshore!).credits;
  assert.equal(
    getAnnualEconomyBreakdown(a, catalog).assetIncome -
      getAnnualEconomyBreakdown(b, catalog).assetIncome,
    amount,
  );
  const aged = ageUpYear(a, catalog, () => 0.95),
    other = ageUpYear(b, catalog, () => 0.95);
  assert.equal(aged.credits - other.credits, amount);
  assert.equal(aged.farshore?.income, amount);
  assert.equal(advanceFarshore(aged), aged);
  assert.deepEqual(migrateCharacterState(aged)?.farshore, aged.farshore);
});
test('both autopilots pause for a council request, other bases still earn, and replies cannot repeat', () => {
  const a = build(solve(build(solve(player())), 1), 1, 'Station');
  const b = year(year(year(a)));
  assert.equal(b.farshore?.incident, 0);
  assert.match(alertFarshore(b)!, /North/);
  assert.equal(fastForwardYears(b, 5, catalog).yearsAdvanced, 0);
  assert.equal(runSmartYears(b, 5, catalog).yearsAdvanced, 0);
  assert.equal(forecast(b.farshore!, 0).credits, 0);
  assert(production(b.farshore!).credits > 0);
  const c = year(year(year(b)));
  assert.equal(crisis(c.farshore!), crisis(b.farshore!));
  const d = perform(c, { do: 'respond', invest: true });
  assert.equal(d.farshore!.alloy, c.farshore!.alloy - 2);
  assert.equal(alertFarshore(d), undefined);
  assert.equal(perform(d, { do: 'respond', invest: true }), d);
  assert.equal(year(year(year(d))).farshore?.incident, 1);
  const e = perform(c, { do: 'respond', invest: false });
  assert.equal(production(e.farshore!).residents, production(c.farshore!).residents + 10);
});
test('heirs inherit an independent chart, outposts and an in-progress mystery', () => {
  const s = board(build(solve(player())), 1);
  s.relationships.push({
    id: 'heir',
    name: 'Kiri',
    role: 'Child',
    age: 9,
    isChild: true,
    species: 'human',
    affinity: 90,
  });
  const heir = continueAsChild({ ...s, alive: false }, 'heir', catalog, () => 0.5);
  assert(heir.success);
  assert.deepEqual(heir.state.farshore, { ...s.farshore, year: heir.state.currentYear });
  assert.notEqual(heir.state.farshore!.sites[0]!.base, s.farshore!.sites[0]!.base);
});

test('a sector of only colonies can obtain alloy even when all the salvage is spent', () => {
  const s = build(solve(player()));
  s.farshore!.alloy = 0;
  const buy = (a: CharacterState) => perform(a, { do: 'buyAlloy' });
  const poor = { ...s, credits: 349 };
  assert.equal(buy(poor), poor);
  const a = buy(buy(buy(s)));
  assert.equal(a.credits, s.credits - 1050);
  assert.equal(a.farshore!.alloy, 3);
  assert.equal(perform(a, { do: 'upgrade', site: 0 }).farshore!.sites[0]!.base?.tier, 2);
});
