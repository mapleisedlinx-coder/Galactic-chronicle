import assert from 'node:assert/strict';
import test from 'node:test';
import {buildCatalogForEra,makeSeededRng,MILESTONES} from './testCatalog';
import {createCharacter,applyForJob,getJobById,ageUpYear,getAvailableJobOperations,executeJobOperation,getAnnualEconomyBreakdown,getEventById,resolveEventChoice,resolveCareerMilestone,promoteCharacter} from './engine';
import {checkJobEligibility} from './simulation/employment';
import {enforceAttributeHardCaps,getEffectiveAttributeCap} from './statGrowth';
import {checkPromotionEligibility,getBranchTargetIds} from './simulation/promotions';
import {careerWorkView} from './careerWork';
import {actualCareerStation} from './careerNetwork';
import {readApexProof,getApexPromotionGate} from './governance/apexProof';
import {deferPromotionReminder} from './simulation/promotionOffer';
import type {CharacterState,GameCatalog,JobData} from './types';

const catalog=buildCatalogForEra('legacy_era');
// Controlled initial qualification and zero-service historical rehire prerequisite
// only; actual current hire, duties, reviews, years and promotions use the engine.
function hire(job:JobData,credits=100000):CharacterState {
 const created=createCharacter(catalog,{name:'Career ceiling audit',eraId:'legacy_era',factionId:job.faction,startingAge:30,speciesId:'human',sandboxRules:{difficulty:'standard'}},makeSeededRng(6));
 const state=enforceAttributeHardCaps({...created,stats:{...created.stats,intellect:100,combat:100,charisma:100,health:100,morale:100},
  factionRep:{...created.factionRep,[job.faction]:100},credits,careerHistory:job.rankTier===1?[]:[{
   jobId:job.id,title:job.title,factionId:job.faction,rankTier:job.rankTier,startYear:created.currentYear,endYear:created.currentYear,yearsServed:0
  }]});
 assert.equal(checkJobEligibility(state,job,catalog).eligible,true);
 const hired=applyForJob(state,job.id,catalog);assert.equal(hired.success,true,hired.message);
 assert.equal(hired.state.currentJobId,job.id);assert.ok(actualCareerStation(hired.state,catalog));
 assert.equal(hired.state.yearsInCurrentJob,0);assert.equal(readApexProof(hired.state,catalog),undefined);
 return hired.state;
}
const annualSalary=(s:CharacterState)=>s.lastBudget?.receipt?.lines.find(x=>x.sourceId==='salary')?.amount;

test('T1 actual role retains an earned ladder; T5 civilian ceiling retains actual paid duty and performance review',()=>{
 for(const tier of [1,5]){
  const job=getJobById(catalog,'civilian_legacy_era_independent_civilian_independent_community_health_t'+tier)!;
  const state=hire(job),before=checkPromotionEligibility(state,catalog);
  if(tier===1){assert.equal(before.pathEnd,undefined);assert.ok(before.options.length>0);}
  else{assert.equal(before.pathEnd,'ceiling');assert.match(before.reasons[0],/Career ceiling.*Tier 5/);}
  assert.ok(careerWorkView(state,catalog));
  const op=getAvailableJobOperations(state,catalog).find(o=>o.riskTier==='routine')!;
  assert.match(op.title,/patient triage/i);
  const worked=executeJobOperation(state,op.id,catalog,()=>.01);
  assert.equal(worked.success,true);assert.equal(worked.passed,true);
  assert.ok(worked.state.credits>state.credits);assert.ok(typeof worked.state.promotionMerit==='number'&&typeof state.promotionMerit==='number');assert.ok(worked.state.promotionMerit>state.promotionMerit);
  assert.equal(worked.state.currentJobId,job.id);
  const salary=getAnnualEconomyBreakdown(worked.state,catalog,true).salary;
  const end=ageUpYear(worked.state,catalog,()=>.97);assert.equal(end.currentYear,state.currentYear+1);
  assert.equal(end.currentJobId,job.id);assert.equal(annualSalary(end),salary);
  const review=end.careerWork?.reviews.at(-1);
  assert.equal(review?.status,'good');assert.equal(review?.proofCount,1);
  assert.equal(review?.paidSalary,salary);assert.equal(review?.bonusAp,0,'no ceiling-specific reward');
  if(tier===5){
   assert.equal(checkPromotionEligibility(end,catalog).pathEnd,'ceiling');
   const denied=promoteCharacter(end,catalog);
   assert.equal(denied.success,false);assert.equal(denied.state,end);
  }
 }
});

test('no current appointment or broken authored link is not labeled an earned career ceiling',()=>{
 const job=getJobById(catalog,'civilian_legacy_era_independent_civilian_independent_community_health_t5')!;
 const state=hire(job);
 assert.equal(checkPromotionEligibility({...state,currentJobId:null},catalog).pathEnd,'unassigned');
 const malformed={...state,careerNetwork:undefined};
 assert.equal(checkPromotionEligibility(malformed,catalog).pathEnd,'unverified');
 const invalidLink={...job,promotionPath:{...job.promotionPath,nextJobId:'missing-career-fixture'}};
 const altered={...catalog,jobs:catalog.jobs.map(j=>j.id===job.id?invalidLink:j)};
 assert.equal(getBranchTargetIds(invalidLink,altered).length,0);
 assert.equal(checkPromotionEligibility(state,altered).pathEnd,'unlinked');
});

