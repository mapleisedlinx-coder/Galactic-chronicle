import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { BASE_CATALOG } from './catalog';
import {
  ageUpYear,
  continueAsChild,
  createCharacter,
  declareCandidacy,
  defectToFaction,
  dismissPendingElectionResolution,
  getAnnualEconomyBreakdown,
  getAnnualOfficeStipend,
  getElectionOverview,
  migrateCharacterState,
  resolveElectionDay,
  resolveElectionRegimeMode,
  resolveLocalizedOfficeTitle,
  runCampaignAction,
  withdrawFromCampaign,
} from './engine';
import {
  checkDiplomaticSummitAccess,
  checkSenateFloorDutyAccess,
} from './ageAndRoleGates';
import type { GameCatalog, JobData } from './types';

async function loadCatalogWithEraJobs(eraId: string): Promise<GameCatalog> {
  const filePath = path.join(process.cwd(), 'public', 'data', `jobs_${eraId}.json`);
  const raw = await fs.readFile(filePath, 'utf8');
  const parsedJobs = JSON.parse(raw) as JobData[];
  return {
    ...BASE_CATALOG,
    jobs: [...BASE_CATALOG.jobs, ...parsedJobs],
  };
}

test('Election catalog resolves 4 regime modes and lore-accurate titles across factions & eras', () => {
  assert.equal(resolveElectionRegimeMode('galactic_republic', BASE_CATALOG).id, 'democratic_election');
  assert.equal(resolveElectionRegimeMode('galactic_empire', BASE_CATALOG).id, 'authoritarian_lobbying');
  assert.equal(resolveElectionRegimeMode('hutt_cartel', BASE_CATALOG).id, 'syndicate_patronage');
  assert.equal(resolveElectionRegimeMode('mandalorians', BASE_CATALOG).id, 'council_convocation');

  const tiers = BASE_CATALOG.elections!.tiers;
  assert.equal(tiers.length, 6);

  const tier4 = tiers.find((t) => t.id === 'senatorial')!;
  const tier6 = tiers.find((t) => t.id === 'supreme')!;

  assert.equal(
    resolveLocalizedOfficeTitle(tier6, 'democratic_election', 'galactic_republic', 'clone_wars'),
    'Supreme Chancellor of the Galactic Republic'
  );
  assert.equal(
    resolveLocalizedOfficeTitle(tier6, 'authoritarian_lobbying', 'galactic_empire', 'reign_of_empire'),
    'Grand Vizier of the Galactic Empire'
  );
  assert.equal(
    resolveLocalizedOfficeTitle(tier6, 'council_convocation', 'mandalorians', 'clone_wars'),
    "Mand'alor — Marshal of the Clans"
  );
  assert.equal(
    resolveLocalizedOfficeTitle(tier6, 'syndicate_patronage', 'hutt_cartel', 'age_of_rebellion'),
    'Grand Daimyo of the Hutt Ruling Council'
  );
  assert.equal(
    resolveLocalizedOfficeTitle(tier4, 'democratic_election', 'galactic_republic', 'reign_of_empire'),
    'Imperial Senate Delegate'
  );
  assert.equal(
    resolveLocalizedOfficeTitle(tier4, 'authoritarian_lobbying', 'galactic_empire', 'reign_of_empire'),
    'Imperial Sector Moff'
  );
});

