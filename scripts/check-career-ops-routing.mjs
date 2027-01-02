// Regression: actual career Operations navigation survives staff commits and desk switches.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import { preview } from 'vite';
const { chromium } = createRequire(process.env.BROWSER_DEPS || import.meta.url)('playwright-core');
const port = Number(process.env.PORT || 4268);
const server = await preview({ preview: { host: '127.0.0.1', port, strictPort: true } });
const base = 'http://127.0.0.1:' + port + '/';
const fixture = JSON.parse(await readFile('scripts/fixtures/fleet.json', 'utf8'));
const apexJobs=JSON.parse(await readFile('public/data/jobs_age_of_rebellion.json','utf8'));
// Controlled qualified prior appointment: exact current catalog row and actual
// station/faction, but no synthetic proof/operation, signing reward or promotion.
const heldHistory=(state,job,years)=>{
  assert.ok(job&&job.era.includes(state.eraId)&&job.faction===state.factionId);
  assert.ok(!job.requirements.planetIds?.length||job.requirements.planetIds.includes(state.currentPlanetId));
  return [{jobId:job.id,title:job.title,factionId:job.faction,rankTier:job.rankTier,startYear:state.currentYear-years,endYear:null,yearsServed:years}];
};
// These are deliberately accelerated appointments, not organic promotions.
// Canonical test helper establishes the exact existing local station without
// adding career work, operation receipts, merit, funds or qualifying progress.
const documented=(state)=>JSON.parse(execFileSync(process.execPath,['--import','tsx','--input-type=module','-e',`
  import assert from 'node:assert/strict';
  import {readFileSync} from 'node:fs';
  import {buildCatalogForEra} from './src/engine/testCatalog.ts';
  import {withFixtureCurrentAppointment} from './src/testing/careerProofFixture.ts';
  import {actualCareerStation} from './src/engine/careerNetwork.ts';
  const before=JSON.parse(readFileSync(0,'utf8')),catalog=buildCatalogForEra(before.eraId);
  const after=withFixtureCurrentAppointment(before,catalog),station=actualCareerStation(after,catalog);
  assert.ok(station);assert.equal(station.job.id,before.currentJobId);
  assert.equal(station.employer.planetId,before.currentPlanetId);
  assert.deepEqual(after.careerHistory,before.careerHistory);
  assert.equal(after.credits,before.credits);assert.equal(after.promotionMerit,before.promotionMerit);
  assert.equal(after.actionsRemaining,before.actionsRemaining);assert.deepEqual(after.apexPromotionProof,before.apexPromotionProof);
  console.log(JSON.stringify(after));
`],{input:JSON.stringify(state),encoding:'utf8',maxBuffer:12*1024*1024}));
const baseJob=apexJobs.find(j=>j.id==='gcw_reb_alliance_general');
const life = {
  ...fixture, name: 'Career Navigation QA', age: 38, currentJobId: 'gcw_reb_alliance_general',
  highestRankTier: 10, credits: 636000, actionsRemaining: 4, maxActionsPerYear: 4,
  pendingEventId: null, pendingTransitionId: null, pendingCareerMilestoneId: null,
  pendingPromotionOffer: null, pendingTurningPoint: null, activeTempEvent: null, activeInjury: null,
  commandState: undefined, activeSieges: [], prison: null, careerHistory: heldHistory(fixture,baseJob,0), relationships: [],
};
let browser;
try {
  browser = await chromium.launch({ ...(process.env.CHROME_BIN ? { executablePath: process.env.CHROME_BIN } : { channel: 'chrome' }), headless: true, args: ['--no-sandbox', '--disable-dev-shm-usage'] });
  const errors = [];
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block', reducedMotion: 'reduce' });
  await ctx.route('**/*', r => r.request().url().startsWith(base) || /^(data|blob):/.test(r.request().url()) ? r.continue() : r.abort());
  await ctx.addInitScript(state => {
    localStorage.setItem('sw_life_sim_save_slots_v2', JSON.stringify({ slot_1: { slotId: 'slot_1', updatedAt: new Date().toISOString(), state } }));
    localStorage.setItem('gc_nav_prefs_v2', JSON.stringify({ initialized: true, lastSubTabs: { path: 'supremacy' }, simpleMode: true }));
  }, documented(life));
  const page = await ctx.newPage(); page.setDefaultTimeout(25000); page.on('pageerror', e => errors.push(e.message));
  const id = n => page.getByTestId(n);
  async function selected(n) { assert.equal(await id(n).getAttribute('aria-selected'), 'true', n + ' should remain selected'); }
  async function waitStaff() { await id('sovereign-panel-staff').waitFor(); await selected('sovereign-lens-staff'); await selected('ops-desk-sovereign'); }
  async function switchDesk(n, content) {
    await id(n).click(); await id(content).waitFor(); await selected(n);
  }
  await page.goto(base);
  await id('title-continue-btn').click();
  await id('mobile-tab-path').click();
  if (!(await id('ops-desk-sovereign').count())) await id('path-subtab-ops').click();
  await id('ops-desk-sovereign').waitFor();
  await id('ops-desk-sovereign').click();
  await id('sovereign-lens-staff').click();
  await waitStaff();
  if (!(await id('subordinate-delegation-desk').count())) await page.getByRole('button',{name:/Expand Council/}).click();
  await id('recruit-subordinate-btn').waitFor();
  await id('recruit-subordinate-btn').click();
  // A real character state commit must not replay the entry's Reign lens.
  await waitStaff();
  const staff = page.getByTestId(/^subordinate-card-/).first();
  await staff.waitFor();
  await staff.getByRole('button', { name: 'Revenue & Supply', exact: true }).click();
  await waitStaff();
  assert.match(await staff.innerText(), /Standing Delegation:\s*Revenue & Supply/i);
  await staff.getByRole('button', { name: /Bonus/ }).click();
  await waitStaff();
  await staff.getByRole('button', { name: /Inspect & Drill/ }).click();
  await waitStaff();
  await staff.getByRole('button', { name: /Delegate Op/ }).click();
  await waitStaff();
  await staff.getByRole('button', { name: 'Relieve Staff', exact: true }).click();
  await staff.waitFor({ state: 'detached' });
  await waitStaff();
  console.log('Staff commission, standing task, bonus, drill, delegate and dismissal stay on Staff.');
  await switchDesk('ops-desk-syndicate', 'syndicate-controlled-lanes');
  await switchDesk('ops-desk-fleet_covert', 'career-fleet-command-section');
  await switchDesk('ops-desk-sovereign', 'sovereign-command-room');
  await id('sovereign-lens-dynasty').click();
  await id('sovereign-panel-dynasty').waitFor();
  await switchDesk('ops-desk-fleet_covert','career-fleet-command-section');
  await switchDesk('ops-desk-syndicate','syndicate-controlled-lanes');
  // The selected operations desk should also survive leaving and re-entering Career.
  await id('mobile-tab-self').click();
  await id('mobile-tab-path').click();
  await id('syndicate-controlled-lanes').waitFor();
  await selected('ops-desk-syndicate');
  for (const [width,height] of [[320,640],[690,844],[844,690],[1280,900]]) {
    await page.setViewportSize({width,height});
    await switchDesk('ops-desk-sovereign','sovereign-command-room');
    await switchDesk('ops-desk-fleet_covert','career-fleet-command-section');
    await switchDesk('ops-desk-syndicate','syndicate-controlled-lanes');
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'No horizontal overflow');
  }
  assert.deepEqual(errors,[]);
  console.log('Sovereign, Syndicate and Fleet selections work and persist across actual Career navigation and five layouts.');
  // A Tier XV life with full passive merit and tenure still needs actual work.
  const apex=apexJobs.find(j=>j.rankTier===15&&j.faction==='rebel_alliance'&&j.promotionPath.nextJobId);
  assert.ok(apex);
  const apexLife={...life,currentJobId:apex.id,highestRankTier:15,yearsInCurrentJob:12,promotionMerit:100,
    actionsRemaining:10,maxActionsPerYear:10,stats:{...life.stats,intellect:100,combat:100,charisma:100,health:100,morale:100},
    factionRep:{...life.factionRep,rebel_alliance:100},careerHistory:heldHistory(life,apex,12), apexPromotionProof:undefined,acknowledgedSupremacyTier:15};
  const apexContext=await browser.newContext({viewport:{width:390,height:844},serviceWorkers:'block',reducedMotion:'reduce'});
  await apexContext.route('**/*',r=> r.request().url().startsWith(base)||/^(data|blob):/.test(r.request().url())?r.continue():r.abort());
  await apexContext.addInitScript(state=>{
    localStorage.setItem('sw_life_sim_save_slots_v2',JSON.stringify({slot_1:{slotId:'slot_1',updatedAt:new Date().toISOString(),state}}));
    localStorage.setItem('gc_nav_prefs_v2',JSON.stringify({initialized:true,lastSubTabs:{path:'assignment'},simpleMode:true}));
  },documented(apexLife));
  const apexPage=await apexContext.newPage();apexPage.setDefaultTimeout(25000);
  apexPage.on('pageerror',e=>errors.push(e.message));
  const aid=n=>apexPage.getByTestId(n);
  await apexPage.goto(base);await aid('title-continue-btn').click();
  await aid('mobile-tab-path').click();
  if(!(await aid('promotion-branches-section').count()))await aid('path-subtab-duty').click();
  const checklist=aid('promotion-checklist-'+apex.promotionPath.nextJobId);
  await checklist.waitFor();
  assert.match(await checklist.innerText(),/Earned Sovereign Outcomes/);
  assert.match(await checklist.innerText(),/substantial outcome needed/);
  assert.equal(await aid('promote-branch-btn-'+apex.promotionPath.nextJobId).isEnabled(),false);
  await aid('job-op-btn-routine').click();
  assert.match(await checklist.innerText(),/1 · substantial outcome needed/);
  await aid('job-op-btn-tactical').click();
  assert.match(await checklist.innerText(),/2 · substantial outcome recorded/);
  await apexContext.close();
  // The same actual Career entry must block a highly qualified but passive mid-tier life.
  const mid=apexJobs.find(j=>j.rankTier===5&&j.faction==='rebel_alliance'&&j.promotionPath.nextJobId);
  assert.ok(mid);
  const midContext=await browser.newContext({viewport:{width:390,height:844},serviceWorkers:'block',reducedMotion:'reduce'});
  await midContext.route('**/*',r=>r.request().url().startsWith(base)||/^(data|blob):/.test(r.request().url())?r.continue():r.abort());
  await midContext.addInitScript(state=>{
    localStorage.setItem('sw_life_sim_save_slots_v2',JSON.stringify({slot_1:{slotId:'slot_1',updatedAt:new Date().toISOString(),state}}));
    localStorage.setItem('gc_nav_prefs_v2',JSON.stringify({initialized:true,lastSubTabs:{path:'assignment'},simpleMode:true}));
  },documented({...apexLife,currentJobId:mid.id,highestRankTier:mid.rankTier,careerHistory:heldHistory(apexLife,mid,12),acknowledgedSupremacyTier:0}));
  const midPage=await midContext.newPage();midPage.setDefaultTimeout(25000);midPage.on('pageerror',e=>errors.push(e.message));
  const midId=n=>midPage.getByTestId(n);
  await midPage.goto(base);await midId('title-continue-btn').click();await midId('mobile-tab-path').click();
  if(!(await midId('promotion-branches-section').count()))await midId('path-subtab-duty').click();
  const midCheck=midId('promotion-checklist-'+mid.promotionPath.nextJobId);await midCheck.waitFor();
  assert.match(await midCheck.innerText(),/Earned Career Outcomes/);
  assert.match(await midCheck.innerText(),/0\/2 distinct/);
  assert.equal(await midId('promote-branch-btn-'+mid.promotionPath.nextJobId).isEnabled(),false);
  await midId('job-op-btn-routine').click();
  assert.match(await midCheck.innerText(),/1\/2 distinct/);
  await midId('job-op-btn-routine').click();
  assert.match(await midCheck.innerText(),/1\/2 distinct/);
  await midId('job-op-btn-tactical').click();
  assert.match(await midCheck.innerText(),/2\/2 distinct/);
  assert.match(await midCheck.innerText(),/substantial earned/);
  await midContext.close();
  console.log('Ordinary career checklist blocks passive promotion and repeated trivial work; tactical success earns distinct evidence.');

  assert.deepEqual(errors,[]);
  console.log('Apex progress checklist blocks passive promotion and records two real operations.');
  // Ordinary and mid-career roles must also earn actual current-appointment work.
  for(const [jobId,targetId,required] of [
    ['gcw_reb_trooper','gcw_reb_corporal',1],
    ['gcw_reb_1st_lt','gcw_reb_captain',2],
  ]){
    const job=apexJobs.find(j=>j.id===jobId),target=apexJobs.find(j=>j.id===targetId);
    assert.ok(job&&target);
    const state={...life,currentJobId:job.id,highestRankTier:job.rankTier,yearsInCurrentJob:12,promotionMerit:100,
      actionsRemaining:6,maxActionsPerYear:6,careerHistory:heldHistory(life,job,12),apexPromotionProof:undefined,
      completedEducationIds:[...new Set([...(life.completedEducationIds??[]),job.requirements.education,target.requirements.education].filter(Boolean))],
      stats:{...life.stats,intellect:95,combat:95,charisma:95,health:95,morale:95},
      statProfile:life.statProfile?{...life.statProfile,caps:{intellect:100,combat:100,charisma:100,forceLevel:100}}:undefined,
      factionRep:{...life.factionRep,rebel_alliance:100}};
    const ctx=await browser.newContext({viewport:{width:390,height:844},serviceWorkers:'block',reducedMotion:'reduce'});
    await ctx.route('**/*',r=>r.request().url().startsWith(base)||/^(data|blob):/.test(r.request().url())?r.continue():r.abort());
    await ctx.addInitScript(state=>{
      // Seed only once; a later reload must retain the actual earned work.
      if(!localStorage.getItem('sw_life_sim_save_slots_v2'))localStorage.setItem('sw_life_sim_save_slots_v2',JSON.stringify({slot_1:{slotId:'slot_1',updatedAt:new Date().toISOString(),state}}));
      localStorage.setItem('gc_nav_prefs_v2',JSON.stringify({initialized:true,lastSubTabs:{path:'assignment'},simpleMode:true}));
    },documented(state));
    const p=await ctx.newPage();p.setDefaultTimeout(25000);p.on('pageerror',e=>errors.push(e.message));
    const id=n=>p.getByTestId(n);
    async function openCareer(){await id('title-continue-btn').click();await id('mobile-tab-path').click();if(!(await id('promotion-branches-section').count()))await id('path-subtab-duty').click();}
    await p.goto(base);await openCareer();
    const checklist=id('promotion-checklist-'+targetId),promote=id('promote-branch-btn-'+targetId);
    await checklist.waitFor();
    assert.match(await checklist.innerText(),/Earned Career Outcomes/);
    assert.match(await checklist.innerText(),new RegExp('0/'+required+' distinct'));
    assert.equal(await promote.isEnabled(),false);
    await id('job-op-btn-routine').click();
    assert.match(await checklist.innerText(),new RegExp('1/'+required+' distinct'));
    if(required>1){
      assert.equal(await promote.isEnabled(),false);
      await id('job-op-btn-routine').click();
      assert.match(await checklist.innerText(),/1\/2 distinct/,'Repeat duty is not a second skill');
      await id('job-op-btn-tactical').click();
      assert.match(await checklist.innerText(),/2\/2 distinct/);
    }
    // 10.9 persists through asynchronous revisioned storage. Confirm the
    // actual authored outcomes reached a durable slot before testing reload;
    // the UI alone must never stand in for a successful save.
    await p.waitForFunction(({jobId,required})=>{
      const slot=JSON.parse(localStorage.getItem('sw_life_sim_save_slots_v2')||'{}').slot_1;
      const proof=slot?.state?.apexPromotionProof;
      return typeof slot?.revision==='string'&&slot.state.currentJobId===jobId&&proof?.owner===slot.state.id&&proof.jobId===jobId&&
        new Set(proof.outcomes.map(outcome=>outcome.id)).size===required;
    },{jobId,required});
    await p.reload();await openCareer();await checklist.waitFor();
    assert.match(await checklist.innerText(),new RegExp(required+'/'+required+' distinct'));
    assert.equal(await promote.isEnabled(),true,'All original prerequisites plus earned outcomes should qualify');
    await promote.click();
    if(required>1){await id('band-ascension-modal').waitFor();await id('band-ascension-confirm-btn').click();}
    await p.waitForFunction(target=>JSON.parse(localStorage.getItem('sw_life_sim_save_slots_v2')).slot_1.state.currentJobId===target,targetId);
    const promoted=await p.evaluate(()=>JSON.parse(localStorage.getItem('sw_life_sim_save_slots_v2')).slot_1.state);
    assert.equal(promoted.apexPromotionProof,undefined,'Old proof must not carry into the new appointment');
    await ctx.close();
  }
  assert.deepEqual(errors,[]);
  console.log('Ordinary and mid-career promotions require real work, reject repeat proof, survive reload, and reset proof on actual promotion.');

  // Personal ceiling clarity is shared by the actual registry and promotion
  // readiness. The positive case buys/equips real gear in the game; no fake
  // advancement proof, eligibility, currency or stat mutation is injected.
  const capTarget=apexJobs.find(j=>j.id==='gcw_reb_high_general');assert.ok(capTarget);
  const capLife={...life,currentJobId:baseJob.id,highestRankTier:baseJob.rankTier,yearsInCurrentJob:8,promotionMerit:100,
    credits:100000,actionsRemaining:6,maxActionsPerYear:6,annualApLedger:undefined,careerHistory:heldHistory(life,baseJob,8),
    stats:{...life.stats,intellect:55,combat:95,charisma:95,health:95,morale:95},
    statProfile:{...life.statProfile,caps:{intellect:55,combat:100,charisma:100,forceLevel:100}},
    shipCrew:[],loadout:{ownedItemIds:[],equippedBySlot:{}},unlockedMilestoneIds:[],mentorship:undefined,stronghold:undefined,loreMastery:undefined,
    apexPromotionProof:undefined,activeInjury:null,careerNetwork:undefined,factionRep:{...life.factionRep,rebel_alliance:100}};
  const capContext=await browser.newContext({viewport:{width:320,height:844},hasTouch:true,serviceWorkers:'block',reducedMotion:'reduce'});
  await capContext.route('**/*',r=>r.request().url().startsWith(base)||/^(data|blob):/.test(r.request().url())?r.continue():r.abort());
  await capContext.addInitScript(state=>{
    if(!localStorage.getItem('sw_life_sim_save_slots_v2'))localStorage.setItem('sw_life_sim_save_slots_v2',JSON.stringify({slot_1:{slotId:'slot_1',updatedAt:new Date().toISOString(),state}}));
    localStorage.setItem('gc_nav_prefs_v2',JSON.stringify({initialized:true,lastSubTabs:{path:'assignment'},simpleMode:true}));
  },documented(capLife));
  const capPage=await capContext.newPage();capPage.setDefaultTimeout(25000);capPage.on('pageerror',e=>errors.push(e.message));
  const capId=n=>capPage.getByTestId(n),readCap=()=>capPage.evaluate(()=>JSON.parse(localStorage.getItem('sw_life_sim_save_slots_v2')).slot_1.state);
  const capMessage=/Personal ceiling 55; required 60\+.*Ordinary training alone cannot reach it/;
  async function openCapPromotion(){
    await capId('mobile-tab-path').click();await capId('path-subtab-duty').click();
    const check=capId('promotion-checklist-'+capTarget.id);await check.waitFor();
    return check.locator('[data-checklist-kind="stat"][data-checklist-label="Intellect"]');
  }
  async function openCapRegistry(){
    await capId('mobile-tab-path').click();await capId('path-subtab-jobs').click();
    const registry=capId('career-registry-section');await registry.waitFor();
    if(await registry.getAttribute('data-collapsed')==='true')await registry.locator(':scope > button').first().click();
    await capId('job-scope-all').click();await registry.getByRole('searchbox',{name:'Search career registry'}).fill(capTarget.title);
    const card=capId('job-card-'+capTarget.id);await card.waitFor();if(!await card.evaluate(el=>el.open))await card.locator(':scope > summary').click();
    return {card,row:card.locator('[data-requirement-id="stat_intellect"]')};
  }
  async function noCapOverflow(row){
    for(const width of [320,390]){await capPage.setViewportSize({width,height:844});assert.ok(await capPage.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));assert.ok(await row.evaluate(el=>el.scrollWidth<=el.clientWidth+1));}
    await capPage.setViewportSize({width:320,height:844});
  }
  await capPage.goto(base);await capId('title-continue-btn').click();await capId('life-story').waitFor();
  let capPromotion=await openCapPromotion();await capPromotion.waitFor();assert.equal(await capPromotion.getAttribute('data-checklist-met'),'false');
  assert.match(await capPromotion.innerText(),capMessage);assert.equal(await capPromotion.getByRole('button',{name:'Boost Intellect'}).count(),0);
  assert.equal(await capId('promote-branch-btn-'+capTarget.id).isEnabled(),false);await noCapOverflow(capPromotion);
  let capRegistry=await openCapRegistry();await capRegistry.row.waitFor();assert.equal(await capRegistry.row.getAttribute('data-requirement-met'),'false');assert.match(await capRegistry.row.innerText(),capMessage);await noCapOverflow(capRegistry.row);
  assert.equal(await capRegistry.card.getByRole('button',{name:'Apply for '+capTarget.title}).isEnabled(),false);
  // Actual equipment drawer; a documented loadout action raises personal cap
  // and the effective check. The result is saved before re-reading both views.
  await capId('mobile-tab-assets').click();const gearSub=capId('life-subtab-gear');await capId('life-subtab-grid').waitFor();
  if(!await gearSub.isVisible()&&await capId('life-subtab-collapse-toggle').isVisible())await capId('life-subtab-collapse-toggle').click();await gearSub.click();
  for(const section of ['gear-advanced-drawer']){const el=capId(section);await el.waitFor();if(await el.getAttribute('data-collapsed')==='true')await el.locator(':scope > button').click();}
  await capId('gear-advanced-consoles-tab-stronghold').click();const loadout=capId('life-loadout-section');await loadout.waitFor();if(await loadout.getAttribute('data-collapsed')==='true')await loadout.locator(':scope > button').click();
  const implant=capId('loadout-item-cyber_aj6_cognitive');await implant.waitFor();const preGear=await readCap();
  await implant.getByRole('button',{name:/Buy & Equip/}).click();
  await capPage.waitForFunction(()=>{const slot=JSON.parse(localStorage.getItem('sw_life_sim_save_slots_v2')||'{}').slot_1;return typeof slot?.revision==='string'&&slot.state.loadout?.equippedBySlot?.cyber_implant==='cyber_aj6_cognitive';});
  const equipped=await readCap();assert.equal(equipped.credits,preGear.credits-6000);assert.equal(equipped.currentJobId,baseJob.id);
  await capPage.reload();await capId('title-continue-btn').click();await capId('life-story').waitFor();
  capPromotion=await openCapPromotion();await capPromotion.waitFor();assert.equal(await capPromotion.getAttribute('data-checklist-met'),'true');assert.doesNotMatch(await capPromotion.innerText(),/Ordinary training alone/);
  assert.equal(await capId('promote-branch-btn-'+capTarget.id).isEnabled(),false,'equipment cannot replace actual work proof');
  capRegistry=await openCapRegistry();await capRegistry.row.waitFor();assert.equal(await capRegistry.row.getAttribute('data-requirement-met'),'true');assert.doesNotMatch(await capRegistry.row.innerText(),/Ordinary training alone/);
  assert.equal(await capRegistry.card.getByRole('button',{name:'Apply for '+capTarget.title}).isEnabled(),false,'equipment cannot grant an unearned appointment');await noCapOverflow(capRegistry.row);
  await capContext.close();assert.deepEqual(errors,[]);console.log('Actual mobile registry/promotion explain current personal ceiling; paid cap-changing gear removes only the stat block, persists after reload, and grants no rank.');


} finally {
  await browser?.close();
  await new Promise(r=>server.httpServer.close(r));
}
