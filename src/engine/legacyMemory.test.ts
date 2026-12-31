import assert from 'node:assert/strict';
import test from 'node:test';
import { createCharacter } from './engine';
import { buildCatalogForEra } from './testCatalog';
import { chooseSagaBequest, previewStoryBequests, answerInheritedStory } from './lifeSaga/inherit';
import * as inherit from './lifeSaga/inherit';
import { book, readStorySaga } from './lifeSaga/state';
import { continueAsChild } from './dynasty/succession';
import type { CharacterState, ChronicleEntry } from './types';
import type { InheritedStory } from './lifeSaga/model';

const catalog=buildCatalogForEra('clone_wars');
function fixture():CharacterState {
  const base=createCharacter(catalog,{name:'Memory parent',eraId:'clone_wars',speciesId:'human',factionId:'galactic_republic',startingAge:51},()=>.42);
  const entries:ChronicleEntry[]=Array.from({length:4},(_,i)=>({id:'actual-moment-'+i,year:base.currentYear-20+i,age:31+i,type:'milestone',title:'Recorded decision '+i,body:'A factual outcome '+i}));
  const invalid={...entries[0],id:'future',year:base.currentYear+1};
  return {...base, age:51, pendingEventId:null,pendingTransitionId:null,pendingPromotionOffer:null,pendingCareerMilestoneId:null,pendingProceduralEvent:null,pendingTurningPoint:null,
    relationships:[{id:'memory-heir',name:'Heir',role:'Child',age:20,alive:true,affinity:80,species:'Human',speciesId:'human',isChild:true}],
    milestoneArchive:{owner:base.id,entries:[...entries,entries[0],invalid]},
    // The old moments were already trimmed from the ordinary feed.
    chronicle:Array.from({length:120},(_,i)=>({id:'ambient-'+i,year:base.currentYear,age:51,type:'life',title:'Ordinary day '+i,body:'Routine'})),
  };
}
function candidates(s:CharacterState) {
  const fn=(inherit as unknown as {legacyMemoryCandidates?:(state:CharacterState)=>{key:string;record:InheritedStory}[]}).legacyMemoryCandidates;
  assert.ok(fn,'sourced memory API missing');
  return fn(s);
}

test('memory candidates preserve true age/year/fact and reject duplicate, future, and wrong-owner records',()=>{
  const s=fixture(),records=candidates(s);
  assert.equal(records.length,4);
  assert.equal(new Set(records.map(r=>r.key)).size,4);
  assert.ok(records.every(r=>r.record.title.startsWith('Recorded decision ')));
  assert.ok(records.every(r=>r.record.fact.startsWith('A factual outcome ')));
  assert.deepEqual(records.map(r=>r.record.originAge),[34,33,32,31]);
  assert.deepEqual(records.map(r=>r.record.originYear),[s.currentYear-17,s.currentYear-18,s.currentYear-19,s.currentYear-20]);
  assert.deepEqual(candidates({...s,milestoneArchive:undefined}),[]);
  assert.deepEqual(candidates({...s,milestoneArchive:{...s.milestoneArchive!,owner:'different-life'}}),[]);
});

test('at most three selected recorded memories survive succession/save reading and independent decisions never award money, stats or career authority',()=>{
  const s=fixture();
  const records=candidates(s);
  const selected=records.reduce((state,entry)=>chooseSagaBequest(state,entry.key),s);
  assert.equal(book(selected).bequests?.length,3);
  const preview=previewStoryBequests(selected);
  assert.equal(preview.length,3);
  assert.ok(preview.every(r=>String(r.source)==='memory'));
  const result=continueAsChild(selected,'memory-heir',catalog,()=>.42);
  assert.ok(result.success,result.message);
  const heir=result.state;
  const archive=readStorySaga(JSON.parse(JSON.stringify(heir.storySaga)),heir.id,heir.currentYear);
  assert.deepEqual(archive?.inheritance.map(r=>[r.id,r.originYear,r.originAge,r.fact]),preview.map(r=>[r.id,r.originYear,r.originAge,r.fact]));
  assert.deepEqual(readStorySaga(archive,'other-life',heir.currentYear),undefined);
  const memory=preview[0];
  for(const choice of ['reach','stand','leave'] as const){
    const resolved=answerInheritedStory(heir,memory.id,choice);
    assert.equal(book(resolved).inheritance.find(r=>r.id===memory.id)?.resolved,choice);
    assert.equal(resolved.credits,heir.credits);
    assert.equal(resolved.currentJobId,heir.currentJobId);
    assert.deepEqual(resolved.stats,heir.stats);
    assert.deepEqual(resolved.relationships,heir.relationships);
    assert.equal(book(resolved).legacyReference,book(heir).legacyReference);
    assert.equal(answerInheritedStory(resolved,memory.id,choice),resolved);
  }
  assert.equal(book(heir).inheritance.find(r=>r.id===memory.id)?.resolved,undefined);
  const child={...heir,age:5};
  assert.equal(answerInheritedStory(child,memory.id,'reach'),child);
});
