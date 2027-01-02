// 12.0 production PWA: actual service worker, exact installed archive, cold
// offline unvisited-era save/transition/Force path and honest interrupted storage.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import {createRequire} from 'node:module';
import {preview} from 'vite';
const {chromium}=createRequire(process.env.BROWSER_DEPS||import.meta.url)('playwright-core');
const port=Number(process.env.PORT||4381),origin='http://127.0.0.1:'+port,key='sw_life_sim_save_slots_v2';
const fixture=JSON.parse(await readFile('scripts/fixtures/fleet.json','utf8'));
const initial={...fixture,activeInjury:null,stats:{...fixture.stats,health:90},actionsRemaining:3,pendingEventId:null,pendingTransitionId:null,pendingPromotionOffer:null,pendingCareerMilestoneId:null,pendingProceduralEvent:null};
const historical=JSON.parse(execFileSync(process.execPath,['--import','tsx','--input-type=module','-e',`
import assert from 'node:assert/strict';
import {buildCatalogForEra,jobsForEra,TRANSITIONS} from './src/engine/testCatalog.ts';
import {createCharacter,ageUpYear,getTransitionOutcomeForCharacter} from './src/engine/engine.ts';
const tr=TRANSITIONS.find(t=>t.id==='trans_36_aby_exegol');
const c=buildCatalogForEra(tr.from_era,jobsForEra(tr.to_era));
const raw=createCharacter(c,{name:'Offline historical witness',eraId:tr.from_era,speciesId:'human',factionId:'independent_civilian',homeworld:'Pasaana',startingAge:30,forceSensitive:true,sandboxRules:{difficulty:'standard',instability:0}},()=>.5);
const s={...raw,age:29,currentYear:tr.trigger_year-1,credits:900,actionsRemaining:5,forceLevel:30,forceSensitive:true,stats:{health:95,morale:80,intellect:70,charisma:70,combat:70},currentJobId:null,careerHistory:[],pendingEventId:null,pendingProceduralEvent:null,pendingTransitionId:null,pendingTurningPoint:null,pendingCareerMilestoneId:null,pendingPromotionOffer:null};
const aged=ageUpYear(s,c,()=>.99);assert.equal(aged.pendingTransitionId,tr.id);
const choice=getTransitionOutcomeForCharacter(tr,aged,c).choices.find(x=>x.new_faction_id==='independent_civilian'&&!x.isTimelineDivergence&&!x.isFactionPreservation);assert.ok(choice);
console.log(JSON.stringify({aged,choice:choice.id}));
`],{encoding:'utf8',maxBuffer:12*1024*1024}));
const server=await preview({preview:{host:'127.0.0.1',port,strictPort:true}});let browser;
const errors=[];
try{
 browser=await chromium.launch({headless:true,...(process.env.CHROME_BIN?{executablePath:process.env.CHROME_BIN}:{channel:'chrome'}),args:['--no-sandbox','--disable-dev-shm-usage']});
 const context=await browser.newContext({viewport:{width:390,height:844},hasTouch:true,reducedMotion:'reduce',serviceWorkers:'allow'});
 await context.addInitScript(({key,initial,historical})=>{Math.random=()=>.99;if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify({slot_1:{slotId:'slot_1',updatedAt:new Date().toISOString(),state:initial},slot_2:{slotId:'slot_2',updatedAt:new Date().toISOString(),state:historical}}));},{key,initial,historical:historical.aged});
 const slot=(p,id)=>p.evaluate(({key,id})=>JSON.parse(localStorage.getItem(key))[id].state,{key,id});
 const requests=[];context.on('request',r=>{if(r.url().startsWith(origin))requests.push(r.url());});
 async function open(){const p=await context.newPage();p.setDefaultTimeout(30000);p.on('pageerror',e=>errors.push(e.message));await p.goto(origin,{waitUntil:'domcontentloaded',timeout:60000});await p.getByTestId('title-screen').waitFor();return p;}
 const id=(p,n)=>p.getByTestId(n);
 const tap=async(p,n)=>{const target=typeof n==='string'?id(p,n):n;await target.waitFor({state:'visible'});await target.scrollIntoViewIfNeeded();await target.tap();};
 const settings=async p=>{await tap(p,'open-system-menu-btn');const panel=id(p,'menu-section-graphics');await panel.waitFor();if(await panel.getAttribute('data-collapsed')==='true')await tap(p,panel.locator('button').first());await id(p,'offline-pack-status').waitFor();};
 const phase=async(p,expected)=>{await p.waitForFunction(exp=>document.querySelector('[data-testid="offline-pack-status"]')?.getAttribute('data-phase')===exp,expected);};
 const settled=async p=>await p.waitForFunction(()=>!['checking','downloading'].includes(document.querySelector('[data-testid="offline-pack-status"]')?.getAttribute('data-phase')??'checking'));
 const cacheInventory=async p=>p.evaluate(async()=>{const names=(await caches.keys()).filter(x=>x.startsWith('galactic-chronicle-installed-'));return await Promise.all(names.map(async name=>({name,urls:(await (await caches.open(name)).keys()).map(x=>x.url)})));});
 const first=await open();
 // Registration is real, not an intercepted request or a mock service worker.
 await first.evaluate(()=>navigator.serviceWorker.ready);await first.waitForFunction(()=>!!navigator.serviceWorker.controller,null,{timeout:60000});
 await tap(first,'title-continue-btn');await id(first,'life-scene').waitFor();
 assert.equal((await slot(first,'slot_1')).id,initial.id);
 await settings(first);await settled(first);
 assert.notEqual(await id(first,'offline-pack-status').getAttribute('data-phase'),'ready');
 const beforeInstallRequests=[...requests];assert.ok(!beforeInstallRequests.some(u=>new URL(u).pathname.endsWith('/jobs_new_jedi_order.json')),'Target era was not visited before installing');
 await tap(first,'download-all-eras-offline-btn');await phase(first,'ready');await first.waitForFunction(()=>document.querySelector('[data-testid="offline-pack-status"]')?.getAttribute('data-play-ready')==='true');
 assert.match(await id(first,'offline-pack-status').innerText(),/Verified 51\/51 installed assets across 15 eras/);
 const inventory=await cacheInventory(first);
 const installed=inventory.find(c=>c.urls.some(u=>u.includes('__gc-offline-pack-status.json')));
 assert.ok(installed,'Verified marker must exist in a real installed CacheStorage entry');
 assert.equal(installed.urls.filter(u=>!u.includes('__gc-offline-pack-status.json')).length,51);
 for(const file of ['transitions.json','force_powers.json','planets.json','jobs_new_jedi_order.json','events_new_jedi_order.json'])assert.ok(installed.urls.some(u=>new URL(u).pathname.endsWith('/'+file)),file+' actually cached');
 // Keep an actual duplicate of the 51 verified bytes under a controlled earlier
 // source identity. Preservation is tested, not old-app compatibility.
 const older=await first.evaluate(async name=>{
  const current=await caches.open(name),oldId='a'.repeat(64),oldName='galactic-chronicle-installed-'+oldId;
  const old=await caches.open(oldName),entries=await current.keys();
  const priorUrl=url=>{const u=new URL(url);if(u.searchParams.has('gc'))u.searchParams.set('gc',oldId);return u.href;};
  for(const entry of entries){const response=await current.match(entry);if(!response)throw Error('Missing current response');
   if(entry.url.includes('__gc-offline-pack-status.json')){const marker=await response.json();marker.id=oldId;marker.entryUrls=marker.entryUrls.map(priorUrl);await old.put(priorUrl(entry.url),new Response(JSON.stringify(marker),{headers:{'Content-Type':'application/json'}}));}
   else await old.put(priorUrl(entry.url),response);
  }
  return {name:oldName,urls:(await old.keys()).map(x=>x.url).sort()};
 },installed.name);
 assert.equal(older.urls.length,52);

 // The browser is now genuinely offline; new page means no module/catalog memo survives.
 await first.close();await context.setOffline(true);
 const cold=await open();assert.ok(await cold.evaluate(()=>!!navigator.serviceWorker.controller));await tap(cold,'title-save-slots-btn');await id(cold,'save-card-slot_2').waitFor();await tap(cold,id(cold,'save-card-slot_2').getByRole('button',{name:'Load & Resume'}));
 const boundary=id(cold,'historical-boundary-status');await boundary.waitFor();
 const choice=id(cold,'transition-choice-'+historical.choice);await choice.waitFor();await cold.waitForFunction(sel=>!!document.querySelector(sel)&&!document.querySelector(sel).disabled,'[data-testid="transition-choice-'+historical.choice+'"]');
 await tap(cold,choice);
 await cold.waitForFunction(key=>JSON.parse(localStorage.getItem(key)).slot_2.state.eraId==='new_jedi_order',key);
 const transitioned=await slot(cold,'slot_2');assert.equal(transitioned.credits,historical.aged.credits);assert.equal(transitioned.actionsRemaining,historical.aged.actionsRemaining);assert.equal(transitioned.historicalCrossroads.records.length,1);assert.equal(transitioned.currentPlanetId,'pasaana');
 await tap(cold,'jedi-transition-enter-btn');
 await settings(cold);await phase(cold,'ready');await cold.waitForFunction(()=>document.querySelector('[data-testid="offline-pack-status"]')?.getAttribute('data-play-ready')==='true');assert.match(await id(cold,'offline-pack-status').innerText(),/51\/51/);await tap(cold,'menu-resume');
 await tap(cold,'mobile-command-sheet-btn');await id(cold,'command-sheet-search').fill('Force powers');await tap(cold,'quick-jump-item-jump-powers');
 const powers=id(cold,'force-powers-panel');await powers.waitFor();
 const train=powers.getByText('Force Push',{exact:true}).locator('xpath=../../..').getByRole('button',{name:'Train Power',exact:true});await train.waitFor();assert.ok(await train.isEnabled());await tap(cold,train);
 await cold.waitForFunction(key=>JSON.parse(localStorage.getItem(key)).slot_2.state.learnedForcePowerIds?.includes('fp_force_push'),key);
 const trained=await slot(cold,'slot_2');assert.equal(trained.credits,transitioned.credits);assert.equal(trained.actionsRemaining,transitioned.actionsRemaining-1);
 await cold.reload({waitUntil:'domcontentloaded'});await tap(cold,'title-continue-btn');await id(cold,'life-scene').waitFor();assert.ok((await slot(cold,'slot_2')).learnedForcePowerIds.includes('fp_force_push'));assert.equal((await slot(cold,'slot_1')).id,initial.id);
 console.log('Verified actual SW cold offline unvisited historical source and destination, actual Force power and persisted reload; both distinct saves preserved.');
 // Real cache eviction, not marker manipulation alone; verification must turn false.
 await context.setOffline(false);await settings(cold);
 const missing=installed.urls.find(u=>new URL(u).pathname.endsWith('/events_new_jedi_order.json'));assert.ok(missing);
 await cold.evaluate(async({name,url})=>{if(!(await (await caches.open(name)).delete(url)))throw Error('Missing cache entry to evict');},{name:installed.name,url:missing});
 await tap(cold,'recheck-offline-pack-btn');await settled(cold);assert.notEqual(await id(cold,'offline-pack-status').getAttribute('data-phase'),'ready');
 // Simulated quota write denial at the browser Cache API boundary (not a physical storage test).
 await cold.evaluate(()=>{window.__originalUnityPut=Cache.prototype.put;Cache.prototype.put=async()=>{throw new DOMException('QA simulated disk quota','QuotaExceededError');};});
 await tap(cold,'download-all-eras-offline-btn');await settled(cold);assert.notEqual(await id(cold,'offline-pack-status').getAttribute('data-phase'),'ready');assert.ok(await id(cold,'offline-pack-failed').isVisible());
 await cold.evaluate(()=>{Cache.prototype.put=window.__originalUnityPut;delete window.__originalUnityPut;});
 await tap(cold,'download-all-eras-offline-btn');await phase(cold,'ready');
 // Inject actual invalid bytes into the verified file. Recheck cannot trust marker.
 const current=(await cacheInventory(cold)).find(c=>c.urls.some(u=>u.includes('__gc-offline-pack-status.json')));
 const invalid=current.urls.find(u=>new URL(u).pathname.endsWith('/force_powers.json'));
 await cold.evaluate(async({name,url})=>await (await caches.open(name)).put(url,new Response('{"wrong":"shape"}',{headers:{'Content-Type':'application/json'}})),{name:current.name,url:invalid});
 await tap(cold,'recheck-offline-pack-btn');await settled(cold);assert.notEqual(await id(cold,'offline-pack-status').getAttribute('data-phase'),'ready');
 // Genuine malformed fetched data during a repair must fail validation, not
 // silently adopt the wrong payload or cached marker.
 let invalidFetches=0;const rejectInvalid=async route=>{invalidFetches++;await route.fulfill({status:200,contentType:'application/json',body:'{"wrong":"shape"}'});};
 const invalidInstall=url=>url.pathname.endsWith('/force_powers.json')&&url.searchParams.has('__gc_install');
 await context.route(invalidInstall,rejectInvalid);
 await tap(cold,'download-all-eras-offline-btn');await settled(cold);
 assert.ok(invalidFetches>0,'Real repair requested an invalid fetched payload');assert.notEqual(await id(cold,'offline-pack-status').getAttribute('data-phase'),'ready');assert.ok(await id(cold,'offline-pack-failed').isVisible());
 await context.unroute(invalidInstall,rejectInvalid);
 await tap(cold,'download-all-eras-offline-btn');await phase(cold,'ready');
 assert.equal((await slot(cold,'slot_1')).id,initial.id);assert.equal((await slot(cold,'slot_2')).credits,trained.credits);
 const retained=await cold.evaluate(async name=>(await (await caches.open(name)).keys()).map(x=>x.url).sort(),older.name);assert.deepEqual(retained,older.urls,'Actual earlier-source cache entries survive new install failures/repair');
 console.log('Actual eviction, simulated Cache quota, repair and invalid bytes never report ready or change household saves.');
 await context.close();assert.deepEqual(errors,[]);
}finally{await browser?.close();await new Promise(r=>server.httpServer.close(r));}
