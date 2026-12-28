import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { practiceHobby } from './dailyLife';
import { ageUpYear, importGameStateFromJson, interactWithRelationship, migrateCharacterState } from './engine';
import { freeTime } from './lifeFlow';
import { lifeStories } from './lifeStories';
import { treatWoundsMedbay } from './simulation/medicalCare';
import { buildCatalogForEra } from './testCatalog';
import type { CharacterState } from './types';
import { stepKey, yearAgenda, summarizeYearAgenda, yearSessionKey } from './yearAgenda';
import { conversations, hasEverydayChoice, relationshipOffer, smallOption, takeSmallAction } from './yearChoices';

const catalog = buildCatalogForEra('age_of_rebellion');
const fixture = importGameStateFromJson(readFileSync('scripts/fixtures/fleet.json','utf8')).state!;
const reload = (s: CharacterState) => migrateCharacterState(JSON.parse(JSON.stringify(s)))!;
function setup(): CharacterState {
  return {
    ...structuredClone(fixture), age: 17, actionsRemaining: 0, credits: 0,
    stats: { ...fixture.stats, health: 45 },
    relationships: ['Ari','Vale'].map(name => ({
      id: name, name, species: 'Human', age: 17, role: 'Friend', affinity: 50, alive: true,
    })),
  };
}

test('each kind of conversation is free once per contact until the next birthday', () => {
  let s = setup();
  for (const person of s.relationships) {
    for (const { id } of conversations) {
      const result = interactWithRelationship(s,person.id,id);
      assert.ok(result.success);
      assert.equal(result.state.actionsRemaining,0);
      assert.equal(result.state.chronicle[0].age,17);
      s = reload(result.state);
      const again = interactWithRelationship(s,person.id,id);
      assert.equal(again.success,false);
      assert.equal(again.state,s);
    }
  }
  const next = reload(ageUpYear(s,catalog,() => 0.5));
  assert.equal(next.age,18);
  for (const {id} of conversations) {
    assert.equal(next.annualApLedger?.actionUsage['conversation:' + id + ':Ari'], undefined);
  }
  assert.equal(interactWithRelationship(s,'Ari','ask_loan').success,false);
  assert.equal(interactWithRelationship({...s,credits:350},'Ari','gift').success,false);
});

test('ten age-17 hobby cases have a free school activity, including zero AP and zero credits', () => {
  for (const credits of [0,300,1000,5000,50000]) {
    for (const actionsRemaining of [0,3]) {
      const s = { ...setup(), actionsRemaining, credits };
      assert.equal(practiceHobby(s,'sabacc_nights',catalog).success,false);
      const club = takeSmallAction(s,'club');
      assert.ok(club.success);
      assert.equal(club.state.chronicle[0].title,'School strategy club');
      assert.equal(club.state.relationships[0].affinity,53);
      assert.equal(club.state.actionsRemaining,actionsRemaining);
      assert.equal(club.state.credits,credits);
      assert.equal(takeSmallAction(reload(club.state),'club').success,false);
    }
  }
});

test('rest restores limited health, a paid patch still treats the injury, and annual allowances are shared', () => {
  const s = setup();
  assert.ok(s.activeInjury);
  assert.equal(treatWoundsMedbay(s,catalog).success,false);
  const rest = takeSmallAction(s,'rest');
  assert.ok(rest.success);
  assert.equal(rest.state.stats.health,53);
  assert.equal(rest.state.activeInjury,s.activeInjury);
  assert.equal(rest.state.actionsRemaining,0);
  assert.equal(rest.state.credits,0);
  const gift = takeSmallAction(reload(rest.state),'keepsake','Vale');
  assert.ok(gift.success);
  const restored = reload(gift.state);
  assert.equal(takeSmallAction(restored,'rest').success,false);
  assert.equal(takeSmallAction(restored,'keepsake','Ari').success,false);
  const care = treatWoundsMedbay({...restored,credits:250,actionsRemaining:1},catalog);
  assert.ok(care.success);
  assert.equal(care.state.activeInjury,null);
  assert.equal(care.state.credits,0);
  assert.equal(care.state.actionsRemaining,0);
  const full = takeSmallAction({...s,stats:{...s.stats,health:99}},'rest').state;
  assert.equal(full.stats.health,100);
  assert.equal(takeSmallAction({...s,stats:full.stats},'rest').success,false);
});

