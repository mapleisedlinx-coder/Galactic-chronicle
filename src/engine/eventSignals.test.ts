import test from 'node:test';
import assert from 'node:assert/strict';
import { createLocalFileFetcher } from '../testing/catalogFetcher';
import { BASE_CATALOG } from './catalog';
import { clearEraDataCaches, createCharacter, hydrateCatalogForEra } from './engine';
import {
  computeStateEventDeltas,
  detectAgeUpEventSignal,
  formatEventDeltaItems,
  getDatapadVisualMode,
} from './eventSignals';

const fixedRng = (value: number) => () => value;

test('eventSignals computes accurate Character Event deltas and derives category-specific Datapad visual modes', async () => {
  clearEraDataCaches();
  const catalog = await hydrateCatalogForEra(BASE_CATALOG, 'clone_wars', {
    fetcher: createLocalFileFetcher(),
  });

  const before = createCharacter(
    catalog,
    {
      name: 'Aayla Vane',
      eraId: 'clone_wars',
      speciesId: 'twilek',
      factionId: 'jedi_order',
      forceSensitive: true,
      startingAge: 22,
    },
    fixedRng(0.5)
  );

  const after = {
    ...before,
    credits: before.credits + 1800,
    forceLevel: before.forceLevel + 7,
    stats: {
      ...before.stats,
      health: before.stats.health - 6,
      intellect: before.stats.intellect + 5,
    },
  };

  const signal = computeStateEventDeltas(
    before,
    after,
    {
      kind: 'character',
      source: 'random_event',
      category: 'force',
      title: 'Kyber Resonance Vision',
      summary: 'You attuned to an ancient crystal hidden beneath Ilum.',
    },
    catalog
  );

  assert.equal(signal.kind, 'character');
  assert.equal(signal.creditsDelta, 1800);
  assert.equal(signal.statDeltas.health, -6);
  assert.equal(signal.statDeltas.intellect, 5);
  assert.equal(signal.statDeltas.forceLevel, 7);

  const chips = formatEventDeltaItems(signal);
  assert.ok(chips.some((c) => c.key === 'credits' && c.formatted === '+1,800 cr' && c.tone === 'positive'));
  assert.ok(chips.some((c) => c.key === 'health' && c.formatted === '-6 Health' && c.tone === 'negative'));
  assert.ok(chips.some((c) => c.key === 'forceLevel' && c.formatted === '+7 Force' && c.tone === 'positive'));

  assert.equal(getDatapadVisualMode(after, signal, catalog), 'character_force');
  assert.equal(getDatapadVisualMode(after, null, catalog), 'normal');
});

test('detectAgeUpEventSignal surfaces non-modal Galactic Milestones and switches Datapad to galactic alert mode', async () => {
  clearEraDataCaches();
  const catalog = await hydrateCatalogForEra(BASE_CATALOG, 'clone_wars', {
    fetcher: createLocalFileFetcher(),
  });

  const prev = createCharacter(
    catalog,
    {
      name: 'Rex Ordo',
      eraId: 'clone_wars',
      speciesId: 'human',
      factionId: 'galactic_republic',
      forceSensitive: false,
      startingAge: 24,
    },
    fixedRng(0.5)
  );

  const next = {
    ...prev,
    currentYear: prev.currentYear + 1,
    age: prev.age + 1,
    chronicle: [
      {
        id: 'ms_geonosis',
        year: -22,
        age: 25,
        title: 'First Battle of Geonosis',
        body: 'The Grand Army of the Republic deploys to Geonosis as the Clone Wars erupt across the galaxy.',
        type: 'milestone' as const,
      },
      ...prev.chronicle,
    ],
  };

  const galacticSignal = detectAgeUpEventSignal(prev, next, catalog);
  assert.ok(galacticSignal, 'Expected non-modal galactic milestone to produce an EventImpactSignal');
  assert.equal(galacticSignal.kind, 'galactic');
  assert.equal(galacticSignal.source, 'galactic_milestone');
  assert.equal(galacticSignal.title, 'First Battle of Geonosis');
  assert.ok(galacticSignal.matchedLoreId, 'Expected galactic milestone to resolve matching archive lore');
  assert.equal(getDatapadVisualMode(next, galacticSignal, catalog), 'galactic');

  // Pending Era Transition always forces galactic Datapad visual mode
  const transitionState = { ...prev, pendingTransitionId: 'trans_order_66' };
  assert.equal(getDatapadVisualMode(transitionState, null, catalog), 'galactic');
});

