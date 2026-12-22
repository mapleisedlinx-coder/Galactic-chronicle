import assert from 'node:assert/strict';
import test from 'node:test';
import { arcade, gameIds, laneAt, recordRun, runGate, wings } from './arcade.ts';

test('all 29 simulations have a named objective and touch instructions in six groups', () => {
  assert.equal(gameIds.length, 29);
  assert.equal(new Set(gameIds.map(id => arcade[id].title)).size, 29);
  assert.deepEqual(Object.keys(wings).map(wing => gameIds.filter(id => arcade[id].wing === wing).length), [6,6,4,4,5,4]);
  for (const id of gameIds) {
    assert.ok(arcade[id].touch.length > 15);
    assert.ok(arcade[id].goal.length > 15);
  }
});

test('steering tracks the rendered width and clamps captured pointers outside either edge', () => {
  for (const width of [285, 390, 560, 768]) {
    for (const n of [3,4]) {
      assert.equal(laneAt(-12, width, n), 0);
      assert.equal(laneAt(width + 1, width, n), n - 1);
      for (let i = 0; i < n; i++) assert.equal(laneAt((i + 0.5) * width / n, width, n), i);
    }
  }
});

test('late finishes and exits cannot consume a new run or pay twice', () => {
  const aborted = runGate();
  assert.ok(aborted());
  const retry = runGate();
  assert.equal(aborted(), false);
  assert.ok(retry());
  assert.equal(retry(), false);
});

test('practice retains the best win per game without mutating previous records', () => {
  const initial = recordRun({}, 'smuggler_run', { won: false, score: 75 });
  const won = recordRun(initial, 'smuggler_run', { won: true, score: 70 });
  assert.equal(initial.smuggler_run?.won, false);
  assert.equal(won.smuggler_run?.won, true);
  assert.equal(recordRun(won, 'smuggler_run', { won: false, score: 85 }), won);
  const second = recordRun(won, 'podrace_boost', { won: true, score: 95 });
  assert.equal(second.smuggler_run?.score, 70);
  assert.equal(recordRun(second, 'podrace_boost', { won: true, score: 91 }), second);
});
