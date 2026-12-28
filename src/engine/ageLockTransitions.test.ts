import assert from 'node:assert/strict';
import test from 'node:test';
import { createCharacter, getTransitionOutcomeForCharacter, resolveEraTransition, resolveEventChoice, checkEventChoiceAvailable, canDefectToFaction, defectToFaction, selectWeightedEvent } from './engine';
import { buildCatalogForEra, jobsForEra, TRANSITIONS } from './testCatalog';
import { BASE_CATALOG } from './catalog';
import { JEDI_YOUNGLING_CONFIG, buildAge4JediSeekerEvent } from './jediYounglingRecruitment';
import { getLivingGalaxy5DashboardBrief, ensureLivingGalaxy5, resolveLivingGalaxy5Decision } from './livingGalaxy5';
import { canAccessLivingStage, LIVING_STAGE_MIN_AGE } from './livingGalaxy/encounters';
import { resolveDisplacedCareerAction } from './borderShiftImpact';
import type { EventData, CharacterState, GameCatalog } from './types';
const rng=()=>.5;
const catalog=buildCatalogForEra('clone_wars',jobsForEra('reign_of_empire'));
function citizen(age:number,c:GameCatalog=catalog,eraId='clone_wars',factionId='galactic_republic'):CharacterState {
 return {...createCharacter(c,{name:'Age Audit',speciesId:'human',startingAge:age,eraId,factionId},rng),age,forceSensitive:true,credits:50000,actionsRemaining:10};
}
test('Age two Order 66 galactic alert exposes guardian continuation only and rejects every old pledge',()=>{
 const tr=TRANSITIONS.find(t=>t.id==='trans_19_bby_order_66')!;
 const young={...citizen(2),pendingTransitionId:tr.id,currentYear:tr.trigger_year,highestRankTier:20};
 const outcome=getTransitionOutcomeForCharacter(tr,young,catalog);
 assert.equal(outcome.choices.length,1);
 assert.match(outcome.choices[0].label,/family and guardians/i);
 for(const choice of tr.faction_outcomes.galactic_republic.choices){
  const res=resolveEraTransition(young,choice.id,catalog,()=>0);
  assert.equal(res.success,false);assert.equal(res.state,young);
 }
 const safe=resolveEraTransition(young,outcome.choices[0].id,catalog,()=>0);
 assert.equal(safe.success,true);assert.equal(safe.state.eraId,tr.to_era);
 assert.equal(safe.state.factionId,'independent_civilian');
 assert.equal(safe.state.currentJobId,null);assert.equal(safe.state.alive,true);
 assert.equal(safe.state.pendingTransitionId,null);assert.equal(safe.state.credits,young.credits);
 assert.equal(safe.state.actionsRemaining,young.actionsRemaining);
});
test('All historical era transitions retain active household affiliations or neutral protection at 0,2,13; adult choices remain',()=>{
 for(const tr of TRANSITIONS){
  const c=buildCatalogForEra(tr.from_era,jobsForEra(tr.to_era));
  const e=BASE_CATALOG.eras.find(e=>e.id===tr.from_era)!;
  const dest=BASE_CATALOG.eras.find(e=>e.id===tr.to_era)!;
  for(const factionId of e.activeFactions) for(const age of [0,2,13]){
   const s={...citizen(age,c,tr.from_era,factionId),pendingTransitionId:tr.id,currentYear:tr.trigger_year};
   const opts=getTransitionOutcomeForCharacter(tr,s,c).choices;
   assert.equal(opts.length,1);
   assert.equal(opts[0].new_faction_id,dest.activeFactions.includes(factionId)?factionId:'independent_civilian');
   assert.equal(opts[0].death_chance,0);
   assert.equal(opts[0].new_job_id,null);
   const res=resolveEraTransition(s,opts[0].id,c,()=>0);
   assert.equal(res.success,true);
   assert.equal(res.state.alive,true);
  }
 }
 const tr=TRANSITIONS.find(t=>t.id==='trans_19_bby_order_66')!;
 const s14={...citizen(14),pendingTransitionId:tr.id};
 const opts14=getTransitionOutcomeForCharacter(tr,s14,catalog).choices;
 assert.ok(opts14.length>1); assert.ok(opts14.every(o=>!o.isTimelineDivergence&&!o.isFactionPreservation));
 const adult={...citizen(19),pendingTransitionId:tr.id,currentYear:-19};
 assert.equal(resolveEraTransition(adult,'o66_rep_empire',catalog,rng).success,true);
});
const outcome=(overrides={}):NonNullable<EventData['choices'][number]['success_outcome']>=>({text:'Test outcome',stat_changes:{},credits_delta:500,reputation_delta:{},death_chance:0,...overrides});
test('Pending event grant, fail-outcome grant, legacy defection, relocation and romance are engine-blocked at age two',()=>{
 const event:EventData={id:'age-lock-probe',title:'A galactic incident',prompt:'Family listens to the news.',category:'galactic',weight:1,minAge:0,choices:[
 {id:'success-grant',label:'Change allegiance',success_outcome:outcome({grant_faction:'cis_separatists'})},
 {id:'fail-grant',label:'Change allegiance on failure',success_outcome:outcome(),fail_outcome:outcome({grant_faction:'cis_separatists'})},
 {id:'legacy-defect',label:'Change allegiance (legacy)',effects:{defectToFaction:'cis_separatists',credits:500}},
 {id:'travel',label:'Travel alone',success_outcome:outcome({move_to_planet_id:'coruscant'})},
 {id:'romance',label:'Get married',effects:{addRelationship:{name:'NPC',role:'spouse',species:'Human',affinity:50}}},
 {id:'shelter',label:'Stay with family',success_outcome:outcome({credits_delta:0})},
 ]};
 const s={...citizen(2),currentPlanetId:'ryloth',pendingEventId:event.id,pendingProceduralEvent:event};
 for(const choice of event.choices.slice(0,-1)){
  assert.equal(checkEventChoiceAvailable(s,choice,catalog,event).eligible,false);
  const res=resolveEventChoice(s,choice.id,catalog);
  assert.equal(res.success,false);assert.equal(res.state,s);
 }
 assert.equal(resolveEventChoice(s,'shelter',catalog,rng).success,true);
 assert.equal(canDefectToFaction(s,'cis_separatists',catalog).eligible,false);
 assert.equal(defectToFaction(s,'cis_separatists',catalog).state,s);
 const teen={...s,age:14};
 assert.equal(checkEventChoiceAvailable(teen,event.choices[0],catalog,event).eligible,true);
 assert.equal(resolveEventChoice(teen,'success-grant',catalog,rng).state.factionId,'cis_separatists');
});
test('Authored mixed stories preserve safety choices while combat/commerce choices stay locked',()=>{
 for(const [eventId,unsafe,safe,age] of [
 ['cw_ev_16_orbital_bombardment','raid_turret','raid_bunker',6],
 ['cw_ev_13_blue_shadow_scare','bs_aid','bs_shelter',4],
 ['cw_ev_04_republic_checkpoint','chk_bluff','chk_cooperate',12],
 ] as const){
  const e=catalog.events.find(e=>e.id===eventId)!;
  const s={...citizen(age),pendingEventId:e.id,pendingProceduralEvent:e};
  assert.equal(checkEventChoiceAvailable(s,e.choices.find(c=>c.id===unsafe)!,catalog,e).eligible,false);
  assert.equal(resolveEventChoice(s,unsafe,catalog).state,s);
  assert.equal(checkEventChoiceAvailable(s,e.choices.find(c=>c.id===safe)!,catalog,e).eligible,true);
 }
 const unsafeOnly:EventData={id:'unsafe-only',title:'Hazard',category:'galactic',prompt:'A test.',weight:10,minAge:0,maxAge:12,choices:[{id:'only-grant',label:'Pledge',success_outcome:outcome({grant_faction:'cis_separatists'})}]};
 const s={...citizen(2),pendingEventId:unsafeOnly.id,pendingProceduralEvent:unsafeOnly};
 assert.equal(selectWeightedEvent({...s,pendingEventId:null,pendingProceduralEvent:null},{...catalog,events:[unsafeOnly]},rng),null);
 const result=resolveEventChoice(s,'age_safe_observe',catalog,rng);
 assert.equal(result.success,true);assert.equal(result.state.pendingEventId,null);assert.equal(result.state.credits,s.credits);
});
test('Only family-led force-sensitive recruitment can change young Jedi affiliation from age four',()=>{
 const s=citizen(4);
 const dynamic=buildAge4JediSeekerEvent(s,catalog)!;
 assert.equal(dynamic.id,JEDI_YOUNGLING_CONFIG.eventId);
 for(const age of [2,3,4,5]){
  const p={...s,age,pendingEventId:dynamic.id,pendingProceduralEvent:dynamic};
  const ok=age===4;
  assert.equal(checkEventChoiceAvailable(p,dynamic.choices[0],catalog,dynamic).eligible,ok);
  if(ok){const res=resolveEventChoice(p,dynamic.choices[0].id,catalog,rng);assert.equal(res.success,true);assert.equal(res.state.factionId,'jedi_order');}
 }
 const cw=catalog.events.find(e=>e.id==='cw_ev_27_child_jedi_scout')!;
 assert.equal(cw.min_age,4);
 assert.equal(checkEventChoiceAvailable({...s,age:3},cw.choices[0],catalog,cw).eligible,false);
 assert.equal(checkEventChoiceAvailable(s,cw.choices[0],catalog,cw).eligible,true);
});
test('Living Galaxy stage gates survive stale/direct decisions and hide adult story choices at age two',()=>{
 for(const [stage,min] of Object.entries(LIVING_STAGE_MIN_AGE)){
  assert.equal(canAccessLivingStage(citizen(min-1),stage as keyof typeof LIVING_STAGE_MIN_AGE),false);
  assert.equal(canAccessLivingStage(citizen(min),stage as keyof typeof LIVING_STAGE_MIN_AGE),true);
 }
 const teen=citizen(16),lg=ensureLivingGalaxy5(teen,catalog,rng);
 assert.equal(lg.activeBeat?.stage,'youth_bond');
 const young={...teen,age:2,livingGalaxy5:lg};
 assert.equal(getLivingGalaxy5DashboardBrief(young,catalog).activeBeat,null);
 const blocked=resolveLivingGalaxy5Decision(young,'keep_pact',catalog,rng);
 assert.equal(blocked.resolved,false);assert.equal(blocked.state,young);
 assert.equal(resolveLivingGalaxy5Decision({...teen,livingGalaxy5:lg},'keep_pact',catalog,rng).resolved,true);
 for(const action of ['transfer_regime','go_independent','relocate_allied'] as const){
  const res=resolveDisplacedCareerAction(young,catalog,action);assert.equal(res.success,false);assert.equal(res.state,young);
 }
});
