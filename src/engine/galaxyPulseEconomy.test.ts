import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { BASE_CATALOG } from './catalog';
import { createCharacter } from './engine';
import { act, advanceGalaxy } from './galaxyPulse';
import { localShift } from './pulseModel';
import { advanceWinds } from './freight';
import { opening, planetEconomy } from './regions';
import { tickLivingGalaxy5Year, getLivingGalaxy5DashboardBrief, getLivingGalaxy5EconomyEffect } from './livingGalaxy5';
import { makeWorldCondition } from './livingGalaxy/world';
import { surroundings } from './reimagined';
import type { CharacterState as Life, GameCatalog } from './types';

const c: GameCatalog = {
  ...BASE_CATALOG,
  planets: JSON.parse(readFileSync('public/data/planets.json', 'utf8')),
};
const birth = createCharacter(c, {
  name: 'Tavi Oran', eraId: 'late_republic', startingYear: -49, startingAge: 0,
  homeworld: 'Ryloth', speciesId: 'human', factionId: 'independent_civilian',
  livingGalaxy: true, sandboxRules: { history: 'fixed' },
}, () => 0.5);
function life(seed: number, instability = 1): Life {
  const s: Life = structuredClone(birth);
  s.world!.seed = seed;
  s.activeSieges = [];
  s.galacticState!.activeCrises = [];
  s.livingGalaxy5 = undefined;
  s.sandboxRules = { ...s.sandboxRules, instability };
  s.winds = opening(s, c, true);
  return s;
}
function year(s: Life, market = true, catalog = c) {
  const next: Life = { ...s, currentYear: s.currentYear + 1, age: s.age + 1 };
  return advanceGalaxy(s, market ? advanceWinds(s, next, catalog) : next, catalog);
}

test('healthy sectors can boom or remain quiet, but cannot start a famine randomly', () => {
  let booms = 0;
  let quiet = 0;
  for (let seed = 1; seed <= 40; seed++) {
    const s = life(seed);
    s.winds = opening(s, c);
    const next = year(s, false);
    booms += next.world!.pulse!.ports.filter(v => v.kind === 'Boom').length;
    quiet += c.planets.length - next.world!.pulse!.ports.length;
    assert.ok(next.world!.pulse!.ports.every(v => v.kind === 'Boom'));
    assert.ok(!s.world?.pulse, 'Annual settlement must not mutate the source state.');
  }
  assert.ok(booms > 0 && quiet > booms * 25);
});

test('ambient world economy does not follow the player, or depend on catalog order', () => {
  for (let seed = 1; seed <= 20; seed++) {
    const s = life(seed);
    // Make a real scarcity backdrop so this comparison includes famine draws.
    for (const r of s.winds!.regions) {
      r.supply = 20;
      r.history = [24, 20];
    }
    const moved = { ...s, currentPlanetId: 'coruscant', world: { ...s.world!, home: 'coruscant' } };
    const normal = year(s, false).world!.pulse!.ports;
    assert.deepEqual(year(moved, false).world!.pulse!.ports, normal);
    assert.deepEqual(year(s, false, { ...c, planets: [...c.planets].reverse() }).world!.pulse!.ports, normal);
    assert.ok(year({ ...s, sandboxRules: { instability: 0, history: 'fixed' } }, false).world!.pulse!.ports.length === 0);
  }
});

test('persistent shortage is required for famine, and a famine expires into recovery then a quiet year', () => {
  const small: GameCatalog = { ...c, planets: c.planets.filter(v => v.id === 'ryloth') };
  let famine: Life | undefined;
  const regionName = small.planets[0].region;
  for (let seed = 1; seed <= 200; seed++) {
    const s = life(seed);
    const r = s.winds!.regions.find(v => v.name === regionName)!;
    r.supply = 20;
    r.history = [60, 20];
    assert.notEqual(localShift(year(s, false, small), 'ryloth'), 'Famine');
    r.history = [26, 20];
    const next = year(s, false, small);
    if (localShift(next, 'ryloth') === 'Famine') {
      famine = next;
      break;
    }
  }
  assert.ok(famine, 'A genuine sustained shortage should eventually become a famine.');
  const port = famine.world!.pulse!.ports.find(v => v.id === 'ryloth')!;
  assert.equal(port.source, 'regional-scarcity');
  assert.equal(port.until - famine.currentYear, 2);
  assert.ok(famine.holoNetNews?.some(v => v.headline === 'Famine on Ryloth' && v.summary.includes('critically low')));
  const normalCost = planetEconomy({ ...famine, world: { ...famine.world!, pulse: undefined } }, c, 'ryloth').cost;
  assert.ok(planetEconomy(famine, c, 'ryloth').cost > normalCost);
  let next = year(famine, false, small);
  assert.equal(localShift(next, 'ryloth'), 'Famine');
  next = year(next, false, small);
  assert.equal(localShift(next, 'ryloth'), 'Recovery');
  assert.ok(planetEconomy(next, c, 'ryloth').cost < normalCost);
  next = year(next, false, small);
  assert.equal(localShift(next, 'ryloth'), 'Recovery');
  next = year(next, false, small);
  assert.equal(localShift(next, 'ryloth'), undefined, 'Do not immediately replace a finished recovery.');
});

