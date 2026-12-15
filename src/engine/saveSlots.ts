import type { CharacterState, ChronicleEntry, GameCatalog, SaveSlotSummary } from './types';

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
      tx.objectStore(IDB_STORE).put(record);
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
  if (typeof window === 'undefined' || !window.localStorage) {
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
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(ACTIVE_SAVE_SLOT_KEY, slotId);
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
    updatedAt: new Date().toISOString(),
    state,
  };
  memorySlotCache[slotId] = record;

  const map = readSlotMap();
  map[slotId] = record;
  const writeRes = writeSlotMap(map);
  setActiveSaveSlotId(slotId);

  // Mirror full uncompressed record into IndexedDB asynchronously
  void idbPutSlot(record);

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
  if (slotId === 'slot_1') {
    try {
      if (typeof window === 'undefined' || !window.localStorage) return null;
      const legacy = window.localStorage.getItem(LEGACY_SAVE_STORAGE_KEY);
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
    const sanitized: CharacterState = {
      ...candidate,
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
    };
    return { success: true, state: sanitized, error: null };
  } catch {
    return { success: false, state: null, error: 'Could not parse JSON. Verify the save file is intact.' };
  }
}

export function exportAllSlotsBundleJson(): string {
  const slots: Record<string, CharacterState> = {};
  for (const slotId of SAVE_SLOT_IDS) {
    const rec = readSlotMap()[slotId];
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

export function importSaveBundleOrSingleSlot(
  rawJson: string,
  targetSlotId: SaveSlotId
): {
  success: boolean;
  importedCount: number;
  primaryState: CharacterState | null;
  error: string | null;
} {
  try {
    const trimmed = rawJson.trim();
    if (!trimmed) {
      return { success: false, importedCount: 0, primaryState: null, error: 'Select or paste a valid JSON backup.' };
    }
    const parsed = JSON.parse(trimmed, (key, value) =>
      FORBIDDEN_IMPORT_KEYS.has(key) ? undefined : value
    ) as { format?: string; slots?: Record<string, CharacterState> };

    if (parsed && parsed.format === 'galactic-chronicle-bundle' && parsed.slots && typeof parsed.slots === 'object') {
      let importedCount = 0;
      let primaryState: CharacterState | null = null;
      for (const slotId of SAVE_SLOT_IDS) {
        const candidate = parsed.slots[slotId];
        if (!candidate) continue;
        const checked = parseImportedSaveJson(JSON.stringify(candidate));
        if (checked.success && checked.state) {
          saveCharacterToSlot(checked.state, slotId);
          importedCount += 1;
          if (!primaryState || slotId === targetSlotId) {
            primaryState = checked.state;
          }
        }
      }
      if (importedCount === 0) {
        return { success: false, importedCount: 0, primaryState: null, error: 'Backup bundle contained no valid saves.' };
      }
      return { success: true, importedCount, primaryState, error: null };
    }

    const single = parseImportedSaveJson(trimmed);
    if (!single.success || !single.state) {
      return { success: false, importedCount: 0, primaryState: null, error: single.error };
    }
    saveCharacterToSlot(single.state, targetSlotId);
    return { success: true, importedCount: 1, primaryState: single.state, error: null };
  } catch {
    return { success: false, importedCount: 0, primaryState: null, error: 'Invalid JSON backup file.' };
  }
}

