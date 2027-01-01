import { interactWithRelationship } from './simulation/relationships';
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildCatalogForEra } from './testCatalog';
import { createCharacter,migrateCharacterState,courtCompanion,checkEventChoiceAvailable } from './engine';
import { activeInterwoven,resolveInterwoven,tickInterwoven,setAutonomyPolicy,interwovenRecords } from './people/interwoven';
import { autonomyPolicy,relationshipThemes,INTERWOVEN_LIMIT } from './people/interwovenModel';
import { identityFor,bondFor,recordPersonInteraction,confidenceText } from './people/personality';
import { peopleStories } from './people/stories';
import { tickSocialGalaxy,inheritSocialGalaxy,activeCircleNotices,resolveCircleNotice } from './people/network';
import { forkLife,present } from './butterfly';
import { buildCharacterDramaScene,resolveCharacterDramaScene,getDramaBeat2 } from './characterDrama';
import { recordNpcMemory } from './npcMemory';
import type { CharacterState as Life,RelationshipRecord as Person } from './types';

const c=buildCatalogForEra('clone_wars');
const base=()=>({...createCharacter(c,{name:'Social QA',startingAge:30,eraId:'clone_wars',speciesId:'human',homeworld:'Coruscant'},()=>.52),id:'interwoven-qa',age:30,currentPlanetId:'coruscant',homeworld:'Coruscant',credits:-741,relationships:[],actionsRemaining:4,maxActionsPerYear:4,prison:null,pendingEventId:null,pendingTransitionId:null,pendingTurningPoint:null,pendingCareerMilestoneId:null,pendingPromotionOffer:null,activeSieges:[],interwoven:undefined} as Life);
function person(s:Life,id='friend',role='Friend',world='coruscant'):Person {
 const r:Person={id,name:'Same Name',role,age:31,alive:true,species:'Human',speciesId:'human',affinity:62,currentPlanetId:world,occupation:'Dock clerk'};
 return {...r,personalBond:{...bondFor(s,r),trust:65,grievance:0},personality:{...identityFor(r),goal:'stability'},autonomousLife:{contactId:id,track:'trade',careerStep:1,yearsInRole:1,income:1200,lastIncome:1200,savings:3000,factionId:s.factionId,controller:s.factionId,loyalty:60,lastYear:s.currentYear,children:0,history:[]}};
}
const advance=(s:Life)=>({...s,age:s.age+1,currentYear:s.currentYear+1,actionsRemaining:4,annualApLedger:undefined,relationships:s.relationships.map(r=>({...r,age:(r.age??0)+1}))});
const step=(s:Life)=>tickInterwoven(s,advance(s),c);
function fixture(kind:typeof relationshipThemes[number],i:number){
 const s=base();let r=person(s,'fixture-'+i);
 const news=(kind:'move'|'career'|'retirement',text:string)=>({...r,autonomousLife:{...r.autonomousLife!,history:[{year:s.currentYear,kind,text}]}});
 switch(kind){
  case 'relocation-advice':r={...news('move','Same Name relocated to Naboo.'),currentPlanetId:'naboo'};break;
  case 'breakup-boundaries':r={...r,role:'Former Partner'};break;
  case 'saying-no':break;
  case 'creative-project':r={...r,autonomousLife:{...r.autonomousLife!,track:'creative'}};break;
  case 'long-distance':r={...r,currentPlanetId:'naboo'};break;
  case 'mentor-graduation':r={...news('career','Same Name completed a workshop training and now works as a technician.'),role:'Mentor'};break;
  case 'caregiver-support':r={...r,autonomousLife:{...r.autonomousLife!,children:2}};break;
  case 'reconciliation':r={...r,personalBond:{...bondFor(s,r),grievance:35,trust:37}};break;
  case 'retirement-friendship':r={...r,age:68,autonomousLife:{...r.autonomousLife!,careerStep:-1}};break;
  case 'amicable-ending':r={...r,affinity:34};break;
 }
 return {...s,relationships:[r]};
}
function findTheme(kind:typeof relationshipThemes[number]){
 for(let i=0;i<180;i++){
  const s=step(fixture(kind,i)),a=activeInterwoven(s,c);if(a?.record.theme===kind)return s;
 }
 throw Error('Unreachable template '+kind);
}

