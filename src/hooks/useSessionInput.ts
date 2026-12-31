import { useEffect } from 'react';
import { useGameState } from '../context/GameStateContext';
import { playDatapadTone } from '../engine/sound';
import { PRIMARY_TAB_ORDER, getVisiblePrimaryTabs } from '../engine/navigation';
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
  const { activeTab, handleSwitchTab, navPrefs } = navigation;
  const { navigationOpen, quickJumpOpen, setQuickJumpOpen, closeAllNavigationModals } = modals;
  const { activeMinigame, setActiveMinigame } = games;

  useEffect(() => {
    const onGlobalShortcut = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.repeat || phase !== 'playing' || activeMinigame || !state?.alive || navigationOpen) return;
      if (document.querySelector('dialog[open], [role="dialog"][aria-modal="true"], [data-drill-active="true"]')) return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const el = document.activeElement as HTMLElement | null;
      const tag = el?.tagName;
      if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA' || el?.isContentEditable || el?.getAttribute('role')==='textbox') return;

      if (e.key >= '1' && e.key <= '5') {
        const target = PRIMARY_TAB_ORDER[Number(e.key) - 1];
        if (target && target !== activeTab && getVisiblePrimaryTabs(state, Boolean(navPrefs.showAllUnlocked)).includes(target)) {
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
    navigationOpen,
    activeCinematicTransition,
    state?.alive,
    state?.age,
    state?.prison,
    navPrefs.showAllUnlocked,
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
      if (e.defaultPrevented || e.repeat || document.querySelector('dialog[open]')) return;
      if (phase === 'playing' && !document.querySelector('[role="dialog"][aria-modal="true"]:not([data-testid="tactical-command-sheet"])') && (!navigationOpen || quickJumpOpen) && (e.key === '/' && !e.metaKey && !e.ctrlKey || e.key.toLowerCase()==='k' && (e.metaKey||e.ctrlKey)) && !isTyping && !e.altKey) {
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

      if (quickJumpOpen) {
        playDatapadTone('nav');
        setQuickJumpOpen(false);
        return;
      }

      if (navigationOpen) {
        playDatapadTone('nav');
        closeAllNavigationModals(true);
        return;
      }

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
    navigationOpen,
    setQuickJumpOpen,
    setActiveMinigame,
    setPhase,
    closeAllNavigationModals,
  ]);
}
