import type { CharacterState, GameCatalog, PendingPromotionOffer } from '../types';
import { isEventPromotionFastTrackActive } from './eraCycle.js';
import { getJobById } from '../catalogIndex';
import { getPromotionOptions } from './promotions';

/**
 * Core Age-Up Promotion Check System:
 * Evaluates whether the player currently meets the stat, tenure, standing, and merit
 * requirements for any next rank along their current promotion path.
 */
export function evaluateAgeUpPromotionCheck(state: CharacterState, catalog: GameCatalog) {
  const currentJob = state?.alive && !state.prison && state.currentJobId && catalog
    ? getJobById(catalog, state.currentJobId)
    : undefined;
  if (!currentJob) {
    return { qualified: false, currentJob: null, eligibleOptions: [], allOptions: [], offer: null };
  }

  const allOptions = getPromotionOptions(state, catalog);
  const eligibleOptions = allOptions.filter((opt) => opt.eligible);
  const qualified = eligibleOptions.length > 0;

  const offer = qualified
    ? {
        fromJobId: currentJob.id,
        fromTitle: currentJob.title,
        fromTier: currentJob.rankTier,
        year: state.currentYear,
        eligibleJobIds: eligibleOptions.map((opt) => opt.targetJob.id),
        fastTrackedByEvent: isEventPromotionFastTrackActive(state),
      }
    : null;

  return {
    qualified,
    currentJob,
    eligibleOptions,
    allOptions,
    offer,
  };
}

/** A reminder is about an assignment, not a permanent career lock. */
export function isPromotionReminderDeferred(state: CharacterState, offer: PendingPromotionOffer | null): boolean {
  const deferred = state.deferredPromotionOffer;
  return Boolean(offer && deferred && deferred.characterId === state.id &&
    deferred.fromJobId === offer.fromJobId &&
    deferred.assignmentStartAge === state.age - state.yearsInCurrentJob &&
    state.age < deferred.untilAge &&
    offer.eligibleJobIds.every(id => deferred.eligibleJobIds.includes(id)));
}

export function deferPromotionReminder(state: CharacterState): CharacterState {
  const offer = state.pendingPromotionOffer;
  if (!offer) return state;
  return {...state, pendingPromotionOffer: null, deferredPromotionOffer: {
    characterId: state.id, fromJobId: offer.fromJobId, eligibleJobIds: [...offer.eligibleJobIds],
    untilAge: state.age + 3, assignmentStartAge: state.age - state.yearsInCurrentJob,
  }};
}

/**
 * Runs the Age-Up Promotion Check against a CharacterState and attaches
 * `pendingPromotionOffer` when the player qualifies for the next rank tier.
 */
export function applyAgeUpPromotionCheck(state: CharacterState, catalog: GameCatalog): CharacterState {
  const check = evaluateAgeUpPromotionCheck(state, catalog);
  return {
    ...state,
    pendingPromotionOffer: isPromotionReminderDeferred(state, check.offer) ? null : check.offer,
  };
}
