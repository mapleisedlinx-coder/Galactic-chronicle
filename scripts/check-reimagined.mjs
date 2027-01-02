// Run against a built PWA and a temporary browser profile, never a player's saves.
// Usage: node scripts/check-reimagined.mjs (requires playwright-core and Chrome).
import assert from 'node:assert/strict';
import { mkdir, readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
const { chromium } = createRequire(process.env.BROWSER_DEPS || import.meta.url)('playwright-core');
import { preview } from 'vite';

const artifactDir = process.env.GC_BROWSER_ARTIFACT_DIR || 'ui-checks';
const server = await preview({ preview: { host: '127.0.0.1', port: 4183, strictPort: true } });
let browser, page;
// Success screenshots are visual evidence, not test inputs. Failures always
// capture independently below; full mode restores every original capture.
const fullScreenshots = process.env.GC_BROWSER_SCREENSHOTS === 'full';
let evidenceCaptured = 0, evidenceSkipped = 0;
async function captureEvidence(target, options) {
  if (!fullScreenshots) { evidenceSkipped++; return; }
  await target.screenshot(options);
  evidenceCaptured++;
}
await mkdir(artifactDir, { recursive: true });
try {
  browser = await chromium.launch({ ...(process.env.CHROME_BIN ? { executablePath: process.env.CHROME_BIN } : { channel: 'chrome' }), headless: true });
  const errors = [];
  // Each scenario owns its own storage. Collect failures across all browser contexts.
  async function newTouchPage({ width = 390, height = 844, timeout = 15000 } = {}) {
    const tab = await browser.newPage({ viewport: { width, height }, hasTouch: true, reducedMotion: 'reduce' });
    tab.setDefaultTimeout(timeout);
    tab.on('pageerror', error => {
      errors.push(error.message);
      console.error(error.message);
    });
    return tab;
  }
  const byId = name => page.getByTestId(name);
  const selectOverviewLens = async lens => {
    const selector = byId('overview-lens-' + lens);
    await selector.waitFor({state:'visible'});
    if (await selector.getAttribute('aria-selected') !== 'true') await selector.tap();
    await page.waitForFunction(lens =>
      document.querySelector('[data-testid="life-overview"]')?.getAttribute('data-active-lens') === lens,
      lens);
  };
  const openTools = async () => {
    await selectOverviewLens('archives');
    await byId('subsystem-drawer').waitFor({state:'visible'});
    if (await byId('drawer-filter-all').getAttribute('aria-pressed') !== 'true') {
      await byId('drawer-filter-all').tap();
    }
  };
  const assertToolsClosed = async () => {
    await byId('overview-lens-archives').waitFor({state:'visible'});
    assert.equal(await byId('overview-lens-archives').getAttribute('aria-selected'), 'false');
    assert.equal(await byId('subsystem-drawer').count(), 0);
  };
  const openFamilyConsoles = async () => {
    const drawer = byId('life-more-family-drawer');
    await drawer.waitFor();
    if (await drawer.getAttribute('data-collapsed') === 'true') await drawer.locator('button').first().tap();
    await byId('bloodlines').waitFor();
  };
  const tap = async name => {
    if (name.startsWith('career-duty-consoles-tab-')) {
      const toggle = byId('career-duty-consoles-toggle');
      await toggle.waitFor();
      if (await toggle.getAttribute('aria-expanded') === 'false') await toggle.tap();
      // A civilian may have only Affairs. UnifiedConsoleTabs omits a selector for a single console;
      // require the equivalent panel to actually be visible instead of tapping a nonexistent tab.
      const targetPanel = byId(name.replace('-tab-', '-panel-'));
      const selector = byId(name);
      // Opening a collapsed deck is asynchronous; wait for either direct panel or selector.
      await targetPanel.or(selector).first().waitFor({state:'visible'});
      if (await targetPanel.isVisible()) return;
      await selector.tap();
      await targetPanel.waitFor({state:'visible'});
      return;
    }
    if (['lives','horizons'].includes(name)) await openTools();
    await byId(name).tap();
  };
  // 9.3: a real anchored historical outcome opens a character-sized story.
  // This temporary test character installs a current-schema scenario; no user save is involved.
  {
    const life=JSON.parse(await readFile('scripts/fixtures/fleet.json','utf8'));
    life.age=28;life.currentPlanetId='coruscant';life.homeworld='Coruscant';
    life.currentJobId=null;life.pendingEventId=null;life.pendingPromotionOffer=null;life.pendingCareerMilestoneId=null;life.pendingTransitionId=null;
    life.divergenceEngine={divergenceIndex:28,timelineBranchTitle:'Constitutional Arc',threads:[],inputLog:[],aftermathCount:0,ripples:[{id:'ui-accord',threadId:'diplomatic_reform',forkChoice:'fracture_open',title:'Constitutional accord',summary:'Independent councils recognized the settlement.',enactedYear:life.currentYear,enactedByGeneration:1,active:true,automated:true,planetId:'coruscant',eraId:life.eraId,actorFactionId:'galactic_republic',catalystSummary:'Public petition record'}]};
    life.storyDirector=undefined;
    page=await newTouchPage({width:320,height:844});
    await page.addInitScript(state=>{const key='sw_life_sim_save_slots_v2';if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify({slot_1:{slotId:'slot_1',updatedAt:new Date().toISOString(),state}}));},life);
    await page.goto('http://127.0.0.1:4183/');
    await tap('title-continue-btn');
    const pick=byId('year-picker');
    await pick.waitFor();
    const option=pick.locator('option[value^="story/director-constitutional-0-"]');
    await option.waitFor({state:'attached'});
    const id=(await option.getAttribute('value')).slice(6);
    await pick.selectOption('story/'+id);
    const card=byId('story-'+id);
    await card.waitFor();
    assert.match(await card.innerText(),/Public petition record/);
    assert.match(await card.innerText(),/Coruscant/);
    await byId('moment-art').evaluate(image=>image.decode());
    assert.match(await byId('moment-art').getAttribute('src'),/coruscant/i);
    for(const width of [320,390,1280]){
      await page.setViewportSize({width,height:844});
      assert.ok(await card.evaluate(el=>el.scrollWidth<=el.clientWidth+1&&[...el.querySelectorAll('button')].every(b=>b.getBoundingClientRect().height>=44||b.getAttribute('aria-label')==='Enlarge scene')));
      await card.scrollIntoViewIfNeeded();
      await captureEvidence(page, {path:artifactDir+'/galaxy-of-stories-'+width+'.png'});
    }
    await page.setViewportSize({width:390,height:844});
    await tap('answer-'+id+'-independent');
    await byId('story-result').waitFor();
    await page.waitForFunction(()=>JSON.parse(localStorage.getItem('sw_life_sim_save_slots_v2')).slot_1?.state.storyDirector?.arcs?.some(a=>a.origin?.sourceId==='ui-accord'&&a.chapters.length===1));
    const archive=byId('director-archive');
    await archive.locator('summary').tap();
    assert.match(await archive.innerText(),/The local hearing/);
    assert.match(await archive.innerText(),/1\/3 chapters/);
    assert.equal(await pick.locator('option[value="story/'+id+'"]').count(),0);
    await tap('daily-hub-open-divergence');
    const panel=byId('divergence-personal-context');
    await panel.waitFor();
    assert.match(await panel.innerText(),/Other institutions act independently/);
    const historicalArchive=byId('div-personal-archive');
    await historicalArchive.locator('summary').tap();
    assert.match(await historicalArchive.innerText(),/Constitutional accord/);
    await panel.scrollIntoViewIfNeeded();
    await captureEvidence(page, {path:artifactDir+'/galaxy-of-stories-divergence.png'});
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
    await tap('mobile-command-sheet-btn');
    await byId('command-sheet-search').fill('Galaxy of Stories');
    await byId('quick-jump-item-jump-galaxy-of-stories').waitFor();
    await tap('quick-jump-item-jump-galaxy-of-stories');
    await byId('life-story').waitFor();

    await page.close();
    console.log('9.3 verified historical exposure in My Life, correct art, responsive controls, one-use choice, archive and linked Divergence Hub');
  }
  // The pass is a live preview. Editing it never creates or overwrites a save.
  {
    page = await newTouchPage({ width: 1280, height: 850 });
    await page.goto('http://127.0.0.1:4183/');
    await byId('title-new-life-btn').waitFor();
    await captureEvidence(page, {path:artifactDir+'/starbound-title.png'});
    await tap('jump-gallery');
    await captureEvidence(page, {path:artifactDir+'/starlanes-gallery.png'});
    const personalShipArt = JSON.parse(await readFile('src/data/ship_visual_catalog.json','utf8'));
    const fleetShipArt = JSON.parse(await readFile('src/data/fleet_ship_visual_catalog.json','utf8'));
    // Cinematic art is the personal catalog; technical art includes the fleet collection.
    for (const [collection, total] of [['eras', 15], ['planets', 37], ['ship-renders', personalShipArt.length], ['ships', personalShipArt.length + fleetShipArt.length], ['stories', 9], ['arcade', 29], ['activities', 34], ['factions', 19], ['stations', 18], ['moments', 17]]) {
      await tap('gallery-' + collection);
      assert.equal(await byId('lightbox-counter').innerText(), '1 / ' + total);
      await byId('lightbox-artwork-surface').locator('img').waitFor();
      await page.waitForFunction(()=>{ const img=document.querySelector('[data-testid=lightbox-artwork-surface] img'); return img?.complete && img.naturalWidth>0; });
      await tap('lightbox-next-btn');
      assert.equal(await byId('lightbox-counter').innerText(), '2 / ' + total);
      await tap('lightbox-zoom-btn');
      assert.equal(await byId('lightbox-zoom-btn').getAttribute('aria-pressed'), 'true');
      await tap('lightbox-close-btn');
    }
    await tap('title-new-life-btn');
    const index = page.getByLabel('Jump to era');
    await index.selectOption('age_of_rebellion');
    await page.locator('[data-livery="rebel_alliance"]').tap();
    await tap('creator-next-step-btn');
    await byId('character-name-input').fill('Mira Lor');
    assert.match(await byId('creator-pass').innerText(), /Mira Lor/);
    assert.equal(await byId('creator-pass').locator('.sb-pass-art > img').getAttribute('src'),
      './art/factions/rebel_alliance.webp');
    await captureEvidence(page, {path:artifactDir+'/starbound-creator.png'});
    await page.setViewportSize({width:320,height:800});
    assert.ok(await byId('creator-pass').isHidden());
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth <= innerWidth));
    await page.close();
  }
  // Holocommand uses a persistent five-way dock and a separate year control. A
  // destination switch must not spend credits or age the character.
  {
    const life = JSON.parse(await readFile('scripts/fixtures/fleet.json','utf8'));
    life.age = 24;
    page = await newTouchPage({width:320,height:844});
    await page.addInitScript(state => {
      const key = 'sw_life_sim_save_slots_v2';
      if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify({
        slot_1: {slotId:'slot_1', updatedAt:new Date().toISOString(), state},
      }));
    },life);
    await page.goto('http://127.0.0.1:4183/');
    await byId('title-continue-btn').waitFor();
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth <= innerWidth));
    await captureEvidence(page, {path:artifactDir+'/holocommand-launch-phone.png'});
    await tap('title-continue-btn');
    const tabs = ['self','path','galaxy','assets','chronicle'];
    const names = ['My Life','Career','Galaxy','Assets','Chronicle'];
    for (const width of [320,390,1280]) {
      await page.setViewportSize({width,height:844});
      const prefix = width < 1024 ? 'mobile' : 'desktop';
      if (prefix === 'mobile') {
        const dock = byId('mobile-bottom-dock');
        // Resume now waits for complete era hydration before entering gameplay.
        // Await the actual navigation UI, then retain the exact five-tab assertion.
        await dock.getByTestId('mobile-tab-self').waitFor({state:'visible'});
        assert.equal(await dock.locator('.ri-dock button').count(),5);
        assert.ok(await dock.evaluate(el=>{const r=el.getBoundingClientRect();return r.top>=0 && r.bottom<=innerHeight+1 && [...el.querySelectorAll('.ri-dock button,.hc-turn-dock button')].every(b=>{const box=b.getBoundingClientRect();return box.top>=0 && box.bottom<=innerHeight+1;});}), 'Dock stays entirely within viewport');
        assert.ok(await dock.locator('.hc-turn-dock').getByTestId('mobile-ageup-btn').isVisible());
        assert.ok(await dock.locator('.hc-turn-dock').innerText().then(text=>text.includes('Age 24')));
        assert.ok(await dock.locator('.hc-turn-dock button').evaluate(el=>el.getBoundingClientRect().height >= 48));
      }
      for (const [index,id] of tabs.entries()) {
        await tap(prefix+'-tab-'+id);
        await byId('current-section').getByRole('heading',{name:names[index],exact:true}).waitFor();
        assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
        assert.ok(await byId(prefix+'-tab-'+id).evaluate(el=>el.getBoundingClientRect().height>=44));
      }
      await tap(prefix+'-tab-self');
      await captureEvidence(page, {path:artifactDir+'/holocommand-life-'+width+'.png'});
    }
    await tap('desktop-tab-assets');
    const gear = byId('life-subtab-gear');
    if (!await gear.isVisible() && await byId('life-subtab-collapse-toggle').isVisible()) await tap('life-subtab-collapse-toggle');
    await gear.tap();
    const yard = byId('starships-panel');
    await yard.waitFor();
    if(await yard.getAttribute('data-collapsed')==='true') await yard.locator('button').first().tap();
    const firstShip = yard.getByTestId('starship-blueprint-inspect-btn').first();
    await firstShip.waitFor();
    const modelId=await firstShip.locator('[data-ship-model]').getAttribute('data-ship-model');
    assert.match(await firstShip.locator('img').getAttribute('src'), /art\/ship-renders\//);
    await firstShip.tap();
    await byId('ship-technical-view').waitFor();
    await tap('ship-technical-view');
    const artwork=byId('lightbox-artwork-surface');
    assert.equal(await artwork.locator('[data-ship-model]').getAttribute('data-ship-model'),modelId);
    assert.match(await artwork.locator('img').getAttribute('src'), /art\/ships\/.*\.svg$/);
    await tap('ship-cinematic-view');
    assert.match(await artwork.locator('img').getAttribute('src'), /art\/ship-renders\//);
    await captureEvidence(page, {path:artifactDir+'/ship-cinematic-inspection.png'});
    await tap('lightbox-close-btn');
    const state = await page.evaluate(()=>JSON.parse(localStorage.getItem('sw_life_sim_save_slots_v2')).slot_1.state);
    assert.equal(state.age,life.age);
    assert.equal(state.credits,life.credits);
    await page.close();
    console.log('Holocommand: 5 destinations, separate year control, 3 widths, no age or credit change.');
  }
  // Age labels and direct UI actions share the engine boundaries. Seed clean
  // disposable lives instead of aging the player's save or skipping modal decisions.
  {
    const base=JSON.parse(await readFile('scripts/fixtures/fleet.json','utf8'));
    for (const age of [0,6,10,16,17,18]) {
      const life={...base,age,currentJobId:null,prison:null,alive:true,activeInjury:null,
        pendingEventId:null,pendingTransitionId:null,pendingPromotionOffer:null,pendingCareerMilestoneId:null,
        pendingProceduralEvent:null,sandboxRules:undefined,actionsRemaining:3,lifeLine:{manual:true}};
      if (age===17) {
        life.pendingEventId='lucky_break_sabacc_stale';
        life.pendingProceduralEvent={id:life.pendingEventId,title:'Old Sabacc invitation',category:'personal',
          min_age:16,max_age:150,weight:1,prompt:'This invitation is not valid at age 17.',
          choices:[{id:'play',label:'Play',effects:{credits:999999}}]};
      }
      page=await newTouchPage({width:390,height:844});
      await page.addInitScript(state=>{
        const key='sw_life_sim_save_slots_v2';
        if(!localStorage.getItem(key)) localStorage.setItem(key,JSON.stringify({
          slot_1:{slotId:'slot_1',updatedAt:new Date().toISOString(),state},
        }));
      },life);
      await page.goto('http://127.0.0.1:4183/');
      await tap('title-continue-btn');
      await byId('quick-act-work').waitFor();
      const work=byId('quick-act-work'), social=byId('quick-act-social'), hustle=byId('quick-act-hustle');
      assert.equal(await work.isDisabled(),age<6,'Study gate at age '+age);
      assert.equal(await social.isDisabled(),age<6,'Social gate at age '+age);
      assert.equal(await hustle.isDisabled(),age<10,'Youth hustle gate at age '+age);
      assert.match(await work.innerText(),age<16 ? /Study Hard/ : /Freelance Gig/);
      assert.match(await hustle.innerText(),age<18 ? /Pull Prank/ : /Side Hustle/);
      if(age===17) {
        await page.waitForFunction(()=>!JSON.parse(localStorage.getItem('sw_life_sim_save_slots_v2')).slot_1.state.pendingEventId);
        const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem('sw_life_sim_save_slots_v2')).slot_1.state);
        assert.equal(saved.credits,life.credits,'Invalid event never grants its reward');
      }
      await page.close();
    }
    console.log('Life Stages: verified quick-action UI at ages 0, 6, 10, 16, 17 and 18.');
  }
  // The My Life timeline works with no credits, AP or automatic spending.
  {
    const life = JSON.parse(await readFile('scripts/fixtures/fleet.json','utf8'));
    life.lifeLine = { manual: true };
    life.age = 17;
    life.actionsRemaining = life.credits = 0;
    life.stats.health = 50;
    life.relationships = ['Ari','Vale'].map((name,i) => ({
      id:'pal' + i, role:'Friend', name, species:'Human', age:17, affinity:42, alive:true,
    }));
    page = await newTouchPage();
    await page.addInitScript(state => {
      const key = 'sw_life_sim_save_slots_v2';
      if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify({
        slot_1: { slotId:'slot_1', updatedAt:new Date().toISOString(), state },
      }));
    },life);
    await page.goto('http://127.0.0.1:4183/');
    await tap('title-continue-btn');
    await byId('everyday').waitFor();
    await tap('mobile-tab-path');
    await byId('everyday').waitFor({state:'detached'});
    const ribbon = byId('mobile-vitals-ribbon').getByRole('button').first();
    if (await ribbon.getAttribute('aria-expanded') === 'false') await ribbon.tap();
    await tap('ap-free-choices');
    await byId('everyday').waitFor();
    await byId('today-contact').selectOption('pal1');
    assert.equal(await byId('story-auto').getAttribute('aria-checked'),'false');
    const picker = byId('year-picker');
    const original = await picker.inputValue();
    await byId('year-agenda-summary').waitFor();
    const momentsCount=await picker.locator('option').count();
    assert.ok(momentsCount>1);
    const agenda=byId('year-agenda-list');
    await tap('browse-year-moments');
    assert.equal(await agenda.locator('button').count(),momentsCount);
    if(original==='story/world') assert.equal(await byId('moment-art').getAttribute('src'),'./art/coruscant.webp');
    const lastMoment=await picker.locator('option').last().getAttribute('value');
    await agenda.locator('button').last().tap();
    assert.equal(await picker.inputValue(),lastMoment);
    await picker.selectOption(original);
    await tap('story-next');
    assert.notEqual(await picker.inputValue(),original);
    await picker.selectOption(original);
    assert.equal(await picker.inputValue(),original);
    const card = byId('everyday');
    for (const width of [320,390,1280]) {
      await page.setViewportSize({width,height:844});
      await card.evaluate(el => el.scrollIntoView({block:'center',behavior:'instant'}));
      assert.ok(await card.evaluate(el => el.scrollWidth <= el.clientWidth + 1 &&
        [...el.querySelectorAll('button,select')].every(b => b.getBoundingClientRect().height >= 44)));
      await captureEvidence(page, {path:artifactDir+'/everyday-' + width + '.png'});
    }
    await page.setViewportSize({width:320,height:844});
    await tap('open-system-menu-btn');
    const graphics=byId('menu-section-graphics');
    await graphics.waitFor();
    if(await graphics.getAttribute('data-collapsed')==='true')await graphics.locator('button').first().tap();
    await tap('performance-preset-battery');
    await tap('toggle-large-text');
    await page.waitForFunction(()=>document.documentElement.dataset.vfxQuality==='performance'&&document.documentElement.dataset.largeText==='true'&&document.documentElement.dataset.holomapQuality==='low');
    await tap('menu-resume');
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
    await byId('year-agenda-summary').scrollIntoViewIfNeeded();
    await captureEvidence(page, {path:artifactDir+'/definitive-reading-320.png'});
    await tap('open-system-menu-btn');
    if(await graphics.getAttribute('data-collapsed')==='true')await graphics.locator('button').first().tap();
    await tap('performance-preset-cinematic');
    await tap('toggle-large-text');
    await tap('menu-resume');
    await page.setViewportSize({width:390,height:844});
    await tap('today-deep_talk');
    assert.match(await byId('today-result').innerText(),/Vale/);
    await tap('today-club');
    await tap('today-rest');
    await tap('today-keepsake');
    await page.waitForFunction(() => {
      const s = JSON.parse(localStorage.getItem('sw_life_sim_save_slots_v2')).slot_1.state;
      return s.stats.health === 58 && !s.actionsRemaining && !s.credits &&
        s.relationships.find(r => r.id === 'pal1')?.affinity === 59;
    });
    await page.reload();
    await tap('title-continue-btn');
    await byId('today-contact').selectOption('pal1');
    assert.ok(await byId('today-deep_talk').isDisabled());
    for (const action of ['rest','club','keepsake']) assert.equal(await byId('today-' + action).count(),0);
    await byId('today-contact').selectOption('pal0');
    assert.ok(await byId('today-deep_talk').isEnabled());
    // Replay the saved gift at its due birthday, isolating the UI from random events.
    const next = await page.evaluate(() => JSON.parse(localStorage.getItem('sw_life_sim_save_slots_v2')).slot_1.state);
    assert.deepEqual(next.turningPoints.stories.map(t => t.source),['gift','club']);
    await page.close();
    next.age++;
    next.currentYear++;
    page = await newTouchPage();
    await page.addInitScript(state => {
      const key = 'sw_life_sim_save_slots_v2';
      if (!localStorage.getItem(key)) localStorage.setItem(key,JSON.stringify({
        slot_1:{slotId:'slot_1', updatedAt:new Date().toISOString(),state},
      }));
    },next);
    await page.goto('http://127.0.0.1:4183/');
    await byId('mobile-release-notes-btn').tap();
    assert.ok((await byId('release-briefing-modal').innerText()).includes(JSON.parse(await readFile('src/data/release_notes.json','utf8')).codename));
    await byId('release-roadmap').locator('summary').tap();
    assert.ok((await byId('release-roadmap').innerText()).includes(JSON.parse(await readFile('src/data/release_notes.json','utf8')).roadmap[0].title));
    assert.doesNotMatch(await byId('release-roadmap').innerText(),/8\.9\s*·\s*Living Galaxy/);
    const authoredRelease=JSON.parse(await readFile('src/data/release_notes.json','utf8'));
    assert.equal(await byId('release-highlight').count(),Math.min(24,authoredRelease.highlights.length));
    if(authoredRelease.highlights.length>24){
      await byId('release-show-older').tap();
      assert.equal(await byId('release-highlight').count(),authoredRelease.highlights.length);
    }
    await byId('release-filter-life').tap();
    const lifeHighlights=authoredRelease.highlights.filter(h=>h.category==='life');
    assert.equal(await byId('release-highlight').count(),Math.min(24,lifeHighlights.length));

    await tap('release-briefing-close-btn');
    await tap('title-continue-btn');
    await byId('turning-points').locator('summary').tap();
    await tap('read-turn-gift-first');
    assert.match(await byId('turn-origin').innerText(),/Vale/);
    for (const width of [320,390,1280]) {
      await page.setViewportSize({width,height:844});
      const turn = byId('story-turn-gift-first');
      await turn.evaluate(el => el.scrollIntoView({block:'center',behavior:'instant'}));
      assert.ok(await turn.evaluate(el => el.scrollWidth <= el.clientWidth+1 &&
        [...el.querySelectorAll('button')].every(b => b.getBoundingClientRect().height >= 44)));
      await captureEvidence(page, {path:artifactDir+'/turning-point-'+width+'.png'});
    }
    await page.setViewportSize({width:390,height:844});
    await tap('answer-turn-gift-first-share');
    assert.match(await byId('story-result').innerText(),/porch lights/);
    await page.waitForFunction(() => JSON.parse(localStorage.getItem('sw_life_sim_save_slots_v2'))
      .slot_1.state.turningPoints.stories[0].first?.route === 'share');
    await page.reload();
    await tap('title-continue-btn');
    await byId('turning-points').locator('summary').tap();
    assert.match(await byId('thread-gift').innerText(),/Returns at age 24/i);
    assert.equal(await byId('answer-turn-gift-first-share').count(),0);
    console.log('8.8 roadmap, named gift, free decision and later callback survived reload.');
    await page.close();
    console.log('8.3 Everyday choices fit three widths and persist across reload at zero AP and credits.');
  }
  // 8.2 — a saved argument with no AP. Reply, leave the receipt and restore the same life.
  {
    const pilot = JSON.parse(await readFile('scripts/fixtures/fleet.json','utf8'));
    page = await newTouchPage({ timeout: 12000 });
    await page.addInitScript(state => {
      const key = 'sw_life_sim_save_slots_v2';
      state.actionsRemaining = 0;
      state.relationships.push({
        id: 'home', role: 'Parent', name: 'Tara Voss', species: 'Human', age: 54, affinity: 42,
        sharedLife: { owner: state.id, moments: [], mail: { argue: { age: 25, due: 26 } } },
      });
      if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify({
        slot_1: { slotId: 'slot_1', updatedAt: new Date().toISOString(), state },
      }));
    },pilot);
    await page.goto('http://127.0.0.1:4183/');
    await tap('title-continue-btn');
    const mail = byId('personal-mail');
    await byId('reply-argue-0').waitFor();
    assert.match(await mail.innerText(), /Tara Voss/);
    for (const width of [320,390,1280]) {
      await page.setViewportSize({width,height:844});
      await mail.evaluate(el => el.scrollIntoView({block:'center',behavior:'instant'}));
      assert.ok(await mail.evaluate(el => el.scrollWidth <= el.clientWidth + 1 &&
        [...el.querySelectorAll('button')].every(b => b.getBoundingClientRect().height >= 44)));
      await captureEvidence(page, {path:artifactDir+'/personal-mail-' + width + '.png'});
    }
    await page.setViewportSize({width:390,height:844});
    await tap('reply-argue-0');
    await mail.getByRole('button',{ name:'Done' }).tap();
    await mail.waitFor({state:'detached'});
    await page.waitForFunction(() => JSON.parse(localStorage.getItem('sw_life_sim_save_slots_v2'))
      .slot_1.state.relationships.find(r => r.id === 'home').sharedLife.mail.argue.answered === 26);
    await page.reload();
    await tap('title-continue-btn');
    await assertToolsClosed();
    assert.equal(await mail.count(), 0);
    await page.close();
    console.log('8.2 Personal mail works at three widths. Free reply persisted after closing and reloading.');
  }
  // An 8.0 workplace record with no contact ID. Respond on My Life, then spend the reference in Career.
  {
    // Preserve the old letter's intentionally absent actor/source. The current
    // job and team, however, must be real and documented for a new case/raise.
    const pilot=JSON.parse(execFileSync(process.execPath,['--import','tsx','--input-type=module','-e',`
      import assert from 'node:assert/strict';
      import {readFileSync} from 'node:fs';
      import {buildCatalogForEra} from './src/engine/testCatalog.ts';
      import {applyForJob} from './src/engine/engine.ts';
      import {actualCareerStation,localCareerContacts} from './src/engine/careerNetwork.ts';
      import {meetWorkplaceTeam} from './src/engine/workplace/team.ts';
      const original=JSON.parse(readFileSync('scripts/fixtures/fleet.json','utf8'));
      const catalog=buildCatalogForEra(original.eraId);
      const hired=applyForJob({...original,age:original.age-1,currentYear:original.currentYear-1},'gcw_reb_cell_courier',catalog);
      assert.ok(hired.success,hired.message);
      const elapsed={...hired.state,age:original.age,currentYear:original.currentYear};
      const met=meetWorkplaceTeam(elapsed,catalog);
      assert.ok(met.success,met.message);
      const station=actualCareerStation(met.state,catalog);
      assert.ok(station);assert.equal(station.startedYear,original.currentYear-1);
      assert.equal(station.employer.planetId,original.currentPlanetId);
      assert.equal(localCareerContacts(met.state,catalog).length,3);
      console.log(JSON.stringify(met.state));
    `],{encoding:'utf8',maxBuffer:12*1024*1024}));
    page = await newTouchPage({ timeout: 12000 });
    await page.addInitScript(state=>{
      Math.random=()=>.96;
      const key='sw_life_sim_save_slots_v2';
      state.yearsInCurrentJob=1;
      state.promotionMerit=12;
      state.workplace={
        salaryBonusPct:0,reviewsPassed:0,completedArcIds:['credit_theft'],reputationStyle:'Cutthroat',
        memories:[{id:'credit_theft',year:-1,age:25,title:'Stolen Operational Brief',
          jobTitle:'Dispatch Courier',outcome:'The board corrected the file.',reputationTag:'Principled'}],
      };
      if(!localStorage.getItem(key)) localStorage.setItem(key,JSON.stringify({
        slot_1:{slotId:'slot_1',updatedAt:new Date().toISOString(),state}
      }));
    },pilot);
    await page.goto('http://127.0.0.1:4183/');
    await tap('title-continue-btn');
    assert.equal(await byId('datapad-shell').getAttribute('data-station'), 'courier');
    await tap('mobile-command-sheet-btn');
    await byId('finder-station').waitFor();
    assert.match(await byId('finder-station').innerText(), /dispatch relay/i);
    await byId('finder-Work').locator('img').evaluate(image => image.decode());
    assert.match(await byId('finder-Work').locator('img').getAttribute('src'), /stations\/courier\.webp$/);
    await captureEvidence(page, {path:artifactDir+'/starbound-finder.png'});
    await tap('finder-close');
    const surface = await byId('life-scene').locator('.ri-backdrop').getAttribute('src');
    await tap('scene-duty');
    assert.equal(await byId('scene-duty').getAttribute('aria-pressed'), 'true');
    assert.notEqual(await byId('life-scene').locator('.ri-backdrop').getAttribute('src'), surface);
    await byId('life-scene').locator('.ri-backdrop').evaluate(image => image.decode());
    await captureEvidence(page, {path:artifactDir+'/starbound-duty.png'});
    await tap('scene-surface');
    await tap('read-year');
    assert.equal(await page.evaluate(() => document.activeElement.id), 'current-year');
    // This legacy save opens on pending work mail. Inspect a story, then return to that mail.
    const moments = byId('year-picker');
    assert.equal(await moments.inputValue(), 'work');
    await moments.selectOption('story/workshop');
    await byId('moment-art').evaluate(image => image.decode());
    assert.equal(await byId('moment-art').getAttribute('src'), './art/moments/learning.webp');
    await captureEvidence(page, {path:artifactDir+'/starlanes-workshop.png'});
    await tap('inspect-moment');
    await byId('image-lightbox-modal').waitFor();
    await tap('lightbox-close-btn');
    await moments.selectOption('work');
    await tap('open-system-menu-btn');
    await tap('menu-jump-graphics');
    assert.equal(await byId('menu-section-graphics').getAttribute('data-collapsed'), 'false');
    await captureEvidence(page, {path:artifactDir+'/starlanes-settings.png'});
    await tap('menu-resume');
    await byId('pause-modal').waitFor({state:'hidden'});
    await tap('deck-toggle');
    assert.equal(await byId('deck-toggle').getAttribute('aria-expanded'), 'true');
    assert.ok(await byId('flight-deck').locator('nav button:visible').count() > 0);
    await tap('deck-toggle');
    const mail=byId('work-mail');
    await byId('wm-crew').waitFor();
    assert.match(await byId('wm-history').innerText(),/Stolen Operational Brief/);
    assert.match(await byId('wm-name').innerText(),/Principled/);
    for(const width of [320,390,1280]){
      await page.setViewportSize({width,height:844});
      await byId('flight-deck').evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
      assert.ok(await byId('flight-deck').evaluate(el => el.scrollWidth <= el.clientWidth + 1));
      await captureEvidence(page, {path:artifactDir+'/flight-deck-'+width+'.png'});
      await mail.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
      assert.ok(await mail.evaluate(el=>el.scrollWidth<=el.clientWidth+1 &&
        [...el.querySelectorAll('button')].every(b=>b.getBoundingClientRect().height>=44)));
      await captureEvidence(page, {path:artifactDir+'/work-mail-'+width+'.png'});
    }
    await page.setViewportSize({width:390,height:844});
    await tap('wm-next');
    assert.equal(await byId('wm-toggle').getAttribute('aria-expanded'),'true');
    await byId('wm-bold').waitFor();
    await tap('wm-next');
    const readWorkState=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('sw_life_sim_save_slots_v2')).slot_1.state);
    const beforeReply=await readWorkState();
    await tap('wm-crew');
    assert.match(await byId('wm-result').innerText(),/Raise reference/);
    await tap('wm-done');
    await page.waitForFunction(()=>JSON.parse(localStorage.getItem('sw_life_sim_save_slots_v2')).slot_1.state.workplace.memories[0]?.reply?.action==='crew');
    const afterReply=await readWorkState();
    assert.equal(afterReply.credits,beforeReply.credits);
    assert.equal(afterReply.actionsRemaining,beforeReply.actionsRemaining-1);
    assert.equal(afterReply.promotionMerit,beforeReply.promotionMerit);
    await tap('wm-collaborate');
    await page.waitForFunction(()=>{
      const wp=JSON.parse(localStorage.getItem('sw_life_sim_save_slots_v2')).slot_1.state.workplace;
      return wp.memories[0]?.reply?.action==='crew' && wp.activeArc?.choice==='collaborate';
    });
    const afterCase=await readWorkState();
    assert.equal(afterCase.credits,afterReply.credits);
    assert.equal(afterCase.actionsRemaining,afterReply.actionsRemaining);
    const actor=afterCase.relationships.find(r=>r.id===afterCase.workplace.activeArc.counterpartId);
    assert.ok(actor?.alive&&actor.currentPlanetId===afterCase.currentPlanetId);
    assert.equal(actor.workplaceEmployer,afterCase.careerNetwork.active.id);
    assert.equal(afterCase.workplace.activeArc.appointment.jobId,afterCase.currentJobId);
    await page.reload();
    await tap('title-continue-btn');
    await tap('mobile-tab-path');
    await tap('path-subtab-duty');
    assert.match(await byId('raise-forecast').innerText(),/1 reference/);
    const beforeRaise=await readWorkState();
    await tap('workplace-negotiate-raise');
    await page.waitForFunction(()=>JSON.parse(localStorage.getItem('sw_life_sim_save_slots_v2')).slot_1.state.workplace.memories[0].reply.used);
    assert.ok(await byId('workplace-negotiate-raise').isDisabled());
    const afterRaise=await readWorkState();
    assert.equal(afterRaise.actionsRemaining,beforeRaise.actionsRemaining-1);
    assert.equal(afterRaise.credits,beforeRaise.credits); // fixed .96 roll declines the raise
    assert.equal(afterRaise.promotionMerit,beforeRaise.promotionMerit);
    await byId('workplace-memories').locator('summary').tap();
    assert.match(await byId('record-credit_theft').innerText(),/cadet/);
    await page.close();
    console.log('8.1 Work mail restored an old record, honored the original style, saved an inline decision and used one reference.');
  }
  // Build with a friend from an old save. Let the normal +1 Yr work the first shift.
  {
    const pilot=JSON.parse(await readFile('scripts/fixtures/fleet.json','utf8'));
    page = await newTouchPage({ timeout: 12000 });
    await page.addInitScript(state=>{
      Math.random=()=>.82;
      const key='sw_life_sim_save_slots_v2';
      state.stats.health=90;
      state.relationships.push({id:'cofounder',name:'Sol Neri',species:'Human',role:'Friend',affinity:76,age:26,alive:true});
      state.lifeLine={legacyPass:{kind:'freight',route:'local',name:'Tala',partner:'Jo',place:'Taris'}};
      if(!localStorage.getItem(key)) localStorage.setItem(key,JSON.stringify({
        slot_1:{slotId:'slot_1',updatedAt:new Date().toISOString(),state}
      }));
    },pilot);
    await page.goto('http://127.0.0.1:4183/');
    await tap('title-continue-btn');
    await tap('ground-redeem');
    await byId('ground-pass').waitFor({state:'detached'});
    assert.match(await byId('quick-life-feedback').innerText(),/800 cr/);
    await tap('ties-toggle');
    await byId('ties-person').selectOption('cofounder');
    await tap('ground-plans');
    await tap('plan-school');
    await tap('ground-cancel');
    await tap('ground-plans');
    await tap('plan-freight');
    assert.match(await byId('story-plan').innerText(),/Chart the empty cargo runs/);
    await tap('mobile-ageup-btn');
    await byId('story-memory').waitFor();
    assert.match(await byId('story-memory').innerText(),/six empty holds/);
    await page.waitForFunction(()=>JSON.parse(localStorage.getItem('sw_life_sim_save_slots_v2')).slot_1.state.lifeLine.project?.first===26);
    await page.reload();
    await tap('title-continue-btn');
    const project=byId('common-ground');
    await byId('ground-mobile').waitFor();
    assert.match(await project.innerText(),/Sol Neri/);
    assert.equal(await byId('ground-pass').count(),0);
    for(const width of [320,390,1280]) {
      await page.setViewportSize({width,height:844});
      await project.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
      assert.ok(await project.evaluate(el=>el.scrollWidth<=el.clientWidth+1 &&
        [...el.querySelectorAll('button')].every(b=>b.getBoundingClientRect().height>=44)));
      await captureEvidence(page, {path:artifactDir+'/common-ground-'+width+'.png'});
    }
    await page.setViewportSize({width:390,height:844});
    await tap('ground-mobile');
    await tap('ground-shift');
    await tap('ground-visit');
    assert.match(await byId('quick-life-feedback').innerText(),/400 cr/);
    assert.ok(await byId('ground-visit').isDisabled());
    await page.waitForFunction(()=>JSON.parse(localStorage.getItem('sw_life_sim_save_slots_v2')).slot_1.state.lifeLine.project?.visits===1);
    await page.reload();
    await tap('title-continue-btn');
    await byId('ground-visit').waitFor();
    assert.ok(await byId('ground-visit').isDisabled());
    assert.match(await project.innerText(),/2 left/);
    await page.close();
    console.log('7.8 Common Ground verified a family pass, changed plans, automatic shift, player route, opening day and one saved dividend.');
  }
  // A saved crew at three stages. These are real UI actions in a private profile.
  {
    const pilot = JSON.parse(await readFile('scripts/fixtures/fleet.json','utf8'));
    page = await newTouchPage({ width: 320, timeout: 9000 });
    await page.addInitScript(state => {
      Math.random = () => .82;
      const key = 'sw_life_sim_save_slots_v2';
      const person = {age:26,species:'Human',alive:true,affinity:72};
      state.relationships.push(
        {...person,id:'shift',name:'Sol Rian',role:'Coworker',closeTie:{owner:state.id,kind:'work',started:25}},
        {...person,id:'rival',name:'Vela Tan',role:'Rival',affinity:28,
          closeTie:{owner:state.id,kind:'rival',started:24,decided:25,path:'give'}},
        {...person,id:'friend__1',name:'Ina Sol',role:'Friend'}
      );
      if (!localStorage.getItem(key)) localStorage.setItem(key,JSON.stringify({
        slot_1:{slotId:'slot_1',updatedAt:new Date().toISOString(),state}
      }));
    },pilot);
    await page.goto('http://127.0.0.1:4183/');
    await tap('title-continue-btn');
    const ties = byId('close-ties');
    const person = byId('ties-person');
    await byId('ties-return').waitFor();
    await tap('ties-collect');
    await byId('ties-finished').waitFor();
    assert.match(await ties.innerText(),/Friend/i);
    await person.selectOption('shift');
    await byId('ties-choose').waitFor();
    for (const width of [320,390,1280]) {
      await page.setViewportSize({width,height:844});
      await ties.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
      assert.ok(await ties.evaluate(el => el.scrollWidth <= el.clientWidth + 1));
      assert.ok(await byId('quick-life-strip').locator(':scope > .ct-actions > button > span:last-child > span').evaluateAll(labels =>
        labels.length === 8 && labels.every(el => el.scrollWidth <= el.clientWidth + 1 && el.scrollHeight <= el.clientHeight + 1)), 'Quick actions clipped at '+width);
      await captureEvidence(page, {path:artifactDir+'/close-ties-'+width+'.png'});
    }
    await page.setViewportSize({width:390,height:844});
    await tap('ties-give');
    await byId('ties-waiting').waitFor();
    await person.selectOption('friend__1');
    await tap('ties-visit');
    await byId('ties-waiting').waitFor();
    await page.waitForFunction(()=>JSON.parse(localStorage.getItem('sw_life_sim_save_slots_v2')).slot_1.state.relationships
      .some(r=>r.id==='friend__1' && r.closeTie && r.role==='Friend'));
    await page.reload();
    await tap('title-continue-btn');
    await tap('ties-toggle');
    await person.selectOption('rival');
    await byId('ties-finished').waitFor();
    assert.equal(await byId('ties-collect').count(),0);
    await person.selectOption('shift');
    assert.match(await byId('ties-waiting').innerText(),/retrieving it/i);
    await person.selectOption('friend__1');
    await tap('ties-court');
    await page.waitForFunction(()=>JSON.parse(localStorage.getItem('sw_life_sim_save_slots_v2')).slot_1.state.relationships
      .some(r=>r.id==='friend__1' && r.role==='Partner'));
    await page.close();
    console.log('7.7 Close Ties verified a rivalry, two visits, explicit courtship and saved decisions across three widths.');
  }
  // An old family save can reach Succession Preview without creating a new child.
  const elder = JSON.parse(await readFile('scripts/fixtures/family.json','utf8'));
  page = await newTouchPage({ width: 320, timeout: 12000 });
  await page.addInitScript(state => {
    Math.random = () => .82;
    const key = 'sw_life_sim_save_slots_v2';
    if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify({
      slot_1: {slotId:'slot_1', updatedAt:new Date().toISOString(), state}
    }));
  }, elder);
  await page.goto('http://127.0.0.1:4183/');
  {
    // Isolate practice from career saves and avoid a fixed RNG in randomized puzzles.
    const familyPage = page;
    page = await newTouchPage({ width: 320, height: 800, timeout: 7000 });
    await page.addInitScript(state => {
      const key = 'sw_life_sim_save_slots_v2';
      if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify({
        slot_1: {slotId:'slot_1', updatedAt:new Date().toISOString(), state}
      }));
    }, elder);
    const save = () => page.evaluate(() => localStorage.getItem('sw_life_sim_save_slots_v2'));
    await page.goto('http://127.0.0.1:4183/');
    await byId('open-arcade').waitFor();
    const before = await save();
    assert.ok(before);
    await tap('open-arcade');
    const cards = page.locator('.gc-cards button');
    await cards.first().waitFor();
    const ids = await cards.evaluateAll(nodes => nodes.map(node => node.dataset.testid));
    assert.equal(new Set(ids).size, 29);
    const artPaths=await cards.locator('img.gc-card-art').evaluateAll(nodes=>nodes.map(img=>img.getAttribute('src')));
    assert.equal(new Set(artPaths).size,29);
    assert.ok(artPaths.every(src=>src?.startsWith('./art/arcade/')));
    for(const src of artPaths) assert.ok((await page.request.get(new URL(src,page.url()).href)).ok());
    await captureEvidence(page, {path:artifactDir+'/arcade-320.png'});
    for (const id of ids) {
      await tap(id);
      await byId('arena').getByRole('meter').first().waitFor();
      assert.equal(await byId('arena').getAttribute('data-game'),id.slice(5));
      assert.equal(await byId('arena').locator('.gc-arena-art').getAttribute('src'),'./art/arcade/'+id.slice(5)+'.webp');
      if(id==='play-sabacc'){
        const ambient=byId('arena').locator('canvas[data-ambient-mode]').first();
        await ambient.waitFor();
        assert.equal(await ambient.getAttribute('data-ambient-mode'),'still');
        await ambient.scrollIntoViewIfNeeded();
        await page.emulateMedia({reducedMotion:'no-preference'});
        await page.waitForFunction(()=>document.querySelector('[data-testid=arena] canvas[data-ambient-mode]')?.getAttribute('data-ambient-mode')==='live');
        await page.emulateMedia({reducedMotion:'reduce'});
        await page.waitForFunction(()=>document.querySelector('[data-testid=arena] canvas[data-ambient-mode]')?.getAttribute('data-ambient-mode')==='still');
      }
      if (id === 'play-smuggler_run' || id === 'play-podrace_boost') {
        const canvas = byId('arena').locator('canvas').first();
        await canvas.tap({position:{x:12,y:50}});
        const lanes = byId('arena').getByRole('button', {
          name: id === 'play-smuggler_run' ? /^[1-4] · (Left|Mid L|Mid R|Right)$/i : /^(Left|Center|Right)$/i
        });
        assert.equal(await lanes.count(), id === 'play-smuggler_run' ? 4 : 3);
        assert.equal(await lanes.first().getAttribute('aria-pressed'),'true');
        await page.keyboard.press('ArrowRight');
        assert.equal(await lanes.nth(1).getAttribute('aria-pressed'),'true');
        if (id === 'play-smuggler_run') {
          await tap('smuggler-pause');
          assert.equal(await byId('smuggler-pause').getAttribute('aria-pressed'),'true');
          await page.keyboard.press('ArrowLeft');
          assert.equal(await lanes.nth(1).getAttribute('aria-pressed'),'true');
          await page.keyboard.press('p');
          assert.equal(await byId('smuggler-pause').getAttribute('aria-pressed'),'false');
        }
        await byId('arena').getByRole('button',{name:/minigame audio/i}).tap();
        assert.equal(await lanes.nth(1).getAttribute('aria-pressed'),'true');
      }
      if (id === 'play-trade_arbitrage') {
        const market = byId('trade-arbitrage-game');
        await market.getByRole('button',{name:/Buy 2 · 440 cr/i}).tap();
        assert.match(await market.innerText(),/HELD: 2/);
      }
      if (id === 'play-bacta_surgery') {
        const clinic = byId('bacta-surgery-game');
        await clinic.getByRole('button',{name:/GEL|SUT|DEF/i}).last().tap();
        assert.equal(await clinic.getByRole('meter').getAttribute('aria-valuenow'),'1');
      }
      if (['play-smuggler_run','play-podrace_boost','play-turret_defense','play-tactical_skirmish','play-cantina_pazaak'].includes(id))
        await captureEvidence(page, {path:artifactDir+'/'+id+'.png'});
      await tap('arena-exit');
      await byId('arena').waitFor({state:'detached'});
    }
    console.log('Mounted and exited all 29 arenas, tested flight taps, keyboard steering and audio.');
    await page.setViewportSize({width:390,height:840});
    await tap('play-hyperdrive_calib');
    await byId('hyperdrive-calib-game').waitFor();
    await page.keyboard.down('Space');
    await page.keyboard.down('Space');
    await page.keyboard.up('Space');
    assert.match(await byId('hyperdrive-calib-game').innerText(),/2\/4\) /);
    for (let i=0;i<3;i++) await page.keyboard.press('Space');
    await tap('retry-game');
    await byId('hyperdrive-calib-game').waitFor();
    // Leave during the result delay. A late finish must never replace the next game.
    await page.evaluate(() => {
      for(let i=0;i<4;i++) window.dispatchEvent(new KeyboardEvent('keydown',{key:' '}));
      document.querySelector('[data-testid="arena-exit"]').click();
    });
    await tap('play-quickdraw_duel');
    // Quickdraw is a best-of-three reaction game. Its deadline is shorter than
    // Playwright's rounded locator polling interval under load. Follow the real
    // rendered DRAW cue and send the same Space key event within the page, once
    // per bout, so the check measures the game rather than driver IPC latency.
    await page.evaluate(() => new Promise((resolve, reject) => {
      const deadline = performance.now() + 20000;
      const fired = new Set();
      function watch() {
        const result = document.querySelector('[data-testid="practice-result"]');
        if (result) { resolve(undefined); return; }
        const game = document.querySelector('[data-testid="quickdraw-duel-game"]');
        const marker = game?.textContent?.match(/BOUT (\d)\/3/);
        const draw = game && [...game.querySelectorAll('span')].some(el => el.textContent === 'DRAW · Fire now');
        if (marker && draw && !fired.has(marker[1])) {
          fired.add(marker[1]);
          // React installs the keyboard listener after paint. Give it a frame
          // and a short task before firing, without approaching the deadline.
          requestAnimationFrame(() => setTimeout(() => {
            window.dispatchEvent(new KeyboardEvent('keydown', {key:' ', code:'Space', bubbles:true}));
            window.dispatchEvent(new KeyboardEvent('keyup', {key:' ', code:'Space', bubbles:true}));
          }, 45));
        }
        if (performance.now() >= deadline) reject(new Error('Quickdraw never produced a practice result'));
        else requestAnimationFrame(watch);
      }
      requestAnimationFrame(watch);
    }));
    await byId('practice-result').waitFor();
    assert.match(await byId('practice-result').innerText(),/Mastery run|Success/i);
    await captureEvidence(page, {path:artifactDir+'/arcade-win.png'});
    await page.keyboard.press('Escape');
    await cards.first().waitFor();
    await page.setViewportSize({width:1280,height:840});
    await captureEvidence(page, {path:artifactDir+'/arcade-desktop.png'});
    await page.getByRole('button',{name:'Flight & tech',exact:true}).click();
    assert.equal(await cards.count(),6);
    await byId('play-smuggler_run').click();
    await page.keyboard.press('Escape');
    await byId('close-arcade').click();
    assert.equal(await save(),before);
    await page.reload();
    await byId('open-arcade').waitFor();
    assert.equal(await save(),before);
    assert.deepEqual(errors,[]);
    console.log('Practice retry, queued finish, Quickdraw feint, victory, filter and reload preserved old save.');
    await page.close();
    page = familyPage;
    await page.bringToFront();
  }
  await tap('title-continue-btn');
  await tap('mobile-tab-self');
  await tap('life-subtab-family');
  await openFamilyConsoles();
  const social = byId('family-companions-panel');
  await social.waitFor();
  if (await social.getAttribute('data-collapsed') === 'true') await social.locator('button').first().tap();
  const previewSheet = byId('age50-succession-preview-modal');
  const showWill = async () => {
    await tap('life-open-succession-preview-btn');
    await previewSheet.waitFor();
  };
  for (const width of [320, 390, 1280]) {
    await page.setViewportSize({width,height:844});
    await showWill();
    await captureEvidence(page, {path:artifactDir+'/estate-'+width+'.png'});
    await tap('succession-preview-close-btn');
    await previewSheet.waitFor({state:'detached'});
    await showWill();
    await page.keyboard.press('Escape');
    await previewSheet.waitFor({state:'detached'});
  }
  await page.setViewportSize({width:390,height:844});
  // Verify a different screen really accepts the very next touch after Done.
  await showWill();
  await tap('succession-preview-close-btn');
  await previewSheet.waitFor({state:'detached'});
  await tap('bloodlines');
  await byId('bloodlines-book').getByRole('button', {name:'Close Bloodlines'}).tap();
  await byId('bloodlines-book').waitFor({state:'detached'});
  await showWill();
  const handle = await previewSheet.locator('[data-sheet-handle]').boundingBox();
  assert.ok(handle);
  const touch = await page.context().newCDPSession(page);
  // Model a deliberate drag. An instantaneous CDP fling can consume the next tap.
  for (const dy of [0, 25, 60, 128]) {
    if (dy) await new Promise(resolve => setTimeout(resolve, 85));
    await touch.send('Input.dispatchTouchEvent', {
      type: dy ? 'touchMove' : 'touchStart',
      touchPoints:[{ x:handle.x + handle.width/2, y:handle.y + handle.height/2 + dy }]
    });
  }
  await touch.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  await previewSheet.waitFor({state:'detached'});
  await page.waitForFunction(() => getComputedStyle(document.documentElement).overflowY !== 'hidden');
  console.log('Done opened Bloodlines on the next tap. Swipe dismissed the sheet and released the page.');
  await tap('mobile-tab-path');
  await byId('path-subtab-jobs').waitFor();
  await tap('mobile-tab-self');
  await byId('life-scene').waitFor();
  await tap('lives');
  await tap('il-Inquiry');
  for (const width of [320,390,1280]) {
    await page.setViewportSize({width,height:844});
    const inquiry = byId('inquiry');
    assert.ok(await inquiry.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
    assert.ok(await byId('il-book').evaluate(el=>el.scrollWidth<=el.clientWidth+1));
    await captureEvidence(page, {path:artifactDir+'/inquiry-'+width+'.png'});
  }
  await page.setViewportSize({width:390,height:844});
  await tap('lead-voice');
  await byId('exhibit-voice').waitFor();
  assert.ok(await byId('lead-relay').isDisabled());
  await tap('il-close');
  await page.waitForFunction(() => {
    const slots = JSON.parse(localStorage.getItem('sw_life_sim_save_slots_v2') || '{}');
    return slots.slot_1?.state.dock?.inquiry?.exhibits?.length === 1;
  });
  await page.reload();
  await tap('title-continue-btn');
  await tap('mobile-tab-self');
  await byId('life-scene').waitFor();
  await tap('lives');
  await tap('il-Inquiry');
  assert.match(await byId('exhibit-voice').innerText(),/Ila Sen/);
  await tap('il-close');
  await tap('mobile-tab-path');
  await byId('path-subtab-jobs').waitFor();
  await touch.detach();
  console.log('6.2 checked repeated Done, Escape, swipe, return to play, case layout and evidence after reload');
  const seedSave = async (overrides = {}) => {
    const base = JSON.parse(await readFile('scripts/fixtures/fleet.json', 'utf8'));
    const life = {
      ...base,
      activeInjury: null,
      stats: { ...base.stats, health: 90 },
      actionsRemaining: 3,
      pendingEventId: null,
      pendingTransitionId: null,
      pendingPromotionOffer: null,
      pendingCareerMilestoneId: null,
      pendingProceduralEvent: null,
      ...overrides,
    };
    await page.addInitScript(state => {
      Math.random = () => 0.82;
      const key = 'sw_life_sim_save_slots_v2';
      if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify({
        slot_1: { slotId: 'slot_1', updatedAt: new Date().toISOString(), state },
      }));
    }, life);
    await page.goto('http://127.0.0.1:4183/');
    await tap('title-continue-btn');
  };
  // 8.10: actual young life, school decision, no adult household actions.
  await page.close();
  page=await newTouchPage();
  await seedSave({age:9,currentJobId:null,relationships:[],lifePath:undefined});
  await tap('mobile-tab-self');
  await selectOverviewLens('story');
  await byId('life-path').waitFor();
  await tap('journey-school-focus-science');
  assert.match(await byId('journey-receipt').innerText(),/Mira Pell/);
  await byId('story-saga').waitFor();
  await byId('saga-moment-saga-thread-school').locator('summary').tap();
  await tap('saga-choice-saga-thread-school-reach');
  assert.match(await byId('saga-receipt').innerText(),/Mira Pell/);
  await byId('saga-archive').locator('summary').tap();
  assert.match(await byId('saga-archive').innerText(),/Age 9/);
  await selectOverviewLens('daily');
  assert.equal(await byId('story-saga').count(), 0);
  await tap('mobile-command-sheet-btn');
  await byId('command-sheet-search').fill('Your own story');
  await tap('quick-jump-item-jump-story-saga');
  await byId('story-saga').waitFor();
  assert.equal(await byId('overview-lens-story').getAttribute('aria-selected'), 'true');
  for(const width of [320,390,1280]){
    await page.setViewportSize({width,height:844});
    assert.ok(await byId('story-saga').evaluate(el=>el.scrollWidth<=el.clientWidth+1));
  }
  await page.setViewportSize({width:390,height:844});
  console.log('9.0: school friend, permanent story record, direct search and responsive archive verified.');
  assert.equal(await byId('journey-household').count(),0);
  await tap('mobile-command-sheet-btn');
  await byId('command-sheet-search').fill('Life journey');
  await tap('quick-jump-item-jump-life-path');
  await byId('life-path').waitFor();
  for(const width of [320,390,1280]){
    await page.setViewportSize({width,height:844});
    assert.ok(await byId('life-path').evaluate(el=>el.scrollWidth<=el.clientWidth+1));
  }
  // 8.9: current-generation synthetic contact, inline response and scoped navigation.
  await page.close();
  page=await newTouchPage();
  const circleSeed=JSON.parse(await readFile('scripts/fixtures/fleet.json','utf8'));
  const circleYear=circleSeed.currentYear;
  const contact={id:'circle_test_friend',name:'Ira Solari',role:'Friend',species:'Human',speciesId:'human',age:24,alive:true,affinity:70,currentPlanetId:'taris',currentHomeworld:'Taris',
    occupation:'Droid technician',autonomousLife:{contactId:'circle_test_friend',track:'technical',careerStep:1,yearsInRole:2,income:2100,lastIncome:2100,savings:600,factionId:circleSeed.factionId,controller:circleSeed.factionId,loyalty:65,lastYear:circleYear,children:0,history:[{year:circleYear,text:'Ira earned a new posting.',kind:'career'}],
    invitation:{id:'circle-test-news',owner:circleSeed.id,year:circleYear,kind:'career',title:'Ira Solari · Career news',text:'Ira earned a new posting.'}}};
  await seedSave({currentPlanetId:'taris',relationships:[contact],currentJobId:null});
  await tap('mobile-tab-self');
  await selectOverviewLens('world');
  await byId('galaxy-alive').waitFor();
  await byId('circle-message-circle_test_friend').waitFor();
  for(const width of [320,390,1280]){
    await page.setViewportSize({width,height:844});
    const card=byId('galaxy-alive');
    assert.ok(await card.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
  }
  await page.setViewportSize({width:390,height:844});
  await tap('circle-listen-circle_test_friend');
  await byId('circle-message-circle_test_friend').waitFor({state:'detached'});
  assert.match(await byId('circle-receipt').innerText(),/Ira Solari/);
  // Every menu has a scoped directory. Use Career to find Company HQ without sub-tab hunting.
  await tap('mobile-tab-path');
  await byId('menu-directory').locator('summary').tap();
  await byId('menu-directory-search').fill('Compnay HQ');
  await tap('menu-feature-jump-board');
  await byId('business-company-hq').waitFor();
  // Global name search should directly open and focus the contact.
  await tap('mobile-command-sheet-btn');
  await byId('command-sheet-search').fill('Ira Solrai');
  await tap('quick-jump-item-person-circle_test_friend');
  await byId('galaxy-alive-people').waitFor();
  await page.waitForFunction(()=>document.getElementById('circle-person-circle_test_friend')?.open===true);
  assert.match(await page.locator('#circle-person-circle_test_friend').innerText(),/74 bond/);
  await tap('mobile-command-sheet-btn');
  await tap('finder-close');
  await page.waitForFunction(()=>document.activeElement?.getAttribute('data-testid')==='mobile-command-sheet-btn');
  console.log('8.9: current contact reply, named search, menu-scoped directory, 3 widths and finder focus passed.');
  await page.close();
  page = await newTouchPage({ timeout: 12000 });
  await seedSave();
  await tap('mobile-tab-self');
  await byId('life-scene').waitFor();
  const scene = byId('life-scene');
  for (const name of ['home', 'surface']) {
    await tap('scene-' + name);
    await page.waitForFunction(() => {
      const image = document.querySelector('.ri-backdrop');
      return image?.complete && image.naturalWidth > 0;
    });
    assert.equal(await byId('scene-' + name).getAttribute('aria-pressed'), 'true');
  }
  const labels = ['My Life', 'Career', 'Galaxy', 'Assets', 'Chronicle'];
  const tabs = ['self', 'path', 'galaxy', 'assets', 'chronicle'];
  for (const width of [320, 390, 1280]) {
    await page.setViewportSize({ width, height: 840 });
    const prefix = width < 1024 ? 'mobile' : 'desktop';
    for (const [i, id] of tabs.entries()) {
      const link = byId(prefix + '-tab-' + id);
      await link.waitFor();
      assert.ok((await link.innerText()).includes(labels[i]), id);
      assert.ok(await link.evaluate(e => e.getBoundingClientRect().height >= 44), id);
    }
    assert.ok(await scene.evaluate(e => e.scrollWidth <= e.clientWidth + 1), 'Scene width ' + width);
    await page.getByText('Loading vitals...', { exact: true }).waitFor({ state: 'hidden' });
    await page.evaluate(() => scrollTo(0, 0));
    await captureEvidence(page, { path: artifactDir+'/life-' + width + '.png' });
    console.log('Navigation and scene fit', width);
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await tap('scene-world');
  await byId('local-report').waitFor();
  assert.ok((await byId('local-report').innerText()).includes('Travel risk'));
  await byId('local-report').scrollIntoViewIfNeeded();
  await captureEvidence(page, { path: artifactDir+'/local-report.png' });
  await tap('scene-world');
  await byId('local-report').waitFor({ state: 'hidden' });
  await tap('scene-people');
  await byId('lg5-people-list').waitFor();
  await tap('scene-why');
  await byId('lg5-why-history').waitFor();
  await byId('living-galaxy-5-panel').locator('button[aria-expanded]').tap();
  await tap('priority-living-galaxy');
  await byId('lg5-active-beat').waitFor();
  const before = await byId('lg5-active-beat').locator('h3').innerText();
  console.log('Opened pending decision after collapsing History', before);
  await byId('living-galaxy-5-panel').locator('button[aria-expanded]').tap();
  await page.reload();
  await byId('resume-priority').waitFor();
  await captureEvidence(page, { path: artifactDir+'/resume.png' });
  await tap('resume-priority');
  await byId('lg5-active-beat').waitFor();
  assert.equal(await byId('lg5-active-beat').locator('h3').innerText(), before);
  await page.waitForFunction(() => {
    const el = document.querySelector('[data-testid="lg5-active-beat"]');
    return el && el.getBoundingClientRect().top < innerHeight - 60;
  });
  // The feedback DOM renders before the 10.9 asynchronous revision-checked
  // autosave commits. Await the actual selected decision, not only its UI,
  // before deliberately forcing the browser through a reload.
  const selectedLivingChoice=byId('lg5-active-beat').locator('button:enabled').first();
  const originalChoice=(await selectedLivingChoice.getAttribute('data-testid')).slice('lg5-choice-'.length);
  const durableLivingChoice=async(slot,choiceId,title)=>{
    await page.waitForFunction(({slot,choiceId,title})=>{
      const s=JSON.parse(localStorage.getItem('sw_life_sim_save_slots_v2')||'{}')[slot]?.state;
      const lg=s?.livingGalaxy5,d=lg?.decisions?.find(x=>x.title===title&&x.choiceId===choiceId&&x.year===s.currentYear);
      return !!d&&!lg.activeBeat&&lg.lastFeedback?.year===s.currentYear&&
        lg.lastFeedback.title===title+' — '+d.choiceLabel&&
        s.chronicle.some(x=>x.year===s.currentYear&&x.title===title+': '+d.choiceLabel);
    },{slot,choiceId,title});
    return page.evaluate(slot=>JSON.parse(localStorage.getItem('sw_life_sim_save_slots_v2'))[slot].state.livingGalaxy5.lastFeedback.title,slot);
  };
  await selectedLivingChoice.tap();
  await byId('lg5-last-feedback').waitFor();
  await byId('lg5-active-beat').waitFor({ state: 'detached' });
  const originalFeedback=await durableLivingChoice('slot_1',originalChoice,before);
  console.log('Restored the same decision, selected one choice and durably received feedback');
  await page.reload();
  await tap('title-continue-btn');
  await byId('life-scene').waitFor();
  await openTools();
  await byId('lg5-last-feedback').waitFor();
  assert.ok((await byId('lg5-last-feedback').innerText()).includes(originalFeedback));
  assert.equal(await byId('lg5-active-beat').count(), 0);
  // Live UI only. Replay the completed story on disk and then return to it.
  await tap('butterfly');
  await byId('bf-point-0').waitFor();
  assert.ok((await byId('bf-point-0').innerText()).includes(before));
  await tap('bf-free');
  await byId('bf-grant').selectOption('10000');
  await byId('bf-name').fill('Second chance');
  await captureEvidence(page, {path:artifactDir+'/butterfly-setup.png'});
  await tap('bf-create');
  await byId('bf-play-slot_2').waitFor();
  await tap('bf-play-slot_2');
  // Resuming a pending decision opens its panel. A second tap can close it.
  await byId('lg5-active-beat').waitFor();
  assert.equal(await byId('lg5-active-beat').locator('h3').innerText(),before);
  const alternate = byId('lg5-active-beat').locator('button:enabled').nth(1);
  const alternateChoice=(await alternate.getAttribute('data-testid')).slice('lg5-choice-'.length);
  assert.notEqual(alternateChoice,originalChoice);
  await alternate.tap();
  await byId('lg5-last-feedback').waitFor();
  await byId('lg5-active-beat').waitFor({state:'detached'});
  const alternateFeedback=await durableLivingChoice('slot_2',alternateChoice,before);
  assert.notEqual(alternateFeedback,originalFeedback);
  await page.reload();
  // Timelines is also available directly on the title screen, outside My Life.
  await byId('title-continue-btn').waitFor();
  await tap('butterfly');
  await byId('bf-diff').waitFor();
  assert.ok((await byId('bf-pair').innerText()).includes('Second chance'));
  assert.ok(!(await byId('bf-pair').innerText()).includes('Choose again'));
  const choices = await byId('bf-pair').locator('p').allTextContents();
  assert.equal(choices.length,2);
  assert.notEqual(choices[0],choices[1]);
  for (const width of [320,390,1280]) {
    await page.setViewportSize({width,height:844});
    assert.ok(await byId('bf-dialog').evaluate(el => el.scrollWidth <= el.clientWidth + 1));
    await captureEvidence(page, {path:artifactDir+'/butterfly-'+width+'.png'});
  }
  await page.setViewportSize({width:390,height:844});
  await tap('bf-play-slot_1');
  await byId('life-scene').waitFor();
  await openTools();
  await byId('lg5-last-feedback').waitFor();
  assert.equal(await byId('lg5-active-beat').count(),0);
  await tap('butterfly');
  await tap('bf-compare');
  await byId('bf-play-slot_2').waitFor();
  assert.deepEqual(await byId('bf-pair').locator('p').allTextContents(), choices);
  await tap('bf-close');
  console.log('Butterfly Effect replayed a different choice, restored both answers and switched back');
  await tap('life-subtab-family');
  await openFamilyConsoles();
  await tap('bloodlines');
  const book = byId('bloodlines-book');
  await book.waitFor();
  await book.locator('input').first().fill('Orion');
  await book.getByRole('button', { name: 'Moon', exact: true }).tap();
  await tap('house-wing-1');
  for (const width of [320, 390, 1280]) {
    await page.setViewportSize({ width, height: 844 });
    assert.ok(await book.evaluate(el => el.scrollWidth <= el.clientWidth + 1));
    await captureEvidence(page, { path: artifactDir+'/bloodlines-' + width + '.png' });
  }
  await page.setViewportSize({width: 390, height: 844});
  await tap('deed-promise');
  await tap('deed-confirm');
  await byId('deed-receipt').waitFor();
  assert.ok((await book.innerText()).includes('House Orion'));
  assert.equal(await byId('deed-keep').isDisabled(), true);
  await captureEvidence(page, { path: artifactDir+'/house-promise.png' });
  await page.waitForFunction(()=>{const s=JSON.parse(localStorage.getItem('sw_life_sim_save_slots_v2')||'{}').slot_1?.state;return s?.bloodlines?.name==='Orion'&&s.bloodlines.lastYear===s.currentYear&&s.bloodlines.grants.some(g=>g.wing===1&&g.phase==='promised');});
  await page.reload();
  await tap('title-continue-btn');
  await tap('life-subtab-family');
  await openFamilyConsoles();
  await tap('bloodlines');
  await book.getByRole('button', {name: 'Archive', exact:true}).tap();
  assert.ok((await book.innerText()).includes('House Orion'));
  await book.getByRole('heading', { name: 'House history' }).waitFor();
  assert.ok((await book.innerText()).includes('Freight hall · Promised'));
  console.log('Bloodlines confirmed one promise, enforced its annual lock and restored the archive');
  // A separate profile starts the existing naval career without altering the first save.
  await page.close();
  page = await newTouchPage();
  await seedSave({ currentJobId: 'gcw_reb_navy_lt', yearsInCurrentJob: 2, promotionMerit: 20 });
  await tap('mobile-tab-path');
  await byId('career-menu').waitFor();
  assert.equal(await byId('datapad-shell').getAttribute('data-station'), 'navy');
  for (const key of ['duty', 'jobs', 'missions', 'ops']) {
    assert.ok(await byId('path-subtab-' + key).isVisible(), key);
  }
  await tap('career-recent');
  await byId('career-recent-list').waitFor();
  assert.ok(await byId('career-menu').evaluate(el=>el.scrollWidth<=el.clientWidth+1));
  await captureEvidence(page, {path:artifactDir+'/command-career.png'});
  await tap('career-recent');
  await tap('career-duty-consoles-tab-service');
  await tap('service-Record');
  await byId('officer-specialty').waitFor();
  await tap('career-duty-consoles-tab-frontlines');
  await tap('frontlines');
  const front = byId('front-panel');
  await front.waitFor();
  await byId('front-officer').selectOption('orin');
  await tap('front-ground');
  await tap('front-order-escort');
  for (const width of [320,390,1280]) {
    await page.setViewportSize({width, height:844});
    assert.equal(await byId('frontlines').count(), 1, 'Only one launcher after resizing');
    assert.equal(await front.count(), 1, 'Only one dialog after resizing');
    assert.ok(await front.evaluate(el => el.scrollWidth <= el.clientWidth + 1));
    await captureEvidence(page, {path:artifactDir+'/frontlines-'+width+'.png'});
  }
  await page.setViewportSize({width:390, height:844});
  await tap('front-launch');
  await front.waitFor({ state:'hidden' });
  await byId('military-combat-briefing').waitFor();
  await byId('im-theater').waitFor();
  assert.equal(await byId('military-combat-briefing').locator('.im-air').getAttribute('data-stage'),'Ground');
  await captureEvidence(page, {path:artifactDir+'/immersion-ground.png'});
  assert.equal(await byId('support-orin').getAttribute('aria-pressed'), 'true');
  await tap('military-begin-battle-btn');
  await tap('military-retreat-btn');
  await tap('objective-protect_squad');
  await tap('military-seal-objective-btn');
  await byId('front-debrief').waitFor();
  await page.locator('.im-air[data-stage="Return"]').waitFor();
  assert.match(await byId('front-debrief').innerText(), /Tev Orin made it back/);
  await tap('military-aar-close-btn');
  await tap('career-duty-consoles-tab-frontlines');
  await tap('frontlines');
  await tap('front-Record');
  await front.getByText(/Objective lost/).waitFor();
  await front.getByRole('button',{name:'Close Frontlines'}).tap();
  await front.waitFor({state:'hidden'});
  await page.waitForFunction(()=>JSON.parse(localStorage.getItem('sw_life_sim_save_slots_v2')||'{}').slot_1?.state?.frontlines?.reports?.some(r=>/Objective lost/.test(r.body)));
  await page.reload();
  await tap('title-continue-btn');
  await tap('mobile-tab-path');
  await tap('career-duty-consoles-tab-frontlines');
  await tap('frontlines');
  await tap('front-Record');
  assert.match(await front.innerText(), /Objective lost/);
  await captureEvidence(page, {path:artifactDir+'/front-record.png'});
  console.log('Meridian retained the named officer and the failed objective across reload');
  // Use a fresh save and normal travel controls for the Horizons field journal.
  await page.close();
  page = await newTouchPage();
  await seedSave({ currentPlanetId: 'taris' });
  await tap('mobile-tab-self');
  await tap('horizons');
  const guide = byId('hz-panel');
  await guide.waitFor();
  await byId('hz-meet').waitFor();
  for (const width of [320,390,1280]) {
    await page.setViewportSize({width,height:844});
    assert.equal(await guide.count(),1);
    assert.ok(await guide.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
    await captureEvidence(page, {path:artifactDir+'/horizons-'+width+'.png'});
  }
  await page.setViewportSize({width:390,height:844});
  await tap('hz-meet');
  await tap('hz-confirm');
  await byId('hz-receipt').waitFor();
  assert.match(await byId('hz-survey').innerText(),/100%/);
  await tap('hz-survey');
  await tap('hz-confirm');
  await byId('hz-find').waitFor();
  assert.equal(await byId('hz-public').isDisabled(),true);
  assert.equal(await byId('hz-sold').isDisabled(),true);
  const found = await byId('hz-find').locator('b').innerText();
  await captureEvidence(page, {path:artifactDir+'/horizons-discovery.png'});
  await tap('hz-Atlas');
  await byId('hz-search').fill('Kamino');
  await tap('hz-dest-kamino');
  await byId('hz-travel').waitFor();
  assert.match(await guide.innerText(),/Tipoca Breakwater/);
  await captureEvidence(page, {path:artifactDir+'/horizons-atlas.png'});
  await page.waitForFunction(()=>{const s=JSON.parse(localStorage.getItem('sw_life_sim_save_slots_v2')||'{}').slot_1?.state;return s?.horizons?.pages?.taris?.found===s?.currentYear&&s.horizons.log.some(r=>r.planet==='taris'&&/You found/.test(r.body));});
  await page.reload();
  await tap('title-continue-btn');
  await tap('horizons');
  await byId('hz-find').waitFor();
  assert.equal(await byId('hz-find').locator('b').innerText(),found);
  await tap('hz-Journal');
  await guide.getByText(/1 of 178 finds/).waitFor();
  console.log('Horizons retained the discovery, locked same-year offers and opened a travel preview');
  // Resolve a warrant, then carry the spare evidence into a council race.
  await page.close();
  page = await newTouchPage();
  await seedSave({ currentPlanetId: 'taris', actionsRemaining: 4 });
  await tap('mobile-tab-path');
  await tap('path-subtab-duty');
  await tap('career-duty-consoles-tab-affairs');
  await tap('shadows');
  await tap('sa-hire0');
  await tap('sa-trace');
  await tap('sa-hunt');
  await byId('sa-rescue').waitFor();
  await captureEvidence(page, {path:artifactDir+'/shadows.png'});
  await page.waitForFunction(()=>{const a=JSON.parse(localStorage.getItem('sw_life_sim_save_slots_v2')||'{}').slot_1?.state?.affairs;return a?.hunts>0&&a.exposure===2&&a.witness!==undefined;});
  await page.reload();
  await tap('title-continue-btn');
  await tap('mobile-tab-path');
  await tap('path-subtab-duty');
  await tap('career-duty-consoles-tab-affairs');
  await tap('shadows');
  await tap('sa-rescue');
  assert.match(await byId('sa-last').innerText(),/Nera Venn/);
  await tap('sa-Ascendancy');
  await tap('sa-promise-clinic');
  await tap('sa-files');
  await tap('sa-vote');
  await tap('sa-order-clinic');
  for (const width of [320,390,1280]) {
    await page.setViewportSize({width,height:844});
    assert.ok(await byId('sa-body').evaluate(el => el.scrollWidth <= el.clientWidth+1));
    await captureEvidence(page, {path:artifactDir+'/ascendancy-'+width+'.png'});
  }
  await page.setViewportSize({width:390,height:844});
  await page.waitForFunction(()=>{const a=JSON.parse(localStorage.getItem('sw_life_sim_save_slots_v2')||'{}').slot_1?.state?.affairs;return a?.seat?.order==='clinic'&&/night clinics/i.test(a.last);});
  await page.reload();
  await tap('title-continue-btn');
  await tap('mobile-tab-path');
  await tap('path-subtab-duty');
  await tap('career-duty-consoles-tab-affairs');
  await tap('ascendancy');
  assert.match(await byId('sa-last').innerText(),/night clinics/);
  assert.equal(await byId('sa-order-docks').count(),0);
  await tap('sa-close');
  console.log('Shadows saved the witness. Ascendancy restored the election and budget.');
  // Start a campaign, then finish the election and first budget without reopening Career.
  await page.close();
  page = await newTouchPage();
  await seedSave({ currentPlanetId: 'taris' });
  await tap('mobile-tab-path');
  await tap('path-subtab-duty');
  await tap('career-duty-consoles-tab-affairs');
  await tap('ascendancy');
  await tap('sa-promise-clinic');
  await tap('sa-close');
  await tap('mobile-tab-self');
  await tap('answer-vote-buy');
  await byId('answer-vote-buy').waitFor({state:'detached'});
  await tap('answer-vote-vote');
  assert.match(await byId('story-result').innerText(), /Elected/);
  await tap('answer-orders-order-clinic');
  assert.match(await byId('story-result').innerText(), /night clinics/);
  await assertToolsClosed();
  console.log('6.3 finished the campaign, counted votes and funded clinics directly on My Life.');
  // Found a Tier 1 solo shop in Company HQ, inspect tabs and verify persistence across reload.
  await page.close();
  page = await newTouchPage();
  await seedSave({ currentPlanetId: 'taris', currentJobId: null });
  await tap('mobile-tab-path');
  await tap('path-subtab-company');
  await byId('business-company-hq').waitFor();
  await tap('business-start-solo-btn');
  await byId('business-kpi-valuation').waitFor();
  await byId('business-kpi-revenue').waitFor();
  await byId('business-kpi-dividend').waitFor();
  await byId('company-year-opportunity').waitFor();
  assert.match(await byId('business-kpi-revenue').locator('..').innerText(), /Branch markets:/);
  assert.match(await byId('company-year-opportunity').innerText(), /Tier 2/);
  await page.getByRole('button', {name:'View board & tenders'}).tap();
  assert.equal(await byId('business-fulfill-contract-btn').isDisabled(),true);
  await tap('company-tab-overview');
  assert.equal(await byId('business-drive-btn').isDisabled(),true,'Empty company reserve cannot fund expansion');
  await byId('business-transfer-amount').fill('1000');
  await tap('business-transfer-confirm');
  await byId('business-drive-btn').waitFor();
  await tap('business-drive-btn');
  assert.equal(await byId('business-drive-btn').isDisabled(),true);
  for (const width of [320,390,1280]) {
    await page.setViewportSize({width, height:844});
    const hq = byId('business-company-hq');
    assert.equal(await hq.count(), 1);
    assert.ok(await hq.evaluate(el => el.scrollWidth <= el.clientWidth + 1), 'Company HQ overflow at ' + width);
    await captureEvidence(page, {path:artifactDir+'/company-hq-'+width+'.png'});
  }
  await page.setViewportSize({width:390,height:844});
  await tap('company-tab-perks');
  await byId('business-perks-panel').waitFor();
  await tap('company-tab-ops');
  await byId('business-ops-panel').waitFor();
  await tap('company-tab-house');
  await page.waitForFunction(()=>{const s=JSON.parse(localStorage.getItem('sw_life_sim_save_slots_v2')||'{}').slot_1?.state;return s?.businessEmpire?.lastDriveYear===s.currentYear&&s.businessEmpire.treasury?.contributed>=1000;});
  await page.reload();
  await tap('title-continue-btn');
  await tap('mobile-tab-path');
  await tap('path-subtab-company');
  await byId('business-kpi-valuation').waitFor();
  console.log('Company HQ founded a solo shop, rendered tabs across 3 widths and persisted across reload');
  // Travel with a real ticket. Keep the old view, compare the forecast with touchdown and reload.
  await page.close();
  page = await newTouchPage();
  await seedSave({ currentPlanetId: 'taris' });
  await tap('mobile-tab-self');
  await tap('lives');
  await tap('il-skies');
  assert.equal(await byId('il-skies').getAttribute('aria-pressed'),'true');
  assert.equal(await byId('il-heir').count(),0);
  for (const width of [320,390,1280]) {
    await page.setViewportSize({width,height:840});
    const ledger=byId('il-book');
    for (const goal of ['ties','career','service','field','fortune','skies']) {
      await tap('il-'+goal);
      assert.equal(await byId('il-'+goal).getAttribute('aria-pressed'),'true');
    }
    const trail=ledger.getByRole('region',{name:'Family history'});
    await trail.scrollIntoViewIfNeeded();
    assert.ok(await trail.isVisible());
    for(const area of [ledger,ledger.locator('.il-body'),trail])
      assert.ok(await area.evaluate(el=>el.scrollWidth<=el.clientWidth+1),'Goal or history overflow at '+width);
    await byId('il-focus').scrollIntoViewIfNeeded();
    await captureEvidence(page, {path:artifactDir+'/lives-'+width+'.png'});
  }
  await page.setViewportSize({width:390,height:844});
  await tap('il-close');
  await tap('lookout');
  await tap('im-Home');
  await tap('im-Night');
  const glass = byId('im-pane').locator('canvas');
  assert.equal(await glass.getAttribute('data-motion'),'still');
  await tap('im-audio');
  assert.equal(await byId('im-audio').getAttribute('aria-pressed'),'true');
  await tap('im-keep');
  await byId('im-card-0').waitFor();
  assert.ok(await byId('im-keep').isDisabled());
  for (const width of [320,390,1280]) {
    await page.setViewportSize({width,height:844});
    assert.ok(await byId('im-look').evaluate(el => el.scrollWidth <= el.clientWidth+1));
    await captureEvidence(page, {path:artifactDir+'/immersion-'+width+'.png'});
  }
  await page.setViewportSize({width:390,height:844});
  await page.emulateMedia({reducedMotion:'no-preference'});
  await byId('im-pane').locator('canvas[data-motion="live"]').waitFor();
  await tap('im-close');
  await tap('horizons');
  await tap('hz-Atlas');
  await byId('hz-search').fill('Kamino');
  await tap('hz-dest-kamino');
  const forecast=(await byId('im-destination').innerText()).split(' · ').slice(0,2).join(' · ');
  await tap('hz-travel');
  await byId('im-arrival').waitFor();
  assert.ok((await byId('im-arrival').innerText()).toLowerCase().includes(forecast.toLowerCase()));
  await captureEvidence(page, {path:artifactDir+'/immersion-landing.png'});
  await tap('jedi-transition-enter-btn');
  const arrival = byId('world-arrival-vignette-modal');
  await arrival.waitFor();
  await arrival.locator('button[data-testid^="world-arrival-choice-"]:enabled').first().tap();
  await arrival.waitFor({state:'hidden'});
  await page.waitForFunction(()=>{const s=JSON.parse(localStorage.getItem('sw_life_sim_save_slots_v2')||'{}').slot_1?.state;return s?.currentPlanetId==='kamino'&&s.worldStory?.pendingArrival===null&&s.postcards?.some(p=>p.planet==='taris');});
  await page.reload();
  await tap('title-continue-btn');
  await tap('mobile-tab-self');
  await byId('im-now').waitFor();
  assert.equal((await byId('im-now').innerText()).toLowerCase(),forecast.toLowerCase());
  await tap('lookout');
  await tap('im-card-0');
  assert.match(await byId('im-look').innerText(),/Taris/i);
  assert.equal(await byId('im-pane').getAttribute('data-room'),'Home');
  await tap('im-live');
  assert.match(await byId('im-look').locator('header').innerText(),/Kamino/i);
  await tap('im-audio');
  await tap('im-close');
  await tap('lookout');
  await tap('im-keep');
  await tap('im-close');
  await tap('lives');
  assert.equal(await byId('il-skies').getAttribute('aria-pressed'),'true');
  await page.setViewportSize({width:320,height:844});
  for(const id of ['il-now','il-heir']) {
    await byId(id).scrollIntoViewIfNeeded();
    assert.ok(await byId(id).evaluate(el=>{
      const box=el.getBoundingClientRect();
      return box.left>=0 && box.right<=innerWidth && !el.disabled;
    }));
  }
  await captureEvidence(page, {path:artifactDir+'/lives-award.png'});
  await page.setViewportSize({width:390,height:844});
  await tap('il-heir');
  await byId('il-now').waitFor({state:'detached'});
  await tap('il-close');
  await page.waitForFunction(()=>{const s=JSON.parse(localStorage.getItem('sw_life_sim_save_slots_v2')||'{}').slot_1?.state;return s?.lifeLine?.goal==='skies'&&s.lifeLine.reward==='heir'&&new Set(s.postcards?.map(p=>p.planet)).size>=2;});
  await page.reload();
  await tap('title-continue-btn');
  await tap('mobile-tab-self');
  await tap('lives');
  assert.match(await byId('il-focus').innerText(),/3,000 cr reserved/);
  assert.equal(await byId('il-heir').count(),0);
  await tap('il-close');
  console.log('Infinite Lives completed Two skies, reserved the heir grant and locked the award after reload');
  console.log('Immersion restored a home postcard, matched the forecast on arrival, switched motion and toggled ambience');
  // Start a fresh browser process after the scenes and 3D map checks.
  await browser.close();
  browser = await chromium.launch({ ...(process.env.CHROME_BIN ? { executablePath: process.env.CHROME_BIN } : { channel: 'chrome' }), headless: true });
  page = undefined;
  // Load a 6.0 slot in a fresh profile. Navigate using only visible game controls.
  const historic=JSON.parse(await readFile('scripts/fixtures/fleet.json','utf8'));
  // Check all four OrbitalSky silhouettes and keep the original save last for repairs.
  for (const [system,profile] of [
    ['corellia','relay'], ['bespin','spire'], ['endor','drydock'], [historic.currentPlanetId,'wheel'],
  ]) {
    await page?.close();
    page = await newTouchPage();
    await page.addInitScript(state=>{
      Math.random=()=>.82;
      const key='sw_life_sim_save_slots_v2';
      if(!localStorage.getItem(key)) localStorage.setItem(key,JSON.stringify({
        slot_1:{slotId:'slot_1',updatedAt:new Date().toISOString(),state}
      }));
    },{...historic,currentPlanetId:system});
    await page.goto('http://127.0.0.1:4183/');
    await tap('title-continue-btn');
    await tap('mobile-tab-path');
    await tap('path-subtab-jobs');
    await tap('path-subtab-ops');
    await byId('career-fleet-command-section').or(byId('career-ops-desk-switcher')).first().waitFor();
    if(await byId('ops-desk-fleet_covert').count()) await tap('ops-desk-fleet_covert');
    const header=byId('fleet-readiness');
    await header.waitFor();
    assert.equal(await header.getByTestId('orbital-sky').getAttribute('data-profile'),profile);
    for(const width of [320,390,1280]) {
      await page.setViewportSize({width,height:844});
      await header.scrollIntoViewIfNeeded();
      assert.ok(await header.evaluate(el=>el.scrollWidth<=el.clientWidth+1),'Fleet overflow at '+width);
      assert.ok(await header.getByTestId('orbital-station').evaluate(el=>{
        const box=el.getBoundingClientRect();
        const frame=el.closest('.ck-orbit').getBoundingClientRect();
        return box.width>0 && box.left>=frame.left && box.right<=frame.right &&
          box.top>=frame.top && box.bottom<=frame.bottom;
      }),'Cropped orbital station on '+system+' at '+width);
      await captureEvidence(page, {path:artifactDir+'/command-'+system+'-'+width+'.png'});
    }
  }
  await page.setViewportSize({width:390,height:844});
  for(const [group,number] of [['Ready',3],['Unavailable',0],['Repairing',4]]) {
    await tap('fleet-'+group);
    assert.equal(await byId('fleet-'+group).locator('b').innerText(),String(number));
    assert.equal(await byId('fleet-roster').locator('.ck-ship').count(),number);
  }
  await tap('fleet-quick-repair-btn');
  await tap('fleet-Ready');
  assert.equal(await byId('fleet-roster').locator('.ck-ship').count(),7);
  assert.equal(await byId('fleet-Repairing').locator('b').innerText(),'0');
  await tap('mobile-tab-galaxy');
  await tap('factions-subtab-factions');
  await byId('faction-dispatch').scrollIntoViewIfNeeded();
  await captureEvidence(page, {path:artifactDir+'/command-dispatch.png'});
  await tap('dispatch-favor');
  await byId('dispatch-memory').waitFor();
  await page.waitForFunction(()=>{const s=JSON.parse(localStorage.getItem('sw_life_sim_save_slots_v2')||'{}').slot_1?.state;return s?.dispatches?.some(d=>d.answer==='favor'&&d.year===s.currentYear);});
  await page.reload();
  await tap('title-continue-btn');
  await tap('mobile-tab-galaxy');
  await tap('factions-subtab-factions');
  assert.match(await byId('dispatch-memory').innerText(),/Favor remembered/);
  console.log('6.1 checked career history, all six goals, family, awards, readiness, drydock and dispatch recall');
  await tap('mobile-tab-self');
  await tap('lives');
  await tap('il-Dockside');
  await tap('port-fees');
  await tap('rescue-both');
  assert.match(await byId('lantern').innerText(),/12 survivors/);
  await tap('retire-sol');
  await page.setViewportSize({width:320,height:844});
  assert.ok(await byId('il-book').evaluate(el=>el.scrollWidth<=el.clientWidth+1));
  await byId('quay').scrollIntoViewIfNeeded();
  await captureEvidence(page, {path:artifactDir+'/command-dock.png'});
  await tap('il-Trophies');
  await tap('pin-trophy');
  await tap('trophy-0');
  assert.match(await byId('trophy-story').innerText(),/Ren Voss/);
  await captureEvidence(page, {path:artifactDir+'/command-wall.png'});
  await tap('il-close');
  // Ordinary +1 Yr uses a real activity and answers a port decision without opening any desk.
  await page.close();
  page = await newTouchPage();
  await page.addInitScript(state=>{
    Math.random=()=>.82;
    const key='sw_life_sim_save_slots_v2';
    state.stats.health=22;
    state.dock={port:{started:-1,year:2,cash:800,traffic:15,jobs:15,corporate:false}};
    if(!localStorage.getItem(key)) localStorage.setItem(key,JSON.stringify({
      slot_1:{slotId:'slot_1',updatedAt:new Date().toISOString(),state}
    }));
  },historic);
  await page.goto('http://127.0.0.1:4183/');
  await tap('title-continue-btn');
  await tap('mobile-tab-self');
  const story=byId('life-story');
  await story.waitFor();
  assert.equal(await byId('story-auto').getAttribute('aria-checked'),'true');
  await assertToolsClosed();
  assert.match(await byId('story-plan').innerText(),/recover/i);
  await byId('story-port').waitFor();
  for(const width of [320,390,1280]) {
    await page.setViewportSize({width,height:844});
    assert.ok(await story.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
    assert.ok(await byId('answer-port-fees').evaluate(el=>el.getBoundingClientRect().height>=44));
    await story.scrollIntoViewIfNeeded();
    await captureEvidence(page, {path:artifactDir+'/story-'+width+'.png'});
  }
  await page.setViewportSize({width:390,height:844});
  await tap('answer-port-fees');
  await byId('story-result').waitFor();
  assert.equal(await page.locator('dialog[open]').count(),0);
  await tap('mobile-tab-path');
  await tap('mobile-ageup-btn');
  // 9.5.3: a quiet year keeps Career in place. The same annual memory
  // remains accessible in My Life, without a second Age Up or lost activity.
  await page.waitForFunction(()=>JSON.parse(localStorage.getItem('sw_life_sim_save_slots_v2')).slot_1.state.age===27);
  await byId('current-section').getByRole('heading',{name:'Career',exact:true}).waitFor();
  await tap('mobile-tab-self');
  await byId('story-memory').waitFor();
  assert.match(await byId('story-memory').innerText(),/Health rose to 34/);
  assert.equal(await byId('year-preview').count(),0);
  await page.waitForFunction(()=>{
    const saved=JSON.parse(localStorage.getItem('sw_life_sim_save_slots_v2')||'{}').slot_1?.state;
    return saved?.age===27 && saved.lifeLine?.lastActivity?.year===0 && saved.dock?.port?.traffic===20;
  });
  await page.reload();
  await tap('title-continue-btn');
  await byId('story-memory').waitFor();
  assert.match(await byId('story-memory').innerText(),/Health rose to 34/);
  console.log('6.3 verified inline response, spare-time rest, preserved Career, My Life memory, single advance and reload');
  // Resume a lease with orders due, an unfulfilled appointment and an unused rest.
  await page.close();
  page = await newTouchPage({ width: 320 });
  await page.addInitScript(state=>{
    Math.random=()=>.82;
    const key='sw_life_sim_save_slots_v2';
    state.stats.health=22;
    state.relationships.push({name:'Tova',role:'Friend',age:35,species:'Human',alive:true,affinity:60,id:'friend'});
    state.mail={promise:{id:'friend',name:'Tova',role:'Friend',age:25,story:0,kind:'pledge',text:'Meet me tomorrow.'},
      lastAge:25,history:[],album:[],ties:[],returns:[]};
    state.dock={port:{started:-1,year:2,cash:800,traffic:15,jobs:15,corporate:false}};
    if(!localStorage.getItem(key)) localStorage.setItem(key,JSON.stringify({
      slot_1:{slotId:'slot_1',updatedAt:new Date().toISOString(),state}
    }));
  },historic);
  await page.goto('http://127.0.0.1:4183/');
  await tap('title-continue-btn');
  await tap('mobile-tab-self');
  await tap('story-auto');
  assert.equal(await byId('story-auto').getAttribute('aria-checked'),'false');
  await tap('mobile-ageup-btn');
  await byId('year-preview').waitFor();
  await captureEvidence(page, {path:artifactDir+'/command-year.png'});
  await tap('review-mail');
  const notes=page.getByRole('dialog',{name:'Letters from home'});
  await notes.waitFor();
  await page.getByRole('button',{name:'Close letters',exact:true}).tap();
  await tap('mobile-ageup-btn');
  await tap('review-rest');
  await byId('annual-rest').waitFor();
  await tap('il-close');
  await tap('mobile-ageup-btn');
  await tap('review-port');
  await byId('quay').waitFor();
  await tap('il-close');
  await tap('mobile-ageup-btn');
  await tap('review-cancel');
  await page.getByText('Age 26',{exact:true}).first().waitFor();
  await tap('mobile-ageup-btn');
  await page.getByText('Age 27',{exact:true}).first().waitFor();
  assert.equal(await byId('year-preview').count(),0);
  console.log('Dockside, pinning, appointment, rest, annual order links and one-year advance passed');
  // A pre-6.4 heir already has the invitation. Use the real +1 Yr and save slot.
  await page.close();
  page = await newTouchPage();
  await page.addInitScript(state=>{
    Math.random=()=>.82;
    const key='sw_life_sim_save_slots_v2';
    state.dock={letter:'To Ren from Sol · We served three tours. My workshop is open. Bring your own gloves.'};
    state.stats.health=90;
    if(!localStorage.getItem(key)) localStorage.setItem(key,JSON.stringify({
      slot_1:{slotId:'slot_1',updatedAt:new Date().toISOString(),state}
    }));
  },historic);
  await page.goto('http://127.0.0.1:4183/');
  await tap('title-continue-btn');
  const bench=byId('story-workshop');
  await bench.waitFor();
  assert.match(await bench.innerText(),/To Ren from Sol/);
  await tap('answer-workshop-join');
  await byId('answer-workshop-wind').waitFor();
  assert.match(await byId('story-plan').innerText(),/Wind the copper coil/);
  await tap('mobile-ageup-btn');
  await byId('story-memory').waitFor();
  assert.match(await byId('story-memory').innerText(),/Forty turns/);
  await page.waitForFunction(()=>JSON.parse(localStorage.getItem('sw_life_sim_save_slots_v2')).slot_1.state.dock.workshop?.stage==='wound');
  await page.reload();
  await tap('title-continue-btn');
  await byId('answer-workshop-test').waitFor();
  assert.match(await bench.innerText(),/1 of 2 shifts/);
  await tap('answer-workshop-test');
  await byId('answer-workshop-clinic').waitFor();
  for(const width of [320,390,1280]) {
    await page.setViewportSize({width,height:844});
    await bench.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
    assert.ok(await bench.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
    assert.equal(await bench.locator('button[data-testid^="answer-workshop-"]').count(),3);
    await captureEvidence(page, {path:artifactDir+'/relay-'+width+'.png'});
  }
  await page.setViewportSize({width:390,height:844});
  await tap('answer-workshop-quay');
  await bench.waitFor({state:'detached'});
  assert.match(await byId('story-result').innerText(),/700 cr/);
  await assertToolsClosed();
  await page.waitForFunction(()=>JSON.parse(localStorage.getItem('sw_life_sim_save_slots_v2')).slot_1.state.dock.workshop?.stage==='quay');
  await page.reload();
  await tap('title-continue-btn');
  await tap('lives');
  await tap('il-Dockside');
  assert.match(await byId('workshop-card').innerText(),/Relay delivered/i);
  assert.equal(await byId('workshop-card').locator('button').count(),0);
  assert.match(await byId('port-repair').innerText(),/250 cr/);
  await tap('il-Trophies');
  assert.match(await byId('trophy-story').innerText(),/Power relay/i);
  await tap('il-close');
  console.log('6.4 restored a family letter, advanced one automatic shift, tested the relay and verified the discount and trophy after reload.');
  assert.deepEqual(errors, []);
  console.log('Resolution persisted across reload');
  console.log(`Visual evidence: ${evidenceCaptured} captured; ${evidenceSkipped} ancillary captures deferred (GC_BROWSER_SCREENSHOTS=full enables all).`);
} catch (error) {
  if (page && !page.isClosed()) {
    console.error('Original browser failure', error);
    await page.screenshot({ path: artifactDir+'/failure.png', timeout: 5000 }).catch(console.error);
    await page.locator('body').innerText({timeout: 2500})
      .then(text => console.error(text.slice(0, 600))).catch(console.error);
  }
  throw error;
} finally {
  await browser?.close();
  await server.close();
}
