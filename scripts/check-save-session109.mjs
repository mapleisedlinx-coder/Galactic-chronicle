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
  await menu(a);await menu(b);
  const before=await read(a);
  assert.equal(await a.getByTestId('current-difficulty-select').inputValue(),'standard');
  assert.equal(await b.getByTestId('current-difficulty-select').inputValue(),'standard');
  // A different tab moving the shared title selector must not redirect A's
  // next queued save into that slot.
  await b.evaluate(pointer=>localStorage.setItem(pointer,'slot_2'),pointer);
  await mode(a,'survival');
  await waitMode(a,'slot_1','survival');
  const afterA=await read(a);
  assert.deepEqual(afterA.slot_2,before.slot_2,'other slot must remain byte-for-byte equivalent');
  assert.equal(await a.evaluate(pointer=>localStorage.getItem(pointer),pointer),'slot_2','background save must not move picker');
  assert.notEqual(afterA.slot_1.revision,before.slot_1.revision);
  // B still owns the old slot-1 baseline despite shared picker changing.
  await mode(b,'hard');
  await b.getByTestId('storage-warning-banner').waitFor({state:'attached'});
  assert.match(await b.getByTestId('storage-warning-banner').textContent(),/not durably saved|storage could not confirm/i);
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
  assert.deepEqual(await read(c),initialLocal,'quota failure leaves previous local bytes unchanged');
  await mode(d,'hard');
  await d.getByTestId('storage-warning-banner').waitFor({state:'attached'});
  assert.match(await d.getByTestId('storage-warning-banner').textContent(),/not durably saved|storage could not confirm/i);
  assert.deepEqual(await dbRecord(d),dbAfterC,'stale local mirror cannot replace full IndexedDB-only save');
  assert.deepEqual(await read(d),initialLocal);
  const e=await context.newPage();e.on('pageerror',err=>errors.push(err.message));
  await e.goto(url);
  await waitMode(e,'slot_1','survival');
  await e.getByTestId('title-continue-btn').click();await menu(e);
  assert.equal(await e.getByTestId('current-difficulty-select').inputValue(),'survival','fresh launch recovers exact newer full life');
  assert.deepEqual(errors,[]);
  console.log(JSON.stringify({status:'PASS',twoTabs:true,ownerBound:true,staleRejected:true,volatileRetained:true,failedDepartureBlocked:true,otherSlotUnchanged:true,idbOnlyCommit:true,staleMirrorRejected:true,hydratedNewerIdb:true,pageErrors:errors}));
}finally{await context?.close();await browser?.close();await new Promise(resolve=>server.httpServer.close(resolve));}
