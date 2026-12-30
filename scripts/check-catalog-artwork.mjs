// Exercise actual catalog images, not just existence of source files. All network
// requests outside the local game are refused. Each viewport gets a fresh save.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {preview} from 'vite';
import {buildCatalogForEra} from '../src/engine/testCatalog.ts';
import {createCharacter} from '../src/engine/engine.ts';
import {buyOrLeaseProperty} from '../src/engine/realEstateHousehold.ts';
import {HOUSING_TIERS} from '../src/engine/everydayLife.ts';
import {getFleetHullCatalogForEra} from '../src/engine/fleet/catalog.ts';
import {VENUE_EMPIRE_CATALOG} from '../src/engine/venuePortfolio.ts';
const {chromium}=createRequire(process.env.BROWSER_DEPS||import.meta.url)('playwright-core');
const json=async p=>JSON.parse(await readFile(p,'utf8'));
const [life,estate,ships,shipArt,fleetArt,fleetFixture]=await Promise.all(['src/data/life.json','src/data/real_estate.json','public/data/starships.json','src/data/ship_visual_catalog.json','src/data/fleet_ship_visual_catalog.json','scripts/fixtures/fleet.json'].map(json));
const port=Number(process.env.PORT||4279), origin='http://127.0.0.1:'+port, key='sw_life_sim_save_slots_v2';
const server=await preview({preview:{host:'127.0.0.1',port,strictPort:true}});
const errors=[],blocked=[],broken=[]; let browser;
const expectedIds=(list)=>list.map(x=>x.id).sort();
function adult(eraId,own=false){
 const c=buildCatalogForEra(eraId),e=c.eras.find(e=>e.id===eraId);
 let s=createCharacter(c,{name:'Catalog Art QA '+e.shortName,eraId,factionId:e.defaultFactionId,speciesId:'human',startingAge:32,startingYear:e.startYear+2},()=>.8);
 s={...s,credits:1000000,peakCredits:1000000,actionsRemaining:6,maxActionsPerYear:6,alive:true,prison:null,pendingEventId:null,pendingTransitionId:null,pendingCareerMilestoneId:null,pendingPromotionOffer:null,pendingProceduralEvent:null,pendingTurningPoint:null,activeTempEvent:null,activeInjury:null,relationships:[],ownedAssetIds:own?life.assets.filter((_,i)=>i%11===0).map(a=>a.id):[],ownedStarshipIds:own?ships.filter(x=>x.eras.includes(eraId)).slice(0,2).map(x=>x.id):[],housingTierId:'spacer_berth'};
 if(own){const result=buyOrLeaseProperty(s,estate.listings[0].id,'leased');assert.ok(result.success,result.message);s=result.state;}return s;
}
async function open(state,width){
 const context=await browser.newContext({viewport:{width,height:width<600?844:950},hasTouch:width<600,reducedMotion:'reduce',serviceWorkers:'block'});
 await context.route('**/*',r=>{const url=r.request().url();if(/^(data|blob):/.test(url)||new URL(url).origin===origin)return r.continue();blocked.push(url);return r.abort();});
 await context.addInitScript(({key,state})=>{localStorage.setItem(key,JSON.stringify({slot_1:{slotId:'slot_1',updatedAt:new Date().toISOString(),state}}));localStorage.setItem('gc_nav_prefs_v2',JSON.stringify({initialized:true,lastSubTabs:{path:'supremacy'},simpleMode:false,showAllUnlocked:true}));}, {key,state});
 const page=await context.newPage();page.setDefaultTimeout(25000);page.on('pageerror',e=>errors.push(e.message));page.on('response',r=>{if(r.request().resourceType()==='image'&&r.status()>=400)broken.push(r.url()+' '+r.status());});
 await page.goto(origin+'/');await page.getByTestId('title-continue-btn').click();await page.getByTestId('life-story').waitFor();return {page,context,id:n=>page.getByTestId(n)};
}
async function tab(p,primary,sub){const prefix=p.page.viewportSize().width<600?'mobile':'desktop';await p.id(prefix+'-tab-'+primary).click();const target=p.id('life-subtab-'+sub);await p.id('life-subtab-grid').waitFor();if(!await target.isVisible()&&await p.id('life-subtab-collapse-toggle').isVisible())await p.id('life-subtab-collapse-toggle').click();await target.click();}
async function expand(loc){await loc.waitFor({state:'visible'});if(await loc.getAttribute('data-collapsed')==='true')await loc.locator(':scope > button').click();assert.equal(await loc.getAttribute('data-collapsed'),'false');}
async function image(loc,label){assert.equal(await loc.count(),1,label+' image count');await loc.scrollIntoViewIfNeeded();await loc.evaluate(async el=>{el.loading='eager';await el.decode();});const data=await loc.evaluate(el=>({w:el.naturalWidth,h:el.naturalHeight,box:el.getBoundingClientRect().width,origin:new URL(el.currentSrc||el.src).origin,src:el.currentSrc||el.src}));assert.ok(data.w>=32&&data.h>=32&&data.box>0,label+' image not decoded/visible '+JSON.stringify(data));assert.ok(data.origin===origin||data.src.startsWith('data:image/svg+xml'),label+' image must be local');return data.src;}
async function inventoryImages(shop,assets,label){
 const items=await shop.locator('img[data-testid^="inventory-art-"]').evaluateAll(async els=>Promise.all(els.map(async el=>{
  el.loading='eager';await el.decode();
  return {id:el.dataset.testid.slice('inventory-art-'.length),alt:el.alt,w:el.naturalWidth,h:el.naturalHeight,box:el.getBoundingClientRect().width,src:el.currentSrc||el.src};
 })));
 assert.deepEqual(items.map(x=>x.id).sort(),expectedIds(assets),label+' image IDs match actual catalog');
 const expected=new Map(assets.map(a=>[a.id,a.name]));
 for(const item of items){assert.equal(item.alt,expected.get(item.id),item.id+' accessible caption');assert.ok(item.w>=32&&item.h>=32&&item.box>0,item.id+' decoded visible local art');assert.ok(new URL(item.src).origin===origin||item.src.startsWith('data:image/svg+xml'),item.id+' local art');}
}
async function housing(loc,label){const art=loc.locator('[data-housing-art], [data-furnishing-art]');assert.equal(await art.count(),1,label+' scene count');await art.scrollIntoViewIfNeeded();const data=await art.evaluate(el=>({key:el.getAttribute('data-housing-art')||el.getAttribute('data-furnishing-art'),width:el.getBoundingClientRect().width,height:el.getBoundingClientRect().height,geometry:el.querySelectorAll('path,rect,polygon,circle,ellipse,line,polyline').length}));assert.ok(data.key&&data.width>0&&data.height>0&&data.geometry>=4,label+' valid scene '+JSON.stringify(data));return data.key;}
async function viewport(p){assert.ok(await p.page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'horizontal overflow');}
// The mode change resets pagination in a React effect. Wait for the first
// rendered page and each subsequent page; a transient absence of the Load
// button is not evidence that every item is already visible.
async function loadInventory(shop,rows,page,total){
 const first=Math.min(8,total);
 const waitCount=async n=>{await page.waitForFunction(({expected})=>document.querySelectorAll('[data-testid="life-shop-section"] [data-testid^="inventory-item-"]').length===expected,{expected:n});assert.equal(await rows.count(),n);};
 if(first<total)await shop.getByText('Showing '+first+' of '+total+' items',{exact:true}).waitFor();
 await waitCount(first);
 for(let count=first;count<total;count+=8){
  const next=Math.min(count+8,total);
  await shop.getByRole('button',{name:'Load '+(next-count)+' More Items',exact:true}).click();
  await waitCount(next);
 }
}
async function shopAndHousing(width){
 console.log('Opening shop and housing at '+width+'px');const p=await open(adult('age_of_rebellion',true),width);
 try{
  await tab(p,'assets','wealth');const shop=p.id('life-shop-section');await expand(shop);const rows=shop.locator('[data-testid^="inventory-item-"]');await rows.first().waitFor();
  await loadInventory(shop,rows,p.page,life.assets.length);
  assert.deepEqual((await rows.evaluateAll(els=>els.map(el=>el.dataset.testid.slice(15)).sort())),expectedIds(life.assets),'all static inventory IDs rendered');
  await inventoryImages(shop,life.assets,'all shop items');console.log(width+'px: all '+life.assets.length+' shop images decoded');
  await shop.getByRole('button',{name:'Owned',exact:true}).click();const owned=life.assets.filter((_,i)=>i%11===0);
  await loadInventory(shop,rows,p.page,owned.length);
  assert.deepEqual(await rows.evaluateAll(els=>els.map(el=>el.dataset.testid.slice(15)).sort()),expectedIds(owned));await inventoryImages(shop,owned,'owned shop items');console.log(width+'px: owned items decoded');
  await shop.getByRole('button',{name:'All',exact:true}).click();
  const venues=p.id('life-venues');await expand(venues);await p.id('venue-deed-market').waitFor();for(const v of VENUE_EMPIRE_CATALOG)await image(p.id('venue-deed-'+v.id).getByTestId('venue-art-'+v.id),'venue '+v.id);await viewport(p);
  await tab(p,'self','living');const re=p.id('real-estate-household-section');await expand(re);const prop=p.id('owned-property-'+estate.listings[0].id);await prop.waitFor();await housing(prop,'owned home');
  await p.id('open-furnish-'+estate.listings[0].id).click();for(const f of estate.furnishings)await housing(p.id('install-furnishing-'+f.id),f.name);
  await p.id('re-tab-listings').click();const listingKeys=[];for(const l of estate.listings)listingKeys.push(await housing(p.id('re-listing-'+l.id),l.name));assert.equal(new Set(listingKeys).size,estate.listings.length,'distinct listing art');
  const residence=p.page.locator('#life-residence');await expand(residence);for(const t of HOUSING_TIERS)await housing(p.id('housing-tier-'+t.id),t.name);
  await viewport(p);console.log(width+'px: '+life.assets.length+' shop, '+owned.length+' owned, '+VENUE_EMPIRE_CATALOG.length+' venues, '+estate.listings.length+' listings, '+estate.furnishings.length+' furnishings, '+HOUSING_TIERS.length+' housing tiers');
 }finally{await p.context.close();}
}
async function yard(eraId,width){
 const p=await open(adult(eraId,true),width);
 try{await tab(p,'assets','gear');const y=p.id('starships-panel');await expand(y);const expected=ships.filter(x=>x.eras.includes(eraId));assert.deepEqual(await y.locator('[data-testid^="shipyard-item-"]').evaluateAll(els=>els.map(el=>el.dataset.testid.slice(14)).sort()),expectedIds(expected));for(const ship of expected){await image(p.id('shipyard-item-'+ship.id).locator('[data-ship-model="'+ship.id+'"] img'),eraId+' '+ship.name);assert.ok(await p.id('buy-ship-btn-'+ship.id).count());}await viewport(p);console.log(width+'px '+eraId+': '+expected.length+' shipyard models');return expected.map(x=>x.id);}finally{await p.context.close();}
}
let declaredArtworkDecoded=false;
async function fleet(width){
 const s={...fleetFixture,name:'Fleet Art QA',age:38,currentJobId:'gcw_reb_alliance_general',highestRankTier:10,credits:636000,actionsRemaining:4,maxActionsPerYear:4,pendingEventId:null,pendingTransitionId:null,pendingCareerMilestoneId:null,pendingPromotionOffer:null,pendingProceduralEvent:null,pendingTurningPoint:null,activeTempEvent:null,activeInjury:null,activeSieges:[],prison:null,careerHistory:[],relationships:[],livingGalaxy5:undefined};
 const p=await open(s,width);
 try{
  const prefix=width<600?'mobile':'desktop';await p.id(prefix+'-tab-path').click();if(!await p.id('ops-desk-fleet_covert').count())await p.id('path-subtab-ops').click();await p.id('ops-desk-fleet_covert').click();await expand(p.id('career-fleet-command-section'));await p.id('fleet-subtab-armada').click();const bay=p.id('fleet-shipyard-bay');await expand(bay);
  const expected=getFleetHullCatalogForEra(s.eraId);for(const h of expected)await image(bay.locator('[data-ship-model="'+h.id+'"] img'),h.name);for(const escort of s.fleetCommand.escortShips)await image(p.id('escort-row-'+escort.id).locator('[data-ship-model="'+escort.hullId+'"] img'),escort.name);await viewport(p);
  console.log(width+'px: '+expected.length+' fleet hulls and '+s.fleetCommand.escortShips.length+' roster images');
  // Intrinsic, full-catalog source decoding is viewport-independent. Keep
  // exact visible personal/fleet row image checks at both widths above.
  if(!declaredArtworkDecoded){
    const urls=[...shipArt.flatMap(a=>[a.art,a.render]),...fleetArt.map(a=>a.render||a.art)];const result=await p.page.evaluate(async urls=>Promise.all(urls.map(async src=>{const img=new Image();img.src=new URL(src,document.baseURI).href;try{await img.decode();return {src,w:img.naturalWidth,h:img.naturalHeight};}catch(e){return {src,error:String(e)};}})),urls);
    for(const r of result)assert.ok(!r.error&&r.w>=32&&r.h>=32,JSON.stringify(r));console.log('all '+urls.length+' declared personal/fleet artwork URLs decode');
    declaredArtworkDecoded=true;
  }
 }finally{await p.context.close();}
}
try{
 browser=await chromium.launch({...(process.env.CHROME_BIN?{executablePath:process.env.CHROME_BIN}:{channel:'chrome'}),headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
 for(const w of [390,1280]){await shopAndHousing(w);const seen=new Set();for(const e of ['reign_of_empire','old_republic','new_jedi_order','high_republic','new_sith_wars','legacy_era'])for(const id of await yard(e,w))seen.add(id);assert.deepEqual([...seen].sort(),expectedIds(ships));await fleet(w);}
 assert.equal(declaredArtworkDecoded,true,'declared artwork source decode executed');
 assert.deepEqual(errors,[]);assert.deepEqual(broken,[]);console.log('Catalog artwork QA PASS; no page errors or broken image responses. Blocked unrelated network requests: '+blocked.length);
}finally{await browser?.close();await new Promise(resolve=>server.httpServer.close(resolve));}
