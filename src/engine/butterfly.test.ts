import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { BASE_CATALOG } from './catalog';
import { createCharacter, loadGameState, migrateCharacterState, ageUpYear } from './engine';
import { forkLife, historyMode, present, readTimeline, recordAnswer, remember, storyDecision } from './butterfly';
import { ensureLivingGalaxy5, resolveLivingGalaxy5Decision, tickLivingGalaxy5Year } from './livingGalaxy5';
import { startPlanetaryConquest } from './sagaExpansionEngine';
import { stepAnnualSectorSieges } from './sandboxFeatures';
import { getCanonFlashpointsForCharacter } from './canonDivergence';
import { clearInMemorySaveCacheForTests, getActiveSaveSlotId, insertTimeline, loadRawStateFromSlot,
  saveCharacterToSlot, SAVE_SLOT_IDS, SAVE_SLOTS_STORAGE_KEY, setActiveSaveSlotId, LEGACY_SAVE_STORAGE_KEY,
  exportCharacterSaveJson, parseImportedSaveJson } from './saveSlots';
import type { CharacterState as Life, GameCatalog } from './types';

const c: GameCatalog = { ...BASE_CATALOG,
  planets: JSON.parse(readFileSync('public/data/planets.json', 'utf8')),
  jobs: JSON.parse(readFileSync('public/data/jobs_clone_wars.json', 'utf8')) };
function start() {
  return createCharacter(c, { name:'Rin', eraId:'clone_wars', factionId:'galactic_republic',
    homeworld:'Corellia', startingAge:18, startingYear:-22, livingGalaxy:true }, () => 0.45);
}
const fork = (s: Life) => forkLife(s, 'slot_1', present(s), 'Other life', {history:'adaptive'}, 'other')!;
async function storage(run: (data: Map<string,string>) => Promise<void>) {
  const root = globalThis as unknown as {window?:unknown};
  const prev = root.window;
  const data = new Map<string,string>();
  clearInMemorySaveCacheForTests();
  root.window = { localStorage: { getItem: (k:string) => data.get(k) ?? null,
    setItem: (k:string, v:string) => data.set(k,v), removeItem: (k:string) => data.delete(k) } };
  try { await run(data); } finally {
    clearInMemorySaveCacheForTests();
    if (prev === undefined) delete root.window;
    else root.window = prev;
  }
}

test('replaying a blockade changes the outcome, witness and tribunal while preserving the later original', () => {
  const base = {...start(), age:24, credits:4000, livingGalaxy5:undefined,
    currentJobId:c.jobs.find(j => /officer|trooper|pilot|navy|captain|commander|guard/i.test(j.title))!.id};
  const s = {...base, livingGalaxy5:ensureLivingGalaxy5(base,c,()=>0.4)};
  const obey = resolveLivingGalaxy5Decision(s,'follow_orders',c,()=>0.2).state;
  const p = storyDecision(s,obey)!;
  const original = ageUpYear(obey,c,()=>0.4);
  const frozen = structuredClone(original);
  const branch = forkLife(original,'slot_1',{before:s,point:{...p, year:s.currentYear,age:s.age}},
    'The rescue',{history:'adaptive'},'rescue')!;
  const restored = migrateCharacterState(JSON.parse(JSON.stringify(branch)))!;
  assert.equal(restored.livingGalaxy5!.activeBeat!.id,p.key);
  assert.equal(restored.age,24);
  const rescue = resolveLivingGalaxy5Decision(restored,'attempt_rescue',c,()=>0.2).state;
  const answer = recordAnswer(rescue,storyDecision(restored,rescue)!);
  assert.notEqual(answer.timeline?.answer,p.choice);
  assert.ok(answer.timeline?.answer);
  assert.ok(answer.pendingCourtMartial);
  assert.equal(obey.pendingCourtMartial ?? null,null);
  const witness = (life:Life) => life.livingGalaxy5!.npcs.find(n=>n.role==='civilian_witness')!.trust;
  assert.ok(witness(answer)>witness(obey));
  assert.equal(ageUpYear(answer,c,()=>0.4).livingGalaxy5?.activeBeat?.stage,'tribunal_aftermath');
  assert.deepEqual(original,frozen);
});