test('all ten source-conditioned templates resolve canonical choices and return delayed actual callbacks without rewards or status changes',()=>{
 for(const kind of relationshipThemes){
  const s=findTheme(kind),a=activeInterwoven(s,c)!;assert.ok(a);
  assert.equal(a.record.theme,kind);
  assert.equal(a.record.mode,a.person.currentPlanetId===s.currentPlanetId?'in person':'correspondence');
  assert.equal(peopleStories(s,c).filter(x=>x.id.startsWith('people-interwoven/')).length,1);
  assert.equal(peopleStories(s,c).filter(x=>x.id.startsWith('people-talk-')).length,0);
  const before=JSON.stringify(s),ap=a.choices[0].ap;
  const n=resolveInterwoven(s,c,a.record.id,'accept');
  assert.notEqual(n,s);assert.equal(n.credits,-741);assert.equal(n.actionsRemaining,4-ap);
  assert.equal(n.relationships[0].role,s.relationships[0].role);assert.equal(n.relationships[0].currentPlanetId,s.relationships[0].currentPlanetId);
  assert.equal(n.relationships[0].occupation,s.relationships[0].occupation);assert.deepEqual(n.relationships[0].autonomousLife,s.relationships[0].autonomousLife);
  assert.equal(JSON.stringify(s),before);assert.equal(resolveInterwoven(n,c,a.record.id,'accept'),n);
  const first=step(n);assert.equal(interwovenRecords(first).find(r=>r.id===a.record.id)?.status,'accepted');
  const second=step(first),record=interwovenRecords(second).find(r=>r.id===a.record.id)!;
  assert.equal(record.status,'completed');assert.equal(record.closureYear,s.currentYear+2);assert.match(record.callback!,/decision/);
  assert.equal(second.chronicle.filter(e=>e.id.startsWith('interwoven-return/')).length,1);
  assert.equal(resolveInterwoven(second,c,a.record.id,'accept'),second);
  const d=resolveInterwoven(s,c,a.record.id,'decline');assert.equal(d.actionsRemaining,4);assert.equal(d.relationships[0],s.relationships[0]);assert.equal(interwovenRecords(d)[0].status,'declined');
 }
});

test('actual actor, owner, source, route, age, AP, and once-only ticket fail closed',()=>{
 const s=findTheme('creative-project'),a=activeInterwoven(s,c)!;
 const r=s.relationships[0],badStates:Life[]=[
  {...s,id:'other-owner'},{...s,relationships:[]},{...s,relationships:[{...r,alive:false}]},{...s,relationships:[{...r,detained:true}]},
  {...s,relationships:[{...r,age:3}]},{...s,relationships:[{...r,currentPlanetId:'naboo'}]},{...s,relationships:[{...r,role:'Coworker'}]},
  {...s,relationships:[r,{...r,id:'duplicate-key'}]},{...s,relationships:[r,{...r,personality:{...identityFor(r),key:'otherkey'}}]},
  {...s,currentPlanetId:'naboo'},{...s,age:4},{...s,actionsRemaining:0},{...s,pendingEventId:'blocked'},
  {...s,relationships:[{...r,sharedLife:{owner:s.id,moments:[],mail:{},estranged:true}}]},
  {...s,currentYear:s.currentYear+1}
 ];
 for(const bad of badStates)assert.equal(resolveInterwoven(bad,c,a.record.id,'accept'),bad);
 assert.equal(resolveInterwoven(s,c,'forged','accept'),s);
 assert.equal(resolveInterwoven(s,c,a.record.id,'invalid' as never),s);
 const forged={...s,interwoven:{...s.interwoven!,records:[{...a.record,fact:'a manufactured reward'}]}};
 assert.equal(activeInterwoven(forged,c),undefined);
 const sameName={...s,relationships:[r,person(s,'another','Friend','naboo')]};
 const next=resolveInterwoven(sameName,c,a.record.id,'accept');assert.equal(next.relationships[1],sameName.relationships[1]);
 const restored=migrateCharacterState(JSON.parse(JSON.stringify(next)))!;
 assert.equal(interwovenRecords(restored)[0].status,'accepted');
 assert.equal(interwovenRecords(restored,restored.relationships[1]).length,0);
 assert.equal(resolveInterwoven(restored,c,a.record.id,'accept'),restored);
 const branch=forkLife(s,'slot_1',present(s),'Quiet alternative',{history:'adaptive'},'qa-fork')!;
 const offer=activeInterwoven(branch,c)!;assert.ok(offer);assert.notEqual(offer.record.id,a.record.id);
 assert.equal(resolveInterwoven(branch,c,a.record.id,'accept'),branch);
 const branchNext=resolveInterwoven(branch,c,offer.record.id,'listen');assert.equal(interwovenRecords(branchNext)[0].choice,'listen');
 assert.equal(interwovenRecords(s)[0].status,'offered');assert.equal(interwovenRecords({...s,id:'heir'}).length,0);
 assert.equal(interwovenRecords(migrateCharacterState(JSON.parse(JSON.stringify(branchNext)))!)[0].route,'qa-fork');
});

