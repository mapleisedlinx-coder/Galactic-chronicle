import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { BASE_CATALOG } from './catalog';
import {
  ageUpYear,
  calculateAnnualTaxAndInterest,
  checkGalacticActivityEligibility,
  continueAsChild,
  createCharacter,
  executeCreditSinkAction,
  getAnnualEconomyBreakdown,
  getCreditSinkActionsForCharacter,
  getEventById,
  getLoanOffersForCharacter,
  getUniversalCreditRiskEventById,
  getUniversalCreditRiskEvents,
  hydrateCatalogForEra,
  migrateCharacterState,
  performActivity,
  repayLoan,
  resolveEventChoice,
  selectWeightedEvent,
  takeLoan,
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

test('Childhood pocket-money sinks enforce stage/cap gating and deduct credits + risk losses', async () => {
  const catalog = await hydrateCatalogForEra(BASE_CATALOG, 'clone_wars', {
    fetcher: createLocalFileFetcher(),
  });
  const youth = {
    ...createCharacter(
      catalog,
      {
        name: 'Nori Tano',
        eraId: 'clone_wars',
        speciesId: 'human',
        factionId: 'galactic_republic',
        startingAge: 10,
      },
      fixedRng(0.5)
    ),
    credits: 500,
  };

  // Youth sees only childhood sinks and cannot borrow adult IGBC loans
  const youthSinks = getCreditSinkActionsForCharacter(youth);
  assert.equal(youthSinks.length, 3);
  assert.ok(youthSinks.every((s) => s.action.stage === 'childhood'));
  assert.equal(takeLoan(youth, 'igbc_citizen_loan').success, false);

  // Trigger extra-loss roll (rng = 0.01 < riskChance 25%) on Holocard Packs
  const packRes = executeCreditSinkAction(youth, 'youth_holocard_packs', fixedRng(0.01));
  assert.equal(packRes.success, true);
  assert.equal(packRes.outcome, 'loss');
  assert.ok(packRes.creditsDelta <= -(120 + 60), `Expected cost + extra loss, got ${packRes.creditsDelta}`);
  assert.equal(packRes.state.credits, 500 + packRes.creditsDelta);
  assert.ok((packRes.state.debtState?.totalCreditsLostToSinks ?? 0) > 0);

  // Same youth sink cannot be repeated in the same year
  const repeatRes = executeCreditSinkAction(packRes.state, 'youth_holocard_packs', fixedRng(0.9));
  assert.equal(repeatRes.success, false);
  assert.equal(repeatRes.outcome, 'blocked');

  // Adult character sees only adulthood sinks and cannot run youth sinks
  const adult = { ...youth, age: 22, credits: 50000 };
  const adultSinks = getCreditSinkActionsForCharacter(adult);
  assert.equal(adultSinks.length, 3);
  assert.ok(adultSinks.every((s) => s.action.stage === 'adulthood'));
  assert.equal(executeCreditSinkAction(adult, 'youth_holo_arcade').success, false);
});

test('Universal childhood and adulthood credit-risk events resolve via getEventById and deduct credits', async () => {
  const catalog = await hydrateCatalogForEra(BASE_CATALOG, 'reign_of_empire', {
    fetcher: createLocalFileFetcher(),
  });
  const allUniversal = getUniversalCreditRiskEvents();
  assert.equal(allUniversal.length, 15);

  const childEvent = getEventById(catalog, 'univ_child_broken_droid');
  assert.ok(childEvent);
  assert.ok(getUniversalCreditRiskEventById('univ_adult_port_tariff_audit'));

  const youth = {
    ...createCharacter(
      catalog,
      {
        name: 'Kip Organa',
        eraId: 'reign_of_empire',
        speciesId: 'human',
        factionId: 'independent_civilian',
        startingAge: 8,
      },
      fixedRng(0.5)
    ),
    credits: 250,
    pendingEventId: 'univ_child_broken_droid',
  };

  const choiceRes = resolveEventChoice(youth, 'pay_droid_repair', catalog, fixedRng(0.5));
  assert.equal(choiceRes.success, true);
  assert.equal(choiceRes.state.credits, 70);

  // Verify selectWeightedEvent draws early-childhood universal events at age 4 and adult events at 25
  const youngPick = selectWeightedEvent(
    { ...youth, age: 4, triggeredUniqueEvents: [], pendingEventId: null },
    catalog,
    fixedRng(0.01)
  );
  assert.ok(youngPick);
  const adultPick = selectWeightedEvent(
    { ...youth, age: 25, credits: 25000, triggeredUniqueEvents: [], pendingEventId: null },
    catalog,
    fixedRng(0.01)
  );
  assert.ok(adultPick);
});

test('performActivity applies risk_credits_loss surcharges and respects max_age limits', async () => {
  const catalog = await hydrateCatalogForEra(BASE_CATALOG, 'reign_of_empire', {
    fetcher: createLocalFileFetcher(),
  });
  const adult = {
    ...createCharacter(
      catalog,
      {
        name: 'Sora Antilles',
        eraId: 'reign_of_empire',
        speciesId: 'human',
        factionId: 'independent_civilian',
        startingAge: 24,
      },
      fixedRng(0.5)
    ),
    currentPlanetId: 'coruscant',
    credits: 10000,
  };

  // Risk triggers at rng = 0.01 for act_coruscant_opera (cost 2800, risk_chance 8, risk_credits_loss 550)
  const res = performActivity(adult, 'act_coruscant_opera', catalog, fixedRng(0.01));
  assert.equal(res.success, true);
  assert.equal(res.outcome, 'risk');
  assert.equal(res.state.credits, 10000 - 2800 - 550);
  assert.equal(res.creditsDelta, -(2800 + 550));
  assert.ok((res.state.debtState?.totalCreditsLostToSinks ?? 0) >= 550);

  // Synthetic max_age activity check rejects adult
  const youthOnlyAct = { ...catalog.activities[0], max_age: 17 };
  const elig = checkGalacticActivityEligibility(adult, youthOnlyAct, catalog);
  assert.equal(elig.eligible, false);
  assert.ok(elig.ageLocked);
});

test('Progressive sector tax and wealth tithe stay 0 for minors and apply properly for adults', async () => {
  const catalog = await hydrateCatalogForEra(BASE_CATALOG, 'clone_wars', {
    fetcher: createLocalFileFetcher(),
  });
  const minor = {
    ...createCharacter(
      catalog,
      {
        name: 'Daro Wren',
        eraId: 'clone_wars',
        speciesId: 'human',
        factionId: 'independent_civilian',
        startingAge: 17,
      },
      fixedRng(0.5)
    ),
    youthTrackId: 'outer_rim_hustle' as const,
    credits: 250000,
  };
  const minorTax = calculateAnnualTaxAndInterest(minor, 40000, false);
  assert.equal(minorTax.sectorTax, 0);
  assert.equal(minorTax.debtInterest, 0);
  const minorEcon = getAnnualEconomyBreakdown(minor, catalog);
  assert.equal(minorEcon.sectorTax, 0);
  assert.equal(minorEcon.debtInterest, 0);

  const wealthyAdult = { ...minor, age: 30, credits: 500000 };
  const adultTax = calculateAnnualTaxAndInterest(wealthyAdult, 100000, false);
  // Income tax on 100k: (25k-8k)*0.08 + (65k-25k)*0.14 + (100k-65k)*0.20 = 1360 + 5600 + 7000 = 13960
  // Wealth tithe on 500k: (500k-150k)*0.015 = 5250
  assert.equal(adultTax.incomeTax, 13960);
  assert.equal(adultTax.wealthTithe, 5250);
  assert.equal(adultTax.sectorTax, 19210);

  const prisonTax = calculateAnnualTaxAndInterest(wealthyAdult, 100000, true);
  assert.equal(prisonTax.sectorTax, 0);
  assert.equal(prisonTax.debtInterest, 0);
});

test('Adult loans compound annual interest, support quarter/full repayment, and trigger delinquent collectors at 3+ yrs', async () => {
  const catalog = await hydrateCatalogForEra(BASE_CATALOG, 'reign_of_empire', {
    fetcher: createLocalFileFetcher(),
  });
  let adult = {
    ...createCharacter(
      catalog,
      {
        name: 'Tavin Marek',
        eraId: 'reign_of_empire',
        speciesId: 'human',
        factionId: 'independent_civilian',
        startingAge: 24,
      },
      fixedRng(0.5)
    ),
    credits: 2000,
  };

  // Check loan eligibility (coronet_merchant_note requires 10+ rep)
  const offers = getLoanOffersForCharacter(adult);
  const igbc = offers.find((o) => o.offer.id === 'igbc_citizen_loan');
  const hutt = offers.find((o) => o.offer.id === 'hutt_syndicate_tab');
  assert.equal(igbc?.eligible, true);
  assert.equal(hutt?.eligible, true);

  // Borrow IGBC 5,000 cr (12% APR = 600/yr interest)
  const takeIgbc = takeLoan(adult, 'igbc_citizen_loan');
  assert.equal(takeIgbc.success, true);
  adult = takeIgbc.state;
  assert.equal(adult.credits, 7000);
  assert.equal(adult.debtState?.activeLoans.length, 1);

  const econWithLoan = getAnnualEconomyBreakdown(adult, catalog);
  assert.equal(econWithLoan.debtInterest, 600);

  // Repay 25% quarter (1,250 cr) -> 3,750 remaining
  const repayQ = repayLoan(adult, adult.debtState!.activeLoans[0].loanId, 'quarter');
  assert.equal(repayQ.success, true);
  adult = repayQ.state;
  assert.equal(adult.debtState?.activeLoans[0].principalRemaining, 3750);
  assert.equal(adult.credits, 5750);

  // Repay full remaining
  const repayFull = repayLoan(adult, adult.debtState!.activeLoans[0].loanId, 'full');
  assert.equal(repayFull.success, true);
  adult = repayFull.state;
  assert.equal(adult.debtState?.activeLoans.length, 0);
  assert.equal(adult.credits, 2000);

  // Borrow Hutt Syndicate loan (50,000 cr, 25% APR) and advance 3 years without paying
  const takeHutt = takeLoan(adult, 'hutt_syndicate_tab');
  assert.equal(takeHutt.success, true);
  adult = { ...takeHutt.state, pendingEventId: null };

  for (let i = 0; i < 3; i++) {
    const aged = ageUpYear(
      { ...adult, pendingEventId: null, pendingTransitionId: null },
      catalog,
      fixedRng(0.25)
    );
    adult = aged;
  }

  assert.ok(
    adult.chronicle.some((c) => c.title.includes('Hutt Syndicate Debt Enforcers')),
    'Expected Hutt Syndicate Debt Enforcers chronicle entry at year 3 of delinquency'
  );
  assert.ok((adult.debtState?.totalDebtInterestPaid ?? 0) > 10000);

  // Verify overdraft fee applies when credits drop below 0
  const overdraftAdult = {
    ...adult,
    credits: -2000,
    debtState: { ...adult.debtState!, activeLoans: [] },
  };
  const overdraftTax = calculateAnnualTaxAndInterest(overdraftAdult, 0, false);
  assert.equal(overdraftTax.overdraftFee, 300); // 15% of 2,000
});

test('migrateCharacterState initializes debtState and continueAsChild gives heir clean debt slate', async () => {
  const catalog = await hydrateCatalogForEra(BASE_CATALOG, 'clone_wars', {
    fetcher: createLocalFileFetcher(),
  });
  let parent = {
    ...createCharacter(
      catalog,
      {
        name: 'Varek Kryze',
        eraId: 'clone_wars',
        speciesId: 'human',
        factionId: 'galactic_republic',
        startingAge: 28,
      },
      fixedRng(0.5)
    ),
    credits: 20000,
  };
  parent = takeLoan(parent, 'igbc_citizen_loan').state;
  parent = {
    ...parent,
    relationships: [
      ...parent.relationships,
      {
        id: 'child_test_1',
        name: 'Lyra Kryze',
        role: 'Child',
        relationTitle: 'Daughter',
        species: 'Human',
        affinity: 85,
        alive: true,
        isChild: true,
        age: 10,
      },
    ],
  };

  // Legacy save without debtState migrates cleanly
  const { debtState: _omitted, ...legacyRaw } = parent;
  const migrated = migrateCharacterState(legacyRaw);
  assert.ok(migrated?.debtState);
  assert.deepEqual(migrated?.debtState?.activeLoans, []);

  // Heir inherits credits share without parent's loan shackles
  const childResult = continueAsChild(parent, 'child_test_1', catalog, fixedRng(0.5));
  assert.equal(childResult.success, true);
  assert.equal(childResult.state.debtState?.activeLoans.length, 0);
  assert.equal(childResult.state.debtState?.totalSectorTaxPaid, 0);
});
