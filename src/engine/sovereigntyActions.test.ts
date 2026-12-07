import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { describe, it } from 'node:test';
import { BASE_CATALOG } from './catalog';
import {
  ageUpYear,
  createCharacter,
  executeSovereigntyStatecraftAction,
  getSovereigntyStatecraftOptions,
  hydrateCatalogForEra,
  migrateCharacterState,
} from './engine';
import { ensureGalacticTimelineState } from './proceduralLoreEngine';
import type { CharacterState, GameCatalog, SectorSiegeRecord } from './types';

function createLocalFileFetcher() {
  return async (url: string): Promise<unknown> => {
    const rel = url.replace(/^(?:\.\/|\/)+/, '');
    const fullPath = path.resolve(process.cwd(), 'public', rel);
    const raw = await fs.readFile(fullPath, 'utf-8');
    return JSON.parse(raw);
  };
}

async function loadFullEraCatalog(eraId: string): Promise<GameCatalog> {
  return hydrateCatalogForEra(BASE_CATALOG, eraId, { fetcher: createLocalFileFetcher() });
}

async function makeCommanderState(options: {
  eraId?: string;
  factionId?: string;
  minTier?: number;
  credits?: number;
  unassigned?: boolean;
} = {}): Promise<{ state: CharacterState; catalog: GameCatalog }> {
  const eraId = options.eraId ?? 'clone_wars';
  const factionId = options.factionId ?? 'galactic_republic';
  const catalog = await loadFullEraCatalog(eraId);

  const base = createCharacter(
    catalog,
    {
      name: 'Sovereign Test Commander',
      speciesId: 'human',
      eraId,
      factionId,
      startingAge: 34,
    },
    () => 0.42
  );

  const desiredTier = options.minTier ?? 10;
  const factionJobs = catalog.jobs.filter((j) => j.faction === factionId);
  const pool = factionJobs.length > 0 ? factionJobs : catalog.jobs;
  const chosenJob =
    [...pool].sort((a, b) => Math.abs(a.rankTier - desiredTier) - Math.abs(b.rankTier - desiredTier))[0] ??
    catalog.jobs[0];

  assert.ok(chosenJob, 'Expected hydrated catalog to provide at least one career');

  const state: CharacterState = {
    ...base,
    factionId,
    currentJobId: options.unassigned ? null : chosenJob.id,
    highestRankTier: options.unassigned ? 0 : Math.max(desiredTier, chosenJob.rankTier),
    credits: options.credits ?? 500_000,
    actionsRemaining: 8,
    galactic_heat: 35,
    politicalCorruption: 25,
    stats: {
      ...base.stats,
      charisma: 85,
      intellect: 85,
      combat: 85,
      health: 90,
      morale: 90,
    },
  };

  return { state, catalog };
}

