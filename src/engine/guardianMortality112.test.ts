import {resolveTurningPointChoice} from './dramaticPacing';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {buildCatalogForEra,makeSeededRng} from './testCatalog';
import {createCharacter,ageUpYear,fastForwardYears,resolveEventChoice,migrateCharacterState,applyForJob,treatWoundsMedbay,commitCrimeSidegig,resolveEraTransition} from './engine';
import {generateFamilyBackgroundSeed} from './familyLore';
import {getChildMortality,setChildMortality,readGuardianRescue,restoreGuardianRescue,forkGuardianRescue,type ChildMortality} from './childMortality';
import {lifeDecisionBusy} from './lifeAvailability';
import type {CharacterState as Life,FamilyStructureType,EventData} from './types';
const c=buildCatalogForEra('clone_wars');
type Difficulty=NonNullable<Life['sandboxRules']>['difficulty'];
function child(age:number,difficulty:Difficulty='survival',mode:ChildMortality='difficulty-default',structure:FamilyStructureType='two_parents',world='Coruscant'){
 const family=generateFamilyBackgroundSeed(c,{characterName:'Child QA',eraId:'clone_wars',speciesId:'human',homeworld:world,factionId:'independent_civilian',startingAge:age,forcedStructure:structure},makeSeededRng(112));
 return createCharacter(c,{name:'Child QA',eraId:'clone_wars',speciesId:'human',factionId:'independent_civilian',homeworld:world,startingAge:age,familySeed:family,sandboxRules:{difficulty,childMortality:mode,instability:0}},makeSeededRng(82055));
}
const pick=(s:Life,prefix:string)=>s.pendingTurningPoint!.choices.find(v=>v.id.startsWith(prefix+'/'))!.id;
const choose=(s:Life,prefix:string)=>resolveTurningPointChoice(s,pick(s,prefix),c).state;
test('all 4 difficulties and 3 child policies: actual low-health childhood annual hazard stops at one year, free stabilization is viable',()=>{
 for(const d of ['casual','standard','hard','survival'] as const)for(const mode of ['difficulty-default','reduced','off'] as const)for(const age of [0,3,6,12,16,17]){
  const seed=child(age,d,mode);const s={...seed,stats:{...seed.stats,health:12}};
  const n=ageUpYear(s,c,()=>0);assert.equal(n.age,s.age+1,d+' '+mode+' '+age);assert.equal(n.currentYear,s.currentYear+1);assert.equal(n.alive,true);
  assert.equal(n.pendingTurningPoint?.kind,'guardian_rescue',d+' '+mode+' '+age);assert.equal(n.guardianRescue?.hazardAge,age);assert.equal(n.guardianRescue?.mode,mode);assert.ok(readGuardianRescue(n.guardianRescue,n));
  assert.equal(ageUpYear(n,c,()=>0),n);assert.equal(fastForwardYears(n,5,c,()=>0).yearsAdvanced,0);assert.equal(setChildMortality(n,'off').state,n);
  const resolved=choose(n,'stabilize');assert.ok(resolved.alive);assert.equal(resolved.age,n.age);assert.equal(resolved.currentYear,n.currentYear);assert.equal(resolved.credits,n.credits);assert.equal(resolved.actionsRemaining,n.actionsRemaining);
  assert.equal(resolved.guardianRescue,undefined);assert.equal(resolved.guardianRescueReceipts?.[0].amount,0);assert.equal(resolveTurningPointChoice(resolved,pick(n,'stabilize'),c).state,resolved);
 }
});
test('normal healthy toddler protection and adult mortality unchanged; off risk choice preserves wounds and no death',()=>{
 const s=child(0,'standard','off');const n=ageUpYear(s,c,()=>0);assert.equal(n.alive,true);assert.equal(n.guardianRescue,undefined);
 const adult=child(18,'survival','off'),weak={...adult,stats:{...adult.stats,health:12}};
 const terminal=ageUpYear(weak,c,()=>0);assert.equal(terminal.alive,false);assert.equal(terminal.guardianRescue,undefined);
 const infant=ageUpYear(child(0,'survival','off'),c,()=>0);const risk=choose(infant,'wait');assert.ok(risk.alive);assert.equal(risk.stats.health,10);assert.equal(risk.credits,infant.credits);assert.equal(risk.guardianRescueReceipts?.[0].choice,'wait');
});
test('actual family structures: living actual guardians only, orphan/no medical bay truthful neutral option, exact payer and stale quote',()=>{
 for(const structure of ['two_parents','single_parent','adoptive_guardians','orphan'] as const){
  const seed=child(0,'survival','off',structure,structure==='orphan'?'Tatooine':'Coruscant');
  const n=ageUpYear(seed,c,()=>0);assert.ok(n.guardianRescue);assert.equal(!!n.guardianRescue.guardianId,structure!=='orphan');
  if(structure==='orphan'){assert.equal(n.pendingTurningPoint?.subjectName,undefined);assert.ok(!n.pendingTurningPoint!.choices.some(v=>v.id.startsWith('treat/')));assert.ok(choose(n,'stabilize').alive);continue;}
  const actor=n.relationships.find(p=>p.id===n.guardianRescue!.guardianId)!;assert.ok(actor.alive);assert.equal(actor.currentPlanetId,n.currentPlanetId);
  if(actor.autonomousLife?.contactId===actor.id&&actor.autonomousLife.savings>=250){
   const real=choose(n,'treat'),payer=real.relationships.find(p=>p.id===actor.id)!;
   assert.equal(real.credits,n.credits);assert.equal(payer.autonomousLife!.savings,actor.autonomousLife.savings-250);
   assert.equal(real.guardianRescueReceipts?.[0].payer,'guardian');assert.equal(real.guardianRescueReceipts?.[0].payerId,actor.id);
   assert.equal(real.guardianRescueReceipts?.[0].payerBefore,actor.autonomousLife.savings);
  }

  const funded=restoreGuardianRescue({...n,credits:500,relationships:n.relationships.map(p=>p.id===actor.id?{...p,autonomousLife:undefined}:p)},c);
  const quote=pick(funded,'treat');assert.match(quote,/household/);const paid=resolveTurningPointChoice(funded,quote,c).state;assert.equal(paid.credits,250);assert.equal(paid.guardianRescueReceipts?.[0].amount,250);assert.equal(paid.guardianRescueReceipts?.[0].payer,'household');
  const remote={...funded,relationships:funded.relationships.map(p=>p.id===actor.id?{...p,currentPlanetId:'naboo'}:p)};assert.equal(resolveTurningPointChoice(remote,quote,c).state,remote);
  const neutral=restoreGuardianRescue(remote,c);assert.equal(neutral.pendingTurningPoint?.subjectName,undefined);assert.ok(choose(neutral,'stabilize').alive);
 }
});
test('actual authored shelter and supervised youth occupation danger preserve once-only expense, annual receipt, and pending access',()=>{
 const s=child(6,'survival','off');const event={...s,pendingEventId:'cw_ev_13_blue_shadow_scare'};const r=resolveEventChoice(event,'bs_shelter',c,()=>0);assert.ok(r.success);assert.equal(r.state.alive,true);assert.equal(r.state.credits,s.credits-100);assert.equal(r.state.guardianRescue?.sourceId,event.pendingEventId);assert.equal(resolveEventChoice(r.state,'bs_shelter',c,()=>0).state,r.state);assert.equal(treatWoundsMedbay(r.state,c).state,r.state);assert.ok(lifeDecisionBusy(r.state));
 const next=choose(r.state,'stabilize');assert.equal(next.credits,s.credits-100);assert.equal(next.age,s.age);
 const y=child(16,'survival','off'),ready={...y,stats:{...y.stats,health:45,intellect:80,combat:80,charisma:80},factionRep:{...y.factionRep,galactic_republic:90}};
 const hire=applyForJob(ready,'v314_clone_wars_rep_odst_t1',c);assert.ok(hire.success,hire.message);const n=ageUpYear(hire.state,c,()=>0);assert.equal(n.guardianRescue?.kind,'annual-occupation');assert.ok(n.alive);const receipt=n.lastBudget?.receipt!;assert.ok(receipt);assert.equal(Math.round((receipt.openingCredits+receipt.lines.reduce((sum,l)=>sum+l.amount,0))*100),Math.round(receipt.closingCredits*100));
});
test('guardian pending reload, malformed identity and fork retain safe factual state, legacy setting defaults',()=>{
 const n=ageUpYear(child(0,'survival','reduced'),c,()=>0);const saved=migrateCharacterState(JSON.parse(JSON.stringify(n)),false)!;assert.ok(saved);assert.equal(getChildMortality(saved),'reduced');assert.equal(saved.pendingTurningPoint?.kind,'guardian_rescue');assert.ok(choose(saved,'stabilize').alive);
 const fake={...n,guardianRescue:{...n.guardianRescue!,owner:'other-life'}};assert.equal(resolveTurningPointChoice(fake,pick(n,'stabilize'),c).state,fake);
 const repaired=migrateCharacterState(JSON.parse(JSON.stringify(fake)),false)!;assert.ok(repaired.alive);assert.equal(repaired.guardianRescue,undefined);assert.equal(repaired.pendingTurningPoint,null);
 const fork={...n,timeline:{id:'child-audit-fork'} as Life['timeline']};const f=forkGuardianRescue(n,fork,c);assert.equal(f.guardianRescue?.route,'child-audit-fork');assert.equal(resolveTurningPointChoice(f,pick(n,'stabilize'),c).state,f);assert.ok(choose(f,'stabilize').alive);
 const legacy=child(0,'standard');const raw={...legacy,sandboxRules:{difficulty:'standard'}};const loaded=migrateCharacterState(JSON.parse(JSON.stringify(raw)),false)!;assert.equal(getChildMortality(loaded),'difficulty-default');
 assert.ok(setChildMortality(loaded,'off').success);assert.equal(setChildMortality(loaded,'invalid').state,loaded);
});

