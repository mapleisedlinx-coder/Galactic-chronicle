import test from 'node:test';
import assert from 'node:assert/strict';
import type {CharacterState} from './types';
import {BASE_CATALOG} from './catalog';
import {createCharacter,loadGameState} from './engine';
import {forkLife,present} from './butterfly';
import {SAVE_STORAGE_KEY} from './enginePrimitives';
import {SAVE_SLOTS_STORAGE_KEY,LEGACY_SAVE_STORAGE_KEY,clearInMemorySaveCacheForTests,saveCharacterToSlot,loadRawStateFromSlot,deleteSaveSlot,getDurableSlotRevision,hydrateSaveSlotsFromIndexedDb,exportCharacterSaveJson,getSlotRevisionSnapshot,saveCharacterToSlotDurable,deleteSaveSlotDurable,insertTimeline} from './saves/slots';
import {restoreFullDynastyBundle,restoreFullDynastyBundleDurable,inspectDynastyBackupBundle} from './saves/backups';

const life=(name:string,id:string):CharacterState=>({...createCharacter(BASE_CATALOG,{name,eraId:'clone_wars',speciesId:'human',factionId:'independent_civilian',startingAge:24},()=>.44),id});
type Stored={slotId:string;updatedAt:string;state?:unknown;[key:string]:unknown};
const flush=()=>new Promise<void>(resolve=>setTimeout(resolve,0));
/** Fault-injected in-memory browser stand-in: real engine storage implementation,
 * no actual user's data. Atomic setItem failure, asynchronous IDB getAll reads,
 * and a failed deletion/mirror-write path. Real Chromium tests complement it. */
function browser(){
 const previousWindow=globalThis.window,previousIdb=globalThis.indexedDB;
 const storage=new Map<string,string>(),dbRows=new Map<string,Stored>();
 let failWrite:(k:string,v:string)=>boolean=()=>false,idbEnabled=false,failIdbWrite=false;
 Object.defineProperty(globalThis,'window',{configurable:true,value:{localStorage:{
  getItem:(k:string)=>storage.get(k)??null,
  setItem:(k:string,v:string)=>{if(failWrite(k,v))throw new Error('QuotaExceededError');storage.set(k,String(v));},
  removeItem:(k:string)=>storage.delete(k),
 }}});
 Reflect.deleteProperty(globalThis,'indexedDB');clearInMemorySaveCacheForTests();
 const enableIdb=()=>{idbEnabled=true;Object.defineProperty(globalThis,'indexedDB',{configurable:true,value:{
  open(){
   const req:any={};queueMicrotask(()=>{
    req.result={close(){},objectStoreNames:{contains(){return true;}},
      transaction(_store:string,_mode:string){
       const tx:any={};let aborted=false,pending=0,completed=false;
       const staged=new Map(dbRows);
       let started=false;
       const finish=()=>{if(completed||aborted||pending)return;completed=true;if(!failIdbWrite||_mode==='readonly'){if(_mode==='readwrite'){dbRows.clear();for(const [k,v] of staged)dbRows.set(k,v);}tx.oncomplete?.();}else{aborted=true;tx.onerror?.();tx.onabort?.();}};
       const operation=(value:()=>unknown)=>{
        const op:any={};pending++;started=true;queueMicrotask(()=>{
         if(aborted){pending--;return;}
         try{op.result=structuredClone(value());op.onsuccess?.();}
         catch{aborted=true;op.onerror?.();tx.onerror?.();tx.onabort?.();}
         pending--;queueMicrotask(finish);
        });return op;
       };
       tx.abort=()=>{if(!aborted&&!completed){aborted=true;queueMicrotask(()=>tx.onabort?.());}};
       tx.objectStore=()=>({
        get:(key:string)=>operation(()=>staged.get(key)),
        getAll:()=>operation(()=>[...staged.values()]),
        add:(row:Stored)=>operation(()=>{if(staged.has(row.slotId))throw new Error('ConstraintError');staged.set(row.slotId,structuredClone(row));return row.slotId;}),
        put:(row:Stored)=>operation(()=>{staged.set(row.slotId,structuredClone(row));return row.slotId;}),
        delete:(key:string)=>operation(()=>staged.delete(key)),
       });
       queueMicrotask(()=>{if(!started)finish()});return tx;
      }};
    req.onsuccess?.();
   });return req;
  }
 }});};
 return {storage,dbRows,enableIdb,setFailWrite(fn:(k:string,v:string)=>boolean){failWrite=fn;},setFailIdbWrite(v:boolean){failIdbWrite=v;},async restore(){if(idbEnabled)await flush();clearInMemorySaveCacheForTests();if(previousWindow===undefined)Reflect.deleteProperty(globalThis,'window');else Object.defineProperty(globalThis,'window',{configurable:true,value:previousWindow});if(previousIdb===undefined)Reflect.deleteProperty(globalThis,'indexedDB');else Object.defineProperty(globalThis,'indexedDB',{configurable:true,value:previousIdb});}};
}
const archive=(slots:Record<string,CharacterState>,schemaVersion=1)=>JSON.stringify({format:'galactic-chronicle-dynasty-bundle',schemaVersion,slots});

