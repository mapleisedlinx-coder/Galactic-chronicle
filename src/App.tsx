import './components/reimagined.css';
import { conditions } from './engine/immersion';
import { designFor } from './engine/starlight';
import type { InventoryTarget } from './engine/inventory';
import { DirectoryContext, useDirectory } from './components/wayfinding';
import { readShortcuts, updateShortcuts } from './engine/wayfinder';
import { inStory } from './engine/lifeFlow';
import { deadlines } from './engine/dockside';
import type { Reminder } from './engine/dockside';
import {
  checkPromotionEligibility,
  clearGameState,
  createCharacter,
  formatGalacticYear,
  getJobById,
  getWarAndDiplomacyEconomyModifiers,
  loadGameState,
  migrateCharacterState,
  registerElectedOfficeJobFromState,
  registerProceduralStateContent,
  saveGameState,
} from './engine/engine';
import { YearPreview } from './components/Dockside';
import { Ledger } from './components/InfiniteLives';
import { Letters } from './components/LazyConsoles';
import { seeded } from './engine/livingWorld';
import React from 'react';
import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  Briefcase,
  ChevronDown,
  ChevronRight,
  Compass,
  Heart,
  Landmark,
  Menu,
  Pin,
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
import type { GamePhase } from './context/GameStateContext';
import {
  installGlobalActionSounds,
  isSoundMuted,
  playDatapadTone,
  setSoundMuted,
  subscribeSoundMute,
} from './engine/sound';
import { installMusicAutoStart, setMusicContext } from './engine/music';
import type { CharacterState, CreateCharacterOptions } from './engine/types';
import {
  isReduceMotionEnabled,
  setReduceMotionEnabled,
  subscribeReduceMotion,
  syncDocumentReduceMotion,
} from './engine/motionPreferences';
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
  PRIMARY_TAB_ORDER,
  buildBreadcrumbTrail,
  computeNextTurnDirective,
  computePrioritySuggestions,
  computeTabBadges,
  detectHorizontalSwipe,
  getAdjacentTab,
  getLifeStageProfile,
  migrateLegacyTabId,
  popNavFrame,
  pushNavFrame,
  saveLastSubTab,
  shouldIgnoreTabSwipeTarget,
} from './engine/navigation';
import type { NavFrame, PrimaryTabId, TabBadgeItem, TurnDirective } from './engine/navigation';
import { useTurnController } from './hooks/useTurnController';
import { PlayTimeline } from './components/Butterfly';
import { HubLocation } from './components/TabActionGrid';
import { TurnDirectiveBar } from './components/TurnDirectiveBar';
import {
  SAVE_SLOT_IDS,
  downloadDynastyBackupArchive,
  hydrateSaveSlotsFromIndexedDb,
  loadRawStateFromSlot,
  setActiveSaveSlotId,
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

function useLayoutWidth(minWidth: number) {
  const [matches, setMatches] = useState(() => window.matchMedia(`(min-width: ${minWidth}px)`).matches);
  useEffect(() => {
    const media = window.matchMedia(`(min-width: ${minWidth}px)`);
    const sync = () => setMatches(media.matches);
    media.addEventListener('change', sync);
    sync();
    return () => media.removeEventListener('change', sync);
  }, [minWidth]);
  return matches;
}

function AppInner({ resume }: { resume: boolean }) {
  const desktop = useLayoutWidth(1024);
  const wide = useLayoutWidth(1280);
  const lightbox = useOptionalLightbox();
  const {
    savedState,
    state,
    catalog,
    eraLoading,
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
    setStorageWarning,
    announceLive,
    showFeedback,
    triggerOutcomeBurst,
    triggerBurstFromDiff,
    commitState,
    flushPendingSave,
    cancelPendingSave,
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
    handleToggleDisableTabSwipe,
    handleToggleBookmarkPlanet,
    seek,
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

  const [muted, setMuted] = useState(() => isSoundMuted());
  const [reduceMotion, setReduceMotion] = useState(() => isReduceMotionEnabled());

  const appUpdater = useAppUpdater();
  const [openRightEra, toggleRightEra] = useCollapsiblePreference('right_rail_era', true);
  const [openRightLegacy, toggleRightLegacy] = useCollapsiblePreference('right_rail_legacy', false);
  const [openRightLore, toggleRightLore] = useCollapsiblePreference('right_rail_lore', false);
  const [openDesktopNav, toggleDesktopNav] = useCollapsiblePreference('menu_desktop_primary_nav', true);
  const [openPinnedShortcuts, togglePinnedShortcuts] = useCollapsiblePreference('menu_pinned_shortcuts', true);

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

  const [hoveredDesktopTab, setHoveredDesktopTab] = useState<PrimaryTabId | null>(null);
  const prevPhaseRef = useRef<GamePhase | null>(null);
  const swipeTouchRef = useRef<{
    x: number;
    y: number;
    lastX: number;
    lastY: number;
    t: number;
    ignore: boolean;
    pointerId?: number;
  } | null>(null);
  const [swipeHint, setSwipeHint] = useState<{
    dir: 'next' | 'prev';
    targetLabel: string;
  } | null>(null);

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

  useEffect(() => {
    document.body.dataset.state = phase;
    const prev = prevPhaseRef.current;
    prevPhaseRef.current = phase;
    if (prev === null || (phase !== 'paused' && prev !== 'paused' && prev !== phase)) {
      restoreScrollForPosition(0);
    }
  }, [phase, restoreScrollForPosition]);

  // Ensure every interactive button, toggle, filter, select, and slider produces audio
  // and keep Reduce Motion state synchronized with document root & canvas minigames
  useEffect(() => {
    setReduceMotion(syncDocumentReduceMotion());
    const cleanupSounds = installGlobalActionSounds();
    const cleanupMusic = installMusicAutoStart();
    const unsubscribeMute = subscribeSoundMute(setMuted);
    const unsubscribeMotion = subscribeReduceMotion(setReduceMotion);
    return () => {
      cleanupSounds();
      cleanupMusic();
      unsubscribeMute();
      unsubscribeMotion();
    };
  }, []);

  // Dynamically adapt Star Wars musical score to current game screen, era, faction, Force alignment, and crisis state
  useEffect(() => {
    if (phase === 'title' || !state) {
      setMusicContext({
        phase: 'title',
        eraId: undefined,
        factionId: undefined,
        forceSensitive: false,
        forceAlignment: 0,
        inCombatOrCrisis: false,
        inUnderworldOrCantina: false,
        criminalRecord: 0,
      });
      return;
    }
    const activeCrisis = Boolean(
      state.galacticState?.activeAlternateEra?.crisisCampaign &&
        state.galacticState.activeAlternateEra.crisisCampaign.status === 'active'
    );
    const inCombatMinigame = Boolean(
      activeMinigame &&
        (activeMinigame.id.includes('duel') ||
          activeMinigame.id.includes('trench') ||
          activeMinigame.id.includes('bounty'))
    );
    const inCantinaMinigame = Boolean(
      activeMinigame &&
        (activeMinigame.id.includes('sabacc') ||
          activeMinigame.id.includes('smuggl') ||
          activeMinigame.id.includes('slicing'))
    );
    const {sky,light}=conditions(state.currentPlanetId,state.currentYear);
    setMusicContext({
      phase,
      scene:{stage:'Surface',sky,light},
      eraId: state.eraId,
      factionId: state.factionId,
      planetId: state.currentPlanetId,
      forceSensitive: state.forceSensitive,
      forceAlignment: state.forceAlignment,
      inCombatOrCrisis: activeCrisis || inCombatMinigame,
      inUnderworldOrCantina: inCantinaMinigame,
      criminalRecord: state.criminalRecord,
      inquisitorScrutiny: state.forcePathState?.inquisitorScrutiny ?? 0,
      forceOrderTitle: state.forcePathState?.jediOrderTitle ?? null,
    });
  }, [
    phase,
    state?.eraId,
    state?.factionId,
    state?.currentPlanetId,
    state?.currentYear,
    state?.forceSensitive,
    state?.forceAlignment,
    state?.criminalRecord,
    state?.forcePathState?.inquisitorScrutiny,
    state?.forcePathState?.jediOrderTitle,
    state?.galacticState?.activeAlternateEra?.crisisCampaign?.status,
    activeMinigame,
  ]);

  // Support ?autostart=1 query param for instant launch & automated verification
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (!resume && params.get('autostart') === '1' && phase === 'title') {
      const requestedAge = params.get('age') ? Number(params.get('age')) : undefined;
      const requestedFaction = params.get('faction') || undefined;
      const requestedJob = params.get('job') || undefined;
      const requestedCredits = params.get('credits') ? Number(params.get('credits')) : undefined;
      const requestedYear = params.get('year') ? Number(params.get('year')) : undefined;
      const requestedTabParam = params.get('tab');
      const requestedTab = requestedTabParam ? migrateLegacyTabId(requestedTabParam) : null;
      const existing = loadGameState();
      if (
        existing &&
        existing.alive &&
        !requestedAge &&
        !requestedFaction &&
        !requestedJob &&
        !requestedYear
      ) {
        void ensureEraDataLoaded(existing.eraId).then(() => {
          setState(existing);
          if (requestedTab) setActiveTab(requestedTab);
          setPhase('playing');
        });
      } else {
        const eraId = params.get('era') || 'clone_wars';
        void ensureEraDataLoaded(eraId).then((hydrated) => {
          let fresh = createCharacter(hydrated, {
            name: 'Kaelen Vey',
            eraId,
            factionId: requestedFaction,
            startingAge: requestedAge,
            forceSensitive: true,
          });
          if (requestedJob) {
            const jobDef = getJobById(hydrated, requestedJob);
            if (jobDef) {
              fresh = {
                ...fresh,
                currentJobId: jobDef.id,
                factionId: jobDef.faction,
                yearsInCurrentJob: 5,
                highestRankTier: Math.max(fresh.highestRankTier ?? 1, jobDef.rankTier),
                credits: requestedCredits ?? Math.max(fresh.credits, 150000),
                stats: {
                  health: 95,
                  morale: 95,
                  intellect: 92,
                  combat: 92,
                  charisma: 94,
                },
                forceLevel: 90,
                factionRep: {
                  ...fresh.factionRep,
                  [jobDef.faction]: 90,
                },
                careerHistory: [
                  {
                    jobId: jobDef.id,
                    title: jobDef.title,
                    factionId: jobDef.faction,
                    rankTier: jobDef.rankTier,
                    startYear: fresh.currentYear,
                    endYear: null,
                    yearsServed: 5,
                  },
                ],
              };
            }
          } else if (typeof requestedCredits === 'number') {
            fresh = { ...fresh, credits: requestedCredits };
          }
          if (typeof requestedYear === 'number') {
            fresh = { ...fresh, currentYear: requestedYear };
          }
          saveGameState(fresh);
          setSavedState(fresh);
          setState(fresh);
          if (requestedTab) setActiveTab(requestedTab);
          setPhase('playing');
        });
      }
    }
  }, [phase, ensureEraDataLoaded]);

  const handleStartNew = useCallback(
    async (options: CreateCharacterOptions) => {
      playDatapadTone('hyperspace');
      const hydrated = await ensureEraDataLoaded(options.eraId);
      const challenge = options.sandboxRules?.challenge;
      const fresh = createCharacter(hydrated, {...options, livingGalaxy: true}, challenge == null ? Math.random : seeded(challenge));
      if (options.stationStart || options.signalStart || options.redlineStart || options.beaconStart || options.bactaStart || options.refugeeStart) {
        flushPendingSave();
        await hydrateSaveSlotsFromIndexedDb();
        const empty=SAVE_SLOT_IDS.find(id=>!loadRawStateFromSlot(id));
        const ready = options.stationStart ? fresh.station
          : options.signalStart ? fresh.customDroids?.length
          : options.redlineStart ? fresh.racingState?.ownedRacer
          : options.beaconStart ? fresh.beacon
          : options.refugeeStart ? fresh.currentPlanetId === 'ryloth'
          : fresh.galacticState?.activeCrises?.length;
        if (!empty || !ready) {
          setFeedback(empty?'The planetary catalog is still loading.':'All save slots are full.');
          return;
        }
        saveGameState(fresh,empty);
      } else saveGameState(fresh);
      setSavedState(fresh);
      setState(fresh);
      scrollCacheRef.current = {};
      setNavStack([]);
      setInlineJumpLabel(null);
      const scenario = options.bactaStart || options.refugeeStart;
      const [tab, view]: [PrimaryTabId, string] = options.stationStart ? ['chronicle', 'play']
        : options.signalStart ? ['self', 'family']
        : options.redlineStart ? ['path', 'missions']
        : options.beaconStart ? ['path', 'duty']
        : scenario ? ['chronicle', 'feed'] : ['self', 'overview'];
      setActiveTab(tab);
      setNavPrefs(prev => saveLastSubTab(prev, tab, view));
      setFeedback(null);
      setActiveEventSignal(null);
      setUnreadEventNotice(null);
      setPhase('playing');
      if (document.activeElement instanceof HTMLElement) {
        document.activeElement.blur();
      }
    },
    [ensureEraDataLoaded,flushPendingSave]
  );

  const requestedResume = useRef<string | undefined>(undefined);
  const handleContinue = useCallback(async (overrideState?: CharacterState, openPriority = false) => {
    const rawTarget = overrideState ?? savedState;
    if (!rawTarget) return;
    const target = migrateCharacterState(rawTarget) ?? rawTarget;
    playDatapadTone('confirm');
    registerProceduralStateContent(target);
    registerElectedOfficeJobFromState(target, catalog ?? undefined);
    await ensureEraDataLoaded(target.eraId);
    scrollCacheRef.current = {};
    setNavStack([]);
    setInlineJumpLabel(null);
    requestedResume.current = openPriority ? resumeFocus(target)?.key : undefined;
    setSavedState(target);
    setState(target);
    setActiveTab(target.alive ? 'self' : 'chronicle');
    setNavPrefs(prev => saveLastSubTab(prev, 'self', 'overview'));
    setActiveEventSignal(null);
    setUnreadEventNotice(null);
    setPhase(target.alive ? 'playing' : 'gameover');
  }, [savedState, ensureEraDataLoaded]);

  const launched = useRef(false);
  useEffect(() => {
    if (resume && !launched.current && savedState) {
      launched.current = true;
      void handleContinue(savedState, true);
    }
  }, [resume, savedState, handleContinue]);

  const {
    handleAgeUp: advanceOneYear,
    handleRunAnnualRoutineAndAdvance,
    handleRunSmartYears,
    handleFastForward,
    handleResolveOpportunity,
  } = useTurnController({
    state,
    catalog,
    activeTab,
    commitState,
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
    if (!state || review || state.electionState?.pendingResolution) return;
    if (inStory(state) && !state.prison) {
      if (state.pendingEventId || state.pendingTransitionId || state.pendingCareerMilestoneId) return;
      handleSwitchTab('self',{targetSubTab:'overview',scrollY:0});
      advanceOneYear();
      return;
    }
    const list=deadlines(state,!!state.currentJobId && checkPromotionEligibility(state,catalog).eligible);
    if(list.length) setReview(list);
    else advanceOneYear();
  }, [state,catalog,review,advanceOneYear,handleSwitchTab]);

  const {
    transitionResolving,
    handleResolveCareerMilestone,
    handleResolveTransition,
    handleResolveEvent,
    handleResolveBlueOption,
  } = useStoryDecisions(navigation);

  const {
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

  const handleToggleMute = useCallback(() => {
    const next = !isSoundMuted();
    setSoundMuted(next);
    setMuted(next);
    if (!next) {
      playDatapadTone('nav');
    }
  }, []);

  const handleToggleReduceMotion = useCallback(() => {
    playDatapadTone('nav');
    const next = setReduceMotionEnabled(!isReduceMotionEnabled());
    setReduceMotion(next);
  }, []);

  const handleResetSave = useCallback(() => {
    playDatapadTone('nav');
    cancelPendingSave();
    clearGameState();
    scrollCacheRef.current = {};
    setNavStack([]);
    setInlineJumpLabel(null);
    setSavedState(null);
    setState(null);
    setActiveMinigame(null);
    setFeedback(null);
    setPhase('title');
  }, [cancelPendingSave, setFeedback, setPhase, setSavedState, setState]);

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
      });
      return;
    }
    closeAllNavigationModals(false);
    setInlineJumpLabel(null);
  }, [navStack, closeAllNavigationModals, handleSwitchTab]);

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
    if (tab === 'menu') {
      setPhase('paused');
      if (anchor) seek(anchor);
      return;
    }
    const origin = {
      kind: 'tab' as const, tab: activeTab, subTab: currentView(),
      scrollY: window.scrollY, label: inlineJumpLabel || lifeStageProfile?.tabLabels[activeTab] || PRIMARY_TAB_LABELS[activeTab],
    };
    setNavStack(prev => pushNavFrame(prev, origin));
    setInlineJumpLabel(label);
    handleSwitchTab(tab, {targetSubTab:view, preserveNavStack:true, scrollTargetId:anchor, inventory});
  }, [activeTab, currentView, handleSwitchTab, seek, inlineJumpLabel, lifeStageProfile]);
  const quickJumpDestinations = useDirectory(state, catalog, Boolean(navPrefs.showAllUnlocked),
    handleGalacticHubAction, visitSection, openNotes);
  useEffect(() => {
    const key = requestedResume.current;
    if (!key || phase !== 'playing' || !state || !quickJumpDestinations.length) return;
    requestedResume.current = undefined;
    const dest = quickJumpDestinations.find(d => d.id === 'jump-' + key && !d.locked);
    dest?.action();
  }, [phase, state, quickJumpDestinations]);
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

  const tabBadges = useMemo(
    () => (state ? computeTabBadges(state, catalog, unreadEventNotice) : null),
    [state, catalog, unreadEventNotice]
  );
  const activeTabBadge = tabBadges?.[activeTab] ?? null;
  const hoveredDesktopBadge = hoveredDesktopTab ? tabBadges?.[hoveredDesktopTab] ?? null : null;

  const nextTurnDirective = useMemo(
    () => (state ? computeNextTurnDirective(state, catalog) : null),
    [state, catalog]
  );

  const prioritySuggestions = useMemo(
    () => (state ? computePrioritySuggestions(state, catalog, nextTurnDirective?.id) : []),
    [state, catalog, nextTurnDirective]
  );

  const handleJumpToBadgeItem = useCallback(
    (item: TabBadgeItem) => {
      handleSwitchTab(item.targetTab, {
        targetSubTab: item.targetSubTab,
        scrollTargetId: item.scrollTargetId,
      });
    },
    [handleSwitchTab]
  );

  const handleExecuteTurnDirective = useCallback(
    (directive: TurnDirective) => {
      if (directive.actionKind === 'age_up') {
        handleAgeUp();
      } else if (directive.actionKind === 'medbay') {
        handleMedbayTreat();
      } else if (directive.actionKind === 'open_command') {
        setQuickJumpOpen(true);
      } else if (directive.targetTab) {
        handleSwitchTab(directive.targetTab, {
          targetSubTab: directive.targetSubTab,
          scrollTargetId: ({
            active_galactic_siege: 'factions-sieges',
            canon_flashpoint_ready: 'galaxy-canon-divergence',
            yearly_sovereign_agenda: 'yearly-sovereign-agenda-card',
            promotion_ready: 'career-assignment-section',
            medical_alert: 'medbay-recovery-panel',
            detention_lockdown: 'life-prison',
            companion_quest_ready: 'life-living-companions',
            strained_family_bond: 'life-social',
            pinned_goal_ready: 'pinned-career-goal-card',
          } as Record<string, string>)[directive.id],
        });
      }
    },
    [handleAgeUp, handleMedbayTreat, handleSwitchTab]
  );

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
            onStartNew={handleStartNew}
            onContinue={handleContinue}
            onSaveSlotChanged={(next) => setSavedState(next)}
          />
        </Suspense>
        <OfflineIndicator />
      </>
    );
  }

  const nextMilestone = currentEra?.galacticMilestones.find((m) => m.year > state.currentYear);
  const turnBlocked = Boolean(
    state.pendingEventId ||
      state.pendingTransitionId ||
      state.pendingCareerMilestoneId ||
      state.electionState?.pendingResolution
  );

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
      graphicsPrefs.colorScheme === 'auto' &&
      effectiveJobTheme.id !== 'civilian_classic'
  );

  const stageTabLabels = lifeStageProfile?.tabLabels ?? PRIMARY_TAB_LABELS;
  const tabIcons = {self: Heart, path: Briefcase, galaxy: Compass, assets: Landmark, chronicle: BookOpen};

  const commitTabSwipe = (dx: number, dy: number, elapsedMs: number) => {
    setSwipeHint(null);
    const dir = detectHorizontalSwipe(dx, dy, elapsedMs);
    if (!dir) return;
    const nextTab = getAdjacentTab(activeTab, dir);
    if (nextTab) {
      playDatapadTone('nav');
      handleSwitchTab(nextTab);
    }
  };

  const updateSwipeHint = (dx: number, dy: number) => {
    const absX = Math.abs(dx);
    const absY = Math.abs(dy);
    if (absX >= 28 && absX > absY * 1.2) {
      const dir: 'next' | 'prev' = dx < 0 ? 'next' : 'prev';
      const nextTab = getAdjacentTab(activeTab, dir);
      if (nextTab) {
        const label = stageTabLabels[nextTab] ?? PRIMARY_TAB_LABELS[nextTab];
        setSwipeHint((prev) =>
          prev?.dir === dir && prev.targetLabel === label ? prev : { dir, targetLabel: label }
        );
        return;
      }
    }
    setSwipeHint((prev) => (prev ? null : prev));
  };

  return (
    <HubLocation.Provider value={{section: stageTabLabels[activeTab], place: [(catalog.planets.find(p=>p.id === state.currentPlanetId)?.name ?? state.homeworld),currentFaction?.shortName].filter(Boolean).join(' · ')}}>
    <DirectoryContext.Provider value={quickJumpDestinations}>
    <div
      data-testid="datapad-shell"
      data-hub={activeTab}
      data-datapad-mode={datapadMode}
      data-theme-biome={activeAtmosphere.biomeName}
      data-color-scheme={graphicsPrefs.colorScheme}
      data-job-theme={isJobThemeActive && effectiveJobTheme ? effectiveJobTheme.id : 'classic'}
      style={{ ...themeStyle,
        '--ri-landscape': 'url("' + landscape(catalog.planets.find(p => p.id === state.currentPlanetId)) + '")',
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
            ? { borderTop: `2px solid ${effectiveJobTheme.accentHex}` }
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
                  factionId={state.factionId}
                  age={state.age}
                  forceSensitive={state.forceSensitive}
                  forceAlignment={state.forceAlignment}
                  forceLevel={state.forceLevel}
                  currentJobId={state.currentJobId}
                  jobTitle={currentJob?.title}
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
              <span className="font-mono-tabular text-[10px] text-[#96A3B3] truncate leading-tight">
                <span className="hidden min-[370px]:inline text-[var(--theme-accent,#D98A2B)] font-semibold">
                  {formatGalacticYear(state.currentYear)}{' · '}
                </span>
                {state.credits.toLocaleString()} cr
                <span className="hidden sm:inline"> · {currentEra?.name}</span>
                {isJobThemeActive && effectiveJobTheme && (
                  <span
                    data-testid="header-job-theme-tag"
                    className="hidden md:inline font-semibold"
                    style={{ color: effectiveJobTheme.accentHex }}
                  >
                    {' · '}
                    {effectiveJobTheme.terminalHeader}
                  </span>
                )}
              </span>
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
                className="min-h-[38px] px-3 inline-flex items-center justify-center gap-1.5 rounded-md border border-[var(--theme-border,rgba(255,255,255,0.14))] bg-[var(--theme-surface,#11151B)] text-[#ECEFF4] hover:border-[var(--theme-accent,#D98A2B)] text-xs font-semibold whitespace-nowrap shrink-0"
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
      <main
        data-testid="main-swipe-workspace"
        className="relative z-10 mx-auto w-full max-w-7xl flex-1 px-3 sm:px-6 pt-3 pb-28 lg:pb-8 touch-pan-y overscroll-x-contain"
        onTouchStart={(e) => {
          if (navPrefs.disableTabSwipe || e.touches.length !== 1) {
            swipeTouchRef.current = null;
            setSwipeHint(null);
            return;
          }
          const ignore = shouldIgnoreTabSwipeTarget(e.target);
          const t = e.touches[0];
          swipeTouchRef.current = {
            x: t.clientX,
            y: t.clientY,
            lastX: t.clientX,
            lastY: t.clientY,
            t: Date.now(),
            ignore,
          };
        }}
        onTouchMove={(e) => {
          const start = swipeTouchRef.current;
          if (!start || start.ignore || navPrefs.disableTabSwipe || e.touches.length !== 1) return;
          const t = e.touches[0];
          start.lastX = t.clientX;
          start.lastY = t.clientY;
          updateSwipeHint(t.clientX - start.x, t.clientY - start.y);
        }}
        onTouchEnd={(e) => {
          const start = swipeTouchRef.current;
          swipeTouchRef.current = null;
          if (navPrefs.disableTabSwipe || !start || start.ignore) {
            setSwipeHint(null);
            return;
          }
          const t = e.changedTouches[0];
          const endX = t ? t.clientX : start.lastX;
          const endY = t ? t.clientY : start.lastY;
          commitTabSwipe(endX - start.x, endY - start.y, Date.now() - start.t);
        }}
        onTouchCancel={() => {
          const start = swipeTouchRef.current;
          swipeTouchRef.current = null;
          if (navPrefs.disableTabSwipe || !start || start.ignore) {
            setSwipeHint(null);
            return;
          }
          commitTabSwipe(start.lastX - start.x, start.lastY - start.y, Date.now() - start.t);
        }}
        onPointerDown={(e) => {
          if (e.pointerType === 'touch' || e.button !== 0 || navPrefs.disableTabSwipe) return;
          const ignore = shouldIgnoreTabSwipeTarget(e.target);
          swipeTouchRef.current = {
            x: e.clientX,
            y: e.clientY,
            lastX: e.clientX,
            lastY: e.clientY,
            t: Date.now(),
            ignore,
            pointerId: e.pointerId,
          };
        }}
        onPointerMove={(e) => {
          const start = swipeTouchRef.current;
          if (
            e.pointerType === 'touch' ||
            !start ||
            start.ignore ||
            start.pointerId !== e.pointerId ||
            navPrefs.disableTabSwipe
          ) {
            return;
          }
          start.lastX = e.clientX;
          start.lastY = e.clientY;
          updateSwipeHint(e.clientX - start.x, e.clientY - start.y);
        }}
        onPointerUp={(e) => {
          const start = swipeTouchRef.current;
          if (e.pointerType === 'touch' || !start || start.pointerId !== e.pointerId) return;
          swipeTouchRef.current = null;
          if (navPrefs.disableTabSwipe || start.ignore) {
            setSwipeHint(null);
            return;
          }
          commitTabSwipe(e.clientX - start.x, e.clientY - start.y, Date.now() - start.t);
        }}
        onPointerCancel={(e) => {
          const start = swipeTouchRef.current;
          if (start && start.pointerId === e.pointerId) {
            swipeTouchRef.current = null;
            if (!navPrefs.disableTabSwipe && !start.ignore) {
              commitTabSwipe(start.lastX - start.x, start.lastY - start.y, Date.now() - start.t);
            } else {
              setSwipeHint(null);
            }
          }
        }}
      >
        {/* Live Edge Indicator While Swiping Between Primary Tabs */}
        {swipeHint && (
          <div
            data-testid="tab-swipe-indicator"
            aria-hidden="true"
            className={`fixed top-1/2 -translate-y-1/2 z-50 pointer-events-none px-3 py-1.5 rounded-md border border-[var(--theme-accent,#D98A2B)] bg-[var(--theme-surface,#11151B)]/95 font-mono-tabular text-xs font-bold text-[var(--theme-accent,#D98A2B)] shadow-lg ${
              swipeHint.dir === 'next' ? 'right-3' : 'left-3'
            }`}
          >
            {swipeHint.dir === 'next'
              ? `${swipeHint.targetLabel} →`
              : `← ${swipeHint.targetLabel}`}
          </div>
        )}

        <AppUpdateBanner updater={appUpdater} className="mb-3" />

        {storageWarning && (
          <div
            role="alert"
            data-testid="storage-warning-banner"
            className="mb-3 rounded-lg border border-amber-500/45 bg-amber-950/35 px-3 py-2.5 flex flex-wrap items-center justify-between gap-2"
          >
            <div className="min-w-0 flex-1">
              <p className="text-[11px] font-mono-tabular font-bold uppercase tracking-wider text-amber-300">
                Save Storage Quota Notice
              </p>
              <p className="text-xs text-amber-100/90 mt-0.5">{storageWarning}</p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  const ok = downloadDynastyBackupArchive();
                  if (ok) showFeedback('Dynasty JSON archive exported.');
                }}
                className="min-h-[48px] px-3 rounded-md border border-amber-400/50 bg-amber-500/20 text-xs font-mono-tabular font-semibold text-amber-200 hover:bg-amber-500/30"
              >
                Export JSON Backup
              </button>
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

        {/* Job theme controls live with career actions. */}
        {activeTab === 'path' && isJobThemeActive && effectiveJobTheme && currentJob && (
          <div
            data-testid="career-terminal-strip"
            className="mb-3 rounded-lg border border-[var(--theme-accent-border,rgba(217,138,43,0.45))] bg-[var(--theme-surface,#11151B)] px-3 py-1.5 flex items-center justify-between gap-2 transition-colors"
            style={{
              backgroundImage: `linear-gradient(90deg, rgba(${effectiveJobTheme.accentRgb}, 0.14) 0%, transparent 60%)`,
            }}
          >
            <div className="min-w-0 flex items-center gap-2 font-mono-tabular">
              <span
                className="text-[10px] font-bold uppercase tracking-wider shrink-0"
                style={{ color: effectiveJobTheme.accentHex }}
              >
                [{effectiveJobTheme.insigniaTag}]
              </span>
              <span className="text-[11px] font-semibold text-[#ECEFF4] truncate">
                {effectiveJobTheme.terminalHeader}
              </span>
              <span className="hidden sm:inline text-[11px] text-[#96A3B3] truncate">
                · {currentJob.title} · {effectiveJobTheme.deskSubtitle}
              </span>
            </div>
            <button
              type="button"
              data-testid="career-terminal-classic-toggle"
              onClick={() =>
                handleChangeGraphicsPrefs({
                  jobThemeEnabled: false,
                })
              }
              className="min-h-[28px] px-2 rounded border border-white/15 bg-black/25 font-mono-tabular text-[10px] font-semibold text-[#CBD5E1] hover:text-white whitespace-nowrap shrink-0"
            >
              Classic UI
            </button>
          </div>
        )}

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 items-start">
          {/* Desktop Left Rail */}
          {desktop && <aside className="hidden lg:block lg:col-span-4 xl:col-span-3 lg:sticky lg:top-16">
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
          </aside>}

          {/* Center Primary Workspace */}
          <div className="lg:col-span-8 xl:col-span-6 datapad-stack min-w-0">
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

            {/* Desktop navigation (Collapsible) */}
            <div className="hidden lg:block relative">
              <nav
                aria-label="Primary tactical sections"
                data-testid="desktop-primary-nav"
                data-collapsed={openDesktopNav ? 'false' : 'true'}
                className="flex items-center gap-1 rounded-lg border border-[var(--theme-border,rgba(214,224,236,0.12))] bg-[var(--theme-surface-alt,#0F1319)] p-1 transition-colors"
              >
                {openDesktopNav ? (
                  <div className="flex items-center gap-1 flex-1 min-w-0">
                    {PRIMARY_TAB_ORDER.map(id => {
                      const tab = {id, icon: tabIcons[id], label: stageTabLabels[id]};
                      const Icon = tab.icon;
                      const active = activeTab === tab.id;
                      const badge = tabBadges?.[tab.id];
                      const hasBadge = Boolean(badge && badge.count > 0);
                      const chipText = badge ? (badge.count > 9 ? '9+' : String(badge.count)) : '';
                      const tabTooltip =
                        badge && badge.summary
                          ? `${tab.label} (${badge.alert ? 'Alert' : 'Ready'}): ${badge.summary}`
                          : tab.label;
                      return (
                        <button
                          key={tab.id}
                          type="button"
                          data-testid={`desktop-tab-${tab.id}`}
                          onClick={() => primary(tab.id)}
                          onMouseEnter={() => {
                            if (badge?.summary) setHoveredDesktopTab(tab.id);
                          }}
                          onMouseLeave={() => {
                            setHoveredDesktopTab((prev) => (prev === tab.id ? null : prev));
                          }}
                          onFocus={() => {
                            if (badge?.summary) setHoveredDesktopTab(tab.id);
                          }}
                          onBlur={() => {
                            setHoveredDesktopTab((prev) => (prev === tab.id ? null : prev));
                          }}
                          aria-current={active ? 'page' : undefined}
                          aria-label={tabTooltip}
                          title={tabTooltip}
                          className={`min-h-[44px] flex-auto inline-flex items-center justify-center gap-1.5 rounded-md px-2 text-[13px] font-semibold transition-colors whitespace-nowrap ${
                            active
                              ? 'bg-[var(--theme-accent,#D98A2B)] text-[#090B0E]'
                              : 'text-[#96A3B3] hover:text-[#ECEFF4] hover:bg-white/[0.04]'
                          }`}
                        >
                          <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                          <span>{tab.label}</span>
                          {hasBadge && badge && (
                            <span
                              data-testid={`desktop-tab-badge-${tab.id}`}
                              data-alert={badge.alert ? 'true' : 'false'}
                              aria-hidden="true"
                              className={`font-mono-tabular text-[11px] font-extrabold leading-none min-w-[20px] h-[20px] px-1 rounded-md border inline-flex items-center justify-center shrink-0 tracking-tight ${
                                badge.alert
                                  ? active
                                    ? 'bg-[#7F1D1D] text-[#FEE2E2] border-[#FCA5A5]'
                                    : 'bg-[#6E1A1A] text-[#FEE2E2] border-[#F87171]'
                                  : active
                                    ? 'bg-[#261A0B] text-[#FEF3C7] border-[#FCD34D]'
                                    : 'bg-[#3F290E] text-[#FEF3C7] border-[#F5B942]'
                              }`}
                            >
                              {chipText}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      playDatapadTone('nav');
                      toggleDesktopNav();
                    }}
                    aria-expanded={false}
                    data-testid="desktop-primary-nav-collapsed-summary"
                    className="flex-1 min-h-[44px] px-3 rounded-md flex items-center justify-between gap-2 text-left hover:bg-white/[0.04] transition-colors"
                  >
                    <span className="inline-flex items-center gap-2 text-sm font-semibold text-[#F4F7FB]">
                      <span>{stageTabLabels[activeTab]}</span>
                      <span className="font-mono-tabular text-[11px] font-normal text-[#8FA0B5]">
                        · Primary Navigation
                      </span>
                    </span>
                  </button>
                )}
                <button
                  type="button"
                  data-testid="desktop-primary-nav-toggle"
                  aria-expanded={openDesktopNav}
                  aria-label={`${openDesktopNav ? 'Collapse' : 'Expand'} primary navigation tabs`}
                  onClick={() => {
                    playDatapadTone('nav');
                    toggleDesktopNav();
                  }}
                  className="min-w-[44px] min-h-[44px] rounded-md border border-white/[0.1] bg-[#07090D] hover:border-[var(--theme-accent,#D98A2B)] flex items-center justify-center text-[#A3B2C5] shrink-0 transition-colors"
                >
                  <ChevronDown
                    className={`w-4 h-4 transition-transform duration-150 ${
                      openDesktopNav ? 'rotate-180' : 'rotate-0'
                    }`}
                    aria-hidden="true"
                  />
                </button>
              </nav>

              {openDesktopNav && hoveredDesktopTab && hoveredDesktopBadge?.summary && (
                <div
                  role="tooltip"
                  data-testid={`desktop-tab-tooltip-${hoveredDesktopTab}`}
                  data-alert={hoveredDesktopBadge.alert ? 'true' : 'false'}
                  className={`pointer-events-none absolute left-0 right-0 top-full mt-1.5 z-40 rounded-lg border px-3.5 py-2 flex items-center gap-2 text-xs shadow-2xl ${
                    hoveredDesktopBadge.alert
                      ? 'border-[#F87171]/80 bg-[#241013] text-[#FEE2E2]'
                      : 'border-[#F5B942]/75 bg-[#1B140A] text-[#FEF3C7]'
                  }`}
                >
                  <span
                    className={`font-mono-tabular text-[10px] font-extrabold px-1.5 py-0.5 rounded border leading-none shrink-0 ${
                      hoveredDesktopBadge.alert
                        ? 'bg-[#7F1D1D] text-[#FEE2E2] border-[#F87171]'
                        : 'bg-[#3F290E] text-[#FEF3C7] border-[#F5B942]'
                    }`}
                  >
                    {hoveredDesktopBadge.alert ? 'Alert' : 'Ready'} · {hoveredDesktopBadge.count > 9 ? '9+' : hoveredDesktopBadge.count}
                  </span>
                  <span className="font-semibold text-white shrink-0">
                    {stageTabLabels[hoveredDesktopTab]}:
                  </span>
                  <span className="truncate">{hoveredDesktopBadge.summary}</span>
                </div>
              )}
            </div>

            {shortcuts.pinned.length > 0 && (
              <section
                data-no-swipe
                data-collapsed={openPinnedShortcuts ? 'false' : 'true'}
                aria-label="Pinned features"
                className="rounded-lg border border-white/[0.1] bg-[#0F1319] p-1.5 space-y-1.5"
              >
                <button
                  type="button"
                  aria-expanded={openPinnedShortcuts}
                  onClick={() => {
                    playDatapadTone('nav');
                    togglePinnedShortcuts();
                  }}
                  className="w-full min-h-[38px] px-2 rounded-md flex items-center justify-between gap-2 text-left hover:bg-white/[0.04]"
                >
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#CBD5E1]">
                    <Pin className="w-3.5 h-3.5 text-[var(--theme-accent,#D98A2B)]" aria-hidden="true" />
                    <span>Pinned Shortcuts</span>
                    <span className="font-mono-tabular text-[11px] text-[#8FA0B5]">
                      · {shortcuts.pinned.length}
                    </span>
                  </span>
                  <ChevronDown
                    className={`w-3.5 h-3.5 text-[#96A3B3] transition-transform duration-150 ${
                      openPinnedShortcuts ? 'rotate-180' : 'rotate-0'
                    }`}
                    aria-hidden="true"
                  />
                </button>
                {openPinnedShortcuts && (
                  <nav className="wf-pins" aria-label="Pinned feature buttons">
                    {shortcuts.pinned.map(id => {
                      const d = quickJumpDestinations.find(v=>v.id===id);
                      return d && <button key={id} data-testid={'shortcut-'+id} onClick={() => d.locked ? setQuickJumpOpen(true) : visit(d)}>
                        <Pin size={13}/>{d.label}{d.locked && ' · '+d.locked}
                      </button>;
                    })}
                  </nav>
                )}
              </section>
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
            {activeEventSignal && (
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
            {activeTabBadge && activeTabBadge.count > 0 && activeTabBadge.items.length > 0 && (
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
                <ChroniclePanel
                  turnControls={nextTurnDirective && (
                    <TurnDirectiveBar
                      directive={nextTurnDirective}
                      suggestions={prioritySuggestions}
                      disabled={turnBlocked}
                      onExecute={handleExecuteTurnDirective}
                    />
                  )}
                  interruptWorld={Boolean(pendingSurpriseBattle || activeCinematicTransition || activeMilitaryBattle)}
                  state={state}
                  catalog={catalog}
                  requestedSubTab={chronicleSubTabRequest}
                  activeSubTab={navPrefs.lastSubTabs.chronicle as ChronicleSubTabId | undefined}
                  onSubTabChange={handleChronicleSubTabChange}
                  onAgeUp={handleAgeUp}
                  onFastForward={handleFastForward}
                  onResolveOpportunity={handleResolveOpportunity}
                  onMedbayTreat={handleMedbayTreat}
                  onSelectTab={handleSwitchTab}
                  onSelectAction={handleGalacticHubAction}
                  onCommitExpansionState={handleCommitExpansionState}
                  focusCodexSignal={focusCodexSignal}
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

                  state={state}
                  catalog={catalog}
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
                />
              )}
              {activeTab === 'path' && (
                <PathHubPanel
                  state={state}
                  catalog={catalog}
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
                  state={state}
                  catalog={catalog}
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
        </div>
      </main>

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

      <MobileBottomDock
        activeTab={activeTab}
        unreadEventNotice={unreadEventNotice}
        stageTabLabels={stageTabLabels}
        tabBadges={tabBadges}
        alive={state.alive}
        turnBlocked={turnBlocked}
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
    </div>
    </DirectoryContext.Provider>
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
