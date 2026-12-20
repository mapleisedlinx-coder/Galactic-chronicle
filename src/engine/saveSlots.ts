import { SAVE_STORAGE_KEY } from './enginePrimitives';
import type { CharacterState, ChronicleEntry, GameCatalog, SaveSlotSummary } from './types';
import { sanitizeApStateForLoad } from './actionPoints';

export const LEGACY_SAVE_STORAGE_KEY = 'sw_life_sim_save_v2';
export const SAVE_SLOTS_STORAGE_KEY = 'sw_life_sim_save_slots_v2';
export const ACTIVE_SAVE_SLOT_KEY = 'sw_life_sim_active_slot_v2';
export const MAX_SAVE_SLOTS = 5;

const IDB_NAME = 'sw_life_sim_idb_v1';
const IDB_STORE = 'save_slots';
const ESTIMATED_LOCAL_STORAGE_QUOTA_BYTES = 4_800_000;

export const SAVE_SLOT_IDS = ['slot_1', 'slot_2', 'slot_3', 'slot_4', 'slot_5'] as const;
export type SaveSlotId = (typeof SAVE_SLOT_IDS)[number];

export interface StoredSaveSlot {
  slotId: SaveSlotId;
  updatedAt: string;
  state: CharacterState;
}

type SaveSlotMap = Partial<Record<SaveSlotId, StoredSaveSlot>>;

export type StorageHealthMode = 'healthy' | 'compacted' | 'idb_only' | 'warning';

export interface StorageHealthStatus {
  mode: StorageHealthMode;
  localBytes: number;
  estimatedQuotaBytes: number;
  usagePct: number;
  idbAvailable: boolean;
  message: string | null;
  updatedAt: string;
}

type StorageHealthListener = (status: StorageHealthStatus) => void;

let memorySlotCache: SaveSlotMap = {};
let localStorageWriteFailed = false;
let volatileSlot:SaveSlotId|undefined;
const healthListeners = new Set<StorageHealthListener>();
let currentStorageHealth: StorageHealthStatus = {
  mode: 'healthy',
  localBytes: 0,
  estimatedQuotaBytes: ESTIMATED_LOCAL_STORAGE_QUOTA_BYTES,
  usagePct: 0,
  idbAvailable: typeof indexedDB !== 'undefined',
  message: null,
  updatedAt: new Date().toISOString(),
};

function notifyStorageHealth(next: Partial<StorageHealthStatus>): void {
  currentStorageHealth = {
    ...currentStorageHealth,
    ...next,
    updatedAt: new Date().toISOString(),
  };
  for (const listener of healthListeners) {
    try {
      listener(currentStorageHealth);
    } catch {
      // Ignore subscriber exceptions
    }
  }
}

export interface StorageQuotaHealthReport extends StorageHealthStatus {
  needsBackupWarning: boolean;
}

export function getStorageHealthStatus(): StorageHealthStatus {
  const localBytes = estimateLocalSaveBytes();
  const usagePct = Math.min(100, Math.round((localBytes / ESTIMATED_LOCAL_STORAGE_QUOTA_BYTES) * 100));
  return {
    ...currentStorageHealth,
    localBytes,
    usagePct,
    idbAvailable: typeof indexedDB !== 'undefined',
  };
}

export function getStorageQuotaHealth(): StorageQuotaHealthReport {
  const status = getStorageHealthStatus();
  const needsBackupWarning =
    status.mode === 'compacted' ||
    status.mode === 'idb_only' ||
    status.mode === 'warning' ||
    status.usagePct >= 82;
  return {
    ...status,
    needsBackupWarning,
  };
}

export function subscribeStorageHealth(listener: StorageHealthListener): () => void {
  healthListeners.add(listener);
  return () => {
    healthListeners.delete(listener);
  };
}

function estimateLocalSaveBytes(): number {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return 0;
    const rawSlots = window.localStorage.getItem(SAVE_SLOTS_STORAGE_KEY) ?? '';
    const rawLegacy = window.localStorage.getItem(LEGACY_SAVE_STORAGE_KEY) ?? '';
    return (rawSlots.length + rawLegacy.length) * 2;
  } catch {
    return 0;
  }
}

function openSaveDatabase(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) {
          db.createObjectStore(IDB_STORE, { keyPath: 'slotId' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
      req.onblocked = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function idbPutSlot(record: StoredSaveSlot): Promise<boolean> {
  const db = await openSaveDatabase();
  if (!db) return false;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      // Concurrent opens can finish out of order. Check and replace atomically.
      const store = tx.objectStore(IDB_STORE);
      const current = store.get(record.slotId);
      current.onsuccess = () => {
        if (!current.result || current.result.updatedAt <= record.updatedAt) store.put(record);
      };
      tx.onabort = () => { db.close(); resolve(false); };
      tx.oncomplete = () => {
        db.close();
        resolve(true);
      };
      tx.onerror = () => {
        db.close();
        resolve(false);
      };
    } catch {
      db.close();
      resolve(false);
    }
  });
}

async function idbDeleteSlot(slotId: SaveSlotId): Promise<boolean> {
  const db = await openSaveDatabase();
  if (!db) return false;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).delete(slotId);
      tx.oncomplete = () => {
        db.close();
        resolve(true);
      };
      tx.onerror = () => {
        db.close();
        resolve(false);
      };
    } catch {
      db.close();
      resolve(false);
    }
  });
}

async function idbLoadAllSlots(): Promise<StoredSaveSlot[]> {
  const db = await openSaveDatabase();
  if (!db) return [];
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const req = tx.objectStore(IDB_STORE).getAll();
      req.onsuccess = () => {
        db.close();
        resolve(Array.isArray(req.result) ? (req.result as StoredSaveSlot[]) : []);
      };
      req.onerror = () => {
        db.close();
        resolve([]);
      };
    } catch {
      db.close();
      resolve([]);
    }
  });
}

