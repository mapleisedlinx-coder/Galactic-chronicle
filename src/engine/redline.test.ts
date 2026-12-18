import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BASE_CATALOG } from './catalog';
import { createCharacter, migrateCharacterState } from './engine';
import {
  buildInheritedSystems2To7ForChild,
  enterCircuitRace,
  finishRedline,
  paidCircuit,
  RACING_CIRCUITS_CATALOG,
  registerRedline,
} from './galacticSystems2To7';
import {
  drive,
  gateAt,
  ghostAt,
  grid,
  guidance,
  HZ,
  position,
  tracks,
  tune,
  validGhost,
  type Track,
} from './redline';
import { lifePriorities } from './lifePriorities';
import { buildTodayPriorityDeck } from './todayDeck';

function rookie() {
  return createCharacter(
    BASE_CATALOG,
    {
      name: 'Kira Vale',
      redlineStart: true,
      eraId: 'clone_wars',
      startingAge: 18,
      startingYear: -22,
      livingGalaxy: true,
    },
    () => 0.42,
  );
}
const first = tracks[0];
const ride = tune(rookie().racingState!.ownedRacer);
function race(track: Track, bike = ride, boost = true, assist = true) {
  const run = grid();
  while (run.distance < track.length && run.tick < 120 * HZ)
    drive(run, track, bike, { steer: assist ? guidance(run, track) : 0, boost, brake: false });
  assert.equal(run.distance, track.length);
  return run;
}

test('four matching circuits are winnable with a fully tuned starter, with no automatic wins at idle', () => {
  assert.deepEqual(
    tracks.map((t) => t.id),
    RACING_CIRCUITS_CATALOG.map((c) => c.id),
  );
  const bike = tune({
    ...rookie().racingState!.ownedRacer!,
    engineLevel: 4,
    coolingLevel: 4,
    steeringLevel: 4,
  });
  assert.ok(bike.turn > ride.turn && bike.top > ride.top && bike.recharge > ride.recharge);
  for (const t of tracks) {
    const win = race(t, bike);
    assert.equal(win.hits, t.gates.length);
    assert.equal(position(t, win), 1);
    assert.ok(position(t, race(t, tune(), false, false)) > 1);
  }
  assert.ok(position(tracks[3], race(tracks[3])) > 1);
});

test('steering, brake, rails and gate crossing have distinct effects', () => {
  const gate = { ...grid(), distance: gateAt(first, 0) - 0.1, speed: 94 };
  const miss = { ...gate, x: 0.7 };
  const coast = { steer: 0, boost: false, brake: false };
  drive(gate, first, ride, coast);
  drive(miss, first, ride, coast);
  assert.equal(gate.hits, 1);
  assert.equal(gate.charge, 50 + ride.recharge);
  assert.ok(miss.speed < gate.speed && miss.flash < 0 && miss.charge === 50);
  const wall = { ...grid(), x: 0.999, lateral: 1, speed: 94 };
  drive(wall, first, ride, { ...coast, steer: 1 });
  assert.equal(wall.bumps, 1);
  assert.ok(wall.speed < 70 && wall.x < 1);
  const brake = { ...grid(), speed: 94 };
  drive(brake, first, ride, { boost: true, brake: true, steer: -1 });
  assert.ok(!brake.turbo && brake.speed < 94 && brake.x < 0);
});

test('the same inputs reproduce a run and ghost samples are checked before playback', () => {
  const a = race(first);
  assert.deepEqual(a, race(first));
  const ghost = { time: a.tick / HZ, samples: a.samples };
  assert.ok(validGhost(ghost, first));
  assert.deepEqual(ghostAt(ghost, 6), { distance: a.samples[1][0], x: a.samples[1][1] });
  assert.equal(ghostAt(ghost, a.tick + 1), undefined);
  assert.equal(validGhost(ghost, tracks[1]), false);
  assert.ok(!validGhost({ ...ghost, samples: [] }, first));
  ghost.samples[2][1] = NaN;
  assert.ok(!validGhost(ghost, first));
});

