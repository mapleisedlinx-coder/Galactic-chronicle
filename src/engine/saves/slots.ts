import {estateBalanceDisclosure,readEstateBalanceDisclosure} from '../dynasty/estateBalance';
import {getCuratedScenarioById} from '../curatedScenarios';
import {replayRun,replayTemplate} from '../replay/model';
import {sovereignScenarioRecord,sovereignScenarioDefinition,scenarioOfficeActive} from '../sovereignScenario/model';
import {getLifeDifficulty} from '../difficulty';
import { SAVE_STORAGE_KEY, getPlayableChildren } from '../enginePrimitives';
import type { CharacterState, ChronicleEntry, GameCatalog, HallOfLegendsEntry, SaveSlotSummary } from '../types';
import { parseImportedSaveJson,invalidSaveShape } from './importSave';
import { idbPutSlot,idbReadAllSlots,idbCompareAndPutSlots } from './indexedDb';
import {SAVE_SLOT_IDS,isSlotId,recordEnvelope,compareRecords,stateRevision,recordVersion,nextStamp,type SaveSlotId,type StoredSaveSlot,type SlotRecord,type SlotRecordMap,type SlotRevisionSnapshot} from './slotRecords';
export {SAVE_SLOT_IDS};
export type {SaveSlotId,StoredSaveSlot,SlotRevisionSnapshot};
export const LEGACY_SAVE_STORAGE_KEY='sw_life_sim_save_v2';
export const SAVE_SLOTS_STORAGE_KEY='sw_life_sim_save_slots_v2';
export const ACTIVE_SAVE_SLOT_KEY='sw_life_sim_active_slot_v2';
export const MAX_SAVE_SLOTS=5;
const ESTIMATED_LOCAL_STORAGE_QUOTA_BYTES=4_800_000;
type SaveSlotMap=Partial<Record<SaveSlotId,StoredSaveSlot>>;
export type SlotWriteResult={success:boolean;revision:string|null;durable:'local'|'indexeddb'|'none';error:string|null;conflict?:boolean};
export type StorageHealthMode='healthy'|'compacted'|'idb_only'|'warning';
export interface StorageHealthStatus {mode:StorageHealthMode;localBytes:number;estimatedQuotaBytes:number;usagePct:number;idbAvailable:boolean;message:string|null;updatedAt:string}
export interface StorageQuotaHealthReport extends StorageHealthStatus {needsBackupWarning:boolean}
type StorageHealthListener=(status:StorageHealthStatus)=>void;
const listeners=new Set<StorageHealthListener>();
let health:StorageHealthStatus={mode:'healthy',localBytes:0,estimatedQuotaBytes:ESTIMATED_LOCAL_STORAGE_QUOTA_BYTES,usagePct:0,idbAvailable:typeof indexedDB!=='undefined',message:null,updatedAt:new Date().toISOString()};
/** This cache contains only records observed after a successful durable commit or
 * durable read. Never retain rejected candidate writes as successful saves. */
let confirmed:SlotRecordMap={};
let idbOnly:SlotRecordMap={};
let volatileSlot:SaveSlotId|undefined;
function estimateLocalSaveBytes(){
 try{const storage=window.localStorage;return [SAVE_SLOTS_STORAGE_KEY,LEGACY_SAVE_STORAGE_KEY,SAVE_STORAGE_KEY].reduce((n,k)=>n+(storage.getItem(k)?.length??0)*2,0);}catch{return 0;}
}
function notify(mode:StorageHealthMode,message:string|null){
 const localBytes=estimateLocalSaveBytes();health={...health,mode,message,localBytes,usagePct:Math.min(100,Math.round(localBytes/ESTIMATED_LOCAL_STORAGE_QUOTA_BYTES*100)),updatedAt:new Date().toISOString(),idbAvailable:typeof indexedDB!=='undefined'};
 for(const cb of listeners)try{cb(health);}catch{/* observer only */}
}
export function getStorageHealthStatus(){const localBytes=estimateLocalSaveBytes();return {...health,localBytes,usagePct:Math.min(100,Math.round(localBytes/ESTIMATED_LOCAL_STORAGE_QUOTA_BYTES*100)),idbAvailable:typeof indexedDB!=='undefined'};}
export function getStorageQuotaHealth():StorageQuotaHealthReport{const s=getStorageHealthStatus();return {...s,needsBackupWarning:s.mode!=='healthy'||s.usagePct>=82};}
export function subscribeStorageHealth(listener:StorageHealthListener){listeners.add(listener);return ()=>{listeners.delete(listener);};}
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


