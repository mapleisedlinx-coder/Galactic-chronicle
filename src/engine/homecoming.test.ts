import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BASE_CATALOG as c } from './catalog';
import {
  ageUpYear,
  createCharacter,
  migrateCharacterState,
  continueAsChild,
  getAnnualEconomyBreakdown,
  canCourtRelationship,
  bondWithRelationship,
  proposeWithVows,
  haveChildWithPartner,
  goOnPlanetaryDate,
  hostCulturalWedding,
  WEDDING_STYLE_OPTIONS,
} from './engine';
import type { CharacterState as Life, RelationshipRecord } from './types';
import {
  home,
  advanceHome,
  visitHome,
  supportFrom,
  takeSupport,
  childDream,
  invitations,
  workshopPay,
  readHome,
} from './homecoming';
import { lifePriorities } from './lifePriorities';
import { makeWorldCondition } from './livingGalaxy/world';
import { ensureLivingGalaxy5 } from './livingGalaxy/initialState';
import { regionalEmergency } from './regionalCauses';
import { routes } from './wayfinder';
import { answer } from './letters';
import { routedTab } from './navigation';

function make(): Life {
  const s = createCharacter(
    c,
    {
      name: 'Ro Kest',
      eraId: 'old_republic',
      startingAge: 42,
      homeworld: 'Coruscant',
      forceSensitive: false,
      speciesId: 'human',
      livingGalaxy: true,
    },
    () => 0.5,
  );
  return {
    ...s,
    age: 42,
    credits: 8000,
    actionsRemaining: 3,
    relationships: [
      { id: 'ma', role: 'Parent', age: 66, name: 'Kai Kest', species: 'Human', affinity: 70, currentPlanetId:'coruscant' },
      {
        id: 'a',
        currentPlanetId:'coruscant',
        role: 'Child',
        isChild: true,
        age: 19,
        name: 'Sol Kest',
        species: 'Human',
        affinity: 64,
      },
      {
        id: 'b',
        currentPlanetId:'coruscant',
        role: 'Adopted Child',
        isChild: true,
        age: 12,
        name: 'Sol Kest',
        species: 'Human',
        affinity: 64,
      },
      { id: 'p', role: 'Partner', age: 43, name: 'Dei', species: 'Human', affinity: 80, currentPlanetId:'coruscant' },
    ],
  };
}
function reload(s: Life) {
  return migrateCharacterState(JSON.parse(JSON.stringify(s)))!;
}
function heir(s: Life, id = 'a') {
  const res = continueAsChild(s, id, c, () => 0.5);
  assert.ok(res.success, res.message);
  return res.state;
}

test('yearly visits use IDs and spend a single action, including after reload', () => {
  const s = make(),
    before = structuredClone(s);
  const result = visitHome(s, 'child/b', 'first');
  assert.deepEqual(s, before);
  assert.equal(result.actionsRemaining, 2);
  assert.equal(result.relationships[1].affinity, 64);
  assert.equal(result.relationships[2].affinity, 76);
  assert.equal(
    result.relationships[2].mentorStatBonuses?.[childDream(s, s.relationships[2]).skill],
    5,
  );
  const restored = reload(result);
  assert.deepEqual(restored.homecoming, result.homecoming);
  assert.equal(visitHome(restored, 'recording/', 'second'), restored);
  const aged = { ...restored, currentYear: restored.currentYear + 1 };
  assert.equal(visitHome(aged, 'child/b', 'second'), aged);
  assert.notEqual(visitHome(aged, 'parent/ma', 'first'), aged);
});

test('real annual turn delivers an echo exactly once, without reviving missing people', () => {
  const s = visitHome(make(), 'parent/ma', 'first');
  const before = { ...s, currentYear: s.currentYear + 4 };
  assert.equal(advanceHome(before), before);
  const aged = ageUpYear(before, c, () => 0.95);
  assert.equal(home(aged).album.length, 2);
  assert.match(home(aged).album[0].text, /archivist/);
  assert.equal(advanceHome(aged), aged);
  const absent = advanceHome({ ...before, currentYear: s.currentYear + 5, relationships: [] });
  assert.equal(absent.relationships.length, 0);
  assert.match(home(absent).album[0].text, /replay/);
  assert.equal(home(reload(absent)).threads[0].settled, true);
});

