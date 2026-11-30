import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  BookOpen,
  Briefcase,
  Code2,
  Compass,
  FastForward,
  Heart,
  Menu,
  ShieldAlert,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { BASE_CATALOG } from './engine/catalog';
import {
  adoptFoundling,
  ageUpYear,
  applyForJob,
  applyMinigameOutcome,
  attemptPrisonEscape,
  bondWithRelationship,
  checkPromotionEligibility,
  clearGameState,
  commitCrimeSidegig,
  continueAsChild,
  courtCompanion,
  createCharacter,
  defectToFaction,
  endRetirement,
  ensureGalacticTimelineState,
  activateGalacticRelic,
  executeGalacticDirective,
  formatGalacticYear,
  getCareerMilestoneById,
  getEffectiveEraData,
  getEraById,
  getEventById,
  getFactionById,
  getJobById,
  getRelevantLoreEntries,
  getTransitionById,
  haveChildWithPartner,
  hydrateCatalogForEra,
  loadGameState,
  loadJobsForEra,
  performActivity,
  performLifeActivity,
  performPoliticalAction,
  promoteCharacter,
  purchaseAsset,
  purchaseStarship,
  resignFromJob,
  resolveCareerMilestone,
  retireFromCareer,
  resolveEraTransition,
  resolveEventChoice,
  saveGameState,
  servePrisonLabor,
  trainForcePower,
  travelToPlanet,
  treatWoundsMedbay,
} from './engine/engine';
import {
  type DatapadToneKind,
  installGlobalActionSounds,
  isSoundMuted,
  playDatapadTone,
  setSoundMuted,
  subscribeSoundMute,
} from './engine/sound';
import type {
  CharacterState,
  CreateCharacterOptions,
  CrimeSidegig,
  FunMinigameDef,
  GalacticDirectiveExecutionOptions,
  GalacticDirectiveId,
  GameCatalog,
  JobData,
  JobMinigameDef,
  PoliticalActionId,
} from './engine/types';
import { ActivitiesPanel } from './components/ActivitiesPanel';
import { CareerMilestoneModal } from './components/CareerMilestoneModal';
import { CareerPanel } from './components/CareerPanel';
import { CharacterAvatar } from './components/CharacterAvatar';
import { ChroniclePanel } from './components/ChroniclePanel';
import { EraBackdropImage } from './components/DatapadEmblem';
import { EventModal, GameOverModal, PauseModal } from './components/EventModal';
import { FactionsPanel } from './components/FactionsPanel';
import { LifePanel } from './components/LifePanel';
import { type ActiveMinigameConfig, MinigameModal } from './components/MinigameModal';
import { OfflineIndicator, PWAInstallButton } from './components/PWAInstall';
import { SchemaInspectorModal } from './components/SchemaInspectorModal';
import { TitleScreen } from './components/TitleScreen';
import { TransitionAlertModal } from './components/TransitionAlertModal';
import { VitalsSidebar } from './components/VitalsSidebar';

type GamePhase = 'title' | 'playing' | 'paused' | 'gameover';
type ActiveTab = 'chronicle' | 'career' | 'activities' | 'factions' | 'life';

