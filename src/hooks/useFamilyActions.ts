import { buildHallOfLegendsEntry } from '../engine/storyEngine';
import { useCallback } from 'react';
import { useGameState } from '../context/GameStateContext';
import {
  adoptFoundling,
  bondWithRelationship,
  continueAsChild,
  courtCompanion,
  getEffectiveEraData,
  getLegacyScore,
  haveChildWithPartner,
  performActivity,
  performLifeActivity,
} from '../engine/engine';
import { getActiveSaveSlotId } from '../engine/saveSlots';
import { playDatapadTone } from '../engine/sound';
import type { DatapadToneKind } from '../engine/sound';
import { buildDynastySuccessionTransition } from '../engine/cinematicTransitions';
import { saveLastSubTab } from '../engine/navigation';
import type { useTabRouting } from './useTabRouting';

export function useFamilyActions(navigation: ReturnType<typeof useTabRouting>) {
  const {
    state,
    catalog,
    setPhase,
    setActiveCinematicTransition,
    showFeedback,
    triggerBurstFromDiff,
    commitState,
    commitSuccession,
    ensureEraDataLoaded,
    latestStateRef,
  } = useGameState();
  const {
    setActiveTab,
    setNavPrefs,
    setNavStack,
    setInlineJumpLabel,
    scrollCacheRef,
  } = navigation;

  const handlePerformActivity = useCallback(
    (activityId: string) => {
      if (!state) return;
      const res = performLifeActivity(state, activityId, catalog);
      if (res.success) {
        const key = activityId.toLowerCase();
        const tone: DatapadToneKind =
          key.includes('force') || key.includes('medit') || key.includes('temple') || key.includes('kyber')
            ? 'force'
            : key.includes('bacta') || key.includes('med') || key.includes('heal') || key.includes('rest')
              ? 'heal'
              : key.includes('work') || key.includes('shift') || key.includes('trade') || key.includes('salvage')
                ? 'credits'
                : 'train';
        playDatapadTone(tone);
        if (
          tone === 'force' ||
          (res.state.unlockedRibbonIds?.length ?? 0) > (state.unlockedRibbonIds?.length ?? 0) ||
          res.state.credits - state.credits >= 500
        ) {
          triggerBurstFromDiff(state, res.state, {
            source: 'activity',
            category: tone === 'force' ? 'force' : undefined,
          });
        }
        commitState(res.state);
      } else {
        playDatapadTone('alert');
      }
      showFeedback(res.message);
    },
    [state, catalog, commitState, showFeedback, triggerBurstFromDiff]
  );

  const handlePerformGalacticActivity = useCallback(
    (activityId: string) => {
      if (!state) return;
      const res = performActivity(state, activityId, catalog);
      if (res.outcome === 'blocked') {
        playDatapadTone('alert');
        showFeedback(res.message);
        return;
      }
      const key = activityId.toLowerCase();
      playDatapadTone(
        res.outcome === 'win'
          ? key.includes('force') || key.includes('sith') || key.includes('jedi')
            ? 'force'
            : 'credits'
          : res.outcome === 'risk'
            ? 'hazard'
            : 'train'
      );
      if (res.outcome === 'win' || res.outcome === 'risk') {
        triggerBurstFromDiff(state, res.state, {
          source: 'activity',
          category: key.includes('force') || key.includes('sith') || key.includes('jedi') ? 'force' : undefined,
          passed: res.outcome === 'win',
        });
      }
      commitState(res.state);
      showFeedback(res.message);
    },
    [state, catalog, commitState, showFeedback, triggerBurstFromDiff]
  );

  const handleBondRelationship = useCallback(
    (relationshipId: string) => {
      if (!state) return;
      const res = bondWithRelationship(state, relationshipId);
      playDatapadTone(res.success ? 'heal' : 'alert');
      if (res.success) {
        commitState(res.state);
      }
      showFeedback(res.message);
    },
    [state, commitState, showFeedback]
  );

  const handleCourtCompanion = useCallback(
    (relationshipId: string) => {
      if (!state) return;
      const res = courtCompanion(state, relationshipId);
      playDatapadTone(res.success ? 'promote' : 'alert');
      if (res.success) {
        commitState(res.state);
      }
      showFeedback(res.message);
    },
    [state, commitState, showFeedback]
  );

  const handleHaveChild = useCallback(
    (partnerId: string) => {
      if (!state) return;
      const res = haveChildWithPartner(state, partnerId, catalog);
      if (res.success) {
        playDatapadTone('victory');
        commitState(res.state);
      } else {
        playDatapadTone('alert');
      }
      showFeedback(res.message);
    },
    [state, catalog, commitState, showFeedback]
  );

  const handleAdoptFoundling = useCallback(() => {
    if (!state) return;
    const res = adoptFoundling(state, catalog);
    if (res.success) {
      playDatapadTone('promote');
      commitState(res.state);
    } else {
      playDatapadTone('alert');
    }
    showFeedback(res.message);
  }, [state, catalog, commitState, showFeedback]);

  const handleContinueAsChild = useCallback(
    async (childId: string) => {
      if (!state) return false;
      const slotId = getActiveSaveSlotId();
      const hydrated = await ensureEraDataLoaded(state.eraId);
      if (!hydrated || latestStateRef.current !== state || getActiveSaveSlotId() !== slotId) {
        showFeedback('The current life or catalog changed. Review the current succession preview before retrying.');
        return false;
      }
      const res = continueAsChild(state, childId, hydrated);
      if (!res.success) {
        playDatapadTone('alert');
        showFeedback(res.message);
        return false;
      }
      if (!await commitSuccession(state, res.state, slotId,'estate',buildHallOfLegendsEntry(state, hydrated, getLegacyScore(state, hydrated)))) {
        playDatapadTone('alert');
        showFeedback('Succession could not be saved safely. Your original life remains active. Another tab may have changed the slot, or browser storage may be full. Export a backup before reloading or retrying.');
        return false;
      }
      setActiveCinematicTransition(
        buildDynastySuccessionTransition({
          prevState: state,
          heirState: res.state,
          catalog: hydrated,
          eraData: getEffectiveEraData(res.state, hydrated),
        })
      );
      scrollCacheRef.current = {};
      setNavStack([]);
      setInlineJumpLabel(null);
      setActiveTab('self');
      setNavPrefs(prev => saveLastSubTab(prev, 'self', 'overview'));
      setPhase('playing');
      showFeedback(res.message);
      return true;
    },
    [state, ensureEraDataLoaded, commitSuccession, showFeedback]
  );

  return {
    handlePerformActivity,
    handlePerformGalacticActivity,
    handleBondRelationship,
    handleCourtCompanion,
    handleHaveChild,
    handleAdoptFoundling,
    handleContinueAsChild,
  };
}
