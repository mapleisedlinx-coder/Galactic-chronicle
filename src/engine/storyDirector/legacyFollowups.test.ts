import test from 'node:test';
import assert from 'node:assert/strict';
import { createCharacter } from '../engine';
import { BASE_CATALOG } from '../catalog';
import { inheritDirector } from './index';
import { inheritLegacyFollowups, readLegacyFollowups, legacyFollowupStories, resolveLegacyFollowup } from './legacyFollowups';
import type { CharacterState } from '../types';

const base=()=>createCharacter(BASE_CATALOG,{name:'Example parent',eraId:'old_republic',startingAge:55},()=>.4);
test('all six legacy reflections require actual records and close once without grants',()=>{
 const b=base(), year=b.currentYear;
 const parent:CharacterState={...b, id:'parent-fixture',generation:1,
  careerHistory:[{jobId:'recorded-job',title:'Dock engineer',factionId:b.factionId,rankTier:1,startYear:year-12,endYear:year-1,yearsServed:11}],
  retirement:{retiredYear:year-1,retiredAge:54,formerJobTitle:'Dock engineer',formerFactionId:b.factionId,formerRankTier:1,totalYearsServed:11,annualPension:100},
  bloodlines:{name:'Example',crest:'Sun',founder:b.name,founded:year-2,ancestors:[],history:[],grants:[{wing:0,phase:'contested',founder:b.name,patron:'Recorded patron',contact:'recorded-person',tie:'friend',year:year-2,generation:1}]},
  relationships:[{id:'recorded-relative',name:'Recorded sister',role:'Sibling',affinity:15,age:53,alive:true,species:'Human'}],
  milestoneArchive:{owner:'parent-fixture',entries:[{id:'public-record',year:year-2,age:53,type:'faction',title:'Historical Settlement',body:'Actually recorded testimony.'}]},
  personalAmbition:{owner:'parent-fixture',version:1,active:{id:'ambition-record',goal:'career',stage:'later',startedAge:52,startedYear:year-3,baseline:0,target:1},history:[]}
 };
 const child={...base(),id:'child-fixture',age:22,currentYear:year,alive:true,generation:2,prison:null,pendingEventId:null};
 const records=inheritLegacyFollowups(parent,child);
 assert.deepEqual(records.map(r=>r.kind),['career','project','retirement','public_service','family_tie','ambition']);
 const heir=inheritDirector(parent,child);
 assert.equal(legacyFollowupStories(heir).length,0,'reflection starts in a later year');
 assert.equal(readLegacyFollowups(records,'another-life',year).length,0);
 let current={...heir,currentYear:year+1};
 const initialCredits=current.credits, initialStats=current.stats;
 for(const record of records){
  const story=legacyFollowupStories(current)[0];
  assert.equal(story.id,record.id);
  assert.equal(story.choices.length,4);
  for(const choice of ['honor','reform','decline','closure'] as const) {
   const branch=resolveLegacyFollowup(current,record.id,choice,current.currentYear,current.id,current.timeline?.id??null);
   assert.equal(branch.storyDirector?.legacyFollowups?.find(v=>v.id===record.id)?.resolved,choice);
   assert.equal(branch.credits,initialCredits);
   assert.deepEqual(branch.stats,initialStats);
   assert.equal(resolveLegacyFollowup(branch,record.id,choice,branch.currentYear,branch.id,branch.timeline?.id??null),branch,'cannot execute twice');
   assert.equal(resolveLegacyFollowup(current,record.id,choice,current.currentYear,'other-owner',current.timeline?.id??null),current);
   assert.equal(resolveLegacyFollowup(current,record.id,choice,current.currentYear+1,current.id,current.timeline?.id??null),current);
  }
  current=story.choices[1].run(current);
 }
 assert.equal(legacyFollowupStories(current).length,0);
 assert.equal(readLegacyFollowups(current.storyDirector?.legacyFollowups,current.id,current.currentYear).length,6);
 assert.equal(inheritLegacyFollowups({...b,careerHistory:[],relationships:[],retirement:null,bloodlines:undefined,personalAmbition:undefined,milestoneArchive:undefined,dynastyLegacy:undefined},child).length,0);
});