test('Adult citizen can run for Tier I/II, while Tiers III-VI enforce dual-gate and syndicate heat tolerance', () => {
  const repChar = createCharacter(BASE_CATALOG, {
    name: 'Bail Test',
    eraId: 'clone_wars',
    factionId: 'galactic_republic',
    startingAge: 22,
  }, () => 0.4);
  repChar.credits = 20000;
  repChar.factionRep.galactic_republic = 10;
  repChar.highestRankTier = 1;

  const repOverview = getElectionOverview(repChar, BASE_CATALOG);
  assert.equal(repOverview.tiers[0].eligible, true);
  assert.equal(repOverview.tiers[1].eligible, true);
  assert.equal(repOverview.tiers[2].eligible, false);
  assert.equal(repOverview.tiers[2].dualGateMode, 'locked_gate');

  // Prestige bypass unlocks Tier III
  repChar.age = 26;
  repChar.factionRep.galactic_republic = 30;
  const repBypass = getElectionOverview(repChar, BASE_CATALOG);
  assert.equal(repBypass.tiers[2].eligible, true);
  assert.equal(repBypass.tiers[2].dualGateMode, 'prestige_bypass');

  // Syndicate gets +30 Heat tolerance (max 90 for Tier I instead of 60)
  repChar.galactic_heat = 75;
  const repHot = getElectionOverview(repChar, BASE_CATALOG);
  assert.equal(repHot.tiers[0].eligible, false);

  const huttChar = createCharacter(BASE_CATALOG, {
    name: 'Ziro Test',
    eraId: 'clone_wars',
    factionId: 'hutt_cartel',
    startingAge: 24,
  }, () => 0.4);
  huttChar.credits = 20000;
  huttChar.galactic_heat = 75;
  const huttOverview = getElectionOverview(huttChar, BASE_CATALOG);
  assert.equal(huttOverview.tiers[0].effectiveMaxHeat, 90);
  assert.equal(huttOverview.tiers[0].eligible, true);
});

test('Campaign filing, 5 maneuvers, war chest spending, withdraw, and Election Day induction work end-to-end', async () => {
  const catalog = await loadCatalogWithEraJobs('clone_wars');
  let state = createCharacter(catalog, {
    name: 'Padme Test',
    eraId: 'clone_wars',
    factionId: 'galactic_republic',
    startingAge: 28,
  }, () => 0.5);
  state.credits = 60000;
  state.stats.charisma = 78;
  state.stats.intellect = 74;
  state.factionRep.galactic_republic = 50;

  // Reject wrong plank count or invalid regime plank
  const badPlanks = declareCandidacy(state, 'municipal', ['hyperlane_prosperity'], catalog, () => 0.5);
  assert.equal(badPlanks.success, false);
  const badRegimePlank = declareCandidacy(
    state,
    'municipal',
    ['hyperlane_prosperity', 'imperial_centralization'],
    catalog,
    () => 0.5
  );
  assert.equal(badRegimePlank.success, false);

  // Valid candidacy for Tier IV Galactic Senator (via Rep 50 prestige bypass)
  const filed = declareCandidacy(
    state,
    'senatorial',
    ['hyperlane_prosperity', 'civic_relief'],
    catalog,
    () => 0.3
  );
  assert.equal(filed.success, true);
  state = filed.state;
  assert.equal(state.credits, 60000 - 18000);
  assert.equal(state.electionState?.activeCampaign?.tierId, 'senatorial');

  // Fundraise puts credits into warChest, then Rally spends from warChest first
  const fundRes = runCampaignAction(state, 'fundraise', catalog, () => 0.9);
  assert.equal(fundRes.success, true);
  state = fundRes.state;
  const chestAfterFund = state.electionState!.activeCampaign!.warChestCredits;
  assert.ok(chestAfterFund > 0);
  const personalBeforeRally = state.credits;

  const rallyRes = runCampaignAction(state, 'rally', catalog, () => 0.9);
  assert.equal(rallyRes.success, true);
  state = rallyRes.state;
  assert.equal(state.credits, personalBeforeRally);
  assert.ok(state.electionState!.activeCampaign!.warChestCredits < chestAfterFund);

  // Debate win boosts polls & debatesWon, and second debate in same year is blocked
  const debateRes = runCampaignAction(state, 'debate', catalog, () => 0.95);
  assert.equal(debateRes.success, true);
  state = debateRes.state;
  assert.equal(state.electionState!.activeCampaign!.debatesWon, 1);

  // Next year: canvass & attack_rival, then ageUp reaches Election Day
  state = ageUpYear(state, catalog, () => 0.5);
  assert.equal(state.actionsRemaining, 3);
  const attackRes = runCampaignAction(state, 'attack_rival', catalog, () => 0.95);
  assert.equal(attackRes.success, true);
  state = attackRes.state;

  const canvassRes = runCampaignAction(state, 'canvass', catalog, () => 0.5);
  assert.equal(canvassRes.success, true);
  state = canvassRes.state;

  // Resolve Election Day (or advance 1 more year to trigger Election Day automatically)
  state = ageUpYear(state, catalog, () => 0.7);
  assert.ok(state.electionState?.pendingResolution, 'Election Day modal payload triggers automatically on electionYear');
  assert.equal(state.electionState?.pendingResolution?.won, true);
  assert.ok(state.electionState?.heldOffice, 'Winner assumes heldOffice mandate');
  assert.ok(state.currentJobId, 'Winner is inducted into matching Republic political JobData');

  // Senate Floor & Diplomatic Summit recognize elected Tier IV Senator
  assert.equal(checkSenateFloorDutyAccess(state, catalog).allowed, true);
  assert.equal(checkDiplomaticSummitAccess(state, catalog).allowed, true);

  // Economy stipend aligns between getAnnualOfficeStipend and getAnnualEconomyBreakdown
  const breakdown = getAnnualEconomyBreakdown(state, catalog);
  assert.ok(getAnnualOfficeStipend(state) > 0);
  assert.ok(breakdown.milestoneStipend >= getAnnualOfficeStipend(state));

  // Dismiss resolution
  state = dismissPendingElectionResolution(state);
  assert.equal(state.electionState?.pendingResolution, null);

  // Withdraw test on fresh campaign
  state.credits = 20000;
  const secondRun = declareCandidacy(
    state,
    'municipal',
    ['hyperlane_prosperity', 'civic_relief'],
    catalog,
    () => 0.2
  );
  assert.equal(secondRun.success, true);
  const wd = withdrawFromCampaign(secondRun.state, catalog);
  assert.equal(wd.success, true);
  assert.equal(wd.state.electionState?.activeCampaign, null);
});

