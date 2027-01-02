import {getWorldArrivalView,resolveCurrentWorldArrivalChoice} from './worldStory/arrivals';
import {getTravelCost} from './simulation/travel';
import {withFixtureCareerProof} from '../testing/careerProofFixture';
import {getRequiredPlanetsForJob} from './jobLocation';
import {actualCareerStation} from './careerNetwork';
import test from 'node:test';
import assert from 'node:assert/strict';
import { createLocalFileFetcher } from '../testing/catalogFetcher';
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
  applyForJob,
  getVenuePurchaseOffer,
  transferBusinessCapital,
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

  const afterHyperspaceAttempt = initiateHyperspaceVoyage(infant, 'corellia', getTravelCost(infant,'corellia',catalog), 'safe_core', catalog);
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
  assert.deepEqual(getAvailableSmugglingContracts(infant, catalog), []);
  const sampleContracts = getAvailableSmugglingContracts({...infant,age:18}, catalog);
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
  assert.equal(afterVenueAttempt.state,infant);
  // Simulate a minor beneficiary of an actual funded company, not a fabricated
  // company balance. The age lock remains authoritative over reserve cash.
  const adult=createCharacter(catalog,{eraId:'age_of_rebellion',name:'Adult founder',speciesId:'human',startingAge:24,factionId:'independent_civilian',homeworld:'Corellia'});
  const job=catalog.jobs.find(j=>j.id.endsWith('_civ_business_owner'))!;
  const hired=applyForJob({...adult,credits:25000,actionsRemaining:5,stats:{...adult.stats,intellect:95,charisma:95}},job.id,catalog);
  assert.ok(hired.success,hired.message);
  const purchaseCost=getVenuePurchaseOffer(hired.state,'spaceport_cantina',catalog).cost;
  const funded=transferBusinessCapital(hired.state,catalog,'contribute',purchaseCost);
  assert.ok(funded.success,funded.message);
  assert.ok(getVenuePurchaseOffer(funded.state,'spaceport_cantina',catalog).allowed);
  const minorBeneficiary={...funded.state,age:0,currentJobId:null};
  assert.equal(acquireVenueBusiness(minorBeneficiary,'spaceport_cantina',catalog).state,minorBeneficiary);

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
      homeworld: 'Coruscant',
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

  // Complete the actual lawful arrival before starting independent career checks.
  // A pending local encounter is not an open appointment or a completed arrival dialogue.
  const arrival = getWorldArrivalView(postRefitTravel.state, catalogWithUnknown);
  assert.ok(arrival, 'The refitted jump creates a real arrival visit.');
  const settledArrival = resolveCurrentWorldArrivalChoice(postRefitTravel.state, 'arrival_continue', catalogWithUnknown);
  assert.equal(settledArrival.success, true);
  assert.equal(settledArrival.state.currentPlanetId, unknownPlanet.id);
  assert.equal(settledArrival.state.credits, postRefitTravel.state.credits);
  assert.equal(settledArrival.state.worldStory?.pendingArrival, null);

  // 2. Unified effective stats across checkJobEligibility, checkPromotionEligibility, and checkEventChoiceAvailable
  const adultLowStats = {
    ...settledArrival.state,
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
  assert.equal(jobElig.eligible, true, jobElig.reasons.join("; "));

  const employedState = {
    ...adultLowStats,
    currentJobId: highIntellectJob.id,
    yearsInCurrentJob: 3,
  };
  const provedEmployed=withFixtureCareerProof(employedState,2,catalogWithTestJobs);
  const promoCheck = checkPromotionEligibility(provedEmployed, catalogWithTestJobs);
  assert.equal(promoCheck.eligible, true);
  const gapAnalysis = getPromotionGapAnalysis(provedEmployed, catalogWithTestJobs);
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

  const testJob = catalog.jobs.find(j=>j.id==='cw_rep_navy_cadet');
  assert.ok(testJob);
  const station=getRequiredPlanetsForJob(testJob,catalog)[0]??catalog.planets.find(p=>p.id==='coruscant')!;
  const initial = createCharacter(catalog, {
    name: 'Aayla Vane',
    gender: 'female',
    speciesId:'human',
    eraId: 'clone_wars',
    startingAge: 22,
    factionId: 'galactic_republic',
    homeworld:station.name,
  });
  // A real paid appointment, not an unsupported currentJobId. Controlled
  // strong entry stats isolate salary/event mechanics from hiring difficulty.
  const hired=applyForJob({...initial,stats:{health:95,morale:95,intellect:95,combat:95,charisma:95},factionRep:{...initial.factionRep,galactic_republic:95}},testJob.id,catalog);
  assert.ok(hired.success,hired.message);assert.ok(actualCareerStation(hired.state,catalog));

  const withJob = {
    ...hired.state,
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
  assert.ok(baseBreakdown.salary>0,'A lawful appointment must have actual ordinary salary.');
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
      // The biology/inheritance fixture needs a fertile human, not a random
      // species that may be a sentient droid. Other tests cover droid adoption.
      speciesId: 'human',
      startingAge: 28,
    }, () => 0.42),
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





