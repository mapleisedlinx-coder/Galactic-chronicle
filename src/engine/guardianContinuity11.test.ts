import {test} from 'node:test';
import assert from 'node:assert/strict';
import {buildCatalogForEra,makeSeededRng} from './testCatalog';
import {createCharacter,ageUpYear,resolveEraTransition,migrateCharacterState} from './engine';
import {resolveTurningPointChoice} from './dramaticPacing';
import {getChildMortality,readGuardianRescue,restoreGuardianRescue,type ChildMortality} from './childMortality';
import {generateFamilyBackgroundSeed} from './familyLore';
import {identityFor,socialHash} from './people/personality';
import {contactInvitations,replyToContact,tickContactLives} from './contactLives';
import {yearAgenda} from './yearAgenda';
import type {CharacterState as Life,RelationshipRecord as Person} from './types';
const c=buildCatalogForEra('clone_wars');
const riskChoice=(s:Life)=>s.pendingTurningPoint!.choices.find(v=>v.id.startsWith('wait/'))!;
function child(age:number,difficulty:'casual'|'standard'|'hard'|'survival',mode:ChildMortality){
 const seed=generateFamilyBackgroundSeed(c,{characterName:'Child audit',eraId:'clone_wars',speciesId:'human',homeworld:'Coruscant',factionId:'independent_civilian',startingAge:age,forcedStructure:'single_parent'},makeSeededRng(118));
 return createCharacter(c,{name:'Child audit',eraId:'clone_wars',speciesId:'human',factionId:'independent_civilian',homeworld:'Coruscant',startingAge:age,familySeed:seed,sandboxRules:{difficulty,childMortality:mode,instability:0}},makeSeededRng(118));
}
test('all 12 mortality/difficulty combinations independently quote and settle the actual delayed emergency risk',()=>{
 for(const [difficulty,base] of [['casual',4],['standard',8],['hard',15],['survival',25]] as const)for(const mode of ['difficulty-default','reduced','off'] as const){
  const s=child(6,difficulty,mode),n=ageUpYear({...s,stats:{...s.stats,health:12}},c,()=>0);assert.ok(readGuardianRescue(n.guardianRescue,n));
  const saved=migrateCharacterState(JSON.parse(JSON.stringify(n)),false)!;assert.ok(saved);assert.equal(getChildMortality(saved),mode);
  const r=saved.guardianRescue!,choice=riskChoice(saved),expected=mode==='off'?0:mode==='reduced'?Math.max(1,Math.floor(base*.35)):base;
  assert.match(choice.consequenceHint!,expected?new RegExp('Disclosed '+expected+'% fatal risk'):/Survive under Child Mortality Off/);
  const roll=socialHash(JSON.stringify([saved.replay?.seed??saved.id,r.era,r.year,r.hazardAge,r.kind,r.sourceId])+'/guardian-outcome')%100;
  const next=resolveTurningPointChoice(saved,choice.id,c).state;
  assert.equal(next.alive,roll>=expected);assert.equal(next.credits,saved.credits);assert.equal(next.actionsRemaining,saved.actionsRemaining);
  assert.equal(next.guardianRescueReceipts?.[0].choice,'wait');assert.equal(next.guardianRescueReceipts?.[0].mode,mode);
  assert.equal(resolveTurningPointChoice(next,choice.id,c).state,next);
 }
});
test('historical transition year suppresses competing annual danger and Off protects actual transition emergency',()=>{
 const old=buildCatalogForEra('mandalorian_wars'),newEra=buildCatalogForEra('jedi_civil_war');
 const seed=createCharacter(old,{name:'Historical ward',eraId:'mandalorian_wars',factionId:'galactic_republic',speciesId:'human',startingAge:16,startingYear:-3960,sandboxRules:{difficulty:'survival',childMortality:'off',instability:0}},makeSeededRng(112));
 const n=ageUpYear({...seed,stats:{...seed.stats,health:12}},old,()=>0);
 assert.equal(n.currentYear,-3959);assert.equal(n.age,17);assert.equal(n.pendingTransitionId,'trans_3959_bby_star_forge');assert.equal(n.guardianRescue,undefined);
 const moved=resolveEraTransition(n,'jcw_rep_hold',newEra,()=>0);assert.ok(moved.success,moved.message);
 assert.equal(moved.state.eraId,'jedi_civil_war');assert.equal(moved.state.currentYear,n.currentYear);
 assert.ok(readGuardianRescue(moved.state.guardianRescue,moved.state));assert.equal(moved.state.guardianRescue?.kind,'era-transition');
 const cared=resolveTurningPointChoice(moved.state,riskChoice(moved.state).id,newEra).state;assert.ok(cared.alive);assert.equal(cared.age,n.age);assert.equal(cared.currentYear,n.currentYear);assert.equal(cared.guardianRescue,undefined);
});
function circle():Life{
 const s=createCharacter(c,{name:'Circle QA',eraId:'clone_wars',speciesId:'human',homeworld:'Coruscant',startingAge:30},makeSeededRng(117));
 const people:Person[]=['a','b'].map(id=>({id,name:'Same Name',role:'Friend',age:31,alive:true,species:'Human',affinity:81,currentPlanetId:'coruscant'}));
 const before={...s,relationships:people,pendingEventId:null,pendingProceduralEvent:null,pendingPromotionOffer:null,pendingCareerMilestoneId:null,pendingTurningPoint:null,pendingTransitionId:null,credits:1000};
 const n=tickContactLives(before,{...before,currentYear:before.currentYear+1,age:before.age+1},c);
 return {...n,relationships:n.relationships.map(p=>({...p,autonomousLife:{...p.autonomousLife!,invitation:{id:'legacy-inbox-'+p.id,owner:n.id,year:n.currentYear,kind:'crisis',title:p.name+' needs help',text:'A difficult year.'}}}))};
}
test('ambiguous legacy contact messages never appear as ready but a genuine distinct recipient remains actionable',()=>{
 const s=circle(),[a,b]=s.relationships,ia=a.autonomousLife!.invitation!;
 assert.equal(contactInvitations(s).length,2);
 const dup={...s,relationships:[a,{...b,autonomousLife:{...b.autonomousLife!,invitation:{...ia}}}]};
 assert.equal(replyToContact(dup,ia.id,'listen'),dup);
 assert.equal(contactInvitations(dup).length,0);
 assert.equal(yearAgenda(dup,c).filter(m=>m.story?.id===ia.id).length,0);
 const clone={...s,relationships:[a,{...b,personality:identityFor(a)}]};
 assert.equal(contactInvitations(clone).length,0);
 const paid=replyToContact(s,ia.id,'support');assert.equal(paid.credits,s.credits-150);
 assert.equal(paid.relationships[0].autonomousLife!.savings,a.autonomousLife!.savings+150);assert.equal(paid.relationships[1],b);
});
test('a contact unable to receive all 150 credits remains listenable, never loses household funds',()=>{
 const s=circle(),[a,b]=s.relationships,ia=a.autonomousLife!.invitation!;
 const nearCap={...s,relationships:[{...a,autonomousLife:{...a.autonomousLife!,savings:999900}},b]};
 assert.equal(replyToContact(nearCap,ia.id,'support'),nearCap);
 assert.equal(yearAgenda(nearCap,c).find(m=>m.story?.id===ia.id)?.story?.choices.find(x=>x.id==='support')?.lock?.length!>0,true);
 const listen=replyToContact(nearCap,ia.id,'listen');assert.notEqual(listen,nearCap);assert.equal(listen.credits,nearCap.credits);
 const atCapacity={...s,relationships:[{...a,autonomousLife:{...a.autonomousLife!,savings:999850}},b]};const paid=replyToContact(atCapacity,ia.id,'support');assert.equal(paid.credits,atCapacity.credits-150);assert.equal(paid.relationships[0].autonomousLife!.savings,1000000);assert.equal(replyToContact(paid,ia.id,'support'),paid);
});

