import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BASE_CATALOG as catalog } from './catalog';
import {
  createCharacter,
  ageUpYear,
  continueAsChild,
  migrateCharacterState,
  getAnnualEconomyBreakdown,
} from './engine';
import {
  layout,
  port,
  grants,
  resolveArrival,
  restoreStation,
  stationPay,
  options,
  honors,
  type Decision,
  type Station,
} from './starhaven';
import { lifePriorities } from './lifePriorities';
import { buildTodayPriorityDeck } from './todayDeck';
import type { CharacterState as Life } from './types';

function start() {
  return createCharacter(
    catalog,
    {
      name: 'Sera Tann',
      stationStart: true,
      startingAge: 20,
      eraId: 'clone_wars',
      startingYear: -22,
      speciesId: 'human',
      homeworld: 'Corellia',
      factionId: 'independent_civilian',
    },
    () => 0.42,
  );
}
const advance = (s: Life) => ({
  ...s,
  currentYear: s.currentYear + 1,
  age: s.age + 1,
  actionsRemaining: 3,
});
const reload = (s: Life) => migrateCharacterState(JSON.parse(JSON.stringify(s)))!;
const plan: Decision[] = [
  [3, 0, 2],
  [0, 1, 2],
  [1, 2, 1],
  [2, 5, 1],
  [4, 3, 1],
  [5, 4, 2],
].map(([bay, slot, choice]) => ({ bay, slot, choice }));
const first = plan[0];

