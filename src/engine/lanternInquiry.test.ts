import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { ageUpYear, getTravelCost, importGameStateFromJson, migrateCharacterState } from './engine';
import { deadlines, dockYear, planPort, rescue } from './dockside';
import { answerFile, collectEvidence, exhibits, fileInquiry, investigation, lanternFare,
  proof, readFamilyFile, readInquiry, type Inquiry } from './lanternInquiry';
import { createHeirFromDynastyVault } from './galacticExpansion';
import { continueAsChild } from './dynastySuccession';
import { buildCatalogForEra } from './testCatalog';
import type { CharacterState as Life } from './types';

const catalog = buildCatalogForEra('age_of_rebellion');
const read = (name = 'fleet') => importGameStateFromJson(
  readFileSync('scripts/fixtures/' + name + '.json', 'utf8')).state!;
const restore = (s: Life) => migrateCharacterState(JSON.parse(JSON.stringify(s)))!;
const nextYear = (s: Life) => restore(dockYear({ ...s, currentYear: s.currentYear + 1, age: s.age + 1,
  actionsRemaining: s.maxActionsPerYear }));
const hearing = (s: Life) => nextYear(collectEvidence(nextYear(collectEvidence(s, 'voice')), 'relay'));

test('a civilian can build a case, with one source per year and no duplicated actions', () => {
  const s = { ...read(), fleetCommand: undefined, militaryCombat: undefined };
  const first = restore(collectEvidence(s, 'voice'));
  assert.equal(first.actionsRemaining, s.actionsRemaining - 1);
  assert.equal(first.dock?.inquiry?.exhibits[0].source, 'clerk');
  assert.equal(collectEvidence(first, 'books'), first);
  assert.equal(fileInquiry(first, 'protect'), first);
  assert.ok(!deadlines(first, false).includes('inquiry'));
  const second = nextYear(first);
  assert.ok(deadlines(second, false).includes('inquiry'));
  assert.equal(collectEvidence(second, 'voice'), second);
  const weak = nextYear(collectEvidence(second, 'books'));
  assert.equal(proof(weak.dock!.inquiry!), 2);
  assert.equal(collectEvidence(weak, 'relay'), weak);
  assert.equal(fileInquiry(weak, 'publish'), weak);
  assert.equal(fileInquiry(weak, 'protect').actionsRemaining, weak.actionsRemaining - 1);
});

test('an interview remembers who was there even if a rescue happens later', () => {
  const s = read();
  for (const route of ['families', 'crew', 'both'] as const) {
    const life = rescue(s, route);
    const file = restore(collectEvidence(life, 'voice')).dock!.inquiry!;
    assert.equal(exhibits(file)[0].source, { families: 'pell', crew: 'rho', both: 'both' }[route]);
    assert.equal(proof(file), 2);
    assert.equal(investigation(life).waiver, route !== 'families');
  }
  const earlier = rescue(collectEvidence(s, 'voice'), 'both');
  assert.equal(exhibits(restore(earlier).dock!.inquiry!)[0].source, 'clerk');
  let port = s;
  for (let year = 0; year < 3; year++) port = nextYear(planPort(port, 'fees'));
  assert.equal(port.dock?.port?.ending, 'community');
  assert.equal(collectEvidence(port, 'books').dock?.inquiry?.exhibits[0].source, 'union');
});

test('cost preview agrees with the recorder charge and Logistics waiver', () => {
  const life = { ...read(), credits: 250, commission: undefined };
  const paid = restore(collectEvidence(life, 'relay'));
  assert.equal(paid.credits, 0);
  assert.equal(paid.actionsRemaining, life.actionsRemaining - 1);
  const poor = { ...life, credits: 249 };
  assert.equal(collectEvidence(poor, 'relay'), poor);
  const free = collectEvidence({ ...poor, commission: 'logistics' }, 'relay');
  assert.equal(free.credits, 249);
  assert.equal(free.dock?.inquiry?.exhibits.length, 1);
});