const PROTECTED_CHRONICLE_TYPES = new Set<ChronicleEntry['type']>([
  'milestone',
  'death',
  'warning',
  'faction',
  'career',
]);

/**
 * Compacts older low-priority chronicle entries ONLY when localStorage quota is
 * exhausted. Full untruncated state is always kept in IndexedDB and memory.
 */
export function compactCharacterForLocalStorage(
  state: CharacterState,
  maxChronicleEntries = 140
): CharacterState {
  if (!Array.isArray(state.chronicle) || state.chronicle.length <= maxChronicleEntries) {
    return state;
  }
  const kept: ChronicleEntry[] = [];
  for (let i = 0; i < state.chronicle.length; i++) {
    const entry = state.chronicle[i];
    if (i < 60 || PROTECTED_CHRONICLE_TYPES.has(entry.type)) {
      kept.push(entry);
    }
    if (kept.length >= maxChronicleEntries) break;
  }
  return {
    ...state,
    chronicle: kept,
  };
}

function readSlotMap(): SaveSlotMap {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return { ...memorySlotCache };
    }
    const raw = window.localStorage.getItem(SAVE_SLOTS_STORAGE_KEY);
    if (!raw) {
      return localStorageWriteFailed ? { ...memorySlotCache } : {};
    }
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') {
      return localStorageWriteFailed ? { ...memorySlotCache } : {};
    }
    const merged: SaveSlotMap = { ...(parsed as SaveSlotMap) };
    if (localStorageWriteFailed) {
      for (const id of SAVE_SLOT_IDS) {
        const mem = memorySlotCache[id];
        const disk = merged[id];
        if (mem && (!disk || mem.updatedAt >= disk.updatedAt)) {
          merged[id] = mem;
        }
      }
    }
    return merged;
  } catch {
    return { ...memorySlotCache };
  }
}

function writeSlotMap(map: SaveSlotMap): { ok: boolean; compacted: boolean } {
  if (typeof window === 'undefined') {
    localStorageWriteFailed = true;
    return { ok: false, compacted: false };
  }
  try {
    const serialized = JSON.stringify(map);
    window.localStorage.setItem(SAVE_SLOTS_STORAGE_KEY, serialized);
    localStorageWriteFailed = false;
    const localBytes = estimateLocalSaveBytes();
    const usagePct = Math.min(100, Math.round((localBytes / ESTIMATED_LOCAL_STORAGE_QUOTA_BYTES) * 100));
    notifyStorageHealth({
      mode: usagePct >= 82 ? 'warning' : 'healthy',
      localBytes,
      usagePct,
      message:
        usagePct >= 82
          ? `Browser save storage is ${usagePct}% full — IndexedDB backup is active; consider exporting JSON backups.`
          : null,
    });
    return { ok: true, compacted: false };
  } catch {
    // Pass 1: Remove redundant legacy mirror to immediately free up to 50% quota
    try {
      window.localStorage.removeItem(LEGACY_SAVE_STORAGE_KEY);
      window.localStorage.setItem(SAVE_SLOTS_STORAGE_KEY, JSON.stringify(map));
      localStorageWriteFailed = false;
      const localBytes = estimateLocalSaveBytes();
      const usagePct = Math.min(100, Math.round((localBytes / ESTIMATED_LOCAL_STORAGE_QUOTA_BYTES) * 100));
      notifyStorageHealth({
        mode: 'warning',
        localBytes,
        usagePct,
        message: 'Freed legacy save mirror to stay within browser storage quota. Full saves are backed up in IndexedDB.',
      });
      return { ok: true, compacted: false };
    } catch {
      // Pass 2: Compact old non-milestone chronicle logs for localStorage mirror while preserving full history in IndexedDB
      const compactedMap: SaveSlotMap = {};
      for (const id of SAVE_SLOT_IDS) {
        const slot = map[id];
        if (!slot) continue;
        compactedMap[id] = {
          ...slot,
          state: compactCharacterForLocalStorage(slot.state, 120),
        };
      }
      try {
        window.localStorage.setItem(SAVE_SLOTS_STORAGE_KEY, JSON.stringify(compactedMap));
        localStorageWriteFailed = true;
        const localBytes = estimateLocalSaveBytes();
        const usagePct = Math.min(100, Math.round((localBytes / ESTIMATED_LOCAL_STORAGE_QUOTA_BYTES) * 100));
        notifyStorageHealth({
          mode: 'compacted',
          localBytes,
          usagePct,
          message:
            'Save storage reached browser localStorage limit — compacted local mirror while keeping full dynasty chronicles safe in IndexedDB.',
        });
        return { ok: true, compacted: true };
      } catch {
        localStorageWriteFailed = true;
        notifyStorageHealth({
          mode: typeof indexedDB !== 'undefined' ? 'idb_only' : 'warning',
          localBytes: estimateLocalSaveBytes(),
          usagePct: 100,
          message:
            typeof indexedDB !== 'undefined'
              ? 'Browser localStorage is full — saving full dynasty records to IndexedDB instead. Export a JSON backup for safety.'
              : 'Browser storage is full — export a JSON backup to prevent losing progress.',
        });
        return { ok: false, compacted: true };
      }
    }
  }
}

/**
 * Hydrates in-memory and localStorage save slots from IndexedDB on startup so
 * long dynasties or quota-protected sessions recover seamlessly with full history.
 */