test('four checkpoints are bounded per owner, deduplicated and separate from character saves',()=>{
  const s=start();
  let a = remember(undefined,present(s));
  for(let i=1;i<=8;i++) a=remember(a,present({...s,currentYear:i}));
  a=remember(a,present({...s,currentYear:8}));
  assert.deepEqual(a.points.map(v=>v.point.year),[8,7,6,5]);
  const branch=fork(s);
  assert.equal(remember(a,present(branch)).points.length,1);
  assert.equal(JSON.stringify(branch).includes('"before":'),false);
  const exported=parseImportedSaveJson(exportCharacterSaveJson(branch));
  assert.deepEqual(migrateCharacterState(exported.state!)?.timeline,branch.timeline);
});

test('sandbox changes only the child and respects attribute caps',()=>{
  const s=start();
  const orig=structuredClone(s);
  const setup={credits:100000,talent:'combat' as const,difficulty:'survival' as const,instability:3};
  const b=forkLife(s,'slot_1',present(s),'  Rise  ',{history:'free',...setup},'a')!;
  assert.equal(b.timeline?.name,'Rise');
  assert.equal(b.credits,s.credits+100000);
  assert.ok(b.stats.combat>=s.stats.combat && b.stats.combat<=s.stats.combat+20);
  assert.equal(b.sandboxRules?.difficulty,'survival');
  const h=forkLife(s,'slot_1',present(s),'Origin',{history:'fixed',...setup},'b')!;
  assert.equal(historyMode(h),'fixed');
  assert.equal(h.credits,s.credits);
  assert.deepEqual(h.stats,s.stats);
  b.world!.firms.length=3;
  assert.deepEqual(s,orig);
});

test('stale, cross-life, corrupt and restricted branches are rejected',()=>{
  const s=start(), b=fork(s);
  assert.equal(readTimeline({...b.timeline!,point:null as any}),undefined);
  assert.equal(readTimeline({...b.timeline!,id:s.id}),undefined);
  assert.equal(forkLife(b,'slot_2',present(s),'bad',{history:'adaptive'},'x'),undefined);
  assert.equal(forkLife({...s,id:'alien'},'slot_1',present(s),'bad',{history:'adaptive'},'x'),undefined);
  assert.equal(fork({...s,sandboxRules:{ironman:true}}),undefined);
  assert.equal(fork({...s,sandboxRules:{challenge:0}}),undefined);
  assert.equal(fork({...s,alive:false}),undefined);
  assert.equal(forkLife({...s,alive:false},'slot_1',present(s),'Past',{history:'fixed'},'past')?.alive,true);
});

test('only the shared decision fills the answer, including year zero',()=>{
  const s={...start(),currentYear:0};
  const point={...present(s).point,kind:'Event' as const,key:'gold',choice:'Take it'};
  const b=forkLife(s,'slot_1',{point,before:s},'Gift',{history:'adaptive'},'gift')!;
  assert.equal(recordAnswer(b,{...point,key:'silver'}),b);
  const answered=recordAnswer(b,{...point,choice:'Give it away'});
  assert.equal(confirmed(confirmed(answered)).timeline?.answer,'Give it away');
  function confirmed(life:Life) { return recordAnswer(life,point); }
});

