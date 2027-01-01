// 9.4: exercise current-schema people and real relationship decisions in Chrome.
import assert from 'node:assert/strict';
import { readFile,mkdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { preview } from 'vite';
const {chromium}=createRequire(process.env.BROWSER_DEPS||import.meta.url)('playwright-core');
const artifactDir = process.env.GC_BROWSER_ARTIFACT_DIR || 'ui-checks';
const server=await preview({preview:{host:'127.0.0.1',port:4195,strictPort:true}});
let browser,page;
try{
 await mkdir(artifactDir,{recursive:true});
 browser=await chromium.launch({...(process.env.CHROME_BIN?{executablePath:process.env.CHROME_BIN,args:['--no-sandbox','--disable-dev-shm-usage']}:{channel:'chrome'}),headless:true});
 const p=JSON.parse(await readFile('scripts/fixtures/fleet.json','utf8'));
 const y=p.currentYear;
 function mockPerson(id,name,gender){
   return {id,name,gender,species:'Human',speciesId:'human',role:'Friend',alive:true,age:32,affinity:75,currentPlanetId:'coruscant',currentHomeworld:'Coruscant',occupation:'Dock clerk',
     personality:{key:'person/'+id,traits:{sociability:75,empathy:77,ambition:60,caution:62,principle:75,loyalty:72},values:['family','fairness'],style:'conversation',goal:'belonging',confidenceId:3},
     personalBond:{owner:p.id,trust:75,grievance:12,lastMeaningfulYear:y-2,confidenceKnown:false,goalSupport:0,memory:[]},
     autonomousLife:{contactId:id,track:'trade',careerStep:2,yearsInRole:2,income:2000,lastIncome:2000,savings:10000,factionId:'galactic_republic',controller:'galactic_empire',loyalty:60,lastYear:y,children:0,history:[]}};
 }
 const a=mockPerson('people-a','Mira Vale','female'),b=mockPerson('people-b','Tovan Pell','male');
 const distant={...mockPerson('people-remote','Remote Contact','female'),currentPlanetId:'naboo',currentHomeworld:'Naboo',affinity:35};
 const deceased={...mockPerson('people-deceased','Remembered Contact','male'),alive:false,affinity:35};
 const detained={...mockPerson('people-detained','Detained Contact','male'),detained:true,affinity:35};
 const strained=mockPerson('people-strained','Strained Contact','female');strained.affinity=35;strained.personalBond.trust=30;strained.personalBond.grievance=65;
 const ids=[a.personality.key,b.personality.key].sort();
 const edge={id:JSON.stringify(ids),a:ids[0],b:ids[1],kind:'friendship',affinity:65,trust:62,tension:30,metYear:y-3,lastYear:y,lastMomentYear:y,history:[{year:y,kind:'conflict',text:'Mira Vale and Tovan Pell disagreed about a shared project.'}]};
 Object.assign(p,{age:30,relationships:[a,b,distant,deceased,detained,strained],pendingEventId:null,pendingTransitionId:null,pendingCareerMilestoneId:null,pendingPromotionOffer:null,prison:null,actionsRemaining:4,
  socialGalaxy:{owner:p.id,lastYear:y,edges:[edge],notices:[{id:'ui-people-dispute',edgeId:edge.id,year:y,kind:'conflict',title:'A disagreement between friends',text:edge.history[0].text}]}});
 page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,reducedMotion:'reduce'});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(15000);
 const id=n=>page.getByTestId(n);const tap=async n=>id(n).tap();
 await page.addInitScript(state=>{const key='sw_life_sim_save_slots_v2';if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify({slot_1:{slotId:'slot_1',updatedAt:new Date().toISOString(),state}}));},p);
 await page.goto('http://127.0.0.1:4195/');await tap('title-continue-btn');
 // The actual pair's dispute appears in Your year, not as fictional anonymous mail.
 const picker=id('year-picker');await picker.waitFor();
 const moment=picker.locator('option[value^="story/people-circle-"]');await moment.waitFor({state:'attached'});
 const value=await moment.getAttribute('value');await picker.selectOption(value);
 const card=id(value.slice(6).startsWith('people-')?'story-'+value.slice(6):'');
 await card.waitFor();assert.match(await card.innerText(),/Mira Vale and Tovan Pell/);
 await id('answer-'+value.slice(6)+'-mediate').tap();
 await page.waitForFunction(()=>{const s=JSON.parse(localStorage.getItem('sw_life_sim_save_slots_v2')).slot_1.state;return s.socialGalaxy.edges[0].tension===20&&s.socialGalaxy.notices.length===0;});
 // 10.0: the same contact now speaks in a grounded, deterministic voice.
 const dialogueOption=picker.locator('option[value^="story/people-talk-"]');
 await dialogueOption.waitFor({state:'attached'});
 const dialogueId=(await dialogueOption.getAttribute('value')).slice(6);
 await picker.selectOption('story/'+dialogueId);
 const conversation=id('story-'+dialogueId);await conversation.waitFor();
 assert.match(await conversation.innerText(),/Mira Vale|Tovan Pell/);
 assert.match(await conversation.innerText(),/“[^”]+”/);
 for(const width of [320,390,960]){
   await page.setViewportSize({width,height:844});
   await conversation.scrollIntoViewIfNeeded();
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
   assert.ok(await conversation.evaluate(e=>e.scrollWidth<=e.clientWidth+1));
 }
 await page.setViewportSize({width:390,height:844});
 await tap('mobile-command-sheet-btn');await id('command-sheet-search').fill('People of the Galaxy');
 await tap('quick-jump-item-jump-people-of-the-galaxy');
 const circle=id('galaxy-alive-people');await circle.waitFor();
 // Find opens the drawer asynchronously after the command sheet closes. Wait for its
 // actual content, rather than tapping the summary during that animation and closing it.
 await id('circle-search').waitFor({state:'visible'});
 assert.equal(await circle.evaluate(e=>e.open),true);
 await id('circle-search').fill('Mira Vale');
 const person=page.locator('#circle-person-people-a');await person.waitFor();
 if(!(await person.evaluate(e=>e.open)))await person.locator(':scope > summary').tap();
 const profile=id('person-profile-people-a');await profile.waitFor();
 const context=id('people-belonging-summary');
 assert.match(await context.innerText(),/Current world: Coruscant/);
 assert.match(await context.innerText(),/Starting home: Coruscant|Registered residence: Coruscant/);
 assert.match(await id('person-belonging-people-a').innerText(),/Coruscant · Same world/);
 assert.match(await id('person-belonging-people-a').innerText(),/Reported affiliation \(unverified\): Galactic Republic/);
 assert.match(await profile.innerText(),/Trust/);assert.match(await profile.innerText(),/Fairness/);
 assert.match(await id('person-connections-people-a').innerText(),/Tovan Pell/);
 assert.equal(await profile.getByText('Shared with you in confidence').count(),0);
 for(const width of [320,390,1280]){
  await page.setViewportSize({width,height:844});
  await profile.scrollIntoViewIfNeeded();
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  assert.ok(await profile.evaluate(e=>e.scrollWidth<=e.clientWidth+1));
  await page.screenshot({path:artifactDir+'/people-94-profile-'+width+'.png'});
 }
 await page.setViewportSize({width:390,height:844});
 await person.getByText('Spend time together',{exact:true}).tap();
 await tap('person-talk-people-a-listen');
 await page.waitForFunction(()=>{const s=JSON.parse(localStorage.getItem('sw_life_sim_save_slots_v2')).slot_1.state;return s.relationships.find(r=>r.id==='people-a')?.personalBond?.confidenceKnown===true;});
 await profile.getByText('Shared with you in confidence').waitFor();
 assert.equal(await id('person-talk-people-a-listen').isDisabled(),true);
 // Direct navigation to the other real person resets the circle search.
 await id('person-connections-people-a').getByRole('button',{name:/Tovan Pell/}).tap();
 // React first clears the filter, then the scheduled frame opens the target profile.
 await id('person-profile-people-b').waitFor({state:'visible'});
 assert.equal(await page.locator('#circle-person-people-b').evaluate(e=>e.open),true);
 await page.screenshot({path:artifactDir+'/people-94-network.png'});
 // An actual voluntary pause belongs to the exact actor, costs no AP, and
 // blocks another conversation after reload; it cannot be applied to another actor.
 const bProfile=id('person-profile-people-b');
 await bProfile.getByText('Spend time together',{exact:true}).tap();
 const snapshot=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('sw_life_sim_save_slots_v2')).slot_1.state);
 const beforeBoundary=await snapshot();
 await tap('person-talk-people-b-boundary');
 await id('person-boundary-people-b').waitFor({state:'visible'});
 assert.match(await id('person-boundary-people-b').innerText(),/You requested space/);
 await page.waitForFunction(y=>JSON.parse(localStorage.getItem('sw_life_sim_save_slots_v2')).slot_1.state.relationships.find(r=>r.id==='people-b')?.personalBond?.lastConversationYear===y,y);
 const afterBoundary=await snapshot();
 assert.equal(afterBoundary.actionsRemaining,beforeBoundary.actionsRemaining);
 assert.equal(afterBoundary.credits,beforeBoundary.credits);
 assert.deepEqual(afterBoundary.relationships.find(r=>r.id==='people-a').personalBond,beforeBoundary.relationships.find(r=>r.id==='people-a').personalBond);
 assert.ok(await id('person-talk-people-b-listen').isDisabled());
 // Remote contact offers correspondence rather than physical co-presence.
 const openContact=async key=>{const node=page.locator('#circle-person-'+key);await node.waitFor({state:'visible'});if(!(await node.evaluate(e=>e.open)))await node.locator(':scope > summary').tap();return id('person-profile-'+key);};
 const remote=await openContact('people-remote');
 assert.match(await id('person-belonging-people-remote').innerText(),/Naboo · On another world/);
 await remote.getByText('Keep in touch by correspondence',{exact:true}).tap();
 assert.ok(await id('person-talk-people-remote-listen').isEnabled());
 const dead=await openContact('people-deceased');
 assert.match(await id('person-belonging-people-deceased').innerText(),/Remembered, not available/);
 assert.equal(await dead.getByTestId('person-talk-people-deceased-listen').count(),0);
 const held=await openContact('people-detained');
 assert.match(await id('person-belonging-people-detained').innerText(),/Detained/);
 assert.equal(await held.getByTestId('person-talk-people-detained-listen').count(),0);
 const strainedProfile=await openContact('people-strained');
 await strainedProfile.getByText('Spend time together',{exact:true}).tap();
 const preRefusal=await snapshot();
 const repair=id('person-talk-people-strained-repair');
 assert.match(await repair.innerText(),/not ready to reconcile/);await repair.tap();
 await id('person-boundary-people-strained').waitFor({state:'visible'});
 assert.match(await id('person-boundary-people-strained').innerText(),/Strained Contact requested space/);
 await page.waitForFunction(y=>JSON.parse(localStorage.getItem('sw_life_sim_save_slots_v2')).slot_1.state.relationships.find(r=>r.id==='people-strained')?.personalBond?.lastConversationYear===y,y);
 const refused=await snapshot();
 assert.equal(refused.actionsRemaining,preRefusal.actionsRemaining);
 assert.equal(refused.credits,preRefusal.credits);
 assert.equal(refused.relationships.find(r=>r.id==='people-strained').personalBond.grievance,preRefusal.relationships.find(r=>r.id==='people-strained').personalBond.grievance);
 for(const width of [320,390]){
  await page.setViewportSize({width,height:844});
  const boundary=id('person-boundary-people-b');await boundary.scrollIntoViewIfNeeded();
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  assert.ok(await boundary.evaluate(e=>e.scrollWidth<=e.clientWidth+1));
 }
 await page.setViewportSize({width:390,height:844});
 await page.reload();await tap('title-continue-btn');
 await tap('mobile-command-sheet-btn');await id('command-sheet-search').fill('People of the Galaxy');await tap('quick-jump-item-jump-people-of-the-galaxy');
 await id('circle-search').waitFor({state:'visible'});assert.equal(await circle.evaluate(e=>e.open),true);
 const aAgain=page.locator('#circle-person-people-a');if(!(await aAgain.evaluate(e=>e.open)))await aAgain.locator(':scope > summary').tap();
 await id('person-profile-people-a').getByText('Shared with you in confidence').waitFor();
 assert.equal(await id('circle-network-notice').count(),0);
 const bAgain=page.locator('#circle-person-people-b');if(!(await bAgain.evaluate(e=>e.open)))await bAgain.locator(':scope > summary').tap();
 assert.match(await id('person-boundary-people-b').innerText(),/You requested space/);
 await id('person-profile-people-b').getByText('Spend time together',{exact:true}).tap();
 assert.ok(await id('person-talk-people-b-listen').isDisabled());
 const strainedAgain=page.locator('#circle-person-people-strained');if(!(await strainedAgain.evaluate(e=>e.open)))await strainedAgain.locator(':scope > summary').tap();
 assert.match(await id('person-boundary-people-strained').innerText(),/Strained Contact requested space/);
 assert.deepEqual(errors,[]);
 console.log('9.4: real NPC pair, mediation, direct Find, private confidence, one-use conversation, relationship navigation, three widths and current save passed.');
}finally{await browser?.close();await new Promise(resolve=>server.httpServer.close(resolve));}