test('minimal autonomy dismisses optional offer, does not rewrite relationships, and pending accepted history closes without fictional contact',()=>{
 const s=findTheme('long-distance'),a=activeInterwoven(s,c)!;
 const quiet=setAutonomyPolicy(s,'minimal');assert.equal(autonomyPolicy(quiet),'minimal');assert.deepEqual(quiet.relationships,s.relationships);
 assert.equal(activeInterwoven(quiet,c),undefined);assert.equal(interwovenRecords(quiet)[0].status,'ignored');
 assert.equal(activeInterwoven(step(quiet),c),undefined);
 const accepted=resolveInterwoven(s,c,a.record.id,'accept'),minimal=setAutonomyPolicy(accepted,'minimal');
 assert.equal(interwovenRecords(minimal)[0].status,'accepted');
 const dead={...minimal,relationships:minimal.relationships.map(r=>({...r,alive:false}))};
 const closed=step(step(dead));assert.equal(interwovenRecords(closed)[0].status,'expired');assert.match(interwovenRecords(closed)[0].callback!,/No later conversation/);
 assert.equal(closed.chronicle.filter(e=>e.id.startsWith('interwoven-return/')).length,0);
 const standard=setAutonomyPolicy(quiet,'standard');assert.equal(autonomyPolicy(standard),'standard');assert.equal(activeInterwoven(standard,c),undefined);
 let n=base();n={...n,relationships:[person(n,'a'),person(n,'b'),person(n,'c')]};
 for(let i=0;i<110;i++){n=step(n);const a=activeInterwoven(n,c);if(a)n=resolveInterwoven(n,c,a.record.id,i%2?'listen':'decline');assert.ok(interwovenRecords(n).length<=INTERWOVEN_LIMIT);}
});

