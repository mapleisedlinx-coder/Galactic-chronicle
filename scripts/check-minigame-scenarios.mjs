// Real browser gameplay and scenario-label checks; disposable fixture, no player data.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { preview } from 'vite';
import { tsImport } from 'tsx/esm/api';
const {buildCatalogForEra}=await tsImport('../src/engine/testCatalog.ts',import.meta.url);
const {syncCareerNetwork,actualCareerStation}=await tsImport('../src/engine/careerNetwork.ts',import.meta.url);
const catalog=buildCatalogForEra('clone_wars');
const {chromium}=createRequire(process.env.BROWSER_DEPS||import.meta.url)('playwright-core');
const server=await preview({preview:{host:'127.0.0.1',port:4204,strictPort:true}});
let browser;
try {
 browser=await chromium.launch({...(process.env.CHROME_BIN?{executablePath:process.env.CHROME_BIN,args:['--no-sandbox','--disable-dev-shm-usage']}:{channel:'chrome'}),headless:true});
 const fixture=JSON.parse(await readFile('scripts/fixtures/fleet.json','utf8'));
 const errors=[];
 async function open(currentJobId,factionId='independent_civilian'){
  const p=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,reducedMotion:'reduce'});
  p.setDefaultTimeout(15000);p.on('pageerror',e=>errors.push(e.message));
  const job=catalog.jobs.find(j=>j.id===currentJobId);
  assert.ok(job&&job.era.includes('clone_wars')&&job.faction===factionId);
  // A controlled already-held lawful appointment, not a raw job title or fabricated earned proof.
  const currentPlanetId=currentJobId==='cw_civ_freight_captain'?'corellia':currentJobId==='cw_ind_bacta_surgeon'?'thyferra':'coruscant';
  assert.ok(!job.requirements.planetIds?.length||job.requirements.planetIds.includes(currentPlanetId));
  const currentYear=-20;
  const careerHistory=[{jobId:job.id,title:job.title,factionId:job.faction,rankTier:job.rankTier,startYear:currentYear-1,endYear:null,yearsServed:1}];
  const raw={...fixture,currentPlanetId,careerHistory,careerNetwork:undefined,completedEducationIds:job.requirements.education?[job.requirements.education]:[],eraId:'clone_wars',currentYear,age:40,currentJobId,factionId,factionRep:{...fixture.factionRep,[factionId]:Math.max(fixture.factionRep[factionId]??0,job.requirements.minFactionRep)},highestRankTier:job.rankTier,yearsInCurrentJob:1,credits:10000,promotionMerit:0,actionsRemaining:4,maxActionsPerYear:4,activeInjury:null,fleetCommand:null,activeSieges:[],livingGalaxy5:undefined,galacticState:undefined,pendingEventId:null,pendingTransitionId:null,pendingPromotionOffer:null,pendingCareerMilestoneId:null,stats:{health:90,morale:80,intellect:45,combat:45,charisma:45}};
  const state=syncCareerNetwork(raw,catalog);
  assert.equal(actualCareerStation(state,catalog)?.employer.planetId,currentPlanetId);
  await p.addInitScript(s=>{const key='sw_life_sim_save_slots_v2';if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify({slot_1:{slotId:'slot_1',updatedAt:new Date().toISOString(),state:s}}));},state);
  await p.goto('http://127.0.0.1:4204/');await p.getByTestId('title-continue-btn').click();
  await p.getByTestId('mobile-tab-path').click();await p.getByTestId('path-subtab-duty').click();
  await p.getByTestId('career-operations-section').waitFor();return p;
 }
 const read=p=>p.evaluate(()=>JSON.parse(localStorage.getItem('sw_life_sim_save_slots_v2')).slot_1.state);
 async function launch(p,index,type,scenario){
  await p.getByTestId('job-duty-minigame').nth(index).click();
  const a=p.getByTestId('arena');await a.waitFor();
  assert.equal(await a.getAttribute('data-game'),type);
  assert.equal(await a.getAttribute('data-scenario'),scenario);
  // Since 9.5.9 the arena shell renders before its lazy game module. Wait for
  // a real playable control, not the title/briefing or loading placeholder.
  await a.locator('.gc-playfield button').first().waitFor({state:'visible'});
  return a;
 }
 async function cancel(p){await p.getByTestId('arena-exit').click();await p.getByTestId('arena').waitFor({state:'hidden'});}
 const clinic=await open('cw_ind_bacta_surgeon');
 const clinical=await launch(clinic,0,'bacta_surgery','clinical_triage');
 assert.match(await clinical.innerText(),/Clinical trauma stabilization/i);
 assert.match(await clinical.innerText(),/Clinic simulation/i);
 for(const [tool,node] of [['e','1'],['q','2'],['w','3'],['w','4'],['e','5'],['q','6']]){
  await clinic.keyboard.press(tool);await clinic.keyboard.press(node);
 }
 await clinical.waitFor({state:'hidden'});await clinic.waitForFunction(()=>JSON.parse(localStorage.getItem('sw_life_sim_save_slots_v2')).slot_1.state.promotionMerit>=34);
 assert.equal((await read(clinic)).actionsRemaining,3);
 const circuit=await launch(clinic,1,'astromech_circuit','power_circuit');
 assert.match(await circuit.innerText(),/Med-droid support/i);assert.doesNotMatch(await circuit.innerText(),/Hyperdrive Relay/i);await cancel(clinic);
 const regulator=await launch(clinic,2,'hyperdrive_calib','equipment_calibration');
 assert.match(await regulator.innerText(),/Bacta regulator/i);
 await regulator.getByLabel('Bacta regulator calibration gauge').waitFor({state:'visible'});
 assert.ok(await regulator.getByLabel('Bacta regulator calibration gauge').isVisible());
 assert.doesNotMatch(await regulator.innerText(),/hyperdrive|Venator/i);
 await cancel(clinic);
 assert.equal((await read(clinic)).actionsRemaining,3);
 await clinic.close();

 const freight=await open('cw_civ_freight_captain');
 const freightBefore=await read(freight);
 const cargo=await launch(freight,0,'cargo_smuggle','legal_cargo');
 assert.match(await cargo.innerText(),/Freight crate packing/i);assert.match(await cargo.innerText(),/Secured priority/i);assert.doesNotMatch(await cargo.innerText(),/shielded|contraband/i);
 await cargo.getByTestId('legal-berth-4').click();assert.match(await cargo.innerText(),/Moves left 9/);
 for(const berth of [0,2,5,12,4])await cargo.getByTestId('legal-berth-'+berth).click();
 await cargo.waitFor({state:'hidden'});await freight.waitForFunction(()=>JSON.parse(localStorage.getItem('sw_life_sim_save_slots_v2')).slot_1.state.promotionMerit>=34);
 const freightFirst=await read(freight);
 assert.equal(freightFirst.actionsRemaining,3);
 assert.match(await freight.getByTestId('job-duty-minigame').first().innerText(),/65% gain/);
 const repeatPreview=await freight.getByTestId('job-duty-minigame').first().innerText();
 const previewCredits=Number(repeatPreview.match(/\+[\d,]+\/([\d,]+) cr/)[1].replaceAll(',',''));
 const previewMerit=Number(repeatPreview.match(/\+[\d,]+\/([\d,]+) Merit/)[1].replaceAll(',',''));
 const repeatCargo=await launch(freight,0,'cargo_smuggle','legal_cargo');
 for(const berth of [0,2,5,12,4])await repeatCargo.getByTestId('legal-berth-'+berth).click();
 await repeatCargo.waitFor({state:'hidden'});
 await freight.waitForFunction(()=>JSON.parse(localStorage.getItem('sw_life_sim_save_slots_v2')).slot_1.state.actionsRemaining===2);
 const freightRepeat=await read(freight);
 assert.equal(freightRepeat.credits-freightFirst.credits,previewCredits);
 assert.equal(freightRepeat.promotionMerit-freightFirst.promotionMerit,previewMerit);
 assert.ok(freightRepeat.credits-freightFirst.credits < freightFirst.credits-freightBefore.credits);
 await freight.close();

 const justice=await open('cw_civ_planetary_magistrate');
 const hearing=await launch(justice,1,'diplomacy_senate','professional_negotiation');
 assert.match(await hearing.innerText(),/Contested hearing discussion/i);
 assert.match(await hearing.innerText(),/fair hearing|impartiality/i);
 assert.doesNotMatch(await hearing.innerText(),/Coalition Bloc Vote|Dejarik|Senate Rotunda/i);
 for(const answer of [1,2,0,3,1])await hearing.getByTestId('professional-negotiation-choice').nth(answer).click();
 await hearing.waitFor({state:'hidden'});await justice.waitForFunction(()=>JSON.parse(localStorage.getItem('sw_life_sim_save_slots_v2')).slot_1.state.promotionMerit>=34);
 assert.equal((await read(justice)).actionsRemaining,3);await justice.close();

 const media=await open('cw_ind_holonet_reporter');
 const signal=await launch(media,1,'hyperwave_intercept','signal_reception');
 assert.match(await signal.innerText(),/HoloNet interview packet reception/i);
 assert.match(await signal.innerText(),/INTERFERENCE/);
 assert.doesNotMatch(await signal.innerText(),/hostile trace|enemy relay|Chaff Jammer/i);
 await cancel(media);await media.close();

 const farmer=await open('cw_ind_agro_rancher');
 // Tier 2 has three minigames, so verify actual lawful produce packing here.
 const crop=await launch(farmer,2,'cargo_smuggle','legal_cargo');
 assert.match(await crop.innerText(),/Produce crate packing/i);
 await cancel(farmer);await farmer.close();
 const engineer=await open('cw_civ_starport_mechanic');
 const chamber=await launch(engineer,2,'carbonite_calibration','chamber_calibration');
 assert.match(await chamber.innerText(),/Engineering test chamber/i);
 assert.match(await chamber.innerText(),/Temperature.*38–62%/i);
 assert.doesNotMatch(await chamber.innerText(),/Cryo-Freeze Facility|Tibanna Carbonite|Contractor:/i);
 for(const width of [320,390,1280]){await engineer.setViewportSize({width,height:844});assert.ok(await engineer.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));}
 await cancel(engineer);await engineer.close();

 assert.deepEqual(errors,[]);
 console.log('Scenario gameplay: clinic treatment, legal full-crate freight and professional hearing earn real merit; med-droid, regulator, neutral communications, produce packing and equipment chamber expose matching controls without mislabeled mechanics.');
}finally{await browser?.close();await new Promise(resolve=>server.httpServer.close(resolve));}
