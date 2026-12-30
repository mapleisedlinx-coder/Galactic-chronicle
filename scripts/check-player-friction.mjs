import assert from 'node:assert/strict';
import {readFile,mkdir} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {preview} from 'vite';
const {chromium}=createRequire(process.env.BROWSER_DEPS||import.meta.url)('playwright-core');
await mkdir('ui-checks',{recursive:true});
const server=await preview({preview:{host:'127.0.0.1',port:4205,strictPort:true}});
let browser;
const getSave=p=>p.evaluate(()=>JSON.parse(localStorage.getItem('sw_life_sim_save_slots_v2')).slot_1.state);
try{
 browser=await chromium.launch({...(process.env.CHROME_BIN?{executablePath:process.env.CHROME_BIN,args:['--no-sandbox','--disable-dev-shm-usage']}:{channel:'chrome'}),headless:true});
 const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,reducedMotion:'reduce'});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.addInitScript(()=>{let a=9551024;Math.random=()=>{a=(1664525*a+1013904223)>>>0;return a/4294967296;};});
 await page.goto('http://127.0.0.1:4205/');await page.getByTestId('title-adult-start-btn').click();
 const hustle=page.getByTestId('quick-act-hustle');await hustle.waitFor();assert.match(await hustle.innerText(),/68% win · risk −\d+ cr, \+4 Heat, −3 morale/);
 const before=await getSave(page);const quoted=Number((await hustle.innerText()).match(/risk −(\d+) cr/)[1]);
 await hustle.click();await page.waitForFunction(n=>JSON.parse(localStorage.getItem('sw_life_sim_save_slots_v2')).slot_1.state.actionsRemaining===n,before.actionsRemaining-1);
 const acted=await getSave(page);
 assert.equal(acted.credits-before.credits,-quoted);assert.equal(acted.galactic_heat-before.galactic_heat,4);
 await hustle.scrollIntoViewIfNeeded();await page.screenshot({path:'ui-checks/player-friction-hustle.png'});await page.close();
 const fixture=JSON.parse(await readFile('scripts/fixtures/fleet.json','utf8'));
 const state={...fixture,name:'Social QA',age:25,eraId:'age_of_rebellion',currentYear:1,currentPlanetId:'naboo',homeworld:'Coruscant',
  factionId:'independent_civilian',credits:20000,currentJobId:null,alive:true,prison:null,activeInjury:null,actionsRemaining:4,maxActionsPerYear:4,
  pendingEventId:null,pendingProceduralEvent:null,pendingPromotionOffer:null,pendingCareerMilestoneId:null,pendingTransitionId:null,
  relationships:[{id:'remote',name:'Lyra',role:'Friend',species:'Human',age:25,affinity:50,alive:true,currentPlanetId:'coruscant',currentHomeworld:'Coruscant'}]};
 const remote=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,reducedMotion:'reduce'});remote.on('pageerror',e=>errors.push(e.message));
 await remote.addInitScript(s=>localStorage.setItem('sw_life_sim_save_slots_v2',JSON.stringify({slot_1:{slotId:'slot_1',updatedAt:new Date().toISOString(),state:s}})),state);
 await remote.goto('http://127.0.0.1:4205/');await remote.getByTestId('title-continue-btn').click();
 const toggle=remote.getByTestId('ties-toggle');await toggle.waitFor();if(await toggle.getAttribute('aria-expanded')==='false')await toggle.click();
 const visit=remote.getByTestId('ties-visit');await visit.waitFor();assert.match(await visit.innerText(),/Holo-call Lyra/);
 await visit.click();
 await remote.waitForFunction(()=>JSON.parse(localStorage.getItem('sw_life_sim_save_slots_v2')).slot_1.state.chronicle[0]?.title==='Holo-call with Lyra');
 const called=await getSave(remote);const contact=called.relationships.find(x=>x.id==='remote');
 assert.equal(contact.currentPlanetId,'coruscant');assert.equal(contact.closeTie,undefined);assert.equal(called.currentPlanetId,'naboo');assert.equal(called.actionsRemaining,3);
 assert.match(called.chronicle[0].body,/HoloNet.*Coruscant/);
 assert.ok(contact.affinity>50);await remote.screenshot({path:'ui-checks/player-friction-holocall.png'});await remote.close();
 const partnerPage=await browser.newPage({viewport:{width:360,height:780},hasTouch:true,reducedMotion:'reduce'});
 partnerPage.on('pageerror',e=>errors.push(e.message));
 const partnerState={...state,relationships:[{...state.relationships[0],role:'Partner',affinity:94}]};
 await partnerPage.addInitScript(s=>{if(!localStorage.getItem('sw_life_sim_save_slots_v2'))localStorage.setItem('sw_life_sim_save_slots_v2',JSON.stringify({slot_1:{slotId:'slot_1',updatedAt:new Date().toISOString(),state:s}}));},partnerState);
 await partnerPage.goto('http://127.0.0.1:4205/');await partnerPage.getByTestId('title-continue-btn').tap();
 await partnerPage.getByTestId('mobile-command-sheet-btn').tap();
 await partnerPage.getByTestId('command-sheet-search').fill('Relationships');
 await partnerPage.getByTestId('quick-jump-item-jump-people').tap();
 const call=partnerPage.getByTestId('bond-contact-remote');
 await call.waitFor();assert.match(await call.innerText(),/HoloNet Call/);
 assert.ok(await partnerPage.getByTestId('planet-date-remote').isDisabled());
 assert.ok(await partnerPage.getByTestId('open-wedding-planner-remote').isDisabled());
 assert.ok(await partnerPage.getByTestId('have-child-btn-remote').isDisabled());
 const prior=await getSave(partnerPage);await call.tap();
 await partnerPage.waitForFunction(()=>JSON.parse(localStorage.getItem('sw_life_sim_save_slots_v2')).slot_1.state.chronicle[0]?.title==='HoloNet call with Lyra');
 const next=await getSave(partnerPage);
 assert.equal(next.actionsRemaining,prior.actionsRemaining-1);assert.equal(next.relationships[0].role,'Partner');assert.ok(!next.relationships[0].married);
 assert.equal(next.relationships[0].currentPlanetId,'coruscant');
 await partnerPage.close();
 assert.deepEqual(errors,[]);
 console.log('Player friction: fresh adult sees actual hustle risk before AP, and a known offworld relationship gets honest HoloNet calls in both surfaces, no phantom date, wedding or child.');
}finally{await browser?.close();await new Promise(resolve=>server.httpServer.close(resolve));}
