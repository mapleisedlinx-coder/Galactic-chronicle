import test from 'node:test';
import assert from 'node:assert/strict';
import {buildCatalogForEra,makeSeededRng} from './testCatalog';
import {createCharacter} from './engine';
import {generateFamilyBackgroundSeed} from './familyLore';
import {remainingYouthDrillCredits,selectYouthFirstKeepsake,youthActivityReadiness,youthDrillAvailable,youthDrillReady,getYearlyYouthDrill,resolveYouthDrillOutcome,getAvailableCapersForState,resolveYouthCaperChoice} from './youthEngine';
import {computeTabBadges} from './navigation/badges';
import {computeNextTurnDirective} from './navigation/priorities';
import type {CharacterState,FamilyStructureType} from './types';
const c=buildCatalogForEra('clone_wars');
function child(age:number,structure:FamilyStructureType){
 const base={eraId:'clone_wars',speciesId:'human',homeworld:'Coruscant',factionId:'independent_civilian',startingAge:age};
 const familySeed=generateFamilyBackgroundSeed(c,{...base,characterName:'Ward',forcedStructure:structure},makeSeededRng(112));
 return createCharacter(c,{...base,name:'Ward',familySeed},makeSeededRng(82055));
}
const notify=(s:CharacterState)=>computeTabBadges(s,c).path.items.filter(x=>x.text==='Yearly youth drill').length;
test('notifications and actual drill eligibility share same caregiver, pending decision and age gate',()=>{
 for(const s of [child(0,'orphan'),child(5,'orphan'),child(0,'two_parents'),child(5,'two_parents'),child(6,'orphan')]){
   const ready=youthActivityReadiness(s);assert.equal(notify(s),Number(ready.drill));
   const drill=getYearlyYouthDrill(s.age);const result=resolveYouthDrillOutcome(s,drill.id,'standard');
   assert.equal(result.success,youthDrillAvailable(s));
   if(!ready.drill){assert.equal(result.state,s);assert.equal(ready.keepsake,true);assert.equal(ready.caper,true);}
   else{assert.ok(result.success);assert.equal(youthDrillReady(result.state),false);assert.equal(notify(result.state),0);}
   const pending={...s,pendingEventId:'mandatory-event'};
   assert.deepEqual(youthActivityReadiness(pending),{keepsake:false,drill:false,caper:false,rite:false,club:false});
   assert.equal(notify(pending),0);assert.equal(resolveYouthDrillOutcome(pending,drill.id,'gold').state,pending);
   const directive=computeNextTurnDirective(pending,c);assert.equal(directive.id,'pending_event');assert.equal(directive.status,'mandatory');
 }
});
test('orphan keepsake and quiet play remain ready without false drill or activity-complete prompt',()=>{
 let s=child(0,'orphan');assert.equal(notify(s),0);assert.equal(youthActivityReadiness(s).keepsake,true);
 const keep=selectYouthFirstKeepsake(s,'mini_starfighter');assert.ok(keep.success);s=keep.state;
 const choice=getAvailableCapersForState(s)[0];assert.equal(choice.id,'cradle_quiet_play');
 const ready=computeNextTurnDirective(s,c);assert.doesNotMatch(ready.detail,/timing drill/);
 const played=resolveYouthCaperChoice(s,choice.id,choice.choices[0].id,()=>.5);assert.ok(played.success);
 assert.equal(youthActivityReadiness(played.state).caper,false);assert.equal(notify(played.state),0);
 assert.doesNotMatch(computeNextTurnDirective(played.state,c).detail,/timing drill/);
});

test('Youth Hub recommendations land on the first ready notification, including quiet play and rites',()=>{
 for (const age of [0,5,6,12,15,16]) {
   const base=child(age,'orphan');
   for (const s of [base,selectYouthFirstKeepsake(base,'mini_starfighter').state]) {
     const step=computeNextTurnDirective(s,c);
     const first=computeTabBadges(s,c).path.items.find(x=>x.scrollTargetId?.startsWith('youth-'));
     assert.equal(step.id,'youth_milestone');
     assert.equal(step.scrollTargetId, first?.scrollTargetId);
     assert.equal(step.scrollTargetId,s===base?'youth-first-keepsake':age<6?'youth-capers-section':age>=15?'youth-rite-section':'youth-reflex-drill');
   }
 }
});

test('drill retry preview is the difference still payable, including rounded rewards',()=>{
 for(const age of [0,6,12,16]){
   let s=child(age,'two_parents');
   const max=remainingYouthDrillCredits(s),opening=s.credits;
   for(const tier of ['standard','silver','silver','gold'] as const){
     s=resolveYouthDrillOutcome(s,getYearlyYouthDrill(age).id,tier).state;
     assert.equal(remainingYouthDrillCredits(s),max-(s.credits-opening));
     assert.equal(notify(s),0);
   }
   assert.equal(remainingYouthDrillCredits(s),0);
 }
});
