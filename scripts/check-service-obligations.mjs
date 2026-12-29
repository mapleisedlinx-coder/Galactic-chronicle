// Disposable fresh lives; no player saves or external audio access.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {preview} from 'vite';
const {chromium}=createRequire(process.env.BROWSER_DEPS||import.meta.url)('playwright-core');
const server=await preview({preview:{host:'127.0.0.1',port:4211,strictPort:true}});
let browser;
const errors=[];
const id=(p,n)=>p.getByTestId(n);
const read=p=>p.evaluate(()=>JSON.parse(localStorage.getItem('sw_life_sim_save_slots_v2')).slot_1.state);
const waitState=(p,job)=>p.waitForFunction(j=>JSON.parse(localStorage.getItem('sw_life_sim_save_slots_v2')||'{}').slot_1?.state.currentJobId===j,job);
try{
 browser=await chromium.launch({...(process.env.CHROME_BIN?{executablePath:process.env.CHROME_BIN,args:['--no-sandbox','--disable-dev-shm-usage']}:{channel:'chrome'}),headless:true});
 const p=await browser.newPage({viewport:{width:360,height:576},hasTouch:true,reducedMotion:'reduce'});
 p.setDefaultTimeout(25000);p.on('pageerror',e=>errors.push(e.message));
 await p.route('**/*',route=>{const u=route.request().url();return u.startsWith('http://127.0.0.1:4211/')||u.startsWith('data:')||u.startsWith('blob:')?route.continue():route.abort();});
 await p.goto('http://127.0.0.1:4211/');await id(p,'title-new-life-btn').click();
 await p.getByLabel('Jump to era').selectOption('clone_wars');
 await p.locator('[data-livery="galactic_republic"]').click();
 await id(p,'creator-next-step-btn').click();
 await id(p,'character-name-input').fill('CT-1818 QA');
 await id(p,'starting-age-18').click();
 await p.getByRole('button',{name:/Clone Trooper Lifespan/i}).click();
 await id(p,'creator-next-step-btn').click();await id(p,'creator-launch-btn').click();
 await waitState(p,'cw_rep_clone_trooper');
 const initial=await read(p);assert.equal(initial.speciesId,'clone');assert.equal(initial.age,18);assert.equal(initial.serviceObligation.status,'active');
 await id(p,'mobile-tab-path').click();await id(p,'path-subtab-jobs').click();
 const registry=id(p,'career-registry-section');await registry.waitFor();
 if(await registry.getAttribute('data-collapsed')==='true')await registry.locator('button').first().click();
 await id(p,'job-scope-all').click();
 await id(p,'service-filter-army').click();
 await p.getByText('Era, faction, branch & tier',{exact:false}).first().click();
 await p.getByRole('tab',{name:'Army & Ground'}).click();
 await p.getByPlaceholder('Search jobs or ranks…').fill('Heavy Walker Gunner');
 await id(p,'job-card-v314_clone_wars_rep_arm_t1').waitFor();
 // The current assignment and the career registry share the same service record.
 await id(p,'path-subtab-duty').click();
 const assignment=id(p,'career-assignment-section');await assignment.waitFor();
 if(await assignment.getAttribute('data-collapsed')==='true')await assignment.locator('button').first().click();
 const resign=p.getByRole('button',{name:'Review Service Release'});await resign.waitFor();
 await resign.click();const dialog=id(p,'service-exit-review');await dialog.waitFor();
 assert.match(await dialog.innerText(),/Former sponsor standing/);
 for(const [width,height] of [[320,512],[360,576],[720,960],[960,720]]){await p.setViewportSize({width,height});assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));}
 await id(p,'cancel-service-exit').click();assert.equal((await read(p)).currentJobId,initial.currentJobId);assert.equal((await read(p)).credits,initial.credits);
 await resign.click();await id(p,'confirm-service-exit').click();await waitState(p,null);
 const released=await read(p);assert.equal(released.serviceObligation.status,'released');assert.equal(released.credits,Math.max(0,initial.credits-5400));assert.equal(released.factionRep.galactic_republic,Math.max(-100,initial.factionRep.galactic_republic-35));
 assert.deepEqual(errors,[]);console.log('Fresh adult clone creator, army registry Heavy Walker Gunner, exact service penalties, confirm/cancel and four foldable viewports passed.');
}finally{await browser?.close();await new Promise(resolve=>server.httpServer.close(resolve));}
