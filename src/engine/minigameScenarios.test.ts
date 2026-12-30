import test from 'node:test';
import assert from 'node:assert/strict';
import { buildCatalogForEra } from './testCatalog';
import { getMinigamesForJob } from './catalogIndex';
import { createCharacter, applyMinigameOutcome } from './engine';
import { createTradeArbitrageState,executeTradeOrder,stepTradeMarket } from './minigameLogic';

// The full-registry duty scenario audit runs with the hydrated catalog in engine.test.ts.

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
