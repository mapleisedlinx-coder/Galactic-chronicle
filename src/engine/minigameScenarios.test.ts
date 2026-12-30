import test from 'node:test';
import assert from 'node:assert/strict';
import { BASE_CATALOG } from './catalog';
import { buildCatalogForEra } from './testCatalog';
import { getJobArchetype,getMinigamesForJob,checkJobMinigameEligibility } from './catalogIndex';
import { getMeritSpecialty } from './simulation/jobMeritProfiles';
import { getJobMinimumAge } from './ageAndRoleGates';
import { SCENARIO_TYPES, getScenarioBriefing } from './minigameScenarios';
import { arcade } from './arcade';
import { createCharacter, applyMinigameOutcome } from './engine';
import { createTradeArbitrageState,executeTradeOrder,stepTradeMarket } from './minigameLogic';

test('all 12,652 jobs use playable duty mechanics with canonical matching objectives and authentic role scenario variants',()=>{
 const seen=new Set<string>(), kinds=new Set<string>();let jobs=0,games=0;
 const c=buildCatalogForEra('clone_wars');
 const char=createCharacter(c,{name:'Scenario QA',startingAge:35,eraId:'clone_wars',factionId:'galactic_republic'},()=>.5);
 for(const era of BASE_CATALOG.eras){
  const catalog=buildCatalogForEra(era.id);
  for(const job of catalog.jobs){
   const specialty=getMeritSpecialty(job,getJobArchetype(job));
   const gms=getMinigamesForJob(job,catalog);
   assert.equal(gms.length, job.rankTier<=2?3:job.rankTier<=5?4:job.rankTier<=9?5:job.rankTier<=13?6:7);
   assert.equal(new Set(gms.map(m=>m.type)).size,gms.length);
   for(const mg of gms){
    assert.ok(!seen.has(mg.id),mg.id);seen.add(mg.id);
    assert.ok(mg.title.includes(job.title));assert.equal(mg.jobId,job.id);
    const actual=mg.scenario?getScenarioBriefing(mg.scenario):arcade[mg.type];
    assert.ok(mg.subtitle.includes(actual.goal),mg.id);
    if(mg.scenario){kinds.add(mg.scenario.kind);assert.equal(SCENARIO_TYPES[mg.scenario.kind],mg.type);assert.equal(mg.scenario.specialty,specialty);assert.ok(mg.title.includes(mg.scenario.label));}
    if(mg.type==='shield_frequency_defense')assert.ok(['infantry','recon','navy','pilot','force','jedi','sith','mandalorian'].includes(specialty),mg.id);
    if(mg.type==='tractor_escape')assert.ok(['navy','pilot','bounty','smuggling'].includes(specialty),mg.id);
    if(mg.type==='cargo_smuggle'&&!['syndicate','smuggling','bounty'].includes(specialty))assert.equal(mg.scenario?.kind,'legal_cargo',mg.id);
    if(specialty==='smuggling'&&getJobMinimumAge(job)<18){assert.ok(!['smuggler_run','tractor_escape','laser_vault_heist'].includes(mg.type),mg.id);if(mg.type==='cargo_smuggle')assert.equal(mg.scenario?.kind,'legal_cargo',mg.id);}
    if(mg.type==='bounty_tracking'&&specialty!=='bounty')assert.equal(mg.scenario?.kind,'radar_search',mg.id);
    if(mg.type==='diplomacy_senate'&&!['diplomacy','governance'].includes(specialty))assert.equal(mg.scenario?.kind,'professional_negotiation',mg.id);
    if(mg.type==='hyperwave_intercept'&&!['recon','intelligence','navy','pilot','infantry','smuggling','syndicate','bounty'].includes(specialty))assert.equal(mg.scenario?.kind,'signal_reception',mg.id);
   }
   if(job.rankTier===1){
    const state={...char,eraId:era.id,currentJobId:job.id,factionId:job.faction,age:getJobMinimumAge(job),forceSensitive:true,actionsRemaining:4,pendingEventId:null,pendingTransitionId:null,pendingCareerMilestoneId:null};
    assert.ok(gms.every(m=>checkJobMinigameEligibility(state,m,catalog).eligible),job.id);
   }
   games+=gms.length;jobs++;
  }
 }
 assert.equal(jobs,12652);assert.equal(games,62670);assert.deepEqual([...kinds].sort(),Object.keys(SCENARIO_TYPES).sort());
 console.log(`Validated ${jobs} jobs and ${games} title/objective bindings across ${kinds.size} actual playable variants.`);
});

