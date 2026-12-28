import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { BASE_CATALOG } from './catalog';
import {
  createCharacter,
  continueAsChild,
  migrateCharacterState,
  fastForwardYears,
} from './engine';
import { runSmartYears } from './annualRoutine';
import { advanceMail, answer, contacts } from './letters';
import {
  advanceLegends,
  liveLegend,
  legendGuide,
  legendAlert,
  pitch,
  outlook,
  inheritLegends,
  restoreLegends,
} from './legends';
import {
  dreams,
  earned,
  stories,
  unusedFavors,
  opportunities,
  type Dream,
  type Opening,
} from './legendStories';
import { office, tender } from './companies';
import { perform, sectorFor, welcome } from './farshore';
import { dispatch, quote, loads } from './freight';
import { worldMenu } from './worldActions';
import { serve } from './serviceRecord';
import type { CharacterState as Life, GameCatalog, JobData } from './types';

const catalog: GameCatalog = {
  ...BASE_CATALOG,
  planets: JSON.parse(readFileSync('public/data/planets.json', 'utf8')),
};
function player(livingGalaxy = false): Life {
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
      livingGalaxy,
    },
    () => 0.5,
  );
  return {
    ...s,
    credits: 2000,
    currentPlanetId: 'coruscant',
    actionsRemaining: 3,
    stats: { ...s.stats, morale: 50 },
    relationships: [52, 80, 85].map((affinity, i) => ({
      id: 'r' + i,
      name: 'Lee',
      role: i === 0 ? 'Parent' : 'Friend',
      affinity,
      age: 42,
      species: 'human',
    })),
  };
}
const contact = (s: Life, id = 'r0') => contacts(s).find((p) => p.id === id)!;
function begin(s: Life, opening: Opening = 'listen', id = 'r0') {
  return liveLegend(s, { kind: 'start', id, dream: pitch(s, contact(s, id)), opening });
}
const next = (s: Life) =>
  advanceLegends(
    advanceMail({ ...s, age: s.age + 1, currentYear: s.currentYear + 1, actionsRemaining: 3 }),
  );
const protect = (s: Life) => liveLegend(s, { kind: 'resolve', decision: 'protect' });
const sell = (s: Life) => liveLegend(s, { kind: 'resolve', decision: 'sell' });
const load = (s: Life) => migrateCharacterState(JSON.parse(JSON.stringify(s)))!;

test('old saves start with no projects, then work and completion persist without duplicate charges', () => {
  const s = load(player()),
    orig = structuredClone(s);
  assert(!s.legends);
  const a = begin(s, 'work');
  assert.deepEqual(s, orig);
  assert.equal(a.actionsRemaining, 2);
  assert.equal(contact(a).bond, 56);
  assert.equal(begin(a, 'sponsor'), a);
  assert.equal(protect(a), a);
  const b = load(a);
  assert.deepEqual(b.legends, a.legends);
  const c = { ...next(b), actionsRemaining: 0 };
  const d = protect(c);
  assert.equal(d.actionsRemaining, 0);
  assert.equal(protect(d), d);
  assert.equal(begin(d), d);
  assert.equal(earned(d, a.legends!.active!.dream), true);
  assert.deepEqual(load(d).legends, d.legends);
  const later = next(d);
  assert.equal(later.stats.morale, d.stats.morale + 4);
  assert.equal(advanceLegends(later), later);
  assert.equal(next(later).stats.morale, later.stats.morale);
});

test('age, resources, pending choices and sandbox action rules govern both stages', () => {
  const s = player();
  for (const blocked of [
    { ...s, age: 5 },
    { ...s, alive: false },
    { ...s, pendingEventId: 'wait' },
    { ...s, actionsRemaining: 0 },
  ])
    assert.equal(begin(blocked, 'work'), blocked);
  const kid = { ...s, age: 6 };
  assert.equal(begin(kid, 'sponsor'), kid);
  const due = next(begin(kid));
  assert.equal(sell(due), due);
  const noAP = { ...due, actionsRemaining: 0 };
  assert.equal(protect(noAP), noAP);
  const free = protect({ ...noAP, sandboxRules: { unlimitedActions: true } });
  assert.equal(free.actionsRemaining, 0);
  assert.equal(free.legends?.history[0].ending, 'partners');
  const signed = begin(s, 'sponsor');
  assert.equal(signed.credits, s.credits + 300);
  const poor = { ...next(signed), credits: 599, actionsRemaining: 0 };
  assert.equal(protect(poor), poor);
  const paid = protect({ ...poor, credits: 600 });
  assert.equal(paid.credits, 0);
  assert.equal(paid.actionsRemaining, 0);
});