export async function hydrateSaveSlotsFromIndexedDb(): Promise<number> {
  const idbSlots = await idbLoadAllSlots();
  if (idbSlots.length === 0) return 0;

  const currentMap = readSlotMap();
  let recovered = 0;
  let changed = false;

  for (const record of idbSlots) {
    if (!record || !(SAVE_SLOT_IDS as readonly string[]).includes(record.slotId) || !record.state) {
      continue;
    }
    const existing = currentMap[record.slotId];
    const idbIsNewer = !existing || record.updatedAt > existing.updatedAt;
    const idbHasRicherChronicle =
      Boolean(existing) &&
      record.updatedAt === existing!.updatedAt &&
      (record.state.chronicle?.length ?? 0) > (existing!.state.chronicle?.length ?? 0);

    if (idbIsNewer || idbHasRicherChronicle) {
      memorySlotCache[record.slotId] = record;
      currentMap[record.slotId] = record;
      recovered++;
      changed = true;
    }
  }

  if (changed) {
    writeSlotMap(currentMap);
  }
  return recovered;
}

export function getActiveSaveSlotId(): SaveSlotId {
  if(volatileSlot) return volatileSlot;
  try {
    if (typeof window === 'undefined' || !window.localStorage) return 'slot_1';
    const raw = window.localStorage.getItem(ACTIVE_SAVE_SLOT_KEY);
    if (raw && (SAVE_SLOT_IDS as readonly string[]).includes(raw)) {
      return raw as SaveSlotId;
    }
  } catch {
    // ignore
  }
  return 'slot_1';
}

export function setActiveSaveSlotId(slotId: SaveSlotId): void {
  volatileSlot=slotId;
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(ACTIVE_SAVE_SLOT_KEY, slotId);
    volatileSlot=undefined;
  } catch {
    // ignore
  }
}

export function saveCharacterToSlot(
  state: CharacterState,
  slotId: SaveSlotId = getActiveSaveSlotId()
): void {
  const record: StoredSaveSlot = {
    slotId,
    updatedAt: new Date(Math.max(Date.now(), (Date.parse(memorySlotCache[slotId]?.updatedAt ?? '') || 0)+1)).toISOString(),
    state,
  };
  const map = readSlotMap();
  // A pre-slots life may exist only in the legacy mirror. Promote it before
  // writing a new life into another slot, which also updates that mirror.
  if (slotId !== 'slot_1' && !Object.keys(map).length) {
    const legacy = loadRawStateFromSlot('slot_1');
    if (legacy) {
      const original: StoredSaveSlot = {slotId:'slot_1',updatedAt:record.updatedAt,state:legacy};
      memorySlotCache.slot_1 = map.slot_1 = original;
      void idbPutSlot(original);
    }
  }
  memorySlotCache[slotId] = record;
  map[slotId] = record;
  const writeRes = writeSlotMap(map);
  setActiveSaveSlotId(slotId);

  // Mirror full uncompressed record into IndexedDB asynchronously
  void idbPutSlot(record).then(saved=>{
    if (!saved && memorySlotCache[slotId]===record && (!writeRes.ok || writeRes.compacted)) {
      notifyStorageHealth({...currentStorageHealth, mode:'warning', message:writeRes.ok
        ? 'Only a shortened chronicle fits on disk. Export your full dynasty before closing.'
        : 'Save storage unavailable. Export your dynasty before closing or this progress will be lost.'});
    }
  });

  // Only keep legacy single-slot mirror when localStorage has plenty of headroom
  if (writeRes.ok && !writeRes.compacted && currentStorageHealth.usagePct < 60) {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.setItem(LEGACY_SAVE_STORAGE_KEY, JSON.stringify(state));
      }
    } catch {
      try {
        window.localStorage.removeItem(LEGACY_SAVE_STORAGE_KEY);
      } catch {
        // ignore
      }
    }
  }
}

export function loadRawStateFromSlot(slotId: SaveSlotId): CharacterState | null {
  const map = readSlotMap();
  if (map[slotId]?.state) {
    return map[slotId]!.state;
  }
  // Backward compatibility: if Slot 1 is empty, fall back to legacy single-slot key
  if (slotId === 'slot_1' && !Object.keys(map).length) {
    try {
      if (typeof window === 'undefined' || !window.localStorage) return null;
      const legacy = window.localStorage.getItem(LEGACY_SAVE_STORAGE_KEY) ?? window.localStorage.getItem(SAVE_STORAGE_KEY);
      if (!legacy) return null;
      const parsed = JSON.parse(legacy) as CharacterState;
      if (parsed && typeof parsed.name === 'string') {
        return parsed;
      }
    } catch {
      return null;
    }
  }
  return null;
}

// Timeline creation never activates a slot or writes the source life. Use add
// (not put) so even an IndexedDB-only save or another tab wins the race.
export async function insertTimeline(source: SaveSlotId, destination: SaveSlotId, state: CharacterState) {
  if (source === destination || !SAVE_SLOT_IDS.includes(destination) || !state.timeline ||
      state.timeline.source !== source || state.sandboxRules?.ironman ||
      state.sandboxRules?.challenge != null) return false;
  const db = await openSaveDatabase();
  const map = readSlotMap();
  const original = loadRawStateFromSlot(source);
  if (getActiveSaveSlotId() !== source || !original || original.id !== state.id ||
      (original.timeline?.id ?? original.id) !== state.timeline.parent ||
      original.sandboxRules?.ironman || original.sandboxRules?.challenge != null ||
      map[destination] || loadRawStateFromSlot(destination)) {
    db?.close();
    return false;
  }
  const record = { slotId: destination, updatedAt: new Date().toISOString(), state };
  if (db) {
    const stored = await new Promise<boolean>(resolve => {
      try {
        const tx = db.transaction(IDB_STORE, 'readwrite');
        tx.oncomplete = () => resolve(true);
        tx.onabort = () => resolve(false);
        tx.objectStore(IDB_STORE).add(record);
      } catch { resolve(false); }
    });
    db.close();
    if (!stored) return false;
  } else if (typeof indexedDB !== 'undefined') return false;

  const fresh = readSlotMap();
  if (fresh[destination]) return false;
  if (source === 'slot_1' && !fresh.slot_1) {
    fresh.slot_1 = { slotId: source, updatedAt: record.updatedAt, state: original };
    void idbPutSlot(fresh.slot_1);
  }
  // A failed fork must never compact or evict the original to free up space.
  try {
    window.localStorage.setItem(SAVE_SLOTS_STORAGE_KEY, JSON.stringify({ ...fresh, [destination]: record }));
  } catch {
    if (!db) return false;
    localStorageWriteFailed = true;
  }
  memorySlotCache[destination] = record;
  return true;
}

