import test from 'node:test';
import assert from 'node:assert/strict';
import {BASE_CATALOG} from './catalog';
import {buildCatalogForEra} from './testCatalog';
import {applyForJob,createCharacter,getAvailableJobOperations,executeJobOperation,promoteCharacter,resignFromJob,migrateCharacterState} from './engine';
import {checkJobEligibility} from './simulation/employment';
import {checkPromotionEligibility,getBranchTargetIds} from './simulation/promotions';
import {evaluatePinnedGoalProgress,setPinnedTodayGoal} from './todayDeck';
import {actualCareerStation,syncCareerNetwork} from './careerNetwork';
import {forkPromotionGoal,readPromotionGoal} from './promotionGoal';
import {getRequiredPlanetsForJob} from './jobLocation';
import type {CharacterState,GameCatalog,JobData} from './types';
const c=buildCatalogForEra('age_of_rebellion');
function qualified(catalog:GameCatalog,job:JobData,alignment=0):CharacterState {
 const base=createCharacter(catalog,{name:'Career goal QA',startingAge:28,eraId:job.era[0],factionId:job.civilianInstitution?'independent_civilian':job.faction,forceSensitive:job.requirements.force.requiredSensitive,homeworld:getRequiredPlanetsForJob(job,catalog)[0]?.name??'Coruscant'},()=>.4);
 const state={...base,forceAlignment:alignment,forceLevel:90,stats:{health:95,morale:95,intellect:95,combat:95,charisma:95},credits:100000,actionsRemaining:12,maxActionsPerYear:12,factionRep:{...base.factionRep,[job.faction]:95}};
 return job.rankTier>1?{...state,careerHistory:[{jobId:job.id,title:job.title,rankTier:job.rankTier,factionId:job.faction,startYear:base.currentYear-1,endYear:base.currentYear-1,yearsServed:0}]}:state;
}
function legalPost(catalog:GameCatalog,job:JobData,alignment=0){
 const before=qualified(catalog,job,alignment),result=applyForJob(before,job.id,catalog);
 assert.ok(result.success,result.message);assert.ok(actualCareerStation(result.state,catalog));return result.state;
}
/** Controlled qualifying tenure/stat fixture: actual hiring and actual paid work,
 * not an organic lifetime claim; advancement itself uses the real resolver. */
