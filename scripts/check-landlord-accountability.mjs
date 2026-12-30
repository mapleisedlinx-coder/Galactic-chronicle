// 9.9 real property repair quote and actual settlement on all Fold widths.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { preview } from 'vite';
const {chromium}=createRequire(process.env.BROWSER_DEPS||import.meta.url)('playwright-core');
const server=await preview({preview:{host:'127.0.0.1',port:4299,strictPort:true}});
let browser;
try {
  browser=await chromium.launch({...(process.env.CHROME_BIN?{executablePath:process.env.CHROME_BIN,args:['--no-sandbox','--disable-dev-shm-usage']}:{channel:'chrome'}),headless:true});
  const base=JSON.parse(await readFile('scripts/fixtures/fleet.json','utf8'));
  const home={id:'home-qa',listingId:'moisture_homestead',name:'Moisture Homestead',planetId:base.currentPlanetId,planetName:'Local',tier:1,ownership:'owned',mode:'residence',condition:100,purchaseValue:10000,annualUpkeep:100,baseAnnualRent:500,installedFurnishings:[],acquiredYear:base.currentYear-2,tenantHappiness:90};
  const rental={...home,id:'rental-qa',listingId:'sector_sky_apartment',name:'Sector Sky Apartment',tier:2,mode:'rental',condition:35,tenantHappiness:25,purchaseValue:20000,annualUpkeep:300,baseAnnualRent:2000};
  const state={...base,age:34,credits:80000,actionsRemaining:4,activeInjury:null,prison:null,frontier:undefined,fleetCommand:undefined,pendingEventId:null,pendingTransitionId:null,pendingPromotionOffer:null,pendingCareerMilestoneId:null,pendingProceduralEvent:null,pendingTurningPoint:null,worldStory:undefined,realEstate:{properties:[home,rental],primaryPropertyId:home.id,stewardAutoCollect:false,lastHouseholdActivityYear:null,sharedDinnersHosted:0,totalRentCollected:0}};
  const errors=[],page=await browser.newPage({viewport:{width:360,height:800},hasTouch:true,reducedMotion:'reduce'});
  page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(15000);
  await page.addInitScript(s=>{if(!localStorage.getItem('sw_life_sim_save_slots_v2'))localStorage.setItem('sw_life_sim_save_slots_v2',JSON.stringify({slot_1:{slotId:'slot_1',updatedAt:new Date().toISOString(),state:s}}));},state);
  const id=n=>page.getByTestId(n),stored=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('sw_life_sim_save_slots_v2')).slot_1.state);
  async function homeView(){
    await id('mobile-command-sheet-btn').tap();
    await id('command-sheet-search').fill('Homes & real estate');
    await id('quick-jump-item-jump-homes').tap();
    await id('owned-property-sector_sky_apartment').waitFor();
  }
  await page.goto('http://127.0.0.1:4299/');await id('title-continue-btn').tap();await homeView();
  const card=id('owned-property-sector_sky_apartment'),repair=id('restore-rental-sector_sky_apartment');
  assert.match(await card.innerText(),/Vacant/);
  assert.match(await card.innerText(),/Gross Rent 0 cr\/yr/);
  for(const [width,height] of [[320,650],[360,800],[720,960],[960,720],[1280,840]]){
    await page.setViewportSize({width,height});
    assert.ok(await repair.isVisible());
    assert.ok(await repair.evaluate(e=>e.getBoundingClientRect().height>=44));
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  }
  const cost=Number((await repair.innerText()).match(/([\d,]+) cr/)[1].replaceAll(',',''));
  const before=await stored();
  await repair.tap();
  await page.waitForFunction(()=>JSON.parse(localStorage.getItem('sw_life_sim_save_slots_v2')).slot_1.state.realEstate.properties.find(p=>p.id==='rental-qa').condition>=85);
  const after=await stored();
  assert.equal(after.credits,before.credits-cost);
  assert.equal(after.actionsRemaining,before.actionsRemaining-1);
  assert.match(await card.innerText(),/Rented Out/);
  assert.doesNotMatch(await card.innerText(),/Gross Rent 0 cr\/yr/);
  assert.equal(await repair.count(),0);
  await page.setViewportSize({width:360,height:800});
  await page.reload();await id('title-continue-btn').tap();await homeView();
  assert.match(await card.innerText(),/Rented Out/);
  assert.equal(await repair.count(),0);
  assert.deepEqual(errors,[]);
  console.log('9.9 landlord accountability: vacancy, quoted repair payment, 1 AP, restored rent, reload and five viewports passed.');
}finally{await browser?.close();await new Promise(r=>server.httpServer.close(r));}
