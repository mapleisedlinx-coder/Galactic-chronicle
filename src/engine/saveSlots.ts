export {
  LEGACY_SAVE_STORAGE_KEY,
  SAVE_SLOTS_STORAGE_KEY,
  ACTIVE_SAVE_SLOT_KEY,
  MAX_SAVE_SLOTS,
  SAVE_SLOT_IDS,
  getStorageHealthStatus,
  getStorageQuotaHealth,
  subscribeStorageHealth,
  compactCharacterForLocalStorage,
  hydrateSaveSlotsFromIndexedDb,
  getActiveSaveSlotId,
  setActiveSaveSlotId,
  saveCharacterToSlot,
  persistSuccessionState,
  persistVaultScenarioState,
  recoverPendingSuccessionHall,
  getDurableSlotRevision,
  loadRawStateFromSlot,
  insertTimeline,
  deleteSaveSlot,
  clearInMemorySaveCacheForTests,
  listSaveSlots,
  exportCharacterSaveJson,
} from './saves/slots';
export type {
  SaveSlotId,
  StoredSaveSlot,
  StorageHealthMode,
  StorageHealthStatus,
  StorageQuotaHealthReport,
} from './saves/slots';
export { parseImportedSaveJson } from './saves/importSave';
export {
  exportAllSlotsBundleJson,
  exportFullDynastyBundleJson,
  downloadDynastyBackupArchive,
  inspectDynastyBackupBundle,
  restoreFullDynastyBundle,
  importSaveBundleOrSingleSlot,
} from './saves/backups';
export type { DynastyBackupSlotPreview, DynastyBackupInspection, DynastyBackupRestoreResult } from './saves/backups';