test('Deleting the oldest original legacy-only slot removes both fallback keys and creates a revision tombstone',async()=>{
 const b=browser();try{
  const s=life('Legacy only','legacy');b.storage.set(SAVE_STORAGE_KEY,JSON.stringify(s));
  const old=getDurableSlotRevision('slot_1');assert.ok(old);
  const d=deleteSaveSlot('slot_1',old);assert.ok(d.success,d.error??'delete failed');
  assert.equal(loadRawStateFromSlot('slot_1'),null);
  assert.equal(b.storage.has(SAVE_STORAGE_KEY),false);
  assert.equal(b.storage.has(LEGACY_SAVE_STORAGE_KEY),false);
  const tombstone=getDurableSlotRevision('slot_1');assert.ok(tombstone);assert.notEqual(tombstone,old);
  clearInMemorySaveCacheForTests();assert.equal(loadRawStateFromSlot('slot_1'),null);
 }finally{await b.restore();}
});

test('An identical delete/recreate cannot resurrect a delayed same-life write (ABA); other slots remain intact',async()=>{
 const b=browser();try{
  const s=life('ABA','old'),other=life('Other slot','other');
  assert.ok(saveCharacterToSlot(s,'slot_1').success);
  assert.ok(saveCharacterToSlot(other,'slot_2').success);
  const old=getDurableSlotRevision('slot_1');assert.ok(old);
  assert.ok(deleteSaveSlot('slot_1',old).success);
  const tombstone=getDurableSlotRevision('slot_1');assert.ok(tombstone);
  assert.ok(saveCharacterToSlot(s,'slot_1',true,tombstone).success);
  const recreated=getDurableSlotRevision('slot_1');assert.ok(recreated);assert.notEqual(recreated,old);
  const stale=saveCharacterToSlot({...s,credits:s.credits+456},'slot_1',false,old);
  assert.equal(stale.success,false);assert.equal(stale.conflict,true);
  assert.equal(loadRawStateFromSlot('slot_1')?.credits,s.credits);
  assert.equal(loadRawStateFromSlot('slot_2')?.id,other.id);
 }finally{await b.restore();}
});

test('Successive saves observe durable future timestamp after fresh-tab cache reset',async()=>{
 const b=browser();try{
  const s=life('Clock reset','clock');const old={slotId:'slot_1',updatedAt:'2038-01-01T00:00:00.000Z',state:s};
  b.storage.set(SAVE_SLOTS_STORAGE_KEY,JSON.stringify({slot_1:old}));clearInMemorySaveCacheForTests();
  const expected=getDurableSlotRevision('slot_1');
  assert.ok(saveCharacterToSlot({...s,credits:s.credits+1},'slot_1',true,expected).success);
  const raw=JSON.parse(b.storage.get(SAVE_SLOTS_STORAGE_KEY)!);
  assert.ok(raw.slot_1.updatedAt>old.updatedAt);
  assert.notEqual(getDurableSlotRevision('slot_1'),expected);
 }finally{await b.restore();}
});

