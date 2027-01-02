import test from 'node:test';
import assert from 'node:assert/strict';
import { BASE_CATALOG } from './catalog';
import { buildCatalogForEra } from './testCatalog';
import { ageUpYear, createCharacter, executeJobOperation, getAvailableJobOperations, getPromotionOptions } from './engine';
import { annualRates } from './simulation/annualEconomy';
import { getEffectivePlanetController } from './governance/timeline';
import { getApexPromotionGate, readApexProof } from './governance/apexProof';
import { foundingImpact } from './governance/divergenceImpact';
import { generateProceduralAlternateEra } from './governance/alternateEras';
import type { CharacterState, GameCatalog, JobData, CharacterOriginId, GalacticCrisisRecord } from './types';
import {withFixtureCurrentAppointment} from '../testing/careerProofFixture';
function fixture(c:GameCatalog,j:JobData,eraId:string):CharacterState {
 const b=createCharacter(c,{name:'Apex QA',startingAge:45,eraId,factionId:j.faction,forceSensitive:true,speciesId:j.requirements.species?.[0]??'human',originId:j.requirements.originId as CharacterOriginId|undefined},()=>.5);
 return withFixtureCurrentAppointment({...b,age:45,currentJobId:j.id,highestRankTier:j.rankTier,yearsInCurrentJob:12,actionsRemaining:15,pendingEventId:null,pendingTransitionId:null,pendingCareerMilestoneId:null,promotionMerit:100,forceSensitive:true,forceLevel:100,stats:{...b.stats,intellect:100,combat:100,charisma:100,health:100,morale:100},factionRep:{...b.factionRep,[j.faction]:100},credits:2000000},c);
}
test('all catalog roles with a higher apex promotion branch have three distinct reachable field options including substantial work',t=>{
 let total=0;
 for(const era of BASE_CATALOG.eras){const c=buildCatalogForEra(era.id);
  for(const j of c.jobs.filter(j=>j.rankTier>=14&&j.rankTier<20&&j.promotionPath.nextJobId)){
   const s=fixture(c,j,era.id),ops=getAvailableJobOperations(s,c);
   assert.ok(new Set(ops.map(o=>o.id)).size>=3,j.id);
   assert.ok(ops.some(o=>o.riskTier!=='routine'),j.id);
   total++;
  }
 }
 assert.ok(total>=1500,total.toString());t.diagnostic(`Validated ${total} distinct Tier 14–19 catalog appointments with a next job`);
});
test('actual high-tier field work unlocks progression; passive merit, repeats, stale jobs and failures cannot substitute',()=>{
 const c=buildCatalogForEra('clone_wars');
 const factions=['independent_civilian','galactic_republic','jedi_order','hutt_cartel','corporate_sector_authority','confederacy_of_independent_systems'];
 let tested=0;
 for(const faction of factions){
 const j=c.jobs.find(j=>j.faction===faction&&j.rankTier===17&&j.promotionPath.nextJobId);
 if(!j)continue;
 let s=fixture(c,j,'clone_wars');
 const before=getApexPromotionGate(s,18);
 assert.equal(before.met,false);
 assert.equal(getApexPromotionGate({...s,currentYear:s.currentYear+8,yearsInCurrentJob:s.yearsInCurrentJob+8},18).met,false);
 const initial=getPromotionOptions(s,c).find(o=>o.targetJob.rankTier===18);
 // All apex presentation uses the central eligibility; statutory reasons may be present too.
 assert.ok(initial?.reasons?.some(r=>r.includes('Earn sovereign advancement'))||!initial?.eligible);
 const ops=getAvailableJobOperations(s,c);
 for(const op of ops.slice(0,3)){
  const r=executeJobOperation(s,op.id,c,()=>0);
  assert.ok(r.success&&r.passed,op.id);s=r.state;
  const repeat=executeJobOperation(s,op.id,c,()=>0);
  assert.equal(readApexProof(repeat.state)?.outcomes.length,readApexProof(s)?.outcomes.length);
 }
 assert.equal(getApexPromotionGate(s,18).met,true,j.id);
 assert.equal(getApexPromotionGate({...s,currentJobId:'other'},18).met,false);
 assert.equal(getApexPromotionGate({...s,id:'other-life'},18).met,false);
 // Appointment start comes from the canonical open row, not a mutable tenure counter.
 const reappointed=withFixtureCurrentAppointment({...s,yearsInCurrentJob:0},c);
 assert.equal(getApexPromotionGate(reappointed,18).met,false,'old appointment outcomes cannot unlock a fresh role');
 assert.equal(readApexProof(reappointed),undefined);
 const roundtrip=JSON.parse(JSON.stringify(s));assert.equal(getApexPromotionGate(roundtrip,18).met,true);
 tested++;
 }
 assert.ok(tested>=3);
});
function contestedFixture(s:CharacterState,c:GameCatalog,ids:string[]){
 const crisis:GalacticCrisisRecord={id:'qa-faction-connected-crisis',templateId:'controlled',title:'Actual local dispute',summary:'Controlled active faction-connected jurisdiction dispute',category:'annexation',eraId:s.eraId,startedYear:s.currentYear,yearsElapsed:0,totalYears:4,challengerFactionId:s.factionId,defenderFactionId:'cis_separatists',worldsAtStake:ids.map(id=>({planetId:id,planetName:c.planets.find(p=>p.id===id)!.name})),escalation:20,playerStanceTakenThisYear:null,playerInterventionCount:0};
 return {...s,galacticState:{...s.galacticState!,activeCrises:[crisis]}};
}
test('founding era actual settlements are tier-scaled with fiscal and stability tradeoffs',()=>{
 const c=buildCatalogForEra('clone_wars'),j=c.jobs.find(j=>j.faction==='galactic_republic'&&j.rankTier===15)!;
 const initial=fixture(c,j,'clone_wars'),ids=c.planets.filter(p=>Object.hasOwn(p.controlling_faction_by_era,'clone_wars')&&getEffectivePlanetController(initial,p.id,c)!==initial.factionId).slice(0,9).map(p=>p.id),s=contestedFixture(initial,c,ids),alt=generateProceduralAlternateEra(s,c,undefined,()=>0);
 const low=foundingImpact(s,c,{...alt,wartimeIntensity:'peacetime_golden_age'},15),high=foundingImpact(s,c,{...alt,wartimeIntensity:'peacetime_golden_age'},20),war=foundingImpact(s,c,{...alt,wartimeIntensity:'total_galactic_war'},20);
 assert.ok(high.worlds.length>low.worlds.length);assert.equal(high.annual,0);assert.equal(low.annual,0);assert.equal(war.annual,0);assert.ok(high.power>low.power);assert.ok(war.stability<0);assert.ok(high.alt.foundingScope!.endsYear>low.alt.foundingScope!.endsYear);
 assert.ok(high.alt.summary.includes('Founding consequences (Tier 20)'));assert.ok(war.alt.summary.includes('no household treasury revenue'));
});

