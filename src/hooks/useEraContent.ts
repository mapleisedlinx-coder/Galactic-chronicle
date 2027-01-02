import { pendingEventForState, recoverPendingDecisions } from '../engine/saves/pendingDecisions';
import { useEffect, useMemo, useState } from 'react';
import { useGameState } from '../context/GameStateContext';
import {
  getCareerMilestoneById,
  getEffectiveEraData,
  getFactionById,
  getRelevantLoreEntries,
  getTransitionById,
  hydrateCatalogForEra,
} from '../engine/engine';
import type { JobData } from '../engine/types';

export function useEraContent() {
  const { state, catalog, ensureEraDataLoaded, commitState, setFeedback } = useGameState();

  const [transitionTargetJobs, setTransitionTargetJobs] = useState<JobData[]>([]);

  const [dispatchIndex, setDispatchIndex] = useState(0);

  const { loadedEraId, eraLoading, phase } = useGameState();

  // Automatically fetch new era's jobs & events whenever character crosses eras
  useEffect(() => {
    if (phase !== 'title' && state?.eraId && state.eraId !== loadedEraId) {
      void ensureEraDataLoaded(state.eraId);
    }
  }, [state?.eraId, loadedEraId, phase, ensureEraDataLoaded]);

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
    void hydrateCatalogForEra(catalog,activeTransition.to_era)
      .then(({jobs}) => {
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
    () => state && loadedEraId === state.eraId && !eraLoading ? pendingEventForState(state, catalog) : undefined,
    [catalog, state, loadedEraId, eraLoading]
  );
  useEffect(() => {
    if (!state || eraLoading || phase === 'title') return;
    const recovery = recoverPendingDecisions(state, catalog, loadedEraId);
    if (recovery.state !== state) {
      commitState(recovery.state);
      if (recovery.message) setFeedback(recovery.message);
    }
  }, [state, catalog, loadedEraId, eraLoading, phase, commitState, setFeedback]);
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
