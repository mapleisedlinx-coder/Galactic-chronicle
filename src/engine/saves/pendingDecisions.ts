import { getPromotionOptions } from '../simulation/promotions';
import type { CharacterState, EventData, GameCatalog } from '../types';
import { checkEventAgeAccess } from '../ageAndRoleGates';
import { checkEventChoiceAvailable } from '../simulation/eventSelection';
import { getBlueOptionsForEvent } from '../chronicle/blueOptions';
import { getCareerMilestoneById, getEventById, getTransitionById } from '../catalogIndex';
import { findEventInStateOrCatalog } from '../governance/events';
import { isSavedEventData } from './importSave';
import {historicalBoundaryAt} from '../governance/historicalBoundary';

/** A matching persisted event is authoritative, even after a cold load. */
export function pendingEventForState(state: CharacterState, catalog: GameCatalog): EventData | undefined {
  const id = state.pendingEventId;
  if (!id) return undefined;
  if (state.pendingProceduralEvent?.id === id && isSavedEventData(state.pendingProceduralEvent)) {
    return state.pendingProceduralEvent;
  }
  const event = getEventById(catalog, id, state);
  if (event) return event;
  // Some old saves stored only an ID for a reconstructible procedural event.
  if (id.startsWith('proc_')) return findEventInStateOrCatalog(state, catalog, id);
  return undefined;
}

/**
 * Recover blocked decisions only with the character's full, verified era catalog.
 * No year, credits, stats, ownership or action points change during recovery.
 */
export function recoverPendingDecisions(state: CharacterState, catalog: GameCatalog, loadedEraId: string | null | undefined):
  { state: CharacterState; message: string | null } {
  if (!state.alive || loadedEraId !== state.eraId ||
      !catalog.jobs.length || !catalog.events.length || !catalog.transitions.length || !catalog.careerMilestones.length) {
    return { state, message: null };
  }
  const changes: Partial<CharacterState> = {};
  const reasons: string[] = [];
  if (state.pendingEventId) {
    const event = pendingEventForState(state, catalog);
    const gate = event && checkEventAgeAccess(state.age, event);
    if (!event || !gate?.allowed) {
      changes.pendingEventId = null;
      changes.pendingProceduralEvent = null;
      reasons.push(gate?.reason ?? 'An obsolete event was dismissed without applying its consequences.');
    } else if (state.age >= 18 &&
        !event.choices.some(choice => checkEventChoiceAvailable(state,choice,catalog,event).eligible) &&
        !getBlueOptionsForEvent(state,event,catalog).length) {
      // Unlike children, adults have no guardian fallback. Preserve real
      // choices (including build-reactive blue options) whenever any exist.
      changes.pendingEventId = null;
      changes.pendingProceduralEvent = null;
      reasons.push('No available choice remained for this event. It was dismissed without applying its consequences.');
    } else if (state.pendingProceduralEvent?.id !== event.id &&
        !catalog.events.some(item => item.id === event.id)) {
      // Keep a valid reconstructed legacy event across subsequent restarts.
      changes.pendingProceduralEvent = event;
    }
  } else if (state.pendingProceduralEvent) {
    changes.pendingProceduralEvent = null;
    reasons.push('An obsolete event payload was cleared.');
  }
  if(state.pendingPromotionOffer){
    const offer=state.pendingPromotionOffer;
    const eligible=offer.fromJobId===state.currentJobId
      ?getPromotionOptions(state,catalog).filter(option=>option.eligible&&Array.isArray(offer.eligibleJobIds)&&offer.eligibleJobIds.includes(option.targetJob.id)).map(option=>option.targetJob.id):[];
    if(!eligible.length){
      changes.pendingPromotionOffer=null;
      reasons.push('An outdated promotion reminder was cleared. Complete the current appointment’s earned career outcomes to qualify again.');
    }else if(eligible.length!==offer.eligibleJobIds.length){
      changes.pendingPromotionOffer={...offer,eligibleJobIds:eligible};
      reasons.push('Promotion choices were refreshed to reflect current earned qualifications.');
    }
  }
  if (state.pendingTransitionId) {
    const transition=getTransitionById(catalog,state.pendingTransitionId);
    if(!transition||!historicalBoundaryAt(state,transition)){
      changes.pendingTransitionId = null;
      reasons.push('An obsolete era-transition prompt was dismissed without changing your era.');
    }
  }
  if (state.pendingCareerMilestoneId && !getCareerMilestoneById(catalog, state.pendingCareerMilestoneId)) {
    changes.pendingCareerMilestoneId = null;
    reasons.push('An obsolete career milestone was dismissed without applying rewards.');
  }
  return Object.keys(changes).length
    ? { state: { ...state, ...changes }, message: reasons.length ? reasons.join(' ') : null }
    : { state, message: null };
}
