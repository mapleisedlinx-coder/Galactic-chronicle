/** 11.4 actual local recovery: signed hardship, real family support, documented
 * separation of a lost job, risk limits, and actual deed recovery in the UI. */
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createRequire} from 'node:module';
import {preview} from 'vite';
const {chromium}=createRequire(process.env.BROWSER_DEPS||import.meta.url)('playwright-core');
const port=Number(process.env.PORT||4344),origin='http://127.0.0.1:'+port,key='sw_life_sim_save_slots_v2';
const samples=JSON.parse(execFileSync(process.execPath,['--import','tsx','--input-type=module','-e',`
import assert from 'node:assert/strict';
import {buildCatalogForEra,makeSeededRng} from './src/engine/testCatalog.ts';
import {createCharacter,applyForJob,ageUpYear,migrateCharacterState} from './src/engine/engine.ts';
import {createEmptyAnnualApLedger} from './src/engine/actionPoints.ts';
import {buildPreYearLedger} from './src/engine/preYearLedger.ts';
import {setHouseholdPlan} from './src/engine/lifePath.ts';
import {familyRecoveryQuote} from './src/engine/personal/family.ts';
import {takeLoan,getCreditSinkActionsForCharacter} from './src/engine/creditSinks.ts';
import {getInsurancePlanQuote} from './src/engine/personal/finances.ts';
import {buyOrLeaseProperty,privateHomeRepairQuote,housingRecoveryQuote} from './src/engine/realEstateHousehold.ts';
import {actualCareerStation,careerNetworkStories,syncCareerNetwork} from './src/engine/careerNetwork.ts';
import {employmentRecoveryStatus} from './src/engine/reappointment.ts';
import {opening} from './src/engine/regions.ts';
import {acknowledgeCareerCeremony} from './src/testing/careerProofFixture.ts';
const c=buildCatalogForEra('old_republic');
const base=(name,credits)=>({...createCharacter(c,{name,startingAge:30,eraId:'old_republic',speciesId:'human',factionId:'independent_civilian',homeworld:'Coruscant',sandboxRules:{difficulty:'standard',instability:0,frequency:0}},makeSeededRng(114431)),credits,actionsRemaining:4,maxActionsPerYear:4,annualApLedger:createEmptyAnnualApLedger(),stats:{health:95,morale:85,intellect:90,combat:90,charisma:90},pendingEventId:null,pendingProceduralEvent:null,pendingTransitionId:null,pendingCareerMilestoneId:null,pendingPromotionOffer:null,pendingTurningPoint:null,activeSieges:[]});
const save=s=>migrateCharacterState(JSON.parse(JSON.stringify(s)),false);
const kin=(id,role,age,site)=>({id,name:id,role,age,affinity:80,species:'Human',speciesId:'human',alive:true,currentPlanetId:site,currentHomeworld:site==='coruscant'?'Coruscant':'Naboo'});
// Controlled local and remote contact locations, negative cash, and actual underage care obligation.
const parent=kin('Local parent','Parent',61,'coruscant'),remote=kin('Remote sibling','Sibling',27,'naboo'),child={...kin('Dependent child','Child',8,'coruscant'),isChild:true};
const hardship=save(setHouseholdPlan({...base('Hardship recovery QA',-1500.25),relationships:[parent,remote,child]},'essentials'));
assert.equal(hardship.lifePath.budget,'essentials');
const hardshipLedger=buildPreYearLedger(hardship,c);assert.equal(hardshipLedger.openingCredits,-1500.25);assert.ok(hardshipLedger.expenseLines.some(l=>l.id==='family-care'&&l.amount>0));
assert.ok(familyRecoveryQuote(hardship,parent.id,'care_parent').lock);assert.equal(familyRecoveryQuote(hardship,parent.id,'check_parent').lock,undefined);assert.ok(familyRecoveryQuote(hardship,remote.id,'listen_sibling').lock);
const borrowed=takeLoan(base('Maximum downside QA',0),'igbc_citizen_loan',undefined,c);assert.ok(borrowed.success,borrowed.message);const low=save(borrowed.state),risk=getCreditSinkActionsForCharacter(low).find(q=>q.action.id==='adult_spice_futures');assert.equal(risk.maximumCost,6500);assert.equal(low.credits,5000);assert.equal(risk.eligible,false);
const purchase=buyOrLeaseProperty(base('Damaged deed QA',500000.25),'cloud_spire_suite','owned');assert.ok(purchase.success,purchase.message);
const p=purchase.state.realEstate.properties[0];
// Controlled condition on an actual purchased deed; no synthetic damage receipt.
const damaged=save({...purchase.state,realEstate:{...purchase.state.realEstate,properties:purchase.state.realEstate.properties.map(x=>x.id===p.id?{...x,condition:30}:x)}});
const repair=privateHomeRepairQuote(damaged,p.id);assert.ok(repair&&!repair.reason);assert.equal(housingRecoveryQuote(damaged).habitable,false);
const insurance=getInsurancePlanQuote(damaged,'medbay_life');assert.ok(insurance.eligible);
// Actual eligible employment, two actual service years, scoped severe market
// condition and actual voluntary severance; no invented closure or cash receipt.
const now=Date.now;Date.now=()=>1800000070000;
let worker=createCharacter(c,{name:'Job loss recovery QA',startingAge:30,speciesId:'human',eraId:'old_republic',factionId:'independent_civilian',homeworld:'Coruscant'},makeSeededRng(842));
worker={...worker,credits:1000,actionsRemaining:6,stats:{health:95,morale:95,intellect:90,combat:90,charisma:90},factionRep:{...worker.factionRep,independent_civilian:100},pendingEventId:null,pendingProceduralEvent:null,pendingTransitionId:null,pendingCareerMilestoneId:null,pendingPromotionOffer:null,pendingTurningPoint:null,livingGalaxy5:undefined,activeSieges:[]};
const job=c.jobs.find(j=>j.id==='or_ind_med_orderly'),hired=applyForJob(worker,job.id,c);assert.ok(hired.success,hired.message);worker=acknowledgeCareerCeremony(hired.state,c);
for(let i=0;i<2;i++)worker=acknowledgeCareerCeremony(ageUpYear(worker,c,()=>.99),c);
assert.equal(worker.yearsInCurrentJob,2);const site=actualCareerStation(worker,c);assert.equal(site.employer.planetId,'coruscant');
const region=c.planets.find(p=>p.id==='coruscant').region,winds=opening(worker,c);
worker={...worker,winds:{...winds,regions:winds.regions.map(r=>r.name===region?{...r,jobs:0}:r)},livingGalaxy5:{...worker.livingGalaxy5,worldConditions:{coruscant:{planetId:'coruscant',planetName:'Coruscant',kind:'shortage',label:'Prolonged shortage',severity:'high',startedYear:worker.currentYear,expiresYear:worker.currentYear+3,priceMultiplier:1.35,salaryMultiplier:.65,travelRisk:10,rulingFactionId:'independent_civilian',rulingFactionName:'Independent',headline:'Shortage',summary:'Local shortage',causedBy:'test'}}}};
worker=syncCareerNetwork(worker,c);const scene=careerNetworkStories(worker,c).find(v=>v.id.startsWith('career-network-')),choice=scene.choices.find(v=>v.id==='severance');assert.ok(choice&&!choice.lock);
const closed=save(choice.run(worker)),loss=employmentRecoveryStatus(closed,c);assert.ok(loss?.blocked);assert.equal(closed.currentJobId,null);assert.equal(closed.credits,worker.credits+loss.severanceReceived);
Date.now=now;
console.log(JSON.stringify({hardship,hardshipLedger,low,damaged,repair,insurance,closed,loss}));
`],{encoding:'utf8',maxBuffer:12*1024*1024}));
const server=await preview({preview:{host:'127.0.0.1',port,strictPort:true}});let browser;const errors=[];
try{
 browser=await chromium.launch({...(process.env.CHROME_BIN?{executablePath:process.env.CHROME_BIN,args:['--no-sandbox','--disable-dev-shm-usage']}:{channel:'chrome'}),headless:true});
 async function open(state){
  const ctx=await browser.newContext({viewport:{width:390,height:844},hasTouch:true,reducedMotion:'reduce',serviceWorkers:'block'});
  await ctx.route('**/*',r=>/^(data|blob):/.test(r.request().url())||new URL(r.request().url()).origin===origin?r.continue():r.abort());
  await ctx.addInitScript(({key,state})=>{Math.random=()=>.99;if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify({slot_1:{slotId:'slot_1',state,updatedAt:new Date().toISOString()}}));},{key,state});
  const p=await ctx.newPage();p.setDefaultTimeout(30000);p.on('pageerror',e=>errors.push(e.message));const id=n=>p.getByTestId(n),read=()=>p.evaluate(key=>JSON.parse(localStorage.getItem(key)).slot_1.state,key);
  const resume=async()=>{await id('title-continue-btn').tap();await id('life-story').waitFor();};
  const section=async(el)=>{await el.waitFor({state:'visible'});if(await el.getAttribute('data-collapsed')==='true')await el.locator(':scope > button').first().tap();};
  const sub=async(primary,tab)=>{await id('mobile-tab-'+primary).tap();await id('life-subtab-grid').waitFor();const x=id('life-subtab-'+tab);if(!await x.isVisible()&&await id('life-subtab-collapse-toggle').isVisible())await id('life-subtab-collapse-toggle').tap();await x.tap();};
  const story=async()=>{await sub('self','overview');await id('play-mode-story').tap();await id('life-daily-hub').waitFor();};
  const family=async()=>{await sub('self','family');await section(id('life-more-family-drawer'));await id('life-family-consoles-tab-legacy').tap();await section(p.locator('#deep-life-family'));};
  const credit=async()=>{await id('mobile-command-sheet-btn').tap();await id('command-sheet-search').fill('Credit & debt');await id('quick-jump-item-jump-debt').tap();await p.locator('[data-testid="adult-credit-sinks-panel"][data-collapsed="false"]').waitFor({state:'visible'});await id('credit-current-balance').waitFor({state:'visible'});};
  const housing=async()=>{await sub('self','living');await section(id('real-estate-household-section'));};
  const sizes=async(card)=>{for(const width of [320,390,690,844,1280]){await p.setViewportSize({width,height:844});await card.waitFor({state:'visible'});assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'page '+width);assert.ok(await card.evaluate(e=>e.scrollWidth<=e.clientWidth+1),'card '+width);assert.ok(await card.locator('button:visible').evaluateAll(bs=>bs.every(b=>b.getBoundingClientRect().height>=44&&b.getBoundingClientRect().width>=44)),'touch '+width);}await p.setViewportSize({width:390,height:844});};
  await p.goto(origin);await resume();return {ctx,p,id,read,resume,section,sub,story,family,credit,housing,sizes};
 }
 const h=await open(samples.hardship);await h.story();const overview=h.id('recovery-overview-life'),balance=h.id('recovery-balance-life');await overview.waitFor();const before=await h.read();assert.equal(Number(await balance.getAttribute('data-opening')),before.credits);assert.equal(Number(await balance.getAttribute('data-closing')),samples.hardshipLedger.projectedClosing);await h.sizes(overview);await overview.locator('summary').tap();assert.ok(await overview.locator('[data-source="family-care"]').isVisible());assert.deepEqual(await h.read(),before);
 await h.family();const parent=h.id('family-recovery-Local parent'),paid=h.id('kin-recovery-care_parent-Local parent'),free=h.id('kin-recovery-check_parent-Local parent');await parent.waitFor();assert.ok(await paid.isDisabled());assert.ok(await free.isEnabled());assert.ok(await h.id('kin-recovery-listen_sibling-Remote sibling').isDisabled());await h.sizes(parent);assert.match(await parent.innerText(),/0 cr · 1 AP/);await free.tap();await h.p.waitForFunction(key=>JSON.parse(localStorage.getItem(key)).slot_1.state.deepLife.lastFamilyActionYear===JSON.parse(localStorage.getItem(key)).slot_1.state.currentYear,key);const helped=await h.read();assert.equal(helped.credits,before.credits);assert.equal(helped.actionsRemaining,before.actionsRemaining-1);assert.equal(helped.relationships.find(r=>r.id==='Local parent').affinity,before.relationships.find(r=>r.id==='Local parent').affinity+3);assert.ok(await free.isDisabled());await h.p.reload();await h.resume();await h.family();assert.ok(await free.isDisabled());assert.equal((await h.read()).credits,before.credits);await h.ctx.close();
 console.log('Negative signed balance in Story Focus, actual child-care obligation, local no-credit support and remote lock persisted.');
 const low=await open(samples.low);await low.credit();const risk=low.id('credit-sink-btn-adult_spice_futures'),lowBefore=await low.read();assert.equal(lowBefore.credits,5000);assert.ok(await risk.isDisabled());assert.match(await risk.locator('..').innerText(),/Maximum total cost 6,500 cr/);assert.deepEqual(await low.read(),lowBefore);await low.ctx.close();
 console.log('Original 0-cash borrower has actual 5,000 cr signed balance; unaffordable 6,500 cr maximum downside cannot commit.');
 const l=await open(samples.closed);await l.story();const lost=l.id('recovery-employment-life');await lost.waitFor();assert.match(await lost.innerText(),/Prior job ended/);assert.match(await lost.innerText(),/abolished this year/);assert.equal((await l.read()).currentJobId,null);await l.sizes(l.id('recovery-overview-life'));await l.id('recovery-life-jobs').tap();const search=l.p.getByRole('searchbox',{name:'Search career registry'});await search.waitFor({state:'visible'});await l.id('job-scope-all').tap();await search.fill(samples.loss.title);const job=l.id('job-card-'+samples.loss.jobId);await job.waitFor();if(!await job.evaluate(e=>e.open))await job.locator('summary').tap();assert.match(await job.innerText(),/abolished this year/);assert.ok(await job.getByRole('button',{name:'Apply for '+samples.loss.title}).isDisabled());assert.equal((await l.read()).credits,samples.closed.credits);await l.ctx.close();
 console.log('Actual documented closure, one-time prior severance, zero title, and same-post registry lock verified through existing route.');
 const d=await open(samples.damaged);await d.story();await d.id('recovery-home-life').waitFor();assert.match(await d.id('recovery-home-life').innerText(),/not habitable/);await d.housing();const repair=d.id('repair-private-home-cloud_spire_suite'),card=d.id('private-home-repair-cloud_spire_suite');await card.waitFor();assert.ok(await repair.isEnabled());await d.sizes(card);const prior=await d.read();await repair.tap();await d.p.waitForFunction(({key,condition})=>JSON.parse(localStorage.getItem(key)).slot_1.state.realEstate.properties[0].condition===condition,{key,condition:samples.repair.targetCondition});const restored=await d.read();assert.equal(restored.credits,prior.credits-samples.repair.cost);assert.equal(restored.actionsRemaining,prior.actionsRemaining-samples.repair.ap);assert.equal(restored.realEstate.properties[0].id,prior.realEstate.properties[0].id);await d.section(d.p.locator('#life-residence'));const berth=d.id('housing-tier-spacer_berth');assert.ok(await berth.isEnabled());await berth.tap();await d.p.waitForFunction(key=>JSON.parse(localStorage.getItem(key)).slot_1.state.realEstate.primaryPropertyId===null,key);const independent=await d.read();assert.equal(independent.credits,restored.credits);assert.equal(independent.actionsRemaining,restored.actionsRemaining);assert.deepEqual(independent.realEstate.properties,restored.realEstate.properties);await d.p.reload();await d.resume();await d.housing();assert.equal((await d.read()).realEstate.properties[0].condition,samples.repair.targetCondition);
 await d.section(d.id('life-more-living-drawer'));await d.id('life-living-consoles-tab-everyday').tap();await d.section(d.p.locator('#deep-life-wellness'));const med=d.id('insurance-medbay_life'),hull=d.id('insurance-starship_hull'),property=d.id('insurance-property_siege');await med.waitFor();assert.ok(await med.isEnabled());assert.ok(await hull.isDisabled());assert.ok(await property.isDisabled());const beforeInsurance=await d.read();await med.tap();await d.p.waitForFunction(key=>JSON.parse(localStorage.getItem(key)).slot_1.state.deepLife.activeInsuranceIds.includes('medbay_life'),key);const covered=await d.read();assert.equal(covered.credits,beforeInsurance.credits-samples.insurance.premium);assert.equal(covered.actionsRemaining,beforeInsurance.actionsRemaining);await med.tap();await d.p.waitForFunction(key=>!JSON.parse(localStorage.getItem(key)).slot_1.state.deepLife.activeInsuranceIds.includes('medbay_life'),key);assert.equal((await d.read()).credits,covered.credits);await d.ctx.close();
 console.log('Actual private deed paid repair, 1 AP, no-deposit independent accommodation retains deed, and reload verified.');
 assert.deepEqual(errors,[]);console.log('11.4 recovery browser passed, no synthetic rewards or invented appointment.');
}finally{await browser?.close();await new Promise(r=>server.httpServer.close(r));}
