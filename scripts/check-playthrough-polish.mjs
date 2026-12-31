// Fresh and disposable lives; never reads or modifies a player's saves.
import assert from 'node:assert/strict';
import {readFile,mkdir} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {preview} from 'vite';
const {chromium}=createRequire(process.env.BROWSER_DEPS||import.meta.url)('playwright-core');
const artifactDir = process.env.GC_BROWSER_ARTIFACT_DIR || 'ui-checks';
const server=await preview({preview:{host:'127.0.0.1',port:4206,strictPort:true}});
const errors=[];
let browser;
await mkdir(artifactDir,{recursive:true});
const read=p=>p.evaluate(()=>JSON.parse(localStorage.getItem('sw_life_sim_save_slots_v2')).slot_1.state);
const id=(p,name)=>p.getByTestId(name);
async function newPage(state,seed=9551024) {
 const p=await browser.newPage({viewport:{width:360,height:576},hasTouch:true,reducedMotion:'reduce'});
 p.setDefaultTimeout(15000);p.on('pageerror',e=>errors.push(e.message));
 await p.addInitScript(({state,seed})=>{
   let a=seed;Math.random=()=>{a=(1664525*a+1013904223)>>>0;return a/4294967296};
   if(state&&!localStorage.getItem('sw_life_sim_save_slots_v2'))localStorage.setItem('sw_life_sim_save_slots_v2',JSON.stringify({slot_1:{slotId:'slot_1',updatedAt:new Date().toISOString(),state}}));
 },{state,seed});
 await p.goto('http://127.0.0.1:4206/');
 await id(p,state?'title-continue-btn':'title-adult-start-btn').click();if(!state)await id(p,'launch-confirm-btn').click();
 return p;
}
async function jobs(p) {
 await id(p,'mobile-tab-path').click();
 await id(p,'path-subtab-jobs').click();
 const registry=id(p,'career-registry-section');await registry.waitFor();
 if(await registry.getAttribute('data-collapsed')==='true')await registry.locator('button').first().click();
 await id(p,'job-results-summary').waitFor();
}
const advance=async p=>{
 const before=await read(p);await id(p,'mobile-ageup-btn').click();
 await p.waitForFunction(age=>JSON.parse(localStorage.getItem('sw_life_sim_save_slots_v2')).slot_1.state.age>age,before.age);
 return read(p);
};
try {
 browser=await chromium.launch({...(process.env.CHROME_BIN?{executablePath:process.env.CHROME_BIN,args:['--no-sandbox','--disable-dev-shm-usage']}:{channel:'chrome'}),headless:true});
 const p=await newPage(undefined);await jobs(p);
 assert.equal(await id(p,'job-scope-available').getAttribute('aria-pressed'),'true');
 let summary=await id(p,'job-results-summary').innerText();
 const counts=summary.match(/(\d+) of (\d+) roles/);assert.ok(counts&&Number(counts[1])<Number(counts[2]),summary);
 assert.ok(await p.locator('[data-testid^="job-card-"]').count()>0);
 for(const card of await p.locator('[data-testid^="job-card-"]').all())assert.match(await card.locator(':scope > summary').innerText(),/Eligible/);
 await id(p,'job-scope-all').click();assert.equal(await id(p,'job-scope-all').getAttribute('aria-pressed'),'true');
 assert.match(await id(p,'job-results-summary').innerText(),/Including future careers/);
 const search=p.getByRole('searchbox',{name:'Search career registry'});
 await search.fill('nonexistent-career-zzzx');await id(p,'job-board-empty').waitFor();
 await p.getByRole('button',{name:'Clear career search'}).click();assert.equal(await search.inputValue(),'');
 assert.equal(await p.locator('[data-testid^="job-era-"]').count(),0);
 await id(p,'job-category-select').selectOption('military_combat');
 await id(p,'job-tier-select').selectOption('entry');
 const faction=await id(p,'job-faction-select').locator('option').nth(1).getAttribute('value');
 await id(p,'job-faction-select').selectOption(faction);
 for(const [width,height] of [[320,512],[720,960],[960,720],[1440,900]]){
   await p.setViewportSize({width,height});
   assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
   assert.equal(await id(p,'job-category-select').inputValue(),'military_combat');
   assert.equal(await id(p,'job-tier-select').inputValue(),'entry');
   assert.equal(await id(p,'job-faction-select').inputValue(),faction);
   for(const key of ['job-category-select','job-faction-select','job-tier-select'])assert.ok((await id(p,key).boundingBox()).height>=44);
 }
 await p.setViewportSize({width:360,height:576});
 await p.getByRole('button',{name:'Clear filters',exact:true}).click();
 assert.equal(await id(p,'job-category-select').inputValue(),'all');
 assert.equal(await id(p,'job-faction-select').inputValue(),'all');
 assert.equal(await id(p,'job-tier-select').inputValue(),'all');
 assert.equal(await id(p,'job-scope-available').getAttribute('aria-pressed'),'true');
 assert.match(await id(p,'job-results-summary').innerText(),/Eligible to apply now/);
 // Verify the exact Company HQ context through a quiet year and all device postures.
 await id(p,'path-subtab-company').click();await id(p,'business-company-hq').waitFor();
 let next;
 for(let i=0;i<5;i++){
   // First year uses the seeded real life; select a reproducibly quiet random stream thereafter.
   if(i>0)await p.evaluate(()=>{Math.random=()=>0.99});
   next=await advance(p);
   assert.ok(next.alive);
   if(next.pendingTransitionId||next.pendingEventId||next.pendingCareerMilestoneId||next.electionState?.pendingResolution){
     assert.equal(await id(p,'current-section').getByRole('heading',{name:'My Life',exact:true}).count(),1);
     const modal=id(p,'event-modal');if(next.pendingEventId){await modal.locator('button[data-testid^="event-choice-"]:enabled').first().click();}
     else throw new Error('Fresh adult fixture interrupted by unexpected non-event choice');
     await modal.waitFor({state:'hidden'});
     await p.waitForFunction(()=>JSON.parse(localStorage.getItem('sw_life_sim_save_slots_v2')).slot_1.state.pendingEventId===null);
     if ((await read(p)).pendingPromotionOffer) {
       const offer=id(p,'promotion-offer-modal');await offer.waitFor();
       await id(p,'promotion-offer-dismiss-btn').click();await offer.waitFor({state:'hidden'});
       await p.waitForFunction(()=>JSON.parse(localStorage.getItem('sw_life_sim_save_slots_v2')).slot_1.state.pendingPromotionOffer===null);
       const snoozed=await read(p);assert.equal(snoozed.pendingPromotionOffer,null);
       assert.equal(snoozed.deferredPromotionOffer.untilAge,snoozed.age+3);
     }
     await jobs(p);await id(p,'path-subtab-company').click();
   }else {
     if(next.pendingPromotionOffer){
       const offer=id(p,'promotion-offer-modal');await offer.waitFor();await id(p,'promotion-offer-dismiss-btn').click();await offer.waitFor({state:'hidden'});
     }
     break;
   }
 }
 assert.ok(!next.pendingEventId&&!next.pendingTransitionId&&!next.pendingCareerMilestoneId&&!next.electionState?.pendingResolution,'Expected a quiet fresh year');
 for(const [width,height] of [[360,576],[720,960],[960,720]]){
   await p.setViewportSize({width,height});
   await id(p,'business-company-hq').waitFor();
   assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
 }
 await p.screenshot({path:artifactDir+'/polish-quiet-year-company.png'});
 await id(p,'open-system-menu-btn').click();const toggle=id(p,'menu-ageup-return-toggle');
 await toggle.waitFor();assert.equal(await toggle.getAttribute('aria-pressed'),'false');await toggle.click();
 assert.equal(await toggle.getAttribute('aria-pressed'),'true');
 assert.equal(await p.evaluate(()=>JSON.parse(localStorage.getItem('gc_nav_prefs_v2')).returnToLifeAfterAgeUp),true);
 await p.getByRole('button',{name:'Close menu'}).click();
 await advance(p);await id(p,'current-section').getByRole('heading',{name:'My Life',exact:true}).waitFor();
 await p.close();

 const fixture=JSON.parse(await readFile('scripts/fixtures/fleet.json','utf8'));
 const base={...fixture,age:25,eraId:'age_of_rebellion',currentYear:1,name:'Polish QA',
  currentJobId:null,alive:true,prison:null,activeInjury:null,pendingTransitionId:null,pendingCareerMilestoneId:null,pendingPromotionOffer:null,
  pendingEventId:null,pendingProceduralEvent:null,credits:10000,stats:{...fixture.stats,intellect:15,health:95}};
 const event={id:'polish_event',title:'A difficult examination',category:'personal',prompt:'Your teacher offers one final challenge.',weight:1,minAge:0,maxAge:100,choices:[
  {id:'exam',label:'Attempt the difficult examination',stat_check:{stat:'intellect',threshold:80},success_outcome:{text:'You passed.',stat_changes:{},credits_delta:40,reputation_delta:{},death_chance:0},failure_outcome:{text:'You learned.',stat_changes:{},credits_delta:0,reputation_delta:{},death_chance:0}},
  {id:'decline',label:'Decline the exam',success_outcome:{text:'You declined.',stat_changes:{},credits_delta:0,reputation_delta:{},death_chance:0}}]};
 const q=await newPage({...base,pendingEventId:event.id,pendingProceduralEvent:event});
 const modal=id(q,'event-modal');await modal.waitFor();
 const choice=id(q,'event-choice-exam');await choice.waitFor();
 assert.match(await choice.innerText(),/Odds.*Fail-Forward/);
 assert.equal(await choice.locator('[role="button"],button,a').count(),0);
 const help=id(q,'concept-token-fail_forward');await help.click();
 const sheet=id(q,'holocron-concept-sheet');await sheet.waitFor();
 await q.keyboard.press('1');await q.keyboard.press('2');assert.equal((await read(q)).pendingEventId,event.id);
 await q.keyboard.press('Escape');await sheet.waitFor({state:'hidden'});
 await q.keyboard.press('/');assert.equal(await id(q,'tactical-command-sheet').count(),0);
 await choice.click();await q.waitForFunction(()=>JSON.parse(localStorage.getItem('sw_life_sim_save_slots_v2')).slot_1.state.pendingEventId===null);
 await q.close();
 const child=await newPage({...base,age:2});
 await id(child,'life-scene').waitFor();await child.keyboard.press('3');
 assert.equal(await id(child,'current-section').getByRole('heading',{name:'My Life',exact:true}).count(),1);
 await child.close();
 assert.deepEqual(errors,[]);
 console.log('Playthrough polish: available jobs by default, current-era roles and direct career filters, filter reset, quiet year preserves HQ, preference restores My Life, event help and keyboard stay isolated, child cannot shortcut to locked tab.');
} finally {await browser?.close();await new Promise(resolve=>server.httpServer.close(resolve));}
