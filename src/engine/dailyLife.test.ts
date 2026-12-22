import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { BASE_CATALOG } from './catalog';
import {
  MEET_NEIGHBOR_COST,
  ROOMMATE_RENT_DISCOUNT_RATIO,
  ageUpYear,
  celebrateActiveFestival,
  computePlanetMarketDemand,
  createCharacter,
  enjoyLocalPlanetaryMeal,
  ensureDailyLifeState,
  getActivePlanetFestival,
  getAnnualEconomyBreakdown,
  getAnnualSliceOfLifeScene,
  getDailyRoutines,
  getEffectiveAnnualHousingCost,
  getEraCivicProfile,
  getHobbyMasteryRank,
  getHobbyTracks,
  getHousingTierById,
  getPlanetaryLivingAlmanac,
  goOnPlanetaryDate,
  hostCulturalWedding,
  hydrateCatalogForEra,
  meetLocalNeighbor,
  migrateCharacterState,
  practiceHobby,
  resolveSliceOfLifeScene,
  selectDailyRoutine,
  selectHousingTier,
  toggleRoommate,
  getActiveRoommate,
  travelToPlanet,
} from './engine';
import { OPERA_ARTS_ENTRY_COST, competePodracingOrArts } from './everydayExpanded';

function fixedRng(val: number): () => number {
  return () => val;
}

function createLocalFileFetcher() {
  return async (url: string): Promise<unknown> => {
    const cleanRel = url.replace(/^(?:\.\/|\/)+/, '');
    const filePath = path.resolve(process.cwd(), 'public', cleanRel);
    const data = await fs.readFile(filePath, 'utf-8');
    return JSON.parse(data);
  };
}

test('Planetary Living Almanac covers all charted worlds and all eras', async () => {
  const catalog = await hydrateCatalogForEra(BASE_CATALOG, 'reign_of_empire', {
    fetcher: createLocalFileFetcher(),
  });
  const baseChar = createCharacter(
    catalog,
    {
      name: 'Jora Kestis',
      eraId: 'reign_of_empire',
      speciesId: 'human',
      factionId: 'independent_civilian',
      startingAge: 22,
    },
    fixedRng(0.4)
  );

  assert.ok(catalog.planets.length >= 70, `Expected >= 70 charted worlds, got ${catalog.planets.length}`);
  for (const planet of catalog.planets) {
    const almanac = getPlanetaryLivingAlmanac(
      { ...baseChar, currentPlanetId: planet.id, homeworld: planet.name },
      catalog
    );
    assert.equal(almanac.planetId, planet.id);
    assert.ok(almanac.weather.length > 0, `Missing weather for ${planet.id}`);
    assert.ok(almanac.cantinaName.length > 0, `Missing cantina for ${planet.id}`);
    assert.ok(almanac.localDish.name.length > 0, `Missing local dish for ${planet.id}`);
    assert.ok(almanac.dateSpot.title.length > 0, `Missing date spot for ${planet.id}`);
    assert.ok(almanac.weddingTradition.name.length > 0, `Missing wedding tradition for ${planet.id}`);
    assert.ok(almanac.sensoryDispatch.length > 20);
  }

  for (const era of catalog.eras) {
    const civic = getEraCivicProfile(era.id, catalog);
    assert.ok(civic.curfewLabel.length > 0, `Missing curfew label for ${era.id}`);
    assert.ok(civic.trendingHoloDrama.length > 0, `Missing holodrama for ${era.id}`);
    assert.ok(civic.patrolPresence.length > 0, `Missing patrol presence for ${era.id}`);
  }

  const empireCivic = getEraCivicProfile('reign_of_empire', catalog);
  const highRepCivic = getEraCivicProfile('high_republic', catalog);
  assert.equal(empireCivic.curfewLevel, 'curfew');
  assert.equal(highRepCivic.curfewLevel, 'open');
});

