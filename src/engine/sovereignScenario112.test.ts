import {getCharacterRankTier} from './livingHistory';
import {withFixtureCurrentAppointment} from '../testing/careerProofFixture';
import {previewReactiveApexFork,enactReactiveDivergenceFork} from './divergence/forks';
import {ensureReactiveDivergenceState,getEffectiveDivergenceRankTier} from './divergence/threads';
import test from 'node:test';
import assert from 'node:assert/strict';
import {buildCatalogForEra} from './testCatalog';
import {createCharacter,applyForJob,getAvailableJobOperations,promoteCharacter,executeJobOperation,retireFromCareer,resolveEventChoice} from './engine';
import {buildReplayLaunchOptions} from './replay/setup';
import {sovereignAppointment,sovereignScenarioRecord} from './sovereignScenario/model';
import {sovereignExitQuote,abdicateSovereignScenario,reconcileSovereignAppointment} from './sovereignScenario/exit';
import {getEffectiveCommandTier} from './commandHierarchy';
import {getTierAuthorityProfile} from './governance/authority';
import {getCharacterCareerTier} from './catalogIndex';
import {getSupremacyThronePerks,applySupremacyAscensionAck} from './governance/supremacy';
import {getApexPromotionGate,readApexProof} from './governance/apexProof';
import {executeGalacticDirective} from './governance/executeDirective';
import {quoteSovereignPublicExpense} from './sovereignScenario/treasury';
import {performPoliticalAction} from './simulation/politicalActions';
import {migrateCharacterState} from './simulation/saveGame';
import type {CharacterState,EventData} from './types';
const offices=['sovereign_emperor','sovereign_chancellor'] as const;
const situations=['established','fragile','inherited-crisis'] as const;
const modes=['casual','standard','hard','survival'] as const;

test('24 lawful sovereign starts: actual office, no unearned career rank or private perks, exact exit and reload',()=>{
 for(const id of offices)for(const situation of situations)for(const difficulty of modes){
  const opts=buildReplayLaunchOptions(id,4433,difficulty,'Scenario ruler',{situation})!;
  const c=buildCatalogForEra(opts.eraId!);
  const s=createCharacter(c,opts);
  const appointment=sovereignAppointment(s,c);assert.ok(appointment);
  assert.equal(s.age,id==='sovereign_emperor'?45:36);
  assert.equal(s.currentYear,id==='sovereign_emperor'?-14:5);
  assert.equal(s.careerHistory.length,1);
  assert.equal(s.careerHistory[0].source,'sovereign-scenario');
  assert.equal(s.careerHistory[0].yearsServed,0);
  assert.equal(getCharacterCareerTier(s,c),1);
  assert.equal(s.highestRankTier,1);
  assert.equal(getTierAuthorityProfile(s,c).rankTier,0);
  assert.equal(getEffectiveCommandTier(s,c).activeTier,0);
  // Even if enough private cash and an actual history thread exist, a bounded
  // scenario appointment cannot use earned-career reactive apex powers.
  const divergence=ensureReactiveDivergenceState(s);
  const rich={...s,credits:100000,divergenceEngine:{...divergence,threads:divergence.threads.map(t=>t.id==='diplomatic_reform'?{...t,progress:70}:t)}};
  assert.equal(getEffectiveDivergenceRankTier(rich,c),0);
  assert.equal(getCharacterRankTier(rich,c),0);
  assert.equal(previewReactiveApexFork(rich,c,'diplomatic_reform','fracture_open'),null);
  const deniedFork=enactReactiveDivergenceFork(rich,c,'diplomatic_reform','fracture_open');
  assert.equal(deniedFork.success,false);assert.strictEqual(deniedFork.state,rich);
  // Controlled event payload isolates the real event dispatcher from narrative
  // content: a scenario ruler may resolve the personal choice, not gain generic
  // career-scale power or mutate the polity via an unearned rank.
  const directEvent:EventData={id:'qa_scenario_generic_impact',title:'Controlled impact',category:'galactic',prompt:'Review a fictional archived report.',eras:[s.eraId],minAge:18,maxAge:80,weight:1,choices:[{id:'review',label:'Review',success_outcome:{text:'Reviewed.',stat_changes:{},credits_delta:0,reputation_delta:{},death_chance:0,stability_delta:-12,rival_power_shift:8},fail_outcome:{text:'No change.',stat_changes:{},credits_delta:0,reputation_delta:{},death_chance:0}}]};
  const eventState={...s,pendingEventId:directEvent.id};
  const eventResult=resolveEventChoice(eventState,'review',{...c,events:[...c.events,directEvent]},()=>.99);
  assert.ok(eventResult.success);
  assert.equal(eventResult.state.galacticState?.galacticStability,s.galacticState?.galacticStability);
  assert.deepEqual(eventResult.state.galacticState?.factionPowerBalance,s.galacticState?.factionPowerBalance);

  assert.equal(getSupremacyThronePerks(s,c).annualStipendCredits,0);
  assert.strictEqual(applySupremacyAscensionAck(s,c).state,s);
  assert.equal(getAvailableJobOperations(s,c).length,0);
  const policy=quoteSovereignPublicExpense(s,c,'directive:planetary_charter');
  const enacted=executeGalacticDirective(s,'planetary_charter',c,()=>0);
  assert.equal(enacted.success,!!policy?.eligible,enacted.message);
  assert.equal(enacted.state.credits,s.credits);assert.equal(enacted.state.highestRankTier,1);assert.equal(enacted.state.apexPromotionProof,undefined);
  assert.equal(performPoliticalAction(s,'campaign_lobby',c).success,false);
  assert.equal(retireFromCareer(s,c).success,false);
  assert.equal(applyForJob(s,appointment.job.id,c).success,false);
  const roundtrip=migrateCharacterState(JSON.parse(JSON.stringify(s)));assert.ok(roundtrip);
  assert.ok(sovereignAppointment(roundtrip,c));
  assert.equal(roundtrip.highestRankTier,1);
  const quote=sovereignExitQuote(s,c)!;
  const changed={...s,currentPlanetId:'naboo'};
  assert.equal(sovereignAppointment(changed,c),undefined);
  assert.equal(abdicateSovereignScenario(changed,c,quote.ticket).success,false);
  assert.equal(abdicateSovereignScenario({...s,pendingEventId:'pending-test'},c,quote.ticket).success,false);
  assert.equal(abdicateSovereignScenario({...s,id:'another-owner'},c,quote.ticket).success,false);
  assert.equal(abdicateSovereignScenario({...s,alive:false},c,quote.ticket).success,false);
  const r=abdicateSovereignScenario(s,c,quote.ticket);
  assert.ok(r.success);
  assert.equal(r.state.credits,s.credits);
  assert.deepEqual(r.state.sovereignTreasury,s.sovereignTreasury);
  assert.equal(r.state.currentJobId,null);
  assert.equal(sovereignScenarioRecord(r.state)?.endedYear,s.currentYear);
  assert.equal(getCharacterCareerTier(r.state,c),1);
  assert.equal(applyForJob(r.state,appointment.job.id,c).success,false);
  assert.equal(retireFromCareer(r.state,c).success,false);
  assert.equal(abdicateSovereignScenario(r.state,c,quote.ticket).success,false);
  assert.ok(migrateCharacterState(JSON.parse(JSON.stringify(r.state))));
  const lost=reconcileSovereignAppointment({...s,politicalCorruption:80,sovereignAgenda:{...s.sovereignAgenda!,stabilityScore:30}},c);
  assert.equal(lost.currentJobId,null);
  assert.equal(lost.credits,s.credits);
  assert.equal(sovereignScenarioRecord(lost)?.exitReason,'appointment-ended');
 }
});

