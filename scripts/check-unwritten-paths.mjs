// Live My Life, real decision receipt and responsive controls for a dated
// fixture. No original user save or external network/audio.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {preview} from 'vite';
const {chromium}=createRequire(process.env.BROWSER_DEPS||import.meta.url)('playwright-core');
const server=await preview({preview:{host:'127.0.0.1',port:4299,strictPort:true}});
let browser;
try{
 browser=await chromium.launch({executablePath:process.env.CHROME_BIN,args:['--no-sandbox','--disable-dev-shm-usage'],headless:true});
 const seed=JSON.parse(await readFile('scripts/fixtures/fleet.json','utf8'));
 // A title and old controller-derived faction are not evidence of membership.
 // This adult actually chose affiliation three years ago, bound to the same
 // stable identity used by the saved contact; it grants no player authority.
 const affiliationEvidence={kind:'voluntary',identityKey:'person/qa-school-friend',factionId:'galactic_empire',year:seed.currentYear-3,planetId:'coruscant'};
 const p={id:'qa-school-friend',name:'Tavi Rann',role:'School friend',age:26,species:'Human',speciesId:'human',alive:true,affinity:60,currentPlanetId:'coruscant',occupation:'Imperial Naval Officer',autonomousLife:{contactId:'qa-school-friend',track:'service',careerStep:3,yearsInRole:3,income:5000,lastIncome:5000,savings:10000,factionId:'galactic_empire',controller:'galactic_empire',loyalty:75,lastYear:seed.currentYear,children:0,history:[{year:affiliationEvidence.year,kind:'allegiance',text:'Tavi Rann chose to join the Galactic Empire.'}],affiliationEvidence}};
 const echo={id:'qa-school-choice',owner:seed.id,personId:p.id,personName:p.name,kind:'school',source:'You shared the credit for your school navigation project with Tavi Rann.',originYear:seed.currentYear-15,originAge:11,dueYear:seed.currentYear,chapter:0};
 const s={...seed,age:26,currentJobId:null,pendingEventId:null,pendingCareerMilestoneId:null,pendingTransitionId:null,pendingPromotionOffer:null,pendingTurningPoint:null,pendingProceduralEvent:null,relationships:[p],unwrittenPaths:{owner:seed.id,lastYear:seed.currentYear,echoes:[echo],stewards:[],reports:[]}};
 const page=await browser.newPage({viewport:{width:320,height:650},hasTouch:true,reducedMotion:'reduce'});page.setDefaultTimeout(15000);const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.addInitScript(state=>{if(!localStorage.getItem('sw_life_sim_save_slots_v2'))localStorage.setItem('sw_life_sim_save_slots_v2',JSON.stringify({slot_1:{slotId:'slot_1',updatedAt:new Date().toISOString(),state}}));},s);
 await page.goto('http://127.0.0.1:4299/');await page.getByTestId('title-continue-btn').tap();
 const pick=page.getByTestId('year-picker');await pick.waitFor();
 const id='unwritten-'+echo.id+'-0';await pick.selectOption('story/'+id);
 const card=page.getByTestId('story-'+id);await card.waitFor();assert.match(await card.innerText(),/Tavi Rann/);assert.match(await card.innerText(),/school navigation project/);assert.match(await card.innerText(),/Imperial Naval Officer/);assert.match(await card.innerText(),/Divided loyalties/i);assert.match(await card.innerText(),/Free · \+5 bond/);
 for(const [width,height] of [[320,650],[360,800],[720,960],[960,720],[1280,844]]){
  await page.setViewportSize({width,height});assert.ok(await card.evaluate(el=>el.scrollWidth<=el.clientWidth+1&&[...el.querySelectorAll('button')].every(b=>b.getBoundingClientRect().height>=44||b.getAttribute('aria-label')==='Enlarge scene')));
 }
 await page.getByTestId('answer-'+id+'-renew').tap();await page.getByTestId('story-result').waitFor();
 const stored=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('sw_life_sim_save_slots_v2')).slot_1.state);
 await page.waitForFunction(()=>JSON.parse(localStorage.getItem('sw_life_sim_save_slots_v2')).slot_1.state.unwrittenPaths?.echoes[0]?.chapter===1);
 const after=await stored();assert.deepEqual(after.relationships.find(r=>r.id==='qa-school-friend').autonomousLife.affiliationEvidence,affiliationEvidence);assert.equal(after.relationships.find(r=>r.id==='qa-school-friend').affinity,65);assert.equal(after.credits,s.credits);assert.equal(after.actionsRemaining,s.actionsRemaining);assert.equal(after.factionId,s.factionId);assert.equal(after.unwrittenPaths.echoes[0].dueYear,s.currentYear+12);
 await page.reload();await page.getByTestId('title-continue-btn').tap();await pick.waitFor();assert.equal(await pick.locator('option[value="story/'+id+'"]').count(),0);assert.equal((await stored()).unwrittenPaths.echoes[0].chapter,1);assert.deepEqual((await stored()).relationships.find(r=>r.id==='qa-school-friend').autonomousLife.affiliationEvidence,affiliationEvidence);
 assert.deepEqual(errors,[]);
 console.log('Unwritten Paths: genuine dated record, opposing allegiance, no forced defection or cost, persistent reply, delayed second chapter, five responsive viewport sizes.');
}finally{await browser?.close();await new Promise(r=>server.httpServer.close(r));}
