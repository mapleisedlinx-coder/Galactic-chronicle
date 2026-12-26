import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BASE_CATALOG } from './catalog';
import { buildCatalogForEra } from './testCatalog';
import { createCharacter } from './engine';
import { ageUpYear } from './simulation/advanceYear';
import { migrateCharacterState } from './simulation/saveGame';
import { applyLivingPulsePostChoice, evaluateRomanticFamilyPulseEvent, runQuickSocialSpark } from './simulation/livingPulse';
import { announceTies, answerTie, canInvite, memory, tieContacts, tieStage } from './closeTies';
import { grantBonusActionPoints } from './actionPoints';
import { tieStories } from './tieStories';
import type { CharacterState, RelationshipRecord } from './types';

const era = BASE_CATALOG.eras[0];
const catalog = buildCatalogForEra(era.id);
const friend: RelationshipRecord = {
  id: 'student__1', role: 'Friend', name: 'Ina West', affinity: 81, species: 'Human', age: 25, alive: true,
};

function life(...people: RelationshipRecord[]): CharacterState {
  const s = createCharacter(catalog, {
    name: 'Dara West', eraId: era.id, speciesId: era.speciesPool[0].id,
    factionId: era.defaultFactionId, startingAge: 18, sandboxRules: { difficulty: 'standard', startingAge: 18 },
  }, () => .35);
  return {
    ...s, age: 25, actionsRemaining: 3, maxActionsPerYear: 3, relationships: people,
    stats: { ...s.stats, morale: 40, health: 96 }, pendingEventId: null, pendingTransitionId: null,
    pendingCareerMilestoneId: null,
  };
}
const year = (s: CharacterState): CharacterState => ({ ...s, age: s.age + 1, currentYear: s.currentYear + 1 });
const visit = (s: CharacterState) => runQuickSocialSpark(s,catalog,()=>0,friend.id);
const load = (s: CharacterState) => migrateCharacterState(JSON.parse(JSON.stringify(s)))!;

test('a deliberate visit bypasses random introductions, costs one action and preserves identities', () => {
  const other = { ...friend, id: 'student', affinity: 95 };
  const s = life(other, friend);
  const next = visit(s).state;
  assert.equal(next.actionsRemaining, 2);
  assert.equal(next.relationships.length, 2);
  assert.deepEqual(next.relationships[0], other);
  assert.equal(next.relationships[1].affinity, 92);
  assert.equal(next.relationships[1].role, 'Friend');
  assert.equal(tieStage(next, next.relationships[1]), 'waiting');
  assert.equal(s.relationships[1].closeTie, undefined);
  assert.equal(tieContacts(year(next))[0].id, friend.id);
  assert.equal(answerTie(next, friend.id, 'give').state, next);
});

test('quick introductions and random visits never silently start a romance', () => {
  const s = life(...Array.from({length: 4},(_,i) => ({...friend,id: String(i)})));
  const rolls = [.8, 0, .1, .2];
  const next = runQuickSocialSpark(s,catalog,()=>rolls.shift() ?? .1).state;
  assert.equal(next.relationships[0].role, 'Friend');
  assert.ok(next.relationships[0].closeTie);
  const first = runQuickSocialSpark(life(),catalog,()=>.6).state;
  assert.equal(first.relationships.length, 1);
  assert.ok(first.relationships[0].closeTie);
});

test('annual invitations wait through other decisions and never displace an event', () => {
  const s = visit(life(friend)).state;
  const next = ageUpYear(s, catalog, () => .82);
  assert.equal(next.age, s.age + 1);
  assert.equal(next.chronicle.filter(e => e.id.startsWith('ties_due_')).length, 1);
  assert.equal(announceTies(next), next);
  const busy = { ...next, pendingEventId: 'urgent' };
  assert.equal(answerTie(busy, friend.id, 'learn').state, busy);
  assert.equal(visit(busy).state, busy);
  const later = year(year(s));
  assert.equal(tieStage(later, later.relationships[0]), 'choose');
});

