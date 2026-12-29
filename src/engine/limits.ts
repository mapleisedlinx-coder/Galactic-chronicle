/** Keep continuous values (multipliers, probabilities and coordinates) fractional. */
export function clampRange(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

/** Discrete game values are rounded before applying caps. */
export function clampInteger(value: number, min: number, max: number): number {
  return clampRange(Math.round(value), min, max);
}

/** Whole-number attributes, with an optional narrower range. */
export function clampStat(value: number, min = 0, max = 100): number {
  return clampInteger(value, min, max);
}

/** Quantities must be positive, representable whole units; reject rather than silently buying one. */
export const isPositiveWholeQuantity = (n:number):boolean => Number.isSafeInteger(n) && n>0;