export function deleteSaveSlot(slotId: SaveSlotId): void {
  delete memorySlotCache[slotId];
  const map = readSlotMap();
  delete map[slotId];
  writeSlotMap(map);
  void idbDeleteSlot(slotId);
  if (getActiveSaveSlotId() === slotId) {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.removeItem(LEGACY_SAVE_STORAGE_KEY);
      }
    } catch {
      // ignore
    }
  }
}

export function clearInMemorySaveCacheForTests(): void {
  memorySlotCache = {};
  volatileSlot=undefined;
}

export function listSaveSlots(catalog?: GameCatalog): SaveSlotSummary[] {
  const map = readSlotMap();
  return SAVE_SLOT_IDS.map((slotId, index) => {
    const record = map[slotId];
    const fallbackState = !record && slotId === 'slot_1' ? loadRawStateFromSlot('slot_1') : null;
    const st = record?.state ?? fallbackState;
    if (!st) {
      return {
        slotId,
        slotIndex: index + 1,
        label: `Slot ${index + 1}`,
        isEmpty: true,
        updatedAt: null,
      };
    }
    const eraName =
      st.galacticState?.activeAlternateEra?.name ??
      catalog?.eras.find((e) => e.id === st.eraId)?.name ??
      st.eraId;
    return {
      slotId,
      slotIndex: index + 1,
      label: `Slot ${index + 1}`,
      isEmpty: false,
      updatedAt: record?.updatedAt ?? null,
      characterName: st.name,
      timelineName: typeof st.timeline?.name === 'string' ? st.timeline.name : undefined,
      eraId: st.eraId,
      eraName,
      age: st.age,
      currentYear: st.currentYear,
      credits: st.credits,
      rankTier: st.highestRankTier ?? 1,
      generation: st.generation ?? 1,
      alive: st.alive,
    };
  });
}

export function exportCharacterSaveJson(state: CharacterState): string {
  return JSON.stringify(
    {
      format: 'galactic-chronicle-save',
      exportedAt: new Date().toISOString(),
      state,
    },
    null,
    2
  );
}

const MAX_IMPORT_JSON_CHARS = 2_000_000;
const FORBIDDEN_IMPORT_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

