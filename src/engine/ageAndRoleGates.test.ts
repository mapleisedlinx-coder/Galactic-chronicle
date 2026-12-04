import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { BASE_CATALOG } from './catalog';
import {
  createCharacter,
  hydrateCatalogForEra,
  selectDailyRoutine,
  practiceHobby,
  enjoyLocalPlanetaryMeal,
  meetLocalNeighbor,
  toggleRoommate,
  goOnPlanetaryDate,
  getAnnualSliceOfLifeScene,
  ensureDailyLifeState,
  selectHousingTier,
  travelToPlanet,
  purchaseAsset,
  adoptPet,
  buyMarketAsset,
  acceptSmugglingContract,
  getAvailableSmugglingContracts,
  initiateHyperspaceVoyage,
  commitShadowAuctionOutcome,
  commitPlayableSabaccResult,
  commitPlayableSwoopResult,
  getEligiblePersonalArcs,
  acquireVenueBusiness,
  buildOrPurchaseCustomDroid,
  tameExoticCreature,
  executeForcePathAction,
  executeSenateLobbyAction,
  getAvailableActivitiesForCharacter,
  getLifeStage,
} from './engine';

function createLocalFileFetcher() {
  return async (url: string): Promise<unknown> => {
    const cleanRel = url.replace(/^(?:\.\/|\/)+/, '');
    const filePath = path.resolve(process.cwd(), 'public', cleanRel);
    const data = await fs.readFile(filePath, 'utf-8');
    return JSON.parse(data);
  };
}

