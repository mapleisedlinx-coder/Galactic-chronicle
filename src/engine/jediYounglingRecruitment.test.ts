import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { BASE_CATALOG } from './catalog';
import {
  ageUpYear,
  createCharacter,
  executeJobOperation,
  getAvailableJobOperations,
  hydrateCatalogForEra,
  resolveEventChoice,
} from './engine';
import {
  JEDI_YOUNGLING_CONFIG,
  isActiveJediYoungling,
  shouldTriggerAge4JediSeekerEvent,
} from './jediYounglingRecruitment';
import { getLifeStageProfile } from './navigation';
import {
  checkForcePathActionAccess,
  checkGearForgeAccess,
  checkSabaccAccess,
  checkSoloTravelAccess,
  checkStarshipHomeAccess,
} from './ageAndRoleGates';
import { exportCharacterSaveJson, parseImportedSaveJson } from './saveSlots';

function createLocalFileFetcher() {
  return async (url: string): Promise<unknown> => {
    const cleanRel = url.replace(/^(?:\.\/|\/)+/, '');
    const filePath = path.resolve(process.cwd(), 'public', cleanRel);
    const data = await fs.readFile(filePath, 'utf-8');
    return JSON.parse(data);
  };
}

const PURGE_AND_NO_TEMPLE_ERAS = [
  'reign_of_empire',
  'age_of_rebellion',
  'rise_of_first_order',
];

test('Age 4 Jedi Seeker pop-up triggers across all 12 active Jedi eras and inducts child on Coruscant', async () => {
  const fetcher = createLocalFileFetcher();
  assert.equal(
    JEDI_YOUNGLING_CONFIG.activeEras.length,
    12,
    'Config must define exactly 12 active Jedi Order eras'
  );

  for (const eraCfg of JEDI_YOUNGLING_CONFIG.activeEras) {
    const catalog = await hydrateCatalogForEra(BASE_CATALOG, eraCfg.eraId, { fetcher });
    const startState = {
      ...createCharacter(
        catalog,
        {
          name: `Initiate ${eraCfg.eraId}`,
          eraId: eraCfg.eraId,
          speciesId: 'human',
          startingAge: 3,
          forceSensitive: true,
        },
        () => 0.4
      ),
      forceSensitive: true,
      currentPlanetId: 'tatooine',
      birthPlanetId: 'tatooine',
      homeworld: 'Tatooine',
      forceLevel: 6,
    };

    const aged = ageUpYear(startState, catalog, () => 0.99);
    assert.equal(aged.age, 4, `${eraCfg.eraId}: should age to 4`);
    assert.equal(
      aged.pendingEventId,
      JEDI_YOUNGLING_CONFIG.eventId,
      `${eraCfg.eraId}: Age 4 Force-sensitive child must receive Jedi Seeker pop-up`
    );
    assert.ok(
      aged.pendingProceduralEvent &&
        aged.pendingProceduralEvent.id === JEDI_YOUNGLING_CONFIG.eventId,
      `${eraCfg.eraId}: pendingProceduralEvent must persist the Seeker event`
    );

    // Save/load round-trip while pop-up is pending
    const savedJson = exportCharacterSaveJson(aged);
    const parsed = parseImportedSaveJson(savedJson);
    assert.equal(parsed.success, true, `${eraCfg.eraId}: save while pending must restore cleanly`);
    assert.ok(parsed.state, `${eraCfg.eraId}: restored state must be non-null`);
    const restored = parsed.state;
    assert.equal(restored.pendingEventId, JEDI_YOUNGLING_CONFIG.eventId);

    // Accept Coruscant Jedi Temple induction
    const accepted = resolveEventChoice(
      restored,
      'join_jedi_temple_coruscant',
      catalog,
      () => 0.5
    );
    assert.equal(accepted.success, true, `${eraCfg.eraId}: accepting Seeker offer must succeed`);
    const youngling = accepted.state;
    assert.equal(youngling.currentPlanetId, 'coruscant', `${eraCfg.eraId}: must move to Coruscant`);
    assert.equal(youngling.factionId, 'jedi_order', `${eraCfg.eraId}: must join Jedi Order`);
    assert.equal(
      youngling.currentJobId,
      eraCfg.younglingJobId,
      `${eraCfg.eraId}: must hold era Youngling job`
    );
    assert.equal(
      youngling.forcePathState?.jediOrderTitle,
      'Youngling',
      `${eraCfg.eraId}: forcePathState must record Youngling title`
    );
    assert.ok(
      youngling.forceLevel >= JEDI_YOUNGLING_CONFIG.minForceLevelOnJoin,
      `${eraCfg.eraId}: Force Level must meet baseline Youngling floor`
    );
    assert.equal(youngling.pendingEventId, null);
    assert.equal(
      shouldTriggerAge4JediSeekerEvent(youngling, catalog),
      false,
      `${eraCfg.eraId}: must not re-trigger after acceptance`
    );
  }
});