export function parseImportedSaveJson(rawJson: string): {
  success: boolean;
  state: CharacterState | null;
  error: string | null;
} {
  try {
    const trimmed = rawJson.trim();
    if (!trimmed) {
      return { success: false, state: null, error: 'Paste or select a valid Galactic Chronicle JSON save.' };
    }
    if (trimmed.length > MAX_IMPORT_JSON_CHARS) {
      return {
        success: false,
        state: null,
        error: 'Save file exceeds the maximum supported size (2 MB).',
      };
    }
    const parsed = JSON.parse(trimmed, (key, value) =>
      FORBIDDEN_IMPORT_KEYS.has(key) ? undefined : value
    ) as { format?: string; state?: CharacterState } & Partial<CharacterState>;
    const candidate =
      parsed && parsed.format === 'galactic-chronicle-save' && parsed.state
        ? parsed.state
        : (parsed as CharacterState);
    if (
      !candidate ||
      typeof candidate !== 'object' ||
      Array.isArray(candidate) ||
      typeof candidate.name !== 'string' ||
      !candidate.name.trim() ||
      typeof candidate.eraId !== 'string' ||
      !candidate.eraId.trim() ||
      typeof candidate.age !== 'number' ||
      !Number.isFinite(candidate.age) ||
      candidate.age < 0 ||
      !candidate.stats ||
      typeof candidate.stats !== 'object' ||
      Array.isArray(candidate.stats)
    ) {
      return {
        success: false,
        state: null,
        error: 'Invalid save format: missing required character fields.',
      };
    }
    const clampStat = (val: unknown, fallback = 50, min = 0, max = 100): number => {
      if (typeof val !== 'number' || !Number.isFinite(val)) return fallback;
      return Math.max(min, Math.min(max, Math.round(val)));
    };
    const rawStats = candidate.stats as unknown as Record<string, unknown>;
    const sanitizedFactionRep: Record<string, number> = {};
    if (candidate.factionRep && typeof candidate.factionRep === 'object' && !Array.isArray(candidate.factionRep)) {
      for (const [k, v] of Object.entries(candidate.factionRep)) {
        if (typeof v === 'number' && Number.isFinite(v)) {
          sanitizedFactionRep[k] = Math.max(-100, Math.min(100, Math.round(v)));
        }
      }
    }

    const sanitized: CharacterState = {
      ...candidate,
      age: Math.max(0, Math.min(200, Math.floor(candidate.age))),
      currentYear:
        typeof candidate.currentYear === 'number' && Number.isFinite(candidate.currentYear)
          ? Math.round(candidate.currentYear)
          : 0,
      credits:
        typeof candidate.credits === 'number' && Number.isFinite(candidate.credits)
          ? Math.max(-1_000_000_000, Math.min(1_000_000_000, Math.round(candidate.credits)))
          : 0,
      galactic_heat: clampStat(candidate.galactic_heat, 0, 0, 100),
      forceLevel: clampStat(candidate.forceLevel, 0, 0, 100),
      forceAlignment: clampStat(candidate.forceAlignment, 0, -100, 100),
      stats: {
        health: clampStat(rawStats.health, 75, 0, 100),
        morale: clampStat(rawStats.morale, 65, 0, 100),
        intellect: clampStat(rawStats.intellect, 50, 0, 100),
        combat: clampStat(rawStats.combat, 40, 0, 100),
        charisma: clampStat(rawStats.charisma, 50, 0, 100),
      },
      factionRep: sanitizedFactionRep,
      ...sanitizeApStateForLoad({
        ...candidate,
        age: Math.max(0, Math.min(200, Math.floor(candidate.age))),
      }),
      chronicle: Array.isArray(candidate.chronicle)
        ? candidate.chronicle.filter((c) => c && typeof c === 'object' && typeof c.title === 'string' && typeof c.body === 'string')
        : [],
      canonDivergences: Array.isArray(candidate.canonDivergences)
        ? candidate.canonDivergences.filter((d) => d && typeof d.flashpointId === 'string')
        : undefined,
      starshipDeckModules: Array.isArray(candidate.starshipDeckModules)
        ? candidate.starshipDeckModules.filter((m) => typeof m === 'string')
        : undefined,
      livingCompanions:
        candidate.livingCompanions && typeof candidate.livingCompanions === 'object' && Array.isArray(candidate.livingCompanions.roster)
          ? candidate.livingCompanions
          : undefined,
      galacticMarket:
        candidate.galacticMarket && typeof candidate.galacticMarket === 'object' && candidate.galacticMarket.cargo && typeof candidate.galacticMarket.cargo === 'object'
          ? candidate.galacticMarket
          : undefined,
      shadowRivals:
        candidate.shadowRivals && typeof candidate.shadowRivals === 'object' && Array.isArray(candidate.shadowRivals.rivals)
          ? candidate.shadowRivals
          : undefined,
      tacticalShowdownStats:
        candidate.tacticalShowdownStats && typeof candidate.tacticalShowdownStats === 'object'
          ? candidate.tacticalShowdownStats
          : undefined,
      divergenceEngine:
        candidate.divergenceEngine && typeof candidate.divergenceEngine === 'object' && Array.isArray(candidate.divergenceEngine.threads)
          ? candidate.divergenceEngine
          : undefined,
      localLoreMaster:
        candidate.localLoreMaster && typeof candidate.localLoreMaster === 'object'
          ? candidate.localLoreMaster
          : undefined,
      legacyInstitution:
        candidate.legacyInstitution && typeof candidate.legacyInstitution === 'object' && typeof candidate.legacyInstitution.name === 'string'
          ? candidate.legacyInstitution
          : undefined,
      ancestralEchoes:
        candidate.ancestralEchoes && typeof candidate.ancestralEchoes === 'object' && Array.isArray(candidate.ancestralEchoes.echoes)
          ? candidate.ancestralEchoes
          : undefined,
      shipInterior:
        candidate.shipInterior && typeof candidate.shipInterior === 'object'
          ? candidate.shipInterior
          : undefined,
      everydayExpanded:
        candidate.everydayExpanded && typeof candidate.everydayExpanded === 'object'
          ? candidate.everydayExpanded
          : undefined,
      skillEncounterStats:
        candidate.skillEncounterStats && typeof candidate.skillEncounterStats === 'object'
          ? candidate.skillEncounterStats
          : undefined,
      worldStory:
        candidate.worldStory && typeof candidate.worldStory === 'object'
          ? candidate.worldStory
          : undefined,
      deepLife:
        candidate.deepLife && typeof candidate.deepLife === 'object'
          ? candidate.deepLife
          : undefined,
      sandboxRules:
        candidate.sandboxRules && typeof candidate.sandboxRules === 'object'
          ? candidate.sandboxRules
          : undefined,
      activeScenario:
        candidate.activeScenario && typeof candidate.activeScenario === 'object'
          ? candidate.activeScenario
          : null,
      npcMemoryLedger: Array.isArray(candidate.npcMemoryLedger)
        ? candidate.npcMemoryLedger.filter((m) => m && typeof m.id === 'string' && typeof m.npcName === 'string')
        : undefined,
    };
    return { success: true, state: sanitized, error: null };
  } catch {
    return { success: false, state: null, error: 'Could not parse JSON. Verify the save file is intact.' };
  }
}

export interface DynastyBackupSlotPreview {
  slotId: SaveSlotId;
  characterName: string;
  age: number;
  eraId: string;
}

export interface DynastyBackupInspection {
  valid: boolean;
  format: 'dynasty_bundle' | 'slot_bundle' | 'single_slot' | 'invalid';
  formatLabel: string;
  exportedAt: string | null;
  slotPreviews: DynastyBackupSlotPreview[];
  hallOfFameCount: number;
  hallOfLegendsCount: number;
  achievementsCount: number;
  weeklyRecordsCount: number;
  includesPreferences: boolean;
  error: string | null;
}

export interface DynastyBackupRestoreResult {
  success: boolean;
  importedCount: number;
  hallOfFameCount: number;
  achievementsCount: number;
  weeklyRecordsCount: number;
  restoredPreferences: boolean;
  primaryState: CharacterState | null;
  error: string | null;
}

