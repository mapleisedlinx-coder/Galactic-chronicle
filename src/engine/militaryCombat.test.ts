import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { describe, it } from 'node:test';
import { BASE_CATALOG } from './catalog';
import {
  ageUpYear,
  applyMilitaryBattleOutcome,
  classifyMilitaryCareer,
  createCharacter,
  createMilitaryBattleSession,
  declineWartimeSurpriseEngagement,
  getAvailableMilitaryDeployments,
  getCombatCommandScale,
  hydrateCatalogForEra,
  migrateCharacterState,
  resolveBattleRound,
  retreatFromMilitaryBattle,
  rollWartimeSurpriseEngagement,
} from './engine';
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

async function makeMilitaryCharacter(options: {
  eraId?: string;
  factionId?: string;
  jobId: string;
}): Promise<{ state: CharacterState; catalog: GameCatalog }> {
  const eraId = options.eraId ?? 'clone_wars';
  const factionId = options.factionId ?? 'galactic_republic';
  const catalog = await loadFullEraCatalog(eraId);
  const job = catalog.jobs.find((j) => j.id === options.jobId);
  assert.ok(job, `Expected job ${options.jobId} in era ${eraId}`);

  const base = createCharacter(
    catalog,
    {
      name: 'Commander Test',
      speciesId: 'human',
      eraId,
      factionId: job.faction,
      startingAge: 28,
    },
    () => 0.42
  );

  const state: CharacterState = {
    ...base,
    factionId: job.faction,
    currentJobId: job.id,
    highestRankTier: job.rankTier,
    credits: 25_000,
    actionsRemaining: 4,
    stats: {
      health: 92,
      morale: 90,
      intellect: 82,
      combat: 84,
      charisma: 80,
    },
  };

  return { state, catalog };
}

