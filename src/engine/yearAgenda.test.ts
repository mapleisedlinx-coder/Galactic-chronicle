import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { importGameStateFromJson } from './engine';
import { buildCatalogForEra } from './testCatalog';
import {
  canAdvanceQuietYear, featuredYearMoments, summarizeYearAgenda, yearMomentCategory, type YearMoment,
} from './yearAgenda';
import type { CharacterState } from './types';

const catalog = buildCatalogForEra('age_of_rebellion');
const fixture = importGameStateFromJson(readFileSync('scripts/fixtures/fleet.json','utf8')).state!;

function moment(id: string, priority = 3, locked = false): YearMoment {
  return {
    id: 'story/'+id, title:id, label:'Your choice',
    story:{ id, title:id, text:'A scene', priority, choices:[
      {id:'a',label:'Respond',detail:'0 AP',lock:locked?'Unavailable':undefined,
        run:()=>{throw new Error('Planning must not execute choices');}},
    ] },
  };
}

test('featured year moments prioritize every due ready story before category variety',()=>{
  const agenda = [
    moment('school-project'), moment('people-talk-friend'), moment('port',0),
    moment('firm',0), moment('warrant',0,true), moment('school-trip'),
    { id:'personal',title:'Mail',label:'Personal mail',mailReady:false },
  ];
  assert.deepEqual(featuredYearMoments(agenda).map(m=>m.id),[
    'story/port','story/firm','story/school-project',
  ]);
  assert.equal(agenda.length,7); // Full agenda is never replaced or reordered.
  assert.deepEqual(summarizeYearAgenda(agenda),{total:7,due:3,available:5,mail:1});
  const dense = [moment('port',0),moment('firm',0),moment('warrant',0),moment('vote',0)];
  assert.deepEqual(featuredYearMoments(dense),dense.slice(0,3));
  assert.equal(summarizeYearAgenda(dense).due,4);
});

test('optional spotlight picks at most three actionable distinct categories without running choices',()=>{
  const a=moment('people-talk-arias'), b=moment('contact-omar-3'), c=moment('profession-training'),
    d=moment('school-project'), e=moment('personal-ambition'), f=moment('settlement-world');
  const mail={id:'work',title:'A blocked message',label:'Work mail',mailReady:false};
  const agenda=Object.freeze([a,b,mail,c,d,e,f]);
  const featured=featuredYearMoments(agenda);
  assert.deepEqual(featured,[a,c,d]);
  assert.equal(new Set(featured.map(yearMomentCategory)).size,3);
  assert.deepEqual(featuredYearMoments([a,b]),[a]);
  assert.deepEqual(featuredYearMoments([mail,moment('people-talk-nope',3,true)]),[]);
  assert.equal(yearMomentCategory(e),'ambitions');
  assert.equal(yearMomentCategory(f),'galaxy');
});

test('quiet-year shortcut leaves optional scenes optional and excludes any deadline or required decision',()=>{
  const quiet:CharacterState={
    ...fixture, alive:true, prison:null, age:25, activeInjury:null, galactic_heat:0,
    pendingEventId:null,pendingCareerMilestoneId:null,pendingTransitionId:null,
    pendingPromotionOffer:null,pendingTurningPoint:null, electionState:undefined,
    frontier:undefined, fleetCommand:undefined, worldStory:undefined,
    stats:{...fixture.stats,health:90},sandboxRules:undefined,
  };
  const before=structuredClone(quiet);
  assert.ok(canAdvanceQuietYear(quiet,catalog,[moment('people-friend'),moment('profession-work')]));
  assert.ok(canAdvanceQuietYear({...quiet,actionsRemaining:0},catalog,[]));
  assert.equal(canAdvanceQuietYear(quiet,catalog,[moment('port',0)]),false);
  assert.equal(canAdvanceQuietYear(quiet,catalog,[moment('port',0,true)]),false);
  assert.equal(canAdvanceQuietYear({...quiet,pendingEventId:'event'},catalog,[]),false);
  assert.equal(canAdvanceQuietYear({...quiet,pendingTransitionId:'transition'},catalog,[]),false);
  assert.equal(canAdvanceQuietYear({...quiet,pendingCareerMilestoneId:'career'},catalog,[]),false);
  assert.equal(canAdvanceQuietYear({...quiet,activeInjury:fixture.activeInjury},catalog,[]),false);
  assert.equal(canAdvanceQuietYear({...quiet,stats:{...quiet.stats,health:20}},catalog,[]),false);
  assert.equal(canAdvanceQuietYear({...quiet,sandboxRules:{challenge:1}},catalog,[]),false);
  assert.equal(canAdvanceQuietYear({...quiet,alive:false},catalog,[]),false);
  assert.deepEqual(quiet,before);
});
