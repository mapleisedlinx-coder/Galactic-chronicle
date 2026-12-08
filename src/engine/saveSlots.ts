import type { CharacterState, GameCatalog, SaveSlotSummary } from './types';

export const LEGACY_SAVE_STORAGE_KEY = 'sw_life_sim_save_v2';
export const SAVE_SLOTS_STORAGE_KEY = 'sw_life_sim_save_slots_v2';
export const ACTIVE_SAVE_SLOT_KEY = 'sw_life_sim_active_slot_v2';
export const MAX_SAVE_SLOTS = 5;

export const SAVE_SLOT_IDS = ['slot_1', 'slot_2', 'slot_3', 'slot_4', 'slot_5'] as const;
export type SaveSlotId = (typeof SAVE_SLOT_IDS)[number];

interface StoredSaveSlot {
  slotId: SaveSlotId;
  updatedAt: string;
  state: CharacterState;
}

type SaveSlotMap = Partial<Record<SaveSlotId, StoredSaveSlot>>;

function readSlotMap(): SaveSlotMap {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return {};
    const raw = window.localStorage.getItem(SAVE_SLOTS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return {};
    return parsed as SaveSlotMap;
  } catch {
    return {};
  }
}

function writeSlotMap(map: SaveSlotMap): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(SAVE_SLOTS_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage quota errors in restricted webviews
  }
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
  const map = readSlotMap();
  map[slotId] = {
    slotId,
    updatedAt: new Date().toISOString(),
    state,
  };
  writeSlotMap(map);
  setActiveSaveSlotId(slotId);
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(LEGACY_SAVE_STORAGE_KEY, JSON.stringify(state));
    }
  } catch {
    // ignore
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
  const map = readSlotMap();
  delete map[slotId];
  writeSlotMap(map);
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
    };
    return { success: true, state: sanitized, error: null };
  } catch {
    return { success: false, state: null, error: 'Could not parse JSON. Verify the save file is intact.' };
  }
}
