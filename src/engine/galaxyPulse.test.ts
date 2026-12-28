import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { BASE_CATALOG } from './catalog';
import {
  ageUpYear,
  createCharacter,
  migrateCharacterState,
  commitCrimeSidegig,
  getAnnualEconomyBreakdown,
} from './engine';
import { act, options, advanceGalaxy, invokeSeal, openingPassage } from './galaxyPulse';
import { position, localShift } from './pulseModel';
import { localEconomy } from './regions';
import { getGalacticMarketQuotes } from './galacticMarket';
import { inheritWorld, evolveWorld } from './livingWorld';
import { getHoloNetNewsHistory } from './holoNetNews';
import type { CharacterState as Life, GameCatalog } from './types';

const c: GameCatalog = {
  ...BASE_CATALOG,
  planets: JSON.parse(readFileSync('public/data/planets.json', 'utf8')),
  jobs: JSON.parse(readFileSync('public/data/jobs_late_republic.json', 'utf8')),
};
const make = () =>
  openingPassage(
    createCharacter(
      c,
      {
        name: 'Tavi Oran',
        eraId: 'late_republic',
        startingYear: -49,
        startingAge: 21,
        homeworld: 'Ryloth',
        speciesId: 'human',
        factionId: 'independent_civilian',
        livingGalaxy: true,
        sandboxRules: { challenge: 12345 },
      },
      () => 0.5,
    ),
    c,
  );
const reload = (s: Life) => migrateCharacterState(JSON.parse(JSON.stringify(s)))!;
const step = (s: Life, by = 1) =>
  advanceGalaxy(s, { ...s, currentYear: s.currentYear + by, age: s.age + by, actionsRemaining: 3 }, c);
const choice = (id: string) => act(make(), c, id);

