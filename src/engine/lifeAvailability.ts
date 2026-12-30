import type { CharacterState } from './types';
export function hasPendingRoutineDecision(state: CharacterState): boolean {
  return Boolean(
    state.pendingEventId ||
      state.pendingTransitionId ||
      state.pendingCareerMilestoneId ||
      state.pendingTurningPoint ||
      state.electionState?.pendingResolution ||
      state.worldStory?.pendingArrival
  );
}
export const lifeDecisionBusy = (s: CharacterState) => !s.alive || !!s.prison || hasPendingRoutineDecision(s) || !!s.pendingPromotionOffer || !!s.frontier?.pendingTransit || !!(s.fleetCommand?.activeBattle && s.fleetCommand.activeBattle.phase <= 3);
