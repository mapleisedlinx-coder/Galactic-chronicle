import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { BASE_CATALOG } from './catalog';
import { calculateYearlyApCapacity } from './actionPoints';
import {
  SUPREMACY_THRESHOLD_TIER,
  SUPREMACY_TIER,
  ageUpYear,
  applySupremacyAscensionAck,
  buildSupremacyRoleCard,
  continueAsChild,
  createCharacter,
  evaluateSupremacyGalaxyReaction,
  getPendingSupremacyAscensionTier,
  getSupremacyThronePerks,
  getTierAuthorityProfile,
  getTierImpactPercentage,
  hydrateCatalogForEra,
} from './engine';
import type { CharacterState, GameCatalog, JobData } from './types';

function createLocalFileFetcher() {
  return async (url: string): Promise<unknown> => {
    const cleanRel = url.replace(/^(?:\.\/|\/)+/, '');
    const filePath = path.resolve(process.cwd(), 'public', cleanRel);
    const data = await readFile(filePath, 'utf-8');
    return JSON.parse(data);
  };
}

async function getHydratedCatalog(eraId = 'clone_wars'): Promise<GameCatalog> {
  return hydrateCatalogForEra(BASE_CATALOG, eraId, {
    fetcher: createLocalFileFetcher(),
  });
}

function makeMockJob(id: string, title: string, faction: string, rankTier: number): JobData {
  return {
    id,
    title,
    era: ['clone_wars'],
    faction,
    rankTier,
    rankLabel: `Tier ${rankTier}`,
    salary: 25000 + rankTier * 5000,
    requirements: {
      minAge: 18,
      minStats: {},
      reputation: 0,
      force: { requiredSensitive: false, minForceLevel: 0 },
    },
    promotionPath: { nextJobId: null, branchJobIds: [], yearsRequired: 3 },
    riskLevel: { level: 'low', annualInjuryChance: 0, annualFatalityChance: 0, notes: 'Test office' },
    annualStatGrowth: {},
    description: `${title} test office.`,
  };
}

function makeStateAtTier(catalog: GameCatalog, tier: number, faction = 'galactic_republic', title = 'Test Office'): {
  state: CharacterState;
  catalog: GameCatalog;
} {
  const job = makeMockJob(`job_sup_test_t${tier}_${faction}`, title, faction, tier);
  const nextCatalog: GameCatalog = { ...catalog, jobs: [...catalog.jobs, job] };
  const base = createCharacter(
    nextCatalog,
    {
      name: 'Aurelia Vance',
      eraId: 'clone_wars',
      speciesId: 'human',
      factionId: faction,
      startingAge: 34,
    },
    () => 0.42
  );
  return {
    catalog: nextCatalog,
    state: {
      ...base,
      currentJobId: tier > 0 ? job.id : null,
      highestRankTier: Math.max(1, tier),
      credits: 20000,
      peakCredits: 20000,
      stats: { ...base.stats, health: 92, morale: 85, intellect: 80, combat: 78, charisma: 82 },
    },
  };
}

test('Tier 14 Threshold and Tier 15 True Supremacy impact curve & role stages', async () => {
  const baseCatalog = await getHydratedCatalog();
  assert.equal(SUPREMACY_THRESHOLD_TIER, 14);
  assert.equal(SUPREMACY_TIER, 15);

  assert.equal(getTierImpactPercentage(0), 0);
  assert.equal(getTierImpactPercentage(5), 0);
  assert.equal(getTierImpactPercentage(12), 0);
  assert.equal(getTierImpactPercentage(13), 0);
  assert.equal(getTierImpactPercentage(14), 25);
  assert.equal(getTierImpactPercentage(15), 45);
  assert.equal(getTierImpactPercentage(16), 60);
  assert.equal(getTierImpactPercentage(18), 84);
  assert.equal(getTierImpactPercentage(20), 100);

  const t13 = makeStateAtTier(baseCatalog, 13, 'galactic_republic', 'High Conclave Lead');
  assert.equal(getTierAuthorityProfile(t13.state, t13.catalog).isTrackApex, false);
  assert.equal(buildSupremacyRoleCard(t13.state, t13.catalog).stage, 'climbing');

  const t14 = makeStateAtTier(baseCatalog, 14, 'galactic_republic', 'Supreme Designate');
  const card14 = buildSupremacyRoleCard(t14.state, t14.catalog);
  assert.equal(card14.stage, 'threshold');
  assert.equal(card14.impactPct, 25);
  assert.equal(getSupremacyThronePerks(t14.state, t14.catalog).isThreshold, true);
  assert.equal(getSupremacyThronePerks(t14.state, t14.catalog).isActive, false);

  const t15 = makeStateAtTier(baseCatalog, 15, 'galactic_republic', 'Supreme Chancellor');
  const card15 = buildSupremacyRoleCard(t15.state, t15.catalog);
  assert.equal(card15.stage, 'supreme');
  assert.equal(card15.impactPct, 45);
  assert.equal(getTierAuthorityProfile(t15.state, t15.catalog).isTrackApex, true);
  assert.ok(card15.powers.length >= 2 && card15.perks.length >= 2 && card15.limits.length >= 2);

  const t20 = makeStateAtTier(baseCatalog, 20, 'galactic_republic', 'Eternal Sovereign');
  const card20 = buildSupremacyRoleCard(t20.state, t20.catalog);
  assert.equal(card20.stage, 'apex');
  assert.equal(card20.impactPct, 100);
});

