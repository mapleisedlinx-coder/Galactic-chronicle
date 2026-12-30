import test from 'node:test';
import assert from 'node:assert/strict';
import { buildCatalogForEra } from './testCatalog';
import { createCharacter, bondWithRelationship, goOnPlanetaryDate, proposeWithVows, hostCulturalWedding, haveChildWithPartner, interactWithRelationship } from './engine';
import { canPlan, planProject, projectShift } from './commonGround';
import type { RelationshipRecord } from './types';
const c=buildCatalogForEra('clone_wars');
const partner:RelationshipRecord={id:'partner',name:'Nara',role:'Partner',species:'Human',age:27,alive:true,affinity:94,currentPlanetId:'naboo',currentHomeworld:'Naboo'};
function life(){
  const s=createCharacter(c,{name:'Test',eraId:'clone_wars',speciesId:'human',startingAge:28,homeworld:'Coruscant'},()=>.6);
  return {...s,credits:50000,actionsRemaining:4,relationships:[partner],currentPlanetId:'coruscant'};
}
test('long-distance bonds are HoloNet calls, never accidental marriage or a teleport',()=>{
  const s=life(),r=bondWithRelationship(s,partner.id);
  assert.ok(r.success,r.message);assert.equal(r.state.actionsRemaining,s.actionsRemaining-1);
  assert.match(r.state.chronicle[0].body,/HoloNet/);
  assert.equal(r.state.relationships[0].currentPlanetId,'naboo');
  assert.equal(r.state.relationships[0].role,'Partner');
  assert.equal(Boolean(r.state.relationships[0].married),false);
  assert.equal(r.state.relationships[0].affinity,100);
  for(const result of [goOnPlanetaryDate(s,partner.id,c),hostCulturalWedding(s,partner.id,'cantina_banquet',c),haveChildWithPartner(s,partner.id,c)]){
    assert.equal(result.success,false);assert.equal(result.state,s);assert.match(result.message,/same world/);
  }
  assert.equal(proposeWithVows(s,partner.id,false).state,s);
  const talk=interactWithRelationship(s,partner.id,'deep_talk');
  assert.ok(talk.success,talk.message);assert.match(talk.message,/HoloNet/);
  assert.equal(talk.state.actionsRemaining,s.actionsRemaining);
});
test('a reunion enables explicit romance; traveling away stops physical construction',()=>{
  const s={...life(),currentPlanetId:'naboo'};
  const visit=bondWithRelationship(s,partner.id);
  assert.ok(visit.success);assert.equal(Boolean(visit.state.relationships[0].married),false);
  assert.ok(proposeWithVows(visit.state,partner.id,false).ok);
  assert.ok(goOnPlanetaryDate(s,partner.id,c).success);
  assert.ok(haveChildWithPartner(s,partner.id,c).success);
  const p=planProject(s,c,partner.id,'clinic');
  assert.ok(p.lifeLine?.project);
  const away={...p,currentPlanetId:'coruscant'};
  assert.equal(projectShift(away),away);
  assert.equal(canPlan(life(),partner),false);
  const infant={...s,age:2};
  assert.equal(bondWithRelationship(infant,partner.id).state,infant);
});
