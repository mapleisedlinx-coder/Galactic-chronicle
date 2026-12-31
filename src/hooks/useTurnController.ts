import {hasPendingMobility} from '../engine/lifeAvailability';
import { useCallback, useRef } from 'react';
import {
  ageUpYear,
  fastForwardYears,
  formatGalacticYear,
  resolveGalacticOpportunity,
  rollWartimeSurpriseEngagement,
} from '../engine/engine';
import { spendFreeTime } from '../engine/lifeFlow';
import { runSmartYears } from '../engine/annualRoutine';
import {
  computeStateEventDeltas,
  detectAgeUpEventSignal,
  type EventImpactSignal,
} from '../engine/eventSignals';
import type { BurstDiffContext, OutcomeBurstConfig } from '../engine/eventAnimations';
import { playDatapadTone } from '../engine/sound';
import { triggerDatapadHaptic } from '../engine/haptics';
import type { CharacterState, GameCatalog, WartimeSurpriseEngagement } from '../engine/types';

export interface UseTurnControllerParams {
  state: CharacterState | null;
  catalog: GameCatalog;
  activeTab: string;
  commitState: (next: CharacterState) => void;
  onYearAdvanced: (next: CharacterState, surprise?: boolean) => void;
  setActiveEventSignal: (signal: EventImpactSignal | null) => void;
  setUnreadEventNotice: (notice: 'galactic' | 'character' | null) => void;
  setPendingSurpriseBattle: (surprise: WartimeSurpriseEngagement | null) => void;
  setFeedback: (msg: string | null) => void;
  showFeedback: (msg: string) => void;
  announceLive?: (text: string) => void;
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
  onYearAdvanced,
  setActiveEventSignal,
  setUnreadEventNotice,
  setPendingSurpriseBattle,
  setFeedback,
  showFeedback,
  announceLive,
  triggerBurstFromDiff,
  triggerOutcomeBurst,
}: UseTurnControllerParams) {
  const lastManualAdvance=useRef<CharacterState|null>(null);
  const hasBlockingPendingDecision = (target: CharacterState | null): boolean =>
    Boolean(
      !target ||
        !target.alive ||
        hasPendingMobility(target) ||
        target.pendingEventId ||
        target.pendingTransitionId ||
        target.pendingCareerMilestoneId ||
        target.pendingTurningPoint ||
        target.electionState?.pendingResolution
    );

  const handleAgeUp = useCallback(() => {
    if (!state || hasBlockingPendingDecision(state)) return;

    if(lastManualAdvance.current===state)return;
    lastManualAdvance.current=state;
    const next = ageUpYear(spendFreeTime(state,catalog), catalog);
    if(next.age===state.age){lastManualAdvance.current=null;return;}
    const ageSignal = next.pendingTurningPoint ? null : detectAgeUpEventSignal(state, next, catalog);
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
      !next.pendingTurningPoint &&
      !next.electionState?.pendingResolution
        ? rollWartimeSurpriseEngagement(next, catalog)
        : null;
    if (surpriseAlert) {
      setPendingSurpriseBattle(surpriseAlert);
    }

    playDatapadTone(
      !next.alive
        ? 'hazard'
        : next.pendingTransitionId || next.pendingTurningPoint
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
    if (ribbonsUnlocked && !next.pendingTurningPoint) {
      triggerBurstFromDiff(state, next, { source: 'activity' });
    } else if (ageSignal?.kind === 'galactic' && !next.pendingEventId && !next.pendingTransitionId && !next.pendingTurningPoint) {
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
      !next.pendingTurningPoint &&
      !next.electionState?.pendingResolution &&
      !surpriseAlert
    ) {
      triggerOutcomeBurst({
        kind: next.pendingPromotionOffer ? 'victory' : next.stats.health < state.stats.health - 8 ? 'hazard' : 'credits',
        title: `AGE ${next.age} · ${formatGalacticYear(next.currentYear)}`,
        detail: buildAnnualDigestDetail(state, next),
      });
    }

    const digest = buildAnnualDigestDetail(state, next);
    if (!next.alive) {
      triggerDatapadHaptic('alert');
      announceLive?.(
        `${next.name} has died at age ${next.age} in ${formatGalacticYear(next.currentYear)}. ${next.causeOfDeath ?? ''}`
      );
    } else {
      const alertNotice = next.pendingTransitionId
        ? 'Galactic era transition awaiting decision.'
        : next.pendingEventId
          ? 'Critical event awaiting decision.'
          : surpriseAlert
            ? 'Wartime surprise engagement incoming.'
            : next.pendingPromotionOffer
              ? 'Promotion offer ready.'
              : '';
      announceLive?.(
        `Age ${next.age}, ${formatGalacticYear(next.currentYear)}. Credits ${next.credits.toLocaleString()}, Health ${next.stats.health}%. ${digest}. ${alertNotice}`.trim()
      );
    }

    commitState(next);
    onYearAdvanced(next, Boolean(surpriseAlert));
  }, [
    state,
    catalog,
    activeTab,
    announceLive,
    commitState,
    onYearAdvanced,
    setActiveEventSignal,
    setFeedback,
    setPendingSurpriseBattle,
    setUnreadEventNotice,
    triggerBurstFromDiff,
    triggerOutcomeBurst,
  ]);

  const handleRunAnnualRoutineAndAdvance = useCallback(() => {
    if (!state || state.prison || hasBlockingPendingDecision(state)) return;

    const sim = runSmartYears(state, 1, catalog);
    if (!sim.yearsAdvanced) { showFeedback(sim.stopReason); return; }
    const next = sim.state;
    const ageSignal = next.pendingTurningPoint
      ? null
      : detectAgeUpEventSignal(sim.beforeLastAdvance, next, catalog);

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
      !next.pendingTurningPoint &&
      !next.electionState?.pendingResolution
        ? rollWartimeSurpriseEngagement(next, catalog)
        : null;
    if (surpriseAlert) {
      setPendingSurpriseBattle(surpriseAlert);
    }

    playDatapadTone(
      !next.alive
        ? 'hazard'
        : next.pendingTransitionId || next.pendingTurningPoint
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
      !next.pendingTurningPoint &&
      !next.electionState?.pendingResolution &&
      !surpriseAlert
    ) {
      triggerOutcomeBurst({
        kind: next.pendingPromotionOffer ? 'victory' : 'credits',
        title: `ROUTINE +1 YR · AGE ${next.age}`,
        detail: buildAnnualDigestDetail(state, next),
      });
    }

    announceLive?.(
      `Routine advanced to Age ${next.age}, ${formatGalacticYear(next.currentYear)}. Credits ${next.credits.toLocaleString()}, Health ${next.stats.health}%. ${sim.stopReason}`
    );
    showFeedback(sim.stopReason);
    commitState(next);
    onYearAdvanced(next, Boolean(surpriseAlert));
  }, [
    state,
    catalog,
    activeTab,
    announceLive,
    commitState,
    onYearAdvanced,
    setActiveEventSignal,
    showFeedback,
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
      announceLive?.(
        `Advanced to Age ${sim.state.age}, ${formatGalacticYear(sim.state.currentYear)}. ${sim.stopReason}`
      );
      showFeedback(sim.stopReason);
      commitState(sim.state);
      if (sim.state.age !== state.age) onYearAdvanced(sim.state);
    },
    [
      state,
      catalog,
      activeTab,
      announceLive,
      commitState,
      onYearAdvanced,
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
      announceLive?.(
        `Fast-forwarded to Age ${ff.state.age}, ${formatGalacticYear(ff.state.currentYear)}. ${ff.stopReason}`
      );
      showFeedback(ff.stopReason);
      commitState(ff.state);
      if (ff.state.age !== state.age) onYearAdvanced(ff.state);
    },
    [
      state,
      catalog,
      activeTab,
      announceLive,
      commitState,
      onYearAdvanced,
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
      announceLive?.(res.message);
      showFeedback(res.message);
    },
    [state, catalog, announceLive, commitState, setActiveEventSignal, showFeedback]
  );

  return {
    handleAgeUp,
    handleRunAnnualRoutineAndAdvance,
    handleRunSmartYears,
    handleFastForward,
    handleResolveOpportunity,
  };
}
