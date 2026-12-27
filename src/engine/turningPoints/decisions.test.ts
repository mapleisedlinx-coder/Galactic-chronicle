import assert from 'node:assert/strict';
import test from 'node:test';
import { forkLife, recordAnswer } from '../butterfly';
import { answerDispatch } from '../commandAndKin';
import { continueAsChild } from '../dynastySuccession';
import { applyForJob, createCharacter, interactWithRelationship, migrateCharacterState } from '../engine';
import { createHeirFromDynastyVault } from '../galacticExpansion';
import { buyOrLeaseProperty, sellOrTerminateProperty } from '../realEstateHousehold';
import { buildCatalogForEra } from '../testCatalog';
import type { CharacterState as Life } from '../types';
import { resolveWorkplaceArcChoice, startWorkplaceArc } from '../workplaceStories';
import { yearAgenda } from '../yearAgenda';
import { takeSmallAction } from '../yearChoices';
import { answerTurningPoint, turningPointStories } from './decisions';
import { beginThread, book, chooseBequest, dueAt, familyStory, hasClubReference, paths, type Source } from './record';

const c = buildCatalogForEra('age_of_rebellion');
const job = c.jobs.find(j => j.faction === 'rebel_alliance' && j.rankTier === 1 && j.promotionPath?.nextJobId)!;
function life(age = 22): Life {
  const s = createCharacter(c,{ name:'Ari Vale', speciesId:'human', eraId:'age_of_rebellion',
    startingAge:age, factionId:'rebel_alliance', homeworld:'Coruscant' },()=>.55);
  return { ...s, age, actionsRemaining: 0, credits: 0,
    stats:{ ...s.stats, intellect:65, combat:65, charisma:68, health:90, morale:80 },
    relationships:[{ id:'peer', name:'Fen', age, role:'Friend', alive:true, affinity:65, species:'Human' }] };
}
const reload = (s: Life) => migrateCharacterState(JSON.parse(JSON.stringify(s)))!;
const at = (s: Life,age: number): Life => ({...s,age,currentYear:s.currentYear+age-s.age});
const ready = (s: Life) => turningPointStories(s,c);

test('all ten stories have two one-time decisions, late replies and independent branches',()=>{
  assert.equal(Object.keys(paths).length,10);
  for (const source of Object.keys(paths) as Source[]) {
    const start = beginThread(life(),source,'A real choice',{ subject:'Fen',ref:'peer' });
    assert.equal(beginThread(start,source,'Replace it'),start);
    const age = dueAt(book(start).stories[0])!;
    assert.deepEqual(ready(at(start,age-1)),[]);
    const later = reload(at(start,age+2));
    const snapshot = structuredClone(later);
    const prompt = ready(later)[0];
    assert.ok(prompt.cause?.includes('A real choice'));
    for (const option of prompt.choices) {
      const next = reload(option.run());
      assert.equal(next.actionsRemaining,0);
      assert.equal(answerTurningPoint(next,c,prompt.id,'share'),next);
      assert.equal(ready(at(next,next.age+paths[source].later-1)).length,0);
      const final = ready(reload(at(next,next.age+paths[source].later)))[0];
      assert.match(final.cause!,new RegExp(option.label));
      for (const reply of final.choices) {
        const end = reload(reply.run());
        assert.deepEqual(ready(end),[]);
        assert.equal(book(end).stories[0].last?.label,reply.label);
        assert.equal(end.actionsRemaining,0);
        assert.equal(answerTurningPoint(end,c,final.id,'keep'),end);
      }
    }
    assert.deepEqual(later,snapshot);
  }
});

test('teaching the strategy club opens a real one-use job reference only after adulthood',()=>{
  const child = takeSmallAction(life(8),'club').state;
  const first = ready(at(child,10))[0];
  const shared = first.choices[0].run();
  const solo = first.choices[1].run();
  assert.deepEqual(ready(at(shared,17)),[]);
  assert.match(ready(at(solo,18))[0].text,/tournament/);
  const adult = reload(ready(at(shared,18))[0].choices[0].run());
  assert.ok(hasClubReference(book(adult)));
  assert.ok(hasClubReference(book(applyForJob(adult,'missing',c).state)));
  const hired = applyForJob(at(adult,22),job.id,c);
  assert.ok(hired.success,hired.message);
  assert.equal(hired.state.promotionMerit,(adult.promotionMerit ?? 0)+12);
  assert.equal(book(reload(hired.state)).hired?.job,job.title);
  assert.ok(!hasClubReference(book(reload(hired.state))));
  assert.equal(book(takeSmallAction(life(),'club').state).stories.length,0);
});

test('a paid gift, a handmade gift and an argument survive without contacting the unavailable',()=>{
  const s = life();
  assert.equal(interactWithRelationship(s,'peer','gift').state,s);
  const paid = interactWithRelationship({...s,actionsRemaining:1,credits:350},'peer','gift').state;
  const free = takeSmallAction(s,'keepsake','peer').state;
  const fight = interactWithRelationship(s,'peer','argue').state;
  for (const v of [paid,free,fight]) {
    const due = reload(at(v,23));
    const alive = ready(due)[0].choices[0].run();
    assert.ok(alive.relationships[0].affinity > due.relationships[0].affinity);
    for (const changed of [{ alive:false },{ detained:true },{ sharedLife:{ owner:s.id, estranged:true, moments:[], mail:{} } }]) {
      const gone = { ...due, relationships:[{ ...due.relationships[0], ...changed }] };
      const action = ready(gone)[0].choices[0];
      assert.doesNotMatch(action.detail,/affinity/);
      assert.deepEqual(action.run().relationships,gone.relationships);
    }
  }
});