test('the ring connects edge berths and bonuses count once, never across gaps', () => {
  assert.deepEqual(layout([0, -1, -1, -1, -1, 1]), {
    pairs: [true, false, false],
    rescue: 2,
    alloy: 0,
    food: 2,
    income: 50,
  });
  assert.deepEqual(layout([0, 2, 4, 1, 3, 5]).pairs, [false, false, false]);
  assert.deepEqual(layout([2, 3, 0, 1, 4, 5]), {
    pairs: [true, true, true],
    rescue: 3,
    alloy: 3,
    food: 5,
    income: 250,
  });
});
test('previewing a build changes neither the ring nor the economy', () => {
  const s = start(),
    p = port(s.station);
  const r = options(p, 3, 0)[2];
  assert.equal(r.saved, 10);
  assert.equal(r.alloy, 7);
  assert.equal(r.food, 5);
  assert.equal(r.pay, 700);
  assert.equal(r.lock, '');
  assert.equal(p.grid[0], -1);
  assert.equal(stationPay(s), 0);
  assert.ok(options(p, -1, 0)[2].lock);
  assert.equal(options(p, 0, 0)[0].food, 9);
});
test('legacy lives can enter once per year and reject invalid actions with no charge', () => {
  const s = { ...start(), station: undefined };
  for (const patch of [
    { alive: false },
    { age: 15 },
    { pendingEventId: 'event' },
    { actionsRemaining: 0 },
  ]) {
    const bad = { ...s, ...patch };
    assert.equal(resolveArrival(bad, first), bad);
  }
  for (const bad of [
    { slot: -1 },
    { slot: 6 },
    { bay: -2 },
    { bay: 6 },
    { bay: -1 },
    { choice: 3 },
    { choice: NaN },
    { bay: 2 },
  ]) {
    assert.equal(resolveArrival(s, { ...first, ...bad }), s);
  }
  const after = resolveArrival(s, first);
  assert.equal(after.actionsRemaining, s.actionsRemaining - 1);
  assert.equal(after.credits, s.credits + 700);
  assert.equal(after.station?.founder, s.name);
  assert.equal(resolveArrival(after, plan[1]), after);
  const next = advance(reload(after));
  assert.equal(resolveArrival(next, { ...first, choice: 0, slot: 1 }), next);
  assert.equal(resolveArrival(next, { ...plan[1], slot: 0 }), next);
  assert.ok(lifePriorities(next, catalog).some((p) => p.key === 'starhaven'));
  assert.ok(buildTodayPriorityDeck(next, catalog).cards.some((p) => p.id === 'today_starhaven'));
});
test('six perfect arrivals and all links are achievable without partner supplies', () => {
  let s = start();
  for (const [i, d] of plan.entries()) {
    const paid = reload(resolveArrival(s, d));
    assert.equal(port(paid.station).rescued, (i + 1) * 10);
    assert.equal(paid.station?.turns.length, i + 1);
    assert.equal(paid.station?.turns.at(-1)?.grants, 0);
    assert.equal(resolveArrival(paid, d), paid);
    s = advance(paid);
  }
  const p = port(s.station);
  assert.equal(honors(p.rescued), 'No one left behind');
  assert.equal(stationPay(s), 550);
  assert.equal(resolveArrival(s, first), s);
  assert.equal(
    lifePriorities(s, catalog).some((p) => p.key === 'starhaven'),
    false,
  );
  assert.equal(s.chronicle[0].type, 'milestone');
});
test('shortages lock individual orders but a free fallback is always available', () => {
  const p = { ...port(), food: 0, alloy: 0 };
  assert.ok(options(p, 3, 0)[0].lock);
  const routes = options(p, -1, 0);
  assert.equal(routes[0].lock, '');
  assert.ok(routes[1].lock && routes[2].lock);
  let s = start();
  for (let i = 0; i < 6; i++) s = advance(resolveArrival(s, { bay: -1, slot: 0, choice: 0 }));
  assert.equal(port(s.station).rescued, 24);
  assert.equal(stationPay(s), 120);
});
test('partner shipments arrive once, including mid-campaign and across a reload', () => {
  const s = advance(resolveArrival(start(), first));
  const bonuses = {
    ...s,
    signal: { reports: [{}] },
    beacon: { rescued: 2 },
    racingState: { podiums: 1 },
  } as Life;
  assert.equal(grants(bonuses), 7);
  assert.equal(port(bonuses.station, 7).alloy, 10);
  const station = resolveArrival(bonuses, plan[1]).station;
  const next = reload({ ...s, station });
  const before = port(next.station);
  assert.equal(before.grants, 7);
  assert.deepEqual(port(next.station, 7), before);
  const ordinary = port(resolveArrival(s, plan[1]).station);
  assert.equal(before.food, ordinary.food + 3);
  assert.equal(before.alloy, ordinary.alloy + 3);
});
test('annual forecast and settled credits include the same station dividend', () => {
  const s = resolveArrival(start(), first),
    base = { ...s, station: undefined };
  const estimate = (life: Life) => getAnnualEconomyBreakdown(life, catalog, true).assetIncome;
  assert.equal(estimate(s) - estimate(base), 50);
  const paid = ageUpYear(s, catalog, () => 0.5),
    control = ageUpYear(base, catalog, () => 0.5);
  assert.equal(paid.age, s.age + 1);
  assert.equal(paid.credits - control.credits, 50);
  assert.equal(paid.station?.turns.length, 1);
});
test('the heir inherits both the station and this year’s docking limit', () => {
  const parent = resolveArrival(
    {
      ...start(),
      age: 42,
      relationships: [
        {
          id: 'child',
          name: 'Mira Tann',
          role: 'Child',
          species: 'Human',
          affinity: 90,
          age: 19,
          isChild: true,
          speciesId: 'human',
          forceSensitive: false,
        },
      ],
    },
    first,
  );
  const child = continueAsChild(parent, 'child', catalog, () => 0.5);
  assert.ok(child.success);
  assert.equal(stationPay(child.state), 50);
  assert.deepEqual(child.state.station, parent.station);
  assert.equal(resolveArrival(child.state, plan[1]), child.state);
  assert.equal(resolveArrival(advance(child.state), plan[1]).station?.turns.length, 2);
});
test('invalid or duplicate imported turns cannot earn station income', () => {
  const s = resolveArrival(start(), first);
  const t = s.station!.turns[0];
  for (const turns of [
    [t, t],
    [{ ...t, choice: 42 }],
    [{ ...t, grants: 255 }],
    [{ ...t, bay: 0 }],
    [{ ...t, year: Infinity }],
  ]) {
    const station: Station = { founder: s.name, turns };
    assert.equal(restoreStation(station), undefined);
    assert.equal(stationPay({ ...s, station }), 0);
  }
});
