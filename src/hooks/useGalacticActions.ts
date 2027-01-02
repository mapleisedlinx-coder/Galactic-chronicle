import {takeWayfinderOrigin} from '../components/wayfinding';
import { useCallback } from 'react';
import { useGameState } from '../context/GameStateContext';
import { loadHallOfFame } from '../engine/engine';
import { playDatapadTone } from '../engine/sound';
import type { GalacticHubActionId } from '../components/GalacticHubDrawer';
import { GAME_ACTION_CATALOG, getActionLockTag } from '../components/ActionLauncherGrid';
import { AGE_GATES, checkForceDuelAccess } from '../engine/ageAndRoleGates';
import { completeTutorialStep } from '../components/HolocronTutorialCoach';
import { PRIMARY_TAB_LABELS, pushNavFrame } from '../engine/navigation';
import type { useTabRouting } from './useTabRouting';
import type { useGameModals } from './useGameModals';

export function useGalacticActions(
  navigation: ReturnType<typeof useTabRouting>,
  modals: ReturnType<typeof useGameModals>,
) {
  const { state, setHallOfFameEntries, showFeedback } = useGameState();
  const {
    activeTab,
    navStack,
    setNavStack,
    setInlineJumpLabel,
    handleSwitchTab,
    cancelRoute,
    handleJumpToLifeSection,
    currentView,
  } = navigation;
  const {
    setHallOfFameOpen,
    setQuickJumpOpen,
    setLegacyPosterOpen,
    galacticHubOpen,
    setGalacticHubOpen,
    setCrewModalOpen,
    setSabaccModalOpen,
    setForgeModalOpen,
    setTacticalShowdownModalOpen,
    setLocalLoreMasterModalOpen,
    setLegacyOrderEchoesModalOpen,
    setLegacyOrderInitialTab,
    setSkillEncountersModalOpen,
    setDiplomaticSummitModalOpen,
    setForceDuelModalOpen,
    setBountyHuntModalOpen,
    setConvoyOpsModal,
    setDynastyModal,
    setConquestModal,
    setUnderworldModalOpen,
    setForceMandoModal,
    setStoryEngineModalOpen,
    setHolocronGuideOpen,
  } = modals;

  const handleGalacticHubAction = useCallback(
    (action: GalacticHubActionId) => {
      const actionTitle = GAME_ACTION_CATALOG[action]?.title ?? action;
      if (state) {
        const lockTag = getActionLockTag(action, state);
        if (lockTag) {
          playDatapadTone('alert');
          showFeedback(`${actionTitle} is locked (${lockTag}).`);
          return;
        }
      }

      const focusReturn=takeWayfinderOrigin();cancelRoute();
      const wasHubOpen = galacticHubOpen;
      const originScrollY = typeof window !== 'undefined' ? window.scrollY : 0;
      const originSubTab = currentView();
      let nextStack = pushNavFrame(navStack, {
        kind: 'tab',
        tab: activeTab,
        subTab: originSubTab,
        scrollY: originScrollY,
        focusReturn,
        label: PRIMARY_TAB_LABELS[activeTab],
      });
      if (wasHubOpen) {
        nextStack = pushNavFrame(nextStack, {
          kind: 'hub',
          category: 'all',
          label: 'All Actions',
        });
      }
      setNavStack(nextStack);
      setGalacticHubOpen(false);
      setQuickJumpOpen(false);

      switch (action) {
        case 'story_engine':
          completeTutorialStep('step_story_ops');
          setInlineJumpLabel(null);
          setStoryEngineModalOpen(true);
          break;
        case 'holocron_guide':
          setInlineJumpLabel(null);
          setHolocronGuideOpen(true);
          break;
        case 'planetary_conquest':
          setInlineJumpLabel(null);
          setConquestModal({ open: true, tab: 'conquest' });
          break;
        case 'underworld_heists':
          setInlineJumpLabel(null);
          setUnderworldModalOpen(true);
          break;
        case 'force_mando_paths':
          setInlineJumpLabel(null);
          setForceMandoModal({ open: true, tab: 'mandalorian' });
          break;
        case 'dynasty_tree':
          setInlineJumpLabel(null);
          setDynastyModal({ open: true, tab: 'tree' });
          break;
        case 'crew_stronghold':
          setInlineJumpLabel(null);
          setCrewModalOpen(true);
          break;
        case 'cantina_sabacc':
          setInlineJumpLabel(null);
          setSabaccModalOpen(true);
          break;
        case 'lightsaber_forge':
          setInlineJumpLabel(null);
          setForgeModalOpen(true);
          break;
        case 'tactical_showdowns':
          setInlineJumpLabel(null);
          setTacticalShowdownModalOpen(true);
          break;
        case 'canon_divergence':
          setInlineJumpLabel(actionTitle);
          handleSwitchTab('factions', {
            preserveNavStack: true,
            targetSubTab: 'timeline',
            scrollTargetId: 'galaxy-canon-divergence',
          });
          break;
        case 'living_companions':
          setInlineJumpLabel(actionTitle);
          handleJumpToLifeSection('family', 'life-living-companions', true);
          break;
        case 'galactic_exchange':
          setInlineJumpLabel(actionTitle);
          handleJumpToLifeSection('shop', 'life-galactic-exchange', true);
          break;
        case 'saga_crawl':
          setInlineJumpLabel(actionTitle);
          handleSwitchTab('chronicle', {
            preserveNavStack: true,
            targetSubTab: 'saga_crawl',
            scrollTargetId: 'story-saga-holocron',
          });
          break;
        case 'force_duel': {
          if (!state) break;
          const gate = checkForceDuelAccess(state);
          if (!gate.allowed) {
            playDatapadTone('alert');
            showFeedback(gate.reason ?? 'Requires Force sensitivity to fight a lightsaber duel.');
            break;
          }
          setInlineJumpLabel(null);
          setForceDuelModalOpen(true);
          break;
        }
        case 'bounty_hunt':
          setInlineJumpLabel(null);
          setBountyHuntModalOpen(true);
          break;
        case 'galaxy_map':
          setInlineJumpLabel(actionTitle);
          handleSwitchTab('factions', {
            preserveNavStack: true,
            targetSubTab: 'holomap',
            scrollTargetId: 'factions-holomap',
          });
          break;
        case 'hyperlane_convoy':
          setInlineJumpLabel(null);
          setConvoyOpsModal({ open: true, mode: 'convoy', hyperlaneId: null, targetPlanetId: null });
          break;
        case 'proxy_espionage':
          setInlineJumpLabel(null);
          setConvoyOpsModal({ open: true, mode: 'espionage', hyperlaneId: null, targetPlanetId: null });
          break;
        case 'dynasty_vault':
          setInlineJumpLabel(null);
          setDynastyModal({ open: true, tab: 'vault' });
          break;
        case 'holo_biography':
          setInlineJumpLabel(null);
          setDynastyModal({ open: true, tab: 'biography' });
          break;
        case 'smuggling_runs':
          setInlineJumpLabel(actionTitle);
          handleJumpToLifeSection('crime', 'frontier-smuggling-board', true);
          break;
        case 'black_market_auction':
          setInlineJumpLabel(actionTitle);
          handleJumpToLifeSection('crime', 'frontier-shadow-auction', true);
          break;
        case 'planet_travel':
          if (state && state.age < AGE_GATES.SOLO_TRAVEL) {
            playDatapadTone('alert');
            showFeedback(
              `Interstellar travel unlocks at Age ${AGE_GATES.SOLO_TRAVEL}+.`
            );
            break;
          }
          setInlineJumpLabel(actionTitle);
          handleJumpToLifeSection('ships', 'life-travel', true);
          break;
        case 'ship_quarters':
          setInlineJumpLabel(actionTitle);
          handleJumpToLifeSection('ships', 'frontier-starship-quarters', true);
          break;
        case 'personal_stories':
          setInlineJumpLabel(actionTitle);
          handleJumpToLifeSection('family', 'frontier-personal-arcs', true);
          break;
        case 'swoop_racing':
          setInlineJumpLabel(actionTitle);
          handleSwitchTab('activities', {
            preserveNavStack: true,
            targetSubTab: 'racing_guild',
          });
          break;
        case 'legacy_poster':
          setInlineJumpLabel(null);
          setLegacyPosterOpen(true);
          break;
        case 'hall_of_fame':
          setInlineJumpLabel(null);
          setHallOfFameEntries(loadHallOfFame());
          setHallOfFameOpen(true);
          break;
        case 'local_lore_master':
          setInlineJumpLabel(null);
          setLocalLoreMasterModalOpen(true);
          break;
        case 'legacy_order_echoes':
          setInlineJumpLabel(null);
          setLegacyOrderInitialTab('order');
          setLegacyOrderEchoesModalOpen(true);
          break;
        case 'skill_encounters':
          setInlineJumpLabel(null);
          setSkillEncountersModalOpen(true);
          break;
        case 'diplomatic_summit':
          setInlineJumpLabel(null);
          setDiplomaticSummitModalOpen(true);
          break;
        case 'run_for_office':
          setInlineJumpLabel('Run for Office & Re-Election');
          handleSwitchTab('career', {
            preserveNavStack: true,
            targetSubTab: 'duty',
            scrollTargetId: 'career-elections',
          });
          break;
      }
    },
    [
      state,
      showFeedback,
      galacticHubOpen,
      activeTab,
      currentView,
      navStack,
      handleSwitchTab,
      cancelRoute,
      handleJumpToLifeSection,
    ]
  );

  return { handleGalacticHubAction };
}