test('a failed purchase starts nothing, moving out changes both the invitation and the payout',()=>{
  const s = life();
  const buy = (v: Life) => buyOrLeaseProperty(v,'sector_sky_apartment','owned');
  assert.equal(buy(s).state,s);
  const home = buy({...s,credits:100000,actionsRemaining:3}).state;
  const sold = sellOrTerminateProperty(home,book(home).stories[0].ref!).state;
  for (const v of [home,sold]) {
    const prompt = ready(reload(at(v,23)))[0];
    assert.match(prompt.text,v===home?/landing/:/new occupants/);
    const first = prompt.choices[0].run();
    const result = ready(at(first,28))[0].choices[1].run();
    assert.equal(result.credits-first.credits,v===home ? 1200 : 450);
  }
});

test('work and diplomacy use the actual signed choice and faction',()=>{
  const s = { ...life(), actionsRemaining:4, credits:10000 };
  const hired = applyForJob(s,job.id,c).state;
  const start = startWorkplaceArc(hired,c).state;
  const result = resolveWorkplaceArcChoice(start,c,'collaborate');
  assert.ok(result.success);
  assert.ok(ready(at(result.state,25))[0].cause?.includes(job.title));
  const dispatched = answerDispatch(s,c,'rebel_alliance','favor');
  const now = at({...dispatched,factionId:'galactic_empire'},24);
  const next = ready(now)[0].choices[0].run();
  assert.equal(next.factionRep.rebel_alliance,now.factionRep.rebel_alliance+7);
  assert.equal(next.factionRep.galactic_empire,now.factionRep.galactic_empire);
});

test('both routes to succession inherit just the selected ending, never a parent’s pending decisions',()=>{
  let s = life(20);
  for (const kind of ['gift','argument'] as const) {
    s = beginThread(s,kind,'An old memory',{ ref:'peer',subject:'Fen' });
    s = ready(at(s,s.age+1))[0].choices[0].run();
    s = ready(at(s,s.age+paths[kind].later))[0].choices[1].run();
  }
  assert.equal(familyStory(book(s))?.source,'argument');
  const parent = reload(chooseBequest(beginThread(at(s,50),'club','unfinished'),'gift'));
  const child = { ...parent.relationships[0], id:'kid', role:'Child', isChild:true, name:'Val', age:10 };
  const result = continueAsChild({...parent,relationships:[child]},'kid',c,()=>.5);
  assert.ok(result.success,result.message);
  assert.deepEqual(ready(result.state),[]);
  for (const heir of [at(result.state,12),createHeirFromDynastyVault(parent,c,'Mika')]) {
    const next = reload(heir);
    assert.deepEqual(book(next).stories,[]);
    assert.equal(book(next).inherited?.source,'gift');
    assert.equal(ready(next)[0].id,'turn-heir');
    const paid = reload(ready(next)[0].choices[1].run());
    assert.equal(paid.credits-next.credits,1200);
    assert.equal(answerTurningPoint(paid,c,'turn-heir','keep'),paid);
    assert.equal(book(paid).inherited?.answer?.route,'keep');
  }
});

test('forking a reply records a different answer without changing the original life',()=>{
  const s = at(takeSmallAction(life(),'keepsake','peer').state,23);
  const story = yearAgenda(s,c).find(m=>m.story?.cause)!.story!;
  const original = story.choices[0].run();
  const branch = forkLife(original,'slot_1',{ before:s,
    point:{ ...story.choices[0].decision!,year:s.currentYear,age:s.age } },'Other answer',{history:'adaptive'},'other')!;
  const alternative = ready(branch)[0].choices[1];
  const changed = reload(recordAnswer(alternative.run(),alternative.decision!));
  assert.equal(changed.timeline?.answer,alternative.label);
  assert.equal(book(changed).stories[0].first?.route,'keep');
  assert.equal(book(original).stories[0].first?.route,'share');
});

test('critical choices, challenge mode, death, cross-life and malformed records cannot pay out',()=>{
  const s = at(takeSmallAction(life(),'keepsake','peer').state,23);
  for (const partial of [{prison:{} as Life['prison']},{pendingEventId:'e'},{pendingTransitionId:'t'},
    {alive:false},{ sandboxRules:{ challenge:0 } },{id:'new-owner'}]) {
    const locked = { ...s,...partial };
    assert.deepEqual(ready(locked),[]);
    assert.equal(answerTurningPoint(locked,c,'turn-gift-first','share'),locked);
  }
  const invalid = JSON.parse(JSON.stringify(s));
  invalid.turningPoints.stories[0].last = { route:'keep',age:21 };
  invalid.turningPoints.stories.push(book(s).stories[0],{source:'__proto__'},null);
  assert.deepEqual(ready(reload(invalid)),[]);
});
