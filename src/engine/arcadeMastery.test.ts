import { checkJobMinigameEligibility, getMinigamesForJob } from './catalogIndex';
import test from 'node:test';
import assert from 'node:assert/strict';
import { applyMinigameOutcome, createCharacter } from './engine';
import { buildCatalogForEra } from './testCatalog';
import {
  claimArcadeFocusSurge,
  getArcadeMasteryStipend,
  getArcadeMasterySummary,
} from './arcadeMastery';
import { getAnnualEconomyBreakdown } from './simulation/annualEconomy';

const catalog = buildCatalogForEra('clone_wars');

function makeLife() {
  return createCharacter(
    catalog,
    {
      name: 'Jaro Fen',
      speciesId: 'human',
      homeworld: 'Corellia',
      eraId: 'clone_wars',
      factionId: 'galactic_republic',
      startingAge: 21,
      startingYear: -22,
    },
    () => 0.5
  );
}

test('Arcade Mastery ranks, wing synergies, and annual stipends progress cleanly from 0 wins to Legend', () => {
  const base = makeLife();
  const init = getArcadeMasterySummary(base);
  assert.equal(init.rankId, 'initiate');
  assert.equal(init.annualStipend, 0);
  assert.equal(getArcadeMasteryStipend(base), 0);
  assert.equal(init.canClaimFocusSurge, false);

  const ace = {
    ...base,
    minigameStats: {
      played: 14,
      won: 11,
      masteries: 5,
      bestScoreByType: {
        smuggler_run: 94,
        cantina_pazaak: 92,
        beskar_forging: 96,
      },
    },
  };
  const aceSummary = getArcadeMasterySummary(ace);
  assert.equal(aceSummary.rankId, 'ace');
  assert.equal(aceSummary.annualStipend, 250);
  assert.equal(aceSummary.unlockedWingCount, 3);
  assert.ok(aceSummary.dutyCreditBonusPct >= 15);
  assert.equal(aceSummary.canClaimFocusSurge, true);

  // Annual economy includes Ace stipend without breaking 0-win baseline
  const baseEco = getAnnualEconomyBreakdown(base, catalog, true);
  const aceEco = getAnnualEconomyBreakdown(ace, catalog, true);
  assert.equal(aceEco.assetIncome - baseEco.assetIncome, 250);
});

test('claimArcadeFocusSurge grants +1 AP once per year for Specialist+ and blocks repeat claims', () => {
  const specialist = {
    ...makeLife(),
    actionsRemaining: 2,
    minigameStats: {
      played: 6,
      won: 5,
      masteries: 2,
      bestScoreByType: { smuggler_run: 91, trade_arbitrage: 95 },
    },
  };

  const first = claimArcadeFocusSurge(specialist);
  assert.equal(first.success, true);
  assert.equal(first.state.actionsRemaining, 3);
  assert.equal(first.state.unifiedHorizon?.lastFocusSurgeYear, specialist.currentYear);

  const second = claimArcadeFocusSurge(first.state);
  assert.equal(second.success, false);
  assert.match(second.message, /already claimed/i);
});

test('applyMinigameOutcome scales duty payout and promotion merit with Arcade Mastery rank', () => {
  const job = catalog.jobs.find((j) => j.era.includes('clone_wars') && j.rankTier === 1);
  assert.ok(job);
  const rookie = { ...makeLife(), currentJobId: job.id, factionId: job.faction, credits: 1000, promotionMerit: 0 };
  const legend = {
    ...rookie,
    minigameStats: {
      played: 22,
      won: 20,
      masteries: 10,
      bestScoreByType: { smuggler_run: 95, turret_defense: 92, trade_arbitrage: 94 },
    },
  };

  const mg = getMinigamesForJob(job,catalog).find(m=>checkJobMinigameEligibility(rookie,m,catalog).eligible)!;
  assert.ok(mg);
  const rookieRes = applyMinigameOutcome(rookie, { mode: 'job', id: mg.id, title: mg.title, won: true, score: 85 }, catalog);
  const legendRes = applyMinigameOutcome(legend, { mode: 'job', id: mg.id, title: mg.title, won: true, score: 85 }, catalog);

  assert.equal(rookieRes.success, true);
  assert.equal(legendRes.success, true);
  assert.ok(legendRes.state.credits > rookieRes.state.credits);
  assert.ok((legendRes.state.promotionMerit ?? 0) > (rookieRes.state.promotionMerit ?? 0));
});
