import {withFixtureCurrentAppointment} from '../testing/careerProofFixture';
import {withFixtureEarnedHistoricalAuthority} from '../testing/historicalProofFixture';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {BASE_CATALOG} from './catalog';
import {createCharacter} from './engine';
import {localTimelineShock} from './divergence/context';
import {previewReactiveApexFork,enactReactiveDivergenceFork} from './divergence/forks';
import {advanceReactiveDivergenceOnAgeUp,inheritDivergenceEngineForHeir} from './divergence/annual';
import {computeActiveDivergenceWorldEffects,ensureReactiveDivergenceState,getThreadMeta,getEffectiveDivergenceRankTier} from './divergence/threads';
import {steerDivergenceThread} from './divergence/signals';
import {apexMandate} from './divergence/apex';
import {makeElectedOfficeJobId} from './elections/office';
import {getElectionCatalog} from './elections/rules';
import {ensureGalacticTimelineState} from './governance/timeline';
import type {CharacterState,GameCatalog,PlanetData,DivergenceThreadId,JobData} from './types';

const jobs=JSON.parse(readFileSync('public/data/jobs_clone_wars.json','utf-8')) as JobData[];
const catalog:GameCatalog={...BASE_CATALOG,jobs,planets:JSON.parse(readFileSync('public/data/planets.json','utf-8')) as PlanetData[]};
const threadId='diplomatic_reform' as const;
const held=(s:CharacterState,j:JobData)=>[{jobId:j.id,title:j.title,factionId:j.faction,rankTier:j.rankTier,startYear:s.currentYear,endYear:null,yearsServed:0}];
function fixture(rank:number,id:DivergenceThreadId=threadId,progress=70){
 let s=createCharacter(catalog,{name:'Apex Fixture',speciesId:'human',gender:'male',eraId:'clone_wars',factionId:'galactic_republic',forceSensitive:false,startingAge:35},()=>0.42);
 const job=rank>=14?jobs.find(j=>j.rankTier===rank&&j.faction==='galactic_republic'):undefined;
 s={...s,age:Math.max(s.age,job?.requirements.minAge??0),currentJobId:job?.id??null,careerHistory:job?held(s,job):[],highestRankTier:rank,credits:100000,actionsRemaining:5,galactic_heat:35,factionRep:{...s.factionRep,galactic_republic:30}};
 if(job)s=rank>=15?withFixtureEarnedHistoricalAuthority(s,catalog):withFixtureCurrentAppointment(s,catalog);
 s.galacticState={...ensureGalacticTimelineState(s,catalog),galacticStability:65,factionPowerBalance:{galactic_republic:30}};
 const div=ensureReactiveDivergenceState(s);
 s.divergenceEngine={...div,divergenceIndex:20,threads:div.threads.map(t=>t.id===id?{...t,progress,counterPressure:60}:t.id===getThreadMeta(id).counterThreadId?{...t,counterPressure:60}:t)};
 return s;
}
const signed=(before:number,after:number)=>after-before;
test('tier 14 and below keep existing steering and stabilization effects',()=>{
 for(const tier of [6,14]){
  const s=fixture(tier,threadId,45);assert.equal(previewReactiveApexFork(s,catalog,threadId,'stabilize_canon'),null);
  const res=steerDivergenceThread(s,catalog,threadId);assert.ok(res.success,res.message);
  const t=res.state.divergenceEngine!.threads.find(t=>t.id===threadId)!;
  assert.equal(t.progress,45+(tier===14?14:11));assert.equal(t.counterPressure,50);assert.equal(res.state.credits,s.credits);
 }
 const s=fixture(14),r=enactReactiveDivergenceFork(s,catalog,threadId,'stabilize_canon');
 assert.ok(r.success,r.message);assert.equal(r.state.credits,s.credits);assert.equal(r.state.actionsRemaining,s.actionsRemaining);
 assert.equal(r.state.divergenceEngine!.divergenceIndex,12);assert.equal(r.state.divergenceEngine!.ripples[0].affectedPlanetIds,undefined);
});
test('tiers 15–20 have exact quoted different multi-world effects and no player windfall',()=>{
 let lastWorlds=0,lastCost=0,lastSteer=0,lastImpact=0;
 for(let rank=15;rank<=20;rank++){
  const s=fixture(rank),p=previewReactiveApexFork(s,catalog,threadId,'fracture_open')!;assert.equal(p.blocked,null);
  assert.ok(p.worldIds.length>lastWorlds);assert.ok(p.fee>lastCost);assert.ok(p.local.pay>lastImpact);assert.equal(new Set(p.worldIds).size,p.worldIds.length);
  assert.ok(p.worldIds.every(id=>catalog.planets.some(p=>p.id===id&&Object.hasOwn(p.controlling_faction_by_era,s.eraId))));
  const r=enactReactiveDivergenceFork(s,catalog,threadId,'fracture_open');assert.ok(r.success,r.message);const n=r.state;
  assert.equal(signed(s.credits,n.credits),-p.fee);assert.equal(signed(s.actionsRemaining,n.actionsRemaining),-p.actionCost);assert.equal(n.annualApLedger!.actionUsage['apex:divergence:fork'],1);
  assert.equal(signed(s.galacticState!.galacticStability,n.galacticState!.galacticStability),p.immediate.stability);
  assert.equal(signed(s.galactic_heat!,n.galactic_heat!),p.immediate.heat);assert.equal(signed(s.factionRep[s.factionId],n.factionRep[s.factionId]),p.immediate.standing);
  assert.equal(signed(s.galacticState!.factionPowerBalance[s.factionId],n.galacticState!.factionPowerBalance[s.factionId]),p.immediate.power);
  assert.equal(n.divergenceEngine!.divergenceIndex,s.divergenceEngine!.divergenceIndex+p.indexDelta);
  assert.deepEqual(n.divergenceEngine!.ripples[0].affectedPlanetIds,p.worldIds);
  assert.equal(computeActiveDivergenceWorldEffects(n).annualRippleDividend,0);
  const affected=localTimelineShock(n,p.worldIds[0])!;assert.equal(affected.pay,p.local.pay);assert.equal(affected.cost,p.local.cost);
  const unrelated=catalog.planets.find(w=>!p.worldIds.includes(w.id));if(unrelated)assert.equal(localTimelineShock(n,unrelated.id),undefined);
  const stepped=advanceReactiveDivergenceOnAgeUp({...n,currentYear:n.currentYear+1},catalog);assert.ok(stepped.galacticState!.galacticStability!==n.galacticState!.galacticStability);
  const steered=steerDivergenceThread(fixture(rank,threadId,20),catalog,threadId);assert.ok(steered.success);
  assert.equal(steered.state.annualApLedger!.actionUsage['apex:divergence:steer'],1);
  const gain=steered.state.divergenceEngine!.threads.find(t=>t.id===threadId)!.progress-20;assert.ok(gain>lastSteer);
  lastWorlds=p.worldIds.length;lastCost=p.fee;lastSteer=gain;lastImpact=p.local.pay;
 }
});
test('fork paths differ, same-year spam and unfunded or premature reversal reject without mutating state',()=>{
 const s=fixture(20,'syndicate_dominance'),id='syndicate_dominance' as const;
 const choices=['stabilize_canon','shadow_compromise','fracture_open'] as const;
 const plans=choices.map(c=>previewReactiveApexFork(s,catalog,id,c)!);
 assert.ok(plans[0].immediate.stability>plans[1].immediate.stability&&plans[1].immediate.stability>plans[2].immediate.stability);
 assert.ok(plans[0].local.cost<0&&plans[2].local.cost>0&&plans[2].yearly.standing<0);
 const r=enactReactiveDivergenceFork(s,catalog,id,'fracture_open');assert.ok(r.success);
 const year=r.state.currentYear;
 const sameYearState={...r.state,divergenceEngine:{...r.state.divergenceEngine!,threads:r.state.divergenceEngine!.threads.map(t=>t.id===threadId?{...t,progress:70}:t)}};
 const sameYear=enactReactiveDivergenceFork(sameYearState,catalog,threadId,'stabilize_canon');assert.equal(sameYear.success,false);assert.equal(sameYear.state,sameYearState);assert.match(sameYear.message,/One apex mandate/);
 const sectorJob=jobs.find(j=>j.rankTier===14&&j.faction===s.factionId)!;
 const cooled=enactReactiveDivergenceFork(withFixtureCurrentAppointment({...r.state,currentJobId:sectorJob.id,careerHistory:held(r.state,sectorJob),currentYear:year+1,highestRankTier:14,yearsInCurrentJob:0},catalog),catalog,id,'stabilize_canon');assert.equal(cooled.success,false);assert.match(cooled.message,/cooling-off/);
 const empty={...s,credits:0};assert.equal(enactReactiveDivergenceFork(empty,catalog,id,'fracture_open').state,empty);
 const unlimited={...s,sandboxRules:{...s.sandboxRules,unlimitedActions:true} as NonNullable<CharacterState['sandboxRules']>};
 const steered=steerDivergenceThread(unlimited,catalog,id);assert.ok(steered.success);assert.equal(steerDivergenceThread(steered.state,catalog,threadId).success,false);
});
test('historical mandate remains after serialization and succession; market and recurrent annual factors expire on schedule',()=>{
 const s=fixture(20),p=previewReactiveApexFork(s,catalog,threadId,'fracture_open')!;
 const n=enactReactiveDivergenceFork(s,catalog,threadId,'fracture_open').state;
 const saved=JSON.parse(JSON.stringify(n)) as CharacterState;
 assert.equal(localTimelineShock(saved,p.worldIds[0])!.pay,p.local.pay);
 const heir={...saved,id:'heir',age:24,highestRankTier:1,divergenceEngine:inheritDivergenceEngineForHeir(saved)};
 assert.equal(localTimelineShock(heir,p.worldIds[0])!.pay,p.local.pay);
 assert.ok(computeActiveDivergenceWorldEffects(heir).activeModifiers.some(m=>m.includes('Tier 20')));
 const expired={...heir,currentYear:heir.currentYear+apexMandate(20)!.years};
 assert.equal(localTimelineShock(expired,p.worldIds[0]),undefined);
 assert.ok(!computeActiveDivergenceWorldEffects(expired).activeModifiers.some(m=>m.includes('Tier 20')));
 assert.equal(expired.divergenceEngine!.threads.find(t=>t.id===threadId)!.forkChoice,'fracture_open');
});

