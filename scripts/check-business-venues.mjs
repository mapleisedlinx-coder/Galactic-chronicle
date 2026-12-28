// Real browser check for 9.5 company venue ownership. Disposable current-schema fixture only.
import assert from 'node:assert/strict';
import { readFile, mkdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { preview } from 'vite';
const { chromium }=createRequire(process.env.BROWSER_DEPS||import.meta.url)('playwright-core');
const server=await preview({preview:{host:'127.0.0.1',port:4199,strictPort:true}});
let browser;
await mkdir('ui-checks',{recursive:true});
try {
 browser=await chromium.launch({...(process.env.CHROME_BIN?{executablePath:process.env.CHROME_BIN,args:['--no-sandbox','--disable-dev-shm-usage']}:{channel:'chrome'}),headless:true});
 const fixture=JSON.parse(await readFile('scripts/fixtures/fleet.json','utf8'));
 const base={...fixture,name:'Venue QA',age:32,eraId:'age_of_rebellion',currentYear:1,currentPlanetId:'coruscant',
  homeworld:'Coruscant',factionId:'independent_civilian',credits:100000,currentJobId:null,businessEmpire:undefined,ownedVenues:[],
  pendingEventId:null,pendingProceduralEvent:null,pendingPromotionOffer:null,pendingCareerMilestoneId:null,pendingTransitionId:null,
  alive:true,prison:null,activeInjury:null,actionsRemaining:4,stats:{...fixture.stats,health:95,intellect:80,charisma:90}};
 const errors=[];
 const open=async state=>{
  const p=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,reducedMotion:'reduce'});
  p.setDefaultTimeout(15000);p.on('pageerror',e=>errors.push(e.message));
  await p.addInitScript(s=>{const key='sw_life_sim_save_slots_v2';if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify({slot_1:{slotId:'slot_1',updatedAt:new Date().toISOString(),state:s}}));},state);
  await p.goto('http://127.0.0.1:4199/');await p.getByTestId('title-continue-btn').click();return p;
 };
 const read=p=>p.evaluate(()=>JSON.parse(localStorage.getItem('sw_life_sim_save_slots_v2')).slot_1.state);
 async function lifeVenues(p){
  await p.getByTestId('mobile-tab-assets').click();
  const wealth=p.getByTestId('life-subtab-wealth');
  if(await wealth.isVisible())await wealth.click();
  const section=p.getByTestId('life-venues');
  await section.waitFor({state:'visible'});
  if(await section.getAttribute('data-collapsed')==='true')await section.locator('button').first().click();
  const market=section.getByTestId('venue-deed-market');await market.waitFor();return market;
 }
 async function companyMarket(p){
  const portfolio=p.getByTestId('business-owner-portfolio-hub');await portfolio.waitFor();
  if(await portfolio.getAttribute('data-collapsed')==='true')await portfolio.locator('button').first().click();
  const market=portfolio.getByTestId('venue-deed-market');await market.waitFor();return market;
 }
 const first=await open(base);
 const noFirm=await lifeVenues(first);
 assert.ok(await noFirm.getByTestId('buy-venue-spaceport_cantina').isDisabled());
 assert.match(await noFirm.innerText(),/Found the Tier 1 Solo Shop/);
 await noFirm.getByTestId('venues-open-company').click();
 const found=first.getByTestId('business-start-solo-btn');await found.waitFor();assert.ok(await found.isEnabled());await found.click();
 await first.waitForFunction(()=>!!JSON.parse(localStorage.getItem('sw_life_sim_save_slots_v2')).slot_1.state.businessEmpire);
 const ownedBefore=await read(first);
 const hq=await companyMarket(first);
 const buy=hq.getByTestId('buy-venue-spaceport_cantina');
 assert.ok(await buy.isEnabled());
 assert.ok(await hq.getByTestId('buy-venue-nar_shaddaa_casino').isDisabled());
 await buy.click();
 await first.waitForFunction(()=>JSON.parse(localStorage.getItem('sw_life_sim_save_slots_v2')).slot_1.state.ownedVenues.length===1);
 const purchased=await read(first);
 assert.equal(purchased.credits,ownedBefore.credits-2975);
 assert.equal(purchased.actionsRemaining,ownedBefore.actionsRemaining);
 assert.equal(purchased.businessEmpire.peakTier,1);assert.equal(purchased.ownedVenues[0].companyOwned,true);
 assert.equal(purchased.ownedVenues[0].planetId,'coruscant');
 assert.ok(await buy.isDisabled());assert.match(await buy.innerText(),/Already owned/);
 await hq.scrollIntoViewIfNeeded();await first.screenshot({path:'ui-checks/company-hq-venue-market.png'});
 const life=await lifeVenues(first);
 assert.ok(await life.getByTestId('buy-venue-spaceport_cantina').isDisabled());
 assert.match(await life.getByTestId('venue-owned-spaceport_cantina').innerText(),/Owned on Coruscant/);
 await life.scrollIntoViewIfNeeded();await first.screenshot({path:'ui-checks/life-venue-market-owned.png'});
 assert.ok(await first.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
 await first.close();

 // Actual Tier 4 company already owns a Coruscant deed but is visiting another world.
 const tier4={...purchased,age:40,currentPlanetId:'naboo',credits:150000,currentJobId:'gcw_civ_business_owner_t4',
   businessEmpire:{...purchased.businessEmpire,peakTier:4},pendingEventId:null,pendingCareerMilestoneId:null};
 const remote=await open(tier4);
 const remoteMarket=await lifeVenues(remote);
 const remoteBuy=remoteMarket.getByTestId('buy-venue-spaceport_cantina');
 assert.ok(await remoteBuy.isDisabled());assert.match(await remoteMarket.innerText(),/no branch on Naboo/i);
 const branch=remoteMarket.getByTestId('venue-open-local-branch');assert.ok(await branch.isEnabled());await branch.click();
 await remote.waitForFunction(()=>JSON.parse(localStorage.getItem('sw_life_sim_save_slots_v2')).slot_1.state.businessEmpire.branches.some(b=>b.planetId==='naboo'));
 const branchState=await read(remote);
 assert.ok(branchState.credits<tier4.credits);
 assert.ok(await remoteBuy.isEnabled());await remoteBuy.click();
 await remote.waitForFunction(()=>JSON.parse(localStorage.getItem('sw_life_sim_save_slots_v2')).slot_1.state.ownedVenues.length===2);
 const two=await read(remote);
 assert.equal(two.ownedVenues[1].planetId,'naboo');assert.notEqual(two.ownedVenues[0].id,two.ownedVenues[1].id);
 assert.ok(await remoteBuy.isDisabled());assert.equal(two.businessEmpire.peakTier,4);assert.equal(two.credits,branchState.credits-2975);
 for(const width of [320,390,1280]){
  await remote.setViewportSize({width,height:844});
  assert.ok(await remote.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
 }
 await remote.close();assert.deepEqual(errors,[]);
 console.log('Life/HQ: no-company locked, proper founding, Tier I purchase and repeated-deed disabled in both views. Tier IV paid branch permits distinct Naboo deed, no duplicate or career jump.');
}finally{await browser?.close();await new Promise(resolve=>server.httpServer.close(resolve));}