test('unavailable people, stale decisions and insufficient funds cannot spend AP or credits', () => {
  const s = make();
  for (const bad of [
    { ...s, alive: false },
    { ...s, age: 5 },
    { ...s, prison: {} as Life['prison'] },
    { ...s, pendingEventId: 'answer' },
    { ...s, actionsRemaining: 0 },
    { ...s, credits: 1199 },
    { ...s, relationships: s.relationships.map((r) => ({ ...r, detained: true })) },
    { ...s, relationships: s.relationships.map((r) => ({ ...r, alive: false })) },
  ])
    assert.equal(visitHome(bad, 'workshop/a', 'first'), bad);
  assert.equal(visitHome(s, 'workshop/b', 'first'), s);
  assert.equal(visitHome(s, 'constructor', 'first'), s);
  assert.equal(
    visitHome({ ...s, actionsRemaining: 0 }, 'recording/', 'second').actionsRemaining,
    0,
  );
  const unlimited = visitHome(
    { ...s, actionsRemaining: 0, sandboxRules: { unlimitedActions: true } },
    'workshop/a',
    'first',
  );
  assert.equal(unlimited.credits, 6800);
  assert.equal(unlimited.actionsRemaining, 0);
});

test('the workshop pays the advertised amount in both the forecast and the actual budget and passes down once', () => {
  const s = visitHome(make(), 'workshop/a', 'first');
  const plain = { ...s, homecoming: undefined };
  const income = (v: Life) => getAnnualEconomyBreakdown(v, c).assetIncome;
  assert.equal(workshopPay(s), 90);
  assert.equal(income(s) - income(plain), 90);
  assert.equal(
    ageUpYear(s, c, () => 0.95).lastBudget!.recurring -
      ageUpYear(plain, c, () => 0.95).lastBudget!.recurring,
    90,
  );
  const child = heir(s);
  assert.equal(workshopPay(reload(child)), 90);
  assert.equal(home(child).threads.length, 0);
  assert.equal(home(child).standing, 5);
  assert.equal(
    invitations({ ...s, currentYear: s.currentYear + 1 }).some((v) => v.kind === 'workshop'),
    false,
  );
});

test('a sealed recording can only be opened once by a later generation', () => {
  const s = visitHome(make(), 'recording/', 'second');
  assert.equal(home(s).sealed, s.name);
  assert.ok(!invitations(s).some((v) => v.kind === 'secret'));
  const child = reload(heir(s));
  assert.equal(invitations(child)[0].kind, 'secret');
  const opened = visitHome(child, 'secret/', 'first');
  assert.equal(home(opened).sealed, undefined);
  assert.equal(home(opened).flights, 2);
  const cousin = opened.relationships.find((r) => r.role === 'Cousin')!;
  assert.ok(cousin);
  assert.equal(canCourtRelationship(opened, { ...cousin, affinity: 100 }), false);
  assert.equal(
    visitHome(child, 'secret/', 'second').relationships.length,
    child.relationships.length,
  );
  assert.ok(home(opened).album.some((m) => m.who === s.name));
  assert.ok(!invitations(opened).some((v) => v.kind === 'recording' || v.kind === 'secret'));
});

test('only an unequal posthumous inheritance creates a claim, and settling costs half the gap exactly once', () => {
  const s = make();
  const parent = {
    ...s,
    designatedHeirId: 'a',
    deepLife: { ...s.deepLife!, willDirective: 'primary_heir' as const, willFiled: true },
  };
  assert.equal(home(heir(parent)).dispute, undefined);
  assert.equal(home(heir({ ...s, alive: false })).dispute, undefined);
  const dead = { ...parent, alive: false };
  assert.equal(home(heir(dead, 'b')).dispute, undefined);
  const beneficiary = reload(heir(dead));
  assert.deepEqual(home(beneficiary).dispute, { sibling: 'sibling_b', share: 4000 });
  const paid = visitHome(beneficiary, 'contest/sibling_b', 'first');
  assert.equal(paid.credits, beneficiary.credits - 4000);
  assert.equal(home(paid).dispute, undefined);
  const later = { ...paid, currentYear: paid.currentYear + 1 };
  assert.equal(visitHome(later, 'contest/sibling_b', 'first'), later);
  const refuse = visitHome(beneficiary, 'contest/sibling_b', 'second');
  assert.equal(refuse.credits, beneficiary.credits);
  assert.ok(
    refuse.relationships.find((r) => r.id === 'sibling_b')!.affinity <
      paid.relationships.find((r) => r.id === 'sibling_b')!.affinity,
  );
});

