// Fresh disposable current-version lives; no player's saves are used.
import assert from 'node:assert/strict';
import {readFile,mkdir} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {preview} from 'vite';
const {chromium}=createRequire(process.env.BROWSER_DEPS||import.meta.url)('playwright-core');
const artifactDir = process.env.GC_BROWSER_ARTIFACT_DIR || 'ui-checks';
const server=await preview({preview:{host:'127.0.0.1',port:4207,strictPort:true}});
const errors=[];let browser;
await mkdir(artifactDir,{recursive:true});
const seed=JSON.parse(await readFile('scripts/fixtures/fleet.json','utf8'));
const base={...seed,name:'Quality QA',age:25,eraId:'age_of_rebellion',currentYear:1,currentPlanetId:'coruscant',homeworld:'Coruscant',
 factionId:'independent_civilian',currentJobId:null,ownedStarshipIds:[],alive:true,prison:null,activeInjury:null,
 credits:180000,actionsRemaining:3,maxActionsPerYear:4,annualApLedger:undefined,
 pendingEventId:null,pendingProceduralEvent:null,pendingCareerMilestoneId:null,pendingPromotionOffer:null,pendingTransitionId:null,
 frontier:{...seed.frontier,selectedRouteId:'shadow_run',pendingTransit:null,activeContracts:[]},galacticMarket:undefined,
 stats:{...seed.stats,health:95,combat:85,charisma:85,intellect:85}};
