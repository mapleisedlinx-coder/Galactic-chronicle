// Real browser smoke: disposable fixtures only, no player saves.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { preview } from 'vite';
import { tsImport } from 'tsx/esm/api';
const {buildCatalogForEra}=await tsImport('../src/engine/testCatalog.ts',import.meta.url);
const {syncCareerNetwork,actualCareerStation}=await tsImport('../src/engine/careerNetwork.ts',import.meta.url);
const catalog=buildCatalogForEra('clone_wars');
const {chromium}=createRequire(process.env.BROWSER_DEPS||import.meta.url)('playwright-core');
const server=await preview({preview:{host:'127.0.0.1',port:4202,strictPort:true}});
let browser;
try {
 browser=await chromium.launch({...(process.env.CHROME_BIN?{executablePath:process.env.CHROME_BIN,args:['--no-sandbox','--disable-dev-shm-usage']}:{channel:'chrome'}),headless:true});
 const fixture=JSON.parse(await readFile('scripts/fixtures/fleet.json','utf8'));
 const errors=[];
 async function open(currentJobId,factionId,age=35){
  const p=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,reducedMotion:'reduce'});
  p.setDefaultTimeout(15000);p.on('pageerror',e=>errors.push(e.message));
  const job=catalog.jobs.find(j=>j.id===currentJobId);
  assert.ok(job&&job.era.includes('clone_wars')&&job.faction===factionId);
  // A controlled already-held lawful appointment, not a raw job title or fabricated earned proof.
  const currentPlanetId=currentJobId==='cw_civ_freight_captain'?'corellia':currentJobId==='cw_ind_bacta_surgeon'?'thyferra':'coruscant';
  assert.ok(!job.requirements.planetIds?.length||job.requirements.planetIds.includes(currentPlanetId));
  const currentYear=-20;
  const careerHistory=[{jobId:job.id,title:job.title,factionId:job.faction,rankTier:job.rankTier,startYear:currentYear-1,endYear:null,yearsServed:1}];
  const raw={...fixture,currentPlanetId,careerHistory,careerNetwork:undefined,completedEducationIds:job.requirements.education?[job.requirements.education]:[],eraId:'clone_wars',currentYear,age,currentJobId,factionId,factionRep:{...fixture.factionRep,[factionId]:Math.max(fixture.factionRep[factionId]??0,job.requirements.minFactionRep)},highestRankTier:job.rankTier,yearsInCurrentJob:1,credits:10000,promotionMerit:0,actionsRemaining:6,maxActionsPerYear:6,activeInjury:null,fleetCommand:null,activeSieges:[],livingGalaxy5:undefined,galacticState:undefined,pendingEventId:null,pendingTransitionId:null,pendingPromotionOffer:null,pendingCareerMilestoneId:null,stats:{health:90,morale:80,intellect:80,combat:80,charisma:80}};
  const state=syncCareerNetwork(raw,catalog);
  assert.equal(actualCareerStation(state,catalog)?.employer.planetId,currentPlanetId);
  await p.addInitScript(s=>{const key='sw_life_sim_save_slots_v2';if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify({slot_1:{slotId:'slot_1',updatedAt:new Date().toISOString(),state:s}}));},state);
  await p.goto('http://127.0.0.1:4202/');await p.getByTestId('title-continue-btn').click();
  await p.getByTestId('mobile-tab-path').click();
  const duty=p.getByTestId('path-subtab-duty');await duty.waitFor();await duty.click();
  await p.getByTestId('career-operations-section').waitFor();
  return p;
 }
 const read=p=>p.evaluate(()=>JSON.parse(localStorage.getItem('sw_life_sim_save_slots_v2')).slot_1.state);
 const clinic=await open('cw_ind_bacta_surgeon','independent_civilian');
 const ops=clinic.getByTestId('career-operations-section');
 assert.match(await ops.innerText(),/patient triage/i);
 assert.equal(await clinic.getByTestId('job-duty-minigame').count(),4);
 const mastery=clinic.getByTestId('profession-mastery-card');await mastery.waitFor();
 assert.match(await mastery.innerText(),/Clinical care.*Specialist qualification/);
 assert.ok(await mastery.getByTestId('mastery-review-review').isDisabled());
 const before=await read(clinic);
 await ops.getByTestId('job-op-btn-routine').click();
 await clinic.waitForFunction(()=>JSON.parse(localStorage.getItem('sw_life_sim_save_slots_v2')).slot_1.state.promotionMerit>0);
 const after=await read(clinic);
 assert.equal(after.actionsRemaining,before.actionsRemaining-1);
 assert.equal(after.promotionMerit,14);
 assert.ok(after.credits>before.credits);
 await clinic.getByTestId('job-duty-minigame').first().click();
 const arena=clinic.getByTestId('arena');await arena.waitFor();
 assert.equal(await arena.getAttribute('data-game'),'bacta_surgery');
 assert.match(await arena.getByRole('heading').first().innerText(),/Bacta Surgeon.*Clinical trauma stabilization/i);
 await clinic.getByTestId('bacta-surgery-game').waitFor();
 for(const [tool,node] of [['e','1'],['q','2'],['w','3'],['w','4'],['e','5'],['q','6']]){
  await clinic.keyboard.press(tool);await clinic.keyboard.press(node);
 }
 await arena.waitFor({state:'hidden'});
 await clinic.waitForFunction(()=>JSON.parse(localStorage.getItem('sw_life_sim_save_slots_v2')).slot_1.state.promotionMerit>14);
 const completed=await read(clinic);
 assert.equal(completed.actionsRemaining,after.actionsRemaining-1);
 assert.ok(completed.promotionMerit>=36);
 assert.equal(completed.minigameStats.bestScoreByType.bacta_surgery>=90,true);
 assert.equal(completed.currentJobId,'cw_ind_bacta_surgeon');
 assert.match(await mastery.getByTestId('mastery-proof-count').innerText(),/2\/3 distinct/);
 await ops.getByTestId('job-op-btn-tactical').click();
 await clinic.waitForFunction(()=>Object.values(JSON.parse(localStorage.getItem('sw_life_sim_save_slots_v2')).slot_1.state.professionMastery?.records??{}).some(r=>r.evidence?.filter(p=>p.kind==='field').length===2&&r.evidence?.filter(p=>p.kind==='duty').length===1));
 await clinic.waitForFunction(()=>document.querySelector('[data-testid="mastery-proof-count"]')?.textContent?.includes('3/3 distinct'));
 const assessed=await read(clinic);assert.equal(assessed.actionsRemaining,completed.actionsRemaining-1);
 const grade=mastery.getByRole('status').filter({hasText:'Distinguished · +20% base merit'});
 const review=mastery.getByTestId('mastery-review-demonstration');
 assert.ok(await review.isEnabled());assert.match(await review.innerText(),/20% matching field merit/);
 await review.click();await grade.waitFor();
 await clinic.waitForFunction(()=>Object.values(JSON.parse(localStorage.getItem('sw_life_sim_save_slots_v2')).slot_1.state.professionMastery?.records??{}).some(r=>r.award?.grade==='distinguished'&&r.award.proofIds.length===3));
 const qualified=await read(clinic);
 assert.equal(qualified.actionsRemaining,assessed.actionsRemaining-1);
 assert.match(await grade.innerText(),/Distinguished.*20% base merit/);
 assert.match(await mastery.getByTestId('mastery-review-receipt').innerText(),/distinguished/i);
 assert.match(await ops.innerText(),/Qualified \+20% merit/);
 await clinic.reload();await clinic.getByTestId('title-continue-btn').click();
 await clinic.getByTestId('mobile-tab-path').click();await clinic.getByTestId('path-subtab-duty').click();
 await grade.waitFor();
 assert.match(await grade.innerText(),/Distinguished/);

 for(const width of [320,390,1280]){await clinic.setViewportSize({width,height:844});assert.ok(await clinic.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));}
 await clinic.close();
 const senate=await open('cw_rep_senate_aide','galactic_republic');
 assert.match(await senate.getByTestId('career-operations-section').innerText(),/delegation briefing/i);
 assert.equal(await senate.getByTestId('job-duty-minigame').count(),3);
 await senate.getByTestId('job-duty-minigame').first().click();
 const senateArena=senate.getByTestId('arena');await senateArena.waitFor();
 assert.equal(await senateArena.getAttribute('data-game'),'diplomacy_senate');
 assert.match(await senateArena.getByRole('heading').first().innerText(),/Diplomatic Aide.*Delegation negotiation/);
 await senate.getByTestId('arena-exit').click();
 await senate.close();assert.deepEqual(errors,[]);
 console.log('Career duty + specialist review: surgeon exercises and actual Bacta game award correct AP/merit; senator uses diplomacy mechanics, Tier 1 = 3 and Tier 4 = 4; no overflow or JS errors.');
}finally{await browser?.close();await new Promise(resolve=>server.httpServer.close(resolve));}
