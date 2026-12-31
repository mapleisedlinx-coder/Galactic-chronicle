import assert from 'node:assert/strict';
import { mkdir, readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { preview } from 'vite';
const { chromium } = createRequire(process.env.BROWSER_DEPS || import.meta.url)('playwright-core');
const port = Number(process.env.PORT || 4257);
const artifactDir = process.env.GC_BROWSER_ARTIFACT_DIR || 'ui-checks';
await mkdir(artifactDir,{recursive:true});
const server = await preview({preview:{host:'127.0.0.1',port,strictPort:true}});
const url = `http://127.0.0.1:${port}/`;
const key = 'sw_life_sim_save_slots_v2';
const modes = ['casual','standard','hard','survival'];
const errors = [];
let browser;
const options = {viewport:{width:320,height:844},hasTouch:true,isMobile:true,reducedMotion:'reduce',deviceScaleFactor:1};
async function newPage() {
  const page = await browser.newPage(options);
  page.on('pageerror',error=>errors.push(error.message));
  return page;
}
const save = page => page.evaluate(key=>JSON.parse(localStorage.getItem(key) || '{}').slot_1?.state,key);
const waitDifficulty = (page, mode) => page.waitForFunction(({key, mode})=>JSON.parse(localStorage.getItem(key)||'{}').slot_1?.state?.sandboxRules?.difficulty===mode,{key,mode});
async function menu(page) {
  await page.getByTestId('open-system-menu-btn').click();
  await page.getByTestId('menu-jump-difficulty').click();
  await page.getByTestId('current-difficulty-select').waitFor();
  assert.equal(await page.getByTestId('menu-section-difficulty').getAttribute('data-collapsed'),'false');
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  const section=page.getByTestId('menu-section-difficulty');
  assert.ok(await section.evaluate(el=>el.scrollWidth<=el.clientWidth+1),'mobile difficulty section fits');
  return page.getByTestId('current-difficulty-select');
}
try {
  browser = await chromium.launch({...(process.env.CHROME_BIN ? {executablePath:process.env.CHROME_BIN,args:['--no-sandbox','--disable-dev-shm-usage']} : {channel:'chrome'}),headless:true});
  // A custom new life sees all four modes before launch, with clear selected effects.
  const creator = await newPage();
  await creator.goto(url);
  await creator.getByTestId('title-new-life-btn').click();
  await creator.getByLabel('Jump to era').selectOption('age_of_rebellion');
  await creator.locator('[data-livery="rebel_alliance"]').click();
  await creator.getByTestId('creator-next-step-btn').click();
  await creator.getByTestId('character-name-input').fill('Difficulty QA');
  await creator.getByTestId('starting-age-18').click();
  await creator.getByTestId('creator-next-step-btn').click();
  const first = creator.getByTestId('creator-difficulty-select');
  await first.waitFor();
  assert.deepEqual(await first.locator('option').evaluateAll(els=>els.map(el=>el.value)),modes);
  assert.equal(await first.inputValue(),'standard');
  await first.selectOption('hard');
  assert.match(await creator.getByTestId('creator-difficulty-select-description').innerText(),/higher household costs/i);
  assert.equal(await creator.getByTestId('creator-difficulty-summary').innerText(),'Hard');
  assert.equal(await save(creator),undefined,'selecting difficulty before launch must not create a save');
  assert.ok(await creator.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'creator fits narrow Android viewport');
  await creator.screenshot({path:artifactDir+'/difficulty-creator.png'});
  await creator.getByTestId('creator-launch-btn').click();await creator.getByTestId('launch-confirm-btn').click();
  await waitDifficulty(creator,'hard');
  assert.equal((await save(creator)).name,'Difficulty QA');
  await creator.close();

  // A legacy ordinary save stays Standard until an explicit Apply, then persists
  // the selected mode without rewriting identity, assets, health, AP, or rank.
  const fixture=JSON.parse(await readFile('scripts/fixtures/fleet.json','utf8'));
  const state={...fixture,name:'Legacy difficulty QA',alive:true,age:25,eraId:'age_of_rebellion',currentYear:1,prison:null,currentJobId:null,
    currentPlanetId:'naboo',homeworld:'Naboo',factionId:'independent_civilian',sandboxRules:undefined,activeScenario:null,actionsRemaining:3,maxActionsPerYear:4,
    pendingEventId:null,pendingProceduralEvent:null,pendingPromotionOffer:null,pendingCareerMilestoneId:null,pendingTransitionId:null,pendingTurningPoint:null,
    electionState:null,worldStory:null,frontier:null,fleetCommand:null,lifeLine:{manual:true}};
  const old = await newPage();
  await old.addInitScript(({key,state})=>{
    if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify({
      slot_1:{slotId:'slot_1',updatedAt:new Date().toISOString(),state},
    }));
  },{key,state});
  await old.goto(url);
  await old.getByTestId('title-continue-btn').click();
  const select = await menu(old);
  assert.equal(await select.inputValue(),'standard');
  assert.equal(await old.getByTestId('current-life-difficulty').innerText(),'Standard');
  const before=await save(old);
  await select.selectOption('survival');
  assert.match(await old.getByTestId('current-difficulty-select-description').innerText(),/highest financial pressure/i);
  assert.equal((await save(old)).sandboxRules?.difficulty,before.sandboxRules?.difficulty,'draft selection cannot modify a legacy save');
  await old.getByTestId('apply-life-difficulty').click();
  await waitDifficulty(old,'survival');
  const after=await save(old);
  assert.deepEqual([after.id,after.age,after.currentYear,after.credits,after.actionsRemaining,after.currentJobId,after.stats],
    [before.id,before.age,before.currentYear,before.credits,before.actionsRemaining,before.currentJobId,before.stats]);
  assert.equal(await old.getByTestId('current-life-difficulty').innerText(),'Survival');
  await old.screenshot({path:artifactDir+'/difficulty-menu.png'});
  await old.reload({waitUntil:'domcontentloaded'});
  await old.getByTestId('title-continue-btn').click();
  const restored = await menu(old);
  assert.equal(await restored.inputValue(),'survival','selected difficulty survives reload');
  await restored.selectOption('casual');
  assert.equal((await save(old)).sandboxRules.difficulty,'survival','unapplied Casual draft leaves saved Survival unchanged');
  await old.getByTestId('apply-life-difficulty').click();
  await waitDifficulty(old,'casual');
  await old.close();

  // Ironman/challenge constraints cannot be bypassed via the menu.
  const protectedPage = await newPage();
  await protectedPage.addInitScript(({key,state})=>{
    if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify({
      slot_1:{slotId:'slot_1',updatedAt:new Date().toISOString(),state:{...state,sandboxRules:{ironman:true,difficulty:'hard'}}},
    }));
  },{key,state});
  await protectedPage.goto(url);
  await protectedPage.getByTestId('title-continue-btn').click();
  const blocked = await menu(protectedPage);
  assert.ok(await blocked.isDisabled(),'Ironman selector locked');
  assert.match(await protectedPage.getByTestId('difficulty-change-block').innerText(),/ironman/i);
  assert.equal((await save(protectedPage)).sandboxRules.difficulty,'hard');
  await protectedPage.close();
  assert.deepEqual(errors,[]);
  console.log('Difficulty selection: four modes on creator, Standard legacy default, explicit per-life changes, reload/restored choice and Ironman lock at 320px mobile.');
} finally { await browser?.close(); await new Promise(resolve=>server.httpServer.close(resolve)); }
