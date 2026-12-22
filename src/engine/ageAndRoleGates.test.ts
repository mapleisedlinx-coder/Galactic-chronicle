import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { BASE_CATALOG } from './catalog';
import { generateFamilyBackgroundSeed } from './familyLore';
import {
  createCharacter,
  hydrateCatalogForEra,
  selectDailyRoutine,
  practiceHobby,
  MEET_NEIGHBOR_COST,
  celebrateActiveFestival,
  getPlanetaryLivingAlmanac,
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
  getAnnualSystems2To7Economy,
  executeFleetOperation,
  upgradeFleetHull,
  recruitSquadronWingman,
  upgradeRacerPart,
  enterCircuitRace,
  disposeExcavatedRelic,
  signCelebritySponsorship,
  ensureCelebrityState,
  CELEBRITY_SPONSORSHIPS_CATALOG,
  generateBountyBoard,
  getEraAccurateSecretHandlers,
  getEraAccurateMasterCandidates,
  getEraAccurateRivalTemplates,
  getEraAccurateSecretApprentices,
  getEffectiveStatForExpanded,
  checkJobEligibility,
  checkPromotionEligibility,
  getPromotionGapAnalysis,
  checkEventChoiceAvailable,
  checkStarshipEligibility,
  purchaseStarship,
  continueAsChild,
  ageUpYear,
  getAnnualEconomyBreakdown,
  getGenderLabel,
  haveChildWithPartner,
  adoptFoundling,
} from './engine';
import {
  AGE_UP_ERA_EVENTS,
  getEraCycleEventsForEra,
  getEffectiveJobSalaryWithTempEvent,
  handleAgeUpEraEvent,
} from '../engine.js';
import { deriveCharacterVisual } from './characterVisual';
import {
  buyTradeCargo,
  sellTradeCargo,
  ensureTradeManifest,
  installStarshipUpgrade,
  equipLoadoutItem,
  getEffectiveShipStats,
  getLoadoutCheckBonuses,
  upgradeStrongholdWing,
  TRADE_COMMODITIES,
} from './sandboxFeatures';
import {
  adoptTransformationArc,
  ensureChronicleSystems,
  getBlueOptionsForEvent,
  getFleetLogisticsReport,
  restoreFleetCombatReadiness,
  toggleFleetMothball,
} from './chronicleSystems';
import { buyGalacticCommodity, sellGalacticCommodity } from './galacticMarket';
import {
  applyTacticalShowdownOutcome,
  createTacticalShowdownSession,
  installStarshipDeckModule,
} from './forgeAndShowdowns';
import {
  promoteEscortToFlagship,
  renameFleetCallsign,
  repairFleetDrydock,
  scrapTaskForceEscort,
  setFleetPatrolDirective,
} from './fleetExpansion';
import {
  acquireBeskarIngot,
  claimSyndicateTurf,
  forgeLivingHeirloom,
  getAnnualTurfDividends,
  performEverydayLifeMilestone,
  selectForceSpecialization,
  startHeistPlan,
  startPlanetaryConquest,
  swearMandalorianCreed,
} from './sagaExpansionEngine';
import {
  executeSovereigntyStatecraftAction,
  getSovereigntyStatecraftOptions,
} from './sovereigntyActions';
import { getCanonFlashpointsForCharacter } from './canonDivergence';
import {
  executeRegimeDecree,
  maintainAllOwnedProperties,
  performMilitaryLifeAction,
  relocatePlanetaryDistrict,
  selectMilitarySpecialization,
  toggleEstateSteward,
} from './livingGalaxyOverhaul';
import {
  executeRegimeStabilityAction,
  performPoliticalAction,
} from './engine';
import { checkForceDuelAccess } from './ageAndRoleGates';
import { createForceDuelSession, commitForceDuelOutcome } from './expansion/duels';
import { checkFunMinigameEligibility } from './catalogIndex';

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

  // Local planetary meal & festival charge credits at all ages (including minors under 16)
  const infantAlmanac = getPlanetaryLivingAlmanac(infant, catalog);
  const brokeMeal = enjoyLocalPlanetaryMeal({ ...infant, credits: 0 }, catalog);
  assert.equal(brokeMeal.success, false);
  const afterMeal = enjoyLocalPlanetaryMeal(infant, catalog);
  assert.equal(afterMeal.success, true);
  assert.equal(afterMeal.state.credits, infant.credits - infantAlmanac.localDish.price);
  if (infantAlmanac.activeFestival) {
    const afterFest = celebrateActiveFestival(afterMeal.state, catalog);
    assert.equal(afterFest.success, true);
    assert.equal(
      afterFest.state.credits,
      afterMeal.state.credits - infantAlmanac.activeFestival.cost
    );
  }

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
      // The age-eight ledger arc requires a living parent. An orphan cannot trigger it.
      familySeed: generateFamilyBackgroundSeed(catalog, {
        characterName: 'Ezra Youth',
        speciesId: 'human',
        homeworld: 'Coruscant',
        factionId: 'independent_civilian',
        eraId: 'age_of_rebellion',
        forcedStructure: 'two_parents',
      }),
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
  assert.equal(afterFriend.state.credits, character.credits - MEET_NEIGHBOR_COST);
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

