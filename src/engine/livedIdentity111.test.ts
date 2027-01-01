import {test} from 'node:test';
import assert from 'node:assert/strict';
import {buildCatalogForEra,makeSeededRng} from './testCatalog';
import {createCharacter,migrateCharacterState,travelToPlanet,adoptFoundling,continueAsChild,ageUpYear,resolveEraTransition,resolveCurrentWorldArrivalChoice} from './engine';
import {generateFamilyBackgroundSeed} from './familyLore';
import {getLivedIdentity} from './livedIdentity';
import {getYouthCaregiver} from './youthEngine';
import {settlementView,actSettlement} from './settlements';
import {forkLife,present} from './butterfly';
import {SAVE_SLOT_IDS} from './saveSlots';
import {identityFor} from './people/personality';
import type {CharacterState as Life,FamilyStructureType} from './types';
const c=buildCatalogForEra('old_republic');
function start(age:number,world:string,structure:FamilyStructureType='single_parent'){
 const opts={name:'Identity witness',eraId:'old_republic',speciesId:'human',factionId:'independent_civilian',homeworld:world,startingAge:age,sandboxRules:{instability:0 as const}};
 const familySeed=generateFamilyBackgroundSeed(c,{characterName:opts.name,...opts,forcedStructure:structure},makeSeededRng(212));
 return createCharacter(c,{...opts,familySeed},makeSeededRng(212));
}
function adult(world='Coruscant'){
 const s=start(30,world);
 return {...s,credits:500000,peakCredits:500000,actionsRemaining:8,activeSieges:[]};
}
function finishArrival(s:Life){
 if(!s.worldStory?.pendingArrival)return s;
 const r=resolveCurrentWorldArrivalChoice(s,'arrival_continue',c,()=>.97);assert.ok(r.success,r.message);assert.ok(!r.state.worldStory?.pendingArrival);return r.state;
}
test('birthplace and contextual culture are factual; infant advice never implies independent participation or a completed upbringing',()=>{
 const a=start(0,'Coruscant'),b=start(0,'Tatooine','orphan');
 const aa=getLivedIdentity(a,c),bb=getLivedIdentity(b,c);
 assert.equal(aa.birthplace?.id,'coruscant');assert.equal(bb.birthplace?.id,'tatooine');
 assert.notEqual(aa.localCulture?.culture,bb.localCulture?.culture);
 assert.equal(aa.upbringing.guardian?.id,getYouthCaregiver(a)?.id);assert.ok(aa.upbringing.guardian);
 assert.equal(bb.upbringing.guardian,undefined);assert.equal(aa.localExperience,undefined);assert.equal(bb.localExperience,undefined);
 assert.match(bb.upbringing.label,/Orphaned/);
 assert.equal(getLivedIdentity({...a,birthPlanetId:'unknown-world',currentPlanetId:'unknown-world'},c).birthplace,undefined);
 assert.equal(getLivedIdentity({...a,birthPlanetId:'unknown-world',currentPlanetId:'unknown-world'},c).localCulture,undefined);
});
test('current caregiver matches the canonical gate and never makes a new identity or applies a grownup household label',()=>{
 const s=start(7,'Coruscant'),g=getYouthCaregiver(s)!;assert.ok(g);
 const others=s.relationships.filter(r=>r.id!==g.id);
 for(const relationships of [[...others,{...g,alive:false}],[...others,{...g,detained:true}],[...others,{...g,currentPlanetId:'naboo'}],[...others,{...g,age:17}],[...others,g,{...g}],[...others,g,{...g,id:'duplicate-identity',personality:identityFor(g)}]]){
  const state={...s,relationships};const p=getLivedIdentity(state,c);assert.equal(p.upbringing.guardian?.id,getYouthCaregiver(state)?.id);assert.equal(p.upbringing.guardian,undefined);assert.match(p.upbringing.label,/Single-parent/);
 }
 const before=structuredClone(s),p=getLivedIdentity(s,c);
 assert.deepEqual(s,before);
 assert.ok(p.localExperience);assert.equal(p.localExperience?.available,!settlementView(s,c)?.choices.find(o=>o.ticket.action==='experience')?.lock);
 const pending=getLivedIdentity({...s,pendingEventId:'pending'},c);assert.equal(pending.localExperience?.available,false);
 assert.equal(getLivedIdentity({...s,age:18},c).upbringing.guardian,undefined);
});
test('actual travel changes present culture without rewriting birthplace; actual registration changes only residence, survives reload and fork',()=>{
 const s=adult(),initial=getLivedIdentity(s,c);
 const traveled=travelToPlanet(s,'naboo',c,()=>.97);assert.ok(traveled.success,traveled.message);
 const landed=traveled.state,p=getLivedIdentity(landed,c);
 if(landed.worldStory?.pendingArrival)assert.equal(getLivedIdentity(landed,c).localExperience?.available,false);
 const arrived=finishArrival(landed);
 assert.equal(p.birthplace?.id,'coruscant');assert.equal(p.currentPlace?.id,'naboo');assert.equal(p.residence?.id,'coruscant');assert.equal(p.awayFromResidence,true);
 assert.notEqual(p.localCulture?.culture,initial.localCulture?.culture);
 const settle=settlementView(arrived,c)!.choices.find(o=>o.ticket.action==='settle')!;assert.equal(settle.lock,'');
 const moved=actSettlement(arrived,c,settle.ticket);assert.notEqual(moved,arrived);
 const own=getLivedIdentity(moved,c);assert.equal(own.residence?.id,'naboo');assert.equal(own.residence?.source,'recorded');assert.equal(own.awayFromResidence,false);assert.equal(own.birthplace?.id,'coruscant');
 const choice=settlementView(moved,c)!.choices.find(o=>o.ticket.action==='experience')!;assert.equal(own.localExperience?.available,!choice.lock);
 if(!choice.lock){const done=actSettlement(moved,c,choice.ticket);assert.notEqual(done,moved);assert.equal(getLivedIdentity(done,c).localExperience?.available,false);}
 const restored=migrateCharacterState(JSON.parse(JSON.stringify(moved)),false)!;assert.deepEqual(getLivedIdentity(restored,c).residence,own.residence);
 const fork=forkLife(moved,SAVE_SLOT_IDS[0],present(arrived),'Before registration',{history:'adaptive'},'identity-fork')!;
 assert.ok(fork);const fp=getLivedIdentity(fork,c);assert.equal(fp.birthplace?.id,'coruscant');assert.equal(fp.residence?.id,'coruscant');assert.equal(fp.currentPlace?.id,'naboo');
 const alienBook={...moved,settlements:{...moved.settlements!,owner:'different-life'}};assert.notEqual(getLivedIdentity(alienBook,c).residence?.source,'recorded');
});
test('a genuine adopted heir keeps their own birth world and actual relocated home, never the predecessor’s household archetype or participation',()=>{
 let parent=adult();
 const adopted=adoptFoundling(parent,c,undefined,()=>.42);assert.ok(adopted.success,adopted.message);assert.ok(adopted.child);parent=adopted.state;
 const born=adopted.child!.birthPlanetId;assert.equal(born,'coruscant');
 const travel=travelToPlanet(parent,'naboo',c,()=>.97);assert.ok(travel.success,travel.message);
 const arrived=finishArrival(travel.state);
 const q=settlementView(arrived,c)!.choices.find(o=>o.ticket.action==='household')!;assert.ok(q);assert.equal(q.lock,'');
 const moved=actSettlement(arrived,c,q.ticket);assert.notEqual(moved,arrived);
 const heir=continueAsChild({...moved,alive:false},adopted.child!.id,c,()=>.42);assert.ok(heir.success,heir.message);
 const p=getLivedIdentity(heir.state,c);
 assert.equal(p.birthplace?.id,born);assert.equal(p.currentPlace?.id,'naboo');assert.equal(p.residence?.id,'naboo');
 assert.equal(p.upbringing.label,'Starting household not recorded');assert.equal(p.community.participations,0);assert.equal(p.community.contributions,0);
 assert.notEqual(p.upbringing.guardian?.id,parent.id);
});
test('historical era transition preserves birth provenance and never backfills a completed upbringing',()=>{
 const old=buildCatalogForEra('mandalorian_wars'),next=buildCatalogForEra('jedi_civil_war');
 const s=createCharacter(old,{name:'Historical ward',eraId:'mandalorian_wars',factionId:'galactic_republic',speciesId:'human',homeworld:'Coruscant',startingAge:16,startingYear:-3960,sandboxRules:{difficulty:'survival',childMortality:'off',instability:0}},makeSeededRng(112));
 const n=ageUpYear({...s,stats:{...s.stats,health:12}},old,()=>0);assert.equal(n.pendingTransitionId,'trans_3959_bby_star_forge');
 const moved=resolveEraTransition(n,'jcw_rep_hold',next,()=>0);assert.ok(moved.success,moved.message);
 const p=getLivedIdentity(moved.state,next);assert.equal(p.birthplace?.id,s.birthPlanetId);assert.equal(p.upbringing.label,getLivedIdentity(s,old).upbringing.label);
 if(moved.state.guardianRescue)assert.equal(p.localExperience?.available,false);
});
