// 9.4 regression: Chronicle has two archival sections; all live systems retain a destination.
// Usage: npm run build; CHROME_BIN=/path/to/chromium BROWSER_DEPS=... node scripts/check-chronicle-navigation.mjs
import assert from 'node:assert/strict';
import { readFile, mkdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { preview } from 'vite';
const { chromium } = createRequire(process.env.BROWSER_DEPS || import.meta.url)('playwright-core');
const artifactDir = process.env.GC_BROWSER_ARTIFACT_DIR || 'ui-checks';
const server = await preview({ preview: { host: '127.0.0.1', port: 4194, strictPort: true } });
let browser;
try {
  browser = await chromium.launch({ ...(process.env.CHROME_BIN ? { executablePath: process.env.CHROME_BIN, args:['--no-sandbox','--disable-dev-shm-usage'] } : { channel: 'chrome' }), headless: true });
  await mkdir(artifactDir, {recursive:true});
  const initial = JSON.parse(await readFile('scripts/fixtures/fleet.json', 'utf8'));
  const errors = [];
  async function newLife(age, prison = null) {
    const page = await browser.newPage({ viewport:{width:390,height:844}, hasTouch:true, reducedMotion:'reduce' });
    page.setDefaultTimeout(15000);
    page.on('pageerror', e => errors.push(e.message));
    const life = {...initial, age, prison, activeInjury:null, stats:{...initial.stats,health:90}, actionsRemaining:3, pendingEventId:null, pendingTransitionId:null, pendingCareerMilestoneId:null, pendingProceduralEvent:null};
    if (age === 26 && !prison) life.chronicle = [
      { id:'novel_date_3', year:0, age:26, type:'event', title:'Return to the Archives', body:'In 0 BBY, you opened a letter recalling a promise made in 6 BBY.' },
      { id:'novel_date_2', year:-1, age:25, type:'life', title:'An Old Friend', body:'You met an old friend in 1 BBY.' },
      { id:'novel_date_1', year:-4, age:22, type:'career', title:'Studies Completed (4 BBY)', body:'At age 22 in 4 BBY, you completed a course.' },
      ...life.chronicle
    ];
    await page.addInitScript(state => {
      if (!localStorage.getItem('sw_life_sim_save_slots_v2')) localStorage.setItem('sw_life_sim_save_slots_v2', JSON.stringify({slot_1:{slotId:'slot_1',updatedAt:new Date().toISOString(),state}}));
    },life);
    await page.goto('http://127.0.0.1:4194/');
    await page.getByTestId('title-continue-btn').tap();
    return page;
  }
  async function tapTab(page, prefix, tab) {
    if (!(await page.getByTestId(prefix+'-'+tab).isVisible())) {
      await page.getByTestId(prefix+'-collapse-toggle').tap();
    }
    await page.getByTestId(prefix+'-'+tab).tap();
  }
  async function find(page, text, key) {
    await page.getByTestId('mobile-command-sheet-btn').tap();
    await page.getByTestId('command-sheet-search').fill(text);
    await page.getByTestId('quick-jump-item-jump-'+key).tap();
  }
  async function historyOnly(page, checkNovel = false) {
    const id = key=>page.getByTestId(key);
    await id('mobile-tab-chronicle').tap();
    await id('chronicle-history-only').waitFor();
    assert.equal(await id('story-subtab-segmented-bar').getByRole('tab').count(),2);
    assert.equal(await id('story-subtab-feed').innerText(),'History');
    assert.equal(await id('story-subtab-archive').innerText(),'Story Maker');
    for (const removed of ['focus-mode-bar','annual-routine-strip','next-year-forecast-card','yearly-galactic-opportunity','holonet-news-feed','lore-codex-section','chronicle-butterfly-hub','chronicle-story-consoles-deck','command-desk-chronicle']) {
      assert.equal(await id(removed).count(),0, removed+' must be outside Chronicle');
    }
    await id('chronicle-download-txt-btn').tap();
    await id('story-reader-close-btn').waitFor();
    if (checkNovel) {
      const chapters = page.locator('[data-story-anchor^="chapter_"]');
      await chapters.first().waitFor();
      const paragraphs = (await chapters.locator('p').allTextContents()).join(' ');
      assert.match(paragraphs,/opened a letter recalling/);
      assert.doesNotMatch(paragraphs,/Return to the Archives|An Old Friend|Studies Completed/);
      assert.match(paragraphs,/promise made in 6 BBY/);
      assert.doesNotMatch(paragraphs,/In 0 BBY,|in 1 BBY|at age 22 in 4 BBY/i);
      for (const [mode, section, split] of [
        ['raw', 'story-reader-raw-text', 'CHRONICLE & ARCHIVE APPENDIX'],
        ['markdown', 'story-reader-markdown-text', '## Chronicle & Archive Appendix']
      ]) {
        await id('story-reader-mode-'+mode).tap();
        const text = await id(section).innerText();
        const narrative = text.split(split)[0];
        assert.match(narrative,/promise made in 6 BBY/);
        assert.doesNotMatch(narrative,/In 0 BBY,|in 1 BBY|at age 22 in 4 BBY/i);
        assert.match(text,/4 BBY · Age 22/);
        assert.match(text,/Return to the Archives/);
      }
      await id('story-reader-mode-book').tap();
    }
    await id('story-reader-close-btn').tap();
    await tapTab(page,'story-subtab','archive');
    await id('chronicle-story-only').waitFor();
    await id('saga-holocron-inline').waitFor();
    assert.equal(await id('lore-codex-section').count(),0);
    await tapTab(page,'story-subtab','feed');
  }
  const page = await newLife(26);
  await historyOnly(page,true);
  await page.screenshot({path:artifactDir+'/chronicle-94-history.png'});
  await find(page,'Year plans','year-plans');
  await page.getByTestId('focus-mode-bar').waitFor();
  await page.screenshot({path:artifactDir+'/chronicle-94-year.png'});
  await find(page,'Sector dispatches','adventures');
  await page.getByTestId('chronicle-story-consoles-deck').waitFor();
  // The retired arcade campaign must not appear in adventures or command search.
  assert.equal(await page.getByTestId('afterlight').count(),0);
  assert.equal(await page.getByTestId('chronicle-story-consoles-tab-afterlight').count(),0);
  await find(page,'News & dispatches','dispatch');
  await page.getByTestId('holonet-news-feed').waitFor();
  await find(page,'Lore codex','codex');
  await page.getByTestId('lore-codex-section').waitFor();
  await page.screenshot({path:artifactDir+'/chronicle-94-lore.png'});
  for(const width of [320,390,1280]) {
    await page.setViewportSize({width,height:844});
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth), 'Horizontal overflow at '+width);
  }
  await page.setViewportSize({width:390,height:844});
  await find(page,'Living Testament','living-testament');
  await page.getByTestId('desk-action-chronicle_testament').waitFor();
  await find(page,'People of the Galaxy','people-of-the-galaxy');
  await page.getByTestId('galaxy-alive-people').waitFor();
  await page.close();
  for (const [age,prison] of [[8,null],[26,{facilityName:'Kessel',rulingFactionId:'galactic_empire',yearsRemaining:3,totalSentence:3,crimeReason:'Smuggling',securityLevel:3,escapeAttempts:0}]]) {
    const p=await newLife(age,prison);
    await p.getByTestId('mobile-tab-self').tap();
    assert.equal(await p.getByTestId('mobile-tab-galaxy').count(),0);
    await tapTab(p,'life-subtab','news');
    await p.getByTestId('holonet-news-feed').waitFor();
    await tapTab(p,'life-subtab','codex');
    await p.getByTestId('lore-codex-section').waitFor();
    if(prison) assert.equal(await p.getByTestId('life-subtab-adventures').count(),0);
    await historyOnly(p);
    await p.close();
  }
  assert.deepEqual(errors,[]);
  console.log('9.4: Chronicle history/extraction/story maker, adult relocated systems, child and prisoner access fallback, and responsive navigation passed.');
} finally {
  await browser?.close();
  await new Promise(resolve=>server.httpServer.close(resolve));
}
