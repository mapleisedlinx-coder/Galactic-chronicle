import { useCallback, useRef, useState } from 'react';
import { catalogForCharacter } from '../engine/governance/registry';
import { applyFailForwardComplication, resolveBlueOption } from '../engine/chronicleSystems';
import type { BlueOptionMatch } from '../engine/chronicleSystems';
import { useGameState } from '../context/GameStateContext';
import {
  getCareerMilestoneById,
  getEffectiveEraData,
  getEventById,
  getLoreForEra,
  getLoreForEvent,
  getTransitionById,
  getTransitionOutcomeForCharacter,
  resolveCareerMilestone,
  resolveEraTransition,
  resolveEventChoice,
} from '../engine/engine';
import { playDatapadTone } from '../engine/sound';
import { computeStateEventDeltas } from '../engine/eventSignals';
import {
  buildEraShiftTransition,
  buildJediTempleInductionTransition,
} from '../engine/cinematicTransitions';
import { JEDI_YOUNGLING_CONFIG } from '../engine/jediYounglingRecruitment';
import type { useTabRouting } from './useTabRouting';

export function useStoryDecisions(navigation: ReturnType<typeof useTabRouting>) {
  const {
    state,
    catalog,
    setFeedback,
    setActiveEventSignal,
    setUnreadEventNotice,
    setActiveCinematicTransition,
    triggerBurstFromDiff,
    commitState,
    ensureEraDataLoaded,
    activateEraData,
    latestStateRef,
  } = useGameState();
  const { activeTab } = navigation;

  const [transitionResolving, setTransitionResolving] = useState<boolean>(false);
  const transitionRequest = useRef(false);

  const handleResolveCareerMilestone = useCallback(
    (choiceId: string) => {
      if (!state) return;
      const milestone = getCareerMilestoneById(catalog, state.pendingCareerMilestoneId);
      const res = resolveCareerMilestone(state, choiceId, catalog);
      if (res.success) {
        playDatapadTone('victory');
        triggerBurstFromDiff(state, res.state, {
          source: 'milestone',
          labelOverride: milestone?.title ?? 'Career Milestone Achieved',
        });
        const signal = computeStateEventDeltas(
          state,
          res.state,
          {
            kind: 'character',
            source: 'career_milestone',
            category: 'career_milestone',
            title: milestone?.title ?? 'Career Milestone Achieved',
            summary: res.message,
          },
          catalog
        );
        setActiveEventSignal(signal);
        setFeedback(null);
        if (activeTab !== 'chronicle') {
          setUnreadEventNotice('character');
        }
        commitState(res.state, milestone && {
          kind: 'Career', key: milestone.id, title: milestone.title,
          choice: milestone.choices.find(v => v.id === choiceId)?.label ?? choiceId,
        });
      } else {
        playDatapadTone('alert');
      }
    },
    [state, catalog, activeTab, commitState, triggerBurstFromDiff]
  );

  // Resolves a Galactic Era Transition choice, then dynamically loads the new era's jobs & events
  const handleResolveTransition = useCallback(
    async (choiceId: string) => {
      if (!state || !state.pendingTransitionId || transitionRequest.current) return;
      const transition = getTransitionById(catalog, state.pendingTransitionId);
      if (!transition) return;

      transitionRequest.current = true;
      setTransitionResolving(true);
      try {
        // Hydrate the destination era's jobs_[to_era].json and events_[to_era].json right now
        const nextEraCatalog = await ensureEraDataLoaded(transition.to_era, false);
        if (!nextEraCatalog || latestStateRef.current !== state) return;
        // Preservation and succession choices require the source rank as well
        // as destination postings. Only activate the destination after success.
        const targetIds = new Set(nextEraCatalog.jobs.map(job => job.id));
        const transitionCatalog = { ...nextEraCatalog, jobs: [
          ...catalogForCharacter(catalog, null).jobs.filter(job => !targetIds.has(job.id)),
          ...nextEraCatalog.jobs,
        ] };
        const result = resolveEraTransition(state, choiceId, transitionCatalog);
        if (result.success) {
          if (result.state.alive) {
            const prevEraObj = catalog.eras.find((e) => e.id === state.eraId);
            const nextEraObj = getEffectiveEraData(result.state, transitionCatalog);
            setActiveCinematicTransition(
              buildEraShiftTransition({
                prevState: state,
                nextState: result.state,
                transitionDef: transition,
                prevEra: prevEraObj,
                nextEra: nextEraObj,
                catalog: transitionCatalog,
                summaryMessage: result.message,
              })
            );
          } else {
            playDatapadTone('hazard');
            triggerBurstFromDiff(state, result.state, {
              source: 'transition',
              labelOverride: transition.title,
            });
          }
          const destLore = getLoreForEra(result.state.eraId, transitionCatalog);
          const matchedLore =
            destLore.find((e) => e.category === 'battles_legends') ?? destLore[0];
          const signal = computeStateEventDeltas(
            state,
            result.state,
            {
              kind: 'galactic',
              source: 'era_transition',
              category: 'transition',
              title: transition.title,
              summary: result.message,
              matchedLoreId: matchedLore?.id,
            },
            transitionCatalog
          );
          setActiveEventSignal(signal);
          setFeedback(null);
          if (activeTab !== 'chronicle') {
            setUnreadEventNotice('galactic');
          }
          const choice = getTransitionOutcomeForCharacter(transition, state, transitionCatalog).choices.find(v => v.id === choiceId);
          if (result.state.eraId === transition.to_era) activateEraData(transition.to_era, nextEraCatalog);
          commitState(result.state, { kind: 'Era', key: transition.id, title: transition.title, choice: choice?.label ?? choiceId });
        } else {
          setFeedback(result.message);
        }
      } finally {
        transitionRequest.current = false;
        setTransitionResolving(false);
      }
    },
    [
      state,
      catalog,
      transitionResolving,
      activeTab,
      ensureEraDataLoaded,
      activateEraData,
      latestStateRef,
      commitState,
      triggerBurstFromDiff,
    ]
  );

  const handleResolveEvent = useCallback(
    (choiceId: string) => {
      if (!state) return;
      const eventObj =
        state.pendingProceduralEvent && state.pendingProceduralEvent.id === state.pendingEventId
          ? state.pendingProceduralEvent
          : getEventById(catalog, state.pendingEventId, state);
      const chosenOption = eventObj?.choices.find((c) => c.id === choiceId);
      const result = resolveEventChoice(state, choiceId, catalog);
      if (!result.success && result.state !== state) {
        commitState(result.state);
        setFeedback(result.message);
        return;
      }
      if (!result.success) setFeedback(result.message);
      if (result.success) {
        let nextState = result.state;
        let finalSummary = result.message;

        // Fail-Forward complication on missed stat check
        if (
          chosenOption?.stat_check &&
          /fail|missed|fell short|caught|ambush/i.test(result.message)
        ) {
          const ff = applyFailForwardComplication(
            nextState,
            eventObj?.title ?? 'Galactic Incident',
            chosenOption.stat_check.stat
          );
          nextState = ff.state;
          finalSummary = `${finalSummary} ${ff.note}`;
        }

        const isJediTempleInduction =
          eventObj?.id === JEDI_YOUNGLING_CONFIG.eventId &&
          choiceId === 'join_jedi_temple_coruscant';

        if (isJediTempleInduction) {
          setActiveCinematicTransition(
            buildJediTempleInductionTransition({
              prevState: state,
              nextState,
              catalog,
              eraData: getEffectiveEraData(nextState, catalog),
            })
          );
        } else {
          playDatapadTone(
            !nextState.alive
              ? 'hazard'
              : nextState.prison && !state.prison
                ? 'crime'
                : 'confirm'
          );
          triggerBurstFromDiff(state, nextState, {
            source: 'event',
            category: eventObj?.category,
          });
        }
        const matchedLore = eventObj ? getLoreForEvent(eventObj, nextState, catalog) : null;
        const kind = eventObj?.category === 'galactic' ? 'galactic' : 'character';
        const signal = computeStateEventDeltas(
          state,
          nextState,
          {
            kind,
            source: 'random_event',
            category: eventObj?.category ?? 'personal',
            title: eventObj?.title ?? 'Event Resolved',
            summary: finalSummary,
            matchedLoreId: matchedLore?.id,
          },
          catalog
        );
        setActiveEventSignal(signal);
        setFeedback(null);
        if (activeTab !== 'chronicle') {
          setUnreadEventNotice(kind);
        }
        commitState(nextState, eventObj && {
          kind: 'Event', key: eventObj.id, title: eventObj.title, choice: chosenOption?.label ?? choiceId,
        });
      }
    },
    [state, catalog, activeTab, commitState, triggerBurstFromDiff]
  );

  const handleResolveBlueOption = useCallback(
    (blueOption: BlueOptionMatch) => {
      if (!state) return;
      const eventObj =
        state.pendingProceduralEvent && state.pendingProceduralEvent.id === state.pendingEventId
          ? state.pendingProceduralEvent
          : getEventById(catalog, state.pendingEventId, state);
      if (!eventObj) return;
      const { state: nextState, outcomeMessage } = resolveBlueOption(state, eventObj, blueOption, catalog);
      if (nextState === state) { setFeedback(outcomeMessage); return; }
      playDatapadTone('confirm');
      triggerBurstFromDiff(state, nextState, {
        source: 'event',
        category: eventObj.category,
      });
      const kind = eventObj.category === 'galactic' ? 'galactic' : 'character';
      const signal = computeStateEventDeltas(
        state,
        nextState,
        {
          kind,
          source: 'random_event',
          category: eventObj.category ?? 'personal',
          title: `${eventObj.title} · Blue Option`,
          summary: outcomeMessage,
        },
        catalog
      );
      setActiveEventSignal(signal);
      setFeedback(outcomeMessage);
      commitState(nextState, { kind: 'Event', key: eventObj.id, title: eventObj.title, choice: blueOption.label });
    },
    [state, catalog, commitState, triggerBurstFromDiff]
  );

  return {
    transitionResolving,
    handleResolveCareerMilestone,
    handleResolveTransition,
    handleResolveEvent,
    handleResolveBlueOption,
  };
}