test('inherited fleet flagships, podracers, and relics are held in childhood family trust with 0 upkeep until Age 16/18', async () => {
  const catalog = await hydrateCatalogForEra(BASE_CATALOG, 'age_of_rebellion', {
    fetcher: createLocalFileFetcher(),
  });
  const baseChild = createCharacter(catalog, {
    eraId: 'age_of_rebellion',
    name: 'Young Heir',
    speciesId: 'human',
    startingAge: 8,
  });

  const childWithInheritedAssets = {
    ...baseChild,
    age: 8,
    credits: 50000,
    fleetCommand: {
      hullId: 'rebel_xwing_squadron',
      hullName: 'T-65B X-Wing Starfighter Squadron',
      callsign: 'Rogue Squadron',
      category: 'starfighter_squadron' as const,
      wingmenCount: 4,
      maxWingmen: 12,
      upgradeLevel: 1 as const,
      readiness: 100,
      annualUpkeep: 2800,
      missionsCompleted: 3,
      eraCommissioned: 'age_of_rebellion',
      inheritedFromGeneration: 1,
    },
    racingState: {
      ownedRacer: {
        chassisId: 'radon_ulzer_pod',
        name: 'Twin-Sun Pod',
        vehicleClass: 'podracer' as const,
        baseSpeed: 64,
        engineLevel: 2,
        coolingLevel: 1,
        steeringLevel: 1,
        condition: 100,
        inheritedFromGeneration: 1,
      },
      racesEntered: 2,
      wins: 1,
      podiums: 2,
      championshipTrophies: [],
      totalEarnings: 15000,
    },
    archaeology: {
      chartedHyperlanes: 2,
      expeditionsCompleted: 2,
      relicsDonated: 0,
      ownedRelics: [
        {
          id: 'relic_1',
          relicDefId: 'zeffo_astrium',
          name: 'Zeffo Astrium',
          originCulture: 'Zeffo',
          passiveBonusLabel: '+3 Intellect',
          statKey: 'intellect' as const,
          statBonus: 3,
          museumValue: 14000,
          discoveredYear: -10,
          discoveredGeneration: 1,
          inheritedFromGeneration: 1,
        },
      ],
    },
  };

  // While under Age 18, inherited fleet flagship is held in family trust with 0 cr/yr upkeep
  const childEcon = getAnnualSystems2To7Economy(childWithInheritedAssets);
  assert.equal(childEcon.fleetUpkeep, 0);
  assert.equal(childEcon.hyperlaneRoyalties, 0);

  // Child cannot execute fleet sorties, recruit wingmen, or upgrade hull before Age 18
  assert.equal(executeFleetOperation(childWithInheritedAssets, 'sector_patrol').success, false);
  assert.equal(recruitSquadronWingman(childWithInheritedAssets).success, false);
  assert.equal(upgradeFleetHull(childWithInheritedAssets).success, false);

  // Child cannot upgrade podracer parts or enter circuit races before Age 16
  assert.equal(upgradeRacerPart(childWithInheritedAssets, 'engine').success, false);
  assert.equal(enterCircuitRace(childWithInheritedAssets, 'boonta_eve_classic', 0).success, false);

  // Child cannot donate or sell inherited relics before Age 16
  assert.equal(
    disposeExcavatedRelic(childWithInheritedAssets, 'relic_1', 'museum_donate').success,
    false
  );

  // At Age 16, racing, relic disposal, and hyperlane royalties unlock while fleet command remains in trust until 18
  const teenAt16 = { ...childWithInheritedAssets, age: 16 };
  assert.equal(getAnnualSystems2To7Economy(teenAt16).fleetUpkeep, 0);
  assert.equal(getAnnualSystems2To7Economy(teenAt16).hyperlaneRoyalties, 3600);
  assert.equal(upgradeRacerPart(teenAt16, 'engine').success, true);
  assert.equal(executeFleetOperation(teenAt16, 'sector_patrol').success, false);

  // At Age 18, fleet command comes out of trust and full operations unlock
  const adultAt18 = { ...childWithInheritedAssets, age: 18 };
  assert.equal(getAnnualSystems2To7Economy(adultAt18).fleetUpkeep, 2800);
  assert.equal(recruitSquadronWingman(adultAt18).success, true);
  assert.equal(executeFleetOperation(adultAt18, 'sector_patrol').success, true);
});

test('planetary commodity trading requires Age 18+ and selling all cargo cleans up avgCost', async () => {
  const catalog = await hydrateCatalogForEra(BASE_CATALOG, 'age_of_rebellion', {
    fetcher: createLocalFileFetcher(),
  });
  const shipId = catalog.starships[0]!.id;
  const commodityId = TRADE_COMMODITIES[0]!.id;
  const sponsorshipId = CELEBRITY_SPONSORSHIPS_CATALOG[0]!.id;
  const baseTeen = {
    ...createCharacter(catalog, {
      eraId: 'age_of_rebellion',
      name: 'Young Trader',
      speciesId: 'human',
      startingAge: 16,
    }),
    age: 16,
    credits: 30000,
    ownedStarshipIds: [shipId],
  };

  // 16-year-old cannot buy or sell planetary trade cargo
  const blockedBuy = buyTradeCargo(baseTeen, commodityId, 1, catalog);
  assert.equal(blockedBuy.success, false);

  // 16-year-old CAN install starship hardware refits and sign celebrity sponsorships at Age 16+, whereas a 12-year-old cannot
  const child12 = {
    ...baseTeen,
    age: 12,
    forceSensitive: true,
    celebrity: { ...ensureCelebrityState(baseTeen), fame: 80 },
    loadout: {
      ownedItemIds: ['gear_beskar_cuirass', 'kyber_ilum_blue'],
      equippedBySlot: {},
    },
  };
  assert.equal(
    installStarshipUpgrade(child12, shipId, 'smuggling_baffles', catalog).success,
    false
  );
  assert.equal(signCelebritySponsorship(child12, sponsorshipId).success, false);
  assert.equal(equipLoadoutItem(child12, 'armor_chassis', 'gear_beskar_cuirass').success, false);
  assert.equal(equipLoadoutItem(child12, 'kyber_crystal', 'kyber_ilum_blue').success, true);

  assert.equal(
    installStarshipUpgrade(baseTeen, shipId, 'smuggling_baffles', catalog).success,
    true
  );

  // At Age 18, buying and selling trade cargo succeeds and selling all units deletes avgCost[commodityId]
  const adultTrader = { ...baseTeen, age: 18 };
  const bought = buyTradeCargo(adultTrader, commodityId, 2, catalog);
  assert.equal(bought.success, true);
  assert.equal(ensureTradeManifest(bought.state).cargo[commodityId], 2);
  assert.ok(typeof ensureTradeManifest(bought.state).avgCost[commodityId] === 'number');

  const soldAll = sellTradeCargo(bought.state, commodityId, 2, catalog, () => 0.99);
  assert.equal(soldAll.success, true);
  assert.equal(ensureTradeManifest(soldAll.state).cargo[commodityId], undefined);
  assert.equal(ensureTradeManifest(soldAll.state).avgCost[commodityId], undefined);
});

