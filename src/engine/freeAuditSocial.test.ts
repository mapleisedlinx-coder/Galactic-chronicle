import test from 'node:test';
import assert from 'node:assert/strict';
import { actionCostLabel } from './actionCostLabel';
import { createCharacter, interactWithRelationship } from './engine';
import { buildCatalogForEra } from './testCatalog';
import { relationshipOffer, takeSmallAction, conversations } from './yearChoices';
import { performFamilyCheckIn } from './tacticalFeedback';
import { answerPersonalMail, personalMail } from './personalMail';
import { answer, advanceMail } from './letters';
import { runQuickSocialSpark } from './simulation/livingPulse';
import { answerTie } from './closeTies';
import { directProject, planProject, projectShift, visitProject } from './commonGround';
import { invitations, visitHome } from './homecoming';
import { performChapterRitual, getLifeChapterOverview } from './lifeChapters';
import { desk } from './shadows';
import { createEmptyAnnualApLedger } from './actionPoints';
import type { CharacterState, RelationshipRecord } from './types';
const catalog=buildCatalogForEra('age_of_rebellion');
const parent:RelationshipRecord={id:'parent-a',name:'Sera',species:'Human',role:'Parent',age:60,affinity:80,alive:true};
const peer:RelationshipRecord={id:'friend-a',name:'Vega',species:'Human',role:'Friend',age:28,affinity:80,alive:true};
const setup=(credits=500,ap=3):CharacterState=>{
 const s=createCharacter(catalog,{name:'Fee Audit',eraId:'age_of_rebellion',speciesId:'human',factionId:'rebel_alliance',startingAge:28,homeworld:'Coruscant'},()=>.5);
 return {...s,credits,actionsRemaining:ap,age:28,relationships:[{...parent},{...peer}],stats:{...s.stats,health:65},annualApLedger:createEmptyAnnualApLedger(),pendingEventId:null,pendingTransitionId:null,pendingCareerMilestoneId:null};
};
const nextYear=(s:CharacterState,ap=3):CharacterState=>({...s,age:s.age+1,currentYear:s.currentYear+1,actionsRemaining:ap,annualApLedger:createEmptyAnnualApLedger()});
const unchanged=(s:CharacterState,n:CharacterState)=>{assert.notEqual(n,s);assert.equal(n.credits,s.credits);assert.equal(n.actionsRemaining,s.actionsRemaining);};