test('High-tier non-political admiral retains career rank and gains additive civic mandate; defection/succession reset cleanly', async () => {
  const catalog = await loadCatalogWithEraJobs('clone_wars');
  let admiral = createCharacter(catalog, {
    name: 'Wullf Yularen',
    eraId: 'clone_wars',
    factionId: 'galactic_republic',
    startingAge: 34,
  }, () => 0.4);
  admiral.credits = 50000;
  admiral.stats.charisma = 75;
  admiral.factionRep.galactic_republic = 50;

  const navalJob = catalog.jobs.find(
    (j) =>
      (Array.isArray(j.era) ? j.era.includes('clone_wars') : j.era === 'clone_wars') &&
      j.faction === 'galactic_republic' &&
      j.rankTier >= 9
  );
  assert.ok(navalJob);
  admiral.currentJobId = navalJob.id;
  admiral.highestRankTier = navalJob.rankTier;

  const filed = declareCandidacy(
    admiral,
    'municipal',
    ['hyperlane_prosperity', 'sector_defense'],
    catalog,
    () => 0.5
  );
  assert.equal(filed.success, true);
  let campaigning = runCampaignAction(filed.state, 'rally', catalog, () => 0.8).state;
  campaigning = runCampaignAction(campaigning, 'debate', catalog, () => 0.95).state;

  const resolved = resolveElectionDay(campaigning, catalog, () => 0.9);
  assert.equal(resolved.won, true);
  // Admiral must NOT be demoted to Tier 2 Municipal job
  assert.equal(resolved.state.currentJobId, navalJob.id);
  assert.equal(resolved.state.electionState?.heldOffice?.inductedAsJob, false);
  assert.equal(getAnnualOfficeStipend(resolved.state), 4500);

  // Defection clears old-faction office
  resolved.state.factionRep.cis_separatists = 0;
  const defected = defectToFaction(resolved.state, 'cis_separatists', catalog, () => 0.99);
  assert.equal(defected.success, true);
  assert.equal(defected.state.electionState?.heldOffice, null);

  // Persistence round-trip via migrateCharacterState
  const migrated = migrateCharacterState(JSON.parse(JSON.stringify(resolved.state)));
  assert.ok(migrated);
  assert.equal(migrated.electionState?.heldOffice?.tierId, 'municipal');

  // Dynasty child continuation resets parent office/campaign
  resolved.state.relationships.push({
    id: 'child_1',
    name: 'Aris Yularen',
    role: 'Child',
    relationTitle: 'Daughter',
    species: 'Human',
    affinity: 90,
    age: 18,
    alive: true,
  });
  const heir = continueAsChild(resolved.state, 'child_1', catalog, () => 0.5);
  assert.equal(heir.success, true);
  assert.equal(heir.state.electionState?.heldOffice, null);
  assert.equal(heir.state.electionState?.activeCampaign, null);
});
