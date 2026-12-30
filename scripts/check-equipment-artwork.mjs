// Actual equipment/deck market visuals at mobile and desktop widths. No
// purchase or equip operation; browsing must preserve the player's save.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { preview } from 'vite';
const {chromium}=createRequire(process.env.BROWSER_DEPS||import.meta.url)('playwright-core');
const port=Number(process.env.PORT||4280), origin='http://127.0.0.1:'+port;
const key='sw_life_sim_save_slots_v2';
const fixture=JSON.parse(await readFile('scripts/fixtures/fleet.json','utf8'));
const frontier=JSON.parse(await readFile('src/data/frontier_content.json','utf8'));
const server=await preview({preview:{host:'127.0.0.1',port,strictPort:true}});
let browser;
try {
  browser=await chromium.launch({
    ...(process.env.CHROME_BIN?{executablePath:process.env.CHROME_BIN}:{channel:'chrome'}),
    headless:true,args:['--no-sandbox','--disable-dev-shm-usage'],
  });
  const errors=[],broken=[];
  const state={...fixture,name:'Equipment Art QA',age:32,credits:1000000,
    ownedStarshipIds:['ship_yt1300_freighter'],
    loadout:{ownedItemIds:['gear_beskar_cuirass'],equippedBySlot:{armor_chassis:'gear_beskar_cuirass'}},
    pendingEventId:null,pendingTransitionId:null,pendingCareerMilestoneId:null,pendingPromotionOffer:null,
    pendingProceduralEvent:null,pendingTurningPoint:null,activeTempEvent:null,activeInjury:null,prison:null,
    livingGalaxy5:undefined,activeSieges:[],relationships:[],actionsRemaining:4,maxActionsPerYear:4,
  };
  const context=await browser.newContext({viewport:{width:390,height:844},hasTouch:true,reducedMotion:'reduce',serviceWorkers:'block'});
  await context.route('**/*',route=>{
    const url=route.request().url();
    return /^(data|blob):/.test(url)||new URL(url).origin===origin?route.continue():route.abort();
  });
  await context.addInitScript(({key,state})=>{
    localStorage.setItem(key,JSON.stringify({slot_1:{slotId:'slot_1',updatedAt:new Date().toISOString(),state}}));
    localStorage.setItem('gc_nav_prefs_v2',JSON.stringify({initialized:true,lastSubTabs:{assets:'gear'},simpleMode:false,showAllUnlocked:true}));
  },{key,state});
  const page=await context.newPage();page.setDefaultTimeout(30000);
  page.on('pageerror',e=>errors.push(e.message));
  page.on('response',r=>{if(r.request().resourceType()==='image'&&r.status()>=400)broken.push(r.url()+' '+r.status());});
  const id=n=>page.getByTestId(n);
  async function expand(section){
    await section.waitFor({state:'visible'});
    if(await section.getAttribute('data-collapsed')==='true')await section.locator(':scope > button').click();
    assert.equal(await section.getAttribute('data-collapsed'),'false');
  }
  async function exactIcon(card,itemId){
    const icon=card.locator('[data-equipment-art-id="'+itemId+'"]');
    await icon.waitFor();
    assert.equal(await icon.count(),1,itemId);
    await icon.scrollIntoViewIfNeeded();
    const dimensions=await icon.evaluate(async el=>{
      if(el instanceof HTMLImageElement){el.loading='eager';await el.decode();if(!el.naturalWidth)throw Error('broken artwork');}
      const r=el.getBoundingClientRect();return {w:r.width,h:r.height,label:el.getAttribute('aria-label')||el.getAttribute('alt')};
    });
    assert.ok(dimensions.w>=32&&dimensions.h>=32&&dimensions.label,itemId+' must be visible and accessible');
  }
  async function noOverflow(){
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  }
  await page.goto(origin+'/');await id('title-continue-btn').click();await id('life-story').waitFor();
  const before=await page.evaluate(key=>localStorage.getItem(key),key);
  await id('mobile-tab-assets').click();
  const gear=id('life-subtab-gear');
  await id('life-subtab-grid').waitFor();
  if(!await gear.isVisible()&&await id('life-subtab-collapse-toggle').isVisible())await id('life-subtab-collapse-toggle').click();
  await gear.click();
  await expand(id('starship-quarters-section'));
  for(const [tab,modules] of [['weapon',frontier.shipWeaponModules],['shield',frontier.shipShieldModules]]){
    await id('ship-module-tab-'+tab).click();
    for(const item of modules)await exactIcon(id('install-ship-module-'+item.id),item.id);
    assert.equal(await id('ship-modular-upgrades').locator('[data-testid^="install-ship-module-"]').count(),modules.length);
    for(const width of [320,390,1280]){
      await page.setViewportSize({width,height:844});
      await noOverflow();
    }
    await page.setViewportSize({width:390,height:844});
  }
  // Each amenity uses contextual local artwork of its corresponding room.
  for(const amenity of frontier.cabinAmenities){
    const img=id('install-cabin-'+amenity.id).getByTestId('cabin-art-'+amenity.id);
    await img.waitFor();await img.scrollIntoViewIfNeeded();
    const info=await img.evaluate(async img=>{img.loading='eager';await img.decode();return{w:img.naturalWidth,h:img.naturalHeight,url:img.currentSrc||img.src};});
    assert.ok(info.w>=32&&info.h>=32);
    assert.ok(info.url.startsWith(origin+'/art/starlight/deck-'),info.url);
  }
  await expand(id('gear-advanced-drawer'));
  await id('gear-advanced-consoles-tab-stronghold').click();
  const loadout=id('life-loadout-section');await expand(loadout);
  const rows=loadout.locator('[data-testid^="loadout-item-"]');
  await rows.first().waitFor();
  assert.equal(await rows.count(),10,'Every cybernetics/equipment catalog row remains visible');
  const items=await rows.evaluateAll(els=>els.map(e=>e.dataset.testid.slice('loadout-item-'.length)));
  for(const itemId of items)await exactIcon(id('loadout-item-'+itemId),itemId);
  await exactIcon(id('loadout-slot-armor_chassis'),'gear_beskar_cuirass');
  for(const width of [320,390,1280]){
    await page.setViewportSize({width,height:844});
    await noOverflow();
    assert.ok(await rows.evaluateAll(els=>els.every(el=>el.scrollWidth<=el.clientWidth+1)),width+'px loadout cards');
  }
  assert.equal(await page.evaluate(key=>localStorage.getItem(key),key),before,'Visual browsing is not a purchase or equipment mutation');
  assert.deepEqual(errors,[]);assert.deepEqual(broken,[]);
  await context.close();
  console.log('Equipment artwork QA: all 20 starship modules, 10 loadout items, equipped slot, 8 cabin scenes, 3 widths, no bad images/page errors/save changes.');
}finally{await browser?.close();await new Promise(resolve=>server.httpServer.close(resolve));}
