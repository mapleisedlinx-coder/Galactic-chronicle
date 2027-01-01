import assert from 'node:assert/strict';
import test from 'node:test';
import {applyForJob,createCharacter,migrateCharacterState,resignFromJob} from './engine';
import {buildCatalogForEra} from './testCatalog';
import {checkJobEligibility,prepareCareerInterview} from './simulation/employment';
import {careerNetwork,interviewBrief} from './careerNetwork';
import {identityFor} from './people/personality';
import {professionFor} from './lifePath';
import type {CharacterState as Life, RelationshipRecord as Person} from './types';
import type {LifeDifficulty} from './difficulty';
const c=buildCatalogForEra('age_of_rebellion');
const adult=(difficulty:LifeDifficulty='standard'):Life=>({...createCharacter(c,{name:'Career QA',eraId:'age_of_rebellion',speciesId:'human',factionId:'rebel_alliance',homeworld:'Coruscant',startingAge:28},()=>.44),
 stats:{health:90,morale:80,intellect:90,combat:90,charisma:90},credits:50000,actionsRemaining:4,relationships:[],careerHistory:[],currentJobId:null,pendingEventId:null,pendingTransitionId:null,pendingCareerMilestoneId:null,pendingPromotionOffer:null,sandboxRules:{difficulty}});
const technicalJob=(s:Life)=>c.jobs.find(j=>j.faction==='independent_civilian'&&j.rankTier===1&&checkJobEligibility(s,j,c).eligible&&['engineering','droids','forging','salvage'].includes(interviewBrief(s,c,j,'practical').employer.specialty))!;
function kin(s:Life):Person{
 const person:Person={id:'kin-a',name:'Sol',role:'Sibling',species:'Human',age:40,affinity:91,alive:true,currentPlanetId:s.currentPlanetId,occupation:'Systems engineer'};
 const identity=identityFor(person);
 return {...person,personality:identity,personalBond:{owner:s.id,contactId:person.id,identityKey:identity.key,trust:90,grievance:0,lastMeaningfulYear:s.currentYear-1,goalSupport:0,confidenceKnown:false,memory:[{year:s.currentYear-1,kind:'checkIn',text:'You spoke.'}]},
 autonomousLife:{contactId:person.id,track:'technical',careerStep:2,yearsInRole:2,income:3000,lastIncome:3000,savings:500,factionId:'independent_civilian',loyalty:75,controller:'independent_civilian',lastYear:s.currentYear,children:0,history:[{year:s.currentYear-2,text:'Sol earned a new position as Systems engineer.',kind:'career'}]}};
}
test('lawful matching hire once per life across all modes, with true AP/affinity cost and modest merit only',()=>{
 for(const [mode,merit,cost] of [['casual',8,3],['standard',7,4],['hard',7,5],['survival',6,6]] as const){
  const s0=adult(mode),s={...s0,relationships:[kin(s0)]},j=technicalJob(s);assert.ok(j);
  const normal=applyForJob(s,j.id,c);assert.ok(normal.success);
  const prepared=prepareCareerInterview(s,j.id,c,'family');assert.notEqual(prepared,s);assert.equal(prepared.actionsRemaining,s.actionsRemaining-1);assert.equal(prepared.credits,s.credits);
  assert.equal(prepareCareerInterview(prepared,j.id,c,'practical'),prepared);
  const result=applyForJob(migrateCharacterState(prepared)!,j.id,c);assert.ok(result.success,result.message);
  assert.equal(result.state.credits,normal.state.credits);assert.equal(result.state.promotionMerit,(normal.state.promotionMerit??0)+merit);
  assert.equal(result.state.relationships[0].affinity,91-cost);assert.equal(careerNetwork(result.state).familyReferralUsed,true);
  assert.equal(careerNetwork(result.state).familyReferralReceipt?.merit,merit);
  const rehired=applyForJob(resignFromJob(result.state,c),j.id,c);assert.ok(rehired.success);assert.equal(rehired.state.promotionMerit,normal.state.promotionMerit);
  const migrated=migrateCharacterState(rehired.state)!;assert.equal(migrated.careerNetwork?.familyReferralUsed,true);
  assert.equal(prepareCareerInterview({...resignFromJob(migrated,c),currentYear:migrated.currentYear+1},j.id,c,'family').careerNetwork?.interview?.year,s.currentYear);
 }
});
test('rejects fabricated identity, status, kin, experience, conflicting references, stale owner/site/timeline and inability to act',()=>{
 const s0=adult(),person=kin(s0),s={...s0,relationships:[person]},j=technicalJob(s);assert.ok(j);
 for(const modified of [
  {...person,role:'Friend'},{...person,alive:false},{...person,detained:true},{...person,currentPlanetId:'tatooine'},
  {...person,age:17},{...person,occupation:'Prestigious chief'},{...person,autonomousLife:undefined},{...person,personalBond:undefined},
  {...person,personalBond:{...person.personalBond!,trust:20}},{...person,autonomousLife:{...person.autonomousLife!,history:[]}},
  {...person,autonomousLife:{...person.autonomousLife!,careerStep:1}},{...person,autonomousLife:{...person.autonomousLife!,yearsInRole:1}},
  {...person,autonomousLife:{...person.autonomousLife!,track:'service' as const}},
 ]){const bad={...s,relationships:[modified]};assert.equal(prepareCareerInterview(bad,j.id,c,'family'),bad);}
 for(const bad of [{...s,relationships:[person,person]},{...s,actionsRemaining:0},{...s,pendingEventId:'mandatory'},{...s,age:17}])assert.equal(prepareCareerInterview(bad,j.id,c,'family'),bad);
 const prepared=prepareCareerInterview(s,j.id,c,'family');
 for(const stale of [{...prepared,relationships:[{...person,alive:false}]},{...prepared,relationships:[{...person,detained:true}]},{...prepared,relationships:[{...person,currentPlanetId:'tatooine'}]},
  {...prepared,timeline:{id:'other'} as Life['timeline']},{...prepared,currentYear:prepared.currentYear+1},{...prepared,id:'different'}]){
  const hired=applyForJob(stale,j.id,c);assert.ok(hired.success,hired.message);
  assert.equal(hired.state.promotionMerit,0);assert.notEqual(hired.state.careerNetwork?.familyReferralUsed,true);
 }
 const higher=c.jobs.find(x=>x.faction==='independent_civilian'&&x.rankTier===3)!;assert.equal(prepareCareerInterview(s,higher.id,c,'family'),s);
});

test('family and legacy recommendations cannot both settle on the same lawful appointment',()=>{
 const s0=adult(),person=kin(s0),s={...s0,relationships:[person]},j=technicalJob(s);assert.ok(j);
 const withLegacy={...s,storySaga:{owner:s.id,careers:{},threads:[],inheritance:[],legacyReference:professionFor(j)}};
 const ordinary=applyForJob(withLegacy,j.id,c);assert.ok(ordinary.success);assert.equal(ordinary.state.storySaga?.legacyReferenceUsed,true);
 const referred=applyForJob(prepareCareerInterview(withLegacy,j.id,c,'family'),j.id,c);
 assert.ok(referred.success);assert.equal(referred.state.promotionMerit,7);assert.notEqual(referred.state.storySaga?.legacyReferenceUsed,true);
});
