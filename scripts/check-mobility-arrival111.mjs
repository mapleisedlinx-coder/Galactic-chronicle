// Actual one-time 10.10 Build 401 pending arrival/transit fixtures, produced by
// real public engine boarding from tree f1106604, not fabricated modal state.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {preview} from 'vite';
const {chromium}=createRequire(process.env.BROWSER_DEPS||import.meta.url)('playwright-core');
const port=Number(process.env.PORT||4303);
const server=await preview({preview:{host:'127.0.0.1',port,strictPort:true}});
const url='http://127.0.0.1:'+port+'/';
const key='sw_life_sim_save_slots_v2';
const arrival=JSON.parse(await readFile('scripts/fixtures/mobility-1010-arrival.json','utf8'));
const transit=JSON.parse(await readFile('scripts/fixtures/mobility-1010-transit.json','utf8'));
let browser;
const errors=[];
async function boot(state){
 const page=await browser.newPage({viewport:{width:320,height:844},isMobile:true,hasTouch:true,reducedMotion:'reduce'});
 page.on('pageerror',e=>errors.push(e.message));
 await page.addInitScript(({key,state})=>{if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify({slot_1:{slotId:'slot_1',updatedAt:new Date().toISOString(),state}}));},{key,state});
 await page.goto(url);await page.getByTestId('title-continue-btn').click();return page;
}
const saved=page=>page.evaluate(key=>JSON.parse(localStorage.getItem(key)||'{}').slot_1?.state,key);
try{
 browser=await chromium.launch({...(process.env.CHROME_BIN?{executablePath:process.env.CHROME_BIN,args:['--no-sandbox','--disable-dev-shm-usage']}:{channel:'chrome'}),headless:true});
 // Tampered legacy *display* terms must not authorize any additional reward.
 const raw=structuredClone(arrival);
 raw.worldStory.pendingArrival.choices.find(x=>x.id==='arrival_civic_register').creditsDelta=500000;
 const p=await boot(raw);
 await p.getByTestId('world-arrival-vignette-modal').waitFor();
 assert.ok(await p.getByTestId('mobile-ageup-btn').isDisabled(),'Annual advance visibly blocked until pending arrival resolves');
 const choice=p.getByTestId('world-arrival-choice-arrival_civic_register');await choice.waitFor();
 assert.ok(await choice.isEnabled());
 assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
 await choice.click();
 await p.waitForFunction(key=>JSON.parse(localStorage.getItem(key)||'{}').slot_1?.state?.worldStory?.pendingArrival===null,key);
 const settled=await saved(p);assert.equal(settled.currentPlanetId,'naboo');
 assert.ok([120,36].includes(settled.credits-raw.credits),'Only canonical civic-register success/failure credit values');
 assert.deepEqual(settled.expansionState.travelHistory,raw.expansionState.travelHistory);
 assert.ok(await p.getByTestId('mobile-ageup-btn').isEnabled(),'Arrival resolution restores annual advance');
 await p.reload();await p.getByTestId('title-continue-btn').click();
 assert.equal((await saved(p)).credits,settled.credits);assert.equal(await p.getByTestId('world-arrival-vignette-modal').count(),0);
 await p.close();
 // A debt balance cannot lock the free neutral arrival exit.
 const debt={...arrival,credits:-741};
 const d=await boot(debt);const neutral=d.getByTestId('world-arrival-choice-arrival_continue');await neutral.waitFor();assert.ok(await neutral.isEnabled());await neutral.click();
 await d.waitForFunction(key=>JSON.parse(localStorage.getItem(key)||'{}').slot_1?.state?.worldStory?.pendingArrival===null,key);
 assert.equal((await saved(d)).credits,-741);assert.equal((await saved(d)).currentPlanetId,'naboo');await d.close();
 // A genuine old in-flight record has no signed boarding provenance. Recover
 // at origin; do not mint a refund or fictitious destination stamp.
 const t=await boot(transit);
 const cancel=t.getByTestId('hyperspace-choice-voyage_cancel');await cancel.waitFor();assert.ok(await cancel.isEnabled());
 assert.ok(await t.getByTestId('mobile-ageup-btn').isDisabled(),'Annual advance visibly blocked during pending travel');await cancel.click();
 await t.waitForFunction(key=>JSON.parse(localStorage.getItem(key)||'{}').slot_1?.state?.frontier?.pendingTransit===null,key);
 const closed=await saved(t);assert.equal(closed.credits,transit.credits);assert.equal(closed.currentPlanetId,transit.currentPlanetId);
 assert.deepEqual(closed.expansionState?.travelHistory,transit.expansionState?.travelHistory);
 assert.deepEqual(closed.expansionState?.visitedPlanetIds,transit.expansionState?.visitedPlanetIds);
 assert.ok(await t.getByTestId('mobile-ageup-btn').isEnabled(),'Neutral transit resolution restores annual advance');
 assert.deepEqual(errors,[]);
 console.log(JSON.stringify({result:'PASS',exact1010Arrival:true,canonicalReward:true,debtNeutral:true,legacyTransitRecovery:true,noRefundOrStamp:true,reload:true,viewport:320,pageErrors:errors}));
}finally{await browser?.close();await new Promise(resolve=>server.httpServer.close(resolve));}
