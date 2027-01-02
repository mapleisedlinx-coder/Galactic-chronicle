// Matched production browser tasks on the same controlled untouched save.
// Report interaction counts and elapsed browser time, not human UX/physical Android.
import assert from 'node:assert/strict';
import {readFile,writeFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {preview} from 'vite';
const {chromium}=createRequire(process.env.BROWSER_DEPS||import.meta.url)('playwright-core');
const port=Number(process.env.PORT||4380),key='sw_life_sim_save_slots_v2',baseline=process.env.GC_BASELINE==='1',origin='http://127.0.0.1:'+port;
const seed=JSON.parse(await readFile('scripts/fixtures/fleet.json','utf8'));
const state={...seed,activeInjury:null,stats:{...seed.stats,health:90},actionsRemaining:3,pendingEventId:null,pendingTransitionId:null,pendingPromotionOffer:null,pendingCareerMilestoneId:null,pendingProceduralEvent:null};
const server=await preview({preview:{host:'127.0.0.1',port,strictPort:true}});
let browser;
const records=[],errors=[];
try{
 browser=await chromium.launch({headless:true,...(process.env.CHROME_BIN?{executablePath:process.env.CHROME_BIN}:{channel:'chrome'}),args:['--no-sandbox','--disable-dev-shm-usage']});
 const ctx=await browser.newContext({viewport:{width:390,height:844},hasTouch:true,reducedMotion:'reduce',serviceWorkers:'block'});
 await ctx.route('**/*',r=>/^(data|blob):/.test(r.request().url())||new URL(r.request().url()).origin===origin?r.continue():r.abort());
 await ctx.addInitScript(({key,state})=>{let x=1200116;Math.random=()=>{x=(1664525*x+1013904223)>>>0;return x/4294967296;};if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify({slot_1:{slotId:'slot_1',updatedAt:new Date().toISOString(),state}}));},{key,state});
 const p=await ctx.newPage();p.setDefaultTimeout(30000);p.on('pageerror',e=>errors.push(e.message));
 const id=n=>p.getByTestId(n),read=()=>p.evaluate(key=>JSON.parse(localStorage.getItem(key)).slot_1.state,key);
 const tap=async(el)=>{await el.waitFor({state:'visible'});await el.scrollIntoViewIfNeeded();await el.tap();};
 const fit=()=>p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1);
 const rect=async(el)=>{const r=await el.boundingBox();return Boolean(r&&r.width>=43.5&&r.height>=43.5);};
 const start=performance.now();await p.goto(origin,{waitUntil:'domcontentloaded',timeout:60000});await tap(id('title-continue-btn'));await id('life-scene').waitFor();const launchMs=Math.round(performance.now()-start);
 const before=await read();
 for(const width of [320,390,720,960,1280]){
  await p.setViewportSize({width,height:844});
  const opener=id(width>=1024?'open-quick-jump-btn':'mobile-command-sheet-btn');
  for(const [query,route,anchor] of [
   ['Your local world','local-world','local-world-body'],['Credit & debt','debt','credit-current-balance'],
   ['People of the Galaxy','people-of-the-galaxy','circle-search'],['Horizons','horizons','hz-panel'],
   ['Company HQ','board','business-company-hq'],
  ]){
   const record={width,query,route,taps:0,ready:false,visible:false,fit:false,touch:false,elapsedMs:0};
   const started=performance.now();
   try{
    await tap(opener);record.taps++;await id('command-sheet-search').fill(query);
    const row=id('quick-jump-item-jump-'+route);await row.waitFor();
    record.ready=await row.isEnabled();record.readiness=await row.getAttribute('data-readiness');
    record.touch=await rect(opener)&&await rect(row);
    await tap(row);record.taps++;await id(anchor).waitFor({state:'visible'});
    record.visible=true;record.fit=await fit();
   }catch(e){record.error=String(e.message).split('\n')[0];if(await id('tactical-command-sheet').isVisible())await tap(id('finder-close'));}
   record.elapsedMs=Math.round(performance.now()-started);records.push(record);console.log(JSON.stringify(record));
   // Horizons is a real modal. Closing it is benchmark cleanup, not a failed next route.
   if(await id('hz-panel').isVisible()){await tap(id('hz-panel').getByRole('button',{name:'Close Horizons'}));await id('hz-panel').waitFor({state:'hidden'});}
   if(!baseline)assert.ok(record.visible&&record.ready&&record.taps===2&&record.fit&&record.touch,JSON.stringify(record));
  }
  let returned=false,keyboardError;
  try{
   await opener.focus();await p.keyboard.press('Enter');await id('tactical-command-sheet').waitFor();await p.keyboard.press('Escape');await id('tactical-command-sheet').waitFor({state:'hidden'});
   await p.waitForFunction(testId=>document.activeElement?.getAttribute('data-testid')===testId,width>=1024?'open-quick-jump-btn':'mobile-command-sheet-btn',{timeout:3000});
   returned=true;
  }catch(e){keyboardError=String(e.message).split('\n')[0];if(await id('tactical-command-sheet').isVisible())await tap(id('finder-close'));}
  const keyboard={width,keyboardFocusReturned:returned,keyboardError};records.push(keyboard);console.log(JSON.stringify(keyboard));
  if(!baseline)assert.ok(returned,'Keyboard focus must return to existing Find trigger '+width);

 }
 if(!baseline){
  await p.setViewportSize({width:390,height:844});const opener=id('mobile-command-sheet-btn');
  await tap(opener);await id('command-sheet-search').fill('Force powers');const locked=id('quick-jump-item-jump-powers');await locked.waitFor();assert.equal(await locked.getAttribute('data-readiness'),'locked');assert.ok(await locked.isDisabled());assert.match(await locked.innerText(),/Requires Force sensitivity/);
  await tap(id('finder-availability-ready'));assert.equal(await locked.count(),0);await tap(id('finder-availability-locked'));await locked.waitFor();
  await id('command-sheet-search').fill('Prison cell');const absent=id('quick-jump-item-jump-cell');await absent.waitFor();assert.equal(await absent.getAttribute('data-readiness'),'absent');assert.ok(await absent.isDisabled());assert.match(await absent.innerText(),/No current detention/);
  await tap(id('finder-close'));await id('tactical-command-sheet').waitFor({state:'hidden'});
  console.log('Canonical locked Force path and absent detention distinguished; Ready filter excludes both.');
 }
 const after=await read();assert.equal(after.age,before.age);assert.equal(after.credits,before.credits);assert.equal(after.actionsRemaining,before.actionsRemaining);assert.deepEqual(errors,[]);
 const result={baseline,launchMs,records};console.log(JSON.stringify(result,null,2));if(process.env.GC_NAV_REPORT)await writeFile(process.env.GC_NAV_REPORT,JSON.stringify(result,null,2)+'\n');
}finally{await browser?.close();await new Promise(r=>server.httpServer.close(r));}
