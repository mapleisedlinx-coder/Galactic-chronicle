import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BASE_CATALOG } from './catalog';
import { createCharacter, migrateCharacterState } from './engine';
import {
  buildInheritedHolocronAndDroidsForChild,
  executeCustomDroidTask,
  getAnnualVenueAndDroidEconomy,
  upgradeCustomDroid,
} from './droidsVenuesHolocrons';
import {
  deploy,
  inspect,
  step,
  routeHome,
  launchSignal,
  moveSignal,
  settleSignal,
  ending,
  wrecks,
  type Choice,
} from './ghostSignal';
import { lifePriorities } from './lifePriorities';
import { buildTodayPriorityDeck } from './todayDeck';
import type { CharacterState as Life } from './types';

const paths = [
  [26, 25, 19, 18, 12, 6, 7, 1, 2, 3, 9, 10, 11, 17, 23, 22, 28, 27, 33, 32],
  [26, 25, 24, 18, 12, 6, 0, 1, 2, 3, 4, 10, 16, 15, 16, 17, 23, 29, 28, 34, 33, 32],
  [33, 27, 28, 29, 23, 17, 11, 10, 4, 3, 2, 1, 2, 3, 9, 15, 14, 13, 12, 18, 24, 25, 31, 32],
];
function pilot() {
  return createCharacter(
    BASE_CATALOG,
    {
      name: 'Vega Orin',
      eraId: 'clone_wars',
      startingYear: -22,
      startingAge: 18,
      signalStart: true,
      livingGalaxy: true,
    },
    () => 0.42,
  );
}
const reload = (s: Life) => migrateCharacterState(JSON.parse(JSON.stringify(s)))!;
const year = (s: Life) => ({
  ...s,
  age: s.age + 1,
  currentYear: s.currentYear + 1,
  actionsRemaining: 3,
});
const fly = (s: Life, path: number[]) => path.reduce(moveSignal, s);

test('every wreck allows a full rescue with the loaner and offers a valid route home', () => {
  assert.equal(paths.length, wrecks.length);
  for (const [i, path] of paths.entries()) {
    assert.equal(wrecks[i].tiles.length, 36);
    let f = deploy(i);
    for (const n of path) {
      const next = step(f, n);
      assert.notEqual(next, f);
      f = next;
      const info = inspect(f),
        home = routeHome(f);
      if (info.power >= home.cost) assert.ok(inspect(home.path.reduce(step, f)).docked);
    }
    const info = inspect(f);
    assert.ok(info.complete);
    assert.equal(info.saved, [2, 3, 3][i]);
    assert.equal(step(f, 26), f);
  }
});

test('bulkheads, arcs, gates, one-use cells, row boundaries and stranding', () => {
  const f = deploy(0);
  assert.equal(step(f, 25), f);
  const left = [26, 25, 19, 18].reduce(step, f);
  assert.equal(step(left, 17), left);
  assert.equal(step(left, 24), left);
  assert.equal(inspect(left).power, 14);
  assert.equal(inspect(step(left, 19)).power, 13);
  const arc = [26, 27, 21].reduce(step, f);
  assert.equal(inspect(arc).power, 9);
  assert.equal(inspect([27, 21].reduce(step, arc)).power, 7);
  const sealed = [26, 27, 21, 15, 9, 3].reduce(step, deploy(1));
  assert.equal(inspect(sealed).pos, 3);
  assert.equal(step(sealed, 2), sealed);
  const empty = Array.from({ length: 14 }, (_, i) => (i % 2 ? 32 : 26)).reduce(step, f);
  assert.ok(inspect(empty).stranded);
  assert.equal(step(empty, 26), empty);
});

test('the annual launch gate checks age, status, action budget and droid availability', () => {
  const s = pilot();
  assert.equal(s.credits, 2200);
  assert.equal(s.customDroids?.[0].designation, 'Mote');
  for (const patch of [
    { age: 13 },
    { alive: false },
    { actionsRemaining: 0 },
    { pendingEventId: 'event' },
  ]) {
    const start = { ...s, ...patch };
    assert.equal(launchSignal(start), start);
  }
  assert.equal(launchSignal(s, 'unowned'), s);
  const d = s.customDroids![0];
  const busy = executeCustomDroidTask(s, d.id, 'starship_overhaul').state;
  assert.equal(launchSignal(busy, d.id), busy);
  const live = launchSignal(s, d.id);
  assert.equal(live.actionsRemaining, s.actionsRemaining - 1);
  assert.equal(launchSignal(live), live);
  assert.equal(executeCustomDroidTask(live, d.id, 'starship_overhaul').state, live);
  const loan = launchSignal(busy);
  assert.equal(loan.signal?.flight?.pilot, 'Pip');
  assert.equal(loan.customDroids, busy.customDroids);
});