test('Ryloth seat, forged pass and sale are exclusive, guarded and published once after the turn', () => {
  const s = make();
  assert.equal(s.age, 21);
  assert.equal(s.currentPlanetId, 'ryloth');
  for (const bad of [
    { ...s, age: 17 },
    { ...s, alive: false },
    { ...s, pendingEventId: 'x' },
    { ...s, actionsRemaining: 0 },
    { ...s, credits: 239 },
    { ...s, world: undefined },
  ])
    assert.equal(act(bad, c, 'seat'), bad);
  for (const id of ['seat', 'forge', 'sell']) {
    const sent = act(s, c, id),
      saved = reload(sent);
    assert.equal(saved.actionsRemaining, s.actionsRemaining - 1);
    assert.equal(saved.credits, s.credits + (id === 'sell' ? 650 : id === 'seat' ? -240 : 0));
    assert.equal(saved.galactic_heat, (s.galactic_heat ?? 0) + (id === 'forge' ? 12 : 0));
    assert.equal(act(saved, c, 'sell'), saved);
    assert.ok(!getHoloNetNewsHistory(saved, c).some((v) => v.id.startsWith('pulse/')));
    const end = ageUpYear(saved, c, () => 0.5);
    const news = getHoloNetNewsHistory(end, c);
    assert.ok(news.some((v) => v.headline.includes(s.name) && v.year === s.currentYear));
    assert.equal(end.world?.pulse?.outbox.length, 0);
    assert.equal(advanceGalaxy(saved, end, c), end);
    assert.equal(step(end).holoNetNews?.filter((v) => v.id === 'pulse/-49/' + id).length, 1);
  }
  assert.ok(!s.world!.pulse);
  const legacy = { ...s, world: undefined };
  assert.ok(!step(legacy).world);
});
test('three, ten and twenty-five year callbacks persist across save and inheritance with an optional grant and testimony', () => {
  const first = step(choice('seat'), 3);
  assert.equal(first.world!.pulse!.story!.chapter, 1);
  const granted = act(first, c, 'grant');
  assert.equal(granted.credits, first.credits - 400);
  assert.equal(act(granted, c, 'grant'), granted);
  const child = inheritWorld(granted, { ...make(), name: 'Ash Oran', currentYear: granted.currentYear });
  assert.equal(child.world?.pulse?.story?.author, 'Tavi Oran');
  const ten = step(reload(child), 7);
  assert.equal(ten.world!.pulse!.story!.chapter, 2);
  const sworn = act(ten, c, 'testify');
  assert.equal(sworn.galactic_heat, 6);
  const final = step(reload(sworn), 15);
  assert.equal(final.world?.pulse?.story?.chapter, 3);
  assert.equal(final.world!.votes, ten.world!.votes + 15);
  assert.equal(final.galactic_heat, 0);
  assert.equal(step(final).world!.votes, final.world!.votes);
  assert.equal(granted.world!.pulse!.story!.chapter, 1);
  const sold = step(choice('sell'), 25);
  assert.equal(sold.galactic_heat, 18);
  assert.equal(invokeSeal(sold, 'test'), undefined);
  const reformed = step(act(step(choice('sell'), 10), c, 'testify'), 15);
  assert.equal(reformed.galactic_heat, 0);
});
test('a senator can avert one actual side-job sentence, never a death or a second arrest', () => {
  const ready = reload(step(choice('forge'), 25));
  const busted = (s: Life) => {
    const rolls = [0.999, 0.999, 0];
    return commitCrimeSidegig(s, 'crime_pickpocket', c, 0, () => rolls.shift() ?? 0.5);
  };
  const result = busted(ready);
  assert.equal(result.success, false);
  assert.match(result.message, /Seli Varo/);
  assert.ok(!result.state.prison);
  assert.equal(result.state.actionsRemaining, ready.actionsRemaining - 1);
  assert.equal(result.state.credits, ready.credits);
  assert.ok(busted(reload(result.state)).state.prison);
  const child = inheritWorld(result.state, { ...make(), currentYear: result.state.currentYear });
  assert.equal(invokeSeal(child, 'test'), undefined);
  const lethal = { ...c, crimes: c.crimes.map((v) => ({ ...v, deathChanceOnFail: 1 })) };
  assert.equal(commitCrimeSidegig(ready, 'crime_pickpocket', lethal, 0, () => 0.999).state.alive, false);
});
test('the same contacts keep their IDs, rise through careers and can spend their own savings', () => {
  let s = make();
  const v = s.world!.people[1];
  const id = 'back/' + v.id;
  const backed = act(s, c, id);
  assert.equal(backed.relationships.filter((r) => r.id === v.id).length, 1);
  assert.equal(backed.world!.people[1].rank, 1);
  assert.equal(act(backed, c, id), backed);
  assert.equal(v.rank, 0);
  s = reload(ageUpYear(backed, c, () => 0.5));
  assert.equal(s.world!.people[1].age, 22);
  s.world!.people[1].savings = 400;
  const gift = act(s, c, 'ask/' + v.id);
  assert.equal(gift.credits, s.credits + 300);
  assert.equal(gift.world!.people[1].savings, 100);
  assert.equal(gift.relationships.find((r) => r.id === v.id)?.affinity, gift.world!.people[1].bond);
  assert.equal(act(gift, c, id), gift);
  let life = gift;
  for (let i = 0; i < 25; i++) {
    const next = evolveWorld(life, { ...life, currentYear: life.currentYear + 1, age: life.age + 1 }, c);
    life = advanceGalaxy(life, next, c);
  }
  assert.equal(life.world!.people[0].rank, 5);
  assert.equal(position(life.world!.people[0]), 'Senator');
  assert.equal(life.world!.people[1].age, 47);
  assert.equal(
    life.relationships.find((r) => r.id === v.id)?.occupation,
    position(life.world!.people[1]),
  );
  assert.ok(life.world!.pulse!.reports.length <= 24);
  assert.ok(life.holoNetNews!.length <= 28);
  assert.ok(life.world!.pulse!.profiles['rel:' + life.relationships[0].id]);
});
test('local relief affects annual forecasts and market quotes, consumes one turn action and expires', () => {
  const s = choice('seat');
  s.world!.pulse!.ports = [{ id: 'ryloth', kind: 'Famine', until: -46 }];
  const saved = reload(s);
  assert.equal(localShift(saved), 'Famine');
  const relief = act(saved, c, 'aid/ryloth');
  assert.equal(localShift(relief), 'Recovery');
  assert.equal(relief.credits, saved.credits - 320);
  assert.equal(relief.actionsRemaining, saved.actionsRemaining - 1);
  assert.equal(localEconomy(saved, c).cost - localEconomy(relief, c).cost, 20);
  assert.ok(getAnnualEconomyBreakdown(relief, c).net > getAnnualEconomyBreakdown(saved, c).net);
  const a = getGalacticMarketQuotes(saved, c),
    b = getGalacticMarketQuotes(relief, c);
  assert.ok(a.some((v, i) => !v.def.illegal && v.unitPrice > b[i].unitPrice));
  assert.ok(a.every((v, i) => !v.def.illegal || v.unitPrice === b[i].unitPrice));
  assert.equal(act(relief, c, 'aid/ryloth'), relief);
  assert.equal(localShift({ ...relief, currentYear: -47 }), undefined);
  assert.equal(localShift({ ...saved, currentPlanetId: 'coruscant' }), undefined);
});
test('new treaties never change player pacts, and betrayal opens a playable war that can end in a truce', () => {
  const first = step(make());
  const action = options(first, c).find((v) => v.id.startsWith('broker/'))!;
  const treaty = act(first, c, action.id);
  assert.ok(treaty.world!.pulse!.pacts.some((v) => v.stance === 'Alliance'));
  assert.equal(act(treaty, c, action.id), treaty);
  assert.deepEqual(treaty.galacticState!.diplomaticPacts, first.galacticState!.diplomaticPacts);
  let war: Life | undefined;
  for (let i = 1; i <= 30 && !war; i++) {
    const check = structuredClone(treaty);
    check.world!.seed = i;
    const next = step(check, 4);
    if (next.galacticState?.activeCrises?.some((v) => v.id.startsWith('pulse/'))) war = next;
  }
  assert.ok(war);
  const conflict = war.galacticState!.activeCrises!.find((v) => v.id.startsWith('pulse/'))!;
  assert.equal(localShift(war, conflict.worldsAtStake[0].planetId), 'Blockade');
  assert.ok(war.world!.pulse!.pacts.some((v) => v.broken && v.stance === 'War'));
  const truce = step({ ...war, galacticState: { ...war.galacticState!, activeCrises: [] } });
  assert.ok(truce.world!.pulse!.pacts.some((v) => v.stance === 'Truce'));
  const locked = step({ ...treaty, sandboxRules: { history: 'fixed' } }, 4);
  assert.equal(locked.world!.pulse!.pacts.length, 0);
  assert.equal(locked.galacticState!.activeCrises?.length ?? 0, 0);
  const calm = step({ ...treaty, sandboxRules: { instability: 0 } });
  assert.equal(calm.world!.pulse!.ports.length, 0);
  assert.equal(calm.world!.pulse!.pacts.length, 0);
});
test('seeded politics repeat, damaged optional archives are contained and era changes clear stale agreements', () => {
  const st = make();
  const a = step(st),
    b = step(st);
  assert.deepEqual(a.world!.pulse, b.world!.pulse);
  const bad = structuredClone(a);
  Object.assign(bad.world!.pulse!, {
    story: { choice: 'error' },
    ports: [null],
    profiles: { 'rel:1': false },
    outbox: [1],
  });
  const safe = reload(bad);
  assert.equal(safe.world?.pulse?.story, undefined);
  assert.deepEqual(safe.world?.pulse?.ports, []);
  assert.deepEqual(safe.world?.pulse?.profiles, {});
  const other = step({ ...a, eraId: 'new_republic' });
  assert.ok(other.world!.pulse!.pacts.every((v) => v.since === other.currentYear));
  assert.equal(other.world!.pulse!.era, 'new_republic');
});
test('each friend can spend one career favor and holds it until the right moment', () => {
  for (const career of ['Navy', 'Politics', 'Underworld', 'Trade', 'Science']) {
    const s = choice('seat'),
      v = s.world!.people[0];
    v.career = career;
    v.rank = 3;
    v.grudge = 29;
    s.galactic_heat = 30;
    const id = 'favor/' + v.id;
    if (career === 'Navy' || career === 'Science')
      s.world!.pulse!.ports = [
        { id: 'ryloth', kind: career === 'Navy' ? 'Blockade' : 'Famine', until: -47 },
      ];
    assert.equal(act(s, c, id), s);
    v.bond = 75;
    const result = act(s, c, id);
    assert.equal(result.actionsRemaining, s.actionsRemaining - 1);
    assert.equal(result.world!.people[0].favorYear, s.currentYear);
    if (career === 'Politics') assert.equal(result.world!.votes, s.world!.votes + 20);
    else if (career === 'Underworld') assert.equal(result.galactic_heat, 10);
    else assert.equal(localShift(result), career === 'Trade' ? 'Boom' : 'Recovery');
    const next = step(reload(result));
    assert.equal(act(next, c, id), next);
  }
});
test('an occupation follows actual border outcomes and can give way to a revolution', () => {
  let revolts = 0;
  for (let seed = 1; seed <= 12; seed++) {
    const s = make();
    s.world!.seed = seed;
    const result = advanceGalaxy(
      s,
      {
        ...s,
        currentYear: -48,
        galacticState: {
          ...s.galacticState!,
          crisisHistory: [
            {
              id: 'transfer',
              title: 'Ryloth',
              eraId: s.eraId,
              startedYear: -51,
              resolvedYear: -48,
              winnerFactionId: 'hutt_cartel',
              loserFactionId: 'galactic_republic',
              outcomeType: 'annexed',
              summary: 'Ryloth changes hands',
              flippedWorlds: [
                {
                  planetId: 'ryloth',
                  planetName: 'Ryloth',
                  fromFactionId: 'galactic_republic',
                  toFactionId: 'hutt_cartel',
                },
              ],
            },
          ],
        },
      },
      c,
    );
    assert.equal(localShift(result), 'Occupation');
    if (localShift(step(result, 2)) === 'Revolution') revolts++;
  }
  assert.ok(revolts > 0 && revolts < 12);
});
