// Generate disposable characters through the real engine rather than inventing
// modal text or outcomes. No player saves, external media or network access.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createRequire} from 'node:module';
import {preview} from 'vite';
const {chromium}=createRequire(process.env.BROWSER_DEPS||import.meta.url)('playwright-core');
const sample=JSON.parse(execFileSync(process.execPath,['--import','tsx','--input-type=module','-e',`
import {buildCatalogForEra} from './src/engine/testCatalog.ts';
import {createCharacter} from './src/engine/engine.ts';
import {classifyMilitaryCareer} from './src/engine/military/rules.ts';
import {tickAuthorityAccountability,buildAuthorityReview} from './src/engine/powerAccountability.ts';
import {evaluateDramaticPacingOnAgeUp} from './src/engine/dramaticPacing.ts';
const c=buildCatalogForEra('clone_wars');
const job=c.jobs.find(j=>j.faction==='galactic_republic'&&j.rankTier===6&&classifyMilitaryCareer(j));
const base=createCharacter(c,{name:'Confidence QA',speciesId:'human',eraId:'clone_wars',factionId:'galactic_republic',startingAge:31},()=>.5);
const s={...base,age:35,currentYear:-22,currentJobId:job.id,yearsInCurrentJob:3,alive:true,credits:100000,promotionMerit:0,factionRep:{galactic_republic:-5},galactic_heat:45,forceSensitive:false,prison:null,retirement:null,pendingEventId:null,pendingProceduralEvent:null,pendingTransitionId:null,pendingCareerMilestoneId:null,pendingPromotionOffer:null,pendingTurningPoint:null,stats:{health:90,morale:80,intellect:75,combat:65,charisma:80},actionsRemaining:5,activeInjury:null,electionState:undefined};
const warning=tickAuthorityAccountability(s,c);
const review=evaluateDramaticPacingOnAgeUp(warning,{...warning,age:36,currentYear:-21},c,()=>.99);
const lowScore={...review,galactic_heat:95,factionRep:{galactic_republic:-60},powerAccountability:{...review.powerAccountability,command_confidence:{...review.powerAccountability.command_confidence,pressure:95}}};
const loss={...lowScore,pendingTurningPoint:buildAuthorityReview('command_confidence',lowScore,c)};
console.log(JSON.stringify({warning,review,loss,cost:Math.max(250,Math.min(25000,Math.round(job.salary*.20)))}));
`],{encoding:'utf8',maxBuffer:8*1024*1024}));
const server=await preview({preview:{host:'127.0.0.1',port:4218,strictPort:true}});
let browser;
try{
 browser=await chromium.launch({...(process.env.CHROME_BIN?{executablePath:process.env.CHROME_BIN,args:['--no-sandbox','--disable-dev-shm-usage']}:{channel:'chrome'}),headless:true});
 const errors=[];
 async function open(state){
  const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,reducedMotion:'reduce'});
  page.setDefaultTimeout(20000);page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(s=>{const key='sw_life_sim_save_slots_v2';if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify({slot_1:{slotId:'slot_1',updatedAt:new Date().toISOString(),state:s}}));},state);
  await page.goto('http://127.0.0.1:4218/');
  await page.getByTestId('title-continue-btn').click();
  return page;
 }
 const getState=p=>p.evaluate(()=>JSON.parse(localStorage.getItem('sw_life_sim_save_slots_v2')).slot_1.state);
 let page=await open(sample.warning);
 await page.getByTestId('overview-lens-daily').click();
 const status=page.getByTestId('authority-status-command_confidence');
 await status.waitFor();assert.match(await status.innerText(),/Opposition 39\/100/);
 await page.close();
 page=await open(sample.review);
 const spotlight=page.getByTestId('turning-point-spotlight');
 await spotlight.waitFor();
 assert.equal(await spotlight.getAttribute('data-turning-point-kind'),'command_confidence');
 assert.match(await spotlight.innerText(),/Opposition 78\/100/);
 const reform=page.getByTestId('turning-point-choice-authority_reform');
 // Moderate score could make reform unavailable; the fixture is chosen to
 // satisfy its threshold and exercise the real paid path.
 await reform.waitFor();assert.match(await reform.innerText(),new RegExp(sample.cost.toLocaleString()+' cr'));
 for(const [width,height] of [[320,680],[390,844],[720,960],[960,720],[1280,844]]){
  await page.setViewportSize({width,height});
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  assert.ok(await reform.isVisible());
 }
 await page.setViewportSize({width:390,height:844});
 const before=await getState(page);
 await reform.click();await spotlight.waitFor({state:'hidden'});
 await page.waitForFunction(()=>!JSON.parse(localStorage.getItem('sw_life_sim_save_slots_v2')).slot_1.state.pendingTurningPoint);
 const after=await getState(page);
 assert.equal(after.credits,before.credits-sample.cost);assert.equal(after.currentJobId,before.currentJobId);
 assert.equal(after.powerAccountability.command_confidence.pressure,33);
 assert.equal(after.actionsRemaining,before.actionsRemaining);
 await page.reload();await page.getByTestId('title-continue-btn').click();
 await page.getByTestId('overview-lens-daily').click();
 await page.getByTestId('authority-status-command_confidence').waitFor();
 assert.match(await page.getByTestId('authority-status-command_confidence').innerText(),/Opposition 33\/100/);
 await page.close();
 page=await open(sample.loss);
 await page.getByTestId('turning-point-spotlight').waitFor();
 assert.equal(await page.getByTestId('turning-point-choice-authority_reform').count(),0);
 await page.getByTestId('turning-point-choice-authority_hearing').click();
 await page.getByTestId('turning-point-spotlight').waitFor({state:'hidden'});
 await page.waitForFunction(()=>JSON.parse(localStorage.getItem('sw_life_sim_save_slots_v2')).slot_1.state.currentJobId===null);
 const lost=await getState(page);
 assert.equal(lost.credits,sample.loss.credits);assert.equal(lost.pendingTurningPoint,null);
 await page.close();assert.deepEqual(errors,[]);
 console.log('Power accountability: actual My Life status, generated confidence hearing, paid reform and forced command loss persist; five viewports, no overflow or JS error.');
}finally{await browser?.close();await new Promise(resolve=>server.httpServer.close(resolve));}