test('actual guardian rescue hides unavailable or duplicate identities without inventing a replacement caregiver',()=>{
 const s=child(6,'survival','off'),n=ageUpYear({...s,stats:{...s.stats,health:12}},c,()=>0);
 const g=n.relationships.find(p=>p.id===n.guardianRescue?.guardianId)!;assert.ok(g);const prior=n.pendingTurningPoint!.choices.find(v=>v.id.startsWith('stabilize/'))!;
 const other=n.relationships.filter(p=>p.id!==g.id);
 for(const relationships of [[...other,{...g,alive:false}],[...other,{...g,detained:true}],[...other,{...g,currentPlanetId:'naboo'}],
  [...other,{...g,age:17}],[...other,g,{...g,id:'duplicate-identity',personality:identityFor(g)}],[...other,g,{...g}]]){
  const bad={...n,relationships};assert.equal(resolveTurningPointChoice(bad,prior.id,c).state,bad);
  const restored=restoreGuardianRescue(bad,c);assert.equal(restored.pendingTurningPoint?.subjectId,undefined);
  const choice=restored.pendingTurningPoint!.choices.find(v=>v.id.startsWith('stabilize/neutral/'))!;assert.ok(choice);
  const next=resolveTurningPointChoice(restored,choice.id,c).state;assert.ok(next.alive);assert.equal(next.guardianRescueReceipts?.[0].guardianId,undefined);
  assert.equal(next.credits,bad.credits);assert.equal(next.actionsRemaining,bad.actionsRemaining);
 }
});