test('Active planetary festival fires, can be celebrated, and boosts Local Market Demand', async () => {
  const catalog = await hydrateCatalogForEra(BASE_CATALOG, 'high_republic', {
    fetcher: createLocalFileFetcher(),
  });
  const coruscant = catalog.planets.find((p) => p.id === 'coruscant');
  assert.ok(coruscant);

  const baseChar = createCharacter(
    catalog,
    {
      name: 'Talia Ordo',
      eraId: 'high_republic',
      speciesId: 'human',
      factionId: 'independent_civilian',
      startingAge: 24,
    },
    fixedRng(0.5)
  );
  const festivalChar = {
    ...baseChar,
    currentPlanetId: 'coruscant',
    homeworld: 'Coruscant',
    currentYear: -222, // abs(222) % 3 === 0 -> Life Day
    credits: 1500,
    stats: { ...baseChar.stats, morale: 55, charisma: 40 },
  };
  const quietChar = {
    ...festivalChar,
    currentYear: -221,
  };

  const activeFest = getActivePlanetFestival(coruscant, festivalChar, catalog);
  assert.ok(activeFest, 'Expected an active planetary festival on Coruscant in year -222');

  const festDemand = computePlanetMarketDemand(coruscant, festivalChar, catalog);
  const hasFestivalDriver = festDemand.drivers.some((d) =>
    d.includes(`Festival Surge: ${activeFest.name}`)
  );
  assert.ok(hasFestivalDriver, `Expected Festival Surge driver in ${festDemand.drivers.join(', ')}`);

  const quietFest = getActivePlanetFestival(coruscant, quietChar, catalog);
  if (!quietFest) {
    const quietDemand = computePlanetMarketDemand(coruscant, quietChar, catalog);
    assert.ok(
      festDemand.venueMultipliers.spaceport_cantina >
        quietDemand.venueMultipliers.spaceport_cantina,
      'Festival should increase cantina market multiplier'
    );
  }

  const res = celebrateActiveFestival(festivalChar, catalog);
  assert.equal(res.success, true);
  assert.equal(res.state.credits, festivalChar.credits - activeFest.cost);
  assert.ok(res.state.stats.morale > festivalChar.stats.morale);
  assert.equal(ensureDailyLifeState(res.state).lastFestivalYear, festivalChar.currentYear);

  // Prevent celebrating twice in the same year
  const repeat = celebrateActiveFestival(res.state, catalog);
  assert.equal(repeat.success, false);
});

test('Annual Slice-of-Life scenes resolve cleanly, log to Chronicle, and refresh after ageUpYear', async () => {
  const catalog = await hydrateCatalogForEra(BASE_CATALOG, 'reign_of_empire', {
    fetcher: createLocalFileFetcher(),
  });
  const char = createCharacter(
    catalog,
    {
      name: 'Kaelen Wren',
      eraId: 'reign_of_empire',
      speciesId: 'human',
      factionId: 'independent_civilian',
      startingAge: 23,
    },
    fixedRng(0.25)
  );
  const prepared = {
    ...char,
    currentPlanetId: 'lothal',
    homeworld: 'Lothal',
    credits: 1200,
  };

  const scene = getAnnualSliceOfLifeScene(prepared, catalog);
  assert.ok(scene, 'Expected an active annual slice-of-life scene');
  assert.ok(scene.choices.length >= 2);
  assert.ok(!scene.prompt.includes('{planet}'), 'Prompt tokens must be interpolated');

  const resolved = resolveSliceOfLifeScene(
    prepared,
    scene.id,
    scene.choices[0].id,
    catalog,
    fixedRng(0.05)
  );
  assert.equal(resolved.success, true);
  assert.equal(ensureDailyLifeState(resolved.state).resolvedSceneYear, prepared.currentYear);
  assert.equal(resolved.state.chronicle[0].title, scene.title);

  // Already resolved this year -> returns null
  assert.equal(getAnnualSliceOfLifeScene(resolved.state, catalog), null);

  // Advance one year -> new scene unlocks
  const nextYear = ageUpYear(resolved.state, catalog, fixedRng(0.5));
  assert.notEqual(nextYear.currentYear, resolved.state.currentYear);
  const nextScene = getAnnualSliceOfLifeScene(nextYear, catalog);
  assert.ok(nextScene, 'A fresh slice-of-life scene should unlock in the next year');
});