test('0-year-old infant is protected from adult routines, speeder bikes, solo travel, apartments, and underworld systems', async () => {
  const catalog = await hydrateCatalogForEra(BASE_CATALOG, 'age_of_rebellion', {
    fetcher: createLocalFileFetcher(),
  });
  const baseInfant = createCharacter(catalog, {
    eraId: 'age_of_rebellion',
    name: 'Baby Luke',
    speciesId: 'human',
    startingAge: 0,
  });
  const infant = {
    ...baseInfant,
    credits: 25000,
    forceSensitive: true,
  };

  assert.equal(infant.age, 0);
  assert.equal(getLifeStage(infant.age).id, 'infant');
  assert.equal(ensureDailyLifeState(infant).routineId, 'family_homestead_care');

  // Cannot switch to adult routines at Age 0
  const afterCommuterAttempt = selectDailyRoutine(infant, 'dawn_commuter', catalog);
  assert.equal(afterCommuterAttempt.success, false);
  assert.equal(ensureDailyLifeState(afterCommuterAttempt.state).routineId, 'family_homestead_care');

  const afterCantinaAttempt = selectDailyRoutine(infant, 'cantina_regular', catalog);
  assert.equal(afterCantinaAttempt.success, false);
  assert.equal(ensureDailyLifeState(afterCantinaAttempt.state).routineId, 'family_homestead_care');

  // Annual slice of life scene for infant is always a child-safe family_childhood scene
  const infantScene = getAnnualSliceOfLifeScene(infant, catalog);
  assert.ok(infantScene, 'Infant should receive a child-safe annual scene');
  assert.equal(infantScene?.category, 'family_childhood');

  // Family table meal is free for a minor under 16
  const afterMeal = enjoyLocalPlanetaryMeal(infant, catalog);
  assert.equal(afterMeal.success, true);
  assert.equal(afterMeal.state.credits, infant.credits);

  // Cannot practice swoop racing or sabacc nights at Age 0
  const afterSwoopAttempt = practiceHobby(infant, 'swoop_racing', catalog);
  assert.equal(afterSwoopAttempt.success, false);
  assert.equal(ensureDailyLifeState(afterSwoopAttempt.state).hobbyMastery.swoop_racing ?? 0, 0);

  const afterSabaccAttempt = practiceHobby(infant, 'sabacc_nights', catalog);
  assert.equal(afterSabaccAttempt.success, false);
  assert.equal(ensureDailyLifeState(afterSabaccAttempt.state).hobbyMastery.sabacc_nights ?? 0, 0);

  // Cannot play live Sabacc or Swoop sprint at Age 0
  const afterLiveSabacc = commitPlayableSabaccResult(infant, 500, true, false, 'Lando Calrissian', catalog);
  assert.equal(afterLiveSabacc.success, false);
  assert.equal(afterLiveSabacc.state.credits, infant.credits);

  const afterLiveSwoop = commitPlayableSwoopResult(infant, 500, true, 3, 'Twin-Sun Glare', catalog);
  assert.equal(afterLiveSwoop.success, false);
  assert.equal(afterLiveSwoop.state.credits, infant.credits);

  // Cannot buy a speeder bike or landspeeder at Age 0
  const afterSpeederAttempt = purchaseAsset(infant, 'barc_speeder_bike', catalog);
  assert.equal(afterSpeederAttempt.success, false);
  assert.ok(!afterSpeederAttempt.state.ownedAssetIds.includes('barc_speeder_bike'));

  const afterLandspeederAttempt = purchaseAsset(infant, 'landspeeder_x34', catalog);
  assert.equal(afterLandspeederAttempt.success, false);
  assert.ok(!afterLandspeederAttempt.state.ownedAssetIds.includes('landspeeder_x34'));

  // Cannot travel solo off-world at Age 0
  const afterTravelAttempt = travelToPlanet(infant, 'naboo', catalog);
  assert.equal(afterTravelAttempt.success, false);
  assert.equal(afterTravelAttempt.state.currentPlanetId, infant.currentPlanetId);

  const afterHyperspaceAttempt = initiateHyperspaceVoyage(infant, 'corellia', 500, 'safe_core', catalog);
  assert.equal(afterHyperspaceAttempt.success, false);
  assert.equal(afterHyperspaceAttempt.state.currentPlanetId, infant.currentPlanetId);

  // Cannot lease an independent apartment at Age 0
  const afterApartmentAttempt = selectHousingTier(infant, 'sector_apartment');
  assert.equal(afterApartmentAttempt.success, false);
  assert.notEqual(afterApartmentAttempt.state.housingTierId, 'sector_apartment');

  // Cannot adopt any pet at Age 0
  const afterInfantPetAttempt = adoptPet(infant, 'pet_loth_cat', catalog);
  assert.equal(afterInfantPetAttempt.success, false);
  assert.equal((afterInfantPetAttempt.state.ownedPets || []).length, 0);

  // Cannot accept smuggling contracts, bid in Shadow Relic Auctions, trade stocks, build droids, or buy venues
  const sampleContracts = getAvailableSmugglingContracts(infant, catalog);
  assert.ok(sampleContracts.length > 0);
  const afterSmugglingAttempt = acceptSmugglingContract(infant, sampleContracts[0], catalog);
  assert.equal(afterSmugglingAttempt.success, false);

  const afterAuctionAttempt = commitShadowAuctionOutcome(infant, 'relic_ilum_kyber_shard', 800, true, catalog);
  assert.equal(afterAuctionAttempt.success, false);
  assert.equal(afterAuctionAttempt.state.credits, infant.credits);

  const afterStockAttempt = buyMarketAsset(infant, 'uat_corellia_eng', 5, catalog);
  assert.equal(afterStockAttempt.success, false);
  assert.equal(afterStockAttempt.state.credits, infant.credits);

  const afterDroidAttempt = buildOrPurchaseCustomDroid(infant, 'astromech_r_series', 'R5-Kid');
  assert.equal((afterDroidAttempt.state.customDroids || []).length, 0);

  const afterCreatureAttempt = tameExoticCreature(infant, 'loth_cat');
  assert.equal((afterCreatureAttempt.state.tamedCreatures || []).length, 0);

  const afterVenueAttempt = acquireVenueBusiness(infant, 'spaceport_cantina', catalog);
  assert.equal((afterVenueAttempt.state.ownedVenues || []).length, 0);

  // Cannot undertake lethal Force trials at Age 0, though concealing Force signature is allowed
  const afterForceTrialAttempt = executeForcePathAction(infant, 'attempt_jedi_trial', catalog);
  assert.equal(afterForceTrialAttempt.success, false);

  const afterConcealForce = executeForcePathAction(infant, 'toggle_conceal_force', catalog);
  assert.equal(afterConcealForce.success, true);
});