const DYNASTY_AUX_KEYS = {
  hallOfFame: 'sw_life_sim_hall_of_fame_v1',
  hallOfLegends: 'galactic_chronicle_hall_of_legends_v1',
  achievements: 'galactic_chronicle_achievements_v1',
  weeklyRecords: 'gc_weekly_challenge_records_v1',
  navPrefs: 'gc_nav_prefs_v2',
  graphicsPrefs: 'galactic_chronicle_graphics_prefs_v1',
  soundMuted: 'galactic_chronicle_muted',
  ambienceEnabled: 'galactic_chronicle_ambience',
  hapticsEnabled: 'galactic_chronicle_haptics',
  reduceMotion: 'galactic_chronicle_reduce_motion',
} as const;

function readStorageJsonSafe<T>(key: string, fallback: T): T {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return fallback;
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw, (k, v) => (FORBIDDEN_IMPORT_KEYS.has(k) ? undefined : v));
    return (parsed ?? fallback) as T;
  } catch {
    return fallback;
  }
}

function readStorageFlagSafe(key: string): string | null {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeStorageJsonSafe(key: string, value: unknown): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota issues
  }
}

function writeStorageFlagSafe(key: string, value: string | null): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    if (value === null) {
      window.localStorage.removeItem(key);
    } else {
      window.localStorage.setItem(key, value);
    }
  } catch {
    // Ignore storage quota issues
  }
}

export function exportAllSlotsBundleJson(): string {
  const slots: Record<string, CharacterState> = {};
  const map = readSlotMap();
  for (const slotId of SAVE_SLOT_IDS) {
    const rec = map[slotId];
    if (rec?.state) {
      slots[slotId] = rec.state;
    }
  }
  return JSON.stringify(
    {
      format: 'galactic-chronicle-bundle',
      exportedAt: new Date().toISOString(),
      slots,
    },
    null,
    2
  );
}

/**
 * Exports a single complete Dynasty Archive containing all 5 save slots,
 * active slot pointer, Hall of Fame, Hall of Legends, Achievements,
 * Weekly Challenge records, and user preferences.
 */
export function exportFullDynastyBundleJson(): string {
  const slots: Record<string, CharacterState> = {};
  const map = readSlotMap();
  for (const slotId of SAVE_SLOT_IDS) {
    const rec = map[slotId];
    if (rec?.state) {
      slots[slotId] = rec.state;
    } else if (slotId === 'slot_1') {
      const legacy = loadRawStateFromSlot('slot_1');
      if (legacy) slots[slotId] = legacy;
    }
  }

  const hallOfFame = readStorageJsonSafe<unknown[]>(DYNASTY_AUX_KEYS.hallOfFame, []);
  const hallOfLegends = readStorageJsonSafe<unknown[]>(DYNASTY_AUX_KEYS.hallOfLegends, []);
  const achievements = readStorageJsonSafe<Record<string, string>>(DYNASTY_AUX_KEYS.achievements, {});
  const weeklyChallengeRecords = readStorageJsonSafe<Record<string, unknown>>(
    DYNASTY_AUX_KEYS.weeklyRecords,
    {}
  );

  const preferences = {
    navPrefs: readStorageJsonSafe<unknown>(DYNASTY_AUX_KEYS.navPrefs, null),
    graphicsPrefs: readStorageJsonSafe<unknown>(DYNASTY_AUX_KEYS.graphicsPrefs, null),
    soundMuted: readStorageFlagSafe(DYNASTY_AUX_KEYS.soundMuted),
    ambienceEnabled: readStorageFlagSafe(DYNASTY_AUX_KEYS.ambienceEnabled),
    hapticsEnabled: readStorageFlagSafe(DYNASTY_AUX_KEYS.hapticsEnabled),
    reduceMotion: readStorageFlagSafe(DYNASTY_AUX_KEYS.reduceMotion),
  };

  return JSON.stringify(
    {
      format: 'galactic-chronicle-dynasty-bundle',
      schemaVersion: 1,
      exportedAt: new Date().toISOString(),
      activeSlotId: getActiveSaveSlotId(),
      slots,
      hallOfFame: Array.isArray(hallOfFame) ? hallOfFame : [],
      hallOfLegends: Array.isArray(hallOfLegends) ? hallOfLegends : [],
      achievements:
        achievements && typeof achievements === 'object' && !Array.isArray(achievements)
          ? achievements
          : {},
      weeklyChallengeRecords:
        weeklyChallengeRecords &&
        typeof weeklyChallengeRecords === 'object' &&
        !Array.isArray(weeklyChallengeRecords)
          ? weeklyChallengeRecords
          : {},
      preferences,
    },
    null,
    2
  );
}

export function downloadDynastyBackupArchive(filename?: string): boolean {
  if (typeof window === 'undefined' || typeof document === 'undefined' || typeof Blob === 'undefined') {
    return false;
  }
  try {
    const json = exportFullDynastyBundleJson();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const stamp = new Date().toISOString().slice(0, 10);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = filename ?? `galactic-chronicle-dynasty-${stamp}.json`;
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    return true;
  } catch {
    return false;
  }
}

/**
 * Validates and previews any backup JSON file (Full Dynasty Bundle, Multi-Slot Bundle,
 * or Single-Slot Export) before overwriting player data.
 */
