import {annualAdvancementBlock} from './engine/lifeAvailability';
import {describeReplayStart} from './engine/replay';
import {sovereignAppointment} from './engine/sovereignScenario/model';
import {isGoverningRuler} from './engine/governance/historicalAuthority';
import { PlayingSaveBadge } from './components/PlayingSaveBadge';
import { evaluateAgeUpPromotionCheck, isPromotionReminderDeferred } from './engine/simulation/promotionOffer';
import { MenuDirectory } from './components/MenuDirectory';
import { BookOpen, ChevronDown } from 'lucide-react';
import './components/reimagined.css';
import { designFor } from './engine/starlight';
import type { InventoryTarget } from './engine/inventory';
import {NavigationSnapshotContext} from './components/navigationSnapshotContext';
import { DirectoryContext, focusPanel, takeWayfinderOrigin, useDirectory } from './components/wayfinding';
import { readShortcuts, updateShortcuts } from './engine/wayfinder';
import { inStory } from './engine/lifeFlow';
import { deadlines } from './engine/dockside';
import type { Reminder } from './engine/dockside';
import {
  createCharacter,
  formatGalacticYear,
  getWarAndDiplomacyEconomyModifiers,
  migrateCharacterState,
  registerElectedOfficeJobFromState,
  registerProceduralStateContent,
  exportCharacterSaveJson,
  loadGameState,
} from './engine/engine';
import { isDramaticFocusActive } from './engine/dramaticPacing';
import { Letters } from './components/LazyConsoles';
import { seeded } from './engine/livingWorld';
import React, { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ChevronRight,
  Menu,
  Search,
  ShieldAlert,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useCollapsiblePreference } from './hooks/useCollapsiblePreference';
import { AppModalHost } from './components/AppModalHost';
import { AppRightRail } from './components/AppRightRail';
import { landscape, resumeFocus } from './engine/reimagined';
import { MobileBottomDock } from './components/MobileBottomDock';
import { GameStateProvider, useGameState } from './context/GameStateContext';
import { playDatapadTone } from './engine/sound';
import type { CharacterState, CreateCharacterOptions } from './engine/types';
import { DatapadEmblem } from './components/DatapadEmblem';
import { useOptionalLightbox } from './components/ImageLightbox';
import { EventSignalBanner } from './components/EventSignalBanner';
import { MusicPlayerControl } from './components/MusicPlayerControl';
import { OfflineIndicator, PWAInstallButton } from './components/PWAInstall';
import { AppUpdateBanner } from './components/AppUpdateUI';
import { useAppUpdater } from './hooks/useAppUpdater';
import type { QuickJumpDestination } from './components/DatapadQuickJumpModal';
import { ModalBreadcrumbBar } from './components/ModalBreadcrumbBar';
import type { ChronicleSubTabId } from './components/ChroniclePanel';
import type { FactionsSubTabId } from './components/FactionsPanel';
import type { LifeSubTabId } from './components/LifePanel';
import {
  PRIMARY_TAB_LABELS,
  buildBreadcrumbTrail,
  computeNavigationSnapshot,
  currentNavigationDirective,
  getLifeStageProfile,
  getVisiblePrimaryTabs,
  saveNavigationPrefs,
  popNavFrame,
  pushNavFrame,
  saveLastSubTab,
} from './engine/navigation';
import type { NavFrame, PrimaryTabId, TabBadgeItem, TurnDirective } from './engine/navigation';
import { useTurnController } from './hooks/useTurnController';
import { PlayTimeline } from './components/Butterfly';
import { HubLocation } from './components/TabActionGrid';
import { NextStepBar } from './components/NextStepBar';
import { LaunchSlotDialog, type LaunchSlotSnapshot } from './components/title/LaunchSlotDialog';
import { DeleteSlotDialog } from './components/title/DeleteSlotDialog';
import { saveGameStateDurable } from './engine/simulation/saveGame';
import { downloadTextFile } from './engine/fileDownload';
import {
  downloadDynastyBackupArchive,
  getActiveSaveSlotId,
  setActiveSaveSlotId,
  getSlotRevisionSnapshot,
  deleteSaveSlotDurable,
  getDurableSlotRevision,
  listSaveSlots,
} from './engine/saveSlots';
import type { SaveSlotId } from './engine/saveSlots';
import { useTabRouting } from './hooks/useTabRouting';
import { useGameModals } from './hooks/useGameModals';
import { useBattleActions } from './hooks/useBattleActions';
import { useMinigameActions } from './hooks/useMinigameActions';
import { useEraContent } from './hooks/useEraContent';
import { useStoryDecisions } from './hooks/useStoryDecisions';
import { useCareerActions } from './hooks/useCareerActions';
import { useFamilyActions } from './hooks/useFamilyActions';
import { useTravelActions } from './hooks/useTravelActions';
import { useSessionInput } from './hooks/useSessionInput';
import { useGalacticActions } from './hooks/useGalacticActions';
import { useExpansionActions } from './hooks/useExpansionActions';
import { useGameTheme } from './hooks/useGameTheme';
import {
  AtmosphereBackdrop,
  CharacterAvatar,
  ChroniclePanel,
  FactionsPanel,
  LifePanel,
  PathHubPanel,
  TacticalVitalsRibbon,
  TitleScreen,
  VitalsSidebar,
} from './app/lazyViews';

const ServiceExitDialog = lazy(() =>
  import('./components/ServiceExitDialog').then((m) => ({ default: m.ServiceExitDialog }))
);
const BusinessExitDialog = lazy(() =>
  import('./components/BusinessExitDialog').then((m) => ({ default: m.BusinessExitDialog }))
);
const YearPreview = lazy(() =>
  import('./components/Dockside').then((m) => ({ default: m.YearPreview }))
);
const Ledger = lazy(() =>
  import('./components/InfiniteLives').then((m) => ({ default: m.Ledger }))
);
const FlightDeck = lazy(() =>
  import('./components/FlightDeck').then((m) => ({ default: m.FlightDeck }))
);
import { factionArt } from './engine/starlanes';
import { colorsFor, stations } from './engine/flightDeck';
import { DesktopNavigation } from './app/DesktopNavigation';
import { SwipeWorkspace } from './app/SwipeWorkspace';
import { usePresentation } from './hooks/usePresentation';
import { useAutostart } from './hooks/useAutostart';
import { useLayoutWidth } from './hooks/useLayoutWidth';