test('unknown imported outcome IDs and invented substantial routine cannot unlock a real apex promotion',()=>{
 const c=buildCatalogForEra('clone_wars'),job=c.jobs.find(j=>j.id==='cw_rep_supreme_chancellor_t14')!,target=job.promotionPath.nextJobId!;
 const b=createCharacter(c,{name:'Qualified controlled QA',startingAge:30,eraId:'clone_wars',factionId:job.faction},()=>.55);
 const s:CharacterState=withFixtureCurrentAppointment({...b,age:45,currentJobId:job.id,currentPlanetId:'coruscant',highestRankTier:14,yearsInCurrentJob:15,promotionMerit:100,credits:2e6,actionsRemaining:10,maxActionsPerYear:10,
  stats:{health:100,morale:100,intellect:100,charisma:100,combat:100},statProfile:{...b.statProfile!,caps:{intellect:100,charisma:100,combat:100,forceLevel:100}},factionRep:{...b.factionRep,[job.faction]:100}},c);
 const forged:CharacterState={...s,apexPromotionProof:{owner:s.id,jobId:job.id,startedYear:s.currentYear-15,outcomes:['fake-unrecognized-1','fake-unrecognized-2'].map(id=>({id,kind:'field',year:s.currentYear,substantial:true}))}};
 const imported=migrateCharacterState(JSON.parse(JSON.stringify(forged)));assert.ok(imported);
 assert.equal(getApexPromotionGate(imported,15,c,job).met,false);
 const denied=promoteCharacter(imported,c,target);assert.equal(denied.success,false);assert.equal(denied.state.credits,s.credits);
 const ops=getAvailableJobOperations(s,c);
 const routine=executeJobOperation(s,ops[0].id,c,()=>0);assert.ok(routine.success&&routine.passed);
 const falseRoutine={...routine.state,apexPromotionProof:{...routine.state.apexPromotionProof!,outcomes:routine.state.apexPromotionProof!.outcomes.map(o=>({...o,substantial:true}))}};
 assert.equal(readApexProof(falseRoutine,c,job)?.outcomes.length,0);
 const tactical=executeJobOperation(routine.state,ops[1].id,c,()=>0);assert.ok(tactical.success&&tactical.passed);
 assert.equal(getApexPromotionGate(tactical.state,15,c,job).met,true);
 const altered={...tactical.state,apexPromotionProof:{...tactical.state.apexPromotionProof!,outcomes:tactical.state.apexPromotionProof!.outcomes.map(o=>({...o,id:job.id+'__op_medical_tactical'}))}};
 assert.equal(getApexPromotionGate(altered,15,c,job).met,false);
 assert.equal(promoteCharacter(tactical.state,c,target).success,true);
 // A current job id alone is not an appointment, and a mismatched faction is not authority.
 assert.equal(getTierAuthorityProfile({...s,careerHistory:[]},c).rankTier,0);
 assert.equal(getEffectiveCommandTier({...s,careerHistory:[]},c).activeTier,0);
 assert.equal(getTierAuthorityProfile({...s,factionId:'independent_civilian'},c).rankTier,0);
 assert.equal(getEffectiveCommandTier({...s,factionId:'independent_civilian'},c).activeTier,0);
});