export default function App() {
  const [savedState, setSavedState] = useState<CharacterState | null>(() => loadGameState());
  const [state, setState] = useState<CharacterState | null>(null);
  const [catalog, setCatalog] = useState<GameCatalog>(BASE_CATALOG);
  const [loadedEraId, setLoadedEraId] = useState<string | null>(null);
  const [eraLoading, setEraLoading] = useState<boolean>(false);
  const [transitionResolving, setTransitionResolving] = useState<boolean>(false);
  const [transitionTargetJobs, setTransitionTargetJobs] = useState<JobData[]>([]);
  const [activeMinigame, setActiveMinigame] = useState<ActiveMinigameConfig | null>(null);
  const [phase, setPhase] = useState<GamePhase>('title');
  const [activeTab, setActiveTab] = useState<ActiveTab>('chronicle');
  const [focusCodexSignal, setFocusCodexSignal] = useState(0);
  const [schemaOpen, setSchemaOpen] = useState(false);
  const [muted, setMuted] = useState(() => isSoundMuted());
  const [feedback, setFeedback] = useState<string | null>(null);
  const loadRequestRef = useRef(0);

  const showFeedback = useCallback((msg: string) => {
    setFeedback(msg);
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

  useEffect(() => {
    document.body.dataset.state = phase;
  }, [phase]);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [activeTab, phase]);

  // Ensure every interactive button, toggle, filter, select, and slider produces audio
  useEffect(() => {
    const cleanupSounds = installGlobalActionSounds();
    const unsubscribeMute = subscribeSoundMute(setMuted);
    return () => {
      cleanupSounds();
      unsubscribeMute();
    };
  }, []);

  // Support ?autostart=1 query param for instant launch & automated verification
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1' && phase === 'title') {
      const requestedAge = params.get('age') ? Number(params.get('age')) : undefined;
      const requestedFaction = params.get('faction') || undefined;
      const requestedJob = params.get('job') || undefined;
      const requestedCredits = params.get('credits') ? Number(params.get('credits')) : undefined;
      const requestedYear = params.get('year') ? Number(params.get('year')) : undefined;
      const requestedTab = params.get('tab') as ActiveTab | null;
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

  const commitState = useCallback((next: CharacterState) => {
    setState(next);
    setSavedState(next);
    saveGameState(next);
    if (!next.alive) {
      setPhase('gameover');
    }
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (activeMinigame) {
        playDatapadTone('nav');
        setActiveMinigame(null);
        return;
      }
      if (schemaOpen) {
        playDatapadTone('nav');
        setSchemaOpen(false);
        return;
      }
      if (
        state?.pendingEventId ||
        state?.pendingTransitionId ||
        state?.pendingCareerMilestoneId
      ) {
        return;
      }
      if (phase === 'playing') {
        playDatapadTone('nav');
        setPhase('paused');
      } else if (phase === 'paused') {
        playDatapadTone('nav');
        setPhase('playing');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    phase,
    schemaOpen,
    activeMinigame,
    state?.pendingEventId,
    state?.pendingTransitionId,
    state?.pendingCareerMilestoneId,
  ]);

  const handleStartNew = useCallback(
    async (options: CreateCharacterOptions) => {
      playDatapadTone('hyperspace');
      const hydrated = await ensureEraDataLoaded(options.eraId);
      const fresh = createCharacter(hydrated, options);
      saveGameState(fresh);
      setSavedState(fresh);
      setState(fresh);
      setActiveTab('chronicle');
      setFeedback(null);
      setPhase('playing');
      if (document.activeElement instanceof HTMLElement) {
        document.activeElement.blur();
      }
    },
    [ensureEraDataLoaded]
  );

  const handleContinue = useCallback(async () => {
    if (!savedState) return;
    playDatapadTone('confirm');
    await ensureEraDataLoaded(savedState.eraId);
    setState(savedState);
    setActiveTab('chronicle');
    setPhase(savedState.alive ? 'playing' : 'gameover');
  }, [savedState, ensureEraDataLoaded]);

  // Step 4C Age-Up Handler: advances year +1 -> checks transitions.json FIRST -> else 65% weighted event
  const handleAgeUp = useCallback(() => {
    if (
      !state ||
      !state.alive ||
      state.pendingEventId ||
      state.pendingTransitionId ||
      state.pendingCareerMilestoneId
    ) {
      return;
    }
    const next = ageUpYear(state, catalog);
    playDatapadTone(
      !next.alive
        ? 'hazard'
        : next.pendingTransitionId
          ? 'hyperspace'
          : next.pendingCareerMilestoneId
            ? 'promote'
            : next.pendingEventId
              ? 'alert'
              : 'age'
    );
    commitState(next);
  }, [state, catalog, commitState]);

  const handleMedbayTreat = useCallback(() => {
    if (!state) return;
    const res = treatWoundsMedbay(state, catalog);
    playDatapadTone(res.success ? 'heal' : 'alert');
    if (res.success) {
      commitState(res.state);
    }
    showFeedback(res.message);
  }, [state, catalog, commitState, showFeedback]);

  // Idle desktop [Space] shortcut to advance +1 year when focus is neutral and no modals are open
  useEffect(() => {
    const onSpaceAgeUp = (e: KeyboardEvent) => {
      if (e.key !== ' ' || phase !== 'playing' || activeMinigame || schemaOpen || !state?.alive) return;
      if (state.pendingEventId || state.pendingTransitionId || state.pendingCareerMilestoneId) return;
      const el = document.activeElement as HTMLElement | null;
      const tag = el?.tagName;
      if (
        tag === 'INPUT' ||
        tag === 'SELECT' ||
        tag === 'TEXTAREA' ||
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
    window.addEventListener('keydown', onSpaceAgeUp);
    return () => window.removeEventListener('keydown', onSpaceAgeUp);
  }, [
    phase,
    activeMinigame,
    schemaOpen,
    state?.alive,
    state?.pendingEventId,
    state?.pendingTransitionId,
    state?.pendingCareerMilestoneId,
    handleAgeUp,
  ]);

  const handleResolveCareerMilestone = useCallback(
    (choiceId: string) => {
      if (!state) return;
      const res = resolveCareerMilestone(state, choiceId, catalog);
      if (res.success) {
        playDatapadTone('victory');
        commitState(res.state);
        showFeedback(res.message);
      } else {
        playDatapadTone('alert');
      }
    },
    [state, catalog, commitState, showFeedback]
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
          playDatapadTone(result.state.alive ? 'hyperspace' : 'hazard');
          commitState(result.state);
          showFeedback(result.message);
        }
      } finally {
        setTransitionResolving(false);
      }
    },
    [state, catalog, transitionResolving, ensureEraDataLoaded, commitState, showFeedback]
  );

  const handleResolveEvent = useCallback(
    (choiceId: string) => {
      if (!state) return;
      const result = resolveEventChoice(state, choiceId, catalog);
      if (result.success) {
        playDatapadTone(
          !result.state.alive
            ? 'hazard'
            : result.state.prison && !state.prison
              ? 'crime'
              : 'confirm'
        );
        commitState(result.state);
        showFeedback(result.message);
      }
    },
    [state, catalog, commitState, showFeedback]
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
      const res = promoteCharacter(state, catalog, targetJobId);
      playDatapadTone(res.success ? 'promote' : 'alert');
      if (res.success) {
        commitState(res.state);
      }
      showFeedback(res.message);
    },
    [state, catalog, commitState, showFeedback]
  );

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

  const handlePoliticalAction = useCallback(
    (actionId: PoliticalActionId) => {
      if (!state) return;
      const res = performPoliticalAction(state, actionId, catalog);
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
          : res.outcome === 'success'
            ? 'promote'
            : 'alert'
      );
      commitState(res.state);
      showFeedback(res.message);
    },
    [state, catalog, commitState, showFeedback]
  );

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
            ? directiveId === 'supreme_decree' || directiveId === 'theater_offensive'
              ? 'victory'
              : 'promote'
            : 'hazard'
      );
      commitState(res.state);
      showFeedback(res.message);
    },
    [state, catalog, commitState, showFeedback]
  );

  const handleActivateRelic = useCallback(
    (relicId: string) => {
      if (!state) return;
      const res = activateGalacticRelic(state, relicId, catalog);
      playDatapadTone(res.success ? 'victory' : 'alert');
      if (res.success) {
        commitState(res.state);
      }
      showFeedback(res.message);
    },
    [state, catalog, commitState, showFeedback]
  );

  const handleDefect = useCallback(
    (targetFactionId: string) => {
      if (!state) return;
      const res = defectToFaction(state, targetFactionId, catalog);
      playDatapadTone(res.success ? 'defect' : 'alert');
      if (res.success) {
        commitState(res.state);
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
        commitState(res.state);
      } else {
        playDatapadTone('alert');
      }
      showFeedback(res.message);
    },
    [state, catalog, commitState, showFeedback]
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
      commitState(res.state);
      showFeedback(res.message);
    },
    [state, catalog, commitState, showFeedback]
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
      playDatapadTone('victory');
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
      const res = travelToPlanet(state, planetId, catalog);
      playDatapadTone(res.success ? 'hyperspace' : 'alert');
      if (res.success) {
        commitState(res.state);
      }
      showFeedback(res.message);
    },
    [state, catalog, commitState, showFeedback]
  );

  const handlePurchaseStarship = useCallback(
    (shipId: string) => {
      if (!state) return;
      const res = purchaseStarship(state, shipId, catalog);
      playDatapadTone(res.success ? 'credits' : 'alert');
      if (res.success) {
        commitState(res.state);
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
    if (!next) {
      playDatapadTone('nav');
    }
  }, []);

  const handleResetSave = useCallback(() => {
    playDatapadTone('nav');
    clearGameState();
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
    () => (state ? getEventById(catalog, state.pendingEventId) : undefined),
    [catalog, state]
  );
  const topLoreDispatch = useMemo(
    () => (state ? getRelevantLoreEntries(state, catalog)[0] : undefined),
    [catalog, state]
  );
  const careerAlertReady = useMemo(() => {
    if (!state || !state.alive || state.prison) return false;
    const promo = checkPromotionEligibility(state, catalog);
    const gs = ensureGalacticTimelineState(state, catalog);
    return promo.eligible || Boolean(gs.activeRival && !gs.activeRival.defeated);
  }, [catalog, state]);

  useEffect(() => {
    if (phase !== 'playing' || !state) return;
    const blockedByModal = Boolean(
      state.pendingEventId ||
        state.pendingTransitionId ||
        state.pendingCareerMilestoneId ||
        activeMinigame ||
        schemaOpen
    );
    if (blockedByModal) return;
    const onTabKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')) {
        return;
      }
      const tabs: ActiveTab[] = ['chronicle', 'career', 'activities', 'factions', 'life'];
      const idx = ['1', '2', '3', '4', '5'].indexOf(e.key);
      if (idx !== -1) {
        e.preventDefault();
        playDatapadTone('nav');
        setActiveTab(tabs[idx]);
      }
    };
    window.addEventListener('keydown', onTabKey);
    return () => window.removeEventListener('keydown', onTabKey);
  }, [phase, state, activeMinigame, schemaOpen]);

  if (phase === 'title' || !state) {
    return (
      <>
        <TitleScreen
          catalog={catalog}
          savedState={savedState}
          onStartNew={handleStartNew}
          onContinue={handleContinue}
          onOpenSchemas={() => setSchemaOpen(true)}
        />
        <SchemaInspectorModal
          open={schemaOpen}
          catalog={catalog}
          activeEraId={loadedEraId ?? savedState?.eraId}
          onClose={() => setSchemaOpen(false)}
        />
        <OfflineIndicator />
      </>
    );
  }

  const currentJob = getJobById(catalog, state.currentJobId);

  const nextMilestone = currentEra?.galacticMilestones.find((m) => m.year > state.currentYear);
  const turnBlocked = Boolean(
    state.pendingEventId || state.pendingTransitionId || state.pendingCareerMilestoneId
  );

  const gStateLive = ensureGalacticTimelineState(state, catalog);
  const isDivergent = gStateLive.timelineMode === 'divergent';

  return (
    <div className="min-h-[100dvh] w-full holo-grid-bg text-[#E6EDF5] overflow-x-clip flex flex-col">
      {/* HoloNet Tactical Sticky Top Bar */}
      <header className="sticky top-0 z-30 android-top-bar holo-header">
        <div className="mx-auto flex h-13 lg:h-15 w-full max-w-7xl items-center justify-between gap-2.5 sm:gap-3 px-3 sm:px-6">
          <div className="flex items-center gap-2.5 min-w-0">
            <CharacterAvatar
              name={state.name}
              speciesId={state.speciesId}
              factionId={state.factionId}
              age={state.age}
              forceSensitive={state.forceSensitive}
              forceAlignment={state.forceAlignment}
              currentJobId={state.currentJobId}
              jobTitle={currentJob?.title}
              alive={state.alive}
              incarcerated={Boolean(state.prison)}
              size="sm"
              className="ring-1 ring-[#38BDF8]/35"
              dataTestId="header-character-avatar"
            />
            <div className="min-w-0 flex items-center gap-2">
              <span className="font-display text-lg sm:text-xl font-bold tracking-wider uppercase text-white truncate">
                {state.name}
              </span>
              <span className="hidden sm:inline-flex items-center gap-1.5 holo-pill rounded-full px-2.5 py-0.5 text-[11px] text-[#9BB0C9] whitespace-nowrap">
                {isDivergent && <span className="h-1.5 w-1.5 rounded-full bg-[#38BDF8] animate-pulse" />}
                <span className={isDivergent ? 'text-[#7DD3FC] font-semibold' : ''}>
                  {currentEra?.shortName ?? currentEra?.name}
                </span>
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
            <div className="hidden md:flex items-center gap-1.5 holo-pill rounded-full px-2.5 py-1 font-mono-tabular text-[11px]">
              <span className={gStateLive.galacticStability >= 80 ? 'text-[#4EBA87]' : gStateLive.galacticStability <= 40 ? 'text-[#F87171]' : 'text-[#CBD5E1]'}>
                Stab {gStateLive.galacticStability}%
              </span>
              <span className="text-[#334155]">·</span>
              <span className={(gStateLive.crisisThreatLevel ?? 18) >= 65 ? 'text-[#F87171]' : 'text-[#F4D18C]'}>
                Crisis {gStateLive.crisisThreatLevel ?? 18}%
              </span>
            </div>
            <span className="holo-pill rounded-full px-2.5 py-1 font-mono-tabular text-xs font-semibold text-[#F4D18C] whitespace-nowrap">
              {formatGalacticYear(state.currentYear)}
            </span>
            <span className="holo-pill rounded-full px-2.5 py-1 font-mono-tabular text-xs font-semibold text-white whitespace-nowrap">
              {state.credits.toLocaleString()} cr
            </span>

            <div className="hidden lg:flex items-center gap-1.5 pl-2">
              <PWAInstallButton compact />
              <button
                type="button"
                onClick={() => setSchemaOpen(true)}
                aria-label="Inspect JSON schemas"
                className="inline-flex items-center gap-1.5 min-h-[40px] rounded-lg border border-[#253142] bg-[#131A23] px-3 text-xs font-medium text-[#CBD5E1] hover:border-[#3A4C66] hover:text-white whitespace-nowrap"
              >
                <Code2 className="w-3.5 h-3.5 text-[#E0A43E]" aria-hidden="true" />
                Schemas
              </button>
              <button
                type="button"
                onClick={handleToggleMute}
                aria-label={muted ? 'Unmute audio' : 'Mute audio'}
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg border border-[#253142] bg-[#131A23] text-[#94A3B8] hover:text-white"
              >
                {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
              </button>
            </div>

            <button
              type="button"
              onClick={() => setPhase('paused')}
              aria-label="Open datapad menu"
              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg text-[#CBD5E1] hover:bg-[#19222E] hover:text-white shrink-0"
            >
              <Menu className="w-5 h-5" />
            </button>
          </div>
        </div>
      </header>

      {/* Main Responsive Datapad Grid */}
      <main className="mx-auto w-full max-w-7xl flex-1 px-3.5 sm:px-6 pt-4 pb-24 lg:pb-8">
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
          {/* Desktop Left Rail */}
          <aside className="hidden lg:block lg:col-span-4 xl:col-span-3 lg:sticky lg:top-20">
            <VitalsSidebar
              state={state}
              catalog={catalog}
              onAgeUp={handleAgeUp}
              onMedbayTreat={handleMedbayTreat}
              showDesktopAgeButton
            />
          </aside>

          {/* Center Primary Workspace */}
          <div className="lg:col-span-8 xl:col-span-6 space-y-4 min-w-0">
            <nav
              aria-label="Datapad sections"
              className="hidden lg:grid grid-cols-5 gap-1.5 holo-card rounded-2xl p-1.5"
            >
              {[
                { id: 'chronicle', label: 'Chronicle', icon: BookOpen, keyHint: '1' },
                { id: 'career', label: 'Careers', icon: Briefcase, keyHint: '2', hasBadge: careerAlertReady },
                { id: 'activities', label: 'Activities', icon: Activity, keyHint: '3' },
                { id: 'factions', label: 'Factions', icon: Compass, keyHint: '4' },
                { id: 'life', label: 'Life', icon: Heart, keyHint: '5' },
              ].map((tab) => {
                const Icon = tab.icon;
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => {
                      playDatapadTone('nav');
                      setActiveTab(tab.id as ActiveTab);
                    }}
                    aria-current={active ? 'page' : undefined}
                    title={`${tab.label} [${tab.keyHint}]`}
                    className={`relative min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-xl font-display text-sm font-bold tracking-wider uppercase transition-all whitespace-nowrap ${
                      active
                        ? 'bg-gradient-to-b from-[#1E324B] to-[#132236] text-[#F4D18C] border border-[#38BDF8]/35 shadow-[0_0_16px_rgba(56,189,248,0.16)]'
                        : 'text-[#8FA5BF] hover:text-white hover:bg-[#131F30]/80 border border-transparent'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                    {tab.label}
                    {tab.hasBadge && (
                      <span
                        className="absolute top-1.5 right-1.5 h-2 w-2 rounded-full bg-[#E0A43E] shadow-[0_0_8px_rgba(224,164,62,0.9)] animate-pulse"
                        aria-hidden="true"
                      />
                    )}
                  </button>
                );
              })}
            </nav>

            {/* Incarceration Alert Strip */}
            {state.prison && activeTab !== 'life' && (
              <button
                type="button"
                onClick={() => setActiveTab('life')}
                className="w-full text-left rounded-xl border border-[#A8383B] bg-[#241015] px-4 py-3 flex items-center justify-between gap-3 text-xs sm:text-sm text-[#FFB4B4]"
              >
                <span className="inline-flex items-center gap-2 font-semibold">
                  <ShieldAlert className="w-4 h-4 text-[#FF6B6B] shrink-0" />
                  Incarcerated at {state.prison.facilityName} ({state.prison.yearsRemaining} yr left)
                </span>
                <span className="font-mono-tabular text-xs underline shrink-0">Open Cell</span>
              </button>
            )}

            {/* Floating Glassmorphic Action Feedback Toast */}
            {feedback && (
              <div
                role="status"
                aria-live="polite"
                className="fixed bottom-20 lg:bottom-6 right-4 left-4 sm:left-auto sm:max-w-md z-40 holo-card-amber holo-toast-enter rounded-xl px-4 py-3 flex items-start justify-between gap-3 text-xs sm:text-sm text-[#FDE68A] shadow-2xl"
              >
                <span className="leading-snug">{feedback}</span>
                <button
                  type="button"
                  onClick={() => setFeedback(null)}
                  aria-label="Dismiss notification"
                  className="text-[#F4D18C]/70 hover:text-white text-xs font-mono-tabular px-1 shrink-0"
                >
                  ✕
                </button>
              </div>
            )}

            {/* Active Tab Panel */}
            {activeTab === 'chronicle' && (
              <ChroniclePanel
                state={state}
                catalog={catalog}
                onAgeUp={handleAgeUp}
                onMedbayTreat={handleMedbayTreat}
                onSelectTab={setActiveTab}
                focusCodexSignal={focusCodexSignal}
              />
            )}
            {activeTab === 'career' && (
              <CareerPanel
                state={state}
                catalog={catalog}
                jobsLoading={eraLoading}
                onApplyJob={handleApplyJob}
                onPromote={handlePromote}
                onResign={handleResign}
                onRetire={handleRetire}
                onEndRetirement={handleEndRetirement}
                onLaunchJobMinigame={handleLaunchJobMinigame}
                onPoliticalAction={handlePoliticalAction}
                onExecuteDirective={handleExecuteDirective}
                onActivateRelic={handleActivateRelic}
              />
            )}
            {activeTab === 'activities' && (
              <ActivitiesPanel
                state={state}
                catalog={catalog}
                onPerformGalacticActivity={handlePerformGalacticActivity}
                onOpenTravel={() => setActiveTab('life')}
              />
            )}
            {activeTab === 'factions' && (
              <FactionsPanel
                state={state}
                catalog={catalog}
                onDefect={handleDefect}
              />
            )}
            {activeTab === 'life' && (
              <LifePanel
                state={state}
                catalog={catalog}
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
                onCommitExpansionState={handleCommitExpansionState}
              />
            )}
          </div>

          {/* Wide Desktop Right Context Rail */}
          <aside className="hidden xl:block xl:col-span-3 xl:sticky xl:top-20 space-y-5">
            {currentEra && (
              <section className="holo-card rounded-2xl overflow-hidden">
                <div className="relative h-32 w-full">
                  <EraBackdropImage
                    src={currentEra.bannerImage}
                    alt={currentEra.name}
                    title={currentEra.name}
                    className="h-full w-full"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#111720] via-[#111720]/70 to-[#111720]/10" />
                  <div className="absolute bottom-2.5 left-4 right-4">
                    <div className="font-mono-tabular text-[11px] text-[#E0A43E]">
                      {formatGalacticYear(state.currentYear)}
                    </div>
                    <div className="font-display text-xl font-bold tracking-wide text-white">
                      {currentEra.name}
                    </div>
                  </div>
                </div>
                <div className="p-4 space-y-2.5 text-xs">
                  <div className="text-[#94A3B8]">
                    Allegiance: <span className="text-[#E6EDF5] font-medium">{currentFaction?.name}</span>
                  </div>
                  {nextMilestone ? (
                    <div className="border-t border-[#1E2937] pt-2.5">
                      <div className="text-[#7B8BA0]">Approaching Turning Point</div>
                      <div className="font-mono-tabular text-[#E0A43E] font-medium mt-0.5">
                        {formatGalacticYear(nextMilestone.year)}
                      </div>
                    </div>
                  ) : (
                    <div className="border-t border-[#1E2937] pt-2.5 text-[#7B8BA0]">
                      Final chapter of this era&apos;s recorded timeline.
                    </div>
                  )}
                </div>
              </section>
            )}

            <section className="holo-card rounded-2xl p-4 space-y-2.5">
              <h3 className="font-display text-lg font-bold tracking-wide text-white">
                Possessions & Circle
              </h3>
              <div className="space-y-1.5 text-xs text-[#9FB0C3]">
                <div>
                  Starships Owned:{' '}
                  <span className="font-mono-tabular text-white font-medium">
                    {(state.ownedStarshipIds ?? []).length}
                  </span>
                </div>
                <div>
                  Galactic Relics &amp; Decrees:{' '}
                  <span className="font-mono-tabular text-[#7DD3FC] font-medium">
                    {(gStateLive.discoveredRelics ?? []).length} Relics · {gStateLive.activeGalacticDecrees.length} Decrees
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
            </section>

            {topLoreDispatch && (
              <section
                data-testid="lore-dispatch-card"
                className="holo-card-cyan rounded-2xl p-4 space-y-2.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono-tabular text-[11px] uppercase tracking-wider text-[#4EA8DE]">
                    Galactic Lore Dispatch
                  </span>
                  <BookOpen className="w-4 h-4 text-[#4EA8DE] shrink-0" aria-hidden="true" />
                </div>
                <div className="text-sm font-semibold text-white">{topLoreDispatch.title}</div>
                <p className="text-xs text-[#9FB0C3] leading-relaxed">
                  {topLoreDispatch.summary}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    playDatapadTone('tap');
                    setActiveTab('chronicle');
                    setFocusCodexSignal((n) => n + 1);
                    window.setTimeout(() => {
                      document.getElementById('galactic-codex')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                    }, 80);
                  }}
                  className="min-h-[38px] w-full rounded-lg border border-[#2C3A4F] bg-[#151F2C] px-3 text-xs font-semibold text-[#CBD5E1] hover:border-[#4EA8DE] hover:text-white transition-colors"
                >
                  Open Codex Archive ({catalog.lore?.length ?? 0} Entries)
                </button>
              </section>
            )}
          </aside>
        </div>
      </main>

      {/* Mobile Fixed Thumb-Zone Navigation & Center Age-Up CTA */}
      <nav
        aria-label="Mobile navigation and age up"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 h-16 pb-safe border-t border-[#38BDF8]/20 bg-[#070C15]/95 backdrop-blur-lg shadow-[0_-8px_24px_rgba(0,0,0,0.65)]"
      >
        <div className="grid h-full grid-cols-6 items-center px-1">
          <button
            type="button"
            onClick={() => {
              playDatapadTone('nav');
              setActiveTab('chronicle');
            }}
            aria-current={activeTab === 'chronicle' ? 'page' : undefined}
            className={`min-h-[48px] flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium transition-colors ${
              activeTab === 'chronicle' ? 'text-[#E0A43E]' : 'text-[#8FA0B5]'
            }`}
          >
            <BookOpen className="w-4 h-4" aria-hidden="true" />
            <span>Chronicle</span>
          </button>

          <button
            type="button"
            onClick={() => {
              playDatapadTone('nav');
              setActiveTab('career');
            }}
            aria-current={activeTab === 'career' ? 'page' : undefined}
            className={`min-h-[48px] flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium transition-colors ${
              activeTab === 'career' ? 'text-[#E0A43E]' : 'text-[#8FA0B5]'
            }`}
          >
            <Briefcase className="w-4 h-4" aria-hidden="true" />
            <span>Careers</span>
          </button>

          <div className="flex items-center justify-center px-0.5">
            <button
              type="button"
              disabled={!state.alive || turnBlocked}
              onClick={handleAgeUp}
              aria-label="Age Up 1 Year"
              data-eligible-ageup={state.alive && !turnBlocked ? 'true' : 'false'}
              className={`w-full min-h-[46px] flex flex-col items-center justify-center rounded-xl bg-[#E0A43E] text-[#0B0F14] font-bold disabled:opacity-45 ${
                state.alive && !turnBlocked ? 'btn-age-breathe' : ''
              }`}
            >
              <FastForward className="w-4 h-4 relative z-10" aria-hidden="true" />
              <span className="text-[10px] leading-tight whitespace-nowrap relative z-10">+1 Yr</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              playDatapadTone('nav');
              setActiveTab('activities');
            }}
            aria-current={activeTab === 'activities' ? 'page' : undefined}
            className={`min-h-[48px] flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium transition-colors ${
              activeTab === 'activities' ? 'text-[#E0A43E]' : 'text-[#8FA0B5]'
            }`}
          >
            <Activity className="w-4 h-4" aria-hidden="true" />
            <span>Activities</span>
          </button>

          <button
            type="button"
            onClick={() => {
              playDatapadTone('nav');
              setActiveTab('factions');
            }}
            aria-current={activeTab === 'factions' ? 'page' : undefined}
            className={`min-h-[48px] flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium transition-colors ${
              activeTab === 'factions' ? 'text-[#E0A43E]' : 'text-[#8FA0B5]'
            }`}
          >
            <Compass className="w-4 h-4" aria-hidden="true" />
            <span>Factions</span>
          </button>

          <button
            type="button"
            onClick={() => {
              playDatapadTone('nav');
              setActiveTab('life');
            }}
            aria-current={activeTab === 'life' ? 'page' : undefined}
            className={`min-h-[48px] flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium transition-colors ${
              activeTab === 'life' ? 'text-[#E0A43E]' : 'text-[#8FA0B5]'
            }`}
          >
            <Heart className="w-4 h-4" aria-hidden="true" />
            <span>Life</span>
          </button>
        </div>
      </nav>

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
        <EventModal event={pendingEvent} state={state} onChoose={handleResolveEvent} />
      )}

      {/* Interactive Minigame Modal */}
      {activeMinigame && phase === 'playing' && (
        <MinigameModal
          config={activeMinigame}
          bestScore={state.minigameStats?.bestScoreByType?.[activeMinigame.type]}
          onComplete={handleCompleteMinigame}
          onCancel={() => setActiveMinigame(null)}
        />
      )}

      {/* Pause / Menu Modal */}
      <PauseModal
        open={phase === 'paused'}
        muted={muted}
        onToggleMute={handleToggleMute}
        onResume={() => setPhase('playing')}
        onOpenSchemas={() => setSchemaOpen(true)}
        onReturnTitle={() => setPhase('title')}
        onResetSave={handleResetSave}
      />

      {/* Game Over / Epitaph Modal */}
      {phase === 'gameover' && (
        <GameOverModal
          state={state}
          catalog={catalog}
          onStartFresh={handleResetSave}
          onContinueAsChild={handleContinueAsChild}
        />
      )}

      {/* Master JSON Schemas Inspector */}
      <SchemaInspectorModal
        open={schemaOpen}
        catalog={catalog}
        activeEraId={state.eraId}
        onClose={() => setSchemaOpen(false)}
      />

      {/* Offline Mode Banner */}
      <OfflineIndicator />
    </div>
  );
}
