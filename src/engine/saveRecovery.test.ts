import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import type { CharacterState, EventData } from './types';
import { BASE_CATALOG } from './catalog';
import { buildCatalogForEra } from './testCatalog';
import { importGameStateFromJson, migrateCharacterState } from './simulation/saveGame';
import { parseImportedSaveJson } from './saves/importSave';
import { inspectDynastyBackupBundle, restoreFullDynastyBundle } from './saves/backups';
import { loadRawStateFromSlot, saveCharacterToSlot } from './saves/slots';
import { pendingEventForState, recoverPendingDecisions } from './saves/pendingDecisions';
import { ageUpYear } from './simulation/advanceYear';
import { createCharacter } from './simulation/characterCreation';
import { getBlueOptionsForEvent } from './chronicle/blueOptions';
import { resolveEventChoice } from './simulation/eventChoices';
import { generateProceduralAlternateEra } from './governance/alternateEras';

const raw = JSON.parse(readFileSync('scripts/fixtures/fleet.json', 'utf8')) as CharacterState;
const catalog = buildCatalogForEra(raw.eraId);

test('malformed imports return an error, not an exception or an unplayable character', () => {
  for (const corrupt of [
    { pendingEventId: 42 },
    { homeworld: 123, birthPlanetId: null, currentPlanetId: null },
    { pendingTransitionId: [] },
    { pendingCareerMilestoneId: { id: 'invalid' } },
    { pendingProceduralEvent: { id: 'bad', choices: null } },
    { careerHistory: [{ jobId: 15 }] },
    { version: 999 },
    { eraId: 'unknown-era' },
    { galacticState:{...raw.galacticState,activeAlternateEra:{
      id:'bad',proceduralEvents:[],proceduralJobs:[{id:'alt_sovereign_fake',title:'Fake',rankLabel:'Tier X'}],
    }} },
  ]) {
    const bad = { ...raw, ...corrupt } as unknown as CharacterState;
    const json = JSON.stringify(bad);
    assert.equal(importGameStateFromJson(json).success, false, JSON.stringify(corrupt));
    assert.equal(migrateCharacterState(bad), null, JSON.stringify(corrupt));
  }
  assert.equal(importGameStateFromJson(JSON.stringify({name:'Incomplete', eraId:raw.eraId, age:24, stats:{}})).success,false);
  assert.equal(parseImportedSaveJson(JSON.stringify(raw)).success, true);
  assert.equal(importGameStateFromJson(JSON.stringify(raw)).success, true);
});

test('bad slot in an archive is rejected before changing any slot', () => {
  const originalWindow = globalThis.window;
  const storage = new Map<string,string>();
  Object.defineProperty(globalThis, 'window', { configurable:true, value: {
    localStorage: {
      getItem:(key:string)=>storage.get(key)??null,
      setItem:(key:string,value:string)=>storage.set(key,value),
      removeItem:(key:string)=>storage.delete(key),
    },
  } });
  try {
    saveCharacterToSlot(raw, 'slot_1');
    const before = new Map(storage);
    const alternate = generateProceduralAlternateEra(raw,catalog);
    const invalidJob = {...alternate.proceduralJobs[0],era:undefined,salary:'NaN'};
    const malformed = {...raw,galacticState:{...raw.galacticState,activeAlternateEra:{
      ...alternate,proceduralJobs:[invalidJob],
    }}};
    assert.equal(importGameStateFromJson(JSON.stringify(malformed)).success,false);
    assert.equal(inspectDynastyBackupBundle(JSON.stringify(malformed)).valid,false);
    assert.equal(restoreFullDynastyBundle(JSON.stringify(malformed),'slot_1').success,false);
    const backup = JSON.stringify({format:'galactic-chronicle-bundle', slots:{
      slot_1:{...raw,name:'Would overwrite'},
      slot_2:{...raw,careerHistory:[{jobId:99}]},
    }});
    assert.equal(inspectDynastyBackupBundle(backup).valid, false);
    assert.equal(restoreFullDynastyBundle(backup,'slot_1').success, false);
    assert.equal(loadRawStateFromSlot('slot_1')?.name, raw.name);
    assert.equal(inspectDynastyBackupBundle(JSON.stringify({...raw,galacticState:{
      ...raw.galacticState,activeAlternateEra:alternate,
    }})).valid,true);
    assert.deepEqual(storage,before);
  } finally {
    if (originalWindow === undefined) Reflect.deleteProperty(globalThis,'window');
    else Object.defineProperty(globalThis, 'window', {configurable:true,value:originalWindow});
  }
});

