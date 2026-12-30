// Check actual rendered free annual actions and their persisted AP/credit cost.
import assert from 'node:assert/strict';
import {readFile,mkdir} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {preview} from 'vite';
const {chromium}=createRequire(process.env.BROWSER_DEPS||import.meta.url)('playwright-core');
const artifactDir = process.env.GC_BROWSER_ARTIFACT_DIR || 'ui-checks';
const server=await preview({preview:{host:'127.0.0.1',port:4191,strictPort:true}});
let browser;
try {
 await mkdir(artifactDir,{recursive:true});
 browser=await chromium.launch({...(process.env.CHROME_BIN?{executablePath:process.env.CHROME_BIN,args:['--no-sandbox','--disable-dev-shm-usage']}:{channel:'chrome'}),headless:true});
 for(const [age,credits,width] of [[2,0,320],[30,1000,390]]){
  const s=JSON.parse(await readFile('scripts/fixtures/fleet.json','utf8'));
  Object.assign(s,{age,credits,actionsRemaining:0,stats:{...s.stats,health:50,morale:60},pendingEventId:null,pendingTransitionId:null,pendingCareerMilestoneId:null,pendingPromotionOffer:null,prison:null,momentum:undefined,annualApLedger:undefined,fleetCommand:undefined,worldStory:undefined,frontier:undefined});
  const page=await browser.newPage({viewport:{width,height:800},hasTouch:true,reducedMotion:'reduce'});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(15000);
  await page.addInitScript(state=>{const k='sw_life_sim_save_slots_v2';if(!localStorage.getItem(k))localStorage.setItem(k,JSON.stringify({slot_1:{slotId:'slot_1',updatedAt:new Date().toISOString(),state}}));},s);
  await page.goto('http://127.0.0.1:4191/');await page.getByTestId('title-continue-btn').tap();
  const med=page.getByTestId('quick-act-medbay'),spin=page.getByTestId('holo-spin-btn');
  await med.waitFor({state:'visible'});assert.equal(await med.isEnabled(),true);assert.match(await med.innerText(),/0 AP/);
  const expected=age<16?0:60;
  assert.match(await med.innerText(),age<16?/Free/:/60 cr/);
  await med.tap();
  await page.waitForFunction(({cost,credits})=>{const t=JSON.parse(localStorage.getItem('sw_life_sim_save_slots_v2')).slot_1.state;return t.annualApLedger?.actionUsage?.['quick:medbay']===1&&t.credits===credits-cost;},{cost:expected,credits});
  const getState=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('sw_life_sim_save_slots_v2')).slot_1.state);
  const afterMed=await getState();assert.equal(afterMed.actionsRemaining,0);assert.equal(afterMed.stats.health,66);assert.equal(await med.isDisabled(),true);
  await spin.waitFor({state:'visible'});assert.equal(await spin.isEnabled(),true);assert.match(await spin.innerText(),/0 AP/);
  await spin.tap();
  await page.waitForFunction(()=>{const t=JSON.parse(localStorage.getItem('sw_life_sim_save_slots_v2')).slot_1.state;return t.momentum?.lastGambitYear===t.currentYear;});
  const afterSpin=await getState();assert.equal(afterSpin.actionsRemaining,0);if(age<18)assert.ok(afterSpin.credits>=afterMed.credits);assert.equal(await spin.isDisabled(),true);
  await page.screenshot({path:`${artifactDir}/free-actions-${age}.png`});assert.deepEqual(errors,[]);
  await page.close();
 }
 console.log('Med-Bay and Holo-Spin at 0 AP: free child check, quoted adult fee, persisted 0 AP and one-use yearly lock passed.');
}finally{await browser?.close();await new Promise(resolve=>server.httpServer.close(resolve));}