test('Daily routines persist, affect ageUpYear stats/credits, and appear in economy breakdown', () => {
  const routines = getDailyRoutines(BASE_CATALOG);
  assert.equal(routines.length, 8);

  const char = createCharacter(
    BASE_CATALOG,
    {
      name: 'Renn Solis',
      eraId: 'new_republic',
      speciesId: 'human',
      factionId: 'independent_civilian',
      startingAge: 24,
    },
    fixedRng(0.5)
  );
  const start = {
    ...char,
    credits: 2000,
    stats: { ...char.stats, intellect: 40, morale: 60 },
  };

  const baseBreakdown = getAnnualEconomyBreakdown(start, BASE_CATALOG);
  const sel = selectDailyRoutine(start, 'garage_tinkerer', BASE_CATALOG);
  assert.equal(sel.success, true);
  assert.equal(ensureDailyLifeState(sel.state).routineId, 'garage_tinkerer');

  const breakdown = getAnnualEconomyBreakdown(sel.state, BASE_CATALOG);
  assert.ok(
    breakdown.assetIncome > baseBreakdown.assetIncome,
    'garage_tinkerer daily routine should add passive salvage income to annual economy breakdown'
  );

  const aged = ageUpYear(sel.state, BASE_CATALOG, fixedRng(0.5));
  assert.ok(aged.stats.intellect >= start.stats.intellect + 2);
});

test('Local planetary meal and hobbies award mastery XP, rank tiers, and chronicle memories', async () => {
  const catalog = await hydrateCatalogForEra(BASE_CATALOG, 'age_of_rebellion', {
    fetcher: createLocalFileFetcher(),
  });
  const tracks = getHobbyTracks(catalog);
  assert.equal(tracks.length, 4);
  const swoopTrack = tracks.find((t) => t.id === 'swoop_racing');
  assert.ok(swoopTrack);

  const char = createCharacter(
    catalog,
    {
      name: 'Bex Tal',
      eraId: 'age_of_rebellion',
      speciesId: 'twilek',
      factionId: 'independent_civilian',
      startingAge: 21,
    },
    fixedRng(0.5)
  );
  let state = {
    ...char,
    currentPlanetId: 'tatooine',
    homeworld: 'Tatooine',
    credits: 2000,
    actionsRemaining: 4,
    stats: { ...char.stats, health: 75, morale: 60, combat: 50, charisma: 50 },
  };

  // Local meal
  const mealRes = enjoyLocalPlanetaryMeal(state, catalog);
  assert.equal(mealRes.success, true);
  assert.ok(mealRes.state.credits < state.credits);
  assert.ok(mealRes.state.stats.health > state.stats.health);
  assert.ok(mealRes.state.stats.morale > state.stats.morale);
  state = mealRes.state;

  // Practice Swoop Racing twice to climb from Novice -> Regular
  assert.equal(getHobbyMasteryRank(0).title, 'Novice');
  const race1 = practiceHobby(state, 'swoop_racing', catalog, fixedRng(0.1));
  assert.equal(race1.success, true);
  assert.equal(race1.state.actionsRemaining, state.actionsRemaining - 1);
  assert.equal(
    ensureDailyLifeState(race1.state).hobbyMastery.swoop_racing,
    swoopTrack.xpPerSession
  );

  const race2 = practiceHobby(race1.state, 'swoop_racing', catalog, fixedRng(0.1));
  assert.equal(race2.success, true);
  const xp2 = ensureDailyLifeState(race2.state).hobbyMastery.swoop_racing;
  const expectedXp2 = swoopTrack.xpPerSession + Math.round(swoopTrack.xpPerSession * 0.65);
  assert.equal(xp2, expectedXp2);
  assert.equal(getHobbyMasteryRank(xp2).title, 'Regular');
  assert.ok(race2.message.includes('Regular'));
});

