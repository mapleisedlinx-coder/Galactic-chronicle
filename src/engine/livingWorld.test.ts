import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { it } from 'node:test';
import { BASE_CATALOG } from './catalog';
import { createCharacter, ageUpYear, migrateCharacterState, checkJobEligibility } from './engine';
import { getGalacticMarketQuotes } from './galacticMarket';
import { launchUnknownRegionsExpedition, UNKNOWN_REGIONS_SECTORS_CATALOG } from './galacticSystems2To7';
import {
  activateWorld,
  applySandboxRules,
  careers,
  challengeCode,
  challengeOptions,
  evolveWorld,
  industries,
  inheritWorld,
  livingCostFactor,
  recordLeague,
  seeded,
  worldCatalog,
  worldIncome,
  worldPay,
  type Desk,
} from './livingWorld';
import { worldMenu } from './worldActions';
import type { CharacterState, GameCatalog, SandboxRulesConfig } from './types';

const catalog: GameCatalog = {
  ...BASE_CATALOG,
  planets: JSON.parse(readFileSync('public/data/planets.json', 'utf8')),
  jobs: JSON.parse(readFileSync('public/data/jobs_old_republic.json', 'utf8')),
};
function start(age = 21, rules: SandboxRulesConfig = {}): CharacterState {
  const s = createCharacter(
    catalog,
    {
      eraId: 'old_republic',
      speciesId: 'human',
      homeworld: 'Coruscant',
      name: 'Sam Voss',
      factionId: 'galactic_republic',
      forceSensitive: true,
      startingAge: age,
      sandboxRules: { startingCreditsOverride: 100000, ...rules },
    },
    seeded(45),
  );
  // Make the world seed independent of the wall-clock character ID.
  return activateWorld({ ...s, id: 'world-test', actionsRemaining: 40 });
}
function act(s: CharacterState, desk: Desk, id: string) {
  const result = worldMenu(s, catalog, desk).perform(id);
  assert.ok(result.success, id + ' ' + result.message);
  return result.state;
}
const next = (s: CharacterState) => ({ ...s, age: s.age + 1, currentYear: s.currentYear + 1 });
it('leaves older lives opt-in and keeps their relationships and credits', () => {
  const legacy = migrateCharacterState({ ...start(), world: undefined })!;
  assert.equal(evolveWorld(legacy, legacy, catalog), legacy);
  const s = activateWorld(legacy);
  assert.equal(s.credits, legacy.credits);
  assert.equal(s.relationships, legacy.relationships);
  assert.equal(s.world?.photos[0].age, s.age);
});
it('gates adult options and enforces a single childhood choice without mutating input', () => {
  const kid = start(8);
  const frozen = structuredClone(kid);
  const shared = act(kid, 'People', 'kind');
  assert.deepEqual(kid, frozen);
  assert.equal(worldMenu(shared, catalog, 'People').perform('bold').success, false);
  assert.equal(worldMenu(shared, catalog, 'Work').perform('job0').success, false);
  assert.equal(shared.actionsRemaining, kid.actionsRemaining - 1);
  assert.equal(shared.world!.traits[0], 1);
  assert.ok(act(kid, 'People', 'bold').world!.finds.includes('Fair ribbon'));
});
it('ties a grudge and a trait-gated apology into relationships and rivals', () => {
  const s = act(start(), 'People', 'vie0');
  const id = s.world!.people[0].id;
  assert.ok(s.rivals?.some((r) => r.id === id));
  assert.equal(worldMenu(next(s), catalog, 'People').perform('peace0').success, false);
  const supported = act(act(s, 'People', 'visit1'), 'People', 'visit2');
  const reconciled = act(next(supported), 'People', 'peace0');
  assert.equal(reconciled.rivals?.find((r) => r.id === id)?.status, 'allied');
  assert.equal(reconciled.world!.people[0].grudge, 0);
  assert.equal(
    reconciled.relationships.find((r) => r.id === id)?.affinity,
    reconciled.world!.people[0].bond,
  );
});
it('offers all occupations, advances through paid work and prevents double shifts', () => {
  for (let i = 0; i < careers.length; i++) {
    let s = act(start(), 'Work', 'job' + i);
    for (let n = 0; n < 6; n++) s = act(next(s), 'Work', 'gig');
    assert.equal(s.world!.rank, 2);
    assert.equal(worldMenu(s, catalog, 'Work').perform('premiere').success, false);
    assert.ok(worldIncome(s, s.world!) > 0);
  }
});
it('grows companies, resolves strikes and develops each parcel once a year', () => {
  let s = start(21, { startingCreditsOverride: 200000 });
  for (let i = 0; i < industries.length; i++) s = act(s, 'Work', 'firm' + i);
  s = act(s, 'Work', 'hire0');
  assert.equal(worldMenu(s, catalog, 'Work').perform('design0').success, false);
  s = act(next(s), 'Work', 'design0');
  s = act(next(s), 'Work', 'merge0');
  s.world!.firms[0].crisis = true;
  const before = worldIncome(s, s.world!);
  s = act(s, 'Work', 'settle0');
  assert.ok(worldIncome(s, s.world!) > before);
  for (let i = 1; i <= 5; i++) {
    s = act(next(s), 'Work', 'land');
    assert.equal(worldMenu(s, catalog, 'Work').perform('land').success, false);
  }
  assert.equal(s.world!.land[s.currentPlanetId], 5);
});
it('ties portfolio income into actual aging and moves pay, expenses and commodity quotes', () => {
  const s = start(21, { profession: 1, vocationRank: 1, instability: 0 });
  const baseline = structuredClone(s);
  baseline.world!.role = -1;
  baseline.world!.rank = 0;
  const paid = ageUpYear(s, catalog, seeded(20)),
    plain = ageUpYear(baseline, catalog, seeded(20));
  assert.equal(paid.credits - plain.credits, worldIncome(s, s.world!));
  assert.equal(paid.world!.lastDelta?.credits, paid.credits - s.credits);
  const open = getGalacticMarketQuotes(s, catalog);
  s.world!.climate = 2;
  assert.ok(getGalacticMarketQuotes(s, catalog).some((q, i) => q.unitPrice > open[i].unitPrice));
  assert.ok(worldPay(s) < 1 && livingCostFactor(s) > 1);
  assert.ok(
    livingCostFactor(start(21, { difficulty: 'survival' })) >
      livingCostFactor(start(21, { difficulty: 'casual' })),
  );
});
it('links friendships, secrets, a council vote and a charter to planetary control', () => {
  let s = act(start(), 'People', 'visit1');
  s = act(next(s), 'People', 'secret1');
  s = act(s, 'Council', 'ally' + s.world!.people[1].id);
  for (const a of ['expose', 'canvass', 'vote', 'found']) s = act(s, 'Council', a);
  assert.ok(s.world!.office);
  const historical = { ...s, sandboxRules: { history: 'fixed' as const } };
  assert.equal(worldMenu(historical, catalog, 'Council').perform('referendum').success, false);
  s = act(s, 'Council', 'referendum');
  assert.equal(s.galacticState?.planetControlOverrides[s.currentPlanetId], 'player_union');
  assert.ok(worldCatalog(catalog, s.world!.faction).factions.some((f) => f.id === 'player_union'));
});
it('only allows government collapse in an open timeline and keeps previous map snapshots intact', () => {
  const s = start(21, { history: 'free', instability: 3 });
  s.world!.office = true;
  s.world!.votes = 80;
  const a = act(s, 'Council', 'sanction-sith_empire');
  const old = structuredClone(a);
  let changed: CharacterState | undefined;
  for (let i = 1; i < 150; i++) {
    const after = { ...next(a), currentYear: a.currentYear + i };
    const fixed = { ...after, sandboxRules: { history: 'fixed' as const, instability: 3 } };
    assert.equal(evolveWorld(a, fixed, catalog).world!.collapsed.length, 0);
    const b = evolveWorld(a, after, catalog);
    if (b.world!.collapsed.length) {
      changed = b;
      break;
    }
  }
  assert.ok(changed);
  assert.deepEqual(a, old);
  const fallen = changed.world!.collapsed[0];
  const planet = catalog.planets.find((p) => p.controlling_faction_by_era[s.eraId] === fallen)!;
  assert.ok(planet && changed.galacticState?.planetControlOverrides[planet.id]);
  assert.equal(
    checkJobEligibility(changed, { ...catalog.jobs[0], faction: fallen }, catalog).eligible,
    false,
  );
});
it('resumes a survey after migration, enforces route adjacency and banks discoveries once', () => {
  let s = act(start(), 'Frontier', 'launch1');
  assert.equal(
    launchUnknownRegionsExpedition(next(s), UNKNOWN_REGIONS_SECTORS_CATALOG[0].id).success,
    false,
  );
  const v = s.world!.survey!;
  v.map[0][0] = 'Derelict';
  v.map[1][1] = 'Ruins';
  v.map[2][1] = 'Relay';
  v.map[3][1] = 'Grove';
  s = act(s, 'Frontier', 'move0');
  assert.equal(worldMenu(s, catalog, 'Frontier').perform('move2').success, false);
  s = migrateCharacterState(JSON.parse(JSON.stringify(s)))!;
  assert.equal(s.world!.survey!.cargo, 950);
  s = act(s, 'Frontier', 'move1');
  assert.equal(worldMenu(s, catalog, 'Frontier').perform('move1').success, false);
  s = act(s, 'Frontier', 'solve' + 5 * s.world!.survey!.puzzle!);
  s = act(act(s, 'Frontier', 'move1'), 'Frontier', 'move1');
  const cash = s.credits;
  s = act(s, 'Frontier', 'dock');
  assert.ok(s.credits >= cash + 2500);
  assert.equal(s.world!.trips, 1);
  assert.equal(s.world!.species.length, 1);
  assert.equal(s.world!.finds.length, 1);
  assert.equal(s.world!.clues.length, 1);
  assert.equal(worldMenu(s, catalog, 'Frontier').perform('dock').success, false);
  assert.equal(worldMenu(s, catalog, 'Frontier').perform('auto').success, false);
});
it('does not reward aborted surveys or cargo lost to an emergency evacuation', () => {
  const s = act(start(), 'Frontier', 'launch0');
  assert.equal(act(s, 'Frontier', 'dock').world!.trips, 0);
  s.world!.survey!.hull = 1;
  const evacuated = act(s, 'Frontier', 'move1');
  assert.equal(evacuated.world!.survey, undefined);
  assert.equal(evacuated.credits, s.credits);
  assert.equal(evacuated.stats.health, s.stats.health - 6);
});
it('makes the investigation answerable once and awards a title', () => {
  let s = start();
  s.world!.traits[2] = 3;
  for (let i = 0; i < 3; i++) s = act(next(s), 'Frontier', 'research');
  s = act(s, 'Frontier', 'answer0');
  assert.equal(worldMenu(s, catalog, 'Frontier').perform('answer1').success, false);
  s = act(next(s), 'Frontier', 'answer1');
  assert.ok(s.world!.badges.includes('Signal keeper'));
  assert.equal(worldMenu(next(s), catalog, 'Frontier').perform('answer1').success, false);
});
it('counts real races only once and closes the sponsor contract after four rounds', () => {
  let s = act(act(start(), 'League', 'sponsor1'), 'League', 'mobquet_flare_s');
  const raced = act(s, 'League', 'race');
  assert.equal(raced.world!.league.round, 1);
  assert.equal(worldMenu(raced, catalog, 'League').perform('race').success, false);
  s.world!.wishes = [6, 0, 2, 9];
  const cash = s.credits;
  for (let i = 0; i < 4; i++) s = recordLeague(next(s), true, true);
  assert.equal(s.world!.league.titles, 1);
  assert.equal(s.world!.league.sponsor, 0);
  assert.equal(s.credits, cash + 10500);
  assert.ok(s.world!.completed.includes(6));
});
it('passes the archive and assets to heirs and splits a contested estate', () => {
  const s = act(act(start(), 'Work', 'firm0'), 'Legacy', 'photo');
  s.world!.succession = 'a';
  s.world!.people[0].house = 'House Fen';
  const heir = start(18, { challenge: 15 });
  const chosen = inheritWorld(s, heir, 'a'),
    other = inheritWorld(s, heir, 'b');
  assert.equal(chosen.world!.firms.length, 1);
  assert.equal(other.world!.firms.length, 0);
  assert.equal(chosen.world!.challenge, undefined);
  assert.equal(other.world!.people[0].house, 'House Fen');
  assert.equal(other.world!.ancestors[0].name, s.name);
  assert.ok(other.world!.photos.length > s.world!.photos.length);
});
it('honors custom limits, extra lives and Ironman at the commit boundary', () => {
  const s = start(21, { extraLives: true, unlimitedActions: true, lifespan: 90, forcePotential: 80 });
  assert.equal(s.lifespanMax, 90);
  assert.equal(s.statProfile?.caps.forceLevel, 80);
  const dead = { ...s, alive: false, actionsRemaining: 0 };
  const saved = applySandboxRules(dead);
  assert.equal(saved.actionsRemaining, s.maxActionsPerYear);
  assert.equal(saved.credits, 80000);
  assert.ok(saved.alive);
  assert.equal(
    applySandboxRules({ ...dead, sandboxRules: { ...dead.sandboxRules, ironman: true } }).alive,
    false,
  );
});
it('replays the same challenge start and freezes the result at year ten or death', () => {
  assert.equal(challengeOptions('GC4-invalid', catalog), null);
  const make = () =>
    createCharacter(
      catalog,
      { ...challengeOptions('GC4-4217', catalog)!, livingGalaxy: true },
      seeded(4217),
    );
  const a = make(),
    b = make();
  assert.deepEqual(a.stats, b.stats);
  assert.deepEqual(a.world, b.world);
  assert.equal(a.credits, 12000);
  assert.equal(challengeCode(a.world!), 'GC4-4217');
  assert.ok(evolveWorld(a, { ...a, alive: false }, catalog).world!.finalScore != null);
  assert.ok(applySandboxRules({ ...a, alive: false }).world!.finalScore != null);
  let s = a;
  for (let i = 0; i < 10; i++) s = evolveWorld(s, next(s), catalog);
  assert.match(challengeCode(s.world!), /^GC4-4217-\d+$/);
  const after = evolveWorld(s, { ...next(s), credits: 200000 }, catalog);
  assert.equal(challengeCode(after.world!), challengeCode(s.world!));
});
