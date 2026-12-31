// Actual caregiver handoff, exile fork/receipt scope, normal life and global award isolation.
import assert from 'node:assert/strict';
import {buildCatalogForEra,makeSeededRng} from '../src/engine/testCatalog.ts';
import {createCharacter,continueAsChild,migrateCharacterState,ageUpYear} from '../src/engine/engine.ts';
import {buildReplayLaunchOptions,replayView} from '../src/engine/replay/index.ts';
import {replayRun,isReplayLife} from '../src/engine/replay/model.ts';
import {forkLife,present} from '../src/engine/butterfly.ts';
import {getWorldArrivalView,resolveWorldArrivalChoice} from '../src/engine/worldStory/arrivals.ts';
import {evaluateLifetimeAchievements} from '../src/engine/personal/achievements.ts';
import {createEmptyLegacyVault,recordCompletedLifeToVault,computeLifeScorecard} from '../src/engine/simulation/legacyScorecard.ts';
const oldRandom=Math.random,oldNow=Date.now;let now=1711129900000;Date.now=()=>now++;Math.random=makeSeededRng(112990);
try{
 const cc=buildCatalogForEra('new_republic');
 const caregiver=createCharacter(cc,buildReplayLaunchOptions('caregiver',987,'standard'));
 const child=caregiver.relationships.find(r=>r.id===caregiver.replay?.setupChildId&&r.isChild);assert.ok(child,'actual adopted child');
 const result=continueAsChild(caregiver,child.id,cc,()=>.6);assert.ok(result.success,result.message);
 const heir=result.state,view=replayView(heir);assert.ok(view);assert.equal(view.status,'free');assert.deepEqual(view.goals,[]);assert.notEqual(heir.id,caregiver.id);assert.notEqual(heir.replay.seed,caregiver.replay.seed);assert.equal(view.launchSeed,987);
 assert.equal(view.reflection.owner,caregiver.id);assert.equal(view.reflection.route,caregiver.replay.route);
 const reloaded=migrateCharacterState(JSON.parse(JSON.stringify(heir)),false);assert.ok(reloaded);assert.equal(reloaded.id,heir.id);assert.deepEqual(replayView(reloaded),view);
 const c=buildCatalogForEra('mandalorian_wars'),exile=createCharacter(c,buildReplayLaunchOptions('exile',77,'standard'));
 const before=JSON.stringify(exile),original=getWorldArrivalView(exile,c);assert.ok(original);
 assert.equal(ageUpYear(exile,c),exile,'unresolved arrival blocks year');
 const fork=forkLife(exile,'slot_1',present(exile),'Replay scoped fork',{history:'free',difficulty:'casual',credits:100000},'qa112-exile-route');assert.ok(fork);
 const fv=getWorldArrivalView(fork,c);assert.ok(fv);assert.notEqual(fv.choices[0].ticket.episode,original.choices[0].ticket.episode);assert.equal(fork.credits,exile.credits);assert.equal(fork.id,exile.id);
 const wrong=resolveWorldArrivalChoice(fork,original.choices[0].ticket,c);assert.equal(wrong.success,false);assert.equal(wrong.state,fork);
 const neutral=fv.choices.find(x=>x.id==='arrival_continue');assert.ok(neutral);
 const next=resolveWorldArrivalChoice(fork,neutral.ticket,c);assert.ok(next.success);assert.equal(next.state.currentYear,fork.currentYear);assert.ok(replayRun(next.state));
 assert.equal(JSON.stringify(exile),before,'fork never mutates original');
 const vault=createEmptyLegacyVault(),achievements={qa_existing:'before'};
 for(const [s,cat] of [[caregiver,cc],[heir,cc],[reloaded,cc],[exile,c],[next.state,c]]){
  assert.ok(isReplayLife(s));const awards=evaluateLifetimeAchievements(s,achievements);assert.deepEqual(awards.unlockedMap,achievements);assert.deepEqual(awards.newlyUnlockedIds,[]);
  const r=recordCompletedLifeToVault(vault,s,computeLifeScorecard(s,cat));assert.equal(r.newlyAwarded,false);assert.equal(r.vault,vault);
 }
 const normal=createCharacter(cc,{name:'Ordinary birth',eraId:'new_republic',speciesId:'human'},makeSeededRng(112991));
 assert.equal(normal.age,0);assert.equal(isReplayLife(normal),false);assert.equal(normal.replay,undefined);
 console.log(JSON.stringify({heir:{age:heir.age,mode:view.status,founder:caregiver.id,heir:heir.id,launchSeed:view.launchSeed},fork:{cash:fork.credits,originalRoute:exile.replay.route,forkRoute:fork.replay.route,oldTicketDenied:true},globalIsolationChecks:5,naturalBirth:true}));
}finally{Math.random=oldRandom;Date.now=oldNow;}