test('all twelve kinds of visits have playable, distinct outcomes and delayed consequences', () => {
  const base=make();
  // Controlled local circle: the encounter matrix tests physical choices only with explicit known ports.
  const s={...base,world:{...base.world!,people:base.world!.people.map(p=>({...p,port:base.currentPlanetId}))}},
    young = {
      ...s,
      age: 10,
      world: { ...s.world!, people: s.world!.people.map((p) => ({ ...p, age: 10 })) },
    };
  const married = {
    ...s,
    relationships: s.relationships.map((r) =>
      r.id === 'p' ? { ...r, role: 'Spouse', married: true } : r,
    ),
  };
  const scenarios = [
    s,
    young,
    married,
    { ...s, age: 0 },
    heir(visitHome(s, 'recording/', 'second')),
    heir({ ...s, alive: false, designatedHeirId: 'a' }),
  ];
  const kinds = new Set<string>();
  for (const start of scenarios)
    for (const v of invitations(start)) {
      if (kinds.has(v.kind)) continue;
      kinds.add(v.kind);
      for (const decision of ['first', 'second'] as const) {
        const out = visitHome(start, v.key, decision);
        assert.notEqual(out, start, v.key);
        assert.equal(home(out).album[0].text, v[decision].text);
        const later = advanceHome({ ...out, currentYear: start.currentYear + v.years });
        assert.ok(home(later).album[0].text.startsWith(v[decision].echo), v.kind);
      }
    }
  assert.equal(kinds.size, 12);
});

test('five actionable priorities use real destinations, urgency, deduplication and age locks', () => {
  const s = make();
  const pledged = answer(s, 'ma', 'pledge');
  const urgent = { ...pledged, age: 43, stats: { ...s.stats, health: 12 } };
  const items = lifePriorities(urgent, c);
  assert.deepEqual(
    items.slice(0, 2).map((v) => v.key),
    ['bacta', 'letters'],
  );
  for (const state of [
    urgent,
    s,
    { ...s, age: 1 },
    { ...s, world: undefined, relationships: [], age: 12 },
  ]) {
    const keys = lifePriorities(state, c, (k) => k !== 'role' && k !== 'jobs').map((v) => v.key);
    assert.equal(new Set(keys).size, 5);
    for (const key of keys) assert.ok(routes.some(([id]) => id === key));
  }
  for (const view of ['trade_market', 'shop', 'wealth', 'travel', 'gear', 'travel_fleet', 'ships'])
    assert.equal(routedTab('self', view), 'assets');
  assert.equal(routedTab('self', 'health'), 'self');
  assert.equal(routedTab('self', 'home'), 'self');
});

test('young or unavailable contacts cannot be courted, wed, dated or made parents', () => {
  const s = make();
  for (const r of [
    { ...s.relationships[3], age: 16 },
    { ...s.relationships[3], alive: false },
    { ...s.relationships[3], detained: true },
  ] as RelationshipRecord[]) {
    const state = { ...s, relationships: [r] };
    assert.equal(canCourtRelationship(state, { ...r, role: 'Friend' }), false);
    assert.equal(proposeWithVows(state, r.id, false).ok, false);
    assert.equal(goOnPlanetaryDate(state, r.id, c).success, false);
    assert.equal(hostCulturalWedding(state, r.id, WEDDING_STYLE_OPTIONS[0].id, c).success, false);
    assert.equal(haveChildWithPartner(state, r.id, c).success, false);
    assert.ok(!bondWithRelationship(state, r.id).state.relationships[0].married);
  }
});