test('actual authored legal youth-risk action also reaches guardian rescue; child Off remains protective',()=>{
 const s=child(14,'survival','off');let calls=0;const r=commitCrimeSidegig(s,'crime_pickpocket',c,0,()=>calls++===0?.99:0);
 assert.equal(r.state.alive,true);assert.equal(r.state.guardianRescue?.kind,'youth-risk');assert.equal(r.state.actionsRemaining,s.actionsRemaining-1);
 const health=choose(r.state,'wait');assert.ok(health.alive);assert.equal(health.actionsRemaining,r.state.actionsRemaining);assert.equal(health.credits,r.state.credits);
});

test('actual historical age16 transition danger and imported legacy event fatality share the protected same-year rule',()=>{
 const old=buildCatalogForEra('mandalorian_wars'),newEra=buildCatalogForEra('jedi_civil_war');
 const raw=createCharacter(old,{name:'Transition ward',eraId:'mandalorian_wars',factionId:'galactic_republic',speciesId:'human',startingAge:16,startingYear:-3959,sandboxRules:{difficulty:'survival',childMortality:'off'}},makeSeededRng(112));
 const pending={...raw,currentYear:-3959,pendingTransitionId:'trans_3959_bby_star_forge',stats:{...raw.stats,health:10}};
 const moved=resolveEraTransition(pending,'jcw_rep_hold',newEra,()=>0);assert.ok(moved.success,moved.message);assert.equal(moved.state.eraId,'jedi_civil_war');assert.equal(moved.state.currentYear,pending.currentYear);assert.equal(moved.state.guardianRescue?.kind,'era-transition');assert.equal(moved.state.alive,true);
 const cared=resolveTurningPointChoice(moved.state,pick(moved.state,'wait'),newEra).state;assert.equal(cared.alive,true);assert.equal(cared.age,pending.age);assert.equal(cared.credits,moved.state.credits);
 const legacy:EventData={id:'legacy-health-qa',title:'Imported childhood illness',category:'personal',minAge:4,weight:1,prompt:'A recorded legacy health event.',choices:[{id:'legacy-decision',label:'Seek care',outcomeText:'The illness requires care.',effects:{fatalChance:1,health:-10,credits:-15}}]};
 const s=child(6,'survival','off'),withEvent={...s,pendingEventId:legacy.id,pendingProceduralEvent:legacy};
 const resolved=resolveEventChoice(withEvent,'legacy-decision',c,()=>0);assert.ok(resolved.success,resolved.message);assert.equal(resolved.state.guardianRescue?.kind,'legacy-event');assert.equal(resolved.state.credits,s.credits-15);
 const stable=choose(resolved.state,'stabilize');assert.equal(stable.credits,s.credits-15);assert.ok(stable.alive);
});