// Boundary checks use the authored gates rather than one blanket age-18 rule.
import { buildCatalogForEra } from './testCatalog';
import { AGE_GATES, checkEventAgeAccess, checkPetAdoptionAccess, getJobMinimumAge } from './ageAndRoleGates';
import { checkActivityEligibility, checkAssetEligibility, checkCrimeEligibility, checkJobMinigameEligibility, getMinigamesForJob } from './catalogIndex';
import { executeJobOperation, getAvailableJobOperations, applyMinigameOutcome, selectYouthTrack } from './engine';
import { checkGalacticActivityEligibility } from './simulation/planetActivities';
import { commitLiveCantinaResult, purchaseFathierTip } from './expansion/cantina';
import { setYouthFocusTrack, joinYouthClub, selectYouthFirstKeepsake, resolveYouthCaperChoice, resolveYouthDrillOutcome, YOUTH_CAPERS, YOUTH_CLUBS } from './youthEngine';
import { evaluateLuckyBreakEvent } from './simulation/addictiveLoops';
import { evaluateOrganicCareerEvent, applyLivingPulsePostChoice, runQuickWorkOrStudy, runQuickSocialSpark, runQuickHustleOrPrank } from './simulation/livingPulse';
import { resolveEventChoice } from './simulation/eventChoices';
import { startWorkplaceArc, performWorkplaceAction } from './workplaceStories';
import type { CharacterState } from './types';

const ageCatalog = buildCatalogForEra('age_of_rebellion');
const gateLife = (age: number): CharacterState => ({
  ...createCharacter(ageCatalog, { eraId:'age_of_rebellion',name:'Gate Test',speciesId:'human',startingAge:18,
    factionId:'rebel_alliance' },()=>0.5),
  age, alive:true, credits:1_000_000, actionsRemaining:10, forceSensitive:true, forceLevel:100,
  pendingEventId:null,pendingTransitionId:null,pendingCareerMilestoneId:null,
});
const ageReason = (reasons:string[]) => reasons.some(r=>/^(?:Requires|Unlocks at) Age /i.test(r));

