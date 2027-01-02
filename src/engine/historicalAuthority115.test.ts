import {enforceAttributeHardCaps} from './statGrowth';
import test from 'node:test';
import assert from 'node:assert/strict';
import {buildCatalogForEra,jobsForEra,makeSeededRng} from './testCatalog';
import {createCharacter,applyForJob,checkJobEligibility,ageUpYear,executeJobOperation,getAvailableJobOperations,getPromotionOptions} from './engine';
import {getGalacticDirectivesForCharacter} from './governance/directives';
import {executeGalacticDirective} from './governance/executeDirective';
import {historicalApexGate,historicalThroneCost} from './governance/historicalAuthority';
import {actualCareerStation} from './careerNetwork';
import {readApexProof} from './governance/apexProof';
import {getJobById} from './catalogIndex';
import {acknowledgeCareerCeremony} from '../testing/careerProofFixture';
import {deferPromotionReminder} from './simulation/promotionOffer';
import {getTierAuthorityProfile} from './governance/authority';
import {getEffectivePlanetController} from './governance/timeline';
import type {CharacterState as Life,JobData} from './types';
const c=buildCatalogForEra('rise_of_first_order',jobsForEra('new_jedi_order'));
function withClock<T>(fn:()=>T):T{const now=Date.now,random=Math.random;let tick=1711156000000;Date.now=()=>tick++;Math.random=makeSeededRng(205);try{return fn();}finally{Date.now=now;Math.random=random;}}
function hire(rank:number){
 const job=c.jobs.find(j=>j.id==='fo_fleet_admiral_t'+rank)!;assert.ok(job);
 const b=createCharacter(c,{name:'Controlled apex current grade',startingAge:30,startingYear:34,eraId:'rise_of_first_order',speciesId:'human',factionId:'first_order',homeworld:'Corellia',livingGalaxy:true,sandboxRules:{difficulty:'standard',instability:0}},makeSeededRng(6));
 const ready:Life=enforceAttributeHardCaps({...b,credits:2000000,peakCredits:2000000,stats:{...b.stats,health:100,morale:100,intellect:100,combat:100,charisma:100},
  factionRep:{...b.factionRep,first_order:100},careerHistory:[{jobId:job.id,title:job.title,factionId:job.faction,rankTier:job.rankTier,startYear:b.currentYear,endYear:b.currentYear,yearsServed:0}]});
 const eligibility=checkJobEligibility(ready,job,c);assert.ok(eligibility.eligible,eligibility.reasons.join('; '));
 const hired=applyForJob(ready,job.id,c);assert.ok(hired.success,hired.message);
 const s=acknowledgeCareerCeremony(hired.state,c);assert.equal(s.yearsInCurrentJob,0);
 assert.equal(actualCareerStation(s,c)?.employer.planetId,'corellia');return {s,job};
}
function work(s:Life,job:JobData){
 let n=s;const ops=getAvailableJobOperations(n,c).filter(o=>o.riskTier!=='high_stakes').concat(getAvailableJobOperations(n,c).filter(o=>o.riskTier==='high_stakes'));
 assert.ok(ops.length>=3);for(const op of ops.slice(0,3)){const done=executeJobOperation(n,op.id,c,()=>.01);assert.ok(done.success&&done.passed,op.id+': '+done.message);n=done.state;}
 assert.equal(n.currentJobId,job.id);return n;
}
function year(s:Life){
 const n=deferPromotionReminder(acknowledgeCareerCeremony(ageUpYear(s,c,()=>.97),c));assert.equal(n.currentYear,s.currentYear+1);assert.ok(n.alive);return n;
}
test('Terminal Tier20: passive reappointment cannot found history; two actual grade work years earn real scoped founding, exact cost, new canonical appointment and zero inherited proof',()=>withClock(()=>{
 for(const rank of [20]){
  const {s,job}=hire(rank),passive=year(s);
  assert.match(historicalApexGate(passive,c).lock??'',/Earn current-grade/);assert.equal(historicalApexGate(passive,c).count,0);
  const blocked=executeGalacticDirective(passive,'diverge_timeline',c,()=>{throw Error('passive founding drew RNG')});assert.equal(blocked.state,passive);
  const first=work(s,job),oneYear=year(first);assert.match(historicalApexGate(oneYear,c).lock??'',/service years/);
  const earned=work(oneYear,job),gate=historicalApexGate(earned,c);assert.equal(gate.lock,undefined);assert.equal(gate.tier,rank);assert.equal(gate.years,2);
  assert.ok(gate.count>=3&&gate.substantial);assert.ok(readApexProof(earned,c,job)?.outcomes.every(o=>!!o.evidence));
  if(rank===20)assert.ok(getPromotionOptions(earned,c).every(o=>o.targetJob.rankTier<=20));
  for(const invalid of [{...earned,careerNetwork:undefined},{...earned,factionId:'resistance'},{...earned,timeline:{...earned.timeline!,id:'stale-worldline'}}]){
   assert.ok(historicalApexGate(invalid,c).lock);assert.equal(executeGalacticDirective(invalid,'diverge_timeline',c,()=>{throw Error('invalid founding drew RNG')}).state,invalid);
  }
  const directive=getGalacticDirectivesForCharacter(earned,c).find(d=>d.id==='diverge_timeline')!;
  assert.ok(directive.unlocked,directive.lockReason??'');assert.equal(directive.costCredits,historicalThroneCost(job));assert.equal(directive.rewardCredits,0);
  const founded=executeGalacticDirective(earned,'diverge_timeline',c,()=>.1);assert.ok(founded.success,founded.message);
  const n=founded.state,alt=n.galacticState?.activeAlternateEra!;
  assert.equal(n.credits,earned.credits-directive.costCredits);assert.equal(n.actionsRemaining,earned.actionsRemaining-1);
  assert.equal(n.yearsInCurrentJob,0);assert.equal(n.promotionMerit,0);assert.equal(readApexProof(n),undefined);
  assert.notEqual(n.currentJobId,job.id);assert.ok(getJobById(c,n.currentJobId,n));assert.equal(getTierAuthorityProfile(n,c).rankTier,rank);
  assert.ok(actualCareerStation(n,c));assert.equal(actualCareerStation(n,c)?.job.id,n.currentJobId);
  assert.equal(n.careerHistory.filter(h=>h.endYear===null).length,1);
  assert.ok(alt.foundingScope?.worldIds.length);assert.ok(alt.foundingScope!.worldIds.every(id=>getEffectivePlanetController(n,id,c)===n.factionId));
  assert.ok(n.galacticState?.activeGalacticDecrees.filter(d=>d.id.startsWith('decree_div_')).every(d=>d.annualCreditModifier===0));
  assert.equal(executeGalacticDirective(n,'diverge_timeline',c,()=>{throw Error('same-year settlement drew RNG')}).state,n);
 }
}));