test('both endings of every role story survive save migration and cannot be paid twice', () => {
  const roles = ['Classmate','Coworker','Rival','Parent','Child','Spouse','Friend'];
  const seen = new Set();
  for (const role of roles) for (const path of ['give','learn'] as const) {
    const started = load(visit(life({...friend,role,affinity:32})).state);
    const r = started.relationships[0];
    seen.add(memory(started,r)?.kind);
    const due = year(started);
    const choice = answerTie(due,r.id,path);
    assert.ok(choice.success);
    assert.equal(choice.state.actionsRemaining, due.actionsRemaining - (path === 'give' ? 1 : 0));
    assert.equal(answerTie(choice.state,r.id,'give').success,false);
    assert.equal(answerTie(choice.state,r.id,'collect').success,false);
    const ready = load(year(choice.state));
    const end = answerTie(ready,r.id,'collect');
    assert.ok(end.success);
    assert.equal(end.state.actionsRemaining, ready.actionsRemaining + (path === 'give' ? 1 : 0));
    const restored = load(end.state);
    assert.equal(tieStage(restored, restored.relationships[0]), 'finished');
    assert.equal(answerTie(restored, r.id, 'collect').state,restored);
    if (role === 'Rival') assert.equal(restored.relationships[0].role, path === 'give' ? 'Friend' : 'Rival');
    if (role === 'Classmate') assert.equal(restored.relationships[0].role,'Friend');
  }
  assert.deepEqual([...seen].sort(), Object.keys(tieStories).sort());
});

test('a full bonus ledger preserves the favor and offers a morale alternative', () => {
  const due = year(visit(life(friend)).state);
  const ready = year(answerTie(due,friend.id,'give').state);
  const capped = grantBonusActionPoints(ready,2).state;
  assert.equal(answerTie(capped,friend.id,'collect').state,capped);
  const shared = answerTie(capped,friend.id,'remember').state;
  assert.equal(shared.stats.morale,capped.stats.morale + 12);
  assert.equal(shared.actionsRemaining,capped.actionsRemaining);
  assert.equal(answerTie(shared,friend.id,'collect').state,shared);
});

test('no action, no contact, detention, death, and succession cannot leak decisions or rewards', () => {
  const empty = life();
  assert.equal(visit(empty).state, empty);
  const noAP = { ...life(friend), actionsRemaining: 0 };
  assert.equal(visit(noAP).state,noAP);
  const due = year(visit(life(friend)).state);
  const drained = { ...due, actionsRemaining: 0 };
  assert.equal(answerTie(drained,friend.id,'give').state,drained);
  assert.ok(answerTie(drained,friend.id,'learn').success);
  for (const change of [{alive:false},{detained:true}]) {
    const away = { ...due, relationships: [{...due.relationships[0], ...change}] };
    assert.equal(visit(away).state,away);
    assert.equal(answerTie(away,friend.id,'learn').state,away);
    assert.deepEqual(tieContacts(away),[]);
  }
  assert.equal(memory({...due,id:'heir'},due.relationships[0]),undefined);
  assert.equal(memory(due, { ...due.relationships[0], closeTie: JSON.parse('{"kind":"invalid"}') }),undefined);
});

test('a role change preserves the original story and never rewrites a new partnership', () => {
  const due = year(visit(life({...friend, role:'Rival'})).state);
  const next = year(answerTie(due,friend.id,'give').state);
  next.relationships = [{ ...next.relationships[0], role: 'Partner' }];
  const end = answerTie(next,friend.id,'collect').state;
  assert.equal(end.relationships[0].closeTie?.kind,'rival');
  assert.equal(end.relationships[0].role,'Partner');
});

test('romance respects an explicit friends choice, adult eligibility and the complete contact ID', () => {
  const s = life(friend, {...friend,id:'student', affinity:0});
  const e = evaluateRomanticFamilyPulseEvent(s,catalog,()=>0)!;
  const pick = (state:CharacterState,id:string) => applyLivingPulsePostChoice(state,e.id,id,true,catalog);
  const yes = pick(s,'lp_spark_yes');
  assert.equal(yes.relationships[0].role,'Partner');
  assert.equal(yes.relationships[1].role,'Friend');
  const no = pick(s,'lp_spark_friends');
  assert.equal(evaluateRomanticFamilyPulseEvent(year(no),catalog,()=>0),null);
  assert.equal(pick(no,'lp_spark_yes'),no);
  assert.equal(canInvite(life({...friend,role:'Partner'}),friend),false);
  for(const change of [{age:17},{age:undefined},{isChild:true},{isInLaw:true},{species:'Droid'},{detained:true},{alive:false}]) {
    const invalid = life({...friend,...change});
    assert.equal(evaluateRomanticFamilyPulseEvent(invalid,catalog,()=>0), null);
    assert.equal(pick(invalid,'lp_spark_yes'),invalid);
  }
});