test('selling, backlash and making amends are distinct, one-time events', () => {
  const a = next(begin(player()));
  const b = sell(a),
    dream = b.legends!.history[0].dream;
  assert.equal(sell(b), b);
  assert.equal(b.credits, a.credits + 1200);
  assert(!earned(b, dream));
  assert.equal(contact(b).bond, 34);
  assert.match(outlook(b, contact(b)).memory, /took the money/);
  const fix = (s: Life) => liveLegend(s, { kind: 'repair', dream });
  assert.equal(fix(b), b);
  const c = next(b);
  assert.equal(c.stats.morale, b.stats.morale - 6);
  assert.equal(advanceLegends(c), c);
  for (const blocked of [
    { ...c, credits: 1199 },
    { ...c, actionsRemaining: 0 },
  ])
    assert.equal(fix(blocked), blocked);
  const d = fix(c);
  assert.equal(fix(d), d);
  assert.equal(d.credits, a.credits);
  assert.equal(d.actionsRemaining, c.actionsRemaining - 1);
  assert.equal(d.legends!.history[0].ending, 'repaired');
  assert(earned(d, dream));
  assert(outlook(d, contact(d)).trust);
});

test('choosing a trusted ally by ID debits only that person and leaves them a memory', () => {
  const a = { ...next(begin(player(), 'sponsor')), credits: 0, actionsRemaining: 0 };
  const ask = (id: string) => liveLegend(a, { kind: 'resolve', decision: 'ally', allyId: id });
  assert.equal(ask('r0'), a);
  assert.equal(ask('unknown'), a);
  const b = load(ask('r2'));
  assert.equal(b.legends!.history[0].allyId, 'r2');
  assert.equal(contact(b, 'r1').bond, 80);
  assert.equal(contact(b, 'r2').bond, 80);
  assert.equal(b.credits, 0);
  assert.equal(b.actionsRemaining, 0);
  assert.match(outlook(b, contact(b, 'r2')).memory, /came through/);
});

test('temperament, a kept promise, and a missed meeting change the decision', () => {
  const s = begin(player());
  const a = s.legends!.active!;
  const vote = (state: Life, temper: number, opening: Opening) =>
    legendGuide(state, { ...a, temper, opening }, contact(state)).vote;
  assert(!vote(s, 0, 'listen'));
  assert(vote(s, 1, 'work'));
  assert(!vote(s, 2, 'work'));
  const due = next(answer(s, 'r0', 'pledge'));
  const kept = answer(due, 'r0', 'kept');
  assert(vote(kept, 0, 'listen'));
  assert(vote(kept, 2, 'work'));
  assert(!vote(kept, 2, 'sponsor'));
  const missed = advanceMail({ ...due, age: due.age + 1 });
  assert(!vote(missed, 1, 'work'));
  const solo = next(next(begin(player(), 'sponsor')));
  assert.equal(solo.legends?.history[0].ending, 'independent');
  assert.equal(solo.credits, 2300);
  assert.equal(solo.actionsRemaining, 3);
});

test('both ways to simulate multiple years stop before a decision, and a missing lead closes the story', () => {
  const a = begin(player());
  for (const run of [runSmartYears, fastForwardYears]) {
    const b = run(a, 5, catalog, () => 0.99);
    assert.equal(b.yearsAdvanced, 1);
    assert.match(legendAlert(b.state)!, /Living Legends/);
    const held = run(b.state, 4, catalog, () => 0.99);
    assert.equal(held.yearsAdvanced, 0);
    assert.equal(held.state, b.state);
  }
  const lost = next({ ...a, relationships: a.relationships.slice(1) });
  assert.equal(lost.legends!.history[0].ending, 'lost');
  assert.equal(lost.legends?.active, undefined);
  assert.equal(legendAlert(lost), undefined);
});

function completed() {
  let s = player();
  for (const _ of dreams) s = next(protect(next(begin(s))));
  return s;
}
test('all eight stories are accessible without a new life or optional systems, and a child inherits each perk once', () => {
  const s = completed();
  assert.equal(new Set(s.legends!.history.map((c) => c.dream)).size, 8);
  assert.equal(begin(s), s);
  s.relationships.push({
    id: 'child',
    name: 'Kai',
    role: 'Child',
    age: 9,
    isChild: true,
    species: 'human',
    affinity: 90,
  });
  const heir = continueAsChild({ ...s, alive: false }, 'child', catalog, () => 0.5);
  assert(heir.success);
  const child = load(heir.state);
  assert.equal(child.legends!.history.length, 0);
  assert(!child.legends?.active);
  for (const dream of dreams) assert(earned(child, dream), stories[dream].title);
  const grand = inheritLegends({
    ...child,
    legends: { ...child.legends!, history: [{ ...s.legends!.history[0], ending: 'sold' }] },
  });
  assert.equal(grand!.inherited.length, 8);
  assert(earned({ ...child, legends: grand }, s.legends!.history[0].dream));
});