test('real Next Year can accumulate passive tenure or merit but not earned apex outcomes',()=>{
 const c=buildCatalogForEra('clone_wars'),j=c.jobs.find(j=>j.faction==='galactic_republic'&&j.rankTier===15&&j.promotionPath.nextJobId)!;
 const s=fixture(c,j,'clone_wars');
 const next=ageUpYear(s,c,()=>.67);
 assert.equal(next.currentYear,s.currentYear+1);
 assert.equal(getApexPromotionGate(next,16).met,false);
 assert.equal(readApexProof(next),undefined);
 assert.equal(next.currentJobId,j.id,'bare age-up must not advance to an apex appointment');
});

test('founding prioritizes the actual current contested jurisdiction and generated ladder is reachable',()=>{
 const c=buildCatalogForEra('clone_wars'),j=c.jobs.find(j=>j.faction==='galactic_republic'&&j.rankTier===15)!;
 let s=fixture(c,j,'clone_wars');
 const contested=c.planets.find(p=>Object.hasOwn(p.controlling_faction_by_era,'clone_wars')&&getEffectivePlanetController(s,p.id,c)!==s.factionId)!;
 s=contestedFixture({...s,currentPlanetId:contested.id},c,[contested.id]);
 const alt=generateProceduralAlternateEra(s,c,undefined,()=>0);
 assert.equal(foundingImpact(s,c,alt,15).worlds[0].id,contested.id);
 for(const job of alt.proceduralJobs.filter(job=>job.rankTier>=14&&job.rankTier<20)){
   const state=withFixtureCurrentAppointment({...s,currentJobId:job.id,galacticState:{...s.galacticState!,activeAlternateEra:alt,timelineMode:'divergent'} as CharacterState['galacticState']},c);
   const ops=getAvailableJobOperations(state,c);
   assert.ok(new Set(ops.map(o=>o.id)).size>=3&&ops.some(o=>o.riskTier!=='routine'),job.id);
 }
});
test('alternate-era personal wage and household rates use the same raw-cost fallback',()=>{
 const c=buildCatalogForEra('clone_wars'),j=c.jobs.find(j=>j.faction==='galactic_republic'&&j.rankTier===15)!;
 const s=fixture(c,j,'clone_wars'),alt=generateProceduralAlternateEra(s,c,undefined,()=>0);
 const missing={...s,currentPlanetId:'missing-world',galacticState:{...s.galacticState!,timelineMode:'divergent',activeAlternateEra:alt} as CharacterState['galacticState']};
 const raw=c.eras.find(e=>e.id===s.eraId)!.costOfLivingBase;
 const a=annualRates(missing,c,j.salary,false,s.eraId,raw);
 const b=annualRates(missing,c,j.salary,false,s.eraId,Math.round(raw*alt.livingCostModifier));
 assert.equal(a.livingCost,b.livingCost);assert.equal(a.salary,b.salary);
});
