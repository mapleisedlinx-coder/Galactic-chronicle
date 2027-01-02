import assert from 'node:assert/strict';
import test from 'node:test';
import { transitionAuthorityReadiness } from './transitionTerms';
import { AGE_GATES, getJobMinimumAge, isJobAgeEligible } from './ageAndRoleGates';
import { getTierAuthorityProfile } from './governance/authority';
import { getGalacticDirectivesForCharacter } from './governance/directives';
import { executeGalacticDirective } from './governance/executeDirective';
import { createCharacter, applyForJob, getJobById, getTransitionOutcomeForCharacter, resolveEraTransition,ageUpYear,executeJobOperation,getAvailableJobOperations } from './engine';
import { checkJobEligibility } from './simulation/employment';
import {deferPromotionReminder} from './simulation/promotionOffer';
import {acknowledgeCareerCeremony} from '../testing/careerProofFixture';
import {historicalApexGate,historicalThroneCost} from './governance/historicalAuthority';
import {actualCareerStation,syncCareerNetwork} from './careerNetwork';
import {readApexProof} from './governance/apexProof';
import { enforceAttributeHardCaps } from './statGrowth';
import { buildCatalogForEra, jobsForEra, makeSeededRng, TRANSITIONS } from './testCatalog';
import type { CharacterState } from './types';

const transition=TRANSITIONS.find(t=>t.id==='trans_36_aby_exegol')!;
const catalog=buildCatalogForEra('rise_of_first_order',jobsForEra('new_jedi_order'));
const job=getJobById(catalog,'fo_fleet_admiral_t15')!;

// Disclosed controlled zero-service prior-rank fixture, matching the official
// case11996 eligibility setup. The current appointment itself is actually hired
// by the canonical resolver with personal caps enforced, not a fabricated title.
function withClock<T>(fn:()=>T):T{const now=Date.now,random=Math.random;Date.now=()=>1711156000000;Math.random=makeSeededRng(205);try{return fn();}finally{Date.now=now;Math.random=random;}}
function actualHire(age:number,year:number):CharacterState{
 const created=createCharacter(catalog,{name:'Controlled divergence fixture',eraId:'rise_of_first_order',factionId:'first_order',
  startingAge:age,startingYear:year,speciesId:'human',homeworld:'Corellia',livingGalaxy:true,sandboxRules:{difficulty:'standard',instability:0}},makeSeededRng(6));
 const qualified=enforceAttributeHardCaps({...created,stats:{...created.stats,intellect:100,combat:100,charisma:100,health:100,morale:100},
  factionRep:{...created.factionRep,first_order:100},credits:2000000,
  careerHistory:[{jobId:job.id,title:job.title,factionId:job.faction,rankTier:job.rankTier,startYear:created.currentYear,endYear:created.currentYear,yearsServed:0}]});
 assert.equal(checkJobEligibility(qualified,job,catalog).eligible,true);
 const hired=applyForJob(qualified,job.id,catalog);assert.equal(hired.success,true,hired.message);
 return acknowledgeCareerCeremony(hired.state,catalog);
}
function annual(state:CharacterState):CharacterState{
 const n=deferPromotionReminder(acknowledgeCareerCeremony(ageUpYear(state,catalog,()=>.97),catalog));
 assert.equal(n.currentYear,state.currentYear+1);assert.ok(n.alive);return n;
}
function work(s:CharacterState):CharacterState{
 let n=s;const ops=getAvailableJobOperations(n,catalog);assert.ok(ops.length>=3);
 for(const op of ops.slice(0,3)){const result=executeJobOperation(n,op.id,catalog,()=>.01);assert.ok(result.success&&result.passed,result.message);n=result.state;}
 return n;
}
function appointed(age:number,pending=true):CharacterState{return withClock(()=>{
 let state=actualHire(pending?age-1:age,transition.trigger_year-1);
 if(pending)state=syncCareerNetwork(annual(state),catalog);
 assert.equal(state.age,age);assert.equal(state.currentYear,pending?transition.trigger_year:transition.trigger_year-1);
 assert.equal(state.pendingTransitionId,pending?transition.id:null);
 assert.equal(getTierAuthorityProfile(state,catalog).rankTier,15);
 assert.equal(state.careerHistory.filter(h=>h.endYear===null).length,1);return state;
});}
function earned(age:number,pending=true):CharacterState{return withClock(()=>{
 let s=actualHire(age-(pending?2:1),transition.trigger_year-2);
 s=work(s);s=annual(s);s=work(s);if(pending)s=annual(s);
 assert.equal(s.age,age);assert.equal(s.pendingTransitionId,pending?transition.id:null);
 assert.equal(historicalApexGate(s,catalog).lock,undefined);return s;
});}
const choices=(s:CharacterState)=>getTransitionOutcomeForCharacter(transition,s,catalog).choices;

