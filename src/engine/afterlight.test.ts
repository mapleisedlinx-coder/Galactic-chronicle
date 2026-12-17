import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BASE_CATALOG } from './catalog';
import { createCharacter, migrateCharacterState } from './engine';
import {
  advanceFlight,
  bankFlight,
  flightBlocked,
  flightReward,
  getCourse,
  lanes,
  newFlight,
  result,
  unlockedPaint,
  type FlightChoice,
  type Course,
} from './afterlight';
import type { CharacterState } from './types';

function pilot(age = 20) {
  return createCharacter(
    BASE_CATALOG,
    {
      name: 'Ina Pera',
      eraId: 'old_republic',
      homeworld: 'Coruscant',
      speciesId: 'human',
      startingAge: age,
      forceSensitive: false,
      livingGalaxy: true,
      sandboxRules: { challenge: 79 },
    },
    () => 0.5,
  );
}
const year = (s: CharacterState) => ({ ...s, currentYear: s.currentYear + 1, age: s.age + 1 });
function run(c: Course, savePods = false, step = 0.05) {
  const f = newFlight(c);
  for (const row of c.rows) {
    f.target = lanes[savePods ? (row.pod ?? row.lane) : row.lane];
    while (f.time + step < row.at && !f.done) advanceFlight(c, f, step, 'pilot');
    advanceFlight(c, f, row.at - f.time + 0.001, 'pilot');
  }
  advanceFlight(c, f, 1, 'pilot');
  return f;
}
function log(s: CharacterState, choice: FlightChoice = 0) {
  const c = getCourse(s);
  return bankFlight(s, c, run(c, true), 'pilot', choice, 'Pearl');
}
test('all four chapters and later contracts need steering, with a reachable path for every seed', () => {
  const s = pilot();
  for (let n = 0; n < 6; n++) {
    for (let i = 0; i < 100; i++) {
      s.world!.seed = i;
      const c = getCourse(s);
      assert.deepEqual(getCourse(s).rows, c.rows);
      for (const b of c.rows) {
        assert.notEqual(b.hazard, b.lane);
        assert.notEqual(b.pod, b.lane);
        if (b.pod !== null) assert.notEqual(b.hazard, b.pod);
      }
      for (const x of lanes) {
        const idle = { ...newFlight(c), target: x };
        advanceFlight(c, idle, 60, 'pilot');
        assert.equal(result(c, idle, 'pilot').success, false);
      }
      const f = run(c, true, 1);
      assert.equal(f.caught + f.rescued, c.rows.length);
      assert.ok(result(c, f, 'pilot').gold);
    }
    const next = year(log(s));
    Object.assign(s, next);
  }
});
test('simulation is frame independent and slow mode increases steering time', () => {
  const c = getCourse(pilot());
  const a = run(c, false, 1 / 120),
    b = run(c, false, 0.7);
  assert.equal(a.caught, c.rows.length);
  assert.equal(a.score, b.score);
  assert.equal(a.longest, b.longest);
  const f = newFlight(c);
  advanceFlight(c, f, 1, 'guide');
  assert.equal(f.time, 0.68);
  advanceFlight(c, f, NaN, 'pilot');
  assert.equal(f.time, 0.68);
});
test('a rescue pod trades a signal chain for a shield and a rescue bonus', () => {
  const c = getCourse(pilot());
  const b = c.rows.find((b) => b.pod !== null)!;
  const f = newFlight(c);
  f.passed = c.rows.indexOf(b);
  f.shields--;
  f.chain = 3;
  f.target = lanes[b.pod!];
  advanceFlight(c, f, b.at, 'pilot');
  assert.equal(f.caught, 0);
  assert.equal(f.rescued, 1);
  assert.equal(f.chain, 0);
  assert.equal(f.shields, c.shields);
  assert.equal(f.score, 275);
});
test('a failed run is safe to retry and shield depletion ends a flight', () => {
  const s = pilot();
  const c = getCourse(s);
  const f = newFlight(c);
  const rock = c.rows.find((b) => b.hazard !== null)!;
  f.passed = c.rows.indexOf(rock);
  f.shields = 1;
  f.target = lanes[rock.hazard!];
  advanceFlight(c, f, rock.at, 'pilot');
  assert.ok(f.done);
  assert.equal(f.shields, 0);
  assert.equal(bankFlight(s, c, f, 'pilot', 0, 'Pearl'), s);
  assert.equal(flightReward(s, c, f, 'pilot', 0), 0);
  assert.deepEqual(c, getCourse(s));
});
test('crew rescue advances the story without a score, paint or skill bonus', () => {
  const s = pilot();
  const c = getCourse(s),
    f = newFlight(c);
  advanceFlight(c, f, c.duration, 'crew');
  const after = bankFlight(s, c, f, 'crew', 1, 'Pearl');
  assert.equal(after.afterlight?.flights, 1);
  assert.equal(after.afterlight?.best, 0);
  assert.deepEqual(unlockedPaint(after.afterlight), ['Pearl']);
  assert.ok(after.credits > s.credits);
  assert.equal(after.actionsRemaining, s.actionsRemaining);
});
test('logged routes, prior years, locked paint and repeated decisions cannot duplicate rewards', () => {
  const s = pilot();
  const initial = structuredClone(s),
    c = getCourse(s),
    f = run(c);
  const done = bankFlight(s, c, f, 'pilot', 0, 'Pearl');
  assert.deepEqual(s, initial);
  assert.ok(done.credits > s.credits);
  assert.ok(done.world!.people[0].bond > s.world!.people[0].bond);
  assert.equal(done.world!.traits[0], 1);
  assert.equal(bankFlight(done, c, f, 'pilot', 1, 'Pearl'), done);
  assert.equal(bankFlight(s, c, f, 'pilot', 0, 'Eclipse'), s);
  const later = year(done);
  assert.equal(bankFlight(later, c, f, 'pilot', 0, 'Pearl'), later);
  assert.ok(getCourse(done).practice);
  const replay = getCourse(later, 0);
  assert.equal(flightReward(later, replay, f, 'pilot', 0), 0);
  assert.equal(bankFlight(later, replay, f, 'pilot', 0, 'Pearl'), later);
  const restored = migrateCharacterState(JSON.parse(JSON.stringify(done)))!;
  assert.deepEqual(restored.afterlight, done.afterlight);
  assert.equal(getCourse(restored).practice, true);
});
test('branch decisions change the following chapters and can produce all four endings', () => {
  const s = pilot();
  const open = year(log(s)),
    privateCall = year(log(s, 1));
  assert.ok(getCourse(open).shields > getCourse(privateCall).shields);
  assert.ok(getCourse(privateCall).bonus > getCourse(open).bonus);
  assert.notEqual(getCourse(open).story.message, getCourse(privateCall).story.message);
  assert.ok(getCourse(year(log(open))).reach > getCourse(year(log(open, 1))).reach);
  const endings = new Set();
  for (let branch = 0; branch < 16; branch++) {
    let p = s;
    for (let i = 0; i < 4; i++) p = year(log(p, ((branch >> i) & 1) as FlightChoice));
    const l = p.afterlight!;
    endings.add(l.ending);
    assert.equal(l.choices.length, 4);
    assert.equal(l.gold, 4);
    assert.equal(unlockedPaint(l).length, 4);
    assert.ok(p.world!.finds.includes('Afterlight · Nursery radio'));
    assert.ok(p.world!.badges.includes('Guardian of the Drift'));
    assert.ok(p.chronicle[0].body.includes(l.ending!));
    assert.equal(getCourse(p).index, 4);
    const after = log(p);
    assert.equal(after.afterlight!.ending, l.ending);
    assert.equal(after.afterlight!.choices.length, 4);
  }
  assert.equal(endings.size, 4);
});
test('early lives, old saves, decision locks and deceased companions', () => {
  const s = pilot(0);
  assert.equal(log(s).credits, s.credits);
  const legacy = { ...s, world: undefined };
  assert.ok(log(legacy).afterlight);
  assert.equal(log(legacy).world, undefined);
  const p = year(log(s));
  p.world!.people[0].alive = false;
  assert.notEqual(getCourse(p).speaker, s.world!.people[0].name);
  for (const blocked of [
    { ...s, alive: false },
    { ...s, pendingEventId: 'wait' },
  ]) {
    assert.ok(flightBlocked(blocked));
    assert.equal(log(blocked), blocked);
  }
});
