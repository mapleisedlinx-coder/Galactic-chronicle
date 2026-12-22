import test from 'node:test';
import assert from 'node:assert/strict';
import {
  FIXED_STEP_SECONDS,
  advanceFixedStep,
  clearUndoStack,
  createFixedStepAccumulator,
  createSingleFireGuard,
  createUndoStack,
  describeToleranceBand,
  popUndoSnapshot,
  pushUndoSnapshot,
  touchAlignedCursorY,
} from './runtime';

test('fixed-step accumulator clamps huge frame jumps and produces identical ticks across refresh rates', () => {
  let slowTicks = 0;
  let fastTicks = 0;
  let slow = createFixedStepAccumulator();
  let fast = createFixedStepAccumulator();

  // Simulate 0.5 seconds at 30fps vs 120fps
  for (let i = 0; i < 15; i++) {
    slow = advanceFixedStep(slow, 1 / 30, () => { slowTicks += 1; });
  }
  for (let i = 0; i < 60; i++) {
    fast = advanceFixedStep(fast, 1 / 120, () => { fastTicks += 1; });
  }
  assert.equal(slowTicks, 30);
  assert.equal(fastTicks, 30);

  // Huge tab-switch delta is clamped instead of running hundreds of steps
  let spikeTicks = 0;
  advanceFixedStep(createFixedStepAccumulator(), 9.0, () => { spikeTicks += 1; });
  assert.equal(spikeTicks, Math.floor(0.05 / FIXED_STEP_SECONDS));
});

test('undo stack supports LIFO pre-commit rollback, size cap, and clear', () => {
  let stack = createUndoStack<number>(2);
  stack = pushUndoSnapshot(stack, 1);
  stack = pushUndoSnapshot(stack, 2);
  stack = pushUndoSnapshot(stack, 3);
  assert.deepEqual(stack.past, [2, 3]);

  const first = popUndoSnapshot(stack);
  assert.equal(first.snapshot, 3);
  const second = popUndoSnapshot(first.stack);
  assert.equal(second.snapshot, 2);
  const empty = popUndoSnapshot(second.stack);
  assert.equal(empty.snapshot, undefined);

  const cleared = clearUndoStack(pushUndoSnapshot(stack, 4));
  assert.equal(cleared.past.length, 0);
});

test('single-fire guard prevents duplicate payouts and resets cleanly on retry', () => {
  const guard = createSingleFireGuard();
  assert.equal(guard.hasFired(), false);
  assert.equal(guard.tryFire(), true);
  assert.equal(guard.hasFired(), true);
  assert.equal(guard.tryFire(), false);
  guard.reset();
  assert.equal(guard.tryFire(), true);
});

test('non-color tolerance bands and touch cursor offset return clear cues', () => {
  assert.equal(describeToleranceBand(50, 50, 4, 12).label, 'LOCKED');
  assert.equal(describeToleranceBand(58, 50, 4, 12).label, 'CLOSE');
  assert.equal(describeToleranceBand(75, 50, 4, 12).label, 'DRIFT');
  assert.equal(touchAlignedCursorY(100, true, 28, 0, 200), 72);
  assert.equal(touchAlignedCursorY(100, false, 28, 0, 200), 100);
  assert.equal(touchAlignedCursorY(10, true, 28, 8, 200), 8);
});
