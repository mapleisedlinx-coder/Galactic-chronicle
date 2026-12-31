import assert from 'node:assert/strict';
import test from 'node:test';
import {REPLAY_TEMPLATES,buildReplayLaunchOptions,replayStartPreview,replayView} from './index';
import {readReplayRun,simulationIdentityKey} from './model';
import {buildCatalogForEra,MILESTONES} from '../testCatalog';
import {createCharacter,ageUpYear,getJobById,resolveEventChoice,getEventById,resolveCareerMilestone,continueAsChild,executeJobOperation,getAvailableJobOperations,travelToPlanet} from '../engine';
import {getActiveWorldStoryChapter,advanceWorldStoryChapter} from '../worldStory/chapters';
import {resolveCurrentWorldArrivalChoice,getWorldArrivalView} from '../worldStory/arrivals';
import {resolveTurningPointChoice} from '../dramaticPacing';
import {dismissPendingElectionResolution} from '../elections';
import {getLifeDifficulty,setLifeDifficulty,type LifeDifficulty} from '../difficulty';
import {forkLife,present} from '../butterfly';
import {recordCompletedLifeToVault,computeLifeScorecard,createEmptyLegacyVault} from '../simulation/legacyScorecard';
import {buildHallOfFameEntry,saveHallOfFameEntry} from '../expansion/hallOfFame';
import {buildHallOfLegendsEntry,persistHallOfLegendsEntry,recordCharacterToHallOfLegends} from '../storyEngine';
import {syncDeepLifeMilestones} from '../personal/achievements';
import {createHeirFromDynastyVault} from '../expansion/dynastyVault';
import type {CharacterState,GameCatalog} from '../types';

