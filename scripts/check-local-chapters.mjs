import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {preview} from 'vite';
const {chromium}=createRequire(process.env.BROWSER_DEPS||import.meta.url)('playwright-core');
const port=Number(process.env.PORT||4287),origin='http://127.0.0.1:'+port,key='sw_life_sim_save_slots_v2';
const server=await preview({preview:{host:'127.0.0.1',port,strictPort:true}});
let browser;
const seed=JSON.parse(await readFile('scripts/fixtures/fleet.json','utf8'));
const base={...seed,name:'Small Joys QA',age:35,eraId:'clone_wars',currentYear:-20,currentPlanetId:'hoth',homeworld:'Hoth',birthPlanetId:'hoth',factionId:'independent_civilian',currentJobId:null,careerHistory:[],careerNetwork:undefined,highestRankTier:1,ownedStarshipIds:[],alive:true,prison:null,activeInjury:null,credits:18000,actionsRemaining:4,maxActionsPerYear:4,annualApLedger:undefined,relationships:[],settlements:undefined,galacticState:undefined,livingGalaxy5:undefined,worldStory:undefined,frontier:undefined,fleetCommand:null,activeSieges:[],pendingEventId:null,pendingProceduralEvent:null,pendingCareerMilestoneId:null,pendingPromotionOffer:null,pendingTransitionId:null,pendingTurningPoint:null,electionState:undefined,chronicle:[],stats:{...seed.stats,health:99,morale:90},sandboxRules:undefined,expansionState:undefined};
const errors=[];
async function open(state){
 const context=await browser.newContext({viewport:{width:390,height:844},hasTouch:true,reducedMotion:'reduce',serviceWorkers:'block'});
 await context.route('**/*',r=>/^(data|blob):/.test(r.request().url())||new URL(r.request().url()).origin===origin?r.continue():r.abort());
 await context.addInitScript(({key,state})=>{Math.random=()=>.99;if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify({slot_1:{slotId:'slot_1',updatedAt:new Date().toISOString(),state}}));},{key,state});
 const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(30000);const id=n=>page.getByTestId(n);const saved=()=>page.evaluate(key=>JSON.parse(localStorage.getItem(key)).slot_1.state,key);
 const resume=async()=>{await id('title-continue-btn').click();await id('life-story').waitFor();};
 await page.goto(origin+'/');await resume();
 const home=async()=>{await id('mobile-tab-self').click();const target=id('life-subtab-living');await id('life-subtab-grid').waitFor();if(!await target.isVisible()&&await id('life-subtab-collapse-toggle').isVisible())await id('life-subtab-collapse-toggle').click();await target.click();await id('residence-local-chapter').waitFor();};
 const history=async()=>{const h=id('residence-local-history');if(!await h.evaluate(e=>e.open))await h.locator('summary').click();return h;};
 return {context,page,id,saved,resume,home,history};
}
try{
 browser=await chromium.launch({...(process.env.CHROME_BIN?{executablePath:process.env.CHROME_BIN}:{channel:'chrome'}),headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
 const d=await open({...base,id:'local-decline-qa'});await d.home();const beforeDecline=await d.saved();
 await d.id('residence-local-invitation').waitFor();const decline=d.id('residence-local-choice-decline');assert.equal(Number(await decline.getAttribute('data-cost')),0);assert.equal(Number(await decline.getAttribute('data-ap')),0);await decline.click();await d.id('residence-local-quiet').waitFor();
 const dh=await d.history();await dh.locator('[data-status="declined"]').waitFor();const declined=await d.saved();assert.equal(declined.credits,beforeDecline.credits);assert.equal(declined.actionsRemaining,beforeDecline.actionsRemaining);await d.context.close();
 const a=await open({...base,id:'local-accept-qa'});await a.home();const before=await a.saved();const card=a.id('residence-local-chapter'), invitation=a.id('residence-local-invitation');await invitation.waitFor();assert.equal(await invitation.getAttribute('data-planet'),'hoth');assert.match(await card.innerText(),/Hoth/);
 const accept=a.id('residence-local-choice-accept');const cost=Number(await accept.getAttribute('data-cost')),ap=Number(await accept.getAttribute('data-ap'));assert.equal(cost,0);assert.equal(ap,1);assert.ok(await accept.isEnabled());
 for(const width of [320,390,720,1280]){await a.page.setViewportSize({width,height:844});assert.ok(await a.page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));assert.ok(await card.evaluate(el=>el.scrollWidth<=el.clientWidth+1));assert.ok(await accept.evaluate(el=>el.getBoundingClientRect().height>=44));}
 await a.page.setViewportSize({width:390,height:844});assert.deepEqual(await a.saved(),before,'browsing is inert');await accept.click();await a.id('residence-local-quiet').waitFor();const h=await a.history();const accepted=h.locator('[data-status="accepted"]');await accepted.waitFor();const recordId=await accepted.getAttribute('data-record-id');const after=await a.saved();assert.equal(after.credits,before.credits-cost);assert.equal(after.actionsRemaining,before.actionsRemaining-ap);assert.equal(after.currentPlanetId,'hoth');
 await a.page.reload();await a.resume();await a.home();const h2=await a.history();await h2.locator('[data-record-id="'+recordId+'"]').waitFor();assert.equal(await a.id('residence-local-invitation').count(),0,'cannot replay same year after reload');
 await a.id('mobile-tab-galaxy').click();await a.id('factions-subtab-holomap').click();await a.id('galaxy-map-panel').waitFor();await a.page.getByRole('combobox',{name:'Locate a world'}).selectOption('naboo');const travel=a.id('galaxy-map-travel-btn');assert.ok(await travel.isEnabled());await travel.click();
 await a.page.waitForFunction(key=>JSON.parse(localStorage.getItem(key)).slot_1.state.currentPlanetId==='naboo',key);
 const transition=a.id('jedi-transition-enter-btn'),arrival=a.id('world-arrival-vignette-modal');await Promise.race([transition.waitFor(),arrival.waitFor()]);if(await transition.isVisible())await transition.click();await arrival.waitFor();const options=arrival.locator('button[data-testid^="world-arrival-choice-"]:enabled');await options.last().click();await arrival.waitFor({state:'hidden'});
 await a.home();assert.match(await card.innerText(),/Naboo/);const travelHistory=a.id('residence-visit-history');if(!await travelHistory.evaluate(e=>e.open))await travelHistory.locator('summary').click();const visit=travelHistory.locator('[data-planet="naboo"]');await visit.waitFor();assert.match(await visit.innerText(),/Naboo/);const visited=await a.saved();assert.ok(visited.expansionState.travelHistory.some(v=>v.planetId==='naboo'&&v.fromPlanetId==='hoth'));assert.equal(await (await a.history()).locator('[data-record-id="'+recordId+'"]').getAttribute('data-planet'),'hoth');
 await a.id('mobile-ageup-btn').click();const yearPreview=a.id('year-preview');if(await yearPreview.isVisible())await a.id('review-advance').click();await a.page.waitForFunction(({key,year})=>JSON.parse(localStorage.getItem(key)).slot_1.state.currentYear===year+1,{key,year:visited.currentYear});await a.home();const closed=(await a.history()).locator('[data-record-id="'+recordId+'"]');await closed.waitFor();assert.ok(['completed','expired'].includes(await closed.getAttribute('data-status')));assert.equal(await closed.getAttribute('data-planet'),'hoth','closure remains attached to actual original location');await a.context.close();
 assert.deepEqual(errors,[]);console.log('10.5 local chapters: actual free decline, exact AP and cash acceptance, no replay after reload, real landfall and closure, four viewport widths; zero page errors.');
}finally{await browser?.close();await new Promise(resolve=>server.httpServer.close(resolve));}
