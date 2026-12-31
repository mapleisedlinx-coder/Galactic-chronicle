import { SAVE_STORAGE_KEY, getPlayableChildren } from '../enginePrimitives';
import type { CharacterState, ChronicleEntry, GameCatalog, HallOfLegendsEntry, SaveSlotSummary } from '../types';
import { IDB_STORE, openSaveDatabase, idbPutSlot, idbDeleteSlot, idbLoadAllSlots } from './indexedDb';

export const LEGACY_SAVE_STORAGE_KEY = 'sw_life_sim_save_v2';
export const SAVE_SLOTS_STORAGE_KEY = 'sw_life_sim_save_slots_v2';
export const ACTIVE_SAVE_SLOT_KEY = 'sw_life_sim_active_slot_v2';
export const MAX_SAVE_SLOTS = 5;
const ESTIMATED_LOCAL_STORAGE_QUOTA_BYTES = 4_800_000;

export const SAVE_SLOT_IDS = ['slot_1', 'slot_2', 'slot_3', 'slot_4', 'slot_5'] as const;
export type SaveSlotId = (typeof SAVE_SLOT_IDS)[number];

export interface StoredSaveSlot {
  slotId: SaveSlotId;
  updatedAt: string;
  state: CharacterState;
  /** Browser-local outbox, never part of exported character data. */
  pendingHall?: HallOfLegendsEntry;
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

export function readSlotMap(): SaveSlotMap {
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
  slotId: SaveSlotId = getActiveSaveSlotId(),
  activate = true
): void {
  const record: StoredSaveSlot = {
    slotId,
    updatedAt: new Date(Math.max(Date.now(), (Date.parse(memorySlotCache[slotId]?.updatedAt ?? '') || 0)+1)).toISOString(),
    state,
  };
  const map = readSlotMap();
  const old=map[slotId];
  if(old?.state.id===state.id && old.pendingHall)record.pendingHall=old.pendingHall;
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
  if (activate) setActiveSaveSlotId(slotId);

  // Mirror full uncompressed record into IndexedDB asynchronously
  void idbPutSlot(record).then(saved=>{
    if (!saved && memorySlotCache[slotId]===record && (!writeRes.ok || writeRes.compacted)) {
      notifyStorageHealth({...currentStorageHealth, mode:'warning', message:writeRes.ok
        ? 'Only a shortened chronicle fits on disk. Export your full dynasty before closing.'
        : 'Save storage unavailable. Export your dynasty before closing or this progress will be lost.'});
    }
  });

  // A nonactivating background write must not replace the active life's
  // single-slot mirror. Keep that mirror only when there is storage headroom.
  if (activate && writeRes.ok && !writeRes.compacted && currentStorageHealth.usagePct < 60) {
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

/**
 * Succession is a special one-way transfer: do not expose an heir in memory
 * until the complete slot record has reached durable storage. Ordinary saves
 * keep their existing quota/IndexedDB recovery path. If the full atomic write
 * cannot fit, refuse succession without modifying the original slot or Hall.
 */
/** Exact local durable baseline, excluding outbox metadata. No memory fallback:
 * a different tab must not be hidden by this tab's volatile cache. */
export function getDurableSlotRevision(slotId:SaveSlotId):string|null {
  try {
    const raw=window.localStorage.getItem(SAVE_SLOTS_STORAGE_KEY);
    const map=raw?JSON.parse(raw) as SaveSlotMap:{};
    if(map[slotId]?.state)return JSON.stringify(map[slotId]!.state);
    if(slotId==='slot_1'&&!Object.keys(map).length) {
      const legacy=window.localStorage.getItem(LEGACY_SAVE_STORAGE_KEY)??window.localStorage.getItem(SAVE_STORAGE_KEY);
      return legacy?JSON.stringify(JSON.parse(legacy)):null;
    }
  }catch {/* not durably available */}
  return null;
}

/** Compare the canonical inputs to an estate transfer against the stored
 * parent snapshot, not merely the parent ID and annual tick. */
function estateSnapshot(s:CharacterState): string {
  return JSON.stringify([
    s.id,s.currentYear,s.age,s.eraId,s.timeline?.id??null,s.alive,s.credits,s.designatedHeirId??null,
    s.deepLife?.willDirective??null,Boolean(s.deepLife?.willFiled),s.everydayExpanded?.estateWillPlan??'balanced_family',
    getPlayableChildren(s).map(c=>[c.id,c.age??0,c.alive!==false,c.speciesId??null,c.species]),
    s.relationships.filter(r=>r.role==='Spouse'||r.role==='Partner').map(r=>[r.id,r.role,r.alive!==false,r.sharedLife?.estranged??false]),
    (s.debtState?.activeLoans??[]).map(l=>l.principalRemaining),
    Boolean(s.legacyInstitution),s.sovereignHorizon?.testament?.trustReserveCredits??0,s.sovereignHorizon?.testament?.designatedHeirId??null,
    s.ownedStarshipIds??[],s.ownedAssetIds??[],
    (s.realEstate?.properties??[]).map(p=>[p.id,p.ownership]),
    (s.ownedVenues??[]).map(v=>[v.id,v.typeId,Boolean(v.companyOwned)]),
    s.businessEmpire?[s.businessEmpire.companyName,s.businessEmpire.founderEquityPct??100,s.businessEmpire.history?.map(h=>[h.year,h.valuation])??[]]:null,
    s.tycoonEmpire?[s.tycoonEmpire.consortiumName,s.tycoonEmpire.acquiredSubsidiaryIds??[]]:null,
  ]);
}
function persistDynastyTransition(
  parent: CharacterState, next: CharacterState, slotId: SaveSlotId, mode: 'estate' | 'vault_scenario', pendingHall?:HallOfLegendsEntry, expectedRevision?:string|null,
): boolean {
  const receipt = next.handoffReceipt;
  if (getActiveSaveSlotId() !== slotId || parent.id === next.id || (pendingHall && (pendingHall.id!=='legend_'+parent.id||pendingHall.archivedYear!==parent.currentYear))) return false;
  if (mode==='estate') {
    if (!receipt || receipt.version!==1 || receipt.parentId !== parent.id || receipt.heirId !== next.id ||
        receipt.year !== parent.currentYear || next.currentYear !== parent.currentYear) return false;
  } else {
    const scenario=next.vaultScenario;
    if (receipt || !scenario || scenario.version!==1 || scenario.mode!=='vault_scenario'||scenario.parentId!==parent.id||
        scenario.heirId!==next.id||scenario.sourceYear!==parent.currentYear||scenario.sourceEraId!==parent.eraId||
        scenario.targetYear!==next.currentYear||scenario.targetEraId!==next.eraId||next.parentEntryId!==parent.id) return false;
  }
  try {
    if (typeof window === 'undefined' || !window.localStorage) return false;
    const map = readSlotMap();
    const existing = map[slotId]?.state ?? loadRawStateFromSlot(slotId);
    if (map[slotId]?.pendingHall) return false;
    if (!existing || existing.id!==parent.id || (existing.timeline?.id??null)!==(parent.timeline?.id??null)) return false;
    // A validated browser baseline allows pending local actions to be included
    // directly in the heir save without first overwriting an intervening tab.
    // Direct callers without a baseline still require exact estate parity.
    if(expectedRevision!==undefined ? (expectedRevision===null||getDurableSlotRevision(slotId)!==expectedRevision)
        : estateSnapshot(existing)!==estateSnapshot(parent))return false;
    const record: StoredSaveSlot = {
      slotId,
      updatedAt: new Date(Math.max(Date.now(), (Date.parse(map[slotId]?.updatedAt ?? '') || 0)+1,
        (Date.parse(memorySlotCache[slotId]?.updatedAt ?? '') || 0)+1)).toISOString(),
      state: next,
      pendingHall,
    };
    // setItem on a single key is atomic. Do not update the in-memory record
    // or issue an IndexedDB write until this has succeeded.
    const serialized = JSON.stringify({ ...map, [slotId]: record });
    try {
      window.localStorage.setItem(SAVE_SLOTS_STORAGE_KEY, serialized);
    } catch {
      // The old, duplicate mirror can occupy half the quota. Remove it only
      // when the original parent has an authoritative on-disk slot record.
      // Never delete the sole durable copy of a legacy-only parent.
      const disk = JSON.parse(window.localStorage.getItem(SAVE_SLOTS_STORAGE_KEY) ?? '{}') as SaveSlotMap;
      if (disk[slotId]?.state.id !== parent.id) return false;
      window.localStorage.removeItem(LEGACY_SAVE_STORAGE_KEY);
      window.localStorage.setItem(SAVE_SLOTS_STORAGE_KEY, serialized);
    }
    memorySlotCache[slotId] = record;
    localStorageWriteFailed = false;
    void idbPutSlot(record);
    // The legacy mirror is redundant once the full map is committed.
    try { window.localStorage.removeItem(LEGACY_SAVE_STORAGE_KEY); } catch { /* committed slot remains authoritative */ }
    return true;
  } catch {
    return false;
  }
}

export function persistSuccessionState(parent:CharacterState,next:CharacterState,slotId:SaveSlotId,pendingHall?:HallOfLegendsEntry,expectedRevision?:string|null):boolean {
  return persistDynastyTransition(parent,next,slotId,'estate',pendingHall,expectedRevision);
}
export function persistVaultScenarioState(parent:CharacterState,next:CharacterState,slotId:SaveSlotId,expectedRevision?:string|null):boolean {
  return persistDynastyTransition(parent,next,slotId,'vault_scenario',undefined,expectedRevision);
}
/** Recover the exact prepared Hall entry from the committed slot outbox.
 * Deleting an already acknowledged Hall entry cannot be undone on startup. */
export function recoverPendingSuccessionHall(write:(entry:HallOfLegendsEntry)=>boolean):void {
  try {
    if(typeof window==='undefined'||!window.localStorage)return;
    const raw=window.localStorage.getItem(SAVE_SLOTS_STORAGE_KEY);
    if(!raw)return;
    const map=JSON.parse(raw) as SaveSlotMap;
    for(const slotId of SAVE_SLOT_IDS){
      const old=map[slotId], entry=old?.pendingHall, receipt=old?.state.handoffReceipt;
      if(!old||!entry||!receipt||receipt.heirId!==old.state.id||entry.id!=='legend_'+receipt.parentId||entry.archivedYear!==receipt.year||
          !Number.isFinite(entry.legacyScore)||typeof entry.name!=='string')continue;
      if(!write(entry))continue;
      const {pendingHall:_,...record}=old;
      const updated={...record,updatedAt:new Date(Math.max(Date.now(),Date.parse(old.updatedAt)+1)).toISOString()};
      const proposed={...map,[slotId]:updated};
      window.localStorage.setItem(SAVE_SLOTS_STORAGE_KEY,JSON.stringify(proposed));
      map[slotId]=updated;
      memorySlotCache[slotId]=updated;
      void idbPutSlot(updated);
    }
  }catch {/* retry on next startup */}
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
      factionId: st.factionId,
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
