import { prependChronicle } from '../chronicle/entries';
import { isOutOfActions, spendActionPoint } from '../actionPoints';
import { recordLastingScarFromHealedInjury } from '../recoveryArcs';
import { bactaRecoveryNote } from '../bactaRecovery';
import type { CharacterState, ChronicleEntry, GameCatalog } from '../types';
import { clamp, makeLogId } from '../enginePrimitives';

export const MEDBAY_PATCH_COST = 250;

/**
 * Quick emergency Med-Bay bacta patch accessible directly when wounded.
 */
export function treatWoundsMedbay(
  state: CharacterState,
  _catalog: GameCatalog
): { state: CharacterState; success: boolean; message: string } {
  if (!state.alive) return { state, success: false, message: 'Character is deceased.' };
  if (state.prison) return { state, success: false, message: 'Unavailable while incarcerated.' };
  if (isOutOfActions(state)) {
    return { state, success: false, message: 'No annual actions remaining.' };
  }
  if (state.credits < MEDBAY_PATCH_COST) {
    return {
      state,
      success: false,
      message: `Need ${MEDBAY_PATCH_COST} credits for emergency Med-Bay bacta treatment.`,
    };
  }
  if (state.stats.health >= 95 && !state.activeInjury) {
    return { state, success: false, message: 'Vitals are already at peak condition.' };
  }

  const nextHealth = clamp(state.stats.health + 24, 1, 100);
  const recovery = bactaRecoveryNote(state);
  const entry: ChronicleEntry = {
    id: makeLogId('medbay', state.currentYear, state.age, state.chronicle.length + 1),
    year: state.currentYear,
    age: state.age,
    type: 'life',
    title: 'Emergency Med-Bay Bacta Patch',
    body: `Checked into an orbital 2-1B surgical clinic for ${MEDBAY_PATCH_COST} credits (${nextHealth}/100 Health).${recovery}`,
  };

  const medAp = spendActionPoint(state, 'medbay_patch', 1);
  if (!medAp.allowed) {
    return { state, success: false, message: medAp.message ?? 'No annual actions remaining.' };
  }
  const baseTreated: CharacterState = {
    ...medAp.state,
    activeInjury: null,
    credits: state.credits - MEDBAY_PATCH_COST,
    stats: {
      ...state.stats,
      health: nextHealth,
      morale: clamp(state.stats.morale + 3, 0, 100),
    },
    chronicle: prependChronicle(entry, state.chronicle),
  };
  const treatedWithScar = state.activeInjury
    ? recordLastingScarFromHealedInjury(baseTreated, state.activeInjury)
    : baseTreated;

  return {
    success: true,
    message: `Bacta treatment complete (${nextHealth}/100 HP, -${MEDBAY_PATCH_COST} cr).${recovery}`,
    state: treatedWithScar,
  };
}
