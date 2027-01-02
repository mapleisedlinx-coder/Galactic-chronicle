// Real 11.5 mobile boundary, signed personal choice and durable Chronicle.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createRequire} from 'node:module';
import {preview} from 'vite';
const {chromium}=createRequire(process.env.BROWSER_DEPS||import.meta.url)('playwright-core');
const port=Number(process.env.PORT||4355),origin='http://127.0.0.1:'+port,key='sw_life_sim_save_slots_v2';
const samples=JSON.parse(execFileSync(process.execPath,['--import','tsx','--input-type=module','-e',`
import assert from 'node:assert/strict';
import {buildCatalogForEra,jobsForEra,TRANSITIONS} from './src/engine/testCatalog.ts';
import {createCharacter,ageUpYear,getTransitionOutcomeForCharacter} from './src/engine/engine.ts';
import {getActiveEraPrologue} from './src/engine/eraPrologues.ts';
const clear=s=>({...s,pendingEventId:null,pendingProceduralEvent:null,pendingTransitionId:null,pendingTurningPoint:null,pendingCareerMilestoneId:null,pendingPromotionOffer:null});
const c=buildCatalogForEra('clone_wars');
const prologue=ap=>clear({...createCharacter(c,{name:'Historical personal QA '+ap,eraId:'clone_wars',speciesId:'human',factionId:'independent_civilian',homeworld:'Coruscant',startingYear:-19,startingAge:28},()=>.4),credits:-1575.25,actionsRemaining:ap});
const p=prologue(1),d=prologue(0),view=getActiveEraPrologue(p,c);assert.ok(view);assert.equal(view.choices.find(x=>x.id==='preserve_archives').closingCredits,p.credits);assert.ok(!getActiveEraPrologue(d,c).choices.find(x=>x.id==='decline').lock);
const tr=TRANSITIONS.find(t=>t.id==='trans_36_aby_exegol'),target=buildCatalogForEra(tr.from_era,jobsForEra(tr.to_era));
function crossing(age){
 const raw=createCharacter(target,{name:'Historical witness '+age,eraId:tr.from_era,speciesId:'human',factionId:'independent_civilian',homeworld:'Pasaana',startingAge:age,sandboxRules:{difficulty:'standard',instability:0}},()=>.5);
 const s=clear({...raw,age:age-1,currentYear:tr.trigger_year-1,credits:900,actionsRemaining:5,stats:{health:95,morale:80,intellect:70,charisma:70,combat:70},relationships:[{id:'actual-kin',name:'Actual kin',role:'Parent',age:50,species:'Human',speciesId:'human',alive:true,affinity:80,currentPlanetId:'pasaana',currentHomeworld:'Pasaana'}],currentJobId:null,careerHistory:[]});
 const aged=ageUpYear(s,target,()=>.99);assert.equal(aged.pendingTransitionId,tr.id);
 const choice=getTransitionOutcomeForCharacter(tr,aged,target).choices.find(x=>x.new_faction_id==='independent_civilian'&&!x.isTimelineDivergence&&!x.isFactionPreservation);assert.ok(choice);return {aged,choice:choice.id,transition:tr.id};
}
console.log(JSON.stringify({p,d,prologueId:view.prologue.id,adult:crossing(30),youth:crossing(6)}));
`],{encoding:'utf8',maxBuffer:12*1024*1024}));
const server=await preview({preview:{host:'127.0.0.1',port,strictPort:true}});let browser;const errors=[];
try{
 browser=await chromium.launch({headless:true,...(process.env.CHROME_BIN?{executablePath:process.env.CHROME_BIN}:{channel:'chrome'}),args:['--no-sandbox','--disable-dev-shm-usage']});
 async function open(state){
  const ctx=await browser.newContext({viewport:{width:390,height:844},hasTouch:true,reducedMotion:'reduce',serviceWorkers:'block'});await ctx.route('**/*',r=>/^(data|blob):/.test(r.request().url())||new URL(r.request().url()).origin===origin?r.continue():r.abort());
  await ctx.addInitScript(({key,state})=>{Math.random=()=>.99;if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify({slot_1:{slotId:'slot_1',state,updatedAt:new Date().toISOString()}}));},{key,state});
  const p=await ctx.newPage();p.setDefaultTimeout(30000);p.on('pageerror',e=>errors.push(e.message));const id=n=>p.getByTestId(n),read=()=>p.evaluate(key=>JSON.parse(localStorage.getItem(key)).slot_1.state,key);
  const resume=async()=>{await id('title-continue-btn').tap();await id('life-story').waitFor();};
  const story=async()=>{await id('mobile-tab-self').tap();await id('life-subtab-grid').waitFor();const tab=id('life-subtab-overview');if(!await tab.isVisible()&&await id('life-subtab-collapse-toggle').isVisible())await id('life-subtab-collapse-toggle').tap();await tab.tap();await id('play-mode-story').tap();await id('life-daily-hub').waitFor();};
  const history=async()=>{await id('mobile-tab-chronicle').tap();await id('story-subtab-feed').tap();const a=id('historical-crossroads-archive');await a.waitFor();if(!await a.evaluate(e=>e.open))await a.locator('summary').tap();return a;};
  const sizes=async(card)=>{for(const width of [320,390,690,844,1280]){await p.setViewportSize({width,height:844});await card.waitFor();assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'page overflow '+width);assert.ok(await card.evaluate(e=>e.scrollWidth<=e.clientWidth+1),'card overflow '+width);assert.ok(await card.locator('button:visible').evaluateAll(bs=>bs.every(b=>b.getBoundingClientRect().height>=44&&b.getBoundingClientRect().width>=44)),'touch '+width);}await p.setViewportSize({width:390,height:844});};
  await p.goto(origin);await resume();return {ctx,p,id,read,resume,story,history,sizes};
 }
 for(const [life,choice,ap] of [[samples.p,'preserve_archives',1],[samples.d,'decline',0]]){
  const o=await open(life);await o.story();const spot=o.id('brief-era-prologue-spotlight');await spot.waitFor();await o.sizes(spot);await o.id('open-era-prologue-modal').tap();const options=o.id('era-prologue-quoted-choices'),btn=o.id('era-prologue-modal-choice-'+choice);await options.waitFor();await o.sizes(options);assert.equal(await btn.getAttribute('data-cost'),'0');assert.equal(await btn.getAttribute('data-ap'),String(ap));assert.equal(Number(await btn.getAttribute('data-opening')),life.credits);assert.equal(Number(await btn.getAttribute('data-closing')),life.credits);assert.ok(await o.id('era-prologue-modal-choice-shelter_and_smuggle').isDisabled());assert.ok(await btn.isEnabled());const before=await o.read();await btn.tap();await o.p.waitForFunction(({key,id})=>!!JSON.parse(localStorage.getItem(key)).slot_1.state.eraPrologueDecisions?.[id],{key,id:samples.prologueId});const after=await o.read();assert.equal(after.credits,before.credits);assert.equal(after.actionsRemaining,before.actionsRemaining-ap);assert.equal(after.currentJobId,before.currentJobId);assert.equal(after.promotionMerit,before.promotionMerit);assert.deepEqual(after.factionRep,before.factionRep);
  const archive=await o.history(),rec=o.id('historical-prologue-receipt');await rec.waitFor();assert.match(await rec.innerText(),/Signed cash/);assert.ok((await rec.innerText()).includes('-1,575.25'));await o.sizes(archive);await o.p.reload();await o.resume();await o.history();assert.equal((await o.read()).eraPrologueDecisions[samples.prologueId].choiceId,choice);await o.ctx.close();console.log('Verified real personal prologue '+choice+' · '+ap+' AP, negative signed balance and reload');
 }
 for(const [sample,age] of [[samples.adult,30],[samples.youth,6]]){
  const o=await open(sample.aged),status=o.id('historical-boundary-status');await status.waitFor();assert.match(await status.innerText(),/Ordinary history moves/);const choice=o.id(age===6?'transition-guardian-choice':'transition-choice-'+sample.choice);await choice.waitFor();await o.p.waitForFunction(()=>Array.from(document.querySelectorAll('button[data-testid^="transition-"]')).some(b=>!b.disabled));assert.ok(await choice.isEnabled());await o.sizes(status);await choice.tap();await o.p.waitForFunction(key=>JSON.parse(localStorage.getItem(key)).slot_1.state.eraId==='new_jedi_order',key);const after=await o.read();assert.equal(after.currentPlanetId,'pasaana');assert.equal(after.currentJobId,null);assert.equal(after.credits,sample.aged.credits);assert.equal(after.actionsRemaining,sample.aged.actionsRemaining);assert.equal(after.historicalCrossroads.records.length,1);
  const cinema=o.id('galactic-cinematic-transition');await cinema.waitFor();await o.id('jedi-transition-enter-btn').waitFor();await o.id('jedi-transition-enter-btn').tap();await cinema.waitFor({state:'hidden'});await o.story();const spot=o.id('historical-crossroads-spotlight');await spot.waitFor();await o.sizes(spot);await o.id('review-historical-crossroads').tap();const reply=o.id('answer-historical-crossroads-'+sample.transition+'-talk');await reply.waitFor();assert.ok(await reply.isEnabled());await reply.tap();await o.p.waitForFunction(key=>JSON.parse(localStorage.getItem(key)).slot_1.state.historicalCrossroads.records[0].response?.choice==='talk',key);const answered=await o.read();assert.equal(answered.credits,after.credits);assert.equal(answered.actionsRemaining,after.actionsRemaining-Number(age>=18));assert.equal(answered.currentJobId,null);assert.equal(answered.relationships.find(r=>r.id==='actual-kin').affinity,Math.min(100,after.relationships.find(r=>r.id==='actual-kin').affinity+3));const archive=await o.history();assert.match(await o.id('historical-adaptation-receipt').innerText(),/Actual kin/);assert.match(await archive.innerText(),/Pasaana/);await o.sizes(archive);await o.p.reload();await o.resume();await o.history();assert.match(await o.id('historical-adaptation-receipt').innerText(),/Actual kin/);await o.ctx.close();console.log('Verified actual historical boundary and personal response at age '+age);
 }
 assert.deepEqual(errors,[]);console.log('11.5 actual historical mobile, negative zero-cost personal prologue, guardian/adult boundary, real local response and reload passed.');
}finally{await browser?.close();await new Promise(r=>server.httpServer.close(r));}
