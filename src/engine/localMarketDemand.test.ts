import {makeWorldCondition} from './livingGalaxy/world';
import test from 'node:test';
import assert from 'node:assert/strict';
import { createLocalFileFetcher } from '../testing/catalogFetcher';
import { BASE_CATALOG } from './catalog';
import {
  acquireVenueBusiness,
  getVenuePurchaseOffer,
  transferBusinessCapital,
  applyForJob,
  computeAllPlanetsMarketDemand,
  computePlanetMarketDemand,
  computeVenueAnnualNetProfit,
  createCharacter,
  formatMarketMultiplierPct,
  getAnnualEconomyBreakdown,
  getAvailableJobOperations,
  getBusinessOwnerPortfolioSummary,
  getPlanetMarketDemandByIdOrName,
  getVenueMarketDemandMultiplier,
  hydrateCatalogForEra,
} from './engine';

function fixedRng(val: number): () => number {
  return () => val;
}

test('computeAllPlanetsMarketDemand covers all charted planets with bounded multipliers and drivers', async () => {
  const fetcher = createLocalFileFetcher();
  const cwCatalog = await hydrateCatalogForEra(BASE_CATALOG, 'clone_wars', { fetcher });
  const char = createCharacter(
    cwCatalog,
    {
      name: 'Dax Veren',
      eraId: 'clone_wars',
      speciesId: 'human',
      factionId: 'independent_civilian',
      startingAge: 22,
    },
    fixedRng(0.5)
  );

  const demandMap = computeAllPlanetsMarketDemand(char, cwCatalog);
  assert.equal(demandMap.size, cwCatalog.planets.length);

  for (const planet of cwCatalog.planets) {
    const demand = demandMap.get(planet.id);
    assert.ok(demand, `Expected market demand entry for ${planet.id}`);
    assert.ok(demand.overallMultiplier >= 0.68 && demand.overallMultiplier <= 1.52);
    assert.ok(demand.ledgerMultiplier >= 0.72 && demand.ledgerMultiplier <= 1.55);
    assert.ok(demand.drivers.length >= 1);
    for (const mult of Object.values(demand.venueMultipliers)) {
      assert.ok(mult >= 0.65 && mult <= 1.65);
    }
  }
});

test('Local Market Demand shifts across eras and planetary specializations', async () => {
  const fetcher = createLocalFileFetcher();
  const cwCatalog = await hydrateCatalogForEra(BASE_CATALOG, 'clone_wars', { fetcher });
  const hrCatalog = await hydrateCatalogForEra(BASE_CATALOG, 'high_republic', { fetcher });

  const cwChar = createCharacter(
    cwCatalog,
    {
      name: 'Era Tester CW',
      eraId: 'clone_wars',
      speciesId: 'human',
      factionId: 'independent_civilian',
      startingAge: 24,
    },
    fixedRng(0.5)
  );
  const hrChar = createCharacter(
    hrCatalog,
    {
      name: 'Era Tester HR',
      eraId: 'high_republic',
      speciesId: 'human',
      factionId: 'independent_civilian',
      startingAge: 24,
    },
    fixedRng(0.5)
  );

  const kuat = cwCatalog.planets.find((p) => p.id === 'kuat') ?? cwCatalog.planets[0];
  const narShaddaa = cwCatalog.planets.find((p) => p.id === 'nar_shaddaa') ?? cwCatalog.planets[1];

  const cwKuat = computePlanetMarketDemand(kuat, cwChar, cwCatalog);
  const hrKuat = computePlanetMarketDemand(kuat, hrChar, hrCatalog);
  assert.notEqual(cwKuat.drivers[0], hrKuat.drivers[0]);

  const cwNar = computePlanetMarketDemand(narShaddaa, cwChar, cwCatalog);
  assert.ok(
    cwKuat.venueMultipliers.corellian_drydock > cwKuat.venueMultipliers.nar_shaddaa_casino,
    'Shipyard hub Kuat during Clone Wars should favor Orbital Drydocks over Sabacc Casinos'
  );
  assert.ok(
    cwNar.venueMultipliers.nar_shaddaa_casino > cwKuat.venueMultipliers.nar_shaddaa_casino,
    'Nar Shaddaa should have stronger Casino demand than Kuat'
  );
});

