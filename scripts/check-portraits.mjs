// Real browser regression on isolated current-schema fixture; no player saves are used.
import assert from 'node:assert/strict';
import { mkdir, readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { preview } from 'vite';
const {chromium}=createRequire(process.env.BROWSER_DEPS || import.meta.url)('playwright-core');
const artifactDir = process.env.GC_BROWSER_ARTIFACT_DIR || 'ui-checks';
const manifest=JSON.parse(await readFile('docs/portrait-art-assets.json','utf8')).assets;
async function assertAtlas(avatar){
 const img=avatar.locator('[data-testid="cinematic-face"] img').first();
 const src=await img.getAttribute('src');
 const atlas=manifest.find(a=>src?.endsWith('/'+a.atlas+'.webp'));
 assert.ok(atlas,`Unknown portrait atlas: ${src}`);
 assert.equal(await avatar.getAttribute('data-portrait-columns'),String(atlas.columns),src);
 assert.equal(atlas.width,atlas.columns*300,src);
 assert.deepEqual(await img.evaluate(async el=>{await el.decode();return [el.naturalWidth,el.naturalHeight];}),[atlas.width,atlas.height],src);
 const [row,column]=(await avatar.getAttribute('data-portrait-cell')).split(':').map(Number);
 assert.equal(atlas.rows[row],await avatar.getAttribute('data-species'),src);
 assert.ok(column>=0&&column<atlas.columns,`Invalid cell ${row}:${column} in ${src}`);
 assert.equal(await img.evaluate(el=>el.style.width),`${atlas.columns*100}%`,src);
 assert.equal(await img.evaluate(el=>el.style.left),`${-column*100}%`,src);
 return atlas;
}

const server=await preview({preview:{host:'127.0.0.1',port:4189,strictPort:true}});
let browser;
await mkdir(artifactDir, {recursive:true});
try {
 browser=await chromium.launch({...(process.env.CHROME_BIN ? {executablePath:process.env.CHROME_BIN} : {channel:'chrome'}),headless:true,args:['--no-proxy-server','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost, EXCLUDE 127.0.0.1']});
 const page=await browser.newPage({viewport:{width:1280,height:850}});
 const errors=[]; await page.route('**/*',route=> /^http:\/\/127\.0\.0\.1:4189\//.test(route.request().url())?route.continue():route.abort()); page.setDefaultTimeout(15000);page.on('pageerror',e=>errors.push(e.message));
 const byId=id=>page.getByTestId(id);
 await page.goto('http://127.0.0.1:4189/');
 await byId('title-new-life-btn').click();
 await page.getByLabel('Jump to era').selectOption('age_of_rebellion');
 await page.locator('[data-livery="rebel_alliance"]').click();
 await byId('creator-next-step-btn').click();
 await byId('character-name-input').fill('Mira Lor');
 const avatar=byId('creator-pass').locator('[data-portrait-mode="cinematic-webp"]');
 await avatar.waitFor();
 const creatorAtlas=await assertAtlas(avatar);
 assert.equal(creatorAtlas.columns,5,'Creator must use the remade five-stage human art');
 await avatar.screenshot({path:artifactDir+'/portrait-creator.png'});
 const life=JSON.parse(await readFile('scripts/fixtures/fleet.json','utf8'));
 life.name='Mira Lor';life.age=28;life.speciesId='twilek';life.gender='female';life.factionId='independent_civilian';life.currentJobId=null;
 life.pendingEventId=null;life.pendingPromotionOffer=null;life.pendingCareerMilestoneId=null;life.pendingTransitionId=null;
 const game=await browser.newPage({viewport:{width:390,height:844}});
 await game.route('**/*',route=> /^http:\/\/127\.0\.0\.1:4189\//.test(route.request().url())?route.continue():route.abort());
 game.setDefaultTimeout(15000);game.on('pageerror',e=>errors.push(e.message));
 await game.addInitScript(state=>{const key='sw_life_sim_save_slots_v2';if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify({slot_1:{slotId:'slot_1',updatedAt:new Date().toISOString(),state}}));},life);
 await game.goto('http://127.0.0.1:4189/');
 await game.getByTestId('title-continue-btn').click();
 const brief=game.getByTestId('daily-hub-brief-toggle');
 if(await brief.getAttribute('aria-expanded')==='false') await brief.click();
 const studio=game.getByTestId('portrait-studio');
 await studio.locator('summary').click();
 const portrait=game.getByTestId('studio-portrait');
 await portrait.waitFor();
 const lineage=await portrait.getAttribute('data-portrait-lineage');
 assert.equal(lineage,'lekku-1');
 const studioAtlas=await assertAtlas(portrait);
 assert.equal(studioAtlas.columns,5,'Twi’lek must use the remade five-stage art');
 for(const [age,column] of [[2,0],[9,1],[16,2],[28,3],[72,4]]){
   const slider=studio.getByLabel('Preview age');
   await slider.fill(String(age));
   await game.waitForFunction(c=>document.querySelector('[data-testid="studio-portrait"]')?.getAttribute('data-portrait-cell')?.endsWith(':'+c),String(column));
   assert.equal(await portrait.getAttribute('data-portrait-lineage'),lineage);
   await assertAtlas(portrait);
   await portrait.screenshot({path:artifactDir+'/portrait-age-'+age+'.png'});
 }
 for(const [stage,column] of [['infant',0],['child',1],['teen',2],['adult',3],['elder',4]]){
   const preset=studio.getByTestId('studio-stage-'+stage);
   await preset.click();
   await game.waitForFunction(c=>document.querySelector('[data-testid="studio-portrait"]')?.getAttribute('data-portrait-cell')?.endsWith(':'+c),String(column));
   assert.equal(await preset.getAttribute('aria-pressed'),'true');
   assert.equal(await portrait.getAttribute('data-portrait-lineage'),lineage);
   await assertAtlas(portrait);
 }
 for(const width of [320,390,1280]){
   await game.setViewportSize({width,height:844});
   assert.ok(await game.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
   await studio.scrollIntoViewIfNeeded();
   await studio.screenshot({path:artifactDir+'/portrait-studio-'+width+'.png'});
 }
 // Real Hutt role from the Mandalorian Wars, whose era prefix formerly
 // selected a Mandalorian T-visor instead of a spice runner.
 const hutt={...life,name:'Tala Venn',age:26,speciesId:'human',speciesName:'Human',eraId:'mandalorian_wars',currentYear:-3968,
   factionId:'hutt_cartel',currentJobId:'mandalorian_wars_uw_shadow_vigo_t1',currentPlanetId:'nar_shaddaa',homeworldId:'nar_shaddaa'};
 const rolePage=await browser.newPage({viewport:{width:390,height:844}});
 await rolePage.route('**/*',route=> /^http:\/\/127\.0\.0\.1:4189\//.test(route.request().url())?route.continue():route.abort());
 rolePage.on('pageerror',e=>errors.push(e.message));
 await rolePage.addInitScript(state=>{localStorage.setItem('sw_life_sim_save_slots_v2',JSON.stringify({slot_1:{slotId:'slot_1',updatedAt:new Date().toISOString(),state}}));},hutt);
 await rolePage.goto('http://127.0.0.1:4189/');
 await rolePage.getByTestId('title-continue-btn').click();
 const header=rolePage.getByTestId('header-character-avatar');
 await header.waitFor();
 assert.equal(await header.getAttribute('data-portrait-mode'),'cinematic-webp');
 assert.equal(await header.getAttribute('data-job-costume'),'shadow_freight');
 const roleBrief=rolePage.getByTestId('daily-hub-brief-toggle');
 if(await roleBrief.getAttribute('aria-expanded')==='false') await roleBrief.click();
 const roleStudio=rolePage.getByTestId('portrait-studio');
 await roleStudio.locator('summary').click();
 const rolePortrait=rolePage.getByTestId('studio-portrait');
 await rolePortrait.waitFor();
 assert.equal(await rolePortrait.getAttribute('data-portrait-lineage'),await header.getAttribute('data-portrait-lineage'));
 assert.equal(await rolePortrait.getAttribute('data-job-costume'),'shadow_freight');
 assert.ok(await rolePortrait.locator('[data-portrait-costume-art]').evaluate(async img=>{await img.decode();return img.naturalWidth===300;}));
 for(const [width,height] of [[320,720],[390,844],[690,844],[844,690],[1280,850]]){
   await rolePage.setViewportSize({width,height});
   assert.ok(await rolePage.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
   await rolePortrait.scrollIntoViewIfNeeded();
   await rolePortrait.screenshot({path:artifactDir+'/portrait-spice-runner-'+width+'.png'});
 }
 const roleLineage=await rolePortrait.getAttribute('data-portrait-lineage');
 await roleStudio.getByLabel('Preview outfit').selectOption('beskar_kit');
 await rolePage.waitForFunction(()=>document.querySelector('[data-testid="studio-portrait"]')?.getAttribute('data-portrait-mode')==='helmet-webp');
 assert.ok(await rolePortrait.locator('img[data-helmet-art="mandalorian"]').evaluate(async img=>{await img.decode();return img.naturalWidth===300;}));
 await roleStudio.getByLabel('Preview outfit').selectOption('faction_default');
 await rolePage.waitForFunction(()=>document.querySelector('[data-testid="studio-portrait"]')?.getAttribute('data-job-costume')==='shadow_freight');
 assert.equal(await rolePortrait.getAttribute('data-portrait-lineage'),roleLineage);
 // Real age-eligible clone service, despite chronological age ten, and
 // Imperial career card use the exact current era/job and raster helmets.
 const cloneLife={...life,name:'CL-8021',age:10,speciesId:'clone',speciesName:'Clone',gender:'male',
   eraId:'clone_wars',currentYear:-20,factionId:'galactic_republic',currentJobId:'cw_rep_clone_trooper',highestRankTier:1,currentPlanetId:'kamino',
   pendingEventId:null,pendingTransitionId:null,pendingPromotionOffer:null,pendingCareerMilestoneId:null};
 const military=await browser.newPage({viewport:{width:390,height:844}});
 await military.route('**/*',route=> /^http:\/\/127\.0\.0\.1:4189\//.test(route.request().url())?route.continue():route.abort());
 military.on('pageerror',e=>errors.push(e.message));
 await military.addInitScript(state=>{localStorage.setItem('sw_life_sim_save_slots_v2',JSON.stringify({slot_1:{slotId:'slot_1',updatedAt:new Date().toISOString(),state}}));},cloneLife);
 await military.goto('http://127.0.0.1:4189/');await military.getByTestId('title-continue-btn').click();
 const cloneHeader=military.getByTestId('header-character-avatar');await cloneHeader.waitFor();
 assert.equal(await cloneHeader.getAttribute('data-portrait-mode'),'helmet-webp');
 assert.equal(await cloneHeader.getAttribute('data-helmet-art'),'clone_phase2');
 assert.ok(await cloneHeader.locator('img[data-helmet-art="clone_phase2"]').evaluate(async img=>{await img.decode();return img.naturalWidth===300;}));
 const adultMilitary={...life,name:'Cato Venn',speciesId:'human',speciesName:'Human',age:27,factionId:'galactic_empire',currentJobId:'gcw_imp_stormtrooper',eraId:'age_of_rebellion',currentYear:0,currentPlanetId:'coruscant'};
 const board=await browser.newPage({viewport:{width:390,height:844}});
 await board.route('**/*',route=> /^http:\/\/127\.0\.0\.1:4189\//.test(route.request().url())?route.continue():route.abort());board.on('pageerror',e=>errors.push(e.message));
 await board.addInitScript(state=>{localStorage.setItem('sw_life_sim_save_slots_v2',JSON.stringify({slot_1:{slotId:'slot_1',updatedAt:new Date().toISOString(),state}}));},adultMilitary);
 await board.goto('http://127.0.0.1:4189/');await board.getByTestId('title-continue-btn').click();
 const soldier=board.getByTestId('header-character-avatar');await soldier.waitFor();
 assert.equal(await soldier.getAttribute('data-helmet-art'),'imperial');assert.ok(await soldier.locator('img[data-helmet-art="imperial"]').evaluate(async img=>{await img.decode();return img.naturalWidth===300;}));
 await board.getByTestId('mobile-tab-path').click();await board.getByTestId('path-subtab-jobs').click();
 const registry=board.getByTestId('career-registry-section');await registry.waitFor();if(await registry.getAttribute('data-collapsed')==='true')await registry.locator('button').first().click();
 await board.getByTestId('job-scope-all').click();
 await board.getByTestId('job-faction-select').selectOption('galactic_empire');
 await board.getByRole('searchbox',{name:'Search career registry'}).fill('Imperial Stormtrooper Private');
 const storm=board.getByTestId('job-card-gcw_imp_stormtrooper');await storm.waitFor();await storm.scrollIntoViewIfNeeded();
 const cardArt=storm.locator(':scope > summary img');assert.ok(await cardArt.evaluate(async img=>{await img.decode();return img.naturalWidth===300&&img.src.endsWith('/imperial.webp');}));
 for(const [width,height] of [[320,720],[390,844],[690,844],[844,690],[1280,850]]){
   await board.setViewportSize({width,height});assert.ok(await board.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
   await storm.scrollIntoViewIfNeeded();await storm.screenshot({path:artifactDir+'/portrait-military-job-'+width+'.png'});
 }
 assert.deepEqual(errors,[]);
 console.log('Creator decoded a real atlas; Portrait Studio rendered stable Twi’lek identity at five ages and three widths; Hutt spice runner correctly wore a decoded cinematic costume at five mobile/Fold/desktop widths and deliberate Beskar preview kept stable identity; age-eligible clone service and Imperial stormtrooper real role-card art decoded on five widths, no errors.');
} finally {await browser?.close();await new Promise(resolve=>server.httpServer.close(resolve));}