test('Failed single-slot restore reports failure, leaves durable prior state, and does not expose volatile replacement as loaded',async()=>{
 const b=browser();try{
  const old=life('Last good','old'),candidate=life('Replacement','replacement');
  assert.ok(saveCharacterToSlot(old,'slot_1').success);
  const revision=getDurableSlotRevision('slot_1');
  b.setFailWrite(k=>k===SAVE_SLOTS_STORAGE_KEY);
  const res=restoreFullDynastyBundle(exportCharacterSaveJson(candidate),'slot_1',getSlotRevisionSnapshot());
  assert.equal(res.success,false);assert.equal(res.importedCount,0);
  assert.equal(loadRawStateFromSlot('slot_1')?.id,old.id);
  assert.equal(getDurableSlotRevision('slot_1'),revision);
  clearInMemorySaveCacheForTests();assert.equal(loadGameState('slot_1')?.id,old.id);
 }finally{await b.restore();}
});

test('Five-slot archive restore is one atomic write, never partial; stale preview protects affected destinations',async()=>{
 const b=browser();try{
  const ids=['slot_1','slot_2','slot_3','slot_4','slot_5'] as const;
  const old=ids.map((id,i)=>life('Old '+i,id+'-old')),incoming=ids.map((id,i)=>life('Imported '+i,id+'-new'));
  for(let i=0;i<ids.length;i++)assert.ok(saveCharacterToSlot(old[i],ids[i]).success);
  const revision=getSlotRevisionSnapshot(),raw=archive(Object.fromEntries(ids.map((id,i)=>[id,incoming[i]])));
  b.setFailWrite((k,v)=>k===SAVE_SLOTS_STORAGE_KEY&&v.includes('Imported 4'));
  const result=restoreFullDynastyBundle(raw,'slot_1',revision);
  assert.equal(result.success,false);assert.equal(result.importedCount,0);
  clearInMemorySaveCacheForTests();for(let i=0;i<ids.length;i++)assert.equal(loadRawStateFromSlot(ids[i])?.id,old[i].id);
  b.setFailWrite(()=>false);
  assert.ok(saveCharacterToSlot({...old[2],credits:old[2].credits+2},'slot_3',false,getDurableSlotRevision('slot_3')).success);
  const conflict=restoreFullDynastyBundle(raw,'slot_1',revision);assert.equal(conflict.success,false);assert.equal(conflict.importedCount,0);
  for(let i=0;i<ids.length;i++)assert.equal(loadRawStateFromSlot(ids[i])?.id,old[i].id);
  const okay=restoreFullDynastyBundle(raw,'slot_1',getSlotRevisionSnapshot());assert.ok(okay.success,okay.error??'restore');assert.equal(okay.importedCount,5);
  clearInMemorySaveCacheForTests();for(let i=0;i<ids.length;i++)assert.equal(loadRawStateFromSlot(ids[i])?.id,incoming[i].id);
 }finally{await b.restore();}
});

test('Unknown outer dynasty schema cannot be previewed or restored',async()=>{
 const b=browser();try{
  const old=life('Good','old');assert.ok(saveCharacterToSlot(old,'slot_1').success);
  const raw=archive({slot_1:life('Future','future')},999);
  assert.equal(inspectDynastyBackupBundle(raw).valid,false);
  assert.equal(restoreFullDynastyBundle(raw,'slot_1').success,false);
  assert.equal(loadRawStateFromSlot('slot_1')?.id,old.id);
 }finally{await b.restore();}
});

