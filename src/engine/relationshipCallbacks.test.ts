import test from 'node:test';
import assert from 'node:assert/strict';
import { buildCatalogForEra } from './testCatalog';
import { createCharacter,migrateCharacterState } from './engine';
import { bondFor,recordPersonInteraction,readPersonalBond } from './people/personality';
import { conversationOptions,pendingRelationshipCallback,peopleStories,talkToPerson } from './people/stories';
import type { CharacterState as Life,RelationshipRecord as Person } from './types';
import { captureMilestoneArchive } from './chronicle/milestoneArchive';
const c=buildCatalogForEra('clone_wars');
function fixture(age:number):Life {
 const base=createCharacter(c,{name:'Ren',eraId:'clone_wars',startingAge:age,homeworld:'coruscant'},()=>.5);
 const r:Person={id:'friend',name:'Mira Vale',age,role:'Friend',affinity:72,alive:true,species:'Human',speciesId:'human',currentPlanetId:'coruscant'};
 return {...base,age,actionsRemaining:5,credits:4000,pendingEventId:null,pendingTransitionId:null,pendingCareerMilestoneId:null,pendingPromotionOffer:null,relationships:[r]};
}
function later(s:Life,n:number):Life{return {...s,currentYear:s.currentYear+n,age:s.age+n,actionsRemaining:5,relationships:s.relationships.map(r=>({...r,age:(r.age??s.age)+n}))};}
function anchor(s:Life,action:string,text:string):Life{return {...s,relationships:[recordPersonInteraction(s,s.relationships[0],action,text)]};}
const story=(s:Life)=>peopleStories(s,c).find(t=>t.id==='people-talk-friend');
test('a real school decision returns years later, not immediately, and an age-appropriate response survives reload',()=>{
 const source='Mira Vale and you built a star-chart at school.';
 const start=anchor(fixture(9),'school_project',source),early=later(start,1),due=later(start,2);
 assert.equal(pendingRelationshipCallback(start,start.relationships[0]),undefined);
 assert.equal(pendingRelationshipCallback(early,early.relationships[0]),undefined);
 const a=pendingRelationshipCallback(due,due.relationships[0])!;
 assert.equal(a.text,source);assert.equal(a.age,9);assert.match(story(due)!.text,/Mira Vale/);assert.ok(story(due)!.text.includes(source));assert.match(story(due)!.text,/2 years ago/);
 const option=story(due)!.choices.find(o=>o.id==='encourage')!;
 assert.equal(option.lock,undefined);assert.match(option.detail??'',/Free/);
 const n=option.run(),b=bondFor(n,n.relationships[0]);
 assert.equal(n.actionsRemaining,due.actionsRemaining);assert.equal(n.credits,due.credits);assert.ok(b.goalSupport>bondFor(due,due.relationships[0]).goalSupport);
 assert.deepEqual(b.anchors,bondFor(due,due.relationships[0]).anchors,'reflection does not manufacture a new origin');
 assert.deepEqual(b.callbackReceipts,[{anchorId:a.id,year:due.currentYear,choice:'encourage'}]);
 assert.equal(talkToPerson(n,'friend',n.currentYear,'encourage',a.id),n);
 const loaded=migrateCharacterState(JSON.parse(JSON.stringify(n)));
 assert.ok(loaded);
 assert.deepEqual(bondFor(loaded,loaded.relationships[0]).callbackReceipts,b.callbackReceipts);
 const next=later(loaded,1);assert.equal(pendingRelationshipCallback(next,next.relationships[0]),undefined,'same anchor cannot return after reload');
 assert.equal(talkToPerson(next,'friend',next.currentYear,'encourage',a.id),next);
});
test('an unresolved conflict gives context-specific repair, free listening or distance and validates every gate',()=>{
 const s=later(anchor(fixture(25),'argue','Mira Vale and you disagreed about leaving the depot.'),3),r=s.relationships[0],b=bondFor(s,r),a=pendingRelationshipCallback(s,r)!;
 assert.ok(a);assert.match(story(s)!.text,/leaving the depot/);
 assert.deepEqual(story(s)!.choices.map(x=>x.id),['listen','repair','boundary']);
 const repair=conversationOptions(s,r).find(o=>o.id==='repair')!;assert.equal(repair.ap,1);assert.equal(repair.lock,undefined);
 const n=talkToPerson(s,r.id,s.currentYear,'repair',a.id),after=bondFor(n,n.relationships[0]);
 assert.equal(n.actionsRemaining,s.actionsRemaining-1);assert.equal(n.credits,s.credits);assert.ok(after.grievance<b.grievance);assert.ok(after.trust>b.trust);
 assert.ok(n.chronicle[0].body.includes(a.text));assert.ok(captureMilestoneArchive(n).milestoneArchive?.entries.some(entry=>entry.id===n.chronicle[0].id));assert.deepEqual(after.anchors,b.anchors);assert.equal(after.callbackReceipts?.length,1);
 for(const invalid of [{...s,actionsRemaining:0},{...s,pendingEventId:'other'},{...s,alive:false},{...s,age:5},{...s,relationships:[{...r,alive:false}]},{...s,relationships:[{...r,detained:true}]},{...s,relationships:[{...r,affinity:10}]}]){
  assert.equal(talkToPerson(invalid,r.id,invalid.currentYear,'repair',a.id),invalid);
 }
 assert.equal(talkToPerson(s,r.id,s.currentYear-1,'repair',a.id),s);assert.equal(talkToPerson(s,r.id,s.currentYear,'repair','wrong'),s);
 const next=later(n,1);assert.equal(pendingRelationshipCallback(next,next.relationships[0]),undefined);
 const malformed=readPersonalBond({...after,callbackReceipts:[{anchorId:a.id,year:s.currentYear+100,choice:'repair'}]},s.id,s.currentYear);
 assert.deepEqual(malformed?.callbackReceipts,[]);
});