export function inspectDynastyBackupBundle(rawJson: string): DynastyBackupInspection {
  try {
    const trimmed = rawJson.trim();
    if (!trimmed) {
      return {
        valid: false,
        format: 'invalid',
        formatLabel: 'Empty input',
        exportedAt: null,
        slotPreviews: [],
        hallOfFameCount: 0,
        hallOfLegendsCount: 0,
        achievementsCount: 0,
        weeklyRecordsCount: 0,
        includesPreferences: false,
        error: 'Select or paste a valid Galactic Chronicle JSON backup.',
      };
    }

    const parsed = JSON.parse(trimmed, (key, value) =>
      FORBIDDEN_IMPORT_KEYS.has(key) ? undefined : value
    ) as Record<string, unknown>;

    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return {
        valid: false,
        format: 'invalid',
        formatLabel: 'Invalid JSON',
        exportedAt: null,
        slotPreviews: [],
        hallOfFameCount: 0,
        hallOfLegendsCount: 0,
        achievementsCount: 0,
        weeklyRecordsCount: 0,
        includesPreferences: false,
        error: 'Backup payload is not a valid JSON object.',
      };
    }

    const format = parsed.format;
    if (format === 'galactic-chronicle-dynasty-bundle' || format === 'galactic-chronicle-bundle') {
      const slotsObj = parsed.slots as Record<string, unknown> | undefined;
      const slotPreviews: DynastyBackupSlotPreview[] = [];
      if (slotsObj && typeof slotsObj === 'object' && !Array.isArray(slotsObj)) {
        for (const slotId of SAVE_SLOT_IDS) {
          const candidate = slotsObj[slotId];
          if (!candidate) continue;
          const checked = parseImportedSaveJson(JSON.stringify(candidate));
          if (checked.success && checked.state) {
            slotPreviews.push({
              slotId,
              characterName: checked.state.name,
              age: checked.state.age,
              eraId: checked.state.eraId,
            });
          }
        }
      }

      const hallCount = Array.isArray(parsed.hallOfFame) ? parsed.hallOfFame.length : 0;
      const legendsCount = Array.isArray(parsed.hallOfLegends) ? parsed.hallOfLegends.length : 0;
      const achCount =
        parsed.achievements && typeof parsed.achievements === 'object' && !Array.isArray(parsed.achievements)
          ? Object.keys(parsed.achievements).length
          : 0;
      const weeklyCount =
        parsed.weeklyChallengeRecords &&
        typeof parsed.weeklyChallengeRecords === 'object' &&
        !Array.isArray(parsed.weeklyChallengeRecords)
          ? Object.keys(parsed.weeklyChallengeRecords).length
          : 0;

      if (slotPreviews.length === 0 && hallCount === 0 && achCount === 0 && weeklyCount === 0) {
        return {
          valid: false,
          format: 'invalid',
          formatLabel: 'Empty Archive',
          exportedAt: typeof parsed.exportedAt === 'string' ? parsed.exportedAt : null,
          slotPreviews: [],
          hallOfFameCount: 0,
          hallOfLegendsCount: 0,
          achievementsCount: 0,
          weeklyRecordsCount: 0,
          includesPreferences: false,
          error: 'Backup archive contained no valid saves or dynasty records.',
        };
      }

      return {
        valid: true,
        format: format === 'galactic-chronicle-dynasty-bundle' ? 'dynasty_bundle' : 'slot_bundle',
        formatLabel:
          format === 'galactic-chronicle-dynasty-bundle'
            ? 'Full Dynasty Backup Archive'
            : 'Multi-Slot Save Bundle',
        exportedAt: typeof parsed.exportedAt === 'string' ? parsed.exportedAt : null,
        slotPreviews,
        hallOfFameCount: hallCount,
        hallOfLegendsCount: legendsCount,
        achievementsCount: achCount,
        weeklyRecordsCount: weeklyCount,
        includesPreferences: Boolean(parsed.preferences && typeof parsed.preferences === 'object'),
        error: null,
      };
    }

    const single = parseImportedSaveJson(trimmed);
    if (single.success && single.state) {
      return {
        valid: true,
        format: 'single_slot',
        formatLabel: 'Single Character Save',
        exportedAt: typeof parsed.exportedAt === 'string' ? parsed.exportedAt : null,
        slotPreviews: [
          {
            slotId: 'slot_1',
            characterName: single.state.name,
            age: single.state.age,
            eraId: single.state.eraId,
          },
        ],
        hallOfFameCount: 0,
        hallOfLegendsCount: 0,
        achievementsCount: 0,
        weeklyRecordsCount: 0,
        includesPreferences: false,
        error: null,
      };
    }

    return {
      valid: false,
      format: 'invalid',
      formatLabel: 'Unrecognized Format',
      exportedAt: null,
      slotPreviews: [],
      hallOfFameCount: 0,
      hallOfLegendsCount: 0,
      achievementsCount: 0,
      weeklyRecordsCount: 0,
      includesPreferences: false,
      error: single.error ?? 'Unrecognized Galactic Chronicle backup file.',
    };
  } catch {
    return {
      valid: false,
      format: 'invalid',
      formatLabel: 'Corrupt JSON',
      exportedAt: null,
      slotPreviews: [],
      hallOfFameCount: 0,
      hallOfLegendsCount: 0,
      achievementsCount: 0,
      weeklyRecordsCount: 0,
      includesPreferences: false,
      error: 'Could not parse backup JSON. Verify the file is complete.',
    };
  }
}

