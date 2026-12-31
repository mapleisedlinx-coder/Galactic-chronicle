/** 10.8: real employment, capital transfer and local-project decisions on touch. */
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {preview} from 'vite';
const {chromium}=createRequire(process.env.BROWSER_DEPS||import.meta.url)('playwright-core');
const port=Number(process.env.PORT||4281), origin='http://127.0.0.1:'+port;
const server=await preview({preview:{host:'127.0.0.1',port,strictPort:true}});
const key='sw_life_sim_save_slots_v2';
let browser;
try{
 browser=await chromium.launch({...(process.env.CHROME_BIN?{executablePath:process.env.CHROME_BIN,args:['--no-sandbox','--disable-dev-shm-usage']}:{channel:'chrome'}),headless:true});
 const fixture=JSON.parse(await readFile('scripts/fixtures/fleet.json','utf8'));
 const base={...fixture,name:'Enterprise QA',age:28,currentJobId:null,factionId:'independent_civilian',highestRankTier:1,yearsInCurrentJob:0,promotionMerit:0,credits:100000,actionsRemaining:6,maxActionsPerYear:6,annualApLedger:undefined,stats:{health:99,intellect:95,charisma:95,combat:80,morale:90},factionRep:{...fixture.factionRep,independent_civilian:90},fleetCommand:null,activeInjury:null,activeSieges:[],pendingEventId:null,pendingTransitionId:null,pendingPromotionOffer:null,pendingCareerMilestoneId:null,pendingTurningPoint:null,pendingProceduralEvent:null,livingGalaxy5:undefined,relationships:[],careerHistory:[],alive:true,prison:null,businessEmpire:undefined,ownedVenues:[],settlements:undefined};
 const errors=[];
 async function create(extra={}){
  const context=await browser.newContext({viewport:{width:390,height:844},hasTouch:true,reducedMotion:'reduce',serviceWorkers:'block'});
  await context.route('**/*',r=>/^(data|blob):/.test(r.request().url())||new URL(r.request().url()).origin===origin?r.continue():r.abort());
  await context.addInitScript(({key,life})=>{Math.random=()=>.99;if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify({slot_1:{slotId:'slot_1',updatedAt:new Date().toISOString(),state:life}}));},{key,life:{...base,...extra}});
  const page=await context.newPage(); page.setDefaultTimeout(25000); page.on('pageerror',e=>errors.push(e.message));
  const id=n=>page.getByTestId(n), read=()=>page.evaluate(key=>JSON.parse(localStorage.getItem(key)).slot_1.state,key);
  const resume=async()=>{await id('title-continue-btn').tap();await id('life-story').waitFor();};
  const reload=async()=>{await page.reload();await resume();};
  const path=async(name)=>{await id('mobile-tab-path').tap();await id('path-subtab-'+name).tap();};
  const expand=async(name)=>{const l=id(name);await l.waitFor();if(await l.getAttribute('data-collapsed')==='true')await l.locator('button').first().tap();return l;};
  const advance=async()=>{const old=await read();await id('mobile-ageup-btn').tap();if(await id('year-preview').isVisible())await id('review-advance').tap();await page.waitForFunction(({key,y})=>JSON.parse(localStorage.getItem(key)).slot_1.state.currentYear===y+1,{key,y:old.currentYear});return read();};
  await page.goto(origin);await resume();return {context,page,id,read,reload,path,expand,advance};
 }
 async function sizes(t,card,buttons){
  for(const width of [320,390,1280]){
   await t.page.setViewportSize({width,height:844});
   assert.ok(await t.page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'page fits '+width);
   assert.ok(await card.evaluate(el=>el.scrollWidth<=el.clientWidth+1),'card fits '+width);
   assert.ok(await buttons.evaluateAll(bs=>bs.length>0&&bs.every(b=>b.getBoundingClientRect().height>=44)),'touch targets '+width);
  }
  await t.page.setViewportSize({width:390,height:844});
 }
 const w=await create();
 await w.path('jobs');const registry=await w.expand('career-registry-section');
 await registry.getByRole('searchbox',{name:'Search career registry'}).fill('Clinic Med-Bay Orderly');
 const job='gcw_ind_med_orderly',jobCard=w.id('job-card-'+job);
 await jobCard.locator(':scope > summary').tap();await jobCard.getByRole('button',{name:'Apply for Clinic Med-Bay Orderly'}).tap();
 await w.page.waitForFunction(({key,job})=>JSON.parse(localStorage.getItem(key)).slot_1.state.currentJobId===job,{key,job});
 await w.path('duty');await w.expand('career-assignment-section');const work=w.id('career-work-card');await work.waitFor();
 await sizes(w,work,work.locator('button[data-testid^="career-work-"]'));
 const salary=async()=>Number((await w.id('workplace-effective-salary').innerText()).match(/[\d,]+/)[0].replaceAll(',',''));
 const fullWage=await salary();const appointed=await w.read();await w.id('career-work-reduced').tap();
 await w.page.waitForFunction(key=>JSON.parse(localStorage.getItem(key)).slot_1.state.careerWork?.schedule==='reduced',key);
 const reduced=await w.read();assert.equal(reduced.credits,appointed.credits);assert.equal(reduced.actionsRemaining,appointed.actionsRemaining);assert.equal(reduced.promotionMerit,appointed.promotionMerit);
 assert.match(await work.innerText(),/60% schedule pay factor/);const reducedWage=await salary();assert.ok(Math.abs(reducedWage-fullWage*.6)<=1);assert.ok(await w.id('career-work-full').isDisabled());
 await w.reload();await w.path('duty');await w.expand('career-assignment-section');await w.id('career-work-card').waitFor();
 assert.match(await w.id('career-work-card').innerText(),/60% schedule pay factor/);
 const arc=w.id('career-arc-card').locator('[data-testid^="career-arc-view-"][data-stage="decision"]').first();await arc.waitFor();
 await arc.locator('button[data-testid^="career-arc-action-"]:enabled').first().tap();
 await w.page.waitForFunction(({key,n})=>JSON.parse(localStorage.getItem(key)).slot_1.state.actionsRemaining===n,{key,n:reduced.actionsRemaining-1});
 const annual=await w.advance(),review=annual.careerWork?.reviews?.at(-1);
 assert.ok(review&&review.proofCount>0&&review.successful&&review.paidSalary>0);assert.equal(review.year,annual.currentYear);assert.ok(review.bonusAp<=1);assert.equal(review.paidSalary,annual.lastBudget.receipt.lines.find(x=>x.sourceId==='salary').amount);assert.ok(Math.abs(review.paidSalary-fullWage*.6)<=2);
 await w.context.close();
 const b=await create({eraId:'age_of_rebellion',currentYear:1,currentPlanetId:'coruscant',homeworld:'Coruscant'});
 await b.path('company');await b.id('business-start-solo-btn').tap();await b.id('business-company-treasury').waitFor();
 // The DOM updates before deferred persistence. Wait for the actual durable
 // charter, not just a rendered treasury, before taking monetary baselines.
 await b.page.waitForFunction(key=>{
  const s=JSON.parse(localStorage.getItem(key)).slot_1.state,company=s.businessEmpire,t=company?.treasury;
  return !!company?.charterId?.startsWith('company:'+s.id+':')&&company.peakTier===1&&
   /civ_business_owner_t1$/.test(s.currentJobId??'')&&t?.charterId===company.charterId&&
   t.cash===0&&t.arrears===0&&t.contributed===0&&t.returnedCapital===0;
 },key);
 const founded=await b.read(),charter=founded.businessEmpire.charterId;
 const treasury=b.id('business-company-treasury');await sizes(b,treasury,b.id('business-capital-transfer').locator('button'));
 await b.id('business-transfer-amount').fill('15000');await b.id('business-transfer-confirm').tap();
 await b.page.waitForFunction(({key,charter,founded})=>{
  const s=JSON.parse(localStorage.getItem(key)).slot_1.state,t=s.businessEmpire?.treasury;
  return t?.charterId===charter&&t.contributed===15000&&t.cash===founded.businessEmpire.treasury.cash+15000&&
   s.id===founded.id&&s.currentJobId===founded.currentJobId&&s.credits===founded.credits-15000&&s.actionsRemaining===founded.actionsRemaining-1;
 },{key,charter,founded});
 const contribution=await b.read();assert.equal(contribution.credits,founded.credits-15000);assert.equal(contribution.businessEmpire.treasury.cash,founded.businessEmpire.treasury.cash+15000);assert.equal(contribution.actionsRemaining,founded.actionsRemaining-1);
 await b.id('business-transfer-kind-return-capital').tap();await b.id('business-transfer-amount').fill('1000');assert.ok(await b.id('business-transfer-confirm').isEnabled());await b.id('business-transfer-confirm').tap();
 await b.page.waitForFunction(({key,charter,contribution})=>{
  const s=JSON.parse(localStorage.getItem(key)).slot_1.state,t=s.businessEmpire?.treasury;
  return t?.charterId===charter&&t.returnedCapital===1000&&t.cash===contribution.businessEmpire.treasury.cash-1000&&
   s.id===contribution.id&&s.currentJobId===contribution.currentJobId&&s.credits===contribution.credits+1000&&s.actionsRemaining===contribution.actionsRemaining-1;
 },{key,charter,contribution});
 const returned=await b.read();assert.equal(returned.credits,contribution.credits+1000);assert.equal(returned.businessEmpire.treasury.cash,contribution.businessEmpire.treasury.cash-1000);assert.equal(returned.actionsRemaining,contribution.actionsRemaining-1);
 await b.reload();await b.path('company');await b.id('business-company-treasury').waitFor();assert.match(await b.id('business-treasury-cash').innerText(),/14,000/);
 const companyYear=await b.advance(),receipt=companyYear.businessEmpire.treasury.lastAnnual;
 assert.ok(receipt&&receipt.year===companyYear.currentYear);assert.equal(receipt.openingCash+receipt.lines.reduce((n,x)=>n+x.cashDelta,0),receipt.closingCash);assert.equal(receipt.openingArrears+receipt.lines.reduce((n,x)=>n+x.arrearsDelta,0),receipt.closingArrears);
 await b.context.close();
 async function local(t){await t.id('mobile-command-sheet-btn').tap();await t.id('command-sheet-search').fill('Your local world');await t.id('quick-jump-item-jump-local-world').tap();await t.id('local-world-body').waitFor();}
 async function action(t,n){await t.id('local-world-'+n).tap();await t.id('local-world-confirm').tap();}
 const c=await create({currentPlanetId:'coruscant',homeworld:'Coruscant',birthPlanetId:'coruscant'});await local(c);
 await sizes(c,c.id('local-world-body'),c.id('local-world-body').locator('button[data-testid^="local-world-"]:enabled'));
 await action(c,'start');await c.page.waitForFunction(key=>!!JSON.parse(localStorage.getItem(key)).slot_1.state.settlements?.worlds?.coruscant?.project,key);
 const started=await c.read();await action(c,'volunteer');await c.page.waitForFunction(key=>JSON.parse(localStorage.getItem(key)).slot_1.state.settlements?.projectReceipts?.some(r=>r.action==='volunteer'),key);
 const served=await c.read(),service=served.settlements.projectReceipts.find(r=>r.action==='volunteer');assert.equal(served.credits,started.credits);assert.equal(served.actionsRemaining,started.actionsRemaining-service.ap);assert.equal(service.personalCredits,0);assert.ok(service.progressAfter>service.progressBefore);assert.equal(service.publicBefore-service.publicSpent,service.publicAfter);
 await c.reload();await local(c);await c.id('local-world-tab-history').tap();await c.id('local-world-project-receipts').waitFor();
 await c.context.close();
 const d=await create({currentPlanetId:'coruscant',homeworld:'Coruscant',birthPlanetId:'coruscant'});await local(d);await action(d,'start');await d.page.waitForFunction(key=>!!JSON.parse(localStorage.getItem(key)).slot_1.state.settlements?.worlds?.coruscant?.project,key);
 const beforeDecline=await d.read();await action(d,'decline');await d.page.waitForFunction(key=>JSON.parse(localStorage.getItem(key)).slot_1.state.settlements?.projectReceipts?.some(r=>r.action==='decline'),key);
 const declined=await d.read();assert.equal(declined.credits,beforeDecline.credits);assert.equal(declined.actionsRemaining,beforeDecline.actionsRemaining);assert.equal(declined.settlements.worlds.coruscant.project.progress,beforeDecline.settlements.worlds.coruscant.project.progress);assert.ok(await d.id('local-world-volunteer').isDisabled());await d.context.close();
 assert.deepEqual(errors,[]);
 console.log('10.8: actual civilian hire, reduced-hours persistence and earned review; separate capital transfers and reconciled operating cash; local service/public receipts/decline; mobile widths passed.');
}finally{await browser?.close();await new Promise(resolve=>server.httpServer.close(resolve));}
