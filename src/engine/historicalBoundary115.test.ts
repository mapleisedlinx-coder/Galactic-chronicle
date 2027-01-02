import test from 'node:test';
import assert from 'node:assert/strict';
import {buildCatalogForEra,TRANSITIONS,makeSeededRng} from './testCatalog';
import {createCharacter,ageUpYear,getTransitionOutcomeForCharacter,resolveEraTransition,migrateCharacterState,getEventById,resolveEventChoice} from './engine';
import {historicalBoundaryAt,historicalTransitionReadiness} from './governance/historicalBoundary';
import {resolveTransitionContinuationJob,evaluateTransitionJobEligibility} from './simulation/eraTransitions';
import {recoverPendingDecisions} from './saves/pendingDecisions';
import {getEraHorizonForecast} from './simulation/eraForecast';
import {syncCareerNetwork,actualCareerStation} from './careerNetwork';
import {priorTransitionAppointment,transitionCareerTerms} from './transitionTerms';
import {recordDivergenceInput} from './divergenceEngine';
import type {CharacterState as Life} from './types';
const noRng=()=>{throw Error('invalid historical transition consumed RNG');};
const modes=['casual','standard','hard','survival'] as const;
test('seven authored historical boundaries, actual annual triggering, neutral routes and exact stale replay rejection',t=>{
 let adult=0,child=0,stale=0;
 for(const [i,tr] of TRANSITIONS.entries()){
  const source=buildCatalogForEra(tr.from_era),target=buildCatalogForEra(tr.to_era);
  const c={...target,jobs:[...source.jobs,...target.jobs]};
  for(const difficulty of modes){
   for(const age of [10,29]){
    // Hosnian is an authored delayed 34 ABY boundary while the source's
    // catalog ends in 28 ABY. Actually live the gap instead of injecting year 33.
    const start=Math.min(tr.trigger_year-1,source.eras.find(e=>e.id===tr.from_era)!.endYear);
    const b=createCharacter(source,{name:'Historical boundary QA',eraId:tr.from_era,startingYear:start,startingAge:age-(tr.trigger_year-start),speciesId:'human',factionId:'independent_civilian',homeworld:'Coruscant',sandboxRules:{difficulty}},makeSeededRng(11500+i*10+age));
    let s={...b,credits:50000,stats:{...b.stats,health:100,morale:100}};
    assert.equal(s.currentYear,start);
    while(s.currentYear<tr.trigger_year-1){
      const n=ageUpYear(s,source,()=>.99);assert.equal(n.currentYear,s.currentYear+1);assert.equal(n.eraId,tr.from_era);s=n;
    }
    const pending=ageUpYear(s,source,()=>.99);assert.equal(pending.currentYear,tr.trigger_year);assert.equal(pending.pendingTransitionId,tr.id);assert.equal(pending.eraId,tr.from_era);
    assert.equal(historicalTransitionReadiness(pending,tr,c,[]).eligible,false);
    assert.equal(historicalTransitionReadiness(pending,tr,c,target.jobs).eligible,true);
    const choices=getTransitionOutcomeForCharacter(tr,pending,c).choices;
    const choice=age<18?choices[0]:choices.find(v=>v.new_faction_id==='independent_civilian'&&!v.new_job_id);
    assert.ok(choice,tr.id+' neutral/guardian');const result=resolveEraTransition(pending,choice.id,c,()=>.99);
    assert.ok(result.success,result.message);assert.equal(result.state.eraId,tr.to_era);assert.equal(result.state.currentYear,pending.currentYear);
    assert.equal(result.state.id,pending.id);assert.equal(result.state.currentPlanetId,pending.currentPlanetId);assert.equal(result.state.credits,pending.credits);
    assert.equal(result.state.triggeredTransitions.filter(id=>id===tr.id).length,1);
    assert.equal(result.state.pendingTransitionId,null);assert.equal(result.state.currentJobId,null);assert.equal(result.state.careerHistory.filter(r=>r.endYear===null).length,0);
    if(age<18){child++;assert.equal(choices.length,1);assert.match(choice.id,/guardian_follow/);}
    else {adult++;assert.equal(result.state.factionId,'independent_civilian');}
    const injected={...result.state,pendingTransitionId:tr.id};
    for(const bad of [injected,{...pending,currentYear:pending.currentYear+1},{...pending,alive:false},{...pending,eraId:tr.to_era},{...pending,triggeredTransitions:[...pending.triggeredTransitions,tr.id]}]){
     const r=resolveEraTransition(bad,choice.id,c,noRng);assert.equal(r.success,false);assert.strictEqual(r.state,bad);stale++;
    }
    const imported=migrateCharacterState(JSON.parse(JSON.stringify(injected)),false)!;assert.ok(imported);
    const clean=recoverPendingDecisions(imported,target,target.eras.find(e=>e.id===tr.to_era)?.id);assert.equal(clean.state.pendingTransitionId,null);assert.equal(clean.state.credits,imported.credits);assert.equal(clean.state.eraId,tr.to_era);
   }
  }
 }
 assert.equal(adult,28);assert.equal(child,28);assert.equal(stale,280);t.diagnostic(JSON.stringify({authoredBoundaries:TRANSITIONS.length,adult,child,stale}));
});
test('wrong source era cannot schedule or forecast another historical event',()=>{
 const tr=TRANSITIONS.find(x=>x.id==='trans_19_bby_order_66')!;
 const c=buildCatalogForEra('reign_of_empire');
 const b=createCharacter(c,{name:'Foreign era QA',eraId:'reign_of_empire',startingAge:29,factionId:'independent_civilian'},()=>.5);
 const s={...b,currentYear:tr.trigger_year-1,triggeredTransitions:b.triggeredTransitions.filter(x=>x!==tr.id),credits:50000,stats:{...b.stats,health:100}};
 assert.equal(historicalBoundaryAt(s,tr,tr.trigger_year),false);
 const forecast=getEraHorizonForecast(s,c);assert.notEqual(forecast?.triggerYear,tr.trigger_year);
 const n=ageUpYear(s,c,()=>.99);assert.equal(n.currentYear,tr.trigger_year);assert.notEqual(n.pendingTransitionId,tr.id);
});
test('raw and duplicated current role cannot transfer rank or merit; actual documented local clinic posting still transfers within grade',()=>{
 const tr=TRANSITIONS.find(x=>x.id==='trans_36_aby_exegol')!;
 const source=buildCatalogForEra(tr.from_era),target=buildCatalogForEra(tr.to_era),c={...target,jobs:[...source.jobs,...target.jobs]};
 const job=source.jobs.find(j=>j.id==='civilian_rise_of_first_order_bounty_hunters_guild_guild_public_clinics_t4')!;
 const b=createCharacter(source,{name:'Current posting QA',eraId:tr.from_era,startingYear:tr.trigger_year-1,startingAge:26,speciesId:'human',factionId:job.faction,homeworld:'Pasaana'},()=>.5);
 const raw:Life={...b,currentYear:tr.trigger_year,pendingTransitionId:tr.id,currentJobId:job.id,careerHistory:[],careerNetwork:undefined,yearsInCurrentJob:10,promotionMerit:100,highestRankTier:1};
 const row={jobId:job.id,title:job.title,rankTier:job.rankTier,factionId:job.faction,startYear:tr.trigger_year-2,endYear:null,yearsServed:2};
 const actual=syncCareerNetwork({...raw,careerHistory:[row],yearsInCurrentJob:2,highestRankTier:4},c);assert.ok(actualCareerStation(actual,c));
 const real=resolveTransitionContinuationJob(actual,'njo_nr_coalition_ranger','new_republic',c,target.jobs,tr.to_era);
 assert.equal(priorTransitionAppointment(actual,c).rank,4);assert.equal(real.job?.rankTier,4);assert.equal(real.preservedTenureYears,2);assert.equal(real.preservedPromotionMerit,100);
 const moved=resolveEraTransition(actual,'exg_def_nr',c,()=>.99);assert.ok(moved.success);assert.equal(moved.state.currentJobId,real.job?.id);
 for(const bad of [raw,{...actual,careerHistory:[row,row]},{...actual,careerHistory:[{...row,title:'Invented rank'}]}]){
  const plan=resolveTransitionContinuationJob(bad,'njo_nr_coalition_ranger','new_republic',c,target.jobs,tr.to_era);
  assert.equal(plan.previousRankTier,null);assert.equal(plan.preservedTenureYears,0);assert.equal(plan.preservedPromotionMerit,0);assert.equal(priorTransitionAppointment(bad,c).rank,undefined);assert.equal(transitionCareerTerms(bad,c,plan).previous,'No documented prior appointment');
  assert.ok(!plan.job||plan.job.rankTier<=1);
  const r=resolveEraTransition(bad,'exg_def_nr',c,()=>.99);assert.ok(r.success);assert.equal(r.state.yearsInCurrentJob,0);assert.equal(r.state.promotionMerit,0);
  assert.ok(!r.state.currentJobId||(target.jobs.find(j=>j.id===r.state.currentJobId)?.rankTier??99)<=1);
 }
});
test('destination Force alignment uses the actual declared choice delta and never an incompatible current alignment',()=>{
 const tr=TRANSITIONS.find(x=>x.id==='trans_19_bby_order_66')!,source=buildCatalogForEra(tr.from_era),target=buildCatalogForEra(tr.to_era);
 const c={...target,jobs:[...source.jobs,...target.jobs]},job=target.jobs.find(j=>j.id==='imp_inquisitor_acolyte')!;
 assert.ok(job.requirements.force.allowedAlignment?.includes('dark'));
 const b=createCharacter(source,{name:'Force choice QA',eraId:tr.from_era,startingYear:tr.trigger_year-1,startingAge:26,forceSensitive:true,factionId:'jedi_order',homeworld:'Coruscant'},()=>.5);
 const s={...b,currentYear:tr.trigger_year,pendingTransitionId:tr.id,forceAlignment:30,forceLevel:80};
 assert.equal(evaluateTransitionJobEligibility(s,job.id,c,target.jobs).eligible,false);
 const choice=getTransitionOutcomeForCharacter(tr,s,c).choices.find(ch=>ch.id==='o66_jedi_inquisitor')!;
 assert.ok(choice);const plan=resolveTransitionContinuationJob(s,job.id,'galactic_empire',c,target.jobs,tr.to_era,choice.force_alignment_delta);
 const resolved=resolveEraTransition(s,choice.id,c,()=>.99);assert.ok(resolved.success);assert.equal(resolved.state.forceAlignment,-25);
 assert.equal(resolved.state.currentJobId,plan.eligible?plan.job?.id:null);
});