test('authored catalog gates match the year before, at, and beyond each age boundary', () => {
  const s=gateLife(18);
  let jobs=0, events=0;
  for (const era of BASE_CATALOG.eras) {
    const catalog=buildCatalogForEra(era.id);
    const actor={...s,eraId:era.id};
    for(const job of catalog.jobs) {
      const min=getJobMinimumAge(job);
      if(min>0) {
        const early={...actor,age:min-1};
        assert.ok(ageReason(checkJobEligibility(early,job,catalog).reasons),job.id);
        const refused=applyForJob(early,job.id,catalog);
        assert.equal(refused.success,false,job.id);
        assert.equal(refused.state,early,job.id);
      }
      assert.equal(ageReason(checkJobEligibility({...actor,age:min},job,catalog).reasons),false,job.id);
      jobs++;
    }
    for(const event of catalog.events) {
      const min=event.min_age??event.minAge??0;
      const max=event.max_age??event.maxAge??200;
      if(min>0) assert.equal(checkEventAgeAccess(min-1,event).allowed,false,event.id);
      assert.equal(checkEventAgeAccess(min,event).allowed,true,event.id);
      assert.equal(checkEventAgeAccess(max+1,event).allowed,false,event.id);
      events++;
    }
  }
  for(const activity of ageCatalog.life.activities) {
    const min=activity.minAge??0,max=activity.maxAge??200;
    if(min>0) assert.ok(ageReason(checkActivityEligibility({...s,age:min-1},activity).reasons),activity.id);
    assert.equal(ageReason(checkActivityEligibility({...s,age:min},activity).reasons),false,activity.id);
    assert.ok(checkActivityEligibility({...s,age:max+1},activity).reasons.some(r=>r.includes('Only available up to Age')),activity.id);
  }
  for(const a of ageCatalog.activities ?? []) {
    const min=a.min_age??0;
    if(min>0) assert.equal(checkGalacticActivityEligibility({...s,age:min-1},a,ageCatalog).ageLocked,true,a.id);
    assert.equal(checkGalacticActivityEligibility({...s,age:min},a,ageCatalog).ageLocked,false,a.id);
    if(typeof a.max_age==='number') assert.equal(checkGalacticActivityEligibility({...s,age:a.max_age+1},a,ageCatalog).ageLocked,true,a.id);
  }
  for(const a of ageCatalog.life.assets) {
    const min=a.minAge??0;
    if(min>0) assert.ok(ageReason(checkAssetEligibility({...s,age:min-1},a).reasons),a.id);
    assert.equal(ageReason(checkAssetEligibility({...s,age:min},a).reasons),false,a.id);
  }
  for(const mg of ageCatalog.minigames.funMinigames) {
    if(mg.minAge>0) assert.ok(ageReason(checkFunMinigameEligibility({...s,age:mg.minAge-1},mg).reasons),mg.id);
    assert.equal(ageReason(checkFunMinigameEligibility({...s,age:mg.minAge},mg).reasons),false,mg.id);
  }
  for(const crime of ageCatalog.crimes) {
    if(crime.minAge>0) assert.ok(ageReason(checkCrimeEligibility({...s,age:crime.minAge-1},crime).reasons),crime.id);
    assert.equal(ageReason(checkCrimeEligibility({...s,age:crime.minAge},crime).reasons),false,crime.id);
  }
  for(const pet of ageCatalog.life.pets??[]) {
    const min=checkPetAdoptionAccess(pet,18).minAge!;
    assert.equal(checkPetAdoptionAccess(pet,min-1).allowed,false,pet.id);
    assert.equal(checkPetAdoptionAccess(pet,min).allowed,true,pet.id);
  }
  assert.ok(jobs>9000 && events>400,`Scanned ${jobs} jobs and ${events} events`);
  console.log(`Age boundary audit: ${jobs} career definitions, ${events} event definitions across ${BASE_CATALOG.eras.length} eras.`);
});

test('childhood callbacks honor age range even when called directly or after adulthood', () => {
  for(const caper of YOUTH_CAPERS) {
    for (const age of [caper.minAge-1,caper.maxAge+1].filter(v=>v>=0)) {
      const s=gateLife(age);
      const result=resolveYouthCaperChoice(s,caper.id,caper.choices[0].id,()=>0.99);
      assert.equal(result.success,false,caper.id);
      assert.equal(result.state,s,caper.id);
    }
  }
  for(const club of YOUTH_CLUBS) {
    for(const age of [club.minAge-1,AGE_GATES.YOUTH_JOURNEY_MAX+1]) {
      const s=gateLife(age);
      const result=joinYouthClub(s,club.id);
      assert.equal(result.state,s,club.id);
      assert.equal(result.success,false,club.id);
    }
  }
  const adult=gateLife(17);
  assert.equal(selectYouthFirstKeepsake(adult,'mini_starfighter').state,adult);
  assert.equal(resolveYouthDrillOutcome(adult,'reflex_pulse','gold').state,adult);
  assert.equal(setYouthFocusTrack(adult,'scholarly').state,adult);
  const baby=gateLife(0);
  assert.equal(selectYouthTrack(baby,'cadet_academy').state,baby);
});

