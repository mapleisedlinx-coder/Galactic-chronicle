import type { CharacterState } from './types';

/**
 * Display the upfront cost, not a potential reward or net profit.
 * "Free" is reserved for an action that consumes neither credits nor AP.
 * Sandbox unlimited-actions waives AP only; credit prices are unchanged.
 */
export function actionCostLabel(state: Pick<CharacterState, 'sandboxRules'>, ap: number, credits: number): string {
  const actualAp = state.sandboxRules?.unlimitedActions ? 0 : ap;
  const detail = `${credits.toLocaleString()} cr · ${actualAp} AP`;
  return credits === 0 && actualAp === 0 ? `Free · ${detail}` : detail;
}
