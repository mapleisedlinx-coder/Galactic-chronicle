import {test} from 'node:test';
import assert from 'node:assert/strict';
import {buildCatalogForEra,makeSeededRng} from './testCatalog';
import {createCharacter,ageUpYear,migrateCharacterState,resolveEventChoice,fastForwardYears} from './engine';
import {readGuardianRescue,setChildMortality} from './childMortality';
import {resolveTurningPointChoice} from './dramaticPacing';
import {buildReplayLaunchOptions} from './replay/setup';
import {replayRun} from './replay/model';
import {forkLife,present} from './butterfly';

test('a genuine age-four seeker and annual emergency survive reload, settle independently, and never skip a year',()=>{
 const c=buildCatalogForEra('clone_wars');
 const b=createCharacter(c,{name:'Seeker ward',eraId:'clone_wars',factionId:'independent_civilian',speciesId:'human',homeworld:'Coruscant',startingAge:3,forceSensitive:true,sandboxRules:{difficulty:'survival',childMortality:'off',instability:0}},makeSeededRng(112));
 const a=ageUpYear({...b,stats:{...b.stats,health:12}},c,()=>0);
 assert.equal(a.age,4);assert.equal(a.currentYear,b.currentYear+1);assert.equal(a.pendingEventId,'evt_jedi_youngling_seeker_age4');assert.ok(readGuardianRescue(a.guardianRescue,a));
 const loaded=migrateCharacterState(JSON.parse(JSON.stringify(a)),false)!;assert.equal(loaded.pendingEventId,a.pendingEventId);assert.ok(readGuardianRescue(loaded.guardianRescue,loaded));
 assert.equal(resolveEventChoice(loaded,'decline_stay_with_family',c,()=>.99).state,loaded);assert.equal(fastForwardYears(loaded,4,c,()=>0).yearsAdvanced,0);
 const stable=resolveTurningPointChoice(loaded,loaded.pendingTurningPoint!.choices[0].id,c).state;assert.equal(stable.guardianRescue,undefined);assert.equal(stable.pendingEventId,a.pendingEventId);assert.equal(stable.age,a.age);assert.equal(stable.credits,a.credits);
 const choice=resolveEventChoice(stable,'decline_stay_with_family',c,()=>.99);assert.ok(choice.success,choice.message);assert.equal(choice.state.pendingEventId,null);assert.equal(choice.state.age,a.age);assert.equal(choice.state.alive,true);
});

test('real scholar replay pins child mortality through age-up, durable reload and a current-life fork',()=>{
 const c=buildCatalogForEra('high_republic');
 const launch=buildReplayLaunchOptions('scholar',112,'survival','A scholar',{childMortality:'off'})!;
 const b=createCharacter(c,launch,makeSeededRng(112));
 const a=ageUpYear({...b,stats:{...b.stats,health:12}},c,()=>0);assert.ok(readGuardianRescue(a.guardianRescue,a));
 const loaded=migrateCharacterState(JSON.parse(JSON.stringify(a)),false)!;assert.ok(replayRun(loaded));assert.ok(readGuardianRescue(loaded.guardianRescue,loaded));assert.equal(setChildMortality(loaded,'reduced').success,false);
 const f=forkLife(loaded,'slot_1',present(loaded),'Guardian fork',{history:'adaptive'},'guardian-fork');assert.ok(f);assert.ok(replayRun(f));assert.ok(readGuardianRescue(f.guardianRescue,f));assert.equal(f.guardianRescue?.route,'guardian-fork');
 const oldChoice=loaded.pendingTurningPoint!.choices.find(x=>x.id.startsWith('wait/'))!.id;assert.equal(resolveTurningPointChoice(f,oldChoice,c).state,f);
 const branchChoice=f.pendingTurningPoint!.choices.find(x=>x.id.startsWith('wait/'))!.id;
 const parent=resolveTurningPointChoice(loaded,oldChoice,c).state,branch=resolveTurningPointChoice(f,branchChoice,c).state;
 for(const v of [parent,branch]){assert.equal(v.alive,true);assert.equal(v.stats.health,10);assert.equal(v.age,a.age);assert.equal(v.credits,a.credits);assert.ok(replayRun(v));assert.equal(v.guardianRescue,undefined);}
});