test('Class-0.75 Coaxium Hyperdrive Coils retrofits Class 1.5 hyperdrive onto sublight hulls and unified check bonuses combine gear, stronghold wings, ship refits, droids, and relics', async () => {
  const catalog = await hydrateCatalogForEra(BASE_CATALOG, 'age_of_rebellion', {
    fetcher: createLocalFileFetcher(),
  });
  const sublightShip =
    catalog.starships.find((s) => s.hyperdrive_rating === null) ?? {
      id: 'tie_ln_sublight_test',
      name: 'TIE/ln Space Superiority Starfighter',
      class: 'Starfighter',
      manufacturer: 'Sienar Fleet Systems',
      eras: ['age_of_rebellion'],
      price: 22000,
      annual_upkeep: 450,
      faction_restriction: null,
      hyperdrive_rating: null,
      cargo_capacity: 1,
      combat_rating: 62,
      description: 'Short-range Imperial sublight interceptor.',
    };

  const catalogWithSublight = catalog.starships.some((s) => s.id === sublightShip.id)
    ? catalog
    : { ...catalog, starships: [...catalog.starships, sublightShip] };

  const baseAdult = {
    ...createCharacter(catalogWithSublight, {
      eraId: 'age_of_rebellion',
      name: 'Ace Retrofitter',
      speciesId: 'human',
      startingAge: 22,
    }),
    age: 22,
    credits: 80000,
    ownedStarshipIds: [sublightShip.id],
  };

  assert.equal(getEffectiveShipStats(baseAdult, sublightShip).hyperdriveRating, null);
  const installed = installStarshipUpgrade(
    baseAdult,
    sublightShip.id,
    'hyperdrive_coils',
    catalogWithSublight
  );
  assert.equal(installed.success, true);
  assert.equal(getEffectiveShipStats(installed.state, sublightShip).hyperdriveRating, 1.5);

  const upgradedAdult = {
    ...installed.state,
    shipUpgradesByShipId: {
      [sublightShip.id]: ['hyperdrive_coils', 'quad_turrets', 'smuggling_baffles'] as (
        | 'hyperdrive_coils'
        | 'deflector_plating'
        | 'smuggling_baffles'
        | 'quad_turrets'
      )[],
    },
    stronghold: {
      strongholdId: 'outer_rim_bastion' as const,
      name: 'Shadow Bastion',
      planetId: installed.state.currentPlanetId,
      foundedYear: installed.state.currentYear,
      wingLevels: {
        bacta_suite: 1,
        holocron_archive: 2,
        shadow_relay: 1,
        orbital_hangar: 1,
      },
    },
    archaeology: {
      chartedHyperlanes: 1,
      expeditionsCompleted: 1,
      relicsDonated: 0,
      ownedRelics: [
        {
          id: 'relic_rakata_1',
          relicDefId: 'rakata_mind_box',
          name: 'Rakatan Mind-Box',
          originCulture: 'Rakata',
          passiveBonusLabel: '+4 Intellect',
          statKey: 'intellect' as const,
          statBonus: 4,
          museumValue: 18000,
          discoveredYear: 0,
          discoveredGeneration: 1,
        },
      ],
    },
  };

  const bonuses = getLoadoutCheckBonuses(upgradedAdult);
  // all: +1 (bacta_suite lv 1)
  assert.equal(bonuses.all, 1);
  // intellect: +4 (holocron_archive lv 2) + 1 (shadow_relay lv 1) + 2 (hyperdrive_coils) + 4 (relic) = 11
  assert.equal(bonuses.intellect, 11);
  // combat: +2 (orbital_hangar lv 1) + 3 (quad_turrets) = 5
  assert.equal(bonuses.combat, 5);
  // charisma: +2 (shadow_relay lv 1) + 2 (smuggling_baffles) = 4
  assert.equal(bonuses.charisma, 4);

  const expandedIntellect = getEffectiveStatForExpanded(upgradedAdult, 'intellect');
  assert.equal(expandedIntellect, upgradedAdult.stats.intellect + 11 + 1);
});

