import { checkEventAgeAccess } from '../engine/ageAndRoleGates';
import { useEffect, useMemo, useState } from 'react';
import { useGameState } from '../context/GameStateContext';
import {
  getCareerMilestoneById,
  getEffectiveEraData,
  getEventById,
  getFactionById,
  getRelevantLoreEntries,
  getTransitionById,
  loadJobsForEra,
} from '../engine/engine';
import type { JobData } from '../engine/types';

export function useEraContent() {
  const { savedState, state, catalog, ensureEraDataLoaded, commitState, setFeedback } = useGameState();

  const [transitionTargetJobs, setTransitionTargetJobs] = useState<JobData[]>([]);

  const [dispatchIndex, setDispatchIndex] = useState(0);

  const { loadedEraId } = useGameState();

  // Preload ONLY the saved character's era data if a saved datapad exists
  useEffect(() => {
    if (savedState?.eraId) {
      void ensureEraDataLoaded(savedState.eraId);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Automatically fetch new era's jobs & events whenever character crosses eras
  useEffect(() => {
    if (state?.eraId && state.eraId !== loadedEraId) {
      void ensureEraDataLoaded(state.eraId);
    }
  }, [state?.eraId, loadedEraId, ensureEraDataLoaded]);

  // Preload destination era's jobs while a Galactic Era Transition modal is open
  // so age/role requirements on every transition option display accurately
  useEffect(() => {
    const activeTransition = state?.pendingTransitionId
      ? getTransitionById(catalog, state.pendingTransitionId)
      : undefined;
    if (!activeTransition) {
      setTransitionTargetJobs([]);
      return;
    }
    let cancelled = false;
    void loadJobsForEra(activeTransition.to_era)
      .then((jobs) => {
        if (!cancelled) setTransitionTargetJobs(jobs);
      })
      .catch(() => {
        if (!cancelled) setTransitionTargetJobs([]);
      });
    return () => {
      cancelled = true;
    };
  }, [state?.pendingTransitionId, catalog]);

  const currentEra = useMemo(
    () => (state ? getEffectiveEraData(state, catalog) : undefined),
    [catalog, state]
  );
  const currentFaction = useMemo(
    () => (state ? getFactionById(catalog, state.factionId) : undefined),
    [catalog, state]
  );
  const pendingTransition = useMemo(
    () => (state ? getTransitionById(catalog, state.pendingTransitionId) : undefined),
    [catalog, state]
  );
  const pendingCareerMilestone = useMemo(
    () => (state ? getCareerMilestoneById(catalog, state.pendingCareerMilestoneId) : undefined),
    [catalog, state]
  );
  const pendingEvent = useMemo(
    () =>
      state
        ? state.pendingProceduralEvent && state.pendingProceduralEvent.id === state.pendingEventId
          ? state.pendingProceduralEvent
          : getEventById(catalog, state.pendingEventId)
        : undefined,
    [catalog, state]
  );
  useEffect(() => {
    if (!state || !pendingEvent || state.pendingEventId !== pendingEvent.id) return;
    const gate = checkEventAgeAccess(state.age,pendingEvent);
    if (!gate.allowed) {
      commitState({...state,pendingEventId:null,pendingProceduralEvent:null});
      setFeedback(gate.reason ?? 'An unavailable event was dismissed without changing your life.');
    }
  }, [state,pendingEvent,commitState,setFeedback]);
  const relevantLoreDispatches = useMemo(
    () => (state ? getRelevantLoreEntries(state, catalog) : []),
    [catalog, state]
  );
  const activeDispatchIndex =
    relevantLoreDispatches.length > 0 ? dispatchIndex % relevantLoreDispatches.length : 0;
  const topLoreDispatch = relevantLoreDispatches[activeDispatchIndex];

  return {
    transitionTargetJobs,
    setDispatchIndex,
    currentEra,
    currentFaction,
    pendingTransition,
    pendingCareerMilestone,
    pendingEvent,
    relevantLoreDispatches,
    activeDispatchIndex,
    topLoreDispatch,
  };
}
