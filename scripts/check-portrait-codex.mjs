// Real browser portrait matrix; disposable current-schema lives, no external media.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {preview} from 'vite';
const {chromium}=createRequire(process.env.BROWSER_DEPS||import.meta.url)('playwright-core');
const server=await preview({preview:{host:'127.0.0.1',port:4261,strictPort:true}});
const base='http://127.0.0.1:4261/';
let browser;
try {
 browser=await chromium.launch({...(process.env.CHROME_BIN?{executablePath:process.env.CHROME_BIN}:{channel:'chrome'}),headless:true});
 const fixture=JSON.parse(await readFile('scripts/fixtures/fleet.json','utf8'));
 const eras=JSON.parse(await readFile('src/data/eras.json','utf8'));
 const species=new Map();
 for(const era of eras)for(const sp of era.speciesPool)if(!species.has(sp.id))species.set(sp.id,{sp,era});
 const errors=[],results=[];
 const checks=[...species.values()];
 async function check({sp,era},index){
  const context=await browser.newContext({viewport:{width:[320,390,690,844,1280][index%5],height:[640,844,844,690,900][index%5]},reducedMotion:'reduce',serviceWorkers:'block'});
  const p=await context.newPage();p.setDefaultTimeout(30000);p.on('pageerror',e=>errors.push(sp.id+': '+e.message));
  await p.route('**/*',r=>r.request().url().startsWith(base)||/^(data|blob):/.test(r.request().url())?r.continue():r.abort());
  const state={...fixture,name:'Codex '+sp.name,speciesId:sp.id,speciesName:sp.name,gender:index%2?'female':'male',age:28,eraId:era.id,currentYear:era.startYear??fixture.currentYear,factionId:'independent_civilian',currentJobId:null,originId:undefined,serviceObligation:undefined,retirement:null,forceSensitive:false,forceLevel:0,activeInjury:null,pendingEventId:null,pendingTransitionId:null,pendingPromotionOffer:null,pendingCareerMilestoneId:null,pendingTurningPoint:null,activeTempEvent:null,careerHistory:[]};
  await p.addInitScript(s=>{const key='sw_life_sim_save_slots_v2';if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify({slot_1:{slotId:'slot_1',updatedAt:new Date().toISOString(),state:s}}));},state);
  try{
   const id=n=>p.getByTestId(n);
   await p.goto(base);await id('title-continue-btn').click();
   const header=id('header-character-avatar');await header.waitFor();assert.equal(await header.getAttribute('data-species'),sp.id,sp.id);
   const headerLineage=await header.getAttribute('data-portrait-lineage');assert.ok(headerLineage,sp.id);
   assert.ok(await header.locator('img').first().evaluate(async img=>{await img.decode();return img.naturalWidth>0;}),sp.id);
   const brief=id('daily-hub-brief-toggle');if(await brief.getAttribute('aria-expanded')==='false')await brief.click();
   const studio=id('portrait-studio');await studio.locator('summary').click();const face=id('studio-portrait');await face.waitFor();
   const cells=new Set();
   for(const age of [2,12,28,72]){
    await studio.getByLabel('Preview age').fill(String(age));
    await p.waitForFunction(({age})=>Number(document.querySelector('[aria-label="Preview age"]')?.value)===age,{age});
    assert.equal(await face.getAttribute('data-species'),sp.id,sp.id);
    assert.equal(await face.getAttribute('data-portrait-lineage'),headerLineage,sp.id+' identity changed with age');
    assert.ok(await face.locator('img').first().evaluate(async img=>{await img.decode();return img.naturalWidth>0;}),sp.id);
    cells.add(await face.getAttribute('data-portrait-cell'));
    assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),sp.id+' overflow');
   }
   assert.ok(cells.size>=3,sp.id+' life stages must progress visually');
   results.push(sp.id);
  } finally {await context.close();}
 }
 for(let i=0;i<checks.length;i+=3)await Promise.all(checks.slice(i,i+3).map((sp,j)=>check(sp,i+j)));
 assert.equal(results.length,17);assert.deepEqual(errors,[]);
 console.log('Cinematic browser matrix: '+results.length+' playable species, four life stages each, five mobile/Fold/desktop viewports, stable identity, decoded portraits, no overflow or page errors.');
} finally {await browser?.close();await new Promise(r=>server.httpServer.close(r));}
