import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BASE_CATALOG as catalog } from './catalog';
import { createCharacter, continueAsChild, migrateCharacterState, fastForwardYears } from './engine';
import { runSmartYears } from './annualRoutine';
import { advanceMail, answer, askForHelp, contacts, due, inheritMail, letter, tie } from './letters';
import type { CharacterState as Life } from './types';

const make = (): Life => {
  const s = createCharacter(
    catalog,
    {
      name: 'Ari',
      eraId: 'old_republic',
      factionId: 'galactic_republic',
      startingAge: 21,
      forceSensitive: false,
      speciesId: 'human',
      homeworld: 'Coruscant',
      livingGalaxy: true,
    },
    () => 0.5,
  );
  return {
    ...s,
    relationships: [0, 1].map((i) => ({
      id: 'p' + i,
      name: 'Rin',
      role: 'Parent',
      age: 45,
      affinity: 52,
      species: 'human',
    })),
  };
};
const next = (s: Life) =>
  advanceMail({ ...s, age: s.age + 1, currentYear: s.currentYear + 1, actionsRemaining: 3 });
const plan = (s: Life, id = 'p0') => next(answer(s, id, 'pledge'));
const meet = (s: Life, id = 'p0') => answer(plan(s, id), id, 'kept');

test('letters track IDs, survive saves, and enforce one reply and one meeting cost', () => {
  const s = make(),
    original = structuredClone(s);
  const a = answer(s, 'p0', 'pledge');
  assert.deepEqual(s, original);
  assert.equal(answer(a, 'p1', 'note'), a);
  const b = migrateCharacterState(JSON.parse(JSON.stringify(a)))!;
  assert.deepEqual(b.mail, a.mail);
  const c = next(b);
  assert.equal(due(c)?.id, 'p0');
  assert.equal(answer(c, 'p1', 'kept'), c);
  const d = answer(c, 'p0', 'kept');
  assert.equal(d.actionsRemaining, c.actionsRemaining - 1);
  assert.equal(d.relationships[0].affinity, 64);
  assert.equal(d.relationships[1].affinity, 52);
  assert.equal(answer(d, 'p0', 'kept'), d);
  assert.equal(d.mail?.history.length, 2);
  assert.equal(
    migrateCharacterState({ ...s, mail: { ...a.mail!, history: [null as never] } })?.mail,
    undefined,
  );
});
test('autopilot and fast-forward pause for a promise before spending its AP', () => {
  const start = answer(make(), 'p0', 'pledge');
  for (const run of [runSmartYears, fastForwardYears]) {
    const result = run(start, 5, catalog, () => 0.99);
    assert.equal(result.yearsAdvanced, 1);
    assert.equal(due(result.state)?.id, 'p0');
    const held = run(result.state, 5, catalog, () => 0.99);
    assert.equal(held.yearsAdvanced, 0);
    assert.equal(held.state, result.state);
  }
});
test('cancel for free, miss a meeting, then rebuild trust', () => {
  const a = { ...plan(make()), actionsRemaining: 0 };
  assert.equal(answer(a, 'p0', 'kept'), a);
  const b = answer(a, 'p0', 'cancel');
  assert.equal(b.relationships[0].affinity, 49);
  assert.equal(due(b), undefined);
  assert.ok(!tie(b, 'p0').hurt);
  const missed = next(a);
  assert.equal(missed.relationships[0].affinity, 40);
  assert.ok(tie(missed, 'p0').hurt);
  assert.equal(answer(missed, 'p0', 'pledge'), missed);
  const repaired = answer(missed, 'p0', 'repair');
  assert.equal(repaired.relationships[0].affinity, 45);
  assert.equal(tie(repaired, 'p0').hurt, false);
});
test('keepsakes return three years later exactly once, including when the sender died', () => {
  const a = meet(make());
  const b = next(next(a));
  assert.equal(b.mail?.history[0].kind, 'kept');
  const c = next(b);
  assert.equal(c.mail?.history[0].kind, 'return');
  assert.equal(c.mail?.history[0].story, a.mail?.history[0].story);
  assert.equal(advanceMail(c), c);
  const dead = next({ ...b, relationships: b.relationships.map((r) => ({ ...r, alive: false })) });
  assert.match(dead.mail!.history[0].text, /rediscover/);
  assert.equal(dead.relationships[0].affinity, b.relationships[0].affinity);
  const lost = next({ ...answer(make(), 'p0', 'pledge'), relationships: [] });
  assert.equal(lost.mail?.history[0].kind, 'farewell');
  assert.equal(lost.mail?.promise, undefined);
});
test('confidants help only at zero AP with a shared five-year cooldown', () => {
  const once = meet(make());
  assert.equal(askForHelp(once, 'p0'), once);
  const a = meet(next(once));
  assert.equal(askForHelp(a, 'p0'), a);
  const b = askForHelp({ ...a, actionsRemaining: 0 }, 'p0');
  assert.equal(b.actionsRemaining, 1);
  const c = { ...b, age: b.age + 4, actionsRemaining: 0 };
  assert.equal(askForHelp(c, 'p0'), c);
  assert.equal(askForHelp({ ...c, age: b.age + 5 }, 'p0').actionsRemaining, 1);
});
test('military trust and rival grudges follow the same people across letters and career', () => {
  const s = make(),
    r = s.world!.people[0];
  const a = meet(s, r.id);
  assert.equal(a.world!.people[0].grudge, r.grudge - 12);
  assert.equal(a.world!.people[0].bond, r.bond + 12);
  s.serviceRecord = {
    trust: [1, 0, 0],
    ribbons: [0, 0, 0],
    votes: [0],
    postings: 1,
    year: s.currentYear,
    last: 'Test',
    lastBranch: 'army',
  };
  assert.equal(contacts(s).filter((p) => p.officer !== undefined).length, 1);
  assert.equal(meet(s, 'unit:0').serviceRecord!.trust[0], 2);
  const hurt = next(plan(s, 'unit:0'));
  assert.equal(hurt.serviceRecord!.trust[0], 0);
  assert.equal(answer(hurt, 'unit:0', 'repair').serviceRecord!.trust[0], 1);
});
test('heirs get the family album without inheriting obligations or pending gifts', () => {
  const a = answer(next(meet(make())), 'p1', 'pledge');
  a.relationships.push({
    id: 'child',
    name: 'Kiri',
    role: 'Child',
    age: 9,
    isChild: true,
    species: 'human',
    affinity: 90,
  });
  const heir = continueAsChild({ ...a, alive: false }, 'child', catalog, () => 0.5);
  assert.ok(heir.success);
  assert.deepEqual(heir.state.mail, inheritMail(a));
  assert.equal(heir.state.mail?.album[0].owner, a.name);
  assert.equal(heir.state.mail?.promise, undefined);
  assert.equal(heir.state.mail?.returns.length, 0);
});
test('age, events, death and restricted actions are respected', () => {
  const a = make();
  for (const s of [
    { ...a, age: 5 },
    { ...a, alive: false },
    { ...a, pendingEventId: 'wait' },
  ])
    assert.equal(answer(s, 'p0', 'pledge'), s);
  const b = plan({ ...a, sandboxRules: { unlimitedActions: true } });
  assert.equal(answer(b, 'p0', 'kept').actionsRemaining, b.actionsRemaining);
  const p = contacts(a).find((c) => c.id === 'p0')!;
  assert.notEqual(letter(a, p).title, letter(next(answer(a, 'p0', 'note')), p).title);
});
