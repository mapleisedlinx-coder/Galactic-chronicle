import type { CharacterState } from './types';

/** Shared guard for optional adventures, while a mandatory life decision is pending. */
export function adventureBlocked(s: CharacterState) {
  return (
    !s.alive ||
    !!(
      s.prison ||
      s.pendingEventId ||
      s.pendingTransitionId ||
      s.pendingCareerMilestoneId ||
      s.pendingPromotionOffer ||
      s.electionState?.pendingResolution ||
      s.worldStory?.pendingArrival
    )
  );
}