function earned(s:CharacterState,catalog:GameCatalog){
 s={...s,age:s.age+7,currentYear:s.currentYear+7,yearsInCurrentJob:7,promotionMerit:85,actionsRemaining:12,maxActionsPerYear:12};
 for(const op of getAvailableJobOperations(s,catalog).slice(0,3)){const r=executeJobOperation(s,op.id,catalog,()=>0);assert.ok(r.success&&r.passed,r.message);s=r.state;}
 return s;
}
test('pinned promotion is not completed by merit or readiness, only actual appointed promotion; save, fork, stale rehire and repin',()=>{
 const job=c.jobs.find(j=>j.rankTier===1&&j.civilianInstitution&&j.promotionPath.nextJobId&&checkJobEligibility(qualified(c,j),j,c).eligible)!;
 assert.ok(job);let s=legalPost(c,job);
 s=setPinnedTodayGoal(s,'earn_promotion');
 const legacy={...s,promotionGoal:undefined,promotionMerit:85};
 assert.equal(evaluatePinnedGoalProgress(legacy,'earn_promotion',c).completed,false);
 const fake={...s,promotionMerit:85};assert.equal(evaluatePinnedGoalProgress(fake,'earn_promotion',c).status,'working');
 const nextHire=applyForJob(resignFromJob(s,c),job.id,c);assert.ok(nextHire.success,nextHire.message);assert.equal(evaluatePinnedGoalProgress(nextHire.state,'earn_promotion',c).status,'reselect');
 const target=job.promotionPath.nextJobId!;
 let ready=earned(s,c);const check=checkPromotionEligibility(ready,c,target);assert.ok(check.eligible,check.reasons.join('; '));
 assert.equal(evaluatePinnedGoalProgress(ready,'earn_promotion',c).status,'ready');assert.equal(evaluatePinnedGoalProgress(ready,'earn_promotion',c).completed,false);
 const pending={...ready,pendingEventId:'controlled-mandatory-event'};assert.equal(checkPromotionEligibility(pending,c,target).eligible,false);const denied=promoteCharacter(pending,c,target);assert.equal(denied.success,false);assert.equal(denied.state,pending);
 const reminder={...ready,pendingPromotionOffer:{fromJobId:job.id,fromTitle:job.title,fromTier:job.rankTier,year:ready.currentYear,eligibleJobIds:[target],fastTrackedByEvent:false}};
 assert.equal(evaluatePinnedGoalProgress(reminder,'earn_promotion',c).status,'ready');
 const success=promoteCharacter(reminder,c,target);assert.ok(success.success,success.message);const promoted=success.state;
 assert.equal(evaluatePinnedGoalProgress(promoted,'earn_promotion',c).completed,true);
 assert.equal(promoted.promotionGoal?.completed?.to.jobId,target);
 const migrated=migrateCharacterState(JSON.parse(JSON.stringify(promoted)),false)!;assert.equal(evaluatePinnedGoalProgress(migrated,'earn_promotion',c).completed,true);
 const foreign={...promoted,id:'different-owner'};assert.equal(readPromotionGoal(promoted.promotionGoal,foreign),undefined);
 const fork={...promoted,timeline:{...promoted.timeline,id:'different-route'} as CharacterState['timeline']};assert.equal(readPromotionGoal(promoted.promotionGoal,fork),undefined);const rebound=forkPromotionGoal(promoted,fork);assert.equal(rebound?.completed?.to.jobId,target);
 const restarted=setPinnedTodayGoal(promoted,'earn_promotion');assert.equal(evaluatePinnedGoalProgress(restarted,'earn_promotion',c).completed,false);
 const tampered={...promoted,careerHistory:promoted.careerHistory.map(h=>h.jobId===target?{...h,promoted:false}:h)};assert.equal(readPromotionGoal(promoted.promotionGoal,tampered),undefined);
});
test('actual Force appointment promotion honors target alignment without blocking permitted alignment',()=>{
 const f=buildCatalogForEra('great_hyperspace_war'),from=f.jobs.find(j=>j.id==='ghw_jedi_padawan_b3')!,target='ghw_jedi_guardian';
 const s=earned(legalPost(f,from,-75),f);const bad=checkPromotionEligibility(s,f,target);
 assert.equal(bad.eligible,false);assert.ok(bad.reasons.some(r=>r.includes('Force alignment')),bad.reasons.join('; '));assert.equal(promoteCharacter(s,f,target).state,s);
 const allowed={...s,forceAlignment:75};const good=checkPromotionEligibility(allowed,f,target);assert.ok(good.eligible,good.reasons.join('; '));assert.ok(promoteCharacter(allowed,f,target).success);
});
test('actual catalog graph preserves all ten authored same-tier linked advancement steps and rejects every rank skip',t=>{
 let total=0,rawNonadjacent=0,acceptedSameTier=0,acceptedSkips=0;
 for(const e of BASE_CATALOG.eras){const catalog=buildCatalogForEra(e.id),byId=new Map(catalog.jobs.map(j=>[j.id,j]));
 for(const j of catalog.jobs){total++;const legal=new Set(getBranchTargetIds(j,catalog));for(const id of new Set([j.promotionPath.nextJobId,...(j.promotionPath.branchJobIds??[]),...(j.promotion_paths??[])].filter((x):x is string=>!!x))){const target=byId.get(id);if(!target||target.rankTier===j.rankTier+1)continue;rawNonadjacent++;if(legal.has(id)){if(target.rankTier===j.rankTier)acceptedSameTier++;else acceptedSkips++;}}}
 }
 assert.equal(total,12652);assert.equal(rawNonadjacent,1223);assert.equal(acceptedSameTier,10);assert.equal(acceptedSkips,0);t.diagnostic(`${total} catalog rows; ${rawNonadjacent} raw nonadjacent declarations; ${acceptedSameTier} authored same-tier advancements; ${acceptedSkips} rank skips`);
});