test('Active orbital siege and blockade surges wartime drydocks/refineries and depresses cantinas/casinos', async () => {
  const fetcher = createLocalFileFetcher();
  const cwCatalog = await hydrateCatalogForEra(BASE_CATALOG, 'clone_wars', { fetcher });

  const baseChar = createCharacter(
    cwCatalog,
    {
      name: 'Siege Trader',
      eraId: 'clone_wars',
      speciesId: 'human',
      factionId: 'independent_civilian',
      startingAge: 24,
    },
    fixedRng(0.5)
  );

  const targetPlanet = cwCatalog.planets.find((p) => p.id === 'coruscant') ?? cwCatalog.planets[0];
  const peaceDemand = computePlanetMarketDemand(targetPlanet, baseChar, cwCatalog);

  const besiegedChar = {
    ...baseChar,
    activeSieges: [
      {
        id: 'siege_coruscant_test',
        planetId: targetPlanet.id,
        planetName: targetPlanet.name,
        attackerFactionId: 'cis',
        defenderFactionId: 'galactic_republic',
        startedYear: baseChar.currentYear,
        yearsActive: 1,
        intensity: 80,
        warfrontProgress: 52,
        blockadeActive: true,
      },
    ],
  };

  const siegeDemand = computePlanetMarketDemand(targetPlanet, besiegedChar, cwCatalog);
  assert.ok(
    siegeDemand.venueMultipliers.corellian_drydock > peaceDemand.venueMultipliers.corellian_drydock,
    'Blockade should boost Orbital Drydock demand'
  );
  assert.ok(
    siegeDemand.venueMultipliers.spice_bacta_refinery >
      peaceDemand.venueMultipliers.spice_bacta_refinery,
    'Blockade should boost Bacta & Spice Refinery demand'
  );
  assert.ok(
    siegeDemand.venueMultipliers.spaceport_cantina < peaceDemand.venueMultipliers.spaceport_cantina,
    'Blockade should reduce Spaceport Cantina demand'
  );
  assert.ok(
    siegeDemand.venueMultipliers.nar_shaddaa_casino <
      peaceDemand.venueMultipliers.nar_shaddaa_casino,
    'Blockade should reduce Sabacc Casino demand'
  );
  assert.ok(
    siegeDemand.drivers.some((d) => /blockade/i.test(d)),
    'Blockade driver should be surfaced in market demand drivers'
  );
});

test('Actual typed shortages and advancing years fluctuate market demand; Holo-Net is read-only', async () => {
  const fetcher = createLocalFileFetcher();
  const cwCatalog = await hydrateCatalogForEra(BASE_CATALOG, 'clone_wars', { fetcher });
  const baseChar = createCharacter(
    cwCatalog,
    {
      name: 'Market Watcher',
      eraId: 'clone_wars',
      speciesId: 'human',
      factionId: 'independent_civilian',
      startingAge: 25,
    },
    fixedRng(0.5)
  );
  const planet = cwCatalog.planets.find((p) => p.id === 'naboo') ?? cwCatalog.planets[0];

  const baseline = computePlanetMarketDemand(planet, baseChar, cwCatalog);

  const medicalCrisisChar = {
    ...baseChar,
    holoNetNews: [
      ...(baseChar.holoNetNews ?? []),
      {
        id: 'news_bacta_crisis',
        year: baseChar.currentYear,
        eraId: baseChar.eraId,
        category: 'economy' as const,
        bureau: 'Mid Rim Commerce Desk',
        planetId: planet.id,
        planetName: planet.name,
        headline: 'Mid Rim Bacta Plague Relief Crisis',
        summary: 'Emergency medical relief fleets are buying every bacta reserve across the sector.',
      },
    ],
  };
  assert.deepEqual(computePlanetMarketDemand(planet,medicalCrisisChar,cwCatalog),baseline,'A headline alone cannot mint demand');
  const typed={...medicalCrisisChar,livingGalaxy5:{...baseChar.livingGalaxy5!,worldConditions:{[planet.id]:makeWorldCondition(planet.id,planet.name,'famine',baseChar.currentYear,2,'galactic_republic','Republic','Actual local supply crisis',baseChar.eraId)}}};
  const crisisDemand = computePlanetMarketDemand(planet, typed, cwCatalog);
  assert.ok(
    crisisDemand.venueMultipliers.spice_bacta_refinery >
      baseline.venueMultipliers.spice_bacta_refinery,
    'Actual local supply crisis should raise Bacta/Spice Refinery demand'
  );

  // Advancing years deterministically shifts annual market wave
  const laterYearChar = { ...baseChar, currentYear: baseChar.currentYear + 3 };
  const laterDemand = computePlanetMarketDemand(planet, laterYearChar, cwCatalog);
  assert.notEqual(
    JSON.stringify(laterDemand.venueMultipliers),
    JSON.stringify(baseline.venueMultipliers),
    'Advancing years should shift annual planet market demand'
  );
});

