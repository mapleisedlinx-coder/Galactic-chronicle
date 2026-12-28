import { settleBusinessCareerExit } from '../engine/businessExit';
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useReducer,
  useRef,
} from 'react';
import { capture, recordAnswer, storyDecision, type Decision } from '../engine/butterfly';
import { getActiveSaveSlotId } from '../engine/saveSlots';
import { BASE_CATALOG } from '../engine/catalog';
import { dedupeChronicleEntries } from '../engine/chronicleIds';
import {
  buildHallOfFameEntry,
  enforceAttributeHardCaps,
  getLegacyScore,
  hydrateCatalogForEra,
  loadGameState,
  loadHallOfFame,
  saveGameState,
  saveHallOfFameEntry,
} from '../engine/engine';
import {
  resolveOutcomeBurstFromDiff,
  type BurstDiffContext,
  type OutcomeBurstConfig,
} from '../engine/eventAnimations';
import type { EventImpactSignal } from '../engine/eventSignals';
import { applySandboxRules, worldCatalog } from '../engine/livingWorld';
import {
  hydrateSaveSlotsFromIndexedDb,
  subscribeStorageHealth,
} from '../engine/saveSlots';
import { formatFeedbackWithDeltas } from '../engine/tacticalFeedback';
import type {
  CharacterState,
  GameCatalog,
  HallOfFameEntry,
  RallyCelebrationPayload,
} from '../engine/types';
import {
  INITIAL_UI_MODAL_FLAGS,
  uiModalReducer,
  type UiModalAction,
  type UiModalFlags,
  type UiModalKey,
} from '../engine/uiModalReducer';
import type { GalacticCinematicTransition } from '../engine/cinematicTransitions';
import type { PromotionShowcaseData } from '../components/PromotionCommendationModal';

export type GamePhase = 'title' | 'playing' | 'paused' | 'gameover';

export interface GameStateCore {
  savedState: CharacterState | null;
  state: CharacterState | null;
  baseCatalog: GameCatalog;
  loadedEraId: string | null;
  eraLoading: boolean;
  phase: GamePhase;
  feedback: string | null;
  activeEventSignal: EventImpactSignal | null;
  unreadEventNotice: 'galactic' | 'character' | null;
  activeBurst: OutcomeBurstConfig | null;
  rallyCelebration: RallyCelebrationPayload | null;
  pendingPromotionShowcase: PromotionShowcaseData | null;
  activeCinematicTransition: GalacticCinematicTransition | null;
  hallOfFameEntries: HallOfFameEntry[];
  storageWarning: string | null;
  liveAnnouncement: string;
}

type GameStateAction =
  | { type: 'SET_SAVED_STATE'; payload: CharacterState | null }
  | { type: 'SET_STATE'; payload: CharacterState | null }
  | { type: 'SET_CATALOG'; catalog: GameCatalog; loadedEraId?: string | null }
  | { type: 'SET_ERA_LOADING'; loading: boolean }
  | { type: 'SET_PHASE'; phase: GamePhase }
  | { type: 'SET_FEEDBACK'; feedback: string | null }
  | { type: 'SET_ACTIVE_EVENT_SIGNAL'; signal: EventImpactSignal | null }
  | { type: 'SET_UNREAD_EVENT_NOTICE'; notice: 'galactic' | 'character' | null }
  | { type: 'SET_ACTIVE_BURST'; burst: OutcomeBurstConfig | null }
  | { type: 'SET_RALLY_CELEBRATION'; payload: RallyCelebrationPayload | null }
  | { type: 'SET_PROMOTION_SHOWCASE'; showcase: PromotionShowcaseData | null }
  | { type: 'SET_CINEMATIC_TRANSITION'; transition: GalacticCinematicTransition | null }
  | { type: 'SET_HALL_OF_FAME'; entries: HallOfFameEntry[] }
  | { type: 'SET_STORAGE_WARNING'; warning: string | null }
  | { type: 'SET_LIVE_ANNOUNCEMENT'; text: string };

function createInitialGameStateCore(): GameStateCore {
  return {
    savedState: loadGameState(),
    state: null,
    baseCatalog: BASE_CATALOG,
    loadedEraId: null,
    eraLoading: false,
    phase: 'title',
    feedback: null,
    activeEventSignal: null,
    unreadEventNotice: null,
    activeBurst: null,
    rallyCelebration: null,
    pendingPromotionShowcase: null,
    activeCinematicTransition: null,
    hallOfFameEntries: loadHallOfFame(),
    storageWarning: null,
    liveAnnouncement: '',
  };
}