describe('Sovereignty Statecraft Actions', () => {
  it('returns 6 unique actions with posture-adaptive titles for civic, authoritarian, and underworld factions', async () => {
    const civic = await makeCommanderState({
      eraId: 'clone_wars',
      factionId: 'galactic_republic',
      minTier: 10,
    });
    const auth = await makeCommanderState({
      eraId: 'age_of_rebellion',
      factionId: 'galactic_empire',
      minTier: 10,
    });
    const under = await makeCommanderState({
      eraId: 'age_of_rebellion',
      factionId: 'hutt_cartel',
      minTier: 10,
    });

    const civicOpts = getSovereigntyStatecraftOptions(civic.state, civic.catalog);
    const authOpts = getSovereigntyStatecraftOptions(auth.state, auth.catalog);
    const underOpts = getSovereigntyStatecraftOptions(under.state, under.catalog);

    assert.equal(civicOpts.length, 10);
    assert.equal(new Set(civicOpts.map((o) => o.id)).size, 10);

    const civicAssembly = civicOpts.find((o) => o.id === 'convene_sector_assembly');
    const authAssembly = authOpts.find((o) => o.id === 'convene_sector_assembly');
    const underAssembly = underOpts.find((o) => o.id === 'convene_sector_assembly');

    assert.equal(civicAssembly?.title, 'Convene Sector Assembly');
    assert.equal(authAssembly?.title, 'Summon Regional War Council');
    assert.equal(underAssembly?.title, 'Call Shadow Syndicate Conclave');

    assert.ok(civicOpts.every((o) => Number.isFinite(o.successChance) && o.successChance >= 20 && o.successChance <= 96));
    assert.equal(civicOpts.filter((o) => o.unlocked).length, 6);
    assert.equal(civicOpts.filter((o) => !o.unlocked).length, 4);

    // At Tier 20, all 10 Echelon I-VII statecraft prerogatives unlock
    const t20 = await makeCommanderState({
      eraId: 'clone_wars',
      factionId: 'galactic_republic',
      minTier: 20,
    });
    const t20Opts = getSovereigntyStatecraftOptions(t20.state, t20.catalog);
    assert.equal(t20Opts.length, 10);
    assert.ok(t20Opts.every((o) => o.unlocked), 'All 10 statecraft actions unlock at Tier 20');
  });

  it('locks actions cleanly when unassigned or below required authority tier', async () => {
    const unassigned = await makeCommanderState({ unassigned: true });
    const unassignedOpts = getSovereigntyStatecraftOptions(unassigned.state, unassigned.catalog);
    assert.ok(unassignedOpts.every((o) => !o.unlocked));
    assert.ok(unassignedOpts.every((o) => o.lockReason?.includes('Commission')));

    const tierOne = await makeCommanderState({ minTier: 1 });
    const tierOneOpts = getSovereigntyStatecraftOptions(tierOne.state, tierOne.catalog);
    const assembly = tierOneOpts.find((o) => o.id === 'convene_sector_assembly');
    const amnesty = tierOneOpts.find((o) => o.id === 'proclaim_constitutional_amnesty');

    assert.equal(assembly?.unlocked, true);
    assert.equal(amnesty?.unlocked, false);
    assert.ok(amnesty?.lockReason?.includes('Tier 10+'));
  });

  it('executes Convene Sector Assembly, updates stability/heat/rep/chronicle, and blocks same-year repeat', async () => {
    const { state, catalog } = await makeCommanderState({ minTier: 3, credits: 50_000 });
    const startStability = ensureGalacticTimelineState(state, catalog).galacticStability;
    const startRep = state.factionRep[state.factionId] ?? 0;
    const startHeat = state.galactic_heat ?? 0;

    const res = executeSovereigntyStatecraftAction(
      state,
      'convene_sector_assembly',
      catalog,
      () => 0.05 // guaranteed success
    );

    assert.equal(res.success, true, res.message);
    assert.equal(res.outcome, 'success');
    assert.equal(res.state.actionsRemaining, state.actionsRemaining - 1);
    assert.ok(res.state.credits < state.credits);
    assert.ok((res.state.galacticState?.galacticStability ?? 0) > startStability);
    assert.ok((res.state.factionRep[state.factionId] ?? 0) > startRep);
    assert.ok((res.state.galactic_heat ?? 100) < startHeat);
    assert.ok(res.state.sovereigntyActionsUsedThisYear?.includes('convene_sector_assembly'));
    assert.ok(res.state.chronicle[0]?.id.startsWith('chron_sov_convene_sector_assembly'));

    // Same-year repeat must be blocked
    const repeat = executeSovereigntyStatecraftAction(
      res.state,
      'convene_sector_assembly',
      catalog,
      () => 0.05
    );
    assert.equal(repeat.success, false);
    assert.equal(repeat.outcome, 'blocked');
    assert.ok(repeat.message.includes('already been enacted this year'));
  });

  it('enforces multi-year cooldown across ageUpYear while resetting per-year lockouts', async () => {
    const { state, catalog } = await makeCommanderState({ minTier: 10, credits: 50_000 });

    // Enact a 1-year action and a 2-year cooldown action in the same year
    const r1 = executeSovereigntyStatecraftAction(
      state,
      'convene_sector_assembly',
      catalog,
      () => 0.05
    );
    assert.equal(r1.success, true);

    const r2 = executeSovereigntyStatecraftAction(
      r1.state,
      'sovereign_war_bond_levy',
      catalog,
      () => 0.05
    );
    assert.equal(r2.success, true);
    assert.equal(r2.outcome, 'success');
    assert.ok(r2.state.credits > r1.state.credits, 'War bond levy should pay out credits');

    // Advance 1 year
    const aged = ageUpYear(r2.state, catalog, () => 0.5);
    assert.deepEqual(aged.sovereigntyActionsUsedThisYear, []);

    const nextYearOpts = getSovereigntyStatecraftOptions(aged, catalog);
    const assemblyOpt = nextYearOpts.find((o) => o.id === 'convene_sector_assembly');
    const levyOpt = nextYearOpts.find((o) => o.id === 'sovereign_war_bond_levy');

    assert.equal(assemblyOpt?.usedThisYear, false);
    assert.equal(assemblyOpt?.cooldownRemainingYears, 0);
    assert.equal(levyOpt?.cooldownRemainingYears, 1);

    const blockedLevy = executeSovereigntyStatecraftAction(
      { ...aged, actionsRemaining: 5 },
      'sovereign_war_bond_levy',
      catalog,
      () => 0.05
    );
    assert.equal(blockedLevy.success, false);
    assert.ok(blockedLevy.message.includes('cooldown'));
  });

  it('pushes back active enemy sieges via Orbital Defense Grid', async () => {
    const { state, catalog } = await makeCommanderState({ minTier: 5, credits: 100_000 });
    const siege: SectorSiegeRecord = {
      id: 'siege_test_1',
      planetId: 'coruscant',
      planetName: 'Coruscant',
      attackerFactionId: 'separatist_alliance',
      defenderFactionId: state.factionId,
      startedYear: state.currentYear,
      warfrontProgress: 68,
      intensity: 3,
      blockadeActive: true,
      yearsActive: 1,
    };

    const withSiege: CharacterState = {
      ...state,
      activeSieges: [siege],
    };

    const res = executeSovereigntyStatecraftAction(
      withSiege,
      'commission_orbital_defense',
      catalog,
      () => 0.05
    );

    assert.equal(res.success, true);
    assert.equal(res.outcome, 'success');
    assert.equal(res.state.activeSieges?.[0]?.warfrontProgress, 50);
    assert.ok(res.message.includes('pushed back 1 active enemy siege'));
  });

  it('saps top rival hegemony via Sovereign Plenipotentiary Envoy', async () => {
    const { state, catalog } = await makeCommanderState({ minTier: 7, credits: 100_000 });
    const gState = ensureGalacticTimelineState(state, catalog);
    const seeded: CharacterState = {
      ...state,
      galacticState: {
        ...gState,
        factionPowerBalance: {
          [state.factionId]: 48,
          separatist_alliance: 62,
          hutt_cartel: 30,
        },
      },
    };

    const res = executeSovereigntyStatecraftAction(
      seeded,
      'dispatch_sovereign_envoy',
      catalog,
      () => 0.05
    );

    assert.equal(res.success, true);
    assert.equal(res.outcome, 'success');
    assert.equal(res.state.galacticState?.factionPowerBalance?.separatist_alliance, 58);
    assert.ok((res.state.galacticState?.factionPowerBalance?.[state.factionId] ?? 0) > 48);
  });

  it('trims Doctrine Chamber cooldown via Supreme Constitutional Amnesty', async () => {
    const { state, catalog } = await makeCommanderState({ minTier: 10, credits: 100_000 });
    const gState = ensureGalacticTimelineState(state, catalog);
    const seeded: CharacterState = {
      ...state,
      galacticState: {
        ...gState,
        decreeCooldownUntilYear: state.currentYear + 3,
      },
    };

    const res = executeSovereigntyStatecraftAction(
      seeded,
      'proclaim_constitutional_amnesty',
      catalog,
      () => 0.05
    );

    assert.equal(res.success, true);
    assert.equal(res.outcome, 'success');
    assert.equal(res.state.galacticState?.decreeCooldownUntilYear, state.currentYear + 2);
    assert.ok(res.message.includes('Trimmed Doctrine Chamber cooldown by 1 yr'));
  });

  it('handles failure rolls cleanly and migrates legacy saves safely', async () => {
    const { state, catalog } = await makeCommanderState({ minTier: 5, credits: 100_000 });
    const opt = getSovereigntyStatecraftOptions(state, catalog).find(
      (o) => o.id === 'charter_hyperlane_compact'
    );
    assert.ok(opt);

    const failed = executeSovereigntyStatecraftAction(
      state,
      'charter_hyperlane_compact',
      catalog,
      () => 0.99 // guaranteed failure
    );

    assert.equal(failed.success, true);
    assert.equal(failed.outcome, 'fail');
    assert.equal(failed.state.credits, state.credits - opt.costCredits);
    assert.equal(failed.state.chronicle[0]?.type, 'warning');

    const legacy = { ...state } as Partial<CharacterState>;
    delete legacy.sovereigntyActionsUsedThisYear;
    delete legacy.sovereigntyActionCooldowns;

    const migrated = migrateCharacterState(legacy);
    assert.ok(migrated);
    assert.deepEqual(migrated.sovereigntyActionsUsedThisYear, []);
    assert.deepEqual(migrated.sovereigntyActionCooldowns, {});
  });
});
