/** 10.10: actual regional source, worker, founder and caregiver exposures; no replaying cash by reading. */
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {preview} from 'vite';
const {chromium}=createRequire(process.env.BROWSER_DEPS||import.meta.url)('playwright-core');
const port=Number(process.env.PORT||4305),origin='http://127.0.0.1:'+port;
const server=await preview({preview:{host:'127.0.0.1',port,strictPort:true}});
const key='sw_life_sim_save_slots_v2';let browser;
try{
 browser=await chromium.launch({...(process.env.CHROME_BIN?{executablePath:process.env.CHROME_BIN,args:['--no-sandbox','--disable-dev-shm-usage']}:{channel:'chrome'}),headless:true});
 const fixture=JSON.parse(await readFile('scripts/fixtures/fleet.json','utf8'));
 const source='condition/age_of_rebellion/coruscant/blockade/0';
 const base={...fixture,name:'Connected Galaxy QA',age:30,currentJobId:null,factionId:'independent_civilian',highestRankTier:1,yearsInCurrentJob:0,promotionMerit:0,credits:100000,actionsRemaining:6,maxActionsPerYear:6,annualApLedger:undefined,stats:{health:99,intellect:95,charisma:95,combat:80,morale:90},factionRep:{...fixture.factionRep,independent_civilian:90},fleetCommand:null,activeInjury:null,activeSieges:[],pendingEventId:null,pendingTransitionId:null,pendingPromotionOffer:null,pendingCareerMilestoneId:null,pendingTurningPoint:null,pendingProceduralEvent:null,livingGalaxy5:{...fixture.livingGalaxy5,activeBeat:null},relationships:[],careerHistory:[],careerNetwork:undefined,alive:true,prison:null,businessEmpire:undefined,ownedVenues:[],settlements:undefined,regionalCauses:undefined,winds:undefined,lastBudget:undefined};
 const errors=[];
 async function create(extra={}){
  const context=await browser.newContext({viewport:{width:390,height:844},hasTouch:true,reducedMotion:'reduce',serviceWorkers:'block'});
  await context.route('**/*',r=>/^(data|blob):/.test(r.request().url())||new URL(r.request().url()).origin===origin?r.continue():r.abort());
  await context.addInitScript(({key,life})=>{Math.random=()=>.99;if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify({slot_1:{slotId:'slot_1',updatedAt:new Date().toISOString(),state:life}}));},{key,life:{...base,...extra}});
  const page=await context.newPage();page.setDefaultTimeout(25000);page.on('pageerror',e=>errors.push(e.message));
  const id=n=>page.getByTestId(n),read=()=>page.evaluate(key=>JSON.parse(localStorage.getItem(key)).slot_1.state,key);
  const resume=async()=>{await id('title-continue-btn').tap();await id('life-story').waitFor();};
  const reload=async()=>{await page.reload();await resume();};
  const path=async(name)=>{await id('mobile-tab-path').tap();await id('path-subtab-'+name).tap();};
  const expand=async(l)=>{await l.waitFor();if(await l.getAttribute('data-collapsed')==='true')await l.locator(':scope > button').first().tap();};
  const sub=async(name)=>{await id('mobile-tab-self').tap();const t=id('life-subtab-'+name);await id('life-subtab-grid').waitFor();if(!await t.isVisible()&&await id('life-subtab-collapse-toggle').isVisible())await id('life-subtab-collapse-toggle').tap();await t.tap();};
  const local=async()=>{await id('mobile-command-sheet-btn').tap();await id('command-sheet-search').fill('Your local world');await id('quick-jump-item-jump-local-world').tap();await id('local-world-body').waitFor();};
  const home=async()=>{await sub('living');await expand(page.locator('#life-residence'));};
  const advance=async()=>{const old=await read();await id('mobile-ageup-btn').tap();if(await id('year-preview').isVisible())await id('review-advance').tap();await page.waitForFunction(({key,y})=>JSON.parse(localStorage.getItem(key)).slot_1.state.currentYear===y+1,{key,y:old.currentYear});return read();};
  await page.goto(origin);await resume();return {context,page,id,read,reload,path,expand,sub,local,home,advance};
 }
 async function chapter(t){
  await t.local();const card=t.id('local-world-regional-cause');await card.waitFor();assert.equal(await card.getAttribute('data-source-id'),source);assert.equal(await card.getAttribute('data-planet-id'),'coruscant');assert.match(await card.innerText(),/Orbital Blockade/);await t.id('local-world-regional-cause-blockade').waitFor();
  const before=await t.read();await card.locator(':scope > details > summary').tap();
  assert.match(await card.innerText(),/Local wages/);assert.deepEqual(await t.read(),before,'reading cause and expanding information is inert');
  for(const width of [320,390,720,960,1280]){await t.page.setViewportSize({width,height:844});assert.ok(await t.page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'page fits '+width);assert.ok(await card.evaluate(el=>el.scrollWidth<=el.clientWidth+1),'regional card fits '+width);assert.ok(await card.locator('button,summary').evaluateAll(bs=>bs.length>0&&bs.every(b=>b.getBoundingClientRect().height>=44&&b.getBoundingClientRect().width>=44)),'regional controls fit '+width);}
  await t.page.setViewportSize({width:390,height:844});return card;
 }
 async function exposure(t,pid,sourceId=source,planet='coruscant'){const l=t.id(pid+'-regional-exposures');await l.waitFor();if(!await l.evaluate(el=>el.open))await l.locator('summary').tap();const row=l.locator('[data-source-id="'+sourceId+'"][data-planet-id="'+planet+'"]').first();await row.waitFor();return row.evaluate(el=>({sourceId:el.dataset.sourceId,planetId:el.dataset.planetId,channel:el.dataset.channel,percent:Number(el.dataset.percent),weight:Number(el.dataset.weight)}));}
 async function receiptDetails(t,kind){await t.home();const d=t.id(kind+'-receipt-details');await d.waitFor();if(!await d.evaluate(el=>el.open))await d.locator(':scope > summary').tap();return d;}
 async function household(t,kind,line,sourceId=source,planet='coruscant'){await receiptDetails(t,kind);return exposure(t,kind+'-'+line,sourceId,planet);}
 async function receiptAmount(t,kind,line){const d=await receiptDetails(t,kind);const row=d.locator('[data-source="'+line+'"]');await row.waitFor();return Number(await row.getAttribute('data-amount'));}
 function compare(site,actual){assert.ok(actual,'actual regional record');for(const k of ['sourceId','planetId','channel','percent','weight'])assert.equal(actual[k],site[k],k+' canonical forecast versus actual');}
 // Matched browser actions: lawful local hire and a real freight contract, not an injected appointment or manifest.
 async function hireAt(t,planet){
   await t.path('jobs');const registry=t.id('career-registry-section');await t.expand(registry);
   await registry.getByRole('searchbox',{name:'Search career registry'}).fill('Clinic Med-Bay Orderly');
   const job='gcw_ind_med_orderly',card=t.id('job-card-'+job);
   if(!await card.evaluate(el=>el.open))await card.locator(':scope > summary').tap();
   await card.getByRole('button',{name:'Apply for Clinic Med-Bay Orderly'}).tap();
   await t.page.waitForFunction(({key,job,planet})=>{const s=JSON.parse(localStorage.getItem(key)).slot_1.state;return s.currentJobId===job&&s.careerNetwork?.active?.planetId===planet;},{key,job,planet});
 }
 async function shipFromNeighbour(t){
   await t.id('mobile-command-sheet-btn').tap();await t.id('command-sheet-search').fill('Trade Winds');
   await t.id('quick-jump-item-jump-winds').tap();await t.id('tw-Freight').tap();
   await t.id('tw-dest').selectOption('naboo');await t.id('tw-load-3').tap();await t.id('tw-mode-fixed').tap();
   const send=t.id('tw-send');await send.waitFor();assert.equal(await send.isEnabled(),true,'No exported blockage on Corellia → Naboo');
   const opening=await t.read();await send.tap();
   await t.page.waitForFunction(key=>Boolean(JSON.parse(localStorage.getItem(key)).slot_1.state.winds?.manifest?.id),key);
   const state=await t.read(),m=state.winds.manifest;
   assert.equal(m.from,'corellia');assert.equal(m.to,'naboo');assert.equal(m.item,'aurodium_bullion');
   assert.equal(m.mode,'fixed');assert.equal(m.owner,state.id);assert.equal(m.route,state.timeline?.id??state.id);
   assert.equal(state.credits,opening.credits-m.paidNow);assert.equal(state.actionsRemaining,opening.actionsRemaining-1);
   await t.id('tw-close').tap();return m;
 }
 const annualLine=(s,id)=>s.lastBudget.receipt.lines.find(l=>l.sourceId===id);
 function annualReceipt(s,opening){
   const receipt=s.lastBudget.receipt,cents=n=>Math.round(n*100);
   assert.equal(receipt.ownerId,s.id);assert.equal(receipt.year,s.currentYear);
   assert.equal(cents(receipt.openingCredits),cents(opening));assert.equal(cents(receipt.closingCredits),cents(s.credits));
   assert.equal(receipt.lines.reduce((sum,l)=>sum+cents(l.amount),0),cents(receipt.closingCredits)-cents(receipt.openingCredits));
 }
 function freightReceipt(s,m,opening){
   assert.equal(s.winds.manifest,undefined);
   assert.equal(s.winds.completed,opening.winds.completed+1);
   const receipt=s.winds.reports.find(r=>r.shipmentId===m.id);
   assert.equal(receipt?.action,'delivered','Real lawful open route delivers despite distant blockade');
   assert.equal(receipt.amount,m.quote);assert.equal(receipt.owner,s.id);assert.equal(receipt.route,s.timeline?.id??s.id);
   assert.equal(s.winds.net,opening.winds.net+m.quote-m.cost);
 }
 // The actual hub is blockaded. A neighbouring port sees the cause without
 // inheriting a route lock or an immediate cash transaction.
 const neighbour=await create({
   currentPlanetId:'corellia',currentYear:1,winds:{...fixture.winds,year:1,manifest:undefined},
   livingGalaxy5:{...base.livingGalaxy5,worldConditions:{coruscant:fixture.livingGalaxy5.worldConditions.coruscant}},
 });
 await neighbour.page.setViewportSize({width:320,height:844});
 const beforeRead=await neighbour.read();
 await neighbour.local();
 const notice=neighbour.id('local-world-regional-cause');
 await notice.waitFor();
 assert.equal(await notice.getAttribute('data-planet-id'),'corellia');
 assert.ok((await notice.getAttribute('data-source-id')).endsWith(source));
 assert.match(await notice.innerText(),/Supply delays from Coruscant/);
 assert.equal(await notice.getAttribute('data-origin-planet-id'),'coruscant');
 assert.match(await notice.innerText(),/Source freight hub: Coruscant/);
 assert.equal(await neighbour.id('local-world-regional-cause-blockade').count(),0);
 assert.ok(await notice.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
 assert.deepEqual(await neighbour.read(),beforeRead);
 const neighbourSource=await notice.getAttribute('data-source-id');
 await neighbour.page.setViewportSize({width:390,height:844});
 await hireAt(neighbour,'corellia');const neighbourShipment=await shipFromNeighbour(neighbour);
 const neighbourOpening=await neighbour.read();
 const wageQuote=await household(neighbour,'forecast','salary',neighbourSource,'corellia');
 const costQuote=await household(neighbour,'forecast','living-cost',neighbourSource,'corellia');
 const wageAmount=await receiptAmount(neighbour,'forecast','salary'),costAmount=await receiptAmount(neighbour,'forecast','living-cost');
 assert.equal(wageQuote.channel,'wage');assert.ok(wageQuote.percent<0);assert.equal(wageQuote.weight,1);
 assert.equal(costQuote.channel,'cost');assert.ok(costQuote.percent>0);assert.equal(costQuote.weight,1);
 const settledNeighbour=await neighbour.advance();
 annualReceipt(settledNeighbour,neighbourOpening.credits);freightReceipt(settledNeighbour,neighbourShipment,neighbourOpening);
 assert.equal(annualLine(settledNeighbour,'salary').amount,wageAmount);
 assert.equal(annualLine(settledNeighbour,'living-cost').amount,costAmount);
 compare(wageQuote,annualLine(settledNeighbour,'salary').causes.find(x=>x.sourceId===neighbourSource));
 compare(costQuote,annualLine(settledNeighbour,'living-cost').causes.find(x=>x.sourceId===neighbourSource));
 for(const [id,site] of [['salary',wageQuote],['living-cost',costQuote]]){
   const effect=settledNeighbour.regionalCauses.effects.find(e=>e.causeId===neighbourSource&&e.planet==='corellia'&&e.sourceId===id);
   assert.ok(effect,'Actual '+id+' signed receipt is archived');assert.equal(effect.amount,annualLine(settledNeighbour,id).amount);
   assert.equal(effect.amountScope,'whole-line');assert.equal(effect.owner,settledNeighbour.id);
   assert.equal(effect.rate.channel,site.channel);assert.equal(effect.rate.percent,site.percent);assert.equal(effect.rate.weight,site.weight);
 }

 const neighbourRecord=settledNeighbour.regionalCauses?.records.find(r=>r.cause.planet==='corellia'&&r.cause.originCauseId===source);
 assert.ok(neighbourRecord,'Actual annual observation retains the hub source.');
 await neighbour.reload();
 compare(wageQuote,await household(neighbour,'settled','salary',neighbourSource,'corellia'));
 compare(costQuote,await household(neighbour,'settled','living-cost',neighbourSource,'corellia'));
 await neighbour.local();await neighbour.id('local-world-tab-history').tap();
 const neighbourLedger=neighbour.id('local-world-regional-ledger');
 await neighbourLedger.waitFor();await neighbourLedger.locator('summary').tap();
 const neighbourRow=neighbourLedger.locator('[data-origin-planet-id="coruscant"]').first();
 await neighbourRow.waitFor();assert.match(await neighbourRow.innerText(),/Source freight hub: Coruscant/);
 const neighborPay=neighbourRow.locator('[data-source-id="salary"]');await neighborPay.waitFor();
 assert.match(await neighborPay.innerText(),/Pay · Full line/);assert.match(await neighborPay.locator('[data-rate-channel="wage"]').innerText(),/Local wages.*Site weight 100%/);
 const neighborCost=neighbourRow.locator('[data-source-id="living-cost"]');await neighborCost.waitFor();assert.match(await neighborCost.innerText(),/Living expenses · Full line/);
 assert.match(await neighborCost.locator('[data-rate-channel="cost"]').innerText(),/Living costs.*Site weight 100%/);
 await neighbour.context.close();
 // The same exact location, hire, paid freight and annual actions without the upstream incident.
 const control=await create({currentPlanetId:'corellia',currentYear:1,winds:{...fixture.winds,year:1,manifest:undefined},livingGalaxy5:{...base.livingGalaxy5,worldConditions:{}}});
 await hireAt(control,'corellia');const controlShipment=await shipFromNeighbour(control);
 const controlOpening=await control.read(),controlWage=await receiptAmount(control,'forecast','salary'),controlCost=await receiptAmount(control,'forecast','living-cost');
 assert.ok(neighbourShipment.paidNow>controlShipment.paidNow,'Real cargo purchase costs more at the exposed neighboring source');
 assert.ok(wageAmount<controlWage,'Actual local role wage is lower under propagated pressure');
 assert.ok(costAmount<controlCost,'Signed living expenses are higher under propagated pressure');
 const settledControl=await control.advance();annualReceipt(settledControl,controlOpening.credits);freightReceipt(settledControl,controlShipment,controlOpening);
 assert.equal(annualLine(settledControl,'salary').amount,controlWage);assert.equal(annualLine(settledControl,'living-cost').amount,controlCost);
 assert.ok(!settledControl.regionalCauses.records.some(r=>r.cause.originCauseId===source),'No fabricated propagated cause in matched control');
 await control.context.close();
 // Controlled alternate-location save fixture: retain the actual settled book,
 // but verify a distant archive remains readable without another trip or payout.
 const distant=await create({...settledNeighbour,currentPlanetId:'naboo'});
 await distant.local();await distant.id('local-world-tab-history').tap();
 const elsewhere=distant.id('local-world-other-worlds-ledger');
 await elsewhere.waitFor();await elsewhere.locator('summary').tap();
 const distantRow=elsewhere.locator('[data-origin-planet-id="coruscant"][data-planet-id="corellia"]').first();
 await distantRow.waitFor();const distantBefore=await distant.read();
 assert.match(await distantRow.innerText(),/Source freight hub: Coruscant/);
 assert.deepEqual(await distant.read(),distantBefore);await distant.context.close();
 console.log('A neighbouring port shows the source and keeps routes open; real annual history is readable locally and from a distant controlled save.');
 const w=await create();await chapter(w);await w.path('jobs');const registry=w.id('career-registry-section');await w.expand(registry);await registry.getByRole('searchbox',{name:'Search career registry'}).fill('Clinic Med-Bay Orderly');
 const job='gcw_ind_med_orderly',jobCard=w.id('job-card-'+job);await jobCard.locator(':scope > summary').tap();await jobCard.getByRole('button',{name:'Apply for Clinic Med-Bay Orderly'}).tap();await w.page.waitForFunction(({key,job})=>{const s=JSON.parse(localStorage.getItem(key)).slot_1.state;return s.currentJobId===job&&s.careerNetwork?.active?.planetId==='coruscant';},{key,job});
 await w.path('duty');const appointment=w.id('career-regional-cause');await appointment.waitFor();assert.equal(await appointment.getAttribute('data-source-id'),source);const wage=await household(w,'forecast','salary');assert.equal(wage.channel,'wage');assert.equal(wage.weight,1);
 const worker=await w.advance(),salary=worker.lastBudget.receipt.lines.find(x=>x.sourceId==='salary');assert.ok(salary.amount>0);compare(wage,salary.causes.find(x=>x.sourceId===source));assert.ok(worker.regionalCauses.records.some(r=>r.cause.id===source&&r.perspectives.includes('employer')));
 await w.reload();const settled=await household(w,'settled','salary');compare(wage,settled);await w.local();await w.id('local-world-tab-history').tap();const ledger=w.id('local-world-regional-ledger');await ledger.waitFor();await ledger.locator('summary').tap();await ledger.locator('[data-testid="local-world-regional-ledger-record"][data-source-id="'+source+'"]').waitFor();const payLine=ledger.locator('[data-source-id="salary"]').first();
 await payLine.waitFor();assert.match(await payLine.innerText(),/Pay · Full line/);
 assert.match(await payLine.locator('[data-rate-channel="wage"]').innerText(),/Local wages.*Site weight 100%/);
 await w.context.close();console.log('Real worker wage exposure, exact annual settlement and archived world source after reload.');
 const b=await create();await b.path('company');await b.id('business-start-solo-btn').tap();await b.id('business-company-treasury').waitFor();await b.page.waitForFunction(key=>{const s=JSON.parse(localStorage.getItem(key)).slot_1.state,t=s.businessEmpire?.treasury;return s.currentJobId==='gcw_civ_business_owner'&&t?.charterId===s.businessEmpire?.charterId&&t?.cash===0;},key);
 const founder=await b.read();await b.id('business-transfer-amount').fill('15000');await b.id('business-transfer-confirm').tap();await b.page.waitForFunction(key=>JSON.parse(localStorage.getItem(key)).slot_1.state.businessEmpire?.treasury?.contributed===15000,key);const funded=await b.read();assert.equal(funded.credits,founder.credits-15000);assert.equal(funded.businessEmpire.treasury.cash,15000);
 const market=await exposure(b,'company-forecast');assert.equal(market.channel,'business');const annual=await b.advance(),receipt=annual.businessEmpire.treasury.lastAnnual;compare(market,receipt.marketSites.find(x=>x.sourceId===source));assert.equal(receipt.openingCash+receipt.lines.reduce((n,x)=>n+x.cashDelta,0),receipt.closingCash);await b.reload();await b.path('company');compare(market,await exposure(b,'company-settled'));await b.context.close();console.log('Real founder, separate company capital and regional operating receipt after reload.');
 const c=await create();await c.sub('family');await c.expand(c.id('family-companions-panel'));const adopt=c.id('adopt-foundling-btn');await adopt.waitFor();await adopt.tap();await c.page.waitForFunction(key=>JSON.parse(localStorage.getItem(key)).slot_1.state.relationships.some(r=>r.isChild&&r.age<18),key);const parent=await c.read();assert.ok(parent.credits<base.credits);await c.sub('overview');await c.id('life-story').waitFor();const plan=c.id('answer-household-budget-essentials');if(!await plan.isVisible()){const moment=c.id('open-household-budget');await moment.waitFor({state:'attached'});if(!await moment.isVisible())await c.id('browse-year-moments').tap();await moment.tap();}await plan.tap();await c.page.waitForFunction(key=>JSON.parse(localStorage.getItem(key)).slot_1.state.lifePath?.budget==='essentials',key);await chapter(c);const cost=await household(c,'forecast','living-cost');assert.equal(cost.channel,'cost');const settledParent=await c.advance();compare(cost,settledParent.lastBudget.receipt.lines.find(x=>x.sourceId==='living-cost').causes.find(x=>x.sourceId===source));assert.equal(settledParent.lastBudget.receipt.lines.find(x=>x.sourceId==='family-care')?.amount,-120);await c.context.close();console.log('Real adopted dependent, regional household cost and independent family-care settlement.');
 assert.deepEqual(errors,[]);
 console.log('Regional browser checks passed at 320, 390, 720, 960 and 1280px.');
}finally{await browser?.close();await new Promise(resolve=>server.httpServer.close(resolve));}
