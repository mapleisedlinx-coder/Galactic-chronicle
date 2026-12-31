// Browser contract for real, already-held apex ranks; isolated synthetic save slots only.
import {createRequire} from 'node:module';
import {readFileSync,mkdirSync} from 'node:fs';
import assert from 'node:assert/strict';
const require=createRequire(process.env.BROWSER_DEPS||import.meta.url);
const {chromium}=require('playwright-core');
import {preview} from 'vite';
const port=Number(process.env.PORT || 4289),origin='http://127.0.0.1:'+port;
const artifactDir=process.env.GC_BROWSER_ARTIFACT_DIR||'ui-checks';mkdirSync(artifactDir,{recursive:true});
const server=await preview({preview:{host:'127.0.0.1',port,strictPort:true}});
let browser;
const fixture=JSON.parse(readFileSync('scripts/fixtures/fleet.json','utf8'));
const jobs=JSON.parse(readFileSync('public/data/jobs_age_of_rebellion.json','utf8'));
const key='sw_life_sim_save_slots_v2',results=[];
try{
 browser=await chromium.launch({headless:true,...(process.env.CHROME_BIN?{executablePath:process.env.CHROME_BIN}:{channel:'chrome'}),args:['--no-sandbox','--disable-dev-shm-usage']});
 for(const tier of [15,20]){
  const context=await browser.newContext({viewport:{width:390,height:844},hasTouch:true,reducedMotion:'reduce',serviceWorkers:'block'});
  await context.route('**/*',r=>new URL(r.request().url()).origin===origin||r.request().url().startsWith('data:')?r.continue():r.abort());
  const t={id:'diplomatic_reform',label:'Diplomatic Reform',domainSummary:'Civic reform',progress:70,stage:'critical',forkChoice:null,forkYear:null,keynoteShift:'Verified pressure',counterPressure:0};
  const job=jobs.find(j=>j.id==='age_of_rebellion_rebel_alliance_tier12_sovereign_t'+tier);
  assert.ok(job&&job.rankTier===tier&&job.faction===fixture.factionId&&job.era.includes(fixture.eraId));
  // Controlled already-held appointment; no earned work or earlier promotion is invented.
  const history=[{jobId:job.id,title:job.title,factionId:job.faction,rankTier:job.rankTier,startYear:fixture.currentYear,endYear:null,yearsServed:0}];
  const life={...fixture,name:'Apex QA Tier '+tier,age:48,currentJobId:job.id,highestRankTier:tier,acknowledgedSupremacyTier:tier,credits:100000,peakCredits:100000,actionsRemaining:5,maxActionsPerYear:5,careerHistory:history,yearsInCurrentJob:0,apexPromotionProof:undefined,retirement:null,livingGalaxy5:undefined,activeInjury:null,fleetCommand:null,activeSieges:[],relationships:[],pendingEventId:null,pendingTransitionId:null,pendingCareerMilestoneId:null,pendingPromotionOffer:null,pendingProceduralEvent:null,pendingTurningPoint:null,chronicle:[],alive:true,prison:null,divergenceEngine:{divergenceIndex:20,timelineBranchTitle:'QA trajectory',threads:[t],ripples:[],inputLog:[],lastAftermathYear:null,aftermathCount:0}};
  await context.addInitScript(({key,life})=>{Math.random=()=>.99;if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify({slot_1:{slotId:'slot_1',updatedAt:new Date().toISOString(),state:life}}));},{key,life});
  const page=await context.newPage();page.setDefaultTimeout(45000);const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(origin);await page.getByTestId('title-continue-btn').click();await page.getByTestId('life-story').waitFor();
  await page.getByTestId('mobile-tab-galaxy').click();await page.getByTestId('factions-subtab-timeline').click();
  const mandate=page.getByTestId('apex-mandate-preview');await mandate.waitFor();let txt=await mandate.innerText();assert.match(txt,new RegExp('Tier '+tier));
  const raw=await page.evaluate(key=>JSON.parse(localStorage.getItem(key)).slot_1.state,key);
  assert.equal(raw.credits,100000);assert.match(txt,new RegExp(tier===15?'5,600 cr':'27,000 cr'));assert.match(txt,new RegExp(tier===15?'2 worlds':'32 worlds'));
  for(const width of [320,390,960]){await page.setViewportSize({width,height:844});assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'horizontal overflow at '+width);}
  await page.setViewportSize({width:390,height:844});
  await mandate.scrollIntoViewIfNeeded();await page.screenshot({path:artifactDir+'/apex-mandate-tier-'+tier+'.png'});
  const btn=page.getByTestId('divergence-fork-fracture');assert.equal(await btn.isEnabled(),true);await btn.click();
  await page.waitForFunction(({key,tier})=>JSON.parse(localStorage.getItem(key)).slot_1.state.divergenceEngine?.ripples?.some(r=>r.id.startsWith('rip_apex'+tier+'_')),{key,tier});
  const saved=await page.evaluate(key=>JSON.parse(localStorage.getItem(key)).slot_1.state,key);assert.equal(saved.credits,tier===15?94400:73000);
  assert.equal(saved.divergenceEngine.ripples[0].affectedPlanetIds.length,tier===15?2:32);
  assert.equal(await btn.isEnabled(),false);assert.deepEqual(errors,[]);
  results.push({tier,credits:saved.credits,worlds:saved.divergenceEngine.ripples[0].affectedPlanetIds.length,preview:txt.slice(0,250)});
  await context.close();
 }
 console.log(JSON.stringify(results,null,2));
}finally{if(browser)await browser.close();await new Promise(resolve=>server.httpServer.close(resolve));}