export function restoreFullDynastyBundle(
  rawJson: string,
  targetSlotId: SaveSlotId
): DynastyBackupRestoreResult {
  const inspection = inspectDynastyBackupBundle(rawJson);
  if (!inspection.valid) {
    return {
      success: false,
      importedCount: 0,
      hallOfFameCount: 0,
      achievementsCount: 0,
      weeklyRecordsCount: 0,
      restoredPreferences: false,
      primaryState: null,
      error: inspection.error ?? 'Backup validation failed.',
    };
  }

  try {
    const parsed = JSON.parse(rawJson.trim(), (key, value) =>
      FORBIDDEN_IMPORT_KEYS.has(key) ? undefined : value
    ) as Record<string, unknown>;

    if (inspection.format === 'single_slot') {
      const single = parseImportedSaveJson(rawJson);
      if (!single.success || !single.state) {
        return {
          success: false,
          importedCount: 0,
          hallOfFameCount: 0,
          achievementsCount: 0,
          weeklyRecordsCount: 0,
          restoredPreferences: false,
          primaryState: null,
          error: single.error,
        };
      }
      saveCharacterToSlot(single.state, targetSlotId);
      return {
        success: true,
        importedCount: 1,
        hallOfFameCount: 0,
        achievementsCount: 0,
        weeklyRecordsCount: 0,
        restoredPreferences: false,
        primaryState: single.state,
        error: null,
      };
    }

    const slotsObj = (parsed.slots as Record<string, unknown> | undefined) ?? {};
    let importedCount = 0;
    let primaryState: CharacterState | null = null;
    const preferredActiveSlot =
      typeof parsed.activeSlotId === 'string' &&
      (SAVE_SLOT_IDS as readonly string[]).includes(parsed.activeSlotId)
        ? (parsed.activeSlotId as SaveSlotId)
        : targetSlotId;

    for (const slotId of SAVE_SLOT_IDS) {
      const candidate = slotsObj[slotId];
      if (!candidate) continue;
      const checked = parseImportedSaveJson(JSON.stringify(candidate));
      if (checked.success && checked.state) {
        saveCharacterToSlot(checked.state, slotId);
        importedCount += 1;
        if (!primaryState || slotId === preferredActiveSlot) {
          primaryState = checked.state;
        }
      }
    }

    if (preferredActiveSlot && slotsObj[preferredActiveSlot]) {
      setActiveSaveSlotId(preferredActiveSlot);
    } else if (primaryState) {
      setActiveSaveSlotId(targetSlotId);
    }

    let hallOfFameCount = 0;
    if (Array.isArray(parsed.hallOfFame)) {
      const validHof = parsed.hallOfFame.filter(
        (e) => e && typeof e === 'object' && typeof (e as Record<string, unknown>).name === 'string'
      );
      writeStorageJsonSafe(DYNASTY_AUX_KEYS.hallOfFame, validHof);
      hallOfFameCount = validHof.length;
    }

    if (Array.isArray(parsed.hallOfLegends)) {
      writeStorageJsonSafe(DYNASTY_AUX_KEYS.hallOfLegends, parsed.hallOfLegends);
    }

    let achievementsCount = 0;
    if (parsed.achievements && typeof parsed.achievements === 'object' && !Array.isArray(parsed.achievements)) {
      writeStorageJsonSafe(DYNASTY_AUX_KEYS.achievements, parsed.achievements);
      achievementsCount = Object.keys(parsed.achievements).length;
    }

    let weeklyRecordsCount = 0;
    if (
      parsed.weeklyChallengeRecords &&
      typeof parsed.weeklyChallengeRecords === 'object' &&
      !Array.isArray(parsed.weeklyChallengeRecords)
    ) {
      writeStorageJsonSafe(DYNASTY_AUX_KEYS.weeklyRecords, parsed.weeklyChallengeRecords);
      weeklyRecordsCount = Object.keys(parsed.weeklyChallengeRecords).length;
    }

    let restoredPreferences = false;
    if (parsed.preferences && typeof parsed.preferences === 'object' && !Array.isArray(parsed.preferences)) {
      const prefs = parsed.preferences as Record<string, unknown>;
      if (prefs.navPrefs && typeof prefs.navPrefs === 'object') {
        writeStorageJsonSafe(DYNASTY_AUX_KEYS.navPrefs, prefs.navPrefs);
        restoredPreferences = true;
      }
      if (prefs.graphicsPrefs && typeof prefs.graphicsPrefs === 'object') {
        writeStorageJsonSafe(DYNASTY_AUX_KEYS.graphicsPrefs, prefs.graphicsPrefs);
        restoredPreferences = true;
      }
      if (prefs.soundMuted !== undefined) {
        writeStorageFlagSafe(
          DYNASTY_AUX_KEYS.soundMuted,
          typeof prefs.soundMuted === 'string' ? prefs.soundMuted : null
        );
        restoredPreferences = true;
      }
      if (prefs.ambienceEnabled !== undefined) {
        writeStorageFlagSafe(
          DYNASTY_AUX_KEYS.ambienceEnabled,
          typeof prefs.ambienceEnabled === 'string' ? prefs.ambienceEnabled : null
        );
        restoredPreferences = true;
      }
      if (prefs.hapticsEnabled !== undefined) {
        writeStorageFlagSafe(
          DYNASTY_AUX_KEYS.hapticsEnabled,
          typeof prefs.hapticsEnabled === 'string' ? prefs.hapticsEnabled : null
        );
        restoredPreferences = true;
      }
      if (prefs.reduceMotion !== undefined) {
        writeStorageFlagSafe(
          DYNASTY_AUX_KEYS.reduceMotion,
          typeof prefs.reduceMotion === 'string' ? prefs.reduceMotion : null
        );
        restoredPreferences = true;
      }
    }

    return {
      success: true,
      importedCount,
      hallOfFameCount,
      achievementsCount,
      weeklyRecordsCount,
      restoredPreferences,
      primaryState,
      error: null,
    };
  } catch {
    return {
      success: false,
      importedCount: 0,
      hallOfFameCount: 0,
      achievementsCount: 0,
      weeklyRecordsCount: 0,
      restoredPreferences: false,
      primaryState: null,
      error: 'Failed to restore dynasty backup archive.',
    };
  }
}

export function importSaveBundleOrSingleSlot(
  rawJson: string,
  targetSlotId: SaveSlotId
): {
  success: boolean;
  importedCount: number;
  primaryState: CharacterState | null;
  error: string | null;
} {
  const res = restoreFullDynastyBundle(rawJson, targetSlotId);
  return {
    success: res.success,
    importedCount: res.importedCount,
    primaryState: res.primaryState,
    error: res.error,
  };
}


