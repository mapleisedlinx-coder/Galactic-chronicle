import type { CharacterState } from '../types';
import {
  SAVE_SLOT_IDS,
  readSlotMap,
  getActiveSaveSlotId,
  saveCharacterToSlots,
  saveCharacterToSlotsDurable,
  loadRawStateFromSlot,
} from './slots';
import type { SaveSlotId,SlotRevisionSnapshot,SlotWriteResult } from './slots';
import { FORBIDDEN_IMPORT_KEYS, parseImportedSaveJson } from './importSave';
import { migrateCharacterState } from '../simulation/saveGame';

export interface DynastyBackupSlotPreview {
  slotId: SaveSlotId;
  characterName: string;
  age: number;
  eraId: string;
  year:number;
  credits:number;
  difficulty?:string;
  seed?:number;
  templateId?:string;
  timelineName?:string;
}

export interface DynastyBackupInspection {
  valid: boolean;
  format: 'dynasty_bundle' | 'slot_bundle' | 'single_slot' | 'invalid';
  formatLabel: string;
  exportedAt: string | null;
  schemaVersion?:number|'legacy';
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
  durable?:SlotWriteResult['durable'];
  warning?:string;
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

function writeStorageJsonSafe(key:string,value:unknown):boolean{
 try{window.localStorage.setItem(key,JSON.stringify(value));return true;}catch{return false;}
}
function writeStorageFlagSafe(key:string,value:string|null):boolean{
 try{if(value===null)window.localStorage.removeItem(key);else window.localStorage.setItem(key,value);return true;}catch{return false;}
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
      schemaVersion:1,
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
function slotPreview(slotId:SaveSlotId,s:CharacterState):DynastyBackupSlotPreview{
 const replay=(s as CharacterState & {replay?:{templateId?:string;seed?:number;owner?:string}}).replay;
 const validReplay=replay?.owner===s.id&&typeof replay.templateId==='string'&&Number.isSafeInteger(replay.seed)?replay:undefined;
 return {slotId,characterName:s.name,age:s.age,eraId:s.eraId,year:s.currentYear,credits:s.credits,difficulty:s.sandboxRules?.difficulty??'standard',templateId:validReplay?.templateId??s.activeScenario?.scenarioId,seed:validReplay?.seed,timelineName:s.timeline?.name};
}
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
      if(parsed.schemaVersion!==undefined&&parsed.schemaVersion!==1)return {
        valid:false,format:'invalid',formatLabel:'Unsupported archive version',exportedAt:null,slotPreviews:[],hallOfFameCount:0,hallOfLegendsCount:0,achievementsCount:0,weeklyRecordsCount:0,includesPreferences:false,error:'Unsupported dynasty archive schema. No slots were changed.'
      };
      const slotsObj = parsed.slots as Record<string, unknown> | undefined;
      const slotPreviews: DynastyBackupSlotPreview[] = [];
      const invalidSlots: SaveSlotId[] = [];
      if (slotsObj && typeof slotsObj === 'object' && !Array.isArray(slotsObj)) {
        if(Object.keys(slotsObj).some(id=>!SAVE_SLOT_IDS.includes(id as SaveSlotId)))return {
          valid:false,format:'invalid',formatLabel:'Unsupported destination slot',exportedAt:null,slotPreviews:[],hallOfFameCount:0,hallOfLegendsCount:0,achievementsCount:0,weeklyRecordsCount:0,includesPreferences:false,error:'This archive contains a slot outside the five supported save destinations. No slots were changed.'
        };
        for (const slotId of SAVE_SLOT_IDS) {
          const candidate = slotsObj[slotId];
          if (candidate == null) continue;
          const checked = validatedBackupCharacter(JSON.stringify(candidate));
          if (checked.success && checked.state) {
            slotPreviews.push(slotPreview(slotId,checked.state));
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
        schemaVersion:parsed.schemaVersion===1?1:'legacy',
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
        schemaVersion:parsed.schemaVersion===1?1:'legacy',
        format: 'single_slot',
        formatLabel: 'Single Character Save',
        exportedAt: typeof parsed.exportedAt === 'string' ? parsed.exportedAt : null,
        slotPreviews: [
          slotPreview('slot_1',single.state),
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

const restoreFailure=(error:string):DynastyBackupRestoreResult=>({success:false,importedCount:0,hallOfFameCount:0,achievementsCount:0,weeklyRecordsCount:0,restoredPreferences:false,primaryState:null,error,durable:'none'});
type RestorePlan={imports:Partial<Record<SaveSlotId,CharacterState>>;primarySlot?:SaveSlotId;primaryState:CharacterState|null;payload:Record<string,unknown>;expected?:Partial<SlotRevisionSnapshot>};
function prepareRestore(rawJson:string,targetSlotId:SaveSlotId,expected?:SlotRevisionSnapshot):RestorePlan|DynastyBackupRestoreResult{
 const inspection=inspectDynastyBackupBundle(rawJson);
 if(!inspection.valid)return restoreFailure(inspection.error??'Backup validation failed.');
 if(!SAVE_SLOT_IDS.includes(targetSlotId))return restoreFailure('Choose a valid destination slot.');
 try{
  const payload=JSON.parse(rawJson.trim(),(key,value)=>FORBIDDEN_IMPORT_KEYS.has(key)?undefined:value) as Record<string,unknown>;
  const imports:Partial<Record<SaveSlotId,CharacterState>>={};
  if(inspection.format==='single_slot'){
   const checked=validatedBackupCharacter(rawJson);if(!checked.success||!checked.state)return restoreFailure(checked.error??'Invalid character save.');
   imports[targetSlotId]=checked.state;
  }else{
   const slots=(payload.slots??{}) as Record<string,unknown>;
   for(const id of SAVE_SLOT_IDS){
    const candidate=slots[id];if(candidate==null)continue;
    const checked=validatedBackupCharacter(JSON.stringify(candidate));if(!checked.success||!checked.state)return restoreFailure(checked.error??'Invalid archive slot.');
    imports[id]=checked.state;
   }
  }
  const preferred=inspection.format==='single_slot'?targetSlotId:SAVE_SLOT_IDS.includes(payload.activeSlotId as SaveSlotId)?payload.activeSlotId as SaveSlotId:targetSlotId;
  const primarySlot=imports[preferred]?preferred:SAVE_SLOT_IDS.find(id=>!!imports[id]);
  const narrowed=expected?Object.fromEntries(Object.keys(imports).map(id=>[id,expected[id as SaveSlotId]])) as Partial<SlotRevisionSnapshot>:undefined;
  return {imports,primarySlot,primaryState:primarySlot?imports[primarySlot]??null:null,payload:inspection.format==='single_slot'?{}:payload,expected:narrowed};
 }catch{return restoreFailure('Failed to validate dynasty backup archive. No slots were changed.');}
}
/** Auxiliary stores cannot participate in a single localStorage/IDB slot
 * transaction. Restore them only after the entire save set has committed, and
 * report the precise successful subset instead of claiming a false restore. */
function finishRestore(plan:RestorePlan,write:SlotWriteResult):DynastyBackupRestoreResult{
 if(!write.success)return restoreFailure(write.error??'No save was committed. Previous slots remain intact.');
 const {payload:parsed}=plan,failed:string[]=[];
 let hallOfFameCount=0,achievementsCount=0,weeklyRecordsCount=0,restoredPreferences=false,auxCommitted=0;
 if(Array.isArray(parsed.hallOfFame)){
  const rows=parsed.hallOfFame.filter(e=>e&&typeof e==='object'&&typeof e.name==='string');
  if(writeStorageJsonSafe(DYNASTY_AUX_KEYS.hallOfFame,rows)){hallOfFameCount=rows.length;auxCommitted++;}else failed.push('Hall of Fame');
 }
 if(Array.isArray(parsed.hallOfLegends)){
  const rows=parsed.hallOfLegends.filter(e=>e&&typeof e==='object'&&typeof e.name==='string'&&typeof e.id==='string'&&Number.isFinite(e.legacyScore));
  if(writeStorageJsonSafe(DYNASTY_AUX_KEYS.hallOfLegends,rows))auxCommitted++;else failed.push('Hall of Legends');
 }
 if(parsed.achievements&&typeof parsed.achievements==='object'&&!Array.isArray(parsed.achievements)){
  const rows=Object.fromEntries(Object.entries(parsed.achievements).filter(([,value])=>typeof value==='string'));
  if(writeStorageJsonSafe(DYNASTY_AUX_KEYS.achievements,rows)){achievementsCount=Object.keys(rows).length;auxCommitted++;}else failed.push('Achievements');
 }
 if(parsed.weeklyChallengeRecords&&typeof parsed.weeklyChallengeRecords==='object'&&!Array.isArray(parsed.weeklyChallengeRecords)){
  const rows=Object.fromEntries(Object.entries(parsed.weeklyChallengeRecords).filter(([,value])=>value&&typeof value==='object'&&!Array.isArray(value)));
  if(writeStorageJsonSafe(DYNASTY_AUX_KEYS.weeklyRecords,rows)){weeklyRecordsCount=Object.keys(rows).length;auxCommitted++;}else failed.push('Weekly records');
 }
 if(parsed.preferences&&typeof parsed.preferences==='object'&&!Array.isArray(parsed.preferences)){
  const prefs=parsed.preferences as Record<string,unknown>,writePref=(ok:boolean)=>{if(ok){restoredPreferences=true;auxCommitted++;}else if(!failed.includes('Preferences'))failed.push('Preferences');};
  for(const key of ['navPrefs','graphicsPrefs'] as const)if(prefs[key]&&typeof prefs[key]==='object'&&!Array.isArray(prefs[key]))writePref(writeStorageJsonSafe(DYNASTY_AUX_KEYS[key],prefs[key]));
  for(const key of ['soundMuted','ambienceEnabled','hapticsEnabled','reduceMotion'] as const)if(prefs[key]!==undefined&&(typeof prefs[key]==='string'||prefs[key]===null))writePref(writeStorageFlagSafe(DYNASTY_AUX_KEYS[key],prefs[key] as string|null));
 }
 if(!Object.keys(plan.imports).length&&!auxCommitted)return restoreFailure('No save slots or auxiliary records were durably restored. Keep your backup.');
 return {success:true,importedCount:Object.keys(plan.imports).length,hallOfFameCount,achievementsCount,weeklyRecordsCount,restoredPreferences,primaryState:plan.primaryState,error:null,durable:write.durable,...(failed.length?{warning:'Save slots committed; some auxiliary records could not be restored: '+failed.join(', ')+'. Keep your backup.'}:{})};
}
export function restoreFullDynastyBundle(rawJson:string,targetSlotId:SaveSlotId,expected?:SlotRevisionSnapshot):DynastyBackupRestoreResult{
 const plan=prepareRestore(rawJson,targetSlotId,expected);if('success' in plan)return plan;
 return finishRestore(plan,saveCharacterToSlots(plan.imports,plan.expected,plan.primarySlot));
}
export async function restoreFullDynastyBundleDurable(rawJson:string,targetSlotId:SaveSlotId,expected?:SlotRevisionSnapshot):Promise<DynastyBackupRestoreResult>{
 const plan=prepareRestore(rawJson,targetSlotId,expected);if('success' in plan)return plan;
 return finishRestore(plan,await saveCharacterToSlotsDurable(plan.imports,plan.expected,plan.primarySlot));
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
