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

/** The exact hard gate used by the annual resolver, distinct from ordinary
 * activity locks and deferrable reminders. Keep order aligned with decision
 * presentation, not with optional action availability. */
export type AnnualAdvancementBlock = 'deceased'|'transition'|'milestone'|'turning_point'|'event'|'election'|'passage'|'arrival';
export function annualAdvancementBlock(s:CharacterState):AnnualAdvancementBlock|undefined {
  if(!s.alive)return 'deceased';
  if(s.pendingTransitionId)return 'transition';
  if(s.pendingCareerMilestoneId)return 'milestone';
  if(s.pendingTurningPoint)return 'turning_point';
  if(s.pendingEventId)return 'event';
  if(s.electionState?.pendingResolution)return 'election';
  if(s.frontier?.pendingTransit)return 'passage';
  if(s.worldStory?.pendingArrival)return 'arrival';
}