test('unsupported and damaged archives do not break legacy saves', () => {
  const s = make();
  assert.equal(reload(s).homecoming, undefined);
  assert.equal(readHome({} as never), undefined);
  const h = readHome({
    ...home(s),
    standing: 1000,
    album: [null as never],
    threads: [{ kind: 'toString' } as never],
  })!;
  assert.equal(h.standing, 100);
  assert.equal(h.threads.length, 0);
  assert.equal(h.album.length, 0);
});

test('A nursery memory reaches age six without unlocking other visits early', () => {
  const baby = { ...make(), age: 0 };
  assert.deepEqual(
    invitations(baby).map((v) => v.kind),
    ['cradle'],
  );
  assert.equal(lifePriorities(baby, c)[0].key, 'visits');
  const started = visitHome(baby, 'cradle/', 'second');
  const grown = advanceHome({ ...started, age: 6, currentYear: started.currentYear + 6 });
  assert.match(home(grown).album[0].text, /familiar tune/);
  assert.ok(invitations(grown).every((v) => v.kind !== 'cradle'));
});

test('actual regional pressure remains factual in childhood without adult prompts displacing family or school', () => {
  const natural=(age:number)=>createCharacter(c,{name:'Regional childhood QA',eraId:'old_republic',
    startingAge:age,homeworld:'Coruscant',speciesId:'human',livingGalaxy:true,forceSensitive:false},()=>.5);
  function underBlockade(s:Life):Life {
    const world=ensureLivingGalaxy5(s,c,()=>.5);
    const condition=makeWorldCondition(s.currentPlanetId,'Coruscant','blockade',s.currentYear,3,
      s.factionId,s.factionId,'actual-regional-pressure-fixture');
    return {...s,livingGalaxy5:{...world,worldConditions:{[s.currentPlanetId]:condition}}};
  }
  for(const age of [0,5,6,15]){
    const s=underBlockade(natural(age));
    assert.equal(regionalEmergency(s),true,'The same actual authored blockade still exists for the child');
    const keys=lifePriorities(s,c).map(item=>item.key);
    assert.ok(!keys.some(key=>['local-world','residence','board','winds'].includes(key)),`Age ${age} must not receive actionable regional economic or transit priorities`);
    if(age<6) {
      assert.deepEqual(invitations(s).map(v=>v.kind),['cradle']);
      assert.equal(keys[0],'visits');
    }
  }
  const adult=underBlockade(natural(30));
  assert.equal(regionalEmergency(adult),true);
  assert.ok(lifePriorities(adult,c).some(item=>item.key==='local-world'&&item.urgent),'Adult regional source remains a real priority');
  const injured=underBlockade(natural(0));
  assert.equal(lifePriorities({...injured,stats:{...injured.stats,health:20}},c)[0].key,'bacta','Actual urgent health still takes precedence');
});

test('care from a trusted contact spends one earned visit and a wellness break, never clears an injury', () => {
  const start = visitHome(make(), 'parent/ma', 'first');
  assert.equal(supportFrom(start), undefined);
  const s = advanceHome({
    ...start,
    currentYear: start.currentYear + 5,
    stats: { ...start.stats, health: 40, morale: 55 },
    deepLife: { ...start.deepLife!, stress: 60 },
  });
  assert.equal(supportFrom(s)?.p.id, 'ma');
  const injured = { ...s, activeInjury: { name: 'Arm' } as Life['activeInjury'] };
  const care = takeSupport(injured, 'ma');
  assert.equal(care.stats.health, 40);
  assert.equal(care.activeInjury?.name, 'Arm');
  assert.equal(care.deepLife?.stress, 45);
  assert.equal(care.deepLife?.lastWellnessYear, s.currentYear);
  assert.equal(takeSupport(s, 'someone else'), s);
  assert.equal(takeSupport(s, 'ma').stats.health, 46);
  assert.equal(supportFrom(reload({ ...care, currentYear: care.currentYear + 1 })), undefined);
  assert.equal(supportFrom({ ...s, relationships: [] }), undefined);
});
