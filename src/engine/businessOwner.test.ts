import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { BASE_CATALOG } from './catalog';
import {
  acquireVenueBusiness,
  ageUpYear,
  applyForJob,
  checkJobEligibility,
  clearEraDataCaches,
  computeVenueAnnualNetProfit,
  createCharacter,
  executeJobOperation,
  getAnnualEconomyBreakdown,
  getAvailableJobOperations,
  getBusinessOwnerPortfolioSummary,
  getEffectiveVenuePurchaseCost,
  getJobArchetype,
  getMinigamesForJob,
  hydrateCatalogForEra,
  isBusinessOwnerJob,
  isUnderworldFrontOperator,
  manageVenueBusiness,
  VENUE_EMPIRE_CATALOG,
} from './engine';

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

test('standalone Business Owner job exists in all 11 eras with artisan_merchant archetype and 7 duty minigames', async () => {
  clearEraDataCaches();
  const fetcher = createLocalFileFetcher();

  for (const era of BASE_CATALOG.eras) {
    const hydrated = await hydrateCatalogForEra(BASE_CATALOG, era.id, { fetcher });
    const businessJob = hydrated.jobs.find((j) => isBusinessOwnerJob(j.id));
    assert.ok(businessJob, `Missing Business Owner job in era ${era.id}`);
    assert.equal(businessJob.title, 'Business Owner');
    assert.equal(businessJob.faction, 'independent_civilian');
    assert.equal(businessJob.rankTier, 1);
    assert.equal(businessJob.promotionPath.nextJobId, null);
    assert.equal(getJobArchetype(businessJob), 'artisan_merchant');
    assert.equal(getMinigamesForJob(businessJob, hydrated).length, 7);
  }
});

test('Business Owner is open to Independent Citizens, major factions, and Underworld syndicates without dropping faction loyalty', async () => {
  const fetcher = createLocalFileFetcher();
  const cwCatalog = await hydrateCatalogForEra(BASE_CATALOG, 'clone_wars', { fetcher });
  const bizJob = cwCatalog.jobs.find((j) => j.id === 'cw_civ_business_owner')!;

  const factionsToTest = ['independent_civilian', 'galactic_republic', 'hutt_cartel', 'crimson_dawn'];
  for (const facId of factionsToTest) {
    const char = createCharacter(
      cwCatalog,
      {
        name: `Test ${facId}`,
        eraId: 'clone_wars',
        speciesId: 'human',
        factionId: facId,
        startingAge: 18,
      },
      fixedRng(0.5)
    );
    const check = checkJobEligibility(char, bizJob, cwCatalog);
    assert.equal(check.eligible, true, `Expected ${facId} to be eligible for Business Owner: ${check.reasons.join(', ')}`);

    const hired = applyForJob(char, bizJob.id, cwCatalog);
    assert.equal(hired.success, true);
    assert.equal(hired.state.currentJobId, bizJob.id);
    assert.equal(hired.state.factionId, facId, 'Business Owner must preserve player faction loyalty');
  }
});

