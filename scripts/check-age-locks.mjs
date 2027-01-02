// Browser regression for the actual age-two Galactic Event report.
// Every scenario uses a new current-schema fixture in an isolated browser page.
import assert from 'node:assert/strict';
import { mkdir, readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import {execFileSync} from 'node:child_process';
import { preview } from 'vite';
const { chromium } = createRequire(process.env.BROWSER_DEPS || import.meta.url)('playwright-core');
const artifactDir = process.env.GC_BROWSER_ARTIFACT_DIR || 'ui-checks';
const server = await preview({preview:{host:'127.0.0.1',port:4190,strictPort:true}});
let browser;
await mkdir(artifactDir,{recursive:true});
try {
  browser=await chromium.launch({...(process.env.CHROME_BIN?{executablePath:process.env.CHROME_BIN}:{channel:'chrome'}),headless:true});
  const errors=[];
  const fixture=JSON.parse(await readFile('scripts/fixtures/fleet.json','utf8'));
  const base={...fixture,name:'Age Lock QA',age:2,eraId:'clone_wars',factionId:'galactic_republic',currentYear:-19,
    currentJobId:null,careerHistory:[],highestRankTier:1,pendingEventId:null,pendingProceduralEvent:null,
    pendingPromotionOffer:null,pendingCareerMilestoneId:null,alive:true,prison:null,credits:500,actionsRemaining:3,
    // Only historically earlier recorded triggers are valid at this source-era fixture.
    triggeredTransitions:fixture.triggeredTransitions.filter(id=>['trans_3959_bby_star_forge','trans_22_bby_geonosis'].includes(id))};
  const open=async (state,controlled=false)=>{
    const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,reducedMotion:'reduce'});
    page.setDefaultTimeout(15000);page.on('pageerror',e=>errors.push(e.message));
    await page.addInitScript(({s,controlled})=>{if(controlled)Math.random=()=>.99;const key='sw_life_sim_save_slots_v2';if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify({slot_1:{slotId:'slot_1',updatedAt:new Date().toISOString(),state:s}}));},{s:state,controlled});
    await page.goto('http://127.0.0.1:4190/');
    await page.getByTestId('title-continue-btn').click();
    return page;
  };
  const read=page=>page.evaluate(()=>JSON.parse(localStorage.getItem('sw_life_sim_save_slots_v2')).slot_1.state);
  {
    const page=await open({...base,pendingTransitionId:'trans_19_bby_order_66'});
    const alert=page.getByTestId('galactic-alert-modal');
    await alert.waitFor();
    assert.match(await page.getByTestId('transition-youth-safeguard').innerText(),/Independent allegiance unlocks at age 14/);
    assert.equal(await alert.getByTestId('transition-guardian-choice').count(),1);
    assert.equal(await alert.getByTestId('transition-preservation-choice').count(),0);
    assert.equal(await alert.getByTestId('transition-divergence-choice').count(),0);
    assert.equal(await alert.getByRole('button',{name:/pledge|defect|inquisitor|stormtrooper/i}).count(),0);
    await page.screenshot({path:artifactDir+'/age-two-galactic-alert.png'});
    await alert.getByTestId('transition-guardian-choice').click();
    await page.waitForFunction(()=>JSON.parse(localStorage.getItem('sw_life_sim_save_slots_v2')).slot_1.state.pendingTransitionId===null);
    const result=await read(page);
    assert.equal(result.factionId,'independent_civilian');assert.equal(result.eraId,'reign_of_empire');
    assert.equal(result.age,2);assert.equal(result.currentJobId,null);assert.equal(result.credits,base.credits);
    await page.close();
  }
  // Same event already settled: this legacy stale fixture must clear the old
  // pending prompt without awarding a second era transition or changing money.
  {
    const stale=await open({...base,triggeredTransitions:[...base.triggeredTransitions,'trans_19_bby_order_66'],pendingTransitionId:'trans_19_bby_order_66'});
    await stale.waitForFunction(()=>JSON.parse(localStorage.getItem('sw_life_sim_save_slots_v2')).slot_1.state.pendingTransitionId===null);
    const settled=await read(stale);assert.equal(settled.eraId,base.eraId);assert.equal(settled.age,base.age);assert.equal(settled.credits,base.credits);
    assert.equal(await stale.getByTestId('galactic-alert-modal').count(),0);await stale.close();
  }
  {
    const event={id:'age-qa-event',title:'A Broadcast at Home',category:'galactic',prompt:'Your guardians listen to the news.',weight:1,minAge:0,maxAge:12,choices:[
      {id:'pledge',label:'Pledge allegiance to the Separatists',success_outcome:{text:'You pledge.',stat_changes:{},credits_delta:400,reputation_delta:{},death_chance:0,grant_faction:'cis_separatists'}},
      {id:'family',label:'Stay safe with your family',success_outcome:{text:'You stay at home.',stat_changes:{},credits_delta:0,reputation_delta:{},death_chance:0}},
    ]};
    const page=await open({...base,currentYear:-20,pendingTransitionId:null,pendingEventId:event.id,pendingProceduralEvent:event});
    const modal=page.getByTestId('event-modal');await modal.waitFor();
    const pledge=modal.getByRole('button',{name:/Pledge allegiance/});
    assert.equal(await pledge.count(),0);
    await page.keyboard.press('2');
    assert.equal((await read(page)).factionId,base.factionId);
    assert.equal((await read(page)).pendingEventId,event.id);
    await page.screenshot({path:artifactDir+'/age-two-locked-event-choice.png'});
    await modal.getByRole('button',{name:/Stay safe with your family/}).click();
    await page.waitForFunction(()=>JSON.parse(localStorage.getItem('sw_life_sim_save_slots_v2')).slot_1.state.pendingEventId===null);
    const result=await read(page);
    assert.equal(result.factionId,base.factionId);assert.equal(result.credits,base.credits);assert.equal(result.age,2);
    await page.close();
  }
  // Controlled actual audited source appointment: choose Exegol in the real mobile alert.
  {
    const job='civilian_rise_of_first_order_bounty_hunters_guild_guild_public_clinics_t4';
    const state={...base,age:26,currentYear:36,eraId:'rise_of_first_order',factionId:'bounty_hunters_guild',
      homeworld:'Pasaana',currentPlanetId:'pasaana',birthPlanetId:'pasaana',currentJobId:job,
      highestRankTier:4,yearsInCurrentJob:2,promotionMerit:100,careerNetwork:undefined,
      careerHistory:[{jobId:job,title:'Clinic Coordinator',factionId:'bounty_hunters_guild',rankTier:4,startYear:34,endYear:null,yearsServed:2}],
      pendingTransitionId:'trans_36_aby_exegol',pendingTurningPoint:null,activeSieges:[],worldStory:undefined,livingGalaxy5:undefined,
      fleetCommand:null,activeInjury:null,prison:null,chronicle:[],credits:100000,annualApLedger:undefined,
      stats:{health:99,intellect:95,charisma:95,combat:80,morale:90}};
    const page=await open(state,true),alert=page.getByTestId('galactic-alert-modal');await alert.waitFor();
    const choice=alert.getByRole('button',{name:/Join the Free Worlds Coalition/i});
    await choice.getByText(/Regional Clinic Manager/).waitFor();
    const terms=choice.getByTestId('transition-career-terms');await terms.waitFor();
    assert.match(await terms.innerText(),/Location unchanged: Pasaana/);
    assert.match(await terms.innerText(),/retains 2 yrs tenure and 100 promotion merit/);
    assert.match(await alert.getByTestId('transition-prior-appointment').innerText(),/Clinic Coordinator/);
    assert.match(await terms.innerText(),/Promotions still need earned work/);
    const lore=alert.getByTestId('transition-lore-toggle');if(await lore.count())assert.ok(await page.evaluate(()=>Boolean(document.querySelector('[data-testid="transition-choice-exg_def_nr"]').compareDocumentPosition(document.querySelector('[data-testid="transition-lore-toggle"]')) & Node.DOCUMENT_POSITION_FOLLOWING)));
    assert.doesNotMatch(await choice.innerText(),/Coruscant Cybernetic/);
    assert.match(await choice.innerText(),/Tier 4/);
    await choice.click();
    await page.waitForFunction(()=>{const s=JSON.parse(localStorage.getItem('sw_life_sim_save_slots_v2')).slot_1.state;return s.pendingTransitionId===null&&s.eraId==='new_jedi_order';});
    const result=await read(page);assert.equal(result.currentPlanetId,'pasaana');
    assert.equal(result.currentJobId,'civilian_new_jedi_order_new_republic_new_republic_rehabilitation_clinics_t4');
    assert.equal(result.careerNetwork?.active?.planetId,'pasaana');assert.equal(result.yearsInCurrentJob,2);
    assert.equal(result.careerHistory.filter(h=>h.endYear==null).length,1);
    assert.ok(result.chronicle.some(e=>e.title.includes('Exegol')&&e.body.includes('Location unchanged: Pasaana')&&e.body.includes('verified employer')));
    await page.close();
    const independent=await open(state,true),independentAlert=independent.getByTestId('galactic-alert-modal');await independentAlert.waitFor();
    const leave=independentAlert.getByTestId('transition-choice-exg_def_civ');await leave.waitFor();
    const leaveTerms=leave.getByTestId('transition-career-terms');assert.match(await leaveTerms.innerText(),/No employment wages/);
    assert.match(await leaveTerms.innerText(),/no new appointment authority/);await leave.click();
    await independent.waitForFunction(()=>{const s=JSON.parse(localStorage.getItem('sw_life_sim_save_slots_v2')).slot_1.state;return s.pendingTransitionId===null&&s.eraId==='new_jedi_order';});
    const free=await read(independent);assert.equal(free.currentJobId,null);assert.equal(free.currentPlanetId,'pasaana');
    assert.ok(free.chronicle.some(e=>e.title.includes('Exegol')&&e.body.includes('No employment wages until a lawful new appointment')));
    await independent.close();
  }
  // Actual eligible current appointment, then genuine paid work in two
  // years for the sovereign age gate. Same-grade passive and raw title controls
  // cannot unlock a galactic historical mandate.
  const sovereign=JSON.parse(execFileSync(process.execPath,['--import','tsx','--input-type=module','-e',`
import assert from 'node:assert/strict';
import {buildCatalogForEra,jobsForEra,makeSeededRng,TRANSITIONS} from './src/engine/testCatalog.ts';
import {createCharacter,applyForJob,ageUpYear,executeJobOperation,getAvailableJobOperations,getTransitionOutcomeForCharacter} from './src/engine/engine.ts';
import {enforceAttributeHardCaps} from './src/engine/statGrowth.ts';
import {acknowledgeCareerCeremony} from './src/testing/careerProofFixture.ts';
import {deferPromotionReminder} from './src/engine/simulation/promotionOffer.ts';
import {historicalApexGate,historicalThroneCost} from './src/engine/governance/historicalAuthority.ts';
import {syncCareerNetwork} from './src/engine/careerNetwork.ts';
const tr=TRANSITIONS.find(t=>t.id==='trans_36_aby_exegol'),c=buildCatalogForEra(tr.from_era,jobsForEra(tr.to_era)),job=c.jobs.find(j=>j.id==='fo_fleet_admiral_t15');
function fixture(age,work){const now=Date.now,random=Math.random;Date.now=()=>1711156000000;Math.random=makeSeededRng(205);try{
 const start=createCharacter(c,{name:'Actual historical age gate '+age+' '+work,eraId:tr.from_era,factionId:'first_order',startingAge:age-(work?2:1),startingYear:tr.trigger_year-(work?2:1),speciesId:'human',homeworld:'Corellia',livingGalaxy:true,sandboxRules:{difficulty:'standard',instability:0}},makeSeededRng(6));
 const qualified=enforceAttributeHardCaps({...start,stats:{...start.stats,intellect:100,combat:100,charisma:100,health:100,morale:100},factionRep:{...start.factionRep,first_order:100},credits:2000000,careerHistory:[{jobId:job.id,title:job.title,factionId:job.faction,rankTier:job.rankTier,startYear:start.currentYear,endYear:start.currentYear,yearsServed:0}]});
 const hired=applyForJob(qualified,job.id,c);assert.ok(hired.success,hired.message);let s=acknowledgeCareerCeremony(hired.state,c);
 for(let i=0;i<(work?2:1);i++){if(work)for(const op of getAvailableJobOperations(s,c).slice(0,3)){const r=executeJobOperation(s,op.id,c,()=>.01);assert.ok(r.success&&r.passed);s=r.state;}
 const n=deferPromotionReminder(acknowledgeCareerCeremony(ageUpYear(s,c,()=>.97),c));assert.equal(n.currentYear,s.currentYear+1);assert.ok(n.lastBudget.receipt.lines.some(l=>l.sourceId==='salary'&&l.amount>0));s=n;}
 if(!work)s=syncCareerNetwork(s,c);
 assert.equal(s.age,age);assert.equal(s.pendingTransitionId,tr.id);const gate=historicalApexGate(s,c);assert.equal(!gate.lock,work);const q=getTransitionOutcomeForCharacter(tr,s,c).choices;assert.equal(q.some(k=>k.isTimelineDivergence),work);assert.ok(q.some(k=>k.isFactionPreservation));return {s,work,fee:historicalThroneCost(job)};
 }finally{Date.now=now;Math.random=random;}}
console.log(JSON.stringify([fixture(18,false),fixture(22,false),fixture(22,true)]));
`],{encoding:'utf8',maxBuffer:12*1024*1024}));
  // Raw legacy title is inspected separately; it may show historical rank but
  // cannot acquire authority through old fixture history.
  const rawJob='fo_fleet_admiral_t15';
  const rawState={...base,age:22,currentYear:36,eraId:'rise_of_first_order',factionId:'first_order',
    currentJobId:rawJob,highestRankTier:15,yearsInCurrentJob:0,promotionMerit:0,careerNetwork:undefined,
    careerHistory:[],
    pendingTransitionId:'trans_36_aby_exegol',pendingTurningPoint:null,retirement:null,sandboxRules:{...base.sandboxRules,history:'adaptive',challenge:undefined},
    homeworld:'Coruscant',birthPlanetId:'coruscant',currentPlanetId:'coruscant',activeSieges:[],fleetCommand:null,activeInjury:null,prison:null};
  for(const {s:state,work,fee} of [...sovereign,{s:rawState,work:false,fee:0}]){
    const page=await open(state,true),alert=page.getByTestId('galactic-alert-modal');await alert.waitFor();
    const ready=alert.getByTestId('transition-tier-readiness');await ready.waitFor();
    // Await destination hydration for readiness, not just initial loading shell.
    await page.waitForFunction(()=>Array.from(document.querySelectorAll('button[data-testid^="transition-choice-"]')).some(b=>!b.disabled));
    if(state.age===18){assert.match(await ready.innerText(),/True Supremacy[\s\S]*Requires Age 22/);assert.equal(await alert.getByTestId('transition-divergence-choice').count(),0);}
    else if(work){
      assert.match(await ready.innerText(),/True Supremacy[\s\S]*Offered now/);
      const founding=alert.getByTestId('transition-divergence-choice');assert.equal(await founding.count(),1);
      assert.ok((await founding.innerText()).includes(fee.toLocaleString('en-US')+' cr'));
      assert.equal(await alert.getByTestId('transition-preservation-choice').count(),1);
      const before=await read(page);await founding.click();await page.waitForFunction(()=>JSON.parse(localStorage.getItem('sw_life_sim_save_slots_v2')).slot_1.state.currentJobId?.startsWith('alt_sovereign_'));
      const after=await read(page);assert.equal(after.credits,before.credits-fee);assert.equal(after.actionsRemaining,before.actionsRemaining-1);assert.equal(after.yearsInCurrentJob,0);assert.equal(after.promotionMerit,0);
      const scoped=after.galacticState.activeAlternateEra.foundingScope;assert.ok(scoped.worldIds.length>0);assert.ok(scoped.worldIds.includes('corellia'));
    }else {assert.equal(await alert.getByTestId('transition-divergence-choice').count(),0);assert.doesNotMatch(await ready.innerText(),/True Supremacy \(Tier 15\+\): Offered now/);}
    if(!work)assert.equal(await alert.getByTestId('transition-preservation-choice').count(),state===rawState?0:1);
    await page.close();
  }
  // Actual reported location archetype: a newborn must not even see the artisan prompt.
  for (const age of [0,17,18]) {
    const state={...base,age,currentYear:-20,factionId:'independent_civilian',homeworld:'Umbara',birthPlanetId:'umbara',currentPlanetId:'umbara',
      worldStory:undefined,livingGalaxy5:undefined,fleetCommand:null,activeInjury:null,chronicle:[],activeSieges:[],credits:10000,dailyLife:undefined,annualApLedger:undefined};
    const page=await open(state);
    await page.getByTestId('mobile-tab-self').click();
    await page.getByTestId('life-subtab-living').click();
    const card=page.getByTestId('planetary-living-almanac');await card.waitFor();
    if(await card.getAttribute('data-collapsed')==='true')await card.locator('button').first().click();
    const sponsor=card.locator('[data-testid$="_sponsor_pavilion"]');
    const story=card.getByTestId('world-storyline-card');
    if(age<18) {
      assert.equal(await story.count(),0);
      assert.equal(await sponsor.count(),0);
      assert.doesNotMatch(await card.innerText(),/Sponsor the local artisans/i);
      if(age===0){
        const scene=card.getByTestId('annual-slice-of-life-scene');await scene.waitFor();
        assert.match(await scene.innerText(),/caregiver|nursery|family droid/i);
        const before=await read(page);
        await scene.locator('button[data-testid^="daily-scene-choice-infant_"]').first().click();
        await page.waitForFunction(()=>JSON.parse(localStorage.getItem('sw_life_sim_save_slots_v2')).slot_1.state.dailyLife?.resolvedSceneYear===-20);
        const after=await read(page);assert.equal(after.credits,before.credits);assert.equal(after.actionsRemaining,before.actionsRemaining);
      }
    } else {
      await sponsor.waitFor();assert.ok(await sponsor.isEnabled());
      const before=await read(page);await sponsor.click();
      await page.waitForFunction(()=>JSON.parse(localStorage.getItem('sw_life_sim_save_slots_v2')).slot_1.state.worldStory?.lastStoryStepYear===-20);
      const after=await read(page);assert.equal(before.credits-after.credits,350);
    }
    await page.screenshot({path:artifactDir+'/planetary-age-'+age+'.png'});await page.close();
  }
  assert.deepEqual(errors,[]);
  console.log('Age-two Galactic Alert: guardian-only transition, old allegiance controls absent. Mixed event: pledge absent, keyboard cannot bypass, family choice resolves, resources unchanged. Umbara ages 0/17 no artisan offer; 18 sponsor works and charges 350 cr.');
}finally{await browser?.close();await new Promise(resolve=>server.httpServer.close(resolve));}
