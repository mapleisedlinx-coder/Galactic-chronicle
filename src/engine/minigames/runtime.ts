/**
 * Shared pure simulation runtime utilities for all 29 minigames.
 * Keeps timing, undo history, phase transitions, and payout guards
 * decoupled from React and Canvas rendering for deterministic behavior.
 */

export type MinigamePhase = 'brief' | 'playing' | 'paused' | 'round_summary' | 'finished';

export const FIXED_STEP_SECONDS = 1 / 60;
export const MAX_FRAME_DELTA_SECONDS = 0.05;

export interface FixedStepAccumulator {
  accumulator: number;
  stepsRun: number;
  elapsed: number;
}

export function createFixedStepAccumulator(): FixedStepAccumulator {
  return { accumulator: 0, stepsRun: 0, elapsed: 0 };
}

/**
 * Advances simulation strictly in fixed dt increments regardless of monitor refresh rate
 * or frame hitching. Clamps raw delta to avoid spiral-of-death jumps after tab switches.
 */
export function advanceFixedStep(
  acc: FixedStepAccumulator,
  rawDeltaSeconds: number,
  onStep: (fixedDt: number) => void,
  fixedDt: number = FIXED_STEP_SECONDS,
  maxDelta: number = MAX_FRAME_DELTA_SECONDS
): FixedStepAccumulator {
  const safeDt = Number.isFinite(rawDeltaSeconds) ? Math.max(0, Math.min(maxDelta, rawDeltaSeconds)) : 0;
  let accumulator = acc.accumulator + safeDt;
  let stepsRun = 0;
  let elapsed = acc.elapsed;
  const maxSteps = 6;
  while (accumulator + 1e-9 >= fixedDt && stepsRun < maxSteps) {
    onStep(fixedDt);
    accumulator -= fixedDt;
    elapsed += fixedDt;
    stepsRun += 1;
  }
  return { accumulator: Math.max(0, accumulator), stepsRun, elapsed };
}

/** Immutable LIFO undo stack for pre-commit card, trade, and puzzle actions. */
export interface UndoStack<T> {
  readonly past: readonly T[];
  readonly limit: number;
}

export function createUndoStack<T>(limit = 16): UndoStack<T> {
  return { past: [], limit: Math.max(1, limit) };
}

export function pushUndoSnapshot<T>(stack: UndoStack<T>, snapshot: T): UndoStack<T> {
  const next = [...stack.past, snapshot];
  const trimmed = next.length > stack.limit ? next.slice(next.length - stack.limit) : next;
  return { past: trimmed, limit: stack.limit };
}

export function popUndoSnapshot<T>(
  stack: UndoStack<T>
): { stack: UndoStack<T>; snapshot: T | undefined } {
  if (stack.past.length === 0) return { stack, snapshot: undefined };
  const snapshot = stack.past[stack.past.length - 1];
  return { stack: { past: stack.past.slice(0, -1), limit: stack.limit }, snapshot };
}

export function clearUndoStack<T>(stack: UndoStack<T>): UndoStack<T> {
  return stack.past.length === 0 ? stack : { past: [], limit: stack.limit };
}

/** Prevents duplicate payout or completion callbacks on rapid taps or delayed timers. */
export interface SingleFireGuard {
  tryFire: () => boolean;
  reset: () => void;
  hasFired: () => boolean;
}

export function createSingleFireGuard(): SingleFireGuard {
  let fired = false;
  return {
    tryFire() {
      if (fired) return false;
      fired = true;
      return true;
    },
    reset() {
      fired = false;
    },
    hasFired() {
      return fired;
    },
  };
}

/** Deterministic non-color status descriptor pairing hue intent with explicit label & symbol. */
export function describeToleranceBand(
  value: number,
  target: number,
  perfectMargin: number,
  goodMargin: number
): { band: 'perfect' | 'good' | 'drift'; label: string; symbol: string } {
  const diff = Math.abs(value - target);
  if (diff <= perfectMargin) {
    return { band: 'perfect', label: 'LOCKED', symbol: '◆' };
  }
  if (diff <= goodMargin) {
    return { band: 'good', label: 'CLOSE', symbol: '◇' };
  }
  return { band: 'drift', label: 'DRIFT', symbol: '!' };
}

/** Clamps a touch/pointer offset so active craft tools stay visible above a finger on phones. */
export function touchAlignedCursorY(rawY: number, isTouch: boolean, offsetPx = 28, minY = 8, maxY = 400): number {
  const shifted = isTouch ? rawY - offsetPx : rawY;
  return Math.max(minY, Math.min(maxY, shifted));
}