test('Exegol high-tier officers under 22 retain preservation but cannot open an ineligible sovereign appointment',()=>{
 const stale=choices(earned(22)).find(c=>c.isTimelineDivergence)!;
 assert.ok(stale);
 for(const age of [18,21]){
  const state=appointed(age), offered=choices(state);
  assert.ok(offered.some(c=>c.isFactionPreservation));
  assert.ok(offered.some(c=>!c.isFactionPreservation&&!c.isTimelineDivergence));
  assert.ok(!offered.some(c=>c.isTimelineDivergence));
  const display=transitionAuthorityReadiness(age,getTierAuthorityProfile(state,catalog).rankTier,offered);
  assert.equal(display.preservation,true);assert.equal(display.divergence,false);assert.match(display.divergenceText,/Requires Age 22/);
  const denied=resolveEraTransition(state,stale.id,catalog,()=>.99);
  assert.equal(denied.success,false);assert.equal(denied.state,state);
  assert.equal(state.pendingTransitionId,transition.id);assert.equal(state.currentJobId,job.id);
 }
});

test('Age18 lawful preservation and ordinary Exegol decisions remain usable',()=>{
 const state=appointed(18),offered=choices(state);
 const preserve=offered.find(c=>c.isFactionPreservation)!;
 const held=resolveEraTransition(state,preserve.id,catalog,()=>.99);
 assert.equal(held.success,true);assert.equal(held.state.currentJobId,job.id);
 assert.equal(held.state.pendingTransitionId,null);assert.equal(held.state.eraId,'rise_of_first_order');
 assert.ok(!held.state.currentJobId?.startsWith('alt_sovereign_'));
 const normal=offered.find(c=>!c.isFactionPreservation&&!c.isTimelineDivergence)!;
 const historical=resolveEraTransition(state,normal.id,catalog,()=>.99);
 assert.equal(historical.success,true);assert.equal(historical.state.eraId,transition.to_era);
 assert.equal(historical.state.pendingTransitionId,null);
 assert.ok(!historical.state.currentJobId?.startsWith('alt_sovereign_'));
});

test('Age22 lawful Exegol divergence creates an eligible scoped sovereign and rejects replay',()=>{
 const passive=appointed(22);assert.ok(!choices(passive).some(c=>c.isTimelineDivergence));
 const state=earned(22),choice=choices(state).find(c=>c.isTimelineDivergence)!;
 assert.ok(choice);
 assert.equal(transitionAuthorityReadiness(state.age,getTierAuthorityProfile(state,catalog).rankTier,choices(state)).divergenceText,'Offered now');
 const result=resolveEraTransition(state,choice.id,catalog,()=>.99);
 assert.equal(result.success,true);
 const next=result.state,sovereign=getJobById(catalog,next.currentJobId,next)!;
 assert.ok(sovereign?.id.startsWith('alt_sovereign_'));
 assert.equal(next.credits,state.credits-historicalThroneCost(job));assert.equal(next.actionsRemaining,state.actionsRemaining-1);
 assert.equal(next.yearsInCurrentJob,0);assert.equal(next.promotionMerit,0);assert.equal(readApexProof(next),undefined);assert.ok(actualCareerStation(next,catalog));
 assert.equal(getJobMinimumAge(sovereign),AGE_GATES.SOVEREIGN_DIVERGENCE);
 assert.equal(AGE_GATES.SOVEREIGN_DIVERGENCE,22);
 assert.equal(isJobAgeEligible(next.age,sovereign),true);
 assert.equal(getTierAuthorityProfile(next,catalog).rankTier,15);
 assert.equal(next.id,state.id);assert.equal(next.currentYear,state.currentYear);assert.equal(next.pendingTransitionId,null);
 const open=next.careerHistory.filter(h=>h.endYear===null);
 assert.equal(open.length,1);assert.equal(open[0].jobId,sovereign.id);
 const oldIndex=state.careerHistory.findIndex(h=>h.endYear===null);
 assert.equal(next.careerHistory[oldIndex].jobId,job.id);assert.equal(next.careerHistory[oldIndex].endYear,state.currentYear);
 assert.equal(getJobById(catalog,sovereign.id),undefined,'dynamic office is owner-scoped');
 const replay=resolveEraTransition(next,choice.id,catalog,()=>.99);
 assert.equal(replay.success,false);assert.equal(replay.state,next);
});

