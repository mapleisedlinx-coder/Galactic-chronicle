// Real browser check for 9.5 company venue ownership. Disposable current-schema fixture only.
import assert from 'node:assert/strict';
import { readFile, mkdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { preview } from 'vite';
const { chromium }=createRequire(process.env.BROWSER_DEPS||import.meta.url)('playwright-core');
const artifactDir = process.env.GC_BROWSER_ARTIFACT_DIR || 'ui-checks';
const server=await preview({preview:{host:'127.0.0.1',port:4199,strictPort:true}});
let browser;
await mkdir(artifactDir,{recursive:true});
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
 // 9.5.2: real operating income and direct career-specific Quick Work share the same ledger.
 const initialFounder=await read(first);
 // Explicit capital transfer preserves distinct company and household balances.
 await first.getByTestId('business-transfer-amount').fill('30000');
 await first.getByTestId('business-transfer-confirm').click();
 await first.waitForFunction(()=>JSON.parse(localStorage.getItem('sw_life_sim_save_slots_v2')).slot_1.state.businessEmpire.treasury.cash>=30000);
 const funded=await read(first);assert.equal(funded.credits,initialFounder.credits-30000);
 assert.equal(funded.businessEmpire.treasury.cash,initialFounder.businessEmpire.treasury.cash+30000);
 assert.equal(funded.actionsRemaining,initialFounder.actionsRemaining-1);
 const receipts=first.getByTestId('business-kpi-revenue');await receipts.waitFor();
 const pnl=await receipts.locator('..').innerText();
 assert.match(pnl,/Projected operating expenses \(incl. management\)/i);
 assert.match(pnl,/Your compensation|Management compensation/);
 await first.getByTestId('mobile-tab-self').click();
 const work=first.getByTestId('quick-act-work');await work.waitFor();
 assert.match(await work.innerText(),/Solo Counter/);
 await work.click();
 await first.waitForFunction(n=>JSON.parse(localStorage.getItem('sw_life_sim_save_slots_v2')).slot_1.state.actionsRemaining===n,funded.actionsRemaining-1);
 const worked=await read(first);
 assert.ok(worked.credits>funded.credits);
 assert.ok((worked.promotionMerit??0)>(initialFounder.promotionMerit??0));
 assert.doesNotMatch(worked.chronicle[0].body,/Boss impressed/);
 await work.click();
 await first.waitForFunction(n=>JSON.parse(localStorage.getItem('sw_life_sim_save_slots_v2')).slot_1.state.actionsRemaining===n,funded.actionsRemaining-2);
 const second=await read(first);
 assert.ok(second.credits-worked.credits<worked.credits-funded.credits);
 assert.ok(second.promotionMerit-worked.promotionMerit<worked.promotionMerit-(initialFounder.promotionMerit??0));
 await first.getByTestId('mobile-tab-path').click();
 await first.getByTestId('path-subtab-company').click();
 const ownedBefore=await read(first);
 const hq=await companyMarket(first);
 const buy=hq.getByTestId('buy-venue-spaceport_cantina');
 assert.ok(await buy.isEnabled());
 assert.ok(await hq.getByTestId('buy-venue-nar_shaddaa_casino').isDisabled());
 await buy.click();
 await first.waitForFunction(()=>JSON.parse(localStorage.getItem('sw_life_sim_save_slots_v2')).slot_1.state.ownedVenues.length===1);
 const purchased=await read(first);
 assert.equal(purchased.credits,ownedBefore.credits);assert.equal(purchased.businessEmpire.treasury.cash,ownedBefore.businessEmpire.treasury.cash-2975);
 assert.equal(purchased.actionsRemaining,ownedBefore.actionsRemaining);
 assert.equal(purchased.businessEmpire.peakTier,1);assert.equal(purchased.ownedVenues[0].companyOwned,true);
 assert.equal(purchased.ownedVenues[0].planetId,'coruscant');
 assert.ok(await buy.isDisabled());assert.match(await buy.innerText(),/Already owned/);
 await hq.scrollIntoViewIfNeeded();await first.screenshot({path:artifactDir+'/company-hq-venue-market.png'});
 const life=await lifeVenues(first);
 assert.ok(await life.getByTestId('buy-venue-spaceport_cantina').isDisabled());
 assert.match(await life.getByTestId('venue-owned-spaceport_cantina').innerText(),/Owned on Coruscant/);
 await life.scrollIntoViewIfNeeded();await first.screenshot({path:artifactDir+'/life-venue-market-owned.png'});
 assert.ok(await first.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));

 // Review and cancel a real career switch. Nothing changes until confirmation.
 await first.getByTestId('mobile-tab-path').click();
 await first.getByTestId('path-subtab-jobs').click();
 const registry=first.getByTestId('career-registry-section');
 if(await registry.getAttribute('data-collapsed')==='true')await registry.locator('button').first().click();
 assert.equal(await first.getByTestId('job-scope-available').getAttribute('aria-pressed'),'true');
 const card=first.locator('[data-testid^="job-card-"]:not([data-testid*="civ_business_owner"]):has(button[aria-label^="Apply for "]:enabled)').first();
 await card.waitFor();if(!await card.evaluate(el=>el.open))await card.locator(':scope > summary').click();
 const target=card.locator('button[aria-label^="Apply for "]:enabled');
 await target.waitFor();await target.click();
 const review=first.getByTestId('company-exit-review');await review.waitFor();
 const sale=Number((await review.getByTestId('business-exit-net').innerText()).replace(/[^0-9]/g,''));
 assert.ok(sale>0);assert.match(await review.innerText(),/corporate venues/);
 for(const width of [320,390,720,960]){
  await first.setViewportSize({width,height:720});
  const box=await review.boundingBox();assert.ok(box&&box.x>=0&&box.x+box.width<=width+1);
 }
 await first.setViewportSize({width:390,height:844});
 await first.screenshot({path:artifactDir+'/company-exit-review.png'});
 await review.getByTestId('cancel-company-exit').click();await review.waitFor({state:'hidden'});
 const cancelled=await read(first);assert.equal(cancelled.credits,purchased.credits);
 assert.equal(cancelled.currentJobId,purchased.currentJobId);assert.equal(cancelled.ownedVenues.length,1);
 await target.click();await review.waitFor();
 await review.getByTestId('confirm-company-exit').click();
 await first.waitForFunction(()=>{const s=JSON.parse(localStorage.getItem('sw_life_sim_save_slots_v2')).slot_1.state;return !s.businessEmpire&&s.ownedVenues.length===0});
 const exited=await read(first);assert.equal(exited.credits,purchased.credits+sale);
 assert.notEqual(exited.currentJobId,purchased.currentJobId);assert.ok(exited.chronicle.some(x=>x.title.startsWith('Sold ')));
 await first.getByTestId('path-subtab-company').click();await first.getByTestId('business-start-solo-btn').waitFor();
 const noOwned=await lifeVenues(first);assert.ok(await noOwned.getByTestId('buy-venue-spaceport_cantina').isDisabled());
 console.log('9.5.1: real career change opens transparent company sale; cancel is inert, confirm clears firm and corporate deeds and credits net proceeds once.');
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
 assert.equal(branchState.credits,tier4.credits);assert.ok(branchState.businessEmpire.treasury.cash<tier4.businessEmpire.treasury.cash);
 assert.ok(await remoteBuy.isEnabled());await remoteBuy.click();
 await remote.waitForFunction(()=>JSON.parse(localStorage.getItem('sw_life_sim_save_slots_v2')).slot_1.state.ownedVenues.length===2);
 const two=await read(remote);
 assert.equal(two.ownedVenues[1].planetId,'naboo');assert.notEqual(two.ownedVenues[0].id,two.ownedVenues[1].id);
 assert.ok(await remoteBuy.isDisabled());assert.equal(two.businessEmpire.peakTier,4);assert.equal(two.credits,branchState.credits);assert.equal(two.businessEmpire.treasury.cash,branchState.businessEmpire.treasury.cash-2975);
 for(const width of [320,390,1280]){
  await remote.setViewportSize({width,height:844});
  assert.ok(await remote.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
 }
 await remote.close();assert.deepEqual(errors,[]);
 console.log('Life/HQ: no-company locked, proper founding, Tier I purchase and repeated-deed disabled in both views. Tier IV paid branch permits distinct Naboo deed, no duplicate or career jump.');
}finally{await browser?.close();await new Promise(resolve=>server.httpServer.close(resolve));}