test('Business Owner grants 15% venue deed discount, +25% venue yield bonus, and +10% extra Underworld Shadow Front synergy', async () => {
  const fetcher = createLocalFileFetcher();
  const cwCatalog = await hydrateCatalogForEra(BASE_CATALOG, 'clone_wars', { fetcher });

  const cantinaDef = VENUE_EMPIRE_CATALOG.find((v) => v.id === 'spaceport_cantina')!;
  const expectedDiscountedCost = Math.round(cantinaDef.purchaseCost * 0.85);

  let syndicateOwner = createCharacter(
    cwCatalog,
    {
      name: 'Vex Ordo',
      eraId: 'clone_wars',
      speciesId: 'human',
      factionId: 'hutt_cartel',
      startingAge: 22,
    },
    fixedRng(0.5)
  );
  syndicateOwner.credits = 15000;
  syndicateOwner = applyForJob(syndicateOwner, 'cw_civ_business_owner', cwCatalog).state;

  assert.equal(
    getEffectiveVenuePurchaseCost(syndicateOwner, cantinaDef.purchaseCost),
    expectedDiscountedCost
  );

  // Acquire cantina at 15% discount
  const bought = acquireVenueBusiness(syndicateOwner, 'spaceport_cantina');
  assert.equal(bought.state.credits, 15000 - expectedDiscountedCost);
  assert.equal((bought.state.ownedVenues ?? []).length, 1);

  const venue = bought.state.ownedVenues![0];
  const baseProfit = computeVenueAnnualNetProfit(venue);
  const boostedProfit = computeVenueAnnualNetProfit(venue, bought.state);
  assert.equal(boostedProfit, Math.round(baseProfit * 1.25));

  // Cycle policy twice: legitimate -> high_roller -> shadow_front
  const highRoller = manageVenueBusiness(bought.state, venue.id, 'cycle_policy').state;
  const shadowFront = manageVenueBusiness(highRoller, venue.id, 'cycle_policy').state;
  const frontVenue = shadowFront.ownedVenues![0];
  assert.equal(frontVenue.operatingPolicy, 'shadow_front');

  const frontProfit = computeVenueAnnualNetProfit(frontVenue, shadowFront);
  // Base 1150 * 1.65 (shadow_front) * 1.35 (+25% proprietor + 10% syndicate front)
  assert.equal(frontProfit, Math.round(frontVenue.baseAnnualProfit * 1.65 * 1.35));

  const portfolio = getBusinessOwnerPortfolioSummary(shadowFront);
  assert.equal(portfolio.isBusinessOwner, true);
  assert.equal(portfolio.isUnderworldFront, true);
  assert.equal(portfolio.deedDiscountPct, 15);
  assert.equal(portfolio.baseProfitBonusPct, 25);
  assert.equal(portfolio.syndicateFrontBonusPct, 10);
  assert.equal(portfolio.totalAnnualVenueProfit, frontProfit);

  // Verify Economy Breakdown reflects boosted venue profit
  const econ = getAnnualEconomyBreakdown(shadowFront, cwCatalog);
  const plainOwner = { ...shadowFront, currentJobId: null };
  const econWithoutJob = getAnnualEconomyBreakdown(plainOwner, cwCatalog);
  assert.ok(econ.assetIncome > econWithoutJob.assetIncome);
});

test('Business Owner duty operations scale with owned venues and Underworld Front ledger op reduces galactic heat', async () => {
  const fetcher = createLocalFileFetcher();
  const cwCatalog = await hydrateCatalogForEra(BASE_CATALOG, 'clone_wars', { fetcher });

  let owner = createCharacter(
    cwCatalog,
    {
      name: 'Kira Sol',
      eraId: 'clone_wars',
      speciesId: 'human',
      factionId: 'crimson_dawn',
      startingAge: 24,
    },
    fixedRng(0.5)
  );
  owner.credits = 20000;
  owner.stats.intellect = 70;
  owner.galactic_heat = 28;
  owner = applyForJob(owner, 'cw_civ_business_owner', cwCatalog).state;

  assert.equal(isUnderworldFrontOperator(owner), true);

  const opsBefore = getAvailableJobOperations(owner, cwCatalog);
  assert.equal(opsBefore.length, 3);
  const frontOp = opsBefore.find((o) => o.id.endsWith('__op_front_ledger'));
  assert.ok(frontOp, 'Underworld Business Owner should unlock Wash Syndicate Credits Through Front Ledgers op');

  // Buy a venue and verify operation payouts scale upward
  const withVenue = acquireVenueBusiness(owner, 'spaceport_cantina').state;
  const opsAfter = getAvailableJobOperations(withVenue, cwCatalog);
  assert.ok(opsAfter[0].creditReward > opsBefore[0].creditReward);

  // Execute front ledger op and confirm -6 Heat and credit payout
  const ledgerOp = opsAfter.find((o) => o.id.endsWith('__op_front_ledger'))!;
  const exec = executeJobOperation(withVenue, ledgerOp.id, cwCatalog, fixedRng(0.5));
  assert.equal(exec.success, true);
  assert.equal(exec.passed, true);
  assert.equal(exec.state.galactic_heat, 22);
  assert.equal(exec.state.credits, withVenue.credits + ledgerOp.creditReward);

  // Age up a year cleanly while running Business Owner + Venue
  const nextYear = ageUpYear(exec.state, cwCatalog, fixedRng(0.9));
  assert.equal(nextYear.currentJobId, 'cw_civ_business_owner');
});