const modes:LifeDifficulty[]=['casual','standard','hard','survival'];
function stable(s:CharacterState){
 return {name:s.name,era:s.eraId,year:s.currentYear,age:s.age,alive:s.alive,credits:s.credits,peak:s.peakCredits,force:s.forceSensitive,stats:s.stats,
  job:s.currentJobId,merit:s.promotionMerit,ap:s.actionsRemaining,planet:s.currentPlanetId,faction:s.factionId,homeworld:s.homeworld,worldSeed:s.world?.seed,
  career:s.careerHistory,education:s.activeEducation&&[s.activeEducation.programId,s.activeEducation.yearsRemaining,s.activeEducation.paused],degrees:s.completedEducationIds??[],
  relationships:s.relationships.map(p=>[p.name,p.role,p.affinity,p.age,p.alive,p.currentPlanetId,p.occupation,p.autonomousLife?.track]),receipt:s.lastBudget?.receipt?.lines.map(l=>[l.sourceId,l.amount]),
  event:s.pendingProceduralEvent?.title??s.pendingEventId,arrival:s.worldStory?.pendingArrival?.planetId,turning:s.pendingTurningPoint?.kind,
  locale:s.worldStory?.worldRecords&&Object.values(s.worldStory.worldRecords).map(w=>[w.planetId,w.standing,w.storyCompleted]),
  goals:replayView(s)?.goals,story:s.storyDirector?.offer?.seedId};
}
function settle(s:CharacterState,c:GameCatalog):CharacterState{
 for(let n=0;n<12&&s.alive;n++){
  const before=s;
  if(s.electionState?.pendingResolution)s=dismissPendingElectionResolution(s);
  else if(s.pendingTurningPoint)s=resolveTurningPointChoice(s,s.pendingTurningPoint.choices[0].id,c).state;
  else if(s.pendingCareerMilestoneId){
   const ms=MILESTONES.find(m=>m.id===s.pendingCareerMilestoneId);
   if(ms)s=resolveCareerMilestone(s,ms.choices[0].id,c).state;
  }else if(s.pendingEventId){
   const e=getEventById(c,s.pendingEventId,s)??s.pendingProceduralEvent;
   for(const choice of e?.choices??[]){const result=resolveEventChoice(s,choice.id,c);if(result.success||!result.state.pendingEventId){s=result.state;break;}}
   if(s===before&&s.age<18){const r=resolveEventChoice(s,'age_safe_observe',c);if(r.success)s=r.state;}
  }else if(s.worldStory?.pendingArrival){
   for(const choice of getWorldArrivalView(s,c)?.choices??[]){const result=resolveCurrentWorldArrivalChoice(s,choice.id,c);if(result.success){s=result.state;break;}}
  }else break;
  if(s===before)break;
 }
 return s;
}
test('six actual optional templates, all four difficulties, exact seed preview, unique owners and two paired annual turns',t=>{
 let launches=0,turns=0;
 for(const def of REPLAY_TEMPLATES)for(const [i,mode] of modes.entries()){
  const c=buildCatalogForEra(def.eraId),seed=987+i*113;
  const options=buildReplayLaunchOptions(def.id,seed,mode)!;
  const preview=replayStartPreview(def.id,seed,mode,c);assert.ok(preview.ok,JSON.stringify(preview));
  const now=Date.now;
  let a:CharacterState,b:CharacterState;
  try{Date.now=()=>1000000;a=createCharacter(c,options);Date.now=()=>2000000;b=createCharacter(c,options);}finally{Date.now=now;}
  assert.notEqual(a.id,b.id);assert.equal(simulationIdentityKey(a),simulationIdentityKey(b));
  assert.deepEqual(stable(a),stable(b),def.id+'/'+mode+' initial');
  const p=preview.preview;assert.equal(p.name,a.name);assert.equal(p.age,a.age);assert.equal(p.year,a.currentYear);assert.equal(p.eraId,a.eraId);assert.equal(p.planetId,a.currentPlanetId);assert.equal(p.credits,a.credits);assert.equal(p.forceSensitive,a.forceSensitive);assert.equal(p.actionsRemaining,a.actionsRemaining);
  assert.equal(p.jobTitle,getJobById(c,a.currentJobId)?.title??'No appointment');assert.equal(getLifeDifficulty(a),mode);assert.ok(readReplayRun(a.replay,a));
  assert.equal(setLifeDifficulty(a,mode==='hard'?'casual':'hard').success,false);
  assert.equal(a.ownedStarshipIds.length,0);
  if(def.id==='worker'){assert.ok(a.currentJobId);assert.equal(getJobById(c,a.currentJobId)?.rankTier,1);assert.equal(a.yearsInCurrentJob,0);}
  else assert.equal(a.currentJobId,null);
  if(def.id==='caregiver'){assert.equal(a.credits,2700);assert.ok(a.relationships.find(r=>r.id===a.replay?.setupChildId&&r.isChild));}
  if(def.id==='scholar'){assert.equal(a.credits,800);assert.equal(a.activeEducation?.programId,'edu_sector_diploma');assert.ok(!a.completedEducationIds?.length);}
  if(def.id==='exile'){assert.equal(a.currentPlanetId,'dantooine');assert.equal(a.birthPlanetId,'taris');assert.ok(a.credits<3000);assert.ok(a.chronicle.some(e=>e.title.startsWith('Arrived on Dantooine')));}
  if(def.id==='survivor')assert.equal(a.credits,300);
  for(let j=0;j<3;j++){
    a=settle(a,c);b=settle(b,c);
    assert.deepEqual(stable(a),stable(b),def.id+'/'+mode+' choice '+j);
    if(!a.alive||a.pendingTransitionId||a.pendingEventId||a.pendingTurningPoint||a.pendingCareerMilestoneId)break;
    const nextA=ageUpYear(a,c),nextB=ageUpYear(b,c);
    assert.equal(nextA.currentYear,a.currentYear+1);assert.deepEqual(stable(nextA),stable(nextB),def.id+'/'+mode+' annual '+j);
    assert.ok(readReplayRun(nextA.replay,nextA));a=nextA;b=nextB;turns++;
  }
  launches+=2;
 }
 assert.ok(turns>=48,'paired scenario turns');t.diagnostic(launches+' independent real launches, '+turns+' paired annual turns');
});
test('scenario limits, protected birth, locked difficulty, and no ordinary money, achievement, Hall or perk contamination',()=>{
 const store=new Map<string,string>();const old=globalThis.window;
 Object.defineProperty(globalThis,'window',{value:{localStorage:{getItem:(k:string)=>store.get(k)??null,setItem:(k:string,v:string)=>store.set(k,v),removeItem:(k:string)=>store.delete(k)}},configurable:true,writable:true});
 try{
  const vault={...createEmptyLegacyVault(),activePerkIds:['perk_old_money'],unlockedPerkIds:['perk_old_money']};
  store.set('galactic_chronicle_legacy_vault_v1',JSON.stringify(vault));
  const c=buildCatalogForEra('reign_of_empire'),opts=buildReplayLaunchOptions('survivor',10,'hard')!;
  const before=new Map(store);const preview=replayStartPreview('survivor',10,'hard',c);assert.ok(preview.ok);assert.deepEqual(store,before);
  const s=createCharacter(c,{...opts,startingAge:0,forceSensitive:true,sandboxRules:{startingCreditsOverride:999999,difficulty:'casual'}});
  assert.equal(s.credits,300);assert.equal(s.age,18);assert.equal(s.forceSensitive,false);assert.equal(getLifeDifficulty(s),'hard');assert.deepEqual(store,before);
  assert.equal(buildReplayLaunchOptions('unknown',1,'hard'),null);assert.equal(buildReplayLaunchOptions('survivor',-1,'hard'),null);
  assert.throws(()=>createCharacter(c,{...opts,replay:{...opts.replay!,seed:-1}}),/valid replay/);
  const ended={...syncDeepLifeMilestones({...s,credits:300000,peakCredits:300000}),alive:false};
  assert.deepEqual(store,before);
  const result=recordCompletedLifeToVault(vault,ended,computeLifeScorecard(ended,c));assert.equal(result.newlyAwarded,false);assert.equal(result.vault,vault);
  assert.equal(saveHallOfFameEntry(buildHallOfFameEntry(ended,c,9000)).length,0);
  const entry=buildHallOfLegendsEntry(ended,c,9000);assert.equal(entry.replayOnly,true);
  assert.equal(persistHallOfLegendsEntry(entry),true);recordCharacterToHallOfLegends(ended,c,9000);assert.deepEqual(store,before);
  const normal=createCharacter(c,{name:'Ordinary Birth',eraId:'reign_of_empire',startingAge:0});
  assert.equal(normal.age,0);assert.equal(normal.replay,undefined);assert.ok(normal.credits>=6500,'ordinary legacy perks remain');
  const oldScenario=createCharacter(c,{name:'Old Scenario',eraId:'reign_of_empire',scenarioId:'scenario_order66_survivor',startingAge:15});
  assert.equal(getLifeDifficulty(oldScenario),'hard');assert.equal(oldScenario.replay,undefined);assert.ok(oldScenario.activeScenario);
 }finally{if(old===undefined)Reflect.deleteProperty(globalThis,'window');else Object.defineProperty(globalThis,'window',{value:old,configurable:true,writable:true});}
});
test('replay forks and actual heir continuation preserve isolation and policy without inherited scenario goals',()=>{
 const c=buildCatalogForEra('new_republic'),s=createCharacter(c,buildReplayLaunchOptions('caregiver',144,'survival')!);
 const bad={...s.replay!,owner:'wrong'};assert.equal(readReplayRun(bad,s),undefined);
 assert.equal(readReplayRun({...s.replay!,startedAge:s.age-1},s),undefined);
 const fork=forkLife(s,'slot_1',present(s),'Counterfactual',{history:'free',difficulty:'casual',credits:100000},'route-test')!;
 assert.ok(fork);assert.equal(fork.credits,s.credits);assert.equal(getLifeDifficulty(fork),'survival');assert.ok(readReplayRun(fork.replay,fork));assert.equal(fork.replay?.route,'route-test');assert.equal(readReplayRun(s.replay,fork),undefined);
 const child=s.relationships.find(r=>r.id===s.replay?.setupChildId)!;assert.ok(child?.isChild);
 const next=continueAsChild(s,child.id,c,()=>.6);assert.ok(next.success,next.message);
 assert.equal(next.state.replay?.owner,next.state.id);assert.notEqual(next.state.replay?.seed,s.replay?.seed);assert.equal(next.state.replay?.difficulty,'survival');assert.deepEqual(next.state.replay?.completedGoalIds,[]);
 const alternate=createHeirFromDynastyVault(s,c,'Replay Heir',s.eraId,child.id);
 assert.ok(readReplayRun(alternate.replay,alternate));assert.equal(alternate.replay?.owner,alternate.id);assert.equal(getLifeDifficulty(alternate),'survival');
});
test('actual ordinary work qualifies for a local optional goal, not artificial funds or promotions',()=>{
 const c=buildCatalogForEra('old_republic'),s=createCharacter(c,buildReplayLaunchOptions('worker',50,'standard')!);
 const op=getAvailableJobOperations(s,c).find(o=>o.riskTier==='routine')!;assert.ok(op);
 const result=executeJobOperation(s,op.id,c);assert.ok(result.success&&result.passed);
 assert.equal(replayView(result.state)?.goals.find(g=>g.id==='duty')?.completed,true);
 assert.equal(result.state.currentJobId,s.currentJobId);
});