test('expanded random name archive and procedural name generator cover all 15 species, 4 styles, and unique batch generation', async () => {
  const {
    RANDOM_FIRST_NAMES,
    RANDOM_LAST_NAMES,
    SPECIES_NAME_PROFILES,
    generateRandomCitizenName,
    generateRandomNameBatch,
    synthesizeStarWarsName,
  } = await import('./characterRandomizer');
  const { CHILD_FIRST_NAMES } = await import('./engine');

  assert.ok(RANDOM_FIRST_NAMES.length >= 160, `Expected >= 160 first names, got ${RANDOM_FIRST_NAMES.length}`);
  assert.ok(RANDOM_LAST_NAMES.length >= 160, `Expected >= 160 last names, got ${RANDOM_LAST_NAMES.length}`);
  assert.ok(CHILD_FIRST_NAMES.length >= 120, `Expected >= 120 child first names, got ${CHILD_FIRST_NAMES.length}`);

  const allSpeciesIds = new Set<string>();
  for (const era of BASE_CATALOG.eras) {
    for (const sp of era.speciesPool) {
      allSpeciesIds.add(sp.id);
    }
  }
  assert.equal(allSpeciesIds.size, 17);

  let seed = 1;
  const steppingRng = () => {
    seed = (seed * 48271) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (const spId of allSpeciesIds) {
    assert.ok(SPECIES_NAME_PROFILES[spId], `Missing SPECIES_NAME_PROFILES entry for "${spId}"`);
    const speciesName = generateRandomCitizenName(undefined, steppingRng, {
      speciesId: spId,
      style: 'species_era',
    });
    assert.ok(speciesName.includes(' '), `Expected full name with space for ${spId}, got "${speciesName}"`);

    const forgedName = synthesizeStarWarsName({ speciesId: spId }, steppingRng);
    assert.ok(forgedName.includes(' '), `Expected synthesized full name for ${spId}, got "${forgedName}"`);
  }

  const callsignName = generateRandomCitizenName(undefined, steppingRng, {
    speciesId: 'human',
    factionId: 'rebel_alliance',
    style: 'callsign',
  });
  assert.ok(callsignName.includes('"'), `Expected callsign quotes in "${callsignName}"`);

  const batch1 = generateRandomNameBatch(6, { speciesId: 'chiss', style: 'species_era' }, [], steppingRng);
  assert.equal(batch1.length, 6);
  assert.equal(new Set(batch1).size, 6, 'Expected all names in batch to be unique');

  const batch2 = generateRandomNameBatch(6, { speciesId: 'chiss', style: 'synthesized' }, batch1, steppingRng);
  assert.equal(batch2.length, 6);
  for (const n of batch2) {
    assert.ok(!batch1.includes(n), `Expected batch2 to exclude batch1 name "${n}"`);
  }
});

test('jobs naming a specific planet require the player to travel to that planet before applying or promoting', async () => {
  const {
    applyForJob,
    checkJobEligibility,
    getJobById,
    getRequiredPlanetsForJob,
    getWorldArrivalView,
    resolveWorldArrivalChoice,
    travelToPlanet,
  } = await import('./engine');

  clearEraDataCaches();
  const catalog = await hydrateCatalogForEra(BASE_CATALOG, 'clone_wars', {
    fetcher: createLocalFileFetcher(),
  });

  const geonosisJob = getJobById(catalog, 'cw_cis_foundry_tech');
  assert.ok(geonosisJob, 'Expected cw_cis_foundry_tech ("Geonosian Foundry Droid Tech") to exist');
  const geonosisPlanets = getRequiredPlanetsForJob(geonosisJob, catalog);
  assert.deepEqual(
    geonosisPlanets.map((p) => p.id),
    ['geonosis']
  );

  const narShaddaaJob = getJobById(catalog, 'cw_hutt_spaceport_runner');
  assert.ok(narShaddaaJob, 'Expected cw_hutt_spaceport_runner ("Nar Shaddaa Spaceport Runner") to exist');
  assert.deepEqual(
    getRequiredPlanetsForJob(narShaddaaJob, catalog).map((p) => p.id),
    ['nar_shaddaa']
  );

  let state = createCharacter(
    catalog,
    {
      name: 'Dax Vane',
      eraId: 'clone_wars',
      speciesId: 'human',
      factionId: 'hutt_cartel',
      forceSensitive: false,
      startingAge: 22,
    },
    fixedRng(0.5)
  );
  // Move player off Nar Shaddaa onto Coruscant with ample stats and credits
  state = {
    ...state,
    currentPlanetId: 'coruscant',
    credits: 10000,
    stats: {
      ...state.stats,
      health: 95,
      morale: 95,
      intellect: 95,
      charisma: 95,
      combat: 95,
    },
  };

  const blockedCheck = checkJobEligibility(state, narShaddaaJob, catalog);
  assert.equal(blockedCheck.eligible, false);
  assert.ok(
    blockedCheck.reasons.some((r) => r.includes('Requires traveling to Nar Shaddaa')),
    `Expected Nar Shaddaa travel requirement in reasons: ${blockedCheck.reasons.join(' | ')}`
  );

  const blockedApply = applyForJob(state, narShaddaaJob.id, catalog);
  assert.notEqual(blockedApply.state.currentJobId, narShaddaaJob.id);

  // Travel to Nar Shaddaa and verify eligibility & application succeed
  const traveled = travelToPlanet(state, 'nar_shaddaa', catalog, fixedRng(.99));
  assert.ok(traveled.success,traveled.message);
  assert.equal(traveled.state.currentPlanetId, 'nar_shaddaa');
  const arrival=getWorldArrivalView(traveled.state,catalog);
  assert.ok(arrival,'The real first visit requires an arrival decision.');
  assert.equal(checkJobEligibility(traveled.state,narShaddaaJob,catalog).eligible,false);
  assert.strictEqual(applyForJob(traveled.state,narShaddaaJob.id,catalog).state,traveled.state);
  const choice=arrival.choices.find(o=>o.id==='arrival_continue');assert.ok(choice);
  const landed=resolveWorldArrivalChoice(traveled.state,choice.ticket,catalog,fixedRng(.99));
  assert.ok(landed.success,landed.message);
  assert.equal(landed.state.credits,traveled.state.credits);
  assert.equal(landed.state.actionsRemaining,traveled.state.actionsRemaining);
  const eligibleCheck = checkJobEligibility(landed.state, narShaddaaJob, catalog);
  assert.equal(eligibleCheck.eligible, true, `Unexpected reasons: ${eligibleCheck.reasons.join(' | ')}`);

  const applied = applyForJob(landed.state, narShaddaaJob.id, catalog);
  assert.ok(applied.success,applied.message);
  assert.equal(applied.state.currentJobId, narShaddaaJob.id);
});

test('Holo-Net News feed records random galactic event headlines from previous turns rather than current state', async () => {
  const {
    ageUpYear,
    formatTurnsAgoLabel,
    getHoloNetNewsHistory,
  } = await import('./engine');

  clearEraDataCaches();
  const catalog = await hydrateCatalogForEra(BASE_CATALOG, 'clone_wars', {
    fetcher: createLocalFileFetcher(),
  });

  let seed = 42;
  const steppingRng = () => {
    seed = (seed * 48271) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  const state0 = createCharacter(
    catalog,
    {
      name: 'Kaelen Voss',
      eraId: 'clone_wars',
      speciesId: 'human',
      factionId: 'galactic_republic',
      forceSensitive: false,
      startingAge: 21,
    },
    steppingRng
  );

  const initialHistory = getHoloNetNewsHistory(state0, catalog);
  assert.ok(initialHistory.length >= 4, `Expected >= 4 seeded past-turn headlines, got ${initialHistory.length}`);
  for (const item of initialHistory) {
    assert.ok(
      item.year < state0.currentYear,
      `Expected Holo-Net News item year (${item.year}) to be strictly before currentYear (${state0.currentYear})`
    );
    assert.ok(item.headline.length > 12, 'Expected non-empty flavor headline');
    assert.ok(item.summary.length > 20, 'Expected non-empty flavor dispatch summary');
  }
  assert.equal(formatTurnsAgoLabel(state0.currentYear, state0.currentYear - 1), '1 Turn Ago');
  assert.equal(formatTurnsAgoLabel(state0.currentYear, state0.currentYear - 3), '3 Turns Ago');

  // Advance 1 turn (year + 1) and verify new headlines for the turn that just passed (state0.currentYear)
  const state1 = ageUpYear({ ...state0, pendingEventId: null, pendingTransitionId: null }, catalog, steppingRng);
  assert.equal(state1.currentYear, state0.currentYear + 1);

  const historyAfterTurn1 = getHoloNetNewsHistory(state1, catalog);
  assert.ok(
    historyAfterTurn1.length > initialHistory.length,
    `Expected Holo-Net News archive to grow after advancing a turn (${initialHistory.length} -> ${historyAfterTurn1.length})`
  );
  assert.equal(
    historyAfterTurn1[0]?.year,
    state0.currentYear,
    'Expected newest Holo-Net headline after aging up to belong to the turn that just concluded (1 Turn Ago)'
  );
  for (const item of historyAfterTurn1) {
    assert.ok(
      item.year < state1.currentYear,
      `Expected every headline year (${item.year}) to be strictly from a previous turn (< ${state1.currentYear})`
    );
  }
});



