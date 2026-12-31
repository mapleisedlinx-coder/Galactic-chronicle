import type { CharacterState } from './types';
/** An unresolved passage/landfall is a mandatory current-year choice. */
export const hasPendingMobility = (state:CharacterState):boolean => !!(state.frontier?.pendingTransit || state.worldStory?.pendingArrival);
export function hasPendingRoutineDecision(state: CharacterState): boolean {
  return Boolean(
    state.pendingEventId ||
      state.pendingTransitionId ||
      state.pendingCareerMilestoneId ||
      state.pendingTurningPoint || state.guardianRescue ||
      state.electionState?.pendingResolution ||
      hasPendingMobility(state)
  );
}
export const lifeDecisionBusy = (s: CharacterState) => !s.alive || !!s.prison || hasPendingRoutineDecision(s) || !!s.pendingPromotionOffer || !!(s.fleetCommand?.activeBattle && s.fleetCommand.activeBattle.phase <= 3);
