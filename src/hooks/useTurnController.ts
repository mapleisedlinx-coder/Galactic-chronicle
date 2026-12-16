import { useCallback } from 'react';
import {
  ageUpYear,
  fastForwardYears,
  formatGalacticYear,
  resolveGalacticOpportunity,
  rollWartimeSurpriseEngagement,
} from '../engine/engine';
import { executeAnnualRoutine, runSmartYears } from '../engine/annualRoutine';
import {
  computeStateEventDeltas,
  detectAgeUpEventSignal,
  type EventImpactSignal,
} from '../engine/eventSignals';
import type { BurstDiffContext, OutcomeBurstConfig } from '../engine/eventAnimations';
import { playDatapadTone } from '../engine/sound';
import type { CharacterState, GameCatalog, WartimeSurpriseEngagement } from '../engine/types';

export interface UseTurnControllerParams {
  state: CharacterState | null;
  catalog: GameCatalog;
  activeTab: string;
  commitState: (next: CharacterState) => void;
  setActiveEventSignal: (signal: EventImpactSignal | null) => void;
  setUnreadEventNotice: (notice: 'galactic' | 'character' | null) => void;
  setPendingSurpriseBattle: (surprise: WartimeSurpriseEngagement | null) => void;
  setFeedback: (msg: string | null) => void;
  showFeedback: (msg: string) => void;
  triggerBurstFromDiff: (
    before: CharacterState,
    after: CharacterState,
    context?: BurstDiffContext
  ) => void;
  triggerOutcomeBurst: (burst: Omit<OutcomeBurstConfig, 'id'>) => void;
}

function buildAnnualDigestDetail(before: CharacterState, after: CharacterState): string {
  const creditDelta = after.credits - before.credits;
  const healthDelta = after.stats.health - before.stats.health;
  const parts: string[] = [];
  if (creditDelta !== 0) {
    parts.push(`${creditDelta > 0 ? '+' : ''}${creditDelta.toLocaleString()} cr`);
  }
  if (healthDelta <= -6) {
    parts.push(`${healthDelta} HP`);
  }
  if (after.pendingPromotionOffer) {
    parts.push('Promotion offer ready');
  }
  return parts.length > 0 ? parts.join(' · ') : 'Quiet cycle across the sector';
}

