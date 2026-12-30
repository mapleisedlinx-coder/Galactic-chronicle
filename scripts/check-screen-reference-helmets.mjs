// Disposable local test: approved cinematic helmet assets only; no external media.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {preview} from 'vite';
const {chromium}=createRequire(process.env.BROWSER_DEPS||import.meta.url)('playwright-core');
const server=await preview({preview:{host:'127.0.0.1',port:4262,strictPort:true}});
const base='http://127.0.0.1:4262/';
const fixtures=[
 ['clone_wars',-22,'galactic_republic','clone','cw_rep_clone_trooper','Clone Trooper','clone_phase1',true],
 ['clone_wars',-20,'galactic_republic','clone','cw_rep_clone_trooper','Clone Trooper','clone_phase2',true],
 ['age_of_rebellion',0,'galactic_empire','human','gcw_imp_stormtrooper','Imperial Stormtrooper Private','imperial',true],
 ['rise_of_first_order',34,'first_order','human','fo_fn_stormtrooper','First Order Stormtrooper','first_order',true],
 ['age_of_rebellion',0,'galactic_empire','human','v314_age_of_rebellion_imp_tie_t1','Imperial TIE Flight Cadet','imperial_pilot',true],
 ['age_of_rebellion',0,'rebel_alliance','human','aor_reb_ywing_pilot','Gold Squadron Y-Wing Pilot','rebel_pilot_reference',false]
];
let browser;
try{
 browser=await chromium.launch({...(process.env.CHROME_BIN?{executablePath:process.env.CHROME_BIN}:{channel:'chrome'}),headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
 const life=JSON.parse(await readFile('scripts/fixtures/fleet.json','utf8'));
 const assets=JSON.parse(await readFile('docs/job-portrait-assets.json','utf8')).assets;
 const errors=[];
 for(const [eraId,currentYear,factionId,speciesId,jobId,title,art,fullHelmet] of fixtures){
  const context=await browser.newContext({viewport:{width:390,height:844},serviceWorkers:'block',reducedMotion:'reduce'});
  try{
   const p=await context.newPage();p.setDefaultTimeout(25000);p.on('pageerror',e=>errors.push(art+': '+e.message));await p.route('**/*',r=>r.request().url().startsWith(base)||/^(data|blob):/.test(r.request().url())?r.continue():r.abort());
   const s={...life,name:'Helmet QA',speciesId,speciesName:speciesId==='clone'?'Clone Trooper':'Human',gender:'male',age:26,eraId,currentYear,factionId,currentJobId:jobId,highestRankTier:1,currentPlanetId:'coruscant',originId:undefined,serviceObligation:undefined,retirement:null,pendingEventId:null,pendingTransitionId:null,pendingPromotionOffer:null,pendingCareerMilestoneId:null,pendingTurningPoint:null,activeTempEvent:null,activeInjury:null,relationships:[]};
   await p.addInitScript(state=>{localStorage.setItem('sw_life_sim_save_slots_v2',JSON.stringify({slot_1:{slotId:'slot_1',updatedAt:new Date().toISOString(),state}}));},s);
   const id=n=>p.getByTestId(n);await p.goto(base);await id('title-continue-btn').click();
   const avatar=id('header-character-avatar');await avatar.waitFor();
   assert.equal(await avatar.getAttribute('data-portrait-mode'),fullHelmet?'helmet-webp':'cinematic-webp',art);
   if(fullHelmet){
    assert.equal(await avatar.getAttribute('data-helmet-art'),art);
    assert.ok(await avatar.locator('img[data-helmet-art="'+art+'"]').evaluate(async img=>{await img.decode();return img.naturalWidth===300;}));
   }else assert.ok(await avatar.getAttribute('data-portrait-lineage'),'Rebel pilot keeps player identity');
   await id('mobile-tab-path').click();await id('path-subtab-jobs').click();const registry=id('career-registry-section');await registry.waitFor();if(await registry.getAttribute('data-collapsed')==='true')await registry.locator('button').first().click();
   await id('job-scope-all').click();await id('job-faction-select').selectOption(factionId);await p.getByRole('searchbox',{name:'Search career registry'}).fill(title);
   const card=id('job-card-'+jobId);await card.waitFor();await card.scrollIntoViewIfNeeded();const img=card.locator(':scope > summary img');
   const digest=await img.evaluate(async im=>{await im.decode();if(im.naturalWidth!==300)throw Error('Incorrect art dimensions');const r=await fetch(im.src);if(!r.ok)throw Error('Asset unavailable');const b=await crypto.subtle.digest('SHA-256',await r.arrayBuffer());return Array.from(new Uint8Array(b)).map(v=>v.toString(16).padStart(2,'0')).join('');});
   const manifest=assets.find(a=>a.file.endsWith('/'+art+'.webp'));assert.equal(digest,manifest.sha256,art+' decoded bytes match manifest');
   await card.locator(':scope > summary').click();await id('job-art-'+jobId).waitFor();assert.ok(await id('job-art-'+jobId).evaluate(async im=>{await im.decode();return im.naturalWidth===300;}));
   for(const [width,height] of [[320,640],[390,844],[690,844],[844,690],[1280,900]]){await p.setViewportSize({width,height});assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),art);}
   console.log('Verified actual '+art+' role portrait'+(fullHelmet?' and player helmet':' (identity retained)')+' at five widths');
  }finally{await context.close();}
 }
 assert.deepEqual(errors,[]);console.log('All six approved original concept bitmaps decoded through real game roles, verified hashes, no overflow or JS errors.');
}finally{await browser?.close();await new Promise(r=>server.httpServer.close(r));}