test('invalid projects, duplicate chapters and unknown contact keys are discarded during load', () => {
  const s = protect(next(begin(player()))),
    c = s.legends!.history[0];
  const restored = restoreLegends({
    ...s.legends!,
    active: c,
    history: [
      null as never,
      { ...c, dream: 'bad' as never },
      c,
      c,
      { ...c, ending: 'constructor' as never },
    ],
    rapport: { 'crew:0': 120, 'chief:3': 50, other: 80 },
  });
  assert.equal(restored?.history.length, 1);
  assert.equal(restored?.active, undefined);
  assert.deepEqual(restored?.rapport, { 'crew:0': 100 });
  assert.equal(restoreLegends({} as never), undefined);
});

const job = {
  id: 'army',
  title: 'Army Officer',
  rankLabel: 'Captain · Republic Army',
  rankTier: 2,
} as JobData;
function recover(s: Life, crew = 0) {
  let ship = perform(s, { do: 'board', site: 0, crew });
  for (let step = 0; step < 9 && ship.farshore?.mission?.logs !== 7; step++)
    ship = perform(ship, { do: 'assist' });
  assert.equal(ship.farshore?.mission?.logs, 7);
  return perform(ship, { do: 'resolve', choice: 0 });
}
const start = (s: Life, dream: Dream) =>
  liveLegend(s, { kind: 'start', opening: 'listen', id: 'r0', dream });
const share = (s: Life) => liveLegend(s, { kind: 'resolve', decision: 'community' });
const order = (s: Life, id: string) => {
  const r = worldMenu(s, catalog, 'Work', undefined, {
    kind: 2,
    name: 'Harbor',
    term: 1,
    price: 800,
    port: 'tatooine',
  }).perform(id);
  assert(r.success, r.message);
  return r.state;
};
const goals: Record<Dream, (s: Life) => Life> = {
  table: (s) => answer(next(answer(s, 'r0', 'pledge')), 'r0', 'kept'),
  voice: (s) => answer(s, 'r0', 'note'),
  rescue: (s) => serve({ ...s, currentJobId: job.id }, job, 0),
  route: (s) => dispatch(s, catalog, 'tatooine', loads[0], 'relief'),
  map: (s) => recover(s),
  forge: (s) => recover(s, 1),
  garden: (s) => perform(recover(s), { do: 'build', kind: 'Colony', name: 'Grove', site: 0 }),
  press: (s) => order(order(s, 'firm2'), 'sign'),
};
for (const dream of dreams)
  test(
    stories[dream].title +
      ' unlocks a distinct ending through play, then grants exactly one personal favor',
    () => {
      const s = start({ ...player(true), credits: 20000 }, dream);
      const untouched = structuredClone(s);
      const early = next(s);
      assert.equal(share(early), early);
      const met = goals[dream](s);
      assert.deepEqual(s, untouched);
      assert.equal(met.legends?.active?.goalAge, met.age);
      const due = load(met.age === s.age ? next(met) : met);
      const won = share(due);
      assert.equal(won.legends?.history[0].ending, 'community');
      assert(won.chronicle[0].body.includes(opportunities[dream].outcome));
      assert.equal(won.actionsRemaining, due.actionsRemaining);
      assert(earned(won, dream));
      assert.equal(share(won), won);
      const later = next(load(won));
      assert(later.chronicle[0].body.includes(opportunities[dream].echo));
      const favor = (life: Life) => liveLegend(life, { kind: 'favor', dream });
      assert.equal(favor(later), later);
      const used = favor({ ...later, actionsRemaining: 0 });
      assert.equal(used.actionsRemaining, 1);
      const after = load({ ...used, actionsRemaining: 0 });
      assert.equal(favor(after), after);
      assert.equal(unusedFavors({ ...won, legends: inheritLegends(won) }).length, 0);
    },
  );
