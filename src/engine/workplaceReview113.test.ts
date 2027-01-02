import test from 'node:test';
import assert from 'node:assert/strict';
import {buildCatalogForEra,makeSeededRng} from './testCatalog';
import {createCharacter,applyForJob,checkJobEligibility,checkPromotionEligibility,promoteCharacter,ageUpYear,migrateCharacterState,getAnnualEconomyBreakdown} from './engine';
import {actualCareerStation,syncCareerNetwork} from './careerNetwork';
import {getPromotionReviewSummary,conductPromotionReview} from './workplace/review';
import {getLocalWorkplaceRoster,meetWorkplaceTeam} from './workplace/team';
import {getJobArchetype} from './careerCategories';
import {getMeritSpecialty} from './simulation/jobMeritProfiles';
import {getJobById} from './catalogIndex';
import {getBusinessTierFromJobId} from './businessEmpire';
import {getRequiredPlanetsForJob} from './jobLocation';
import {getAvailableJobOperations,executeJobOperation} from './simulation/jobOperations';
import {acknowledgeCareerCeremony} from '../testing/careerProofFixture';
import {readApexProof} from './governance/apexProof';
import {deferPromotionReminder} from './simulation/promotionOffer';
import {identityFor,rememberPersonalBoundary} from './people/personality';
import {syncServicePosting} from './serviceObligations';
import type {CharacterState as Life} from './types';
const c=buildCatalogForEra('old_republic');
// Character identity includes wall-clock time; seeded regional outcomes can depend on that owner.
// Pin this synchronous fixture only, including the actual observed workplace relocation path.
function withFixtureClock<T>(run:()=>T):T{const prior=Date.now;Date.now=()=>1800000000013;try{return run();}finally{Date.now=prior;}}
const base=():Life=>withFixtureClock(()=>{const s=createCharacter(c,{name:'Work review test',eraId:'old_republic',startingAge:30,speciesId:'human',factionId:'independent_civilian',homeworld:'Coruscant'},makeSeededRng(1234));return {...s,credits:50000,actionsRemaining:6,stats:{health:90,morale:95,intellect:90,combat:90,charisma:90},factionRep:{...s.factionRep,independent_civilian:100},pendingEventId:null,pendingProceduralEvent:null,pendingTransitionId:null,pendingCareerMilestoneId:null,pendingPromotionOffer:null,pendingTurningPoint:null,livingGalaxy5:undefined,activeSieges:[]};});
function employed(){
 const s=base();
 const job=c.jobs.find(j=>{const next=getJobById(c,j.promotionPath.nextJobId);return j.faction==='independent_civilian'&&j.rankTier===1&&!getBusinessTierFromJobId(j.id)&&!getRequiredPlanetsForJob(j,c).length&&next&&next.faction===j.faction&&next.civilianInstitution?.lineId===j.civilianInstitution?.lineId&&getMeritSpecialty(j,getJobArchetype(j))===getMeritSpecialty(next,getJobArchetype(next))&&!getRequiredPlanetsForJob(next,c).length&&checkJobEligibility(s,j,c).eligible;})!;
 assert.ok(job);const hired=applyForJob(s,job.id,c);assert.ok(hired.success,hired.message);
 let ready=acknowledgeCareerCeremony(hired.state,c);
 const met=meetWorkplaceTeam(ready,c);assert.ok(met.success,met.message);ready=met.state;
 assert.ok(actualCareerStation(ready,c));
 return {s:ready,job};
}
function earned(){return withFixtureClock(()=>{
 let {s,job}=employed();
 const initialBoss=getLocalWorkplaceRoster(s,c).boss!;assert.ok(initialBoss);
 for(let i=0;i<8;i++){
  for(const op of getAvailableJobOperations(s,c).filter(o=>o.riskTier!=='high_stakes')){
   const result=executeJobOperation(s,op.id,c,()=>.99);assert.ok(result.success&&result.passed,result.message);s=result.state;
  }
  if(checkPromotionEligibility(s,c,job.promotionPath.nextJobId!).eligible)break;
  s=acknowledgeCareerCeremony(ageUpYear(s,c,()=>.99),c);
  assert.equal(s.currentJobId,job.id);
 }
 // This exact lawful annual outcome sends the real supervisor away; don't fabricate their
 // return or suppress NPC autonomy just to exercise a positive optional review.
 const before=getPromotionReviewSummary(s,c,job.promotionPath.nextJobId!);
 assert.ok(before.eligible,before.reasons.join('; '));
 assert.match(before.approaches.find(v=>v.id==='negotiate')?.lock??'',/No documented, available local supervisor/);
 const moved=s.relationships.find(r=>r.id===initialBoss.id)!;assert.ok(moved);assert.equal(moved.currentPlanetId,'alderaan');
 assert.ok(moved.autonomousLife?.history.some(h=>h.kind==='move'&&h.text.includes('paying 859 cr')));
 assert.equal(conductPromotionReview(s,c,'negotiate',job.promotionPath.nextJobId!,undefined,()=>{throw Error('remote supervisor drew RNG')}).state,s);
 const record=before.approaches.find(v=>v.id==='record')!;assert.equal(record.lock,undefined);assert.equal(record.ap,0);
 const freePromotion=conductPromotionReview(s,c,'record',job.promotionPath.nextJobId!,undefined,()=>{throw Error('free record drew RNG')},record.ticket);
 assert.ok(freePromotion.success,freePromotion.message);assert.equal(freePromotion.state.actionsRemaining,s.actionsRemaining);
 assert.equal(freePromotion.state.currentJobId,job.promotionPath.nextJobId);
 // The annual earned promotion reminder must be lawfully dismissed before onboarding.
 assert.ok(s.pendingPromotionOffer);const deferred=deferPromotionReminder(s);
 assert.equal(deferred.pendingPromotionOffer,null);assert.equal(deferred.actionsRemaining,s.actionsRemaining);
 assert.equal(deferred.credits,s.credits);assert.deepEqual(readApexProof(deferred,c,job),readApexProof(s,c,job));s=deferred;
 // Explicitly meet the new available local supervisor at the real employer, free of AP,
 // cash and earned career proof. The former supervisor stays on Alderaan.
 const met=meetWorkplaceTeam(s,c);assert.ok(met.success,met.message);
 assert.equal(met.state.actionsRemaining,s.actionsRemaining);assert.equal(met.state.credits,s.credits);
 assert.deepEqual(readApexProof(met.state,c,job),readApexProof(s,c,job));s=met.state;
 assert.equal(s.relationships.find(r=>r.id===initialBoss.id)?.currentPlanetId,'alderaan');
 const currentBoss=getLocalWorkplaceRoster(s,c).boss;assert.ok(currentBoss);assert.notEqual(currentBoss.id,initialBoss.id);
 const summary=getPromotionReviewSummary(s,c,job.promotionPath.nextJobId!);
 assert.ok(summary.eligible,summary.reasons.join('; '));assert.ok(readApexProof(s,c,job)?.outcomes.length);
 assert.equal(summary.approaches.find(v=>v.id==='negotiate')?.actorId,currentBoss.id);
 return {s,job,summary};
});}
test('workplace projects the exact branch and earned outcome gates, not a parallel prestige checklist',()=>{
 const {s,job}=employed();
 for(const difficulty of ['standard','hard','survival'] as const){
  const state={...s,sandboxRules:{...s.sandboxRules,difficulty}},branch=checkPromotionEligibility(state,c,job.promotionPath.nextJobId!);
  const review=getPromotionReviewSummary(state,c,job.promotionPath.nextJobId!);
  assert.equal(review.eligible,branch.eligible);assert.deepEqual(review.reasons,branch.reasons);
  const expected=branch.options.find(o=>o.targetJob.id===review.nextJob?.id)!.checklist!;
  assert.deepEqual(review.checks.slice(0,expected.length).map(v=>[v.label,v.met]),expected.map(v=>[v.label,v.met]));
  assert.ok(review.checks.some(v=>v.label.includes('Earned Career Outcomes')&&!v.met));
 }
 const raw={...base(),currentJobId:job.id};assert.equal(syncCareerNetwork(raw,c).careerNetwork?.active,undefined);
});
test('genuine paid optional promotion review records actual prior and new grade, no unearned merit; stale/invalid/remote/team/AP claims fail closed',()=>{
 const {s,summary}=earned(),target=summary.nextJob!.id,mandate=summary.approaches.find(v=>v.id==='mandate')!,pay=summary.approaches.find(v=>v.id==='negotiate')!;
 assert.equal(mandate.lock,undefined);assert.equal(pay.lock,undefined);assert.equal(mandate.ap,1);
 const normal=promoteCharacter(s,c,target);assert.ok(normal.success);
 const noAP={...s,actionsRemaining:0},awayActor={...s,relationships:s.relationships.map(r=>r.id===mandate.actorId?{...r,currentPlanetId:'naboo'}:r)};
 const bounded={...s,relationships:s.relationships.map(r=>r.id===mandate.actorId?rememberPersonalBoundary(s,r,'contact','Needs space.'):r)};
 for(const invalid of [noAP,awayActor,bounded,{...s,currentYear:s.currentYear+1},{...s,id:'other-owner'}]){
  assert.equal(conductPromotionReview(invalid,c,'mandate',target,undefined,()=>{throw Error('denied review drew RNG')},mandate.ticket).state,invalid);
 }
 assert.equal(conductPromotionReview(s,c,'unrecognized' as never,target,undefined,()=>{throw Error('unrecognized drew RNG')}).state,s);
 const result=conductPromotionReview(s,c,'mandate',target,undefined,()=>0,mandate.ticket);assert.ok(result.success,result.message);
 assert.equal(result.state.currentJobId,target);assert.equal(result.state.promotionMerit,normal.state.promotionMerit);assert.equal(result.state.apexPromotionProof,undefined);
 assert.deepEqual(result.state.factionRep,normal.state.factionRep);
 assert.equal(result.state.annualApLedger?.actionUsage?.['workplace:promotion_review:mandate'],1);
 const receipt=result.state.workplace?.lastPromotionReview!;assert.equal(receipt.actorId,mandate.actorId);assert.equal(receipt.actorKey,identityFor(s.relationships.find(r=>r.id===mandate.actorId)!).key);
 assert.equal(receipt.jobId,s.currentJobId);assert.equal(receipt.newJobId,target);assert.equal(receipt.ap,1);assert.equal(receipt.extraCredits,0);
 const loaded=migrateCharacterState(JSON.parse(JSON.stringify(result.state)))!;assert.deepEqual(loaded.workplace?.lastPromotionReview,receipt);
 assert.equal(conductPromotionReview(result.state,c,'mandate',target,undefined,()=>0,mandate.ticket).state,result.state);
 const approved=conductPromotionReview(s,c,'negotiate',target,undefined,()=>0,pay.ticket);assert.ok(approved.success,approved.message);
 assert.ok(approved.state.workplace!.salaryBonusPct>=6);assert.ok(approved.state.workplace!.lastPromotionReview!.extraCredits>0);
 assert.equal(approved.state.promotionMerit,normal.state.promotionMerit);
 const declined=conductPromotionReview(s,c,'negotiate',target,undefined,()=>.999,pay.ticket);assert.ok(declined.success);
 assert.equal(declined.state.currentJobId,target);assert.equal(declined.state.workplace?.lastPromotionReview?.outcome,'declined');
 assert.equal(declined.state.credits,normal.state.credits);
});
test('a genuine assigned clone service establishes a verified physical station immediately; a raw title cannot establish an employer',()=>{
 const catalog=buildCatalogForEra('clone_wars'),clone=createCharacter(catalog,{name:'Assigned clone',eraId:'clone_wars',startingAge:18,speciesId:'clone',factionId:'galactic_republic',originId:'clone_barrack_ward',homeworld:'Kamino'},makeSeededRng(441));
 assert.equal(clone.serviceObligation?.status,'active');assert.equal(clone.currentJobId,'cw_rep_clone_trooper');
 const station=actualCareerStation(clone,catalog);assert.ok(station);assert.equal(station.employer.planetId,clone.currentPlanetId);assert.equal(clone.careerHistory.at(-1)?.endYear,null);
 assert.equal(syncServicePosting(clone,catalog),clone);
 const raw={...clone,serviceObligation:undefined,careerNetwork:undefined,careerHistory:[]};
 assert.equal(actualCareerStation(raw,catalog),undefined);assert.equal(syncCareerNetwork(raw,catalog).careerNetwork?.active,undefined);
 assert.ok(getAnnualEconomyBreakdown(clone,catalog,true).salary>0);assert.equal(getAnnualEconomyBreakdown(raw,catalog,true).salary,0);
});

test('an adult raw current title cannot settle a salary or service year, but an actual legacy open appointment retains earned payroll',()=>{
 const {s}=employed(),raw={...s,careerNetwork:undefined,careerHistory:[],yearsInCurrentJob:0,promotionMerit:0};
 const forecast=getAnnualEconomyBreakdown(raw,c,true);assert.equal(forecast.salary,0);
 const advanced=ageUpYear(raw,c,()=>.99);
 assert.equal(advanced.lastBudget?.receipt?.lines.find(l=>l.sourceId==='salary')?.amount??0,0);
 assert.equal(advanced.yearsInCurrentJob,0);assert.equal(advanced.careerHistory.length,0);
 assert.equal(advanced.apexPromotionProof,undefined);
 const legacy={...s,careerNetwork:undefined};
 assert.equal(getAnnualEconomyBreakdown(legacy,c,true).salary,getAnnualEconomyBreakdown(s,c,true).salary);
 assert.ok(actualCareerStation(syncCareerNetwork(legacy,c),c));
});