test('Local Market Demand directly influences owned venue profitability and Business Owner ledger payouts', async () => {
  const fetcher = createLocalFileFetcher();
  const cwCatalog = await hydrateCatalogForEra(BASE_CATALOG, 'clone_wars', { fetcher });

  let owner = createCharacter(
    cwCatalog,
    {
      name: 'Sera Vane',
      eraId: 'clone_wars',
      speciesId: 'human',
      factionId: 'independent_civilian',
      startingAge: 24,
    },
    fixedRng(0.5)
  );
  owner.credits = 25000;
  owner.currentPlanetId = 'coruscant';
  owner.homeworld = 'Coruscant';
  const hired=applyForJob(owner, 'cw_civ_business_owner', cwCatalog);
  assert.ok(hired.success,hired.message);
  owner=hired.state;
  const unfunded=acquireVenueBusiness(owner,'spaceport_cantina',cwCatalog);
  assert.equal(unfunded.state,owner,'Household wealth alone cannot buy a corporate deed');
  const cost=getVenuePurchaseOffer(owner,'spaceport_cantina',cwCatalog).cost;
  const contribution=transferBusinessCapital(owner,cwCatalog,'contribute',cost+1000);
  assert.ok(contribution.success,contribution.message);
  assert.equal(contribution.state.credits,owner.credits-cost-1000);
  assert.equal(contribution.state.businessEmpire!.treasury!.cash,cost+1000);
  owner=contribution.state;

  // Acquire a Spaceport Cantina on Coruscant
  const withCantina = acquireVenueBusiness(owner, 'spaceport_cantina', cwCatalog).state;
  assert.equal(withCantina.credits,owner.credits,'Corporate acquisition cannot debit household twice');
  assert.equal(withCantina.businessEmpire!.treasury!.cash,owner.businessEmpire!.treasury!.cash-cost);
  const cantina = withCantina.ownedVenues![0];
  assert.equal(cantina.planet, 'Coruscant');

  const peaceMult = getVenueMarketDemandMultiplier(cantina, withCantina, cwCatalog);
  const peaceProfit = computeVenueAnnualNetProfit(cantina, withCantina, cwCatalog);
  const peaceEcon = getAnnualEconomyBreakdown(withCantina, cwCatalog);
  const peacePortfolio = getBusinessOwnerPortfolioSummary(withCantina, cwCatalog);

  assert.equal(peacePortfolio.totalAnnualVenueProfit, peaceProfit);
  assert.equal(peacePortfolio.localMarketPlanetName, 'Coruscant');

  // Put Coruscant under an orbital blockade -> cantina demand drops, so net profit and economy breakdown drop
  const blockadedState = {
    ...withCantina,
    activeSieges: [
      {
        id: 'siege_coruscant_biz',
        planetId: 'coruscant',
        planetName: 'Coruscant',
        attackerFactionId: 'cis',
        defenderFactionId: 'galactic_republic',
        startedYear: withCantina.currentYear,
        yearsActive: 1,
        intensity: 82,
        warfrontProgress: 60,
        blockadeActive: true,
      },
    ],
  };

  const siegeMult = getVenueMarketDemandMultiplier(cantina, blockadedState, cwCatalog);
  const siegeProfit = computeVenueAnnualNetProfit(cantina, blockadedState, cwCatalog);
  const siegeEcon = getAnnualEconomyBreakdown(blockadedState, cwCatalog);

  assert.ok(siegeMult < peaceMult, 'Blockade should reduce Cantina market multiplier');
  assert.ok(siegeProfit < peaceProfit, 'Lower local demand should reduce Cantina annual net profit');
  assert.ok(siegeEcon.assetIncome < peaceEcon.assetIncome, 'Annual economy breakdown should reflect venue demand drop');

  // Now compare Business Owner ledger duty operations on a high-demand planet vs a lower-demand planet
  const allDemands = Array.from(computeAllPlanetsMarketDemand(owner, cwCatalog).values()).sort(
    (a, b) => b.ledgerMultiplier - a.ledgerMultiplier
  );
  const topMarketPlanet = allDemands[0];
  const lowMarketPlanet = allDemands[allDemands.length - 1];
  assert.ok(topMarketPlanet.ledgerMultiplier > lowMarketPlanet.ledgerMultiplier);

  const boomingOwner = {
    ...owner,
    currentPlanetId: topMarketPlanet.planetId,
    homeworld: topMarketPlanet.planetName,
  };
  const weakOwner = {
    ...owner,
    currentPlanetId: lowMarketPlanet.planetId,
    homeworld: lowMarketPlanet.planetName,
  };

  const boomingOps = getAvailableJobOperations(boomingOwner, cwCatalog);
  const weakOps = getAvailableJobOperations(weakOwner, cwCatalog);
  assert.ok(boomingOps.length === 3 && weakOps.length === 3);
  assert.ok(
    boomingOps[0].creditReward > weakOps[0].creditReward,
    'Business Owner ledger payouts should be higher on a booming market world than a weak market world'
  );
  assert.ok(
    boomingOps[0].loreTag.includes(topMarketPlanet.tierLabel) &&
      boomingOps[0].loreTag.includes(topMarketPlanet.planetName),
    'Business Owner ledger ops should tag live market tier and planet readout'
  );

  // Lookup by formatted planet name works identically to planet ID
  const byName = getPlanetMarketDemandByIdOrName('Coruscant', owner, cwCatalog);
  const byId = getPlanetMarketDemandByIdOrName('coruscant', owner, cwCatalog);
  assert.deepEqual(byName, byId);
  assert.equal(formatMarketMultiplierPct(1.24), '+24%');
  assert.equal(formatMarketMultiplierPct(0.88), '-12%');
  assert.equal(formatMarketMultiplierPct(1.0), '0%');
});