test('orphan event, transition and milestone release the blocker only after the correct catalog hydrates', () => {
  const state = migrateCharacterState({...raw,pendingEventId:'removed_old_event',pendingTransitionId:'removed_transition',pendingCareerMilestoneId:'removed_milestone'})!;
  assert.equal(state.pendingEventId, 'removed_old_event');
  assert.equal(recoverPendingDecisions(state, BASE_CATALOG, raw.eraId).state, state);
  assert.equal(recoverPendingDecisions(state, catalog, 'clone_wars').state, state);
  const result = recoverPendingDecisions(state, catalog, raw.eraId);
  assert.ok(result.message);
  assert.deepEqual(result.state, {...state,pendingEventId:null,pendingProceduralEvent:null,pendingTransitionId:null,pendingCareerMilestoneId:null});
  assert.equal(recoverPendingDecisions(result.state,catalog,raw.eraId).state,result.state);
  assert.equal(ageUpYear(result.state,catalog,()=>.99).age,state.age+1);
});

test('a valid persisted procedural or alternate event is preserved and playable', () => {
  const event: EventData = {
    id:'proc_saved_recovery_regression',title:'Memory of a friend',prompt:'A friend remembers an old choice.',
    category:'personal',weight:1,choices:[{id:'listen',label:'Listen',
      success_outcome:{text:'You listen.',stat_changes:{},reputation_delta:{},credits_delta:0,death_chance:0}}],
  };
  const s = migrateCharacterState({...raw,pendingEventId:event.id,pendingProceduralEvent:event})!;
  assert.equal(pendingEventForState(s,catalog)?.id,event.id);
  assert.equal(recoverPendingDecisions(s,catalog,s.eraId).state,s);
  const solved = resolveEventChoice(s,'listen',catalog,()=>.99);
  assert.equal(solved.success,true);
  assert.equal(solved.state.pendingEventId,null);
  assert.equal(solved.state.pendingProceduralEvent,null);
  const alternate = generateProceduralAlternateEra(s,catalog);
  const alternateEvent = alternate.proceduralEvents[0];
  const timeline = migrateCharacterState({
    ...s, pendingEventId: alternateEvent.id, pendingProceduralEvent: null,
    galacticState: {...s.galacticState!, activeAlternateEra: alternate},
  },false)!;
  assert.ok(timeline);
  assert.equal(pendingEventForState(timeline,catalog)?.id,alternateEvent.id);
  const recovered = recoverPendingDecisions(timeline,catalog,timeline.eraId);
  assert.equal(recovered.state.pendingEventId,alternateEvent.id);
  assert.equal(recovered.state.pendingProceduralEvent?.id,alternateEvent.id);
  const staticEvent = catalog.events.find(e=>e.choices.length)!;
  const normal={...s,pendingEventId:staticEvent.id,pendingProceduralEvent:null};
  assert.equal(pendingEventForState(normal,catalog)?.id,staticEvent.id);
});


test('unaffordable adult event recovers neutrally only when regular and blue options are both unavailable', () => {
  const event: EventData = {
    id:'proc_unaffordable_recovery', title:'A demanding local entrepreneur', prompt:'They demand a large fee.',
    category:'personal', weight:1, choices:[{id:'pay',label:'Pay fee',
      requirements:{minCredits:9_999_999},effects:{credits:-9_999_999}}],
  };
  const adult = createCharacter(catalog,{
    name:'No resources', eraId:raw.eraId, factionId:'independent_civilian', startingAge:26, forceSensitive:false,
  },()=>.5);
  const s = {...adult,credits:0,relationships:[],livingCompanions:undefined,
    ownedAssetIds:[],ownedStarshipIds:[],starshipDeckModules:[],fleetCommand:undefined,
    customDroids:[],beskarArmorForge:undefined,learnedForcePowerIds:[],underworldNetwork:undefined,
    pendingEventId:event.id,pendingProceduralEvent:event};
  assert.equal(getBlueOptionsForEvent(s,event,catalog).length,0);
  const result = recoverPendingDecisions(s,catalog,s.eraId);
  assert.deepEqual(result.state,{...s,pendingEventId:null,pendingProceduralEvent:null});
  assert.match(result.message??'',/No available choice/);
  assert.equal(ageUpYear(result.state,catalog,()=>.99).age,s.age+1);
  const blue = {...s,ownedAssetIds:['astromech_droid_unit']};
  assert.ok(getBlueOptionsForEvent(blue,event,catalog).length);
  assert.equal(recoverPendingDecisions(blue,catalog,blue.eraId).state,blue);
  const regular = {...s,credits:10_000_000};
  assert.equal(recoverPendingDecisions(regular,catalog,regular.eraId).state,regular);
  const minor = {...s,age:12};
  assert.equal(recoverPendingDecisions(minor,catalog,minor.eraId).state,minor);
});