test('Meet local neighbor, invite Roommate for 35% rent split, go on planetary date, and host Cultural Wedding', async () => {
  const catalog = await hydrateCatalogForEra(BASE_CATALOG, 'new_republic', {
    fetcher: createLocalFileFetcher(),
  });
  const char = createCharacter(
    catalog,
    {
      name: 'Sera Vane',
      eraId: 'new_republic',
      speciesId: 'human',
      factionId: 'independent_civilian',
      startingAge: 25,
    },
    fixedRng(0.5)
  );
  let state = {
    ...char,
    currentPlanetId: 'naboo',
    homeworld: 'Naboo',
    credits: 6000,
    stats: { ...char.stats, morale: 60 },
  };

  // Lease sector_apartment (eligible for 35% roommate rent split)
  const expectedBaseRent = getHousingTierById('sector_apartment').annualCost;
  const housingRes = selectHousingTier(state, 'sector_apartment', catalog);
  assert.equal(housingRes.success, true);
  state = housingRes.state;

  const baseRent = getEffectiveAnnualHousingCost(state);
  assert.equal(baseRent.baseCost, expectedBaseRent);
  assert.equal(baseRent.effectiveCost, expectedBaseRent);
  assert.equal(baseRent.hasRoommateSplit, false);

  // Meet a local Naboo neighbor
  const neighborRes = meetLocalNeighbor(state, catalog, fixedRng(0.1));
  assert.equal(neighborRes.success, true);
  state = neighborRes.state;
  const neighbor = state.relationships[state.relationships.length - 1];
  assert.ok(neighbor.id.startsWith('neighbor_naboo_'));
  assert.equal(neighbor.currentPlanetId, 'naboo');

  // Invite neighbor as roommate -> saves 35% of base rent
  const roomRes = toggleRoommate(state, neighbor.id, catalog);
  assert.equal(roomRes.success, true);
  state = roomRes.state;

  const splitRent = getEffectiveAnnualHousingCost(state);
  assert.equal(splitRent.hasRoommateSplit, true);
  assert.equal(splitRent.rentSavings, Math.round(expectedBaseRent * ROOMMATE_RENT_DISCOUNT_RATIO));
  assert.equal(splitRent.effectiveCost, expectedBaseRent - splitRent.rentSavings);

  const baseEcon = getAnnualEconomyBreakdown(
    { ...state, dailyLife: { ...ensureDailyLifeState(state), roommateRelationshipId: null } },
    catalog
  );
  const splitEcon = getAnnualEconomyBreakdown(state, catalog);
  assert.equal(
    baseEcon.assetUpkeep - splitEcon.assetUpkeep,
    splitRent.rentSavings,
    'Roommate rent split should reduce annual assetUpkeep by exact rentSavings'
  );

  // Go on a signature planetary date on Naboo
  const dateRes = goOnPlanetaryDate(state, neighbor.id, catalog);
  assert.equal(dateRes.success, true);
  state = dateRes.state;
  const datedRel = state.relationships.find((r) => r.id === neighbor.id)!;
  assert.ok(datedRel.affinity >= 70);

  // Boost affinity to 82 and host Naboo Cultural Wedding
  state = {
    ...state,
    relationships: state.relationships.map((r) =>
      r.id === neighbor.id ? { ...r, affinity: 82 } : r
    ),
  };
  const weddingRes = hostCulturalWedding(state, neighbor.id, 'cantina_banquet', catalog);
  assert.equal(weddingRes.success, true);
  state = weddingRes.state;

  const spouse = state.relationships.find((r) => r.id === neighbor.id)!;
  assert.equal(spouse.married, true);
  assert.equal(spouse.role, 'Spouse');
  assert.equal(ensureDailyLifeState(state).weddingHistory.length, 1);
  assert.equal(ensureDailyLifeState(state).weddingHistory[0].planetName, 'Naboo');
  assert.ok(state.chronicle[0].title.includes('Naboo'));

  // Verify save/reload persistence via migrateCharacterState
  const restored = migrateCharacterState(JSON.parse(JSON.stringify(state)));
  assert.ok(restored);
  assert.ok(restored.dailyLife);
  assert.equal(restored.dailyLife.roommateRelationshipId, neighbor.id);
  assert.equal(restored.dailyLife.weddingHistory.length, 1);
});