test('Sovereign Command uses the generated appointment age before any AP or credit charge',()=>{
 for(const age of [18,21]){
  const state=appointed(age,false);
  const directive=getGalacticDirectivesForCharacter(state,catalog).find(d=>d.id==='diverge_timeline')!;
  assert.equal(directive.unlocked,false);assert.match(directive.lockReason??'',/Age 22/);
  assert.ok(getGalacticDirectivesForCharacter(state,catalog).some(d=>d.id==='field_operation'&&d.unlocked));
  const denied=executeGalacticDirective(state,'diverge_timeline',catalog,()=>.1);
  assert.equal(denied.success,false);assert.equal(denied.outcome,'blocked');assert.match(denied.message,/Age 22/);
  assert.equal(denied.state,state);assert.equal(denied.state.credits,state.credits);
  assert.equal(denied.state.actionsRemaining,state.actionsRemaining);
  assert.equal(getTierAuthorityProfile(denied.state,catalog).rankTier,15);
 }
});

test('Age22 direct Sovereign Command lawfully creates the same scoped sovereign appointment',()=>{
 const passive=appointed(22,false);assert.ok(!getGalacticDirectivesForCharacter(passive,catalog).find(d=>d.id==='diverge_timeline')?.unlocked);
 const state=earned(22,false);
 const directive=getGalacticDirectivesForCharacter(state,catalog).find(d=>d.id==='diverge_timeline')!;
 assert.equal(directive.unlocked,true);
 const result=executeGalacticDirective(state,'diverge_timeline',catalog,()=>.1);
 assert.equal(result.success,true,result.message);assert.equal(result.divergedTimeline,true);
 const next=result.state,sovereign=getJobById(catalog,next.currentJobId,next)!;
 assert.ok(sovereign?.id.startsWith('alt_sovereign_'));
 assert.equal(next.credits,state.credits-historicalThroneCost(job));assert.equal(next.actionsRemaining,state.actionsRemaining-1);
 assert.equal(next.yearsInCurrentJob,0);assert.equal(next.promotionMerit,0);assert.equal(readApexProof(next),undefined);assert.ok(actualCareerStation(next,catalog));
 assert.equal(getJobMinimumAge(sovereign),AGE_GATES.SOVEREIGN_DIVERGENCE);
 assert.equal(isJobAgeEligible(next.age,sovereign),true);
 assert.equal(getTierAuthorityProfile(next,catalog).rankTier,15);
 assert.equal(next.id,state.id);assert.equal(next.currentYear,state.currentYear);
 const oldIndex=state.careerHistory.findIndex(h=>h.endYear===null);
 assert.equal(next.careerHistory[oldIndex].jobId,job.id);assert.equal(next.careerHistory[oldIndex].endYear,state.currentYear);
 const open=next.careerHistory.filter(h=>h.endYear===null);
 assert.equal(open.length,1);assert.equal(open[0].jobId,sovereign.id);
 assert.equal(getJobById(catalog,sovereign.id),undefined);
});