test('explorer seed 114045 keeps actual local story outcomes equal despite unrelated ambient random streams',()=>{
 const c=buildCatalogForEra('new_jedi_order'),options=buildReplayLaunchOptions('explorer',114045,'casual')!;
 const native=Math.random;
 try{
  const reach=(ambient:number)=>{
   Math.random=()=>ambient;
   let s=createCharacter(c,options);
   for(const world of ['coruscant','naboo']){
    s=settle(s,c);
    const travel=travelToPlanet(s,world,c);assert.ok(travel.success,travel.message);
    s=settle(travel.state,c);
    s=settle(ageUpYear(s,c),c);
   }
   assert.equal(s.currentYear,40);assert.equal(s.currentPlanetId,'naboo');
   const chapter=getActiveWorldStoryChapter(s,c);
   const choice=chapter.chapter?.choices[0];assert.ok(chapter.canAdvanceThisYear&&choice&&choice.statCheck);
   return {s,choice};
  };
  const a=reach(0),b=reach(.999);
  assert.deepEqual(stable(a.s),stable(b.s));assert.equal(a.choice.id,b.choice.id);
  Math.random=()=>0;const left=advanceWorldStoryChapter(a.s,a.choice.id,c);
  Math.random=()=>.999;const right=advanceWorldStoryChapter(b.s,b.choice.id,c);
  assert.ok(left.success&&right.success);
  assert.deepEqual(stable(left.state),stable(right.state));
  assert.equal(left.message,right.message);
  // Explicit RNG remains available to existing ordinary callers and tests.
  const passed=advanceWorldStoryChapter(a.s,a.choice.id,c,()=>0),failed=advanceWorldStoryChapter(a.s,a.choice.id,c,()=>.999);
  assert.notEqual(passed.state.credits,failed.state.credits);
 }finally{Math.random=native;}
});