test('historic, stale and wrong-faction apex ranks cannot authorize mandates; valid state-owned office resolves',()=>{
 const s=fixture(20);
 const job=jobs.find(j=>j.id===s.currentJobId)!;
 for(const noAppointment of [
  {...s,currentJobId:null}, {...s,careerHistory:[]}, {...s,currentJobId:'missing-apex'}, {...s,factionId:'jedi_order'},
  {...s,eraId:'high_republic'}, {...s,retirement:{formerRankTier:20} as NonNullable<CharacterState['retirement']>,currentJobId:null},
 ]){
   assert.ok(getEffectiveDivergenceRankTier(noAppointment,catalog)<15);
   assert.equal(noAppointment.highestRankTier,20);
   assert.equal(previewReactiveApexFork(noAppointment,catalog,threadId,'fracture_open'),null);
   assert.equal(enactReactiveDivergenceFork(noAppointment,catalog,threadId,'fracture_open').success,false);
 }
 assert.equal(getEffectiveDivergenceRankTier(s,catalog),20);
 assert.ok(getEffectiveDivergenceRankTier({...s,careerHistory:s.careerHistory.map(h=>({...h,title:'Historical display title'}))},catalog)<15,'mismatched title alone cannot verify the current employer appointment');
 const civilian=jobs.find(j=>j.rankTier===20&&j.faction==='independent_civilian');
 assert.ok(civilian);
 const alliedCivilian=withFixtureCurrentAppointment({...s,age:Math.max(s.age,civilian.requirements.minAge),currentJobId:civilian.id,careerHistory:held(s,civilian),yearsInCurrentJob:0},catalog);
 assert.ok(getEffectiveDivergenceRankTier(alliedCivilian,catalog)<15,'earned independent career is not current political command');

 const procedural={...job,id:'alt_cosmic_test',rankTier:20};
 const alternate=withFixtureCurrentAppointment({...s,currentJobId:procedural.id,careerHistory:held(s,procedural),yearsInCurrentJob:0,galacticState:{...s.galacticState!,activeAlternateEra:{proceduralJobs:[procedural]} as unknown as NonNullable<NonNullable<CharacterState['galacticState']>['activeAlternateEra']>}},catalog);
 assert.equal(getEffectiveDivergenceRankTier(alternate,catalog),20);
 const retired={...s,currentJobId:null,careerHistory:[]};assert.equal(getEffectiveDivergenceRankTier(retired,catalog),13);
});
test('elected authority is tied to an actual current term and catalog-supported rank',()=>{
 const s={...createCharacter(catalog,{name:'Elected authority fixture',speciesId:'human',eraId:'clone_wars',factionId:'galactic_republic',homeworld:'Coruscant',startingAge:45},()=>.42),highestRankTier:20};
 const elections=getElectionCatalog(catalog),tier=elections.tiers.at(-1)!;
 const officeId=makeElectedOfficeJobId(tier.id,s.factionId,s.eraId);
 const held={tierId:tier.id,tierNumber:tier.tierNumber,tierRoman:tier.roman,officeTitle:'QA incumbent',factionId:s.factionId,eraId:s.eraId,regimeMode:'democratic_election' as const,planetId:s.currentPlanetId,planetName:s.homeworld,electedYear:s.currentYear,termYears:4,termYearsLeft:4,annualStipend:tier.annualStipend,unlockedPoliticalRankTier:20,approvalRating:70,inductedAsJob:true,linkedJobId:officeId,termsServed:1};
 const incumbent:CharacterState={...s,electionState:{...s.electionState!,heldOffice:held},currentJobId:officeId};
 // Today's election catalog only grants political rank 12 at its highest tier.
 assert.ok(getEffectiveDivergenceRankTier(incumbent,catalog)<15);
 const futureCatalog={...catalog,elections:{...elections,tiers:elections.tiers.map(t=>t.id===tier.id?{...t,unlockedPoliticalRankTier:18}:t)}};
 assert.ok(getEffectiveDivergenceRankTier(incumbent,futureCatalog)<15,'a future catalog alone cannot confer an undocumented office');
 const current=withFixtureCurrentAppointment({...incumbent,yearsInCurrentJob:0,electionState:{...incumbent.electionState!,heldOffice:{...held,owner:s.id,route:s.timeline?.id??s.id,unlockedPoliticalRankTier:18}}},futureCatalog);
 assert.equal(getEffectiveDivergenceRankTier(current,futureCatalog),18,'actual catalog-authorized and source-bound linked appointment');
 const expired={...current,electionState:{...current.electionState!,heldOffice:{...current.electionState!.heldOffice!,termYearsLeft:0}}};
 assert.ok(getEffectiveDivergenceRankTier(expired,futureCatalog)<15);
});
test('apex AP spend respects annual ledger and clears one-shot overtime, including unlimited rules',()=>{
 const s=fixture(20);s.annualApLedger={...s.annualApLedger!,overtimeActiveAction:true,actionUsage:{...s.annualApLedger!.actionUsage}};
 const fork=enactReactiveDivergenceFork(s,catalog,threadId,'fracture_open');assert.ok(fork.success);assert.equal(fork.state.annualApLedger!.overtimeActiveAction,false);assert.equal(fork.state.annualApLedger!.actionUsage['apex:divergence:fork'],1);
 const steer=steerDivergenceThread(s,catalog,threadId);assert.ok(steer.success);assert.equal(steer.state.annualApLedger!.overtimeActiveAction,false);assert.equal(steer.state.annualApLedger!.actionUsage['apex:divergence:steer'],1);
 const unlimited={...s,sandboxRules:{...s.sandboxRules,unlimitedActions:true} as NonNullable<CharacterState['sandboxRules']>};
 const free=enactReactiveDivergenceFork(unlimited,catalog,threadId,'fracture_open');assert.ok(free.success);assert.equal(free.state.actionsRemaining,unlimited.actionsRemaining);assert.equal(free.state.annualApLedger!.actionUsage['apex:divergence:fork'],1);
 const rejected={...s,actionsRemaining:0};assert.equal(enactReactiveDivergenceFork(rejected,catalog,threadId,'fracture_open').state,rejected);
});