test('risk-stratified lawful Tier 1 appointments and distinct real duties across all eras',t=>{
 const strata=[
  {id:'independent-institution',test:(j:JobData)=>!!j.civilianInstitution&&j.faction!=='independent_civilian'},
  {id:'species-or-origin',test:(j:JobData)=>!!j.requirements.species?.length||!!j.requirements.originId},
  {id:'force-sensitive',test:(j:JobData)=>j.requirements.force.requiredSensitive},
  {id:'posting-world',test:(j:JobData,catalog:GameCatalog)=>getRequiredPlanetsForJob(j,catalog).length>0},
 ];
 const totals={cells:0,catalogAbsent:0,qualificationBlocked:0,hired:0,assignedService:0,worked:0,advanced:0,notReady:0};const unavailable:string[]=[],opIds=new Set<string>(),eraCoverage=new Set<string>();
 for(const e of BASE_CATALOG.eras){const catalog=buildCatalogForEra(e.id);
  for(const stratum of strata){totals.cells++;const candidates=catalog.jobs.filter(j=>j.rankTier===1&&j.promotionPath.nextJobId&&stratum.test(j,catalog));
   if(!candidates.length){totals.catalogAbsent++;unavailable.push(`${e.id}/${stratum.id}: no rank-one candidate`);continue;}
   let hired:CharacterState|undefined,chosen:JobData|undefined;const blocked=new Set<string>();
   for(const j of candidates){
    const species=e.speciesPool.find(s=>j.requirements.species?.includes(s.id))??e.speciesPool.find(s=>s.id==='human')??e.speciesPool[0];
    if(!species)continue;
    const faction=j.civilianInstitution?'independent_civilian':j.faction;
    const alignment=j.requirements.force.allowedAlignment?.includes('neutral')?0:j.requirements.force.allowedAlignment?.includes('light')?75:j.requirements.force.allowedAlignment?.includes('dark')?-75:0;
    const base=createCharacter(catalog,{name:'Qualified role QA '+e.id+stratum.id,eraId:e.id,startingAge:28,speciesId:species.id,factionId:faction,originId:(j.requirements.originId??(species.id==='clone'?'clone_barrack_ward':undefined)) as CharacterState['originId'],homeworld:getRequiredPlanetsForJob(j,catalog)[0]?.name??'Coruscant',forceSensitive:j.requirements.force.requiredSensitive},()=>.41);
    const sample={...base,forceLevel:95,forceAlignment:alignment,stats:{health:95,morale:95,intellect:95,combat:95,charisma:95},credits:100000,actionsRemaining:12,maxActionsPerYear:12,factionRep:{...base.factionRep,[j.faction]:100}};
    if(sample.currentJobId===j.id&&sample.serviceObligation?.status==='active'){const actual=syncCareerNetwork(sample,catalog);if(actualCareerStation(actual,catalog)){hired=actual;chosen=j;totals.assignedService++;break;}}
    const check=checkJobEligibility(sample,j,catalog);if(!check.eligible){check.reasons.forEach(x=>blocked.add(x));continue;}
    const result=applyForJob(sample,j.id,catalog);if(!result.success){blocked.add(result.message);continue;}hired=result.state;chosen=j;break;
   }
   if(!hired||!chosen){totals.qualificationBlocked++;unavailable.push(`${e.id}/${stratum.id}: ${[...blocked].slice(0,3).join('; ')}`);continue;}
   totals.hired++;eraCoverage.add(e.id);assert.equal(hired.currentJobId,chosen.id);assert.equal(hired.careerHistory.at(-1)?.endYear,null);assert.ok(actualCareerStation(hired,catalog),chosen.id);
   if(chosen.civilianInstitution)assert.equal(hired.factionId,'independent_civilian');
   const ops=getAvailableJobOperations(hired,catalog);assert.ok(new Set(ops.map(o=>o.id)).size>=3,chosen.id);const op=ops.find(o=>o.riskTier==='routine')!;assert.ok(op,chosen.id);opIds.add(op.id);
   const work=executeJobOperation(hired,op.id,catalog,()=>0);assert.ok(work.success&&work.passed,chosen.id+' '+work.message);totals.worked++;
   const pending={...work.state,age:work.state.age+3,currentYear:work.state.currentYear+3,yearsInCurrentJob:3,promotionMerit:85,actionsRemaining:12,maxActionsPerYear:12};
   const gate=checkPromotionEligibility(pending,catalog);
   if(gate.eligible){const result=promoteCharacter(pending,catalog,gate.nextJob!.id);assert.ok(result.success,result.message);assert.equal(result.state.careerHistory.at(-1)?.promoted,true);totals.advanced++;}else{totals.notReady++;assert.ok(gate.reasons.length);}
  }
 }
 assert.equal(totals.cells,60);assert.equal(totals.hired+totals.catalogAbsent+totals.qualificationBlocked,60);assert.equal(totals.hired,totals.worked);assert.equal(totals.hired,totals.advanced+totals.notReady);assert.equal(eraCoverage.size,15);assert.ok(opIds.size>=30);assert.ok(totals.advanced>=15);
 t.diagnostic(JSON.stringify({...totals,eraCoverage:eraCoverage.size,distinctActualOperationIds:opIds.size,unavailable}));
});