test('accepted short-lifespan legacy import can generate both actual pending sources; care settles before historical transition',()=>{
 const old=buildCatalogForEra('mandalorian_wars'),newEra=buildCatalogForEra('jedi_civil_war');
 const seed=createCharacter(old,{name:'Imported young ward',eraId:'mandalorian_wars',factionId:'galactic_republic',speciesId:'human',startingAge:16,startingYear:-3960,sandboxRules:{difficulty:'survival',childMortality:'off',instability:0}},makeSeededRng(112));
 // Disclosed controlled legacy lifespan values accepted by current migration; not a current species lifespan.
 const loaded=migrateCharacterState(JSON.parse(JSON.stringify({...seed,lifespanMin:16,lifespanMax:17,stats:{...seed.stats,health:12}})),false)!;
 assert.ok(loaded);assert.equal(loaded.lifespanMin,16);assert.equal(loaded.lifespanMax,17);
 const n=ageUpYear(loaded,old,()=>0);assert.equal(n.currentYear,-3959);assert.equal(n.age,17);assert.equal(n.pendingTransitionId,'trans_3959_bby_star_forge');
 assert.equal(n.guardianRescue?.kind,'annual-lifespan');assert.ok(readGuardianRescue(n.guardianRescue,n));
 const imported=migrateCharacterState(JSON.parse(JSON.stringify(n)),false)!;assert.ok(readGuardianRescue(imported.guardianRescue,imported));
 const denied=resolveEraTransition(imported,'jcw_rep_hold',newEra,()=>{throw Error('earlier guard allowed transition RNG')});assert.equal(denied.state,imported);assert.equal(denied.success,false);
 const safe=imported.pendingTurningPoint!.choices.find(v=>v.id.startsWith('stabilize/'))!;
 const cared=resolveTurningPointChoice(imported,safe.id,old).state;assert.ok(cared.alive);assert.equal(cared.guardianRescue,undefined);assert.equal(cared.pendingTransitionId,n.pendingTransitionId);
 assert.equal(cared.currentYear,n.currentYear);assert.equal(cared.credits,imported.credits);assert.equal(cared.guardianRescueReceipts?.[0].id,n.guardianRescue?.id);
 const moved=resolveEraTransition(cared,'jcw_rep_hold',newEra,()=>0);assert.ok(moved.success,moved.message);assert.equal(moved.state.eraId,'jedi_civil_war');assert.equal(moved.state.currentYear,n.currentYear);
 assert.equal(moved.state.guardianRescueReceipts?.filter(r=>r.id===n.guardianRescue!.id).length,1);
 if(moved.state.guardianRescue){assert.ok(readGuardianRescue(moved.state.guardianRescue,moved.state));assert.notEqual(moved.state.guardianRescue.id,n.guardianRescue?.id);
 const later=resolveTurningPointChoice(moved.state,riskChoice(moved.state).id,newEra).state;assert.ok(later.alive);assert.equal(later.guardianRescue,undefined);assert.equal(later.guardianRescueReceipts?.length,2);}
});
