import test from 'node:test';
import assert from 'node:assert/strict';
import { buildCatalogForEra, makeSeededRng } from './testCatalog';
import { ageUpYear, createCharacter } from './engine';
import { enrollEducation, getEducationStatus, setEducationPaused, studyEducationYear } from './simulation/education';
import { lifePriorities } from './lifePriorities';
import { orderPriorities } from './reimagined';

const catalog=buildCatalogForEra('old_republic');
test('an available demanding study year appears in My Life without outranking urgent healthcare or making a mandatory decision',()=>{
  const student=createCharacter(catalog,{name:'Student priority QA',eraId:'old_republic',speciesId:'human',startingAge:18,
    homeworld:'Coruscant',factionId:'independent_civilian',forceSensitive:false,sandboxRules:{difficulty:'hard',frequency:0}},makeSeededRng(197));
  const enrolled=enrollEducation({...student,credits:10000,actionsRemaining:5},'edu_sector_diploma',catalog);
  assert.ok(enrolled.success,enrolled.message);
  const settled=ageUpYear(enrolled.state,catalog,()=>.99);
  const s={...settled,livingGalaxy5:undefined,activeInjury:null,stats:{...settled.stats,health:95,morale:95},actionsRemaining:4,
    pendingEventId:null,pendingProceduralEvent:null,pendingPromotionOffer:null,pendingCareerMilestoneId:null,pendingTransitionId:null,pendingTurningPoint:null,
    electionState:undefined,worldStory:undefined,frontier:undefined,fleetCommand:undefined};
  assert.equal(getEducationStatus(s,catalog)?.studyBlock,undefined);
  const before=JSON.stringify(s);
  const p=lifePriorities(s,catalog).find(item=>item.key==='school');
  assert.ok(p);assert.equal(p.title,'Study this year');assert.match(p.detail,/0 cr · 1 AP/);assert.equal(p.urgent,false);
  assert.equal(JSON.stringify(s),before,'reminder is read-only');
  assert.equal(orderPriorities({...s,stats:{...s.stats,health:10}},lifePriorities({...s,stats:{...s.stats,health:10}},catalog))[0].key,'bacta');
  assert.ok(!lifePriorities({...s,pendingEventId:'pending'},catalog).some(item=>item.key==='school'));
  const paid=studyEducationYear(s,catalog);assert.ok(paid.success,paid.message);
  assert.ok(!lifePriorities(paid.state,catalog).some(item=>item.key==='school'));
  const paused=setEducationPaused(s,true,catalog);assert.ok(paused.success,paused.message);
  assert.ok(!lifePriorities(paused.state,catalog).some(item=>item.key==='school'));
});