test('Paid relationship gift never says free even with unlimited AP; displayed AP/credit amounts match engine',()=>{
 for(const unlimitedActions of [false,true]){
  const s={...setup(500,3),sandboxRules:{unlimitedActions}};
  const label=relationshipOffer(s,s.relationships[1],'gift').label;
  assert.equal(label,unlimitedActions?'350 cr · 0 AP':'350 cr · 1 AP');
  const result=interactWithRelationship(s,peer.id,'gift',()=>.5);
  assert.equal(result.success,true);
  assert.equal(result.state.credits,150);
  assert.equal(result.state.actionsRemaining,unlimitedActions?3:2);
  assert.doesNotMatch(label,/Free/);
 }
});
test('Every genuinely free routine remains usable at zero credits and AP, once per allowance',()=>{
 const s=setup(0,0);
 assert.equal(actionCostLabel(s,0,0),'Free · 0 cr · 0 AP');
 for(const action of ['rest','club','keepsake'] as const){
  const r=takeSmallAction(s,action,peer.id);
  assert.equal(r.success,true);unchanged(s,r.state);
  assert.equal(takeSmallAction(r.state,action,peer.id).state,r.state);
 }
 for(const {id} of conversations){
  assert.match(relationshipOffer(s,s.relationships[1],id).label,/Free · 0 cr · 0 AP/);
  const r=interactWithRelationship(s,peer.id,id);assert.ok(r.success);unchanged(s,r.state);
  assert.equal(interactWithRelationship(r.state,peer.id,id).state,r.state);
 }
 const call=performFamilyCheckIn(s);assert.ok(call.success);unchanged(s,call.state);
 assert.equal(performFamilyCheckIn(call.state).state,call.state);
 const ritual=getLifeChapterOverview(s,catalog).rituals.find(x=>x.id==='reflect')!;
 assert.equal(ritual.apCost,0);assert.equal(ritual.creditCost,0);
 const reflected=performChapterRitual(s,'reflect',catalog);assert.ok(reflected.success);unchanged(s,reflected.state);
 assert.equal(performChapterRitual(reflected.state,'reflect',catalog).state,reflected.state);
});
test('Free letters, personal mail, and Close Ties learning do not debit either currency',()=>{
 const s=setup(0,0);
 for(const kind of ['note','pledge'] as const) unchanged(s,answer(s,parent.id,kind));
 const promised=advanceMail(nextYear(answer(s,parent.id,'pledge'),0));
 unchanged(promised,answer(promised,parent.id,'cancel'));
 const chat=interactWithRelationship(s,parent.id,'compliment');
 assert.ok(chat.success);const aged=nextYear(chat.state,0);
 const mail=personalMail(aged,catalog).find(x=>x.topic==='compliment')!;
 assert.ok(mail);
 for(const i of mail.options.keys()) unchanged(aged,answerPersonalMail(aged,mail.key,i,catalog)!.state);
 const visiting=runQuickSocialSpark(setup(0,1),catalog,()=>.5,peer.id);
 assert.ok(visiting.success);assert.equal(visiting.state.actionsRemaining,0);
 const due=nextYear(visiting.state,0);
 const learned=answerTie(due,peer.id,'learn');
 assert.ok(learned.success);unchanged(due,learned.state);
});
test('Project planning and visits are truly free; actual work shifts spend the stated AP only',()=>{
 const s=setup(0,0);
 const planned=planProject(s,catalog,peer.id,'clinic');unchanged(s,planned);
 assert.equal(projectShift(planned),planned);
 const ready={...planned,actionsRemaining:1};
 const shift=projectShift(ready);assert.equal(shift.actionsRemaining,0);assert.equal(shift.credits,0);
 const later=nextYear(shift,1);
 const directed=directProject(later,'mobile');unchanged(later,directed);
 const opened=projectShift(directed);assert.equal(opened.actionsRemaining,0);
 const visit=visitProject(opened);unchanged(opened,visit);
 assert.equal(visitProject(visit),visit);
});
test('Household invitation labels match actual AP and credits, including zero-cost choices and waived sandbox AP',()=>{
 let checks=0;
 for(const unlimitedActions of [false,true]){
  const s={...setup(),sandboxRules:{unlimitedActions},credits:10000};
  for(const item of invitations(s)) for(const decision of ['first','second'] as const){
   const option=item[decision],n=visitHome(s,item.key,decision);
   if(n===s)continue;
   const ap=option.free?0:1,cost=option.price??0;
   const label=actionCostLabel(s,ap,cost);
   assert.equal(n.actionsRemaining,s.actionsRemaining-(unlimitedActions?0:ap));
   assert.equal(n.credits,s.credits-cost);
   assert.equal(label.startsWith('Free'),cost===0&&(unlimitedActions||!ap));
   checks++;
  }
 }
 assert.ok(checks>=4);
});
test('Affairs paid recruitment and campaign actions accurately distinguish credit fees from sandbox AP',()=>{
 const s={...setup(1000,3),sandboxRules:{unlimitedActions:true}};
 const d=desk(s,catalog),m=d.moves.find(x=>x.id==='hire0')!;
 assert.equal(actionCostLabel(s,m.ap,m.cost),'350 cr · 0 AP');
 const n=d.act(m.id)!.state;
 assert.equal(n.credits,650);assert.equal(n.actionsRemaining,3);
});