function AppInner({ resume }: { resume: boolean }) {
  const desktop = useLayoutWidth(1024);
  const wide = useLayoutWidth(1280);
  const lightbox = useOptionalLightbox();
  const {
    savedState,
    state,
    latestStateRef,
    catalog,
    eraLoading,
    loadedEraId,
    catalogError,
    phase,
    feedback,
    activeEventSignal,
    unreadEventNotice,
    rallyCelebration,
    activeCinematicTransition,
    dispatchModal,
    liveAnnouncement,
    setSavedState,
    setState,
    setPhase,
    setFeedback,
    setActiveEventSignal,
    setUnreadEventNotice,
    storageWarning,
    playingSaveStatus,saveInventoryStatus,saveInventoryMessage,retrySaveInventory,updateReloadLocked,canUseCurrentNavigation,
    setStorageWarning,
    announceLive,
    showFeedback,
    triggerOutcomeBurst,
    triggerBurstFromDiff,
    commitState,
    flushPendingSave,
    cancelPendingSave,
    playingSlotId,
    ensureEraDataLoaded,
  } = useGameState();

  const games = useMinigameActions();
  const {
    activeMinigame,
    setActiveMinigame,
    handleLaunchFunMinigame,
    handleLaunchJobMinigame,
    handleLaunchCrimeMinigame,
    handleLaunchEscapeSlice,
    handleCompleteMinigame,
    handleCommitCrimeQuick,
    handleServePrisonLabor,
    handleAttemptEscape,
  } = games;
  const navigation = useTabRouting();
  const {
    activeTab,
    setActiveTab,
    navPrefs,
    setNavPrefs,
    navStack,
    setNavStack,
    inlineJumpLabel,
    setInlineJumpLabel,
    chronicleSubTabRequest,
    careerSubTabRequest,
    factionsSubTabRequest,
    lifeSubTabRequest,
    activitiesSubTabRequest,
    pathModeRequest,
    lastCareerSubTab,
    setLastCareerSubTab,
    lastActivitiesSubTab,
    setLastActivitiesSubTab,
    focusCodexSignal,
    focusedLoreId,
    scrollCacheRef,
    restoreScrollForPosition,
    handleToggleShowAllUnlocked,
    handleToggleSimpleMode,
    handleToggleDisableTabSwipe,
    handleToggleBookmarkPlanet,
    seek,routeStatus,cancelRoute,
    handleSwitchTab,
    handleSubTabChange,
    handleChronicleSubTabChange,
    handleLifeSubTabChange,
    handleAssetsSubTabChange,
    handleFactionsSubTabChange,
    handleOpenLoreInCodex,
    handleOpenTravel,
    handleOpenVenues,
    currentView,
  } = navigation;

  const [openRightEra, toggleRightEra] = useCollapsiblePreference('right_rail_era', true);
  const [openRightLegacy, toggleRightLegacy] = useCollapsiblePreference('right_rail_legacy', false);
  const [openRightLore, toggleRightLore] = useCollapsiblePreference('right_rail_lore', false);

  const modals = useGameModals(navigation);
  const {
    setQuickJumpOpen,
    setLegacyPosterOpen,
    setGalacticHubOpen,
    legacyOrderInitialTab,
    setLegacyOrderInitialTab,
    convoyOpsModal,
    dynastyModal,
    setDynastyModal,
    conquestModal,
    forceMandoModal,
    setHolocronGuideOpen,
    setReleaseBriefingOpen,
    closeAllNavigationModals,
  } = modals;

  const battles = useBattleActions(modals);
  const {
    activeMilitaryBattle,
    setActiveMilitaryBattle,
    activeSurpriseFleetAmbush,
    setActiveSurpriseFleetAmbush,
    pendingSurpriseBattle,
    setPendingSurpriseBattle,
    activeConquestBattle,
    setActiveConquestBattle,
    handleLaunchMilitaryDeployment,
    handleFinishMilitaryBattle,
    handleLaunchConquestBattle,
    handleLaunchPlanetaryConquestFromMap,
    handleSquadBattleReport,
    handleConquestOutcome,
    handleProceedToConquestGround,
    handleAcceptSurpriseBattle,
    handleDeclineSurpriseBattle,
    handleMedbayTreat,
    handleTakeOvertime,
  } = battles;

  const {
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
  } = useEraContent();

  const { muted, reduceMotion, handleToggleMute, handleToggleReduceMotion } =
    usePresentation(phase, state, activeMinigame, restoreScrollForPosition);
  useAutostart(resume, setActiveTab);

  const lastLaunchRef = useRef<(() => void) | null>(null);
  const launchRequestRef = useRef(0);
  const [launchError, setLaunchError] = useState<string | null>(null);
  const catalogReady = Boolean(state && loadedEraId === state.eraId && !eraLoading);
  const navigationReady=catalogReady&&saveInventoryStatus==='ready'&&!updateReloadLocked&&phase!=='title';

  const [launchDraft,setLaunchDraft] = useState<{options:CreateCharacterOptions;fingerprint?:string;slots:LaunchSlotSnapshot[];defaultSlot:SaveSlotId}|null>(null);
  const [launchBusy,setLaunchBusy]=useState(false);
  const [launchDraftError,setLaunchDraftError]=useState<string|null>(null);
  const [launchRetry,setLaunchRetry]=useState(false);
  const [recoveryJson,setRecoveryJson]=useState<string|null>(null);
  const launchCommitRef=useRef(false);
  const appUpdater=useAppUpdater(()=>!launchCommitRef.current&&!launchDraft&&!eraLoading);
  const snapshotLaunchSlots=useCallback(()=>{
    const revisions=getSlotRevisionSnapshot();
    const slots=listSaveSlots(catalog).map(slot=>({slot,revision:revisions[slot.slotId as SaveSlotId]}));
    const check=getSlotRevisionSnapshot();
    if(slots.some(x=>x.revision!==check[x.slot.slotId as SaveSlotId]))return null;
    const defaultSlot=(slots.find(x=>x.slot.isEmpty)?.slot.slotId??getActiveSaveSlotId()) as SaveSlotId;
    return {slots,defaultSlot};
  },[catalog]);
  const handleStartNew=useCallback(async (options:CreateCharacterOptions,fingerprint?:string)=>{
    if(launchCommitRef.current||updateReloadLocked||saveInventoryStatus!=='ready')return;
    ++launchRequestRef.current;
    lastLaunchRef.current=null;setLaunchError(null);setLaunchDraftError(null);setLaunchRetry(false);
    if(!await flushPendingSave()){const message='The previous life could not be saved. Keep it open or export a backup before starting another life.';setLaunchError(message);showFeedback(message);return;}
    const snapshot=snapshotLaunchSlots();
    if(!snapshot){setLaunchError('Save slots changed while reviewing. Try again; no life was replaced.');return;}
    setLaunchDraft({options,fingerprint,...snapshot});
  },[flushPendingSave,snapshotLaunchSlots,showFeedback,updateReloadLocked,saveInventoryStatus]);
  const cancelLaunch=useCallback(()=>{
    if(launchCommitRef.current)return;
    ++launchRequestRef.current;setLaunchDraft(null);setLaunchDraftError(null);setLaunchRetry(false);setLaunchBusy(false);
  },[]);
  const refreshLaunch=useCallback(()=>{
    if(launchCommitRef.current)return;
    const snapshot=snapshotLaunchSlots();
    if(!snapshot){setLaunchDraftError('Slots are changing in another window. Please review again.');return;}
    setLaunchDraft(previous=>previous?{...previous,...snapshot}:null);setLaunchDraftError(null);setLaunchRetry(false);
  },[snapshotLaunchSlots]);
  const confirmLaunch=useCallback(async (selected:LaunchSlotSnapshot)=>{
    if(!launchDraft||launchCommitRef.current||updateReloadLocked||saveInventoryStatus!=='ready')return;
    launchCommitRef.current=true;setLaunchBusy(true);setLaunchDraftError(null);setLaunchRetry(false);
    const {options}=launchDraft,request=++launchRequestRef.current,slot=selected.slot.slotId as SaveSlotId;
    const priorEra=state?.eraId;let entered=false;
    try{
      const current=getSlotRevisionSnapshot();
      if(current[slot]!==selected.revision){setLaunchDraftError('This slot changed in another window. No life was replaced. Review current slots again.');return;}
      playDatapadTone('hyperspace');
      const hydrated=await ensureEraDataLoaded(options.eraId);
      if(!hydrated||request!==launchRequestRef.current){setLaunchDraftError('Unable to load the complete era data. Your saved life has not been changed.');setLaunchRetry(true);return;}
      const challenge=options.sandboxRules?.challenge;
      const fresh=createCharacter(hydrated,{...options,livingGalaxy:true},challenge==null?Math.random:seeded(challenge));
      if(launchDraft.fingerprint&&describeReplayStart(fresh,hydrated)?.fingerprint!==launchDraft.fingerprint){setLaunchDraftError('The actual starting life no longer matches your preview. Cancel and review the current replay before choosing any save slot again. No life was replaced.');return;}
      if(fresh.sovereignScenario&&!sovereignAppointment(fresh,hydrated)){setLaunchDraftError('The scenario office could not be legally verified. No life was replaced.');return;}
      const result=await saveGameStateDurable(fresh,slot,true,selected.revision);
      if(!result.success){setLaunchDraftError(result.error??'This life could not be saved safely. Export a backup or try another slot.');return;}
      // Activate, reset transient state and enter only after a verified commit.
      if(!setState(fresh,result.revision)){setLaunchDraftError('The new life was saved, but the session changed. Resume its slot from the title.');return;}
      setSavedState(fresh);setLaunchDraft(null);setLaunchDraftError(null);
      scrollCacheRef.current={};setNavStack([]);setInlineJumpLabel(null);
      const directRuler=!!sovereignAppointment(fresh,hydrated);
      const [tab,view]:[PrimaryTabId,string]=directRuler?['path','supremacy']:['self','overview'];
      if(directRuler)setLastCareerSubTab('supremacy');
      setActiveTab(tab);setNavPrefs(prev=>saveLastSubTab(prev,tab,view));
      setFeedback(null);setActiveEventSignal(null);setUnreadEventNotice(null);setPhase('playing');entered=true;
      if(document.activeElement instanceof HTMLElement)document.activeElement.blur();
    }catch(error){setLaunchDraftError(error instanceof Error?error.message:'The life could not be created. Your existing save was not replaced.');}
    finally{
      if(!entered&&priorEra&&phase!=='title'&&priorEra!==options.eraId)await ensureEraDataLoaded(priorEra);
      launchCommitRef.current=false;setLaunchBusy(false);
    }
  },[launchDraft,phase,state?.eraId,ensureEraDataLoaded,updateReloadLocked,saveInventoryStatus]);
  const launchChooser=launchDraft&&<LaunchSlotDialog slots={launchDraft.slots} defaultSlot={launchDraft.defaultSlot}
    name={launchDraft.options.name??'New citizen'} age={launchDraft.options.startingAge??0} busy={launchBusy} error={launchDraftError} retry={launchRetry}
    onCancel={cancelLaunch} onRefresh={refreshLaunch} onConfirm={selected=>void confirmLaunch(selected)}
    onBackup={()=>{if(!downloadDynastyBackupArchive())setLaunchDraftError('Backup download unavailable. Open Saves to copy the archive JSON.');}}/>;

  const requestedResume = useRef<string | undefined>(undefined);
  const handleContinue: (overrideState?: CharacterState, openPriority?: boolean, expectedRevision?:string|null) => Promise<void> = useCallback(async (overrideState?: CharacterState, openPriority = false, expectedRevision?:string|null) => {
    if(updateReloadLocked||saveInventoryStatus!=='ready')return;
    const rawTarget = overrideState ?? savedState;
    if (!rawTarget) return;
    if(!await flushPendingSave()){setLaunchError('The previous life could not be saved. Export a backup before switching slots.');return;}
    const request = ++launchRequestRef.current;
    const slot = getActiveSaveSlotId();
    const revision=expectedRevision===undefined?getDurableSlotRevision(slot):expectedRevision;
    if(getDurableSlotRevision(slot)!==revision){setLaunchError('This life changed in another window. Choose the slot again.');return;}
    setLaunchError(null);
    lastLaunchRef.current = () => {
      if (getActiveSaveSlotId() === slot) void handleContinue(rawTarget, openPriority,revision);
    };
    const target = migrateCharacterState(rawTarget, false);
    if (!target) {
      setLaunchError('This saved life could not be loaded safely. Your save was not changed. You can choose another slot or restore a valid backup.');
      return;
    }
    playDatapadTone('confirm');
    const hydrated = await ensureEraDataLoaded(target.eraId);
    if (!hydrated || request !== launchRequestRef.current || slot !== getActiveSaveSlotId()) return;
    if(getDurableSlotRevision(slot)!==revision){setLaunchError('This life changed in another window. Choose the slot again.');return;}
    lastLaunchRef.current = null;
    registerProceduralStateContent(target);
    registerElectedOfficeJobFromState(target, hydrated);
    scrollCacheRef.current = {};
    setNavStack([]);
    setInlineJumpLabel(null);
    requestedResume.current = openPriority ? resumeFocus(target)?.key : undefined;
    if(!setState(target,revision)){setLaunchError('The save is intact, but the session changed. Choose the slot again.');return;}
    setSavedState(target);
    const resumeRuler=target.alive&&!openPriority&&isGoverningRuler(target,hydrated);
    setActiveTab(target.alive?(resumeRuler?'path':'self'):'chronicle');
    setNavPrefs(prev=>resumeRuler?saveLastSubTab(prev,'path','supremacy'):saveLastSubTab(prev,'self','overview'));
    if(resumeRuler)setLastCareerSubTab('supremacy');
    setActiveEventSignal(null);
    setUnreadEventNotice(null);
    setPhase(target.alive ? 'playing' : 'gameover');
  }, [savedState, ensureEraDataLoaded, flushPendingSave,updateReloadLocked,saveInventoryStatus]);

  const launched = useRef(false);
  useEffect(() => {
    if (resume && !launched.current && savedState&&saveInventoryStatus==='ready'&&!updateReloadLocked) {
      launched.current = true;
      void handleContinue(savedState, true);
    }
  }, [resume, savedState, handleContinue,saveInventoryStatus,updateReloadLocked]);

  const handleYearAdvanced = useCallback((next: CharacterState, surprise = false) => {
    if (!next.alive) return;
    const mandatory = Boolean(next.pendingEventId || next.pendingTransitionId ||
      next.pendingCareerMilestoneId || next.electionState?.pendingResolution || surprise);
    const unavailable = !getVisiblePrimaryTabs(next, Boolean(navPrefs.showAllUnlocked)).includes(activeTab);
    if (mandatory || unavailable || navPrefs.returnToLifeAfterAgeUp) {
      if (activeTab !== 'self' || currentView() !== 'overview') {
        handleSwitchTab('self', {targetSubTab: 'overview', scrollY: 0});
      }
    }
  }, [activeTab, currentView, handleSwitchTab, navPrefs.showAllUnlocked, navPrefs.returnToLifeAfterAgeUp]);
  const handleToggleReturnToLife = useCallback(() => {
    setNavPrefs(prev => {
      const next = {...prev, returnToLifeAfterAgeUp: !prev.returnToLifeAfterAgeUp};
      saveNavigationPrefs(next);
      return next;
    });
  }, [setNavPrefs]);

  const {
    handleAgeUp: advanceOneYear,
    handleRunAnnualRoutineAndAdvance,
    handleRunSmartYears,
    handleFastForward,
    handleResolveOpportunity,
  } = useTurnController({
    state: navigationReady ? state : null,
    catalog,
    activeTab,
    commitState,
    onYearAdvanced: handleYearAdvanced,
    setActiveEventSignal,
    setUnreadEventNotice,
    setPendingSurpriseBattle,
    setFeedback,
    showFeedback,
    announceLive,
    triggerBurstFromDiff,
    triggerOutcomeBurst,
  });

  const [review, setReview] = useState<Reminder[]|Reminder>();
  const handleAgeUp = useCallback(() => {
    if (!navigationReady || !state || !canUseCurrentNavigation(state,catalog) || review || state.electionState?.pendingResolution) return;
    if (inStory(state) && !state.prison) {
      if (state.pendingEventId || state.pendingTransitionId || state.pendingCareerMilestoneId) return;
      advanceOneYear();
      return;
    }
    const promotion = evaluateAgeUpPromotionCheck(state, catalog);
    const list=deadlines(state,promotion.qualified && !isPromotionReminderDeferred(state,promotion.offer));
    if(list.length) setReview(list);
    else advanceOneYear();
  }, [navigationReady,state,catalog,review,advanceOneYear,canUseCurrentNavigation]);

  const {
    transitionResolving,
    handleResolveCareerMilestone,
    handleResolveTransition,
    handleResolveEvent,
    handleResolveBlueOption,
  } = useStoryDecisions(navigation);

  const {
    pendingServiceExit,confirmServiceExit,dismissServiceExit,
    pendingBusinessExit,confirmBusinessExit,dismissBusinessExit,
    handleApplyJob,
    handlePromote,
    handleDismissPromotionOffer,
    handleResign,
    handleRetire,
    handleCommitExpansionState,
    handleEndRetirement,
    handlePoliticalAction,
    handleDeclareCandidacy,
    handleCampaignAction,
    handleWithdrawCampaign,
    handleCallElectionVote,
    handleDismissElectionResolution,
    handleExecuteDirective,
    handleExecuteJobOperation,
    handleDefect,
  } = useCareerActions();

  const {
    handlePerformActivity,
    handlePerformGalacticActivity,
    handleBondRelationship,
    handleCourtCompanion,
    handleHaveChild,
    handleAdoptFoundling,
    handleContinueAsChild,
  } = useFamilyActions(navigation);

  const {
    handlePurchaseAsset,
    handleTravelPlanet,
    handlePurchaseStarship,
    handleTrainForcePower,
  } = useTravelActions(navigation);

  const [deleteDraft,setDeleteDraft]=useState<LaunchSlotSnapshot|null>(null);
  const [deleting,setDeleting]=useState(false);
  const [deleteError,setDeleteError]=useState<string|null>(null);
  const returningTitle=useCallback((preserve:CharacterState|null)=>{
    scrollCacheRef.current={};setNavStack([]);setInlineJumpLabel(null);
    setSavedState(preserve);setState(null);setActiveMinigame(null);setFeedback(null);setPhase('title');
  },[setSavedState,setState,setFeedback,setPhase,setActiveMinigame]);
  const handleResetSave=useCallback(async ()=>{
    if(!await flushPendingSave()){showFeedback('Could not save this life. Keep it open or export a backup first.');return;}
    if(phase==='gameover'){if(playingSlotId)setActiveSaveSlotId(playingSlotId);returningTitle(state);return;}
    const slot=playingSlotId??getActiveSaveSlotId(),snapshot=snapshotLaunchSlots()?.slots.find(x=>x.slot.slotId===slot);
    if(!snapshot||snapshot.slot.isEmpty){showFeedback('No populated active slot to delete.');return;}
    setDeleteDraft(snapshot);setDeleteError(null);
  },[flushPendingSave,phase,state,playingSlotId,snapshotLaunchSlots,returningTitle,showFeedback]);
  const eraseActive=useCallback(async ()=>{
    if(!deleteDraft||deleting)return;setDeleting(true);setDeleteError(null);
    try{
      const result=await deleteSaveSlotDurable(deleteDraft.slot.slotId as SaveSlotId,deleteDraft.revision);
      if(!result.success){setDeleteError(result.error??'The save could not be removed safely.');return;}
      cancelPendingSave();setDeleteDraft(null);returningTitle(loadGameState(getActiveSaveSlotId()));
    }catch{setDeleteError('The save could not be removed safely.');}
    finally{setDeleting(false);}
  },[deleteDraft,deleting,cancelPendingSave,returningTitle]);
  const deleteChooser=deleteDraft&&<DeleteSlotDialog snapshot={deleteDraft} busy={deleting} error={deleteError} onCancel={()=>{if(!deleting)setDeleteDraft(null);}} onConfirm={()=>void eraseActive()}/>;

  const handleReplayEra = useCallback(
    (eraId: string, factionId: string, speciesId: string, dynastySurname: string) => {
      const firstPool = ['Kaelen', 'Lyra', 'Voren', 'Sera', 'Dax', 'Mira', 'Orin', 'Talia'];
      const picked = firstPool[Math.floor(Math.random() * firstPool.length)];
      void handleStartNew({
        name: `${picked} ${dynastySurname}`,
        eraId,
        factionId,
        speciesId,
        startingAge: 18,
      });
    },
    [handleStartNew]
  );

  // Desktop keyboard shortcuts: [Space] to advance +1 year, [1]-[5] to switch Datapad tabs
  useSessionInput(navigation, modals, games, handleAgeUp);

  const handleNavBack = useCallback(() => {
    cancelRoute();
    const { popped, nextStack } = popNavFrame(navStack);
    setNavStack(nextStack);
    if (!popped) {
      closeAllNavigationModals(true);
      return;
    }
    if (popped.kind === 'hub') {
      closeAllNavigationModals(false);
      setInlineJumpLabel(null);
      setGalacticHubOpen(true);
      return;
    }
    if (popped.kind === 'tab') {
      closeAllNavigationModals(false);
      setInlineJumpLabel(nextStack.length ? popped.label : null);
      handleSwitchTab(popped.tab, {
        preserveNavStack: nextStack.length > 0,
        targetSubTab: popped.subTab,
        scrollY: popped.scrollY,
        focusReturn:popped.focusReturn,
      });
      return;
    }
    closeAllNavigationModals(false);
    setInlineJumpLabel(null);
  }, [navStack, closeAllNavigationModals, handleSwitchTab,cancelRoute]);

  const renderModalBreadcrumb = useCallback(
    (currentTitle: string) => {
      if (navStack.length === 0) return null;
      return (
        <ModalBreadcrumbBar
          trail={buildBreadcrumbTrail(navStack, currentTitle)}
          canGoBack={navStack.length > 0}
          onBack={handleNavBack}
        />
      );
    },
    [navStack, handleNavBack]
  );

  const { handleGalacticHubAction } = useGalacticActions(navigation, modals);

  const {
    handleLaunchHyperlaneConvoy,
    handleLaunchFrontLineOp,
    handleExpansionCommit,
    handleStartDynastyHeir,
  } = useExpansionActions(navigation, modals, battles, games);

  const lifeStageProfile = useMemo(
    () => (state ? getLifeStageProfile(state, Boolean(navPrefs.showAllUnlocked)) : null),
    [state, navPrefs.showAllUnlocked]
  );

  const [shortcuts, setShortcuts] = useState(readShortcuts);
  const openNotes = useCallback(() => setReleaseBriefingOpen(true), [setReleaseBriefingOpen]);
  const visitSection = useCallback((tab: PrimaryTabId | 'menu', view: string, label: string, anchor?: string, inventory?: InventoryTarget) => {
    const focusReturn=takeWayfinderOrigin();
    if (tab === 'menu') {
      setPhase('paused');
      if (anchor) seek(anchor);
      return;
    }
    const origin = {
      kind: 'tab' as const, tab: activeTab, subTab: currentView(),
      scrollY: window.scrollY, focusReturn, label: inlineJumpLabel || lifeStageProfile?.tabLabels[activeTab] || PRIMARY_TAB_LABELS[activeTab],
    };
    setNavStack(prev => pushNavFrame(prev, origin));
    setInlineJumpLabel(label);
    handleSwitchTab(tab, {targetSubTab:view, preserveNavStack:true, scrollTargetId:anchor, inventory});
  }, [activeTab, currentView, handleSwitchTab, seek, inlineJumpLabel, lifeStageProfile]);
  const quickJumpDestinations = useDirectory(state, catalog, Boolean(navPrefs.showAllUnlocked),
    handleGalacticHubAction, visitSection, openNotes,navigationReady,()=>!!state&&canUseCurrentNavigation(state,catalog));
  useEffect(() => {
    const key = requestedResume.current;
    if (!key || phase !== 'playing' || !state || !navigationReady || !canUseCurrentNavigation(state,catalog) || !quickJumpDestinations.length) return;
    requestedResume.current = undefined;
    const dest = quickJumpDestinations.find(d => d.id === 'jump-' + key && !d.locked);
    dest?.action();
  }, [phase, state, catalog, navigationReady,canUseCurrentNavigation,quickJumpDestinations]);
  const remember = (id: string, pin=false) => setShortcuts(updateShortcuts(shortcuts, id, pin));
  const visit = (dest: QuickJumpDestination) => {
    if (dest.locked) return;
    remember(dest.id);
    setQuickJumpOpen(false);
    setGalacticHubOpen(false);
    dest.action();
  };
  const primary = (tab: PrimaryTabId) => {
    if (tab === 'self' && !state?.prison) {
      handleSwitchTab(tab, {targetSubTab: 'overview'});
      return;
    }
    const sub = navPrefs.lastSubTabs[tab] ?? 'default';
    handleSwitchTab(tab, {scrollY: tab === activeTab ? 0 : scrollCacheRef.current[tab + ':' + sub] ?? 0});
  };

  const {
    graphicsPrefs,
    currentJob,
    station,
    datapadMode,
    atmosphere,
    activeJobTheme,
    effectiveJobTheme,
    effectiveAtmosphere,
    handleStudyLore,
    handleChangeGraphicsPrefs,
    handleResetGraphicsPrefs,
    themeStyle,
    legacyScore,
  } = useGameTheme();

  const diplomacyMod = useMemo(
    () => (state ? getWarAndDiplomacyEconomyModifiers(state) : { activeTradePacts: 0, activeWars: 0 }),
    [state]
  );

  const navigationSnapshot=useMemo(
    ()=>state&&navigationReady?computeNavigationSnapshot(state,catalog,unreadEventNotice):null,
    [state,catalog,navigationReady,unreadEventNotice]);
  const tabBadges=navigationSnapshot?.badges??null;
  const activeTabBadge=tabBadges?.[activeTab]??null;
  const nextTurnDirective=navigationSnapshot?.directive??null;
  const prioritySuggestions=navigationSnapshot?.suggestions??[];

  const handleJumpToBadgeItem = useCallback(
    (item: TabBadgeItem) => {
      if(!state||!navigationReady||!canUseCurrentNavigation(state,catalog)||!tabBadges?.[item.targetTab]?.items.some(current=>current.text===item.text&&current.targetSubTab===item.targetSubTab&&current.scrollTargetId===item.scrollTargetId&&current.status===item.status))return;
      handleSwitchTab(item.targetTab, {
        targetSubTab: item.targetSubTab,
        scrollTargetId: item.scrollTargetId,
      });
    },
    [handleSwitchTab,state,navigationReady,canUseCurrentNavigation,catalog,tabBadges]
  );

  const handleExecuteTurnDirective = useCallback(
    (directive: TurnDirective) => {
      if(!state||!navigationReady||!canUseCurrentNavigation(state,catalog)||!navigationSnapshot)return;
      const current=currentNavigationDirective(navigationSnapshot,directive);if(!current)return;
      directive=current;
      if (directive.actionKind === 'age_up') {
        handleAgeUp();
      } else if (directive.actionKind === 'medbay') {
        handleMedbayTreat();
      } else if (directive.actionKind === 'open_command') {
        setQuickJumpOpen(true);
      } else if (directive.targetTab) {
        handleSwitchTab(directive.targetTab, {
          targetSubTab: directive.targetSubTab,
          scrollTargetId: directive.scrollTargetId,
        });
      }
    },
    [handleAgeUp,handleMedbayTreat,handleSwitchTab,state,navigationSnapshot,navigationReady,canUseCurrentNavigation,catalog]
  );

  if((phase==='title'||!state)&&saveInventoryStatus!=='ready'){
    return <main className="min-h-[100dvh] bg-[#060A12] grid place-items-center p-6 text-white"><section role={saveInventoryStatus==='loading'?'status':'alert'} aria-live="polite" data-testid="save-inventory-status" data-status={saveInventoryStatus} className="max-w-md space-y-3 text-center"><h1 className="text-xl font-bold">{saveInventoryStatus==='loading'?'Checking saved lives…':'Saved lives unavailable'}</h1><p>{saveInventoryMessage??'Verifying all five possible save slots, including device-only copies. No life will be replaced.'}</p>{saveInventoryStatus==='unavailable'&&<div className="flex flex-wrap gap-2 justify-center"><button type="button" data-testid="save-inventory-retry" className="min-h-[44px] rounded border border-amber-400 px-4" onClick={()=>void retrySaveInventory()}>Retry storage check</button><button type="button" className="min-h-[44px] rounded border border-white/30 px-4" onClick={()=>downloadDynastyBackupArchive()}>Export readable saves</button><p className="text-xs text-[#CBD5E1]">A readable-saves export may be incomplete until the device inventory can be verified.</p></div>}</section></main>;
  }
  if (phase !== 'title' && state && loadedEraId !== state.eraId) {
    return (
      <main className="min-h-[100dvh] bg-[#060A12] text-white grid place-items-center p-6">
        <section className="max-w-md space-y-3 text-center" role="alert" data-testid="era-data-recovery">
          <h1 className="text-xl font-bold">Era data required</h1>
          <p>{eraLoading ? 'Loading the galactic registries…' : catalogError ?? 'The saved era is not ready. Your life will resume when its data is available.'}</p>
          <button type="button" disabled={eraLoading} data-testid="era-data-retry"
            onClick={() => { void ensureEraDataLoaded(state.eraId); }}
            className="min-h-[48px] px-4 rounded border border-amber-500 disabled:opacity-50">Retry</button>
          <button type="button" disabled={eraLoading} onClick={async () => { if(await flushPendingSave()&&setState(null))setPhase('title'); }}
            className="min-h-[48px] ml-2 px-4 rounded border border-white/30">Return to title</button>
        </section>
        {launchChooser}
        {deleteChooser}
      </main>
    );
  }

  if (phase === 'title' || !state || !atmosphere) {
    return (
      <>
        {appUpdater.showBanner && (
          <div className="fixed top-3 left-3 right-3 z-50 mx-auto max-w-2xl">
            <AppUpdateBanner updater={appUpdater} />
          </div>
        )}
        <Suspense
          fallback={
            <div className="min-h-screen bg-[#060A12] flex items-center justify-center text-xs font-mono text-[#94A3B8]">
              Initializing Galactic Datapad...
            </div>
          }
        >
          <TitleScreen
            catalog={catalog}
            savedState={savedState}
            launchChooserOpen={!!launchDraft}
            onStartNew={handleStartNew}
            onContinue={handleContinue}
            onSaveSlotChanged={(next) => { ++launchRequestRef.current; lastLaunchRef.current = null; setLaunchError(null); setSavedState(next); }}
          />
        </Suspense>
        {eraLoading && <div role="status" className="fixed inset-0 z-[110] bg-black/60 grid place-items-center text-white">Loading era data…</div>}
        {(!eraLoading && (catalogError || launchError)) && (
          <div className="fixed bottom-4 left-3 right-3 z-[100] mx-auto max-w-md rounded-lg border border-amber-500 bg-[#10151D] text-white p-4 shadow-xl" role={eraLoading ? 'status' : 'alert'} data-testid="catalog-load-status">
            <p>{eraLoading ? 'Loading era data…' : launchError ?? catalogError}</p>
            {!eraLoading && lastLaunchRef.current && <button type="button" className="min-h-[44px] px-3 mt-2 border border-amber-400 rounded" data-testid="catalog-retry" onClick={() => lastLaunchRef.current?.()}>Try again</button>}
          </div>
        )}
        <OfflineIndicator />
        {launchChooser}
        {deleteChooser}
      </>
    );
  }

  const nextMilestone = currentEra?.galacticMilestones.find((m) => m.year > state.currentYear);
  const hardAnnualBlock=annualAdvancementBlock(state);
  const turnBlocked=!navigationReady||Boolean(hardAnnualBlock&&hardAnnualBlock!=='deceased');
  const dramaticFocusActive = isDramaticFocusActive({
    state,
    pendingEvent,
    hasPendingTransition: Boolean(pendingTransition),
    hasPendingSurpriseBattle: Boolean(pendingSurpriseBattle),
  });

  const datapadModeClass =
    datapadMode === 'galactic'
      ? 'datapad-mode-galactic'
      : datapadMode === 'character_force'
        ? 'datapad-mode-character-force'
        : datapadMode === 'character_underworld'
          ? 'datapad-mode-character-underworld'
          : datapadMode === 'character_career'
            ? 'datapad-mode-character-career'
            : datapadMode === 'character'
              ? 'datapad-mode-character'
              : '';

  const headerBorderClass =
    datapadMode === 'galactic'
      ? 'border-[#C84A4A]/70'
      : datapadMode === 'character_force'
        ? 'border-[#38BDF8]/60'
        : datapadMode === 'character_underworld'
          ? 'border-[#E07A3E]/60'
          : datapadMode === 'character_career'
            ? 'border-[#4EBA87]/60'
            : datapadMode === 'character'
              ? 'border-[#E0A43E]/60'
              : 'border-[#1E2937]';

  const activeAtmosphere = effectiveAtmosphere ?? atmosphere;
  const isJobThemeActive = Boolean(
    effectiveJobTheme &&
      graphicsPrefs.colorScheme === 'auto'
  );

  const stageTabLabels = lifeStageProfile?.tabLabels ?? PRIMARY_TAB_LABELS;
  const visiblePrimaryTabs = lifeStageProfile?.visiblePrimaryTabs;
  const simpleMode = navPrefs.simpleMode ?? true;
  const livery = colorsFor(state.factionId);
  const stationArt = stations[station].art;
  const medicalShortcut = simpleMode && nextTurnDirective?.id === 'medical_alert' &&
    activeTabBadge?.items.length === 1 && activeTabBadge.items[0].scrollTargetId === 'medbay-recovery-panel'
    ? activeTabBadge.items[0] : null;

  const renderChronicleDesk = (mode: 'history' | 'year' | 'adventures' | 'news' | 'codex' | 'succession') => (
    <ChroniclePanel
      mode={mode}
      key={mode}
      interruptWorld={Boolean(pendingSurpriseBattle || activeCinematicTransition || activeMilitaryBattle)}
      state={state}
      catalog={catalog}
      requestedSubTab={chronicleSubTabRequest}
      activeSubTab={mode === 'history' ? navPrefs.lastSubTabs.chronicle as ChronicleSubTabId | undefined : undefined}
      onSubTabChange={handleChronicleSubTabChange}
      onAgeUp={handleAgeUp}
      onFastForward={handleFastForward}
      onResolveOpportunity={handleResolveOpportunity}
      onMedbayTreat={handleMedbayTreat}
      onSelectTab={handleSwitchTab}
      onSelectAction={handleGalacticHubAction}
      onCommitExpansionState={handleCommitExpansionState}
      focusCodexSignal={mode === 'codex' ? focusCodexSignal : 0}
      focusedLoreId={focusedLoreId}
      onOpenLoreInCodex={handleOpenLoreInCodex}
      onOpenLegacyPoster={() => setLegacyPosterOpen(true)}
      onOpenGuideModal={() => setHolocronGuideOpen(true)}
      recentEventSignal={activeEventSignal}
      onTravelPlanet={handleTravelPlanet}
      onStudyLore={handleStudyLore}
      onRunRoutineAndAdvance={handleRunAnnualRoutineAndAdvance}
      onRunSmartYears={handleRunSmartYears}
    />
  );

  return (
    <HubLocation.Provider value={{section: stageTabLabels[activeTab],
      station: isJobThemeActive ? station : undefined, factionId: state.factionId, place: [(catalog.planets.find(p=>p.id === state.currentPlanetId)?.name ?? state.homeworld),currentFaction?.shortName].filter(Boolean).join(' · ')}}>
    <NavigationSnapshotContext.Provider value={navigationSnapshot}>
    <DirectoryContext.Provider value={quickJumpDestinations}>
    <div
      data-testid="datapad-shell"
      data-interface="starbound"
      data-hub={activeTab}
      data-faction={state.factionId}
      data-frame={isJobThemeActive ? livery.frame : 'classic'}
      data-station={isJobThemeActive ? station : 'classic'}
      data-datapad-mode={datapadMode}
      data-dramatic-focus={dramaticFocusActive ? 'turning-point' : 'normal'}
      data-theme-biome={activeAtmosphere.biomeName}
      data-color-scheme={graphicsPrefs.colorScheme}
      data-job-theme={isJobThemeActive && effectiveJobTheme ? effectiveJobTheme.id : 'classic'}
      style={{ ...themeStyle,
        '--sl-base': isJobThemeActive ? 'url("' + new URL(factionArt(state.factionId,state.eraId), document.baseURI).href + '")' : 'none',
        '--fd-scene': isJobThemeActive ? 'url("' + new URL(stationArt, document.baseURI).href + '")' : 'none',
        '--ri-landscape': 'url("' + new URL(landscape(catalog.planets.find(p => p.id === state.currentPlanetId)), document.baseURI).href + '")',
        '--sl-light': designFor(currentEra?.id ?? state.eraId).light,
        '--sl-metal': designFor(currentEra?.id ?? state.eraId).metal,
        '--sl-era': currentEra?.bannerImage ? 'url("' + new URL(currentEra.bannerImage, document.baseURI).href + '")' : 'none',
      } as React.CSSProperties}
      className={`relative min-h-[100dvh] w-full text-[#E6EDF5] overflow-x-clip flex flex-col datapad-shell m-0 rounded-none ${datapadModeClass}`}
    >
      <Suspense fallback={null}>
        <AtmosphereBackdrop
          atmosphere={activeAtmosphere}
          starfieldEnabled={graphicsPrefs.starfieldEnabled}
          vfxQuality={graphicsPrefs.vfxQuality}
        />
      </Suspense>
      <div className="status-bar-shield" aria-hidden="true" />
      <div className="datapad-corner-bracket datapad-corner-tl z-20" aria-hidden="true" />
      <div className="datapad-corner-bracket datapad-corner-tr z-20" aria-hidden="true" />
      <div className="datapad-corner-bracket datapad-corner-bl z-20" aria-hidden="true" />
      <div className="datapad-corner-bracket datapad-corner-br z-20" aria-hidden="true" />
      <div className="datapad-holo-scan" aria-hidden="true">
        <div className="datapad-holo-scan-stage">
          <div className="datapad-holo-scan-beam" />
          <div className="datapad-holo-scan-echo" />
        </div>
      </div>

      {/* Clean Andor Tactical Top Bar (≤52px height, passive telemetry + single Menu trigger on mobile) */}
      <header
        style={
          isJobThemeActive && effectiveJobTheme
            ? { borderTop: '2px solid var(--theme-accent)' }
            : undefined
        }
        className={`sticky top-0 z-30 android-top-bar border-b ${
          isJobThemeActive ? 'border-[var(--theme-accent-border,rgba(217,138,43,0.45))]' : headerBorderClass
        } holo-glass-bar transition-colors`}
      >
        <div className="mx-auto flex h-[52px] w-full max-w-7xl items-center justify-between gap-2 sm:gap-4 px-3 sm:px-6">
          <div className="flex items-center gap-2.5 min-w-0">
            {navStack.length > 0 && inlineJumpLabel ? (
              <button type="button" data-testid="return-from-feature" onClick={handleNavBack}
                aria-label="Back to previous view" className="grid place-items-center w-12 h-12 shrink-0 border border-white/15">
                <ArrowLeft size={19} />
              </button>
            ) : <DatapadEmblem className="w-6 h-6 shrink-0 hidden sm:block" />}
            <div
              className="shrink-0 rounded-md p-[1px]"
              style={{
                background: `linear-gradient(135deg, ${activeAtmosphere.portraitRingColor}CC, rgba(255,255,255,0.12))`,
              }}
            >
              <Suspense fallback={<div className="w-9 h-9 rounded-md bg-[#11151B]" />}>
                <CharacterAvatar
                  id={state.id}
                  name={state.name}
                  gender={state.gender}
                  speciesId={state.speciesId}
                  droidChassis={state.speciesId==='droid'&&state.serviceObligation?.group==='battle_droid'?'battle':undefined}
                  factionId={state.factionId}
                  age={state.age}
                  forceSensitive={state.forceSensitive}
                  forceAlignment={state.forceAlignment}
                  forceLevel={state.forceLevel}
                  currentJobId={state.currentJobId}
                  jobTitle={currentJob?.title}
                  job={currentJob}
                  eraId={state.eraId}
                  currentYear={state.currentYear}
                  wardrobeStyleId={state.deepLife?.equippedWardrobeId}
                  showScarsOnPortrait={state.deepLife?.showScarsOnPortrait}
                  alive={state.alive}
                  incarcerated={Boolean(state.prison)}
                  criminalRecord={state.criminalRecord}
                  galacticHeat={state.galactic_heat}
                  crimeNotoriety={state.crimeNotoriety}
                  rankTier={currentJob?.rankTier ?? state.highestRankTier ?? 1}
                  highestRankTier={Math.max(state.highestRankTier ?? 1, currentJob?.rankTier ?? 1)}
                  unlockedMilestoneCount={state.unlockedMilestoneIds.length}
                  unlockedRibbonCount={(state.unlockedRibbonIds ?? []).length}
                  hasActiveInjury={Boolean(state.activeInjury)}
                  battleScarsCount={(state.storyEngine?.scars ?? []).length}
                  cyberneticCount={state.loadout?.equippedBySlot?.cyber_implant ? 1 : 0}
                  beskarPlateHex={state.beskarArmorForge?.plateHex ?? null}
                  beskarAccentHex={state.beskarArmorForge?.accentHex ?? null}
                  size="sm"
                  className="border-0"
                  dataTestId="header-character-avatar"
                />
              </Suspense>
            </div>
            <div className="min-w-0 flex flex-col">
              <div className="flex items-baseline gap-2 min-w-0">
                <span className="font-display text-base sm:text-lg font-bold tracking-wide text-[#ECEFF4] truncate leading-tight">
                  {state.name}
                </span>
                <span className="font-mono-tabular text-[11px] text-[#96A3B3] whitespace-nowrap shrink-0">
                  Age {state.age}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0 min-w-0">
              <span className="font-mono-tabular text-[10px] text-[#96A3B3] truncate leading-tight min-w-0 max-w-full">
                <span className="hidden min-[370px]:inline text-[var(--theme-accent,#D98A2B)] font-semibold">
                  {formatGalacticYear(state.currentYear)}{' · '}
                </span>
                {state.credits.toLocaleString()} cr
                <span className="hidden sm:inline"> · {currentEra?.name}</span>
                {isJobThemeActive && effectiveJobTheme && (
                  <span
                    data-testid="header-job-theme-tag"
                    className="hidden md:inline font-semibold"
                    style={{ color: 'var(--theme-accent)' }}
                  >
                    {' · '}
                    {effectiveJobTheme.terminalHeader}
                  </span>
                )}
              </span>
              {phase!=='paused'&&<PlayingSaveBadge status={playingSaveStatus} ownerId={state.id}/>}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <div className="hidden lg:flex items-center gap-2">
              <MusicPlayerControl variant="compact" />
              <PWAInstallButton compact updater={appUpdater} />
              <button
                type="button"
                onClick={handleToggleMute}
                aria-label={muted ? 'Unmute audio' : 'Mute audio'}
                className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-md border border-white/[0.12] bg-[#11151B] text-[#96A3B3] hover:text-white"
              >
                {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
              </button>
              <button
                type="button"
                data-testid="open-quick-jump-btn"
                onClick={() => {
                  playDatapadTone('nav');
                  setQuickJumpOpen(true);
                }}
                aria-label="Find a feature"
                className="min-h-[44px] min-w-[44px] px-3 inline-flex items-center justify-center gap-1.5 rounded-md border border-[var(--theme-border,rgba(255,255,255,0.14))] bg-[var(--theme-surface,#11151B)] text-[#ECEFF4] hover:border-[var(--theme-accent,#D98A2B)] text-xs font-semibold whitespace-nowrap shrink-0"
              >
                <Search className="w-3.5 h-3.5 text-[var(--theme-accent,#D98A2B)] shrink-0" aria-hidden="true" />
                <span>Find features</span>
              </button>
            </div>

            <button
              type="button"
              data-testid="mobile-command-sheet-btn"
              onClick={() => {
                playDatapadTone('nav');
                setQuickJumpOpen(true);
              }}
              aria-label="Find a feature"
              className="lg:hidden min-h-[48px] min-w-[48px] px-2.5 inline-flex items-center justify-center gap-1 rounded-md border border-[var(--theme-border,rgba(255,255,255,0.14))] bg-[var(--theme-surface,#11151B)] text-[#ECEFF4] hover:border-[var(--theme-accent,#D98A2B)] text-xs font-semibold whitespace-nowrap shrink-0"
            >
              <Search className="w-4 h-4 text-[var(--theme-accent,#D98A2B)] shrink-0" aria-hidden="true" />
              <span>Find</span>
            </button>

            <button
              type="button"
              data-testid="open-system-menu-btn"
              onClick={() => {
                playDatapadTone('nav');
                setPhase('paused');
              }}
              aria-label="Open game menu"
              className="min-h-[48px] min-w-[48px] px-3 inline-flex items-center justify-center gap-1.5 rounded-md border border-[var(--theme-border,rgba(255,255,255,0.14))] bg-[var(--theme-surface,#11151B)] text-[#ECEFF4] hover:border-[var(--theme-accent,#D98A2B)] text-xs font-semibold whitespace-nowrap shrink-0"
            >
              <Menu className="w-4 h-4 text-[var(--theme-accent,#D98A2B)] shrink-0" aria-hidden="true" />
              <span>Menu</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Responsive Tactical Grid (Full-Viewport Touch & Pointer Horizontal Tab Swipe) */}
      <SwipeWorkspace activeTab={activeTab} stageTabLabels={stageTabLabels}
        visibleTabs={visiblePrimaryTabs}
        disabled={Boolean(navPrefs.disableTabSwipe)} handleSwitchTab={handleSwitchTab}>
        <AppUpdateBanner updater={appUpdater} className="mb-3" />
        {catalogError && <div className="mb-3 rounded-lg border border-amber-500 bg-amber-950/50 p-3 text-amber-100" role="alert" data-testid="catalog-load-status">{catalogError} Try the action again.</div>}
        {eraLoading && <div role="status" className="fixed inset-0 z-[120] bg-black/60 grid place-items-center text-white">Loading era data…</div>}

        {storageWarning && (
          <div
            role="alert"
            data-testid="storage-warning-banner"
            className="mb-3 rounded-lg border border-amber-500/45 bg-amber-950/35 px-3 py-2.5 flex flex-wrap items-center justify-between gap-2"
          >
            <div className="min-w-0 flex-1">
              <p className="text-[11px] font-mono-tabular font-bold uppercase tracking-wider text-amber-300">
                Save storage notice
              </p>
              <p className="text-xs text-amber-100/90 mt-0.5">{storageWarning}</p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  const ok = downloadDynastyBackupArchive();
                  if (ok) showFeedback('Dynasty JSON archive exported.');
                }}
                className="min-h-[48px] px-3 rounded-md border border-amber-400/50 bg-amber-500/20 text-xs font-mono-tabular font-semibold text-amber-200 hover:bg-amber-500/30"
              >
                Export saved dynasty
              </button>
              <button type="button" data-testid="export-current-life-recovery" onClick={async()=>{
                const current=latestStateRef.current;
                if(!current){showFeedback('No current life to export.');return;}
                const json=exportCharacterSaveJson(current);
                try{const result=await downloadTextFile('galactic-chronicle-recovery.json',json,'application/json;charset=utf-8');if(result.success){showFeedback('Current life recovery JSON exported.');return;}}catch{/* raw fallback */}
                setRecoveryJson(json);
              }} className="min-h-[48px] px-3 rounded-md border border-amber-400/50 text-xs text-amber-100">Export current life (including unsaved changes)</button>
              <button
                type="button"
                aria-label="Dismiss storage notice"
                onClick={() => setStorageWarning(null)}
                className="min-h-[48px] px-3 rounded-md border border-white/15 bg-black/30 text-xs font-mono-tabular text-[#CBD5E1] hover:text-white"
              >
                Dismiss
              </button>
            </div>
          </div>
        )}

        <div className="sb-cockpit hc-workspace" data-testid="holocommand-workspace">
          <div
            className={`sb-navigation transition-opacity duration-300 ${
              dramaticFocusActive ? 'opacity-10 pointer-events-none select-none' : ''
            }`}
            aria-hidden={dramaticFocusActive || undefined}
          >
            <div className="hc-rail-heading" aria-hidden="true">Datapad <span>Navigation</span></div>
            <DesktopNavigation activeTab={activeTab} stageTabLabels={stageTabLabels}
              visibleTabs={visiblePrimaryTabs}
              tabBadges={tabBadges} primary={primary} shortcuts={shortcuts}
              quickJumpDestinations={quickJumpDestinations} setQuickJumpOpen={setQuickJumpOpen} visit={visit} />

          </div>
          {/* Desktop status column */}
          {desktop && <aside
            className={`sb-vitals hidden lg:block transition-opacity duration-300 ${
              dramaticFocusActive ? 'opacity-10 pointer-events-none select-none' : ''
            }`}
            aria-hidden={dramaticFocusActive || undefined}
          >
            <Suspense fallback={<div className="rounded-lg border border-white/[0.1] bg-[#11151B] p-4 text-xs font-mono-tabular text-[#96A3B3]">Loading vitals...</div>}>
              <VitalsSidebar
                state={state}
                catalog={catalog}
                onAgeUp={handleAgeUp}
                onFastForward={handleFastForward}
                onMedbayTreat={handleMedbayTreat}
                onTakeOvertime={handleTakeOvertime}
                onOpenSuccessionPreview={() => dispatchModal({ type: 'open', modal: 'successionPreview' })}
                showDesktopAgeButton
                recentEventSignal={activeEventSignal}
              />
            </Suspense>
            {/* Wide Desktop Right Context Rail */}
          {wide && (
            <AppRightRail
              state={state}
              catalog={catalog}
              currentEra={currentEra}
              currentFaction={currentFaction}
              activeAtmosphere={activeAtmosphere}
              lightbox={lightbox}
              nextMilestone={nextMilestone}
              legacyScore={legacyScore}
              diplomacyMod={diplomacyMod}
              openRightEra={openRightEra}
              toggleRightEra={toggleRightEra}
              openRightLegacy={openRightLegacy}
              toggleRightLegacy={toggleRightLegacy}
              openRightLore={openRightLore}
              toggleRightLore={toggleRightLore}
              topLoreDispatch={topLoreDispatch}
              relevantLoreDispatches={relevantLoreDispatches}
              activeDispatchIndex={activeDispatchIndex}
              onOpenLoreInCodex={handleOpenLoreInCodex}
              onNextDispatch={() =>
                setDispatchIndex((n) => (n + 1) % relevantLoreDispatches.length)
              }
            />
          )}
          </aside>}

          {/* Center Primary Workspace */}
          <div className="sb-content datapad-stack min-w-0">
            {/* Mobile Compact Collapsible Vitals Ribbon */}
            {!desktop && <Suspense fallback={null}>
              <TacticalVitalsRibbon
                state={state}
                catalog={catalog}
                showAllUnlocked={Boolean(navPrefs.showAllUnlocked)}
                onAgeUp={handleAgeUp}
                onFastForward={handleFastForward}
                onMedbayTreat={handleMedbayTreat}
                onTakeOvertime={handleTakeOvertime}
                onOpenSuccessionPreview={() => dispatchModal({ type: 'open', modal: 'successionPreview' })}
                recentEventSignal={activeEventSignal}
              />
            </Suspense>}

            <header className="hc-section-heading" data-testid="current-section">
              <div>
                <span className="hc-eyebrow">{formatGalacticYear(state.currentYear)} · Age {state.age}</span>
                {routeStatus&&<p role="status" data-testid="wayfinder-route-status" className="text-xs text-[#A4B6C7]">{routeStatus.status==='loading'?'Opening requested section…':'The requested section did not appear. Use Find to try again.'}</p>}
                <h1>{stageTabLabels[activeTab]}</h1>
                <p>{({self: 'People, decisions and everyday life', path: 'Your calling, duties and progression', galaxy: 'Worlds, factions and events', assets: 'Credits, possessions and investments', chronicle: 'Read, create and export your life story'})[activeTab]}</p>
              </div>
              <div className="fold-section-actions">
                <button type="button" className="fold-sections-jump" data-testid="jump-local-sections"
                  aria-label={`Jump to ${stageTabLabels[activeTab]} sections`}
                  onClick={() => {
                    // Jump to the real local menu, opening its existing collapsed
                    // section if necessary. No new navigation state or game action.
                    const ids = activeTab === 'path' ? ['career-menu','path-subtab-grid','path-hub-panel']
                      : activeTab === 'galaxy' ? ['factions-subtab-grid']
                      : activeTab === 'chronicle' ? ['story-subtab-segmented-bar']
                      : activeTab === 'assets' && state.prison ? ['assets-detained']
                      : ['life-subtab-grid','life-hub'];
                    playDatapadTone('nav');
                    const local = ids.map(id => document.querySelector<HTMLElement>(`[data-testid="${id}"]`)).find(Boolean);
                    if (local) focusPanel(local);
                    else seek(ids[ids.length - 1],{tab:activeTab,view:currentView()});
                  }}>
                  Sections <ChevronDown size={16} aria-hidden="true" />
                </button>
                <span aria-hidden="true" className="hc-section-indicator">{String(['self','path','galaxy','assets','chronicle'].indexOf(activeTab) + 1).padStart(2,'0')} / 05</span>
              </div>
            </header>
            <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-2 items-start">
              <MenuDirectory key={activeTab} tab={activeTab} label={stageTabLabels[activeTab]} destinations={quickJumpDestinations} visit={visit}/>

              {/* Keep a direct route to the current decision above secondary notices. */}
              {activeTab === 'self' && state.alive && !state.prison && state.sandboxRules?.challenge == null && <button type="button" className="sb-decision whitespace-nowrap" data-testid="read-year"
                onClick={() => {
                  const year = document.getElementById('current-year');
                  if (year) {
                    year.focus({preventScroll: true});
                    year.scrollIntoView({block: 'start'});
                  } else {
                    handleSwitchTab('self', {targetSubTab: 'overview', scrollTargetId: 'current-year'});
                  }
                }}>
                <BookOpen size={17} aria-hidden />
                <span className="hidden sm:inline !ml-0 !font-semibold !normal-case !tracking-normal !text-inherit">Read this year</span>
                <span className="sm:hidden !ml-0 !font-semibold !normal-case !tracking-normal !text-inherit">Year</span>
                <span>Age {state.age}</span>
              </button>}
            </div>
            {!dramaticFocusActive && nextTurnDirective && (activeTab === 'self' || activeTab === 'path' || nextTurnDirective.tone === 'red') && (
              <NextStepBar
                directive={nextTurnDirective}
                suggestions={prioritySuggestions}
                simpleMode={simpleMode}
                age={state.age}
                actionsRemaining={state.actionsRemaining}
                unlimitedActions={Boolean(state.sandboxRules?.unlimitedActions)}
                disabled={turnBlocked}
                compact={simpleMode}
                medicalShortcut={medicalShortcut ? () => handleJumpToBadgeItem(medicalShortcut) : undefined}
                onExecute={handleExecuteTurnDirective}
                onToggleSimpleMode={handleToggleSimpleMode}
              />
            )}
            {!dramaticFocusActive && isJobThemeActive && activeTab !== 'chronicle' && (
              <Suspense fallback={null}>
                <FlightDeck
                  state={state} station={station} faction={currentFaction?.shortName ?? currentFaction?.name ?? 'Independent'}
                  tab={activeTab} desktop={desktop} destinations={quickJumpDestinations} visit={visit}
                  classic={() => handleChangeGraphicsPrefs({ jobThemeEnabled: false })}
                />
              </Suspense>
            )}


            {/* Cross-tab / Hub Return Breadcrumb */}
            {navStack.length > 0 && inlineJumpLabel && (
              <ModalBreadcrumbBar
                testId="inline-return-breadcrumb"
                trail={buildBreadcrumbTrail(navStack, inlineJumpLabel)}
                canGoBack
                onBack={handleNavBack}
                className="rounded-xl border border-[#223144]"
              />
            )}

            {/* Incarceration Alert Strip */}
            {state.prison && activeTab !== 'self' && (
              <button
                type="button"
                onClick={() => handleSwitchTab('self', { targetSubTab: 'cell', scrollTargetId: 'life-prison' })}
                className="w-full text-left rounded-lg border border-[#DC4C4C]/60 bg-[#231215] px-4 py-3 flex items-center justify-between gap-3 text-xs sm:text-sm text-[#F5A3A3]"
              >
                <span className="inline-flex items-center gap-2 font-semibold">
                  <ShieldAlert className="w-4 h-4 text-[#DC4C4C] shrink-0" />
                  Incarcerated at {state.prison.facilityName} ({state.prison.yearsRemaining} yr left)
                </span>
                <span className="font-mono-tabular text-xs underline shrink-0">Open Cell</span>
              </button>
            )}

            {/* Structured Galactic Event / Character Event Signal Banner */}
            {!dramaticFocusActive && activeEventSignal && (
              <EventSignalBanner
                signal={activeEventSignal}
                onDismiss={() => setActiveEventSignal(null)}
                onOpenLore={handleOpenLoreInCodex}
              />
            )}

            {/* Transient Action Feedback Strip */}
            {feedback && (
              <div
                key={feedback}
                role="status"
                aria-live="polite"
                className="feedback-burst-enter rounded-lg border border-[#D98A2B]/45 bg-[#14171D] px-4 py-2.5 text-xs sm:text-sm text-[#F4D18C]"
              >
                {feedback}
              </div>
            )}

            {/* Active Tab Badge Summary Line (clickable jump to referenced feature) */}
            {!dramaticFocusActive && !medicalShortcut && activeTabBadge && activeTabBadge.count > 0 && activeTabBadge.items.length > 0 && (
              activeTabBadge.items.length === 1 ? (
                <button
                  type="button"
                  data-testid="active-tab-badge-summary"
                  data-alert={activeTabBadge.alert ? 'true' : 'false'}
                  onClick={() => handleJumpToBadgeItem(activeTabBadge.items[0])}
                  className={`w-full text-left rounded-lg border px-3.5 py-2.5 min-h-[44px] flex items-center justify-between gap-2.5 text-xs leading-snug transition-colors cursor-pointer group ${
                    activeTabBadge.alert
                      ? 'border-[#F87171]/55 bg-[#261215] text-[#FEE2E2] hover:bg-[#31161A] hover:border-[#FCA5A5]'
                      : 'border-[#F5B942]/50 bg-[#1D160B] text-[#FEF3C7] hover:bg-[#271E0F] hover:border-[#FCD34D]'
                  }`}
                >
                  <span className="flex flex-wrap items-center gap-x-2.5 gap-y-1 min-w-0">
                    <span
                      className={`font-mono-tabular text-[11px] font-extrabold px-1.5 py-0.5 rounded border leading-none shrink-0 ${
                        activeTabBadge.alert
                          ? 'bg-[#7F1D1D] text-[#FEE2E2] border-[#F87171]'
                          : 'bg-[#3F290E] text-[#FEF3C7] border-[#F5B942]'
                      }`}
                    >
                      {activeTabBadge.alert ? 'Alert' : 'Ready'} ·{' '}
                      {activeTabBadge.count > 9 ? '9+' : activeTabBadge.count}
                    </span>
                    <span className="font-semibold text-[#F8FAFC]">{stageTabLabels[activeTab]}:</span>
                    <span
                      data-testid="badge-summary-item-0"
                      className={`underline-offset-2 group-hover:underline ${
                        activeTabBadge.alert ? 'text-[#FECACA]' : 'text-[#FDE68A]'
                      }`}
                    >
                      {activeTabBadge.items[0].text}
                    </span>
                  </span>
                  <span
                    className={`inline-flex items-center gap-0.5 font-mono-tabular text-[11px] font-semibold shrink-0 ${
                      activeTabBadge.alert ? 'text-[#FCA5A5]' : 'text-[#FCD34D]'
                    }`}
                  >
                    <span>Open</span>
                    <ChevronRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
                  </span>
                </button>
              ) : (
                <div
                  data-testid="active-tab-badge-summary"
                  data-alert={activeTabBadge.alert ? 'true' : 'false'}
                  role="region"
                  aria-label={`${stageTabLabels[activeTab]} notifications`}
                  className={`rounded-lg border px-3.5 py-2 flex flex-wrap items-center gap-x-2 gap-y-1.5 text-xs leading-snug ${
                    activeTabBadge.alert
                      ? 'border-[#F87171]/50 bg-[#261215] text-[#FEE2E2]'
                      : 'border-[#F5B942]/45 bg-[#1D160B] text-[#FEF3C7]'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => handleJumpToBadgeItem(activeTabBadge.items[0])}
                    className="inline-flex items-center gap-2 shrink-0 hover:opacity-90 cursor-pointer"
                  >
                    <span
                      className={`font-mono-tabular text-[11px] font-extrabold px-1.5 py-0.5 rounded border leading-none shrink-0 ${
                        activeTabBadge.alert
                          ? 'bg-[#7F1D1D] text-[#FEE2E2] border-[#F87171]'
                          : 'bg-[#3F290E] text-[#FEF3C7] border-[#F5B942]'
                      }`}
                    >
                      {activeTabBadge.alert ? 'Alert' : 'Ready'} ·{' '}
                      {activeTabBadge.count > 9 ? '9+' : activeTabBadge.count}
                    </span>
                    <span className="font-semibold text-[#F8FAFC]">{stageTabLabels[activeTab]}:</span>
                  </button>
                  <div className="flex flex-wrap items-center gap-x-1.5 gap-y-1 min-w-0">
                    {activeTabBadge.items.map((item, idx) => (
                      <React.Fragment key={`${item.text}-${idx}`}>
                        {idx > 0 && (
                          <span className="opacity-45 select-none" aria-hidden="true">·</span>
                        )}
                        <button
                          type="button"
                          data-testid={`badge-summary-item-${idx}`}
                          onClick={() => handleJumpToBadgeItem(item)}
                          className={`inline-flex items-center gap-0.5 rounded px-1.5 py-0.5 -mx-0.5 transition-colors cursor-pointer underline decoration-dotted underline-offset-2 hover:decoration-solid ${
                            item.urgent || activeTabBadge.alert
                              ? 'text-[#FECACA] hover:bg-[#7F1D1D]/55 hover:text-white'
                              : 'text-[#FDE68A] hover:bg-[#3F290E]/70 hover:text-white'
                          }`}
                        >
                          <span>{item.text}</span>
                          <ChevronRight className="w-3 h-3 shrink-0 opacity-80" aria-hidden="true" />
                        </button>
                      </React.Fragment>
                    ))}
                  </div>
                </div>
              )
            )}

            {/* Active section */}
            <Suspense
              fallback={
                <div className="rounded-lg border border-white/[0.1] bg-[#11151B] p-6 text-xs font-mono-tabular text-[#96A3B3]">
                  Loading tactical module...
                </div>
              }
            >
              {activeTab === 'chronicle' && (
                renderChronicleDesk('history')
              )}
              {activeTab === 'assets' && state.prison && (
                <section className="p-4 text-sm" data-testid="assets-detained">
                  <strong>{state.credits.toLocaleString()} cr · {state.ownedStarshipIds.length} ships</strong>
                  <p>Asset management resumes after release.</p>
                </section>
              )}
              {(activeTab === 'self' || (activeTab === 'assets' && !state.prison)) && (
                <LifePanel
                  key={activeTab}
                  assets={activeTab === 'assets'}
                  yearDesk={renderChronicleDesk('year')}
                  adventuresDesk={renderChronicleDesk('adventures')}
                  successionDesk={renderChronicleDesk('succession')}
                  newsDesk={renderChronicleDesk('news')}
                  codexDesk={renderChronicleDesk('codex')}

                  state={state}
                  catalog={catalog}
                  simpleMode={simpleMode}
                  showAllUnlocked={Boolean(navPrefs.showAllUnlocked)}
                  onToggleShowAllUnlocked={handleToggleShowAllUnlocked}
                  onBrowseItems={(category, name) => visitSection('self', 'shop', name, 'life-shop', {category})}
                  requestedSubTab={lifeSubTabRequest}
                  activeSubTab={navPrefs.lastSubTabs[activeTab] as LifeSubTabId | undefined}
                  visibleSubTabs={
                    getLifeStageProfile(state, Boolean(navPrefs.showAllUnlocked)).visibleSelfSubTabs
                  }
                  onSubTabChange={activeTab === 'assets' ? handleAssetsSubTabChange : handleLifeSubTabChange}
                  onOpenGalaxyMap={() => {
                    const frame: NavFrame = {
                      kind: 'tab',
                      tab: activeTab,
                      subTab: navPrefs.lastSubTabs[activeTab],
                      scrollY: typeof window !== 'undefined' ? window.scrollY : 0,
                      label: PRIMARY_TAB_LABELS[activeTab],
                    };
                    setNavStack((prev) => pushNavFrame(prev, frame));
                    setInlineJumpLabel('Galaxy Holomap');
                    handleSwitchTab('galaxy', { preserveNavStack: true, targetSubTab: 'holomap' });
                  }}
                  onOpenCompanyHQ={() => {
                    const frame: NavFrame = {
                      kind: 'tab',
                      tab: activeTab,
                      subTab: navPrefs.lastSubTabs[activeTab],
                      scrollY: typeof window !== 'undefined' ? window.scrollY : 0,
                      label: PRIMARY_TAB_LABELS[activeTab],
                    };
                    setNavStack((prev) => pushNavFrame(prev, frame));
                    setInlineJumpLabel('Company HQ');
                    handleSwitchTab('path', { preserveNavStack: true, targetSubTab: 'company' });
                  }}
                  recentPlanetIds={navPrefs.recentPlanetIds}
                  bookmarkedPlanetIds={navPrefs.bookmarkedPlanetIds}
                  onToggleBookmarkPlanet={handleToggleBookmarkPlanet}
                  onMedbayTreat={handleMedbayTreat}
                  onPerformActivity={handlePerformActivity}
                  onBondRelationship={handleBondRelationship}
                  onCourtCompanion={handleCourtCompanion}
                  onHaveChild={handleHaveChild}
                  onAdoptFoundling={handleAdoptFoundling}
                  onContinueAsChild={handleContinueAsChild}
                  onPurchaseAsset={handlePurchaseAsset}
                  onTravelPlanet={handleTravelPlanet}
                  onPurchaseStarship={handlePurchaseStarship}
                  onTrainForcePower={handleTrainForcePower}
                  onLaunchFunMinigame={handleLaunchFunMinigame}
                  onCommitCrimeQuick={handleCommitCrimeQuick}
                  onLaunchCrimeMinigame={handleLaunchCrimeMinigame}
                  onServePrisonLabor={handleServePrisonLabor}
                  onAttemptEscape={handleAttemptEscape}
                  onLaunchEscapeSlice={handleLaunchEscapeSlice}
                  onSelectAction={handleGalacticHubAction}
                  onCommitExpansionState={handleCommitExpansionState}
                  onOpenSuccessionPreview={() => dispatchModal({ type: 'open', modal: 'successionPreview' })}
                  onRunRoutineAndAdvance={handleRunAnnualRoutineAndAdvance}
                  onAgeUp={handleAgeUp}
                  onSwitchPrimaryTab={(tab, subTab) =>
                    handleSwitchTab(tab, subTab ? { targetSubTab: subTab } : undefined)
                  }
                />
              )}
              {activeTab === 'path' && (
                <PathHubPanel
                  state={state}
                  catalog={catalog}
                  simpleMode={simpleMode}
                  showAllUnlocked={Boolean(navPrefs.showAllUnlocked)}
                  onToggleShowAllUnlocked={handleToggleShowAllUnlocked}
                  requestedMode={pathModeRequest}
                  careerSubTabRequest={careerSubTabRequest}
                  activitiesSubTabRequest={activitiesSubTabRequest}
                  activePathTile={navPrefs.lastSubTabs.path}
                  lastCareerSubTab={lastCareerSubTab}
                  lastActivitiesSubTab={lastActivitiesSubTab}
                  onCareerSubTabChange={(sub) => {
                    setLastCareerSubTab(sub);
                    handleSubTabChange('path', sub);
                  }}
                  onActivitiesSubTabChange={(sub) => {
                    setLastActivitiesSubTab(sub);
                    handleSubTabChange('path', sub);
                  }}
                  jobsLoading={eraLoading}
                  onApplyJob={handleApplyJob}
                  onPromote={handlePromote}
                  onResign={handleResign}
                  onRetire={handleRetire}
                  onEndRetirement={handleEndRetirement}
                  onLaunchJobMinigame={handleLaunchJobMinigame}
                  onExecuteJobOperation={handleExecuteJobOperation}
                  onPoliticalAction={handlePoliticalAction}
                  onExecuteDirective={handleExecuteDirective}
                  onTravelPlanet={handleTravelPlanet}
                  onOpenVenues={handleOpenVenues}
                  onLaunchMilitaryDeployment={handleLaunchMilitaryDeployment}
                  onPerformGalacticActivity={handlePerformGalacticActivity}
                  onOpenTravel={handleOpenTravel}
                  onSelectAction={handleGalacticHubAction}
                  onCommitExpansionState={handleCommitExpansionState}
                  onDeclareCandidacy={handleDeclareCandidacy}
                  onCampaignAction={handleCampaignAction}
                  onWithdrawCampaign={handleWithdrawCampaign}
                  onCallElectionVote={handleCallElectionVote}
                  rallyCelebration={rallyCelebration}
                  onFastForwardYears={handleFastForward}
                />
              )}
              {activeTab === 'galaxy' && (
                <FactionsPanel
                  newsDesk={renderChronicleDesk('news')}
                  codexDesk={renderChronicleDesk('codex')}
                  state={state}
                  catalog={catalog}
                  simpleMode={simpleMode}
                  showAllUnlocked={Boolean(navPrefs.showAllUnlocked)}
                  onToggleShowAllUnlocked={handleToggleShowAllUnlocked}
                  requestedSubTab={factionsSubTabRequest}
                  activeSubTab={navPrefs.lastSubTabs.galaxy as FactionsSubTabId | undefined}
                  visibleSubTabs={
                    state.age <= 12 && !navPrefs.showAllUnlocked
                      ? ['galaxy_sieges', 'senate_factions']
                      : ['galaxy_sieges', 'senate_factions', 'timeline']
                  }
                  onSubTabChange={handleFactionsSubTabChange}
                  onDefect={handleDefect}
                  onTravelPlanet={handleTravelPlanet}
                  onCommitState={handleCommitExpansionState}
                  onSelectAction={handleGalacticHubAction}
                  onLaunchHyperlaneConvoy={handleLaunchHyperlaneConvoy}
                  onLaunchFrontLineOp={handleLaunchFrontLineOp}
                  onLaunchPlanetaryConquest={handleLaunchPlanetaryConquestFromMap}
                  onOpenRunForOffice={() =>
                    handleSwitchTab('path', {
                      preserveNavStack: true,
                      targetSubTab: 'duty',
                      scrollTargetId: 'career-elections',
                    })
                  }
                />
              )}
            </Suspense>
          </div>

        </div>
      </SwipeWorkspace>

      <Suspense fallback={null}>
        {Array.isArray(review) && <YearPreview state={state} catalog={catalog} commit={handleCommitExpansionState} items={review} choose={id=>{
          setReview(undefined);
          if(id==='advance') return advanceOneYear();
          if(id==='cancel') return commitState({...state,dock:{...state.dock,dismissed:state.currentYear}});
          if(id==='promotion') return handleSwitchTab('path',{targetSubTab:'duty',scrollTargetId:'career-assignment-section'});
          setReview(id);
        }}/>}
        {review==='mail' && <Letters state={state} commit={handleCommitExpansionState} reminder={skip=>{
          setReview(undefined);
          if(skip) advanceOneYear();
        }}/>}
        {(review==='rest'||review==='port'||review==='inquiry') && <Ledger
          initial={review==='inquiry'?'Inquiry':review==='port'?'Dockside':'Rest'}
          s={state} commit={handleCommitExpansionState} close={()=>setReview(undefined)}/>}
      </Suspense>

      <MobileBottomDock
        activeTab={activeTab}
        visibleTabs={visiblePrimaryTabs}
        unreadEventNotice={unreadEventNotice}
        stageTabLabels={stageTabLabels}
        tabBadges={tabBadges}
        alive={state.alive}
        turnBlocked={turnBlocked}
        age={state.age}
        actionsRemaining={state.sandboxRules?.unlimitedActions ? null : state.actionsRemaining}
        onSelectTab={primary}
        onAgeUp={handleAgeUp}
      />

      {/* Dedicated Visually-Hidden Screen Reader Live Region for Turn & Combat Announcements */}
      <div
        role="status"
        aria-live="polite"
        aria-atomic="true"
        data-testid="live-announcer"
        className="sr-only"
      >
        {liveAnnouncement}
      </div>

      <Suspense fallback={null}>
        {pendingServiceExit && <ServiceExitDialog quote={pendingServiceExit.quote} destination={pendingServiceExit.destination} onConfirm={confirmServiceExit} onCancel={dismissServiceExit}/>}
        {pendingBusinessExit && <BusinessExitDialog quote={pendingBusinessExit.quote} destination={pendingBusinessExit.destination}
          onConfirm={confirmBusinessExit} onCancel={dismissBusinessExit}/>}
      </Suspense>
      {/* Modal & Overlay Coordinator */}
      <AppModalHost
        pendingTransition={pendingTransition}
        pendingCareerMilestone={pendingCareerMilestone}
        pendingEvent={pendingEvent}
        transitionTargetJobs={transitionTargetJobs}
        transitionResolving={transitionResolving}
        handleResolveTransition={handleResolveTransition}
        handleResolveCareerMilestone={handleResolveCareerMilestone}
        handleResolveEvent={handleResolveEvent}
        handleResolveBlueOption={handleResolveBlueOption}
        handlePromote={handlePromote}
        handleDismissPromotionOffer={handleDismissPromotionOffer}
        handleDismissElectionResolution={handleDismissElectionResolution}
        activeMinigame={activeMinigame}
        setActiveMinigame={setActiveMinigame}
        handleCompleteMinigame={handleCompleteMinigame}
        activeMilitaryBattle={activeMilitaryBattle}
        setActiveMilitaryBattle={setActiveMilitaryBattle}
        activeSurpriseFleetAmbush={activeSurpriseFleetAmbush}
        setActiveSurpriseFleetAmbush={setActiveSurpriseFleetAmbush}
        activeConquestBattle={activeConquestBattle}
        setActiveConquestBattle={setActiveConquestBattle}
        handleFinishMilitaryBattle={handleFinishMilitaryBattle}
        handleSquadBattleReport={handleSquadBattleReport}
        handleConquestOutcome={handleConquestOutcome}
        handleProceedToConquestGround={handleProceedToConquestGround}
        pendingSurpriseBattle={pendingSurpriseBattle}
        handleDeclineSurpriseBattle={handleDeclineSurpriseBattle}
        handleAcceptSurpriseBattle={handleAcceptSurpriseBattle}
        shortcuts={shortcuts}
        remember={remember}
        visit={visit}
        quickJumpDestinations={quickJumpDestinations}
        showAllUnlocked={Boolean(navPrefs.showAllUnlocked)}
        returnToLifeAfterAgeUp={Boolean(navPrefs.returnToLifeAfterAgeUp)}
        handleToggleReturnToLife={handleToggleReturnToLife}
        disableTabSwipe={Boolean(navPrefs.disableTabSwipe)}
        handleToggleShowAllUnlocked={handleToggleShowAllUnlocked}
        handleToggleDisableTabSwipe={handleToggleDisableTabSwipe}
        handleSwitchTab={handleSwitchTab}
        handleExpansionCommit={handleExpansionCommit}
        handleTravelPlanet={handleTravelPlanet}
        handleStartDynastyHeir={handleStartDynastyHeir}
        handleLaunchConquestBattle={handleLaunchConquestBattle}
        legacyOrderInitialTab={legacyOrderInitialTab}
        setLegacyOrderInitialTab={setLegacyOrderInitialTab}
        convoyOpsModal={convoyOpsModal}
        dynastyModal={dynastyModal}
        setDynastyModal={setDynastyModal}
        conquestModal={conquestModal}
        forceMandoModal={forceMandoModal}
        renderModalBreadcrumb={renderModalBreadcrumb}
        closeAllNavigationModals={closeAllNavigationModals}
        reduceMotion={reduceMotion}
        muted={muted}
        graphicsPrefs={graphicsPrefs}
        activeJobThemeLabel={activeJobTheme.label}
        appUpdater={appUpdater}
        handleChangeGraphicsPrefs={handleChangeGraphicsPrefs}
        handleResetGraphicsPrefs={handleResetGraphicsPrefs}
        handleToggleMute={handleToggleMute}
        handleToggleReduceMotion={handleToggleReduceMotion}
        handleContinue={handleContinue}
        handleResetSave={handleResetSave}
        handleContinueAsChild={handleContinueAsChild}
        handleReplayEra={handleReplayEra}
      />

      {/* Offline Mode Banner */}
      <OfflineIndicator />
      {launchChooser}
      {deleteChooser}
      {recoveryJson&&<section role="dialog" aria-modal="true" aria-label="Recovery save JSON" className="fixed inset-0 z-[150] bg-black/85 p-4 grid place-items-center"><div className="w-full max-w-lg bg-[#11151B] text-white rounded-xl p-4 space-y-3"><h2 className="font-bold">Copy your current life JSON</h2><textarea data-testid="recovery-save-json" aria-label="Recoverable save JSON" readOnly value={recoveryJson} className="w-full min-h-[220px] bg-[#090B0E] rounded p-3 font-mono text-xs"/><button type="button" className="min-h-[44px] w-full border border-white/20 rounded" onClick={()=>setRecoveryJson(null)}>Done</button></div></section>}
    </div>
    </DirectoryContext.Provider>
    </NavigationSnapshotContext.Provider>
    </HubLocation.Provider>
  );
}

// A new provider clears transient battles, dialogs and timers, even when both
// timelines share a character ID. The picker flushes the outgoing life first.
export default function App() {
  const [session, restart] = useState(0);
  const play = useCallback((slot: SaveSlotId) => {
    setActiveSaveSlotId(slot);
    restart(v => v + 1);
  }, []);
  return (
    <PlayTimeline.Provider value={play}>
      <GameStateProvider key={session}>
        <AppInner resume={session > 0} />
      </GameStateProvider>
    </PlayTimeline.Provider>
  );
}
