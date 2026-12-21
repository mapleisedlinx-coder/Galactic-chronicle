import { useCallback, useMemo, useState } from 'react';
import { useGameState } from '../context/GameStateContext';
import { hasNavigationModal } from '../engine/uiModalReducer';
import type { useTabRouting } from './useTabRouting';

export function useGameModals(navigation: ReturnType<typeof useTabRouting>) {
  const { modalFlags, makeModalSetter, dispatchModal } = useGameState();
  const { setNavStack, setInlineJumpLabel } = navigation;

  const setters = useMemo(() => ({
    setHallOfFameOpen: makeModalSetter('hallOfFame'),
    setQuickJumpOpen: makeModalSetter('quickJump'),
    setLegacyPosterOpen: makeModalSetter('legacyPoster'),
    setGalacticHubOpen: makeModalSetter('galacticHub'),
    setCrewModalOpen: makeModalSetter('crewStronghold'),
    setSabaccModalOpen: makeModalSetter('sabaccModal'),
    setForgeModalOpen: makeModalSetter('lightsaberForge'),
    setTacticalShowdownModalOpen: makeModalSetter('tacticalShowdown'),
    setCanonDivergenceModalOpen: makeModalSetter('canonDivergence'),
    setLocalLoreMasterModalOpen: makeModalSetter('localLoreMaster'),
    setLegacyOrderEchoesModalOpen: makeModalSetter('legacyOrderEchoes'),
    setSkillEncountersModalOpen: makeModalSetter('skillEncounters'),
    setDiplomaticSummitModalOpen: makeModalSetter('diplomaticSummit'),
    setLivingCompanionsModalOpen: makeModalSetter('livingCompanions'),
    setGalacticExchangeModalOpen: makeModalSetter('galacticExchange'),
    setSagaCrawlModalOpen: makeModalSetter('holoCrawl'),
    setForceDuelModalOpen: makeModalSetter('forceDuelModal'),
    setBountyHuntModalOpen: makeModalSetter('bountyModal'),
    setUnderworldModalOpen: makeModalSetter('underworldModal'),
    setStoryEngineModalOpen: makeModalSetter('storyEngine'),
    setHolocronGuideOpen: makeModalSetter('holocronGuide'),
    setReleaseBriefingOpen: makeModalSetter('releaseNotes'),
  }), [makeModalSetter]);

  const hallOfFameOpen = modalFlags.hallOfFame;
  const quickJumpOpen = modalFlags.quickJump;
  const legacyPosterOpen = modalFlags.legacyPoster;
  const galacticHubOpen = modalFlags.galacticHub;
  const crewModalOpen = modalFlags.crewStronghold;
  const sabaccModalOpen = modalFlags.sabaccModal;
  const forgeModalOpen = modalFlags.lightsaberForge;
  const tacticalShowdownModalOpen = modalFlags.tacticalShowdown;
  const canonDivergenceModalOpen = modalFlags.canonDivergence;
  const localLoreMasterModalOpen = modalFlags.localLoreMaster;
  const legacyOrderEchoesModalOpen = modalFlags.legacyOrderEchoes;
  const [legacyOrderInitialTab, setLegacyOrderInitialTab] = useState<'order' | 'echoes'>('order');
  const skillEncountersModalOpen = modalFlags.skillEncounters;
  const diplomaticSummitModalOpen = modalFlags.diplomaticSummit;
  const livingCompanionsModalOpen = modalFlags.livingCompanions;
  const galacticExchangeModalOpen = modalFlags.galacticExchange;
  const sagaCrawlModalOpen = modalFlags.holoCrawl;
  const forceDuelModalOpen = modalFlags.forceDuelModal;
  const bountyHuntModalOpen = modalFlags.bountyModal;
  const [convoyOpsModal, setConvoyOpsModal] = useState<{
    open: boolean;
    mode: 'convoy' | 'espionage';
    hyperlaneId: string | null;
    targetPlanetId: string | null;
  }>({ open: false, mode: 'convoy', hyperlaneId: null, targetPlanetId: null });
  const [dynastyModal, setDynastyModal] = useState<{
    open: boolean;
    tab: 'vault' | 'tree' | 'heirlooms' | 'biography';
  }>({ open: false, tab: 'vault' });
  const [conquestModal, setConquestModal] = useState<{
    open: boolean;
    tab: 'conquest' | 'squad';
  }>({ open: false, tab: 'conquest' });
  const underworldModalOpen = modalFlags.underworldModal;
  const [forceMandoModal, setForceMandoModal] = useState<{
    open: boolean;
    tab: 'force_specs' | 'grey_force' | 'mandalorian';
  }>({ open: false, tab: 'mandalorian' });
  const storyEngineModalOpen = modalFlags.storyEngine;
  const holocronGuideOpen = modalFlags.holocronGuide;

  const closeAllNavigationModals = useCallback((clearTrail = false) => {
    dispatchModal({ type: 'close_group', group: 'navigation' });
    setConvoyOpsModal((prev) => ({ ...prev, open: false }));
    setDynastyModal((prev) => ({ ...prev, open: false }));
    setConquestModal((prev) => ({ ...prev, open: false }));
    setForceMandoModal((prev) => ({ ...prev, open: false }));
    if (clearTrail) {
      setNavStack([]);
      setInlineJumpLabel(null);
    }
  }, [dispatchModal, setNavStack, setInlineJumpLabel]);

  return {
    ...setters,
    navigationOpen: hasNavigationModal(modalFlags) || convoyOpsModal.open || dynastyModal.open ||
      conquestModal.open || forceMandoModal.open,
    hallOfFameOpen,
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
    legacyOrderInitialTab,
    setLegacyOrderInitialTab,
    skillEncountersModalOpen,
    diplomaticSummitModalOpen,
    livingCompanionsModalOpen,
    galacticExchangeModalOpen,
    sagaCrawlModalOpen,
    forceDuelModalOpen,
    bountyHuntModalOpen,
    convoyOpsModal,
    setConvoyOpsModal,
    dynastyModal,
    setDynastyModal,
    conquestModal,
    setConquestModal,
    underworldModalOpen,
    forceMandoModal,
    setForceMandoModal,
    storyEngineModalOpen,
    holocronGuideOpen,
    closeAllNavigationModals,
  };
}
