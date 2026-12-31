import assert from 'node:assert/strict';
import type { CharacterState, GameCatalog, JobData } from '../engine/types';
import { getEarnedCareerPromotionGate } from '../engine/governance/apexProof';
import { executeJobOperation, getAvailableJobOperations } from '../engine/simulation/jobOperations';

/** Test-only: align pre-existing accelerated-tenure fixtures with a coherent dated appointment.
 * Do not use to establish proof in real progression or production code. */
export function withFixtureTenure<T extends CharacterState>(state:T,years=state.yearsInCurrentJob):T {
  const started=state.currentYear-years;
  return {...state,yearsInCurrentJob:years,careerHistory:state.careerHistory.map(r=>
    r.jobId===state.currentJobId&&r.endYear===null?{...r,startYear:started,yearsServed:years}:r)};
}
/** Synthetic prerequisites for unit tests of independent reward/charter/catalog behavior, not progression. */
export function withFixtureCareerProof<T extends CharacterState>(state:T,targetTier:number):T {
  assert.ok(state.currentJobId);
  assert.ok(state.yearsInCurrentJob>=1);
  const dated=withFixtureTenure(state);
  const starts=dated.currentYear-dated.yearsInCurrentJob;
  const result={...dated,apexPromotionProof:{owner:dated.id,jobId:dated.currentJobId!,startedYear:starts,outcomes:[
    {id:'fixture-field-report',kind:'field' as const,year:starts,substantial:false},
    {id:'fixture-exemplary-duty',kind:'duty' as const,year:dated.currentYear,substantial:true},
    {id:'fixture-second-field-report',kind:'field' as const,year:dated.currentYear,substantial:false},
  ]}};
  assert.ok(getEarnedCareerPromotionGate(result,targetTier).met);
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
