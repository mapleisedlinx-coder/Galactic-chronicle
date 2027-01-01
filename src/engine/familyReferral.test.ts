import assert from 'node:assert/strict';
import test from 'node:test';
import {applyForJob,createCharacter,migrateCharacterState,resignFromJob} from './engine';
import {buildCatalogForEra} from './testCatalog';
import {checkJobEligibility,prepareCareerInterview} from './simulation/employment';
import {careerNetwork,interviewBrief} from './careerNetwork';
import {identityFor} from './people/personality';
import {professionFor} from './lifePath';
import {forkLife,present} from './butterfly';
import {createEmptyAnnualApLedger} from './actionPoints';
import {FAMILY_REFERRAL_AP_KEY} from './familyReferral';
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
  const normal=applyForJob(s,j.id,c);assert.ok(normal.success);assert.equal(s.careerHistory.length,0,'hire may not mutate a prior empty career history');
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

test('save restore requires the exact paid annual marker, preserves honest reload and cannot resurrect a used receipt',()=>{
 const s0=adult(),s={...s0,relationships:[kin(s0)]},j=technicalJob(s);
 const prepared=prepareCareerInterview(s,j.id,c,'family'),n=prepared.careerNetwork!,i=n.interview!;
 assert.equal(prepared.annualApLedger!.actionUsage[FAMILY_REFERRAL_AP_KEY],1);
 const good=migrateCharacterState(prepared)!;
 assert.equal(good.careerNetwork?.interview?.used,false);
 const hired=applyForJob(good,j.id,c);assert.ok(hired.success);assert.equal(hired.state.promotionMerit,7);
 for(const marker of [undefined,0,2,1.5,'1']){
  const corrupted={...prepared,annualApLedger:{...prepared.annualApLedger!,actionUsage:{[FAMILY_REFERRAL_AP_KEY]:marker}}} as Life;
  const restored=migrateCharacterState(corrupted)!;
  assert.equal(restored.careerNetwork?.interview?.used,true);
  assert.equal(restored.careerNetwork?.interview?.familyReferral,undefined);
  assert.equal(applyForJob(restored,j.id,c).state.promotionMerit,0);
 }
 for(const ticket of [undefined,{}, {...i.familyReferral!,owner:'other'}, {...i.familyReferral!,merit:99}, {...i.familyReferral!,careerFactYear:s.currentYear+1}]){
  const restored=migrateCharacterState({...prepared,careerNetwork:{...n,interview:{...i,familyReferral:ticket}}} as Life)!;
  assert.equal(restored.careerNetwork?.interview?.used,true);
  assert.equal(applyForJob(restored,j.id,c).state.promotionMerit,0);
 }
 for(const value of [false,undefined]){
  const resigned=resignFromJob(hired.state,c),cn=resigned.careerNetwork!;
  const corrupted={...resigned,careerNetwork:{...cn,familyReferralUsed:value}};
  const restored=migrateCharacterState(corrupted)!;assert.equal(restored.careerNetwork?.familyReferralUsed,true);
  assert.deepEqual(restored.careerNetwork?.familyReferralReceipt,cn.familyReferralReceipt);
  const aged={...restored,currentYear:restored.currentYear+1,annualApLedger:createEmptyAnnualApLedger(),
   relationships:[kin({...restored,currentYear:restored.currentYear+1})]};
  assert.equal(prepareCareerInterview(aged,j.id,c,'family'),aged);
 }
});
test('actual fork invalidates pending family ticket, preserves redeemed lifetime receipt and honors unlimited AP semantics',()=>{
 const s0=adult(),s={...s0,relationships:[kin(s0)],sandboxRules:{difficulty:'standard' as const,unlimitedActions:true},actionsRemaining:0},j=technicalJob(s);
 const prepared=prepareCareerInterview(s,j.id,c,'family');assert.notEqual(prepared,s);assert.equal(prepared.actionsRemaining,0);
 assert.equal(prepared.annualApLedger?.actionUsage[FAMILY_REFERRAL_AP_KEY],1);
 const pending=forkLife(prepared,'slot_1',present(prepared),'Family fork',{history:'adaptive'},'family-fork')!;
 assert.ok(pending);assert.equal(applyForJob(pending,j.id,c).state.promotionMerit,0);
 const hired=applyForJob(migrateCharacterState(prepared)!,j.id,c);assert.ok(hired.success);assert.equal(hired.state.promotionMerit,7);
 const redeemed=forkLife(hired.state,'slot_1',present(hired.state),'Redeemed fork',{history:'adaptive'},'redeemed-fork')!;
 assert.ok(redeemed);assert.equal(redeemed.careerNetwork?.familyReferralUsed,true);
 assert.deepEqual(redeemed.careerNetwork?.familyReferralReceipt,hired.state.careerNetwork?.familyReferralReceipt);
 assert.equal(migrateCharacterState(redeemed)?.careerNetwork?.familyReferralUsed,true);
});

test('legacy ordinary interview migration does not add referral state or alter the normal first-hire path',()=>{
 const s=adult(),j=technicalJob(s);
 assert.deepEqual(careerNetwork(s),{owner:s.id,records:[],serviceReceipts:{}});
 const normal=prepareCareerInterview(s,j.id,c,'practical');
 assert.equal(Object.hasOwn(normal.careerNetwork!,'familyReferralUsed'),false);
 const restored=migrateCharacterState(normal)!;
 assert.deepEqual(restored.careerNetwork,normal.careerNetwork);
 assert.equal(Object.hasOwn(restored.careerNetwork!,'familyReferralUsed'),false);
 const hired=applyForJob(restored,j.id,c);assert.ok(hired.success);assert.equal(hired.state.promotionMerit,normal.careerNetwork?.interview?.merit);
 assert.equal(restored.careerHistory.length,0);
});
