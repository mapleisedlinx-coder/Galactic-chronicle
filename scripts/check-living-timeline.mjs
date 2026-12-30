// 10.1 browser regression: the focused yearly timeline, free ambition decisions,
// actual relationship callback resolution and archived milestones in biography.
// No network services; isolated, disposable current-schema lives.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { preview } from 'vite';
const { chromium } = createRequire(process.env.BROWSER_DEPS || import.meta.url)('playwright-core');
const port = Number(process.env.PORT || 4271);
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
  const base = {
    ...fixture, name: 'Living Timeline QA', age: 26, credits: 20000, peakCredits: 20000,
    actionsRemaining: 3, maxActionsPerYear: 3, stats: { ...fixture.stats, health: 99, morale: 90 },
    annualApLedger: undefined, galactic_heat: 0, livingGalaxy5: undefined, relationships: [],
    ownedAssetIds: [], fleetCommand: null, activeInjury: null, activeSieges: [],
    pendingEventId: null, pendingTransitionId: null, pendingCareerMilestoneId: null,
    pendingPromotionOffer: null, pendingProceduralEvent: null, pendingTurningPoint: null,
    chronicle: [], alive: true, prison: null,
  };
  const errors = [];
  const denied = [];
  async function open(state) {
    const context = await browser.newContext({
      viewport: { width: 390, height: 844 }, hasTouch: true, reducedMotion: 'reduce',
      serviceWorkers: 'block',
    });
    await context.route('**/*', route => {
      const url = route.request().url();
      if (/^(data|blob):/.test(url) || new URL(url).origin === origin) return route.continue();
      denied.push(url);
      return route.abort();
    });
    await context.addInitScript(({ key, life }) => {
      // A high RNG roll avoids random mandatory events in our single quiet year.
      Math.random = () => .99;
      if (!localStorage.getItem(key)) {
        localStorage.setItem(key, JSON.stringify({
          slot_1: { slotId: 'slot_1', updatedAt: new Date().toISOString(), state: life },
        }));
      }
    }, { key, life: state });
    const page = await context.newPage();
    page.setDefaultTimeout(30000);
    page.on('pageerror', error => errors.push(error.message));
    const resume = async () => {
      await page.getByTestId('title-continue-btn').click();
      await page.getByTestId('life-story').waitFor();
    };
    await page.goto(origin + '/');
    await resume();
    return { context, page, resume, id: name => page.getByTestId(name) };
  }
  const saved = page => page.evaluate(key => JSON.parse(localStorage.getItem(key)).slot_1.state, key);
  const raw = page => page.evaluate(key => localStorage.getItem(key), key);

  // A normal adult can have numerous relevant, playable moments, but only
  // three of those should be featured. All other moments remain navigable.
  // This same fixture has no due stories and can use the quiet-year shortcut.
  {
    const { page, context, resume, id } = await open(base);
    const picker = id('year-picker');
    await picker.waitFor();
    const beforeBrowse = await raw(page);
    const total = await picker.locator('option').count();
    assert.ok(total > 3, 'Fixture must provide more moments than the spotlight can feature');
    const featured = id('year-spotlight').locator('button[data-testid^="featured-moment-"]');
    await featured.first().waitFor();
    assert.ok(await featured.count() >= 1 && await featured.count() <= 3);
    assert.ok(await featured.evaluateAll(buttons => buttons.every(button => !button.disabled)));
    const categories = await featured.evaluateAll(buttons => buttons.map(button => button.dataset.category));
    assert.ok(categories.every(Boolean));
    assert.equal(new Set(categories).size, categories.length, 'Quiet-year featured categories should be distinct');
    const last = featured.last();
    const lastId = (await last.getAttribute('data-testid')).slice('featured-moment-'.length);
    await last.tap();
    assert.equal(await picker.inputValue(), lastId);
    assert.equal(await last.getAttribute('aria-current'), 'true');

    const agenda = id('year-agenda-list');
    assert.equal(await agenda.evaluate(el => el.open), false, 'Complete agenda should start collapsed');
    await id('browse-year-moments').tap();
    assert.equal(await agenda.evaluate(el => el.open), true);
    const rows = agenda.locator('button[data-testid^="open-"]');
    assert.equal(await rows.count(), total, 'All moments remain directly reachable');
    await rows.last().tap();
    assert.equal(await raw(page), beforeBrowse, 'Browsing and focusing moments must not spend resources or update the save');
    for (const width of [320, 390, 960]) {
      await page.setViewportSize({ width, height: 844 });
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
      assert.ok(await id('year-spotlight').evaluate(el => el.scrollWidth <= el.clientWidth + 1));
    }
    await page.setViewportSize({ width: 390, height: 844 });

    // Evolving personal ambition is a real, cost-free decision in the same
    // agenda. It survives reload, and it can be revised in a later year.
    await picker.selectOption('story/personal-ambition');
    await id('story-personal-ambition').waitFor();
    const beforeChoice = await saved(page);
    await id('answer-personal-ambition-choose-career').tap();
    await page.waitForFunction(key => JSON.parse(localStorage.getItem(key)).slot_1.state.personalAmbition?.active?.goal === 'career', key);
    let after = await saved(page);
    assert.equal(after.personalAmbition.owner, after.id);
    assert.equal(after.personalAmbition.lastDecisionYear, after.currentYear);
    assert.equal(after.actionsRemaining, beforeChoice.actionsRemaining);
    assert.equal(after.credits, beforeChoice.credits);
    assert.equal(after.age, beforeChoice.age);
    assert.equal(after.currentYear, beforeChoice.currentYear);

    await page.reload();
    await resume();
    assert.equal((await saved(page)).personalAmbition.active.goal, 'career');
    const quiet = id('year-advance-quiet');
    await quiet.waitFor({ state: 'visible' });
    assert.match(await quiet.innerText(), /\+1 Yr/);
    const beforeYear = await saved(page);
    await quiet.tap();
    await page.waitForFunction(({ key, age, year }) => {
      const s = JSON.parse(localStorage.getItem(key)).slot_1.state;
      return s.age === age + 1 && s.currentYear === year + 1;
    }, { key, age: beforeYear.age, year: beforeYear.currentYear });
    await picker.waitFor();
    after = await saved(page);
    assert.equal(after.age, beforeYear.age + 1);
    assert.equal(after.currentYear, beforeYear.currentYear + 1);
    assert.equal(after.personalAmbition.active.goal, 'career');

    await picker.selectOption('story/personal-ambition');
    await id('story-personal-ambition').waitFor();
    const beforeRevision = await saved(page);
    await id('answer-personal-ambition-revise-explore').tap();
    await page.waitForFunction(key => JSON.parse(localStorage.getItem(key)).slot_1.state.personalAmbition?.active?.goal === 'explore', key);
    after = await saved(page);
    assert.equal(after.personalAmbition.lastDecisionYear, after.currentYear);
    assert.ok(after.personalAmbition.history.some(item => item.goal === 'career'));
    assert.equal(after.actionsRemaining, beforeRevision.actionsRemaining);
    assert.equal(after.credits, beforeRevision.credits);
    assert.equal(after.age, beforeRevision.age);
    await context.close();
  }

  // Resolve an existing, named relationship's authentic prior conflict. The
  // historical record, not an invented stranger or event, drives the callback.
  {
    const anchor = {
      id: 'timeline-mira/conflict/-3', year: -3, age: 23, kind: 'conflict',
      text: 'Mira Vale and you argued about leaving the depot.',
    };
    const person = {
      id: 'timeline-mira', name: 'Mira Vale', gender: 'female', role: 'Friend',
      species: 'Human', speciesId: 'human', alive: true, age: 30, affinity: 75,
      currentPlanetId: 'coruscant', currentHomeworld: 'Coruscant', occupation: 'Dock clerk',
      personality: {
        key: 'person/timeline-mira', traits: { sociability: 75, empathy: 77, ambition: 60, caution: 62, principle: 75, loyalty: 72 },
        values: ['family', 'fairness'], style: 'conversation', goal: 'belonging', confidenceId: 3,
      },
      personalBond: {
        owner: base.id, trust: 75, grievance: 48, lastMeaningfulYear: -3,
        confidenceKnown: false, goalSupport: 0, memory: [], anchors: [anchor], callbackReceipts: [],
      },
      autonomousLife: {
        contactId: 'timeline-mira', track: 'trade', careerStep: 2, yearsInRole: 2,
        income: 2000, lastIncome: 2000, savings: 10000, factionId: 'galactic_republic',
        controller: 'galactic_empire', loyalty: 60, lastYear: 0, children: 0, history: [],
      },
    };
    const { page, context, resume, id } = await open({ ...base, relationships: [person] });
    const picker = id('year-picker');
    await picker.selectOption('story/people-talk-timeline-mira');
    const conversation = id('story-people-talk-timeline-mira');
    await conversation.waitFor();
    assert.match(await conversation.innerText(), /Mira Vale/);
    assert.match(await conversation.innerText(), /argued about leaving the depot/);
    const before = await saved(page);
    await id('answer-people-talk-timeline-mira-repair').tap();
    await page.waitForFunction(({ key, anchorId }) =>
      JSON.parse(localStorage.getItem(key)).slot_1.state.relationships
        .find(r => r.id === 'timeline-mira')?.personalBond?.callbackReceipts
        ?.some(receipt => receipt.anchorId === anchorId && receipt.choice === 'repair'),
    { key, anchorId: anchor.id });
    const after = await saved(page);
    const updated = after.relationships.find(r => r.id === person.id);
    assert.ok(updated.personalBond.grievance < person.personalBond.grievance);
    assert.equal(after.actionsRemaining, before.actionsRemaining - 1);
    assert.equal(after.credits, before.credits);
    assert.equal(after.age, before.age);
    await page.reload();
    await resume();
    assert.equal(await id('year-picker').locator('option[value="story/people-talk-timeline-mira"]').count(), 0, 'Resolved callback must not appear again in the same life-year');
    const persisted = (await saved(page)).relationships.find(r => r.id === person.id);
    assert.equal(persisted.personalBond.callbackReceipts.filter(r => r.anchorId === anchor.id).length, 1);
    await context.close();
  }

  // The visible recent feed is bounded at 120 entries, but an earlier major
  // milestone remains in the existing biography reader and export appendix.
  {
    const milestone = {
      id: 'timeline-qa-archive-graduation', year: -14, age: 12, type: 'milestone',
      title: 'Relief Academy Graduation', body: 'You earned the blue ribbon for completing relief training.',
    };
    const recent = Array.from({ length: 120 }, (_, index) => ({
      id: 'timeline-qa-recent-' + index, year: -Math.floor(index / 10),
      age: base.age - Math.floor(index / 10), type: 'event',
      title: 'Routine annual entry ' + index, body: 'You recorded ordinary activities on the datapad.',
    }));
    const { page, context, id } = await open({
      ...base, chronicle: recent, milestoneArchive: { owner: base.id, entries: [milestone] },
    });
    const stored = await saved(page);
    assert.equal(stored.chronicle.length, 120);
    assert.ok(!stored.chronicle.some(entry => entry.id === milestone.id));
    await id('mobile-tab-chronicle').tap();
    await id('chronicle-history-only').waitFor();
    await id('chronicle-download-txt-btn').tap();
    await id('story-reader-close-btn').waitFor();
    for (const [mode, section] of [
      ['raw', 'story-reader-raw-text'], ['markdown', 'story-reader-markdown-text'],
    ]) {
      await id('story-reader-mode-' + mode).tap();
      const text = await id(section).innerText();
      assert.match(text, /Relief Academy Graduation/);
      assert.match(text, /earned the blue ribbon for completing relief training/);
    }
    await context.close();
  }

  // Every attempted external request was intercepted before transmission.
  if (denied.length) console.log('Blocked ' + denied.length + ' external request(s).');
  assert.deepEqual(errors, []);
  console.log('10.1 Living Timeline: featured and complete agenda, free browse, ambition persistence and revision, quiet-year advancement, genuine relationship callback and biography milestone archive.');
} finally {
  await browser?.close();
  await new Promise(resolve => server.httpServer.close(resolve));
}
