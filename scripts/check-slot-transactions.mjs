// Real Chromium storage transaction checks. Uses only local synthetic profiles
// and an isolated browser origin, never a player's existing browser/storage.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {createServer} from 'node:http';
import {build} from 'esbuild';
import {BASE_CATALOG} from '../src/engine/catalog.ts';
import {createCharacter} from '../src/engine/engine.ts';
const {chromium}=createRequire(process.env.BROWSER_DEPS||import.meta.url)('playwright-core');
const bundle=await build({stdin:{contents:"import * as slots from './src/engine/saves/slots.ts';import * as backups from './src/engine/saves/backups.ts';import {migrateCharacterState} from './src/engine/simulation/saveGame.ts';window.gcQA={...slots,...backups,migrateCharacterState};",resolveDir:process.cwd()},bundle:true,platform:'browser',format:'iife',write:false});
const server=createServer((req,res)=>{
 if(req.url==='/qa.js'){res.setHeader('content-type','text/javascript');res.end(bundle.outputFiles[0].text);}
 else {res.setHeader('content-type','text/html');res.end('<!doctype html><title>Storage QA</title><script src="/qa.js"></script>');}
});
const port=Number(process.env.PORT||4290);
await new Promise(resolve=>server.listen(port,'127.0.0.1',resolve));
const origin='http://127.0.0.1:'+server.address().port;
let browser;const errors=[];
try{
 browser=await chromium.launch({...(process.env.CHROME_BIN?{executablePath:process.env.CHROME_BIN}:{channel:'chrome'}),headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
 const context=await browser.newContext({serviceWorkers:'block'});
 const open=async()=>{const p=await context.newPage();p.on('pageerror',e=>errors.push(e.message));await p.goto(origin);await p.waitForFunction(()=>!!window.gcQA);return p;};
 let a=await open(),b=await open();
 const ids=['slot_1','slot_2','slot_3','slot_4','slot_5'];
 const lives=Object.fromEntries(ids.map((slot,i)=>[slot,{...createCharacter(BASE_CATALOG,{name:'QA life '+i,eraId:'clone_wars',speciesId:'human',factionId:'independent_civilian',startingAge:24+i},()=>.44),id:'storage-qa-'+i}]));
 const initial=await a.evaluate(async lives=>gcQA.saveCharacterToSlotsDurable(lives,gcQA.getSlotRevisionSnapshot(),'slot_1'),lives);assert.ok(initial.success,initial.error);
 const hydrate=page=>page.evaluate(()=>gcQA.hydrateSaveSlotsFromIndexedDb(s=>gcQA.migrateCharacterState(s,false)!==null));
 await hydrate(b);
 const original=await a.evaluate(()=>gcQA.getDurableSlotRevision('slot_1'));
 const results=await Promise.all([a,b].map((page,i)=>page.evaluate(async ({revision,state,i})=>gcQA.saveCharacterToSlotDurable({...state,credits:state.credits+i+1},'slot_1',true,revision),{revision:original,state:lives.slot_1,i})));
 assert.equal(results.filter(r=>r.success).length,1,'One exact expected revision may win');
 assert.equal(results.filter(r=>r.conflict).length,1,'The other browser tab must conflict');
 await hydrate(b);const current=await b.evaluate(()=>gcQA.getDurableSlotRevision('slot_1'));
 const deletion=await b.evaluate(revision=>gcQA.deleteSaveSlotDurable('slot_1',revision),current);assert.ok(deletion.success,deletion.error);
 const stale=await a.evaluate(async ({state,revision})=>gcQA.saveCharacterToSlotDurable(state,'slot_1',false,revision),{state:lives.slot_1,revision:current});assert.equal(stale.success,false);assert.equal(stale.conflict,true);
 await a.reload();await a.waitForFunction(()=>!!window.gcQA);await hydrate(a);
 assert.equal(await a.evaluate(()=>gcQA.loadRawStateFromSlot('slot_1')),null);
 assert.ok(await a.evaluate(()=>gcQA.getDurableSlotRevision('slot_1')));
 const recreated=await a.evaluate(async s=>gcQA.saveCharacterToSlotDurable(s,'slot_1',true,gcQA.getDurableSlotRevision('slot_1')),lives.slot_1);assert.ok(recreated.success,recreated.error);
 assert.notEqual(recreated.revision,original);
 // Force the actual localStorage API to reject whole-map writes. Real IDB
 // still commits; the result and export must use its exact committed version.
 await a.evaluate(()=>{window.originalSet=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if(k===gcQA.SAVE_SLOTS_STORAGE_KEY)throw new DOMException('QA injected quota','QuotaExceededError');return window.originalSet.call(this,k,v);};});
 const changed={...lives.slot_2,name:'IDB-only life',credits:-741.25};
 const idb=await a.evaluate(async s=>gcQA.saveCharacterToSlotDurable(s,'slot_2',false,gcQA.getDurableSlotRevision('slot_2')),changed);
 assert.equal(idb.success,true,idb.error);assert.equal(idb.durable,'indexeddb');
 const backup=await a.evaluate(()=>JSON.parse(gcQA.exportFullDynastyBundleJson()));assert.equal(backup.slots.slot_2.credits,-741.25);assert.equal(Object.keys(backup.slots).length,5);
 await a.reload();await a.waitForFunction(()=>!!window.gcQA);await hydrate(a);
 assert.equal(await a.evaluate(()=>gcQA.loadRawStateFromSlot('slot_2').name),changed.name);
 // Inject a malformed newer record in the genuine IndexedDB store, then
 // ensure a full pure migration check preserves the last good local state.
 await a.evaluate(()=>new Promise((resolve,reject)=>{const req=indexedDB.open('sw_life_sim_idb_v1',1);req.onerror=reject;req.onsuccess=()=>{const db=req.result,tx=db.transaction('save_slots','readwrite');tx.oncomplete=()=>{db.close();resolve(true);};tx.onerror=reject;tx.objectStore('save_slots').put({slotId:'slot_3',updatedAt:'2037-01-01T00:00:00.000Z',state:{id:'bad',name:'Malformed',age:25,credits:'bad'}});};}));
 await hydrate(a);assert.equal(await a.evaluate(()=>gcQA.loadRawStateFromSlot('slot_3').name),lives.slot_3.name);
 // Both writes unavailable; a complete archive restore must not change any
 // slot or apply auxiliary preferences. Fault only writes, not IDB reads.
 await a.evaluate(()=>{window.originalSet=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if(k===gcQA.SAVE_SLOTS_STORAGE_KEY)throw new DOMException('QA quota','QuotaExceededError');return window.originalSet.call(this,k,v);};window.originalTx=IDBDatabase.prototype.transaction;IDBDatabase.prototype.transaction=function(...args){if(args[1]==='readwrite')throw new DOMException('QA blocked write','InvalidStateError');return window.originalTx.apply(this,args);};});
 const before=await a.evaluate(()=>gcQA.getSlotRevisionSnapshot());
 const candidate=JSON.stringify({format:'galactic-chronicle-dynasty-bundle',schemaVersion:1,slots:Object.fromEntries(ids.map(id=>[id,{...lives[id],name:'Replacement '+id}])),preferences:{soundMuted:'1'}});
 const failed=await a.evaluate(async raw=>gcQA.restoreFullDynastyBundleDurable(raw,'slot_1',gcQA.getSlotRevisionSnapshot()),candidate);
 assert.equal(failed.success,false);assert.equal(failed.importedCount,0);
 assert.deepEqual(await a.evaluate(()=>gcQA.getSlotRevisionSnapshot()),before);
 assert.equal(await a.evaluate(()=>localStorage.getItem('galactic_chronicle_muted')),null);
 assert.deepEqual(errors,[]);console.log('Real Chromium: five slots; concurrent CAS; deletion/ABA; IDB-only write/reload; malformed IDB quarantine; atomic failed restore and unchanged auxiliary settings passed.');
 await context.close();
}finally{await browser?.close();server.close();}
