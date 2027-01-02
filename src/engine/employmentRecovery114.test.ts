import test from 'node:test';
import assert from 'node:assert/strict';
import {buildCatalogForEra,makeSeededRng} from './testCatalog';
import {createCharacter,applyForJob,ageUpYear,checkJobEligibility,getAnnualEconomyBreakdown,migrateCharacterState} from './engine';
import {actualCareerStation,careerNetworkStories,syncCareerNetwork} from './careerNetwork';
import {employmentRecoveryStatus,regionalReappointmentLock} from './reappointment';
import {readCareerDisruptions} from './careerDisruptionRecords';
import {opening,planetEconomy} from './regions';
import {acknowledgeCareerCeremony} from '../testing/careerProofFixture';
import {quoteCurrentVoyage} from './simulation/voyageQuote';
import {boardQuotedVoyage} from './frontier/hyperspace';
import {resolveCurrentWorldArrivalChoice} from './worldStory/arrivals';
import {quoteEducationEnrollment,enrollEducation,studyEducationYear} from './simulation/education';
import {forkLife,present} from './butterfly';
import {readApexProof} from './governance/apexProof';
import type {CharacterState as Life} from './types';
const c=buildCatalogForEra('old_republic'),job=c.jobs.find(j=>j.id==='or_ind_med_orderly')!;
function withClock<T>(fn:()=>T):T{const prior=Date.now;Date.now=()=>1800000070000;try{return fn();}finally{Date.now=prior;}}
function annual(s:Life):Life{
 const next=acknowledgeCareerCeremony(ageUpYear(s,c,()=>.99),c);
 assert.equal(next.currentYear,s.currentYear+1);assert.ok(next.alive);return next;
}
function layoff(){return withClock(()=>{
 let s=createCharacter(c,{name:'Recovery QA',startingAge:30,speciesId:'human',eraId:'old_republic',factionId:'independent_civilian',homeworld:'Coruscant'},makeSeededRng(842));
 s={...s,credits:1000,actionsRemaining:6,stats:{health:95,morale:95,intellect:90,combat:90,charisma:90},factionRep:{...s.factionRep,independent_civilian:100},
  pendingEventId:null,pendingProceduralEvent:null,pendingTransitionId:null,pendingCareerMilestoneId:null,pendingPromotionOffer:null,pendingTurningPoint:null,livingGalaxy5:undefined,activeSieges:[]};
 const hire=applyForJob(s,job.id,c);assert.ok(hire.success,hire.message);s=acknowledgeCareerCeremony(hire.state,c);
 s=annual(annual(s));assert.equal(s.yearsInCurrentJob,2);
 const station=actualCareerStation(s,c)!;assert.equal(station.employer.planetId,'coruscant');
 const region=c.planets.find(p=>p.id===station.employer.planetId)!.region,winds=opening(s,c);
 s={...s,winds:{...winds,regions:winds.regions.map(r=>r.name===region?{...r,jobs:0}:r)},livingGalaxy5:{...s.livingGalaxy5!,worldConditions:{[station.employer.planetId]:
  {planetId:station.employer.planetId,planetName:'Coruscant',kind:'shortage',label:'Prolonged shortage',severity:'high',startedYear:s.currentYear,expiresYear:s.currentYear+3,
   priceMultiplier:1.35,salaryMultiplier:.65,travelRisk:10,rulingFactionId:'independent_civilian',rulingFactionName:'Independent',headline:'Shortage',summary:'Local shortage',causedBy:'test'}}}};
 s=syncCareerNetwork(s,c);assert.ok(s.careerNetwork?.notice?.severe);
 const scene=careerNetworkStories(s,c).find(v=>v.id.startsWith('career-network-'))!,choice=scene.choices.find(v=>v.id==='severance')!;assert.ok(choice&&!choice.lock);
 const closed=choice.run(s),receipt=closed.careerNetwork?.lastDisruption!;assert.equal(closed.currentJobId,null);
 assert.equal(closed.credits,s.credits+receipt.severance);assert.equal(closed.actionsRemaining,s.actionsRemaining);assert.equal(receipt.severance,Math.round(job.salary*.15));
 assert.equal(closed.careerHistory[receipt.historyIndex].endYear,closed.currentYear);assert.equal(readCareerDisruptions(closed).length,1);
 assert.equal(choice.run(closed),closed);assert.equal(syncCareerNetwork(closed,c).credits,closed.credits);
 return {s,closed,receipt,choice,station};
});}
test('actual low-resource regional loss: exact one-time severance, same post blocked, real expiry and new appointment without rank or merit restoration',()=>withClock(()=>{
 const {closed,receipt}=layoff(),status=employmentRecoveryStatus(closed,c)!;assert.equal(status.jobId,job.id);assert.equal(status.planetId,'coruscant');
 assert.equal(status.severanceReceived,receipt.severance);assert.ok(status.blocked);
 assert.equal(getAnnualEconomyBreakdown(closed,c,true).salary,0);assert.equal(readApexProof(closed),undefined);
 assert.equal(checkJobEligibility(closed,job,c).eligible,false);
 const denial=applyForJob(closed,job.id,c);assert.equal(denial.state,closed);assert.match(denial.message,/abolished this year/);
 let year=annual(closed);assert.equal(year.lastBudget?.receipt?.lines.find(x=>x.sourceId==='salary')?.amount??0,0);
 assert.equal(year.currentJobId,null);assert.equal(year.yearsInCurrentJob,0);
 assert.match(regionalReappointmentLock(year,c,job)??'',/remains abolished/);
 for(let i=0;i<4&&regionalReappointmentLock(year,c,job);i++)year=annual(year);
 assert.notEqual(planetEconomy(year,c,'coruscant').cause?.id,receipt.causeId);
 assert.equal(regionalReappointmentLock(year,c,job),undefined);
 assert.equal(employmentRecoveryStatus(year,c)?.blocked,false);
 const reopen=applyForJob(year,job.id,c);assert.ok(reopen.success,reopen.message);
 assert.equal(reopen.state.currentJobId,job.id);assert.equal(reopen.state.yearsInCurrentJob,0);
 assert.equal(reopen.state.promotionMerit,0);assert.equal(readApexProof(reopen.state),undefined);
 assert.equal(reopen.state.careerHistory.length,closed.careerHistory.length+1);
 assert.equal(actualCareerStation(reopen.state,c)?.employer.planetId,'coruscant');
 assert.ok(getAnnualEconomyBreakdown(reopen.state,c,true).salary>0);
 assert.equal(employmentRecoveryStatus(reopen.state,c),undefined);
}));
test('lawful paid passage enables a different local institution; no remote title, salary or replay of historical separation',()=>withClock(()=>{
 const {closed,choice,station}=layoff();
 const q=quoteCurrentVoyage(closed,'naboo',c);assert.ok(q.allowed&&q.ticket,q.reason??'No passage');
 const trip=boardQuotedVoyage(closed,q.ticket!,c,()=>.99);assert.ok(trip.success,trip.message);
 const arrived=trip.state.worldStory?.pendingArrival?resolveCurrentWorldArrivalChoice(trip.state,'arrival_continue',c,()=>.99).state:trip.state;
 assert.equal(arrived.currentPlanetId,'naboo');assert.equal(arrived.credits,closed.credits-q.fare);
 assert.equal(getAnnualEconomyBreakdown(arrived,c,true).salary,0);
 assert.equal(choice.run(arrived),arrived);assert.ok(employmentRecoveryStatus(arrived,c)?.blocked);
 assert.equal(regionalReappointmentLock(arrived,c,job),undefined);
 const different=applyForJob(arrived,job.id,c);assert.ok(different.success,different.message);
 assert.notEqual(actualCareerStation(different.state,c)?.employer.id,station.employer.id);
 assert.equal(actualCareerStation(different.state,c)?.employer.planetId,'naboo');
 assert.equal(different.state.promotionMerit,0);assert.equal(readApexProof(different.state),undefined);
}));
test('old saved closure and legitimate same-life fork preserve only actual source restrictions, not replay cash; bogus owner, route and duplicate evidence cannot lock',()=>withClock(()=>{
 const {closed,receipt}=layoff();
 const legacy={...closed,careerNetwork:{...closed.careerNetwork!,disruptions:undefined}};
 const loaded=migrateCharacterState(JSON.parse(JSON.stringify(legacy)))!;assert.ok(loaded);
 assert.equal(readCareerDisruptions(loaded).length,1);assert.ok(employmentRecoveryStatus(loaded,c)?.blocked);
 const fork=forkLife(loaded,'slot_1',present(loaded),'Career loss branch',{history:'adaptive'},'career-loss-fork')!;
 assert.ok(fork);assert.equal(fork.credits,loaded.credits);assert.equal(readCareerDisruptions(fork).length,1);
 assert.equal(readCareerDisruptions(fork)[0].route,fork.timeline?.id);assert.ok(employmentRecoveryStatus(fork,c)?.blocked);
 assert.equal(regionalReappointmentLock(fork,c,job),regionalReappointmentLock(loaded,c,job));
 let recovered=fork;for(let i=0;i<5&&regionalReappointmentLock(recovered,c,job);i++)recovered=annual(recovered);
 assert.equal(regionalReappointmentLock(recovered,c,job),undefined);
 assert.equal(recovered.currentJobId,null);assert.equal(readApexProof(recovered),undefined);
 for(const invalid of [{...receipt,owner:'another-owner'},{...receipt,route:'another-route'},{...receipt,historyIndex:9},{...receipt,startedYear:receipt.startedYear-1}]){
  const forged={...legacy,careerNetwork:{...legacy.careerNetwork!,lastDisruption:invalid}};
  assert.equal(employmentRecoveryStatus(forged,c),undefined);assert.equal(regionalReappointmentLock(forged,c,job),undefined);
 }
 const duplicate={...closed,careerNetwork:{...closed.careerNetwork!,disruptions:[receipt,receipt]}};
 assert.equal(readCareerDisruptions(duplicate).length,1);
 const contradictory={...closed,careerNetwork:{...closed.careerNetwork!,disruptions:[receipt,{...receipt,severance:receipt.severance+1}]}};
 assert.equal(readCareerDisruptions(contradictory).length,0);
 assert.equal(regionalReappointmentLock(contradictory,c,job),undefined);
}));
test('retraining after a separation uses existing actual tuition and study, not money, rank or immediate qualification from loss',()=>withClock(()=>{
 const lost=layoff().closed,closed={...lost,sandboxRules:{...lost.sandboxRules,difficulty:'hard' as const}},program='edu_sector_diploma';
 const negative={...closed,credits:-10};const unaffordable=quoteEducationEnrollment(negative,program,c);
 assert.ok(!unaffordable.eligible&&unaffordable.cost>0);assert.equal(enrollEducation(negative,program,c).state,negative);
 const quote=quoteEducationEnrollment(closed,program,c);assert.ok(quote.eligible,quote.reason);assert.ok(quote.cost>0);
 const trained=enrollEducation(closed,program,c);assert.ok(trained.success,trained.message);
 assert.equal(trained.state.credits,closed.credits-quote.cost);assert.equal(trained.state.actionsRemaining,closed.actionsRemaining-quote.apCost);
 assert.equal(trained.state.currentJobId,null);assert.ok(!(trained.state.completedEducationIds??[]).includes(program));
 assert.equal(enrollEducation(trained.state,program,c).state,trained.state);
 let learner=annual(trained.state);assert.ok(learner.activeEducation);assert.equal(learner.currentJobId,null);
 const study=studyEducationYear(learner,c);assert.ok(study.success,study.message);learner=annual(study.state);
 assert.ok((learner.completedEducationIds??[]).includes(program));assert.equal(learner.currentJobId,null);
 assert.equal(readApexProof(learner),undefined);
}));