function gameStateReducer(prev: GameStateCore, action: GameStateAction): GameStateCore {
  switch (action.type) {
    case 'SET_SAVED_STATE':
      return { ...prev, savedState: action.payload };
    case 'SET_STATE':
      return { ...prev, state: action.payload };
    case 'SET_CATALOG':
      return {
        ...prev,
        baseCatalog: action.catalog,
        loadedEraId:
          action.loadedEraId !== undefined ? action.loadedEraId : prev.loadedEraId,
      };
    case 'SET_ERA_LOADING':
      return { ...prev, eraLoading: action.loading };
    case 'SET_PHASE':
      return { ...prev, phase: action.phase };
    case 'SET_FEEDBACK':
      return { ...prev, feedback: action.feedback };
    case 'SET_ACTIVE_EVENT_SIGNAL':
      return { ...prev, activeEventSignal: action.signal };
    case 'SET_UNREAD_EVENT_NOTICE':
      return { ...prev, unreadEventNotice: action.notice };
    case 'SET_ACTIVE_BURST':
      return { ...prev, activeBurst: action.burst };
    case 'SET_RALLY_CELEBRATION':
      return { ...prev, rallyCelebration: action.payload };
    case 'SET_PROMOTION_SHOWCASE':
      return { ...prev, pendingPromotionShowcase: action.showcase };
    case 'SET_CINEMATIC_TRANSITION':
      return { ...prev, activeCinematicTransition: action.transition };
    case 'SET_HALL_OF_FAME':
      return { ...prev, hallOfFameEntries: action.entries };
    case 'SET_STORAGE_WARNING':
      return { ...prev, storageWarning: action.warning };
    case 'SET_LIVE_ANNOUNCEMENT':
      return { ...prev, liveAnnouncement: action.text };
    default:
      return prev;
  }
}

export interface GameStateContextValue extends GameStateCore {
  catalog: GameCatalog;
  modalFlags: UiModalFlags;
  dispatchModal: React.Dispatch<UiModalAction>;
  makeModalSetter: (
    key: UiModalKey
  ) => (next: boolean | ((prev: boolean) => boolean)) => void;
  latestStateRef: React.MutableRefObject<CharacterState | null>;
  setSavedState: (next: CharacterState | null) => void;
  setState: (next: CharacterState | null) => void;
  setPhase: (phase: GamePhase) => void;
  setFeedback: (msg: string | null) => void;
  setActiveEventSignal: (signal: EventImpactSignal | null) => void;
  setUnreadEventNotice: (notice: 'galactic' | 'character' | null) => void;
  setRallyCelebration: React.Dispatch<React.SetStateAction<RallyCelebrationPayload | null>>;
  setPendingPromotionShowcase: (showcase: PromotionShowcaseData | null) => void;
  setActiveCinematicTransition: (t: GalacticCinematicTransition | null) => void;
  setHallOfFameEntries: (entries: HallOfFameEntry[]) => void;
  setStorageWarning: (warning: string | null) => void;
  announceLive: (text: string) => void;
  showFeedback: (msg: string) => void;
  triggerOutcomeBurst: (burst: Omit<OutcomeBurstConfig, 'id'> | null) => void;
  triggerBurstFromDiff: (
    prev: CharacterState,
    next: CharacterState,
    context?: BurstDiffContext
  ) => void;
  commitState: (next: CharacterState, choice?: Decision) => void;
  flushPendingSave: () => void;
  cancelPendingSave: () => void;
  ensureEraDataLoaded: (eraId: string) => Promise<GameCatalog>;
}

const GameStateContext = createContext<GameStateContextValue | null>(null);

