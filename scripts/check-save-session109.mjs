// Actual PWA, isolated browser context. No user slots are read or modified.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { preview } from 'vite';
const { chromium } = createRequire(process.env.BROWSER_DEPS || import.meta.url)('playwright-core');
const port = Number(process.env.PORT || 4301);
const server = await preview({preview:{host:'127.0.0.1',port,strictPort:true}});
const url = 'http://127.0.0.1:'+port+'/';
const key = 'sw_life_sim_save_slots_v2', pointer = 'sw_life_sim_active_slot_v2';
const fixture = JSON.parse(await readFile('scripts/fixtures/fleet.json','utf8'));
const state = {...fixture,name:'Session QA',alive:true,age:25,eraId:'age_of_rebellion',currentYear:1,prison:null,currentJobId:null,
  currentPlanetId:'naboo',homeworld:'Naboo',factionId:'independent_civilian',sandboxRules:{difficulty:'standard'},activeScenario:null,actionsRemaining:3,maxActionsPerYear:4,
  pendingEventId:null,pendingProceduralEvent:null,pendingPromotionOffer:null,pendingCareerMilestoneId:null,pendingTransitionId:null,pendingTurningPoint:null,
  electionState:null,worldStory:null,frontier:null,fleetCommand:null,lifeLine:{manual:true}};