test('Living on Planet activities validate and deduct credits for meals, festivals, scenes, neighbors, routines, and arts stage', async () => {
  const catalog = await hydrateCatalogForEra(BASE_CATALOG, 'new_republic', {
    fetcher: createLocalFileFetcher(),
  });
  const baseAdult = {
    ...createCharacter(
      catalog,
      {
        name: 'Daro Sol',
        eraId: 'new_republic',
        speciesId: 'human',
        factionId: 'independent_civilian',
        startingAge: 24,
      },
      fixedRng(0.4)
    ),
    currentPlanetId: 'coruscant',
    homeworld: 'Coruscant',
    credits: 10,
  };

  // 1. Meal, festival, neighbor, and arts reject when credits are too low (both adult and minor)
  const festivalAdult = { ...baseAdult, currentYear: 0 }; // yearMod 4, offset 0 -> Life Day active on Coruscant (40 cr)
  const adultAlmanac = getPlanetaryLivingAlmanac(festivalAdult, catalog);
  assert.ok(adultAlmanac.activeFestival, 'Expected active festival on Coruscant in year 0');

  const brokeMeal = enjoyLocalPlanetaryMeal(festivalAdult, catalog);
  assert.equal(brokeMeal.success, false);
  assert.equal(brokeMeal.state.credits, 10);

  const brokeFestival = celebrateActiveFestival(festivalAdult, catalog);
  assert.equal(brokeFestival.success, false);
  assert.equal(brokeFestival.state.credits, 10);

  const brokeChild = { ...festivalAdult, age: 8 };
  assert.equal(enjoyLocalPlanetaryMeal(brokeChild, catalog).success, false);
  assert.equal(celebrateActiveFestival(brokeChild, catalog).success, false);
  assert.equal(meetLocalNeighbor(brokeChild, catalog, fixedRng(0.2)).success, false);

  const brokeNeighbor = meetLocalNeighbor(baseAdult, catalog, fixedRng(0.2));
  assert.equal(brokeNeighbor.success, false);
  assert.equal(brokeNeighbor.state.credits, 10);

  const brokeOpera = competePodracingOrArts(baseAdult, 'opera_arts', fixedRng(0.9));
  assert.equal(brokeOpera.success, false);
  assert.equal(brokeOpera.state.credits, 10);

  // 2. Funded minor (age 8) & funded adult pay exact credits for meal, festival, neighbor, and arts
  const fundedChild = { ...brokeChild, credits: 500 };
  const childMeal = enjoyLocalPlanetaryMeal(fundedChild, catalog);
  assert.equal(childMeal.success, true);
  assert.equal(childMeal.state.credits, 500 - adultAlmanac.localDish.price);

  const childFest = celebrateActiveFestival(childMeal.state, catalog);
  assert.equal(childFest.success, true);
  assert.equal(
    childFest.state.credits,
    childMeal.state.credits - adultAlmanac.activeFestival.cost
  );

  const childFriend = meetLocalNeighbor(childFest.state, catalog, fixedRng(0.2));
  assert.equal(childFriend.success, true);
  assert.equal(childFriend.state.credits, childFest.state.credits - MEET_NEIGHBOR_COST);

  const funded = { ...baseAdult, credits: 500 };
  const paidNeighbor = meetLocalNeighbor(funded, catalog, fixedRng(0.2));
  assert.equal(paidNeighbor.success, true);
  assert.equal(paidNeighbor.state.credits, 500 - MEET_NEIGHBOR_COST);

  const paidOpera = competePodracingOrArts(funded, 'opera_arts', fixedRng(0.99));
  assert.equal(paidOpera.success, true);
  assert.equal(paidOpera.state.credits, 500 - OPERA_ARTS_ENTRY_COST + 950);

  // 3. Slice-of-Life scenes reject unaffordable creditCost choices and deduct credits on paid choices
  const sceneWithCost = catalog.dailyLife?.scenes.find((s) =>
    s.choices.some((c) => (c.creditCost ?? 0) > 0)
  );
  assert.ok(sceneWithCost, 'Expected at least one slice-of-life scene with creditCost > 0');

  // Force deterministic scene selection by scanning years until a scene with a creditCost choice appears
  let targetState = { ...funded, credits: 5, currentYear: 10 };
  let activeScene = getAnnualSliceOfLifeScene(targetState, catalog);
  for (let yr = 10; yr < 40; yr += 1) {
    const candidate = { ...targetState, currentYear: yr };
    const sc = getAnnualSliceOfLifeScene(candidate, catalog);
    if (sc && sc.choices.some((c) => (c.creditCost ?? 0) > 10)) {
      targetState = candidate;
      activeScene = sc;
      break;
    }
  }
  assert.ok(activeScene);
  const paidChoice = activeScene.choices.find((c) => (c.creditCost ?? 0) > 10)!;
  assert.ok(paidChoice);

  const rejectedChoice = resolveSliceOfLifeScene(targetState, activeScene.id, paidChoice.id, catalog);
  assert.equal(rejectedChoice.success, false);
  assert.equal(rejectedChoice.state.credits, 5);

  // Give exact creditCost and verify cantina buy_round or paid choice deducts credits
  const richState = { ...targetState, credits: 1000 };
  const resolvedPaid = resolveSliceOfLifeScene(
    richState,
    activeScene.id,
    paidChoice.id,
    catalog,
    fixedRng(0.99)
  );
  assert.equal(resolvedPaid.success, true);
  assert.ok(resolvedPaid.state.credits < 1000, `Expected credits < 1000 after paid choice fail/cost, got ${resolvedPaid.state.credits}`);

  // 4. holo_night_owl daily routine adds annual upkeep (-45 cr) in economy breakdown
  const baseEcon = getAnnualEconomyBreakdown(funded, catalog);
  const holoSel = selectDailyRoutine(funded, 'holo_night_owl', catalog);
  assert.equal(holoSel.success, true);
  const holoEcon = getAnnualEconomyBreakdown(holoSel.state, catalog);
  assert.equal(holoEcon.assetUpkeep, baseEcon.assetUpkeep + 45);
});