// Use actual offered events/choices; never clear an unresolved pending decision.
function settleChoices(input:CharacterState,c:GameCatalog):CharacterState {
 let state=input;
 for(let i=0;i<20;i++){
  assert.ok(!state.pendingTransitionId,'Legacy controlled route stays in its own era');
  if(state.pendingEventId){
   const event=getEventById(c,state.pendingEventId,state)??state.pendingProceduralEvent;
   const choice=event?.choices.find(x=>x.id.startsWith('div_fp_canon::'));
   assert.ok(choice,'expected actual neutral historical flashpoint choice');
   const result=resolveEventChoice(state,choice.id,c,()=>.97);
   assert.equal(result.success,true);state=result.state;continue;
  }
  if(state.pendingCareerMilestoneId){
   const milestone=MILESTONES.find(m=>m.id===state.pendingCareerMilestoneId)!;
   assert.ok(milestone);
   let settled:CharacterState|undefined;
   for(const choice of milestone.choices){
    const result=resolveCareerMilestone(state,choice.id,c);
    if(result.state!==state&&!result.state.pendingCareerMilestoneId){settled=result.state;break;}
   }
   assert.ok(settled,'actual career milestone must be resolved');state=settled;continue;
  }
  if(state.pendingPromotionOffer){state=deferPromotionReminder(state);continue;}
  assert.ok(!state.pendingTurningPoint);
  return state;
 }
 throw Error('bounded actual decision watchdog');
}

test('high-aptitude actual T19 work and eleven paid years can earn a real T20; terminal role still has paid clinical work',()=>{
 const job=getJobById(catalog,'leg_spec_med_surgeon_general_t19')!;
 const target=getJobById(catalog,'leg_spec_med_surgeon_general_t20')!;
 let state=hire(job,2000000);
 assert.ok(getEffectiveAttributeCap(state,'intellect')>=90);
 assert.ok(getEffectiveAttributeCap(state,'charisma')>=90);
 assert.equal(checkPromotionEligibility(state,catalog,target.id).eligible,false);
 assert.equal(promoteCharacter(state,catalog,target.id).state,state);
 let successfulOps=0;
 for(let year=0;year<11;year++){
  assert.equal(state.currentJobId,job.id);assert.equal(checkPromotionEligibility(state,catalog,target.id).eligible,false);
  for(const op of getAvailableJobOperations(state,catalog)){
   const worked=executeJobOperation(state,op.id,catalog,()=>.01);
   assert.equal(worked.success,true);assert.equal(worked.passed,true);
   state=worked.state;successfulOps++;
  }
  const next=ageUpYear(state,catalog,()=>.97);
  assert.equal(next.currentYear,state.currentYear+1);assert.equal(next.age,state.age+1);
  assert.ok((annualSalary(next)??0)>0,'actual paid annual service');
  state=settleChoices(next,catalog);
 }
 assert.equal(successfulOps,33);assert.equal(state.yearsInCurrentJob,11);
 assert.equal(state.promotionMerit,100);
 assert.equal(getApexPromotionGate(state,20,catalog,job).met,true);
 assert.equal(checkPromotionEligibility(state,catalog,target.id).eligible,true);
 const promoted=promoteCharacter(state,catalog,target.id);
 assert.equal(promoted.success,true,promoted.message);assert.equal(promoted.state.currentJobId,target.id);
 const terminal=settleChoices(promoted.state,catalog);
 assert.equal(checkPromotionEligibility(terminal,catalog).pathEnd,'ceiling');
 assert.ok(actualCareerStation(terminal,catalog));
 assert.equal(readApexProof(terminal,catalog),undefined,'promotion resets previous appointment evidence');
 const op=getAvailableJobOperations(terminal,catalog).find(x=>x.riskTier==='routine')!;
 assert.match(op.title,/patient triage/i);
 const worked=executeJobOperation(terminal,op.id,catalog,()=>.01);
 assert.equal(worked.success,true);assert.equal(worked.passed,true);
 assert.equal(worked.state.currentJobId,target.id);assert.ok(worked.state.credits>terminal.credits);
 assert.ok(typeof worked.state.promotionMerit==='number'&&typeof terminal.promotionMerit==='number');assert.ok(worked.state.promotionMerit>terminal.promotionMerit);assert.ok(worked.state.promotionMerit<=100);
 assert.equal(checkPromotionEligibility(worked.state,catalog).pathEnd,'ceiling');
 const denied=promoteCharacter(worked.state,catalog);assert.equal(denied.success,false);assert.equal(denied.state,worked.state);
});
