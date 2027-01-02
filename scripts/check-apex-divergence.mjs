// Browser contract for real, already-held apex ranks; isolated synthetic save slots only.
import {createRequire} from 'node:module';
import {mkdirSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import assert from 'node:assert/strict';
const require=createRequire(process.env.BROWSER_DEPS||import.meta.url);
const {chromium}=require('playwright-core');
import {preview} from 'vite';
const port=Number(process.env.PORT || 4289),origin='http://127.0.0.1:'+port;
const artifactDir=process.env.GC_BROWSER_ARTIFACT_DIR||'ui-checks';mkdirSync(artifactDir,{recursive:true});
const server=await preview({preview:{host:'127.0.0.1',port,strictPort:true}});
let browser;
// Actual controlled eligible local rehire, then legally settled work in two
// service years. The critical thread is a controlled pressure scenario, not
// invented work, authority, receipt or faction control.
const fixtures=JSON.parse(execFileSync(process.execPath,['--import','tsx','--input-type=module','-e',`
import assert from 'node:assert/strict';
import {buildCatalogForEra,jobsForEra,makeSeededRng,TRANSITIONS} from './src/engine/testCatalog.ts';
import {createCharacter,ageUpYear,applyForJob,getAvailableJobOperations,executeJobOperation,getEventById,resolveEventChoice,checkEventChoiceAvailable,migrateCharacterState} from './src/engine/engine.ts';
import {enforceAttributeHardCaps} from './src/engine/statGrowth.ts';
import {deferPromotionReminder} from './src/engine/simulation/promotionOffer.ts';
import {acknowledgeCareerCeremony} from './src/testing/careerProofFixture.ts';
import {historicalApexGate} from './src/engine/governance/historicalAuthority.ts';
import {applySupremacyAscensionAck} from './src/engine/governance/supremacy.ts';
import {previewReactiveApexFork} from './src/engine/divergence/forks.ts';
import {threadExistsInEra} from './src/engine/divergence/context.ts';
import {ensureReactiveDivergenceState} from './src/engine/divergence/threads.ts';
const tr=TRANSITIONS.find(t=>t.id==='trans_36_aby_exegol'),c=buildCatalogForEra(tr.from_era,jobsForEra(tr.to_era));
Math.random=makeSeededRng(205);let now=1711156000000;Date.now=()=>now++;
function ready(s){for(let i=0;i<10;i++){if(s.pendingPromotionOffer){s=deferPromotionReminder(s);continue;}if(s.pendingCareerMilestoneId){s=acknowledgeCareerCeremony(s,c);continue;}if(s.pendingEventId){const e=getEventById(c,s.pendingEventId,s)??s.pendingProceduralEvent;const choice=e?.choices.filter(x=>checkEventChoiceAvailable(s,x,c,e).eligible).sort((a,b)=>(Math.max(a.success_outcome?.credits_delta??a.effects?.credits??0,a.fail_outcome?.credits_delta??0))-(Math.max(b.success_outcome?.credits_delta??b.effects?.credits??0,b.fail_outcome?.credits_delta??0)))[0];assert.ok(choice,'actual pending choice '+s.pendingEventId);const r=resolveEventChoice(s,choice.id,c,()=>.99);assert.ok(r.success,r.message);s=r.state;continue;}assert.ok(!s.pendingTurningPoint&&!s.pendingTransitionId&&!s.guardianRescue&&s.alive);return s;}throw Error('bounded decision watchdog');}
function pressure(s){const d=ensureReactiveDivergenceState(s),t=d.threads.find(x=>x.id==='diplomatic_reform'&&threadExistsInEra(x.id,s.eraId));assert.ok(t);return {...s,divergenceEngine:{...d,ripples:[],threads:d.threads.map(x=>({...x,progress:x.id===t.id?70:0,stage:x.id===t.id?'critical':'latent',forkChoice:null,forkYear:null}))}}}
function one(tier,work){let job=c.jobs.find(j=>j.id==='fo_fleet_admiral_t'+tier),raw=createCharacter(c,{name:'Apex QA Tier '+tier+' '+(work?'worked':'passive'),eraId:tr.from_era,startingAge:30,startingYear:34,speciesId:'human',factionId:job.faction,homeworld:'Corellia',sandboxRules:{difficulty:'standard',instability:0},livingGalaxy:true},makeSeededRng(6));
const pre=enforceAttributeHardCaps({...raw,credits:2000000,peakCredits:2000000,stats:{...raw.stats,intellect:100,combat:100,charisma:100,health:100,morale:100},factionRep:{...raw.factionRep,[job.faction]:100},careerHistory:[{jobId:job.id,title:job.title,factionId:job.faction,rankTier:job.rankTier,startYear:raw.currentYear,endYear:raw.currentYear,yearsServed:0}]});
const hired=applyForJob(pre,job.id,c);assert.ok(hired.success,hired.message);let s=ready(hired.state);s=applySupremacyAscensionAck(s,c,()=>.99).state;
for(let i=0;i<2;i++){if(work)for(const op of getAvailableJobOperations(s,c)){const r=executeJobOperation(s,op.id,c,()=>.01);assert.ok(r.success&&r.passed,r.message);s=r.state;}if(i===0){s=ready(ageUpYear(s,c,()=>.97));assert.ok(s.lastBudget.receipt.lines.some(l=>l.sourceId==='salary'&&l.amount>0));}}
s=migrateCharacterState(JSON.parse(JSON.stringify(pressure(s))),false);const gate=historicalApexGate(s,c),q=previewReactiveApexFork(s,c,'diplomatic_reform','fracture_open');assert.equal(gate.tier,tier);assert.equal(!q.blocked,work,q.blocked);assert.ok(q.worldIds.length);assert.ok(s.yearsInCurrentJob>=1);assert.equal(gate.years,work?2:0);return {life:s,q};}
console.log(JSON.stringify([15,20].flatMap(t=>[false,true].map(w=>one(t,w)))));
`],{encoding:'utf8',maxBuffer:12*1024*1024}));
const key='sw_life_sim_save_slots_v2',results=[];
try{
 browser=await chromium.launch({headless:true,...(process.env.CHROME_BIN?{executablePath:process.env.CHROME_BIN}:{channel:'chrome'}),args:['--no-sandbox','--disable-dev-shm-usage']});
 for(const {life,q} of fixtures){
  const tier=q.rank,active=!q.blocked;
  const context=await browser.newContext({viewport:{width:390,height:844},hasTouch:true,reducedMotion:'reduce',serviceWorkers:'block'});
  await context.route('**/*',r=>new URL(r.request().url()).origin===origin||r.request().url().startsWith('data:')?r.continue():r.abort());
  await context.addInitScript(({key,life})=>{Math.random=()=>.99;if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify({slot_1:{slotId:'slot_1',updatedAt:new Date().toISOString(),state:life}}));},{key,life});
  const page=await context.newPage();page.setDefaultTimeout(45000);const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(origin);await page.getByTestId('title-continue-btn').click();await page.getByTestId('life-story').waitFor();
  await page.getByTestId('mobile-tab-galaxy').click();await page.getByTestId('factions-subtab-timeline').click();
  const mandate=page.getByTestId('apex-mandate-preview');await mandate.waitFor();let txt=await mandate.innerText();assert.match(txt,new RegExp('Tier '+tier));
  const raw=await page.evaluate(key=>JSON.parse(localStorage.getItem(key)).slot_1.state,key);
  assert.equal(raw.credits,life.credits);assert.ok(txt.includes(q.fee.toLocaleString('en-US')+' cr'));assert.ok(txt.includes(q.worldIds.length+' worlds'));
  for(const width of [320,390,690,844,960,1280]){await page.setViewportSize({width,height:844});assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'horizontal overflow at '+width);}
  await page.setViewportSize({width:390,height:844});
  await mandate.scrollIntoViewIfNeeded();await page.screenshot({path:artifactDir+'/apex-mandate-tier-'+tier+'-'+active+'.png'});
  const btn=page.getByTestId('divergence-fork-fracture');assert.equal(await btn.isEnabled(),active);if(!active){assert.match(txt,/Earn current-grade historical mandate work/);assert.deepEqual(await page.evaluate(key=>JSON.parse(localStorage.getItem(key)).slot_1.state,key),raw);assert.deepEqual(errors,[]);results.push({tier,active,blocked:q.blocked});await context.close();continue;}await btn.click();
  await page.waitForFunction(({key,tier})=>JSON.parse(localStorage.getItem(key)).slot_1.state.divergenceEngine?.ripples?.some(r=>r.id.startsWith('rip_apex'+tier+'_')),{key,tier});
  const saved=await page.evaluate(key=>JSON.parse(localStorage.getItem(key)).slot_1.state,key);assert.equal(saved.credits,raw.credits-q.fee);assert.equal(saved.actionsRemaining,raw.actionsRemaining-q.actionCost);
  assert.deepEqual([...saved.divergenceEngine.ripples.find(r=>r.id.startsWith('rip_apex'+tier+'_')).affectedPlanetIds].sort(),[...q.worldIds].sort());
  assert.equal(await btn.isEnabled(),false);assert.deepEqual(errors,[]);
  results.push({tier,active,credits:saved.credits,worlds:saved.divergenceEngine.ripples[0].affectedPlanetIds.length,preview:txt.slice(0,250)});
  await context.close();
 }
 console.log(JSON.stringify(results,null,2));
}finally{if(browser)await browser.close();await new Promise(resolve=>server.httpServer.close(resolve));}
