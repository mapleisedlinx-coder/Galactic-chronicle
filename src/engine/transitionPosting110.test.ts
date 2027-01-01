import test from 'node:test';
import assert from 'node:assert/strict';
import {createCharacter,resolveEraTransition,getAnnualEconomyBreakdown,ageUpYear} from './engine';
import {buildCatalogForEra,jobsForEra,TRANSITIONS} from './testCatalog';
import {actualCareerStation,syncCareerNetwork} from './careerNetwork';
import {getRequiredPlanetsForJob} from './jobLocation';
import {evaluateTransitionJobEligibility,resolveTransitionContinuationJob} from './simulation/eraTransitions';
import {getJobById,getJobArchetype} from './catalogIndex';
import {getEarnedCareerPromotionGate} from './governance/apexProof';
import {getMeritSpecialty} from './simulation/jobMeritProfiles';
import type {CharacterState as Life} from './types';
const era='rise_of_first_order',dest='new_jedi_order';
const catalog=buildCatalogForEra(era,jobsForEra(dest));
const target=buildCatalogForEra(dest);
const transition=TRANSITIONS.find(t=>t.id==='trans_36_aby_exegol')!;
function posting(jobId:string,planet:string):Life {
 const job=getJobById(catalog,jobId)!;assert.ok(job,jobId);
 const created=createCharacter(catalog,{name:'Transition posting QA',eraId:era,speciesId:'human',factionId:job.faction,startingAge:26,homeworld:catalog.planets.find(p=>p.id===planet)!.name},()=>.5);
 const controlled:Life={...created,currentYear:36,age:26,currentPlanetId:planet,currentJobId:job.id,highestRankTier:job.rankTier,yearsInCurrentJob:2,promotionMerit:100,
   pendingTransitionId:transition.id,careerHistory:[{jobId:job.id,title:job.title,factionId:job.faction,rankTier:job.rankTier,startYear:34,endYear:null,yearsServed:2}],careerNetwork:undefined};
 return syncCareerNetwork(controlled,catalog);
}
for(const [caseId,jobId,planet] of [
 [11777,'civilian_rise_of_first_order_bounty_hunters_guild_guild_public_clinics_t4','pasaana'],
 [11782,'civilian_rise_of_first_order_chiss_ascendancy_ascendancy_civil_academy_t4','csilla'],
] as const)test(`Actual Exegol choice ${caseId}: lawful local successor or honest unassigned, no remote wages`,()=>{
 const before=posting(jobId,planet);assert.equal(actualCareerStation(before,catalog)?.employer.planetId,planet);
 const preview=resolveTransitionContinuationJob(before,'njo_nr_coalition_ranger','new_republic',catalog,target.jobs,dest);
 const result=resolveEraTransition(before,'exg_def_nr',catalog,()=>.99);assert.equal(result.success,true);
 const next=result.state;assert.equal(next.eraId,dest);assert.equal(next.currentPlanetId,planet);assert.equal(next.currentJobId,preview.eligible?preview.job?.id:null);
 assert.equal(next.highestRankTier,4);assert.equal(next.careerHistory[0].endYear,36);
 const job=getJobById(target,next.currentJobId);
 if(job){const worlds=getRequiredPlanetsForJob(job,target);assert.ok(!worlds.length||worlds.some(p=>p.id===planet),`${job.title} offsite on ${planet}`);
  assert.ok(job.rankTier<=4);assert.equal(actualCareerStation(next,target)?.employer.planetId,planet);
  const beforeJob=getJobById(catalog,jobId)!;assert.equal(getMeritSpecialty(job,getJobArchetype(job)),getMeritSpecialty(beforeJob,getJobArchetype(beforeJob)));
  assert.equal(next.yearsInCurrentJob,2);assert.equal(next.promotionMerit,100);
  assert.equal(getEarnedCareerPromotionGate(next,job.rankTier+1,target,job).met,false,'New appointment requires earned work and a completed year');
  const salary=getAnnualEconomyBreakdown(next,target,true).receipt.lines.find(l=>l.sourceId==='salary')!.amount;
  const annual=ageUpYear(next,target,()=>.99);assert.equal(annual.age,next.age+1);assert.equal(annual.lastBudget?.receipt?.lines.find(l=>l.sourceId==='salary')?.amount,salary);
  assert.equal(actualCareerStation(annual,target)?.employer.planetId,planet);
  console.log(JSON.stringify({caseId,job:job.id,station:planet,salary,annualYear:annual.currentYear}));
 }else{assert.equal(next.careerHistory.filter(h=>h.endYear==null).length,0);assert.equal(getAnnualEconomyBreakdown(next,target,true).salary,0);}
});