test('same-name legacy memories remain uncertain; actual drama identity and owner/route are bound; inherited confidence resets',()=>{
 const s=base(),a=person(s,'same-a','Friend'),b=person(s,'same-b','Friend'),rel={...s,relationships:[a,b]};
 const free={npcName:'Same Name',role:'Friend',factionId:s.factionId,kind:'favor' as const,intensity:50,originAge:20,originYear:s.currentYear-10,summary:'Unrelated memory.'};
 const old=recordNpcMemory(rel,free),twice=recordNpcMemory(old,free);assert.equal(twice.npcMemoryLedger!.length,2);
 assert.doesNotMatch(buildCharacterDramaScene(old,c,a.id)!.rememberedHistory??'',/Unrelated memory/);
 const scene=buildCharacterDramaScene(rel,c,a.id)!,first=scene.beat1.choices[0].id,second=getDramaBeat2(scene,first).choices[0].id;
 const n=resolveCharacterDramaScene(rel,scene,first,second,c)!.nextState;
 const memory=n.npcMemoryLedger!.find(m=>m.contactId===a.id)!;assert.equal(memory.identityKey,identityFor(a).key);
 assert.equal(memory.owner,s.id);assert.doesNotMatch(buildCharacterDramaScene(n,c,b.id)!.rememberedHistory??'',new RegExp(memory.summary.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')));
 const branch=forkLife(rel,'slot_1',present(rel),'Elsewhere',{history:'adaptive'},'other')!;
 assert.equal(resolveCharacterDramaScene(branch,scene,first,second,c),null);
 const privatePerson=recordPersonInteraction(s,{...a,personalBond:{...bondFor(s,a),trust:87}},'listen','A conversation.');
 assert.ok(confidenceText(s,privatePerson));
 const copied={...b,personalBond:privatePerson.personalBond};assert.equal(confidenceText(s,copied),undefined);
 const heir={...s,id:'heir',relationships:[privatePerson]},inherited=inheritSocialGalaxy({...s,relationships:[privatePerson]},heir);
 assert.equal(confidenceText(inherited,inherited.relationships[0]),undefined);
 const dup={...rel,relationships:[a,{...b,personality:identityFor(a)}]},ticked=tickSocialGalaxy(dup,advance(dup),c);
 assert.deepEqual(ticked.relationships.map(r=>r.id),[a.id,b.id]);assert.equal(ticked.socialGalaxy?.edges.length,0);
});

test('new relationship invitation does not suppress actual earlier decision callback',()=>{
 const s=findTheme('creative-project'),p=s.relationships[0];
 const former={...s,currentYear:s.currentYear-2,age:s.age-2};
 const remembered=recordPersonInteraction(former,p,'encourage','A real decision to support their project.');
 const n={...s,relationships:[remembered]};
 const stories=peopleStories(n,c);
 assert.ok(stories.some(x=>x.id.startsWith('people-interwoven/')));
 assert.ok(stories.some(x=>x.id==='people-talk-'+p.id&&x.title.includes('A decision remembered')));
});

test('new pair notices are bound to actual actor IDs, source event and timeline route',()=>{
 let s=base();let notice;
 for(let i=0;i<40;i++){
  const p=person(s,'pair-a-'+i),q=person(s,'pair-b-'+i);
  s={...base(),relationships:[p,q]};
  s=tickSocialGalaxy(s,advance(s),c);notice=activeCircleNotices(s)[0];if(notice)break;
 }
 assert.ok(notice);const n=notice.notice;
 assert.equal(n.route,s.id);assert.equal(n.actorA,notice.a.id);assert.equal(n.actorB,notice.b.id);
 const invalid=[{...n,actorA:'wrong'},{...n,route:'wrong'},{...n,text:'forged news'}];
 for(const altered of invalid){const bad={...s,socialGalaxy:{...s.socialGalaxy!,notices:[altered]}};assert.equal(resolveCircleNotice(bad,n.id,'listen'),bad);}
 const branch=forkLife(s,'slot_1',present(s),'Branch',{history:'adaptive'},'pair-fork')!;
 const forkNotice=activeCircleNotices(branch)[0].notice;assert.notEqual(forkNotice.id,n.id);
 assert.equal(resolveCircleNotice(branch,n.id,'listen'),branch);assert.notEqual(resolveCircleNotice(branch,forkNotice.id,'listen'),branch);
});

test('lawful courtship and breakup lead to a respectful former-partner chapter without renewed romance',()=>{
 let found=false;
 for(let i=0;i<100;i++){
  const s=base(),r={...person(s,'romance-proof-'+i),affinity:85};const partnered=courtCompanion({...s,relationships:[r]},r.id);
  assert.ok(partnered.success);assert.equal(partnered.state.relationships[0].role,'Partner');
  const parted=interactWithRelationship(partnered.state,r.id,'breakup',()=>.9);assert.ok(parted.success);assert.equal(parted.state.relationships[0].role,'Former Partner');
  const n=step(parted.state),invite=activeInterwoven(n,c);if(invite?.record.theme!=='breakup-boundaries')continue;
  const after=resolveInterwoven(n,c,invite.record.id,'accept');assert.notEqual(after,n);
  assert.equal(after.relationships[0].role,'Former Partner');assert.equal(after.credits,n.credits);assert.equal(after.actionsRemaining,n.actionsRemaining);found=true;break;
 }
 assert.ok(found);
});

test('an accepted real relationship chapter defers during mandatory interruption, never claims a new player reply',()=>{
 const s=findTheme('long-distance'),a=activeInterwoven(s,c)!;const accepted=resolveInterwoven(s,c,a.record.id,'accept');const first=step(accepted);
 const next=advance(first),authored=c.events.find(ev=>ev.choices.some(o=>checkEventChoiceAvailable(next,o,c,ev).eligible));assert.ok(authored);
 const busy=tickInterwoven(first,{...next,pendingEventId:authored.id},c);
 assert.equal(interwovenRecords(busy).find(v=>v.id===a.record.id)?.status,'accepted');
 assert.equal(busy.chronicle.filter(e=>e.id.startsWith('interwoven-return/')).length,0);
 assert.ok(!interwovenRecords(busy).some(v=>v.year===busy.currentYear&&v.status==='offered'));
 const resumed=tickInterwoven(busy,{...advance(busy),pendingEventId:null},c),record=interwovenRecords(resumed).find(v=>v.id===a.record.id)!;
 assert.equal(record.status,'completed');assert.match(record.callback!,/not a new visit, reply or obligation/);assert.equal(resumed.credits,busy.credits);
 const busyThird=tickInterwoven(busy,advance(busy),c),closed=tickInterwoven(busyThird,advance(busyThird),c);
 assert.equal(interwovenRecords(closed).find(v=>v.id===a.record.id)?.status,'expired');assert.equal(closed.chronicle.filter(e=>e.id.startsWith('interwoven-return/')).length,0);
});
