// 11.3: actual role appointments, real field/community/freight sources and
// later-year reviews through the production mobile Career interface. The
// controlled adult fixtures set ordinary ability and funds but never inject
// a career project, receipt, duty outcome, qualification or promotion.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createRequire} from 'node:module';
import {preview} from 'vite';
const {chromium}=createRequire(process.env.BROWSER_DEPS||import.meta.url)('playwright-core');
const port=Number(process.env.PORT||4335),origin='http://127.0.0.1:'+port,key='sw_life_sim_save_slots_v2';
const fixtures=JSON.parse(execFileSync(process.execPath,['--import','tsx','--input-type=module','-e',`
import assert from 'node:assert/strict';
import {buildCatalogForEra} from './src/engine/testCatalog.ts';
import {createCharacter,applyForJob} from './src/engine/engine.ts';
import {getRequiredPlanetsForJob} from './src/engine/jobLocation.ts';
import {careerProjectView} from './src/engine/careerWork/index.ts';
import {actualCareerStation} from './src/engine/careerNetwork.ts';
const era='clone_wars',c=buildCatalogForEra(era);
const rows=[['clinical','civilian_clone_wars_galactic_republic_republic_public_clinics_t1'],['technical','civilian_clone_wars_galactic_republic_republic_utilities_t1'],['commerce','civilian_clone_wars_galactic_republic_republic_civil_transit_t1'],['community','civilian_clone_wars_jedi_order_jedi_temple_guest_services_t1'],['service','cw_rep_clone_trooper']];
const samples=rows.map(([kind,jobId])=>{
 const job=c.jobs.find(j=>j.id===jobId);assert.ok(job,jobId);
 const service=kind==='service',home=service?(getRequiredPlanetsForJob(job,c)[0]?.name??'Coruscant'):'Coruscant';
 const raw=createCharacter(c,{name:'Distinct '+kind+' QA',eraId:era,startingYear:-22,startingAge:28,speciesId:service?'clone':'human',factionId:service?'galactic_republic':'independent_civilian',homeworld:home,forceSensitive:false,sandboxRules:{difficulty:'standard',instability:0,frequency:0}},()=>.4);
 // Controlled means to perform work, not a created appointment or evidence.
 const ready={...raw,credits:100000,stats:{health:99,morale:90,intellect:95,combat:95,charisma:95},factionRep:{...raw.factionRep,[job.faction]:95}};
 const result=service?{state:ready,success:ready.serviceObligation?.status==='active',message:'Actual assigned clone service'}:applyForJob(ready,jobId,c);
 assert.ok(result.success,result.message);const state=result.state;
 const actual=actualCareerStation(state,c);assert.ok(actual,kind+' actual appointment');assert.equal(actual.job.id,jobId);
 assert.equal(state.careerHistory.at(-1).jobId,jobId);assert.equal(state.currentPlanetId,actual.employer.planetId);if(!service)assert.equal(state.factionId,'independent_civilian','An institution appointment is not political membership.');
 const view=careerProjectView(state,c);assert.equal(view?.kind,kind);assert.equal(view?.stage,'offer');assert.equal(state.careerProject?.projects?.length??0,0);
 return {kind,jobId,title:view.title,jobTitle:job.title,employerName:actual.employer.name,station:actual.employer.planetId,state};
});
console.log(JSON.stringify(samples));
`],{encoding:'utf8',maxBuffer:12*1024*1024}));
const server=await preview({preview:{host:'127.0.0.1',port,strictPort:true}});
let browser;
const errors=[];
try{
 browser=await chromium.launch({...(process.env.CHROME_BIN?{executablePath:process.env.CHROME_BIN,args:['--no-sandbox','--disable-dev-shm-usage']}:{channel:'chrome'}),headless:true});
 async function open(sample){
  const ctx=await browser.newContext({viewport:{width:390,height:844},hasTouch:true,reducedMotion:'reduce',serviceWorkers:'block'});
  await ctx.route('**/*',r=>/^(data|blob):/.test(r.request().url())||new URL(r.request().url()).origin===origin?r.continue():r.abort());
  await ctx.addInitScript(({key,state})=>{Math.random=()=>.99;if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify({slot_1:{slotId:'slot_1',updatedAt:new Date().toISOString(),state}}));},{key,state:sample.state});
  const page=await ctx.newPage();page.setDefaultTimeout(30000);page.on('pageerror',e=>errors.push(e.message));
  const id=n=>page.getByTestId(n),read=()=>page.evaluate(key=>JSON.parse(localStorage.getItem(key)).slot_1.state,key);
  const resume=async()=>{await id('title-continue-btn').tap();await id('life-story').waitFor();};
  const duty=async()=>{await id('mobile-tab-path').tap();await id('path-subtab-duty').tap();await id('career-project-card').waitFor({state:'visible'});};
  const project=()=>id('career-project-card');
  const stage=expected=>page.locator('[data-testid="career-project-card"][data-stage="'+expected+'"]').waitFor({state:'visible'});
  const distinctProject=async()=>{const s=await read();return s.careerProject?.projects.find(x=>x.appointment.jobId===sample.jobId);};
  const persist=predicate=>page.waitForFunction(({key,predicate})=>{const s=JSON.parse(localStorage.getItem(key)).slot_1.state;const p=s.careerProject?.projects.find(x=>x.appointment.jobId===s.currentJobId);return predicate==='start'?!!p:predicate==='record'?!!p?.first:!!p?.review;},{key,predicate});
  const field=async(risk)=>{
   const assignment=id('career-assignment-section');await assignment.waitFor({state:'visible'});
   if(await assignment.getAttribute('data-collapsed')==='true')await assignment.locator(':scope > button').tap();
   const button=id('job-op-btn-'+risk);await button.waitFor({state:'visible'});assert.equal(await button.isEnabled(),true,await button.innerText());
   const op=await button.getAttribute('data-operation-id');assert.ok(op);const before=await read();
   await button.tap();
   await page.waitForFunction(({key,op})=>{const s=JSON.parse(localStorage.getItem(key)).slot_1.state;return s.apexPromotionProof?.outcomes.some(o=>o.id===op&&o.kind==='field'&&o.year===s.currentYear);},{key,op});
   const after=await read();assert.equal(after.actionsRemaining,before.actionsRemaining-1);
   assert.equal(after.currentJobId,sample.jobId);return op;
  };
  const community=async()=>{
   // Exercise the actual local service through its existing workspace, not
   // the separate asynchronous Find feature (which has its own browser checks).
   await id('mobile-tab-self').tap();await id('life-subtab-grid').waitFor({state:'visible'});
   if(!await id('life-subtab-overview').isVisible()&&await id('life-subtab-collapse-toggle').isVisible())await id('life-subtab-collapse-toggle').tap();
   await id('life-subtab-overview').tap();await id('play-mode-full').waitFor({state:'visible'});
   if(await id('play-mode-full').getAttribute('aria-pressed')!=='true')await id('play-mode-full').tap();
   await id('overview-lens-world').tap();await id('overview-panel-world').waitFor({state:'visible'});
   const local=id('local-world');await local.waitFor({state:'visible'});
   if(!(await local.evaluate(e=>e.open)))await local.locator(':scope > summary').tap();
   await id('local-world-body').waitFor({state:'visible'});
   const initial=await read();await id('local-world-start').tap();await id('local-world-confirm').tap();
   await page.waitForFunction(key=>{const s=JSON.parse(localStorage.getItem(key)).slot_1.state;return !!s.settlements?.worlds[s.currentPlanetId]?.project;},key);
   await id('local-world-volunteer').tap();await id('local-world-confirm').tap();
   await page.waitForFunction(key=>{const s=JSON.parse(localStorage.getItem(key)).slot_1.state;return s.settlements?.projectReceipts?.some(r=>r.action==='volunteer'&&r.progressAfter>r.progressBefore&&r.owner===s.id);},key);
   const after=await read();assert.equal(after.actionsRemaining,initial.actionsRemaining-2);assert.equal(after.credits,initial.credits);
   return after.settlements.projectReceipts.find(r=>r.action==='volunteer');
  };
  const ship=async()=>{
   await id('mobile-command-sheet-btn').tap();await id('command-sheet-search').fill('Trade Winds');await id('quick-jump-item-jump-winds').tap();await id('tw-Freight').waitFor({state:'visible'});await id('tw-Freight').tap();
   const before=await read(),dest=before.currentPlanetId==='naboo'?'coruscant':'naboo';await id('tw-dest').selectOption(dest);
   await id('tw-load-3').tap();await id('tw-mode-fixed').tap();assert.ok(await id('tw-send').isEnabled());
   await id('tw-send').tap();await page.waitForFunction(key=>!!JSON.parse(localStorage.getItem(key)).slot_1.state.winds?.manifest?.id,key);
   const after=await read(),shipment=after.winds.manifest;assert.equal(shipment.from,before.currentPlanetId);assert.equal(shipment.to,dest);assert.equal(after.credits,before.credits-shipment.paidNow);assert.ok(shipment.paidNow>0);assert.equal(after.actionsRemaining,before.actionsRemaining-1);await id('tw-close').tap();return shipment;
  };
  const advance=async()=>{const before=await read();await id('mobile-ageup-btn').tap();await page.waitForFunction(({key,year})=>JSON.parse(localStorage.getItem(key)).slot_1.state.currentYear===year+1||!!document.querySelector('[data-testid="year-preview"][open]')||!!document.querySelector('[data-testid="pre-year-ledger-modal"][open]'),{key,year:before.currentYear});
   if(await id('year-preview').isVisible())await id('review-advance').tap();else if(await id('pre-year-ledger-modal').isVisible())await id('ledger-advance-year').tap();
   await page.waitForFunction(({key,year})=>JSON.parse(localStorage.getItem(key)).slot_1.state.currentYear===year+1,{key,year:before.currentYear});return read();};
  await page.goto(origin);await resume();await duty();return {ctx,page,id,read,resume,duty,project,stage,distinctProject,persist,field,community,ship,advance};
 }
 const unchanged=(before,after)=>{assert.equal(after.currentJobId,before.currentJobId);assert.equal(after.promotionMerit,before.promotionMerit);assert.equal(after.credits,before.credits);assert.deepEqual(after.apexPromotionProof,before.apexPromotionProof);assert.equal(after.careerHistory.length,before.careerHistory.length);};
 const titles=new Set();
 for(const sample of fixtures){
  const t=await open(sample),card=t.project();
  await t.stage('offer');assert.equal(await card.getAttribute('data-kind'),sample.kind);assert.match(await card.innerText(),/no merit, credentials, rank, wages or authority/i);
  const text=await t.id('career-project-appointment').innerText();assert.ok(text.includes(sample.jobTitle));assert.ok(text.includes(sample.employerName));
  assert.ok(!titles.has(sample.title));titles.add(sample.title);assert.ok((await card.innerText()).includes(sample.title));
  for(const width of [320,390,720,960,1280]){await t.page.setViewportSize({width,height:844});assert.ok(await t.page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),sample.kind+' page '+width);assert.ok(await card.evaluate(e=>e.scrollWidth<=e.clientWidth+1),sample.kind+' card '+width);assert.ok(await card.locator('button').evaluateAll(bs=>bs.length>0&&bs.every(b=>b.getBoundingClientRect().height>=44&&b.getBoundingClientRect().width>=44)),sample.kind+' touch '+width);}
  await t.page.setViewportSize({width:390,height:844});
  const before=await t.read();await t.id('career-project-start').tap();await t.persist('start');await t.stage('active');
  const opened=await t.read();unchanged(before,opened);assert.equal(opened.actionsRemaining,before.actionsRemaining);let record=await t.distinctProject();assert.equal(record.appointment.jobId,sample.jobId);assert.equal(record.appointment.planetId,sample.station);assert.equal(record.appointment.employerId,before.careerNetwork.active.id);assert.equal(record.first,undefined);
  assert.ok(await t.id('career-project-record').isDisabled(),'Attendance alone cannot create a completed source.');
  let firstOp,communityReceipt;
  if(sample.kind==='community'){communityReceipt=await t.community();await t.duty();}
  else firstOp=await t.field('routine');
  assert.ok(await t.id('career-project-record').isEnabled(),await t.id('career-project-record').innerText());
  const afterWork=await t.read();await t.id('career-project-record').tap();await t.persist('record');await t.stage('review');
  const recorded=await t.read();unchanged(afterWork,recorded);assert.equal(recorded.actionsRemaining,afterWork.actionsRemaining);record=await t.distinctProject();
  assert.equal(record.first.year,recorded.currentYear);assert.equal(record.first.kind,sample.kind==='community'?'community':'field');
  if(firstOp)assert.equal(record.first.sourceId,firstOp);else assert.ok(record.first.title.includes(communityReceipt.kind));
  assert.ok(await t.id('career-project-review').isDisabled(),'The same year cannot satisfy the later independent source.');
  let shipment;if(sample.kind==='commerce')shipment=await t.ship();
  const aged=await t.advance();assert.equal(aged.currentJobId,sample.jobId);assert.equal(aged.currentYear,record.first.year+1);
  if(sample.kind==='service')assert.equal(aged.serviceObligation?.status,'active');
  // Actual earned work can legitimately trigger a promotion offer. Keep the
  // current appointment through the public defer choice, never silently
  // dismiss an engine alert or turn a project into an automatic promotion.
  if(aged.pendingPromotionOffer){
   const offer=t.id('promotion-offer-modal');await offer.waitFor({state:'visible'});
   await t.id('promotion-offer-dismiss-btn').tap();await offer.waitFor({state:'hidden'});
   await t.page.waitForFunction(key=>JSON.parse(localStorage.getItem(key)).slot_1.state.pendingPromotionOffer===null,key);
   const deferred=await t.read();unchanged(aged,deferred);assert.equal(deferred.actionsRemaining,aged.actionsRemaining);assert.equal(deferred.factionId,aged.factionId);assert.equal(deferred.deferredPromotionOffer.fromJobId,sample.jobId);
   if(sample.kind==='service')assert.equal(deferred.serviceObligation?.status,'active');
  }
  await t.duty();await t.stage('review');
  let laterOp;
  if(sample.kind!=='commerce'){assert.ok(await t.id('career-project-review').isDisabled());laterOp=await t.field('tactical');assert.notEqual(laterOp,firstOp);}
  else {const delivery=aged.winds.reports.find(r=>r.shipmentId===shipment.id&&r.action==='delivered');assert.ok(delivery?.delivery,'Actual paid delivery receipt required');assert.equal(delivery.delivery.cost,shipment.cost);assert.equal(delivery.delivery.gross,delivery.amount);assert.equal(delivery.delivery.margin,delivery.delivery.gross-delivery.delivery.cost);}
  assert.ok(await t.id('career-project-review').isEnabled(),await t.id('career-project-review').innerText());
  const beforeReview=await t.read();await t.id('career-project-review').tap();await t.persist('review');await t.stage('completed');
  const reviewed=await t.read();unchanged(beforeReview,reviewed);assert.equal(reviewed.actionsRemaining,beforeReview.actionsRemaining-1);
  const receipt=await t.distinctProject();assert.equal(receipt.review.ap,1);assert.equal(receipt.review.source.year,reviewed.currentYear);
  if(laterOp)assert.equal(receipt.review.source.sourceId,laterOp);else{assert.equal(receipt.review.source.kind,'freight');assert.equal(receipt.review.source.sourceId,shipment.id);assert.equal(receipt.review.source.margin,receipt.review.source.gross-receipt.review.source.cost);}
  assert.equal(await t.id('career-project-review').count(),0);assert.ok((await t.id('career-project-evidence').innerText()).includes('Reviewed'));
  await t.page.reload();await t.resume();await t.duty();await t.stage('completed');
  assert.deepEqual(await t.distinctProject(),receipt);assert.equal((await t.read()).actionsRemaining,reviewed.actionsRemaining);
  await t.ctx.close();console.log('Actual '+sample.kind+' project, '+sample.jobTitle+', paid evidence, later review and reload passed.');
 }
 assert.equal(titles.size,5);assert.deepEqual(errors,[]);console.log('11.3 five distinct actual role projects, no duplicate rewards or promotion, and five responsive widths passed.');
}finally{await browser?.close();await new Promise(resolve=>server.httpServer.close(resolve));}