type Validator=(state:CharacterState)=>boolean;
function basicState(state:unknown):state is CharacterState{
 if(!state||typeof state!=='object')return false;
 const s=state as CharacterState;
 return !invalidSaveShape(s)&&typeof s.id==='string'&&!!s.id&&typeof s.speciesId==='string'&&!!s.speciesId&&typeof s.speciesName==='string'&&!!s.speciesName&&typeof s.factionId==='string'&&!!s.factionId&&typeof s.alive==='boolean'&&
 [s.currentYear,s.lifespanMin,s.lifespanMax,s.credits,s.stats?.health,s.stats?.morale,s.stats?.intellect,s.stats?.combat,s.stats?.charisma].every(Number.isFinite);
}
/** Without an app-supplied full non-register migration validator, still require
 * the neutral pure import validator, and never overwrite valid data with an
 * unvalidated or malformed candidate. */
function defaultValidator(s:CharacterState){
 try{return basicState(s)&&parseImportedSaveJson(JSON.stringify(s)).success;}catch{return false;}
}
let hydrationValidator:Validator=defaultValidator;
function validState(r:SlotRecord|undefined,validate:Validator=basicState){
 if(!r)return false;if(r.deleted)return true;
 try{return validate(r.state);}catch{return false;}
}
function localRecords():{map:SlotRecordMap;readable:boolean;hasMap:boolean;damaged?:boolean}{
 try{
  const storage=window.localStorage,raw=storage.getItem(SAVE_SLOTS_STORAGE_KEY);
  let body:Record<string,any>;try{body=raw?JSON.parse(raw):{};}catch{return {map:{},readable:false,hasMap:true,damaged:true};}
  if(!body||typeof body!=='object'||Array.isArray(body))return {map:{},readable:false,hasMap:Boolean(raw),damaged:true};
  const map:SlotRecordMap={};
  for(const id of SAVE_SLOT_IDS){
   const row=body[id];if(recordEnvelope(row)&&row.slotId===id)map[id]=row;
   else if(row&&typeof row==='object'){
    // Retain a corrupt record for explicit recovery; do not advertise its slot as empty.
    map[id]={slotId:id,updatedAt:'1970-01-01T00:00:00.000Z',state:row.state??row} as StoredSaveSlot;
   }
  }
  if(!Object.keys(map).length){
   const legacy=storage.getItem(LEGACY_SAVE_STORAGE_KEY)??storage.getItem(SAVE_STORAGE_KEY);
   if(legacy){let state:CharacterState;try{state=JSON.parse(legacy);}catch{return {map:{},readable:false,hasMap:false,damaged:true};}if(state&&typeof state==='object')map.slot_1={slotId:'slot_1',updatedAt:'1970-01-01T00:00:00.000Z',state};}
  }
  return {map,readable:true,hasMap:Boolean(raw&&Object.keys(body).length)};
 }catch{return {map:{},readable:false,hasMap:false};}
}
function choose(a:SlotRecord|undefined,b:SlotRecord|undefined,validate:Validator=basicState):SlotRecord|undefined{
 if(!a)return b;if(!b)return a;
 const av=validState(a,validate),bv=validState(b,validate);
 if(av!==bv)return av?a:b;
 return compareRecords(a,b)>=0?a:b;
}
function merge(base:SlotRecordMap,other:SlotRecordMap,validate:Validator=basicState){
 const map={...base};for(const id of SAVE_SLOT_IDS){const chosen=choose(base[id],other[id],validate);if(chosen)map[id]=chosen;}
 return map;
}
function currentRecords():SlotRecordMap{
 const local=localRecords();return merge(local.readable?local.map:confirmed,idbOnly);
}
function recordsFromIdb(rows:SlotRecord[]):SlotRecordMap {
 const map:SlotRecordMap={};for(const r of rows)if(recordEnvelope(r))map[r.slotId]=r;return map;
}
export function readSlotMap():SaveSlotMap{
 const raw=currentRecords(),map:SaveSlotMap={};
 for(const id of SAVE_SLOT_IDS){const r=raw[id];if(r&&!r.deleted)map[id]=r;}
 return map;
}
export function getDurableSlotRevision(slot:SaveSlotId):string|null{return stateRevision(currentRecords()[slot]);}
export function getSlotRevisionSnapshot():SlotRevisionSnapshot{
 const map=currentRecords();return Object.fromEntries(SAVE_SLOT_IDS.map(id=>[id,stateRevision(map[id])])) as SlotRevisionSnapshot;
}
export function getActiveSaveSlotId():SaveSlotId{
 if(volatileSlot)return volatileSlot;
 try{const id=window.localStorage.getItem(ACTIVE_SAVE_SLOT_KEY);if(isSlotId(id))return id;}catch{/* unavailable */}
 return 'slot_1';
}
export function setActiveSaveSlotId(slot:SaveSlotId){
 if(!isSlotId(slot))return;volatileSlot=slot;
 try{window.localStorage.setItem(ACTIVE_SAVE_SLOT_KEY,slot);volatileSlot=undefined;}catch{/* volatile pointer only */}
}
function removeMirrors(){
 try{window.localStorage.removeItem(LEGACY_SAVE_STORAGE_KEY);window.localStorage.removeItem(SAVE_STORAGE_KEY);}catch{/* authoritative map remains */}
}
function removeRedundantMirrors(prior:SlotRecordMap,durableIdb:boolean){
 for(const key of [LEGACY_SAVE_STORAGE_KEY,SAVE_STORAGE_KEY]){
  try{const raw=window.localStorage.getItem(key);if(!raw)continue;
   const parsed=JSON.parse(raw);
   // A mirror is redundant only when it matches an actual valid full record.
   // Do not erase an unrelated or malformed old archive to make room.
   if(Object.values(prior).some(r=>r&&!r.deleted&&basicState(r.state)&&JSON.stringify(r.state)===JSON.stringify(parsed)))window.localStorage.removeItem(key);
   else if(durableIdb&&basicState(parsed)&&Object.values(confirmed).some(r=>r&&!r.deleted&&r.state.id===parsed.id&&r.state.currentYear>=parsed.currentYear))window.localStorage.removeItem(key);
  }catch{/* preserve uncertain fallback */}
 }
}
function writeLocalMap(map:SlotRecordMap,prior:ReturnType<typeof localRecords>,durableIdb=false):boolean{
 if(!prior.readable)return false;
 let serialized:string;try{serialized=JSON.stringify(map);}catch{return false;}
 try{window.localStorage.setItem(SAVE_SLOTS_STORAGE_KEY,serialized);}
 catch{
  // Only remove duplicate legacy mirrors when a previous authoritative map
  // exists or this exact replacement is already committed to IndexedDB.
  if(!prior.hasMap&&!durableIdb)return false;
  try{removeRedundantMirrors(prior.map,durableIdb);window.localStorage.setItem(SAVE_SLOTS_STORAGE_KEY,serialized);}catch{return false;}
 }
 confirmed={...map};for(const id of SAVE_SLOT_IDS)if(idbOnly[id]&&map[id]&&compareRecords(map[id]!,idbOnly[id]!)>=0)delete idbOnly[id];
 const bytes=estimateLocalSaveBytes(),high=bytes/ESTIMATED_LOCAL_STORAGE_QUOTA_BYTES>=.82;
 notify(high?'warning':'healthy',high?'Local save storage is nearly full. Export a backup before further changes.':null);
 return true;
}
function mirrorActive(map:SlotRecordMap,slot:SaveSlotId,activate:boolean){
 if(!activate)return;setActiveSaveSlotId(slot);
 const r=map[slot];
 if(!r||r.deleted){removeMirrors();return;}
 if(estimateLocalSaveBytes()/ESTIMATED_LOCAL_STORAGE_QUOTA_BYTES<.6){
  try{window.localStorage.setItem(LEGACY_SAVE_STORAGE_KEY,JSON.stringify(r.state));window.localStorage.removeItem(SAVE_STORAGE_KEY);}catch{removeMirrors();}
 }else removeMirrors();
}
const fail=(message:string,revision:string|null=null,conflict=false):SlotWriteResult=>({success:false,revision,durable:'none',error:message,...(conflict?{conflict:true}:{})});
const success=(revision:string|null,durable:'local'|'indexeddb'):SlotWriteResult=>({success:true,revision,durable,error:null});
const conflict=(slot:SaveSlotId,map:SlotRecordMap)=>fail('This slot changed in another tab or was deleted. Review the current save before retrying.',stateRevision(map[slot]),true);
type Changes=Partial<Record<SaveSlotId,CharacterState|null>>;
type Expectations=Partial<SlotRevisionSnapshot>;
function prepare(map:SlotRecordMap,changes:Changes,expected:Expectations={},pendingHall?:HallOfLegendsEntry,observed:SlotRecordMap={}){
 for(const id of Object.keys(expected) as SaveSlotId[])if(stateRevision(map[id])!==expected[id])return {error:conflict(id,map)};
 const records:SlotRecord[]=[];
 for(const id of SAVE_SLOT_IDS){
  if(!Object.hasOwn(changes,id))continue;
  const state=changes[id],old=map[id],stamp=nextStamp(id,old,confirmed[id],idbOnly[id],observed[id]);
  if(state===null)records.push({slotId:id,...stamp,deleted:true});
  else if(state&&basicState(state)){
   const record:StoredSaveSlot={slotId:id,...stamp,state};
   if(pendingHall)record.pendingHall=pendingHall;
   else if(old&&!old.deleted&&old.state?.id===state.id&&old.pendingHall)record.pendingHall=old.pendingHall;
   records.push(record);
  }else return {error:fail('Save contents are invalid. No slot was changed.',stateRevision(old))};
 }
 return {records};
}
function applyRecords(map:SlotRecordMap,records:SlotRecord[]){return {...map,...Object.fromEntries(records.map(r=>[r.slotId,r]))};}
function commitLocal(changes:Changes,expected:Expectations={},active?:SaveSlotId,pendingHall?:HallOfLegendsEntry):SlotWriteResult{
 const local=localRecords(),map=merge(local.map,idbOnly);
 const prep=prepare(map,changes,expected,pendingHall);if(prep.error)return prep.error;
 const records=prep.records??[];if(!records.length)return success(active?stateRevision(map[active]):null,'local');
 const next=applyRecords(map,records);
 if(!writeLocalMap(next,local)){notify('warning','Save storage is unavailable. Your last durable save is unchanged; export the current life before closing.');return fail('Local save storage is unavailable or full. No slot was changed.',stateRevision(map[records[0].slotId]));}
 // Mirror complete records, including deletion tombstones; stale writes cannot
 // resurrect a deleted record even if their asynchronous open finishes late.
 for(const r of records)void idbPutSlot(r);
 // Promote a legacy-only source before a new slot is created.
 if(!local.hasMap)for(const r of Object.values(map))if(r&&!records.some(x=>x.slotId===r.slotId))void idbPutSlot(r);
 if(active)mirrorActive(next,active,true);
 if(records.some(r=>r.deleted&&(r.slotId===getActiveSaveSlotId()||r.slotId==='slot_1'&&!local.hasMap)))removeMirrors();
 return success(stateRevision(next[active??records[0].slotId]),'local');
}
let queue=Promise.resolve();
function withStorageLock<T>(work:()=>Promise<T>):Promise<T>{
 const run=()=>typeof navigator!=='undefined'&&navigator.locks?.request?navigator.locks.request('gc-save-slots-v2',work):work();
 const result=queue.then(run,run);queue=result.then(()=>undefined,()=>undefined);return result;
}
async function commitDurable(changes:Changes,expected:Expectations={},active?:SaveSlotId,pendingHall?:HallOfLegendsEntry):Promise<SlotWriteResult>{
 return withStorageLock(async()=>{
  if(typeof indexedDB==='undefined')return commitLocal(changes,expected,active,pendingHall);
  const disk=await idbReadAllSlots();
  if(!disk.available){notify('warning','IndexedDB could not be read. Previous saves remain intact; export a backup before retrying.');return fail('IndexedDB unavailable; cannot safely confirm the newest save. No slot was changed.');}
  const local=localRecords(),dbMap=recordsFromIdb(disk.records);
  const map=merge(merge(local.map,idbOnly,hydrationValidator),dbMap,hydrationValidator);
  const prep=prepare(map,changes,expected,pendingHall,dbMap);if(prep.error)return prep.error;
  const records=prep.records??[];if(!records.length)return success(active?stateRevision(map[active]):null,'indexeddb');
  const dependencies=new Set([...Object.keys(expected),...records.map(r=>r.slotId)] as SaveSlotId[]);
  // A legacy-only source must be preserved by the same IDB commit if the
  // local mirror cannot hold a complete new map.
  for(const id of SAVE_SLOT_IDS){const r=map[id];if(r&&validState(r,hydrationValidator)&&!dbMap[id]&&!records.some(n=>n.slotId===id)){records.push(r);dependencies.add(id);}}
  const expectedDb=Object.fromEntries([...dependencies].map(id=>[id,recordVersion(dbMap[id])])) as Partial<Record<SaveSlotId,string|null>>;
  const verdict=await idbCompareAndPutSlots(records,expectedDb);
  if(verdict==='conflict')return fail('Another tab changed a save while this transaction was pending. Review and retry.',null,true);
  if(verdict!=='committed'){
   // A known IDB-only record cannot be silently rolled back by an older local mirror.
   if(Object.keys(idbOnly).length||SAVE_SLOT_IDS.some(id=>dbMap[id]&&(!local.map[id]||compareRecords(dbMap[id]!,local.map[id]!)>0)))return fail('IndexedDB could not commit. No save was changed.');
   // Local fallback is allowed only after an actual IDB read established it
   // is not hiding a newer record, and the expected local tokens still match.
   return commitLocal(changes,expected,active,pendingHall);
  }
  const next=applyRecords(map,records),fresh=localRecords();
  // Merge unrelated local changes; a newer synchronous record (legacy clients)
  // is not replaced by an older mirror write.
  const mirror=merge(fresh.map,next,hydrationValidator);
  const committedDb=applyRecords(dbMap,records);
  confirmed={...mirror};
  for(const id of SAVE_SLOT_IDS){const r=committedDb[id];if(r&&validState(r,hydrationValidator)&&recordVersion(mirror[id])===recordVersion(r))idbOnly[id]=r;}
  // An older app tab using the synchronous compatibility path may ignore the
  // Web Lock. Keep its newer authoritative local record and report conflict
  // rather than claiming our already-superseded write remains the active life.
  const superseded=records.find(r=>mirror[r.slotId]&&recordVersion(mirror[r.slotId])!==recordVersion(r));
  if(superseded){notify('warning','Another tab committed a newer save. Refresh or export your current life before retrying.');return conflict(superseded.slotId,mirror);}
  if(writeLocalMap(mirror,fresh,true)){if(active)mirrorActive(mirror,active,true);if(records.some(r=>r.deleted&&(r.slotId===getActiveSaveSlotId()||r.slotId==='slot_1'&&!local.hasMap)))removeMirrors();return success(stateRevision(next[active??Object.keys(changes)[0] as SaveSlotId]),'local');}
  if(active)setActiveSaveSlotId(active);
  notify('idb_only','Full save committed to IndexedDB. The local mirror is unavailable; export a backup before closing.');
  return success(stateRevision(next[active??Object.keys(changes)[0] as SaveSlotId]),'indexeddb');
 }).catch(()=>fail('Storage transaction was interrupted. Review your durable saves before retrying.'));
}
export function saveCharacterToSlots(changes:Changes,expected?:Expectations,active?:SaveSlotId){return commitLocal(changes,expected,active);}
export function saveCharacterToSlotsDurable(changes:Changes,expected?:Expectations,active?:SaveSlotId){return commitDurable(changes,expected,active);}
export function saveCharacterToSlot(state:CharacterState,slot:SaveSlotId=getActiveSaveSlotId(),activate=true,expectedRevision?:string|null):SlotWriteResult{
 if(!isSlotId(slot))return fail('Invalid save slot.');
 return commitLocal({[slot]:state},expectedRevision===undefined?{}:{[slot]:expectedRevision},activate?slot:undefined);
}
export function saveCharacterToSlotDurable(state:CharacterState,slot:SaveSlotId=getActiveSaveSlotId(),activate=true,expectedRevision?:string|null):Promise<SlotWriteResult>{
 if(!isSlotId(slot))return Promise.resolve(fail('Invalid save slot.'));
 return commitDurable({[slot]:state},expectedRevision===undefined?{}:{[slot]:expectedRevision},activate?slot:undefined);
}
export function deleteSaveSlot(slot:SaveSlotId,expectedRevision?:string|null):SlotWriteResult{
 if(!isSlotId(slot))return fail('Invalid save slot.');
 return commitLocal({[slot]:null},expectedRevision===undefined?{}:{[slot]:expectedRevision});
}
export function deleteSaveSlotDurable(slot:SaveSlotId,expectedRevision?:string|null):Promise<SlotWriteResult>{
 if(!isSlotId(slot))return Promise.resolve(fail('Invalid save slot.'));
 return commitDurable({[slot]:null},expectedRevision===undefined?{}:{[slot]:expectedRevision});
}
export function loadRawStateFromSlot(slot:SaveSlotId):CharacterState|null{
 const r=currentRecords()[slot];return r&&!r.deleted?r.state??null:null;
}
export type SaveInventoryResult={status:'ready'|'unavailable';recovered:number;mode:'indexeddb'|'local'|'unknown';message:string|null};
/** A zero recovery count is not evidence that the occupied slot inventory was read. */
export async function hydrateSaveInventory(validate:Validator=defaultValidator):Promise<SaveInventoryResult>{
 hydrationValidator=validate;
 return withStorageLock(async()=>{
  if(typeof indexedDB==='undefined'){
   const local=localRecords();const safe=local.readable&&!local.damaged&&Object.values(local.map).every(r=>validState(r,validate));
   return {status:safe?'ready':'unavailable',recovered:0,mode:safe?'local':'unknown',message:safe?null:'The local save inventory could not be verified. Existing data has not been replaced.'};
  }
  const db=await idbReadAllSlots();if(!db.available)return {status:'unavailable',recovered:0,mode:'unknown',message:'IndexedDB saves could not be checked. Your existing data has not been replaced.'};
  const local=localRecords(),base=merge(local.map,idbOnly,validate),dbMap=recordsFromIdb(db.records),next={...base};
  let recovered=0,damaged=!!local.damaged||db.records.some(r=>!recordEnvelope(r));
  for(const id of SAVE_SLOT_IDS){
   const candidate=dbMap[id],old=base[id];
   if(!candidate)continue;
   if(!validState(candidate,validate)){damaged=true;continue;}
   const selected=choose(old,candidate,validate);
   if(selected===candidate&&(!old||recordVersion(old)!==recordVersion(candidate)||!validState(old,validate)||compareRecords(candidate,old)>0)){
    next[id]=candidate;idbOnly[id]=candidate;recovered++;
   }
   // A durable tombstone/newer local record repairs a failed old IDB mirror.
   if(selected===old&&old&&validState(old,validate)&&compareRecords(old,candidate)>0)void idbPutSlot(old);
  }
  if(recovered){confirmed={...next};if(!writeLocalMap(next,local,true))notify('idb_only','Recovered full saves from IndexedDB; local mirror unavailable. Export a backup.');}
  if(damaged)notify('warning','An incompatible IndexedDB save was quarantined. Existing recoverable slots were not overwritten.');
  // Incompatible records that have a valid observed counterpart do not obscure
  // that slot. Unknown malformed records stay blocked rather than being called empty.
  const unresolved=!!local.damaged||db.records.some(r=>!recordEnvelope(r))||SAVE_SLOT_IDS.some(id=>((base[id]&&!validState(base[id],validate))||(dbMap[id]&&!validState(dbMap[id],validate)))&&!validState(next[id],validate));
  return {status:unresolved?'unavailable':'ready',recovered,mode:unresolved?'unknown':'indexeddb',message:unresolved?'One or more saved slots could not be verified. Retry; existing data has not been replaced.':null};
 });
}
export async function hydrateSaveSlotsFromIndexedDb(validate:Validator=defaultValidator):Promise<number>{return (await hydrateSaveInventory(validate)).recovered;}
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
    s.businessEmpire?[s.businessEmpire.companyName,s.businessEmpire.founderEquityPct??100,s.businessEmpire.history?.map(h=>[h.year,h.valuation])??[],s.businessEmpire.treasury??null]:null,
    s.tycoonEmpire?[s.tycoonEmpire.consortiumName,s.tycoonEmpire.acquiredSubsidiaryIds??[]]:null,
  ]);
}
function dynastyTransitionRevision(parent:CharacterState,next:CharacterState,slot:SaveSlotId,mode:'estate'|'vault_scenario',pendingHall?:HallOfLegendsEntry,expectedRevision?:string|null):{valid:boolean;revision:string|null}{
 const receipt=next.handoffReceipt;
 if(getActiveSaveSlotId()!==slot||parent.id===next.id||(pendingHall&&(pendingHall.id!=='legend_'+parent.id||pendingHall.archivedYear!==parent.currentYear)))return {valid:false,revision:null};
 if(mode==='estate'){
  if(!receipt||receipt.version!==1||receipt.parentId!==parent.id||receipt.heirId!==next.id||receipt.year!==parent.currentYear||next.currentYear!==parent.currentYear)return {valid:false,revision:null};
  // Newly prepared signed disclosure must match the actual parent snapshot.
  // Legacy receipts without this optional field are still readable.
  if(receipt.parentBalance!==undefined){const actual=estateBalanceDisclosure(parent),shown=readEstateBalanceDisclosure(receipt.parentBalance,receipt.grossCredits);if(!shown||shown.signedCredits!==actual.signedCredits||shown.overdraftLiability!==actual.overdraftLiability)return {valid:false,revision:null};}
 }else{
  const scenario=next.vaultScenario;
  if(receipt||!scenario||scenario.version!==1||scenario.mode!=='vault_scenario'||scenario.parentId!==parent.id||scenario.heirId!==next.id||scenario.sourceYear!==parent.currentYear||scenario.sourceEraId!==parent.eraId||scenario.targetYear!==next.currentYear||scenario.targetEraId!==next.eraId||next.parentEntryId!==parent.id)return {valid:false,revision:null};
 }
 const map=currentRecords(),r=map[slot],existing=r&&!r.deleted?r.state:undefined;
 if(!existing||r?.pendingHall||existing.id!==parent.id||(existing.timeline?.id??null)!==(parent.timeline?.id??null))return {valid:false,revision:null};
 const revision=stateRevision(r);
 if(expectedRevision!==undefined?(expectedRevision===null||revision!==expectedRevision):estateSnapshot(existing)!==estateSnapshot(parent))return {valid:false,revision:null};
 return {valid:true,revision};
}
function persistDynastyTransition(parent:CharacterState,next:CharacterState,slot:SaveSlotId,mode:'estate'|'vault_scenario',pendingHall?:HallOfLegendsEntry,expectedRevision?:string|null):boolean{
 const check=dynastyTransitionRevision(parent,next,slot,mode,pendingHall,expectedRevision);
 if(!check.valid)return false;
 const result=commitLocal({[slot]:next},{[slot]:check.revision},undefined,pendingHall);
 if(result.success)removeMirrors();
 return result.success;
}
export function persistSuccessionState(parent:CharacterState,next:CharacterState,slot:SaveSlotId,pendingHall?:HallOfLegendsEntry,expectedRevision?:string|null){return persistDynastyTransition(parent,next,slot,'estate',pendingHall,expectedRevision);}
export function persistVaultScenarioState(parent:CharacterState,next:CharacterState,slot:SaveSlotId,expectedRevision?:string|null){return persistDynastyTransition(parent,next,slot,'vault_scenario',undefined,expectedRevision);}
async function persistDynastyTransitionDurable(parent:CharacterState,next:CharacterState,slot:SaveSlotId,mode:'estate'|'vault_scenario',pendingHall?:HallOfLegendsEntry,expectedRevision?:string|null):Promise<SlotWriteResult>{
 const check=dynastyTransitionRevision(parent,next,slot,mode,pendingHall,expectedRevision);
 if(!check.valid)return fail('The parent save or succession decision changed. Review before continuing.',getDurableSlotRevision(slot),true);
 const result=await commitDurable({[slot]:next},{[slot]:check.revision},undefined,pendingHall);
 if(result.success&&result.durable==='local')removeMirrors();
 return result;
}
export function persistSuccessionStateDurable(parent:CharacterState,next:CharacterState,slot:SaveSlotId,pendingHall?:HallOfLegendsEntry,expectedRevision?:string|null){return persistDynastyTransitionDurable(parent,next,slot,'estate',pendingHall,expectedRevision);}
export function persistVaultScenarioStateDurable(parent:CharacterState,next:CharacterState,slot:SaveSlotId,expectedRevision?:string|null){return persistDynastyTransitionDurable(parent,next,slot,'vault_scenario',undefined,expectedRevision);}
export function recoverPendingSuccessionHall(write:(entry:HallOfLegendsEntry)=>boolean){
 try{
  const local=localRecords(),map=merge(local.map,idbOnly);
  for(const slot of SAVE_SLOT_IDS){
   const old=map[slot];if(!old||old.deleted)continue;
   const entry=old.pendingHall,receipt=old.state?.handoffReceipt;
   if(!entry||!receipt||receipt.heirId!==old.state.id||entry.id!=='legend_'+receipt.parentId||entry.archivedYear!==receipt.year||!Number.isFinite(entry.legacyScore)||typeof entry.name!=='string'||!write(entry))continue;
   const fresh=localRecords(),available=merge(fresh.map,idbOnly);
   if(recordVersion(available[slot])!==recordVersion(old))continue;
   const {pendingHall:_,...record}=old;
   const updated:StoredSaveSlot={...record,updatedAt:nextStamp(slot,old).updatedAt,revision:old.revision??nextStamp(slot,old).revision};
   const next={...available,[slot]:updated};if(writeLocalMap(next,fresh)){map[slot]=updated;void idbPutSlot(updated);}
  }
 }catch{/* retry from durable outbox */}
}
export async function insertTimeline(source:SaveSlotId,destination:SaveSlotId,state:CharacterState,expectedSource?:string|null,expectedDestination?:string|null){
 if(source===destination||!isSlotId(destination)||!isSlotId(source)||!state.timeline||state.timeline.source!==source||state.sandboxRules?.ironman||state.sandboxRules?.challenge!=null||getActiveSaveSlotId()!==source)return false;
 const map=currentRecords(),original=map[source],target=map[destination];
 if(!original||original.deleted||!original.state||original.state.id!==state.id||(original.state.timeline?.id??original.state.id)!==state.timeline.parent||original.state.sandboxRules?.ironman||original.state.sandboxRules?.challenge!=null||target&&!target.deleted)return false;
 const expected:Expectations={[source]:expectedSource===undefined?stateRevision(original):expectedSource,[destination]:expectedDestination===undefined?stateRevision(target):expectedDestination};
 const res=await commitDurable({[destination]:state},expected);return res.success;
}
export function clearInMemorySaveCacheForTests(){confirmed={};idbOnly={};volatileSlot=undefined;hydrationValidator=defaultValidator;}
export function listSaveSlots(catalog?:GameCatalog):SaveSlotSummary[]{
 const map=currentRecords(),damaged=localRecords().damaged;
 return SAVE_SLOT_IDS.map((slot,index)=>{
  const r=map[slot],base={slotId:slot,slotIndex:index+1,label:'Slot '+(index+1),updatedAt:r?.updatedAt??null};
  if(!r&&damaged)return {...base,isEmpty:false,characterName:'Unverified slot · local storage damaged',alive:false};
  if(!r||r.deleted)return {...base,isEmpty:true,updatedAt:null};
  if(!basicState(r.state))return {...base,isEmpty:false,characterName:'Damaged save (recover or export)',alive:false};
  const s=r.state;
  const replay=replayRun(s),scenario=sovereignScenarioRecord(s),def=sovereignScenarioDefinition(replay?.templateId),curated=getCuratedScenarioById(s.activeScenario?.scenarioId);
  const mode:NonNullable<SaveSlotSummary['mode']>=def?'sovereign':replay?'replay':s.replay!=null?'isolated':curated?'curated':s.activeScenario?'isolated':'ordinary';
  const activeRow=s.careerHistory?.filter(h=>h.jobId===s.currentJobId&&h.endYear===null).at(-1);
  const modeTitle=def?def.title+(!scenario||scenario.endedYear!==undefined?' · former or inactive office':''):replay?replayTemplate(replay.templateId)?.title:s.replay!=null?'Isolated replay record':curated?.title??(s.activeScenario?'Unverified scenario record':'Ordinary life');
  const appointmentTitle=def&&scenarioOfficeActive(s)?def.title:activeRow?.title??catalog?.jobs.find(j=>j.id===s.currentJobId&&j.era.includes(s.eraId))?.title;
  return {...base,isEmpty:false,mode,modeTitle,difficulty:getLifeDifficulty(s),seed:replay?.seed,appointmentTitle,characterName:s.name,factionId:s.factionId,timelineName:typeof s.timeline?.name==='string'?s.timeline.name:undefined,eraId:s.eraId,eraName:s.galacticState?.activeAlternateEra?.name??catalog?.eras.find(e=>e.id===s.eraId)?.name??s.eraId,age:s.age,currentYear:s.currentYear,credits:s.credits,rankTier:s.highestRankTier??1,generation:s.generation??1,alive:s.alive};
 });
}
export function exportCharacterSaveJson(state:CharacterState):string{return JSON.stringify({format:'galactic-chronicle-save',schemaVersion:1,exportedAt:new Date().toISOString(),state},null,2);}
