// 9.4.1 responsive/foldable navigation smoke, using a disposable synthetic life.
// Samsung Z Fold8 main screen is 4:3 and cover is 10:16. These are CSS
// viewport approximations, not physical-device or hinge testing.
// Usage: npm run build && CHROME_BIN=... BROWSER_DEPS=... node scripts/check-foldable-navigation.mjs
import assert from 'node:assert/strict';
import {readFile,mkdir} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {preview} from 'vite';
const {chromium} = createRequire(process.env.BROWSER_DEPS || import.meta.url)('playwright-core');
const artifactDir = process.env.GC_BROWSER_ARTIFACT_DIR || 'ui-checks';
const server=await preview({preview:{host:'127.0.0.1',port:4197,strictPort:true}});
let browser;
try {
  browser=await chromium.launch({ ...(process.env.CHROME_BIN ? {executablePath:process.env.CHROME_BIN,args:['--no-sandbox','--disable-dev-shm-usage']} : {channel:'chrome'}),headless:true});
  await mkdir(artifactDir,{recursive:true});
  const errors=[];
  const page=await browser.newPage({viewport:{width:360,height:576},hasTouch:true,reducedMotion:'reduce'});
  page.setDefaultTimeout(15000);
  page.on('pageerror',err=>errors.push(err.message));
  const seed=JSON.parse(await readFile('scripts/fixtures/fleet.json','utf8'));
  const state={...seed,activeInjury:null,stats:{...seed.stats,health:90},actionsRemaining:3,pendingEventId:null,pendingTransitionId:null,pendingPromotionOffer:null,pendingCareerMilestoneId:null,pendingProceduralEvent:null};
  await page.addInitScript(state=>{const key='sw_life_sim_save_slots_v2';if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify({slot_1:{slotId:'slot_1',updatedAt:new Date().toISOString(),state}}));},state);
  const id=name=>page.getByTestId(name);
  const tap=name=>id(name).tap();
  const profiles=[
    ['cover',360,576], ['cover-small',320,512], ['open-tall',720,960], ['open-wide',960,720], ['wide-small',800,600], ['desktop',1280,844]
  ];
  const tabs=[['self','My Life','life-subtab-overview'],['path','Career','path-subtab-jobs'],['galaxy','Galaxy','factions-subtab-holomap'],['assets','Assets','life-subtab-wealth'],['chronicle','Chronicle','story-subtab-feed']];
  const navPrefix=(w)=>w>=1024?'desktop':'mobile';
  async function dimensions(target,label) {
    const loc=id(target);
    await loc.waitFor({state:'visible'});
    const rect=await loc.boundingBox();
    assert.ok(rect&&rect.width>=43.5&&rect.height>=43.5,label+' must provide 44×44 touch target: '+JSON.stringify(rect));
    return rect;
  }
  async function fits(label) {
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1),label+' must not overflow horizontally');
  }
  await page.goto('http://127.0.0.1:4197/');
  await id('title-continue-btn').waitFor();
  await fits('cover title');
  // Shared flight-deck tokens are needed by title, shell, and navigation
  // before any lazy FlightDeck JavaScript loads. Keep them in entry CSS.
  const entryCss = await page.evaluate(async () => {
    const link = document.querySelector('link[rel="stylesheet"][href*="/assets/index-"]');
    return link ? (await fetch(link.href)).text() : '';
  });
  assert.match(entryCss, /--fd-stripe:/, 'Shared faction styles present in boot CSS');
  await page.screenshot({path:artifactDir+'/fold-title-cover.png'});
  await tap('title-continue-btn');
  await id('life-scene').waitFor();
  // Navigate all five destinations in every posture. Do not age the life.
  for(const [name,w,h] of profiles) {
    await page.setViewportSize({width:w,height:h});
    const prefix=navPrefix(w);
    for(const [tab,label,sub] of tabs) {
      await tap(prefix+'-tab-'+tab);
      await id('current-section').getByRole('heading',{name:label,exact:true}).waitFor();
      await fits(name+' '+tab);
      if(tab==='self'){
        const lenses=id('overview-lens-bar');
        await lenses.waitFor();
        assert.ok(await lenses.evaluate(el=>[...el.querySelectorAll('button[role="tab"]')].every(button=>{
          const label=button.querySelector('.overview-lens-label');
          const r=button.getBoundingClientRect(), l=label?.getBoundingClientRect();
          return r.height>=43.5&&r.width>=43.5&&l&&l.left>=r.left&&l.right<=r.right+1&&
            label.scrollWidth<=label.clientWidth+1&&label.scrollHeight<=label.clientHeight+1&&getComputedStyle(label).whiteSpace==='normal';
        })),name+' all workspace lens labels fully readable');
      }
      await page.evaluate(()=>scrollTo(0,0));
      await dimensions('jump-local-sections',name+' '+tab+' sections jump');
      await tap('jump-local-sections');
      const local=id(sub);
      if(!await local.isVisible()){
        const collapse=id(sub.replace(/-[^-]+$/, '-collapse-toggle'));
        if(await collapse.isVisible())await collapse.tap();
      }
      await dimensions(sub,name+' '+sub);
      // Reveal must position actual section buttons below the sticky header
      // and above the cover/tall dock, not merely report a mounted element.
      await page.waitForFunction(({sub,w,h})=>{
        const el=document.querySelector('[data-testid="'+sub+'"]');
        const header=document.querySelector('.android-top-bar')?.getBoundingClientRect();
        const dock=document.querySelector('[data-testid="mobile-bottom-dock"]')?.getBoundingClientRect();
        const r=el?.getBoundingClientRect();
        const rail=w>=700&&w<1024&&w>h;
        const end=w<1024&&!rail?dock?.top??h:h;
        return !!r&&r.y>=(header?.bottom??0)-1&&r.bottom<=end+1;
      },{sub,w,h});
      // Selected sub-tab routes and directory remain available across screen sizes.
      const summary=id('menu-directory').locator('summary');
      assert.ok(await summary.evaluate(el=>el.getBoundingClientRect().height>=44));
      await page.evaluate(()=>scrollTo(0,0));
      await page.screenshot({path:artifactDir+'/fold-'+name+'-'+tab+'.png'});
      if(w<1024){
        const dock=id('mobile-bottom-dock');
        assert.equal(await dock.locator('.ri-dock button').count(),5);
        const dockBounds=await dock.boundingBox();
        assert.ok(dockBounds&&dockBounds.x>=-1&&dockBounds.y>=-1&&dockBounds.x+dockBounds.width<=w+1&&dockBounds.y+dockBounds.height<=h+1,name+' dock fully onscreen');
        const yr=await dimensions('mobile-ageup-btn',name+' year');
        for(const [key] of tabs){
          const box=await dimensions('mobile-tab-'+key,name+' '+key);
          assert.ok(box.x>=-1&&box.y>=-1&&box.x+box.width<=w+1&&box.y+box.height<=h+1,name+' '+key+' nav fully onscreen');
        }
        assert.ok(yr.x>=-1&&yr.y>=-1&&yr.x+yr.width<=w+1&&yr.y+yr.height<=h+1,name+' age control fully onscreen');
        const main=await id('main-swipe-workspace').boundingBox();
        if(w>=700&&w>h){
          assert.ok(dockBounds.width<=130&&dockBounds.height>=h-80,name+' uses side rail');
          assert.ok(main.x>=dockBounds.x+dockBounds.width-1,name+' reading pane not covered by rail');
        } else if(w>=560&&h>w){
          assert.ok(dockBounds.height<100,name+' uses compact single-row nav');
        }
      }
    }
  }
  // Live folding must not reset the selected hub/view, scoped Find query or open details.
  await page.setViewportSize({width:360,height:576});
  await tap('mobile-tab-self');
  await tap('life-subtab-family');
  await id('life-subtab-family').waitFor();
  const directory=id('menu-directory');
  if(!(await directory.evaluate(el=>el.open))) await directory.locator('summary').tap();
  await id('menu-directory-search').fill('family');
  for(const [name,w,h] of [profiles[2],profiles[3],profiles[0],profiles[5],profiles[2]]){
    await page.setViewportSize({width:w,height:h});
    assert.equal(await id('life-subtab-family').getAttribute('aria-selected'),'true',name+' same local section');
    assert.equal(await directory.evaluate(el=>el.open),true,name+' same open directory');
    assert.equal(await id('menu-directory-search').inputValue(),'family',name+' preserves search text');
    await fits(name+' live local search');
  }
  // Global Finder remains open and actionable across folding, portrait and landscape.
  await page.setViewportSize({width:360,height:576});
  await tap('mobile-command-sheet-btn');
  await id('command-sheet-search').fill('Company HQ');
  for(const [name,w,h] of [profiles[2],profiles[3],profiles[0]]){
    await page.setViewportSize({width:w,height:h});
    await id('tactical-command-sheet').waitFor({state:'visible'});
    assert.equal(await id('command-sheet-search').inputValue(),'Company HQ',name+' preserves open finder query');
    await dimensions('finder-close',name+' close finder');
  }
  await tap('quick-jump-item-jump-board');
  await id('business-company-hq').waitFor();
  // Read-only Chronicle keeps the 9.4 scope in every posture.
  await tap('mobile-tab-chronicle');
  await id('chronicle-history-only').waitFor();
  await tap('story-subtab-archive');
  for(const [name,w,h] of [profiles[0],profiles[2],profiles[3]]){
    await page.setViewportSize({width:w,height:h});
    assert.equal(await id('story-subtab-archive').getAttribute('aria-selected'),'true');
    await id('chronicle-story-only').waitFor();
    for(const removed of ['focus-mode-bar','chronicle-story-consoles-deck','holonet-news-feed','lore-codex-section']){
      assert.equal(await id(removed).count(),0,name+' Chronicle only archives');
    }
    await fits(name+' story maker');
  }
  const after=await page.evaluate(()=>JSON.parse(localStorage.getItem('sw_life_sim_save_slots_v2')).slot_1.state);
  assert.equal(after.age,state.age,'Folding/navigation never advances time');
  assert.equal(after.credits,state.credits,'Folding/navigation never spends credits');
  assert.equal(after.actionsRemaining,state.actionsRemaining,'Folding/navigation never spends actions');
  assert.deepEqual(errors,[]);
  console.log('Foldable 9.4.1: six viewport profiles, five hubs, touch controls, responsive no-overflow, live sub-tab and Find preservation, Chronicle scope and no gameplay expenditure passed.');
} finally {
  await browser?.close();
  await new Promise(resolve=>server.httpServer.close(resolve));
}