const read = page => page.evaluate(key=>JSON.parse(localStorage.getItem(key)||'{}'),key);
const waitMode = (page,slot,mode)=>page.waitForFunction(({key,slot,mode})=>JSON.parse(localStorage.getItem(key)||'{}')[slot]?.state?.sandboxRules?.difficulty===mode,{key,slot,mode});
async function openLife(page){
  await page.goto(url);
  await page.getByTestId('title-continue-btn').click();
  await page.getByTestId('open-system-menu-btn').waitFor();
}
async function menu(page) {
  await page.getByTestId('open-system-menu-btn').click();
  await page.getByTestId('menu-jump-difficulty').click();
  await page.getByTestId('current-difficulty-select').waitFor();
}
async function mode(page,value) {
  await page.getByTestId('current-difficulty-select').selectOption(value);
  await page.getByTestId('apply-life-difficulty').click();
}
const errors=[];
let browser, context;
try{
  browser=await chromium.launch({...(process.env.CHROME_BIN ? {executablePath:process.env.CHROME_BIN,args:['--no-sandbox','--disable-dev-shm-usage']} : {channel:'chrome'}),headless:true});
  context=await browser.newContext({viewport:{width:390,height:844},hasTouch:true,isMobile:true,reducedMotion:'reduce'});
  const a=await context.newPage(),b=await context.newPage();
  for(const p of [a,b])p.on('pageerror',e=>errors.push(e.message));
  await a.addInitScript(({key,pointer,state})=>{
    if(!localStorage.getItem(key)){
      const updatedAt=new Date().toISOString();
      localStorage.setItem(key,JSON.stringify({
        slot_1:{slotId:'slot_1',updatedAt,state},
        slot_2:{slotId:'slot_2',updatedAt,state:{...state,id:state.id+'-other',name:'Independent slot QA'}},
      }));
      localStorage.setItem(pointer,'slot_1');
    }
  },{key,pointer,state});
  await openLife(a);
  await openLife(b);
  const assertStatus=async(p,testId,phase,slot)=>{
    const badge=p.getByTestId(testId);
    await p.waitForFunction(({testId,phase,slot})=>{const e=document.querySelector('[data-testid="'+testId+'"]');return e?.getAttribute('data-state')===phase&&e?.getAttribute('data-slot')===slot;},{testId,phase,slot});
    assert.ok(await badge.isVisible(),testId+' must remain visible');
  };
  await assertStatus(a,'play-save-status','committed','slot_1');
  // Actual rendered geometry: status never takes the funds/age text width or
  // overlaps the existing Find/Menu buttons, even on the narrowest layout.
  for(const width of [320,390,1280]){
    await a.setViewportSize({width,height:844});
    const geometry=await a.evaluate(async()=>{
      await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
      const status=document.querySelector('[data-testid="play-save-status"]'),
        credits=status.previousElementSibling,age=status.parentElement.previousElementSibling.lastElementChild,
        menu=document.querySelector('[data-testid="open-system-menu-btn"]'),
        find=document.querySelector('[data-testid="mobile-command-sheet-btn"]'),
        header=status.closest('header');
      const box=e=>{const r=e.getBoundingClientRect();return {left:r.left,right:r.right,width:r.width,height:r.height,clientWidth:e.clientWidth,scrollWidth:e.scrollWidth};};
      return {status:box(status),credits:box(credits),age:box(age),menu:box(menu),find:box(find),header:box(header),width:innerWidth};
    });
    const {status,credits,age,menu:button,find,header}=geometry;
    assert.ok(status.left>=0&&status.right<=geometry.width&&status.right<=button.left,JSON.stringify(geometry));
    assert.ok(credits.clientWidth>=credits.scrollWidth&&age.clientWidth>=age.scrollWidth,JSON.stringify(geometry));
    assert.ok(button.width>=44&&button.height>=44&&header.scrollWidth<=header.clientWidth,JSON.stringify(geometry));
    if(find.width>0)assert.ok(find.height>=44&&find.width>=44&&status.right<=find.left,JSON.stringify(geometry));
  }
  await a.setViewportSize({width:390,height:844});
  await menu(a);await menu(b);
  await assertStatus(a,'menu-save-status','committed','slot_1');
  await assertStatus(b,'menu-save-status','committed','slot_1');
  const before=await read(a);
  assert.equal(await a.getByTestId('current-difficulty-select').inputValue(),'standard');
  assert.equal(await b.getByTestId('current-difficulty-select').inputValue(),'standard');
  // A different tab moving the shared title selector must not redirect A's
  // next queued save into that slot.
  await b.evaluate(pointer=>localStorage.setItem(pointer,'slot_2'),pointer);
  // Hold the actual cross-tab Web Lock, not a fake successful write. The
  // displayed life can change, but its status must say Saving until exact CAS.
  await b.evaluate(()=>{void navigator.locks.request('gc-save-slots-v2',()=>new Promise(resolve=>{window.qaSaveLockHeld=true;window.qaReleaseSaveLock=resolve;}));});
  await b.waitForFunction(()=>window.qaSaveLockHeld===true);
  await mode(a,'hard');
  await assertStatus(a,'menu-save-status','pending','slot_1');
  assert.equal((await read(a)).slot_1.state.sandboxRules.difficulty,'standard','held real lock must prevent durable change');
  await mode(a,'survival');
  await assertStatus(a,'menu-save-status','pending','slot_1');
  assert.equal((await read(a)).slot_1.state.sandboxRules.difficulty,'standard','newest action remains pending');
  await b.evaluate(()=>window.qaReleaseSaveLock());
  await waitMode(a,'slot_1','survival');
  await assertStatus(a,'menu-save-status','committed','slot_1');
  const afterA=await read(a);
  assert.deepEqual(afterA.slot_2,before.slot_2,'other slot must remain byte-for-byte equivalent');
  assert.equal(await a.evaluate(pointer=>localStorage.getItem(pointer),pointer),'slot_2','background save must not move picker');
  assert.notEqual(afterA.slot_1.revision,before.slot_1.revision);
  // B still owns the old slot-1 baseline despite shared picker changing.
  await mode(b,'hard');
  await b.getByTestId('storage-warning-banner').waitFor({state:'attached'});
  assert.match(await b.getByTestId('storage-warning-banner').textContent(),/not durably saved|storage could not confirm/i);
  await assertStatus(b,'menu-save-status','error','slot_1');
  assert.equal(await b.getByTestId('current-life-difficulty').innerText(),'Hard','volatile local choice remains available for export');
  assert.deepEqual(await read(a),afterA,'stale tab cannot overwrite either durable slot');
  await b.getByTestId('menu-jump-system').click();
  await b.getByRole('button',{name:'Return to Title Screen'}).click();
  await b.getByTestId('pause-modal').waitFor();
  assert.equal(await b.getByTestId('title-continue-btn').count(),0,'failed flush blocks departure');
  assert.deepEqual(await read(a),afterA);
  // A full IndexedDB-only commit must beat an older local mirror in another
  // tab. Inject a quota failure only in A; B must not overwrite via stale
  // localStorage even when its in-memory local token still appears current.
  await context.close();
  context=await browser.newContext({viewport:{width:390,height:844},hasTouch:true,isMobile:true,reducedMotion:'reduce'});
  const c=await context.newPage(),d=await context.newPage();
  for(const p of [c,d])p.on('pageerror',e=>errors.push(e.message));
  await c.addInitScript(({key,pointer,state})=>{
    if(!localStorage.getItem(key)){
      localStorage.setItem(key,JSON.stringify({slot_1:{slotId:'slot_1',updatedAt:new Date().toISOString(),state}}));
      localStorage.setItem(pointer,'slot_1');
    }
  },{key,pointer,state});
  await openLife(c);await openLife(d);await menu(c);await menu(d);
  const initialLocal=await read(c);
  await c.evaluate(key=>{
    const original=Storage.prototype.setItem;
    Storage.prototype.setItem=function(k,v){if(this===localStorage&&k===key)throw new DOMException('Injected quota failure','QuotaExceededError');return original.call(this,k,v);};
  },key);
  await mode(c,'survival');
  await c.getByTestId('storage-warning-banner').waitFor({state:'attached'});
  assert.match(await c.getByTestId('storage-warning-banner').textContent(),/IndexedDB|local mirror/i);
  const dbRecord=page=>page.evaluate(()=>new Promise((resolve,reject)=>{
    const open=indexedDB.open('sw_life_sim_idb_v1',1);
    open.onerror=()=>reject(open.error);
    open.onsuccess=()=>{const db=open.result,tx=db.transaction('save_slots','readonly'),req=tx.objectStore('save_slots').get('slot_1');
      req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);tx.oncomplete=()=>db.close();};
  }));
  const dbAfterC=await dbRecord(c);
  assert.equal(dbAfterC.state.sandboxRules.difficulty,'survival');
  await assertStatus(c,'menu-save-status','committed','slot_1');
  assert.deepEqual(await read(c),initialLocal,'quota failure leaves previous local bytes unchanged');
  await mode(d,'hard');
  await d.getByTestId('storage-warning-banner').waitFor({state:'attached'});
  assert.match(await d.getByTestId('storage-warning-banner').textContent(),/not durably saved|storage could not confirm/i);
  await assertStatus(d,'menu-save-status','error','slot_1');
  assert.deepEqual(await dbRecord(d),dbAfterC,'stale local mirror cannot replace full IndexedDB-only save');
  assert.deepEqual(await read(d),initialLocal);
  const e=await context.newPage();e.on('pageerror',err=>errors.push(err.message));
  await e.goto(url);
  await waitMode(e,'slot_1','survival');
  await e.getByTestId('title-continue-btn').click();await menu(e);
  assert.equal(await e.getByTestId('current-difficulty-select').inputValue(),'survival','fresh launch recovers exact newer full life');
  await assertStatus(e,'menu-save-status','committed','slot_1');
  assert.deepEqual(errors,[]);
  console.log(JSON.stringify({status:'PASS',twoTabs:true,ownerBound:true,staleRejected:true,volatileRetained:true,failedDepartureBlocked:true,otherSlotUnchanged:true,idbOnlyCommit:true,staleMirrorRejected:true,hydratedNewerIdb:true,truthfulPendingStatus:true,geometry:[320,390,1280],newestActionConfirmed:true,failedStatus:true,idbOnlyConfirmedStatus:true,pageErrors:errors}));
}finally{await context?.close();await browser?.close();await new Promise(resolve=>server.httpServer.close(resolve));}
