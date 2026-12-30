// 10.2: exercise a real accepted career, both surfaces of one arc, disclosed
// choices and actual costs, duplicate response protection, and saved history.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { preview } from 'vite';
const { chromium } = createRequire(process.env.BROWSER_DEPS || import.meta.url)('playwright-core');
const port = Number(process.env.PORT || 4272);
const origin = 'http://127.0.0.1:' + port;
const server = await preview({ preview: { host: '127.0.0.1', port, strictPort: true } });
const key = 'sw_life_sim_save_slots_v2';
let browser;

try {
  browser = await chromium.launch({
    ...(process.env.CHROME_BIN
      ? { executablePath: process.env.CHROME_BIN, args: ['--no-sandbox', '--disable-dev-shm-usage'] }
      : { channel: 'chrome' }),
    headless: true,
  });
  const fixture = JSON.parse(await readFile('scripts/fixtures/fleet.json', 'utf8'));
  // Deliberately unassigned before joining the actual Tier-I registry job.
  // No synthetic appointment, career-arc state, professional proof or colleague.
  const life = {
    ...fixture, name: 'Career Arc QA', age: 28, currentJobId: null, factionId: 'independent_civilian',
    highestRankTier: 1, yearsInCurrentJob: 0, promotionMerit: 0, credits: 50000,
    actionsRemaining: 4, maxActionsPerYear: 4, annualApLedger: undefined,
    stats: { health: 99, intellect: 95, charisma: 95, combat: 80, morale: 90 },
    factionRep: { ...fixture.factionRep, independent_civilian: 90 },
    fleetCommand: null, activeInjury: null, activeSieges: [],
    pendingEventId: null, pendingTransitionId: null, pendingPromotionOffer: null,
    pendingCareerMilestoneId: null, pendingTurningPoint: null, pendingProceduralEvent: null,
    livingGalaxy5: undefined, relationships: [], careerHistory: [], alive: true, prison: null,
  };
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 }, hasTouch: true, reducedMotion: 'reduce', serviceWorkers: 'block',
  });
  await context.route('**/*', route => {
    const url = route.request().url();
    return /^(data|blob):/.test(url) || new URL(url).origin === origin ? route.continue() : route.abort();
  });
  await context.addInitScript(({ key, life }) => {
    // Deterministic high roll avoids random mandatory events in the one test year.
    Math.random = () => .99;
    if (!localStorage.getItem(key)) {
      localStorage.setItem(key, JSON.stringify({ slot_1: { slotId: 'slot_1', updatedAt: new Date().toISOString(), state: life } }));
    }
  }, { key, life });
  const page = await context.newPage();
  page.setDefaultTimeout(30000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  const id = name => page.getByTestId(name);
  const read = () => page.evaluate(key => JSON.parse(localStorage.getItem(key)).slot_1.state, key);
  const raw = () => page.evaluate(key => localStorage.getItem(key), key);
  const resume = async () => {
    await id('title-continue-btn').tap();
    await id('life-story').waitFor();
  };
  const openCareer = async () => {
    await id('mobile-tab-path').tap();
    await id('path-subtab-duty').tap();
    const assignment = id('career-assignment-section');
    await assignment.waitFor();
    if (await assignment.getAttribute('data-collapsed') === 'true') await assignment.locator('button').first().tap();
    await id('career-arc-card').waitFor();
  };

  await page.goto(origin + '/');
  await resume();
  await id('mobile-tab-path').tap();
  await id('path-subtab-jobs').tap();
  const registry = id('career-registry-section');
  await registry.waitFor();
  if (await registry.getAttribute('data-collapsed') === 'true') await registry.locator('button').first().tap();
  await registry.getByRole('searchbox', { name: 'Search career registry' }).fill('Clinic Med-Bay Orderly');
  const jobId = 'gcw_ind_med_orderly';
  const jobCard = id('job-card-' + jobId);
  await jobCard.locator(':scope > summary').tap();
  await jobCard.getByRole('button', { name: 'Apply for Clinic Med-Bay Orderly' }).tap();
  await page.waitForFunction(({ key, jobId }) => {
    const s = JSON.parse(localStorage.getItem(key)).slot_1.state;
    return s.currentJobId === jobId && s.careerNetwork?.active?.specialty === 'medicine';
  }, { key, jobId });
  const appointed = await read();
  assert.equal(appointed.currentJobId, jobId);
  assert.equal(appointed.careerNetwork.active.name, 'Coruscant Care Network');
  assert.equal(appointed.careerNetwork.assignedYear, appointed.currentYear);
  assert.equal(appointed.careerHistory.at(-1).jobId, jobId);
  await id('path-subtab-duty').tap();
  const assignment = id('career-assignment-section');
  await assignment.waitFor();
  if (await assignment.getAttribute('data-collapsed') === 'true') await assignment.locator('button').first().tap();
  const card = id('career-arc-card');
  await card.waitFor();
  const view = card.locator('[data-testid^="career-arc-view-"][data-stage="decision"]').first();
  await view.waitFor();
  assert.match(await view.innerText(), /Med-Bay Orderly|Care Network/i);
  const viewId = (await view.getAttribute('data-testid')).slice('career-arc-view-'.length);
  const buttons = view.locator('button[data-testid^="career-arc-action-"]');
  assert.ok(await buttons.count() >= 3, 'Distinct branches are disclosed before settlement');
  assert.ok(await view.locator('button:disabled').count() >= 1, 'Unavailable approaches show their lock');
  // The actual first content branch is the performance approach. Discover its
  // stable ID and exact disclosed cost/merit rather than forging a ticket.
  const action = view.locator('button[data-testid^="career-arc-action-"]:enabled').first();
  const actionId = await action.getAttribute('data-testid');
  const choiceId = actionId.slice(('career-arc-action-' + viewId + '-').length);
  const disclosed = await action.innerText();
  assert.match(disclosed, /1 AP/i);
  assert.match(disclosed, /\+\s*\d+\s+(?:duty\s+|promotion\s+)?merit/i);
  const expectedMerit = Number(disclosed.match(/\+\s*(\d+)\s+(?:duty\s+|promotion\s+)?merit/i)[1]);
  const beforeBrowse = await raw();
  for (const width of [320, 390, 960]) {
    await page.setViewportSize({ width, height: 844 });
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
    assert.ok(await card.evaluate(el => el.scrollWidth <= el.clientWidth + 1));
    assert.ok(await buttons.evaluateAll(list => list.every(b => b.getBoundingClientRect().height >= 44)));
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await id('mobile-tab-self').tap();
  await id('life-subtab-overview').tap();
  const picker = id('year-picker');
  await picker.selectOption('story/career-arc-' + viewId);
  const moment = id('story-career-arc-' + viewId);
  await moment.waitFor();
  const momentAction = id('answer-career-arc-' + viewId + '-' + choiceId);
  await momentAction.waitFor();
  assert.match(await momentAction.innerText(), /1 AP/i);
  assert.equal(await raw(), beforeBrowse, 'Looking at the same arc in My Life must not change character resources or save');
  await openCareer();
  assert.equal(await raw(), beforeBrowse, 'Returning to Career must not consume the arc');
  const before = await read();

  // Two deliveries of the same UI decision in one browser task cannot spend
  // twice or mint twice the disclosed merit. The live-state resolver owns this
  // check, and another screen must not offer the already answered beat.
  await id(actionId).evaluate(button => { button.click(); button.click(); });
  await page.waitForFunction(({ key, amount, merit }) => {
    const s = JSON.parse(localStorage.getItem(key)).slot_1.state;
    return s.actionsRemaining === amount && s.promotionMerit >= merit;
  }, { key, amount: before.actionsRemaining - 1, merit: before.promotionMerit + expectedMerit });
  const settled = await read();
  assert.equal(settled.actionsRemaining, before.actionsRemaining - 1);
  assert.equal(settled.promotionMerit, before.promotionMerit + expectedMerit);
  const recordedArc = settled.careerArcs?.arcs.find(arc => arc.receipts.some(receipt => receipt.choice === choiceId));
  assert.ok(recordedArc, 'The actual selected decision must create a journal record');
  assert.equal(recordedArc.receipts.length, 1);
  assert.equal(recordedArc.receipts[0].outcome, 'success');
  assert.equal(recordedArc.receipts[0].ap, 1);
  assert.equal(recordedArc.receipts[0].merit, expectedMerit);
  assert.equal(settled.credits, before.credits);
  assert.equal(settled.age, before.age);
  assert.equal(settled.currentYear, before.currentYear);
  assert.equal(settled.currentJobId, jobId);
  assert.equal(settled.careerNetwork.active.id, before.careerNetwork.active.id);
  assert.equal(await id(actionId).count(), 0, 'Resolved choice is no longer actionable');
  const history = id('career-arc-history');
  await history.waitFor();
  await history.locator('summary').tap();
  assert.equal(await history.locator('[data-testid^="career-arc-history-entry-"]').count(), 1);
  assert.match(await history.innerText(), /Med-Bay Orderly|Care Network/i);
  await id('mobile-tab-self').tap();
  await id('life-subtab-overview').tap();
  await picker.waitFor();
  assert.equal(await picker.locator('option[value="story/career-arc-' + viewId + '"]').count(), 0);
  await page.reload();
  await resume();
  await openCareer();
  assert.equal(await id(actionId).count(), 0);
  await history.locator('summary').tap();
  assert.equal(await history.locator('[data-testid^="career-arc-history-entry-"]').count(), 1);
  const persisted = await read();
  assert.equal(persisted.promotionMerit, settled.promotionMerit);
  assert.equal(persisted.actionsRemaining, settled.actionsRemaining);
  assert.equal(persisted.credits, settled.credits);

  // Advance through the actual UI, not by injecting a changed year. The
  // original successful work returns in the next year at the same employer.
  await id('mobile-tab-self').tap();
  await id('life-subtab-overview').tap();
  const quiet = id('year-advance-quiet');
  await quiet.waitFor({state:'visible'});
  await quiet.tap();
  await page.waitForFunction(({ key, year, age }) => {
    const s = JSON.parse(localStorage.getItem(key)).slot_1.state;
    return s.currentYear === year + 1 && s.age === age + 1;
  }, { key, year: persisted.currentYear, age: persisted.age });
  await picker.selectOption('story/career-arc-' + viewId);
  const returning = id('story-career-arc-' + viewId);
  await returning.waitFor();
  assert.match(await returning.innerText(), /When the queue comes back into view/i);
  assert.ok((await returning.innerText()).includes(recordedArc.receipts[0].summary), 'The original, actual decision returns in the same career arc');
  assert.equal(await id('answer-career-arc-' + viewId + '-' + choiceId).count(), 0, 'A prior-year ticket cannot be repeated');
  const followup = id('answer-career-arc-' + viewId + '-followup');
  const quoted = await followup.innerText();
  assert.match(quoted, /1 AP/i);
  const followupMerit = Number(quoted.match(/\+\s*(\d+)\s+merit/i)?.[1]);
  assert.equal(followupMerit, 3);
  const beforeReturn = await read();
  await followup.tap();
  await page.waitForFunction(({key,viewId}) => JSON.parse(localStorage.getItem(key)).slot_1.state.careerArcs?.arcs
    .find(arc => arc.id === viewId)?.receipts.length === 2, {key,viewId});
  const returned = await read();
  const receipt = returned.careerArcs.arcs.find(arc => arc.id === viewId).receipts[1];
  assert.equal(receipt.choice, 'followup');
  assert.equal(receipt.outcome, 'success');
  assert.equal(receipt.ap, 1);
  assert.equal(receipt.merit, followupMerit);
  assert.equal(returned.actionsRemaining, beforeReturn.actionsRemaining - 1);
  assert.equal(returned.promotionMerit, beforeReturn.promotionMerit + followupMerit);
  assert.equal(returned.credits, beforeReturn.credits);
  assert.equal(returned.currentJobId, jobId);
  assert.equal(returned.careerNetwork.active.id, appointed.careerNetwork.active.id);
  await openCareer();
  assert.equal(await id('career-arc-action-' + viewId + '-followup').count(), 0);
  await history.locator('summary').tap();
  assert.equal(await history.locator('[data-testid^="career-arc-history-entry-"]').count(), 2);
  assert.deepEqual(errors, []);
  await context.close();
  console.log('10.2 Career arcs: actual registry appointment, shared Career and My Life ticket, locked branches, disclosed AP/merit, free browse, one-use outcome, genuine next-year callback and durable career history.');
} finally {
  await browser?.close();
  await new Promise(resolve => server.httpServer.close(resolve));
}
