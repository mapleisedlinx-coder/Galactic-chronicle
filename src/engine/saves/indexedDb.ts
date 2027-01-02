import { compareRecords,recordVersion,type SlotRecord,type SaveSlotId } from './slotRecords';
const IDB_NAME='sw_life_sim_idb_v1';
export const IDB_STORE='save_slots';
export function openSaveDatabase():Promise<IDBDatabase|null>{
 if(typeof indexedDB==='undefined')return Promise.resolve(null);
 return new Promise(resolve=>{
  let settled=false;const finish=(db:IDBDatabase|null)=>{if(settled){db?.close();return;}settled=true;resolve(db);};
  try{
   const req=indexedDB.open(IDB_NAME,1);
   req.onupgradeneeded=()=>{const db=req.result;if(!db.objectStoreNames.contains(IDB_STORE))db.createObjectStore(IDB_STORE,{keyPath:'slotId'});};
   req.onsuccess=()=>finish(req.result);req.onerror=req.onblocked=()=>finish(null);
  }catch{finish(null);}
 });
}
export async function idbPutSlot(record:SlotRecord):Promise<boolean>{
 const db=await openSaveDatabase();if(!db)return false;
 return new Promise(resolve=>{
  try{
   const tx=db.transaction(IDB_STORE,'readwrite'),store=tx.objectStore(IDB_STORE),get=store.get(record.slotId);
   let accepted=false;
   get.onsuccess=()=>{try{const current=get.result as SlotRecord|undefined;if(!current||compareRecords(record,current)>=0){store.put(record);accepted=true;}}catch{accepted=false;try{tx.abort();}catch{/* transaction may already have aborted */}}};
   tx.oncomplete=()=>{db.close();resolve(accepted);};tx.onabort=tx.onerror=()=>{db.close();resolve(false);};
  }catch{db.close();resolve(false);}
 });
}
/** A single storage transaction compares every expected slot (including
 * read-only source dependencies) before committing the entire record set. */
export async function idbCompareAndPutSlots(records:SlotRecord[],expected:Partial<Record<SaveSlotId,string|null>>):Promise<'committed'|'conflict'|'unavailable'>{
 const db=await openSaveDatabase();if(!db)return 'unavailable';
 return new Promise(resolve=>{
  try{
   const tx=db.transaction(IDB_STORE,'readwrite'),store=tx.objectStore(IDB_STORE);
   const entries=Object.entries(expected) as [SaveSlotId,string|null][];let remaining=entries.length,conflict=false;
   const commit=()=>{try{for(const record of records)store.put(record);}catch{try{tx.abort();}catch{/* already aborted/inactive; onabort remains authoritative */}}};
   tx.oncomplete=()=>{db.close();resolve(conflict?'conflict':'committed');};
   tx.onabort=tx.onerror=()=>{db.close();resolve(conflict?'conflict':'unavailable');};
   if(!remaining){commit();return;}
   for(const [slot,version] of entries){
    const req=store.get(slot);
    req.onsuccess=()=>{
     if(conflict)return;
     if(recordVersion(req.result as SlotRecord|undefined)!==version){conflict=true;tx.abort();return;}
     if(--remaining===0)commit();
    };
   }
  }catch{db.close();resolve('unavailable');}
 });
}
export async function idbReadAllSlots():Promise<{available:boolean;records:SlotRecord[]}>{
 const db=await openSaveDatabase();if(!db)return {available:false,records:[]};
 return new Promise(resolve=>{
  try{
   const tx=db.transaction(IDB_STORE,'readonly'),req=tx.objectStore(IDB_STORE).getAll();
   let records:SlotRecord[]|undefined;
   req.onsuccess=()=>{if(Array.isArray(req.result))records=req.result;};
   tx.oncomplete=()=>{db.close();resolve(records?{available:true,records}:{available:false,records:[]});};
   tx.onabort=tx.onerror=()=>{db.close();resolve({available:false,records:[]});};
  }catch{db.close();resolve({available:false,records:[]});}
 });
}
