import { getEffectiveAttributeCap } from './statGrowth';
import type { CharacterState, TrainableStatKey } from './types';

/** Presentation-only: can ordinary raw-stat growth reach this check while all
 * current bonuses and penalties stay unchanged? The caller supplies the same
 * canonical effective check used for actual eligibility, including any track
 * modifier. No projected value is persisted or used to grant eligibility. */
export function careerTrainingCeilingNote(
  state: CharacterState,
  stat: TrainableStatKey,
  required: number,
  effectiveCheck: (snapshot: CharacterState) => number,
): string | undefined {
  const cap = getEffectiveAttributeCap(state, stat);
  const projected = stat === 'forceLevel'
    ? { ...state, forceLevel: cap }
    : { ...state, stats: { ...state.stats, [stat]: cap } };
  const attainable = effectiveCheck(projected);
  if (!Number.isFinite(attainable) || !Number.isFinite(required) || attainable >= required) return;
  const effective = attainable === cap ? '' : ` (effective ${attainable} with current modifiers)`;
  return `Personal ceiling ${cap}${effective}; required ${required}+. Ordinary training alone cannot reach it. An actual ceiling or check-bonus change is needed.`;
}