test('Actual Exegol choice 11972: business tenure cannot become clinical qualifications or free promotion',()=>{
 const before={...posting('fo_civ_business_owner_t2','pasaana'),promotionMerit:40,yearsInCurrentJob:1};
 const prev=getJobById(catalog,before.currentJobId)!;
 const preview=resolveTransitionContinuationJob(before,'njo_nr_coalition_ranger','new_republic',catalog,target.jobs,dest);
 const result=resolveEraTransition(before,'exg_def_nr',catalog,()=>.99);assert.equal(result.success,true);
 const next=result.state;assert.equal(next.currentJobId,preview.eligible?preview.job?.id:null);assert.equal(next.currentPlanetId,'pasaana');
 const job=getJobById(target,next.currentJobId);
 if(job&&getMeritSpecialty(job,getJobArchetype(job))===getMeritSpecialty(prev,getJobArchetype(prev))&&getJobArchetype(job)===getJobArchetype(prev)){
   assert.ok(job.rankTier<=prev.rankTier);assert.equal(next.yearsInCurrentJob,1);assert.equal(next.promotionMerit,40);
 }else{
   assert.equal(next.yearsInCurrentJob,0);assert.equal(next.promotionMerit,0);assert.equal(preview.matchedFromCareer,false);
   if(job){assert.equal(job.rankTier,1);assert.equal(getEarnedCareerPromotionGate(next,2,target,job).met,false);assert.match(result.message,/tenure and promotion merit do not transfer/);}
 }
 if(job)assert.equal(actualCareerStation(next,target)?.employer.planetId,'pasaana');
 console.log(JSON.stringify({caseId:11972,previous:prev.id,job:job?.id??null,tenure:next.yearsInCurrentJob,merit:next.promotionMerit}));
});

test('Missing and offsite destination rows fail closed; no local successor means no employer or salary',()=>{
 const before=posting('civilian_rise_of_first_order_bounty_hunters_guild_guild_public_clinics_t4','pasaana');
 const surgeon=getJobById(target,'njo_nr_bacta_surgeon')!;
 const controlled={...catalog,jobs:[getJobById(catalog,before.currentJobId)!,surgeon]};
 const preview=resolveTransitionContinuationJob(before,'njo_nr_coalition_ranger','new_republic',controlled,[surgeon],dest);
 assert.equal(preview.eligible,false);assert.equal(evaluateTransitionJobEligibility(before,'missing-destination-role',controlled,[surgeon]).eligible,false);
 assert.match(evaluateTransitionJobEligibility(before,surgeon.id,controlled,[surgeon]).reason??'',/Coruscant/);
 const result=resolveEraTransition(before,'exg_def_nr',controlled,()=>.99);assert.equal(result.success,true);
 const next=result.state;assert.equal(next.currentPlanetId,'pasaana');assert.equal(next.currentJobId,null);
 assert.equal(next.yearsInCurrentJob,0);assert.equal(next.promotionMerit,0);assert.equal(next.careerNetwork?.active,undefined);
 assert.equal(next.careerHistory.filter(h=>h.endYear==null).length,0);
 assert.equal(getAnnualEconomyBreakdown(next,target,true).receipt.lines.find(l=>l.sourceId==='salary')?.amount??0,0);
 assert.match(result.message,/unassigned/i);
});
