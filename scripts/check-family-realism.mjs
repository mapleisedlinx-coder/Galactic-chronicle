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
  // 10.3: use the actual succession entry point, not an engine-only fixture.
  // Inject quota failure only when the heir would replace the parent slot.
  const legacy=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,reducedMotion:'reduce'});
  legacy.on('pageerror',e=>errors.push(e.message));
  legacy.setDefaultTimeout(15000);
  const parent={...seed,id:'qa-legacy-parent',age:53,credits:100000,actionsRemaining:3,
    activeInjury:null,pendingEventId:null,pendingTransitionId:null,pendingPromotionOffer:null,pendingCareerMilestoneId:null,pendingProceduralEvent:null,pendingTurningPoint:null,
    relationships:[{...kid,id:'legacy-adult',age:26},{...kid,id:'legacy-younger',age:19}],designatedHeirId:undefined,
    businessEmpire:{charterId:'qa-legacy-company',companyName:'Legacy Freight',ticker:'LFT',industryId:'logistics',foundedYear:seed.currentYear-3,peakTier:1,staffCount:1,branches:[{planetId:'naboo',planetName:'Naboo',openedYear:seed.currentYear-3,isHeadquarters:true}],isPublic:false,founderEquityPct:100,valuationMultiplier:1,sharePrice:0,peakValuation:100000,lifetimeDividends:500,history:[{year:seed.currentYear-1,age:52,tier:1,revenue:10000,dividend:500,branches:1,staff:1,valuation:100000,sharePrice:0}]}};

  await legacy.addInitScript(state=>{
    const key='sw_life_sim_save_slots_v2';
    if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify({slot_1:{slotId:'slot_1',updatedAt:new Date().toISOString(),state}}));
    const set=Storage.prototype.setItem;
    Storage.prototype.setItem=function(key,value){
      if(window.__rejectLegacyHandoff && key==='sw_life_sim_save_slots_v2'){
        const next=JSON.parse(value).slot_1?.state;
        if(next?.id!==state.id)throw new DOMException('QA injected quota failure','QuotaExceededError');
      }
      return set.call(this,key,value);
    };
  },parent);
  await legacy.goto('http://127.0.0.1:4298/');
  await legacy.getByTestId('title-continue-btn').tap();
  async function showEstate(){
    await legacy.getByTestId('mobile-tab-self').tap();
    await legacy.getByTestId('life-subtab-family').tap();
    const drawer=legacy.getByTestId('life-more-family-drawer');
    await drawer.waitFor();
    if(await drawer.getAttribute('data-collapsed')==='true')await drawer.locator('button').first().tap();
    await legacy.getByTestId('life-open-succession-preview-btn').tap();
    await legacy.getByTestId('age50-succession-preview-modal').waitFor();
  }
  const confirm=async()=>{
    await legacy.getByTestId('continue-as-heir-btn-legacy-adult').tap();
    await legacy.getByTestId('confirm-continue-heir-legacy-adult').tap();
  };
  const hall=()=>legacy.evaluate(()=>JSON.parse(localStorage.getItem('galactic_chronicle_hall_of_legends_v1')??'[]'));
  const baselineHall=await hall();
  await showEstate();
  assert.match(await legacy.getByTestId('legacy-estate-early-company-legacy-adult').innerText(),/No transfer/);
  assert.match(await legacy.getByTestId('legacy-estate-posthumous-company-legacy-adult').innerText(),/Receives Legacy Freight/);
  await legacy.evaluate(()=>{window.__rejectLegacyHandoff=true;});
  await confirm();
  // Reload verifies the durable slot rather than trusting React's local state.
  await legacy.waitForTimeout(700);
  assert.equal((await stored(legacy)).id,parent.id);
  assert.deepEqual(await hall(),baselineHall,'A failed handoff must not archive a still-playable parent');
  await legacy.reload();
  await legacy.getByTestId('title-continue-btn').tap();
  await showEstate();
  await confirm();
  await legacy.waitForFunction(id=>JSON.parse(localStorage.getItem('sw_life_sim_save_slots_v2')).slot_1.state.id!==id,parent.id);
  const successor=await stored(legacy);
  assert.equal(successor.generation,parent.generation+1);
  assert.equal(successor.currentYear,parent.currentYear);
  assert.equal(successor.businessEmpire,undefined);
  assert.equal(successor.handoffReceipt?.company.receives,false);
  assert.equal(successor.handoffReceipt?.mode,'early');
  assert.equal((await hall()).filter(entry=>entry.id==='legend_'+parent.id).length,1,'Committed succession archives the original life exactly once');
  await legacy.reload();
  assert.equal((await stored(legacy)).id,successor.id,'Committed successor must survive immediate reload');
  await legacy.close();
  console.log('Legacy handoff: failed durable write preserves original slot and Hall; retry survives reload.');
  assert.deepEqual(errors,[]);
  console.log('Family realism: adult finance agreement stored, co-parent custody moved named child, three Fold viewports readable.');
}finally{await browser?.close();await new Promise(r=>server.httpServer.close(r));}
