import assert from 'node:assert/strict';
import type { CharacterState, GameCatalog, JobData } from '../engine/types';
import { getJobById,getMinigamesForJob,getJobArchetype } from '../engine/catalogIndex';
import {getMeritSpecialty} from '../engine/simulation/jobMeritProfiles';
import {ensureAnnualApLedger} from '../engine/actionPoints';
import { getEarnedCareerPromotionGate } from '../engine/governance/apexProof';
import { resolveCareerMilestone } from '../engine/simulation/careerChanges';
import { executeJobOperation, getAvailableJobOperations } from '../engine/simulation/jobOperations';
import { canonicalCareerEmployer, verifiedCareerStation } from '../engine/careerStationCore';
import { getRequiredPlanetsForJob } from '../engine/jobLocation';
import { catalogForCharacter } from '../engine/governance/registry';

/** Controlled qualified existing appointment for catalog/advancement fixtures.
 * Unlike withFixtureCareerProof this never creates earned work or merit.
 * The caller must still perform each actual required duty and promotion. */
export function withFixtureCurrentAppointment<T extends CharacterState>(state:T,raw:GameCatalog):T {
  const catalog=catalogForCharacter(raw,state), job=getJobById(catalog,state.currentJobId,state);
  assert.ok(job,'Expected real catalog role');
  const required=getRequiredPlanetsForJob(job,catalog);
  const planetId=required.length&&!required.some(p=>p.id===state.currentPlanetId)?required[0].id:state.currentPlanetId;
  const started=state.currentYear-Math.max(0,state.yearsInCurrentJob);
  const next={...state,currentPlanetId:planetId,careerHistory:[
    ...state.careerHistory.filter(h=>h.endYear!==null),
    {jobId:job.id,title:job.title,factionId:job.faction,rankTier:job.rankTier,startYear:started,endYear:null,yearsServed:Math.max(0,state.yearsInCurrentJob)}
  ],careerNetwork:{owner:state.id,active:canonicalCareerEmployer(state,catalog,job,planetId),assignedYear:started,records:[],serviceReceipts:{}}};
  assert.ok(verifiedCareerStation(next,catalog,job),'Expected controlled verified appointment: '+job.id);
  return next;
}

/** Test-only: align pre-existing accelerated-tenure fixtures with a coherent dated appointment.
 * Do not use to establish proof in real progression or production code. */
export function withFixtureTenure<T extends CharacterState>(state:T,years=state.yearsInCurrentJob):T {
  const started=state.currentYear-years;
  return {...state,yearsInCurrentJob:years,careerHistory:state.careerHistory.map(r=>
    r.jobId===state.currentJobId&&r.endYear===null?{...r,startYear:started,yearsServed:years}:r)};
}
/** Synthetic prerequisites for unit tests of independent reward/charter/catalog behavior, not progression. */
export function withFixtureCareerProof<T extends CharacterState>(state:T,targetTier:number,catalog:GameCatalog):T {
  assert.ok(state.currentJobId);
  assert.ok(state.yearsInCurrentJob>=1);
  const dated=withFixtureTenure(state);
  const starts=dated.currentYear-dated.yearsInCurrentJob;
  const job=getJobById(catalog,dated.currentJobId,dated);assert.ok(job);
  const specialty=getMeritSpecialty(job,getJobArchetype(job));
  const operations=getAvailableJobOperations({...dated,pendingEventId:null,pendingCareerMilestoneId:null,pendingPromotionOffer:null,pendingTurningPoint:null,pendingTransitionId:null},catalog);
  const routine=operations.find(o=>o.riskTier==='routine')?.id??job.id+'__op_'+specialty+'_routine';
  const tactical=operations.find(o=>o.riskTier==='tactical')?.id??job.id+'__op_'+specialty+'_tactical';
  const duty=getMinigamesForJob(job,catalog)[0];assert.ok(duty);
  const ledger=ensureAnnualApLedger(dated);
  const result={...dated,annualApLedger:{...ledger,actionUsage:{...ledger.actionUsage,['job_op:'+tactical]:1,['minigame:job:'+duty.id]:1}},
    apexPromotionProof:{owner:dated.id,jobId:job.id,startedYear:starts,outcomes:[
      {id:routine,kind:'field' as const,year:starts,substantial:false},
      {id:duty.id,kind:'duty' as const,year:dated.currentYear,substantial:true},
      {id:tactical,kind:'field' as const,year:dated.currentYear,substantial:true},
    ]}};
  assert.ok(getEarnedCareerPromotionGate(result,targetTier,catalog,job).met);
  return result;
}
/** Explicit prior appointment for fixtures exercising unrelated milestone or reappointment rules. */
export function withPreviouslyHeldJob<T extends CharacterState>(state:T,job:JobData):T {
  return {...state,highestRankTier:Math.max(state.highestRankTier??1,job.rankTier),careerHistory:[...state.careerHistory,{
    jobId:job.id,title:job.title,factionId:job.faction,rankTier:job.rankTier,startYear:state.currentYear-3,endYear:state.currentYear-1,yearsServed:2,
  }]};
}
/** Real career operation settlement, no synthetic proof or stat/financial mutations. */
export function doCareerOperation<T extends CharacterState>(state:T,catalog:GameCatalog,which:'routine'|'tactical'|'high_stakes'='routine'):CharacterState {
  const op=getAvailableJobOperations(state,catalog).find(v=>v.riskTier===which);
  assert.ok(op, `Expected lawful ${which} operation in ${state.currentJobId}`);
  const result=executeJobOperation(state,op.id,catalog,()=>0);
  assert.ok(result.success&&result.passed,result.message);
  return result.state;
}

/** A controlled existing office for unit tests that isolate policy/presentation
 * from appointment acquisition. No production code calls this helper. */
export function withFixtureAuthorityAppointment<T extends CharacterState>(state:T,catalog:GameCatalog):T{
  const job=getJobById(catalog,state.currentJobId,state);assert.ok(job);
  const started=state.currentYear-Math.max(0,state.yearsInCurrentJob);
  return {...state,factionId:job.faction,careerHistory:[
    ...state.careerHistory.filter(h=>h.endYear!==null),
    {jobId:job.id,title:job.title,factionId:job.faction,rankTier:job.rankTier,startYear:started,endYear:null,yearsServed:Math.max(0,state.yearsInCurrentJob)}
  ]};
}

/** A controlled advancement chain must resolve the actual career ceremony before its next appointment. */
export function acknowledgeCareerCeremony<T extends CharacterState>(s:T,catalog:GameCatalog):T {
  if(!s.pendingCareerMilestoneId)return s;
  const milestone=catalog.careerMilestones?.find(m=>m.id===s.pendingCareerMilestoneId);
  assert.ok(milestone,`Missing actual milestone ${s.pendingCareerMilestoneId}`);
  const result=resolveCareerMilestone(s,milestone.choices[0].id,catalog);
  assert.ok(result.success,result.message);assert.equal(result.state.pendingCareerMilestoneId,null);
  return result.state as T;
}
