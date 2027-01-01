import test from 'node:test';
import assert from 'node:assert/strict';
import {buildCatalogForEra,makeSeededRng} from './testCatalog';
import {createCharacter,migrateCharacterState} from './engine';
import {generateFamilyBackgroundSeed} from './familyLore';
import {getYouthCaregiver,selectYouthFirstKeepsake,getAvailableCapersForState,resolveYouthCaperChoice,ensureYouthJourneyState} from './youthEngine';
import type {FamilyStructureType} from './types';
const c=buildCatalogForEra('clone_wars');
function newborn(structure:FamilyStructureType){
 const p={eraId:'clone_wars',speciesId:'human',homeworld:'Coruscant',factionId:'independent_civilian',startingAge:0};
 const familySeed=generateFamilyBackgroundSeed(c,{...p,characterName:'Ward',forcedStructure:structure},makeSeededRng(112));
 return createCharacter(c,{...p,name:'Ward',familySeed},makeSeededRng(82055));
}
test('real orphan newborn can choose the first keepsake and one safe quiet play without invented caregiver',()=>{
 const s=newborn('orphan');assert.equal(getYouthCaregiver(s),undefined);
 const chosen=selectYouthFirstKeepsake(s,'droid_motivator');assert.ok(chosen.success);assert.equal(chosen.state.credits,s.credits+120);
 assert.equal(ensureYouthJourneyState(chosen.state).firstKeepsakeId,'droid_motivator');
 assert.equal(ensureYouthJourneyState(chosen.state).treasures.filter(x=>x==='Tinkered Droid Motivator').length,1);
 const restored=migrateCharacterState(JSON.parse(JSON.stringify(chosen.state)),false)!;assert.equal(ensureYouthJourneyState(restored).firstKeepsakeId,'droid_motivator');
 assert.equal(selectYouthFirstKeepsake(restored,'mini_starfighter').state,restored);
 const pool=getAvailableCapersForState(restored);assert.deepEqual(pool.map(x=>x.id),['cradle_quiet_play']);
 assert.equal(resolveYouthCaperChoice(restored,'cradle_blue_milk','share_family').state,restored);
 const played=resolveYouthCaperChoice(restored,pool[0].id,pool[0].choices[0].id,()=>.5);assert.ok(played.success);
 assert.equal(played.state.age,restored.age);assert.equal(played.state.currentYear,restored.currentYear);assert.equal(played.state.actionsRemaining,restored.actionsRemaining);assert.equal(played.state.credits,restored.credits);assert.deepEqual(played.state.relationships,restored.relationships);
 const again=migrateCharacterState(JSON.parse(JSON.stringify(played.state)),false)!;assert.equal(ensureYouthJourneyState(again).caperPlayedAge,0);assert.equal(resolveYouthCaperChoice(again,pool[0].id,pool[0].choices[1].id).state,again);
});
test('actual local parent enables real guided play and pending choices still block both activities',()=>{
 const s=newborn('two_parents');assert.ok(getYouthCaregiver(s));
 const pool=getAvailableCapersForState(s);assert.ok(pool.length);assert.ok(pool.every(x=>x.id!=='cradle_quiet_play'));
 const chosen=selectYouthFirstKeepsake(s,'mini_starfighter');assert.ok(chosen.success);
 const current=getAvailableCapersForState(chosen.state)[0];const played=resolveYouthCaperChoice(chosen.state,current.id,current.choices[0].id,()=>.5);assert.ok(played.success);
 const pending={...s,pendingEventId:'mandatory-current-event'};assert.equal(selectYouthFirstKeepsake(pending,'mini_starfighter').state,pending);assert.deepEqual(getAvailableCapersForState(pending),[]);
 assert.equal(resolveYouthCaperChoice(pending,pool[0].id,pool[0].choices[0].id).state,pending);
 const remote={...s,relationships:s.relationships.map(r=>({...r,currentPlanetId:'naboo'}))};
 assert.equal(getYouthCaregiver(remote),undefined);assert.deepEqual(getAvailableCapersForState(remote).map(x=>x.id),['cradle_quiet_play']);
});
