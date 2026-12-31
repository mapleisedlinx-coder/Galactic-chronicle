import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  acquireBusinessRival,
  ageUpYear,
  applyForJob,
  buybackBusinessShares,
  computeBusinessEmpireSnapshot,
  continueAsChild,
  createCharacter,
  getAnnualEconomyBreakdown,
  getBusinessEmpireAnnualDividend,
  getBusinessGovernmentContractPreview,
  getBusinessTierFromJobId,
  getJobsForEra,
  hireBusinessExecutive,
  hireBusinessStaff,
  isBusinessOwnerJob,
  launchBusinessIPO,
  migrateCharacterState,
  openBusinessBranch,
  renameBusinessEmpire,
  runBusinessExpansionDrive,
  runBusinessGovernmentContract,
  runBusinessPrCampaign,
  setBusinessDividendPolicy,
  setBusinessIndustry,
  syncBusinessEmpireOnJobChange,
  unlockBusinessPerk,
  transferBusinessCapital,
} from './engine';
import { BASE_CATALOG } from './catalog';
import { buildCatalogForEra } from './testCatalog';
import type { CharacterState } from './types';

const ERA = BASE_CATALOG.eras[0];
const CAT = buildCatalogForEra(ERA.id);

function makeAdult(overrides: Partial<CharacterState> = {}): CharacterState {
  const base = createCharacter(
    CAT,
    {
      name: 'Kaelen Veyr',
      eraId: ERA.id,
      speciesId: ERA.speciesPool[0].id,
      factionId: ERA.defaultFactionId,
      startingAge: 30,
      sandboxRules: { difficulty: 'standard', startingAge: 30 },
    },
    () => 0.42
  );
  return {
    ...base,
    age: 35,
    currentYear: base.currentYear + 5,
    stats: {
      ...base.stats,
      intellect: Math.max(40, base.stats.intellect),
      charisma: Math.max(40, base.stats.charisma),
    },
    ...overrides,
  };
}

function fund(state:CharacterState,amount:number){const q=transferBusinessCapital(state,CAT,'contribute',amount);assert.ok(q.success,q.message);return q.state;}