test('a real same-year autonomous institutional tipping point supersedes a queued canonical boundary without blocking the next year',()=>{
 const tr=TRANSITIONS.find(t=>t.id==='trans_34_aby_hosnian')!;
 const source=buildCatalogForEra(tr.from_era),target=buildCatalogForEra(tr.to_era),c={...source,jobs:[...source.jobs,...target.jobs]};
 let s=createCharacter(c,{name:'Boundary timing QA',eraId:tr.from_era,startingYear:28,startingAge:30,speciesId:'human',factionId:'new_republic',homeworld:'Coruscant',sandboxRules:{instability:0,difficulty:'standard'}},()=>.5);
 for(let i=0;i<5;i++){const next=ageUpYear(s,c,()=>.99);assert.equal(next.currentYear,s.currentYear+1);assert.equal(next.pendingTransitionId,null);assert.equal(next.pendingEventId,null);s=next;}
 assert.equal(s.currentYear,33);assert.equal(s.galacticState?.timelineMode,'canonical');
 // The unchanged paired control actually reaches the lawful canonical prompt.
 const control=ageUpYear(s,c,()=>.99);assert.equal(control.currentYear,34);assert.equal(control.pendingTransitionId,tr.id);
 const neutral=getTransitionOutcomeForCharacter(tr,control,c).choices.find(ch=>ch.new_faction_id==='independent_civilian'&&!ch.new_job_id)!;assert.ok(neutral);
 const actualCrossing=resolveEraTransition(control,neutral.id,c,()=>.99);assert.ok(actualCrossing.success,actualCrossing.message);assert.equal(actualCrossing.state.eraId,tr.to_era);
 // Controlled independent institutional evidence, recorded through the real
 // world-current input path. The annual engine, not a manual flag or clear,
 // actually reaches the autonomous tipping point on the historical year.
 let pressure:Life={...s,galacticState:{...s.galacticState!,galacticStability:60}};
 for(const pressureDelta of [80,20])pressure=recordDivergenceInput(pressure,{source:'world_current',threadId:'diplomatic_reform',pressureDelta,summary:'Controlled independent institutional source',factionId:'new_republic',planetId:'coruscant'},c);
 assert.equal(pressure.galacticState?.timelineMode,'canonical');assert.ok(!pressure.divergenceEngine?.ripples.length);
 let tip=ageUpYear(pressure,c,()=>.99);
 assert.equal(tip.currentYear,34);assert.equal(tip.eraId,tr.from_era);assert.equal(tip.galacticState?.timelineMode,'divergent');
 assert.ok(tip.divergenceEngine?.ripples.some(r=>r.automated&&r.threadId==='diplomatic_reform'&&r.enactedYear===34));
 assert.equal(tip.pendingTransitionId,null);assert.ok(!tip.triggeredTransitions.includes(tr.id));
 assert.equal(tip.factionId,pressure.factionId);assert.equal(tip.currentPlanetId,pressure.currentPlanetId);assert.equal(tip.id,pressure.id);
 const receipt=tip.lastBudget?.receipt;assert.ok(receipt);assert.equal(receipt.openingCredits,pressure.credits);assert.equal(receipt.closingCredits,tip.credits);
 assert.equal(Math.round((receipt.openingCredits+receipt.lines.reduce((n,l)=>n+l.amount,0))*100),Math.round(receipt.closingCredits*100));
 assert.equal(resolveEraTransition(tip,neutral.id,c,noRng).state,tip);
 // The only possible annual interruption is a real independent local event,
 // never a stale canonical transition. Resolve it using the real dispatcher.
 if(tip.pendingEventId){
  const evt=getEventById(c,tip.pendingEventId,tip)??tip.pendingProceduralEvent;assert.ok(evt);
  const before=tip;for(const ch of evt.choices){const out=resolveEventChoice(before,ch.id,c,()=>.99);if(out.success){tip=out.state;break;}}
  assert.notEqual(tip,before,'a real event has a lawful continuation');
 }
 const next=ageUpYear(tip,c,()=>.99);assert.equal(next.currentYear,35);assert.equal(next.pendingTransitionId,null);
});