test('medicine launches trauma, medical-device circuit and regulator; racing never attacks tractor emitters; civilian cargo has no contraband goal',()=>{
 const c=buildCatalogForEra('clone_wars');
 const games=(id:string)=>getMinigamesForJob(c.jobs.find(j=>j.id===id)!,c);
 const surgeon=games('cw_ind_bacta_surgeon');
 assert.deepEqual(surgeon.slice(0,3).map(m=>m.scenario?.kind),['clinical_triage','power_circuit','equipment_calibration']);
 assert.match(surgeon[1].subtitle,/Med-droid support/i);
 assert.match(surgeon[2].subtitle,/Bacta regulator/i);
 const racer=games('cw_ind_swoop_rookie');
 assert.equal(racer[0].type,'podrace_boost');assert.ok(racer.every(m=>m.type!=='tractor_escape'&&m.type!=='shield_frequency_defense'));
 const freight=games('cw_civ_freight_captain')[0];
 assert.equal(freight.scenario?.kind,'legal_cargo');assert.match(freight.subtitle,/Entire crates must fit without overlap/);
 const initial=createTradeArbitrageState(()=>0,['Grain','Produce']);
 assert.match(initial.upcomingNews.headline,/Grain/);assert.doesNotMatch(initial.upcomingNews.headline,/Coaxium|Bacta/);
 const bought=executeTradeOrder(initial,'coaxium','buy',1);assert.match(bought.lastActionNote,/Grain/);
 const advanced=stepTradeMarket(bought,()=>0);assert.match(advanced.lastActionNote,/Grain.*Produce/);
});

test('canonical scenario cannot be replayed by another job or bypass age or annual action locks',()=>{
 const c=buildCatalogForEra('clone_wars');
 const job=c.jobs.find(x=>x.id==='cw_civ_freight_captain')!;
 const char={...createCharacter(c,{name:'Scenario QA',startingAge:35,eraId:'clone_wars',factionId:'independent_civilian'},()=>.5),currentJobId:job.id,promotionMerit:0,actionsRemaining:4,pendingEventId:null,pendingTransitionId:null,pendingCareerMilestoneId:null};
 const game=getMinigamesForJob(job,c)[0], result={mode:'job' as const,id:game.id,title:game.title,won:true,score:95};
 const win=applyMinigameOutcome(char,result,c);assert.ok(win.success);assert.equal(win.state.actionsRemaining,3);assert.ok((win.state.promotionMerit??0)>=34);
 for(const blocked of [{...char,currentJobId:'cw_ind_bacta_surgeon'},{...char,age:2},{...char,actionsRemaining:0}]){
  assert.equal(applyMinigameOutcome(blocked,result,c).state,blocked);
 }
});

test('job minigame repeat previews match settled credits, merit and standing; penalties remain full',async()=>{
 const {getJobMinigameRewardPreview}=await import('./simulation/minigameRewards');
 const c=buildCatalogForEra('clone_wars'), job=c.jobs.find(x=>x.id==='cw_ind_bacta_surgeon')!;
 const game=getMinigamesForJob(job,c)[0], payload={mode:'job' as const,id:game.id,title:game.title,won:true,score:95};
 const base={...createCharacter(c,{name:'Repeat QA',startingAge:35,eraId:'clone_wars',factionId:'independent_civilian'},()=>.5),currentJobId:job.id,actionsRemaining:4,promotionMerit:0,pendingEventId:null,pendingTransitionId:null,pendingCareerMilestoneId:null};
 let state: import("./types").CharacterState=base;
 for(const pct of [100,65,35,15]){
  const expected=getJobMinigameRewardPreview(state,game,true,true);
  assert.equal(expected.pct,pct);
  const priorRep=state.factionRep[job.faction]??0;
  const result=applyMinigameOutcome(state,payload,c);
  assert.equal(result.success,true);assert.equal(result.state.credits-state.credits,expected.credits);
  assert.equal((result.state.promotionMerit??0)-(state.promotionMerit??0),expected.merit);
  assert.equal((result.state.factionRep[job.faction]??0)-priorRep,expected.rep);
  state=result.state;
 }
 assert.equal(state.actionsRemaining,0);
 const exhaustedPreview=getJobMinigameRewardPreview(state,game,false,false);
 assert.equal(exhaustedPreview.rep,-2);assert.equal(exhaustedPreview.morale,-2);
 const noRepeat=getJobMinigameRewardPreview({...state,sandboxRules:{...state.sandboxRules,unlimitedActions:true} as NonNullable<typeof state.sandboxRules>},game);
 assert.equal(noRepeat.pct,100);
});
