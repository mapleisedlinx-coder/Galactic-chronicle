/** 10.9: ordinary birth is still the main game; all starts, deletes and restores
 * require an explicit, durable slot transaction. Replay is optional and isolated.
 * Tests exercise actual UI actions, never inject a forged completed replay. */
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {preview} from 'vite';
const {chromium}=createRequire(process.env.BROWSER_DEPS||import.meta.url)('playwright-core');
const port=Number(process.env.PORT||4302),origin='http://127.0.0.1:'+port;
const server=await preview({preview:{host:'127.0.0.1',port,strictPort:true}});
const key='sw_life_sim_save_slots_v2',activeKey='sw_life_sim_active_slot_v2';
let browser;
try{
 browser=await chromium.launch({...(process.env.CHROME_BIN?{executablePath:process.env.CHROME_BIN,args:['--no-sandbox','--disable-dev-shm-usage']}:{channel:'chrome'}),headless:true});
 const fixture=JSON.parse(await readFile('scripts/fixtures/fleet.json','utf8'));
 const original={...fixture,name:'Protected QA Citizen',credits:-321,sandboxRules:{...fixture.sandboxRules,difficulty:'hard'}};
 const errors=[];
 async function context({seed=true,blockWrites=false}={}){
  const ctx=await browser.newContext({viewport:{width:390,height:844},hasTouch:true,reducedMotion:'reduce',serviceWorkers:'block',acceptDownloads:true});
  await ctx.route('**/*',r=>/^(data|blob):/.test(r.request().url())||new URL(r.request().url()).origin===origin?r.continue():r.abort());
  await ctx.addInitScript(({key,activeKey,original,seed,blockWrites})=>{
   // Initialization is a disposable local fixture, never user storage.
   if(seed&&!localStorage.getItem(key)){localStorage.setItem(key,JSON.stringify({slot_1:{slotId:'slot_1',updatedAt:new Date().toISOString(),state:original}}));localStorage.setItem(activeKey,'slot_1');}
   if(blockWrites){
    const put=Storage.prototype.setItem;
    Storage.prototype.setItem=function(k,v){if(String(k)===key)throw new DOMException('QA storage quota exhausted','QuotaExceededError');return put.call(this,k,v);};
    // Fail both durable destinations, rather than confusing a legal IDB
    // fallback with a quota failure. No writes may enter either backend.
    if(window.indexedDB){IDBFactory.prototype.open=function(){throw new DOMException('QA IndexedDB unavailable','InvalidStateError');};}
   }
  },{key,activeKey,original,seed,blockWrites});return ctx;
 }
 async function page(ctx){
  const p=await ctx.newPage();p.setDefaultTimeout(30000);p.on('pageerror',e=>errors.push(e.message));
  const id=n=>p.getByTestId(n),slots=()=>p.evaluate(key=>JSON.parse(localStorage.getItem(key)||'{}'),key),read=async n=>(await slots())[n]?.state??null;
  const title=async()=>{await p.reload();await id('title-new-life-btn').waitFor();};
  const openSaves=async()=>{const mobile=id('title-save-slots-btn');await (await mobile.isVisible()?mobile:id('title-save-slots-nav')).tap();await id('save-card-slot_1').waitFor();};
  const quick=async()=>{await id('title-quick-start-btn').tap();await id('launch-slot-dialog').waitFor();};
  const choose=async slot=>{await id('launch-slot-'+slot).tap();};
  const confirm=async()=>{const ack=id('launch-overwrite-ack');if(await ack.isVisible())await ack.check();await id('launch-confirm-btn').tap();};
  const durable=async(slot,oldId)=>p.waitForFunction(({key,slot,oldId})=>{const s=JSON.parse(localStorage.getItem(key)||'{}')[slot]?.state;return !!s?.id&&s.id!==oldId;},{key,slot,oldId});
  await p.goto(origin);await id('title-new-life-btn').waitFor();return {p,id,slots,read,title,openSaves,quick,choose,confirm,durable};
 }
 async function sizes(t,box,controls){
  for(const width of [320,390,1280]){
   await t.p.setViewportSize({width,height:844});
   assert.ok(await t.p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'page fits '+width);
   assert.ok(await box.evaluate(el=>el.scrollWidth<=el.clientWidth+1),'dialog fits '+width);
   assert.ok(await controls.evaluateAll(bs=>bs.length>0&&bs.every(b=>b.getBoundingClientRect().height>=44)),'touch targets '+width);
  }await t.p.setViewportSize({width:390,height:844});
 }
 const ordinaryContext=await context({seed:false}),ordinary=await page(ordinaryContext);
 await ordinary.id('title-new-life-btn').tap();await ordinary.id('creator-next-step-btn').tap();await ordinary.id('character-name-input').fill('Natural Birth QA');await ordinary.id('creator-next-step-btn').tap();
 await ordinary.id('creator-difficulty-select').selectOption('standard');await ordinary.id('creator-launch-btn').tap();await ordinary.id('launch-slot-dialog').waitFor();
 assert.equal(await ordinary.id('launch-slot-slot_1').getAttribute('aria-pressed'),'true');
 await ordinary.confirm();await ordinary.durable('slot_1',null);await ordinary.id('life-story').waitFor();
 const natural=await ordinary.read('slot_1');assert.equal(natural.name,'Natural Birth QA');assert.equal(natural.age,0);assert.ok(!natural.replay&&!natural.activeScenario);assert.equal(natural.sandboxRules?.difficulty,'standard');
 await ordinaryContext.close();
 const ctx=await context(),a=await page(ctx);
 const before=await a.read('slot_1');await a.quick();const launch=a.id('launch-slot-dialog');
 assert.equal(await a.id('launch-slot-slot_2').getAttribute('aria-pressed'),'true','empty slot preferred, occupied active not overwritten');
 await sizes(a,launch,launch.locator('button:visible'));
 await a.choose('slot_1');assert.match(await a.id('launch-overwrite-warning').innerText(),/Protected QA Citizen/);
 await a.id('launch-cancel-btn').tap();await launch.waitFor({state:'hidden'});assert.deepEqual(await a.read('slot_1'),before);
 await a.quick();await a.choose('slot_2');await a.confirm();await a.durable('slot_2',null);await a.id('life-story').waitFor();
 assert.deepEqual(await a.read('slot_1'),before);const born=await a.read('slot_2');assert.equal(born.age,0);assert.notEqual(born.id,before.id);
 await a.title();await a.quick();await a.choose('slot_2');assert.match(await a.id('launch-overwrite-warning').innerText(),new RegExp(born.name.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')));
 await a.confirm();await a.durable('slot_2',born.id);const replaced=await a.read('slot_2');assert.notEqual(replaced.id,born.id);assert.deepEqual(await a.read('slot_1'),before);
 // Two independently live browser tabs: tab A's confirmation must not
 // resurrect a life deleted after its review. This exercises actual UI.
 await a.title();await a.quick();await a.choose('slot_2');const b=await page(ctx);await b.openSaves();
 await b.id('save-delete-slot_2').tap();await b.id('save-delete-cancel').tap();assert.equal((await b.read('slot_2')).id,replaced.id);
 await b.id('save-delete-slot_2').tap();assert.match(await b.id('save-delete-preview').innerText(),/replace|delete|clear/i);
 await b.id('save-delete-confirm').tap();await b.p.waitForFunction(({key})=>!JSON.parse(localStorage.getItem(key)||'{}').slot_2?.state,{key});
 await a.confirm();await a.id('launch-save-error').waitFor();assert.equal(await a.read('slot_2'),null);assert.deepEqual(await a.read('slot_1'),before);await a.id('launch-cancel-btn').tap();
 // Real export of signed household and chosen difficulty data. The
 // portable single-slot restore targets an explicitly selected empty slot.
 await b.title();await b.openSaves();await b.id('save-select-slot_1').tap();
 const downloaded=b.p.waitForEvent('download');await b.id('export-active-slot-btn').tap();const dl=await downloaded;
 const payload=await readFile(await dl.path()),envelope=JSON.parse(payload.toString());assert.equal(envelope.state.id,before.id);assert.equal(envelope.state.credits,-321);assert.equal(envelope.state.sandboxRules.difficulty,'hard');
 async function put(content,name='portable.json'){await b.id('dynasty-backup-file-input').setInputFiles({name,mimeType:'application/json',buffer:Buffer.from(JSON.stringify(content))});}
 await put(envelope);const restore=b.id('dynasty-restore-preview-card');await restore.waitFor();await b.id('restore-target-slot_3').tap();
 assert.match(await restore.innerText(),/Protected QA Citizen/);await sizes(b,restore,restore.locator('button:visible'));
 const feedback=b.id('dynasty-backup-feedback');
 const unsupported=/Unsupported single-life save schema version\./i;
 const invalid={...envelope,schemaVersion:999999};
 const waitRejected=async()=>{await feedback.filter({hasText:unsupported}).waitFor();assert.match(await feedback.innerText(),/unsupported|incompatible|version/i);assert.equal(await restore.count(),0);assert.equal(await b.read('slot_3'),null);};
 await b.id('cancel-dynasty-restore-btn').tap();await restore.waitFor({state:'hidden'});
 await feedback.filter({hasText:/Restore preview canceled\. No backup was imported\./}).waitFor();assert.equal(await b.read('slot_3'),null);
 await put(invalid);await waitRejected();
 // Exercise the real file input and File.text promise, not a mocked parser.
 // A controlled delay forces the older read to resolve after a newer file.
 // The latest selection must own the message, preview and destination.
 await b.p.evaluate(()=>{
  const original=File.prototype.text;const gates={};window.__qaBackupReadGates=gates;window.__qaRestoreFileText=()=>{File.prototype.text=original;};
  File.prototype.text=function(){
   if(!this.name.startsWith('slow-qa-'))return original.call(this);
   const file=this;
   return new Promise((resolve,reject)=>{const gate={finished:false,release:()=>{original.call(file).then(raw=>{resolve(raw);setTimeout(()=>{gate.finished=true;},0);},err=>{reject(err);setTimeout(()=>{gate.finished=true;},0);});}};gates[file.name]=gate;});
  };
 });
 async function waitReading(name){await b.p.waitForFunction(name=>Boolean(window.__qaBackupReadGates?.[name]),name);await feedback.filter({hasText:/Reading backup\. Nothing has been written\./}).waitFor();assert.equal(await restore.count(),0);assert.equal(await b.id('confirm-dynasty-restore-btn').count(),0);}
 async function releaseRead(name){await b.p.evaluate(name=>window.__qaBackupReadGates[name].release(),name);await b.p.waitForFunction(name=>window.__qaBackupReadGates[name].finished,name);await b.p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));}
 const protectedBeforeRace=await b.read('slot_1');
 await put(envelope,'slow-qa-valid.json');await waitReading('slow-qa-valid.json');
 await put(invalid,'newer-invalid.json');await waitRejected();
 await releaseRead('slow-qa-valid.json');await waitRejected();
 assert.deepEqual(await b.read('slot_1'),protectedBeforeRace);assert.equal(await b.read('slot_2'),null);assert.equal(await b.read('slot_3'),null);
 // Conversely a delayed invalid file cannot clear a newer valid preview.
 await put(invalid,'slow-qa-invalid.json');await waitReading('slow-qa-invalid.json');
 await put(envelope,'newer-valid.json');await restore.waitFor();await b.id('restore-target-slot_3').tap();
 await feedback.filter({hasText:/Validated Single Character Save/}).waitFor();
 await releaseRead('slow-qa-invalid.json');assert.match(await feedback.innerText(),/Validated Single Character Save/);
 assert.equal(await b.id('restore-target-slot_3').getAttribute('aria-pressed'),'true');assert.match(await restore.innerText(),/Protected QA Citizen/);
 assert.deepEqual(await b.read('slot_1'),protectedBeforeRace);assert.equal(await b.read('slot_2'),null);assert.equal(await b.read('slot_3'),null);
 await sizes(b,restore,restore.locator('button:visible'));
 await b.p.evaluate(()=>{window.__qaRestoreFileText();delete window.__qaBackupReadGates;delete window.__qaRestoreFileText;});
 await b.id('confirm-dynasty-restore-btn').tap();
 await b.p.waitForFunction(({key,owner})=>JSON.parse(localStorage.getItem(key)||'{}').slot_3?.state?.id===owner,{key,owner:before.id});const imported=await b.read('slot_3');
 assert.equal(imported.credits,-321);assert.equal(imported.sandboxRules.difficulty,'hard');assert.deepEqual(imported.timeline??null,envelope.state.timeline??null);assert.equal(imported.eraId,before.eraId);assert.equal(imported.currentYear,before.currentYear);assert.equal((await b.read('slot_1')).id,before.id);
 // A portable copy can share the exact character ID. A title card is
 // bound to the displayed slot as well as the owner; another tab changing the
 // active picker must not silently launch the same owner's different slot.
 await b.title();const displayedCopy=await b.read('slot_3');assert.equal(displayedCopy.id,before.id);
 const switcher=await page(ctx);await switcher.openSaves();await switcher.id('save-select-slot_1').tap();
 await b.id('title-continue-btn').tap();await b.id('save-card-slot_1').waitFor();
 assert.equal(await b.id('life-story').count(),0);assert.match(await b.p.getByText('The displayed save or active slot changed. Choose the current life from Saves.',{exact:true}).innerText(),/active slot changed/);
 assert.deepEqual(await b.read('slot_3'),displayedCopy);assert.equal((await b.read('slot_1')).id,before.id);
 await b.p.getByRole('button',{name:'Close save slots'}).tap();await switcher.p.close();
 await b.title();await b.id('open-scenarios-btn').tap();await b.id('replay-templates-section').waitFor();
 assert.equal(await b.id('replay-templates-section').locator('[data-testid^="replay-template-card-"]').count(),6);
 await b.id('replay-template-card-worker').tap();await b.id('replay-seed-input').fill('24680');await b.id('replay-difficulty-select').selectOption('hard');
 await b.id('replay-start-preview').waitFor();const shownCash=Number((await b.id('replay-preview-credits').innerText()).replace(/[^\d-]/g,''));assert.match(await b.id('replay-start-preview').innerText(),/Hard/);await b.id('replay-launch-btn').tap();await b.id('launch-slot-dialog').waitFor();await b.choose('slot_4');await b.confirm();await b.durable('slot_4',null);
 const replay=await b.read('slot_4');assert.notEqual(replay.id,before.id);assert.equal(replay.replay?.templateId,'worker');assert.equal(String(replay.replay?.seed),'24680');assert.equal(replay.sandboxRules?.difficulty,'hard');assert.equal(replay.credits,shownCash);assert.ok(replay.currentJobId,'worker starts in a real entry-level technical appointment');assert.ok(replay.careerHistory.some(x=>x.jobId===replay.currentJobId));assert.notEqual(replay.id,imported.id);assert.equal((await b.read('slot_1')).id,before.id);
 // Portable replay metadata is not re-created or converted to ordinary life.
 await b.title();await b.openSaves();await b.id('save-select-slot_4').tap();
 const replayDownload=b.p.waitForEvent('download');await b.id('export-active-slot-btn').tap();const replayFile=JSON.parse((await readFile(await (await replayDownload).path())).toString());
 assert.equal(replayFile.state.replay.seed,24680);assert.equal(replayFile.state.replay.templateId,'worker');
 await put(replayFile);await restore.waitFor();await b.id('restore-target-slot_5').tap();
 assert.match(await restore.innerText(),/Seed 24680/i);assert.match(await restore.innerText(),/hard/i);
 await b.id('confirm-dynasty-restore-btn').tap();await b.p.waitForFunction(({key,owner})=>JSON.parse(localStorage.getItem(key)||'{}').slot_5?.state?.id===owner,{key,owner:replay.id});
 const replayImported=await b.read('slot_5');assert.deepEqual(replayImported.replay,replayFile.state.replay);assert.equal(replayImported.credits,replay.credits);assert.equal(replayImported.sandboxRules.difficulty,'hard');
 // A whole-dynasty preview must list existing collisions and reject a
 // confirmation after an actual other-tab deletion, rather than revive it.
 await b.title();await b.openSaves();
 const archiveDownload=b.p.waitForEvent('download');await b.id('export-full-dynasty-btn').tap();const archive=JSON.parse((await readFile(await (await archiveDownload).path())).toString());
 await put(archive);await restore.waitFor();assert.ok(await b.id('confirm-dynasty-restore-btn').isDisabled());assert.match(await restore.innerText(),/Replace Protected QA Citizen/);
 const other=await page(ctx);await other.openSaves();await other.id('save-delete-slot_3').tap();await other.id('save-delete-confirm').tap();await other.p.waitForFunction(key=>!JSON.parse(localStorage.getItem(key)||'{}').slot_3?.state,key);
 await b.id('restore-overwrite-ack').check();await b.id('confirm-dynasty-restore-btn').tap();
 await b.p.waitForFunction(()=>/changed|conflict|stale|review/i.test(document.querySelector('[data-testid="dynasty-backup-feedback"]')?.textContent??''));
 assert.equal(await b.read('slot_3'),null);assert.equal((await b.read('slot_1')).id,before.id);
 await b.id('cancel-dynasty-restore-btn').tap();
 await ctx.close();
 const failedContext=await context({blockWrites:true}),failed=await page(failedContext);
 const durableBefore=await failed.read('slot_1');await failed.quick();await failed.choose('slot_2');await failed.confirm();await failed.id('launch-save-error').waitFor();
 assert.equal(await failed.read('slot_2'),null);assert.deepEqual(await failed.read('slot_1'),durableBefore);assert.equal(await failed.id('life-story').count(),0);
 await failedContext.close();assert.deepEqual(errors,[]);
 console.log('10.9: actual natural birth, protected slots, stale cross-tab launch/delete, exact portable import/export, future schema refusal, isolated seeded replay, quota failure and three viewport sizes passed.');
}finally{await browser?.close();await new Promise(resolve=>server.httpServer.close(resolve));}
