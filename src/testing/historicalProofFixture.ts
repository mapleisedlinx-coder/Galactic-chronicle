import assert from 'node:assert/strict';
import type {CharacterState,GameCatalog} from '../engine/types';
import {ageUpYear,applyMinigameOutcome,executeJobOperation,getAvailableJobOperations} from '../engine/engine';
import {getJobById,getMinigamesForJob} from '../engine/catalogIndex';
import {withFixtureCurrentAppointment,acknowledgeCareerCeremony} from './careerProofFixture';
import {deferPromotionReminder} from '../engine/simulation/promotionOffer';
import {historicalApexGate} from '../engine/governance/historicalAuthority';

/** Controlled existing role for structural historical-action tests. All mandate
 * proof still comes from real successful local operations and annual settlement. */
export function withFixtureEarnedHistoricalAuthority(s:CharacterState,c:GameCatalog):CharacterState{
 let current:CharacterState=withFixtureCurrentAppointment({...s,actionsRemaining:15,maxActionsPerYear:15,credits:Math.max(s.credits,2000000),
  stats:{health:100,morale:100,intellect:100,combat:100,charisma:100},forceLevel:100,
  factionRep:{...s.factionRep,[s.factionId]:100},pendingEventId:null,pendingTransitionId:null,pendingPromotionOffer:null,pendingCareerMilestoneId:null,pendingProceduralEvent:null,pendingTurningPoint:null},c);
 const jobId=current.currentJobId;
 for(let year=0;year<3;year++){
  const required=historicalApexGate(current,c).required;
  // Actual routine + tactical work is sufficient for the two-outcome mandate.
  // Rolled aptitude caps may legitimately prevent high-stakes field success;
  // don't force unnecessary difficult work or fake a successful receipt.
  for(const op of getAvailableJobOperations(current,c).slice(0,required)){
   const done=executeJobOperation(current,op.id,c,()=>0);assert.ok(done.success,op.id+': '+done.message);current=done.state;
  }
  // The same current appointment can demonstrate an independently scored duty
  // if harder field work was unsuccessful. The real resolver records earned proof.
  const job=getJobById(c,current.currentJobId,current);assert.ok(job);
  for(const duty of getMinigamesForJob(job,c)){
   const gate=historicalApexGate(current,c);
   if(gate.count>=gate.required&&gate.substantial)break;
   const done=applyMinigameOutcome(current,{mode:'job',id:duty.id,title:duty.title,won:true,score:96},c,()=>0);
   assert.ok(done.success,duty.id+': '+done.message);current=done.state;
  }
  if(!historicalApexGate(current,c).lock)break;
  const advanced=acknowledgeCareerCeremony(ageUpYear(current,c,()=>.99),c);
  assert.equal(advanced.currentYear,current.currentYear+1);assert.equal(advanced.currentJobId,jobId);assert.ok(advanced.alive);
  current=deferPromotionReminder(advanced);
 }
 assert.equal(historicalApexGate(current,c).lock,undefined);
 return {...current,credits:s.credits,actionsRemaining:s.actionsRemaining,stats:s.stats,factionRep:s.factionRep,
  galactic_heat:s.galactic_heat,galacticState:s.galacticState};
}
