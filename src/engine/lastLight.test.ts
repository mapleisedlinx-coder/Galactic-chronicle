import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { BASE_CATALOG } from './catalog';
import { createCharacter, migrateCharacterState } from './engine';
import type { CharacterState as Life, GameCatalog, JobData } from './types';
import {
  bits,
  chart,
  count,
  daily,
  dayKey,
  initial,
  options,
  readDaily,
  replay,
  solve,
  step,
  TRACTOR,
  updateDaily,
  type Hull,
} from './rescueFlight';
import {
  benefit,
  blank,
  calls,
  flightBoard,
  inheritRescue,
  missions,
  paidFor,
  recommended,
  rescue,
  restoreRescue,
  total,
  unlocked,
} from './lastLight';
import { paths, journey, pursue, restoreDestinies } from './destinies';
import { routes } from './wayfinder';
import { reward, sectorFor } from './farshore';
import { quote, loads } from './freight';
import { serve } from './serviceRecord';

const catalog: GameCatalog = {
  ...BASE_CATALOG,
  planets: JSON.parse(readFileSync('public/data/planets.json', 'utf8')),
};
function pilot(): Life {
  const s = createCharacter(
    catalog,
    {
      name: 'Neri',
      eraId: 'old_republic',
      factionId: 'galactic_republic',
      startingAge: 21,
      forceSensitive: false,
      speciesId: 'human',
      homeworld: 'Coruscant',
    },
    () => 0.5,
  );
  return { ...s, actionsRemaining: 3, credits: 5000, currentPlanetId: 'coruscant' };
}
const fly = (s: Life, to: number) => rescue(s, { kind: 'fly', to });
const launch = (s: Life, index = 0, hull: Hull = 0) => rescue(s, { kind: 'launch', hull, index });
const dock = (s: Life) => rescue(s, { kind: 'dock' });
function finish(s: Life, index: number, hull: Hull = 0) {
  return dock(solve(missions[index].board, hull)!.reduce(fly, launch(s, index, hull)));
}
const restore = (s: Life) => migrateCharacterState(JSON.parse(JSON.stringify(s)))!;

