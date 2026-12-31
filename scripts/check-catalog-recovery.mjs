// Actual title-screen regression: failed era hydration must never create or
// resume a life, mutate its save, or permit advancement. Retry without reload.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { preview } from 'vite';
const { chromium } = createRequire(process.env.BROWSER_DEPS || import.meta.url)('playwright-core');
const port = Number(process.env.PORT || 4270);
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
  const errors = [];
  const fixture = JSON.parse(await readFile('scripts/fixtures/fleet.json', 'utf8'));
  const saved = {
    ...fixture, name: 'Catalog Recovery QA', alive: true, activeInjury: null,
    pendingEventId: null, pendingTransitionId: null, pendingCareerMilestoneId: null,
    pendingPromotionOffer: null, pendingProceduralEvent: null, pendingTurningPoint: null,
  };
  const savedRecord = JSON.stringify({
    slot_1: { slotId: 'slot_1', updatedAt: new Date().toISOString(), state: saved },
  });
  async function open(initialSave, blockedCatalog) {
    const context = await browser.newContext({
      viewport: { width: 1280, height: 900 }, reducedMotion: 'reduce', serviceWorkers: 'block',
    });
    let blocked = true;
    let rejected = 0;
    await context.route('**/*', async route => {
      const url = route.request().url();
      if (/^(data|blob):/.test(url)) return route.continue();
      if (new URL(url).origin !== origin) return route.abort();
      if (blocked && blockedCatalog.test(new URL(url).pathname)) {
        rejected++;
        return route.fulfill({ status: 503, contentType: 'application/json', body: '{"error":"catalog unavailable"}' });
      }
      return route.continue();
    });
    if (initialSave !== null) {
      await context.addInitScript(({ key, value }) => {
        if (!localStorage.getItem(key)) localStorage.setItem(key, value);
      }, { key, value: initialSave });
    }
    const page = await context.newPage();
    page.setDefaultTimeout(30000);
    page.on('pageerror', error => errors.push(error.message));
    await page.goto(origin + '/');
    await page.getByTestId('title-screen').waitFor();
    return {
      page, context,
      unblock: () => { blocked = false; },
      rejectedCount: () => rejected,
    };
  }
  const readRaw = page => page.evaluate(key => localStorage.getItem(key), key);

  async function assertFailedLaunch(run, button, initialRaw) {
    const { page } = run;
    const id = name => page.getByTestId(name);
    await id(button).click();
    const freshStart=button==='title-adult-start-btn';
    if(freshStart)await id('launch-confirm-btn').click();
    // Visible alert (not the transient loading status) must explicitly say that
    // the save has not changed and offer retry.
    const alert = freshStart?id('launch-save-error'):page.locator('[data-testid="catalog-load-status"][role="alert"]');
    await alert.waitFor({ state: 'visible' });
    assert.match(await alert.innerText(), /Unable to load the complete era data/i);
    assert.match(await alert.innerText(), /saved life has not been changed/i);
    const retry=id(freshStart?'launch-retry-btn':'catalog-retry');await retry.waitFor({ state: 'visible' });
    assert.ok(run.rejectedCount() > 0, 'The test must really intercept a catalog request');
    assert.ok(await id('title-screen').isVisible(), 'Failed launch must keep the title screen');
    assert.equal(await id('life-scene').count(), 0, 'Failed launch must not enter gameplay');
    assert.equal(await readRaw(page), initialRaw, 'Failed launch must preserve the save slot data');
    await page.evaluate(() => document.activeElement?.blur?.());
    await page.keyboard.press('Space');
    assert.equal(await readRaw(page), initialRaw, 'Keyboard shortcut must not advance a failed launch');
    // Restore the same catalog response, then retry the original action
    // without reloading or repicking its details.
    run.unblock();
    await retry.click();
    await id('life-scene').waitFor({ state: 'visible' });
    assert.equal(await id('title-screen').count(), 0);
    assert.equal(await id('catalog-load-status').count(), 0);
  }

  // Initial load may prefetch the saved era. Block its jobs until the user
  // explicitly retries Continue, and verify exactly the original life returns.
  {
    const run = await open(savedRecord, /\/data\/jobs_age_of_rebellion\.json$/);
    const before = await readRaw(run.page);
    assert.deepEqual(JSON.parse(before).slot_1.state, saved);
    await assertFailedLaunch(run, 'title-continue-btn', before);
    const after = JSON.parse(await readRaw(run.page)).slot_1.state;
    assert.equal(after.id, saved.id);
    assert.equal(after.name, saved.name);
    assert.equal(after.eraId, saved.eraId);
    assert.equal(after.age, saved.age);
    assert.equal(after.credits, saved.credits);
    await run.context.close();
  }

  // A fresh start uses a distinct browser context; fail a shared expansion
  // catalog, not only careers. This catches data failures that formerly
  // fell back to empty BASE_CATALOG arrays.
  {
    const run = await open(null, /\/data\/planets\.json$/);
    const before = await readRaw(run.page);
    assert.equal(JSON.parse(before ?? '{}').slot_1, undefined);
    await assertFailedLaunch(run, 'title-adult-start-btn', before);
    const created = JSON.parse(await readRaw(run.page)).slot_1.state;
    assert.ok(created.id && created.eraId && created.homeworld);
    assert.equal(created.age, 18);
    await run.context.close();
  }

  assert.deepEqual(errors, []);
  console.log('Catalog recovery: resume and fresh start fail closed on HTTP 503, preserve save slots, and recover through retry without reload.');
} finally {
  await browser?.close();
  await new Promise(resolve => server.httpServer.close(resolve));
}