test('Age 4 Jedi Seeker pop-up is suppressed in Purge/First Order eras and for non-Force-sensitive children', async () => {
  const fetcher = createLocalFileFetcher();

  for (const eraId of PURGE_AND_NO_TEMPLE_ERAS) {
    const catalog = await hydrateCatalogForEra(BASE_CATALOG, eraId, { fetcher });
    const forceChild = {
      ...createCharacter(
        catalog,
        {
          name: `Hidden Child ${eraId}`,
          eraId,
          speciesId: 'human',
          startingAge: 3,
          forceSensitive: true,
        },
        () => 0.4
      ),
      forceSensitive: true,
    };
    const aged = ageUpYear(forceChild, catalog, () => 0.99);
    assert.notEqual(
      aged.pendingEventId,
      JEDI_YOUNGLING_CONFIG.eventId,
      `${eraId}: Purge/First Order era must not trigger Coruscant Jedi Seeker pop-up`
    );
  }

  const cwCatalog = await hydrateCatalogForEra(BASE_CATALOG, 'clone_wars', { fetcher });
  const nonForceChild = {
    ...createCharacter(
      cwCatalog,
      {
        name: 'Non-Force Kid',
        eraId: 'clone_wars',
        speciesId: 'human',
        startingAge: 3,
        forceSensitive: false,
      },
      () => 0.4
    ),
    forceSensitive: false,
  };
  const agedNonForce = ageUpYear(nonForceChild, cwCatalog, () => 0.99);
  assert.notEqual(
    agedNonForce.pendingEventId,
    JEDI_YOUNGLING_CONFIG.eventId,
    'Non-Force-sensitive child must not trigger Jedi Seeker pop-up'
  );
});

test('Declining Age 4 Seeker keeps child home with family, boosts parent affinity, and preserves Early Childhood locks', async () => {
  const fetcher = createLocalFileFetcher();
  const catalog = await hydrateCatalogForEra(BASE_CATALOG, 'clone_wars', { fetcher });

  const childAt3 = {
    ...createCharacter(
      catalog,
      {
        name: 'Homebound Child',
        eraId: 'clone_wars',
        speciesId: 'human',
        startingAge: 3,
        forceSensitive: true,
      },
      () => 0.4
    ),
    forceSensitive: true,
    currentPlanetId: 'naboo',
    birthPlanetId: 'naboo',
    homeworld: 'Naboo',
    relationships: [
      {
        id: 'rel_mom',
        name: 'Shmi',
        role: 'Parent',
        species: 'Human',
        affinity: 70,
        alive: true,
      },
    ],
  };

  const aged = ageUpYear(childAt3, catalog, () => 0.99);
  assert.equal(aged.pendingEventId, JEDI_YOUNGLING_CONFIG.eventId);

  const declined = resolveEventChoice(aged, 'decline_stay_with_family', catalog, () => 0.5);
  assert.equal(declined.success, true);
  const st = declined.state;
  assert.equal(st.currentPlanetId, 'naboo');
  assert.equal(st.currentJobId, null);
  assert.equal(isActiveJediYoungling(st, catalog), false);
  assert.ok(
    (st.relationships[0]?.affinity ?? 0) > 70,
    'Declining Seeker should strengthen parent affinity'
  );

  // Early Childhood locks stay intact for non-Youngling 4-year-old
  const stage = getLifeStageProfile(st, false);
  assert.deepEqual(stage.visiblePathModes, ['ops']);
  assert.equal(stage.visibleSelfSubTabs.includes('gear_force_crime'), false);
});

test('Active Age 4 Jedi Youngling unlocks Career Duty & Force tabs, runs Temple drills, and keeps adult age locks intact', async () => {
  const fetcher = createLocalFileFetcher();
  const catalog = await hydrateCatalogForEra(BASE_CATALOG, 'clone_wars', { fetcher });

  const childAt3 = {
    ...createCharacter(
      catalog,
      {
        name: 'Ahsoka Initiate',
        eraId: 'clone_wars',
        speciesId: 'togruta',
        startingAge: 3,
        forceSensitive: true,
      },
      () => 0.4
    ),
    forceSensitive: true,
    currentPlanetId: 'shili',
    birthPlanetId: 'shili',
    homeworld: 'Shili',
    forceLevel: 10,
  };

  const aged = ageUpYear(childAt3, catalog, () => 0.99);
  const youngling = resolveEventChoice(aged, 'join_jedi_temple_coruscant', catalog, () => 0.5).state;

  // Scoped early unlocks at Age 4 for active Jedi Youngling
  assert.equal(isActiveJediYoungling(youngling, catalog), true);
  const stage = getLifeStageProfile(youngling, false);
  assert.ok(stage.visiblePathModes.includes('career'), 'Career Duty must unlock at Age 4 for Youngling');
  assert.ok(
    stage.visibleSelfSubTabs.includes('gear_force_crime'),
    'Force tab must unlock at Age 4 for Youngling'
  );

  // Adult & Padawan age locks remain strictly enforced at Age 4
  assert.equal(checkSoloTravelAccess(youngling.age).allowed, false);
  assert.equal(checkStarshipHomeAccess(youngling).allowed, false);
  assert.equal(checkGearForgeAccess(youngling).allowed, false);
  assert.equal(checkForcePathActionAccess(youngling, 'attempt_jedi_trial').allowed, false);
  assert.equal(checkSabaccAccess(youngling).allowed, false);

  // Temple Youngling drills replace generic adult Jedi operations
  const drills = getAvailableJobOperations(youngling, catalog);
  assert.equal(drills.length, 3);
  assert.ok(drills.some((d) => d.title.includes('Shii-Cho')));
  assert.ok(drills.some((d) => d.title.includes('Thousand Fountains')));
  assert.ok(drills.some((d) => d.title.includes('Jedi Archives')));

  // Execute Routine Temple drill cleanly
  const drillRes = executeJobOperation(youngling, drills[0].id, catalog, () => 0.2);
  assert.equal(drillRes.success, true);
  assert.equal(drillRes.passed, true);
  assert.ok((drillRes.state.promotionMerit ?? 0) > (youngling.promotionMerit ?? 0));
  assert.ok(drillRes.state.forceAlignment > youngling.forceAlignment);
  assert.ok(drillRes.state.chronicle[0]?.title.includes('Temple Drill Complete'));
});