const read=p=>p.evaluate(()=>JSON.parse(localStorage.getItem('sw_life_sim_save_slots_v2')).slot_1.state);
const id=(p,n)=>p.getByTestId(n);
async function open(state){
 const p=await browser.newPage({viewport:{width:360,height:576},hasTouch:true,reducedMotion:'reduce'});
 p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(18000);
 await p.addInitScript(s=>{
  Math.random=()=>.99;
  if(!localStorage.getItem('sw_life_sim_save_slots_v2'))localStorage.setItem('sw_life_sim_save_slots_v2',JSON.stringify({slot_1:{slotId:'slot_1',updatedAt:new Date().toISOString(),state:s}}));
 },state);
 await p.goto('http://127.0.0.1:4207/');await id(p,'title-continue-btn').click();return p;
}
async function find(p,query,key){
 await id(p,'mobile-command-sheet-btn').click();await id(p,'command-sheet-search').fill(query);
 await id(p,key==='galactic_exchange'?'hub-card-galactic-exchange':'quick-jump-item-jump-'+key).click();
}
async function map(p,dest){
 await id(p,'mobile-tab-galaxy').click();await id(p,'factions-subtab-holomap').click();
 const panel=id(p,'galaxy-map-panel');await panel.waitFor();
 await p.getByRole('combobox',{name:'Locate a world'}).selectOption(dest);
 return id(p,'galaxy-map-travel-btn');
}
const amount=s=>Number(s.replaceAll(',','').match(/(\d+) cr/)[1]);
try{
 browser=await chromium.launch({...(process.env.CHROME_BIN?{executablePath:process.env.CHROME_BIN,args:['--no-sandbox','--disable-dev-shm-usage']}:{channel:'chrome'}),headless:true});
 const p=await open(base);
 // The same checked requirements are shown on actual eligible cards.
 await id(p,'mobile-tab-path').click();await id(p,'path-subtab-jobs').click();
 const registry=id(p,'career-registry-section');await registry.waitFor();
 if(await registry.getAttribute('data-collapsed')==='true')await registry.locator('button').first().click();
 const card=p.locator('[data-testid^="job-card-"]:has(button[aria-label^="Apply for "]:enabled)').first();await card.waitFor();
 if(!await card.evaluate(el=>el.open))await card.locator(':scope > summary').click();
 assert.ok(await card.locator('[data-requirement-met="true"]').count()>0);
 assert.equal(await card.locator('[data-requirement-met="false"]').count(),0);
 // Actual exchange: a positive forecast reserves the real fare and shows gross vs net, not guaranteed profit.
 await find(p,'Galactic Commodities Exchange','galactic_exchange');
 const section=p.locator('#life-galactic-exchange');await section.waitFor();
 await id(p,'wealth-advanced-drawer').waitFor({state:'visible'});
 assert.equal(await id(p,'wealth-advanced-drawer').getAttribute('data-collapsed'),'false');
 await id(p,'wealth-finance-consoles-panel-commodities').waitFor({state:'visible'});
 assert.equal(await id(p,'wealth-finance-consoles-tab-commodities').getAttribute('aria-selected'),'true');
 const exchange=id(p,'exchange-arbitrage-routes');try{await exchange.waitFor();}catch(e){console.error((await p.locator('body').innerText()).slice(-9000));await p.screenshot({path:artifactDir+'/quality-exchange-debug.png'});throw e;}
 const line=exchange.locator('[data-testid^="route-net-"]').first();await line.waitFor();
 const net=await line.innerText();assert.match(net,/crates.*vs local sale after.*cr one-way fare · 0 AP/);
 assert.match(await exchange.innerText(),/cr\/crate gross/);
 // Cross-check direct map quote against actual debit and free voyage. No hidden AP or route multiplier.
 const btn=await map(p,'naboo');await btn.waitFor();const quote=await btn.innerText();
 assert.match(quote,/Travel Here \(\d+ cr · 0 AP\)/);const fare=amount(quote);
 for(const [width,height] of [[360,576],[720,960],[960,720]]){
   await p.setViewportSize({width,height});assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
   assert.equal(await btn.innerText(),quote);
 }
 await p.setViewportSize({width:360,height:576});
 const before=await read(p);await btn.click();await p.waitForFunction(()=>JSON.parse(localStorage.getItem('sw_life_sim_save_slots_v2')).slot_1.state.currentPlanetId==='naboo');
 const after=await read(p);assert.equal(before.credits-after.credits,fare);assert.equal(after.actionsRemaining,before.actionsRemaining);
 await p.close();
 // At zero AP after annual free voyage, the map does not invite a trip that cannot happen.
 const q=await open({...base,annualApLedger:{year:1,freeTravelUsed:true,actionUsage:{},bonusApGranted:0,overtimeCount:0},actionsRemaining:0});
 const blocked=await map(q,'naboo');await blocked.waitFor();
 assert.ok(await blocked.isDisabled());assert.match(await blocked.innerText(),/1 AP|additional jump/);
 assert.equal((await read(q)).credits,base.credits);
 await q.close();
 // Solo travel age is exactly the canonical age 16, never the old age-17 UI affordance.
 const teen=await open({...base,age:16});const allowed=await map(teen,'naboo');await allowed.waitFor();
 assert.ok(await allowed.isEnabled());await teen.close();
 // A first visit by a teenager promises orientation, not immediate adult stories.
 const visitor=await open({...base,age:17,birthPlanetId:'coruscant',worldStory:undefined,livingGalaxy5:undefined});
 const visit=await map(visitor,'naboo');await visit.click();
 await visitor.waitForFunction(()=>JSON.parse(localStorage.getItem('sw_life_sim_save_slots_v2')).slot_1.state.currentPlanetId==='naboo');
 const transition=id(visitor,'jedi-transition-enter-btn');
 const arrival=id(visitor,'world-arrival-vignette-modal');
 await Promise.race([transition.waitFor(),arrival.waitFor()]);
 if(await transition.isVisible())await transition.click();
 await arrival.waitFor();
 assert.match(await arrival.innerText(),/Local civic stories unlock at age 18/);
 assert.doesNotMatch(await arrival.innerText(),/opens this world.s 3-chapter storyline/);
 // The two original youth-only orientation options remain; the third is
 // the new canonical neutral finish, never an adult civic/role/story choice.
 const youthChoices=arrival.locator('button[data-testid^="world-arrival-choice-"]');
 assert.equal(await youthChoices.count(),3);
 assert.deepEqual((await youthChoices.evaluateAll(buttons=>buttons.map(b=>b.dataset.testid))).sort(),[
  'world-arrival-choice-arrival_continue','world-arrival-choice-arrival_youth_guide','world-arrival-choice-arrival_youth_papers'
 ]);
 const neutral=arrival.getByTestId('world-arrival-choice-arrival_continue');
 assert.ok(await neutral.isEnabled());assert.match(await neutral.innerText(),/Continue without a local commitment/);assert.match(await neutral.innerText(),/No cost, reward or new travel record/);
 assert.ok(await arrival.getByTestId('world-arrival-choice-arrival_youth_papers').isEnabled());
 assert.ok(await arrival.getByTestId('world-arrival-choice-arrival_youth_guide').isEnabled());
 const beforeOrientation=await read(visitor);
 await arrival.getByTestId('world-arrival-choice-arrival_youth_guide').click();
 await arrival.waitFor({state:'hidden'});
 await visitor.waitForFunction(()=>JSON.parse(localStorage.getItem('sw_life_sim_save_slots_v2')).slot_1.state.worldStory?.pendingArrival===null);
 const afterOrientation=await read(visitor);
 assert.equal(afterOrientation.credits,beforeOrientation.credits);
 assert.equal(afterOrientation.actionsRemaining,beforeOrientation.actionsRemaining);
 await visitor.getByTestId('mobile-tab-self').click();
 await visitor.getByTestId('life-subtab-living').click();
 const almanac=visitor.getByTestId('planetary-living-almanac');await almanac.waitFor();
 if(await almanac.getAttribute('data-collapsed')==='true')await almanac.locator('button').first().click();
 assert.equal(await almanac.getByTestId('world-storyline-card').count(),0);
 await visitor.close();
 const adult=await open({...afterOrientation,age:18});
 await adult.getByTestId('mobile-tab-self').click();await adult.getByTestId('life-subtab-living').click();
 const adultAlmanac=adult.getByTestId('planetary-living-almanac');await adultAlmanac.waitFor();
 if(await adultAlmanac.getAttribute('data-collapsed')==='true')await adultAlmanac.locator('button').first().click();
 await adultAlmanac.getByTestId('world-storyline-card').waitFor();
 await adult.close();
 assert.deepEqual(errors,[]);
 console.log('9.5.4 quality: actual eligible card checks agree, trade tips show net/crates/fare, adjusted map fare equals debit, free first voyage, exhausted AP blocks, age-16 travel works, age-17 first landing is truthful and free, civic story appears at 18.');
}finally{await browser?.close();await new Promise(resolve=>server.httpServer.close(resolve));}
