// Browser regression for the actual age-two Galactic Event report.
// Every scenario uses a new current-schema fixture in an isolated browser page.
import assert from 'node:assert/strict';
import { mkdir, readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { preview } from 'vite';
const { chromium } = createRequire(process.env.BROWSER_DEPS || import.meta.url)('playwright-core');
const server = await preview({preview:{host:'127.0.0.1',port:4190,strictPort:true}});
let browser;
await mkdir('ui-checks',{recursive:true});
try {
  browser=await chromium.launch({...(process.env.CHROME_BIN?{executablePath:process.env.CHROME_BIN}:{channel:'chrome'}),headless:true});
  const errors=[];
  const fixture=JSON.parse(await readFile('scripts/fixtures/fleet.json','utf8'));
  const base={...fixture,name:'Age Lock QA',age:2,eraId:'clone_wars',factionId:'galactic_republic',currentYear:-19,
    currentJobId:null,careerHistory:[],highestRankTier:1,pendingEventId:null,pendingProceduralEvent:null,
    pendingPromotionOffer:null,pendingCareerMilestoneId:null,alive:true,prison:null,credits:500,actionsRemaining:3};
  const open=async state=>{
    const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,reducedMotion:'reduce'});
    page.setDefaultTimeout(15000);page.on('pageerror',e=>errors.push(e.message));
    await page.addInitScript(s=>{const key='sw_life_sim_save_slots_v2';if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify({slot_1:{slotId:'slot_1',updatedAt:new Date().toISOString(),state:s}}));},state);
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
    await page.screenshot({path:'ui-checks/age-two-galactic-alert.png'});
    await alert.getByTestId('transition-guardian-choice').click();
    await page.waitForFunction(()=>JSON.parse(localStorage.getItem('sw_life_sim_save_slots_v2')).slot_1.state.pendingTransitionId===null);
    const result=await read(page);
    assert.equal(result.factionId,'independent_civilian');assert.equal(result.eraId,'reign_of_empire');
    assert.equal(result.age,2);assert.equal(result.currentJobId,null);assert.equal(result.credits,base.credits);
    await page.close();
  }
  {
    const event={id:'age-qa-event',title:'A Broadcast at Home',category:'galactic',prompt:'Your guardians listen to the news.',weight:1,minAge:0,maxAge:12,choices:[
      {id:'pledge',label:'Pledge allegiance to the Separatists',success_outcome:{text:'You pledge.',stat_changes:{},credits_delta:400,reputation_delta:{},death_chance:0,grant_faction:'cis_separatists'}},
      {id:'family',label:'Stay safe with your family',success_outcome:{text:'You stay at home.',stat_changes:{},credits_delta:0,reputation_delta:{},death_chance:0}},
    ]};
    const page=await open({...base,currentYear:-20,pendingTransitionId:null,pendingEventId:event.id,pendingProceduralEvent:event});
    const modal=page.getByTestId('event-modal');await modal.waitFor();
    const pledge=modal.getByRole('button',{name:/Pledge allegiance/});
    assert.ok(await pledge.isDisabled());
    assert.match(await pledge.innerText(),/Requires Age 14/);
    await page.keyboard.press('1');
    assert.equal((await read(page)).factionId,base.factionId);
    assert.equal((await read(page)).pendingEventId,event.id);
    await page.screenshot({path:'ui-checks/age-two-locked-event-choice.png'});
    await modal.getByRole('button',{name:/Stay safe with your family/}).click();
    await page.waitForFunction(()=>JSON.parse(localStorage.getItem('sw_life_sim_save_slots_v2')).slot_1.state.pendingEventId===null);
    const result=await read(page);
    assert.equal(result.factionId,base.factionId);assert.equal(result.credits,base.credits);assert.equal(result.age,2);
    await page.close();
  }
  assert.deepEqual(errors,[]);
  console.log('Age-two Galactic Alert: guardian-only transition, old allegiance controls absent. Mixed event: pledge disabled, keyboard cannot bypass, family choice resolves, resources unchanged.');
}finally{await browser?.close();await new Promise(resolve=>server.httpServer.close(resolve));}
