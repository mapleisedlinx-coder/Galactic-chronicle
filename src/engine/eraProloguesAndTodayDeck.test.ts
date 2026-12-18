import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { BASE_CATALOG } from './catalog';
import {
  ageUpYear,
  applyEraPrologueCarryoversOnAgeUp,
  buildTodayPriorityDeck,
  createCharacter,
  getActiveEraPrologue,
  getAllEraPrologues,
  getPendingEraPrologueCarryovers,
  migrateCharacterState,
  resolveEraPrologueCareerLens,
  resolveEraPrologueChoice,
  setPinnedTodayGoal,
} from './engine';
import type { CharacterState, GameCatalog } from './types';

function loadTestCatalog(): GameCatalog {
  return {
    ...BASE_CATALOG,
    planets: JSON.parse(readFileSync('public/data/planets.json', 'utf8')),
    jobs: [
      ...JSON.parse(readFileSync('public/data/jobs_clone_wars.json', 'utf8')),
      ...JSON.parse(readFileSync('public/data/jobs_age_of_rebellion.json', 'utf8')),
      ...JSON.parse(readFileSync('public/data/jobs_new_republic.json', 'utf8')),
      ...JSON.parse(readFileSync('public/data/jobs_rise_of_first_order.json', 'utf8')),
    ],
  };
}

function makeTestChar(
  eraId: string,
  year: number,
  overrides: Partial<CharacterState> = {}
): { state: CharacterState; catalog: GameCatalog } {
  const catalog = loadTestCatalog();
  const created = createCharacter(
    catalog,
    {
      name: 'Kaelen Voss',
      speciesId: 'human',
      eraId,
      startingYear: year,
      startingAge: 26,
      factionId: 'independent_civilian',
      homeworld: 'Corellia',
    },
    () => 0.5
  );
  const state: CharacterState = {
    ...created,
    age: 26,
    currentYear: year,
    credits: 12000,
    actionsRemaining: 4,
    ...overrides,
  };
  return { state, catalog };
}

