import {notifyNativeAppReady,waitForSaveCheck} from '../engine/appUpdater';
import {tickReplayProgress} from '../engine/replay/progress';
import { persistHallOfLegendsEntry } from '../engine/storyEngine';
import { catalogForCharacter } from '../engine/governance/registry';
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
import { getActiveSaveSlotId, persistSuccessionStateDurable, persistVaultScenarioStateDurable, recoverPendingSuccessionHall, getDurableSlotRevision, loadRawStateFromSlot, type SaveSlotId } from '../engine/saveSlots';
import { BASE_CATALOG } from '../engine/catalog';
import { dedupeChronicleEntries } from '../engine/chronicleIds';
import { alignArchiveAfterChronicleDedupe, captureMilestoneArchive } from '../engine/chronicle/milestoneArchive';
import { CHRONICLE_LIMIT, recentChronicle } from '../engine/chronicle/entries';
import {
  buildHallOfFameEntry,
  enforceAttributeHardCaps,
  getLegacyScore,
  hydrateCatalogForEra,
  loadHallOfFame,
  migrateCharacterState,
  saveGameStateDurable,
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
  hydrateSaveInventory,
  type SaveInventoryResult,
  subscribeStorageHealth,
} from '../engine/saveSlots';
import { formatFeedbackWithDeltas } from '../engine/tacticalFeedback';
import type {
  CharacterState,
  GameCatalog,
  HallOfFameEntry,
  HallOfLegendsEntry,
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

/** The latest playing snapshot is confirmed only by its own slot CAS. */
export type PlayingSaveStatus = {
  phase: 'pending' | 'committed' | 'error';
  slotId: SaveSlotId;
  ownerId: string;
};

export type SaveInventoryStatus='loading'|'ready'|'unavailable';
export interface GameStateCore {
  savedState: CharacterState | null;
  state: CharacterState | null;
  baseCatalog: GameCatalog;
  loadedEraId: string | null;
  eraLoading: boolean;
  catalogError: string | null;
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
  playingSaveStatus: PlayingSaveStatus | null;
  saveInventoryStatus:SaveInventoryStatus;
  saveInventoryMessage:string|null;
  updateReloadLocked:boolean;
  liveAnnouncement: string;
}

type GameStateAction =
  | { type: 'SET_SAVED_STATE'; payload: CharacterState | null }
  | { type: 'SET_STATE'; payload: CharacterState | null }
  | { type: 'SET_CATALOG'; catalog: GameCatalog; loadedEraId?: string | null }
  | { type: 'SET_ERA_LOADING'; loading: boolean }
  | { type: 'SET_CATALOG_ERROR'; error: string | null }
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
  | { type: 'SET_PLAYING_SAVE_STATUS'; status: PlayingSaveStatus | null }
  | { type: 'SET_LIVE_ANNOUNCEMENT'; text: string }
  | { type:'SET_SAVE_INVENTORY';status:SaveInventoryStatus;message:string|null }
  | { type:'SET_UPDATE_RELOAD_LOCK';locked:boolean };

function createInitialGameStateCore(): GameStateCore {
  return {
    savedState: migrateCharacterState(loadRawStateFromSlot(getActiveSaveSlotId()), false),
    state: null,
    baseCatalog: BASE_CATALOG,
    loadedEraId: null,
    eraLoading: false,
    catalogError: null,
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
    playingSaveStatus: null,
    saveInventoryStatus:'loading',saveInventoryMessage:null,updateReloadLocked:false,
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
    case 'SET_CATALOG_ERROR':
      return { ...prev, catalogError: action.error };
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
    case 'SET_PLAYING_SAVE_STATUS':
      return { ...prev, playingSaveStatus: action.status };
    case 'SET_SAVE_INVENTORY':return {...prev,saveInventoryStatus:action.status,saveInventoryMessage:action.message};
    case 'SET_UPDATE_RELOAD_LOCK':return {...prev,updateReloadLocked:action.locked};
    case 'SET_LIVE_ANNOUNCEMENT':
      return { ...prev, liveAnnouncement: action.text };
    default:
      return prev;
  }
}

export interface GameStateContextValue extends GameStateCore {
  catalog: GameCatalog;
  playingSlotId: SaveSlotId | null;
  modalFlags: UiModalFlags;
  dispatchModal: React.Dispatch<UiModalAction>;
  makeModalSetter: (
    key: UiModalKey
  ) => (next: boolean | ((prev: boolean) => boolean)) => void;
  latestStateRef: React.MutableRefObject<CharacterState | null>;
  setSavedState: (next: CharacterState | null) => void;
  setState: (next: CharacterState | null, expectedRevision?: string | null) => boolean;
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
  commitSuccession: (parent: CharacterState, next: CharacterState, slotId: SaveSlotId, mode?: 'estate' | 'vault_scenario', pendingHall?:HallOfLegendsEntry) => Promise<boolean>;
  flushPendingSave: () => Promise<boolean>;
  retrySaveInventory:()=>Promise<boolean>;
  prepareUpdateReload:()=>Promise<boolean>;
  canUseCurrentNavigation:(expected:CharacterState,expectedCatalog?:GameCatalog)=>boolean;
  releaseUpdateReload:()=>void;
  cancelPendingSave: () => void;
  ensureEraDataLoaded: (eraId: string, activate?: boolean) => Promise<GameCatalog | null>;
  activateEraData: (eraId: string, hydrated: GameCatalog) => void;
}

const GameStateContext = createContext<GameStateContextValue | null>(null);

export const GameStateProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [core, dispatch] = useReducer(gameStateReducer, undefined, createInitialGameStateCore);
  const [modalFlags, dispatchModal] = useReducer(uiModalReducer, INITIAL_UI_MODAL_FLAGS);

  const catalog = useMemo(
    () => catalogForCharacter(worldCatalog(core.baseCatalog, core.state?.world?.faction), core.state),
    [core.baseCatalog, core.state?.world?.faction, core.state?.galacticState?.activeAlternateEra?.proceduralJobs, core.state?.electionState?.heldOffice, core.state?.currentJobId]
  );

  const catalogRef = useRef(catalog);
  catalogRef.current = catalog;
  const loadRequestRef = useRef(0);
  const loadedCatalogRef = useRef<{ eraId: string; catalog: GameCatalog } | null>(null);
  const pendingLoadRef = useRef<{ eraId: string; activate: boolean; promise: Promise<GameCatalog | null> } | null>(null);
  const saveTimerRef = useRef<number | null>(null);
  const inventoryStatusRef=useRef<SaveInventoryStatus>('loading');
  const inventoryRequestRef=useRef<Promise<boolean>|null>(null);
  const reloadLockRef=useRef(false);
  const nativeReadyRef=useRef(false);
  // One playing life owns its slot and exact durable baseline. The active
  // picker is shared storage: another tab may change it while we are playing.
  type SaveSession = { slotId: SaveSlotId; ownerId: string; revision: string | null };
  type PendingSave = { state: CharacterState; owner: SaveSession };
  const pendingSaveStateRef = useRef<PendingSave | null>(null);
  const activeRevisionRef = useRef<SaveSession | null>(null);
  const inFlightSaveRef = useRef<Promise<boolean> | null>(null);
  const saveFailureRef = useRef<string | null>(null);
  const transitionInFlightRef = useRef(false);
  const latestStateRef = useRef<CharacterState | null>(null);
  latestStateRef.current = core.state;

  const burstSeqRef = useRef(0);
  const burstTimerRef = useRef<number | null>(null);
  const lastActionDiffRef = useRef<{
    before: CharacterState;
    after: CharacterState;
    ts: number;
  } | null>(null);

  const canUseCurrentNavigation=useCallback((expected:CharacterState,expectedCatalog?:GameCatalog)=>!reloadLockRef.current&&!transitionInFlightRef.current&&inventoryStatusRef.current==='ready'&&latestStateRef.current===expected&&loadedCatalogRef.current?.eraId===expected.eraId&&!pendingLoadRef.current&&(!expectedCatalog||catalogRef.current===expectedCatalog),[]);

  const setSavedState = useCallback(
    (payload: CharacterState | null) => dispatch({ type: 'SET_SAVED_STATE', payload }),
    []
  );
  const setState = useCallback(
    (payload: CharacterState | null, expectedRevision?: string | null) => {
      // A life switch must have awaited flush (or an explicitly confirmed erase).
      if (reloadLockRef.current||inventoryStatusRef.current!=='ready'||pendingSaveStateRef.current || inFlightSaveRef.current || transitionInFlightRef.current) return false;
      const slotId = getActiveSaveSlotId();
      const revision = getDurableSlotRevision(slotId);
      // A revision read after a stale payload is not authentication of that
      // payload. Compare the actual selected record (or its pure migration)
      // before adopting a baseline, including auto-resume and restore callers.
      const raw = payload ? loadRawStateFromSlot(slotId) : null;
      const payloadMatches = !payload || Boolean(raw && raw.id === payload.id &&
        (JSON.stringify(raw) === JSON.stringify(payload) ||
          JSON.stringify(migrateCharacterState(raw, false)) === JSON.stringify(payload)));
      if (payload && (!payloadMatches || revision === null ||
          (expectedRevision !== undefined && revision !== expectedRevision) ||
          getDurableSlotRevision(slotId) !== revision)) {
        const warning = 'This save changed or is not durably available. Refresh the slot before playing.';
        dispatch({ type: 'SET_STORAGE_WARNING', warning });
        dispatch({ type: 'SET_FEEDBACK', feedback: warning });
        return false;
      }
      activeRevisionRef.current = payload ? { slotId, ownerId: payload.id, revision } : null;
      saveFailureRef.current = null;
      latestStateRef.current = payload;
      dispatch({ type: 'SET_STATE', payload });
      dispatch({ type: 'SET_PLAYING_SAVE_STATUS', status: payload ? {phase:'committed',slotId,ownerId:payload.id} : null });
      return true;
    },
    []
  );
  const setPhase = useCallback(
    (phase: GamePhase) => {if(!reloadLockRef.current)dispatch({ type: 'SET_PHASE', phase });},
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

  const retrySaveInventory=useCallback(()=>{
    if(inventoryRequestRef.current)return inventoryRequestRef.current;
    inventoryStatusRef.current='loading';dispatch({type:'SET_SAVE_INVENTORY',status:'loading',message:null});
    const run=(async()=>{
      let result:SaveInventoryResult;
      try{result=await waitForSaveCheck(hydrateSaveInventory(s=>migrateCharacterState(s,false)!==null),{status:'unavailable',recovered:0,mode:'unknown',message:'The save inventory check timed out. Existing data was not replaced; retry storage.'} as SaveInventoryResult);}catch{result={status:'unavailable',recovered:0,mode:'unknown',message:'Saved lives could not be checked. Existing data was not replaced.'};}
      inventoryStatusRef.current=result.status;
      if(result.status==='ready'){
        try{recoverPendingSuccessionHall(persistHallOfLegendsEntry);}catch{/* outbox remains durable */}
        if(!activeRevisionRef.current)setSavedState(migrateCharacterState(loadRawStateFromSlot(getActiveSaveSlotId()),false));
        // Native plugin acknowledgement is only a boot readiness signal, not
        // an installation guarantee. Never confirm an unverified save inventory.
        if(!nativeReadyRef.current){nativeReadyRef.current=true;void notifyNativeAppReady();}
      }else setStorageWarning(result.message);
      dispatch({type:'SET_SAVE_INVENTORY',status:result.status,message:result.message});
      return result.status==='ready';
    })();inventoryRequestRef.current=run;void run.finally(()=>{if(inventoryRequestRef.current===run)inventoryRequestRef.current=null;});return run;
  },[setSavedState,setStorageWarning]);
  useEffect(() => {
    void retrySaveInventory();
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
      } else if (status.mode === 'healthy' && !saveFailureRef.current) {
        setStorageWarning(null);
      }
    });
  }, [setFeedback, retrySaveInventory, setStorageWarning]);

  const activateEraData = useCallback((eraId: string, hydrated: GameCatalog) => {
    loadedCatalogRef.current = { eraId, catalog: hydrated };
    dispatch({ type: 'SET_CATALOG', catalog: hydrated, loadedEraId: eraId });
    dispatch({ type: 'SET_CATALOG_ERROR', error: null });
  }, []);

  // Fail closed: no caller can create, continue or advance a life on BASE_CATALOG.
  // A destination catalog can be prepared without replacing the current era.
  const ensureEraDataLoaded = useCallback(
    (eraId: string, activate = true): Promise<GameCatalog | null> => {
      const pending = pendingLoadRef.current;
      if (pending?.eraId === eraId && pending.activate === activate) return pending.promise;
      const reqId = ++loadRequestRef.current;
      const loaded = loadedCatalogRef.current;
      if (loaded?.eraId === eraId) {
        pendingLoadRef.current = null;
        dispatch({ type: 'SET_ERA_LOADING', loading: false });
        dispatch({ type: 'SET_CATALOG_ERROR', error: null });
        return Promise.resolve(loaded.catalog);
      }
      dispatch({ type: 'SET_ERA_LOADING', loading: true });
      dispatch({ type: 'SET_CATALOG_ERROR', error: null });
      const promise = (async () => {
        try {
          const hydrated = await hydrateCatalogForEra(BASE_CATALOG, eraId);
          if (loadRequestRef.current !== reqId) return null;
          if (activate) activateEraData(eraId, hydrated);
          return hydrated;
        } catch (error) {
          if (loadRequestRef.current === reqId) {
            const kind=(error as {kind?:string}|null)?.kind;
            dispatch({ type: 'SET_CATALOG_ERROR', error: kind==='invalid'
              ? 'Era data is invalid or belongs to another build. Your saved life has not been changed. Check installation or update and retry.'
              : kind==='offline'
              ? 'This complete era is not installed for offline play. Your saved life has not been changed. Reconnect to install its data and retry.'
              : 'Unable to load the complete era data. Your saved life has not been changed. Check your connection and try again.' });
          }
          return null;
        } finally {
          if (loadRequestRef.current === reqId) {
            pendingLoadRef.current = null;
            dispatch({ type: 'SET_ERA_LOADING', loading: false });
          }
        }
      })();
      pendingLoadRef.current = { eraId, activate, promise };
      return promise;
    },
    [activateEraData]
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

  const saveFailure = useCallback((warning: string) => {
    saveFailureRef.current = warning;
    const owner = activeRevisionRef.current;
    if(owner)dispatch({type:'SET_PLAYING_SAVE_STATUS',status:{phase:'error',slotId:owner.slotId,ownerId:owner.ownerId}});
    setStorageWarning(warning);
    setFeedback(warning);
  }, [setStorageWarning, setFeedback]);

  const writePendingSave = useCallback(async (toSave: PendingSave): Promise<boolean> => {
    const { owner, state } = toSave;
    if (owner !== activeRevisionRef.current || owner.ownerId !== state.id || owner.revision === null) {
      saveFailure('The playing save no longer owns this slot. Export your current life before reloading.');
      return false;
    }
    try {
      const result = await saveGameStateDurable(state, owner.slotId, false, owner.revision);
      if (!result.success || !result.revision || result.durable === 'none') {
        saveFailure('Progress was not durably saved. Another tab may have changed this slot or storage is unavailable. Export your current life before reloading.');
        return false;
      }
      // Adopt ONLY the revision returned by this exact write, never a fresh
      // getDurableSlotRevision that might already belong to another tab.
      owner.revision = result.revision;
      if (saveFailureRef.current) setStorageWarning(null);
      saveFailureRef.current = null;
      setSavedState(state);
      if (!state.alive) {
        try {
          const hof = saveHallOfFameEntry(buildHallOfFameEntry(state, catalogRef.current, getLegacyScore(state, catalogRef.current), 'fallen'));
          dispatch({ type: 'SET_HALL_OF_FAME', entries: hof });
        } catch { setFeedback('Life saved. The Hall of Fame could not be updated.'); }
      }
      return true;
    } catch {
      saveFailure('Save storage could not confirm this write. Export your current life before closing.');
      return false;
    }
  }, [saveFailure, setSavedState, setStorageWarning, setFeedback]);

  const flushPendingSave = useCallback(async (): Promise<boolean> => {
    if (transitionInFlightRef.current) return false;
    if (saveTimerRef.current !== null) {
      window.clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }
    if (inFlightSaveRef.current) return inFlightSaveRef.current;
    const run = (async () => {
      // Serialize writes. If the player acts during an asynchronous commit,
      // their newer immutable snapshot follows the just-confirmed revision.
      while (pendingSaveStateRef.current) {
        const pending = pendingSaveStateRef.current;
        if(pending.owner===activeRevisionRef.current)dispatch({type:'SET_PLAYING_SAVE_STATUS',status:{phase:'pending',slotId:pending.owner.slotId,ownerId:pending.owner.ownerId}});
        if (!await writePendingSave(pending)) return false;
        if (pendingSaveStateRef.current === pending) {
          pendingSaveStateRef.current = null;
          // Do not label a newer queued action or another slot as confirmed.
          if(pending.owner===activeRevisionRef.current)
            dispatch({type:'SET_PLAYING_SAVE_STATUS',status:{phase:'committed',slotId:pending.owner.slotId,ownerId:pending.owner.ownerId}});
        }
      }
      return true;
    })();
    inFlightSaveRef.current = run;
    try { return await run; }
    finally { if (inFlightSaveRef.current === run) inFlightSaveRef.current = null; }
  }, [writePendingSave]);

  const releaseUpdateReload=useCallback(()=>{reloadLockRef.current=false;dispatch({type:'SET_UPDATE_RELOAD_LOCK',locked:false});},[]);
  const prepareUpdateReload=useCallback(async()=>{
    if(reloadLockRef.current||inventoryStatusRef.current!=='ready'||transitionInFlightRef.current)return false;
    reloadLockRef.current=true;dispatch({type:'SET_UPDATE_RELOAD_LOCK',locked:true});
    try{
      if(!await waitForSaveCheck(flushPendingSave(),false)||pendingSaveStateRef.current||saveFailureRef.current){releaseUpdateReload();return false;}
      // Re-read ALL slots under the same durable queue after the final flush.
      // A concurrent newer save or failed inventory read must not be mistaken
      // for a safe reload, even when the playing snapshot has no queued write.
      const inventory=await waitForSaveCheck(hydrateSaveInventory(s=>migrateCharacterState(s,false)!==null),{status:'unavailable',recovered:0,mode:'unknown',message:null} as SaveInventoryResult);
      const owner=activeRevisionRef.current;
      if(inventory.status!=='ready'||pendingSaveStateRef.current||transitionInFlightRef.current||owner&&(owner.revision===null||getDurableSlotRevision(owner.slotId)!==owner.revision)){
        releaseUpdateReload();return false;
      }
      return true;
    }catch{releaseUpdateReload();return false;}
  },[flushPendingSave,releaseUpdateReload]);

  const cancelPendingSave = useCallback(() => {
    if (inFlightSaveRef.current) return;
    if (saveTimerRef.current !== null) {
      window.clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }
    pendingSaveStateRef.current = null;
    dispatch({type:'SET_PLAYING_SAVE_STATUS',status:null});
  }, []);

  useEffect(() => {
    const saveOnHide = () => {
      if (document.hidden) void flushPendingSave();
    };
    const saveOnPageHide = () => { void flushPendingSave(); };
    const warnOnUnload = (event: BeforeUnloadEvent) => {
      if (!pendingSaveStateRef.current && !inFlightSaveRef.current && !transitionInFlightRef.current) return;
      // The browser may stop asynchronous IDB on unload; never pretend the
      // queued operation is durable. Give the player a chance to export/retry.
      void flushPendingSave();
      event.preventDefault();
      event.returnValue = '';
    };
    document.addEventListener('visibilitychange', saveOnHide);
    window.addEventListener('pagehide', saveOnPageHide);
    window.addEventListener('beforeunload', warnOnUnload);
    return () => {
      document.removeEventListener('visibilitychange', saveOnHide);
      window.removeEventListener('pagehide', saveOnPageHide);
      window.removeEventListener('beforeunload', warnOnUnload);
      void flushPendingSave();
    };
  }, [flushPendingSave]);

  const commitState = useCallback(
    (next: CharacterState, choice?: Decision) => {
      if (transitionInFlightRef.current) return;
      if(reloadLockRef.current)return;
      const owner = activeRevisionRef.current;
      if (!owner || owner.ownerId !== next.id) {
        saveFailure('This action no longer belongs to the playing save. Reopen the active life.');
        return;
      }
      const slotId = owner.slotId;
      const prev = latestStateRef.current;
      if (prev && prev.id === next.id) {
        next=settleBusinessCareerExit(prev,next,catalog,'forced exit');
        const decision = choice ?? storyDecision(prev, next);
        if (decision) {
          const warn = () => setFeedback('Decision applied. Local checkpoint storage is unavailable.');
          if (getDurableSlotRevision(slotId) === owner.revision && !saveFailureRef.current) {
            try { capture(slotId, prev, decision, warn); } catch { warn(); }
          }
          next = recordAnswer(next, decision);
        }
      }
      const aligned = alignArchiveAfterChronicleDedupe(next,dedupeChronicleEntries(next.chronicle),prev ?? undefined);
      const archived = captureMilestoneArchive(enforceAttributeHardCaps(applySandboxRules(aligned.state)),aligned.previous,aligned.discarded);
      const safeNext = tickReplayProgress(archived.chronicle.length > CHRONICLE_LIMIT ? {...archived,chronicle:recentChronicle(archived.chronicle)} : archived);
      if (prev && prev.id === safeNext.id && prev.age === safeNext.age) {
        lastActionDiffRef.current = { before: prev, after: safeNext, ts: Date.now() };
      } else {
        lastActionDiffRef.current = null;
      }
      latestStateRef.current = safeNext;
      dispatch({ type: 'SET_STATE', payload: safeNext });
      pendingSaveStateRef.current = { state: safeNext, owner };
      dispatch({type:'SET_PLAYING_SAVE_STATUS',status:{phase:'pending',slotId:owner.slotId,ownerId:owner.ownerId}});
      if (saveTimerRef.current !== null) {
        window.clearTimeout(saveTimerRef.current);
        saveTimerRef.current = null;
      }
      if (!safeNext.alive) {
        void flushPendingSave();
        dispatch({ type: 'SET_PHASE', phase: 'gameover' });
        return;
      }
      // Year progression is a meaningful checkpoint; start its exact durable
      // commit immediately rather than leaving an extra debounce window.
      if(prev&&(safeNext.age!==prev.age||safeNext.currentYear!==prev.currentYear||safeNext.eraId!==prev.eraId)){
        void flushPendingSave();
        return;
      }
      saveTimerRef.current = window.setTimeout(() => {
        saveTimerRef.current = null;
        void flushPendingSave();
      }, 350);
    },
    [catalog, setFeedback, flushPendingSave, saveFailure]
  );

  const commitSuccession = useCallback(async (parent: CharacterState, next: CharacterState, slotId: SaveSlotId, mode: 'estate' | 'vault_scenario'='estate', pendingHall?:HallOfLegendsEntry): Promise<boolean> => {
    if(reloadLockRef.current)return false;
    // If death's final-year save is in flight, let its exact CAS settle first.
    if (inFlightSaveRef.current && !await inFlightSaveRef.current) return false;
    if (reloadLockRef.current||latestStateRef.current !== parent || getActiveSaveSlotId() !== slotId || transitionInFlightRef.current || inFlightSaveRef.current) return false;
    recoverPendingSuccessionHall(persistHallOfLegendsEntry);
    const owner = activeRevisionRef.current;
    const revision = owner?.slotId === slotId && owner.ownerId === parent.id ? owner.revision : null;
    if (revision === null || getDurableSlotRevision(slotId) !== revision) return false;
    const aligned = alignArchiveAfterChronicleDedupe(next,dedupeChronicleEntries(next.chronicle),parent);
    const archived = captureMilestoneArchive(enforceAttributeHardCaps(applySandboxRules(aligned.state)),aligned.previous,aligned.discarded);
    const safeNext = tickReplayProgress(archived.chronicle.length > CHRONICLE_LIMIT ? {...archived,chronicle:recentChronicle(archived.chronicle)} : archived);
    transitionInFlightRef.current = true;
    try {
      // Pending parent changes participate directly in the one atomic heir
      // write. Do not flush and overwrite an intervening tab or show an heir
      // before the authoritative slot+outbox transaction has committed.
      const result = mode === 'estate'
        ? await persistSuccessionStateDurable(parent,safeNext,slotId,pendingHall,revision)
        : await persistVaultScenarioStateDurable(parent,safeNext,slotId,revision);
      if (!result.success || !result.revision || result.durable === 'none') return false;
      if (mode === 'estate') {
        try { recoverPendingSuccessionHall(persistHallOfLegendsEntry); } catch { /* durable outbox remains for retry */ }
      }
      cancelPendingSave();
      activeRevisionRef.current = {slotId, ownerId:safeNext.id, revision:result.revision};
      saveFailureRef.current = null;
      lastActionDiffRef.current = null;
      latestStateRef.current = safeNext;
      dispatch({ type: 'SET_STATE', payload: safeNext });
      dispatch({ type: 'SET_SAVED_STATE', payload: safeNext });
      dispatch({type:'SET_PLAYING_SAVE_STATUS',status:{phase:'committed',slotId,ownerId:safeNext.id}});
      return true;
    } catch {
      return false;
    } finally {
      transitionInFlightRef.current = false;
    }
  }, [cancelPendingSave]);

  const value: GameStateContextValue = useMemo(
    () => ({
      ...core,
      catalog,
      playingSlotId: activeRevisionRef.current?.slotId ?? null,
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
      commitSuccession,
      flushPendingSave,retrySaveInventory,prepareUpdateReload,releaseUpdateReload,canUseCurrentNavigation,
      cancelPendingSave,
      ensureEraDataLoaded,
      activateEraData,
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
      commitSuccession,
      flushPendingSave,retrySaveInventory,prepareUpdateReload,releaseUpdateReload,canUseCurrentNavigation,
      cancelPendingSave,
      ensureEraDataLoaded,
      activateEraData,
    ]
  );

  const reloadOverlay=useRef<HTMLElement|null>(null);
  useEffect(()=>{
    if(!core.updateReloadLocked)return;
    const prior=document.activeElement instanceof HTMLElement?document.activeElement:null;
    reloadOverlay.current?.focus();
    const blockKeys=(e:KeyboardEvent)=>{e.preventDefault();e.stopImmediatePropagation();};
    document.addEventListener('keydown',blockKeys,true);
    return ()=>{document.removeEventListener('keydown',blockKeys,true);if(prior?.isConnected)prior.focus();};
  },[core.updateReloadLocked]);
  return <GameStateContext.Provider value={value}><div style={{display:'contents'}} inert={core.updateReloadLocked}>{children}</div>{core.updateReloadLocked&&<main className="fixed inset-0 z-[10000] bg-[#060A12] grid place-items-center p-6 text-white" ref={reloadOverlay} tabIndex={-1} role="status" aria-live="polite" data-testid="update-save-reload-guard"><section className="max-w-md space-y-3 text-center"><h1 className="text-xl font-bold">Preparing a safe restart</h1><p>Checking the latest save and all occupied slots before applying the update. Please keep the game open.</p></section></main>}</GameStateContext.Provider>;
};

export function useGameState(): GameStateContextValue {
  const ctx = useContext(GameStateContext);
  if (!ctx) {
    throw new Error('useGameState must be used inside GameStateProvider');
  }
  return ctx;
}