test('prior activity, the wrong crew, ordinary freight and invalid actions cannot unlock a bonus ending', () => {
  const prior = start(answer(player(), 'r0', 'note'), 'voice');
  const route = start({ ...player(), credits: 50000 }, 'route');
  for (const s of [
    prior,
    recover(start(player(), 'forge'), 0),
    dispatch(route, catalog, 'tatooine', loads[0], 'fixed'),
    dispatch(route, catalog, 'coruscant', loads[0], 'relief'),
  ]) {
    assert.equal(s.legends!.active!.goalAge, undefined);
    const later = next(s);
    assert.equal(share(later), later);
  }
});
test('the eight family perks reach actual payouts, including existing Fleet Ace and spouse bonuses', () => {
  const base = player();
  const history = completed().legends!.history;
  const s = { ...base, legends: { history, inherited: history, rapport: {} } };
  const keep = (life: Life) => answer(next(answer(life, 'r0', 'pledge')), 'r0', 'kept');
  assert.equal(answer(s, 'r0', 'note').stats.morale - answer(base, 'r0', 'note').stats.morale, 3);
  const spouse = { ...s, relationships: s.relationships.map((r) => r.id==='r0'?{...r,role:'Spouse',married:true}:r) };
  assert.equal(keep(spouse).stats.morale - keep(base).stats.morale, 4);
  assert.equal(contact(keep(spouse)).bond, 67);
  assert.equal(
    serve({ ...s, currentJobId: job.id }, job, 1).promotionMerit! -
      serve({ ...base, currentJobId: job.id }, job, 1).promotionMerit!,
    2,
  );
  const withAce = (x: Life) => ({
    ...x,
    combatProgression: { ...x.combatProgression!, equippedPerkIds: ['ace_evasive_maneuvers'] },
  });
  const a = recover(withAce(base)),
    b = recover(withAce(s));
  assert.equal(b.credits - a.credits, 300);
  assert.equal(b.farshore!.alloy - a.farshore!.alloy, 1);
  assert.equal(welcome(b), 20);
  const f = { ...sectorFor(b), incident: 0 };
  f.sites[0]!.base = { tier: 1, residents: 20, kind: 'Colony', improvements: 0, name: 'Home' };
  assert.equal(
    perform({ ...b, farshore: f }, { do: 'respond', invest: false }).farshore!.sites[0]?.base
      ?.residents,
    40,
  );
  const fare = (life: Life) => quote(withAce(life), catalog, 'tatooine', loads[0])!;
  assert.equal(fare(s).fee, Math.max(60, fare(base).fee - 60));
  assert.equal(fare(base).fixed, fare(s).fixed);
  const firm = { kind: 2, product: 0, staff: 1, sites: 1, crisis: false, lastProfit: 0 };
  const bid = (life: Life) => tender(life, firm, office(life, catalog, firm), 1).limit;
  assert.equal(bid(s) - bid(base), 200);
});
test('salvage crew and executives are contacts and their bond survives reloads', () => {
  const base = { ...player(true), credits: 20000, actionsRemaining: 4 };
  assert(!contacts(base).some((p) => p.associate));
  const chief = order(order(base, 'firm2'), 'chief0');
  const crew = recover(chief, 1);
  assert.equal(crew.actionsRemaining, 1);
  for (const id of ['crew:1', 'chief:0']) {
    const before = contact(crew, id);
    const after = load(begin(crew, 'work', id));
    assert.equal(contact(after, id).bond, before.bond + 4);
    assert.equal(after.legends?.active?.id, id);
  }
});

test('delegation matches the forecast for all 144 combinations of project, opening, temperament and trust', () => {
  const s = player();
  let partners = 0,
    cases = 0;
  for (const dream of dreams)
    for (const opening of ['work', 'listen', 'sponsor'] as const)
      for (const temper of [0, 1, 2])
        for (const trusted of [false, true]) {
          const life = {
            ...s,
            relationships: s.relationships.map((r) => ({ ...r, affinity: trusted ? 90 : 50 })),
          };
          const due = next(liveLegend(life, { kind: 'start', id: 'r0', dream, opening }));
          const active = { ...due.legends!.active!, temper };
          const a = { ...due, legends: { ...due.legends!, active } };
          const expected =
            opening !== 'sponsor' &&
            (temper === 0
              ? trusted
              : temper === 1
                ? opening === 'work'
                : trusted && opening === 'work');
          assert.equal(legendGuide(a, active, contact(a)).vote, expected);
          const resolved = liveLegend(a, { kind: 'resolve', decision: 'delegate' });
          assert.equal(earned(resolved, dream), expected);
          assert.equal(resolved.actionsRemaining, a.actionsRemaining);
          assert.equal(resolved.credits, a.credits);
          if (expected) partners++;
          cases++;
        }
  assert.equal(cases, 144);
  assert.equal(partners, 40);
});