test('rookie grid checks age, decisions, ownership, credits and actions before charging', () => {
  const s = rookie();
  assert.equal(s.credits, 6000);
  assert.equal(s.racingState?.ownedRacer?.name, 'Blue Comet');
  for (const change of [
    { age: 15 },
    { alive: false },
    { pendingEventId: 'pending' },
    { credits: 599 },
    { actionsRemaining: 0 },
    { racingState: undefined },
  ]) {
    const state = { ...s, ...change };
    const rejected = registerRedline(state, first.id);
    assert.equal(rejected.success, false);
    assert.equal(rejected.state, state);
  }
  assert.ok(!registerRedline(s, 'unknown').success);
});

test('a reload preserves the paid grid and both shortcuts, without double entry or inheritance', () => {
  const s = { ...rookie(), actionsRemaining: 1, credits: 600 };
  const paid = registerRedline(s, first.id);
  assert.ok(paid.success);
  assert.equal(paid.state.credits, 0);
  assert.equal(paid.state.actionsRemaining, 0);
  const save = migrateCharacterState(JSON.parse(JSON.stringify(paid.state)))!;
  assert.equal(paidCircuit(save), first);
  assert.ok(lifePriorities(save, BASE_CATALOG).some((p) => p.key === 'redline'));
  assert.ok(buildTodayPriorityDeck(save, BASE_CATALOG).cards.some((p) => p.id === 'today_redline'));
  assert.equal(registerRedline(save, first.id).state, save);
  assert.ok(registerRedline(save, first.id).success);
  assert.ok(!registerRedline(save, tracks[1].id).success);
  assert.equal(buildInheritedSystems2To7ForChild(save).racingState?.liveCircuit, undefined);
  const next = { ...save, currentYear: save.currentYear + 1, actionsRemaining: 2, credits: 600 };
  assert.equal(paidCircuit(next), undefined);
  const paidAgain = registerRedline(next, first.id);
  assert.equal(paidAgain.state.credits, 0);
  assert.ok(!finishRedline(paidAgain.state, first.id, save.currentYear, race(first)).success);
});

test('a valid live finish awards the purse, sponsor and trophy once, sharing the simulation lock', () => {
  const s = rookie();
  s.world!.league.sponsor = 1;
  const start = registerRedline(s, first.id).state;
  assert.ok(!enterCircuitRace(start, first.id).success);
  const run = race(first);
  const finish = (state = start, id = first.id, r = run) =>
    finishRedline(state, id, s.currentYear, r);
  assert.ok(!finish(start, first.id, grid()).success);
  assert.ok(!finish(start, tracks[1].id).success);
  assert.ok(!finish(start, first.id, { ...run, tick: 1 }).success);
  const result = finish();
  assert.ok(result.success);
  const done = result.state;
  assert.equal(done.credits, 6000 - 600 + 4200 + 500);
  assert.equal(done.world?.league.points[0], 10);
  assert.equal(done.world?.league.round, 1);
  assert.equal(done.racingState?.racesEntered, 1);
  assert.equal(done.racingState?.wins, 1);
  assert.deepEqual(done.racingState?.championshipTrophies, [RACING_CIRCUITS_CATALOG[0].trophyName]);
  assert.equal(done.racingState?.bestTimes?.[first.id], run.tick / HZ);
  assert.equal(paidCircuit(done), undefined);
  assert.ok(!finish(done).success && !registerRedline(done, first.id).success);
  const simulated = enterCircuitRace(s, first.id, 0, () => 0.9);
  assert.ok(simulated.success);
  assert.ok(!registerRedline(simulated.state, first.id).success);
});

test('podium and off-podium finishes award the correct league points and net purse', () => {
  for (const [track, assisted, prize, points] of [
    [first, true, 1800, 6],
    [tracks[3], false, 0, 2],
  ] as const) {
    const s = rookie();
    const start = registerRedline(s, track.id).state;
    const r = race(track, ride, false, assisted);
    const done = finishRedline(start, track.id, s.currentYear, r);
    assert.equal(done.state.credits, start.credits + prize);
    assert.equal(done.state.world?.league.points[0], points);
    assert.equal(done.state.racingState?.wins, 0);
  }
});
