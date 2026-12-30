// Fresh save fixtures only; no external audio or network.
import assert from 'node:assert/strict';
import {readFile,mkdir} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {preview} from 'vite';
const {chromium}=createRequire(process.env.BROWSER_DEPS||import.meta.url)('playwright-core');
const url='http://127.0.0.1:4214/';
const artifactDir = process.env.GC_BROWSER_ARTIFACT_DIR || 'ui-checks';
const server=await preview({preview:{host:'127.0.0.1',port:4214,strictPort:true}});
const seed=JSON.parse(await readFile('scripts/fixtures/fleet.json','utf8'));
const save={...seed,name:'Atlas QA',age:25,eraId:'age_of_rebellion',currentYear:1,currentPlanetId:'coruscant',homeworld:'Coruscant',factionId:'independent_civilian',currentJobId:null,ownedStarshipIds:[],alive:true,prison:null,activeInjury:null,credits:180000,actionsRemaining:3,maxActionsPerYear:4,annualApLedger:undefined,pendingEventId:null,pendingProceduralEvent:null,pendingCareerMilestoneId:null,pendingPromotionOffer:null,pendingTransitionId:null};
let browser;const errors=[];
await mkdir(artifactDir,{recursive:true});
async function open(state,disableWebGL=false){
 const ctx=await browser.newContext({viewport:{width:360,height:576},hasTouch:true,reducedMotion:'reduce',serviceWorkers:'block'});
 await ctx.route('**/*',r=>r.request().url().startsWith(url)||/^(data|blob):/.test(r.request().url())?r.continue():r.abort());
 await ctx.addInitScript(({state,disableWebGL})=>{
   localStorage.setItem('sw_life_sim_save_slots_v2',JSON.stringify({slot_1:{slotId:'slot_1',updatedAt:new Date().toISOString(),state}}));
   if(disableWebGL){const original=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(type,...args){return type.startsWith('webgl')?null:original.call(this,type,...args);};}
 },{state,disableWebGL});
 const p=await ctx.newPage();p.setDefaultTimeout(60000);p.on('pageerror',e=>errors.push(e.message));
 await p.goto(url);await p.getByTestId('title-continue-btn').click();
 await p.getByTestId('mobile-tab-galaxy').click();await p.getByTestId('factions-subtab-holomap').click();
 await p.getByTestId('galaxy-map-panel').waitFor();
 return {ctx,p,id:n=>p.getByTestId(n)};
}
try{
 browser=await chromium.launch({...(process.env.CHROME_BIN?{executablePath:process.env.CHROME_BIN}:{channel:'chrome'}),args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'],headless:true});
 const {ctx,p,id}=await open(save);
 // Quote the identical trip through the existing 2D/overview inspector.
 await p.getByRole('combobox',{name:'Locate a world',exact:true}).selectOption('naboo');
 const quote=await id('galaxy-map-travel-btn').innerText();
 await id('open-3d-holomap-btn').click();
 await id('holomap-3d-modal').waitFor();
 const canvas=p.locator('canvas[aria-label="Interactive 3D Galaxy Holomap"]');
 await canvas.waitFor({timeout:45000});
 await p.waitForFunction(()=>document.querySelector('canvas[aria-label="Interactive 3D Galaxy Holomap"]')?.dataset.worldCount==='178');
 assert.equal(await canvas.getAttribute('data-world-count'),'178');
 assert.ok(Number(await canvas.getAttribute('data-territories'))>0);
 assert.ok(Number(await canvas.getAttribute('data-frontlines'))>0);
 assert.ok(Number(await canvas.getAttribute('data-hyperlane-segments'))>30);
 assert.equal(await canvas.getAttribute('data-smuggling-segments'),'8');
 console.log('Rendered all atlas layers and 178 instanced worlds');
 assert.equal(await id('atlas3d-world-select').locator('option').count(),179);
 assert.match(await id('atlas3d-world-detail').innerText(),/Naboo/);
 assert.equal((await id('holomap-3d-travel-btn').innerText()).replace('Travel (','Travel Here ('),quote);
 // Search and focus are independent of zoom and work from the full catalogue.
 await id('atlas3d-search').fill('Tatooine');await id('atlas3d-result-tatooine').click();
 assert.match(await id('atlas3d-world-detail').innerText(),/Tatooine/);
 await id('atlas3d-mode').selectOption('market');
 await p.waitForFunction(()=>document.querySelector('canvas[aria-label="Interactive 3D Galaxy Holomap"]')?.dataset.colorMode==='market');
 assert.match(await id('atlas3d-world-detail').innerText(),/Market .*%/);
 await id('atlas3d-filter').selectOption('force_nexus');
 assert.ok(await id('atlas3d-world-select').locator('option').count()<179);
 await p.waitForFunction(()=>{const n=Number(document.querySelector('canvas[aria-label="Interactive 3D Galaxy Holomap"]')?.dataset.visibleWorlds);return n>0&&n<178;});
 await id('atlas3d-filter').selectOption('all');
 await id('atlas3d-world-select').selectOption('naboo');
 await p.getByText('Map layers & graphics',{exact:true}).click();
 console.log('Map search, focus, travel quote, market colors and filter passed');
 for(const layer of ['territories','grid','hyperlanes','smuggling','frontlines','labels']){
   const b=id('atlas3d-layer-'+layer);await b.click();assert.equal(await b.getAttribute('aria-pressed'),'false');await b.click();assert.equal(await b.getAttribute('aria-pressed'),'true');console.log('Layer toggled:',layer);
 }
 await id('holomap-dock-quality-low').click();console.log('Low-power graphics selected');
 await p.getByText('Map layers & graphics',{exact:true}).click();
 for(const [width,height] of [[320,512],[360,576],[720,960],[960,720],[1280,844]]){
   await p.setViewportSize({width,height});
   await p.waitForTimeout(250);
   const bounds=await id('holomap-3d-modal').evaluate(el=>({scroll:el.scrollWidth,width:el.clientWidth,view:el.querySelector('.atlas3d-view').getBoundingClientRect().height}));
   assert.ok(bounds.scroll<=bounds.width+1,JSON.stringify(bounds));
   assert.ok(bounds.view>=150,JSON.stringify(bounds));
   const oldFrame=Number(await canvas.getAttribute('data-frame'));
   await id('holomap-preset-top').click();
   await p.waitForFunction(old=>{
     const c=document.querySelector('canvas[aria-label="Interactive 3D Galaxy Holomap"]');
     return Number(c?.dataset.frame)>old&&c?.dataset.frameSize===c.parentElement.clientWidth+'x'+c.parentElement.clientHeight;
   },oldFrame,{timeout:60000});
   // Static low-power rendering must retain actual colored WebGL pixels, not just HTML labels.
   await p.waitForTimeout(250);
   assert.ok(await canvas.evaluate(c=>{
     const gl=c.getContext('webgl2');if(!gl)return false;
     const pixel=new Uint8Array(4);
     for(const [x,y] of [[.5,.5],[.35,.5],[.65,.5],[.5,.35],[.5,.65]]){
       gl.readPixels(Math.floor(gl.drawingBufferWidth*x),Math.floor(gl.drawingBufferHeight*y),1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel);
       if(Math.max(pixel[0],pixel[1],pixel[2])>35)return true;
     }
     return false;
   }),'WebGL scene cleared while stationary');
   await p.screenshot({path:artifactDir+'/atlas3d-'+width+'.png'});console.log('Layout rendered:',width,height);
 }
 await p.getByText('Hyperlane & front-line intelligence',{exact:true}).click();
 const options=await id('atlas3d-hyperlane').locator('option').count();assert.ok(options>5);
 await id('atlas3d-hyperlane').selectOption({index:1});
 await id('atlas3d-world-select').selectOption('naboo');
 await id('holomap-3d-return-2d').click();await id('holomap-3d-modal').waitFor({state:'hidden'});
 assert.equal(await id('map-2d').getAttribute('aria-pressed'),'true');
 assert.match(await id('galaxy-map-inspector').innerText(),/Naboo/);
 assert.equal(await id('galaxy-map-travel-btn').innerText(),quote);
 await ctx.close();
 // The fallback is explicit, usable, and keeps selection.
 const no=await open({...save,age:13},true);
 await no.id('open-3d-holomap-btn').click();
 await no.p.getByText('Return to Map',{exact:true}).waitFor();
 await no.id('atlas3d-world-select').selectOption('naboo');
 await no.p.getByText('Hyperlane & front-line intelligence',{exact:true}).click();
 await no.id('atlas3d-hyperlane').selectOption({index:1});
 assert.equal(await no.p.getByRole('button',{name:'Launch trade convoy'}).count(),0);
 await no.id('atlas3d-world-select').selectOption('naboo');
 assert.equal(await no.id('holomap-3d-travel-btn').isDisabled(),true);
 await no.p.getByText('Return to Map',{exact:true}).click();
 assert.equal(await no.id('map-2d').getAttribute('aria-pressed'),'true');
 assert.match(await no.id('galaxy-map-inspector').innerText(),/Naboo/);
 await no.ctx.close();
 assert.deepEqual(errors,[]);
 console.log('Detailed 3D atlas passed: 178 worlds, search, same travel quote, live filter/color modes, layers, five responsive widths, selected world carried to 2D, WebGL fallback & underage travel lock.');
}finally{await browser?.close();await new Promise(r=>server.httpServer.close(r));}