describe('Era Prologues (Order 66, Endor, Yuuzhan Vong, Starkiller)', () => {
  it('loads all 4 canonical turning-point prologues with 6 career lenses each', () => {
    const prologues = getAllEraPrologues();
    assert.equal(prologues.length, 4);
    const ids = prologues.map((p) => p.id);
    assert.deepEqual(ids, [
      'order_66_19bby',
      'endor_4aby',
      'yuuzhan_vong_25aby',
      'starkiller_34aby',
    ]);
    for (const p of prologues) {
      assert.equal(p.choices.length, 3, `Expected 3 choices for ${p.id}`);
      assert.ok(p.careerBriefings.jedi_force);
      assert.ok(p.careerBriefings.senator_diplomat);
      assert.ok(p.careerBriefings.military_officer);
      assert.ok(p.careerBriefings.courier_spacer);
      assert.ok(p.careerBriefings.underworld_intel);
      assert.ok(p.careerBriefings.civilian);
    }
  });

  it('activates the exact turning-point prologue in -19, 4, 25, and 34', () => {
    const cases: Array<[string, number, string]> = [
      ['clone_wars', -19, 'order_66_19bby'],
      ['age_of_rebellion', 4, 'endor_4aby'],
      ['new_republic', 25, 'yuuzhan_vong_25aby'],
      ['rise_of_first_order', 34, 'starkiller_34aby'],
    ];

    for (const [eraId, year, expectedId] of cases) {
      const { state, catalog } = makeTestChar(eraId, year);
      const active = getActiveEraPrologue(state, catalog);
      assert.ok(active, `Expected active prologue in year ${year}`);
      assert.equal(active.prologue.id, expectedId);
    }
  });

  it('tailors Order 66 briefing and choice labels across careers (Jedi vs Senator vs Courier)', () => {
    const { state: base, catalog } = makeTestChar('clone_wars', -19);

    const senatorJob = catalog.jobs.find((j) => /senat|diplomat|aide|governor/i.test(j.title));
    const courierJob = catalog.jobs.find((j) => /courier|pilot|freighter|smuggler|spacer/i.test(j.title));

    const jediState: CharacterState = {
      ...base,
      forceSensitive: true,
      forceLevel: 50,
      factionId: 'jedi_order',
    };
    const senatorState: CharacterState = {
      ...base,
      forceSensitive: false,
      currentJobId: senatorJob?.id ?? null,
    };
    const courierState: CharacterState = {
      ...base,
      forceSensitive: false,
      currentJobId: courierJob?.id ?? null,
      ownedStarshipIds: ['yt_1300'],
    };

    assert.equal(resolveEraPrologueCareerLens(jediState, catalog), 'jedi_force');
    assert.equal(resolveEraPrologueCareerLens(senatorState, catalog), 'senator_diplomat');
    assert.equal(resolveEraPrologueCareerLens(courierState, catalog), 'courier_spacer');

    const jediView = getActiveEraPrologue(jediState, catalog);
    const senatorView = getActiveEraPrologue(senatorState, catalog);
    const courierView = getActiveEraPrologue(courierState, catalog);

    assert.ok(jediView && senatorView && courierView);
    assert.notEqual(jediView.tailoredBriefing, senatorView.tailoredBriefing);
    assert.notEqual(senatorView.tailoredBriefing, courierView.tailoredBriefing);
    assert.notEqual(jediView.choices[0].displayLabel, courierView.choices[0].displayLabel);
  });

  it('records choice immediately, queues carryover for next year, fires carryover exactly once, and persists across migration', () => {
    const { state, catalog } = makeTestChar('clone_wars', -19, {
      ownedStarshipIds: ['yt_1300'],
      credits: 9000,
    });

    const active = getActiveEraPrologue(state, catalog);
    assert.ok(active);
    const firstChoice = active.choices[0];

    const res = resolveEraPrologueChoice(state, active.prologue.id, firstChoice.id, catalog);
    assert.equal(res.success, true);

    // Same year should no longer offer the prologue again
    assert.equal(getActiveEraPrologue(res.state, catalog), null);

    // Carryover should be queued for -18 (18 BBY)
    const pending = getPendingEraPrologueCarryovers(res.state);
    assert.equal(pending.length, 1);
    assert.equal(pending[0].prologueId, 'order_66_19bby');
    assert.equal(pending[0].carryoverYear, -18);
    assert.equal(pending[0].carryoverApplied, false);

    // Round-trip through migrateCharacterState
    const migrated = migrateCharacterState(JSON.parse(JSON.stringify(res.state)));
    assert.ok(migrated);
    assert.equal(getPendingEraPrologueCarryovers(migrated).length, 1);

    // Fire carryover on opening year (-18)
    const carried = applyEraPrologueCarryoversOnAgeUp(migrated, -18);
    assert.equal(getPendingEraPrologueCarryovers(carried).length, 0);
    assert.equal(carried.eraPrologueDecisions?.order_66_19bby?.carryoverApplied, true);
    const carryoverLogs = carried.chronicle.filter((l) => l.id.startsWith('prologue_carry_'));
    assert.equal(carryoverLogs.length, 1);

    // Idempotency: calling again on -18 or -17 must NOT duplicate logs or effects
    const creditsAfterCarry = carried.credits;
    const carriedAgain = applyEraPrologueCarryoversOnAgeUp(carried, -17);
    assert.equal(carriedAgain.credits, creditsAfterCarry);
    assert.equal(
      carriedAgain.chronicle.filter((l) => l.id.startsWith('prologue_carry_')).length,
      1
    );
  });

  it('automatically applies queued carryover during full ageUpYear transition', () => {
    const { state, catalog } = makeTestChar('age_of_rebellion', 4, {
      credits: 15000,
    });
    const active = getActiveEraPrologue(state, catalog);
    assert.ok(active);
    const resolved = resolveEraPrologueChoice(
      state,
      active.prologue.id,
      active.choices[0].id,
      catalog
    );
    assert.equal(resolved.success, true);

    const aged = ageUpYear(resolved.state, catalog, () => 0.5);
    assert.equal(aged.currentYear, 5);
    assert.equal(aged.eraPrologueDecisions?.endor_4aby?.carryoverApplied, true);
    assert.ok(
      aged.chronicle.some((entry) => entry.id.startsWith('prologue_carry_')),
      'Expected Endor carryover chronicle entry to fire in 5 ABY'
    );
  });
});

