// Independent engine-level Chromium test with actual IndexedDB transactions,
// cross-tab Web Locks, localStorage, and controlled storage fault injection.
// No app/UI or production source writes; the dev test page is an isolated origin.
import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {createRequire} from 'node:module';
import {createServer} from 'vite';
import {buildCatalogForEra,makeSeededRng} from '../src/engine/testCatalog.ts';
import {createCharacter} from '../src/engine/engine.ts';
const {chromium}=createRequire(process.env.BROWSER_DEPS||'/tmp/gc106-browser/package.json')('playwright-core');
const port=Number(process.env.PORT||4293),origin='http://127.0.0.1:'+port;
const server=await createServer({configFile:false,root:process.cwd(),optimizeDeps:{noDiscovery:true,include:[]},server:{host:'127.0.0.1',port,strictPort:true},plugins:[{name:'qa-blank',configureServer(s){s.middlewares.use((req,res,next)=>{if(req.url==='/qa-blank'){res.setHeader('Content-Type','text/html');res.end('<!doctype html><title>Save QA</title>');}else next();});}}]});
await server.listen();let browser;
const slots=['slot_1','slot_2','slot_3','slot_4','slot_5'];
const c=buildCatalogForEra('old_republic');
const lives=slots.map((slot,i)=>createCharacter(c,{name:'Durable QA '+i,eraId:'old_republic',factionId:'independent_civilian',speciesId:'human',startingAge:25,sandboxRules:{difficulty:['casual','standard','hard','survival'][i%4]}},makeSeededRng(109000+i)));
assert.equal(new Set(lives.map(s=>s.id)).size,5);
const marks=[];
try{
 browser=await chromium.launch({...(process.env.CHROME_BIN?{executablePath:process.env.CHROME_BIN}:existsSync('/tmp/chromium')?{executablePath:'/tmp/chromium'}:{channel:'chrome'}),args:['--no-sandbox','--disable-dev-shm-usage'],headless:true});
 const ctx=await browser.newContext({serviceWorkers:'block'});
 const seenErrors=[];
 async function tab(context=ctx){const p=await context.newPage();p.on('pageerror',e=>seenErrors.push(e.message));await p.goto(origin+'/qa-blank');await p.evaluate(async()=>{window.qa={...await import('/src/engine/saves/slots.ts'),...await import('/src/engine/saves/indexedDb.ts'),...await import('/src/engine/saves/backups.ts')};});return p;}
 const a=await tab(),b=await tab();
 const state=async(p,id)=>p.evaluate(id=>window.qa.loadRawStateFromSlot(id),id);
 const snapshot=async p=>p.evaluate(()=>window.qa.getSlotRevisionSnapshot());
 const hydrate=async p=>p.evaluate(()=>window.qa.hydrateSaveSlotsFromIndexedDb());
 const write=async(p,life,id,expected,active=false)=>p.evaluate(({life,id,expected,active})=>window.qa.saveCharacterToSlotDurable(life,id,active,expected),{life,id,expected,active});
 const remove=async(p,id,expected)=>p.evaluate(({id,expected})=>window.qa.deleteSaveSlotDurable(id,expected),{id,expected});
 for(let i=0;i<5;i++){const q=await write(a,lives[i],slots[i],null,i===0);assert.ok(q.success,q.error);assert.ok(q.revision);}
 await hydrate(b);const firstTokens=await snapshot(b);assert.equal(new Set(Object.values(firstTokens)).size,5);
 for(let i=0;i<5;i++)assert.equal((await state(b,slots[i])).id,lives[i].id);
 assert.equal(await b.evaluate(()=>window.qa.getActiveSaveSlotId()),'slot_1');marks.push('five real durable slots and active pointer');
 // True concurrent cross-tab CAS: both use same actual observed token.
 const token=firstTokens.slot_2;
 const [r1,r2]=await Promise.all([write(a,{...lives[1],credits:-741.25},'slot_2',token),write(b,{...lives[1],credits:7777.75},'slot_2',token)]);
 assert.equal([r1,r2].filter(r=>r.success).length,1);assert.ok([r1,r2].find(r=>!r.success).conflict);
 await hydrate(a);await hydrate(b);const winner=(await state(a,'slot_2')).credits;assert.ok([-741.25,7777.75].includes(winner));assert.equal((await state(b,'slot_2')).credits,winner);marks.push('concurrent CAS one winner, stale tab rejected');
 // Deletion is a durable revision, not absence of state.
 const old3=(await snapshot(a)).slot_3,oldRecord=await a.evaluate(()=>window.qa.readSlotMap().slot_3);
 const deleted=await remove(a,'slot_3',old3);assert.ok(deleted.success);assert.ok(deleted.revision);assert.notEqual(deleted.revision,old3);
 assert.equal((await write(b,lives[2],'slot_3',old3)).success,false);
 assert.equal(await b.evaluate(r=>window.qa.idbPutSlot(r),oldRecord),false);
 await hydrate(b);assert.equal(await state(b,'slot_3'),null);assert.equal((await snapshot(b)).slot_3,deleted.revision);
 const reopened=await write(b,lives[2],'slot_3',deleted.revision);assert.ok(reopened.success);assert.notEqual(reopened.revision,deleted.revision);
 assert.equal((await write(a,lives[2],'slot_3',deleted.revision)).success,false);marks.push('tombstone, stale mirror rejection, explicit recreate');
 // Local storage throws, actual IndexedDB transaction still succeeds with truthful status.
 const t4=(await snapshot(a)).slot_4;
 await a.evaluate(()=>{window.nativeSet=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){throw new DOMException('QA quota failure','QuotaExceededError');};});
 const fallback=await write(a,{...lives[3],credits:-333.75},'slot_4',t4);
 assert.ok(fallback.success,fallback.error);assert.equal(fallback.durable,'indexeddb');
 const next4=(await snapshot(a)).slot_4;assert.notEqual(next4,t4);assert.equal((await state(a,'slot_4')).credits,-333.75);
 await hydrate(b);assert.equal((await state(b,'slot_4')).credits,-333.75);assert.equal((await snapshot(b)).slot_4,next4);
 await a.evaluate(()=>{Storage.prototype.setItem=window.nativeSet;});marks.push('IndexedDB-only commit survives second tab, exact signed cents');
 // Reject corrupt future IDB state despite a newer record timestamp.
 await a.evaluate(async()=>{const qa=window.qa,db=await qa.openSaveDatabase(),r=qa.readSlotMap().slot_5;await new Promise((resolve,reject)=>{const tx=db.transaction(qa.IDB_STORE,'readwrite');tx.objectStore(qa.IDB_STORE).put({...r,updatedAt:'2099-01-01T00:00:00.000Z',revision:'invalid-future',state:{...r.state,version:999}});tx.oncomplete=resolve;tx.onerror=reject;});db.close();});
 await hydrate(b);assert.equal((await state(b,'slot_5')).id,lives[4].id);assert.notEqual((await snapshot(b)).slot_5,'invalid-future');assert.equal(await b.evaluate(()=>window.qa.getStorageHealthStatus().mode),'warning');marks.push('future corrupt IndexedDB record never overwrites valid local slot');
 // A valid write can replace the quarantined invalid record at the matching local revision.
 const p5=await write(b,{...lives[4],credits:555.25},'slot_5',(await snapshot(b)).slot_5);assert.ok(p5.success,p5.error);
 await hydrate(a);
 // Full archive restore all five is one transaction. Stale expected snapshot
 // or dual-backend failure leaves actual slots (and aux records) unchanged.
 const bundle=await a.evaluate(()=>window.qa.exportFullDynastyBundleJson());
 const replacement=JSON.parse(bundle);for(const id of slots){replacement.slots[id].name+=' restored';replacement.slots[id].credits=1234.25+slots.indexOf(id);}
 replacement.achievements={'qa-restored':'yes'};
 let prior=await snapshot(a);
 const changed=await write(b,{...(await state(b,'slot_1')),credits:2468.75},'slot_1',prior.slot_1);assert.ok(changed.success);
 const stale=await a.evaluate(({raw,prior})=>window.qa.restoreFullDynastyBundleDurable(raw,'slot_1',prior),{raw:JSON.stringify(replacement),prior});assert.equal(stale.success,false);
 await hydrate(a);prior=await snapshot(a);const before=await Promise.all(slots.map(id=>state(a,id)));const beforeAux=await a.evaluate(()=>localStorage.getItem('galactic_chronicle_achievements_v1'));
 await a.evaluate(()=>{window.nativeSet=Storage.prototype.setItem;window.nativePut=IDBObjectStore.prototype.put;Storage.prototype.setItem=function(k,v){throw new DOMException('QA dual quota failure','QuotaExceededError');};IDBObjectStore.prototype.put=function(r){if(r?.slotId==='slot_2'){this.transaction.abort();throw new DOMException('QA transaction abort','AbortError');}return window.nativePut.call(this,r);};});
 const denied=await a.evaluate(({raw,prior})=>window.qa.restoreFullDynastyBundleDurable(raw,'slot_1',prior),{raw:JSON.stringify(replacement),prior});
 assert.equal(denied.success,false);assert.equal(denied.importedCount,0);
 await a.evaluate(()=>{Storage.prototype.setItem=window.nativeSet;IDBObjectStore.prototype.put=window.nativePut;});
 await hydrate(a);await hydrate(b);assert.deepEqual(await snapshot(a),prior);
 for(let i=0;i<slots.length;i++)assert.deepEqual(await state(b,slots[i]),before[i]);assert.equal(await a.evaluate(()=>localStorage.getItem('galactic_chronicle_achievements_v1')),beforeAux);marks.push('atomic archive stale and midtransaction abort preserve all five and aux');
 const restored=await a.evaluate(({raw,prior})=>window.qa.restoreFullDynastyBundleDurable(raw,'slot_1',prior),{raw:JSON.stringify(replacement),prior});assert.ok(restored.success,restored.error);assert.equal(restored.importedCount,5);assert.equal(restored.achievementsCount,1);
 await hydrate(b);for(let i=0;i<slots.length;i++){const n=await state(b,slots[i]);assert.equal(n.name,replacement.slots[slots[i]].name);assert.equal(n.credits,replacement.slots[slots[i]].credits);}
 assert.equal(await a.evaluate(()=>JSON.parse(localStorage.getItem('galactic_chronicle_achievements_v1'))['qa-restored']),'yes');marks.push('atomic full archive restore durable, all five exact signed balances');
 // New context simulates old one-slot installation. A real first durable write
 // must not overwrite the legacy first life with slot2.
 const legacyCtx=await browser.newContext({serviceWorkers:'block'}),legacy=await tab(legacyCtx);
 await legacy.evaluate(s=>localStorage.setItem(window.qa.LEGACY_SAVE_STORAGE_KEY,JSON.stringify(s)),lives[0]);
 const legacySave=await write(legacy,lives[1],'slot_2',null,true);assert.ok(legacySave.success);
 await legacy.reload();await legacy.evaluate(async()=>{window.qa={...await import('/src/engine/saves/slots.ts'),...await import('/src/engine/saves/indexedDb.ts')};await window.qa.hydrateSaveSlotsFromIndexedDb();});
 assert.equal((await state(legacy,'slot_1')).id,lives[0].id);assert.equal((await state(legacy,'slot_2')).id,lives[1].id);marks.push('legacy-only life preserved alongside first new slot after reload');
 assert.ok(seenErrors.every(e=>e.includes('QA transaction abort')),seenErrors.join('\n'));
 console.log(JSON.stringify({passed:marks.length,marks,realChromium:true,pageErrors:seenErrors}));
}finally{await browser?.close();await server.close();}
