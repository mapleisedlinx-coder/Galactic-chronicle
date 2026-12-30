import type { CharacterState } from '../types';
import {
  SAVE_SLOT_IDS,
  readSlotMap,
  getActiveSaveSlotId,
  setActiveSaveSlotId,
  saveCharacterToSlot,
  loadRawStateFromSlot,
} from './slots';
import type { SaveSlotId } from './slots';
import { FORBIDDEN_IMPORT_KEYS, parseImportedSaveJson } from './importSave';
import { migrateCharacterState } from '../simulation/saveGame';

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

/** Preview and restore share the same migration gate; preview never registers a timeline. */
function validatedBackupCharacter(rawJson: string): ReturnType<typeof parseImportedSaveJson> {
  const parsed = parseImportedSaveJson(rawJson);
  if (!parsed.success || !parsed.state) return parsed;
  const migrated = migrateCharacterState(parsed.state, false);
  return migrated
    ? { success: true, state: migrated, error: null }
    : { success: false, state: null, error: 'Save file version or structure is incompatible.' };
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
      const invalidSlots: SaveSlotId[] = [];
      if (slotsObj && typeof slotsObj === 'object' && !Array.isArray(slotsObj)) {
        for (const slotId of SAVE_SLOT_IDS) {
          const candidate = slotsObj[slotId];
          if (candidate == null) continue;
          const checked = validatedBackupCharacter(JSON.stringify(candidate));
          if (checked.success && checked.state) {
            slotPreviews.push({
              slotId,
              characterName: checked.state.name,
              age: checked.state.age,
              eraId: checked.state.eraId,
            });
          } else {
            invalidSlots.push(slotId);
          }
        }
      }

      if (invalidSlots.length || (slotsObj != null && (typeof slotsObj !== 'object' || Array.isArray(slotsObj)))) {
        return {
          valid: false, format: 'invalid', formatLabel: 'Invalid save in archive',
          exportedAt: typeof parsed.exportedAt === 'string' ? parsed.exportedAt : null,
          slotPreviews, hallOfFameCount: 0, hallOfLegendsCount: 0, achievementsCount: 0,
          weeklyRecordsCount: 0, includesPreferences: false,
          error: 'Backup contains an incompatible save' + (invalidSlots.length ? ': ' + invalidSlots.join(', ') : '') + '. No slots were changed.',
        };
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

    const single = validatedBackupCharacter(trimmed);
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
      const single = validatedBackupCharacter(rawJson);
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

    const imports = new Map<SaveSlotId, CharacterState>();
    for (const slotId of SAVE_SLOT_IDS) {
      const candidate = slotsObj[slotId];
      if (candidate == null) continue;
      const checked = validatedBackupCharacter(JSON.stringify(candidate));
      if (!checked.success || !checked.state) {
        return {
          success: false, importedCount: 0, hallOfFameCount: 0, achievementsCount: 0,
          weeklyRecordsCount: 0, restoredPreferences: false, primaryState: null,
          error: checked.error ?? 'Backup validation failed.',
        };
      }
      imports.set(slotId, checked.state);
    }
    let primarySlot: SaveSlotId | undefined;
    for (const [slotId, restored] of imports) {
      saveCharacterToSlot(restored, slotId);
      importedCount += 1;
      if (!primaryState || slotId === preferredActiveSlot) {
        primaryState = restored;
        primarySlot = slotId;
      }
    }
    if (primarySlot) setActiveSaveSlotId(primarySlot);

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
