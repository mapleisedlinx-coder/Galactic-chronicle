// Disposable life, no player saves, no external audio or requests.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {preview} from 'vite';
const {chromium}=createRequire(process.env.BROWSER_DEPS||import.meta.url)('playwright-core');
const server=await preview({preview:{host:'127.0.0.1',port:4259,strictPort:true}});
let browser;
try {
 browser=await chromium.launch({...(process.env.CHROME_BIN?{executablePath:process.env.CHROME_BIN}:{channel:'chrome'}),headless:true});
 const p=await browser.newPage({viewport:{width:390,height:844},reducedMotion:'reduce'});p.setDefaultTimeout(20000);
 const errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.route('**/*',r=>/^(data|blob):/.test(r.request().url())||r.request().url().startsWith('http://127.0.0.1:4259/')?r.continue():r.abort());
 const f=JSON.parse(await readFile('scripts/fixtures/fleet.json','utf8'));
 const s={...f,eraId:'clone_wars',currentYear:-21,age:30,forceSensitive:false,forceLevel:0,originId:undefined,serviceObligation:undefined,alive:true,factionId:'independent_civilian',currentPlanetId:'coruscant',currentJobId:null,highestRankTier:1,careerHistory:[],factionRep:{...f.factionRep,jedi_order:80,independent_civilian:60},stats:{health:90,intellect:90,charisma:90,combat:90,morale:90},pendingEventId:null,pendingTransitionId:null,pendingPromotionOffer:null,pendingCareerMilestoneId:null,pendingTurningPoint:null,activeInjury:null};
 await p.addInitScript(s=>{const key='sw_life_sim_save_slots_v2';if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify({slot_1:{slotId:'slot_1',updatedAt:new Date().toISOString(),state:s}}));},s);
 const id=n=>p.getByTestId(n);
 await p.goto('http://127.0.0.1:4259/');await id('title-continue-btn').click();await id('mobile-tab-path').click();await id('path-subtab-jobs').click();
 const registry=id('career-registry-section');await registry.waitFor();if(await registry.getAttribute('data-collapsed')==='true')await registry.locator('button').first().click();
 await id('job-faction-select').selectOption('jedi_order');await p.getByRole('searchbox',{name:'Search career registry'}).fill('Temple Archive Assistant');
 const jobId='civilian_clone_wars_jedi_order_jedi_temple_archives_t1';
 const card=id('job-card-'+jobId);await card.waitFor();await card.scrollIntoViewIfNeeded();assert.match(await card.locator(':scope > summary').innerText(),/Eligible/);
 assert.ok(await card.locator(':scope > summary img[src*="job-portraits/archive.webp"]').evaluate(async img=>{await img.decode();return img.naturalWidth>0}));
 await card.locator(':scope > summary').click();await card.getByRole('button',{name:/Apply for/}).click();
 await p.waitForFunction(id=>JSON.parse(localStorage.getItem('sw_life_sim_save_slots_v2')).slot_1.state.currentJobId===id,jobId);
 const hired=await p.evaluate(()=>JSON.parse(localStorage.getItem('sw_life_sim_save_slots_v2')).slot_1.state);
 assert.equal(hired.factionId,'independent_civilian');assert.equal(hired.forceSensitive,false);assert.ok(hired.careerNetwork.active.name.includes('Jedi Temple Archives'));
 for(const [width,height] of [[320,640],[690,844],[844,690],[1440,900]]){await p.setViewportSize({width,height});assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));}
 assert.deepEqual(errors,[]);console.log('Neutral, non-Force-sensitive Jedi Temple Archive Assistant hired from simplified board; cinematic job art decoded, faction and employer retained on four screen sizes.');
} finally {await browser?.close();await new Promise(r=>server.httpServer.close(r));}
