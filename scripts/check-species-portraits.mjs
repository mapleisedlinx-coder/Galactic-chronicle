// Exercise real creator controls for every catalog species, with local assets
// and no third-party network requests or prior player saves.
import assert from 'node:assert/strict';
import { readFile, mkdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { preview } from 'vite';
const {chromium}=createRequire(process.env.BROWSER_DEPS||import.meta.url)('playwright-core');
const eras=JSON.parse(await readFile('src/data/eras.json','utf8'));
const manifest=JSON.parse(await readFile('docs/portrait-art-assets.json','utf8')).assets;
const coverage=new Set(),newBoards=new Set();
const server=await preview({preview:{host:'127.0.0.1',port:4196,strictPort:true}});
let browser;
try{
 browser=await chromium.launch({...(process.env.CHROME_BIN?{executablePath:process.env.CHROME_BIN}:{channel:'chrome'}),headless:true,args:['--no-sandbox','--no-proxy-server','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost, EXCLUDE 127.0.0.1']});
 const page=await browser.newPage({viewport:{width:1280,height:900}});
 const errors=[]; page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/*',r=>r.request().url().startsWith('http://127.0.0.1:4196/')?r.continue():r.abort());
 await mkdir('ui-checks',{recursive:true});
 for(const eraId of ['dawn_of_jedi','clone_wars','high_republic','reign_of_empire','age_of_rebellion','new_jedi_order']){
  const era=eras.find(e=>e.id===eraId);
  await page.goto('http://127.0.0.1:4196/');
  await page.getByTestId('title-new-life-btn').click();
  await page.getByLabel('Jump to era').selectOption(eraId);
  await page.locator(`[data-livery="${era.defaultFactionId}"]`).first().click();
  await page.getByTestId('creator-next-step-btn').click();
  const step=page.getByTestId('creator-step-2');
  const avatar=page.getByTestId('creator-pass').locator('[data-portrait-mode="cinematic-webp"]');
  for(const sp of era.speciesPool){
   if(coverage.has(sp.id))continue;
   await step.getByRole('button',{name:new RegExp(`^${sp.name.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')} Lifespan`)}).click();
   const validate=async (age)=>{
    const cell=await avatar.getAttribute('data-portrait-cell');
    const lineage=await avatar.getAttribute('data-portrait-lineage');
    const src=await avatar.locator('img').first().getAttribute('src');
    const atlas=manifest.find(a=>src.endsWith(`/${a.atlas}.webp`));
    assert.equal(atlas?.rows[Number(cell.split(':')[0])],sp.id,`${sp.id}/${lineage}`);
    assert.equal(await avatar.getAttribute('data-portrait-columns'),String(atlas.columns),src);
    assert.deepEqual(await avatar.locator('img').first().evaluate(async img=>{await img.decode();return [img.naturalWidth,img.naturalHeight];}),[atlas.width,atlas.height],src);
    // Five-column droids have already reached their second wear tier at 18;
    // the legacy four-column chassis sheet remains in its first tier.
    const expected=age===18?(sp.id==='droid'?(atlas.columns===5?1:0):(atlas.columns===5?3:2)):0;
    assert.equal(Number(cell.split(':')[1]),expected,`${sp.id}/${age}`);
    if(atlas.atlas.endsWith('-ii'))newBoards.add(atlas.atlas);
    return lineage;
   };
   for(let n=0;n<12;n++){
    await page.getByTestId('character-name-input').fill(`Citizen ${n}`);
    await page.getByTestId('starting-age-0').click();
    const lineage=await validate(0);
    await page.getByTestId('starting-age-18').click();
    assert.equal(await validate(18),lineage);
    if(lineage.includes('-ii-')){await avatar.screenshot({path:`ui-checks/species-${sp.id}.png`});break;}
   }
   coverage.add(sp.id);
  }
 }
 assert.equal(coverage.size,17);
 assert.ok(newBoards.size>=8,`Expected expanded atlases, decoded ${[...newBoards]}`);
 assert.deepEqual(errors,[]);
 console.log(`Real creator decoded ${coverage.size} playable species across ${newBoards.size} new atlas boards, age 0 and 18 identity retained for every sampled individual; no page errors.`);
}finally{await browser?.close();await new Promise(resolve=>server.httpServer.close(resolve));}