test('era-accurate lore helpers adapt handlers, bounties, mentors, rivals, and secret apprentices across Star Wars eras', () => {
  const dawnHandlers = getEraAccurateSecretHandlers('dawn_of_jedi');
  const empireHandlers = getEraAccurateSecretHandlers('reign_of_empire');
  const firstOrderHandlers = getEraAccurateSecretHandlers('rise_of_first_order');
  assert.ok(dawnHandlers.some((h) => h.name.includes("Je'daii") || h.name.includes('Rakatan')));
  assert.ok(empireHandlers.some((h) => h.name.includes('Fulcrum') || h.name.includes('ISB')));
  assert.ok(firstOrderHandlers.some((h) => h.name.includes('Resistance') || h.name.includes('First Order')));

  const dawnBounties = generateBountyBoard(-25790, () => 0.25, 'dawn_of_jedi');
  const cloneWarsBounties = generateBountyBoard(-21, () => 0.25, 'clone_wars');
  assert.ok(dawnBounties.some((b) => b.issuerLabel.includes("Je'daii") || b.issuerLabel.includes('Tython')));
  assert.ok(
    cloneWarsBounties.some(
      (b) =>
        b.issuerLabel.includes('Republic') ||
        b.issuerLabel.includes('Mandalore') ||
        b.issuerLabel.includes('Pyke')
    )
  );

  const oldRepMasters = getEraAccurateMasterCandidates('old_republic');
  const highRepMasters = getEraAccurateMasterCandidates('high_republic');
  assert.ok(oldRepMasters.some((m) => m.title.includes('Revanchist') || m.title.includes('Mandalorian')));
  assert.ok(highRepMasters.some((m) => m.title.includes('Starlight') || m.title.includes('Pathfinder')));

  const dawnRivals = getEraAccurateRivalTemplates('dawn_of_jedi');
  const newRepRivals = getEraAccurateRivalTemplates('new_republic');
  assert.ok(dawnRivals.some((r) => r.title.includes('Flesh Raider') || r.title.includes('Force Hound')));
  assert.ok(newRepRivals.some((r) => r.title.includes('Remnant') || r.title.includes('New Republic')));

  const dawnApprentices = getEraAccurateSecretApprentices('dawn_of_jedi');
  assert.ok(dawnApprentices.some((a) => a.includes('Bogan') || a.includes('Hound')));
});

