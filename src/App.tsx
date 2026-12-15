import React, { Suspense, lazy, useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import {
  Activity,
  BookOpen,
  Briefcase,
  Compass,
  FastForward,
  Globe2,
  Heart,
  HelpCircle,
  LayoutGrid,
  Menu,
  Search,
  ShieldAlert,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import { BASE_CATALOG } from './engine/catalog';
import { dedupeChronicleEntries } from './engine/chronicleIds';
import {
  applyFailForwardComplication,
  resolveBlueOption,
  type BlueOptionMatch,
} from './engine/chronicleSystems';
import { HolocronConceptSheet } from './components/HolocronConceptPopover';
import { GalacticCinematicTransitionModal } from './components/GalacticCinematicTransitionModal';
import { WorldArrivalVignetteModal } from './components/WorldArrivalVignetteModal';
import {
  adoptFoundling,
  ageUpYear,
  applyForJob,
  applyMinigameOutcome,
  attemptPrisonEscape,
  bondWithRelationship,
  buildHallOfFameEntry,
  clearGameState,
  commitCrimeSidegig,
  continueAsChild,
  courtCompanion,
  createCharacter,
  defectToFaction,
  endRetirement,
  enforceAttributeHardCaps,
  ensureFrontierState,
  executeGalacticDirective,
  executeJobOperation,
  fastForwardYears,
  formatGalacticYear,
  getCareerMilestoneById,
  getEffectiveEraData,
  getEventById,
  getFactionById,
  getHousingTierById,
  getJobById,
  getLegacyScore,
  getLoreForEra,
  getLoreForEvent,
  getQuickTravelSummary,
  getRelevantLoreEntries,
  getTransitionById,
  getWarAndDiplomacyEconomyModifiers,
  haveChildWithPartner,
  hydrateCatalogForEra,
  initiateHyperspaceVoyage,
  loadGameState,
  loadHallOfFame,
  loadJobsForEra,
  performActivity,
  performLifeActivity,
  performPoliticalAction,
  promoteCharacter,
  purchaseAsset,
  purchaseStarship,
  registerElectedOfficeJobFromState,
  registerProceduralStateContent,
  resignFromJob,
  resolveCareerMilestone,
  retireFromCareer,
  resolveEraTransition,
  resolveEventChoice,
  resolveGalacticOpportunity,
  resolveJobThemeProfile,
  saveGameState,
  saveHallOfFameEntry,
  servePrisonLabor,
  studyLoreEntry,
  trainForcePower,
  travelToPlanet,
  treatWoundsMedbay,
  applyMilitaryBattleOutcome,
  createMilitaryBattleSession,
  declareCandidacy,
  declineWartimeSurpriseEngagement,
  dismissPendingElectionResolution,
  getRallyApplausePhrases,
  resolveElectionDay,
  rollWartimeSurpriseEngagement,
  runCampaignAction,
  withdrawFromCampaign,
} from './engine/engine';
import {
  type DatapadToneKind,
  type PlanetaryAmbienceBiome,
  installGlobalActionSounds,
  isSoundMuted,
  playDatapadTone,
  setPlanetaryAmbience,
  setSoundMuted,
  stopPlanetaryAmbience,
  subscribeSoundMute,
} from './engine/sound';
import { installMusicAutoStart, setMusicContext } from './engine/music';
import type {
  CharacterState,
  CreateCharacterOptions,
  CrimeSidegig,
  ElectionCampaignActionId,
  ElectionTierId,
  FunMinigameDef,
  GalacticDirectiveExecutionOptions,
  GalacticDirectiveId,
  GameCatalog,
  HallOfFameEntry,
  JobData,
  JobMinigameDef,
  MilitaryBattleSession,
  MilitaryDeploymentOption,
  PoliticalActionId,
  RallyCelebrationPayload,
  WartimeSurpriseEngagement,
} from './engine/types';
import {
  computeStateEventDeltas,
  detectAgeUpEventSignal,
  getDatapadVisualMode,
  type DatapadVisualMode,
  type EventImpactSignal,
} from './engine/eventSignals';
import {
  isReduceMotionEnabled,
  setReduceMotionEnabled,
  subscribeReduceMotion,
  syncDocumentReduceMotion,
} from './engine/motionPreferences';
import {
  resolveOutcomeBurstFromDiff,
  type BurstDiffContext,
  type OutcomeBurstConfig,
} from './engine/eventAnimations';
import { resolveGalacticAtmosphere } from './engine/visualAtmosphere';
import { applyCombatLootToCharacter, type CombatLootDrop } from './engine/combatOverhaul';
import {
  applyGraphicsPrefsToDocument,
  buildEffectiveAtmosphere,
  loadGraphicsPrefs,
  resetGraphicsPrefs,
  saveGraphicsPrefs,
  type GraphicsPreferences,
} from './engine/graphicsPreferences';
import { CollapsibleSection } from './components/CollapsibleSection';
import { DatapadEmblem, EraBackdropImage } from './components/DatapadEmblem';
import { LightboxCueBadge, useOptionalLightbox, type LightboxEntry } from './components/ImageLightbox';
import { EventSignalBanner } from './components/EventSignalBanner';
import { OutcomeBurstOverlay } from './components/OutcomeBurstOverlay';
import type { PromotionShowcaseData } from './components/PromotionCommendationModal';
import {
  buildDynastySuccessionTransition,
  buildEraShiftTransition,
  buildFactionDefectionTransition,
  buildJediTempleInductionTransition,
  buildPlanetTravelTransition,
  buildStarshipCommissionTransition,
  type GalacticCinematicTransition,
} from './engine/cinematicTransitions';
import { JEDI_YOUNGLING_CONFIG } from './engine/jediYounglingRecruitment';
import type { ActiveMinigameConfig } from './components/MinigameModal';
import { MusicPlayerControl } from './components/MusicPlayerControl';
import { OfflineIndicator, PWAInstallButton } from './components/PWAInstall';
import { AppUpdateBanner } from './components/AppUpdateUI';
import { useAppUpdater } from './hooks/useAppUpdater';
import type { QuickJumpDestination } from './components/DatapadQuickJumpModal';
import { executeFrontLineBlockadeRun } from './engine/galacticExpansion';
import {
  applyXcomBattleOutcomeToSquad,
  completeConquestGroundStage,
  completeConquestOrbitalStage,
  startPlanetaryConquest,
} from './engine/sagaExpansionEngine';
import type { GalacticHubActionId } from './components/GalacticHubDrawer';
import {
  ALL_GAME_ACTION_IDS,
  GAME_ACTION_CATALOG,
  GAME_ACTION_CATEGORIES,
  getActionLockTag,
} from './components/ActionLauncherGrid';
import { AGE_GATES, checkLocalLoreMasterAccess } from './engine/ageAndRoleGates';
import { completeTutorialStep } from './components/HolocronTutorialCoach';
import { ModalBreadcrumbBar } from './components/ModalBreadcrumbBar';
import type { ChronicleSubTabId } from './components/ChroniclePanel';
import type { CareerSubTabId } from './components/CareerPanel';
import type { ActivitiesSubTabId } from './components/ActivitiesPanel';
import type { FactionsSubTabId } from './components/FactionsPanel';
import type { LifeSubTabId } from './components/LifePanel';
import {
  PRIMARY_TAB_LABELS,
  buildBreadcrumbTrail,
  computeNextTurnDirective,
  computePrioritySuggestions,
  computeTabBadges,
  detectHorizontalSwipe,
  getAdjacentTab,
  getLifeStageProfile,
  loadNavigationPrefs,
  migrateLegacyTabId,
  popNavFrame,
  pushNavFrame,
  recordRecentPlanet,
  saveLastSubTab,
  saveNavigationPrefs,
  shouldIgnoreTabSwipeTarget,
  toggleBookmarkedPlanet,
  type LegacyTabId,
  type NavFrame,
  type NavigationPrefs,
  type PrimaryTabId,
  type TurnDirective,
} from './engine/navigation';
import { formatFeedbackWithDeltas } from './engine/tacticalFeedback';
import { executeAnnualRoutine, runSmartYears } from './engine/annualRoutine';
import { TurnDirectiveBar } from './components/TurnDirectiveBar';
import type { PathHubMode } from './components/PathHubPanel';
import {
  hydrateSaveSlotsFromIndexedDb,
  subscribeStorageHealth,
} from './engine/saveSlots';
import {
  INITIAL_UI_MODAL_FLAGS,
  uiModalReducer,
  type UiModalKey,
} from './engine/uiModalReducer';

const AtmosphereBackdrop = lazy(() =>
  import('./components/AtmosphereBackdrop').then((m) => ({ default: m.AtmosphereBackdrop }))
);
const CharacterAvatar = lazy(() =>
  import('./components/CharacterAvatar').then((m) => ({ default: m.CharacterAvatar }))
);
const ChroniclePanel = lazy(() =>
  import('./components/ChroniclePanel').then((m) => ({ default: m.ChroniclePanel }))
);
const PathHubPanel = lazy(() =>
  import('./components/PathHubPanel').then((m) => ({ default: m.PathHubPanel }))
);
const VitalsSidebar = lazy(() =>
  import('./components/VitalsSidebar').then((m) => ({ default: m.VitalsSidebar }))
);
const TacticalVitalsRibbon = lazy(() =>
  import('./components/TacticalVitalsRibbon').then((m) => ({ default: m.TacticalVitalsRibbon }))
);
const EventModal = lazy(() =>
  import('./components/EventModal').then((m) => ({ default: m.EventModal }))
);
const PauseModal = lazy(() =>
  import('./components/EventModal').then((m) => ({ default: m.PauseModal }))
);
const GameOverModal = lazy(() =>
  import('./components/EventModal').then((m) => ({ default: m.GameOverModal }))
);
const ElectionDayModal = lazy(() =>
  import('./components/ElectionDayModal').then((m) => ({ default: m.ElectionDayModal }))
);

const TitleScreen = lazy(() =>
  import('./components/TitleScreen').then((m) => ({ default: m.TitleScreen }))
);
const HallOfFameModal = lazy(() =>
  import('./components/HallOfFameModal').then((m) => ({ default: m.HallOfFameModal }))
);
const TacticalCommandSheet = lazy(() =>
  import('./components/TacticalCommandSheet').then((m) => ({ default: m.TacticalCommandSheet }))
);
const HolocronLegacyPosterModal = lazy(() =>
  import('./components/EconomySparklineAndLegacyModal').then((m) => ({
    default: m.HolocronLegacyPosterModal,
  }))
);
const MilitaryCombatModal = lazy(() =>
  import('./components/MilitaryCombatModal').then((m) => ({ default: m.MilitaryCombatModal }))
);
const HyperspaceEncounterModal = lazy(() =>
  import('./components/StarshipQuartersAndTransitPanel').then((m) => ({
    default: m.HyperspaceEncounterModal,
  }))
);
const CrewAndStrongholdModal = lazy(() =>
  import('./components/CrewAndStrongholdModal').then((m) => ({
    default: m.CrewAndStrongholdModal,
  }))
);
const CantinaSabaccModal = lazy(() =>
  import('./components/CantinaSabaccModal').then((m) => ({ default: m.CantinaSabaccModal }))
);
const LightsaberForgeModal = lazy(() =>
  import('./components/LightsaberForgeModal').then((m) => ({ default: m.LightsaberForgeModal }))
);
const TacticalShowdownModal = lazy(() =>
  import('./components/TacticalShowdownModal').then((m) => ({ default: m.TacticalShowdownModal }))
);
const CanonDivergenceModal = lazy(() =>
  import('./components/CanonDivergenceModal').then((m) => ({ default: m.CanonDivergenceModal }))
);
const LocalLoreMasterModal = lazy(() =>
  import('./components/LocalLoreMasterModal').then((m) => ({ default: m.LocalLoreMasterModal }))
);
const LegacyOrderAndEchoesModal = lazy(() =>
  import('./components/LegacyOrderAndEchoesModal').then((m) => ({
    default: m.LegacyOrderAndEchoesModal,
  }))
);
const TacticalSkillEncounterModal = lazy(() =>
  import('./components/TacticalSkillEncounterModal').then((m) => ({
    default: m.TacticalSkillEncounterModal,
  }))
);
const DiplomaticSummitModal = lazy(() =>
  import('./components/DiplomaticSummitModal').then((m) => ({
    default: m.DiplomaticSummitModal,
  }))
);
const LivingCompanionsModal = lazy(() =>
  import('./components/LivingCompanionsModal').then((m) => ({ default: m.LivingCompanionsModal }))
);
const GalacticExchangeModal = lazy(() =>
  import('./components/GalacticExchangeModal').then((m) => ({ default: m.GalacticExchangeModal }))
);
const SagaHolocronCrawlModal = lazy(() =>
  import('./components/SagaHolocronCrawlModal').then((m) => ({ default: m.SagaHolocronCrawlModal }))
);
const ForceDuelModal = lazy(() =>
  import('./components/ForceDuelModal').then((m) => ({ default: m.ForceDuelModal }))
);
const BountyHuntModal = lazy(() =>
  import('./components/BountyHuntModal').then((m) => ({ default: m.BountyHuntModal }))
);
const HyperlaneConvoyAndEspionageModal = lazy(() =>
  import('./components/HyperlaneConvoyAndEspionageModal').then((m) => ({
    default: m.HyperlaneConvoyAndEspionageModal,
  }))
);
const DynastyVaultAndBioModal = lazy(() =>
  import('./components/DynastyVaultAndBioModal').then((m) => ({
    default: m.DynastyVaultAndBioModal,
  }))
);
const PlanetaryConquestAndSquadModal = lazy(() =>
  import('./components/PlanetaryConquestAndSquadModal').then((m) => ({
    default: m.PlanetaryConquestAndSquadModal,
  }))
);
const UnderworldHeistModal = lazy(() =>
  import('./components/UnderworldHeistModal').then((m) => ({
    default: m.UnderworldHeistModal,
  }))
);
const ForceMandalorianPathsModal = lazy(() =>
  import('./components/ForceMandalorianPathsModal').then((m) => ({
    default: m.ForceMandalorianPathsModal,
  }))
);
const StoryEngineModal = lazy(() =>
  import('./components/StoryEngineModal').then((m) => ({
    default: m.StoryEngineModal,
  }))
);
const HolocronGuideModal = lazy(() =>
  import('./components/HolocronGuideModal').then((m) => ({
    default: m.HolocronGuideModal,
  }))
);
const ReleaseBriefingModal = lazy(() =>
  import('./components/ReleaseBriefingModal').then((m) => ({
    default: m.ReleaseBriefingModal,
  }))
);
const CareerPanel = lazy(() =>
  import('./components/CareerPanel').then((m) => ({ default: m.CareerPanel }))
);
const ActivitiesPanel = lazy(() =>
  import('./components/ActivitiesPanel').then((m) => ({ default: m.ActivitiesPanel }))
);
const FactionsPanel = lazy(() =>
  import('./components/FactionsPanel').then((m) => ({ default: m.FactionsPanel }))
);
const LifePanel = lazy(() =>
  import('./components/LifePanel').then((m) => ({ default: m.LifePanel }))
);
const MinigameModal = lazy(() =>
  import('./components/MinigameModal').then((m) => ({ default: m.MinigameModal }))
);
const CareerMilestoneModal = lazy(() =>
  import('./components/CareerMilestoneModal').then((m) => ({ default: m.CareerMilestoneModal }))
);
const TransitionAlertModal = lazy(() =>
  import('./components/TransitionAlertModal').then((m) => ({ default: m.TransitionAlertModal }))
);
const PromotionCommendationModal = lazy(() =>
  import('./components/PromotionCommendationModal').then((m) => ({
    default: m.PromotionCommendationModal,
  }))
);
const PromotionOfferModal = lazy(() =>
  import('./components/PromotionOfferModal').then((m) => ({
    default: m.PromotionOfferModal,
  }))
);

type GamePhase = 'title' | 'playing' | 'paused' | 'gameover';
type ActiveTab = PrimaryTabId;

export default function App() {
  const lightbox = useOptionalLightbox();
  const [savedState, setSavedState] = useState<CharacterState | null>(() => loadGameState());
  const [state, setState] = useState<CharacterState | null>(null);
  const [catalog, setCatalog] = useState<GameCatalog>(BASE_CATALOG);
  const [loadedEraId, setLoadedEraId] = useState<string | null>(null);
  const [eraLoading, setEraLoading] = useState<boolean>(false);
  const [transitionResolving, setTransitionResolving] = useState<boolean>(false);
  const [transitionTargetJobs, setTransitionTargetJobs] = useState<JobData[]>([]);
  const [activeMinigame, setActiveMinigame] = useState<ActiveMinigameConfig | null>(null);
  const [activeMilitaryBattle, setActiveMilitaryBattle] =
    useState<MilitaryBattleSession | null>(null);
  const [pendingSurpriseBattle, setPendingSurpriseBattle] =
    useState<WartimeSurpriseEngagement | null>(null);
  const [phase, setPhase] = useState<GamePhase>('title');
  const [activeTab, setActiveTab] = useState<ActiveTab>('chronicle');
  const [navPrefs, setNavPrefs] = useState<NavigationPrefs>(() => loadNavigationPrefs());
  const [navStack, setNavStack] = useState<NavFrame[]>([]);
  const [inlineJumpLabel, setInlineJumpLabel] = useState<string | null>(null);
  const [chronicleSubTabRequest, setChronicleSubTabRequest] = useState<{
    tab: ChronicleSubTabId;
    nonce: number;
  } | null>(null);
  const [careerSubTabRequest, setCareerSubTabRequest] = useState<{
    tab: CareerSubTabId;
    nonce: number;
  } | null>(null);
  const [factionsSubTabRequest, setFactionsSubTabRequest] = useState<{
    tab: FactionsSubTabId;
    nonce: number;
  } | null>(null);
  const [lifeSubTabRequest, setLifeSubTabRequest] = useState<{
    tab: LifeSubTabId;
    nonce: number;
  } | null>(null);
  const [activitiesSubTabRequest, setActivitiesSubTabRequest] = useState<{
    tab: ActivitiesSubTabId;
    nonce: number;
  } | null>(null);
  const [pathModeRequest, setPathModeRequest] = useState<{
    mode: PathHubMode;
    subTab?: string;
    nonce: number;
  } | null>(null);
  const [lastCareerSubTab, setLastCareerSubTab] = useState<CareerSubTabId | undefined>(undefined);
  const [lastActivitiesSubTab, setLastActivitiesSubTab] = useState<ActivitiesSubTabId | undefined>(
    undefined
  );
  const [focusCodexSignal, setFocusCodexSignal] = useState(0);
  const [focusedLoreId, setFocusedLoreId] = useState<string | null>(null);
  const [dispatchIndex, setDispatchIndex] = useState(0);
  const [muted, setMuted] = useState(() => isSoundMuted());
  const [reduceMotion, setReduceMotion] = useState(() => isReduceMotionEnabled());
  const [graphicsPrefs, setGraphicsPrefs] = useState<GraphicsPreferences>(() => loadGraphicsPrefs());
  const appUpdater = useAppUpdater();
  const [openRightEra, setOpenRightEra] = useState(true);
  const [openRightLegacy, setOpenRightLegacy] = useState(false);
  const [openRightLore, setOpenRightLore] = useState(false);
  const [activeBurst, setActiveBurst] = useState<OutcomeBurstConfig | null>(null);
  const [rallyCelebration, setRallyCelebration] = useState<RallyCelebrationPayload | null>(null);
  const rallyBurstSeqRef = useRef(0);
  const [pendingPromotionShowcase, setPendingPromotionShowcase] =
    useState<PromotionShowcaseData | null>(null);
  const [activeCinematicTransition, setActiveCinematicTransition] =
    useState<GalacticCinematicTransition | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [activeEventSignal, setActiveEventSignal] = useState<EventImpactSignal | null>(null);
  const [unreadEventNotice, setUnreadEventNotice] = useState<'galactic' | 'character' | null>(null);
  const [modalFlags, dispatchModal] = useReducer(uiModalReducer, INITIAL_UI_MODAL_FLAGS);
  const makeModalSetter = useCallback(
    (key: UiModalKey) => (next: boolean | ((prev: boolean) => boolean)) => {
      if (typeof next === 'function') {
        dispatchModal({ type: 'toggle', modal: key });
      } else {
        dispatchModal({ type: 'set', modal: key, value: next });
      }
    },
    []
  );
  const hallOfFameOpen = modalFlags.hallOfFame;
  const setHallOfFameOpen = useMemo(() => makeModalSetter('hallOfFame'), [makeModalSetter]);
  const quickJumpOpen = modalFlags.quickJump;
  const setQuickJumpOpen = useMemo(() => makeModalSetter('quickJump'), [makeModalSetter]);
  const legacyPosterOpen = modalFlags.legacyPoster;
  const setLegacyPosterOpen = useMemo(() => makeModalSetter('legacyPoster'), [makeModalSetter]);
  const galacticHubOpen = modalFlags.galacticHub;
  const setGalacticHubOpen = useMemo(() => makeModalSetter('galacticHub'), [makeModalSetter]);
  const crewModalOpen = modalFlags.crewStronghold;
  const setCrewModalOpen = useMemo(() => makeModalSetter('crewStronghold'), [makeModalSetter]);
  const sabaccModalOpen = modalFlags.sabaccModal;
  const setSabaccModalOpen = useMemo(() => makeModalSetter('sabaccModal'), [makeModalSetter]);
  const forgeModalOpen = modalFlags.lightsaberForge;
  const setForgeModalOpen = useMemo(() => makeModalSetter('lightsaberForge'), [makeModalSetter]);
  const tacticalShowdownModalOpen = modalFlags.tacticalShowdown;
  const setTacticalShowdownModalOpen = useMemo(() => makeModalSetter('tacticalShowdown'), [makeModalSetter]);
  const canonDivergenceModalOpen = modalFlags.canonDivergence;
  const setCanonDivergenceModalOpen = useMemo(() => makeModalSetter('canonDivergence'), [makeModalSetter]);
  const localLoreMasterModalOpen = modalFlags.localLoreMaster;
  const setLocalLoreMasterModalOpen = useMemo(() => makeModalSetter('localLoreMaster'), [makeModalSetter]);
  const legacyOrderEchoesModalOpen = modalFlags.legacyOrderEchoes;
  const setLegacyOrderEchoesModalOpen = useMemo(() => makeModalSetter('legacyOrderEchoes'), [makeModalSetter]);
  const [legacyOrderInitialTab, setLegacyOrderInitialTab] = useState<'order' | 'echoes'>('order');
  const skillEncountersModalOpen = modalFlags.skillEncounters;
  const setSkillEncountersModalOpen = useMemo(() => makeModalSetter('skillEncounters'), [makeModalSetter]);
  const diplomaticSummitModalOpen = modalFlags.diplomaticSummit;
  const setDiplomaticSummitModalOpen = useMemo(() => makeModalSetter('diplomaticSummit'), [makeModalSetter]);
  const livingCompanionsModalOpen = modalFlags.livingCompanions;
  const setLivingCompanionsModalOpen = useMemo(() => makeModalSetter('livingCompanions'), [makeModalSetter]);
  const galacticExchangeModalOpen = modalFlags.galacticExchange;
  const setGalacticExchangeModalOpen = useMemo(() => makeModalSetter('galacticExchange'), [makeModalSetter]);
  const sagaCrawlModalOpen = modalFlags.holoCrawl;
  const setSagaCrawlModalOpen = useMemo(() => makeModalSetter('holoCrawl'), [makeModalSetter]);
  const forceDuelModalOpen = modalFlags.forceDuelModal;
  const setForceDuelModalOpen = useMemo(() => makeModalSetter('forceDuelModal'), [makeModalSetter]);
  const bountyHuntModalOpen = modalFlags.bountyModal;
  const setBountyHuntModalOpen = useMemo(() => makeModalSetter('bountyModal'), [makeModalSetter]);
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
  const setUnderworldModalOpen = useMemo(() => makeModalSetter('underworldModal'), [makeModalSetter]);
  const [forceMandoModal, setForceMandoModal] = useState<{
    open: boolean;
    tab: 'force_specs' | 'grey_force' | 'mandalorian';
  }>({ open: false, tab: 'mandalorian' });
  const storyEngineModalOpen = modalFlags.storyEngine;
  const setStoryEngineModalOpen = useMemo(() => makeModalSetter('storyEngine'), [makeModalSetter]);
  const holocronGuideOpen = modalFlags.holocronGuide;
  const setHolocronGuideOpen = useMemo(() => makeModalSetter('holocronGuide'), [makeModalSetter]);
  const releaseBriefingOpen = modalFlags.releaseNotes;
  const setReleaseBriefingOpen = useMemo(() => makeModalSetter('releaseNotes'), [makeModalSetter]);
  const [activeConquestBattle, setActiveConquestBattle] = useState<{
    stage: 'orbital_blockade' | 'ground_assault';
    planetId: string;
    planetName: string;
  } | null>(null);
  const [hallOfFameEntries, setHallOfFameEntries] = useState<HallOfFameEntry[]>(() =>
    loadHallOfFame()
  );
  const loadRequestRef = useRef(0);
  const saveTimerRef = useRef<number | null>(null);
  const pendingSaveStateRef = useRef<CharacterState | null>(null);
  const latestStateRef = useRef<CharacterState | null>(null);
  latestStateRef.current = state;
  const burstSeqRef = useRef(0);
  const burstTimerRef = useRef<number | null>(null);
  const scrollCacheRef = useRef<Record<string, number>>({});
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

  const triggerOutcomeBurst = useCallback(
    (burst: Omit<OutcomeBurstConfig, 'id'> | null) => {
      if (!burst) return;
      const next: OutcomeBurstConfig = {
        ...burst,
        id: ++burstSeqRef.current,
      };
      setActiveBurst(next);
      if (burstTimerRef.current !== null) {
        window.clearTimeout(burstTimerRef.current);
      }
      burstTimerRef.current = window.setTimeout(() => {
        burstTimerRef.current = null;
        setActiveBurst(null);
      }, 720);
    },
    []
  );

  const triggerBurstFromDiff = useCallback(
    (prev: CharacterState, next: CharacterState, context: BurstDiffContext) => {
      const burst = resolveOutcomeBurstFromDiff(
        prev,
        next,
        context,
        burstSeqRef.current + 1
      );
      if (burst) {
        triggerOutcomeBurst({ kind: burst.kind, title: burst.title, detail: burst.detail });
      }
    },
    [triggerOutcomeBurst]
  );

  const lastActionDiffRef = useRef<{
    before: CharacterState;
    after: CharacterState;
    ts: number;
  } | null>(null);

  const showFeedback = useCallback(
    (msg: string) => {
      const diff = lastActionDiffRef.current;
      if (diff && Date.now() - diff.ts < 80) {
        lastActionDiffRef.current = null;
        setFeedback(formatFeedbackWithDeltas(msg, diff.before, diff.after, catalog));
        return;
      }
      setFeedback(msg);
    },
    [catalog]
  );

  // Hydrate full dynasty saves from IndexedDB on boot & surface storage quota warnings
  useEffect(() => {
    void hydrateSaveSlotsFromIndexedDb();
    return subscribeStorageHealth((status) => {
      if (status.message && (status.mode === 'compacted' || status.mode === 'idb_only')) {
        setFeedback(status.message);
      }
    });
  }, []);

  /**
   * Dynamically fetches `data/transitions.json` + ONLY the matching
   * `data/jobs_[era_id].json` and `data/events_[era_id].json` for the active era.
   */
  const ensureEraDataLoaded = useCallback(
    async (eraId: string): Promise<GameCatalog> => {
      if (
        loadedEraId === eraId &&
        catalog.jobs.length > 0 &&
        catalog.events.length > 0 &&
        catalog.transitions.length > 0 &&
        catalog.planets.length > 0 &&
        catalog.careerMilestones.length > 0 &&
        catalog.activities.length > 0
      ) {
        return catalog;
      }
      const reqId = ++loadRequestRef.current;
      setEraLoading(true);
      try {
        const hydrated = await hydrateCatalogForEra(BASE_CATALOG, eraId);
        if (loadRequestRef.current === reqId) {
          setCatalog(hydrated);
          setLoadedEraId(eraId);
        }
        return hydrated;
      } catch (err) {
        if (loadRequestRef.current === reqId) {
          showFeedback(
            err instanceof Error
              ? err.message
              : `Unable to load era registries for ${eraId}.`
          );
        }
        return BASE_CATALOG;
      } finally {
        if (loadRequestRef.current === reqId) {
          setEraLoading(false);
        }
      }
    },
    [catalog, loadedEraId, showFeedback]
  );

  // Preload ONLY the saved character's era data if a saved datapad exists
  useEffect(() => {
    if (savedState?.eraId) {
      void ensureEraDataLoaded(savedState.eraId);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Automatically fetch new era's jobs & events whenever character crosses eras
  useEffect(() => {
    if (state?.eraId && state.eraId !== loadedEraId) {
      void ensureEraDataLoaded(state.eraId);
    }
  }, [state?.eraId, loadedEraId, ensureEraDataLoaded]);

  // Preload destination era's jobs while a Galactic Era Transition modal is open
  // so age/role requirements on every transition option display accurately
  useEffect(() => {
    const activeTransition = state?.pendingTransitionId
      ? getTransitionById(catalog, state.pendingTransitionId)
      : undefined;
    if (!activeTransition) {
      setTransitionTargetJobs([]);
      return;
    }
    let cancelled = false;
    void loadJobsForEra(activeTransition.to_era)
      .then((jobs) => {
        if (!cancelled) setTransitionTargetJobs(jobs);
      })
      .catch(() => {
        if (!cancelled) setTransitionTargetJobs([]);
      });
    return () => {
      cancelled = true;
    };
  }, [state?.pendingTransitionId, catalog]);

  useEffect(() => {
    if (!feedback) return;
    const timer = window.setTimeout(() => setFeedback(null), 4500);
    return () => window.clearTimeout(timer);
  }, [feedback]);

  const restoreScrollForPosition = useCallback((targetY: number) => {
    if (typeof window === 'undefined') return;
    const applyScroll = () => {
      try {
        window.scrollTo({ top: targetY, left: 0, behavior: 'auto' });
      } catch {
        window.scrollTo(0, targetY);
      }
      if (document.scrollingElement) {
        document.scrollingElement.scrollTop = targetY;
      }
      if (document.documentElement) {
        document.documentElement.scrollTop = targetY;
      }
      if (document.body) {
        document.body.scrollTop = targetY;
      }
    };
    applyScroll();
    window.requestAnimationFrame(() => {
      applyScroll();
      window.requestAnimationFrame(applyScroll);
    });
  }, []);

  useEffect(() => {
    document.body.dataset.state = phase;
    const prev = prevPhaseRef.current;
    prevPhaseRef.current = phase;
    // Start at top on initial page load and major screen transitions (title <-> playing <-> gameover),
    // while keeping scroll position intact when opening/closing the pause menu overlay.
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
      if (burstTimerRef.current !== null) {
        window.clearTimeout(burstTimerRef.current);
      }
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
    setMusicContext({
      phase,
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
    if (params.get('autostart') === '1' && phase === 'title') {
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

  const flushPendingSave = useCallback(() => {
    if (saveTimerRef.current !== null) {
      window.clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }
    if (pendingSaveStateRef.current) {
      saveGameState(pendingSaveStateRef.current);
      pendingSaveStateRef.current = null;
    }
  }, []);

  useEffect(() => {
    window.addEventListener('pagehide', flushPendingSave);
    window.addEventListener('beforeunload', flushPendingSave);
    return () => {
      window.removeEventListener('pagehide', flushPendingSave);
      window.removeEventListener('beforeunload', flushPendingSave);
      flushPendingSave();
    };
  }, [flushPendingSave]);

  const commitState = useCallback(
    (next: CharacterState) => {
      const prev = latestStateRef.current;
      const dedupedChronicle = dedupeChronicleEntries(next.chronicle);
      const dedupedNext =
        dedupedChronicle === next.chronicle ? next : { ...next, chronicle: dedupedChronicle };
      const safeNext = enforceAttributeHardCaps(dedupedNext);
      if (prev && prev.id === safeNext.id && prev.age === safeNext.age) {
        lastActionDiffRef.current = { before: prev, after: safeNext, ts: Date.now() };
      } else {
        lastActionDiffRef.current = null;
      }
      latestStateRef.current = safeNext;
      setState(safeNext);
      setSavedState(safeNext);
      if (!safeNext.alive) {
        if (saveTimerRef.current !== null) {
          window.clearTimeout(saveTimerRef.current);
          saveTimerRef.current = null;
        }
        pendingSaveStateRef.current = null;
        saveGameState(safeNext);
        const hof = saveHallOfFameEntry(
          buildHallOfFameEntry(safeNext, catalog, getLegacyScore(safeNext, catalog), 'fallen')
        );
        setHallOfFameEntries(hof);
        setPhase('gameover');
        return;
      }
      pendingSaveStateRef.current = safeNext;
      if (saveTimerRef.current !== null) {
        window.clearTimeout(saveTimerRef.current);
      }
      saveTimerRef.current = window.setTimeout(() => {
        saveTimerRef.current = null;
        const toSave = pendingSaveStateRef.current;
        pendingSaveStateRef.current = null;
        if (toSave) saveGameState(toSave);
      }, 350);
    },
    [catalog]
  );

  // Unified Escape and quick-jump key handling lives below after modal states are declared.

  const handleStartNew = useCallback(
    async (options: CreateCharacterOptions) => {
      playDatapadTone('hyperspace');
      const hydrated = await ensureEraDataLoaded(options.eraId);
      const fresh = createCharacter(hydrated, options);
      saveGameState(fresh);
      setSavedState(fresh);
      setState(fresh);
      scrollCacheRef.current = {};
      setNavStack([]);
      setInlineJumpLabel(null);
      setActiveTab('chronicle');
      setFeedback(null);
      setActiveEventSignal(null);
      setUnreadEventNotice(null);
      setPhase('playing');
      if (document.activeElement instanceof HTMLElement) {
        document.activeElement.blur();
      }
    },
    [ensureEraDataLoaded]
  );

  const handleContinue = useCallback(async (overrideState?: CharacterState) => {
    const target = overrideState ?? savedState;
    if (!target) return;
    playDatapadTone('confirm');
    registerProceduralStateContent(target);
    registerElectedOfficeJobFromState(target, catalog ?? undefined);
    await ensureEraDataLoaded(target.eraId);
    scrollCacheRef.current = {};
    setNavStack([]);
    setInlineJumpLabel(null);
    setSavedState(target);
    setState(target);
    setActiveTab('chronicle');
    setActiveEventSignal(null);
    setUnreadEventNotice(null);
    setPhase(target.alive ? 'playing' : 'gameover');
  }, [savedState, ensureEraDataLoaded]);

  // Step 4C Age-Up Handler: advances year +1 -> checks transitions.json FIRST -> else 65% weighted event
  const handleAgeUp = useCallback(() => {
    if (
      !state ||
      !state.alive ||
      state.pendingEventId ||
      state.pendingTransitionId ||
      state.pendingCareerMilestoneId ||
      state.electionState?.pendingResolution
    ) {
      return;
    }
    const next = ageUpYear(state, catalog);
    const ageSignal = detectAgeUpEventSignal(state, next, catalog);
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
      !next.electionState?.pendingResolution
        ? rollWartimeSurpriseEngagement(next, catalog)
        : null;
    if (surpriseAlert) {
      setPendingSurpriseBattle(surpriseAlert);
    }
    playDatapadTone(
      !next.alive
        ? 'hazard'
        : next.pendingTransitionId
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
    if (ribbonsUnlocked) {
      triggerBurstFromDiff(state, next, { source: 'activity' });
    } else if (ageSignal?.kind === 'galactic' && !next.pendingEventId && !next.pendingTransitionId) {
      triggerOutcomeBurst({
        kind: 'hyperspace',
        title: 'GALACTIC SHIFT',
        detail: ageSignal.title,
      });
    }
    commitState(next);
  }, [state, catalog, activeTab, commitState, triggerBurstFromDiff, triggerOutcomeBurst]);

  const handleRunAnnualRoutineAndAdvance = useCallback(() => {
    if (
      !state ||
      !state.alive ||
      state.prison ||
      state.pendingEventId ||
      state.pendingTransitionId ||
      state.pendingCareerMilestoneId ||
      state.electionState?.pendingResolution
    ) {
      return;
    }

    const routineRes = executeAnnualRoutine(state, catalog);
    const afterRoutine = routineRes.state;
    const next = ageUpYear(afterRoutine, catalog);
    const ageSignal = detectAgeUpEventSignal(afterRoutine, next, catalog);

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
      !next.electionState?.pendingResolution
        ? rollWartimeSurpriseEngagement(next, catalog)
        : null;
    if (surpriseAlert) {
      setPendingSurpriseBattle(surpriseAlert);
    }

    playDatapadTone(
      !next.alive
        ? 'hazard'
        : next.pendingTransitionId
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

    if (routineRes.stepsExecuted.length > 0) {
      setFeedback(`${routineRes.summary} · Advanced +1 Year (Age ${next.age})`);
    } else {
      setFeedback(`Advanced +1 Year (Age ${next.age})`);
    }

    commitState(next);
  }, [state, catalog, activeTab, commitState]);

  const handleRunSmartYears = useCallback(
    (years: number) => {
      if (
        !state ||
        !state.alive ||
        state.pendingEventId ||
        state.pendingTransitionId ||
        state.pendingCareerMilestoneId ||
        state.electionState?.pendingResolution
      ) {
        return;
      }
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
      showFeedback(sim.stopReason);
      commitState(sim.state);
    },
    [
      state,
      catalog,
      activeTab,
      commitState,
      handleRunAnnualRoutineAndAdvance,
      showFeedback,
      triggerBurstFromDiff,
    ]
  );

  const handleLaunchMilitaryDeployment = useCallback(
    (deployment: MilitaryDeploymentOption) => {
      if (!state || !state.alive || state.prison) return;
      const session = createMilitaryBattleSession(state, deployment, catalog);
      playDatapadTone('confirm');
      setActiveMilitaryBattle(session);
    },
    [state, catalog]
  );

  const handleFinishMilitaryBattle = useCallback(
    (finalSession: MilitaryBattleSession, lootDrops?: CombatLootDrop[]) => {
      if (!state) {
        return {
          outcome: 'retreat' as const,
          creditsDelta: 0,
          meritDelta: 0,
          repDelta: 0,
          warfrontNote: null,
          newMedal: null,
          injurySustained: null,
          headline: 'Battle Concluded',
          battleStats: finalSession.stats,
        };
      }
      const prevState = latestStateRef.current ?? state;
      const res = applyMilitaryBattleOutcome(prevState, finalSession, catalog);
      const lootApplied =
        lootDrops && lootDrops.length > 0
          ? applyCombatLootToCharacter(res.state, lootDrops)
          : { state: res.state, summary: '' };
      triggerBurstFromDiff(prevState, lootApplied.state, {
        source: 'military',
        passed: finalSession.outcome === 'victory',
        labelOverride: res.summary.headline,
      });
      commitState(lootApplied.state);
      showFeedback(
        lootApplied.summary
          ? `${res.summary.headline} · ${lootApplied.summary}`
          : res.summary.headline
      );
      return res.summary;
    },
    [state, catalog, commitState, showFeedback, triggerBurstFromDiff]
  );

  const handleLaunchConquestBattle = useCallback(
    (stage: 'orbital_blockade' | 'ground_assault', planetId: string, overrideState?: CharacterState) => {
      const current = overrideState ?? latestStateRef.current ?? state;
      if (!current || !current.alive || current.prison) return;
      const planet = catalog.planets.find((p) => p.id === planetId);
      const planetName = planet?.name ?? planetId;
      const defenderFactionId =
        current.sagaExpansion?.activeConquest?.defenderFactionId ??
        current.galacticState?.planetControlOverrides?.[planetId] ??
        'hostile_garrison';
      const defenderFaction = getFactionById(catalog, defenderFactionId);
      const isOrbital = stage === 'orbital_blockade';
      const deployment: MilitaryDeploymentOption = {
        id: `conquest_${stage}_${planetId}`,
        theater: isOrbital ? 'space' : 'ground',
        difficulty: isOrbital ? 'veteran' : 'elite',
        minScale: isOrbital ? 'high_command' : 'officer',
        title: isOrbital
          ? `Orbital Blockade Over ${planetName}`
          : `Planetary Ground Invasion of ${planetName}`,
        briefing: isOrbital
          ? `Shatter ${defenderFaction?.name ?? 'hostile'} orbital picket fleets above ${planetName} to open planetary drop corridors.`
          : `Lead your XCOM 2 veteran squad onto the surface of ${planetName} and seize the planetary citadel.`,
        locationName: isOrbital ? `${planetName} High Orbit` : `${planetName} Surface`,
        targetPlanetId: planetId,
        enemyFactionName: defenderFaction?.name ?? 'Planetary Defense Command',
        enemyForceName: isOrbital
          ? `${defenderFaction?.shortName ?? 'Hostile'} Orbital Blockade Fleet`
          : `${defenderFaction?.shortName ?? 'Hostile'} Citadel Garrison`,
        maxRounds: 8,
        enemyIntegrity: isOrbital ? 110 : 105,
        enemyPower: isOrbital ? 58 : 62,
        rewardCredits: isOrbital ? 7500 : 12000,
        rewardMerit: isOrbital ? 45 : 70,
        rewardRep: isOrbital ? 14 : 22,
        warfrontShift: isOrbital ? 12 : 20,
        hegemonyShift: isOrbital ? 6 : 12,
        isSurpriseEngagement: false,
      };
      const session = createMilitaryBattleSession(current, deployment, catalog);
      setConquestModal((prev) => ({ ...prev, open: false }));
      setActiveConquestBattle({ stage, planetId, planetName });
      playDatapadTone('confirm');
      setActiveMilitaryBattle(session);
    },
    [state, catalog]
  );

  const handleLaunchPlanetaryConquestFromMap = useCallback(
    (planetId: string) => {
      const current = latestStateRef.current ?? state;
      if (!current) return;
      const activeConq = current.sagaExpansion?.activeConquest;
      if (
        activeConq &&
        activeConq.planetId === planetId &&
        (activeConq.stage === 'orbital_blockade' || activeConq.stage === 'ground_assault')
      ) {
        handleLaunchConquestBattle(activeConq.stage, planetId, current);
        return;
      }
      const res = startPlanetaryConquest(current, catalog, planetId);
      if (!res.success) {
        showFeedback(res.message);
        playDatapadTone('alert');
        setConquestModal({ open: true, tab: 'conquest' });
        return;
      }
      commitState(res.state);
      showFeedback(res.message);
      handleLaunchConquestBattle('orbital_blockade', planetId, res.state);
    },
    [state, catalog, commitState, showFeedback, handleLaunchConquestBattle]
  );

  const handleSquadBattleReport = useCallback(
    (report: {
      won: boolean;
      deployedVeteranIds: string[];
      casualtyVeteranIds: string[];
      totalEnemyKills: number;
    }) => {
      const current = latestStateRef.current ?? state;
      if (!current) return;
      const res = applyXcomBattleOutcomeToSquad(current, report);
      commitState(res.state);
    },
    [state, commitState]
  );

  const handleConquestOutcome = useCallback(
    (stage: 'orbital_blockade' | 'ground_assault', won: boolean) => {
      const current = latestStateRef.current ?? state;
      if (!current) return;
      const res =
        stage === 'orbital_blockade'
          ? completeConquestOrbitalStage(current, catalog, won)
          : completeConquestGroundStage(current, catalog, won);
      commitState(res.state);
      showFeedback(res.message);
    },
    [state, catalog, commitState, showFeedback]
  );

  const handleProceedToConquestGround = useCallback(() => {
    const current = latestStateRef.current ?? state;
    const planetId =
      activeConquestBattle?.planetId ?? current?.sagaExpansion?.activeConquest?.planetId;
    if (!planetId) return;
    handleLaunchConquestBattle('ground_assault', planetId, current ?? undefined);
  }, [state, activeConquestBattle, handleLaunchConquestBattle]);

  const handleAcceptSurpriseBattle = useCallback(() => {
    if (!state || !pendingSurpriseBattle) return;
    const session = createMilitaryBattleSession(state, pendingSurpriseBattle.deployment, catalog);
    setPendingSurpriseBattle(null);
    playDatapadTone('confirm');
    setActiveMilitaryBattle(session);
  }, [state, pendingSurpriseBattle, catalog]);

  const handleDeclineSurpriseBattle = useCallback(() => {
    if (!state || !pendingSurpriseBattle) return;
    const next = declineWartimeSurpriseEngagement(state, pendingSurpriseBattle);
    setPendingSurpriseBattle(null);
    playDatapadTone('alert');
    commitState(next);
    showFeedback(`Held reserve during ${pendingSurpriseBattle.deployment.title}.`);
  }, [state, pendingSurpriseBattle, commitState, showFeedback]);

  const handleMedbayTreat = useCallback(() => {
    if (!state) return;
    const res = treatWoundsMedbay(state, catalog);
    playDatapadTone(res.success ? 'heal' : 'alert');
    if (res.success) {
      commitState(res.state);
    }
    showFeedback(res.message);
  }, [state, catalog, commitState, showFeedback]);

  const handleFastForward = useCallback(
    (years: number) => {
      if (!state || !state.alive) return;
      if (
        state.pendingEventId ||
        state.pendingTransitionId ||
        state.pendingCareerMilestoneId ||
        state.electionState?.pendingResolution
      ) {
        return;
      }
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
      showFeedback(ff.stopReason);
      commitState(ff.state);
    },
    [state, catalog, activeTab, commitState, showFeedback, triggerBurstFromDiff]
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
      showFeedback(res.message);
    },
    [state, catalog, commitState, showFeedback]
  );

  // Desktop Space shortcut is combined with tab switcher below handleSwitchTab declaration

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
        commitState(res.state);
      } else {
        playDatapadTone('alert');
      }
    },
    [state, catalog, activeTab, commitState, triggerBurstFromDiff]
  );

  // Resolves a Galactic Era Transition choice, then dynamically loads the new era's jobs & events
  const handleResolveTransition = useCallback(
    async (choiceId: string) => {
      if (!state || !state.pendingTransitionId || transitionResolving) return;
      const transition = getTransitionById(catalog, state.pendingTransitionId);
      if (!transition) return;

      setTransitionResolving(true);
      try {
        // Hydrate the destination era's jobs_[to_era].json and events_[to_era].json right now
        const nextEraCatalog = await ensureEraDataLoaded(transition.to_era);
        const result = resolveEraTransition(state, choiceId, nextEraCatalog);
        if (result.success) {
          if (result.state.alive) {
            const prevEraObj = catalog.eras.find((e) => e.id === state.eraId);
            const nextEraObj = nextEraCatalog.eras.find((e) => e.id === transition.to_era);
            setActiveCinematicTransition(
              buildEraShiftTransition({
                prevState: state,
                nextState: result.state,
                transitionDef: transition,
                prevEra: prevEraObj,
                nextEra: nextEraObj,
                catalog: nextEraCatalog,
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
          const destLore = getLoreForEra(transition.to_era, nextEraCatalog);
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
            nextEraCatalog
          );
          setActiveEventSignal(signal);
          setFeedback(null);
          if (activeTab !== 'chronicle') {
            setUnreadEventNotice('galactic');
          }
          commitState(result.state);
        }
      } finally {
        setTransitionResolving(false);
      }
    },
    [
      state,
      catalog,
      transitionResolving,
      activeTab,
      ensureEraDataLoaded,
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
          : getEventById(catalog, state.pendingEventId);
      const chosenOption = eventObj?.choices.find((c) => c.id === choiceId);
      const result = resolveEventChoice(state, choiceId, catalog);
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
        commitState(nextState);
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
          : getEventById(catalog, state.pendingEventId);
      if (!eventObj) return;
      const { state: nextState, outcomeMessage } = resolveBlueOption(state, eventObj, blueOption);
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
      commitState(nextState);
    },
    [state, catalog, commitState, triggerBurstFromDiff]
  );

  const handleApplyJob = useCallback(
    (jobId: string) => {
      if (!state) return;
      const res = applyForJob(state, jobId, catalog);
      playDatapadTone(res.success ? 'confirm' : 'alert');
      if (res.success) {
        commitState(res.state);
      }
      showFeedback(res.message);
    },
    [state, catalog, commitState, showFeedback]
  );

  const handlePromote = useCallback(
    (targetJobId?: string) => {
      if (!state) return;
      const prevJob = getJobById(catalog, state.currentJobId);
      const res = promoteCharacter(state, catalog, targetJobId);
      playDatapadTone(res.success ? 'promote' : 'alert');
      if (res.success) {
        const promotedJob = getJobById(catalog, res.state.currentJobId);
        triggerBurstFromDiff(state, res.state, {
          source: 'promotion',
          labelOverride: promotedJob
            ? `Tier ${promotedJob.rankTier} · ${promotedJob.title}`
            : undefined,
        });
        if (promotedJob && !res.state.pendingCareerMilestoneId) {
          const faction = getFactionById(catalog, res.state.factionId);
          setPendingPromotionShowcase({
            id: ++burstSeqRef.current,
            previousTitle: prevJob?.title ?? null,
            previousTier: prevJob?.rankTier ?? 0,
            newTitle: promotedJob.title,
            newTier: promotedJob.rankTier,
            salary: promotedJob.salary,
            salaryDelta: Math.max(0, promotedJob.salary - (prevJob?.salary ?? 0)),
            factionName: faction?.name ?? res.state.factionId,
            factionId: res.state.factionId,
            year: res.state.currentYear,
            category: promotedJob.rankLabel,
            forceRequired: Boolean(promotedJob.requirements?.force_sensitivity),
          });
        }
        commitState(res.state);
      }
      showFeedback(res.message);
    },
    [state, catalog, commitState, showFeedback, triggerBurstFromDiff]
  );

  const handleDismissPromotionOffer = useCallback(() => {
    if (!state || !state.pendingPromotionOffer) return;
    playDatapadTone('nav');
    commitState({
      ...state,
      pendingPromotionOffer: null,
    });
  }, [state, commitState]);

  const handleResign = useCallback(() => {
    if (!state) return;
    playDatapadTone('nav');
    const next = resignFromJob(state, catalog);
    commitState(next);
    showFeedback('Resigned from your current assignment.');
  }, [state, catalog, commitState, showFeedback]);

  const handleRetire = useCallback(() => {
    if (!state) return;
    const res = retireFromCareer(state, catalog);
    if (res.success) {
      playDatapadTone('credits');
      const hof = saveHallOfFameEntry(
        buildHallOfFameEntry(res.state, catalog, getLegacyScore(res.state, catalog), 'retired')
      );
      setHallOfFameEntries(hof);
      commitState(res.state);
    } else {
      playDatapadTone('alert');
    }
    showFeedback(res.message);
  }, [state, catalog, commitState, showFeedback]);

  const handleCommitExpansionState = useCallback(
    (next: CharacterState, message: string, tone: DatapadToneKind = 'tap') => {
      playDatapadTone(tone);
      commitState(next);
      showFeedback(message);
    },
    [commitState, showFeedback]
  );

  const handleEndRetirement = useCallback(() => {
    if (!state) return;
    playDatapadTone('confirm');
    const next = endRetirement(state);
    commitState(next);
    showFeedback('Returned to active duty — retirement pension suspended.');
  }, [state, commitState, showFeedback]);

  useEffect(() => {
    if (!rallyCelebration) return;
    const timer = window.setTimeout(() => {
      setRallyCelebration((prev) =>
        prev && prev.burstId === rallyCelebration.burstId ? null : prev
      );
    }, 3200);
    return () => window.clearTimeout(timer);
  }, [rallyCelebration]);

  const handlePoliticalAction = useCallback(
    (actionId: PoliticalActionId, billId?: string) => {
      if (!state) return;
      const res = performPoliticalAction(state, actionId, catalog, Math.random, billId);
      if (res.outcome === 'blocked') {
        playDatapadTone('alert');
        showFeedback(res.message);
        return;
      }
      playDatapadTone(
        actionId === 'vote_no_confidence'
          ? res.outcome === 'success'
            ? 'victory'
            : 'hazard'
          : actionId === 'draft_legislation'
            ? res.outcome === 'success'
              ? 'victory'
              : 'alert'
            : res.outcome === 'success'
              ? 'promote'
              : 'alert'
      );
      commitState(res.state);
      showFeedback(res.message);
    },
    [state, catalog, commitState, showFeedback]
  );

  const handleDeclareCandidacy = useCallback(
    (tierId: ElectionTierId, plankIds: string[]) => {
      if (!state) return;
      const res = declareCandidacy(state, tierId, plankIds, catalog);
      if (!res.success) {
        playDatapadTone('alert');
        showFeedback(res.message);
        return;
      }
      playDatapadTone('confirm');
      commitState(res.state);
      showFeedback(res.message);
    },
    [state, catalog, commitState, showFeedback]
  );

  const handleCampaignAction = useCallback(
    (actionId: ElectionCampaignActionId) => {
      if (!state) return;
      const res = runCampaignAction(state, actionId, catalog);
      if (!res.success) {
        playDatapadTone('alert');
        showFeedback(res.message);
        return;
      }
      if (actionId === 'rally') {
        playDatapadTone('victory');
        const campaignFactionId =
          state.electionState?.activeCampaign?.factionId ?? state.factionId;
        const factionAccent =
          getFactionById(catalog, campaignFactionId)?.accentColor ?? '#4EA8DE';
        rallyBurstSeqRef.current += 1;
        setRallyCelebration({
          burstId: rallyBurstSeqRef.current,
          pollGain: res.pollGain ?? 6,
          actionLabel: res.actionLabel ?? 'Planetary Rally',
          factionColor: factionAccent,
          applausePhrases: getRallyApplausePhrases(campaignFactionId, catalog),
        });
      } else {
        playDatapadTone('confirm');
      }
      commitState(res.state);
      showFeedback(res.message);
    },
    [state, catalog, commitState, showFeedback]
  );

  const handleWithdrawCampaign = useCallback(() => {
    if (!state) return;
    const res = withdrawFromCampaign(state, catalog);
    if (!res.success) {
      playDatapadTone('alert');
      showFeedback(res.message);
      return;
    }
    playDatapadTone('nav');
    commitState(res.state);
    showFeedback(res.message);
  }, [state, catalog, commitState, showFeedback]);

  const handleCallElectionVote = useCallback(() => {
    if (!state) return;
    const res = resolveElectionDay(state, catalog);
    if (!res.resolution) return;
    playDatapadTone(res.won ? 'victory' : 'alert');
    commitState(res.state);
  }, [state, catalog, commitState]);

  const handleDismissElectionResolution = useCallback(() => {
    if (!state) return;
    playDatapadTone('nav');
    const next = dismissPendingElectionResolution(state);
    commitState(next);
  }, [state, commitState]);

  const handleExecuteDirective = useCallback(
    (directiveId: GalacticDirectiveId, options?: GalacticDirectiveExecutionOptions) => {
      if (!state) return;
      const res = executeGalacticDirective(state, directiveId, catalog, Math.random, options);
      if (res.outcome === 'blocked') {
        playDatapadTone('alert');
        showFeedback(res.message);
        return;
      }
      playDatapadTone(
        directiveId === 'diverge_timeline'
          ? 'hyperspace'
          : res.outcome === 'success'
            ? directiveId === 'supreme_decree' ||
              directiveId === 'theater_offensive' ||
              directiveId === 'commission_superproject'
              ? 'victory'
              : 'promote'
            : 'hazard'
      );
      triggerBurstFromDiff(state, res.state, {
        source: directiveId === 'diverge_timeline' ? 'transition' : 'directive',
        passed: res.outcome === 'success',
      });
      commitState(res.state);
      showFeedback(res.message);
    },
    [state, catalog, commitState, showFeedback, triggerBurstFromDiff]
  );

  const handleExecuteJobOperation = useCallback(
    (operationId: string) => {
      if (!state) return;
      const res = executeJobOperation(state, operationId, catalog);
      if (!res.success) {
        playDatapadTone('alert');
        showFeedback(res.message);
        return;
      }
      playDatapadTone(res.passed ? 'promote' : 'hazard');
      triggerBurstFromDiff(state, res.state, {
        source: 'operation',
        passed: res.passed,
      });
      commitState(res.state);
      showFeedback(res.message);
    },
    [state, catalog, commitState, showFeedback, triggerBurstFromDiff]
  );

  const handleDefect = useCallback(
    (targetFactionId: string) => {
      if (!state) return;
      const res = defectToFaction(state, targetFactionId, catalog);
      if (res.success) {
        setActiveCinematicTransition(
          buildFactionDefectionTransition({
            prevState: state,
            nextState: res.state,
            targetFactionId,
            catalog,
            summaryMessage: res.message,
          })
        );
        commitState(res.state);
      } else {
        playDatapadTone('alert');
      }
      showFeedback(res.message);
    },
    [state, catalog, commitState, showFeedback]
  );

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
      if (!state) return;
      const hydrated = await ensureEraDataLoaded(state.eraId);
      const res = continueAsChild(state, childId, hydrated);
      if (!res.success) {
        playDatapadTone('alert');
        showFeedback(res.message);
        return;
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
      commitState(res.state);
      setActiveTab('chronicle');
      setPhase('playing');
      showFeedback(res.message);
    },
    [state, ensureEraDataLoaded, commitState, showFeedback]
  );

  const handlePurchaseAsset = useCallback(
    (assetId: string) => {
      if (!state) return;
      const res = purchaseAsset(state, assetId, catalog);
      playDatapadTone(res.success ? 'credits' : 'alert');
      if (res.success) {
        commitState(res.state);
      }
      showFeedback(res.message);
    },
    [state, catalog, commitState, showFeedback]
  );

  const handleTravelPlanet = useCallback(
    (planetId: string) => {
      if (!state) return;
      const summary = getQuickTravelSummary(state, catalog);
      const entry = summary.entries.find((e) => e.planet.id === planetId);
      if (
        !entry ||
        entry.isHomeBase ||
        !entry.reachableByFleet ||
        !state.alive ||
        Boolean(state.prison) ||
        Boolean(state.pendingEventId) ||
        Boolean(state.pendingTransitionId) ||
        Boolean(state.pendingCareerMilestoneId)
      ) {
        const fallback = travelToPlanet(state, planetId, catalog);
        if (fallback.success) {
          if (fallback.state.currentPlanetId !== state.currentPlanetId) {
            setActiveCinematicTransition(
              buildPlanetTravelTransition({
                prevState: state,
                nextState: fallback.state,
                destinationPlanetId: fallback.state.currentPlanetId,
                farePaid: Math.max(0, state.credits - fallback.state.credits),
                catalog,
                eraData: getEffectiveEraData(fallback.state, catalog),
              })
            );
          } else {
            playDatapadTone('hyperspace');
          }
          commitState(fallback.state);
          setNavPrefs((prev) => recordRecentPlanet(prev, planetId));
        } else {
          playDatapadTone('alert');
        }
        showFeedback(fallback.message);
        return;
      }

      const routeId = ensureFrontierState(state).selectedRouteId;
      const voyage = initiateHyperspaceVoyage(state, planetId, entry.fare, routeId, catalog);
      if (voyage.success) {
        if (voyage.triggeredEncounter) {
          playDatapadTone('alert');
        } else if (voyage.state.currentPlanetId !== state.currentPlanetId) {
          setActiveCinematicTransition(
            buildPlanetTravelTransition({
              prevState: state,
              nextState: voyage.state,
              destinationPlanetId: voyage.state.currentPlanetId,
              farePaid: Math.max(0, state.credits - voyage.state.credits),
              catalog,
              eraData: getEffectiveEraData(voyage.state, catalog),
            })
          );
        } else {
          playDatapadTone('hyperspace');
        }
        commitState(voyage.state);
        setNavPrefs((prev) => recordRecentPlanet(prev, planetId));
      } else {
        playDatapadTone('alert');
      }
      showFeedback(voyage.message);
    },
    [state, catalog, commitState, showFeedback]
  );

  const handlePurchaseStarship = useCallback(
    (shipId: string) => {
      if (!state) return;
      const res = purchaseStarship(state, shipId, catalog);
      if (res.success) {
        const boughtShip = catalog.starships.find((s) => s.id === shipId);
        if (boughtShip) {
          setActiveCinematicTransition(
            buildStarshipCommissionTransition({
              state: res.state,
              ship: boughtShip,
              catalog,
            })
          );
        } else {
          playDatapadTone('credits');
        }
        commitState(res.state);
      } else {
        playDatapadTone('alert');
      }
      showFeedback(res.message);
    },
    [state, catalog, commitState, showFeedback]
  );

  const handleTrainForcePower = useCallback(
    (powerId: string) => {
      if (!state) return;
      const res = trainForcePower(state, powerId, catalog);
      playDatapadTone(res.success ? 'force' : 'hazard');
      commitState(res.state);
      showFeedback(res.message);
    },
    [state, catalog, commitState, showFeedback]
  );

  // Minigame Launchers (Fun, Job Duty, Crime Heist, Prison Slice Escape)
  const handleLaunchFunMinigame = useCallback((mg: FunMinigameDef) => {
    playDatapadTone(
      mg.type === 'force_telekinesis'
        ? 'force'
        : mg.type === 'sabacc' || mg.type === 'cantina_pazaak'
          ? 'sabacc'
          : 'confirm'
    );
    setActiveMinigame({
      mode: 'fun',
      id: mg.id,
      type: mg.type,
      title: mg.name,
      subtitle: mg.description,
    });
  }, []);

  const handleLaunchJobMinigame = useCallback((mg: JobMinigameDef) => {
    playDatapadTone('confirm');
    setActiveMinigame({
      mode: 'job',
      id: mg.id,
      type: mg.type,
      title: mg.title,
      subtitle: mg.subtitle,
    });
  }, []);

  const handleLaunchCrimeMinigame = useCallback((crime: CrimeSidegig) => {
    playDatapadTone('crime');
    setActiveMinigame({
      mode: 'crime',
      id: crime.id,
      type: crime.minigameType,
      title: crime.name,
      subtitle: 'Win this minigame for a +24 heist skill bonus!',
    });
  }, []);

  const handleLaunchEscapeSlice = useCallback(() => {
    if (!state?.prison) return;
    playDatapadTone('crime');
    setActiveMinigame({
      mode: 'escape',
      id: 'escape_slice',
      type: 'slicer_override',
      title: `Breakout: ${state.prison.facilityName}`,
      subtitle: 'Repeat the 4-node security cipher to drop the ray shields!',
    });
  }, [state?.prison]);

  const handleCompleteMinigame = useCallback(
    (result: { won: boolean; score: number }) => {
      if (!state || !activeMinigame) {
        setActiveMinigame(null);
        return;
      }
      const res = applyMinigameOutcome(
        state,
        {
          mode: activeMinigame.mode,
          id: activeMinigame.id,
          title: activeMinigame.title,
          won: result.won,
          score: result.score,
        },
        catalog
      );
      playDatapadTone(result.won ? 'victory' : !res.state.alive ? 'hazard' : 'alert');
      setActiveMinigame(null);
      commitState(res.state);
      showFeedback(res.message);
    },
    [state, activeMinigame, catalog, commitState, showFeedback]
  );

  // Crime & Prison Direct Handlers
  const handleCommitCrimeQuick = useCallback(
    (crimeId: string) => {
      if (!state) return;
      const res = commitCrimeSidegig(state, crimeId, catalog, 0);
      playDatapadTone(res.success ? 'credits' : res.state.alive ? 'crime' : 'hazard');
      commitState(res.state);
      showFeedback(res.message);
    },
    [state, catalog, commitState, showFeedback]
  );

  const handleServePrisonLabor = useCallback(() => {
    if (!state) return;
    const res = servePrisonLabor(state, catalog);
    playDatapadTone(res.success ? 'train' : 'alert');
    if (res.success) {
      commitState(res.state);
    }
    showFeedback(res.message);
  }, [state, catalog, commitState, showFeedback]);

  const handleAttemptEscape = useCallback(
    (method: 'bribe' | 'riot') => {
      if (!state) return;
      const res = attemptPrisonEscape(state, method, catalog);
      playDatapadTone(res.success ? 'hyperspace' : res.state.alive ? 'hazard' : 'alert');
      commitState(res.state);
      showFeedback(res.message);
    },
    [state, catalog, commitState, showFeedback]
  );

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
    if (saveTimerRef.current !== null) {
      window.clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }
    pendingSaveStateRef.current = null;
    clearGameState();
    scrollCacheRef.current = {};
    setNavStack([]);
    setInlineJumpLabel(null);
    setSavedState(null);
    setState(null);
    setActiveMinigame(null);
    setFeedback(null);
    setPhase('title');
  }, []);

  const currentEra = useMemo(
    () => (state ? getEffectiveEraData(state, catalog) : undefined),
    [catalog, state]
  );
  const currentFaction = useMemo(
    () => (state ? getFactionById(catalog, state.factionId) : undefined),
    [catalog, state]
  );
  const pendingTransition = useMemo(
    () => (state ? getTransitionById(catalog, state.pendingTransitionId) : undefined),
    [catalog, state]
  );
  const pendingCareerMilestone = useMemo(
    () => (state ? getCareerMilestoneById(catalog, state.pendingCareerMilestoneId) : undefined),
    [catalog, state]
  );
  const pendingEvent = useMemo(
    () =>
      state
        ? state.pendingProceduralEvent && state.pendingProceduralEvent.id === state.pendingEventId
          ? state.pendingProceduralEvent
          : getEventById(catalog, state.pendingEventId)
        : undefined,
    [catalog, state]
  );
  const relevantLoreDispatches = useMemo(
    () => (state ? getRelevantLoreEntries(state, catalog) : []),
    [catalog, state]
  );
  const activeDispatchIndex =
    relevantLoreDispatches.length > 0 ? dispatchIndex % relevantLoreDispatches.length : 0;
  const topLoreDispatch = relevantLoreDispatches[activeDispatchIndex];

  const closeAllNavigationModals = useCallback((clearTrail = false) => {
    setQuickJumpOpen(false);
    setLegacyPosterOpen(false);
    setGalacticHubOpen(false);
    setCrewModalOpen(false);
    setSabaccModalOpen(false);
    setForgeModalOpen(false);
    setTacticalShowdownModalOpen(false);
    setCanonDivergenceModalOpen(false);
    setLocalLoreMasterModalOpen(false);
    setLegacyOrderEchoesModalOpen(false);
    setSkillEncountersModalOpen(false);
    setDiplomaticSummitModalOpen(false);
    setLivingCompanionsModalOpen(false);
    setGalacticExchangeModalOpen(false);
    setSagaCrawlModalOpen(false);
    setForceDuelModalOpen(false);
    setBountyHuntModalOpen(false);
    setConvoyOpsModal((prev) => ({ ...prev, open: false }));
    setHallOfFameOpen(false);
    setDynastyModal((prev) => ({ ...prev, open: false }));
    setConquestModal((prev) => ({ ...prev, open: false }));
    setUnderworldModalOpen(false);
    setForceMandoModal((prev) => ({ ...prev, open: false }));
    setStoryEngineModalOpen(false);
    setHolocronGuideOpen(false);
    setReleaseBriefingOpen(false);
    if (clearTrail) {
      setNavStack([]);
      setInlineJumpLabel(null);
    }
  }, []);

  const handleToggleShowAllUnlocked = useCallback(() => {
    playDatapadTone('nav');
    setNavPrefs((prev) => {
      const next: NavigationPrefs = { ...prev, showAllUnlocked: !prev.showAllUnlocked };
      saveNavigationPrefs(next);
      return next;
    });
  }, []);

  const handleToggleDisableTabSwipe = useCallback(() => {
    playDatapadTone('nav');
    setNavPrefs((prev) => {
      const next: NavigationPrefs = { ...prev, disableTabSwipe: !prev.disableTabSwipe };
      saveNavigationPrefs(next);
      return next;
    });
  }, []);

  const handleToggleBookmarkPlanet = useCallback((planetId: string) => {
    playDatapadTone('tap');
    setNavPrefs((prev) => toggleBookmarkedPlanet(prev, planetId));
  }, []);

  const handleSwitchTab = useCallback(
    (
      tabInput: PrimaryTabId | LegacyTabId,
      options?: {
        preserveNavStack?: boolean;
        targetSubTab?: string;
        scrollY?: number;
        scrollTargetId?: string;
      }
    ) => {
      const tab = migrateLegacyTabId(tabInput);
      playDatapadTone('nav');
      if (
        document.activeElement instanceof HTMLElement &&
        document.activeElement !== document.body
      ) {
        document.activeElement.blur();
      }
      if (typeof window !== 'undefined') {
        const curSub = navPrefs.lastSubTabs[activeTab] ?? 'default';
        scrollCacheRef.current[`${activeTab}:${curSub}`] = window.scrollY;
      }
      if (!options?.preserveNavStack) {
        setNavStack([]);
        setInlineJumpLabel(null);
      }
      if (tabInput === 'career') {
        const mapped = options?.targetSubTab ?? 'duty';
        setPathModeRequest({ mode: 'career', subTab: mapped, nonce: Date.now() });
        if (!options?.targetSubTab) {
          setNavPrefs((prev) => saveLastSubTab(prev, 'path', mapped));
        }
      } else if (tabInput === 'activities') {
        const mapped = options?.targetSubTab ?? 'planet';
        setPathModeRequest({ mode: 'ops', subTab: mapped, nonce: Date.now() });
        if (!options?.targetSubTab) {
          setNavPrefs((prev) => saveLastSubTab(prev, 'path', mapped));
        }
      }
      if (options?.targetSubTab) {
        if (tab === 'chronicle') {
          setNavPrefs((prev) => saveLastSubTab(prev, tab, options.targetSubTab!));
          setChronicleSubTabRequest({ tab: options.targetSubTab as ChronicleSubTabId, nonce: Date.now() });
        } else if (
          tabInput === 'career' ||
          (tab === 'path' &&
            (options.targetSubTab === 'duty' ||
              options.targetSubTab === 'jobs' ||
              options.targetSubTab === 'sovereignty' ||
              options.targetSubTab === 'supremacy' ||
              options.targetSubTab === 'syndicate' ||
              options.targetSubTab === 'fleet_covert' ||
              options.targetSubTab === 'active' ||
              options.targetSubTab === 'market'))
        ) {
          const mappedCareerTab: CareerSubTabId =
            options.targetSubTab === 'active'
              ? 'duty'
              : options.targetSubTab === 'market'
                ? 'jobs'
                : (options.targetSubTab as CareerSubTabId);
          setNavPrefs((prev) => saveLastSubTab(prev, 'path', mappedCareerTab));
          setPathModeRequest({ mode: 'career', subTab: mappedCareerTab, nonce: Date.now() });
          setCareerSubTabRequest({ tab: mappedCareerTab, nonce: Date.now() });
          setLastCareerSubTab(mappedCareerTab);
        } else if (tabInput === 'activities' || tab === 'path') {
          setNavPrefs((prev) => saveLastSubTab(prev, 'path', options.targetSubTab!));
          setPathModeRequest({ mode: 'ops', subTab: options.targetSubTab, nonce: Date.now() });
          setActivitiesSubTabRequest({ tab: options.targetSubTab as ActivitiesSubTabId, nonce: Date.now() });
          setLastActivitiesSubTab(options.targetSubTab as ActivitiesSubTabId);
        } else if (tab === 'galaxy') {
          setNavPrefs((prev) => saveLastSubTab(prev, tab, options.targetSubTab!));
          setFactionsSubTabRequest({ tab: options.targetSubTab as FactionsSubTabId, nonce: Date.now() });
        } else if (tab === 'self') {
          setNavPrefs((prev) => saveLastSubTab(prev, tab, options.targetSubTab!));
          setLifeSubTabRequest({ tab: options.targetSubTab as LifeSubTabId, nonce: Date.now() });
        }
      }
      setActiveTab(tab);
      if (tab === 'chronicle') {
        setUnreadEventNotice(null);
      }
      if (options?.scrollTargetId) {
        const targetId = options.scrollTargetId;
        window.setTimeout(() => {
          document.getElementById(targetId)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }, 140);
      } else {
        const targetY = options?.scrollY ?? 0;
        restoreScrollForPosition(targetY);
      }
    },
    [activeTab, navPrefs.lastSubTabs, restoreScrollForPosition]
  );

  const handleSubTabChange = useCallback(
    (tab: PrimaryTabId, nextSubTab: string) => {
      const prevSubTab = navPrefs.lastSubTabs[tab] ?? 'default';
      if (typeof window !== 'undefined') {
        scrollCacheRef.current[`${tab}:${prevSubTab}`] = window.scrollY;
      }
      setNavPrefs((prev) => saveLastSubTab(prev, tab, nextSubTab));
      restoreScrollForPosition(0);
    },
    [navPrefs.lastSubTabs, restoreScrollForPosition]
  );

  const handleChronicleSubTabChange = useCallback(
    (sub: ChronicleSubTabId) => handleSubTabChange('chronicle', sub),
    [handleSubTabChange]
  );

  const handleLifeSubTabChange = useCallback(
    (sub: LifeSubTabId) => handleSubTabChange('self', sub),
    [handleSubTabChange]
  );

  const handleFactionsSubTabChange = useCallback(
    (sub: FactionsSubTabId) => handleSubTabChange('galaxy', sub),
    [handleSubTabChange]
  );

  const handleOpenLoreInCodex = useCallback(
    (loreId: string) => {
      playDatapadTone('tap');
      setFocusedLoreId(loreId);
      setFocusCodexSignal((n) => n + 1);
      handleSwitchTab('chronicle', { targetSubTab: 'lore_codex' });
    },
    [handleSwitchTab]
  );

  // Desktop keyboard shortcuts: [Space] to advance +1 year, [1]-[4] to switch Datapad tabs
  useEffect(() => {
    const onGlobalShortcut = (e: KeyboardEvent) => {
      if (phase !== 'playing' || activeMinigame || !state?.alive) return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const el = document.activeElement as HTMLElement | null;
      const tag = el?.tagName;
      if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;

      if (e.key >= '1' && e.key <= '4') {
        const tabOrder: ActiveTab[] = ['chronicle', 'self', 'path', 'galaxy'];
        const target = tabOrder[Number(e.key) - 1];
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

  const handleOpenTravel = useCallback(() => {
    if (state && state.age < 17 && !navPrefs.showAllUnlocked) {
      playDatapadTone('alert');
      showFeedback('Interstellar travel unlocks at Age 17 (or disable Stage Filter in Menu).');
      return;
    }
    handleSwitchTab('self', { targetSubTab: 'travel' });
  }, [state, navPrefs.showAllUnlocked, handleSwitchTab, showFeedback]);

  const handleOpenVenues = useCallback(() => {
    handleSwitchTab('life', { targetSubTab: 'shop' });
  }, [handleSwitchTab]);

  const handleJumpToLifeSection = useCallback(
    (
      subTab: LifeSubTabId,
      elementId?: string,
      preserveNavStack = false
    ) => {
      handleSwitchTab('life', {
        preserveNavStack,
        targetSubTab: subTab,
        scrollTargetId: elementId,
      });
    },
    [handleSwitchTab]
  );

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
      setInlineJumpLabel(null);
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

      const wasHubOpen = galacticHubOpen;
      const originScrollY = typeof window !== 'undefined' ? window.scrollY : 0;
      const originSubTab = navPrefs.lastSubTabs[activeTab];
      let nextStack = pushNavFrame(navStack, {
        kind: 'tab',
        tab: activeTab,
        subTab: originSubTab,
        scrollY: originScrollY,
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
          handleJumpToLifeSection('family_daily', 'life-living-companions', true);
          break;
        case 'galactic_exchange':
          setInlineJumpLabel(actionTitle);
          handleJumpToLifeSection('trade_market', 'life-galactic-exchange', true);
          break;
        case 'saga_crawl':
          setInlineJumpLabel(actionTitle);
          handleSwitchTab('chronicle', {
            preserveNavStack: true,
            targetSubTab: 'saga_crawl',
            scrollTargetId: 'story-saga-holocron',
          });
          break;
        case 'force_duel':
          setInlineJumpLabel(null);
          setForceDuelModalOpen(true);
          break;
        case 'bounty_hunt':
          setInlineJumpLabel(null);
          setBountyHuntModalOpen(true);
          break;
        case 'galaxy_map':
          setInlineJumpLabel(actionTitle);
          handleSwitchTab('factions', {
            preserveNavStack: true,
            targetSubTab: 'galaxy_sieges',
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
          handleJumpToLifeSection('trade_market', 'frontier-smuggling-board', true);
          break;
        case 'black_market_auction':
          setInlineJumpLabel(actionTitle);
          handleJumpToLifeSection('trade_market', 'frontier-shadow-auction', true);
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
          handleJumpToLifeSection('travel', 'life-travel', true);
          break;
        case 'ship_quarters':
          setInlineJumpLabel(actionTitle);
          handleJumpToLifeSection('ships', 'frontier-starship-quarters', true);
          break;
        case 'personal_stories':
          setInlineJumpLabel(actionTitle);
          handleJumpToLifeSection('family_daily', 'frontier-personal-arcs', true);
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
      navPrefs.lastSubTabs,
      navStack,
      handleSwitchTab,
      handleJumpToLifeSection,
    ]
  );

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
        setForceDuelModalOpen(true);
      }
    },
    [state, catalog, commitState, showFeedback]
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
    (heirState: CharacterState, targetEraId: string) => {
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
      setUnderworldModalOpen(false);
      setForceMandoModal((prev) => ({ ...prev, open: false }));
      setActiveConquestBattle(null);
      setGalacticHubOpen(false);
      setCrewModalOpen(false);
      setSabaccModalOpen(false);
      setForgeModalOpen(false);
      setTacticalShowdownModalOpen(false);
      setCanonDivergenceModalOpen(false);
      setLocalLoreMasterModalOpen(false);
      setLegacyOrderEchoesModalOpen(false);
      setSkillEncountersModalOpen(false);
      setDiplomaticSummitModalOpen(false);
      setLivingCompanionsModalOpen(false);
      setGalacticExchangeModalOpen(false);
      setSagaCrawlModalOpen(false);
      setForceDuelModalOpen(false);
      setBountyHuntModalOpen(false);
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
      commitState(heirState);
      setActiveTab('chronicle');
      setPhase('playing');
      void ensureEraDataLoaded(targetEraId);
      showFeedback(`Generation ${heirState.generation ?? 2} begins: ${heirState.name}!`);
    },
    [state, catalog, commitState, ensureEraDataLoaded, showFeedback]
  );

  const quickJumpDestinations: QuickJumpDestination[] = useMemo(() => {
    const categoryLabelById = Object.fromEntries(
      GAME_ACTION_CATEGORIES.map((c) => [c.id, c.label])
    ) as Record<string, string>;

    const actionEntries: QuickJumpDestination[] = ALL_GAME_ACTION_IDS.map((actionId) => {
      const meta = GAME_ACTION_CATALOG[actionId];
      return {
        id: `jump-${actionId}`,
        actionId,
        label: meta.title,
        hint: meta.hint,
        category: categoryLabelById[meta.category] ?? 'All Actions',
        keywords: `${meta.title} ${meta.hint} ${meta.keywords}`,
        action: () => handleGalacticHubAction(actionId),
      };
    });

    return [
      {
        id: 'jump-release-314',
        label: "What's New in v3.1.4",
        hint: 'Expanded military branches, 5-pillar upgrades, new artwork, and perks',
        category: 'Version 3.1.4',
        keywords: 'version 3.1.4 changelog patch notes release briefing military upgrades artwork',
        action: () => setReleaseBriefingOpen(true),
      },
      {
        id: 'jump-real-estate',
        label: 'Real Estate, Homes & Household',
        hint: 'Buy or lease homes, rent to tenants, furnish rooms & host household nights',
        category: 'Life & Home',
        keywords: 'real estate home house apartment estate rent tenant furnish household dinner steward',
        action: () => handleSwitchTab('self', { targetSubTab: 'family', scrollTargetId: 'life-real-estate' }),
      },
      {
        id: 'jump-ship-operations',
        label: 'Starship Deck, Duty Stations & Errands',
        hint: 'Upgrade deck rooms Tier I–III, assign crew stations & run ship errands',
        category: 'Travel & Fleet',
        keywords: 'starship ship interior deck room upgrade crew duty station pilot errands cargo',
        action: () => handleSwitchTab('self', { targetSubTab: 'ships' }),
      },
      {
        id: 'jump-rackets-cantina',
        label: 'Cantina Life & Underworld Rackets',
        hint: 'Buy spacer rounds for rumors, bond regulars, play live sets & run syndicate rackets',
        category: 'Market & Cantina',
        keywords: 'cantina rumors regulars stage set underworld syndicate rackets skim lay low sabacc',
        action: () => handleSwitchTab('self', { targetSubTab: 'shop', scrollTargetId: 'life-rackets-cantina' }),
      },
      {
        id: 'jump-mentors-rivals',
        label: 'Mentors, Apprentices & Rival Arcs',
        hint: 'Pass 4-stage Master Trials, train Apprentices under doctrines & resolve Rival chapters',
        category: 'Path & Force',
        keywords: 'mentor master trial apprentice doctrine joint mission rival nemesis truce showdown',
        action: () => handleSwitchTab('path', { targetSubTab: 'force_stories', scrollTargetId: 'path-mentorship-rivals' }),
      },
      {
        id: 'jump-galactic-hub',
        label: 'All Actions Quick Menu',
        hint: 'Browse all 29 major activities, battles, ships, and legacy options',
        category: 'Quick Menu',
        keywords: 'all actions menu hub crew lightsaber forge duel bounty sabacc convoy spy dynasty',
        action: () => setGalacticHubOpen(true),
      },
      ...actionEntries,
      {
        id: 'jump-chronicle',
        label: 'Story & Life Log',
        hint: 'Read your life history, era guide, lore codex, and net-worth chart',
        category: 'Main Tabs',
        keywords: 'story log chronicle almanac weather economy history codex lore',
        action: () => handleSwitchTab('chronicle'),
      },
      {
        id: 'jump-career',
        label: 'Jobs, Business & Leadership',
        hint: 'Apply for jobs, earn promotions, run businesses, and command fleets',
        category: 'Main Tabs',
        keywords: 'jobs career business owner venue promotion salary politics senate leadership',
        action: () => handleSwitchTab('career'),
      },
      {
        id: 'jump-activities',
        label: 'Daily Actions, Combat & Force',
        hint: 'Do local planet activities, training, Force paths, and deep space runs',
        category: 'Main Tabs',
        keywords: 'actions activities missions stories rivals bounties adventures force training',
        action: () => handleSwitchTab('activities'),
      },
      {
        id: 'jump-factions',
        label: 'Galaxy Map, Wars & Factions',
        hint: 'Check faction standing, defect, vote in the Senate, and track timeline eras',
        category: 'Main Tabs',
        keywords: 'galaxy faction allegiance defect reputation jedi sith republic empire senate',
        action: () => handleSwitchTab('factions'),
      },
      {
        id: 'jump-life',
        label: 'Life, Family, Ships & Market',
        hint: 'Manage relationships, housing, starships, trading, gear, and heirs',
        category: 'Main Tabs',
        keywords: 'life family ships travel trade market shop gear crime heirs',
        action: () => handleSwitchTab('life'),
      },
      {
        id: 'jump-graphics-settings',
        label: 'Graphics Settings & Color Schemes',
        hint: 'Switch Star Wars color palettes, accents, layout density, card style, and visual effects',
        category: 'System',
        keywords: 'graphics display theme color scheme palette sith jedi imperial mandalorian density compact glass solid minimal starfield vfx appearance',
        action: () => setPhase('paused'),
      },
      {
        id: 'jump-app-updates',
        label: 'Check for App Updates',
        hint: 'Download over-the-air updates from GitHub Releases or refresh your PWA',
        category: 'System',
        keywords: 'update ota download version github release refresh pwa apk upgrade',
        action: () => setPhase('paused'),
      },
      {
        id: 'jump-menu-settings',
        label: 'Save, Load & Settings Menu',
        hint: 'Manage save slots, audio controls, or start a new character',
        category: 'System',
        keywords: 'save load settings pause menu audio mute sound new life',
        action: () => setPhase('paused'),
      },
    ];
  }, [handleGalacticHubAction, handleSwitchTab]);

  const currentJob = useMemo(
    () => (state ? getJobById(catalog, state.currentJobId) : undefined),
    [catalog, state]
  );

  const datapadMode: DatapadVisualMode = useMemo(
    () => (state ? getDatapadVisualMode(state, activeEventSignal, catalog) : 'normal'),
    [state, activeEventSignal, catalog]
  );

  const atmosphere = useMemo(
    () => (state ? resolveGalacticAtmosphere(state, catalog) : null),
    [state, catalog]
  );

  useEffect(() => {
    if (phase !== 'playing' || !atmosphere) {
      stopPlanetaryAmbience();
      return;
    }
    const label = (atmosphere.biomeName || '').toLowerCase();
    let biome: PlanetaryAmbienceBiome = 'bridge';
    if (label.includes('desert') || label.includes('dune') || label.includes('arid') || label.includes('tatooine')) {
      biome = 'desert';
    } else if (label.includes('ice') || label.includes('glacial') || label.includes('frost') || label.includes('hoth')) {
      biome = 'ice';
    } else if (label.includes('forest') || label.includes('jungle') || label.includes('swamp') || label.includes('meadow')) {
      biome = 'forest';
    } else if (label.includes('volcan') || label.includes('lava') || label.includes('forge') || label.includes('mustafar')) {
      biome = 'volcanic';
    } else if (label.includes('unknown') || label.includes('deep space') || label.includes('void') || label.includes('nebula')) {
      biome = 'unknown';
    } else if (label.includes('cantina') || label.includes('underworld') || label.includes('smuggl') || label.includes('shadow')) {
      biome = 'cantina';
    } else if (label.includes('core') || label.includes('ecumenopolis') || label.includes('city') || label.includes('metropolis')) {
      biome = 'core';
    }
    setPlanetaryAmbience(biome);
    return () => {
      stopPlanetaryAmbience();
    };
  }, [phase, atmosphere]);

  const activeJobTheme = useMemo(
    () => resolveJobThemeProfile(state, catalog),
    [state, catalog]
  );

  const effectiveJobTheme = graphicsPrefs.jobThemeEnabled ? activeJobTheme : null;

  const effectiveAtmosphere = useMemo(
    () =>
      atmosphere
        ? buildEffectiveAtmosphere(atmosphere, graphicsPrefs, effectiveJobTheme)
        : null,
    [atmosphere, graphicsPrefs, effectiveJobTheme]
  );

  useEffect(() => {
    applyGraphicsPrefsToDocument(graphicsPrefs, atmosphere, effectiveJobTheme);
  }, [graphicsPrefs, atmosphere, effectiveJobTheme]);

  const handleStudyLore = useCallback(
    (loreId: string) => {
      if (!state) return;
      const res = studyLoreEntry(state, loreId, catalog);
      playDatapadTone(res.success ? (res.newlyUnlockedPerks.length > 0 ? 'promote' : 'confirm') : 'alert');
      if (res.success) {
        commitState(res.state);
      }
      showFeedback(res.message);
    },
    [state, catalog, commitState, showFeedback]
  );

  const handleChangeGraphicsPrefs = useCallback(
    (patch: Partial<GraphicsPreferences>) => {
      setGraphicsPrefs((prev) => saveGraphicsPrefs({ ...prev, ...patch }));
    },
    []
  );

  const handleResetGraphicsPrefs = useCallback(() => {
    setGraphicsPrefs(resetGraphicsPrefs());
  }, []);

  const themeStyle = useMemo(
    () =>
      effectiveAtmosphere
        ? ({
            '--theme-accent': effectiveAtmosphere.accentHex,
            '--theme-accent-rgb': effectiveAtmosphere.accentRgb,
            '--theme-secondary': effectiveAtmosphere.secondaryHex,
            '--theme-secondary-rgb': effectiveAtmosphere.secondaryRgb,
          } as React.CSSProperties)
        : undefined,
    [effectiveAtmosphere]
  );

  const legacyScore = useMemo(
    () => (state ? getLegacyScore(state, catalog) : 0),
    [state, catalog]
  );

  const diplomacyMod = useMemo(
    () => (state ? getWarAndDiplomacyEconomyModifiers(state) : { activeTradePacts: 0, activeWars: 0 }),
    [state]
  );

  const tabBadges = useMemo(
    () => (state ? computeTabBadges(state, catalog, unreadEventNotice) : null),
    [state, catalog, unreadEventNotice]
  );

  const nextTurnDirective = useMemo(
    () => (state ? computeNextTurnDirective(state, catalog) : null),
    [state, catalog]
  );

  const prioritySuggestions = useMemo(
    () => (state ? computePrioritySuggestions(state, catalog, nextTurnDirective?.id) : []),
    [state, catalog, nextTurnDirective]
  );

  const lifeStageProfile = useMemo(
    () => (state ? getLifeStageProfile(state, Boolean(navPrefs.showAllUnlocked)) : null),
    [state, navPrefs.showAllUnlocked]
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
    <div
      data-testid="datapad-shell"
      data-datapad-mode={datapadMode}
      data-theme-biome={activeAtmosphere.biomeName}
      data-color-scheme={graphicsPrefs.colorScheme}
      data-job-theme={isJobThemeActive && effectiveJobTheme ? effectiveJobTheme.id : 'classic'}
      style={themeStyle}
      className={`relative min-h-[100dvh] w-full text-[#E6EDF5] overflow-x-clip flex flex-col datapad-shell m-0 sm:m-2 rounded-none sm:rounded-2xl ${datapadModeClass}`}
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
        className={`relative lg:sticky lg:top-0 z-30 android-top-bar border-b ${
          isJobThemeActive ? 'border-[var(--theme-accent-border,rgba(217,138,43,0.45))]' : headerBorderClass
        } holo-glass-bar transition-colors`}
      >
        <div className="mx-auto flex h-[52px] w-full max-w-7xl items-center justify-between gap-2 sm:gap-4 px-3 sm:px-6">
          <div className="flex items-center gap-2.5 min-w-0">
            <DatapadEmblem className="w-6 h-6 shrink-0 hidden sm:block" />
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
                <span className="text-[var(--theme-accent,#D98A2B)] font-semibold">
                  {formatGalacticYear(state.currentYear)}
                </span>
                {' · '}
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
              <PWAInstallButton compact />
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
                aria-label="Open Command Sheet"
                className="min-h-[38px] px-3 inline-flex items-center justify-center gap-1.5 rounded-md border border-[var(--theme-border,rgba(255,255,255,0.14))] bg-[var(--theme-surface,#11151B)] text-[#ECEFF4] hover:border-[var(--theme-accent,#D98A2B)] text-xs font-semibold whitespace-nowrap shrink-0"
              >
                <Search className="w-3.5 h-3.5 text-[var(--theme-accent,#D98A2B)] shrink-0" aria-hidden="true" />
                <span>Commands</span>
              </button>
            </div>

            <button
              type="button"
              data-testid="mobile-command-sheet-btn"
              onClick={() => {
                playDatapadTone('nav');
                setQuickJumpOpen(true);
              }}
              aria-label="Open Quick Actions and Search"
              className="lg:hidden min-h-[44px] min-w-[44px] px-2.5 inline-flex items-center justify-center gap-1 rounded-md border border-[var(--theme-border,rgba(255,255,255,0.14))] bg-[var(--theme-surface,#11151B)] text-[#ECEFF4] hover:border-[var(--theme-accent,#D98A2B)] text-xs font-semibold whitespace-nowrap shrink-0"
            >
              <Search className="w-4 h-4 text-[var(--theme-accent,#D98A2B)] shrink-0" aria-hidden="true" />
              <span className="hidden xs:inline">Find</span>
            </button>

            <button
              type="button"
              data-testid="open-system-menu-btn"
              onClick={() => {
                playDatapadTone('nav');
                setPhase('paused');
              }}
              aria-label="Open Tactical System Menu"
              className="min-h-[44px] px-3 inline-flex items-center justify-center gap-1.5 rounded-md border border-[var(--theme-border,rgba(255,255,255,0.14))] bg-[var(--theme-surface,#11151B)] text-[#ECEFF4] hover:border-[var(--theme-accent,#D98A2B)] text-xs font-semibold whitespace-nowrap shrink-0"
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

        {/* Mobile & Desktop Career Terminal Identity Bar (Visible whenever an active Job UI Theme is running) */}
        {isJobThemeActive && effectiveJobTheme && currentJob && (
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
          <aside className="hidden lg:block lg:col-span-4 xl:col-span-3 lg:sticky lg:top-16">
            <Suspense fallback={<div className="rounded-lg border border-white/[0.1] bg-[#11151B] p-4 text-xs font-mono-tabular text-[#96A3B3]">Loading vitals...</div>}>
              <VitalsSidebar
                state={state}
                catalog={catalog}
                onAgeUp={handleAgeUp}
                onFastForward={handleFastForward}
                onMedbayTreat={handleMedbayTreat}
                showDesktopAgeButton
                recentEventSignal={activeEventSignal}
              />
            </Suspense>
          </aside>

          {/* Center Primary Workspace */}
          <div className="lg:col-span-8 xl:col-span-6 datapad-stack min-w-0">
            {/* Mobile Compact Collapsible Vitals Ribbon */}
            <Suspense fallback={null}>
              <TacticalVitalsRibbon
                state={state}
                catalog={catalog}
                showAllUnlocked={Boolean(navPrefs.showAllUnlocked)}
                onAgeUp={handleAgeUp}
                onFastForward={handleFastForward}
                onMedbayTreat={handleMedbayTreat}
                recentEventSignal={activeEventSignal}
              />
            </Suspense>

            {/* Desktop 4-Tab Tactical Navigation */}
            <nav
              aria-label="Primary tactical sections"
              className="hidden lg:grid grid-cols-4 gap-1 rounded-lg border border-[var(--theme-border,rgba(214,224,236,0.12))] bg-[var(--theme-surface-alt,#0F1319)] p-1 transition-colors"
            >
              {(
                [
                  {
                    id: 'chronicle',
                    label: stageTabLabels.chronicle,
                    icon: BookOpen,
                  },
                  {
                    id: 'self',
                    label: stageTabLabels.self,
                    icon: Heart,
                  },
                  {
                    id: 'path',
                    label: stageTabLabels.path,
                    icon: Briefcase,
                  },
                  {
                    id: 'galaxy',
                    label: stageTabLabels.galaxy,
                    icon: Compass,
                  },
                ] as Array<{ id: PrimaryTabId; label: string; icon: React.ComponentType<{ className?: string }> }>
              ).map((tab) => {
                const Icon = tab.icon;
                const active = activeTab === tab.id;
                const badge = tabBadges?.[tab.id];
                return (
                  <button
                    key={tab.id}
                    type="button"
                    data-testid={`desktop-tab-${tab.id}`}
                    onClick={() => handleSwitchTab(tab.id)}
                    aria-current={active ? 'page' : undefined}
                    className={`min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-md text-sm font-semibold transition-colors whitespace-nowrap ${
                      active
                        ? 'bg-[var(--theme-accent,#D98A2B)] text-[#090B0E]'
                        : 'text-[#96A3B3] hover:text-[#ECEFF4] hover:bg-white/[0.04]'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>{tab.label}</span>
                    {badge && badge.count > 0 && badge.label && (
                      <span
                        data-testid={`desktop-tab-badge-${tab.id}`}
                        className={`font-mono-tabular text-[11px] font-bold leading-none ${
                          active
                            ? 'text-[#090B0E]/75'
                            : badge.alert
                              ? 'text-[#F5A3A3]'
                              : 'text-[var(--theme-accent,#D98A2B)]'
                        }`}
                      >
                        · {badge.label}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>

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
                onClick={() => handleSwitchTab('self', { targetSubTab: 'gear_force_crime' })}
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

            {/* Contextual Stage-Aware Next-Step Turn Directive + Smart Priorities (shown on Chronicle) */}
            {activeTab === 'chronicle' && nextTurnDirective && (
              <TurnDirectiveBar
                directive={nextTurnDirective}
                suggestions={prioritySuggestions}
                disabled={turnBlocked}
                onExecute={handleExecuteTurnDirective}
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

            {/* Active 4-Tab Hub Panel */}
            <Suspense
              fallback={
                <div className="rounded-lg border border-white/[0.1] bg-[#11151B] p-6 text-xs font-mono-tabular text-[#96A3B3]">
                  Loading tactical module...
                </div>
              }
            >
              {activeTab === 'chronicle' && (
                <ChroniclePanel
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
              {activeTab === 'self' && (
                <LifePanel
                  state={state}
                  catalog={catalog}
                  requestedSubTab={lifeSubTabRequest}
                  activeSubTab={navPrefs.lastSubTabs.self as LifeSubTabId | undefined}
                  visibleSubTabs={
                    getLifeStageProfile(state, Boolean(navPrefs.showAllUnlocked)).visibleSelfSubTabs
                  }
                  onSubTabChange={handleLifeSubTabChange}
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
                />
              )}
              {activeTab === 'path' && (
                <PathHubPanel
                  state={state}
                  catalog={catalog}
                  showAllUnlocked={Boolean(navPrefs.showAllUnlocked)}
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
                />
              )}
              {activeTab === 'galaxy' && (
                <FactionsPanel
                  state={state}
                  catalog={catalog}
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
          <aside className="hidden xl:block xl:col-span-3 xl:sticky xl:top-20 datapad-stack">
            {currentEra && (
              <CollapsibleSection
                testId="right-rail-era-card"
                title={currentEra.name}
                subtitle={`${formatGalacticYear(state.currentYear)} · ${activeAtmosphere.biomeName}`}
                meta={currentFaction?.shortName ?? state.factionId}
                open={openRightEra}
                onToggle={() => setOpenRightEra((v) => !v)}
                compact
              >
                <div className="relative h-32 w-full">
                  <EraBackdropImage
                    src={currentEra.bannerImage}
                    alt={currentEra.name}
                    title={currentEra.name}
                    className="h-full w-full"
                  />
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0D141F] via-[#0D141F]/45 to-transparent"
                  />
                  {lightbox && (
                    <button
                      type="button"
                      onClick={() => {
                        const eraEntries: LightboxEntry[] = catalog.eras.map((era) => ({
                          kind: 'image',
                          src: era.bannerImage,
                          alt: `${era.name} era landscape`,
                          title: era.name,
                          subtitle: `Galactic Era · ${formatGalacticYear(era.startYear)}`,
                          accentHex: era.id === currentEra.id ? activeAtmosphere.accentHex : undefined,
                        }));
                        const idx = Math.max(
                          0,
                          catalog.eras.findIndex((e) => e.id === currentEra.id)
                        );
                        lightbox.openLightbox(eraEntries, idx);
                      }}
                      aria-label={`Enlarge era artwork: ${currentEra.name}`}
                      data-testid="sidebar-era-inspect-btn"
                      className="group absolute inset-0 z-10 cursor-zoom-in focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#E0A43E]"
                    >
                      <LightboxCueBadge position="top-right" />
                    </button>
                  )}
                  <div className="pointer-events-none absolute bottom-2.5 left-4 right-4 z-20">
                    <div
                      className="font-mono-tabular text-[11px] font-semibold drop-shadow"
                      style={{ color: activeAtmosphere.accentHex }}
                    >
                      {formatGalacticYear(state.currentYear)} · {activeAtmosphere.biomeName}
                    </div>
                  </div>
                </div>
                <div className="p-4 space-y-2.5 text-xs">
                  <div className="text-[#94A3B8]">
                    Allegiance: <span className="text-[#E6EDF5] font-medium">{currentFaction?.name}</span>
                  </div>
                  {state.galacticState?.timelineMode === 'divergent' &&
                  state.galacticState.activeAlternateEra?.crisisCampaign ? (
                    <div className="border-t border-white/[0.07] pt-2.5 space-y-1.5">
                      <div className="flex items-center justify-between text-[#94A3B8]">
                        <span>Era Crisis Campaign</span>
                        <span className="font-mono-tabular text-[#E0A43E] font-semibold">
                          {state.galacticState.activeAlternateEra.crisisCampaign.stage}/
                          {state.galacticState.activeAlternateEra.crisisCampaign.maxStages}
                        </span>
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-[#1C2634] overflow-hidden">
                        <div
                          className="h-full rounded-full bg-[#E0A43E] transition-[width] duration-300"
                          style={{
                            width: `${Math.round(
                              (state.galacticState.activeAlternateEra.crisisCampaign.stage /
                                Math.max(1, state.galacticState.activeAlternateEra.crisisCampaign.maxStages)) *
                                100
                            )}%`,
                          }}
                        />
                      </div>
                      <div className="text-[11px] text-[#7B8BA0]">
                        {state.galacticState.activeAlternateEra.crisisCampaign.status === 'resolved'
                          ? `Resolved: ${state.galacticState.activeAlternateEra.crisisCampaign.rewardTitle ?? 'Victorious'}`
                          : state.galacticState.activeAlternateEra.crisisVector}
                      </div>
                    </div>
                  ) : nextMilestone ? (
                    <div className="border-t border-white/[0.07] pt-2.5">
                      <div className="flex items-center justify-between text-[#7B8BA0]">
                        <span>Approaching Turning Point</span>
                        <span className="font-mono-tabular text-[11px] text-[#94A3B8]">
                          in {Math.max(1, nextMilestone.year - state.currentYear)} yr
                        </span>
                      </div>
                      <div className="font-mono-tabular text-[#E0A43E] font-medium mt-0.5">
                        {formatGalacticYear(nextMilestone.year)}
                      </div>
                    </div>
                  ) : (
                    <div className="border-t border-white/[0.07] pt-2.5 text-[#7B8BA0]">
                      Final chapter of this era&apos;s recorded timeline.
                    </div>
                  )}
                </div>
              </CollapsibleSection>
            )}

            <CollapsibleSection
              testId="right-rail-legacy-card"
              title="Legacy & Circle"
              subtitle={`${(state.ownedStarshipIds ?? []).length} ships · ${state.relationships.length} companions`}
              meta={`${legacyScore.toLocaleString()} pts`}
              open={openRightLegacy}
              onToggle={() => setOpenRightLegacy((v) => !v)}
              compact
            >
              <div className="p-4 space-y-1.5 text-xs text-[#9FB0C3]">
                <div>
                  Quarters:{' '}
                  <span className="text-white font-medium">
                    {getHousingTierById(state.housingTierId).name}
                  </span>
                </div>
                <div>
                  Diplomacy:{' '}
                  <span className="font-mono-tabular text-white font-medium">
                    {`${diplomacyMod.activeTradePacts} pacts · ${diplomacyMod.activeWars} wars`}
                  </span>
                </div>
                <div>
                  Starships Owned:{' '}
                  <span className="font-mono-tabular text-white font-medium">
                    {(state.ownedStarshipIds ?? []).length}
                  </span>
                </div>
                <div>
                  Career Honors &amp; Gear:{' '}
                  <span className="font-mono-tabular text-[#E0A43E] font-medium">
                    {(state.ownedUniqueGear ?? []).length}
                  </span>
                </div>
                <div>
                  Force Powers:{' '}
                  <span className="font-mono-tabular text-white font-medium">
                    {(state.learnedForcePowerIds ?? []).length}
                  </span>
                </div>
                <div>
                  Assets Owned:{' '}
                  <span className="font-mono-tabular text-white font-medium">
                    {state.ownedAssetIds.length}
                  </span>
                </div>
                <div>
                  Companions:{' '}
                  <span className="font-mono-tabular text-white font-medium">
                    {state.relationships.length}
                  </span>
                </div>
                <div>
                  Criminal Record:{' '}
                  <span className="font-mono-tabular text-white font-medium">
                    {state.criminalRecord}
                  </span>
                </div>
                <div>
                  Minigame Masteries:{' '}
                  <span className="font-mono-tabular text-[#E0A43E] font-medium">
                    {state.minigameStats?.masteries ?? 0} ({state.minigameStats?.won ?? 0} wins)
                  </span>
                </div>
                <div>
                  Galactic Heat:{' '}
                  <span
                    className={`font-mono-tabular font-medium ${
                      (state.galactic_heat ?? 0) >= 65
                        ? 'text-[#FF8A8A]'
                        : (state.galactic_heat ?? 0) >= 30
                          ? 'text-[#E0A43E]'
                          : 'text-[#67D69F]'
                    }`}
                  >
                    {state.galactic_heat ?? 0}/100
                  </span>
                </div>
              </div>
            </CollapsibleSection>

            {topLoreDispatch && (
              <CollapsibleSection
                testId="lore-dispatch-card"
                title="Galactic Lore Dispatch"
                subtitle={topLoreDispatch.title}
                meta={
                  relevantLoreDispatches.length > 1
                    ? `${activeDispatchIndex + 1}/${relevantLoreDispatches.length}`
                    : `${catalog.lore?.length ?? 0} Lore`
                }
                metaAccentClass="text-[#4EA8DE]"
                icon={<BookOpen className="w-4 h-4 text-[#4EA8DE] shrink-0" aria-hidden="true" />}
                open={openRightLore}
                onToggle={() => setOpenRightLore((v) => !v)}
                compact
              >
                <div className="p-4 space-y-2.5">
                  <div className="space-y-0.5">
                    <div className="text-sm font-semibold text-white" data-testid="lore-dispatch-title">
                      {topLoreDispatch.title}
                    </div>
                    <div className="font-mono-tabular text-[11px] text-[#7B8BA0]">
                      {topLoreDispatch.subtitle}
                    </div>
                  </div>
                  <p className="text-xs text-[#9FB0C3] leading-relaxed">
                    {topLoreDispatch.summary}
                  </p>
                  <div className="flex items-center gap-2 pt-0.5">
                    <button
                      type="button"
                      data-testid="lore-dispatch-open"
                      onClick={() => handleOpenLoreInCodex(topLoreDispatch.id)}
                      className="min-h-[38px] flex-1 rounded-lg border border-white/15 bg-white/[0.05] px-3 text-xs font-semibold text-[#CBD5E1] hover:border-[#4EA8DE] hover:text-white transition-colors whitespace-nowrap"
                    >
                      Read in Codex ({catalog.lore?.length ?? 0})
                    </button>
                    {relevantLoreDispatches.length > 1 && (
                      <button
                        type="button"
                        data-testid="lore-dispatch-next"
                        onClick={() => {
                          playDatapadTone('nav');
                          setDispatchIndex((n) => (n + 1) % relevantLoreDispatches.length);
                        }}
                        className="min-h-[38px] rounded-lg border border-white/10 bg-[#0A1019]/75 px-3 text-xs font-semibold text-[#94A3B8] hover:border-[#E0A43E] hover:text-white transition-colors whitespace-nowrap shrink-0"
                      >
                        Next
                      </button>
                    )}
                  </div>
                </div>
              </CollapsibleSection>
            )}
          </aside>
        </div>
      </main>

      {/* Mobile 5-Slot Thumb-Zone Navigation Dock (2 left · Hero +1 Year center · 2 right) */}
      <nav
        aria-label="Mobile navigation and age up"
        data-testid="mobile-bottom-dock"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 h-[60px] pb-safe border-t border-[var(--theme-border,rgba(255,255,255,0.12))] holo-glass-bar transition-colors"
      >
        <div className="grid h-full grid-cols-5 items-center px-1.5 gap-1">
          {/* 1. Story / Chronicle */}
          <button
            type="button"
            data-testid="mobile-tab-chronicle"
            onClick={() => handleSwitchTab('chronicle')}
            aria-current={activeTab === 'chronicle' ? 'page' : undefined}
            className={`min-h-[48px] flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold transition-colors ${
              activeTab === 'chronicle'
                ? 'text-[var(--theme-accent,#D98A2B)]'
                : unreadEventNotice === 'galactic'
                  ? 'text-[#F5A3A3]'
                  : 'text-[#8E9CAD]'
            }`}
          >
            <span className="relative inline-flex items-center justify-center">
              <BookOpen className="w-[18px] h-[18px]" aria-hidden="true" />
              {tabBadges?.chronicle && tabBadges.chronicle.count > 0 && (
                <span
                  data-testid="mobile-tab-badge-chronicle"
                  className={`absolute -top-1.5 -right-3 font-mono-tabular text-[9px] font-bold leading-none ${
                    tabBadges.chronicle.alert ? 'text-[#F5A3A3]' : 'text-[var(--theme-accent,#D98A2B)]'
                  }`}
                >
                  {tabBadges.chronicle.count > 9 ? '9+' : tabBadges.chronicle.count}
                </span>
              )}
            </span>
            <span className="whitespace-nowrap">
              {unreadEventNotice ? 'New' : stageTabLabels.chronicle}
            </span>
          </button>

          {/* 2. Self / Life */}
          <button
            type="button"
            data-testid="mobile-tab-self"
            onClick={() => handleSwitchTab('self')}
            aria-current={activeTab === 'self' ? 'page' : undefined}
            className={`min-h-[48px] flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold transition-colors ${
              activeTab === 'self' ? 'text-[var(--theme-accent,#D98A2B)]' : 'text-[#8E9CAD]'
            }`}
          >
            <span className="relative inline-flex items-center justify-center">
              <Heart className="w-[18px] h-[18px]" aria-hidden="true" />
              {tabBadges?.self && tabBadges.self.count > 0 && (
                <span
                  data-testid="mobile-tab-badge-self"
                  className={`absolute -top-1.5 -right-3 font-mono-tabular text-[9px] font-bold leading-none ${
                    tabBadges.self.alert ? 'text-[#F5A3A3]' : 'text-[var(--theme-accent,#D98A2B)]'
                  }`}
                >
                  {tabBadges.self.count > 9 ? '9+' : tabBadges.self.count}
                </span>
              )}
            </span>
            <span className="whitespace-nowrap">{stageTabLabels.self}</span>
          </button>

          {/* 3. Center Hero CTA: +1 Year */}
          <div className="flex items-center justify-center">
            <button
              type="button"
              disabled={!state.alive || turnBlocked}
              onClick={handleAgeUp}
              aria-label="Advance 1 Year"
              data-testid="mobile-ageup-btn"
              data-eligible-ageup={state.alive && !turnBlocked ? 'true' : 'false'}
              className={`w-full min-h-[48px] flex flex-col items-center justify-center rounded-md bg-[var(--theme-accent,#D98A2B)] text-[#090B0E] font-bold disabled:opacity-45 ${
                state.alive && !turnBlocked ? 'btn-age-breathe' : ''
              }`}
            >
              <FastForward className="w-4 h-4 relative z-10" aria-hidden="true" />
              <span className="text-[10px] leading-tight whitespace-nowrap relative z-10">
                +1 Year
              </span>
            </button>
          </div>

          {/* 4. Path (Youth / Career & Ops) */}
          <button
            type="button"
            data-testid="mobile-tab-path"
            onClick={() => handleSwitchTab('path')}
            aria-current={activeTab === 'path' ? 'page' : undefined}
            className={`min-h-[48px] flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold transition-colors ${
              activeTab === 'path' ? 'text-[var(--theme-accent,#D98A2B)]' : 'text-[#8E9CAD]'
            }`}
          >
            <span className="relative inline-flex items-center justify-center">
              <Briefcase className="w-[18px] h-[18px]" aria-hidden="true" />
              {tabBadges?.path && tabBadges.path.count > 0 && (
                <span
                  data-testid="mobile-tab-badge-path"
                  className={`absolute -top-1.5 -right-3 font-mono-tabular text-[9px] font-bold leading-none ${
                    tabBadges.path.alert ? 'text-[#F5A3A3]' : 'text-[var(--theme-accent,#D98A2B)]'
                  }`}
                >
                  {tabBadges.path.count > 9 ? '9+' : tabBadges.path.count}
                </span>
              )}
            </span>
            <span className="whitespace-nowrap">{stageTabLabels.path}</span>
          </button>

          {/* 5. Galaxy / World */}
          <button
            type="button"
            data-testid="mobile-tab-galaxy"
            onClick={() => handleSwitchTab('galaxy')}
            aria-current={activeTab === 'galaxy' ? 'page' : undefined}
            className={`min-h-[48px] flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold transition-colors ${
              activeTab === 'galaxy' ? 'text-[var(--theme-accent,#D98A2B)]' : 'text-[#8E9CAD]'
            }`}
          >
            <span className="relative inline-flex items-center justify-center">
              <Compass className="w-[18px] h-[18px]" aria-hidden="true" />
              {tabBadges?.galaxy && tabBadges.galaxy.count > 0 && (
                <span
                  data-testid="mobile-tab-badge-galaxy"
                  className={`absolute -top-1.5 -right-3 font-mono-tabular text-[9px] font-bold leading-none ${
                    tabBadges.galaxy.alert ? 'text-[#F5A3A3]' : 'text-[var(--theme-accent,#D98A2B)]'
                  }`}
                >
                  {tabBadges.galaxy.count > 9 ? '9+' : tabBadges.galaxy.count}
                </span>
              )}
            </span>
            <span className="whitespace-nowrap">{stageTabLabels.galaxy}</span>
          </button>
        </div>
      </nav>

      <Suspense fallback={null}>
        {/* Priority 1: Full-Screen Red/Gold Galactic Era Transition Alert Modal */}
        {pendingTransition && phase === 'playing' && (
          <TransitionAlertModal
            transition={pendingTransition}
            state={state}
            catalog={catalog}
            targetEraJobs={transitionTargetJobs}
            loading={transitionResolving}
            onChoose={handleResolveTransition}
          />
        )}

        {/* Priority 2: High-Tier Career Milestone Reward Ceremony Modal */}
        {!pendingTransition && pendingCareerMilestone && phase === 'playing' && (
          <CareerMilestoneModal
            milestone={pendingCareerMilestone}
            state={state}
            catalog={catalog}
            onChoose={handleResolveCareerMilestone}
          />
        )}

        {/* Priority 3: Active Random Event Choice Modal */}
        {!pendingTransition && !pendingCareerMilestone && pendingEvent && phase === 'playing' && (
          <EventModal
            event={pendingEvent}
            state={state}
            catalog={catalog}
            onChoose={handleResolveEvent}
            onChooseBlueOption={handleResolveBlueOption}
          />
        )}

        {/* Priority 3.5: Animated 3-Act Galactic Cinematic Transition (Travel, Era Shift, Defection, Ship Launch, Dynasty, Jedi Temple) */}
        {!pendingTransition &&
          !pendingCareerMilestone &&
          !pendingEvent &&
          activeCinematicTransition &&
          phase === 'playing' && (
            <GalacticCinematicTransitionModal
              transition={activeCinematicTransition}
              reduceMotion={reduceMotion}
              onComplete={() => {
                const target = activeCinematicTransition.onCompleteTargetTab;
                setActiveCinematicTransition(null);
                if (target) {
                  handleSwitchTab(target.tab, { targetSubTab: target.subTab });
                }
              }}
            />
          )}

        {/* Priority 4: Animated Rank Promotion Commendation Showcase */}
        {!pendingTransition &&
          !pendingCareerMilestone &&
          !pendingEvent &&
          !activeCinematicTransition &&
          pendingPromotionShowcase &&
          phase === 'playing' && (
            <PromotionCommendationModal
              showcase={pendingPromotionShowcase}
              onClose={() => setPendingPromotionShowcase(null)}
            />
          )}

        {/* Priority 5: Age-Up Automatic Promotion Eligibility Offer Prompt */}
        {!pendingTransition &&
          !pendingCareerMilestone &&
          !pendingEvent &&
          !activeCinematicTransition &&
          !pendingPromotionShowcase &&
          state.pendingPromotionOffer &&
          phase === 'playing' && (
            <PromotionOfferModal
              state={state}
              catalog={catalog}
              offer={state.pendingPromotionOffer}
              onPromote={handlePromote}
              onDismiss={handleDismissPromotionOffer}
            />
          )}

        {/* Priority 5.5: Election Day / Appointment Decree Tally Modal */}
        {!pendingTransition &&
          !pendingCareerMilestone &&
          !pendingEvent &&
          !activeCinematicTransition &&
          !pendingPromotionShowcase &&
          !state.pendingPromotionOffer &&
          state.electionState?.pendingResolution &&
          phase === 'playing' && (
            <ElectionDayModal
              resolution={state.electionState.pendingResolution}
              onDismiss={handleDismissElectionResolution}
            />
          )}

        {/* Interactive Minigame Modal */}
        {activeMinigame && phase === 'playing' && (
          <MinigameModal
            config={activeMinigame}
            eraId={state.eraId}
            factionId={state.factionId}
            bestScore={state.minigameStats?.bestScoreByType?.[activeMinigame.type]}
            onComplete={handleCompleteMinigame}
            onCancel={() => setActiveMinigame(null)}
          />
        )}

        {/* Dynasty Hall of Fame Modal */}
        {hallOfFameOpen && (
          <HallOfFameModal
            open={hallOfFameOpen}
            entries={hallOfFameEntries}
            onEntriesChange={setHallOfFameEntries}
            breadcrumbBar={renderModalBreadcrumb('Hall of Fame')}
            onClose={() => closeAllNavigationModals(true)}
          />
        )}
      </Suspense>

      {/* Lazy-Loaded Interactive Overlays, Combat, Transit & 4-Pillar Expansion Modals */}
      <Suspense fallback={null}>
        {state.frontier?.pendingTransit && phase === 'playing' && (
          <HyperspaceEncounterModal
            state={state}
            catalog={catalog}
            onResolve={(res) => {
              playDatapadTone(res.passed ? 'victory' : 'hazard');
              triggerBurstFromDiff(state, res.state, {
                source: 'hyperspace',
                passed: res.passed,
              });
              commitState(res.state);
              showFeedback(res.message);
            }}
          />
        )}

        {activeMilitaryBattle && phase === 'playing' && (
          <MilitaryCombatModal
            initialSession={activeMilitaryBattle}
            characterState={state}
            eraId={state.eraId}
            factionId={state.factionId}
            conquestStage={activeConquestBattle?.stage ?? null}
            conquestPlanetName={activeConquestBattle?.planetName ?? null}
            onFinishBattle={handleFinishMilitaryBattle}
            onSquadBattleReport={handleSquadBattleReport}
            onConquestOutcome={handleConquestOutcome}
            onProceedToConquestGround={handleProceedToConquestGround}
            onClose={() => {
              setActiveMilitaryBattle(null);
              setActiveConquestBattle(null);
            }}
          />
        )}

        {(quickJumpOpen || galacticHubOpen) && (
          <TacticalCommandSheet
            open={quickJumpOpen || galacticHubOpen}
            state={state}
            catalog={catalog}
            destinations={quickJumpDestinations}
            showAllUnlocked={Boolean(navPrefs.showAllUnlocked)}
            onToggleShowAllUnlocked={handleToggleShowAllUnlocked}
            onSelectAction={handleGalacticHubAction}
            onOpenSystemMenu={() => setPhase('paused')}
            onClose={() => {
              setQuickJumpOpen(false);
              setGalacticHubOpen(false);
            }}
          />
        )}

        {crewModalOpen && (
          <CrewAndStrongholdModal
            open={crewModalOpen}
            state={state}
            onCommitState={handleExpansionCommit}
            breadcrumbBar={renderModalBreadcrumb('Crew & Safe-House')}
            onClose={() => closeAllNavigationModals(true)}
          />
        )}

        {sabaccModalOpen && (
          <CantinaSabaccModal
            open={sabaccModalOpen}
            state={state}
            onCommitState={handleExpansionCommit}
            breadcrumbBar={renderModalBreadcrumb('Kessel Sabacc & Fathier')}
            onClose={() => closeAllNavigationModals(true)}
          />
        )}

        {forgeModalOpen && (
          <LightsaberForgeModal
            open={forgeModalOpen}
            state={state}
            onCommitState={handleExpansionCommit}
            breadcrumbBar={renderModalBreadcrumb('Lightsaber & Beskar Forge')}
            onClose={() => closeAllNavigationModals(true)}
          />
        )}

        {tacticalShowdownModalOpen && (
          <TacticalShowdownModal
            open={tacticalShowdownModalOpen}
            state={state}
            catalog={catalog}
            onCommitState={handleExpansionCommit}
            breadcrumbBar={renderModalBreadcrumb('Tactical Showdown Arena')}
            onClose={() => closeAllNavigationModals(true)}
          />
        )}

        {canonDivergenceModalOpen && (
          <CanonDivergenceModal
            open={canonDivergenceModalOpen}
            state={state}
            catalog={catalog}
            onOpenLocalLoreMaster={() => {
              const gate = checkLocalLoreMasterAccess(state);
              if (!gate.allowed) {
                playDatapadTone('alert');
                showFeedback(gate.reason ?? 'Local AI Lore Master is currently locked.');
                return;
              }
              setCanonDivergenceModalOpen(false);
              setLocalLoreMasterModalOpen(true);
            }}
            breadcrumbBar={renderModalBreadcrumb('Reactive Divergence Engine')}
            onClose={() => closeAllNavigationModals(true)}
          />
        )}

        {localLoreMasterModalOpen && (
          <LocalLoreMasterModal
            open={localLoreMasterModalOpen}
            state={state}
            catalog={catalog}
            onCommitState={handleExpansionCommit}
            onOpenCanonDivergence={() => {
              setLocalLoreMasterModalOpen(false);
              setCanonDivergenceModalOpen(true);
            }}
            breadcrumbBar={renderModalBreadcrumb('Local Holocron Lore Master')}
            onClose={() => closeAllNavigationModals(true)}
          />
        )}

        {legacyOrderEchoesModalOpen && (
          <LegacyOrderAndEchoesModal
            open={legacyOrderEchoesModalOpen}
            state={state}
            catalog={catalog}
            initialTab={legacyOrderInitialTab}
            onCommitState={handleExpansionCommit}
            onClose={() => closeAllNavigationModals(true)}
          />
        )}

        {skillEncountersModalOpen && (
          <TacticalSkillEncounterModal
            open={skillEncountersModalOpen}
            state={state}
            onCommitState={handleExpansionCommit}
            onClose={() => closeAllNavigationModals(true)}
          />
        )}

        {diplomaticSummitModalOpen && (
          <DiplomaticSummitModal
            open={diplomaticSummitModalOpen}
            state={state}
            catalog={catalog}
            onCommitState={handleExpansionCommit}
            breadcrumbBar={renderModalBreadcrumb('Diplomatic Summit Chamber')}
            onClose={() => closeAllNavigationModals(true)}
          />
        )}

        {livingCompanionsModalOpen && (
          <LivingCompanionsModal
            open={livingCompanionsModalOpen}
            state={state}
            onCommitState={handleExpansionCommit}
            breadcrumbBar={renderModalBreadcrumb('Companion Loyalty Arcs')}
            onClose={() => closeAllNavigationModals(true)}
          />
        )}

        {galacticExchangeModalOpen && (
          <GalacticExchangeModal
            open={galacticExchangeModalOpen}
            state={state}
            catalog={catalog}
            onCommitState={handleExpansionCommit}
            onTravelPlanet={(planetId) => {
              closeAllNavigationModals(true);
              handleTravelPlanet(planetId);
            }}
            onOpenGalaxyMap={() => {
              closeAllNavigationModals(false);
              handleSwitchTab('galaxy', { targetSubTab: 'holomap' });
            }}
            breadcrumbBar={renderModalBreadcrumb('Galactic Exchange')}
            onClose={() => closeAllNavigationModals(true)}
          />
        )}

        {sagaCrawlModalOpen && (
          <SagaHolocronCrawlModal
            open={sagaCrawlModalOpen}
            state={state}
            catalog={catalog}
            breadcrumbBar={renderModalBreadcrumb('Saga Holocron Crawl')}
            onClose={() => closeAllNavigationModals(true)}
          />
        )}

        {state.worldStory?.pendingArrival && !activeCinematicTransition && (
          <WorldArrivalVignetteModal
            state={state}
            catalog={catalog}
            onCommitState={handleExpansionCommit}
          />
        )}

        {forceDuelModalOpen && (
          <ForceDuelModal
            open={forceDuelModalOpen}
            state={state}
            onCommitState={handleExpansionCommit}
            breadcrumbBar={renderModalBreadcrumb('Force & Lightsaber Duel')}
            onClose={() => closeAllNavigationModals(true)}
          />
        )}

        {bountyHuntModalOpen && (
          <BountyHuntModal
            open={bountyHuntModalOpen}
            state={state}
            catalog={catalog}
            onCommitState={handleExpansionCommit}
            breadcrumbBar={renderModalBreadcrumb('Bounty Contracts')}
            onClose={() => closeAllNavigationModals(true)}
          />
        )}

        {convoyOpsModal.open && (
          <HyperlaneConvoyAndEspionageModal
            open={convoyOpsModal.open}
            state={state}
            catalog={catalog}
            initialMode={convoyOpsModal.mode}
            initialHyperlaneId={convoyOpsModal.hyperlaneId}
            initialTargetPlanetId={convoyOpsModal.targetPlanetId}
            onCommitState={handleExpansionCommit}
            breadcrumbBar={renderModalBreadcrumb(
              convoyOpsModal.mode === 'espionage' ? 'Syndicate Espionage' : 'Hyperlane Convoys'
            )}
            onClose={() => closeAllNavigationModals(true)}
          />
        )}

        {dynastyModal.open && (
          <DynastyVaultAndBioModal
            open={dynastyModal.open}
            state={state}
            catalog={catalog}
            initialTab={dynastyModal.tab}
            onCommitState={handleExpansionCommit}
            onStartHeir={handleStartDynastyHeir}
            onCommuneEcho={() => {
              setDynastyModal((prev) => ({ ...prev, open: false }));
              setLegacyOrderInitialTab('echoes');
              setLegacyOrderEchoesModalOpen(true);
            }}
            breadcrumbBar={renderModalBreadcrumb('Dynasty Vault & Bio')}
            onClose={() => closeAllNavigationModals(true)}
          />
        )}

        {conquestModal.open && (
          <PlanetaryConquestAndSquadModal
            open={conquestModal.open}
            state={state}
            catalog={catalog}
            initialTab={conquestModal.tab}
            onCommitState={handleExpansionCommit}
            onLaunchConquestBattle={(stage, planetId) =>
              handleLaunchConquestBattle(stage, planetId)
            }
            breadcrumbBar={renderModalBreadcrumb('Planetary Conquest')}
            onClose={() => closeAllNavigationModals(true)}
          />
        )}

        {underworldModalOpen && (
          <UnderworldHeistModal
            open={underworldModalOpen}
            state={state}
            onCommitState={handleExpansionCommit}
            breadcrumbBar={renderModalBreadcrumb('Underworld Syndicate')}
            onClose={() => closeAllNavigationModals(true)}
          />
        )}

        {forceMandoModal.open && (
          <ForceMandalorianPathsModal
            open={forceMandoModal.open}
            state={state}
            catalog={catalog}
            initialTab={forceMandoModal.tab}
            onCommitState={handleExpansionCommit}
            breadcrumbBar={renderModalBreadcrumb('Force & Mandalorian Paths')}
            onClose={() => closeAllNavigationModals(true)}
          />
        )}

        {storyEngineModalOpen && (
          <StoryEngineModal
            open={storyEngineModalOpen}
            state={state}
            catalog={catalog}
            onCommitState={handleExpansionCommit}
            breadcrumbBar={renderModalBreadcrumb('Chronicle Archive & Legends')}
            onClose={() => closeAllNavigationModals(true)}
          />
        )}

        {holocronGuideOpen && (
          <HolocronGuideModal
            open={holocronGuideOpen}
            catalog={catalog}
            breadcrumbBar={renderModalBreadcrumb('Holocron Guide')}
            onClose={() => closeAllNavigationModals(true)}
            onStartInteractiveTutorial={() => {
              closeAllNavigationModals(true);
              handleSwitchTab('chronicle');
            }}
          />
        )}

        {releaseBriefingOpen && (
          <ReleaseBriefingModal
            open={releaseBriefingOpen}
            onClose={() => closeAllNavigationModals(true)}
            onJumpToTab={(tab) => {
              closeAllNavigationModals(true);
              handleSwitchTab(tab);
            }}
          />
        )}

        {legacyPosterOpen && (
          <HolocronLegacyPosterModal
            state={state}
            catalog={catalog}
            breadcrumbBar={renderModalBreadcrumb('Legacy Poster')}
            onClose={() => closeAllNavigationModals(true)}
          />
        )}
      </Suspense>

      {/* Wartime Surprise Engagement Flashpoint Alert */}
      {pendingSurpriseBattle && !activeMilitaryBattle && phase === 'playing' && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="wartime-surprise-title"
          data-testid="wartime-surprise-modal"
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#04070C]/85 backdrop-blur-sm sm:p-4"
        >
          <div className="w-full max-w-lg max-h-[90dvh] overflow-y-auto overscroll-y-contain touch-pan-y rounded-t-2xl sm:rounded-2xl border border-[#7F2929] bg-[#0B111A] p-5 text-white space-y-4">
            <div className="space-y-1.5">
              <div className="font-mono-tabular text-xs font-semibold text-[#F87171]">
                Wartime Flashpoint ·{' '}
                {pendingSurpriseBattle.deployment.theater === 'space'
                  ? 'Naval Space Engagement'
                  : 'Army Ground Engagement'}
              </div>
              <h3 id="wartime-surprise-title" className="text-base font-semibold text-white">
                {pendingSurpriseBattle.alertHeadline}
              </h3>
              <p className="text-xs sm:text-sm text-[#CBD5E1] leading-relaxed">
                {pendingSurpriseBattle.alertBody}
              </p>
            </div>

            <div className="rounded-xl border border-[#1E2C3E] bg-[#101824] p-3 font-mono-tabular text-xs space-y-1">
              <div className="text-[#94A3B8]">
                Hostile Force:{' '}
                <strong className="text-[#FCA5A5]">
                  {pendingSurpriseBattle.deployment.enemyForceName}
                </strong>
              </div>
              <div className="text-[#86EFAC]">
                Bonus Yield: +25% Credits, Merit & Warfront Shift · Costs 0 Annual Actions
              </div>
            </div>

            <div className="flex flex-col-reverse sm:flex-row gap-2.5 pt-1">
              <button
                type="button"
                data-testid="wartime-surprise-decline-btn"
                onClick={handleDeclineSurpriseBattle}
                className="min-h-[44px] sm:flex-1 px-4 py-2.5 rounded-lg border border-[#2B3B50] bg-[#101824] text-xs font-medium text-[#CBD5E1] hover:text-white transition-colors"
              >
                Hold Reserve (-3 Standing)
              </button>
              <button
                type="button"
                data-testid="wartime-surprise-accept-btn"
                onClick={handleAcceptSurpriseBattle}
                className="min-h-[44px] sm:flex-1 px-4 py-2.5 rounded-lg bg-[#E0A43E] text-[#090D12] text-xs sm:text-sm font-semibold hover:bg-[#EBBA61] active:scale-[0.98] transition-all"
              >
                Take Command
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Tactical System Menu Drawer */}
      {phase === 'paused' && (
        <Suspense fallback={null}>
          <PauseModal
            open={phase === 'paused'}
            muted={muted}
            reduceMotion={reduceMotion}
            graphicsPrefs={graphicsPrefs}
            activeJobThemeLabel={activeJobTheme.label}
            activePlanetName={
              catalog.planets?.find((p) => p.id === state.currentPlanetId)?.name ?? state.homeworld
            }
            updater={appUpdater}
            showAllUnlocked={Boolean(navPrefs.showAllUnlocked)}
            onToggleShowAllUnlocked={handleToggleShowAllUnlocked}
            disableTabSwipe={Boolean(navPrefs.disableTabSwipe)}
            onToggleDisableTabSwipe={handleToggleDisableTabSwipe}
            onOpenCommandSheet={() => setQuickJumpOpen(true)}
            onOpenGuide={() => setHolocronGuideOpen(true)}
            onChangeGraphicsPrefs={handleChangeGraphicsPrefs}
            onResetGraphicsPrefs={handleResetGraphicsPrefs}
            onToggleMute={handleToggleMute}
            onToggleReduceMotion={handleToggleReduceMotion}
            onOpenHallOfFame={() => {
              setHallOfFameEntries(loadHallOfFame());
              setHallOfFameOpen(true);
            }}
            onResume={() => setPhase('playing')}
            onReturnTitle={() => setPhase('title')}
            onResetSave={handleResetSave}
          />
        </Suspense>
      )}

      {/* Game Over / Epitaph Modal */}
      {phase === 'gameover' && (
        <Suspense fallback={null}>
          <GameOverModal
            state={state}
            catalog={catalog}
            onStartFresh={handleResetSave}
            onContinueAsChild={handleContinueAsChild}
            onOpenHallOfFame={() => {
              setHallOfFameEntries(loadHallOfFame());
              setHallOfFameOpen(true);
            }}
          />
        </Suspense>
      )}

      {/* Non-Blocking Choice Outcome Burst Overlay */}
      <OutcomeBurstOverlay burst={activeBurst} />

      {/* Tap-to-Inspect Nested Holocron Concept Tooltip Sheet */}
      <HolocronConceptSheet />

      {/* Offline Mode Banner */}
      <OfflineIndicator />
    </div>
  );
}