test('hearings pay exactly once at year end, including the calendar boundary at zero', () => {
  const ready = hearing({ ...read(), currentYear: -3 });
  for (const id of ['publish', 'protect', 'settle'] as const) {
    const filed = restore(fileInquiry(ready, id));
    assert.equal(filed.credits, ready.credits);
    assert.equal(lanternFare(filed), 1);
    assert.equal(fileInquiry(filed, 'settle'), filed);
    assert.equal(dockYear(filed), filed);
    const ruled = nextYear(filed);
    assert.equal(ruled.dock?.inquiry?.ruled, 0);
    assert.equal(ruled.credits - ready.credits, id === 'settle' ? 1600 : 0);
    assert.equal(ruled.stats.morale - ready.stats.morale, id === 'protect' ? 8 : id === 'settle' ? -8 : 0);
    assert.equal(lanternFare(ruled), id === 'publish' ? .85 : 1);
    assert.equal(nextYear(ruled).credits, ruled.credits);
    assert.equal(nextYear(ruled).chronicle.filter(e => e.title.startsWith('Lantern ruling')).length, 1);
    assert.ok(!deadlines(ruled, false).includes('inquiry'));
  }
});

test('the simulation issues the pass and travel quotes apply it once alongside Navigator', () => {
  const filed = fileInquiry(hearing(read()), 'publish');
  const ruled = restore(ageUpYear(filed, catalog, () => .95));
  assert.equal(ruled.dock?.inquiry?.ruled, filed.currentYear + 1);
  const navigator: Life = { ...ruled, generation: 2, familyTrait: 'navigator' };
  const full = getTravelCost({ ...navigator, dock: undefined }, 'corellia', catalog);
  const discounted = getTravelCost(navigator, 'corellia', catalog);
  assert.ok(full > 25 && Math.abs(discounted - full * .85) <= 1);
  assert.equal(getTravelCost(restore(navigator), 'corellia', catalog), discounted);
  assert.equal(getTravelCost(navigator, navigator.currentPlanetId!, catalog), 0);
});

test('both handovers leave one family copy without transferring the lifetime pass', () => {
  const parent = nextYear(fileInquiry(hearing(read('family')), 'publish'));
  for (const child of [createHeirFromDynastyVault(parent, catalog, 'Neri'),
    continueAsChild(parent, 'child0', catalog, () => .3).state]) {
    const heir = restore(child);
    assert.equal(heir.dock?.familyFile?.parent, parent.name);
    assert.equal(heir.dock?.inquiry, undefined);
    assert.equal(lanternFare(heir), 1);
    for (const action of ['archive', 'sell'] as const) {
      const reply = restore(answerFile(heir, action));
      assert.equal(reply.dock?.familyFile?.reply, action);
      assert.equal(reply.credits, heir.credits + (action === 'sell' ? 500 : 0));
      assert.equal(answerFile(reply, 'sell'), reply);
      assert.equal(createHeirFromDynastyVault({ ...reply, age: Math.max(25, reply.age) }, catalog, 'Rae').dock?.familyFile, undefined);
    }
  }
});

test('locks and invalid save values cannot bypass evidence, action or year requirements', () => {
  const life = read();
  for (const s of [{ ...life, actionsRemaining: 0 }, { ...life, age: 17 },
    { ...life, alive: false }, { ...life, pendingEventId: 'hold' }]) {
    assert.equal(collectEvidence(s, 'voice'), s);
  }
  const file = hearing(life).dock!.inquiry!;
  const item = file.exhibits[0];
  for (const bad of [{ exhibits: [] }, { exhibits: [item, item] }, { exhibits: [{ ...item, source: '__proto__' }] },
    { ...file, ruled: 4 }, { ...file, filing: { id: 'publish', year: 1 } }]) {
    assert.equal(readInquiry(bad as Inquiry), undefined);
  }
  assert.equal(readFamilyFile({ parent: 'K', year: 11, filing: 'invalid' as never }), undefined);
  const old = restore(life);
  assert.equal(old.dock?.inquiry, undefined);
  assert.equal(lanternFare(old), 1);
});