test('playthrough integration: Age 16 starship registration, Unknown Regions refit jump, unified career/event stat bonuses, and posthumous dynasty inheritance', async () => {
  const catalog = await hydrateCatalogForEra(BASE_CATALOG, 'age_of_rebellion', {
    fetcher: createLocalFileFetcher(),
  });
  const base = createCharacter(
    catalog,
    {
      name: 'Kaelen Vance',
      eraId: 'age_of_rebellion',
      speciesId: 'human',
    },
    () => 0.42
  );

  // 1. Age 16 shipyard registration & Unknown Regions jump via hyperdrive_coils refit
  const class2Ship =
    catalog.starships.find(
      (s) =>
        s.eras.includes('age_of_rebellion') &&
        !s.faction_restriction &&
        s.hyperdrive_rating !== null &&
        s.hyperdrive_rating > 1.8 &&
        s.hyperdrive_rating <= 2.5
    ) ?? {
      id: 'test_freighter_c20',
      name: 'Corellian Bulk Freighter',
      class: 'Light Freighter',
      price: 25000,
      annual_upkeep: 800,
      cargo_capacity: 40,
      faction_restriction: null,
      hyperdrive_rating: 2.0,
      combat_rating: 45,
      eras: ['age_of_rebellion'],
      description: 'Dependable Class 2.0 hyperdrive freighter.',
    };
  const catalogWithShip = catalog.starships.some((s) => s.id === class2Ship.id)
    ? catalog
    : { ...catalog, starships: [...catalog.starships, class2Ship] };

  const age15 = { ...base, age: 15, credits: 500000 };
  assert.equal(checkStarshipEligibility(age15, class2Ship, catalogWithShip).eligible, false);

  const age16 = { ...base, age: 16, credits: 500000 };
  assert.equal(checkStarshipEligibility(age16, class2Ship, catalogWithShip).eligible, true);
  const boughtShip = purchaseStarship(age16, class2Ship.id, catalogWithShip);
  assert.equal(boughtShip.success, true);

  const unknownPlanet =
    catalogWithShip.planets.find((p) => p.region.toLowerCase().includes('unknown')) ?? {
      id: 'csilla_test',
      name: 'Csilla',
      region: 'Unknown Regions',
      controlling_faction: 'chiss_ascendancy',
      controlling_faction_by_era: { age_of_rebellion: 'chiss_ascendancy' },
      cost_of_living: 1000,
      crime_rate: 15,
      available_services: ['shipyard', 'medical'],
      danger_level: 55,
      force_nexus: false,
      description: 'Frozen capital of the Chiss Ascendancy.',
    };
  const catalogWithUnknown = catalogWithShip.planets.some((p) => p.id === unknownPlanet.id)
    ? catalogWithShip
    : { ...catalogWithShip, planets: [...catalogWithShip.planets, unknownPlanet] };

  // Class 1.5 factory hyperdrive cannot reach Unknown Regions before refit
  const preRefitTravel = travelToPlanet(boughtShip.state, unknownPlanet.id, catalogWithUnknown);
  assert.equal(preRefitTravel.success, false);

  // Installing Class-0.75 Coaxium Hyperdrive Coils lowers 2.0 -> 1.25 (<= 1.8)
  const refitted = installStarshipUpgrade(
    boughtShip.state,
    class2Ship.id,
    'hyperdrive_coils',
    catalogWithUnknown
  );
  assert.equal(refitted.success, true);
  const postRefitTravel = travelToPlanet(refitted.state, unknownPlanet.id, catalogWithUnknown);
  assert.equal(postRefitTravel.success, true);
  assert.equal(postRefitTravel.state.currentPlanetId, unknownPlanet.id);

  // 2. Unified effective stats across checkJobEligibility, checkPromotionEligibility, and checkEventChoiceAvailable
  const adultLowStats = {
    ...postRefitTravel.state,
    age: 24,
    stats: {
      health: 80,
      morale: 80,
      intellect: 50,
      combat: 50,
      charisma: 50,
    },
    loadout: {
      ownedItemIds: ['gear_beskar_cuirass', 'cyber_aj6_cognitive', 'gear_westar_pistols'],
      equippedBySlot: {
        armor_chassis: 'gear_beskar_cuirass',
        cyber_implant: 'cyber_aj6_cognitive',
        weapon_relic: 'gear_westar_pistols',
      },
    },
    stronghold: {
      strongholdId: 'outer_rim_bastion' as const,
      name: 'Kaelen Citadel',
      planetId: unknownPlanet.id,
      foundedYear: postRefitTravel.state.currentYear,
      wingLevels: {
        bacta_suite: 2,
        holocron_archive: 2,
        orbital_hangar: 2,
      },
    },
  };

  const highIntellectJob = {
    ...catalogWithUnknown.jobs[0]!,
    id: 'test_chief_engineer',
    title: 'Chief Hyperdrive Architect',
    faction: adultLowStats.factionId,
    rankTier: 1,
    rankLabel: 'Tier I',
    salary: 18000,
    era: ['age_of_rebellion'],
    requirements: {
      minAge: 18,
      minFactionRep: -100,
      minStats: { intellect: 58 },
      force: { requiredSensitive: false },
    },
    annualStatGrowth: { intellect: 2 },
    promotion_paths: ['test_sector_director'],
    promotionPath: {
      nextJobId: 'test_sector_director',
      branchJobIds: ['test_sector_director'],
      yearsRequired: 1,
      minFactionRep: -100,
      minPerformanceStats: { intellect: 60 },
    },
    description: 'Lead architect of experimental hyperdrives.',
  };
  const highDirectorJob = {
    ...highIntellectJob,
    id: 'test_sector_director',
    title: 'Sector Engineering Director',
    rankTier: 2,
    rankLabel: 'Tier II',
    salary: 28000,
    requirements: {
      ...highIntellectJob.requirements,
      minStats: { intellect: 60 },
    },
  };
  const catalogWithTestJobs = {
    ...catalogWithUnknown,
    jobs: [...catalogWithUnknown.jobs, highIntellectJob, highDirectorJob],
  };

  // Base intellect is 50, but neural_implant_mk3 + holocron_archive + bacta_suite + hyperdrive_coils push effective intellect well above 60
  const jobElig = checkJobEligibility(adultLowStats, highIntellectJob, catalogWithTestJobs);
  assert.equal(jobElig.eligible, true);

  const employedState = {
    ...adultLowStats,
    currentJobId: highIntellectJob.id,
    yearsInCurrentJob: 3,
  };
  const promoCheck = checkPromotionEligibility(employedState, catalogWithTestJobs);
  assert.equal(promoCheck.eligible, true);
  const gapAnalysis = getPromotionGapAnalysis(employedState, catalogWithTestJobs);
  assert.ok(gapAnalysis);
  assert.equal(
    gapAnalysis.gaps.some((g) => g.kind === 'stat'),
    false
  );

  const choiceCheck = checkEventChoiceAvailable(
    employedState,
    {
      id: 'test_choice',
      label: 'Override the Rakatan nav-computer',
      outcomeText: 'Nav-computer overridden!',
      requirements: {
        minStats: { intellect: 58 },
      },
      effects: {
        morale: 5,
      },
    },
    catalogWithTestJobs
  );
  assert.equal(choiceCheck.eligible, true);

  // 3. Complete posthumous dynasty inheritance (loadout, unique gear, portfolio, pets, tamed creatures)
  const childId = 'rel_child_heir_1';
  const parentAtDeath = {
    ...employedState,
    alive: false,
    ownedPets: [
      {
        id: 'pet_loth_1',
        templateId: 'loth_cat',
        name: 'Murley',
        species: 'Loth-cat',
        age: 2,
        maxLifespan: 14,
        happiness: 95,
        health: 100,
        annualUpkeep: 150,
        moraleBonus: 4,
        combatBonus: 1,
      },
    ],
    tamedCreatures: [
      {
        id: 'creature_1',
        name: 'Bramble',
        speciesId: 'blurrg_mount' as const,
        speciesName: 'Blurrg',
        homeworld: 'Ryloth',
        bondLevel: 95,
        moraleBonus: 4,
        combatBonus: 3,
        charismaBonus: 2,
        annualUpkeep: 400,
      },
    ],
    portfolio: {
      kuati_drive_yards: {
        shares: 15,
        avgCost: 900,
      },
    },
    unlockedMilestoneIds: ['ms_imperial_1'],
    ownedUniqueGear: [
      {
        milestoneId: 'ms_imperial_1',
        path: 'military' as const,
        rewardType: 'unique_gear' as const,
        itemId: 'gear_1',
        itemName: 'Grand Moff Command Cylinder',
        itemDescription: 'Encrypted sector command cylinder.',
        annualStipend: 1500,
        unlockedYear: employedState.currentYear - 1,
        unlockedJobTitle: 'Chief Hyperdrive Architect',
        passiveBonus: {
          type: 'all_checks' as const,
          value: 4,
          summary: '+4 All Checks',
        },
      },
    ],
    relationships: [
      ...employedState.relationships,
      {
        id: childId,
        name: 'Lyra Vance',
        role: 'Child' as const,
        species: 'Human',
        age: 12,
        affinity: 95,
        status: 'Alive' as const,
        forceSensitive: true,
        Notes: 'Heir to the Vance dynasty.',
      },
    ],
  };

  const inherited = continueAsChild(parentAtDeath, childId, catalogWithTestJobs);
  assert.equal(inherited.success, true);
  // Child inherits all owned loadout items, while age 16+ items are unequipped at age 12
  assert.equal(inherited.state.loadout?.ownedItemIds.length, 3);
  assert.equal(Object.keys(inherited.state.loadout?.equippedBySlot ?? {}).length, 0);
  // Child inherits milestone gear, stock portfolio, pets, and tamed creatures
  assert.equal(inherited.state.ownedUniqueGear?.length, 1);
  assert.equal(inherited.state.unlockedMilestoneIds?.includes('ms_imperial_1'), true);
  assert.equal(inherited.state.portfolio?.kuati_drive_yards?.shares, 15);
  assert.equal(inherited.state.ownedPets?.length, 1);
  assert.equal(inherited.state.tamedCreatures?.length, 1);
});