export function useTurnController({
  state,
  catalog,
  activeTab,
  commitState,
  setActiveEventSignal,
  setUnreadEventNotice,
  setPendingSurpriseBattle,
  setFeedback,
  showFeedback,
  triggerBurstFromDiff,
  triggerOutcomeBurst,
}: UseTurnControllerParams) {
  const hasBlockingPendingDecision = (target: CharacterState | null): boolean =>
    Boolean(
      !target ||
        !target.alive ||
        target.pendingEventId ||
        target.pendingTransitionId ||
        target.pendingCareerMilestoneId ||
        target.electionState?.pendingResolution
    );

  const handleAgeUp = useCallback(() => {
    if (!state || hasBlockingPendingDecision(state)) return;

    const next = ageUpYear(state, catalog);
    const ageSignal = detectAgeUpEventSignal(state, next, catalog);
    if (ageSignal) {
      setActiveEventSignal(ageSignal);
      setFeedback(null);
      if (activeTab !== 'chronicle') {
        setUnreadEventNotice(ageSignal.kind);
      }
    } else if (!next.pendingEventId && !next.pendingTransitionId && !next.pendingCareerMilestoneId) {
      setActiveEventSignal(null);
    }

    const surpriseAlert =
      next.alive &&
      !next.pendingEventId &&
      !next.pendingTransitionId &&
      !next.pendingCareerMilestoneId &&
      !next.electionState?.pendingResolution
        ? rollWartimeSurpriseEngagement(next, catalog)
        : null;
    if (surpriseAlert) {
      setPendingSurpriseBattle(surpriseAlert);
    }

    playDatapadTone(
      !next.alive
        ? 'hazard'
        : next.pendingTransitionId
          ? 'hyperspace'
          : next.pendingCareerMilestoneId
            ? 'promote'
            : next.electionState?.pendingResolution
              ? next.electionState.pendingResolution.won
                ? 'victory'
                : 'alert'
              : next.pendingEventId || surpriseAlert
                ? 'alert'
                : next.pendingPromotionOffer
                  ? 'promote'
                  : ageSignal?.kind === 'galactic'
                    ? 'alert'
                    : 'age'
    );

    const ribbonsUnlocked =
      (next.unlockedRibbonIds?.length ?? 0) > (state.unlockedRibbonIds?.length ?? 0);
    if (ribbonsUnlocked) {
      triggerBurstFromDiff(state, next, { source: 'activity' });
    } else if (ageSignal?.kind === 'galactic' && !next.pendingEventId && !next.pendingTransitionId) {
      triggerOutcomeBurst({
        kind: 'hyperspace',
        title: 'GALACTIC SHIFT',
        detail: ageSignal.title,
      });
    } else if (
      next.alive &&
      !next.pendingEventId &&
      !next.pendingTransitionId &&
      !next.pendingCareerMilestoneId &&
      !next.electionState?.pendingResolution &&
      !surpriseAlert
    ) {
      triggerOutcomeBurst({
        kind: next.pendingPromotionOffer ? 'victory' : next.stats.health < state.stats.health - 8 ? 'hazard' : 'credits',
        title: `AGE ${next.age} · ${formatGalacticYear(next.currentYear)}`,
        detail: buildAnnualDigestDetail(state, next),
      });
    }

    commitState(next);
  }, [
    state,
    catalog,
    activeTab,
    commitState,
    setActiveEventSignal,
    setFeedback,
    setPendingSurpriseBattle,
    setUnreadEventNotice,
    triggerBurstFromDiff,
    triggerOutcomeBurst,
  ]);

  const handleRunAnnualRoutineAndAdvance = useCallback(() => {
    if (!state || state.prison || hasBlockingPendingDecision(state)) return;

    const routineRes = executeAnnualRoutine(state, catalog);
    const afterRoutine = routineRes.state;
    const next = ageUpYear(afterRoutine, catalog);
    const ageSignal = detectAgeUpEventSignal(afterRoutine, next, catalog);

    if (ageSignal) {
      setActiveEventSignal(ageSignal);
      if (activeTab !== 'chronicle') {
        setUnreadEventNotice(ageSignal.kind);
      }
    } else if (!next.pendingEventId && !next.pendingTransitionId && !next.pendingCareerMilestoneId) {
      setActiveEventSignal(null);
    }

    const surpriseAlert =
      next.alive &&
      !next.pendingEventId &&
      !next.pendingTransitionId &&
      !next.pendingCareerMilestoneId &&
      !next.electionState?.pendingResolution
        ? rollWartimeSurpriseEngagement(next, catalog)
        : null;
    if (surpriseAlert) {
      setPendingSurpriseBattle(surpriseAlert);
    }

    playDatapadTone(
      !next.alive
        ? 'hazard'
        : next.pendingTransitionId
          ? 'hyperspace'
          : next.pendingCareerMilestoneId
            ? 'promote'
            : next.electionState?.pendingResolution
              ? next.electionState.pendingResolution.won
                ? 'victory'
                : 'alert'
              : next.pendingEventId || surpriseAlert
                ? 'alert'
                : next.pendingPromotionOffer
                  ? 'promote'
                  : 'age'
    );

    if (
      next.alive &&
      !next.pendingEventId &&
      !next.pendingTransitionId &&
      !next.pendingCareerMilestoneId &&
      !next.electionState?.pendingResolution &&
      !surpriseAlert
    ) {
      triggerOutcomeBurst({
        kind: next.pendingPromotionOffer ? 'victory' : 'credits',
        title: `ROUTINE +1 YR · AGE ${next.age}`,
        detail:
          routineRes.stepsExecuted.length > 0
            ? `${routineRes.summary} · ${buildAnnualDigestDetail(state, next)}`
            : buildAnnualDigestDetail(state, next),
      });
    }

    if (routineRes.stepsExecuted.length > 0) {
      setFeedback(`${routineRes.summary} · Advanced +1 Year (Age ${next.age})`);
    } else {
      setFeedback(`Advanced +1 Year (Age ${next.age})`);
    }

    commitState(next);
  }, [
    state,
    catalog,
    activeTab,
    commitState,
    setActiveEventSignal,
    setFeedback,
    setPendingSurpriseBattle,
    setUnreadEventNotice,
    triggerOutcomeBurst,
  ]);

  const handleRunSmartYears = useCallback(
    (years: number) => {
      if (!state || hasBlockingPendingDecision(state)) return;
      if (years <= 1 && !state.prison) {
        handleRunAnnualRoutineAndAdvance();
        return;
      }

      const sim = runSmartYears(state, years, catalog);
      const ageSignal = detectAgeUpEventSignal(state, sim.state, catalog);
      if (ageSignal) {
        setActiveEventSignal(ageSignal);
        if (activeTab !== 'chronicle') {
          setUnreadEventNotice(ageSignal.kind);
        }
      } else {
        setActiveEventSignal(null);
      }

      playDatapadTone(
        !sim.state.alive
          ? 'hazard'
          : sim.state.pendingTransitionId
            ? 'hyperspace'
            : sim.state.pendingCareerMilestoneId || sim.state.pendingPromotionOffer
              ? 'promote'
              : sim.stoppedEarly
                ? 'alert'
                : 'age'
      );

      if ((sim.state.unlockedRibbonIds?.length ?? 0) > (state.unlockedRibbonIds?.length ?? 0)) {
        triggerBurstFromDiff(state, sim.state, { source: 'activity' });
      }
      showFeedback(sim.stopReason);
      commitState(sim.state);
    },
    [
      state,
      catalog,
      activeTab,
      commitState,
      handleRunAnnualRoutineAndAdvance,
      setActiveEventSignal,
      setUnreadEventNotice,
      showFeedback,
      triggerBurstFromDiff,
    ]
  );

  const handleFastForward = useCallback(
    (years: number) => {
      if (!state || hasBlockingPendingDecision(state)) return;
      const ff = fastForwardYears(state, years, catalog);
      const ageSignal = detectAgeUpEventSignal(state, ff.state, catalog);
      if (ageSignal) {
        setActiveEventSignal(ageSignal);
        if (activeTab !== 'chronicle') {
          setUnreadEventNotice(ageSignal.kind);
        }
      } else {
        setActiveEventSignal(null);
      }
      playDatapadTone(
        !ff.state.alive
          ? 'hazard'
          : ff.state.pendingTransitionId
            ? 'hyperspace'
            : ff.state.pendingCareerMilestoneId
              ? 'promote'
              : ff.state.pendingPromotionOffer
                ? 'promote'
                : ff.stoppedEarly
                  ? 'alert'
                  : 'age'
      );
      if ((ff.state.unlockedRibbonIds?.length ?? 0) > (state.unlockedRibbonIds?.length ?? 0)) {
        triggerBurstFromDiff(state, ff.state, { source: 'activity' });
      }
      showFeedback(ff.stopReason);
      commitState(ff.state);
    },
    [
      state,
      catalog,
      activeTab,
      commitState,
      setActiveEventSignal,
      setUnreadEventNotice,
      showFeedback,
      triggerBurstFromDiff,
    ]
  );

  const handleResolveOpportunity = useCallback(
    (opportunityId: string, choiceId: string) => {
      if (!state) return;
      const res = resolveGalacticOpportunity(state, opportunityId, choiceId, catalog);
      playDatapadTone(res.success ? (res.outcome === 'fail' ? 'alert' : 'confirm') : 'alert');
      if (res.success) {
        const signal = computeStateEventDeltas(
          state,
          res.state,
          {
            kind: 'character',
            source: 'random_event',
            category: 'personal',
            title: 'Local Sector Opportunity',
            summary: res.message,
          },
          catalog
        );
        setActiveEventSignal(signal);
        commitState(res.state);
      }
      showFeedback(res.message);
    },
    [state, catalog, commitState, setActiveEventSignal, showFeedback]
  );

  return {
    handleAgeUp,
    handleRunAnnualRoutineAndAdvance,
    handleRunSmartYears,
    handleFastForward,
    handleResolveOpportunity,
  };
}