test('creating and playing a child preserves source bytes and never selects or replaces occupied slots',()=>storage(async data=>{
  const s=start(), b=fork(s);
  saveCharacterToSlot(s,'slot_1');
  const original=()=>JSON.stringify(JSON.parse(data.get(SAVE_SLOTS_STORAGE_KEY)!).slot_1);
  const initial=original();
  assert.equal(await insertTimeline('slot_1','slot_1',b),false);
  assert.equal(await insertTimeline('slot_1','slot_2',b),true);
  assert.equal(getActiveSaveSlotId(),'slot_1');
  assert.equal(await insertTimeline('slot_1','slot_2',b),false);
  assert.equal(loadGameState('slot_3'),null);
  setActiveSaveSlotId('slot_2');
  saveCharacterToSlot({...loadGameState()!,credits:5});
  assert.equal(loadGameState('slot_2')!.credits,5);
  assert.equal(original(),initial);
  assert.equal(await insertTimeline('slot_1','slot_3',b),false);
  for(const id of SAVE_SLOT_IDS.slice(2)) saveCharacterToSlot(start(),id);
  setActiveSaveSlotId('slot_1');
  for(const id of SAVE_SLOT_IDS) assert.equal(await insertTimeline('slot_1',id,b),false);
  assert.equal(original(),initial);
}));

test('quota failures leave a legacy-only source intact, and retry promotes it safely',()=>storage(async data=>{
  const s=start(), b=fork(s);
  data.set(LEGACY_SAVE_STORAGE_KEY,JSON.stringify(s));
  const set=window.localStorage.setItem;
  window.localStorage.setItem=()=>{throw new Error('quota');};
  assert.equal(await insertTimeline('slot_1','slot_2',b),false);
  assert.equal(loadRawStateFromSlot('slot_2'),null);
  assert.equal(data.get(LEGACY_SAVE_STORAGE_KEY),JSON.stringify(s));
  window.localStorage.setItem=set;
  assert.equal(await insertTimeline('slot_1','slot_2',b),true);
  assert.equal(loadGameState('slot_1')?.id,s.id);
  assert.equal(loadGameState('slot_2')?.timeline?.id,'other');
}));

test('Historical mode keeps a successful uprising local and rejects canon rewrites',()=>{
  // This late-life stage opens at 40; use an eligible character rather than a stale youth beat.
  const s={...start(),age:40};
  const beat=s.livingGalaxy5!.activeBeat!;
  beat.stage='rebellion_ask';
  beat.choices[0].id='back_rebellion';
  s.credits=5000;
  const h=forkLife(s,'slot_1',present(s),'Stable',{history:'fixed'},'stable')!;
  const res=resolveLivingGalaxy5Decision(h,'back_rebellion',c);
  assert.ok(res.resolved);
  assert.equal(res.state.credits,3800);
  assert.deepEqual(res.state.galacticState?.planetControlOverrides,s.galacticState?.planetControlOverrides);
  assert.notDeepEqual(resolveLivingGalaxy5Decision(s,'back_rebellion',c).state.galacticState?.planetControlOverrides,
    s.galacticState?.planetControlOverrides);
  assert.match(startPlanetaryConquest(h,c,'taris').message,/historical borders/);
  assert.ok(getCanonFlashpointsForCharacter(h,c).every(v=>!v.eligible));
});

test('a siege and government shift still have local effects but cannot annex a fixed world',()=>{
  const s=start();
  s.activeSieges=[{planetId:'corellia',planetName:'Corellia',attackerFactionId:'cis',defenderFactionId:'galactic_republic',
    yearsActive:2,warfrontProgress:99,intensity:1}] as Life['activeSieges'];
  const h=forkLife(s,'slot_1',present(s),'Stable',{history:'fixed'},'stable')!;
  const siege=(v:Life)=>stepAnnualSectorSieges(v,c,v.currentYear+1,19,()=>0.99);
  assert.equal(siege(s).planetControlOverrides.corellia,'cis');
  assert.equal(siege(h).planetControlOverrides.corellia,undefined);
  assert.match(siege(h).logEntries[0].title,/Armistice/);
  const step=(v:Life)=>tickLivingGalaxy5Year(v,{...v,currentYear:v.currentYear+1,age:19},c,()=>0.65);
  assert.deepEqual(step(h).galacticState?.planetControlOverrides,h.galacticState?.planetControlOverrides);
});