describe('Tier 1–20 Business Career Ladder & Company HQ Engine', () => {
  it('ships a complete 20-tier solo-to-megacorporation Business ladder across all 15 eras', () => {
    assert.equal(BASE_CATALOG.eras.length, 15);
    for (const era of BASE_CATALOG.eras) {
      const cat = buildCatalogForEra(era.id);
      const jobs = getJobsForEra(cat, era.id);
      const bizJobs = jobs
        .filter((j) => isBusinessOwnerJob(j.id))
        .sort((a, b) => a.rankTier - b.rankTier);

      assert.equal(
        bizJobs.length,
        20,
        `Era ${era.id} should have 20 Business tiers, found ${bizJobs.length}`
      );
      assert.equal(bizJobs[0].rankTier, 1);
      assert.equal(bizJobs[0].requirements.minAge ?? 16, 16);
      assert.equal(bizJobs[0].requirements.minFactionRep ?? 0, 0);
      assert.match(bizJobs[0].title, /Solo Founder/i);

      for (let i = 0; i < 20; i += 1) {
        const job = bizJobs[i];
        assert.equal(job.rankTier, i + 1);
        assert.equal(getBusinessTierFromJobId(job.id), i + 1);
        if (i < 19) {
          assert.equal(job.promotionPath?.nextJobId, bizJobs[i + 1].id);
        } else {
          assert.equal(job.promotionPath?.nextJobId ?? null, null);
          assert.match(job.title, /Megacorporation Sovereign/i);
        }
      }
    }
  });

  it('starts a 1-person solo business at Tier 1 and gates hiring/branches/IPO until unlocked tiers', () => {
    const founder = makeAdult({ credits: 5000 });
    const tier1Job = getJobsForEra(CAT, ERA.id).find((j) => getBusinessTierFromJobId(j.id) === 1);
    assert.ok(tier1Job, 'Tier 1 Business job must exist');

    const applied = applyForJob(founder, tier1Job.id, CAT);
    assert.equal(applied.success, true);
    assert.ok(applied.state.businessEmpire, 'Applying to Tier 1 should initialize businessEmpire');
    assert.equal(applied.state.businessEmpire.staffCount, 1);
    assert.equal(applied.state.businessEmpire.branches.length, 1);
    assert.equal(applied.state.businessEmpire.isPublic, false);
    assert.equal(applied.state.businessEmpire.founderEquityPct, 100);
    assert.ok(
      (applied.state.businessEmpire.history?.length ?? 0) >= 1,
      'Founding a company should seed the initial historical chart point'
    );

    const snap = computeBusinessEmpireSnapshot(applied.state, CAT);
    assert.equal(snap.tier, 1);
    assert.equal(snap.stageLabel, 'Solo Shop');
    assert.equal(snap.maxStaff, 1);
    assert.equal(snap.canHire, false);
    assert.equal(snap.canOpenBranch, false);
    assert.equal(snap.canLaunchIPO, false);

    const hireAttempt = hireBusinessStaff(applied.state, CAT);
    assert.equal(hireAttempt.success, false);
    const branchAttempt = openBusinessBranch(applied.state, CAT);
    assert.equal(branchAttempt.success, false);
    const ipoAttempt = launchBusinessIPO(applied.state, CAT);
    assert.equal(ipoAttempt.success, false);
  });

  it('supports naming, industry switching, expansion drives, hiring, planetary branches, IPO, and share buybacks', () => {
    const founder = makeAdult({ credits: 2_500_000 });
    const eraJobs = getJobsForEra(CAT, ERA.id);
    const t1 = eraJobs.find((j) => getBusinessTierFromJobId(j.id) === 1)!;
    const t4 = eraJobs.find((j) => getBusinessTierFromJobId(j.id) === 4)!;
    const t10 = eraJobs.find((j) => getBusinessTierFromJobId(j.id) === 10)!;
    const t20 = eraJobs.find((j) => getBusinessTierFromJobId(j.id) === 20)!;

    let state = applyForJob(founder, t1.id, CAT).state;
    state=fund(state,1_000_000);

    // Rename & industry switch
    const renamed = renameBusinessEmpire(state, CAT, 'Corellian Hyperdrive Works');
    assert.equal(renamed.success, true);
    assert.equal(renamed.state.businessEmpire?.companyName, 'Corellian Hyperdrive Works');
    assert.equal(renamed.state.businessEmpire?.ticker, 'CHW');
    state = renamed.state;

    const switched = setBusinessIndustry(state, CAT, 'shipyards');
    assert.equal(switched.success, true);
    assert.equal(switched.state.businessEmpire?.industryId, 'shipyards');
    state = switched.state;

    // Annual expansion drive (1/yr)
    const drive = runBusinessExpansionDrive(state, CAT);
    assert.equal(drive.success, true);
    assert.ok((drive.state.promotionMerit ?? 0) >= 14);
    const driveRepeat = runBusinessExpansionDrive(drive.state, CAT);
    assert.equal(driveRepeat.success, false);
    state = drive.state;

    // Advance to Tier 4: unlock hiring + branches
    state = syncBusinessEmpireOnJobChange({ ...state, currentJobId: t4.id }, CAT);
    const hired = hireBusinessStaff(state, CAT);
    assert.equal(hired.success, true);
    assert.ok((hired.state.businessEmpire?.staffCount ?? 1) > 1);
    state = hired.state;

    const branched = openBusinessBranch(state, CAT);
    assert.equal(branched.success, true);
    assert.equal(branched.state.businessEmpire?.branches.length, 2);
    state = branched.state;

    // Advance to Tier 10: unlock Public IPO
    state = syncBusinessEmpireOnJobChange({ ...state, currentJobId: t10.id }, CAT);
    const preIpoCredits = state.credits,preIpoReserve=computeBusinessEmpireSnapshot(state,CAT).treasury.cash;
    const ipo = launchBusinessIPO(state, CAT);
    assert.equal(ipo.success, true);
    assert.equal(ipo.state.businessEmpire?.isPublic, true);
    assert.equal(ipo.state.businessEmpire?.founderEquityPct, 70);
    assert.ok((ipo.state.businessEmpire?.sharePrice ?? 0) > 0);
    assert.equal(ipo.state.credits,preIpoCredits);assert.ok(computeBusinessEmpireSnapshot(ipo.state,CAT).treasury.cash>preIpoReserve);
    state = ipo.state;

    // Buy back +5% shares
    const buyback = buybackBusinessShares(state, CAT);
    assert.equal(buyback.success, true);
    assert.equal(buyback.state.businessEmpire?.founderEquityPct, 75);
    state = buyback.state;

    // Reach Tier 20 Megacorporation scale
    state = syncBusinessEmpireOnJobChange({ ...state, currentJobId: t20.id }, CAT);
    const megaSnap = computeBusinessEmpireSnapshot(state, CAT);
    assert.equal(megaSnap.tier, 20);
    assert.equal(megaSnap.stageLabel, 'Galactic Megacorporation');
    assert.equal(megaSnap.maxStaff, 250000);
    assert.equal(megaSnap.maxBranches, 30);
    assert.ok(megaSnap.valuation > 1_000_000);
  });

  it('tracks multi-year financial history and applies dividend policy compounding with strict budget parity', () => {
    const founder = makeAdult({ credits: 250_000 });
    const eraJobs = getJobsForEra(CAT, ERA.id);
    const t1 = eraJobs.find((j) => getBusinessTierFromJobId(j.id) === 1)!;
    const t4 = eraJobs.find((j) => getBusinessTierFromJobId(j.id) === 4)!;
    const baseEco = getAnnualEconomyBreakdown(founder, CAT);

    let state = applyForJob(founder, t1.id, CAT).state;
    state=fund(state,100_000);
    const balancedDiv = getBusinessEmpireAnnualDividend(state, CAT);
    assert.ok(balancedDiv > 0, 'Annual dividend should be positive once company is founded');

    const withBizEco = getAnnualEconomyBreakdown(state, CAT);
    assert.equal(withBizEco.assetIncome - baseEco.assetIncome, balancedDiv);

    // Switch to cashout -> higher cash dividend
    const cashoutRes = setBusinessDividendPolicy(state, CAT, 'cashout');
    assert.equal(cashoutRes.success, true);
    const cashoutDiv = getBusinessEmpireAnnualDividend(cashoutRes.state, CAT);
    assert.ok(cashoutDiv > balancedDiv, 'Cash Out policy should pay higher dividend than Balanced');

    // Switch to reinvest -> lower cash dividend, automatic valuation compounding across years
    const reinvestRes = setBusinessDividendPolicy(cashoutRes.state, CAT, 'reinvest');
    assert.equal(reinvestRes.success, true);
    state = reinvestRes.state;
    const reinvestDiv = getBusinessEmpireAnnualDividend(state, CAT);
    assert.ok(reinvestDiv < balancedDiv, 'Reinvest policy should pay lower cash dividend than Balanced');

    const initialMult = state.businessEmpire?.valuationMultiplier ?? 1;
    state = ageUpYear(state, CAT, () => 0.99);
    assert.ok(
      (state.businessEmpire?.valuationMultiplier ?? 1) > initialMult,
      'Reinvest policy should automatically compound valuationMultiplier on age-up'
    );
    assert.equal(state.businessEmpire?.lifetimeDividends, reinvestDiv);
    assert.ok(state.lastBudget, 'lastBudget should be recorded after aging up');
    assert.equal(
      state.lastBudget.expected,
      state.lastBudget.recurring,
      'Expected annual budget should match settled recurring cashflow'
    );

    // Open a second branch at Tier 4 and age up another year -> history captures multi-year branch + revenue growth
    state = syncBusinessEmpireOnJobChange({ ...state, currentJobId: t4.id }, CAT);
    state = openBusinessBranch(state, CAT).state;
    state = ageUpYear(state, CAT, () => 0.99);

    const history = state.businessEmpire?.history ?? [];
    assert.ok(history.length >= 2, 'History should contain multi-year telemetry points');
    assert.equal(history[history.length - 1].branches, 2);
    assert.ok(history[history.length - 1].revenue > history[0].revenue);
  });

  it('supports Company Perks across all 4 categories, C-suite hires, Rival Buyouts, and PR campaigns with tax-relief budget parity', () => {
    const founder = makeAdult({ credits: 2_500_000, galactic_heat: 25 });
    const eraJobs = getJobsForEra(CAT, ERA.id);
    const t1 = eraJobs.find((j) => getBusinessTierFromJobId(j.id) === 1)!;
    const t8 = eraJobs.find((j) => getBusinessTierFromJobId(j.id) === 8)!;

    let state = applyForJob(founder, t1.id, CAT).state;
    state=fund(state,1_000_000);

    // Tier gate check: Tier 7 tax shelter blocked at Tier 1
    const earlyPerk = unlockBusinessPerk(state, CAT, 'perk_tax_shelter');
    assert.equal(earlyPerk.success, false);

    // Advance to Tier 8
    state = syncBusinessEmpireOnJobChange({ ...state, currentJobId: t8.id }, CAT);
    const prePerkSnap = computeBusinessEmpireSnapshot(state, CAT);
    const preTaxEco = getAnnualEconomyBreakdown(state, CAT);

    // Unlock perks from all 4 categories
    const academy = unlockBusinessPerk(state, CAT, 'perk_holonet_academy');
    assert.equal(academy.success, true);
    state = academy.state;

    const clearinghouse = unlockBusinessPerk(state, CAT, 'perk_clearinghouse');
    assert.equal(clearinghouse.success, true);
    state = clearinghouse.state;

    const charter = unlockBusinessPerk(state, CAT, 'perk_hyperlane_charter');
    assert.equal(charter.success, true);
    state = charter.state;

    const taxShelter = unlockBusinessPerk(state, CAT, 'perk_tax_shelter');
    assert.equal(taxShelter.success, true);
    state = taxShelter.state;

    // Verify duplicate unlock rejected
    assert.equal(unlockBusinessPerk(state, CAT, 'perk_tax_shelter').success, false);

    const postPerkSnap = computeBusinessEmpireSnapshot(state, CAT);
    assert.ok(postPerkSnap.annualRevenue > prePerkSnap.annualRevenue);
    assert.ok(postPerkSnap.costDiscountPct >= 10);
    assert.ok(postPerkSnap.taxReliefPct >= 0.02);

    // Tax shelter reduces taxes in annualEconomy AND keeps exact parity on ageUpYear
    const postTaxEco = getAnnualEconomyBreakdown(state, CAT);
    assert.ok((postTaxEco.sectorTax ?? 0) <= (preTaxEco.sectorTax ?? 0));
    const agedWithTaxShelter = ageUpYear(state, CAT, () => 0.99);
    assert.ok(agedWithTaxShelter.lastBudget);
    assert.equal(
      agedWithTaxShelter.lastBudget.expected,
      agedWithTaxShelter.lastBudget.recurring,
      'Tax shelter perk must maintain exact expected === recurring budget parity'
    );

    // Hire C-Suite Executives (COO + CFO)
    const preExecRev = computeBusinessEmpireSnapshot(state, CAT).annualRevenue;
    const coo = hireBusinessExecutive(state, CAT, 'coo');
    assert.equal(coo.success, true);
    state = coo.state;
    const cfo = hireBusinessExecutive(state, CAT, 'cfo');
    assert.equal(cfo.success, true);
    state = cfo.state;
    assert.equal(hireBusinessExecutive(state, CAT, 'coo').success, false);
    assert.ok(computeBusinessEmpireSnapshot(state, CAT).annualRevenue > preExecRev);

    // Acquire rivals via both Friendly Buyout and Hostile Takeover (-20% cost, +8 Heat, +3 House Clout)
    const preRivalStaff = state.businessEmpire?.staffCount ?? 1;
    const preRivalRev = computeBusinessEmpireSnapshot(state, CAT).annualRevenue;
    const buyout = acquireBusinessRival(state, CAT, 'rival_rim_couriers', 'friendly');
    assert.equal(buyout.success, true);
    state = buyout.state;
    assert.ok((state.businessEmpire?.staffCount ?? 1) > preRivalStaff);
    assert.ok(computeBusinessEmpireSnapshot(state, CAT).annualRevenue > preRivalRev);
    assert.equal(acquireBusinessRival(state, CAT, 'rival_rim_couriers', 'friendly').success, false);

    const preHostileCredits = state.credits,preHostileReserve=computeBusinessEmpireSnapshot(state,CAT).treasury.cash;
    const preHostileHeat = state.galactic_heat ?? 0;
    const preHostileClout = state.tycoonEmpire?.houseClout ?? 0;
    const hostile = acquireBusinessRival(state, CAT, 'rival_corellian_parts', 'hostile');
    assert.equal(hostile.success, true);
    assert.equal(hostile.state.credits,preHostileCredits);assert.equal(preHostileReserve-computeBusinessEmpireSnapshot(hostile.state,CAT).treasury.cash,Math.round(45000*0.8));
    assert.equal((hostile.state.galactic_heat ?? 0) - preHostileHeat, 8);
    assert.equal((hostile.state.tycoonEmpire?.houseClout ?? 0) - preHostileClout, 3);
    state = hostile.state;

    // Fulfill Era-Specific Sector Government Contract (1/yr, Tier 2+)
    const preview = getBusinessGovernmentContractPreview(state, CAT);
    assert.equal(preview.canFulfill, true);
    assert.ok(preview.agencyName.length > 0);
    const preContractCredits = state.credits,preContractReserve=computeBusinessEmpireSnapshot(state,CAT).treasury.cash;
    const contractRes = runBusinessGovernmentContract(state, CAT,preview);
    assert.equal(contractRes.success, true,contractRes.message);
    assert.equal(contractRes.state.credits,preContractCredits);
    assert.equal(computeBusinessEmpireSnapshot(contractRes.state,CAT).treasury.cash,preContractReserve-preview.cost);
    assert.equal(contractRes.state.businessEmpire?.contractsFulfilled??0,0);
    assert.equal(runBusinessGovernmentContract(contractRes.state,CAT).success,false,'Delivery cannot happen in the bid year');
    const arrived=ageUpYear(contractRes.state,CAT,()=>.99),delivery=getBusinessGovernmentContractPreview(arrived,CAT);
    assert.equal(delivery.phase,'delivery');const delivered=runBusinessGovernmentContract(arrived,CAT,delivery);
    assert.ok(delivered.success,delivered.message);assert.equal(delivered.state.credits,arrived.credits);
    assert.equal(computeBusinessEmpireSnapshot(delivered.state,CAT).treasury.cash,computeBusinessEmpireSnapshot(arrived,CAT).treasury.cash+preview.payout);
    assert.equal(delivered.state.businessEmpire?.contractsFulfilled,1);
    assert.equal(runBusinessGovernmentContract(delivered.state,CAT).success,false,'No second tender in delivery year');
    state = delivered.state;

    // Run Corporate PR & Philanthropy campaign (once per year)
    const preHeat = state.galactic_heat ?? 0;
    const pr = runBusinessPrCampaign(state, CAT, 'bacta_relief_drive');
    assert.equal(pr.success, true);
    assert.ok((pr.state.galactic_heat ?? 0) < preHeat, 'Bacta Relief Drive should reduce Galactic Heat');
    assert.equal(
      runBusinessPrCampaign(pr.state, CAT, 'scholarship_endowment').success,
      false,
      'Only one PR campaign should be allowed per year'
    );
  });

  it('inherits Business Empire perks, C-suite, rivals, and history across generations and migrates legacy saves', () => {
    const founder = makeAdult({ credits: 500_000 });
    const eraJobs = getJobsForEra(CAT, ERA.id);
    const t1 = eraJobs.find((j) => getBusinessTierFromJobId(j.id) === 1)!;
    const t4 = eraJobs.find((j) => getBusinessTierFromJobId(j.id) === 4)!;
    let state = applyForJob(founder, t1.id, CAT).state;
    state=fund(state,250_000);
    state = renameBusinessEmpire(state, CAT, 'Veyr Interstellar Corp').state;
    state = syncBusinessEmpireOnJobChange({ ...state, currentJobId: t4.id }, CAT);
    state = setBusinessDividendPolicy(state, CAT, 'reinvest').state;
    state = unlockBusinessPerk(state, CAT, 'perk_holonet_academy').state;
    state = hireBusinessExecutive(state, CAT, 'coo').state;
    state = acquireBusinessRival(state, CAT, 'rival_rim_couriers').state;
    state = ageUpYear(state, CAT, () => 0.99);

    state = {
      ...state,
      relationships: [
        ...state.relationships,
        {
          id: 'child_1',
          name: 'Mira Veyr',
          role: 'Child',
          species: state.speciesName,
          speciesId: state.speciesId,
          affinity: 85,
          age: 18,
        },
      ],
    };

    // Living transfer of a going concern must be expressly designated.
    const undesignated = continueAsChild(state, 'child_1', CAT, () => 0.5);
    assert.equal(undesignated.success, true);
    assert.equal(undesignated.state.businessEmpire, undefined);
    const heirRes = continueAsChild({ ...state, designatedHeirId: 'child_1' }, 'child_1', CAT, () => 0.5);
    assert.equal(heirRes.success, true);
    assert.equal(heirRes.state.businessEmpire?.companyName, 'Veyr Interstellar Corp');
    assert.equal(heirRes.state.businessEmpire?.dividendPolicy, 'reinvest');
    assert.deepEqual(heirRes.state.businessEmpire?.unlockedPerkIds, ['perk_holonet_academy']);
    assert.deepEqual(heirRes.state.businessEmpire?.hiredExecutiveIds, ['coo']);
    assert.deepEqual(heirRes.state.businessEmpire?.acquiredRivalIds, ['rival_rim_couriers']);
    assert.ok((heirRes.state.businessEmpire?.history?.length ?? 0) >= 1);

    // Legacy save safety: simulate old save with removed fluff story fields
    const legacyPayload = {
      ...state,
      lastLight: { phase: 2, fuel: 4 },
      station: { hull: 80 },
      signal: { hops: 3 },
      beacon: { charge: 10 },
      winds: { archive: ['old_card'] },
    } as unknown as Partial<CharacterState>;
    const migrated = migrateCharacterState(legacyPayload);
    assert.ok(migrated, 'Legacy save with removed fluff story fields must migrate cleanly');
    assert.equal(migrated.businessEmpire?.companyName, 'Veyr Interstellar Corp');
    assert.equal(migrated.businessEmpire?.dividendPolicy, 'reinvest');
    assert.deepEqual(migrated.businessEmpire?.unlockedPerkIds, ['perk_holonet_academy']);
  });

  it('prevents corporations from becoming overpowered via operating overhead, diminishing returns, hard caps, and heat scrutiny', () => {
    const founder = makeAdult({ credits: 20_000_000, galactic_heat: 0 });
    const eraJobs = getJobsForEra(CAT, ERA.id);
    const t1 = eraJobs.find((j) => getBusinessTierFromJobId(j.id) === 1)!;
    const t20 = eraJobs.find((j) => getBusinessTierFromJobId(j.id) === 20)!;

    // Tier 1 solo shop starts modest
    const solo = applyForJob(founder, t1.id, CAT).state;
    const soloSnap = computeBusinessEmpireSnapshot(solo, CAT);
    assert.ok(soloSnap.annualOperatingCost > 0, 'Even solo shops have real operating overhead');
    assert.ok(soloSnap.annualNetProfit < soloSnap.annualRevenue);
    assert.ok(soloSnap.annualDividend <= 1000, `Tier 1 dividend should stay modest, got ${soloSnap.annualDividend}`);

    // Maxed Tier 20 Megacorporation with 250k staff, 30 branches, all perks/execs/rivals, max multiplier, Cash Out
    const thirtyBranches = CAT.planets.slice(0, 30).map((p, idx) => ({
      planetId: p.id,
      planetName: p.name,
      openedYear: solo.currentYear,
      isHeadquarters: idx === 0,
    }));
    const maxedMega: CharacterState = {
      ...solo,
      currentJobId: t20.id,
      businessEmpire: {
        ...solo.businessEmpire!,
        industryId: 'interstellar_finance',
        peakTier: 20,
        staffCount: 250_000,
        branches: thirtyBranches,
        isPublic: true,
        founderEquityPct: 100,
        valuationMultiplier: 9.99, // should be clamped to 2.0
        dividendPolicy: 'cashout',
        unlockedPerkIds: [
          'perk_corporate_shuttle',
          'perk_tax_shelter',
          'perk_penthouse_suite',
          'perk_holonet_academy',
          'perk_bacta_health_plan',
          'perk_rd_foundry',
          'perk_hyperlane_charter',
          'perk_senate_lobbying',
          'perk_brand_monopoly',
          'perk_clearinghouse',
          'perk_dividend_booster',
          'perk_sovereign_treasury',
        ],
        hiredExecutiveIds: ['coo', 'cfo', 'cto', 'clo'],
        acquiredRivalIds: [
          'rival_rim_couriers',
          'rival_corellian_parts',
          'rival_cantina_guild',
          'rival_orbital_drives',
          'rival_sector_clearing',
          'rival_core_megacorp',
        ],
      },
    };

    const maxedSnap = computeBusinessEmpireSnapshot(maxedMega, CAT);
    // Founder compensation is now an actual operating expense, so even a
    // mature company can have a margin below the former overhead-only floor.
    assert.ok(maxedSnap.profitMarginPct <= 56 && maxedSnap.annualNetProfit > 0);
    assert.equal(maxedSnap.annualNetProfit-maxedSnap.annualOperatingLoss,
      maxedSnap.annualRevenue-maxedSnap.annualOperatingCost);
    assert.ok(maxedSnap.annualOwnerCompensation<=maxedSnap.annualOperatingCost);
    assert.ok(
      maxedSnap.annualDividend < 1_500_000,
      `Maxed Tier 20 megacorp dividend should stay bounded (<1.5M cr/yr), got ${maxedSnap.annualDividend}`
    );
    assert.ok(maxedSnap.ipoProceedsEstimate <= 1_500_000, 'IPO proceeds must be capped at 1.5M cr');
    assert.ok(maxedSnap.taxReliefPct <= 0.06, 'Company tax relief must be capped at 6%');
    assert.ok(maxedSnap.costDiscountPct <= 22, 'Company capex discount must be capped at 22%');

    const contractPreview = getBusinessGovernmentContractPreview(maxedMega, CAT);
    assert.ok(contractPreview.payout <= 120_000, 'Annual government tender must be capped at 120k cr');

    // High Galactic Heat triggers regulatory scrutiny and cuts corporate profit margins
    const highHeatSnap = computeBusinessEmpireSnapshot({ ...maxedMega, galactic_heat: 85 }, CAT);
    assert.ok(highHeatSnap.heatMarginPenaltyPct > 0);
    assert.ok(highHeatSnap.annualNetProfit < maxedSnap.annualNetProfit);
    assert.ok(highHeatSnap.annualDividend < maxedSnap.annualDividend);

    // Cash Out policy causes slight valuation drift over time without reinvestment perks
    const cashoutSolo = setBusinessDividendPolicy(solo, CAT, 'cashout').state;
    const preDriftMult = cashoutSolo.businessEmpire?.valuationMultiplier ?? 1;
    const agedCashout = ageUpYear(cashoutSolo, CAT, () => 0.99);
    assert.ok(
      (agedCashout.businessEmpire?.valuationMultiplier ?? 1) < preDriftMult,
      'Cash Out policy should gradually erode valuation multiplier without reinvestment'
    );
  });
});
