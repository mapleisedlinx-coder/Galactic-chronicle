import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { BASE_CATALOG } from './catalog';
import { createCharacter, migrateCharacterState } from './engine';
import { forkLife, present } from './butterfly';
import { conditions, skies, lights, keepCard, readCards, MAX_CARDS, battleCue, type Postcard, type Cue } from './immersion';
import { getActivePlayingTrack, getActiveAmbienceDef, setSelectedMusicTrack, setSelectedAmbienceBiome, setMusicContext,
  resolveAdaptiveStarWarsTrack, mountScene } from './music';
import { soundscape } from './sceneAudio';
import { landmark } from './horizonAtlas';
import { getQuickTravelSummary } from './engine';
import { ensureFrontierState, initiateHyperspaceVoyage } from './frontier';
import { buildPlanetTravelTransition } from './cinematicTransitions';
import type { GameCatalog } from './types';

const c:GameCatalog={...BASE_CATALOG,planets:JSON.parse(readFileSync('public/data/planets.json','utf8'))};
const start=()=>createCharacter(c,{name:'Lena',startingAge:18,homeworld:'Taris',eraId:'clone_wars',
  startingYear:-22,redlineStart:true,factionId:'independent_civilian'},()=>.82);
const card:Postcard={planet:'taris',year:-22,light:'Night',room:'Home',label:'Berth',sky:conditions('taris',-22).sky};
const scene:Cue={stage:'Surface',sky:'rain',light:'Dawn'};

test('each atlas entry has a consistent local forecast across negative, zero and positive years',()=>{
  const seen=new Set<string>();
  for (const p of c.planets) {
    for (const year of [-10000,-22,-21,-20,-19,0,34]) {
      const v=conditions(p.id,year);
      assert.deepEqual(v,conditions(p.id,year));
      assert.equal(v.place,landmark(p.id)?.place);
      assert.ok(lights.includes(v.light));
      assert.ok(skies[v.sky][1]);
      seen.add(v.sky);
    }
  }
  assert.equal(c.planets.length,178);
  assert.equal(seen.size,Object.keys(skies).length);
});

test('climate respects ice, storm and desert habitats and handles uncatalogued worlds',()=>{
  for (let year=-30;year<20;year++) {
    assert.ok(['snow','frost'].includes(conditions('hoth',year).sky));
    assert.ok(['squall','rain','mist'].includes(conditions('kamino',year).sky));
    assert.ok(['dust','fair'].includes(conditions('tatooine',year).sky));
  }
  assert.equal(conditions('unknown',0).place,'Landing field');
});

test('the preview follows a paid voyage into the arrival, reload and local view',()=>{
  const s=start();
  const route=ensureFrontierState(s).selectedRouteId;
  const dest=getQuickTravelSummary(s,c).entries.find(e=>e.planet.id==='kamino')!;
  const predicted=conditions(dest.planet.id,s.currentYear);
  const trip=initiateHyperspaceVoyage(s,dest.planet.id,dest.fare,route,c,()=>.82);
  assert.equal(trip.success,true);
  const after=migrateCharacterState(JSON.parse(JSON.stringify(trip.state)))!;
  const transit=buildPlanetTravelTransition({prevState:s,nextState:after,destinationPlanetId:after.currentPlanetId,farePaid:s.credits-after.credits,catalog:c});
  assert.equal(transit.originPlanetId,'taris');
  assert.equal(transit.destinationPlanetId,'kamino');
  assert.deepEqual(predicted,conditions(transit.destinationPlanetId,after.currentYear));
  assert.ok(after.credits<s.credits);
});

test('saving a postcard costs no resources, survives reload and rejects duplicates and stale locations',()=>{
  const s=start();
  const saved=keepCard(s,c,card);
  assert.equal(s.postcards,undefined);
  assert.deepEqual({...saved,postcards:undefined},{...s,postcards:undefined});
  assert.equal(keepCard(saved,c,card),saved);
  assert.equal(keepCard(s,c,{...card,planet:'kamino'}),s);
  assert.equal(keepCard(s,c,{...card,year:0}),s);
  assert.deepEqual(migrateCharacterState(JSON.parse(JSON.stringify(saved)))?.postcards,[card]);
});

test('a full album never overwrites earlier views and malformed imports are bounded',()=>{
  const s=start();
  const postcards=readCards(Array.from({length:100},(_,i)=>({...card,year:i})));
  assert.equal(postcards.length,MAX_CARDS);
  const full={...s,postcards};
  assert.equal(keepCard(full,c,card),full);
  assert.deepEqual(readCards([card,card,{...card,label:'a'.repeat(200)},{...card,planet:'__proto__'},
    {...card,sky:'__proto__' as 'rain'}]),[card]);
  assert.ok(JSON.stringify(postcards).length<2048);
});

test('branching preserves the album and independent additions',()=>{
  const original=keepCard(start(),c,card);
  const branch=forkLife(original,'slot_1',present(original),'Album',{history:'fixed'},'b')!;
  const diary=keepCard(branch,c,{...card,light:'Day'});
  assert.equal(diary.postcards!.length,2);
  assert.equal(original.postcards!.length,1);
  assert.notEqual(branch.postcards,original.postcards);
});

test('orbital battles never show ground rain and debriefs follow the outcome',()=>{
  assert.equal(battleCue(true,'kamino',-22).sky,'stars');
  assert.equal(battleCue(false,'kamino',-22).sky,'squall');
  assert.equal(battleCue(false,'kamino',-22,'victory').stage,'Victory');
  assert.equal(battleCue(true,'kamino',-22,'retreat').stage,'Return');
  assert.equal(battleCue(true,'kamino',-22,'defeat').stage,'Return');
});

test('night at home softens rain and travel, ceremony and battle have their own cues',()=>{
  const home:Cue={...scene,stage:'Home',light:'Night'};
  assert.ok(soundscape(home)[4]<soundscape(scene)[4]);
  const themes=['Home','Travel','Ground','Orbit','Ceremony','Return'].map(stage=>
    resolveAdaptiveStarWarsTrack({phase:'playing',scene:{...home,stage:stage as Cue['stage']}}));
  assert.equal(new Set(themes).size,6);
  for (const sky of Object.keys(skies)) {
    const [center,sweep,rate,pitch,gain]=soundscape({...scene,sky:sky as Cue['sky']});
    assert.ok(center>sweep && rate>0 && pitch>0 && gain<2);
  }
});

test('closing overlapping scenes restores the underlying mix, explicit choices win',async()=>{
  setSelectedMusicTrack('auto');
  setSelectedAmbienceBiome('auto');
  setMusicContext({phase:'playing',scene});
  const battle=mountScene({...scene,stage:'Ground'},40);
  const window=mountScene({...scene,stage:'Home'},10);
  await Promise.resolve();
  assert.equal(getActivePlayingTrack().id,'duel_of_the_fates');
  battle();
  await Promise.resolve();
  assert.equal(getActivePlayingTrack().id,'force_theme');
  setSelectedMusicTrack('main_title');
  setSelectedAmbienceBiome('desert_wind');
  assert.equal(getActivePlayingTrack().id,'main_title');
  assert.equal(getActiveAmbienceDef().id,'desert_wind');
  window();
  await Promise.resolve();
  setSelectedMusicTrack('auto');
  setSelectedAmbienceBiome('auto');
  assert.equal(getActiveAmbienceDef().id,'ocean_rain');
  setMusicContext({phase:'title'});
  assert.equal(getActivePlayingTrack().id,'main_title');
});
