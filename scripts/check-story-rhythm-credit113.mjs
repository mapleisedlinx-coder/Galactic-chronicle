/** 10.13 production UI: exact personal note review, actual aged debt recovery,
 * negative-cash narrative, and real promotion receipt instead of merit completion. */
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createRequire} from 'node:module';
import {preview} from 'vite';
const {chromium}=createRequire(process.env.BROWSER_DEPS||import.meta.url)('playwright-core');
const port=Number(process.env.PORT||4317),origin='http://127.0.0.1:'+port,key='sw_life_sim_save_slots_v2';
const fixtures=JSON.parse(execFileSync(process.execPath,['--import','tsx','--input-type=module','-e',`
import assert from 'node:assert/strict';import {buildCatalogForEra,makeSeededRng} from './src/engine/testCatalog.ts';
import {createCharacter,ageUpYear,takeLoan,getEventById,resolveEventChoice,applyForJob,getAvailableJobOperations,executeJobOperation,migrateCharacterState} from './src/engine/engine.ts';
import {buildReplayLaunchOptions} from './src/engine/replay/index.ts';import {runSmartYears} from './src/engine/annualRoutine.ts';import {directorStories} from './src/engine/storyDirector/index.ts';import {getBankruptcyQuote} from './src/engine/creditRestructure.ts';import {getRequiredPlanetsForJob} from './src/engine/jobLocation.ts';import {checkJobEligibility} from './src/engine/simulation/employment.ts';import {checkPromotionEligibility} from './src/engine/simulation/promotions.ts';import {lifeDecisionBusy} from './src/engine/lifeAvailability.ts';import {generateFamilyBackgroundSeed} from './src/engine/familyLore.ts';import {resolveTurningPointChoice} from './src/engine/dramaticPacing.ts';import {pendingRelationshipCallback} from './src/engine/people/stories.ts';import {yearAgenda,featuredYearMoments} from './src/engine/yearAgenda.ts';
function legalEvent(s,c){if(!s.pendingEventId)return s;const ev=getEventById(c,s.pendingEventId,s)??s.pendingProceduralEvent;for(const q of ev?.choices??[]){const r=resolveEventChoice(s,q.id,c);if(r.success||!r.state.pendingEventId)return r.state;}throw Error('Could not resolve actual '+s.pendingEventId);}
const old=buildCatalogForEra('old_republic');
const base=(name)=>createCharacter(old,{name,eraId:'old_republic',startingYear:-3675,startingAge:28,factionId:'independent_civilian',speciesId:'human',homeworld:'Coruscant',sandboxRules:{difficulty:'standard',instability:0}},makeSeededRng(113001));
// Explicit controlled cash stress only; no synthetic note or term aging.
// Controlled opening liquidity permits the existing actual speculative debit
// even at its full 6,500 cr downside; no note or transaction is fabricated.
const borrow={...base('Credit review QA'),credits:2000};
let seasoned=takeLoan({...base('Credit recovery QA'),credits:0},'igbc_citizen_loan').state;
assert.equal(seasoned.debtState.activeLoans[0].principalRemaining,5000);
for(let i=0;i<3;i++){assert.ok(!lifeDecisionBusy(seasoned));seasoned=legalEvent(ageUpYear(seasoned,old,()=>.97),old);}
assert.equal(seasoned.debtState.activeLoans[0].yearsElapsed,3);assert.ok(!lifeDecisionBusy(seasoned));
assert.ok(getBankruptcyQuote(seasoned,old).allowed,getBankruptcyQuote(seasoned,old).reason);
// Loan-free negative opening is a controlled stress, not a fabricated note or proof.
const overdraftFresh={...base('Overdraft hardship QA'),credits:-1500};
assert.equal(getBankruptcyQuote(overdraftFresh,old).allowed,false);
let overdraftMature=overdraftFresh;
for(let i=0;i<3;i++){assert.equal(getBankruptcyQuote(overdraftMature,old).allowed,false);overdraftMature=legalEvent(ageUpYear(overdraftMature,old,()=>.97),old);}
const overdraftQuote=getBankruptcyQuote(overdraftMature,old);assert.ok(overdraftQuote.allowed,overdraftQuote.reason);assert.equal(overdraftQuote.totalDebt,0);assert.equal(overdraftQuote.eligibleOverdraft,1500);assert.equal(overdraftQuote.overdraftDischarged,750);assert.equal(overdraftQuote.overdraftPlan.proof.length,3);
const empire=buildCatalogForEra('reign_of_empire');
let story=runSmartYears(createCharacter(empire,buildReplayLaunchOptions('survivor',987,'standard')),1,empire).state;assert.ok(story.credits<0&&story.pendingEventId);story=legalEvent(story,empire);
const scene=directorStories(story,empire).find(x=>x.id.startsWith('director-')&&x.id!=='director-inherited');assert.ok(scene);assert.equal(scene.choices.find(q=>q.id==='decline').lock,undefined);
const family=generateFamilyBackgroundSeed(old,{characterName:'Care callback QA',eraId:'old_republic',speciesId:'human',homeworld:'Coruscant',factionId:'independent_civilian',startingAge:6,forcedStructure:'two_parents'},makeSeededRng(112));
const ward=createCharacter(old,{name:'Care callback QA',eraId:'old_republic',speciesId:'human',factionId:'independent_civilian',homeworld:'Coruscant',startingAge:6,familySeed:family,sandboxRules:{difficulty:'survival',childMortality:'off',frequency:0,instability:0}},makeSeededRng(82055));
let care=ageUpYear({...ward,stats:{...ward.stats,health:12}},old,()=>0);const guardianId=care.guardianRescue.guardianId;assert.ok(guardianId);
care=resolveTurningPointChoice(care,care.pendingTurningPoint.choices.find(x=>x.id.startsWith('stabilize/')).id,old).state;
for(let i=0;i<2;i++){const next=ageUpYear(care,old,()=>.99);assert.equal(next.age,care.age+1);care=migrateCharacterState(JSON.parse(JSON.stringify(next)),false);assert.ok(care);}
const anchor=pendingRelationshipCallback(care,care.relationships.find(r=>r.id===guardianId),old);assert.ok(anchor);
const careAgenda=yearAgenda(care,old),careMoment=careAgenda.find(x=>x.story?.payoff?.sourceId===anchor.id);assert.ok(careMoment&&featuredYearMoments(careAgenda).includes(careMoment));
const career=buildCatalogForEra('age_of_rebellion');
function qualified(j){const b=createCharacter(career,{name:'Promotion receipt QA',startingAge:28,eraId:j.era[0],factionId:j.civilianInstitution?'independent_civilian':j.faction,forceSensitive:j.requirements.force.requiredSensitive,homeworld:getRequiredPlanetsForJob(j,career)[0]?.name??'Coruscant'},()=>.4);return {...b,forceAlignment:0,forceLevel:90,stats:{health:95,morale:95,intellect:95,combat:95,charisma:95},credits:100000,actionsRemaining:12,maxActionsPerYear:12,factionRep:{...b.factionRep,[j.faction]:95}};}
const job=career.jobs.find(j=>j.rankTier===1&&j.civilianInstitution&&j.promotionPath.nextJobId&&checkJobEligibility(qualified(j),j,career).eligible);assert.ok(job);
const hired=applyForJob(qualified(job),job.id,career);assert.ok(hired.success,hired.message);
let ready={...hired.state,age:hired.state.age+7,currentYear:hired.state.currentYear+7,yearsInCurrentJob:7,promotionMerit:85,actionsRemaining:12,maxActionsPerYear:12};
// Controlled qualifying tenure/stat fixture; actual appointment and paid work, not organic lifetime.
for(const op of getAvailableJobOperations(ready,career).slice(0,3)){const work=executeJobOperation(ready,op.id,career,()=>0);assert.ok(work.success&&work.passed,work.message);ready=work.state;}
const target=job.promotionPath.nextJobId;assert.ok(checkPromotionEligibility(ready,career,target).eligible);
console.log(JSON.stringify({borrow,seasoned,overdraftFresh,overdraftMature,overdraftQuote,story,sceneId:scene.id,care,careMoment:careMoment.story.id,anchor:anchor.id,guardianId,ready,target}));
`],{encoding:'utf8',maxBuffer:12*1024*1024}));
let browser;
const server=await preview({preview:{host:'127.0.0.1',port,strictPort:true}});
const errors=[];
try{
 browser=await chromium.launch({...(process.env.CHROME_BIN?{executablePath:process.env.CHROME_BIN,args:['--no-sandbox','--disable-dev-shm-usage']}:{channel:'chrome'}),headless:true});
 async function open(state){
  const ctx=await browser.newContext({viewport:{width:390,height:844},hasTouch:true,reducedMotion:'reduce',serviceWorkers:'block'});
  await ctx.route('**/*',r=>/^(data|blob):/.test(r.request().url())||new URL(r.request().url()).origin===origin?r.continue():r.abort());
  await ctx.addInitScript(({key,state})=>{Math.random=()=>.99;if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify({slot_1:{slotId:'slot_1',state,updatedAt:new Date().toISOString()}}));},{state,key});
  const p=await ctx.newPage();p.setDefaultTimeout(30000);p.on('pageerror',e=>errors.push(e.message));const id=n=>p.getByTestId(n);
  const read=()=>p.evaluate(key=>JSON.parse(localStorage.getItem(key)).slot_1.state,key);
  const resume=async()=>{await id('title-continue-btn').tap();await id('life-story').waitFor();};
  const credit=async()=>{
   await id('mobile-command-sheet-btn').tap();await id('command-sheet-search').fill('Credit & debt');await id('quick-jump-item-jump-debt').tap();
   const panel=id('adult-credit-sinks-panel');
   // Find opens the collapsed section asynchronously after the tab mounts.
   // Do not tap its header mid-reveal: that can close the section just opened
   // by wayfinding. The actual balance must become visible through Find alone.
   await p.locator('[data-testid="adult-credit-sinks-panel"][data-collapsed="false"]').waitFor({state:'visible'});
   await id('credit-current-balance').waitFor({state:'visible'});
   assert.equal(await panel.getAttribute('data-collapsed'),'false');return panel;
  };
  const career=async()=>{await id('mobile-tab-path').tap();if(await id('path-subtab-duty').isVisible())await id('path-subtab-duty').tap();};
  const waitRevision=(rev)=>p.waitForFunction(({key,rev})=>(JSON.parse(localStorage.getItem(key)).slot_1.state.debtState?.creditBook?.revision??0)>rev,{key,rev});
  await p.goto(origin);await resume();return {ctx,p,id,read,resume,credit,career,waitRevision};
 }
 async function sizes(t,card,selector){for(const width of [320,390,1280]){await t.p.setViewportSize({width,height:844});assert.ok(await t.p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'page '+width);assert.ok(await card.evaluate(e=>e.scrollWidth<=e.clientWidth+1),'card '+width);assert.ok(await card.locator(selector).evaluateAll(bs=>bs.length>0&&bs.every(b=>b.getBoundingClientRect().height>=44&&b.getBoundingClientRect().width>=44)),'touch '+width);}await t.p.setViewportSize({width:390,height:844});}
 // Credit actions use exact signed note and book revision. Cancel and stale
 // quote are inert, actual paid note preserves source ID across reload.
 const a=await open(fixtures.borrow);const panel=await a.credit();const before=await a.read();
 await a.id('take-loan-igbc_citizen_loan').tap();await a.id('credit-note-review').waitFor();await sizes(a,a.id('credit-note-review'),'button');await a.id('credit-note-cancel').tap();assert.deepEqual(await a.read(),before);
 await a.id('take-loan-igbc_citizen_loan').tap();await a.id('credit-note-confirm').tap();await a.waitRevision(0);const borrowed=await a.read(),loan=borrowed.debtState.activeLoans[0];assert.equal(loan.source,'ordinary-note');assert.equal(loan.principalRemaining,5000);assert.equal(borrowed.credits-before.credits,5000);assert.equal(borrowed.actionsRemaining,before.actionsRemaining);
 await a.id('repay-quarter-igbc_citizen_loan').tap();const sink=a.id('credit-sink-btn-adult_spice_futures');assert.ok(await sink.isEnabled());await sink.tap();await a.p.waitForFunction(({key,credits})=>JSON.parse(localStorage.getItem(key)).slot_1.state.credits!==credits,{key,credits:borrowed.credits});const changed=await a.read();assert.ok(await a.id('credit-note-confirm').isDisabled(),'stale quote must be visibly disabled');await a.id('credit-note-cancel').tap();assert.deepEqual(await a.read(),changed);
 await a.id('repay-quarter-igbc_citizen_loan').tap();await a.id('credit-note-confirm').tap();await a.waitRevision(borrowed.debtState.creditBook.revision);const paid=await a.read();assert.equal(paid.debtState.activeLoans[0].loanId,loan.loanId);assert.equal(paid.debtState.activeLoans[0].principalRemaining,3750);assert.equal(changed.credits-paid.credits,1250);
 await a.p.reload();await a.resume();await a.credit();await a.id('credit-last-action').waitFor();assert.equal((await a.read()).debtState.activeLoans[0].loanId,loan.loanId);await a.ctx.close();
 // Actual note aged three real years; hardship relief leaves signed cash
 // and a remaining note, doesn't mint money or sell collateral.
 const b=await open(fixtures.seasoned);await b.credit();const stressed=await b.read();assert.equal(stressed.debtState.activeLoans[0].yearsElapsed,3);await b.id('credit-collection-notice').waitFor();const review=b.id('credit-restructuring-review');assert.ok(await review.isEnabled());await review.tap();await sizes(b,b.id('credit-restructuring-confirmation'),'button');await b.id('credit-restructuring-cancel').tap();assert.deepEqual(await b.read(),stressed);
 await review.tap();await b.id('credit-restructuring-confirm').tap();await b.waitRevision(stressed.debtState.creditBook.revision);const cured=await b.read();const receipt=cured.debtState.creditBook.lastAction;assert.equal(receipt.kind,'restructure');assert.ok(receipt.forgiven>0&&receipt.closingPrincipal>0);assert.equal(receipt.openingPrincipal-receipt.paid-receipt.forgiven,receipt.closingPrincipal);assert.equal(cured.credits,stressed.credits-receipt.cashOut);assert.equal(cured.actionsRemaining,stressed.actionsRemaining);assert.equal(cured.debtState.activeLoans[0].loanId,stressed.debtState.activeLoans[0].loanId);assert.ok(cured.debtState.activeLoans[0].restructure);
 await b.id('credit-open-ledger').tap();await b.id('pre-year-ledger-modal').waitFor();await b.id('ledger-credit-recovery').waitFor();const bond=b.id('ledger-issue-warbond');assert.ok(await bond.isEnabled());await bond.tap();await b.id('ledger-warbond-review').waitFor();await sizes(b,b.id('ledger-warbond-review'),'button');await b.id('ledger-warbond-cancel').tap();assert.deepEqual(await b.read(),cured);
 await bond.tap();await b.id('ledger-warbond-confirm').tap();await b.waitRevision(cured.debtState.creditBook.revision);const bonded=await b.read();const bondNote=bonded.debtState.activeLoans.find(l=>l.source==='emergency-war-bond');assert.ok(bondNote);assert.equal(bonded.credits-cured.credits,1500);assert.equal(bonded.debtState.creditBook.lastAction.issued,1800);assert.equal(bondNote.principalRemaining,1800);assert.equal(bonded.actionsRemaining,cured.actionsRemaining);assert.ok(await bond.isDisabled());await b.id('close-pre-year-ledger').tap();await b.ctx.close();
 console.log('Actual borrowed note, exact cancel and stale quote, voluntary payment, seasoned partial restructuring and exact emergency treasury note verified.');
 // No-note hardship is not eligible from a single negative balance. After
 // three actual annual deficit receipts, exact partial discharge is noncash.
 const newDeficit=await open(fixtures.overdraftFresh);await newDeficit.credit();await newDeficit.id('credit-overdraft-status').waitFor();assert.match(await newDeficit.id('credit-overdraft-status').innerText(),/0\/3 consecutive years/);assert.ok(await newDeficit.id('credit-restructuring-review').isDisabled());assert.equal(await newDeficit.id('active-loans-list').count(),0);await newDeficit.ctx.close();
 const overdraft=await open(fixtures.overdraftMature);await overdraft.credit();const owed=await overdraft.read(),oq=fixtures.overdraftQuote;const status=overdraft.id('credit-overdraft-status');assert.match(await status.innerText(),/3\/3 consecutive years/);assert.equal(await overdraft.id('active-loans-list').count(),0);
 const file=overdraft.id('credit-restructuring-review');assert.ok(await file.isEnabled());await file.focus();await file.press('Enter');const terms=overdraft.id('credit-overdraft-plan-review');await terms.waitFor();await overdraft.p.waitForFunction(()=>document.activeElement?.textContent==='Review your exact household restructuring terms');assert.match(await terms.innerText(),/Noncash discharge 750 cr/);assert.match(await terms.innerText(),/25% of positive recurring disposable income/);await terms.locator('summary').tap();assert.equal(await terms.locator('details p').count(),3);await sizes(overdraft,overdraft.id('credit-restructuring-confirmation'),'button');await overdraft.id('credit-restructuring-cancel').tap();await overdraft.p.waitForFunction(()=>document.activeElement?.getAttribute('data-testid')==='credit-restructuring-review');assert.deepEqual(await overdraft.read(),owed);
 await file.tap();await overdraft.id('credit-restructuring-confirm').tap();await overdraft.waitRevision(owed.debtState.creditBook.revision);const relieved=await overdraft.read(),rr=relieved.debtState.creditBook.lastAction;assert.equal(rr.kind,'restructure');assert.equal(rr.cashIn,0);assert.equal(rr.cashOut,0);assert.equal(rr.issued,0);assert.equal(rr.forgiven,0);assert.equal(rr.closingPrincipal,0);assert.equal(rr.overdraftDischarged,oq.overdraftDischarged);assert.equal(relieved.credits,oq.closingCredits);assert.ok(relieved.credits<0);assert.equal(relieved.credits,owed.credits+rr.overdraftDischarged);assert.equal(relieved.actionsRemaining,owed.actionsRemaining);assert.equal(relieved.debtState.activeLoans.length,0);assert.deepEqual(rr.loanIds,[]);
 assert.match(await status.innerText(),/Protected portion now/);assert.ok(await file.isDisabled());await overdraft.id('credit-last-action').locator('summary').tap();assert.match(await overdraft.id('credit-last-action').innerText(),/Noncash overdraft discharge 750 cr/);
 await overdraft.id('credit-open-ledger').tap();await overdraft.id('ledger-overdraft-status').waitFor();assert.match(await overdraft.id('ledger-overdraft-status').innerText(),/Covered interest grace/);await overdraft.id('close-pre-year-ledger').tap();await overdraft.p.reload();await overdraft.resume();await overdraft.credit();assert.match(await overdraft.id('credit-overdraft-status').innerText(),/Protected portion now/);assert.equal((await overdraft.read()).credits,relieved.credits);assert.equal((await overdraft.read()).debtState.creditBook.lastAction.revision,rr.revision);await overdraft.ctx.close();
 // An actual emergency borrowing action invalidates the earlier overdraft
 // quote and prevents same-year filing; no stale confirmation can settle.
 const staleOverdraft=await open(fixtures.overdraftMature);await staleOverdraft.credit();await staleOverdraft.id('credit-restructuring-review').tap();await staleOverdraft.id('credit-open-ledger').tap();await staleOverdraft.id('ledger-issue-warbond').tap();await staleOverdraft.id('ledger-warbond-confirm').tap();await staleOverdraft.waitRevision(owed.debtState.creditBook.revision);await staleOverdraft.id('close-pre-year-ledger').tap();const changedOverdraft=await staleOverdraft.read();assert.ok(await staleOverdraft.id('credit-restructuring-confirm').isDisabled());await staleOverdraft.id('credit-restructuring-cancel').tap();assert.deepEqual(await staleOverdraft.read(),changedOverdraft);assert.ok(await staleOverdraft.id('credit-restructuring-review').isDisabled());assert.match(await staleOverdraft.id('credit-restructuring-panel').innerText(),/Newly borrowed funds cannot be restructured in the same year/);await staleOverdraft.ctx.close();
 console.log('Actual loan-free three-year overdraft, exact noncash filing, protected interest terms and stale emergency borrowing reviewed and persisted.');
 // Actual negative-cash director choice; skip reading doesn't spend time,
 // explicit decline closes only this real offered story and archives it.
 const d=await open(fixtures.story);const scene=fixtures.sceneId,beforeStory=await d.read();assert.ok(beforeStory.credits<0);await d.id('year-picker').selectOption('story/'+scene);const card=d.id('story-'+scene);await card.waitFor();await sizes(d,card,'button:visible');const defer=d.id('story-read-later');if(await defer.isVisible()){await defer.tap();assert.deepEqual(await d.read(),beforeStory);await d.id('year-picker').selectOption('story/'+scene);}
 const choice=d.id('answer-'+scene+'-decline');assert.ok(await choice.isEnabled());await choice.tap();await d.p.waitForFunction(key=>JSON.parse(localStorage.getItem(key)).slot_1.state.storyDirector?.arcs?.some(a=>a.disposition?.reason==='declined'),key);const closed=await d.read();assert.equal(closed.credits,beforeStory.credits);assert.equal(closed.actionsRemaining,beforeStory.actionsRemaining);const archive=d.id('director-archive');await archive.locator(':scope > summary').tap();await d.id('director-archived-disposition').waitFor();assert.match(await archive.innerText(),/Declined · archived/);await d.p.reload();await d.resume();assert.equal((await d.read()).storyDirector.arcs.find(a=>a.disposition?.reason==='declined').closed,true);await d.ctx.close();
 console.log('Actual negative-balance optional narrative, inert browse and explicit real archive verified.');
 // A real childhood emergency later returns as an optional, source-bound
 // conversation. Actual present-point branch receives its own answer; parent
 // slot retains the earlier opportunity and all cash/AP.
 const f=await open(fixtures.care),moment=fixtures.careMoment,original=await f.read();const featured=f.id('featured-moment-story/'+moment);await featured.waitFor();assert.equal(await featured.getAttribute('data-payoff'),'true');assert.equal(await featured.getAttribute('data-due'),'false');assert.equal(await featured.getAttribute('data-category'),'relationships');await featured.tap();await f.id('story-payoff-caption').waitFor();
 const later=f.id('story-read-later');if(await later.isVisible())await later.tap();assert.deepEqual(await f.read(),original);
 await f.id('overview-lens-archives').tap();await f.id('subsystem-drawer').waitFor();if(await f.id('drawer-filter-all').getAttribute('aria-pressed')!=='true')await f.id('drawer-filter-all').tap();await f.id('butterfly').tap();await f.id('bf-point-0').waitFor();await f.id('bf-name').fill('Care callback fork');await f.id('bf-create').tap();await f.id('bf-play-slot_2').waitFor();
 const forkRead=()=>f.p.evaluate(key=>JSON.parse(localStorage.getItem(key)).slot_2.state,key);await f.p.waitForFunction(key=>!!JSON.parse(localStorage.getItem(key)).slot_2?.state.timeline?.id,key);const branch=await forkRead();assert.equal(branch.currentYear,original.currentYear);await f.id('bf-play-slot_2').tap();await f.id('mobile-tab-self').tap();await f.id('life-subtab-overview').tap();await f.id('life-story').waitFor();await featured.waitFor();await featured.tap();const listen=f.id('answer-'+moment+'-listen');assert.ok(await listen.isEnabled());await listen.tap();await f.p.waitForFunction(({key,guardianId,anchor})=>JSON.parse(localStorage.getItem(key)).slot_2.state.relationships.find(r=>r.id===guardianId).personalBond.callbackReceipts?.some(r=>r.anchorId===anchor),{key,guardianId:fixtures.guardianId,anchor:fixtures.anchor});const recalled=await forkRead();assert.equal(recalled.credits,branch.credits);assert.equal(recalled.actionsRemaining,branch.actionsRemaining);assert.deepEqual(await f.read(),original);await f.ctx.close();
 console.log('Actual childhood callback is due-first optional, and real same-year fork has an isolated receipt.');
 // Controlled qualifying tenure and actual appointment/work fixture, then
 // real in-UI promotion. Readiness cannot complete the pin by itself.
 const e=await open(fixtures.ready);await e.career();await e.id('promotion-goal-pin').tap();await e.p.waitForFunction(key=>!!JSON.parse(localStorage.getItem(key)).slot_1.state.promotionGoal,key);const pinned=await e.read(),mile=e.id('promotion-milestone-card');await mile.waitFor();assert.equal(await mile.getAttribute('data-status'),'ready');assert.ok(!pinned.promotionGoal.completed);
 const promote=e.id('promote-branch-btn-'+fixtures.target);await promote.waitFor();assert.ok(await promote.isEnabled());await promote.tap();await e.p.waitForFunction(({key,target})=>JSON.parse(localStorage.getItem(key)).slot_1.state.currentJobId===target,{key,target:fixtures.target});const advanced=await e.read();assert.equal(advanced.promotionGoal.completed.to.jobId,fixtures.target);
 const commend=e.id('promotion-commendation-confirm-btn');if(await commend.isVisible())await commend.tap();await mile.waitFor();assert.equal(await mile.getAttribute('data-status'),'complete');await e.id('promotion-goal-repin').tap();await e.p.waitForFunction(key=>!!JSON.parse(localStorage.getItem(key)).slot_1.state.promotionGoal&&!JSON.parse(localStorage.getItem(key)).slot_1.state.promotionGoal.completed,key);await e.ctx.close();
 assert.deepEqual(errors,[]);console.log('10.13 actual credit recovery, story archive, earned promotion and 320/390/1280 touch browser passed.');
}finally{await browser?.close();await new Promise(r=>server.httpServer.close(r));}