test('End-of-age-up event handler in engine.js selects from events.json, temporarily modifies stats and job salary by active era, and reverts temporary deltas cleanly', async () => {
  const catalog = await hydrateCatalogForEra(BASE_CATALOG, 'clone_wars', {
    fetcher: createLocalFileFetcher(),
  });
  assert.equal(AGE_UP_ERA_EVENTS.length >= 30, true);

  const cloneWarsEvents = getEraCycleEventsForEra('clone_wars');
  assert.equal(cloneWarsEvents.length >= 3, true);

  const initial = createCharacter(catalog, {
    name: 'Aayla Vane',
    gender: 'female',
    eraId: 'clone_wars',
    startingAge: 22,
    factionId: 'galactic_republic',
  });
  const testJob = catalog.jobs[0];
  assert.ok(testJob);

  const withJob = {
    ...initial,
    currentJobId: testJob.id,
    stats: {
      health: 70,
      morale: 70,
      intellect: 50,
      combat: 50,
      charisma: 50,
    },
  };

  // Deterministically select the first Clone Wars temporary era event
  const step1 = handleAgeUpEraEvent(withJob, () => 0.01);
  assert.ok(step1.activeTempEvent);
  assert.equal(step1.activeTempEvent?.eraId, 'clone_wars');
  assert.notEqual(step1.activeTempEvent?.tempSalaryDeltaPct, 0);

  // Verify temporary salary modifier alters effective job salary and annual economy breakdown
  const modifiedSalary = getEffectiveJobSalaryWithTempEvent(step1, testJob.salary);
  assert.notEqual(modifiedSalary, testJob.salary);
  const baseBreakdown = getAnnualEconomyBreakdown(withJob, catalog);
  const modifiedBreakdown = getAnnualEconomyBreakdown(step1, catalog);
  assert.notEqual(modifiedBreakdown.salary, baseBreakdown.salary);

  // When a new age-up cycle triggers handleAgeUpEraEvent, previous temporary stat deltas are reverted first
  const step2 = handleAgeUpEraEvent(step1, () => 0.95);
  assert.ok(step2.activeTempEvent);
  const applied2 = step2.activeTempEvent!.appliedStatDeltas;
  assert.equal(step2.stats.combat, 50 + (applied2.combat ?? 0));
  assert.equal(step2.stats.intellect, 50 + (applied2.intellect ?? 0));
  assert.equal(step2.stats.charisma, 50 + (applied2.charisma ?? 0));

  // Verify ageUpYear automatically invokes handleAgeUpEraEvent at the end of every cycle
  const aged = ageUpYear(withJob, catalog, () => 0.25);
  assert.ok(aged.activeTempEvent);
  assert.equal(aged.activeTempEvent?.eraId, aged.eraId);
});

test('Gender selection (male, female, non-binary) works across character creation, SVG visual profiles, children, and dynasty inheritance', () => {
  for (const gender of ['male', 'female', 'non-binary'] as const) {
    const char = createCharacter(BASE_CATALOG, {
      name: `Test ${gender}`,
      gender,
      eraId: 'clone_wars',
      startingAge: 24,
    });
    assert.equal(char.gender, gender);

    const visual = deriveCharacterVisual({
      name: char.name,
      gender: char.gender,
      speciesId: char.speciesId,
      factionId: char.factionId,
      age: char.age,
    });
    assert.equal(visual.gender, gender);
  }

  assert.equal(getGenderLabel('male'), 'Male');
  assert.equal(getGenderLabel('female'), 'Female');
  assert.equal(getGenderLabel('non-binary'), 'Non-Binary');

  const parent = {
    ...createCharacter(BASE_CATALOG, {
      name: 'Kaelen Vey',
      gender: 'non-binary',
      eraId: 'clone_wars',
      startingAge: 28,
    }),
    credits: 25000,
    relationships: [
      {
        id: 'partner_1',
        name: 'Lyra Sol',
        role: 'Spouse' as const,
        gender: 'female' as const,
        species: 'Human',
        speciesId: 'human',
        affinity: 90,
        married: true,
        alive: true,
      },
    ],
  };

  const childRes = haveChildWithPartner(parent, 'partner_1', BASE_CATALOG, undefined, () => 0.75);
  assert.equal(childRes.success, true);
  const childRel = childRes.state.relationships.find((r) => r.id !== 'partner_1');
  assert.ok(childRel);
  assert.ok(
    childRel.gender === 'male' || childRel.gender === 'female' || childRel.gender === 'non-binary'
  );

  const adoptedRes = adoptFoundling(childRes.state, BASE_CATALOG, undefined, () => 0.92);
  assert.equal(adoptedRes.success, true);
  const adoptedRel = adoptedRes.state.relationships.find(
    (r) => r.id !== 'partner_1' && r.id !== childRel.id
  );
  assert.ok(adoptedRel);
  assert.equal(adoptedRel.gender, 'non-binary');

  const heirRes = continueAsChild(adoptedRes.state, adoptedRel.id, BASE_CATALOG);
  assert.equal(heirRes.success, true);
  assert.equal(heirRes.state.gender, 'non-binary');
});