test('Invite Roommate works for a living spouse across planets, after travel, and with any marital affinity', async () => {
  const catalog = await hydrateCatalogForEra(BASE_CATALOG, 'new_republic', {
    fetcher: createLocalFileFetcher(),
  });
  const baseChar = createCharacter(
    catalog,
    {
      name: 'Veyla Ordo',
      eraId: 'new_republic',
      speciesId: 'human',
      factionId: 'independent_civilian',
      startingAge: 26,
    },
    fixedRng(0.3)
  );
  let state = selectHousingTier(
    {
      ...baseChar,
      currentPlanetId: 'naboo',
      homeworld: 'Naboo',
      credits: 10000,
    },
    'sector_apartment',
    catalog
  ).state;

  // Spouse was originally met on Coruscant (off-world) and even has affinity 38 after an argument
  const spouseId = 'rel_offworld_spouse';
  state = {
    ...state,
    relationships: [
      ...state.relationships,
      {
        id: spouseId,
        name: 'Taren Vos',
        role: 'Spouse',
        married: true,
        species: 'Human',
        affinity: 38,
        alive: true,
        currentPlanetId: 'coruscant',
        currentHomeworld: 'Coruscant',
      },
    ],
  };

  // 1. Inviting off-world spouse as roommate succeeds, relocates them to Naboo, and enables rent split
  const inviteRes = toggleRoommate(state, spouseId, catalog);
  assert.equal(inviteRes.success, true, inviteRes.message);
  assert.equal(getActiveRoommate(inviteRes.state)?.id, spouseId);
  assert.equal(
    inviteRes.state.relationships.find((r) => r.id === spouseId)?.currentPlanetId,
    'naboo'
  );
  assert.equal(getEffectiveAnnualHousingCost(inviteRes.state, catalog).hasRoommateSplit, true);

  // 2. Traveling to another planet keeps live-in spouse roommate synced & active
  const travelRes = travelToPlanet(inviteRes.state, 'coruscant', catalog, fixedRng(0.99));
  assert.equal(travelRes.success, true, travelRes.message);
  assert.equal(getActiveRoommate(travelRes.state)?.id, spouseId);
  assert.equal(
    travelRes.state.relationships.find((r) => r.id === spouseId)?.currentPlanetId,
    'coruscant'
  );

  // 3. Even if an older save has a stale off-world planet on the roommate-spouse, clicking Invite Roommate relocates them instead of ending roommate
  const staleSaveState = {
    ...travelRes.state,
    relationships: travelRes.state.relationships.map((r) =>
      r.id === spouseId ? { ...r, currentPlanetId: 'tatooine', currentHomeworld: 'Tatooine' } : r
    ),
  };
  assert.equal(getActiveRoommate(staleSaveState), null);
  const resyncRes = toggleRoommate(staleSaveState, spouseId, catalog);
  assert.equal(resyncRes.success, true);
  assert.equal(getActiveRoommate(resyncRes.state)?.id, spouseId);

  // 4. Clicking again when already active on the same planet ends the roommate arrangement cleanly
  const endRes = toggleRoommate(resyncRes.state, spouseId, catalog);
  assert.equal(endRes.success, true);
  assert.equal(getActiveRoommate(endRes.state), null);
});