test('quick actions protect early childhood; 16-17 year-olds work but cannot enter the adult hustle', () => {
  const infant=gateLife(0);
  for (const action of [
    ()=>runQuickWorkOrStudy(infant,ageCatalog,()=>0.1),
    ()=>runQuickSocialSpark(infant,ageCatalog,()=>0.1),
    ()=>runQuickHustleOrPrank(infant,()=>0.1),
  ]) {
    const denied=action();assert.equal(denied.success,false);assert.equal(denied.state,infant);
  }
  assert.equal(runQuickWorkOrStudy(gateLife(6),ageCatalog,()=>0.1).success,true);
  assert.equal(runQuickHustleOrPrank(gateLife(9),()=>0.1).success,false);
  const teen=gateLife(16);
  const prank=runQuickHustleOrPrank(teen,()=>0.1);
  assert.ok(prank.success && /academy prank/i.test(prank.message));
  assert.equal(prank.state.galactic_heat,teen.galactic_heat);
  assert.match(runQuickHustleOrPrank(gateLife(18),()=>0.1).message,/Side Hustle/);
  const newContact=runQuickSocialSpark({...teen,relationships:[]},ageCatalog,()=>0.1).state.relationships[0];
  assert.equal(newContact.role,'Friend');
});

test('under-age active job or stale duty/crime result cannot pay rewards or change stats', () => {
  const job=ageCatalog.jobs.find(j=>j.rankTier===1&&j.faction==='rebel_alliance'&&getJobMinimumAge(j)>=18&&!j.requirements.originId&&(!j.requirements.species?.length||j.requirements.species.includes('human'))&&!j.requirements.force.requiredSensitive&&!j.requirements.force_sensitivity)!;
  assert.ok(job);
  const early={...gateLife(getJobMinimumAge(job)-1),currentJobId:job.id};
  const mg=getMinigamesForJob(job,ageCatalog)[0];
  assert.ok(mg);
  assert.equal(checkJobMinigameEligibility(early,mg,ageCatalog).eligible,false);
  assert.equal(getAvailableJobOperations(early,ageCatalog).length,0);
  // Positive comparator is an actual eligible documented appointment at its
  // known station; the underage negative above remains intentionally raw.
  const station=getRequiredPlanetsForJob(job,ageCatalog)[0]??ageCatalog.planets.find(p=>p.id==='coruscant')!;
  const adult=gateLife(getJobMinimumAge(job));
  const hired=applyForJob({...adult,currentPlanetId:station.id,factionId:job.faction,stats:{health:95,morale:95,intellect:95,combat:95,charisma:95},factionRep:{...adult.factionRep,[job.faction]:95}},job.id,ageCatalog);
  assert.ok(hired.success,hired.message);const eligible=hired.state;assert.ok(actualCareerStation(eligible,ageCatalog));
  assert.equal(checkJobMinigameEligibility(eligible,mg,ageCatalog).eligible,true);
  const op=getAvailableJobOperations(eligible,ageCatalog)[0];
  assert.ok(op);
  assert.equal(executeJobOperation(early,op.id,ageCatalog).state,early);
  const payload={mode:'job' as const,id:mg.id,title:mg.title,won:true,score:99};
  assert.equal(applyMinigameOutcome(early,payload,ageCatalog).state,early);
  assert.equal(applyMinigameOutcome(eligible,{...payload,id:'missing_duty'},ageCatalog).state,eligible);
  const crime=ageCatalog.crimes.find(c=>c.minAge>0)!;
  const child=gateLife(crime.minAge-1);
  assert.equal(applyMinigameOutcome(child,{mode:'crime',id:crime.id,title:crime.name,won:true,score:100},ageCatalog).state,child);
  assert.equal(startWorkplaceArc(early,ageCatalog).state,early);
  assert.equal(performWorkplaceAction(early,ageCatalog,'negotiate_raise').state,early);
});

