// 10.4: actual existing Residence/Assets paths on a disposable indebted life.
// No external services; exact signed receipt rows, persisted annual settlement,
// free downsizing, owned-only home display, lawful sale and reload.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {preview} from 'vite';
const {chromium}=createRequire(process.env.BROWSER_DEPS||import.meta.url)('playwright-core');
const port=Number(process.env.PORT||4286);
const origin='http://127.0.0.1:'+port;
const server=await preview({preview:{host:'127.0.0.1',port,strictPort:true}});
const key='sw_life_sim_save_slots_v2';
let browser;
try {
 browser=await chromium.launch({...(process.env.CHROME_BIN?{executablePath:process.env.CHROME_BIN}:{channel:'chrome'}),headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
 const fixture=JSON.parse(await readFile('scripts/fixtures/fleet.json','utf8'));
 const assets=JSON.parse(await readFile('src/data/life.json','utf8')).assets;
 const piece=assets.find(a=>a.type==='collectible'&&a.price>0);
 assert.ok(piece);
 const state={...fixture,name:'Making Ends Meet QA',age:30,credits:-5000,peakCredits:0,currentJobId:null,careerHistory:[],highestRankTier:1,careerNetwork:undefined,
   housingTierId:'sector_apartment',realEstate:{properties:[],primaryPropertyId:null,stewardAutoCollect:false,lastHouseholdActivityYear:null,sharedDinnersHosted:0,totalRentCollected:0},
   ownedAssetIds:[piece.id],ownedStarshipIds:[],ownedVenues:[],ownedPets:[],fleetCommand:null,relationships:[],businessEmpire:undefined,ownedEndgameProjectIds:[],
   annualApLedger:undefined,actionsRemaining:3,maxActionsPerYear:3,activeInjury:null,activeSieges:[],galactic_heat:0,livingGalaxy5:undefined,lastBudget:undefined,
   pendingEventId:null,pendingTransitionId:null,pendingCareerMilestoneId:null,pendingPromotionOffer:null,pendingProceduralEvent:null,pendingTurningPoint:null,
   chronicle:[],alive:true,prison:null,stats:{...fixture.stats,health:99,morale:90}};
 const context=await browser.newContext({viewport:{width:390,height:844},hasTouch:true,reducedMotion:'reduce',serviceWorkers:'block'});
 await context.route('**/*',r=>/^(data|blob):/.test(r.request().url())||new URL(r.request().url()).origin===origin?r.continue():r.abort());
 await context.addInitScript(({state,key})=>{Math.random=()=>.99;if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify({slot_1:{slotId:'slot_1',state,updatedAt:new Date().toISOString()}}));},{state,key});
 const page=await context.newPage();page.setDefaultTimeout(25000);
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 const id=n=>page.getByTestId(n);
 const saved=()=>page.evaluate(key=>JSON.parse(localStorage.getItem(key)).slot_1.state,key);
 const resume=async()=>{await id('title-continue-btn').click();await id('life-story').waitFor();};
 async function sub(primary,subtab){await id((page.viewportSize().width<600?'mobile':'desktop')+'-tab-'+primary).click();
  const target=id('life-subtab-'+subtab);await id('life-subtab-grid').waitFor();
  if(!await target.isVisible()&&await id('life-subtab-collapse-toggle').isVisible())await id('life-subtab-collapse-toggle').click();await target.click();}
 async function openSection(section){await section.waitFor();if(await section.getAttribute('data-collapsed')==='true')await section.locator(':scope > button').click();}
 const residence=page.locator('#life-residence');
 const showHome=async()=>{await sub('self','living');await openSection(residence);};
 async function readReceipt(kind){
  const receipt=residence.getByTestId(kind+'-annual-receipt');await receipt.waitFor();
  const details=receipt.getByTestId(kind+'-receipt-details');if(!await details.evaluate(el=>el.open))await details.locator(':scope > summary').click();
  const result=await receipt.evaluate((el,kind)=>({opening:Number(el.dataset.opening),closing:Number(el.dataset.closing),year:Number(el.dataset.year),lines:[...el.querySelectorAll('[data-testid="'+kind+'-receipt-line"]')].map(row=>({source:row.dataset.source,amount:Number(row.dataset.amount),text:row.innerText}))}),kind);
  assert.ok(result.lines.length>0);assert.ok(result.lines.every(l=>l.source&&Number.isFinite(l.amount)&&l.text.includes('Household')));
  assert.ok(Math.abs(result.opening+result.lines.reduce((n,l)=>n+l.amount,0)-result.closing)<.001,kind+' itemized amounts reconcile');
  return result;
 }
 await page.goto(origin+'/');await resume();await showHome();
 const before=await saved(), forecast=await readReceipt('forecast');
 assert.equal(forecast.opening,before.credits);assert.ok(forecast.closing<0);
 assert.ok(await residence.getByTestId('household-recovery').isVisible());
 const showcase=residence.getByTestId('home-showcase');await showcase.locator('summary').click();
 const art=showcase.getByTestId('home-owned-'+piece.id).locator('img');await art.evaluate(async im=>{im.loading='eager';await im.decode();});
 assert.equal(await art.getAttribute('alt'),piece.name);
 assert.deepEqual(await saved(),before,'browsing forecast and possessions is inert');
 for(const width of [320,390,1280]){await page.setViewportSize({width,height:844});assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));}
 await page.setViewportSize({width:390,height:844});
 const starter=residence.getByTestId('housing-tier-spacer_berth');assert.equal(await starter.isEnabled(),true,'negative cash can choose no-deposit lodging');
 await starter.click();
 await page.waitForFunction(key=>JSON.parse(localStorage.getItem(key)).slot_1.state.housingTierId==='spacer_berth',key);
 const downsized=await saved();assert.equal(downsized.credits,before.credits);assert.equal(downsized.actionsRemaining,before.actionsRemaining);
 const revisedForecast=await readReceipt('forecast');assert.equal(revisedForecast.opening,before.credits);assert.ok(revisedForecast.closing>=forecast.closing,'lower housing cost must not increase the projected deficit');
 await sub('self','year');
 console.log('Forecast and free downsizing verified; advancing via actual year control.');
 const advance=id('mobile-ageup-btn');await advance.waitFor();assert.ok(await advance.isEnabled());await advance.click();
 await page.waitForFunction(({key,year})=>JSON.parse(localStorage.getItem(key)).slot_1.state.currentYear===year+1||!!document.querySelector('[data-testid="pre-year-ledger-modal"][open]'),{key,year:before.currentYear});
 if(await id('pre-year-ledger-modal').isVisible())await id('ledger-advance-year').click();
 await page.waitForFunction(({key,year})=>JSON.parse(localStorage.getItem(key)).slot_1.state.currentYear===year+1,{key,year:before.currentYear});
 const after=await saved();assert.ok(after.lastBudget?.receipt,'normal annual settlement records receipt');
 await showHome();const settled=await readReceipt('settled');
 assert.equal(settled.opening,after.lastBudget.receipt.openingCredits);assert.equal(settled.closing,after.lastBudget.receipt.closingCredits);assert.equal(settled.closing,after.credits);
 await page.reload();await resume();await showHome();assert.deepEqual(await readReceipt('settled'),settled,'exact same receipt after reload');
 await sub('assets','wealth');const shop=id('life-shop-section');await openSection(shop);await shop.getByRole('button',{name:'Owned',exact:true}).click();
 const row=shop.getByTestId('inventory-item-'+piece.id);await row.waitFor();await row.getByRole('button',{name:/Sell \(/}).click();
 await page.waitForFunction(({key,id})=>!JSON.parse(localStorage.getItem(key)).slot_1.state.ownedAssetIds.includes(id),{key,id:piece.id});
 await showHome();if(!await residence.getByTestId('home-showcase').evaluate(el=>el.open))await residence.getByTestId('home-showcase').locator('summary').click();
 assert.equal(await residence.getByTestId('home-owned-'+piece.id).count(),0,'sold item no longer appears at home');
 assert.deepEqual(errors,[]);await context.close();
 console.log('10.4 household browser: reconciled forecast, free negative-cash downsizing, actual year receipt/reload, real owned art and sold item removal, mobile/Fold/desktop layouts.');
}finally{await browser?.close();await new Promise(resolve=>server.httpServer.close(resolve));}
