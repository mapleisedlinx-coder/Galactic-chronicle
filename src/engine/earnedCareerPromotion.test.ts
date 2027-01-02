import test from 'node:test';
import assert from 'node:assert/strict';

import { buildCatalogForEra } from './testCatalog';
import { ageUpYear,createCharacter,executeJobOperation,getAvailableJobOperations,getPromotionOptions,promoteCharacter,checkJobEligibility } from './engine';
import { getEarnedCareerPromotionGate,readApexProof } from './governance/apexProof';
import { recoverPendingDecisions } from './saves/pendingDecisions';
import { isOrganicPromotionTarget } from './simulation/pulse/career';
import type { CharacterState,GameCatalog,JobData } from './types';
import { actualCareerStation,syncCareerNetwork } from './careerNetwork';
import { getRequiredPlanetsForJob } from './jobLocation';
const c=buildCatalogForEra('clone_wars');
function qualified(catalog:GameCatalog,job:JobData,age=45):CharacterState{
 const base=createCharacter(catalog,{name:'Earned QA',startingAge:age,eraId:job.era[0],factionId:job.faction,forceSensitive:true},()=>.6);
 return {...base,age,currentJobId:job.id,yearsInCurrentJob:12,highestRankTier:job.rankTier,promotionMerit:100,actionsRemaining:12,forceSensitive:true,forceLevel:100,
 stats:{health:100,morale:100,intellect:100,combat:100,charisma:100},factionRep:{...base.factionRep,[job.faction]:100},credits:1000000,careerHistory:[],pendingEventId:null,pendingTransitionId:null,pendingCareerMilestoneId:null,pendingPromotionOffer:null};
}
test('actual bare Next Year cannot generate work or career promotion in ordinary and mid tiers across representative factions',()=>{
 const cases=['galactic_republic','independent_civilian','jedi_order','hutt_cartel','corporate_sector_authority'];
 for(const faction of cases)for(const tier of [1,5,10]){
  const job=c.jobs.find(j=>j.faction===faction&&j.rankTier===tier&&j.promotionPath.nextJobId);
  if(!job)continue;
  const before=qualified(c,job);
  const next=ageUpYear(before,c,()=>.97);
  assert.equal(next.currentJobId,job.id,faction+' T'+tier);
  assert.equal(readApexProof(next),undefined);
  assert.equal(getEarnedCareerPromotionGate(next,tier+1).met,false);
  assert.equal(next.pendingPromotionOffer,null);
  assert.equal(isOrganicPromotionTarget(next,job.promotionPath.nextJobId!,c),false);
  const stale={...next,pendingPromotionOffer:{fromJobId:job.id,fromTitle:job.title,fromTier:tier,year:next.currentYear,eligibleJobIds:[job.promotionPath.nextJobId!],fastTrackedByEvent:false}};
  const recovered=recoverPendingDecisions(stale,c,stale.eraId);
  assert.equal(recovered.state.pendingPromotionOffer,null);
  assert.equal(recovered.state.currentJobId,job.id);assert.equal(recovered.state.credits,stale.credits);
 }
});
test('real qualified work opens ordinary and sustained mid-career gates, repeats do not duplicate breadth, promotion resets',()=>{
 const job=c.jobs.find(j=>j.faction==='independent_civilian'&&j.rankTier===10&&j.promotionPath.nextJobId&&!j.requirements.species?.length)!;
 const prior=qualified(c,job),site=getRequiredPlanetsForJob(job,c)[0]?.id??prior.currentPlanetId;
 let s=syncCareerNetwork({...prior,currentPlanetId:site,careerHistory:[{jobId:job.id,title:job.title,factionId:job.faction,rankTier:job.rankTier,startYear:prior.currentYear-prior.yearsInCurrentJob,endYear:null,yearsServed:prior.yearsInCurrentJob}]},c);
 assert.equal(actualCareerStation(s,c)?.employer.planetId,site,'controlled appointment must have an actual verified workplace');
 const ops=getAvailableJobOperations(s,c);assert.ok(ops.length>=3);
 for(const op of ops.slice(0,3)){
  const r=executeJobOperation({...s,stats:qualified(c,job).stats},op.id,c,()=>0);assert.ok(r.success&&r.passed);s=r.state;
  const repeat=executeJobOperation({...s,stats:qualified(c,job).stats},op.id,c,()=>0);
  assert.equal(readApexProof(repeat.state)?.outcomes.length,readApexProof(s)?.outcomes.length);
 }
 const gate=getEarnedCareerPromotionGate(s,11);assert.equal(gate.count,3);assert.equal(gate.years,1);assert.equal(gate.met,false);
 const next=ageUpYear(s,c,()=>.97);
 assert.equal(next.currentYear,s.currentYear+1);assert.equal(next.currentJobId,job.id);
 const ready={...next,stats:qualified(c,job).stats,forceLevel:100,pendingEventId:null,pendingProceduralEvent:null,pendingCareerMilestoneId:null,pendingTransitionId:null,pendingTurningPoint:null,pendingPromotionOffer:null};
 const routine=getAvailableJobOperations(ready,c).find(o=>o.riskTier==='routine')!;
 const done=executeJobOperation(ready,routine.id,c,()=>0);assert.ok(done.success&&done.passed);
 assert.equal(getEarnedCareerPromotionGate(done.state,11).count,3);
 assert.equal(getEarnedCareerPromotionGate(done.state,11).years,2);
 assert.equal(getEarnedCareerPromotionGate(done.state,11).met,true);
 assert.equal(getEarnedCareerPromotionGate({...done.state,id:'other-life'},11).met,false);
 assert.equal(getEarnedCareerPromotionGate({...done.state,currentJobId:'other-job'},11).met,false);
 const target=getPromotionOptions(done.state,c).find(o=>o.targetJob.rankTier===11)!;
 const result=promoteCharacter({...done.state,stats:qualified(c,job).stats,forceLevel:100,factionRep:{...done.state.factionRep,[job.faction]:100}},c,target.targetJob.id);
 assert.ok(result.success,result.message);assert.equal(readApexProof(result.state),undefined);
});
test('legal youngling or youth career can earn real proof; same-year merit cannot skip minimum service',()=>{
 const j=c.jobs.find(j=>j.faction==='jedi_order'&&j.rankTier===1&&/youngling/i.test(j.title)&&j.promotionPath.nextJobId)!;
 assert.ok(j);
 const s=qualified(c,j,10),op=getAvailableJobOperations(s,c).find(o=>o.riskTier==='routine')!;
 assert.ok(op);
 const earned=executeJobOperation(s,op.id,c,()=>0);assert.ok(earned.success&&earned.passed,earned.message);
 assert.equal(getEarnedCareerPromotionGate(earned.state,2).met,true);
 const fresh={...s,yearsInCurrentJob:0,careerHistory:[]};
 const freshEarned=executeJobOperation(fresh,op.id,c,()=>0);assert.ok(freshEarned.success&&freshEarned.passed);
 assert.equal(getEarnedCareerPromotionGate(freshEarned.state,2).completedYear,false);
 assert.equal(getEarnedCareerPromotionGate(freshEarned.state,2).met,false);
});
test('past high rank alone cannot grant a novel unrelated high tier; prior exact title remains lawfully rehireable',()=>{
 const job=c.jobs.find(j=>j.faction==='independent_civilian'&&j.rankTier===3)!;
 const other=c.jobs.find(j=>j.rankTier===10&&j.faction==='galactic_republic')!;
 const s={...qualified(c,other),currentJobId:null,yearsInCurrentJob:0,highestRankTier:10,factionRep:{independent_civilian:100},careerHistory:[]};
 const blocked=checkJobEligibility(s,job,c);assert.equal(blocked.eligible,false);assert.ok(blocked.reasons.some(r=>r.includes('specific career ladder')));
 const record={jobId:job.id,title:job.title,factionId:job.faction,rankTier:job.rankTier,startYear:s.currentYear-10,endYear:s.currentYear-1,yearsServed:9};
 const rehire={...s,careerHistory:[record]};
 const elig=checkJobEligibility(rehire,job,c);
 // Any genuine location/species/Force prerequisite is still honored; earned appointment gate is no longer a blocker.
 assert.ok(!elig.reasons.some(r=>r.includes('specific career ladder')));
});
test('exceptional elected office requires actual campaign participation even when polling favors an inactive candidate',async()=>{
 const {declareCandidacy,runCampaignAction,resolveElectionDay}=await import('./elections');
 const seed=createCharacter(c,{name:'Civic QA',eraId:'clone_wars',factionId:'galactic_republic',homeworld:'Coruscant',startingAge:35},()=>.5);
 const ready={...seed,credits:100000,stats:{...seed.stats,charisma:85},factionRep:{...seed.factionRep,galactic_republic:80},actionsRemaining:8};
 const filed=declareCandidacy(ready,'municipal',['hyperlane_prosperity','civic_relief'],c,()=>.5);
 assert.ok(filed.success,filed.message);
 const leading=(state:CharacterState)=>{const campaign=state.electionState!.activeCampaign!,delta=campaign.electionYear-state.currentYear;return {...state,currentYear:campaign.electionYear,age:state.age+delta,electionState:{...state.electionState!,activeCampaign:{...campaign,playerPollPct:80,rivalPollPct:15}}};};
 assert.equal(resolveElectionDay(filed.state,c,()=>.5).resolution,null,'cannot settle before the documented election year');
 const idle=resolveElectionDay(leading(filed.state),c,()=>.5);
 assert.equal(idle.won,false);assert.match(idle.resolution?.summary??'',/0\/1 required campaign actions/);
 const active=runCampaignAction(filed.state,'rally',c,()=>.5);
 assert.ok(active.success,active.message);
 const voted=resolveElectionDay(leading(active.state),c,()=>.5);
 assert.ok(voted.won);assert.equal(voted.state.electionState?.heldOffice?.unlockedPoliticalRankTier,2);
 const invalid=leading(filed.state);invalid.electionState.activeCampaign.totalActionsTaken=NaN;
 assert.equal(resolveElectionDay(invalid,c,()=>.5).won,false);
});
