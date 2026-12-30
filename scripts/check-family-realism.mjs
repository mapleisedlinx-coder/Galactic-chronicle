// 9.6 live UI regression through existing My Life → Story & Path → Life journey.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {preview} from 'vite';
const {chromium}=createRequire(process.env.BROWSER_DEPS||import.meta.url)('playwright-core');
const server=await preview({preview:{host:'127.0.0.1',port:4298,strictPort:true}});
let browser;
try {
  browser=await chromium.launch({...(process.env.CHROME_BIN?{executablePath:process.env.CHROME_BIN,args:['--no-sandbox','--disable-dev-shm-usage']}:{channel:'chrome'}),headless:true});
  const errors=[];
  const seed=JSON.parse(await readFile('scripts/fixtures/fleet.json','utf8'));
  const spouse={id:'parent-qa',name:'Co Parent',role:'Spouse',married:true,alive:true,age:30,species:'Human',affinity:90,currentPlanetId:'naboo',currentHomeworld:'Naboo'};
  const kid={id:'kid-qa',name:'Dependent Child',role:'Child',isChild:true,alive:true,age:9,species:'Human',affinity:75,coParentId:spouse.id};
  async function boot(age, divorced=false){
    const page=await browser.newPage({viewport:{width:360,height:800},hasTouch:true,reducedMotion:'reduce'});
    page.on('pageerror',e=>errors.push(e.message));
    page.setDefaultTimeout(15000);
    const state={...seed,age,credits:80000,actionsRemaining:3,activeInjury:null,pendingEventId:null,pendingTransitionId:null,pendingPromotionOffer:null,pendingCareerMilestoneId:null,pendingProceduralEvent:null,pendingTurningPoint:null,familyFinance:undefined,relationships:[divorced?{...spouse,married:false,role:'Former Spouse'}:spouse,divorced?{...kid,custody:{coParentId:spouse.id,plan:'shared',agreedYear:seed.currentYear,reviewed:false}}:kid]};
    await page.addInitScript(state=>{if(!localStorage.getItem('sw_life_sim_save_slots_v2'))localStorage.setItem('sw_life_sim_save_slots_v2',JSON.stringify({slot_1:{slotId:'slot_1',updatedAt:new Date().toISOString(),state}}));},state);
    await page.goto('http://127.0.0.1:4298/');
    await page.getByTestId('title-continue-btn').tap();
    await page.getByTestId('overview-lens-story').tap();
    return page;
  }
  const stored=page=>page.evaluate(()=>JSON.parse(localStorage.getItem('sw_life_sim_save_slots_v2')).slot_1.state);
  const married=await boot(35);
  await married.getByTestId('journey-household-finance-separate').tap();
  await married.waitForFunction(()=>JSON.parse(localStorage.getItem('sw_life_sim_save_slots_v2')).slot_1.state.familyFinance?.plan==='separate');
  assert.equal((await stored(married)).familyFinance.plan,'separate');
  await married.reload();await married.getByTestId('title-continue-btn').tap();
  assert.equal((await stored(married)).familyFinance.plan,'separate');
  await married.close();
  const divorced=await boot(35,true);
  for(const [width,height] of [[320,650],[720,960],[960,720]]) {
    await divorced.setViewportSize({width,height});
    const button=divorced.getByTestId('journey-household-custody-kid-qa-other');
    assert.ok(await button.isVisible());
    assert.ok(await button.evaluate(el=>el.getBoundingClientRect().height>=44));
    assert.ok(await divorced.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  }
  await divorced.getByTestId('journey-household-custody-kid-qa-other').tap();
  await divorced.waitForFunction(()=>JSON.parse(localStorage.getItem('sw_life_sim_save_slots_v2')).slot_1.state.relationships.find(r=>r.id==='kid-qa')?.custody?.plan==='other');
  const state=await stored(divorced);assert.equal(state.relationships.find(r=>r.id==='kid-qa').custody.plan,'other');
  assert.equal(state.relationships.find(r=>r.id==='kid-qa').currentPlanetId,'naboo');
  await divorced.close();
  assert.deepEqual(errors,[]);
  console.log('Family realism: adult finance agreement stored, co-parent custody moved named child, three Fold viewports readable.');
}finally{await browser?.close();await new Promise(r=>server.httpServer.close(r));}
