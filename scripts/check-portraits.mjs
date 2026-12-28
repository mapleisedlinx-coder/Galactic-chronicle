// Real browser regression on isolated current-schema fixture; no player saves are used.
import assert from 'node:assert/strict';
import { mkdir, readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { preview } from 'vite';
const {chromium}=createRequire(process.env.BROWSER_DEPS || import.meta.url)('playwright-core');
const server=await preview({preview:{host:'127.0.0.1',port:4189,strictPort:true}});
let browser;
await mkdir('ui-checks', {recursive:true});
try {
 browser=await chromium.launch({...(process.env.CHROME_BIN ? {executablePath:process.env.CHROME_BIN} : {channel:'chrome'}),headless:true});
 const page=await browser.newPage({viewport:{width:1280,height:850}});
 const errors=[];page.setDefaultTimeout(15000);page.on('pageerror',e=>errors.push(e.message));
 const byId=id=>page.getByTestId(id);
 await page.goto('http://127.0.0.1:4189/');
 await byId('title-new-life-btn').click();
 await page.getByLabel('Jump to era').selectOption('age_of_rebellion');
 await page.locator('[data-livery="rebel_alliance"]').click();
 await byId('creator-next-step-btn').click();
 await byId('character-name-input').fill('Mira Lor');
 const avatar=byId('creator-pass').locator('[data-portrait-mode="cinematic-webp"]');
 await avatar.waitFor();
 assert.ok(await avatar.locator('img').evaluate(async img=>{await img.decode(); return img.naturalWidth===1200;}));
 await avatar.screenshot({path:'ui-checks/portrait-creator.png'});
 const life=JSON.parse(await readFile('scripts/fixtures/fleet.json','utf8'));
 life.name='Mira Lor';life.age=28;life.speciesId='twilek';life.gender='female';life.factionId='independent_civilian';life.currentJobId=null;
 life.pendingEventId=null;life.pendingPromotionOffer=null;life.pendingCareerMilestoneId=null;life.pendingTransitionId=null;
 const game=await browser.newPage({viewport:{width:390,height:844}});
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
 for(const [age,column] of [[2,0],[9,1],[16,2],[28,2],[72,3]]){
   const slider=studio.getByLabel('Preview age');
   await slider.fill(String(age));
   await game.waitForFunction(c=>document.querySelector('[data-testid="studio-portrait"]')?.getAttribute('data-portrait-cell')?.endsWith(':'+c),String(column));
   assert.equal(await portrait.getAttribute('data-portrait-lineage'),lineage);
   assert.ok(await portrait.locator('img').evaluate(async img=>{await img.decode();return img.naturalWidth===1200;}));
   await portrait.screenshot({path:'ui-checks/portrait-age-'+age+'.png'});
 }
 for(const width of [320,390,1280]){
   await game.setViewportSize({width,height:844});
   assert.ok(await game.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
   await studio.scrollIntoViewIfNeeded();
   await studio.screenshot({path:'ui-checks/portrait-studio-'+width+'.png'});
 }
 assert.deepEqual(errors,[]);
 console.log('Creator decoded a real atlas; Portrait Studio rendered stable Twi’lek identity at five ages and three widths, no errors.');
} finally {await browser?.close();await new Promise(resolve=>server.httpServer.close(resolve));}
