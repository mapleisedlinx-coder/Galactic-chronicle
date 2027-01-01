// Current-build mobile UI: actual offered chapter, separate identities, exact AP,
// persistence and a new branch from the real Butterfly Effect entry point.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {preview} from 'vite';
const {chromium}=createRequire(process.env.BROWSER_DEPS||import.meta.url)('playwright-core');
const port=Number(process.env.PORT||4294),origin='http://127.0.0.1:'+port,key='sw_life_sim_save_slots_v2';
const server=await preview({preview:{host:'127.0.0.1',port,strictPort:true}});
let browser;
const seed=JSON.parse(await readFile('scripts/fixtures/fleet.json','utf8'));
function fixture(id,remote=false){
 const year=-20,world=remote?'naboo':'coruscant',theme=remote?'long-distance':'creative-project';
 const mk=(id,planet)=>({id,name:'Same Name',role:'Friend',age:34,alive:true,species:'Human',speciesId:'human',currentPlanetId:planet,currentHomeworld:planet==='naboo'?'Naboo':'Coruscant',occupation:'Studio apprentice',affinity:68,
  personality:{key:'person/'+id,traits:{sociability:65,empathy:65,ambition:65,caution:55,principle:65,loyalty:62},values:['freedom','community'],style:'conversation',goal:'creativity',confidenceId:1},
  autonomousLife:{contactId:id,track:'creative',careerStep:1,yearsInRole:2,income:1700,lastIncome:1700,savings:4000,factionId:'independent_civilian',controller:'galactic_republic',loyalty:65,lastYear:year,children:0,history:[]}});
 const a=mk('circle-a',world),b=mk('circle-b','coruscant');
 const fact=remote?'Same Name is currently on a different world.':'Same Name has a creative direction and lives on this world.';
 const r={owner:id,route:id,year,sourceYear:year,contactId:a.id,contactName:a.name,identityKey:a.personality.key,role:a.role,playerPlanet:'coruscant',contactPlanet:world,theme,fact,mode:remote?'correspondence':'in person',status:'offered'};
 r.id='people-interwoven/'+[r.owner,r.route,r.year,r.sourceYear,r.contactId,r.identityKey,r.role,r.playerPlanet,r.contactPlanet,r.theme,r.fact].map(v=>encodeURIComponent(String(v))).join('/');
 return {...seed,id,name:'Interwoven QA',age:35,eraId:'clone_wars',currentYear:year,currentPlanetId:'coruscant',homeworld:'Coruscant',birthPlanetId:'coruscant',currentJobId:null,factionId:'independent_civilian',careerHistory:[],highestRankTier:1,careerNetwork:undefined,ownedStarshipIds:[],alive:true,prison:null,credits:15000,
  actionsRemaining:4,maxActionsPerYear:4,annualApLedger:undefined,relationships:[a,b],timeline:undefined,sandboxRules:undefined,interwoven:{owner:id,route:id,policy:'standard',lastYear:year,records:[r]},socialGalaxy:undefined,activeInjury:null,activeSieges:[],pendingEventId:null,pendingTransitionId:null,pendingTurningPoint:null,pendingCareerMilestoneId:null,pendingPromotionOffer:null,pendingProceduralEvent:null,fleetCommand:null,frontier:undefined,chronicle:[],stats:{...seed.stats,health:99,morale:90},worldStory:undefined,galacticState:undefined,livingGalaxy5:undefined,electionState:undefined};
}
const errors=[];
async function open(state){
 const context=await browser.newContext({viewport:{width:390,height:844},hasTouch:true,reducedMotion:'reduce',serviceWorkers:'block'});
 await context.route('**/*',r=>/^(data|blob):/.test(r.request().url())||new URL(r.request().url()).origin===origin?r.continue():r.abort());
 await context.addInitScript(({key,state})=>{Math.random=()=>.99;if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify({slot_1:{slotId:'slot_1',updatedAt:new Date().toISOString(),state}}));},{key,state});
 const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(30000);
 const id=n=>page.getByTestId(n),saved=(slot='slot_1')=>page.evaluate(({key,slot})=>JSON.parse(localStorage.getItem(key))[slot]?.state,{key,slot});
 const resume=async()=>{await id('title-continue-btn').click();await id('life-story').waitFor();};
 const circle=async()=>{await id('mobile-command-sheet-btn').click();await id('command-sheet-search').fill('People of the Galaxy');await id('quick-jump-item-jump-people-of-the-galaxy').click();await id('circle-search').waitFor();};
 const recordWait=(slot,status)=>page.waitForFunction(({key,slot,status})=>JSON.parse(localStorage.getItem(key))[slot]?.state.interwoven?.records?.[0]?.status===status,{key,slot,status});
 await page.goto(origin+'/');await resume();return {context,page,id,saved,resume,circle,recordWait};
}
try{
 browser=await chromium.launch({...(process.env.CHROME_BIN?{executablePath:process.env.CHROME_BIN}:{channel:'chrome'}),headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
 const d=await open(fixture('interwoven-decline',true));await d.circle();
 const invitation=d.id('interwoven-invitation');await invitation.waitFor();assert.equal(await invitation.getAttribute('data-mode'),'correspondence');assert.equal(await invitation.getAttribute('data-actor'),'circle-a');
 const before=await d.saved();await d.id('interwoven-choice-decline').click();await d.id('interwoven-quiet').waitFor();await d.recordWait('slot_1','declined');
 const declined=await d.saved();assert.equal(declined.actionsRemaining,before.actionsRemaining);assert.equal(declined.credits,before.credits);assert.deepEqual(declined.relationships,before.relationships);
 await d.id('interwoven-policy-minimal').click();await d.page.waitForFunction(key=>JSON.parse(localStorage.getItem(key)).slot_1.state.interwoven.policy==='minimal',key);
 await d.page.reload();await d.resume();await d.circle();assert.equal(await d.id('interwoven-policy-minimal').getAttribute('aria-pressed'),'true');await d.context.close();
 const a=await open(fixture('interwoven-accept'));
 const picker=a.id('year-picker'),option=picker.locator('option[value^="story/people-interwoven/"]');await option.waitFor({state:'attached'});
 const original=(await option.getAttribute('value')).slice(6);
 await picker.selectOption('story/'+original);const card=a.id('story-'+original);await card.waitFor();assert.match(await card.innerText(),/Same Name|creative/i);
 for(const width of [320,390,720,1280]){await a.page.setViewportSize({width,height:844});assert.ok(await a.page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));assert.ok(await card.evaluate(e=>e.scrollWidth<=e.clientWidth+1));}
 await a.page.setViewportSize({width:390,height:844});
 // A real present-point fork has a fresh ticket and cannot alter the source.
 await a.id('overview-lens-archives').click();await a.id('subsystem-drawer').waitFor();if(await a.id('drawer-filter-all').getAttribute('aria-pressed')!=='true')await a.id('drawer-filter-all').click();
 await a.id('butterfly').click();await a.id('bf-point-0').waitFor();await a.id('bf-name').fill('Alternate circle');await a.id('bf-create').click();await a.id('bf-play-slot_2').waitFor();
 await a.page.waitForFunction(key=>!!JSON.parse(localStorage.getItem(key)).slot_2?.state.interwoven?.records?.[0]?.id,key);
 const fork=await a.saved('slot_2');assert.notEqual(fork.interwoven.records[0].id,original);assert.equal(fork.interwoven.records[0].status,'offered');assert.equal(fork.interwoven.route,fork.timeline.id);
 assert.equal((await a.saved()).interwoven.records[0].status,'offered');
 await a.id('bf-play-slot_2').click();await a.circle();const forkInvite=a.id('interwoven-invitation');await forkInvite.waitFor();assert.equal(await forkInvite.getAttribute('data-actor'),'circle-a');
 const beforeFork=await a.saved('slot_2');const accept=a.id('interwoven-choice-accept');assert.equal(await accept.getAttribute('data-ap'),'1');assert.ok(await accept.evaluate(e=>e.getBoundingClientRect().height>=44));
 await accept.click();await a.recordWait('slot_2','accepted');
 const after=await a.saved('slot_2');assert.equal(after.credits,beforeFork.credits);assert.equal(after.actionsRemaining,beforeFork.actionsRemaining-1);
 assert.deepEqual(after.relationships.find(r=>r.id==='circle-b'),beforeFork.relationships.find(r=>r.id==='circle-b'));assert.equal((await a.saved()).interwoven.records[0].status,'offered');
 const dossier=a.page.locator('#circle-person-circle-a');if(!await dossier.evaluate(e=>e.open))await dossier.locator(':scope > summary').click();
 const h=a.id('interwoven-history-circle-a');await h.locator('summary').click();await h.locator('[data-status="accepted"]').waitFor();assert.equal(await a.id('interwoven-history-circle-b').count(),0);
 await a.page.reload();await a.resume();await a.circle();assert.equal(await a.id('interwoven-invitation').count(),0);const again=a.page.locator('#circle-person-circle-a');if(!await again.evaluate(e=>e.open))await again.locator(':scope > summary').click();
 const history=a.id('interwoven-history-circle-a');await history.locator('summary').click();await history.locator('[data-record-id="'+after.interwoven.records[0].id+'"]').waitFor();
 assert.deepEqual(errors,[]);await a.context.close();
 // The same canonical reply quote powers My Life, the Circle inbox and the actual transfer.
 const mailState=(duplicate=false)=>{const s=fixture(duplicate?'contact-ambiguous':'contact-aid');return {...s,interwoven:undefined,
  relationships:s.relationships.map((r,i)=>({...r,autonomousLife:{...r.autonomousLife,savings:i===0?999900:4000,invitation:{id:duplicate?'legacy-ambiguous':i===0?'legacy-cap':'legacy-valid',owner:s.id,year:s.currentYear,kind:'crisis',title:'An actual contact needs help',text:'A difficult year.'}}}))};};
 const mail=await open(mailState());
 const mailPicker=mail.id('year-picker');await mailPicker.locator('option[value="story/legacy-cap"]').waitFor({state:'attached'});await mailPicker.selectOption('story/legacy-cap');
 const capChoice=mail.id('answer-legacy-cap-support');await capChoice.waitFor();assert.equal(await capChoice.isDisabled(),true);assert.match(await capChoice.innerText(),/cannot receive the full transfer/i);
 await mail.circle();const cap=mail.id('circle-support-circle-a'),valid=mail.id('circle-support-circle-b');await cap.waitFor();await valid.waitFor();assert.equal(await cap.isDisabled(),true);assert.match(await cap.innerText(),/cannot receive the full transfer/i);assert.equal(await valid.isEnabled(),true);
 const mailBefore=await mail.saved();await valid.click();await mail.page.waitForFunction(key=>!JSON.parse(localStorage.getItem(key)).slot_1.state.relationships.find(r=>r.id==='circle-b').autonomousLife.invitation,key);
 const settled=await mail.saved();assert.equal(settled.credits,mailBefore.credits-150);assert.equal(settled.relationships.find(r=>r.id==='circle-b').autonomousLife.savings,4150);assert.equal(settled.relationships.find(r=>r.id==='circle-a').autonomousLife.savings,999900);
 assert.equal(await mail.id('circle-support-circle-b').count(),0);await mail.context.close();
 const ambiguous=await open(mailState(true));assert.equal(await ambiguous.id('year-picker').locator('option[value="story/legacy-ambiguous"]').count(),0);await ambiguous.circle();assert.equal(await ambiguous.id('circle-inbox').count(),0);await ambiguous.context.close();
 assert.deepEqual(errors,[]);
 console.log('10.6: mobile remote decline, save-owned policy, My Life invitation, real Butterfly fork and exact 1 AP acceptance, equal-name dossier, reload, four viewports, no page errors.');
}finally{await browser?.close();await new Promise(resolve=>server.httpServer.close(resolve));}