test('track-specific Throne Perks give distinct stipends, AP bonuses, and titles', async () => {
  const baseCatalog = await getHydratedCatalog();
  const senate = makeStateAtTier(baseCatalog, 15, 'galactic_republic', 'Supreme Chancellor');
  const military = makeStateAtTier(baseCatalog, 15, 'galactic_republic', 'Grand Marshal');
  const jedi = makeStateAtTier(baseCatalog, 15, 'jedi_order', 'Grand Master');
  const syndicate = makeStateAtTier(baseCatalog, 15, 'hutt_cartel', 'Grand Underlord');

  const pSenate = getSupremacyThronePerks(senate.state, senate.catalog);
  const pMil = getSupremacyThronePerks(military.state, military.catalog);
  const pJedi = getSupremacyThronePerks(jedi.state, jedi.catalog);
  const pSyn = getSupremacyThronePerks(syndicate.state, syndicate.catalog);

  assert.equal(pSenate.stipendName, 'Chancellery Treasury Grant');
  assert.equal(pMil.stipendName, 'Admiralty War Levy');
  assert.equal(pJedi.stipendName, 'Sanctum Endowment');
  assert.equal(pSyn.stipendName, 'Kajidic Tribute Cut');
  assert.ok(pSyn.annualStipendCredits > pSenate.annualStipendCredits);
  assert.equal(pSenate.bonusAp, 1);

  assert.equal(calculateYearlyApCapacity({ age: 34, highestRankTier: 14, currentJobId: null }, baseCatalog), 7);
  assert.equal(calculateYearlyApCapacity({ age: 34, highestRankTier: 15, currentJobId: null }, baseCatalog), 8);
  assert.equal(calculateYearlyApCapacity({ age: 34, highestRankTier: 18, currentJobId: null }, baseCatalog), 9);
});

test('Ascension modal fires once per milestone (15, 16, 18, 20) and records Galaxy Reaction + Heir Title', async () => {
  const baseCatalog = await getHydratedCatalog();
  const t15 = makeStateAtTier(baseCatalog, 15, 'galactic_republic', 'Supreme Chancellor');
  const stateWithChild: CharacterState = {
    ...t15.state,
    relationships: [
      { id: 'child_1', name: 'Kael Vance', role: 'Child', species: 'Human', affinity: 85, age: 18, isChild: true },
    ],
  };

  assert.equal(getPendingSupremacyAscensionTier(stateWithChild, t15.catalog), 15);
  const ack15 = applySupremacyAscensionAck(stateWithChild, t15.catalog, () => 0.8);
  assert.equal(ack15.milestoneTier, 15);
  assert.equal(ack15.state.acknowledgedSupremacyTier, 15);
  assert.ok(ack15.reaction && ack15.reaction.rivalFactionId.length > 0);
  assert.ok(ack15.state.lastGalaxyReaction);
  assert.equal(getPendingSupremacyAscensionTier(ack15.state, t15.catalog), null);
  assert.match(ack15.state.relationships[0].loreBio ?? '', /Heir to the Chancellery/);

  // Annual tick updates Galaxy Reaction live and grants Throne stipend
  const reactionCheck = evaluateSupremacyGalaxyReaction(ack15.state, t15.catalog, 'annual', ack15.state.currentYear + 1, () => 0.8);
  assert.ok(reactionCheck && reactionCheck.year === ack15.state.currentYear + 1);
  const aged = ageUpYear(ack15.state, t15.catalog, () => 0.85);
  assert.ok(aged.lastGalaxyReaction);
  assert.equal(aged.maxActionsPerYear, 8);
  assert.ok(aged.credits > ack15.state.credits);

  // Continuing as child inherits prestige title and boosted starting tier (5 at T15)
  const heir = continueAsChild({ ...ack15.state, alive: false }, 'child_1', t15.catalog, () => 0.5);
  assert.equal(heir.success, true);
  assert.equal(heir.state.inheritedSupremacyTitle, 'Heir to the Chancellery');
  assert.ok((heir.state.highestRankTier ?? 1) >= 5);
});