test('child and youth progression unlocks child-safe activities, gentle pets at Age 4+, neighborhood friends at Age 6+, and youth side hustles at Age 10+', async () => {
  const catalog = await hydrateCatalogForEra(BASE_CATALOG, 'age_of_rebellion', {
    fetcher: createLocalFileFetcher(),
  });
  let character = {
    ...createCharacter(catalog, {
      eraId: 'age_of_rebellion',
      name: 'Ezra Youth',
      speciesId: 'human',
      startingAge: 0,
    }),
    credits: 5000,
  };

  // At Age 0, infant activities are available
  const infantActivities = getAvailableActivitiesForCharacter(character, catalog).map((a) => a.id);
  assert.ok(infantActivities.includes('infant_astromech_peekaboo'));
  assert.ok(!infantActivities.includes('youth_side_hustle_parcel_runner'));

  // At Age 4, gentle pets like Loth-Cat unlock while Rancor Calf stays locked until 18
  character = { ...character, age: 4 };
  const afterLothCat = adoptPet(character, 'pet_loth_cat', catalog);
  assert.equal(afterLothCat.success, true);
  assert.equal((afterLothCat.state.ownedPets || []).length, 1);

  const afterRancorAt4 = adoptPet(afterLothCat.state, 'pet_rancor_calf', catalog);
  assert.equal(afterRancorAt4.success, false);
  assert.equal((afterRancorAt4.state.ownedPets || []).length, 1);

  // At Age 6, routine graduates to youngling_school_rhythm and Meet Neighbor unlocks as Neighborhood Friend
  character = {
    ...afterLothCat.state,
    age: 6,
    dailyLife: ensureDailyLifeState({ ...afterLothCat.state, age: 6 }),
  };
  assert.equal(character.dailyLife?.routineId, 'youngling_school_rhythm');

  const afterFriend = meetLocalNeighbor(character, catalog);
  assert.equal(afterFriend.success, true);
  const friendRel = afterFriend.state.relationships.find((r) => r.role === 'Neighborhood Friend');
  assert.ok(friendRel, '6-year-old should meet a Neighborhood Friend');

  // Cannot move in as roommate or go on planetary date at Age 6
  const afterRoommateAttempt = toggleRoommate(afterFriend.state, friendRel!.id, catalog);
  assert.equal(afterRoommateAttempt.success, false);
  assert.equal(ensureDailyLifeState(afterRoommateAttempt.state).roommateRelationshipId, null);

  const afterDateAttempt = goOnPlanetaryDate(afterFriend.state, friendRel!.id, catalog);
  assert.equal(afterDateAttempt.success, false);

  // At Age 8, parent personal arc is eligible while roommate/partner/rival Sabacc arcs remain locked
  character = {
    ...afterFriend.state,
    age: 8,
    dailyLife: ensureDailyLifeState({ ...afterFriend.state, age: 8 }),
  };
  const arcsAt8 = getEligiblePersonalArcs(character, catalog).map((a) => a.template.id);
  assert.ok(arcsAt8.includes('arc_family_pyke_debt'));
  assert.ok(!arcsAt8.includes('arc_rival_sabacc_grudge'));

  // At Age 11, youth side hustles (Ages 10-12) and youth club activities are available
  character = {
    ...character,
    age: 11,
    dailyLife: ensureDailyLifeState({ ...character, age: 11 }),
  };
  const youthActivities = getAvailableActivitiesForCharacter(character, catalog).map((a) => a.id);
  assert.ok(youthActivities.includes('youth_side_hustle_parcel_runner'));
  assert.ok(youthActivities.includes('youth_side_hustle_scrap_sorter'));
  assert.ok(youthActivities.includes('youth_side_hustle_droid_wash'));
  assert.ok(youthActivities.includes('child_astromech_youth_club'));

  // At Age 12, routine auto-graduates to youth_club_schedule
  character = {
    ...character,
    age: 12,
    dailyLife: ensureDailyLifeState({ ...character, age: 12 }),
  };
  assert.equal(character.dailyLife?.routineId, 'youth_club_schedule');

  // At Age 16, routine auto-graduates to dawn_commuter and speeders + solo travel unlock
  character = {
    ...character,
    age: 16,
    credits: 10000,
    dailyLife: ensureDailyLifeState({ ...character, age: 16 }),
  };
  assert.equal(character.dailyLife?.routineId, 'dawn_commuter');

  const afterLandspeederAt16 = purchaseAsset(character, 'landspeeder_x34', catalog);
  assert.equal(afterLandspeederAt16.success, true);
  assert.ok(afterLandspeederAt16.state.ownedAssetIds.includes('landspeeder_x34'));
});

test('Galactic Senate floor duties are gated by political/leadership role or high faction delegate standing', async () => {
  const catalog = await hydrateCatalogForEra(BASE_CATALOG, 'clone_wars', {
    fetcher: createLocalFileFetcher(),
  });
  const baseAdult = {
    ...createCharacter(catalog, {
      eraId: 'clone_wars',
      name: 'Owen Farmer',
      speciesId: 'human',
      startingAge: 24,
    }),
    credits: 10000,
  };

  // Adult with no political career, low rank, and no delegate rep cannot lobby or vote on the Senate floor
  const blockedVote = executeSenateLobbyAction(baseAdult, 'persuade_delegation', catalog);
  assert.equal(blockedVote.success, false);

  // Adult with 60+ Faction Delegate standing (or in a Political/Diplomatic career) can lobby and vote on the Senate floor
  const delegateState = {
    ...baseAdult,
    factionRep: {
      ...baseAdult.factionRep,
      [baseAdult.factionId]: 65,
    },
  };

  const allowedVote = executeSenateLobbyAction(delegateState, 'persuade_delegation', catalog);
  assert.equal(allowedVote.success, true);
});
