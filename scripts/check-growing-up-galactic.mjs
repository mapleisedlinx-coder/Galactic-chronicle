import assert from 'node:assert/strict';
import {mkdir,readFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {preview} from 'vite';
const {chromium}=createRequire(process.env.BROWSER_DEPS||import.meta.url)('playwright-core');
const artifactDir=process.env.GC_BROWSER_ARTIFACT_DIR||'ui-checks';
await mkdir(artifactDir,{recursive:true});
const port=Number(process.env.PORT||4269),url=`http://127.0.0.1:${port}/`,key='sw_life_sim_save_slots_v2';
const server=await preview({preview:{host:'127.0.0.1',port,strictPort:true}});
const fixture=JSON.parse(await readFile('scripts/fixtures/fleet.json','utf8'));
const errors=[];let browser;
const read=page=>page.evaluate(key=>JSON.parse(localStorage.getItem(key)).slot_1.state,key);
const readWhen=(page,script,args={})=>page.waitForFunction(script,{key,...args});
const stageFor=age=>age<=5?'early':age<=11?'school':age<=15?'teen':'first-work';
const base=(age,id='growing-up-'+age)=>({...fixture,id,name:'Growing Up '+age,age,alive:true,eraId:'reign_of_empire',currentYear:-12,
  homeworld:'Naboo',birthPlanetId:'naboo',currentPlanetId:'naboo',factionId:'independent_civilian',forceSensitive:false,forceLevel:0,
  credits:6000,peakCredits:6000,currentJobId:null,yearsInCurrentJob:0,highestRankTier:1,careerHistory:[],retirement:null,
  prison:null,activeInjury:null,stats:{health:95,morale:90,intellect:30,combat:10,charisma:30},actionsRemaining:4,maxActionsPerYear:4,annualApLedger:undefined,
  pendingEventId:null,pendingProceduralEvent:null,pendingTransitionId:null,pendingCareerMilestoneId:null,pendingPromotionOffer:null,pendingTurningPoint:null,
  activeScenario:null,activeSieges:[],frontier:null,fleetCommand:null,worldStory:null,electionState:null,lifePath:undefined,lifeLine:{manual:true},
  activeEducation:null,completedEducationIds:[],apprenticeship:undefined,formative:undefined,interwoven:undefined,
  sandboxRules:{difficulty:'hard',startingAge:age,frequency:0,instability:0},
  relationships:[{id:'caregiver-real',name:'Mira',role:'Parent',species:'Human',speciesId:'human',age:42,affinity:85,alive:true,currentPlanetId:'naboo',currentHomeworld:'Naboo'},
    ...(age>=6?[{id:'peer-real',name:'Tavi',role:'School friend',species:'Human',speciesId:'human',age,affinity:85,alive:true,currentPlanetId:'naboo',currentHomeworld:'Naboo'}]:[])],
});
async function open(state,width=320){
  const page=await browser.newPage({viewport:{width,height:844},hasTouch:true,isMobile:width<600,deviceScaleFactor:1,reducedMotion:'reduce'});
  page.setDefaultTimeout(18000);page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(({key,state})=>{if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify({slot_1:{slotId:'slot_1',updatedAt:new Date().toISOString(),state}}));}, {key,state});
  await page.addInitScript(()=>{Math.random=()=>.71;});
  await page.goto(url);await page.getByTestId('title-continue-btn').click();
  await page.getByTestId('life-overview').waitFor();return page;
}
async function fits(page){assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'no horizontal page overflow');}
async function living(page){
  const digest=page.getByTestId('growing-up-open-details');
  if(await digest.isVisible()) await digest.click();
  else {const target=page.getByTestId('life-subtab-living');await page.getByTestId('life-subtab-grid').waitFor();if(!await target.isVisible()&&await page.getByTestId('life-subtab-collapse-toggle').isVisible())await page.getByTestId('life-subtab-collapse-toggle').click();await target.click();}
  await page.getByTestId('life-education-section').waitFor();
}
async function education(page){
  await living(page);const section=page.getByTestId('life-education-section');
  if(await section.getAttribute('data-collapsed')==='true')await section.locator(':scope > button').click();
  await page.getByTestId('education-content').waitFor();
}
async function formativeChoice(page,choice){
  const picker=page.getByTestId('year-picker');
  let id;
  if(await picker.isVisible()){
    const ids=await picker.locator('option').evaluateAll(els=>els.map(el=>el.value).filter(v=>v.startsWith('story/school-formative/')));
    assert.equal(ids.length,1,'exactly one optional formative chapter');
    id=ids[0].slice('story/'.length);await picker.selectOption(ids[0]);
  }else{
    const moment=page.locator('[data-testid^="story-school-formative/"]');await moment.waitFor();id=(await moment.getAttribute('data-testid')).slice('story-'.length);
  }
  const button=page.getByTestId('answer-'+id+'-'+choice);await button.waitFor();assert.ok(await button.isEnabled());
  const detail=await button.innerText();await button.click();return {id,detail};
}
try{
  browser=await chromium.launch({...(process.env.CHROME_BIN?{executablePath:process.env.CHROME_BIN,args:['--no-sandbox','--disable-dev-shm-usage']}:{channel:'chrome'}),headless:true});
  for(const age of [0,5,6,12,16,17,18]){
    const page=await open(base(age),age===17?390:age===18?1280:320);
    const digest=page.getByTestId('growing-up-stage');
    if(age<18){await digest.waitFor();assert.equal(await digest.getAttribute('data-stage'),stageFor(age));assert.match(await digest.innerText(),/optional/i);}
    else assert.equal(await digest.count(),0,'no fabricated childhood memory for adult start');
    await fits(page);
    if(age===0){
      const before=await read(page);const {id,detail}=await formativeChoice(page,'decline');
      assert.match(detail,/Free/i);
      await readWhen(page,({key,id})=>JSON.parse(localStorage.getItem(key)).slot_1.state.formative?.records?.some(r=>r.id===id&&r.status==='declined'),{id});
      const after=await read(page);assert.equal(after.credits,before.credits);assert.equal(after.actionsRemaining,before.actionsRemaining);
      assert.equal(after.formative.records[0].actorId,'caregiver-real');
      await page.reload({waitUntil:'domcontentloaded'});await page.getByTestId('title-continue-btn').click();await digest.waitFor();
      assert.equal(await page.getByTestId('growing-up-agenda-link').count(),0,'declined year stays declined after reload');
      await page.getByTestId('growing-up-memory-archive').locator('summary').click();await page.getByTestId('formative-record-declined').waitFor();
      await page.screenshot({path:artifactDir+'/growing-up-early.png'});
    }
    if(age===5){
      await education(page);assert.match(await page.getByTestId('education-youth-alternative').innerText(),/Formal degrees begin at age 14/);
      assert.equal(await page.getByTestId('education-enroll-edu_sector_diploma').isVisible(),false,'future academy on demand only');
      await page.getByTestId('education-future-programs').click();assert.ok(await page.getByTestId('education-enroll-edu_sector_diploma').isDisabled());
      await page.getByTestId('youth-fast-forward-details').click();
      await page.getByTestId('fast-forward-age-12-btn').click();
      await readWhen(page,({key})=>JSON.parse(localStorage.getItem(key)).slot_1.state.age>5);
      const after=await read(page);assert.ok(after.age<=12);assert.equal(after.activeEducation,null);assert.deepEqual(after.completedEducationIds,[]);
    }
    if(age===6){
      const before=await read(page);const {id,detail}=await formativeChoice(page,'engage');
      const ap=Number(detail.match(/(\d+) AP/)?.[1]||0);
      await readWhen(page,({key,id})=>JSON.parse(localStorage.getItem(key)).slot_1.state.formative?.records?.some(r=>r.id===id&&r.status==='completed'),{id});
      const after=await read(page);assert.equal(after.credits,before.credits);assert.equal(before.actionsRemaining-after.actionsRemaining,ap);
      assert.ok(['caregiver-real','peer-real'].includes(after.formative.records[0].actorId));
      await page.getByTestId('growing-up-memory-archive').locator('summary').click();await page.getByTestId('formative-record-completed').waitFor();
    }
    if(age===12){
      await living(page);const panel=page.getByTestId('youth-apprenticeship-panel');await panel.waitFor();
      assert.equal(await page.getByTestId('apprenticeship-status').innerText(),'Not enrolled');
      const pick=panel.locator('[data-testid^="apprenticeship-pick-"]:not([disabled])').first();await pick.waitFor();
      const before=await read(page);await pick.click();await readWhen(page,({key})=>!!JSON.parse(localStorage.getItem(key)).slot_1.state.apprenticeship?.mentorId);
      const after=await read(page);assert.equal(after.apprenticeship.owner,after.id);assert.equal(after.credits,before.credits);assert.equal(after.actionsRemaining,before.actionsRemaining-1);
      assert.ok(after.relationships.some(r=>r.id===after.apprenticeship.mentorId));assert.ok(after.relationships.some(r=>r.id===after.apprenticeship.rivalId));
      assert.match(await panel.innerText(),/Recorded mentor:/);await page.screenshot({path:artifactDir+'/growing-up-apprentice.png'});
    }
    if(age===16||age===17){
      await living(page);assert.equal(await page.getByTestId('apprenticeship-status').innerText(),'Not enrolled');
      assert.match(await page.getByTestId('apprenticeship-reference-reason').innerText(),/ages 12–15/);
    }
    if(age===18){
      await education(page);const enroll=page.getByTestId('education-enroll-edu_sector_diploma');await enroll.waitFor();
      assert.match(await page.getByTestId('education-quote-edu_sector_diploma').innerText(),/400 cr · 1 AP/);
      const before=await read(page);await enroll.click();
      await readWhen(page,({key})=>JSON.parse(localStorage.getItem(key)).slot_1.state.activeEducation?.programId==='edu_sector_diploma');
      const enrolled=await read(page);assert.equal(enrolled.credits,before.credits-400);assert.equal(enrolled.actionsRemaining,before.actionsRemaining-1);
      assert.equal(enrolled.activeEducation.receipt.tuitionPaid,400);
      await page.getByTestId('education-pause').click();await readWhen(page,({key})=>JSON.parse(localStorage.getItem(key)).slot_1.state.activeEducation?.paused===true);
      await page.reload({waitUntil:'domcontentloaded'});await page.getByTestId('title-continue-btn').click();await page.getByTestId('life-overview').waitFor();await education(page);
      assert.match(await page.getByTestId('education-progress').innerText(),/Paused/);
      await page.getByTestId('education-resume').click();await readWhen(page,({key})=>JSON.parse(localStorage.getItem(key)).slot_1.state.activeEducation?.paused===false);
      const resumed=await read(page);assert.equal(resumed.credits,enrolled.credits);assert.equal(resumed.actionsRemaining,enrolled.actionsRemaining);
      assert.equal(resumed.activeEducation.yearsRemaining,enrolled.activeEducation.yearsRemaining);assert.match(await page.getByTestId('education-paid').innerText(),/400 cr tuition already paid/);
      await page.screenshot({path:artifactDir+'/growing-up-education.png'});
    }
    await page.close();
  }
  // A collapsed Youth Hub must open and focus the suggested activity. No
  // automatic choice or simulated reward is made when following a shortcut.
  async function followYouthStep(page, target) {
    const bar=page.getByTestId('next-step-bar');
    const expand=bar.locator('.fd-advice[aria-expanded="false"]');
    if(await expand.isVisible())await expand.click();
    await bar.getByTestId('next-step-cta').click();
    await page.waitForFunction(id=>document.activeElement?.getAttribute('data-testid')===id,target);
    const box=await page.getByTestId(target).boundingBox();
    assert.ok(box && box.y>=0 && box.y<page.viewportSize().height,'target in viewport');
    await fits(page);
  }
  {
    const page=await open({...base(6),youthJourney:undefined});
    await followYouthStep(page,'youth-first-keepsake');
    const crew=page.getByTestId('youth-crew-section');
    await crew.getByRole('button',{name:'Hide',exact:true}).click();
    assert.equal(await crew.locator('#youth-crew-options').count(),0);
    await crew.getByRole('button',{name:'Pick Crew',exact:true}).click();
    assert.ok(await crew.locator('#youth-crew-options').isVisible());
    await page.close();
  }
  // First keepsake must remain reachable for a real local caregiver and an
  // orphan/legacy save without an available one. Quiet play must not invent help.
  for(const withCaregiver of [true,false]){
    const start=base(0,withCaregiver?'keepsake-with-caregiver':'keepsake-orphan');
    const child={...start,youthJourney:undefined,relationships:withCaregiver?start.relationships:start.relationships.map(r=>({...r,alive:false})),familyStructure:withCaregiver?'two_parents':'orphan'};
    const page=await open(child,320);
    const youthTab=page.getByTestId('mobile-tab-path');await youthTab.waitFor();
    const youthNotice=await youthTab.getAttribute('aria-label');
    assert.equal(/Yearly youth drill/i.test(youthNotice??''),withCaregiver,'A ready drill notice must reflect real supervised availability');
    await youthTab.click();
    const hub=page.getByTestId('youth-hub-card');await hub.waitFor();
    if(await hub.getAttribute('data-collapsed')==='true')await hub.locator(':scope > button').click();
    assert.equal(await page.getByTestId('youth-reflex-drill').count(),Number(withCaregiver),'The ready notice and actual drill control must agree');
    const keepsake=page.getByTestId('youth-keepsake-droid_motivator');await keepsake.waitFor();
    const beforeKeep=await read(page);assert.ok(await keepsake.isEnabled());await keepsake.click();
    await readWhen(page,({key})=>JSON.parse(localStorage.getItem(key)).slot_1.state.youthJourney?.firstKeepsakeId==='droid_motivator');
    const kept=await read(page);assert.equal(kept.credits,beforeKeep.credits+120);assert.equal(kept.actionsRemaining,beforeKeep.actionsRemaining);
    assert.equal(kept.youthJourney.treasures.filter(x=>x==='Tinkered Droid Motivator').length,1);
    await hub.locator(':scope > button').click();
    await followYouthStep(page,withCaregiver?'youth-reflex-drill':'youth-capers-section');
    const section=page.getByTestId('youth-capers-section');await section.waitFor();
    const play=withCaregiver?section.locator('[data-testid^="youth-caper-"]').first():page.getByTestId('youth-caper-cradle_quiet_play-watch_light');
    assert.match(await section.innerText(),withCaregiver?/Caregiver-guided play/:/Quiet play/);
    await play.waitFor();assert.ok(await play.isEnabled());await play.click();
    await readWhen(page,({key})=>JSON.parse(localStorage.getItem(key)).slot_1.state.youthJourney?.caperPlayedAge===0);
    const played=await read(page);assert.equal(played.age,beforeKeep.age);assert.equal(played.currentYear,beforeKeep.currentYear);assert.equal(played.actionsRemaining,beforeKeep.actionsRemaining);
    if(!withCaregiver){assert.equal(played.credits,kept.credits);assert.deepEqual(played.relationships,kept.relationships);}
    await page.reload({waitUntil:'domcontentloaded'});await page.getByTestId('title-continue-btn').click();await page.getByTestId('life-overview').waitFor();
    await page.getByTestId('mobile-tab-path').click();const resumed=page.getByTestId('youth-hub-card');await resumed.waitFor();
    if(await resumed.getAttribute('data-collapsed')==='true')await resumed.locator(':scope > button').click();
    assert.equal(await page.getByTestId('youth-first-keepsake').count(),0);assert.match(await page.getByTestId('youth-capers-section').innerText(),/already went on an adventure/);
    const persisted=await read(page);assert.equal(persisted.credits,played.credits);assert.equal(persisted.youthJourney.firstKeepsakeId,'droid_motivator');await fits(page);await page.close();
  }
  // A valid legacy paid course in a demanding new study year must appear as
  // an optional My Life priority, and its actual study action is charged once.
  const ongoing=await open({...base(19,'growing-up-study-reminder'),livingGalaxy5:undefined,activeEducation:{programId:'edu_sector_diploma',programName:'Sector Secondary Academy Diploma',totalYears:2,yearsRemaining:1,paused:false}},390);
  const priority=ongoing.getByTestId('priority-school');
  if(!await priority.isVisible()){
    await ongoing.getByTestId('play-mode-full').click();
    const brief=ongoing.getByTestId('daily-hub-brief-toggle');
    if(await brief.getAttribute('aria-expanded')==='false')await brief.click();
  }
  await priority.first().waitFor();assert.match(await priority.first().innerText(),/Study this year/);
  await priority.first().click();const section=ongoing.getByTestId('life-education-section');await section.waitFor();
  if(await section.getAttribute('data-collapsed')==='true')await section.locator(':scope > button').click();
  const studyButton=ongoing.getByTestId('education-study-year');await studyButton.waitFor();assert.match(await studyButton.innerText(),/0 cr · 1 AP/);
  const beforeStudy=await read(ongoing);await studyButton.click();
  await readWhen(ongoing,({key,year})=>JSON.parse(localStorage.getItem(key)).slot_1.state.activeEducation?.studiedYear===year,{year:beforeStudy.currentYear});
  const studied=await read(ongoing);assert.equal(studied.credits,beforeStudy.credits);assert.equal(studied.actionsRemaining,beforeStudy.actionsRemaining-1);
  assert.ok(await studyButton.isDisabled());await ongoing.close();
  assert.deepEqual(errors,[]);
  console.log('Growing Up Galactic: 0/5/6/12/16/17/18 stage boundaries, actual formative decline/reload and completed choice, real apprenticeship contact/proof, lawful fast-forward, enrollment exact quote and paid pause/resume reload, demanding study reminder and earned AP, 320/390/1280px.');
}finally{await browser?.close();await new Promise(resolve=>server.httpServer.close(resolve));}