test('comprehensive age locks enforce canonical thresholds across Chronicle, Exchange, Fleet, Showdowns, Saga, Sovereignty, Canon Divergence, Overhaul, and Story Engine', async () => {
  const catalog = await hydrateCatalogForEra(BASE_CATALOG, 'age_of_rebellion', {
    fetcher: createLocalFileFetcher(),
  });
  const baseChild = {
    ...createCharacter(catalog, {
      eraId: 'age_of_rebellion',
      name: 'Young Ezra',
      speciesId: 'human',
      startingAge: 8,
    }),
    age: 8,
    credits: 500000,
    forceSensitive: true,
    highestRankTier: 12,
    actionsRemaining: 5,
    ownedStarshipIds: [catalog.starships[0]!.id],
    stronghold: {
      strongholdId: 'outer_rim_bastion' as const,
      name: 'Family Bastion',
      planetId: catalog.planets[0]!.id,
      foundedYear: -4,
      wingLevels: {
        bacta_suite: 0,
        holocron_archive: 0,
        shadow_relay: 0,
        orbital_hangar: 0,
      },
    },
    fleetCommand: {
      hullId: 'cr90_corvette',
      hullName: 'CR90 Corellian Corvette',
      callsign: 'Heirloom Star',
      category: 'capital_flagship' as const,
      wingmenCount: 4,
      maxWingmen: 12,
      upgradeLevel: 1 as const,
      readiness: 65,
      annualUpkeep: 2800,
      basePower: 38,
      victories: 0,
      missionsCompleted: 0,
      eraCommissioned: 'age_of_rebellion',
      acquiredYear: -5,
      escorts: [
        {
          id: 'esc_1',
          hullId: 'nebulon_b',
          name: 'Escort One',
          shipClass: 'Frigate' as const,
          role: 'Escort',
          power: 18,
          annualUpkeep: 900,
          integrity: 70,
          acquiredYear: -5,
          acquiredVia: 'purchased' as const,
        },
      ],
      officers: [],
      patrolDirective: 'standby_reserve' as const,
      installedUpgrades: [],
    },
  };

  // 1. Chronicle Systems (Age 16+ Transformation Arcs; Age 18+ Fleet Logistics)
  const childSys = ensureChronicleSystems(baseChild, catalog);
  const childWithSys = {
    ...baseChild,
    chronicleSystems: childSys,
  };
  assert.equal(adoptTransformationArc(childWithSys, 'arc_rebel_cell').success, false);
  assert.equal(
    getBlueOptionsForEvent(
      childWithSys,
      {
        id: 'evt_test',
        title: 'Test Event',
        prompt: 'Test prompt',
        category: 'personal',
      },
      catalog
    ).length,
    0
  );
  assert.equal(toggleFleetMothball(childWithSys).success, false);
  assert.equal(restoreFleetCombatReadiness(childWithSys).success, false);
  assert.equal(getFleetLogisticsReport(childWithSys).effectiveAnnualUpkeep, 0);

  // 2. Galactic Exchange (Age 16+ legal, Age 18+ contraband)
  assert.equal(buyGalacticCommodity(baseChild, catalog, 'bacta_vials', 1).success, false);
  assert.equal(sellGalacticCommodity(baseChild, catalog, 'bacta_vials', 1).success, false);
  const teen16 = { ...baseChild, age: 16 };
  assert.equal(buyGalacticCommodity(teen16, catalog, 'bacta_vials', 1).success, true);
  assert.equal(buyGalacticCommodity(teen16, catalog, 'ryll_spice', 1).success, false);
  const adult18 = { ...baseChild, age: 18 };
  assert.equal(buyGalacticCommodity(adult18, catalog, 'ryll_spice', 1).success, true);

  // 3. Starship Deck Modules (Age 16+) & Tactical Showdowns (Age 16+ duel / Age 18+ sabacc & senate)
  assert.equal(installStarshipDeckModule(baseChild, 'hidden_smuggling_hold').success, false);
  const duelWin = {
    ...createTacticalShowdownSession(baseChild, 'duel'),
    finished: true,
    won: true,
    playerMomentum: 80,
  };
  const sabaccWin = {
    ...createTacticalShowdownSession(teen16, 'sabacc'),
    finished: true,
    won: true,
    playerMomentum: 80,
  };
  const senateWin = {
    ...createTacticalShowdownSession(teen16, 'senate'),
    finished: true,
    won: true,
    playerMomentum: 80,
  };
  assert.equal(applyTacticalShowdownOutcome(baseChild, duelWin).meritDelta, 0);
  assert.equal(applyTacticalShowdownOutcome(teen16, sabaccWin).meritDelta, 0);
  assert.equal(applyTacticalShowdownOutcome(teen16, senateWin).meritDelta, 0);
  assert.ok(applyTacticalShowdownOutcome(teen16, duelWin).meritDelta > 0);

  // Non-Force-sensitive adults cannot fight lightsaber duels, but can still run naval blockade showdowns
  const nonForceAdult = { ...adult18, forceSensitive: false, forceLevel: 0 };
  assert.equal(checkForceDuelAccess(nonForceAdult).allowed, false);
  assert.match(checkForceDuelAccess(nonForceAdult).reason ?? '', /Force sensitivity/i);
  assert.equal(checkForceDuelAccess(adult18).allowed, true);
  assert.equal(applyTacticalShowdownOutcome(nonForceAdult, duelWin).meritDelta, 0);
  const saberDuelSession = { ...createForceDuelSession(nonForceAdult), outcome: 'victory' as const };
  assert.equal(commitForceDuelOutcome(nonForceAdult, saberDuelSession).success, false);
  const saberMinigame = {
    id: 'test_lightsaber_duel',
    name: 'Lightsaber Form Sparring',
    type: 'lightsaber_duel' as const,
    title: 'Lightsaber Form Sparring',
    subtitle: 'Blade clash',
    description: 'Practice blade forms against an opponent.',
    category: 'combat' as const,
    requiresForceSensitive: false,
    minAge: 16,
    cost: 0,
    primaryStat: 'combat' as const,
    rewardCredits: 250,
    rewardStats: { combat: 2 },
    failStats: { morale: -2 },
  };
  assert.equal(checkFunMinigameEligibility(nonForceAdult, saberMinigame).eligible, false);
  assert.equal(checkFunMinigameEligibility(adult18, saberMinigame).eligible, true);
  const blockadeWin = {
    ...createTacticalShowdownSession(nonForceAdult, 'blockade'),
    finished: true,
    won: true,
    playerMomentum: 80,
  };
  assert.ok(applyTacticalShowdownOutcome(nonForceAdult, blockadeWin).meritDelta > 0);

  // 4. Stronghold Wing Upgrade (Age 18+) & Fleet Expansion (Age 18+)
  assert.equal(upgradeStrongholdWing(baseChild, 'bacta_suite').success, false);
  assert.equal(upgradeStrongholdWing(teen16, 'bacta_suite').success, false);
  assert.equal(upgradeStrongholdWing(adult18, 'bacta_suite').success, true);

  assert.equal(promoteEscortToFlagship(teen16, 'esc_1').success, false);
  assert.equal(scrapTaskForceEscort(teen16, 'esc_1').success, false);
  assert.equal(renameFleetCallsign(teen16, 'Kid Fleet').success, false);
  assert.equal(repairFleetDrydock(teen16).success, false);
  assert.equal(setFleetPatrolDirective(teen16, 'anti_piracy_sweep').success, false);
  assert.equal(renameFleetCallsign(adult18, 'Adult Armada').success, true);

  // 5. Saga Expansion (Conquest 16+, Heists/Turf 16+, Everyday Milestones 12/16/18+, Force/Creed 12+, Beskar/Heirloom 14+)
  assert.equal(startPlanetaryConquest(baseChild, catalog, catalog.planets[0]!.id).success, false);
  assert.equal(startHeistPlan(baseChild, 'canto_bight_vault').success, false);
  assert.equal(claimSyndicateTurf(baseChild, 'nar_shaddaa_promenade').success, false);
  assert.equal(getAnnualTurfDividends(baseChild), 0);
  assert.equal(performEverydayLifeMilestone(baseChild, 'life_cantina_night').success, false);
  assert.equal(performEverydayLifeMilestone(teen16, 'life_cantina_night').success, false);
  assert.equal(selectForceSpecialization(baseChild, 'guardian').success, false);
  assert.equal(swearMandalorianCreed(baseChild, 'children_of_watch').success, false);
  assert.equal(acquireBeskarIngot(baseChild).success, false);
  assert.equal(forgeLivingHeirloom(baseChild, 'My Blade', 'blade').success, false);

  const youth12 = { ...baseChild, age: 12 };
  const sworn12 = swearMandalorianCreed(youth12, 'children_of_watch');
  assert.equal(sworn12.success, true);
  assert.equal(acquireBeskarIngot(sworn12.state).success, false);
  const teen14Sworn = { ...sworn12.state, age: 14 };
  assert.equal(acquireBeskarIngot(teen14Sworn).success, true);

  // 6. Sovereignty Statecraft (Age 18+), Canon Divergence (Age 18+), Politics & Regime Stability (Age 18+)
  assert.equal(getSovereigntyStatecraftOptions(teen16, catalog).every((o) => !o.unlocked), true);
  assert.equal(executeSovereigntyStatecraftAction(teen16, 'sovereign_war_bond_levy', catalog).success, false);
  assert.equal(
    getCanonFlashpointsForCharacter(teen16, catalog).every((f) => !f.eligible),
    true
  );
  assert.equal(performPoliticalAction(teen16, 'campaign_lobby', catalog).success, false);
  assert.equal(executeRegimeStabilityAction(teen16, catalog).success, false);

  // 7. Living Galaxy Overhaul (Military 16+, Regime Decree 18+, Districts & Steward 16+)
  assert.equal(selectMilitarySpecialization(baseChild, 'starfighter_ace').ok, false);
  assert.equal(performMilitaryLifeAction(baseChild, 'combat_therapy').ok, false);
  assert.equal(executeRegimeDecree(teen16, 'declare_emergency_powers', catalog).ok, false);
  assert.equal(relocatePlanetaryDistrict(baseChild, 'upper_spire').ok, false);
  assert.equal(toggleEstateSteward(baseChild).enabled, false);
  assert.equal(maintainAllOwnedProperties(baseChild).ok, false);

  assert.equal(selectMilitarySpecialization(teen16, 'starfighter_ace').ok, true);
  assert.equal(relocatePlanetaryDistrict(teen16, 'upper_spire').ok, true);
});




