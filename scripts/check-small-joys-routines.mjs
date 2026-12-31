import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {preview} from 'vite';
const {chromium}=createRequire(process.env.BROWSER_DEPS||import.meta.url)('playwright-core');
const port=Number(process.env.PORT||4291),origin='http://127.0.0.1:'+port,key='sw_life_sim_save_slots_v2';
const server=await preview({preview:{host:'127.0.0.1',port,strictPort:true}});
let browser;
try{
 browser=await chromium.launch({...(process.env.CHROME_BIN?{executablePath:process.env.CHROME_BIN}:{channel:'chrome'}),headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
 const fixture=JSON.parse(await readFile('scripts/fixtures/fleet.json','utf8'));
 const state={...fixture,id:'quiet-interest-qa',name:'Small Joys QA',age:35,eraId:'clone_wars',currentYear:-20,currentPlanetId:'coruscant',homeworld:'Coruscant',birthPlanetId:'coruscant',currentJobId:null,careerHistory:[],careerNetwork:undefined,highestRankTier:1,ownedStarshipIds:[],alive:true,prison:null,activeInjury:null,credits:-500,actionsRemaining:4,maxActionsPerYear:4,annualApLedger:undefined,relationships:[],dailyLife:undefined,settlements:undefined,galacticState:undefined,livingGalaxy5:undefined,worldStory:undefined,frontier:undefined,fleetCommand:null,activeSieges:[],pendingEventId:null,pendingProceduralEvent:null,pendingCareerMilestoneId:null,pendingPromotionOffer:null,pendingTransitionId:null,pendingTurningPoint:null,electionState:undefined,chronicle:[],stats:{...fixture.stats,health:70,morale:90},sandboxRules:undefined,expansionState:undefined};
 const context=await browser.newContext({viewport:{width:390,height:844},hasTouch:true,reducedMotion:'reduce',serviceWorkers:'block'});
 await context.route('**/*',r=>/^(data|blob):/.test(r.request().url())||new URL(r.request().url()).origin===origin?r.continue():r.abort());
 await context.addInitScript(({key,state})=>{Math.random=()=>.99;if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify({slot_1:{slotId:'slot_1',updatedAt:new Date().toISOString(),state}}));},{key,state});
 const p=await context.newPage();p.setDefaultTimeout(25000);const errors=[];p.on('pageerror',e=>errors.push(e.message));
 const id=n=>p.getByTestId(n),saved=()=>p.evaluate(key=>JSON.parse(localStorage.getItem(key)).slot_1.state,key);
 const resume=async()=>{await id('title-continue-btn').click();await id('life-story').waitFor();};
 async function self(sub){await id('mobile-tab-self').click();const target=id('life-subtab-'+sub);await id('life-subtab-grid').waitFor();if(!await target.isVisible()&&await id('life-subtab-collapse-toggle').isVisible())await id('life-subtab-collapse-toggle').click();await target.click();}
 async function openDetails(el){await el.waitFor();if(!await el.evaluate(e=>e.open))await el.locator('summary').click();}
 await p.goto(origin+'/');await resume();
 const card=id('annual-interest-card');await openDetails(card);
 const start=await saved();await card.getByTestId('annual-interest-select').selectOption('holodramas');await p.waitForFunction(key=>JSON.parse(localStorage.getItem(key)).slot_1.state.dailyLife?.annualInterest?.status==='active',key);
 const goal=await saved();assert.equal(goal.credits,start.credits);assert.equal(goal.actionsRemaining,start.actionsRemaining);assert.equal(goal.dailyLife.annualInterest.status,'active');
 await card.getByTestId('interest-practice').click();await p.waitForFunction(key=>JSON.parse(localStorage.getItem(key)).slot_1.state.dailyLife?.annualInterest?.status==='completed',key);
 const practiced=await saved();assert.equal(practiced.credits,start.credits);assert.equal(practiced.actionsRemaining,start.actionsRemaining-1);assert.equal(practiced.dailyLife.annualInterest.status,'completed');assert.equal(practiced.dailyLife.interestMementos.length,1);assert.equal(await card.getByTestId('interest-practice').count(),0);
 await card.getByTestId('usual-routine-select').selectOption('rest');await p.waitForFunction(key=>JSON.parse(localStorage.getItem(key)).slot_1.state.dailyLife?.usualRoutine?.routineId==='rest',key);await card.getByTestId('usual-routine-run').click();await p.waitForFunction(key=>{const s=JSON.parse(localStorage.getItem(key)).slot_1.state;return s.dailyLife?.usualRoutine?.lastRunYear===s.currentYear},key);await card.getByTestId('usual-routine-recap').waitFor();
 const rested=await saved();assert.equal(rested.credits,start.credits);assert.equal(rested.actionsRemaining,practiced.actionsRemaining);assert.equal(rested.dailyLife.usualRoutine.lastRunYear,rested.currentYear);assert.ok(await card.getByTestId('usual-routine-run').isDisabled());
 await p.reload();await resume();await openDetails(card);await card.getByTestId('usual-routine-recap').waitFor();assert.equal((await saved()).dailyLife.interestMementos.length,1);
 await card.getByTestId('usual-routine-off').click();await p.waitForFunction(key=>JSON.parse(localStorage.getItem(key)).slot_1.state.dailyLife?.usualRoutine?.routineId===null,key);assert.equal((await saved()).dailyLife.usualRoutine.routineId,null);assert.equal(await card.getByTestId('usual-routine-select').inputValue(),'');
 await self('living');const residence=p.locator('#life-residence');await residence.waitFor();if(await residence.getAttribute('data-collapsed')==='true')await residence.locator(':scope > button').click();const showcase=id('home-showcase');await openDetails(showcase);await id('home-interest-memory').waitFor();assert.match(await id('home-interest-memory').innerText(),/Holo-Dramas/i);
 for (const width of [320,390,720,1280]){await p.setViewportSize({width,height:844});assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));}
 assert.deepEqual(errors,[]);await context.close();console.log('10.5 interests: actual zero-credit practice and earned memento, AP exact, pinned free routine once, reload and opt-out, real residence display, four widths.');
} finally{await browser?.close();await new Promise(resolve=>server.httpServer.close(resolve))}
