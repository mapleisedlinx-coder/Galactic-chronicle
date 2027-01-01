import test from 'node:test';
import assert from 'node:assert/strict';
import {buildCatalogForEra,makeSeededRng} from './testCatalog';
import {createCharacter,adoptFoundling,meetLocalNeighbor} from './engine';
import {directorBook,directorChoiceTicket,resolveDirectorChoice,tickStoryDirector} from './storyDirector';
test('actual adopted infant is not an adult civic conversation actor',()=>{
 const random=Math.random,now=Date.now;Math.random=()=>.42;Date.now=()=>1700000000000;
 try{
  const c=buildCatalogForEra('new_republic');
  const base=createCharacter(c,{name:'Parent',eraId:'new_republic',speciesId:'human',factionId:'independent_civilian',homeworld:'Naboo',startingAge:26},makeSeededRng(1));
  const adoption=adoptFoundling(base,c,'Ward',()=>.1);assert.ok(adoption.success,adoption.message);
  const child=adoption.state.relationships.find(r=>r.age===0&&/child/i.test(r.role));assert.ok(child);
  const next=tickStoryDirector(adoption.state,c);
  assert.notEqual(directorBook(next).offer?.personId,child.id);
  const neighbor=meetLocalNeighbor(next,c,()=>.1);assert.ok(neighbor.success,neighbor.message);
  const offered=tickStoryDirector(neighbor.state,c),arc=directorBook(offered).offer;assert.ok(arc);assert.notEqual(arc.personId,child.id);
  const ticket=directorChoiceTicket(offered,c,arc.id,'support');assert.ok(ticket);
  const resolved=resolveDirectorChoice(offered,c,ticket);assert.notEqual(resolved,offered);
  assert.deepEqual(resolved.relationships.find(r=>r.id===child.id),offered.relationships.find(r=>r.id===child.id));
 }finally{Math.random=random;Date.now=now;}
});