test('A failed IndexedDB deletion cannot resurrect a tombstoned slot during startup reconciliation',async()=>{
 const b=browser();try{
  const s=life('Previously durable','prior');const record={slotId:'slot_1',updatedAt:'2038-01-01T00:00:00.000Z',state:s};
  b.storage.set(SAVE_SLOTS_STORAGE_KEY,JSON.stringify({slot_1:record}));b.dbRows.set('slot_1',record);b.enableIdb();b.setFailIdbWrite(true);
  const revision=getDurableSlotRevision('slot_1');assert.ok(deleteSaveSlot('slot_1',revision).success);
  await flush();clearInMemorySaveCacheForTests();
  await hydrateSaveSlotsFromIndexedDb();
  assert.equal(loadRawStateFromSlot('slot_1'),null);
  assert.ok(getDurableSlotRevision('slot_1'));
 }finally{await b.restore();}
});

test('A malformed newer IndexedDB candidate cannot replace a valid older local save',async()=>{
 const b=browser();try{
  const s=life('Last recoverable','good');
  b.storage.set(SAVE_SLOTS_STORAGE_KEY,JSON.stringify({slot_1:{slotId:'slot_1',updatedAt:'2026-01-01T00:00:00.000Z',state:s}}));
  b.dbRows.set('slot_1',{slotId:'slot_1',updatedAt:'2038-02-01T00:00:00.000Z',state:{id:s.id,name:'Malformed newer',age:25,credits:'not a number'}});
  b.enableIdb();await hydrateSaveSlotsFromIndexedDb();
  assert.equal(loadGameState('slot_1')?.name,s.name);
  assert.equal(JSON.parse(b.storage.get(SAVE_SLOTS_STORAGE_KEY)!).slot_1.state.name,s.name);
  // The invalid candidate does not become content, but its observed durable
  // timestamp still prevents a subsequent revision clock regression.
  const saved=await saveCharacterToSlotDurable({...s,credits:s.credits+1},'slot_1',true,getDurableSlotRevision('slot_1'));
  assert.ok(saved.success,saved.error??'write');
  assert.ok(b.dbRows.get('slot_1')!.updatedAt>'2038-02-01T00:00:00.000Z');

 }finally{await b.restore();}
});

test('IDB-only write is successful only after atomic IDB commit; both unavailable preserves last recoverable version',async()=>{
 const b=browser();try{
  b.enableIdb();const old=life('Prior','prior'),next={...old,name:'IDB only',credits:old.credits+123};
  const first=await saveCharacterToSlotDurable(old,'slot_1');assert.ok(first.success,first.error??'first write');
  b.setFailWrite(k=>k===SAVE_SLOTS_STORAGE_KEY);
  const res=await saveCharacterToSlotDurable(next,'slot_1',true,first.revision);
  assert.ok(res.success,res.error??'IDB-only write');assert.equal(res.durable,'indexeddb');
  assert.equal(loadRawStateFromSlot('slot_1')?.name,next.name);
  const stored=b.dbRows.get('slot_1')!;assert.equal((stored.state as CharacterState).credits,next.credits);
  b.setFailIdbWrite(true);
  const failed=await saveCharacterToSlotDurable({...next,name:'Must not be visible'},'slot_1',true,res.revision);
  assert.equal(failed.success,false);
  assert.equal(loadRawStateFromSlot('slot_1')?.name,next.name);
  assert.equal((b.dbRows.get('slot_1')!.state as CharacterState).name,next.name);
 }finally{await b.restore();}
});

