import test from 'node:test';
import assert from 'node:assert/strict';
import {buildCatalogForEra} from './testCatalog';
import {createCharacter,migrateCharacterState} from './engine';
import {applyEraPrologueCarryoversOnAgeUp,getActiveEraPrologue,getPendingEraPrologueCarryovers,readEraPrologueHistory,resolveEraPrologueChoice} from './eraPrologues';
import {forkLife,present} from './butterfly';
import type {CharacterState as Life} from './types';
const era='clone_wars',c=buildCatalogForEra(era);
function fresh(credits=-1575.25,ap=1){return {...createCharacter(c,{name:'Personal Crossroads QA',eraId:era,speciesId:'human',factionId:'independent_civilian',homeworld:'Coruscant',startingYear:-19,startingAge:28},()=>.4),credits,actionsRemaining:ap,pendingEventId:null,pendingProceduralEvent:null,pendingTransitionId:null,pendingTurningPoint:null,pendingCareerMilestoneId:null,pendingPromotionOffer:null};}
function quote(s:Life,id:string){const v=getActiveEraPrologue(s,c);assert.ok(v);const q=v.choices.find(q=>q.id===id);assert.ok(q);return {v,q};}
test('actual zero-price personal choice retains signed debt, earns no money/office/merit and spends only quoted AP',()=>{
 const s=fresh(),{v,q}=quote(s,'preserve_archives');assert.ok(!q.lock);assert.equal(q.canAfford,true);assert.equal(q.actionCost,1);assert.equal(q.closingCredits,s.credits);assert.equal(q.carryover.credits,0);assert.equal(quote(s,'shelter_and_smuggle').q.lock,'Requires 200 cr.');
 const result=resolveEraPrologueChoice(s,v.prologue.id,q.id,c,q.ticket);assert.ok(result.success,result.message);const end=result.state;
 assert.equal(end.credits,s.credits);assert.equal(end.actionsRemaining,s.actionsRemaining-1);assert.equal(end.promotionMerit,s.promotionMerit);assert.deepEqual(end.factionRep,s.factionRep);assert.equal(end.currentJobId,s.currentJobId);assert.equal(end.forceAlignment,s.forceAlignment);assert.deepEqual(end.npcMemoryLedger,s.npcMemoryLedger);
 assert.equal(getActiveEraPrologue(end,c),null);assert.equal(resolveEraPrologueChoice(end,v.prologue.id,q.id,c,q.ticket).state,end);
 const loaded=migrateCharacterState(JSON.parse(JSON.stringify(end)))!;assert.equal(getPendingEraPrologueCarryovers(loaded).length,1);assert.equal(readEraPrologueHistory(loaded)[0].source.owner,s.id);
 const carried=applyEraPrologueCarryoversOnAgeUp(loaded,-18);assert.equal(carried.credits,loaded.credits);assert.equal(carried.promotionMerit,loaded.promotionMerit);assert.ok(carried.stats.morale>=loaded.stats.morale&&carried.stats.morale<=loaded.stats.morale+2);assert.equal(getPendingEraPrologueCarryovers(carried).length,0);assert.equal(applyEraPrologueCarryoversOnAgeUp(carried,-18),carried);
});
test('neutral decline remains actual zero action and cash at indebted 0 AP; wrong era, pending decision, stale and route ticket fail closed',()=>{
 const s=fresh(-1575.25,0),{v,q}=quote(s,'decline');assert.equal(q.actionCost,0);assert.equal(q.lock,undefined);assert.equal(q.carryoverYear,undefined);assert.ok(quote(s,'preserve_archives').q.lock);
 const result=resolveEraPrologueChoice(s,v.prologue.id,q.id,c,q.ticket);assert.ok(result.success);assert.equal(result.state.credits,s.credits);assert.equal(result.state.actionsRemaining,0);assert.deepEqual(result.state.stats,s.stats);assert.equal(getPendingEraPrologueCarryovers(result.state).length,0);assert.equal(readEraPrologueHistory(result.state)[0].source.disposition,'declined');
 for(const changed of [{...s,credits:s.credits+1},{...s,currentYear:-18},{...s,eraId:'new_republic'},{...s,currentPlanetId:'naboo'},{...s,pendingTransitionId:'pending'},{...s,pendingProceduralEvent:{id:'pending'} as never}])assert.equal(resolveEraPrologueChoice(changed,v.prologue.id,q.id,c,q.ticket).state,changed);
 const fork=forkLife(s,'slot_1',present(s),'Historical test fork',{history:'fixed'},'prologue-branch')!;assert.ok(fork);assert.equal(resolveEraPrologueChoice(fork,v.prologue.id,q.id,c,q.ticket).state,fork);assert.ok(resolveEraPrologueChoice(fork,v.prologue.id,q.id,c,quote(fork,'decline').q.ticket).success);assert.equal(getActiveEraPrologue(s,c)?.prologue.id,v.prologue.id);
});
test('actual paid personal cost does not create assets; fork copies actual past source only; unverified legacy carryover never pays',()=>{
 const s=fresh(550.25),{v,q}=quote(s,'shelter_and_smuggle');assert.equal(q.closingCredits,350.25);const n=resolveEraPrologueChoice(s,v.prologue.id,q.id,c,q.ticket).state;assert.equal(n.credits,350.25);assert.equal(n.currentJobId,s.currentJobId);
 const fork=forkLife(n,'slot_1',present(n),'After real choice',{history:'fixed'},'paid-branch')!;assert.ok(fork);assert.equal(readEraPrologueHistory(fork)[0].source.route,'paid-branch');assert.equal(readEraPrologueHistory(fork)[0].source.earnedRoute,n.id);assert.equal(fork.credits,n.credits);assert.equal(getActiveEraPrologue(fork,c),null);
 const old=JSON.parse(JSON.stringify(n)) as Life;const legacy=old.eraPrologueDecisions![v.prologue.id] as NonNullable<Life['eraPrologueDecisions']>[string]&{personalSource?:unknown};delete legacy.personalSource;legacy.carryoverCredits=999999;legacy.carryoverMerit=99;
 assert.equal(getPendingEraPrologueCarryovers(old).length,0);const closed=applyEraPrologueCarryoversOnAgeUp(old,-18);assert.equal(closed.credits,n.credits);assert.equal(closed.promotionMerit,n.promotionMerit);assert.equal(closed.eraPrologueDecisions![v.prologue.id].carryoverApplied,true);
 const bad={...n,id:'other-owner'};assert.equal(readEraPrologueHistory(bad).length,0);assert.equal(applyEraPrologueCarryoversOnAgeUp(bad,-18).credits,n.credits);
});
