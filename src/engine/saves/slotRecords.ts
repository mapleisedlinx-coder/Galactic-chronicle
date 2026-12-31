import type {CharacterState,HallOfLegendsEntry} from '../types';
export const SAVE_SLOT_IDS=['slot_1','slot_2','slot_3','slot_4','slot_5'] as const;
export type SaveSlotId=typeof SAVE_SLOT_IDS[number];
export interface StoredSaveSlot {
 slotId:SaveSlotId;updatedAt:string;revision?:string;state:CharacterState;deleted?:false;pendingHall?:HallOfLegendsEntry;
}
export interface DeletedSaveSlot {slotId:SaveSlotId;updatedAt:string;revision:string;deleted:true;state?:undefined;pendingHall?:undefined}
export type SlotRecord=StoredSaveSlot|DeletedSaveSlot;
export type SlotRecordMap=Partial<Record<SaveSlotId,SlotRecord>>;
export type SlotRevisionSnapshot=Record<SaveSlotId,string|null>;
export const isSlotId=(id:unknown):id is SaveSlotId=>typeof id==='string'&&(SAVE_SLOT_IDS as readonly string[]).includes(id);
export const timestamp=(r:SlotRecord|undefined)=>r?Date.parse(r.updatedAt)||0:0;
export function recordEnvelope(value:unknown):value is SlotRecord{
 if(!value||typeof value!=='object')return false;
 const r=value as SlotRecord;
 return isSlotId(r.slotId)&&typeof r.updatedAt==='string'&&Number.isFinite(Date.parse(r.updatedAt))&&
  (r.revision===undefined||(typeof r.revision==='string'&&r.revision.length>0&&r.revision.length<=128))&&
  (r.deleted===true?typeof r.revision==='string'&&r.state===undefined:r.deleted===undefined||r.deleted===false);
}
export function stateRevision(r:SlotRecord|undefined):string|null {
 if(!r)return null;
 // A pre-revision record's exact state participates in CAS until its next commit.
 if(r.revision)return r.revision;
 try{return 'legacy:'+r.updatedAt+':'+JSON.stringify(r.state);}catch{return 'invalid-legacy:'+r.updatedAt;}
}
export function recordVersion(r:SlotRecord|undefined):string|null {
 return r?String(stateRevision(r))+'@'+r.updatedAt:null;
}
export function compareRecords(a:SlotRecord,b:SlotRecord):number{
 const time=timestamp(a)-timestamp(b);
 if(time)return time;
 // Tombstones win ties, even when an older client emitted an equal timestamp.
 if(Boolean(a.deleted)!==Boolean(b.deleted))return a.deleted?1:-1;
 const compare=String(stateRevision(a)).localeCompare(String(stateRevision(b)));
 if(compare)return compare;
 return (a.state?.chronicle?.length??0)-(b.state?.chronicle?.length??0);
}
let sequence=0;
export function nextStamp(slot:SaveSlotId,...prior:(SlotRecord|undefined)[]){
 const updatedAt=new Date(Math.max(Date.now(),...prior.map(r=>timestamp(r)+1))).toISOString();
 const revision='r:'+updatedAt+':'+slot+':'+(++sequence)+':'+(globalThis.crypto?.randomUUID?.()??Math.random().toString(36).slice(2));
 return {updatedAt,revision};
}
