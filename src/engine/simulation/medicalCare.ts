import { prependChronicle } from '../chronicle/entries';
import { isOutOfActions, spendActionPoint } from '../actionPoints';
import { recordLastingScarFromHealedInjury } from '../recoveryArcs';
import { hasPendingMobility } from '../lifeAvailability';
import type { CharacterState, ChronicleEntry, GameCatalog } from '../types';
import { clamp, makeLogId } from '../enginePrimitives';

export const MEDBAY_PATCH_COST = 250;

/** Emergency care remains available during ordinary events; an unresolved actual
 * journey, however, is not proof of access to a physical orbital clinic. */
export function medbayPatchQuote(state:CharacterState){
 const lock=state.guardianRescue?'Resolve the childhood emergency first.':!state.alive?'Character is deceased.':state.prison?'Unavailable while incarcerated.':hasPendingMobility(state)?'Resolve your passage or landfall before visiting a clinic.':isOutOfActions(state)?'No annual actions remaining.':!Number.isFinite(state.credits)||state.credits<MEDBAY_PATCH_COST?`Need ${MEDBAY_PATCH_COST} credits for emergency Med-Bay bacta treatment.`:state.stats.health>=95&&!state.activeInjury?'Vitals are already at peak condition.':undefined;
 return {lock,cost:MEDBAY_PATCH_COST,ap:1,healthGain:Math.min(24,100-state.stats.health),clearsInjury:!!state.activeInjury};
}
export function treatWoundsMedbay(state:CharacterState,_catalog:GameCatalog):{state:CharacterState;success:boolean;message:string}{
 const q=medbayPatchQuote(state);if(q.lock)return {state,success:false,message:q.lock};
  const nextHealth = clamp(state.stats.health + 24, 1, 100);
  const entry: ChronicleEntry = {
    id: makeLogId('medbay', state.currentYear, state.age, state.chronicle.length + 1),
    year: state.currentYear,
    age: state.age,
    type: 'life',
    title: 'Emergency Med-Bay Bacta Patch',
    body: `Checked into an orbital 2-1B surgical clinic for ${MEDBAY_PATCH_COST} credits (${nextHealth}/100 Health).`,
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
    message: `Bacta treatment complete (${nextHealth}/100 HP, -${MEDBAY_PATCH_COST} cr).`,
    state: treatedWithScar,
  };
}