test('active wars override ambient capacity and natural recovery but preserve deliberate relief', () => {
  const s = life(10);
  s.age = 18;
  s.credits = 3000;
  s.actionsRemaining = 4;
  s.sandboxRules = { ...s.sandboxRules, history: 'free' };
  const otherPorts = c.planets.filter(v => v.id !== 'ryloth').slice(0, 15).map(v => ({
    id: v.id, kind: 'Boom' as const, until: s.currentYear + 3,
  }));
  s.world!.pulse = {
    year: s.currentYear, era: s.eraId, pacts: [], profiles: {}, reports: [], outbox: [],
    ports: [...otherPorts, { id: 'ryloth', kind: 'Recovery', until: s.currentYear + 2, source: 'natural-recovery' }],
  };
  s.galacticState!.activeCrises = [{
    id: 'active-blockade', templateId: 'test', title: 'Ryloth under blockade',
    summary: 'A live galactic crisis.', category: 'blockade', eraId: s.eraId,
    startedYear: s.currentYear, yearsElapsed: 1, totalYears: 4,
    challengerFactionId: 'hutt_cartel', defenderFactionId: 'galactic_republic',
    worldsAtStake: [{ planetId: 'ryloth', planetName: 'Ryloth' }],
    escalation: 70, playerStanceTakenThisYear: null, playerInterventionCount: 0,
  }];
  const blockaded = year(s, false);
  assert.equal(localShift(blockaded, 'ryloth'), 'Blockade');
  assert.equal(blockaded.world!.pulse!.ports.find(v => v.id === 'ryloth')?.source, 'active-blockade');
  assert.ok(blockaded.world!.pulse!.ports.length <= 16);

  // Relief must still work when a player intervenes in the real crisis.
  const aided = act(blockaded, c, 'aid/ryloth');
  assert.notEqual(aided, blockaded);
  assert.equal(localShift(aided, 'ryloth'), 'Recovery');
  assert.equal(aided.credits, blockaded.credits - 320);
  const next = year(aided, false);
  assert.equal(localShift(next, 'ryloth'), 'Recovery');

  // A current famine from older saves has no source field but is valid until its
  // original expiry; the new generator does not instantly delete it.
  const former = life(10);
  former.world!.pulse = {
    year: former.currentYear, era: former.eraId, pacts: [], profiles: {}, reports: [], outbox: [],
    ports: [{ id: 'ryloth', kind: 'Famine', until: former.currentYear + 2 }],
  };
  assert.equal(localShift(year(former, false), 'ryloth'), 'Famine');
});

test('blockade aftermath can cause famine without corrupting historical border controls', () => {
  const small: GameCatalog = { ...c, planets: c.planets.filter(v => v.id === 'ryloth') };
  let aftermath: Life | undefined;
  for (let seed = 1; seed <= 100; seed++) {
    const s = life(seed);
    s.sandboxRules = { ...s.sandboxRules, history: 'free' };
    s.winds = opening(s, c);
    s.world!.pulse = {
      year: s.currentYear, era: s.eraId, pacts: [], profiles: {}, reports: [], outbox: [],
      ports: [{ id: 'ryloth', kind: 'Blockade', until: s.currentYear + 1, source: 'finished-war' }],
    };
    const next = year(s, false, small);
    if (localShift(next, 'ryloth') === 'Famine') {
      aftermath = next;
      assert.deepEqual(next.galacticState?.planetControlOverrides, s.galacticState?.planetControlOverrides);
      break;
    }
  }
  assert.ok(aftermath, 'A recently lifted blockade can still leave food supply chains broken.');
  assert.equal(aftermath.world!.pulse!.ports.find(v => v.id === 'ryloth')?.source, 'blockade-aftermath');
});

test('ordinary new lives mostly experience quiet childhood under the actual annual pulse and freight engines', () => {
  let famines = 0, booms = 0, worldYears = 0, firstYearFamines = 0;
  let everFamine = 0;
  for (let seed = 1; seed <= 40; seed++) {
    let s = life(seed);
    const affected = new Set<string>();
    for (let i = 0; i < 10; i++) {
      s = year(s);
      for (const v of s.world!.pulse!.ports) {
        if (v.kind === 'Famine') {
          affected.add(v.id);
          famines++;
          if (i === 0) firstYearFamines++;
        } else if (v.kind === 'Boom') booms++;
      }
      worldYears += c.planets.length;
    }
    everFamine += affected.size;
  }
  const modeledLives = c.planets.length * 40;
  assert.ok(firstYearFamines / modeledLives < 0.01, 'Opening-year famine should be very rare.');
  assert.ok(everFamine / modeledLives < 0.15, 'Most childhoods should not see a famine.');
  assert.ok(famines / worldYears < 0.04, 'Famine cannot dominate the economy.');
  assert.ok(booms > 0, 'Positive economic changes still occur.');
  console.log('Pulse audit', { modeledLives, worldYears, firstYearFamines, everFamine, famines, booms });
});

test('legacy conditions retain quiet periods, and expired famine is not presented as an active local event', () => {
  const s = structuredClone(birth);
  const id = s.currentPlanetId;
  const condition = makeWorldCondition(id, 'Ryloth', 'famine', -53, 2,
    s.factionId, 'Independent', 'A blockade interrupted food shipments.');
  s.livingGalaxy5!.worldConditions[id] = condition;
  assert.equal(getLivingGalaxy5DashboardBrief(s, c).currentCondition, null);
  assert.equal(getLivingGalaxy5EconomyEffect(s).activeCondition, null);
  assert.equal(surroundings(s, c).local, undefined);
  const recovered = tickLivingGalaxy5Year(s, { ...s, age: 1, currentYear: -48 }, c, () => 0.8);
  assert.equal(recovered.livingGalaxy5!.worldConditions[id].kind, 'stable');
  const calm = recovered.livingGalaxy5!;
  const renewed = tickLivingGalaxy5Year(recovered, { ...recovered, age: 5, currentYear: calm.worldConditions[id].expiresYear }, c, () => 0.8);
  assert.equal(renewed.livingGalaxy5!.worldConditions[id].kind, 'stable');
  assert.equal(renewed.livingGalaxy5!.worldHistory.length, calm.worldHistory.length, 'Stable renewals should not create repeated news.');
});