test('no underage Sabacc invitation or recruitment via organic event; stale age-locked event grants no rewards', () => {
  const teen=gateLife(16);
  const momentum={...teen,momentum:{streak:0,bestStreak:0,shields:0,totalJackpots:0,yearsSinceWindfall:8,lifetimeGambitNet:0}};
  const lucky=evaluateLuckyBreakEvent(momentum,ageCatalog,()=>0);
  assert.ok(lucky && !lucky.id.startsWith('lucky_break_sabacc_'));
  const older=evaluateLuckyBreakEvent({...momentum,age:18},ageCatalog,()=>0);
  assert.ok(older?.id.startsWith('lucky_break_sabacc_'));
  assert.equal(older?.min_age,18);
  const stale={...older!,min_age:16};
  const underage={...teen,pendingEventId:stale.id,pendingProceduralEvent:stale};
  const rejected=resolveEventChoice(underage,stale.choices[0].id,ageCatalog,()=>0);
  assert.equal(rejected.success,false);
  assert.equal(rejected.state.credits,teen.credits);
  assert.equal(rejected.state.pendingEventId,null,'Expired age gate must not trap the menu');
  const job=ageCatalog.jobs.find(j=>j.rankTier<=2 && getJobMinimumAge(j)>=18)!;
  const c={...ageCatalog,jobs:[job]};
  assert.equal(evaluateOrganicCareerEvent({...teen,currentJobId:null},c,()=>0),null);
  assert.equal(applyLivingPulsePostChoice(teen,`living_career_entry__${encodeURIComponent(job.id)}__0`,'lp_entry_accept',true,c),teen);
});

test('paid wagers, contraband and high-stakes event choices use the same adult boundary', () => {
  const teen=gateLife(17);
  const adult=gateLife(18);
  const bet={payoutDelta:800,won:true,caught:false,title:'Fathier',summary:'Won the race'};
  assert.equal(commitLiveCantinaResult(teen,bet).state,teen);
  assert.equal(purchaseFathierTip(teen).state,teen);
  assert.equal(commitLiveCantinaResult(adult,bet).state.credits,adult.credits+800);
  assert.equal(purchaseFathierTip(adult).state.credits,adult.credits-350);
  const high=buildCatalogForEra('high_republic');
  const wager=high.events.find(e=>e.id==='hr_ev_06_cantina_sabacc')!;
  const player={...teen,eraId:'high_republic',pendingEventId:wager.id};
  assert.equal(resolveEventChoice(player,'hr_sabacc_play',high,()=>0).state,player);
  for (const act of ageCatalog.activities?.filter(a=>a.gambling)??[]) {
    assert.ok((act.min_age??0)>=18,act.id);
    assert.equal(checkGalacticActivityEligibility(teen,act,ageCatalog).ageLocked,true,act.id);
    assert.equal(checkGalacticActivityEligibility(adult,act,ageCatalog).ageLocked,false,act.id);
  }
  for(const id of ['fun_sabacc','fun_cantina_pazaak']) {
    const mg=ageCatalog.minigames.funMinigames.find(m=>m.id===id)!;
    assert.ok(ageReason(checkFunMinigameEligibility(teen,mg).reasons),id);
    assert.equal(ageReason(checkFunMinigameEligibility(adult,mg).reasons),false,id);
  }
  for (const id of ['crime_spice_run','crime_contraband_pack','crime_carbonite_smuggle_drop','crime_cantina_skim','crime_podrace_fix']) {
    const crime=ageCatalog.crimes.find(c=>c.id===id)!;
    assert.ok(ageReason(checkCrimeEligibility(teen,crime).reasons),id);
    assert.equal(ageReason(checkCrimeEligibility(adult,crime).reasons),false,id);
  }
  assert.equal(selectYouthTrack(gateLife(4),'force_initiate_study').success,true);
  assert.equal(selectYouthTrack(gateLife(9),'outer_rim_hustle').success,false);
  assert.equal(selectYouthTrack(gateLife(10),'outer_rim_hustle').success,true);
  assert.equal(selectYouthTrack(teen,'outer_rim_hustle').success,true);
  assert.equal(selectYouthTrack(adult,'outer_rim_hustle').success,false);
});
