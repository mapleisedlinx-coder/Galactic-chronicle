// Verify the public build at the GitHub Pages project subpath, with no external requests.
// The only audio test input is a local silent WAV generated below.
import assert from 'node:assert/strict';
import {readFile,stat} from 'node:fs/promises';
import {createServer} from 'node:http';
import {resolve,extname,sep} from 'node:path';
import {createRequire} from 'node:module';
const {chromium}=createRequire(process.env.BROWSER_DEPS||import.meta.url)('playwright-core');
const prefix='/Galactic-chronicle/';
const root=resolve('dist');
const mime={'.html':'text/html','.js':'application/javascript','.css':'text/css','.json':'application/json','.webmanifest':'application/manifest+json','.png':'image/png','.webp':'image/webp','.svg':'image/svg+xml','.jpg':'image/jpeg','.woff2':'font/woff2','.ico':'image/x-icon'};
const server=createServer(async(req,res)=>{
 try{
  const pathname=new URL(req.url,'http://127.0.0.1').pathname;
  if(!pathname.startsWith(prefix)){res.writeHead(404);res.end();return;}
  const rest=decodeURIComponent(pathname.slice(prefix.length))||'index.html';
  const file=resolve(root,rest);
  if(!file.startsWith(root+sep)||(await stat(file)).isDirectory()){res.writeHead(404);res.end();return;}
  res.setHeader('content-type',mime[extname(file)]||'application/octet-stream');
  res.end(await readFile(file));
 }catch{res.writeHead(404);res.end();}
});
await new Promise(r=>server.listen(4216,'127.0.0.1',r));
let browser;
const url='http://127.0.0.1:4216'+prefix;
const errors=[],media=[];
try{
 browser=await chromium.launch({...(process.env.CHROME_BIN?{executablePath:process.env.CHROME_BIN,args:['--no-sandbox','--disable-dev-shm-usage']}:{channel:'chrome'}),headless:true});
 const ctx=await browser.newContext({viewport:{width:1440,height:900},serviceWorkers:'block'});
 await ctx.route('**/*',r=>{
  const u=r.request().url();
  if(u.startsWith(url)||/^(data|blob):/.test(u))return r.continue();
  if(r.request().resourceType()==='media')media.push(u);
  return r.abort();
 });
 const p=await ctx.newPage();p.setDefaultTimeout(30000);p.on('pageerror',e=>errors.push(e.message));
 await p.addInitScript(()=>{const AudioConstructor=window.Audio;window.__qaAudio=[];window.Audio=function(...args){const a=new AudioConstructor(...args);window.__qaAudio.push(a);return a;};});
 const id=n=>p.getByTestId(n);
 await p.goto(url);
 await id('title-new-life-btn').waitFor(); // no identity gate, login or account
 assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
 await id('music-jukebox-open-btn').click();
 const pop=id('music-jukebox-popover');await pop.waitFor();
 assert.equal(await pop.getByTestId('popover-mode-movie-ost-btn').count(),0);
 assert.equal(await pop.getByTestId('popover-mode-holo-synth-btn').count(),0);
 assert.match(await pop.innerText(),/My Soundtrack/);
 const frames=8000*3;const wav=Buffer.alloc(44+frames*2);
 wav.write('RIFF');wav.writeUInt32LE(wav.length-8,4);wav.write('WAVEfmt ',8);wav.writeUInt32LE(16,16);wav.writeUInt16LE(1,20);wav.writeUInt16LE(1,22);wav.writeUInt32LE(8000,24);wav.writeUInt32LE(16000,28);wav.writeUInt16LE(2,32);wav.writeUInt16LE(16,34);wav.write('data',36);wav.writeUInt32LE(frames*2,40);
 await pop.getByTestId('music-local-file-input').setInputFiles({name:'Local test silence.wav',mimeType:'audio/wav',buffer:wav});
 await pop.getByText('Saved on this device.',{exact:false}).waitFor();
 await p.waitForFunction(()=>window.__qaAudio.some(a=>a.src.startsWith('blob:')&&!a.paused));
 assert.deepEqual(media,[]);
 // Enter an existing fresh disposable character, using browser storage, not an account.
 const fixture=JSON.parse(await readFile('scripts/fixtures/fleet.json','utf8'));
 const state={...fixture,name:'Desktop QA',age:25,activeInjury:null,pendingEventId:null,pendingCareerMilestoneId:null,pendingPromotionOffer:null,pendingTransitionId:null,pendingProceduralEvent:null};
 await p.evaluate(s=>localStorage.setItem('sw_life_sim_save_slots_v2',JSON.stringify({slot_1:{slotId:'slot_1',updatedAt:new Date().toISOString(),state:s}})),state);
 await p.reload();await id('title-continue-btn').click();
 await id('desktop-tab-galaxy').click();await id('factions-subtab-holomap').click();await id('galaxy-map-panel').waitFor();
 assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
 await p.reload();await id('title-continue-btn').click();
 assert.match(await p.locator('body').innerText(),/Desktop QA/);
 assert.deepEqual(media,[]);assert.deepEqual(errors,[]);
 await ctx.close();
 console.log('Public web build passed: project subpath, desktop, anonymous launch, browser saves and user-local soundtrack.');
}finally{await browser?.close();await new Promise(r=>server.close(r));}
