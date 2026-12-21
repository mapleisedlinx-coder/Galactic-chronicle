import { useEffect } from 'react';
import { useGameState } from '../context/GameStateContext';
import { playDatapadTone } from '../engine/sound';
import { PRIMARY_TAB_ORDER } from '../engine/navigation';
import type { useTabRouting } from './useTabRouting';
import type { useGameModals } from './useGameModals';
import type { useMinigameActions } from './useMinigameActions';

export function useSessionInput(
  navigation: ReturnType<typeof useTabRouting>,
  modals: ReturnType<typeof useGameModals>,
  games: ReturnType<typeof useMinigameActions>,
  handleAgeUp: () => void,
) {
  const { state, phase, activeCinematicTransition, setPhase } = useGameState();
  const { activeTab, handleSwitchTab } = navigation;
  const {
    hallOfFameOpen,
    quickJumpOpen,
    setQuickJumpOpen,
    legacyPosterOpen,
    galacticHubOpen,
    crewModalOpen,
    sabaccModalOpen,
    forgeModalOpen,
    tacticalShowdownModalOpen,
    canonDivergenceModalOpen,
    localLoreMasterModalOpen,
    legacyOrderEchoesModalOpen,
    skillEncountersModalOpen,
    diplomaticSummitModalOpen,
    livingCompanionsModalOpen,
    galacticExchangeModalOpen,
    sagaCrawlModalOpen,
    forceDuelModalOpen,
    bountyHuntModalOpen,
    convoyOpsModal,
    dynastyModal,
    conquestModal,
    underworldModalOpen,
    forceMandoModal,
    storyEngineModalOpen,
    holocronGuideOpen,
    closeAllNavigationModals,
  } = modals;
  const { activeMinigame, setActiveMinigame } = games;

  useEffect(() => {
    const onGlobalShortcut = (e: KeyboardEvent) => {
      if (phase !== 'playing' || activeMinigame || !state?.alive) return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const el = document.activeElement as HTMLElement | null;
      const tag = el?.tagName;
      if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;

      if (e.key >= '1' && e.key <= '5') {
        const target = PRIMARY_TAB_ORDER[Number(e.key) - 1];
        if (target && target !== activeTab) {
          e.preventDefault();
          handleSwitchTab(target);
        }
        return;
      }

      if (e.key !== ' ') return;
      if (
        activeCinematicTransition ||
        state.pendingEventId ||
        state.pendingTransitionId ||
        state.pendingCareerMilestoneId ||
        state.electionState?.pendingResolution
      ) {
        return;
      }
      if (
        tag === 'SUMMARY' ||
        tag === 'BUTTON' ||
        tag === 'A' ||
        el?.getAttribute('role') === 'button' ||
        el?.getAttribute('role') === 'tab'
      ) {
        return;
      }
      e.preventDefault();
      handleAgeUp();
    };
    window.addEventListener('keydown', onGlobalShortcut);
    return () => window.removeEventListener('keydown', onGlobalShortcut);
  }, [
    phase,
    activeMinigame,
    activeTab,
    activeCinematicTransition,
    state?.alive,
    state?.pendingEventId,
    state?.pendingTransitionId,
    state?.pendingCareerMilestoneId,
    handleAgeUp,
    handleSwitchTab,
  ]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase() ?? '';
      const isTyping = tag === 'input' || tag === 'textarea' || tag === 'select' || target?.isContentEditable;
      if (phase === 'playing' && e.key === '/' && !isTyping && !e.metaKey && !e.ctrlKey && !e.altKey) {
        e.preventDefault();
        setQuickJumpOpen((prev) => !prev);
        return;
      }
      if (e.key !== 'Escape') return;

      if (phase === 'paused') {
        playDatapadTone('nav');
        setPhase('playing');
        return;
      }
      if (phase !== 'playing') return;

      if (activeMinigame) {
        playDatapadTone('nav');
        setActiveMinigame(null);
        return;
      }
      if (
        activeCinematicTransition ||
        state?.pendingEventId ||
        state?.pendingTransitionId ||
        state?.pendingCareerMilestoneId
      ) {
        return;
      }

      if (quickJumpOpen) {
        playDatapadTone('nav');
        setQuickJumpOpen(false);
        return;
      }

      const anyNavModalOpen =
        legacyPosterOpen ||
        galacticHubOpen ||
        crewModalOpen ||
        sabaccModalOpen ||
        forgeModalOpen ||
        tacticalShowdownModalOpen ||
        canonDivergenceModalOpen ||
        localLoreMasterModalOpen ||
        legacyOrderEchoesModalOpen ||
        skillEncountersModalOpen ||
        diplomaticSummitModalOpen ||
        livingCompanionsModalOpen ||
        galacticExchangeModalOpen ||
        sagaCrawlModalOpen ||
        forceDuelModalOpen ||
        bountyHuntModalOpen ||
        convoyOpsModal.open ||
        hallOfFameOpen ||
        dynastyModal.open ||
        conquestModal.open ||
        underworldModalOpen ||
        forceMandoModal.open ||
        storyEngineModalOpen ||
        holocronGuideOpen;

      if (anyNavModalOpen) {
        playDatapadTone('nav');
        closeAllNavigationModals(true);
        return;
      }

      playDatapadTone('nav');
      setPhase('paused');
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    phase,
    activeMinigame,
    activeCinematicTransition,
    state?.pendingEventId,
    state?.pendingTransitionId,
    state?.pendingCareerMilestoneId,
    quickJumpOpen,
    legacyPosterOpen,
    galacticHubOpen,
    crewModalOpen,
    sabaccModalOpen,
    forgeModalOpen,
    tacticalShowdownModalOpen,
    canonDivergenceModalOpen,
    localLoreMasterModalOpen,
    legacyOrderEchoesModalOpen,
    skillEncountersModalOpen,
    diplomaticSummitModalOpen,
    livingCompanionsModalOpen,
    galacticExchangeModalOpen,
    sagaCrawlModalOpen,
    forceDuelModalOpen,
    bountyHuntModalOpen,
    convoyOpsModal.open,
    hallOfFameOpen,
    dynastyModal.open,
    conquestModal.open,
    underworldModalOpen,
    forceMandoModal.open,
    storyEngineModalOpen,
    holocronGuideOpen,
    closeAllNavigationModals,
  ]);
}