describe('Military Combat System (Space Navy & Ground Army)', () => {
  it('accurately classifies Navy, Army, Combined-Arms, and excludes non-military careers across eras', async () => {
    const cw = await loadFullEraCatalog('clone_wars');
    const gcw = await loadFullEraCatalog('age_of_rebellion');

    assert.equal(
      classifyMilitaryCareer(cw.jobs.find((j) => j.id === 'cw_rep_naval_captain')),
      'navy'
    );
    assert.equal(
      classifyMilitaryCareer(cw.jobs.find((j) => j.id === 'cw_rep_fleet_admiral')),
      'navy'
    );
    assert.equal(
      classifyMilitaryCareer(gcw.jobs.find((j) => j.id === 'gcw_reb_xwing_pilot')),
      'navy'
    );
    assert.equal(
      classifyMilitaryCareer(cw.jobs.find((j) => j.id === 'cw_rep_clone_trooper')),
      'army'
    );
    assert.equal(
      classifyMilitaryCareer(cw.jobs.find((j) => j.id === 'cw_rep_arc_trooper')),
      'army'
    );
    assert.equal(
      classifyMilitaryCareer(gcw.jobs.find((j) => j.id === 'gcw_imp_stormtrooper')),
      'army'
    );
    assert.equal(
      classifyMilitaryCareer(cw.jobs.find((j) => j.id === 'cw_jedi_knight')),
      'combined'
    );
    assert.equal(
      classifyMilitaryCareer(cw.jobs.find((j) => j.id === 'cw_rep_senate_aide')),
      null
    );
    assert.equal(
      classifyMilitaryCareer(gcw.jobs.find((j) => j.id === 'gcw_civ_corellian_captain')),
      null
    );
  });

  it('scales command tier, order labels, and deployments from Frontline to High Command', async () => {
    assert.equal(getCombatCommandScale(1), 'frontline');
    assert.equal(getCombatCommandScale(7), 'officer');
    assert.equal(getCombatCommandScale(11), 'high_command');

    const trooper = await makeMilitaryCharacter({ jobId: 'cw_rep_clone_trooper' });
    const admiral = await makeMilitaryCharacter({ jobId: 'cw_rep_fleet_admiral' });

    const groundDeps = getAvailableMilitaryDeployments(trooper.state, trooper.catalog, 'ground');
    const spaceDeps = getAvailableMilitaryDeployments(admiral.state, admiral.catalog, 'space');

    assert.equal(groundDeps.length, 3);
    assert.equal(spaceDeps.length, 3);
    assert.ok(groundDeps.every((d) => d.theater === 'ground'));
    assert.ok(spaceDeps.every((d) => d.theater === 'space'));

    const groundSession = createMilitaryBattleSession(
      trooper.state,
      groundDeps[0],
      trooper.catalog,
      () => 0.1
    );
    const spaceSession = createMilitaryBattleSession(
      admiral.state,
      spaceDeps[0],
      admiral.catalog,
      () => 0.1
    );

    assert.equal(groundSession.scale, 'frontline');
    assert.equal(spaceSession.scale, 'high_command');
    assert.equal(groundSession.orders[0]?.title, 'Blaster Fire & Assault Push');
    assert.equal(spaceSession.orders[0]?.title, 'Concentrated Armada Broadside');
    assert.ok(spaceDeps[0].rewardCredits > groundDeps[0].rewardCredits);
  });

  it('grants counter advantage bonuses when matching Enemy Intent and resolves full Space Navy battle to victory with medal and siege shift', async () => {
    const { state, catalog } = await makeMilitaryCharacter({ jobId: 'cw_rep_naval_captain' });
    const siege: SectorSiegeRecord = {
      id: 'siege_christophsis',
      planetId: 'coruscant',
      planetName: 'Coruscant',
      attackerFactionId: 'cis_separatists',
      defenderFactionId: state.factionId,
      warfrontProgress: 65,
      intensity: 3,
      blockadeActive: true,
      startedYear: state.currentYear,
      yearsActive: 1,
    };
    const besiegedState: CharacterState = {
      ...state,
      activeSieges: [siege],
    };

    const deps = getAvailableMilitaryDeployments(besiegedState, catalog, 'space');
    let session = createMilitaryBattleSession(besiegedState, deps[0], catalog, () => 0.05);

    // Play counter orders until resolved
    let guard = 0;
    while (session.outcome === 'ongoing' && guard < 8) {
      const counterOrder =
        session.orders.find(
          (o) =>
            o.countersIntent === session.enemyIntent &&
            session.tacticalResource >= o.resourceCost
        ) ?? session.orders[0];
      session = resolveBattleRound(session, counterOrder.id, () => 0.5);
      guard += 1;
    }

    assert.equal(session.outcome, 'victory');
    assert.ok(session.log.some((entry) => entry.countered), 'Expected at least one tactical counter');

    const committed = applyMilitaryBattleOutcome(besiegedState, session, catalog, () => 0.5);
    assert.equal(committed.summary.outcome, 'victory');
    assert.ok(committed.summary.creditsDelta > 0);
    assert.ok(committed.summary.meritDelta > 0);
    assert.ok(committed.summary.newMedal?.id === 'medal_space_first_blood');
    assert.equal(committed.state.militaryCombat?.spaceWins, 1);
    assert.equal(committed.state.militaryCombat?.deploymentsUsedThisYear, 1);
    assert.equal(committed.state.actionsRemaining, besiegedState.actionsRemaining - 1);
    assert.ok(
      (committed.state.activeSieges?.[0]?.warfrontProgress ?? 65) < 65,
      'Space combat victory should push back defended planetary siege'
    );
    assert.ok(committed.state.chronicle[0]?.id.startsWith('chron_mil_space'));
  });

  it('handles Ground Army defeat with combat injury, safe Tactical Retreat without injury, annual reset, and legacy migration', async () => {
    const { state, catalog } = await makeMilitaryCharacter({ jobId: 'cw_rep_clone_trooper' });
    const deps = getAvailableMilitaryDeployments(state, catalog, 'ground');
    const baseSession = createMilitaryBattleSession(state, deps[0], catalog, () => 0.1);

    // Forced defeat session -> injury roll (rng = 0.05 < 0.35)
    const defeatSession = { ...baseSession, outcome: 'defeat' as const, playerIntegrity: 0 };
    const defeated = applyMilitaryBattleOutcome(state, defeatSession, catalog, () => 0.05);
    assert.equal(defeated.summary.outcome, 'defeat');
    assert.ok(defeated.summary.injurySustained, 'Defeat should roll a Ground combat injury');
    assert.equal(defeated.state.activeInjury?.name, defeated.summary.injurySustained?.name);
    assert.equal(defeated.state.militaryCombat?.battlesLost, 1);

    // Tactical retreat -> zero injury
    const retreatedSession = retreatFromMilitaryBattle(baseSession);
    assert.equal(retreatedSession.outcome, 'retreat');
    const retreated = applyMilitaryBattleOutcome(state, retreatedSession, catalog, () => 0.01);
    assert.equal(retreated.summary.outcome, 'retreat');
    assert.equal(retreated.summary.injurySustained, null);
    assert.equal(retreated.state.activeInjury ?? null, null);
    assert.equal(retreated.state.militaryCombat?.battlesRetreated, 1);

    // Annual ageUpYear resets deploymentsUsedThisYear while preserving medals/wins
    const aged = ageUpYear(retreated.state, catalog, () => 0.5);
    assert.equal(aged.militaryCombat?.deploymentsUsedThisYear, 0);
    assert.equal(aged.militaryCombat?.battlesRetreated, 1);

    // Legacy save migration initializes militaryCombat cleanly
    const legacy = { ...state } as Partial<CharacterState>;
    delete legacy.militaryCombat;
    const migrated = migrateCharacterState(legacy);
    assert.ok(migrated?.militaryCombat);
    assert.equal(migrated?.militaryCombat?.battlesWon, 0);
  });

  it('triggers Wartime Surprise Engagements with 3-year cooldown and handles Hold Reserve cleanly', async () => {
    const { state, catalog } = await makeMilitaryCharacter({ jobId: 'cw_rep_naval_captain' });
    const alert = rollWartimeSurpriseEngagement(state, catalog, () => 0.02);
    assert.ok(alert, 'Expected military career to trigger surprise engagement on low RNG roll');
    assert.equal(alert.deployment.theater, 'space');
    assert.equal(alert.deployment.isSurpriseEngagement, true);

    // Declining records lastSurpriseYear and enforces 3-year cooldown
    const declined = declineWartimeSurpriseEngagement(state, alert);
    assert.equal(declined.militaryCombat?.lastSurpriseYear, state.currentYear);
    assert.equal(
      rollWartimeSurpriseEngagement({ ...declined, currentYear: state.currentYear + 1 }, catalog, () => 0.01),
      null
    );
    assert.ok(
      rollWartimeSurpriseEngagement({ ...declined, currentYear: state.currentYear + 3 }, catalog, () => 0.01),
      'Cooldown should lift after 3 years'
    );
  });

  it('tracks critical hits, per-battle telemetry, and persistent career military statistics', async () => {
    const { state, catalog } = await makeMilitaryCharacter({ jobId: 'cw_rep_naval_captain' });
    const deps = getAvailableMilitaryDeployments(state, catalog, 'space');
    let session = createMilitaryBattleSession(state, deps[0], catalog, () => 0.02);

    assert.equal(session.stats.damageDealt, 0);
    assert.equal(session.stats.roundsFought, 0);

    // Force deterministic low rng (0.05) on a counter order so playerCritical fires cleanly
    const counterOrder =
      session.orders.find(
        (o) =>
          o.countersIntent === session.enemyIntent &&
          session.tacticalResource >= o.resourceCost
      ) ?? session.orders[0];
    session = resolveBattleRound(session, counterOrder.id, () => 0.05);

    assert.equal(session.log[0]?.countered, true);
    assert.equal(session.log[0]?.playerCritical, true);
    assert.ok(session.stats.damageDealt > 0);
    assert.ok(session.stats.damageTaken > 0);
    assert.equal(session.stats.countersLanded, 1);
    assert.equal(session.stats.criticalHitsLanded, 1);
    assert.equal(session.stats.highestSingleHit, session.log[0]?.damageDealt);
    assert.equal(session.stats.roundsFought, 1);

    // Resolve to completion and verify lifetime career stats persist onto CharacterState
    let guard = 0;
    while (session.outcome === 'ongoing' && guard < 8) {
      session = resolveBattleRound(session, session.orders[0].id, () => 0.4);
      guard += 1;
    }

    const committed = applyMilitaryBattleOutcome(state, session, catalog, () => 0.5);
    assert.equal(committed.summary.battleStats.damageDealt, session.stats.damageDealt);
    assert.equal(committed.state.militaryCombat?.totalDamageDealt, session.stats.damageDealt);
    assert.equal(committed.state.militaryCombat?.totalDamageTaken, session.stats.damageTaken);
    assert.equal(committed.state.militaryCombat?.totalCountersLanded, session.stats.countersLanded);
    assert.equal(committed.state.militaryCombat?.totalRoundsFought, session.stats.roundsFought);
    assert.equal(committed.state.militaryCombat?.criticalHitsLanded, session.stats.criticalHitsLanded);
    assert.equal(committed.state.militaryCombat?.highestSingleHit, session.stats.highestSingleHit);
  });
});

