// 11.6 actual direct ruler entry, public/council/policy receipts, fiscal
// hardship, ordinary private life and exact current office limits.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {execFileSync} from 'node:child_process';
import {preview} from 'vite';
const {chromium}=createRequire(process.env.BROWSER_DEPS||import.meta.url)('playwright-core');
const port=Number(process.env.PORT||4356),origin='http://127.0.0.1:'+port,key='sw_life_sim_save_slots_v2',errors=[];
const fixtures=JSON.parse(execFileSync(process.execPath,['--import','tsx','--input-type=module','-e',`
import assert from 'node:assert/strict';
import {createCharacter,travelToPlanet,applyForJob,checkJobEligibility} from './src/engine/engine.ts';
import {buildReplayLaunchOptions} from './src/engine/replay/setup.ts';
import {buildCatalogForEra,makeSeededRng} from './src/engine/testCatalog.ts';
import {governingAppointment} from './src/engine/governance/historicalAuthority.ts';
import {withPreviouslyHeldJob,acknowledgeCareerCeremony} from './src/testing/careerProofFixture.ts';
import {applySupremacyAscensionAck} from './src/engine/governance/supremacy.ts';
import {getSovereignTreasuryView} from './src/engine/sovereignScenario/treasury.ts';
const c=buildCatalogForEra('reign_of_empire'),s=createCharacter(c,buildReplayLaunchOptions('sovereign_emperor',11601,'standard','Actual separated office',{situation:'established'}),makeSeededRng(11601));assert.ok(governingAppointment(s,c));
const landed=travelToPlanet(s,'naboo',c,()=>.99);assert.ok(landed.success,landed.message);assert.equal(landed.state.currentPlanetId,'naboo');assert.ok(landed.state.credits<s.credits);assert.deepEqual(landed.state.sovereignTreasury,s.sovereignTreasury);assert.equal(governingAppointment(landed.state,c),undefined);
// Explicit malformed-save negative, not an organic gameplay claim.
const invalid={...s,sovereignScenario:{...s.sovereignScenario,owner:'another-life'}};assert.equal(governingAppointment(invalid,c),undefined);
// Controlled former rank and genuine current lawful reapplication; no
// forged open appointment, public allocation or earned promotion is inserted.
const job=c.jobs.find(j=>j.id==='re_imp_pol_grand_vizier_t20'),base=createCharacter(c,{name:'Actual earned office QA',eraId:'reign_of_empire',speciesId:'human',startingAge:30,startingYear:-14,homeworld:'Coruscant',factionId:'galactic_empire',sandboxRules:{difficulty:'standard',instability:0}},()=>.5);
const qualified=withPreviouslyHeldJob({...base,age:50,credits:500000,stats:{health:95,morale:95,intellect:100,combat:100,charisma:100},factionRep:{...base.factionRep,galactic_empire:100},completedEducationIds:job.requirements.education?[job.requirements.education]:[]},job);
assert.ok(checkJobEligibility(qualified,job,c).eligible);const hired=applyForJob(qualified,job.id,c);assert.ok(hired.success,hired.message);const earned=applySupremacyAscensionAck(acknowledgeCareerCeremony(hired.state,c),c,()=>.99).state;assert.equal(governingAppointment(earned,c).source,'earned');assert.equal(getSovereignTreasuryView(earned,c).cash,0);
console.log(JSON.stringify({remote:landed.state,invalid,earned}));
`],{encoding:'utf8',maxBuffer:12*1024*1024}));
const server=await preview({preview:{host:'127.0.0.1',port,strictPort:true}});let browser;
const cents=s=>Number(s.replace(/[^\d.-]/g,''));
try{
 browser=await chromium.launch({headless:true,...(process.env.CHROME_BIN?{executablePath:process.env.CHROME_BIN}:{channel:'chrome'}),args:['--no-sandbox','--disable-dev-shm-usage']});
 async function open(state,rejected=false){
  const ctx=await browser.newContext({viewport:{width:390,height:844},hasTouch:true,reducedMotion:'reduce',serviceWorkers:'block'});
  await ctx.route('**/*',r=>/^(data|blob):/.test(r.request().url())||new URL(r.request().url()).origin===origin?r.continue():r.abort());
  await ctx.addInitScript(({key,state})=>{Math.random=()=>.01;if(state&&!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify({slot_1:{slotId:'slot_1',updatedAt:new Date().toISOString(),state}}));},{key,state:state??null});
  const p=await ctx.newPage();p.setDefaultTimeout(30000);p.on('pageerror',e=>errors.push(e.message));const id=n=>p.getByTestId(n),read=()=>p.evaluate(key=>JSON.parse(localStorage.getItem(key)).slot_1.state,key);
  const tap=async(el)=>{await el.waitFor({state:'visible'});await el.evaluate(e=>e.scrollIntoView({block:'center',inline:'nearest'}));await el.tap();};
  const details=async(el)=>{await el.waitFor();if(!await el.evaluate(e=>e.open))await tap(el.locator('summary'));};
  const sizes=async(card)=>{for(const width of [320,390,720,960,1280]){await p.setViewportSize({width,height:844});await card.waitFor();assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'page horizontal overflow '+width);assert.ok(await card.evaluate(e=>e.scrollWidth<=e.clientWidth+1),'room overflow '+width);assert.ok(await card.locator('button:visible').evaluateAll(bs=>bs.every(b=>b.getBoundingClientRect().height>=44&&b.getBoundingClientRect().width>=44)),'room touch surface '+width);}await p.setViewportSize({width:390,height:844});};
  const resume=async()=>{await tap(id('title-continue-btn'));await p.locator('[data-testid="life-story"]:visible,[data-testid="sovereign-command-room"]:visible').first().waitFor({state:'visible'});};
  const room=id('sovereign-command-room');
  const enterRoom=async()=>{if(await room.isVisible())return;await tap(id('mobile-tab-path'));const ops=id('path-subtab-supremacy');if(await ops.isVisible())await tap(ops);else {const launch=id('open-sovereignty-tab-btn');if(await launch.isVisible())await tap(launch);}if(await room.count())await room.waitFor();};
  await p.goto(origin);await id('title-new-life-btn').waitFor();if(state&&!rejected)await resume();
  return {ctx,p,id,read,tap,details,sizes,resume,room,enterRoom};
 }
 async function start(template){
  const t=await open();assert.ok(await t.id('title-new-life-btn').isVisible());assert.equal(await t.id('title-new-life-btn').getAttribute('data-primary'),'true');await t.tap(t.id('open-ruler-mode-btn'));
  await t.id('ruler-templates-section').waitFor();assert.ok(await t.p.evaluate(()=>Boolean(document.querySelector('[data-testid="ruler-templates-section"]').compareDocumentPosition(document.querySelector('[data-testid="replay-journeys-section"]'))&Node.DOCUMENT_POSITION_FOLLOWING)));
  await t.tap(t.id('replay-template-card-'+template));await t.id('replay-seed-input').fill('11601');await t.id('replay-difficulty-select').selectOption('survival');
  const balances=[];
  for(const situation of ['established','fragile','inherited-crisis']){await t.tap(t.id('ruler-situation-'+situation));await t.id('replay-start-preview').waitFor();assert.ok(await t.id('replay-launch-btn').isEnabled());balances.push(cents(await t.id('replay-preview-public-cash').innerText()));}
  assert.ok(balances[0]>balances[1]&&balances[1]>balances[2]);await t.tap(t.id('replay-launch-btn'));await t.tap(t.id('launch-slot-slot_1'));await t.tap(t.id('launch-confirm-btn'));await t.room.waitFor();const s=await t.read();assert.equal(s.sovereignTreasury.balance.cash,balances[2]);assert.equal(s.sovereignScenario.situation,'inherited-crisis');assert.equal(s.highestRankTier,1);assert.equal(cents(await t.id('sovereign-private-cash').innerText()),s.credits);assert.equal(cents(await t.id('sovereign-public-cash').innerText()),s.sovereignTreasury.balance.cash);await t.sizes(t.room);console.log('Actual ruler launch '+template+' and five-width room passed');
  await t.id('sovereign-council').waitFor();for(const [i,role] of ['advisor','comptroller'].entries()){const name=s.relationships.find(p=>p.id===s.sovereignScenario.councilIds[i]).name;assert.equal(await t.id('sovereign-council-name-'+role).innerText(),name);assert.ok(await t.id('sovereign-council-proposal-'+role).isVisible());}
  return t;
 }
 async function spend(t,button,cost,source,ap=1){
  const before=await t.read();assert.ok(await button.isEnabled(),source);await t.tap(button);await t.p.waitForFunction(({key,source})=>JSON.parse(localStorage.getItem(key)).slot_1.state.sovereignTreasury.history.some(r=>r.kind==='expense'&&r.sourceId===source),{key,source});const after=await t.read();assert.equal(after.credits,before.credits);assert.equal(after.sovereignTreasury.balance.cash,before.sovereignTreasury.balance.cash-cost);assert.equal(after.actionsRemaining,before.actionsRemaining-ap);assert.equal(after.highestRankTier,1);return after;
 }
 async function treasury(t,action){
  const before=await t.read(),button=t.id('sovereign-public-action-'+action);assert.ok(await button.isEnabled(),action);await t.tap(button);await t.id('sovereign-public-review').waitFor();await t.tap(t.id('sovereign-public-confirm'));await t.p.waitForFunction(({key,action})=>JSON.parse(localStorage.getItem(key)).slot_1.state.sovereignTreasury.history.some(x=>x.kind==='action'&&x.id===action),{key,action});return {before,after:await t.read()};
 }
 const imperial=await start('sovereign_emperor');
 await imperial.details(imperial.id('sovereign-diplomatic-channels'));await imperial.id('sovereign-open-summit').waitFor();assert.ok(await imperial.id('sovereign-open-summit').isEnabled(),'actual direct ruler summit access');{
  await imperial.tap(imperial.id('sovereign-open-summit'));const modal=imperial.id('diplomatic-summit-modal');await modal.waitFor();const host=imperial.id('summit-exact-host-terms');await host.waitFor();assert.match(await host.innerText(),/Public treasury/);assert.match(await modal.innerText(),/no (?:household|private) dividend/i);await imperial.tap(imperial.id('diplomatic-summit-close-btn'));await modal.waitFor({state:'hidden'});
 }
 const agenda=imperial.id('sovereign-agenda-choice-patronage_accord'),cost=-Number(await agenda.getAttribute('data-public-delta'));assert.ok(cost>0);
 await spend(imperial,imperial.id('enact-sovereign-agenda-patronage_accord'),cost,'agenda:patronage_accord');await imperial.id('yearly-sovereign-agenda-resolved').waitFor();console.log('Actual signed public agenda settled');
 await imperial.details(imperial.id('sovereign-council').locator('details'));const cb=imperial.id('sovereign-council-choice-hear'),cBefore=await imperial.read();assert.ok(await cb.isEnabled());await imperial.tap(cb);await imperial.p.waitForFunction(({key,ap})=>JSON.parse(localStorage.getItem(key)).slot_1.state.actionsRemaining===ap-1,{key,ap:cBefore.actionsRemaining});const heard=await imperial.read();assert.equal(heard.credits,cBefore.credits);assert.deepEqual(heard.sovereignTreasury,cBefore.sovereignTreasury);assert.ok(heard.sovereignCouncil);console.log('Actual council hearing settled without cash');
 const mandates=imperial.id('mythic-sovereign-powers');await imperial.details(mandates);await spend(imperial,imperial.id('sovereign-public-mandate-multi_system_concord'),9000,'mythic:multi_system_concord');console.log('Actual scoped public mandate settled');
 const clinic=await treasury(imperial,'clinic-support');assert.equal(clinic.before.sovereignTreasury.balance.cash-clinic.after.sovereignTreasury.balance.cash,5000);assert.equal(clinic.after.credits,clinic.before.credits);
 await imperial.id('sovereign-last-public-expense').waitFor();assert.equal(await imperial.id('sovereign-last-public-expense').getAttribute('data-source-id'),'mythic:multi_system_concord');
 await imperial.tap(imperial.id('sovereign-private-life'));await imperial.id('life-overview').waitFor();assert.equal((await imperial.read()).sovereignScenario.endedYear,undefined);await imperial.enterRoom();await imperial.room.waitFor();await imperial.p.reload();await imperial.resume();await imperial.enterRoom();await imperial.room.waitFor();assert.equal((await imperial.read()).credits,clinic.after.credits);assert.equal((await imperial.read()).sovereignTreasury.balance.cash,clinic.after.sovereignTreasury.balance.cash);
 await imperial.tap(imperial.id('sovereign-exit-review'));await imperial.tap(imperial.id('sovereign-exit-cancel'));const old=await imperial.read();await imperial.tap(imperial.id('sovereign-exit-review'));await imperial.tap(imperial.id('sovereign-exit-confirm'));await imperial.p.waitForFunction(key=>JSON.parse(localStorage.getItem(key)).slot_1.state.sovereignScenario.endedYear!==undefined,key);const retired=await imperial.read();assert.equal(retired.currentJobId,null);assert.equal(retired.credits,old.credits);assert.deepEqual(retired.sovereignTreasury.balance,old.sovereignTreasury.balance);assert.deepEqual(retired.sovereignTreasury.history,old.sovereignTreasury.history);await imperial.id('sovereign-archive-panel').waitFor();assert.equal(await imperial.id('sovereign-public-mandate-multi_system_concord').count(),0);await imperial.p.reload();await imperial.resume();await imperial.id('sovereign-archive-panel').waitFor();assert.equal((await imperial.read()).currentJobId,null);await imperial.ctx.close();console.log('Imperial actual public agenda, independent council, signed mandate, local services, private life, voluntary departure and reload passed.');
 // Republic Survival inherited crisis: actual one paid statecraft choice
 // consumes its discretionary reserve; no public money can be drawn from household.
 const republic=await start('sovereign_chancellor');const deck=republic.id('sovereignty-statecraft-section');await deck.waitFor();if(await deck.getAttribute('data-collapsed')==='true')await republic.tap(deck.locator(':scope > button').first());
 const card=republic.id('sovereignty-statecraft-card-commission_orbital_defense');await card.waitFor();const publicCost=Number(await card.getAttribute('data-public-cost'));assert.ok(publicCost>0);
 await spend(republic,republic.id('sovereignty-statecraft-btn-commission_orbital_defense'),publicCost,'sovereignty:commission_orbital_defense');
 const remaining=Number(await republic.id('sovereign-public-spendable').getAttribute('data-value'));assert.ok(remaining<2500);assert.ok(await republic.id('sovereign-public-action-clinic-support').isDisabled());assert.ok(await republic.id('sovereignty-statecraft-btn-convene_sector_assembly').isDisabled());assert.ok(await republic.id('enact-sovereign-agenda-subsidize_convoys').isDisabled());
 const deferBefore=await republic.read();await republic.tap(republic.id('enact-sovereign-agenda-defer'));await republic.id('yearly-sovereign-agenda-resolved').waitFor();const deferred=await republic.read();assert.equal(deferred.credits,deferBefore.credits);assert.equal(deferred.actionsRemaining,deferBefore.actionsRemaining);assert.equal(deferred.sovereignTreasury.balance.cash,deferBefore.sovereignTreasury.balance.cash);
 const reform=await treasury(republic,'fiscal-reform');assert.equal(reform.after.credits,reform.before.credits);assert.equal(reform.after.sovereignTreasury.balance.cash,reform.before.sovereignTreasury.balance.cash);assert.ok(await republic.id('sovereign-public-forecast').count());await republic.details(republic.id('sovereign-public-forecast'));assert.match(await republic.id('sovereign-public-forecast').innerText(),/Fiscal reform revenue/);assert.match(await republic.id('sovereign-public-forecast').innerText(),/Fiscal reform savings/);
 await republic.ctx.close();console.log('Republic made actual reserve-constrained public policy, blocked unaffordable alternatives, deferred without AP/cash, adopted real fiscal reform with no private payment.');
 // Exact paid personal travel places the ruler outside their governing seat.
 // Corrupt owner fixture intentionally tests fail-closed missing authority.
 for(const [label,s] of Object.entries(fixtures).filter(([label])=>label==='remote')){const t=await open(s),arrival=t.id('world-arrival-vignette-modal');if(await arrival.isVisible()){const continueArrival=t.id('world-arrival-choice-arrival_continue');await continueArrival.tap();await arrival.waitFor({state:'hidden'});}await t.enterRoom();assert.equal(await t.p.locator('[data-testid^="sovereign-public-action-"]:visible').count(),0);assert.equal(await t.p.locator('[data-testid^="enact-sovereign-agenda-"]:visible').count(),0);assert.equal(await t.p.locator('[data-testid^="sovereign-public-mandate-"]:visible').count(),0);await t.tap(t.id('mobile-tab-self'));await t.id('life-overview').waitFor();await t.ctx.close();console.log('Public controls absent with '+label+' office; ordinary life reachable.');}
 const invalid=await open(fixtures.invalid,true);await invalid.id('title-new-life-btn').waitFor();assert.equal(await invalid.id('title-continue-btn').count(),0);assert.equal(await invalid.p.locator('[data-testid^="sovereign-public-action-"]:visible').count(),0);assert.equal(await invalid.id('sovereign-command-room').count(),0);assert.ok(await invalid.id('title-new-life-btn').isEnabled());await invalid.ctx.close();console.log('Malformed foreign office provenance rejected from title; ordinary New Life remains available.');
 const earned=await open(fixtures.earned);await earned.enterRoom();await earned.room.waitFor();const wage=earned.id('sovereign-wage-source');await wage.waitFor();assert.match(await wage.innerText(),/existing documented employer wage.*private household ledger/);assert.equal(cents(await earned.id('sovereign-public-cash').innerText()),0);assert.equal(cents(await earned.id('sovereign-private-cash').innerText()),fixtures.earned.credits);assert.equal((await earned.read()).currentJobId,fixtures.earned.currentJobId);assert.ok(await earned.id('sovereign-exit-review').isEnabled());await earned.ctx.close();console.log('Actual earned current reapplication office: zero opening public account, distinct existing private wage and lawful exit review verified.');
 assert.deepEqual(errors,[]);console.log('11.6 actual ruler UX, scoped public economics, council, personal exit and five responsive widths passed.');
}finally{await browser?.close();await new Promise(r=>server.httpServer.close(r));}
