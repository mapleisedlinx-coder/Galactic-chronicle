import { useCallback } from 'react';
import { useGameState } from '../context/GameStateContext';
import {
  buildHallOfFameEntry,
  getEffectiveEraData,
  getLegacyScore,
  saveHallOfFameEntry,
} from '../engine/engine';
import { getActiveSaveSlotId } from '../engine/saveSlots';
import { playDatapadTone } from '../engine/sound';
import type { CharacterState } from '../engine/types';
import { buildDynastySuccessionTransition } from '../engine/cinematicTransitions';
import { executeFrontLineBlockadeRun } from '../engine/galacticExpansion';
import { AGE_GATES, checkForceDuelAccess } from '../engine/ageAndRoleGates';
import { saveLastSubTab } from '../engine/navigation';
import type { useTabRouting } from './useTabRouting';
import type { useGameModals } from './useGameModals';
import type { useBattleActions } from './useBattleActions';
import type { useMinigameActions } from './useMinigameActions';

export function useExpansionActions(
  navigation: ReturnType<typeof useTabRouting>,
  modals: ReturnType<typeof useGameModals>,
  battles: ReturnType<typeof useBattleActions>,
  games: ReturnType<typeof useMinigameActions>,
) {
  const {
    dispatchModal,
    state,
    catalog,
    latestStateRef,
    setPhase,
    setActiveCinematicTransition,
    setHallOfFameEntries,
    showFeedback,
    triggerBurstFromDiff,
    commitState,
    commitSuccession,
    ensureEraDataLoaded,
    activateEraData,
  } = useGameState();
  const {
    setActiveTab,
    setNavPrefs,
    setNavStack,
    setInlineJumpLabel,
    scrollCacheRef,
  } = navigation;
  const {
    forceDuelModalOpen,
    setForceDuelModalOpen,
    setTacticalShowdownModalOpen,
    bountyHuntModalOpen,
    setConvoyOpsModal,
    setDynastyModal,
    setConquestModal,
    underworldModalOpen,
    setForceMandoModal,
  } = modals;
  const {
    setActiveMilitaryBattle,
    setPendingSurpriseBattle,
    setActiveConquestBattle,
  } = battles;
  const { setActiveMinigame } = games;

  const handleLaunchHyperlaneConvoy = useCallback(
    (hyperlaneId: string) => {
      if (state && state.age < AGE_GATES.HYPERLANE_CONVOY) {
        playDatapadTone('alert');
        showFeedback(`Hyperlane Convoys unlock at Age ${AGE_GATES.HYPERLANE_CONVOY}+.`);
        return;
      }
      setConvoyOpsModal({
        open: true,
        mode: 'convoy',
        hyperlaneId,
        targetPlanetId: null,
      });
    },
    [state, showFeedback]
  );

  const handleLaunchFrontLineOp = useCallback(
    (action: 'blockade_run' | 'proxy_coup' | 'combat_clash', planetId: string) => {
      if (!state) return;
      if (action === 'blockade_run') {
        const res = executeFrontLineBlockadeRun(state, catalog, planetId);
        if (res.state !== state) {
          commitState(res.state);
        }
        showFeedback(res.message);
        playDatapadTone(res.success ? 'victory' : 'alert');
      } else if (action === 'proxy_coup') {
        setConvoyOpsModal({
          open: true,
          mode: 'espionage',
          hyperlaneId: null,
          targetPlanetId: planetId,
        });
      } else {
        if (checkForceDuelAccess(state).allowed) {
          setForceDuelModalOpen(true);
        } else {
          setTacticalShowdownModalOpen(true);
        }
      }
    },
    [state, catalog, commitState, showFeedback, setForceDuelModalOpen, setTacticalShowdownModalOpen]
  );

  const handleExpansionCommit = useCallback(
    (next: CharacterState, msg?: string) => {
      const prev = latestStateRef.current;
      if (prev) {
        const source = forceDuelModalOpen
          ? 'duel'
          : underworldModalOpen
            ? 'heist'
            : bountyHuntModalOpen
              ? 'heist'
              : 'activity';
        const burstNeeded =
          forceDuelModalOpen ||
          underworldModalOpen ||
          bountyHuntModalOpen ||
          (next.unlockedRibbonIds?.length ?? 0) > (prev.unlockedRibbonIds?.length ?? 0) ||
          Math.abs(next.credits - prev.credits) >= 500 ||
          next.stats.health - prev.stats.health <= -12;
        if (burstNeeded) {
          triggerBurstFromDiff(prev, next, {
            source,
            passed: next.stats.health - prev.stats.health > -15,
          });
        }
      }
      commitState(next);
      if (msg) showFeedback(msg);
    },
    [
      commitState,
      showFeedback,
      forceDuelModalOpen,
      underworldModalOpen,
      bountyHuntModalOpen,
      triggerBurstFromDiff,
    ]
  );

  const handleStartDynastyHeir = useCallback(
    async (heirState: CharacterState, targetEraId: string) => {
      if (!state) return false;
      const slotId=getActiveSaveSlotId();
      const hydrated = await ensureEraDataLoaded(heirState.eraId, false);
      if (!hydrated || latestStateRef.current !== state || targetEraId !== heirState.eraId || getActiveSaveSlotId()!==slotId) {
        showFeedback('The current life or catalog changed. Review the Vault scenario before retrying.'); return false;
      }
      if (!await commitSuccession(state,heirState,slotId,'vault_scenario')) {
        showFeedback('Vault scenario could not be saved safely. Your original life remains active. Another tab may have changed the slot, or browser storage may be full. Export a backup before reloading or retrying.'); return false;
      }
      if (state) {
        try {
          const updatedHall = saveHallOfFameEntry(
            buildHallOfFameEntry(
              state,
              catalog,
              getLegacyScore(state, catalog),
              state.alive ? 'retired' : 'fallen'
            )
          );
          setHallOfFameEntries(updatedHall);
        } catch {
          // Non-fatal if Hall of Fame storage is full
        }
      }
      setDynastyModal((prev) => ({ ...prev, open: false }));
      setConquestModal((prev) => ({ ...prev, open: false }));
      setForceMandoModal((prev) => ({ ...prev, open: false }));
      setActiveConquestBattle(null);
      dispatchModal({ type: 'close_group', group: 'expansion' });
      setConvoyOpsModal((prev) => ({ ...prev, open: false }));
      setActiveMilitaryBattle(null);
      setPendingSurpriseBattle(null);
      setActiveMinigame(null);
      scrollCacheRef.current = {};
      setNavStack([]);
      setInlineJumpLabel(null);
      if (state) {
        setActiveCinematicTransition(
          buildDynastySuccessionTransition({
            prevState: state,
            heirState,
            catalog,
            eraData: catalog.eras.find((e) => e.id === targetEraId) ?? getEffectiveEraData(heirState, catalog),
          })
        );
      }
      activateEraData(heirState.eraId, hydrated);
      setActiveTab('self');
      setNavPrefs(prev => saveLastSubTab(prev, 'self', 'overview'));
      setPhase('playing');
      showFeedback(`Generation ${heirState.generation ?? 2} begins: ${heirState.name}!`);
      return true;
    },
    [state, catalog, commitSuccession, ensureEraDataLoaded, activateEraData, latestStateRef, showFeedback]
  );

  return {
    handleLaunchHyperlaneConvoy,
    handleLaunchFrontLineOp,
    handleExpansionCommit,
    handleStartDynastyHeir,
  };
}