test('the AP shortcut disappears once every free option is exhausted', () => {
  const s = setup();
  s.relationships = [];
  assert.ok(hasEverydayChoice(s));
  const done = takeSmallAction(takeSmallAction(s,'club').state,'rest').state;
  assert.equal(hasEverydayChoice(done),false);
  assert.ok(hasEverydayChoice({...done,relationships:setup().relationships}));
});

test('invalid contacts and pending decisions spend nothing and challenges keep AP costs', () => {
  const s = setup();
  for (const blocked of [{ pendingEventId:'pending' },{ alive:false },{ sandboxRules:{challenge:1} }]) {
    const locked = { ...s,...blocked };
    assert.equal(takeSmallAction(locked,'club').state,locked);
    assert.equal(interactWithRelationship(locked,'Ari','argue').state,locked);
    assert.deepEqual(yearAgenda(locked,catalog),[]);
  }
  s.relationships[0].detained = true;
  assert.equal(takeSmallAction(s,'keepsake','Ari').state,s);
  assert.equal(takeSmallAction(s,'keepsake','unknown').state,s);
  assert.ok(smallOption({...s,age:5},'club').lock);
  const challenge = { ...s, sandboxRules:{challenge:0}, actionsRemaining:1 };
  assert.equal(relationshipOffer(challenge,s.relationships[1],'compliment').cost,1);
  assert.equal(interactWithRelationship(challenge,'Vale','compliment').state.actionsRemaining,0);
});

test('manual play keeps all stories and letters without spending, with expiring orders first', () => {
  const s = setup();
  s.age = 26;
  s.credits = 500;
  s.actionsRemaining = 3;
  s.lifeLine = { manual:true };
  s.dock = { port:{ started:-1,year:2,cash:800,traffic:15,jobs:15,corporate:false } };
  const due = { ...interactWithRelationship(s,'Ari','gift').state,age:27 };
  const before = structuredClone(due);
  const agenda = yearAgenda(due,catalog);
  assert.equal(agenda[0].id,'story/port');
  assert.ok(agenda.findIndex(v => v.id === 'personal') > 0);
  const stories = agenda.flatMap(m => m.story ? [m.story] : []);
  assert.ok(stories.length > 3);
  assert.deepEqual(stories.map(v => v.id),lifeStories(due,catalog,true).map(v => v.id));
  const filtered = yearAgenda(due,catalog,[stepKey(stories[0])]);
  assert.ok(!filtered.some(v => v.id === 'story/port'));
  assert.equal(filtered[0].id,'personal');
  assert.equal(stories[1].id,'turn-gift-first');
  assert.equal(filtered.filter(m => m.story?.id === 'turn-gift-first').length,1);
  assert.ok(!yearAgenda(due,catalog,[stepKey(stories[1])]).some(m => m.story?.id === 'turn-gift-first'));
  assert.equal(freeTime(due,catalog),undefined);
  assert.deepEqual(due,before);
});

test('the annual session and agenda summary stay scoped to one character and year',()=>{
 const s={id:'a',age:21,currentYear:42};
 assert.notEqual(yearSessionKey(s),yearSessionKey({...s,age:22,currentYear:43}));
 assert.notEqual(yearSessionKey(s),yearSessionKey({...s,id:'heir'}));
 assert.deepEqual(summarizeYearAgenda([{id:'personal',title:'Letter',label:'Mail'}]),{total:1,due:0,available:1,mail:1});
 assert.deepEqual(summarizeYearAgenda([]),{total:0,due:0,available:0,mail:0});
});
