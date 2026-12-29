// Actual mobile player using only locally generated silent WAV files.
// All external network requests and service workers are blocked.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { preview } from 'vite';
const { chromium } = createRequire(process.env.BROWSER_DEPS || import.meta.url)('playwright-core');
const server = await preview({preview:{host:'127.0.0.1',port:4211,strictPort:true}});
const baseURL = 'http://127.0.0.1:4211/';
const fixture=JSON.parse(await readFile('scripts/fixtures/fleet.json','utf8'));
const save={...fixture,name:'Music QA',age:25,eraId:'age_of_rebellion',currentYear:1,currentPlanetId:'coruscant',
 factionId:'independent_civilian',alive:true,prison:null,pendingEventId:null,pendingProceduralEvent:null,pendingTransitionId:null,pendingCareerMilestoneId:null,pendingPromotionOffer:null,
 worldStory:undefined,livingGalaxy5:undefined};
const samples=8000*24;
const wav=Buffer.alloc(44+samples*2);
wav.write('RIFF');wav.writeUInt32LE(wav.length-8,4);wav.write('WAVEfmt ',8);wav.writeUInt32LE(16,16);
wav.writeUInt16LE(1,20);wav.writeUInt16LE(1,22);wav.writeUInt32LE(8000,24);wav.writeUInt32LE(16000,28);
wav.writeUInt16LE(2,32);wav.writeUInt16LE(16,34);wav.write('data',36);wav.writeUInt32LE(samples*2,40);
const files=['Silence A.wav','Silence B.wav','Silence C.wav'].map(name=>({name,mimeType:'audio/wav',buffer:wav}));
let browser;
const errors=[];
try {
 browser=await chromium.launch({...(process.env.CHROME_BIN?{executablePath:process.env.CHROME_BIN,args:['--no-sandbox','--disable-dev-shm-usage']}:{channel:'chrome'}),headless:true});
 const ctx=await browser.newContext({viewport:{width:320,height:740},hasTouch:true,reducedMotion:'reduce',serviceWorkers:'block'});
 await ctx.route('**/*',route=>{
  const url=route.request().url();
  return url.startsWith(baseURL)||url.startsWith('blob:')||url.startsWith('data:') ? route.continue() : route.abort();
 });
 const p=await ctx.newPage();p.setDefaultTimeout(15000);p.on('pageerror',e=>errors.push(e.message));
 await p.addInitScript(state=>{
  if(localStorage.getItem('galactic_chronicle_music_enabled')===null)localStorage.setItem('galactic_chronicle_music_enabled','0');
  if(!localStorage.getItem('sw_life_sim_save_slots_v2'))localStorage.setItem('sw_life_sim_save_slots_v2',JSON.stringify({slot_1:{slotId:'slot_1',updatedAt:new Date().toISOString(),state}}));
  const OriginalAudio=window.Audio;
  window.__qaMusicAudio=[];
  window.Audio=function(...args){const el=new OriginalAudio(...args);window.__qaMusicAudio.push(el);return el;};
 },save);
 const id=n=>p.getByTestId(n);
 const openCompact=async()=>{await id('music-jukebox-open-btn').click();return id('music-jukebox-popover');};
 const selection=async scope=>{
  const selected=scope.locator('button[data-testid^="music-local-"][aria-pressed="true"]');
  await selected.waitFor();
  return selected.getAttribute('data-testid');
 };
 const assertTouch=async locator=>{
  const rect=await locator.boundingBox();
  assert.ok(rect&&rect.width>=43.5&&rect.height>=43.5,`Touch target too small ${JSON.stringify(rect)}`);
 };
 const assertViewport=async popover=>{
  const rect=await popover.boundingBox();
  assert.ok(rect&&rect.x>=-1&&rect.x+rect.width<=321,`320px popover overflow ${JSON.stringify(rect)}`);
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
 };
 await p.goto(baseURL);
 let popover=await openCompact();
 await assertViewport(popover);
 const shuffle=popover.getByTestId('music-popover-shuffle-btn');
 await assertTouch(shuffle);await shuffle.click();assert.equal(await shuffle.getAttribute('aria-pressed'),'true');
 assert.equal(await p.evaluate(()=>localStorage.getItem('galactic_chronicle_music_enabled')),'0');
 await assertTouch(popover.getByTestId('music-import-local-btn'));
 await popover.getByTestId('music-local-file-input').setInputFiles(files);
 await popover.getByText('Saved on this device.',{exact:false}).waitFor();
 assert.equal(await popover.locator('button[data-testid^="music-local-local-"]').count(),3);
 const current=await selection(popover);
 const visited=new Set([current]);
 const next=popover.getByTestId('music-popover-next-btn');
 for(let i=0;i<2;i++){await next.click();const chosen=await selection(popover);assert.ok(!visited.has(chosen));visited.add(chosen);}
 assert.equal(visited.size,3);
 // Natural media end, not merely calling the engine's skip function.
 const before=await selection(popover);
 await p.waitForFunction(()=>window.__qaMusicAudio.some(a=>a.src.startsWith('blob:')&&!a.paused&&Number.isFinite(a.duration)));
 await p.evaluate(()=>{const a=window.__qaMusicAudio.find(a=>a.src.startsWith('blob:')&&!a.paused);if(!a)throw new Error('Local audio did not play');a.currentTime=a.duration-0.05;});
 await p.waitForFunction(old=>document.querySelector('button[data-testid^="music-local-"][aria-pressed="true"]')?.getAttribute('data-testid')!==old,before);
 assert.notEqual(await selection(popover),before);
 // File bytes, selected source, and shuffle preference survive reload.
 const selectedBeforeReload=await selection(popover);
 await p.reload();popover=await openCompact();
 await popover.getByText('Saved on this device.',{exact:false}).waitFor();
 assert.equal(await popover.locator('button[data-testid^="music-local-local-"]').count(),3);
 assert.equal(await selection(popover),selectedBeforeReload);
 assert.equal(await popover.getByTestId('music-popover-shuffle-btn').getAttribute('aria-pressed'),'true');
 await assertViewport(popover);
 await id('music-jukebox-open-btn').click();
 // Second entry point: in-game System menu / Audio & soundtrack panel.
 await id('title-continue-btn').click();await id('open-system-menu-btn').click();
 const section=id('menu-section-audio');await section.waitFor();
 if(await section.getAttribute('data-collapsed')==='true')await section.locator('button').first().click();
 const panel=id('music-player-panel');await panel.waitFor();
 const panelShuffle=panel.getByTestId('music-panel-shuffle-btn');
 await assertTouch(panelShuffle);assert.equal(await panelShuffle.getAttribute('aria-pressed'),'true');
 await panelShuffle.click();assert.equal(await panelShuffle.getAttribute('aria-pressed'),'false');
 const currentPanel=await selection(panel);
 await panel.getByTestId('music-panel-next-btn').click();assert.notEqual(await selection(panel),currentPanel);
 assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
 // Removing a file writes through to persistent storage.
 const removed=panel.getByRole('button',{name:'Remove Silence B.wav'});
 await assertTouch(removed);await removed.click();
 await panel.getByText('Saved on this device.',{exact:false}).waitFor();
 assert.equal(await panel.locator('button[data-testid^="music-local-local-"]').count(),2);
 await p.reload();await id('title-continue-btn').waitFor();popover=await openCompact();
 await popover.getByText('Saved on this device.',{exact:false}).waitFor();
 assert.equal(await popover.locator('button[data-testid^="music-local-local-"]').count(),2);
 assert.equal(await popover.getByTestId('music-popover-shuffle-btn').getAttribute('aria-pressed'),'false');
 assert.deepEqual(errors,[]);
 console.log('Music QA passed: 320px compact/panel touch targets, no-repeat shuffle, natural local media ending, persisted audio files & selection, persisted shuffle preference and deletion. External audio unreachable by design.');
} finally {await browser?.close();await new Promise(resolve=>server.httpServer.close(resolve));}
