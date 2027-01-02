import test from 'node:test';
import assert from 'node:assert/strict';
import {buildCatalogForEra,makeSeededRng} from './testCatalog';
import {createCharacter,applyForJob,ageUpYear,handleAgeUpEraEvent} from './engine';
import {quoteCurrentVoyage} from './simulation/voyageQuote';
import {boardQuotedVoyage} from './frontier/hyperspace';
import {resolveCurrentWorldArrivalChoice} from './worldStory/arrivals';
import {actualCareerStation,careerAttendance} from './careerNetwork';
import {acknowledgeCareerCeremony} from '../testing/careerProofFixture';
import type {CharacterState as Life} from './types';
const c=buildCatalogForEra('old_republic');
function withClock<T>(fn:()=>T):T{const prior=Date.now;Date.now=()=>1800000080000;try{return fn();}finally{Date.now=prior;}}
function matched(){
 let s=createCharacter(c,{name:'Dispatch QA',eraId:'old_republic',startingAge:30,speciesId:'human',factionId:'independent_civilian',homeworld:'Coruscant',livingGalaxy:true},makeSeededRng(114001));
 s={...s,credits:5000,actionsRemaining:6,stats:{health:95,morale:95,intellect:90,combat:90,charisma:90},factionRep:{...s.factionRep,independent_civilian:100},
  pendingEventId:null,pendingProceduralEvent:null,pendingTransitionId:null,pendingCareerMilestoneId:null,pendingPromotionOffer:null,pendingTurningPoint:null,livingGalaxy5:undefined,activeSieges:[]};
 const hired=applyForJob(s,'or_ind_med_orderly',c);assert.ok(hired.success,hired.message);const local=acknowledgeCareerCeremony(hired.state,c);
 const q=quoteCurrentVoyage(local,'naboo',c);assert.ok(q.allowed&&q.ticket,q.reason??undefined);
 const trip=boardQuotedVoyage(local,q.ticket!,c,()=>.99);assert.ok(trip.success,trip.message);
 const away=trip.state.worldStory?.pendingArrival?resolveCurrentWorldArrivalChoice(trip.state,'arrival_continue',c,()=>.99).state:trip.state;
 assert.equal(away.credits,local.credits-q.fare);assert.equal(away.currentPlanetId,'naboo');assert.ok(careerAttendance(away,c).unpaidAway);
 assert.equal(actualCareerStation(away,c)?.employer.id,actualCareerStation(local,c)?.employer.id);
 return {local,away,raw:{...local,careerNetwork:undefined,careerHistory:[]}};
}
test('both actual Perlemian windfall and Korriban fast-track keep real cash and life effects but award positive occupational merit only to a supported attended appointment',()=>withClock(()=>{
 const {local,away,raw}=matched();
 for(const [roll,id,cash,merit,fast] of [[.97,'cycle_universal_perlemian_trade_windfall',750,8,false],[.1,'cycle_or_korriban_hyperspace_surge',900,10,true]] as const){
  for(const [present,state] of [[true,local],[false,away],[false,raw]] as const){
   const end=ageUpYear(state,c,()=>roll),event=end.activeTempEvent;
   assert.ok(end.alive&&event);assert.equal(event.eventId,id);
   assert.equal(event.creditsDelta,cash);assert.equal(end.lastBudget?.receipt?.lines.find(x=>x.sourceId==='era-dispatch')?.amount,cash);
   assert.equal(event.promotionMeritDelta,present?merit:0);assert.equal(event.promotionFastTrack,present&&fast);
   assert.equal(end.promotionMerit,present?merit:0);
   assert.equal(end.yearsInCurrentJob,present?1:0);
   const salary=end.lastBudget?.receipt?.lines.find(x=>x.sourceId==='salary')?.amount??0;
   assert.equal(salary,present?3000:0);
   assert.ok(event.tempSalaryDeltaPct>0);assert.ok(Object.values(event.appliedStatDeltas).some(v=>v>0));
  }
 }
}));
test('authored adverse dispatch consequences still settle while positive occupational advantages are unavailable',()=>withClock(()=>{
 const {away}=matched();const before={...away,promotionMerit:15};
 const outcome=handleAgeUpEraEvent(before,{rng:()=>.5,allowOccupationalRewards:false,eventsList:[{id:'qa_adverse_dispatch',era:'old_republic',factions:['all'],
  title:'Disrupted services',description:'Documented disruption.',durationYears:1,creditsDelta:-250,promotionMeritDelta:-4,promotionFastTrack:true,riskLevelDelta:1,tempStatModifiers:{morale:-3},tempSalaryDeltaPct:-10}]}) as Life;
 assert.equal(outcome.credits,before.credits-250);assert.equal(outcome.promotionMerit,11);
 assert.equal(outcome.activeTempEvent?.promotionMeritDelta,-4);assert.equal(outcome.activeTempEvent?.promotionFastTrack,false);
 assert.equal(outcome.activeTempEvent?.appliedStatDeltas.morale,-3);assert.equal(outcome.activeTempEvent?.riskLevelDelta,1);
}));