test('IDB-only archive restore never commits a partial record or claims success on failed storage',async()=>{
 const b=browser();try{
  b.enableIdb();const old1=life('Old one','old1'),old2=life('Old two','old2');
  assert.ok((await saveCharacterToSlotDurable(old1,'slot_1')).success);
  assert.ok((await saveCharacterToSlotDurable(old2,'slot_2')).success);
  const raw=archive({slot_1:life('Restored one','new1'),slot_2:life('Restored two','new2')});
  b.setFailWrite(k=>k===SAVE_SLOTS_STORAGE_KEY);b.setFailIdbWrite(true);
  const failed=await restoreFullDynastyBundleDurable(raw,'slot_1',getSlotRevisionSnapshot());
  assert.equal(failed.success,false);assert.equal(failed.importedCount,0);
  assert.equal((b.dbRows.get('slot_1')!.state as CharacterState).id,old1.id);
  assert.equal((b.dbRows.get('slot_2')!.state as CharacterState).id,old2.id);
  b.setFailIdbWrite(false);
  const okay=await restoreFullDynastyBundleDurable(raw,'slot_1',getSlotRevisionSnapshot());
  assert.ok(okay.success,okay.error??'IDB restore');assert.equal(okay.importedCount,2);
  assert.equal((b.dbRows.get('slot_1')!.state as CharacterState).id,'new1');
  assert.equal((b.dbRows.get('slot_2')!.state as CharacterState).id,'new2');
 }finally{await b.restore();}
});

test('A tombstoned slot can be deliberately forked again, but stale source or destination preview cannot overwrite',async()=>{
 const b=browser();try{
  const source=life('Source','source'),old=life('Old destination','old');
  assert.ok(saveCharacterToSlot(source,'slot_1').success);
  assert.ok(saveCharacterToSlot(old,'slot_2',false).success);
  const oldDest=getDurableSlotRevision('slot_2');
  assert.ok((await deleteSaveSlotDurable('slot_2',oldDest)).success);
  const tombstone=getDurableSlotRevision('slot_2'),sourceRevision=getDurableSlotRevision('slot_1');
  const fork=forkLife(source,'slot_1',present(source),'Replay',{history:'adaptive'},'slot2-fork')!;
  assert.ok(fork);
  assert.equal(await insertTimeline('slot_1','slot_2',fork,sourceRevision,oldDest),false);
  assert.equal(loadRawStateFromSlot('slot_2'),null);
  assert.ok(saveCharacterToSlot({...source,credits:source.credits+1},'slot_1',true,sourceRevision).success);
  assert.equal(await insertTimeline('slot_1','slot_2',fork,sourceRevision,tombstone),false);
  assert.equal(loadRawStateFromSlot('slot_2'),null);
  assert.equal(await insertTimeline('slot_1','slot_2',fork,getDurableSlotRevision('slot_1'),tombstone),true);
  assert.equal(loadRawStateFromSlot('slot_2')?.timeline?.id,'slot2-fork');
  assert.equal(loadRawStateFromSlot('slot_1')?.credits,source.credits+1);
 }finally{await b.restore();}
});

test('Auxiliary failures are individually disclosed, and an unsupported sixth archive slot is rejected',async()=>{
 const b=browser();try{
  const s=life('Valid life','valid'),next=life('New life','new');
  assert.ok(saveCharacterToSlot(s,'slot_1').success);
  const unsupported=archive({slot_1:next,slot_6:s});assert.equal(inspectDynastyBackupBundle(unsupported).valid,false);
  assert.equal(restoreFullDynastyBundle(unsupported,'slot_1').success,false);
  b.setFailWrite(k=>k==='galactic_chronicle_achievements_v1');
  const raw=JSON.stringify({format:'galactic-chronicle-dynasty-bundle',schemaVersion:1,slots:{slot_1:next},achievements:{test:'2026-12-31T00:00:00Z'}});
  const partialAux=restoreFullDynastyBundle(raw,'slot_1',getSlotRevisionSnapshot());
  assert.ok(partialAux.success);assert.equal(partialAux.importedCount,1);assert.equal(partialAux.achievementsCount,0);assert.match(partialAux.warning??'',/Achievements/);
  assert.equal(loadRawStateFromSlot('slot_1')?.id,next.id);
  const auxOnly=JSON.stringify({format:'galactic-chronicle-dynasty-bundle',schemaVersion:1,slots:{},achievements:{test:'2026-12-31T00:00:00Z'}});
  const failed=restoreFullDynastyBundle(auxOnly,'slot_1');assert.equal(failed.success,false);assert.equal(failed.importedCount,0);
 }finally{await b.restore();}
});