test('resuming through a save, a pending decision and a new year never duplicates a launch or payout', () => {
  const s = pilot(),
    live = fly(launchSignal(s), paths[0].slice(0, 6));
  const saved = reload(live);
  assert.deepEqual(saved.signal, live.signal);
  assert.ok(lifePriorities(saved, BASE_CATALOG).some((p) => p.key === 'signal'));
  assert.ok(buildTodayPriorityDeck(saved, BASE_CATALOG).cards.some((p) => p.id === 'today_signal'));
  const blocked = { ...saved, pendingEventId: 'event' };
  assert.equal(moveSignal(blocked, 7), blocked);
  assert.equal(settleSignal(blocked, 'recall'), blocked);
  assert.equal(settleSignal(saved, 0), saved);
  const next = year(saved);
  assert.equal(launchSignal(next), next);
  const docked = reload(fly(next, paths[0].slice(6)));
  assert.equal(settleSignal(docked, 'recall'), docked);
  const paid = settleSignal(docked, 1);
  assert.equal(paid.credits, s.credits + 2750);
  assert.equal(paid.signal?.reports[0].choice, 1);
  assert.equal(paid.actionsRemaining, next.actionsRemaining);
  assert.equal(paid.customDroids?.[0].rescueMarks, undefined);
  assert.equal(settleSignal(paid, 1), paid);
  assert.equal(launchSignal(paid), paid);
  assert.equal(launchSignal(year(paid)).signal?.flight?.site, 1);
});

test('recall forfeits cargo, keeps the droid and permits another attempt next year', () => {
  const s = pilot();
  const live = fly(launchSignal(s, s.customDroids![0].id), [26, 27]);
  const back = settleSignal(live, 'recall');
  assert.equal(back.credits, s.credits);
  assert.equal(back.customDroids?.length, 1);
  assert.equal(back.signal?.reports.length, 0);
  assert.equal(launchSignal(back), back);
  assert.equal(launchSignal(year(back)).signal?.flight?.site, 0);
});

test('each workshop model has its own perk and upgrades increase capacity', () => {
  const d = pilot().customDroids![0];
  const base = deploy(0);
  assert.equal(deploy(0, d).power, base.power + 3);
  assert.equal(deploy(0, { ...d, markLevel: 3 }).power, base.power + 5);
  assert.equal(deploy(0, { ...d, modelId: 'assassin_hk_ig' }).arc, 1);
  assert.equal(deploy(0, { ...d, modelId: 'astromech_r_series' }).arc, 2);
  assert.equal(deploy(0, { ...d, modelId: 'med_21b_surgical' }).rescue, 500);
  assert.equal(deploy(0, { ...d, modelId: 'protocol_3po' }).cargo, 600);
});

test('rescue marks affect annual income, survive upgrades and pass to the next generation', () => {
  const s = pilot(),
    d = s.customDroids![0];
  const docked = fly(launchSignal(s, d.id), paths[0]);
  const paid = settleSignal(docked, 0);
  assert.equal(paid.credits, s.credits + 2000);
  assert.equal(getAnnualVenueAndDroidEconomy(paid).droidIncome, d.annualDividend + 75);
  const enhanced = upgradeCustomDroid(reload(paid), d.id).state;
  const child = buildInheritedHolocronAndDroidsForChild(enhanced).inheritedDroids[0];
  assert.equal(child.rescueMarks, 1);
  assert.equal(child.annualDividend, enhanced.customDroids![0].annualDividend + 100);
  const noRescue = settleSignal(
    fly(launchSignal(s, d.id), [26, 27, 21, 15, 9, 3, 9, 15, 21, 27, 33, 32]),
    0,
  );
  assert.equal(noRescue.signal?.reports[0].saved, 0);
  assert.equal(noRescue.customDroids![0].annualDividend, d.annualDividend);
});

test('three recordings lead to distinct endings and close the campaign', () => {
  function campaign(choices: Choice[], all: boolean) {
    let s = pilot();
    for (const [i, c] of choices.entries()) {
      const path = i === 0 && !all ? [26, 27, 21, 15, 9, 3, 9, 15, 21, 27, 33, 32] : paths[i];
      s = reload(settleSignal(fly(launchSignal(s), path), c));
      assert.equal(s.signal?.reports.length, i + 1);
      s = year(s);
    }
    assert.equal(launchSignal(s), s);
    return ending(s.signal!.reports);
  }
  assert.equal(campaign([0, 0, 0], true), 'All lights home');
  assert.equal(campaign([0, 0, 0], false), 'The open frequency');
  assert.equal(campaign([0, 1, 1], true), 'Private channels');
});

test('legacy saves and invalid imported move logs cannot issue bogus payouts', () => {
  assert.equal(reload(pilot()).signal, undefined);
  const s = launchSignal(pilot());
  s.signal!.flight!.path.push(3, 32);
  const restored = reload(s);
  assert.equal(restored.signal?.flight, undefined);
  assert.equal(settleSignal(restored, 0), restored);
});