describe('Interactive Today Priority Deck', () => {
  it('always returns between 4 and 6 priority cards for living characters across life stages', () => {
    const catalog = loadTestCatalog();

    // Youth character
    const youth = createCharacter(
      catalog,
      {
        name: 'Talia Wren',
        speciesId: 'human',
        eraId: 'clone_wars',
        startingYear: -22,
        startingAge: 10,
        factionId: 'galactic_republic',
        homeworld: 'Corellia',
      },
      () => 0.5
    );
    const youthDeck = buildTodayPriorityDeck(youth, catalog);
    assert.ok(
      youthDeck.cards.length >= 4 && youthDeck.cards.length <= 6,
      `Youth deck had ${youthDeck.cards.length} cards`
    );

    // Adult character
    const { state: adult } = makeTestChar('new_republic', 12);
    const adultDeck = buildTodayPriorityDeck(adult, catalog);
    assert.ok(
      adultDeck.cards.length >= 4 && adultDeck.cards.length <= 6,
      `Adult deck had ${adultDeck.cards.length} cards`
    );

    // Imprisoned character
    const imprisoned: CharacterState = {
      ...adult,
      prison: {
        facilityName: 'Sunspire Detention Block',
        rulingFactionId: 'new_republic',
        yearsRemaining: 3,
        totalSentence: 4,
        securityLevel: 3,
        crimeReason: 'Contraband smuggling',
        escapeAttempts: 0,
      },
    };
    const prisonDeck = buildTodayPriorityDeck(imprisoned, catalog);
    assert.ok(
      prisonDeck.cards.length >= 4 && prisonDeck.cards.length <= 6,
      `Prison deck had ${prisonDeck.cards.length} cards`
    );
    assert.equal(prisonDeck.cards[0].tier, 'danger');
    assert.deepEqual(prisonDeck.cards.map(card => card.target.routeKey), ['cell', 'log', 'dispatch', 'atlas']);
  });

  it('orders Immediate Danger ahead of Due Era Prologue ahead of Routine cards', () => {
    const { state, catalog } = makeTestChar('clone_wars', -19, {
      activeInjury: {
        id: 'plasma_burn',
        name: 'Plasma Burn',
        severity: 'severe',
        sustainedYear: -19,
        healthPenalty: 18,
        combatPenalty: 12,
        description: 'Deep blaster burn needing bacta immersion.',
      },
      stats: {
        health: 34,
        morale: 62,
        intellect: 55,
        charisma: 54,
        combat: 48,
      },
    });

    const deck = buildTodayPriorityDeck(state, catalog);
    assert.ok(deck.cards.length >= 4 && deck.cards.length <= 6);
    assert.equal(deck.cards[0].tier, 'danger');
    assert.equal(deck.cards[0].id, 'today_injury');

    const prologueIdx = deck.cards.findIndex((c) => c.id === 'today_prologue_order_66_19bby');
    assert.ok(prologueIdx > 0, 'Expected active Order 66 prologue card in Today deck');
    assert.equal(deck.cards[prologueIdx].tier, 'decision');
  });

  it('pins a user goal into the top 6 even under heavy danger load and persists across migration', () => {
    const { state, catalog } = makeTestChar('clone_wars', -19, {
      credits: 2500,
      galactic_heat: 82,
      activeInjury: {
        id: 'concussion',
        name: 'Orbital Shock Trauma',
        severity: 'severe',
        sustainedYear: -19,
        healthPenalty: 20,
        combatPenalty: 10,
        description: 'Requires clinical recovery.',
      },
      stats: {
        health: 32,
        morale: 22,
        intellect: 50,
        charisma: 50,
        combat: 45,
      },
    });

    const pinned = setPinnedTodayGoal(state, 'build_reserve');
    assert.equal(pinned.pinnedTodayGoalId, 'build_reserve');

    const migrated = migrateCharacterState(JSON.parse(JSON.stringify(pinned)));
    assert.ok(migrated);
    assert.equal(migrated.pinnedTodayGoalId, 'build_reserve');

    const deck = buildTodayPriorityDeck(migrated, catalog);
    assert.ok(deck.cards.length >= 4 && deck.cards.length <= 6);
    assert.ok(
      deck.cards.some((c) => c.id === 'today_goal_build_reserve' && c.tier === 'goal'),
      'Expected pinned goal card to be preserved inside the top 6 Today deck'
    );
  });
});
