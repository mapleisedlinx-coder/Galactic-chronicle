// Disposable browser fixture; no player saves or external audio.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {preview} from 'vite';
const {chromium}=createRequire(process.env.BROWSER_DEPS||import.meta.url)('playwright-core');
const server=await preview({preview:{host:'127.0.0.1',port:4222,strictPort:true}});
let browser;
try {
 browser=await chromium.launch({...(process.env.CHROME_BIN?{executablePath:process.env.CHROME_BIN,args:['--no-sandbox','--disable-dev-shm-usage']}:{channel:'chrome'}),headless:true});
 const fixture=JSON.parse(await readFile('scripts/fixtures/fleet.json','utf8'));
 const s={...fixture,age:28,activeInjury:null,currentJobId:null,factionId:'independent_civilian',highestRankTier:1,yearsInCurrentJob:0,promotionMerit:0,credits:50000,actionsRemaining:4,stats:{health:90,intellect:80,charisma:80,combat:80,morale:80},fleetCommand:null,activeSieges:[],pendingEventId:null,pendingTransitionId:null,pendingPromotionOffer:null,pendingCareerMilestoneId:null,pendingTurningPoint:null,livingGalaxy5:undefined,relationships:[{id:'career-test-comrade',name:'Veteran Sol',species:'Human',role:'Service comrade',age:31,affinity:75,alive:true,serviceIdentity:{owner:fixture.id,slot:'old-slot',replacement:0,tours:4,status:'ready',lastPost:'Coruscant',metYear:fixture.currentYear-6}}],careerHistory:[]};
 const p=await browser.newPage({viewport:{width:360,height:640},hasTouch:true,reducedMotion:'reduce'});
 const errors=[];p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(25000);
 await p.route('**/*',r=>{const u=r.request().url();return /^(data|blob):/.test(u)||u.startsWith('http://127.0.0.1:4222/')?r.continue():r.abort();});
 await p.addInitScript(s=>{const key='sw_life_sim_save_slots_v2';if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify({slot_1:{slotId:'slot_1',updatedAt:new Date().toISOString(),state:s}}));},s);
 const id=n=>p.getByTestId(n);
 const read=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('sw_life_sim_save_slots_v2')).slot_1.state);
 await p.goto('http://127.0.0.1:4222/'); await id('title-continue-btn').click();await id('mobile-tab-path').click();await id('path-subtab-jobs').click();
 const registry=id('career-registry-section');await registry.waitFor();if(await registry.getAttribute('data-collapsed')==='true')await registry.locator('button').first().click();
 const interview=registry.locator('details[data-testid^="job-interview-"]').first();
 await interview.waitFor({state:'attached'});const jobId=(await interview.getAttribute('data-testid')).replace('job-interview-','');
 const before=await read();await id('job-card-'+jobId).locator(':scope > summary').click();await interview.locator('summary').click();
 await id('job-interview-practical-'+jobId).waitFor();const brief=await id('job-interview-practical-'+jobId).innerText();assert.match(brief,/Free · Up to [136] starting merit/);
 await id('job-interview-practical-'+jobId).click();
 await p.waitForFunction(jobId=>JSON.parse(localStorage.getItem('sw_life_sim_save_slots_v2')).slot_1.state.careerNetwork?.interview?.jobId===jobId,jobId);
 const prepared=await read();assert.equal(prepared.actionsRemaining,before.actionsRemaining);assert.equal(prepared.credits,before.credits);
 await id('job-card-'+jobId).getByRole('button',{name:/Apply for /}).click();
 await p.waitForFunction(jobId=>JSON.parse(localStorage.getItem('sw_life_sim_save_slots_v2')).slot_1.state.currentJobId===jobId,jobId);
 const hired=await read();assert.equal(hired.careerNetwork.interview.used,true);assert.equal(hired.promotionMerit,prepared.careerNetwork.interview.merit);
 assert.ok(hired.careerNetwork.active.name);assert.equal(hired.careerNetwork.active.id,prepared.careerNetwork.interview.employer.id);
 for(const [width,height] of [[320,512],[360,640],[720,960],[960,720]]){await p.setViewportSize({width,height});assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));}
 await p.setViewportSize({width:360,height:640});
 await id('mobile-tab-self').click();
 await id('life-subtab-overview').click();
 const moment=id('open-service-reunion-career-test-comrade-'+s.currentYear);
 await moment.waitFor({state:'attached'});
 // 10.1's complete agenda starts collapsed; open it through the public browse control.
 if(!await moment.isVisible()) await id('browse-year-moments').click();
 await moment.waitFor();await moment.click();
 const reply=id('answer-service-reunion-career-test-comrade-'+s.currentYear+'-reconnect');
 await reply.waitFor();assert.match(await reply.innerText(),/Free · \+8 bond/);
 await reply.click();await p.waitForFunction(()=>JSON.parse(localStorage.getItem('sw_life_sim_save_slots_v2')).slot_1.state.relationships.find(r=>r.id==='career-test-comrade').affinity===83);
 assert.equal((await read()).actionsRemaining,hired.actionsRemaining);
 await p.reload();await id('title-continue-btn').click();await p.waitForFunction(()=>JSON.parse(localStorage.getItem('sw_life_sim_save_slots_v2')).slot_1.state.careerNetwork?.active);
 assert.equal((await read()).careerNetwork.active.id,hired.careerNetwork.active.id);assert.deepEqual(errors,[]);
 console.log('Career network: distinct employer displayed, practical interview uses no resources, appointment consumes starting merit once, employer persists across reload and fold layouts.');
} finally {await browser?.close();await new Promise(r=>server.httpServer.close(r));}
