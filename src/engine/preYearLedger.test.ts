import test from 'node:test';
import assert from 'node:assert/strict';
import { createCharacter, migrateCharacterState } from './engine';
import type { CharacterState } from './types';
import { buildCatalogForEra } from './testCatalog';
import {
  buildPreYearLedger,
  issueEmergencyWarBond,
  toggleFleetMothball,
  resolveCourtMartialAppeal,
  redeemAssetBuyback,
  EMERGENCY_WAR_BOND_PAYOUT,
  EMERGENCY_WAR_BOND_PRINCIPAL,
} from './preYearLedger';
import { getAnnualEconomyBreakdown } from './simulation/annualEconomy';
import { issueAssetBuybackNotice, triggerCourtMartialNotice } from './recoveryArcs';

const catalog = buildCatalogForEra('clone_wars');

function makeAdultLife() {
  const base = createCharacter(
    catalog,
    {
      name: 'Kaelen Voss',
      speciesId: 'human',
      homeworld: 'Corellia',
      eraId: 'clone_wars',
      factionId: 'galactic_republic',
      startingAge: 24,
      startingYear: -22,
    },
    () => 0.5
  );
  return { ...base, credits: 1200 };
}

test('buildPreYearLedger matches getAnnualEconomyBreakdown net and closing balance', () => {
  const life = makeAdultLife();
  const econ = getAnnualEconomyBreakdown(life, catalog, true);
  const report = buildPreYearLedger(life, catalog);

  assert.equal(report.openingCredits, life.credits);
  assert.equal(report.projectedNet, econ.net);
  assert.equal(report.projectedClosing, life.credits + econ.net);
  assert.equal(report.totalIncome, report.incomeLines.reduce((s, l) => s + l.amount, 0));
  assert.equal(report.totalExpenses, report.expenseLines.reduce((s, l) => s + l.amount, 0));
  assert.deepEqual(report.incomeLines.map(l=>[l.id,l.amount]),econ.receipt.lines.filter(l=>l.amount>0).map(l=>[l.sourceId,l.amount]));
  assert.deepEqual(report.expenseLines.map(l=>[l.id,-l.amount]),econ.receipt.lines.filter(l=>l.amount<0).map(l=>[l.sourceId,l.amount]));
  assert.ok(Math.abs(report.totalIncome-report.totalExpenses-report.projectedNet)<.001);

});

test('mothballing a capital fleet from Pre-Year Ledger slashes annual upkeep by 85%', () => {
  const base = makeAdultLife();
  const withFleet = {
    ...base,
    credits: 12000,
    fleetCommand: {
      hullId: 'venator_starwind',
      hullName: 'Venator-class Star Destroyer',
      callsign: 'Starwind',
      category: 'capital_flagship' as const,
      wingmenCount: 4,
      maxWingmen: 6,
      upgradeLevel: 1 as const,
      readiness: 85,
      annualUpkeep: 6000,
      missionsCompleted: 2,
      eraCommissioned: 'clone_wars',
    },
  };

  const before = buildPreYearLedger(withFleet, catalog);
  assert.equal(before.fleet.hasFleet, true);
  assert.equal(before.fleet.mothballed, false);
  assert.ok(before.fleet.currentUpkeep > 0);
  assert.ok(before.fleet.mothballSavings > 0);

  const res = toggleFleetMothball(withFleet);
  assert.equal(res.success, true);

  const after = buildPreYearLedger(res.state, catalog);
  assert.equal(after.fleet.mothballed, true);
  assert.ok(after.fleet.currentUpkeep < before.fleet.currentUpkeep);
  assert.ok(after.projectedNet > before.projectedNet - 5000);
});

test('issueEmergencyWarBond adds transparent liquidity once per year and survives reload', () => {
  const broke = { ...makeAdultLife(), credits: 250 };
  const first = issueEmergencyWarBond(broke, catalog);
  assert.equal(first.success, true);
  assert.equal(first.state.credits, 250 + EMERGENCY_WAR_BOND_PAYOUT);
  assert.equal(first.state.debtState?.activeLoans.length, 1);
  assert.equal(first.state.debtState?.activeLoans[0].principalRemaining, EMERGENCY_WAR_BOND_PRINCIPAL);

  // Cannot draw twice in the same year
  const second = issueEmergencyWarBond({ ...first.state, credits: 100 }, catalog);
  assert.equal(second.success, false);
  assert.match(second.message, /already drawn/i);

  // Survives save migration cleanly
  const reloaded = migrateCharacterState(JSON.parse(JSON.stringify(first.state)));
  assert.ok(reloaded);
  assert.equal(reloaded.unifiedHorizon?.lastWarBondYear, first.state.currentYear);
});

test('Pre-Year Ledger surfaces and resolves court-martial appeal and asset buyback liens', () => {
  const job = catalog.jobs.find((j) => j.era.includes('clone_wars') && j.rankTier >= 2);
  assert.ok(job, 'expected a tier 2+ rebellion job');
  const asset = catalog.life.assets.find((a) => a.price >= 1000);
  assert.ok(asset, 'expected a seizable asset');

  let life: CharacterState = {
    ...makeAdultLife(),
    factionId: job.faction,
    currentJobId: job.id,
    credits: 12000,
    ownedAssetIds: [asset.id],
  };
  life = triggerCourtMartialNotice(life, catalog, 'Unsanctioned blockade crossing');
  const lienRes = issueAssetBuybackNotice(life, catalog);
  life = lienRes.state;

  const report = buildPreYearLedger(life, catalog);
  assert.ok(report.courtMartial.pending);
  assert.ok(report.courtMartial.counselOddsPct > report.courtMartial.personalOddsPct);
  assert.equal(report.buybacks.length, 1);

  const appeal = resolveCourtMartialAppeal(life, 'legal_counsel', catalog, () => 0.01);
  assert.equal(appeal.success, true);
  assert.equal(appeal.overturned, true);
  assert.equal(appeal.state.pendingCourtMartial, null);

  const redeemed = redeemAssetBuyback(appeal.state, report.buybacks[0].id);
  assert.equal(redeemed.success, true);
  assert.equal(redeemed.state.pendingAssetBuybacks?.length ?? 0, 0);
});