export const GameStateProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [core, dispatch] = useReducer(gameStateReducer, undefined, createInitialGameStateCore);
  const [modalFlags, dispatchModal] = useReducer(uiModalReducer, INITIAL_UI_MODAL_FLAGS);

  const catalog = useMemo(
    () => worldCatalog(core.baseCatalog, core.state?.world?.faction),
    [core.baseCatalog, core.state?.world?.faction]
  );

  const loadRequestRef = useRef(0);
  const saveTimerRef = useRef<number | null>(null);
  const pendingSaveStateRef = useRef<CharacterState | null>(null);
  const latestStateRef = useRef<CharacterState | null>(null);
  latestStateRef.current = core.state;

  const burstSeqRef = useRef(0);
  const burstTimerRef = useRef<number | null>(null);
  const lastActionDiffRef = useRef<{
    before: CharacterState;
    after: CharacterState;
    ts: number;
  } | null>(null);

  const setSavedState = useCallback(
    (payload: CharacterState | null) => dispatch({ type: 'SET_SAVED_STATE', payload }),
    []
  );
  const setState = useCallback(
    (payload: CharacterState | null) => dispatch({ type: 'SET_STATE', payload }),
    []
  );
  const setPhase = useCallback(
    (phase: GamePhase) => dispatch({ type: 'SET_PHASE', phase }),
    []
  );
  const setFeedback = useCallback(
    (feedback: string | null) => dispatch({ type: 'SET_FEEDBACK', feedback }),
    []
  );
  const setActiveEventSignal = useCallback(
    (signal: EventImpactSignal | null) =>
      dispatch({ type: 'SET_ACTIVE_EVENT_SIGNAL', signal }),
    []
  );
  const setUnreadEventNotice = useCallback(
    (notice: 'galactic' | 'character' | null) =>
      dispatch({ type: 'SET_UNREAD_EVENT_NOTICE', notice }),
    []
  );
  const rallyCelebrationRef = useRef<RallyCelebrationPayload | null>(core.rallyCelebration);
  rallyCelebrationRef.current = core.rallyCelebration;

  const setRallyCelebration = useCallback(
    (payload: React.SetStateAction<RallyCelebrationPayload | null>) => {
      const resolved =
        typeof payload === 'function' ? payload(rallyCelebrationRef.current) : payload;
      dispatch({ type: 'SET_RALLY_CELEBRATION', payload: resolved });
    },
    []
  );
  const setPendingPromotionShowcase = useCallback(
    (showcase: PromotionShowcaseData | null) =>
      dispatch({ type: 'SET_PROMOTION_SHOWCASE', showcase }),
    []
  );
  const setActiveCinematicTransition = useCallback(
    (transition: GalacticCinematicTransition | null) =>
      dispatch({ type: 'SET_CINEMATIC_TRANSITION', transition }),
    []
  );
  const setHallOfFameEntries = useCallback(
    (entries: HallOfFameEntry[]) => dispatch({ type: 'SET_HALL_OF_FAME', entries }),
    []
  );
  const setStorageWarning = useCallback(
    (warning: string | null) => dispatch({ type: 'SET_STORAGE_WARNING', warning }),
    []
  );
  const announceLive = useCallback(
    (text: string) => dispatch({ type: 'SET_LIVE_ANNOUNCEMENT', text }),
    []
  );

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

  const triggerOutcomeBurst = useCallback(
    (burst: Omit<OutcomeBurstConfig, 'id'> | null) => {
      if (!burst) return;
      const next: OutcomeBurstConfig = {
        ...burst,
        id: ++burstSeqRef.current,
      };
      dispatch({ type: 'SET_ACTIVE_BURST', burst: next });
      if (burstTimerRef.current !== null) {
        window.clearTimeout(burstTimerRef.current);
      }
      burstTimerRef.current = window.setTimeout(() => {
        burstTimerRef.current = null;
        dispatch({ type: 'SET_ACTIVE_BURST', burst: null });
      }, 720);
    },
    []
  );

  const triggerBurstFromDiff = useCallback(
    (prev: CharacterState, next: CharacterState, context?: BurstDiffContext) => {
      const burst = resolveOutcomeBurstFromDiff(
        prev,
        next,
        context ?? { source: 'activity' },
        burstSeqRef.current + 1
      );
      if (burst) {
        triggerOutcomeBurst({ kind: burst.kind, title: burst.title, detail: burst.detail });
      }
    },
    [triggerOutcomeBurst]
  );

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
    [catalog, setFeedback]
  );

  useEffect(() => {
    void hydrateSaveSlotsFromIndexedDb().then((n) => {
      if (n) setSavedState(loadGameState());
    });
    return subscribeStorageHealth((status) => {
      if (
        status.message &&
        (status.mode === 'compacted' ||
          status.mode === 'idb_only' ||
          status.mode === 'warning')
      ) {
        setFeedback(status.message);
        if (status.mode === 'idb_only' || status.mode === 'warning') {
          setStorageWarning(status.message);
        }
      } else if (status.mode === 'healthy') {
        setStorageWarning(null);
      }
    });
  }, [setFeedback, setSavedState, setStorageWarning]);

  const ensureEraDataLoaded = useCallback(
    async (eraId: string): Promise<GameCatalog> => {
      if (
        core.loadedEraId === eraId &&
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
      dispatch({ type: 'SET_ERA_LOADING', loading: true });
      try {
        const hydrated = await hydrateCatalogForEra(BASE_CATALOG, eraId);
        if (loadRequestRef.current === reqId) {
          dispatch({ type: 'SET_CATALOG', catalog: hydrated, loadedEraId: eraId });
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
          dispatch({ type: 'SET_ERA_LOADING', loading: false });
        }
      }
    },
    [catalog, core.loadedEraId, showFeedback]
  );

  useEffect(() => {
    if (!core.feedback) return;
    const timer = window.setTimeout(() => setFeedback(null), 4500);
    return () => window.clearTimeout(timer);
  }, [core.feedback, setFeedback]);

  useEffect(() => {
    return () => {
      if (burstTimerRef.current !== null) {
        window.clearTimeout(burstTimerRef.current);
      }
    };
  }, []);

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

  const cancelPendingSave = useCallback(() => {
    if (saveTimerRef.current !== null) {
      window.clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }
    pendingSaveStateRef.current = null;
  }, []);

  useEffect(() => {
    const saveOnHide = () => {
      if (document.hidden) flushPendingSave();
    };
    document.addEventListener('visibilitychange', saveOnHide);
    window.addEventListener('pagehide', flushPendingSave);
    window.addEventListener('beforeunload', flushPendingSave);
    return () => {
      document.removeEventListener('visibilitychange', saveOnHide);
      window.removeEventListener('pagehide', flushPendingSave);
      window.removeEventListener('beforeunload', flushPendingSave);
      flushPendingSave();
    };
  }, [flushPendingSave]);

  const commitState = useCallback(
    (next: CharacterState, choice?: Decision) => {
      const prev = latestStateRef.current;
      if (prev && prev.id === next.id) {
        next=settleBusinessCareerExit(prev,next,catalog,'forced exit');
        const decision = choice ?? storyDecision(prev, next);
        if (decision) {
          const warn = () => setFeedback('Decision applied. Local checkpoint storage is unavailable.');
          try { capture(getActiveSaveSlotId(), prev, decision, warn); } catch { warn(); }
          next = recordAnswer(next, decision);
        }
      }
      const dedupedChronicle = dedupeChronicleEntries(next.chronicle);
      const dedupedNext =
        dedupedChronicle === next.chronicle ? next : { ...next, chronicle: dedupedChronicle };
      const safeNext = enforceAttributeHardCaps(applySandboxRules(dedupedNext));
      if (prev && prev.id === safeNext.id && prev.age === safeNext.age) {
        lastActionDiffRef.current = { before: prev, after: safeNext, ts: Date.now() };
      } else {
        lastActionDiffRef.current = null;
      }
      latestStateRef.current = safeNext;
      dispatch({ type: 'SET_STATE', payload: safeNext });
      dispatch({ type: 'SET_SAVED_STATE', payload: safeNext });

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
        dispatch({ type: 'SET_HALL_OF_FAME', entries: hof });
        dispatch({ type: 'SET_PHASE', phase: 'gameover' });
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
    [catalog, setFeedback]
  );

  const value: GameStateContextValue = useMemo(
    () => ({
      ...core,
      catalog,
      modalFlags,
      dispatchModal,
      makeModalSetter,
      latestStateRef,
      setSavedState,
      setState,
      setPhase,
      setFeedback,
      setActiveEventSignal,
      setUnreadEventNotice,
      setRallyCelebration,
      setPendingPromotionShowcase,
      setActiveCinematicTransition,
      setHallOfFameEntries,
      setStorageWarning,
      announceLive,
      showFeedback,
      triggerOutcomeBurst,
      triggerBurstFromDiff,
      commitState,
      flushPendingSave,
      cancelPendingSave,
      ensureEraDataLoaded,
    }),
    [
      core,
      catalog,
      modalFlags,
      makeModalSetter,
      setSavedState,
      setState,
      setPhase,
      setFeedback,
      setActiveEventSignal,
      setUnreadEventNotice,
      setRallyCelebration,
      setPendingPromotionShowcase,
      setActiveCinematicTransition,
      setHallOfFameEntries,
      setStorageWarning,
      announceLive,
      showFeedback,
      triggerOutcomeBurst,
      triggerBurstFromDiff,
      commitState,
      flushPendingSave,
      cancelPendingSave,
      ensureEraDataLoaded,
    ]
  );

  return <GameStateContext.Provider value={value}>{children}</GameStateContext.Provider>;
};

export function useGameState(): GameStateContextValue {
  const ctx = useContext(GameStateContext);
  if (!ctx) {
    throw new Error('useGameState must be used inside GameStateProvider');
  }
  return ctx;
}