test('every era has its own dispatch, every campaign sector has three named pods and every hull can bring all three home', () => {
  assert.deepEqual(Object.keys(calls).sort(), catalog.eras.map((e) => e.id).sort());
  assert.equal(missions.length, 13);
  for (const m of missions) {
    const b = m.board;
    assert.equal(b.cells.length, 25);
    assert.equal(b.pods.length, 3);
    assert.equal(m.people.length, 3);
    for (const c of ['S', 'E']) assert.equal(bits(b.cells, c).length, 1);
    assert.ok([0, 2].includes(bits(b.cells, '@').length));
    for (const h of [0, 1, 2] as const) {
      const path = solve(b, h)!;
      assert.ok(path, m.world);
      const p = replay(b, h, path)!.at(-1)!;
      assert.equal(p.mask, 7);
      assert.equal(p.pos, b.exit);
      assert.equal(options(b, h, p).size, 0);
    }
  }
});
test('tactical rules forbid row wrapping, rocks, empty exits and duplicate tank charges', () => {
  const b = chart('S+#.p/E..../p..../...../..p..', 9);
  const p = initial(b, 0);
  assert.equal(step(b, 0, p, 5), undefined);
  assert.equal(step(b, 0, p, 4), undefined);
  assert.equal(step(b, 0, { ...p, pos: 4 }, 5), undefined);
  assert.equal(step(b, 1, p, 2), undefined);
  assert.equal(replay(b, 0, [1, 0, 1])!.at(-1)!.fuel, p.fuel);
  assert.equal(replay(b, 0, [1, 2]), undefined);
  assert.equal(step(b, 0, { ...p, fuel: 0 }, 1), undefined);
});
test('vault skips the middle pod, tractor rescues diagonally once, and both consume their ability', () => {
  const b = chart('Sp..E/.p.../..p../...../.....', 8);
  const jump = step(b, 1, initial(b, 1), 2)!;
  assert.equal(jump.mask, 0);
  assert.equal(jump.fuel, 7);
  assert.equal(step(b, 1, jump, 0), undefined);
  const beam = step(b, 2, initial(b, 2), TRACTOR)!;
  assert.equal(count(beam.mask), 2);
  assert.equal(beam.fuel, 8);
  assert.equal(step(b, 2, { ...beam, pos: 11 }, TRACTOR), undefined);
  assert.equal(step(b, 0, initial(b, 0), TRACTOR), undefined);
});
test('surges follow the same forecast on replay and a link costs only the opening move', () => {
  const b = chart('S0..E/@..p./..p../p..../..@..', 6);
  const p = initial(b, 1);
  assert.equal(step(b, 1, p, 1)!.fuel, 3);
  assert.equal(step(b, 1, { ...p, moves: 1 }, 1)!.fuel, 5);
  const jump = step(b, 1, p, 5)!;
  assert.equal(jump.pos, 22);
  assert.equal(jump.fuel, 5);
});
test('a full year of UTC dailies is solvable in the advertised number of actions', () => {
  const boards = new Set();
  for (let i = 0; i < 366; i++) {
    const day = dayKey(new Date(Date.UTC(2028, 0, 1 + i)));
    const { board, hull, par } = daily(day);
    const path = solve(board, hull)!;
    const p = replay(board, hull, path)!.at(-1)!;
    assert.equal(p.pos, board.exit);
    assert.equal(p.mask, 7);
    assert.equal(path.length, par);
    boards.add(board.cells);
  }
  assert.ok(boards.size > 360);
  assert.deepEqual(daily('2026-12-17'), daily('2026-12-17'));
});
test('daily records count full rescues only and keep the best route across retries', () => {
  const day = '2026-12-17',
    { board, hull, par } = daily(day),
    path = solve(board, hull)!;
  const blank = readDaily(day, board, hull),
    p = replay(board, hull, path)!.at(-1)!;
  assert.equal(updateDaily(blank, path, { ...p, mask: 5 }, board).best, 0);
  const first = updateDaily(blank, path, p, board);
  const again = updateDaily(first, [0, 0, ...path], p, board);
  assert.equal(again.streak, 1);
  assert.equal(again.best, par);
  assert.equal(updateDaily({ ...again, day: '2026-12-18' }, path, p, board).streak, 2);
});
test('old saves, unreadable routes and unsupported loadouts recover without touching other progress', () => {
  const s = pilot(),
    old = restore(s);
  assert.equal(old.lastLight, undefined);
  const r = launch(s).lastLight!;
  assert.equal(restoreRescue({ ...r, active: { hull: 1, index: 0, path: [] } })!.active, undefined);
  for (const path of [[1], [-1], [100], new Array(400).fill(0), ['21'] as never]) {
    assert.equal(restoreRescue({ ...r, active: { index: 0, hull: 0, path } })?.active, undefined);
  }
  assert.equal(restoreRescue({ ...r, book: [8, 7, 7] })!.book[1], 0);
  assert.equal(restoreRescue({} as never), undefined);
});
test('admission gates and the campaign save protect a partly flown route', () => {
  const s = pilot();
  for (const x of [
    { ...s, age: 5 },
    { ...s, alive: false },
    { ...s, actionsRemaining: 0 },
    { ...s, pendingEventId: 'event' },
    { ...s, prison: {} as never },
  ])
    assert.equal(launch(x), x);
  for (const i of [-1, 1, 12, 13, NaN, 1.5]) assert.equal(launch(s, i), s);
  assert.equal(launch(s, 0, 2), s);
  const started = launch(s),
    moved = fly(started, 21);
  assert.equal(launch(moved), moved);
  assert.equal(dock(moved), moved);
  assert.equal(fly(started, 1), started);
  const copy = restore(moved);
  assert.deepEqual(copy.lastLight, moved.lastLight);
  for (const kind of ['undo', 'reset'] as const)
    assert.deepEqual(rescue(copy, { kind }).lastLight, started.lastLight);
  assert.equal(launch(rescue(copy, { kind: 'leave' })).actionsRemaining, 2);
  assert.equal(
    launch({
      ...s,
      sandboxRules: { ...s.sandboxRules!, unlimitedActions: true },
      actionsRemaining: 0,
    }).actionsRemaining,
    0,
  );
});
test('partial rescues credit distinct names, retries never mint duplicate credits or chronicle entries', () => {
  const base = pilot(),
    path = solve(missions[0].board, 0, initial(missions[0].board, 0), 0)!;
  const first = dock(path.reduce(fly, launch(base)));
  const n = count(first.lastLight!.book[0]);
  assert.ok(n > 0 && n < 3);
  assert.equal(first.credits, 5000 + 40 * n);
  const full = finish(first, 0, 1),
    again = finish(full, 0);
  assert.equal(full.credits, 5120);
  assert.equal(again.credits, 5120);
  assert.equal(again.chronicle.length, full.chronicle.length);
  assert.equal(again.actionsRemaining, 2);
  assert.equal(again.lastLight?.records[0], solve(missions[0].board, 1)!.length);
  assert.equal(dock(again), again);
});
test('finish all three chapters and find the hidden ship, with one AP per chapter', () => {
  let s = pilot();
  for (let i = 0; i < 13; i++) {
    const old = s.lastLight ?? blank();
    assert.equal(recommended(old), i);
    assert.equal(unlocked(old, 12), i === 12);
    assert.equal(paidFor(old, i), i % 4 !== 0 || i === 12);
    s = restore(finish(s, i));
    assert.equal(s.actionsRemaining, Math.max(0, 2 - Math.floor(i / 4)));
    assert.equal(total(s.lastLight!), 3 * (i + 1));
  }
  assert.equal(s.credits, 6560);
  assert.equal(s.peakCredits, 6560);
  const heir = inheritRescue(s)!;
  assert.equal(heir.legacy, 7);
  assert.equal(heir.paid, 0);
  assert.equal(total(heir), 0);
  for (const choice of ['fleet', 'open'] as const) {
    const next = restore(rescue(s, { kind: 'decide', choice }));
    assert.equal(next.lastLight?.ending, choice);
    assert.equal(rescue(next, { kind: 'decide', choice: 'open' }), next);
    assert.equal(
      next.factionRep[s.factionId],
      s.factionRep[s.factionId] + (choice === 'fleet' ? 10 : 0),
    );
    assert.equal(next.stats.morale, Math.min(100, s.stats.morale + (choice === 'open' ? 12 : 0)));
  }
});
test('eight survivors activate the benefit and inherited bonuses do not stack', () => {
  const s = pilot(),
    r = blank();
  r.book.splice(0, 12, ...[7, 7, 1, 0, 7, 7, 1, 0, 7, 7, 1, 0]);
  const before = { ...s, lastLight: r };
  const earned = { ...s, lastLight: { ...r, book: r.book.map((n) => (n === 1 ? 3 : n)) } };
  const both = { ...earned, lastLight: { ...earned.lastLight, legacy: 7 } };
  const fare = (v: Life) => quote(v, catalog, 'tatooine', loads[0])!.relief;
  const alloy = (v: Life) =>
    reward(sectorFor(v), { site: 0, crew: 0, tiles: [], logs: 3 }, 0, false, 0, v).alloy;
  const job = {
    id: 'army',
    title: 'Army Officer',
    rankLabel: 'Captain · Republic Army',
    rankTier: 2,
  } as JobData;
  const merit = (v: Life) => serve({ ...v, currentJobId: job.id }, job, 1).promotionMerit!;
  for (let i = 0; i < 3; i++) assert.equal(benefit(before, i), false);
  for (const life of [earned, both]) {
    assert.equal(fare(life) - fare(before), 80);
    assert.equal(alloy(life) - alloy(before), 1);
    assert.equal(merit(life) - merit(before), 1);
  }
});
test('destinies route to real sections, persist across migration and pay once per distinct title', () => {
  const s = pilot();
  assert.equal(pursue(s, 'seeker'), s);
  assert.equal(pursue(s, 'guard', true), s);
  const pinned = restore(pursue(s, 'ranger'));
  assert.equal(pinned.destinies?.pin, 'ranger');
  assert.equal(pursue(pinned, 'ranger').destinies?.pin, undefined);
  assert.deepEqual(
    restoreDestinies({ pin: 'bad' as never, awards: ['wing', 'wing', 'bad' as never] })?.awards,
    ['wing'],
  );
  for (const path of paths) {
    const objectives = journey(s, path);
    assert.equal(objectives.length, 3);
    for (const item of objectives) assert.ok(routes.some(([id]) => id === item.route));
  }
  const user = {
    ...s,
    forceSensitive: true,
    forceAlignment: -55,
    learnedForcePowerIds: ['lift', 'push'],
    forceLevel: 65,
  };
  const won = restore(pursue(user, 'seeker', true));
  assert.equal(won.credits, user.credits + 500);
  assert.equal(pursue(won, 'seeker', true), won);
});
test('Kessel decisions change heat and alignment once and echo in the ending', () => {
  const s = { ...pilot(), forceSensitive: true, forceAlignment: 0, galactic_heat: 4 };
  assert.equal(rescue(s, { kind: 'ledger', choice: 'wipe' }), s);
  const r = blank();
  r.paid = 7;
  r.book.fill(7);
  const done = { ...s, lastLight: r };
  const bargain = restore(rescue(done, { kind: 'ledger', choice: 'deal' }));
  assert.equal(bargain.galactic_heat, 16);
  assert.equal(bargain.forceAlignment, -6);
  assert.equal(bargain.credits, 5600);
  assert.equal(rescue(bargain, { kind: 'ledger', choice: 'wipe' }), bargain);
  assert.match(rescue(bargain, { kind: 'decide', choice: 'fleet' }).chronicle[0].body, /Hutts/);
  const wiped = rescue(done, { kind: 'ledger', choice: 'wipe' });
  assert.equal(wiped.galactic_heat, 0);
  assert.equal(wiped.forceAlignment, 6);
});
test('the Mon Cala refit either extends fuel across reloads or heals morale for unique passengers only', () => {
  const s = pilot(),
    r = blank();
  r.paid = 3;
  r.book.fill(7, 0, 8);
  const base = { ...s, lastLight: r, stats: { ...s.stats, morale: 30 } };
  const tank = restore(launch(rescue(base, { kind: 'refit', choice: 'tank' }), 8));
  assert.equal(flightBoard(tank.lastLight!, 8).fuel, missions[8].board.fuel + 1);
  assert.equal(rescue(tank, { kind: 'refit', choice: 'bacta' }), tank);
  const ward = restore(rescue(base, { kind: 'refit', choice: 'bacta' }));
  assert.equal(finish(finish(ward, 8), 8).stats.morale, 33);
});
