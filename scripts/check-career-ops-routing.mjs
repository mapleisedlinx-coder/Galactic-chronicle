// Regression: actual career Operations navigation survives staff commits and desk switches.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { preview } from 'vite';
const { chromium } = createRequire(process.env.BROWSER_DEPS || import.meta.url)('playwright-core');
const port = Number(process.env.PORT || 4268);
const server = await preview({ preview: { host: '127.0.0.1', port, strictPort: true } });
const base = 'http://127.0.0.1:' + port + '/';
const fixture = JSON.parse(await readFile('scripts/fixtures/fleet.json', 'utf8'));
const life = {
  ...fixture, name: 'Career Navigation QA', age: 38, currentJobId: 'gcw_reb_alliance_general',
  highestRankTier: 10, credits: 636000, actionsRemaining: 4, maxActionsPerYear: 4,
  pendingEventId: null, pendingTransitionId: null, pendingCareerMilestoneId: null,
  pendingPromotionOffer: null, pendingTurningPoint: null, activeTempEvent: null, activeInjury: null,
  commandState: undefined, activeSieges: [], prison: null, careerHistory: [], relationships: [],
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
  }, life);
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
  const apexJobs=JSON.parse(await readFile('public/data/jobs_age_of_rebellion.json','utf8'));
  const apex=apexJobs.find(j=>j.rankTier===15&&j.faction==='rebel_alliance'&&j.promotionPath.nextJobId);
  assert.ok(apex);
  const apexLife={...life,currentJobId:apex.id,highestRankTier:15,yearsInCurrentJob:12,promotionMerit:100,
    actionsRemaining:10,maxActionsPerYear:10,stats:{...life.stats,intellect:100,combat:100,charisma:100,health:100,morale:100},
    factionRep:{...life.factionRep,rebel_alliance:100},careerHistory:[], apexPromotionProof:undefined,acknowledgedSupremacyTier:15};
  const apexContext=await browser.newContext({viewport:{width:390,height:844},serviceWorkers:'block',reducedMotion:'reduce'});
  await apexContext.route('**/*',r=> r.request().url().startsWith(base)||/^(data|blob):/.test(r.request().url())?r.continue():r.abort());
  await apexContext.addInitScript(state=>{
    localStorage.setItem('sw_life_sim_save_slots_v2',JSON.stringify({slot_1:{slotId:'slot_1',updatedAt:new Date().toISOString(),state}}));
    localStorage.setItem('gc_nav_prefs_v2',JSON.stringify({initialized:true,lastSubTabs:{path:'assignment'},simpleMode:true}));
  },apexLife);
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
  assert.deepEqual(errors,[]);
  console.log('Apex progress checklist blocks passive promotion and records two real operations.');

} finally {
  await browser?.close();
  await new Promise(r=>server.httpServer.close(r));
}
