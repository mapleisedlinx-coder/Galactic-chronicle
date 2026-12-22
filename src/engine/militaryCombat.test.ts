import { leads, serve, serviceBrief, staff } from './serviceRecord';
import {
  pickSupport, supportOptions,
  computeMilitaryDefeatRepairCost,
  computeMilitaryRetreatCost,
  ensureMilitaryCombatState,
} from './militaryCombat';
import {
  evaluateMultiDecadeCallbackEvent,
  getUnresolvedNpcMemories,
  syncNpcMemoryFromEventResolution,
} from './npcMemory';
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

  it('deducts bounded repair/retreat costs, rewards win-streak salvage, and forges multi-chapter recurring NPC arcs', async () => {
    const { state, catalog } = await makeMilitaryCharacter({ jobId: 'cw_rep_naval_captain' });
    const deps = getAvailableMilitaryDeployments(state, catalog, 'space');
    const standardDep = deps[0];
    const eliteDep = deps.find((d) => d.difficulty === 'elite') ?? deps[deps.length - 1];
    const baseSession = createMilitaryBattleSession(state, standardDep, catalog, () => 0.2);

    // 1. Defeat deducts bounded repair cost & forges a Stage-1 rivalry NPC memory (4-year min wait)
    const expectedRepair = computeMilitaryDefeatRepairCost(
      standardDep.difficulty,
      baseSession.rankTier ?? state.highestRankTier ?? 1
    );
    const defeatResult = applyMilitaryBattleOutcome(
      state,
      { ...baseSession, outcome: 'defeat', playerIntegrity: 0 },
      catalog,
      () => 0.4
    );
    assert.equal(defeatResult.summary.repairCost, expectedRepair);
    assert.equal(defeatResult.summary.creditsDelta, -expectedRepair);
    assert.equal(defeatResult.state.credits, state.credits - expectedRepair);
    assert.ok(defeatResult.summary.forgedNpcSummary, 'Defeat should forge a recurring battlefield rival');

    const rivalMemories = getUnresolvedNpcMemories(defeatResult.state);
    assert.equal(rivalMemories.length, 1);
    assert.equal(rivalMemories[0]?.kind, 'rivalry');
    assert.equal(rivalMemories[0]?.minWaitYears, 4);
    assert.equal(rivalMemories[0]?.arcStage, 1);

    // 2. Recurring battlefield rival resurfaces in 4 years (not locked behind 8-year wait)
    const aged3 = { ...defeatResult.state, age: defeatResult.state.age + 3, currentYear: defeatResult.state.currentYear + 3 };
    assert.equal(evaluateMultiDecadeCallbackEvent(aged3, catalog, () => 0.01), null);

    const aged4 = { ...defeatResult.state, age: defeatResult.state.age + 4, currentYear: defeatResult.state.currentYear + 4 };
    const ch1Event = evaluateMultiDecadeCallbackEvent(aged4, catalog, () => 0.01);
    assert.ok(ch1Event, 'Military rival with minWaitYears=4 should trigger after 4 years');

    // Failing Chapter I duel resolves Stage 1 and escalates to Chapter II rivalry
    const afterCh1Fail = syncNpcMemoryFromEventResolution(
      aged4,
      ch1Event,
      ch1Event.choices[0],
      false,
      catalog,
      () => 0.2
    );
    const ch2Memories = getUnresolvedNpcMemories(afterCh1Fail);
    assert.equal(ch2Memories.length, 1);
    assert.equal(ch2Memories[0]?.arcStage, 2);

    const aged8 = { ...afterCh1Fail, age: afterCh1Fail.age + 4, currentYear: afterCh1Fail.currentYear + 4 };
    const ch2Event = evaluateMultiDecadeCallbackEvent(aged8, catalog, () => 0.01);
    assert.ok(ch2Event?.title.startsWith('Chapter II'), `Expected Chapter II reckoning title, got ${ch2Event?.title}`);

    // 3. Tactical retreat incurs bounded extraction cost (clamped to current credits)
    const lowCreditState = { ...state, credits: 50 };
    const retreatRes = applyMilitaryBattleOutcome(
      lowCreditState,
      retreatFromMilitaryBattle(baseSession),
      catalog,
      () => 0.4
    );
    assert.equal(retreatRes.summary.creditsDelta, -50);
    assert.equal(retreatRes.state.credits, 0);
    assert.ok(computeMilitaryRetreatCost(baseSession.rankTier ?? 1) >= 120);

    // 4. Win streak >= 2 grants salvage credit bonus and streak >= 3 adds +1 merit, plus Elite win forges alliance
    const streakState: CharacterState = {
      ...state,
      militaryCombat: {
        ...ensureMilitaryCombatState(state.militaryCombat),
        currentStreak: 2,
      },
    };
    const eliteSession = createMilitaryBattleSession(streakState, eliteDep, catalog, () => 0.2);
    const streakWin = applyMilitaryBattleOutcome(
      streakState,
      { ...eliteSession, outcome: 'victory', enemyIntegrity: 0 },
      catalog,
      () => 0.3
    );
    assert.ok((streakWin.summary.streakBonusCredits ?? 0) > 0, 'Streak 3 win should award bonus salvage credits');
    assert.equal(streakWin.summary.meritDelta, eliteDep.rewardMerit + 1);
    assert.ok(
      getUnresolvedNpcMemories(streakWin.state).some((m) => m.kind === 'alliance' && m.arcStage === 1),
      'Elite victory should forge a wartime ally arc'
    );
  });
});

describe('Military service tours', () => {
  const captain = async () => {
    const { state, catalog } = await makeMilitaryCharacter({ jobId: 'cw_rep_naval_captain' });
    const job = catalog.jobs.find((j) => j.id === state.currentJobId)!;
    return { state, catalog, job };
  };
  it('handles all three service branches and excludes civilians and stale roles', async () => {
    const { state, catalog, job } = await captain();
    for (const [id, branch] of [
      ['cw_rep_naval_captain', 'navy'],
      ['cw_rep_clone_trooper', 'army'],
      ['cw_jedi_knight', 'combined'],
    ]) {
      const role = catalog.jobs.find((j) => j.id === id);
      const s = { ...state, currentJobId: id };
      assert.equal(serviceBrief(s, role)?.branch, branch);
      assert.equal(serve(s, role, 0).serviceRecord?.postings, 1);
    }
    const civ = catalog.jobs.find((j) => j.id === 'cw_rep_senate_aide')!;
    const s = { ...state, currentJobId: civ.id };
    assert.equal(serve(s, civ, 0), s);
    assert.equal(serve(s, job, 0), s);
  });
  it('guards the annual limit across saves and advancement, and skips locked decisions', async () => {
    const { state, catalog, job } = await captain();
    for (const s of [
      { ...state, actionsRemaining: 0 },
      { ...state, alive: false },
      { ...state, pendingEventId: 'hold' },
    ]) {
      assert.equal(serve(s, job, 1), s);
    }
    const initial = structuredClone(state);
    const after = serve(state, job, 1);
    assert.deepEqual(state, initial);
    assert.equal(after.actionsRemaining, state.actionsRemaining - 1);
    assert.equal(after.credits, state.credits + serviceBrief(state, job)!.choices[1].credits);
    const loaded = migrateCharacterState(JSON.parse(JSON.stringify(after)))!;
    assert.deepEqual(loaded.serviceRecord, after.serviceRecord);
    assert.equal(serve(loaded, job, 2), loaded);
    const aged = ageUpYear(loaded, catalog, () => 0.99);
    assert.equal(aged.serviceRecord?.postings, 1);
    assert.equal(serviceBrief(aged, job)?.used, false);
    const broken = migrateCharacterState({
      ...after,
      serviceRecord: { votes: [] },
    } as unknown as CharacterState)!;
    assert.equal(broken.serviceRecord, undefined);
    assert.equal(broken.credits, after.credits);
  });
  it('resolves all 27 first-tour voting patterns and a single ribbon per tour', async () => {
    const { state, job } = await captain();
    for (const a of leads)
      for (const b of leads)
        for (const c of leads) {
          let s = state;
          for (const v of [a, b, c]) {
            s = serve({ ...s, currentYear: s.currentYear + 1 }, job, v);
            assert.ok(s.chronicle[0].body.includes(staff[v].name));
          }
          const winner = a === b ? a : c;
          assert.equal(s.serviceRecord!.ribbons[winner], 1);
          assert.equal(
            s.serviceRecord!.ribbons.reduce((p, n) => p + n),
            1,
          );
          assert.deepEqual(s.serviceRecord!.votes, []);
          assert.ok(s.serviceRecord!.last.includes(staff[winner].ribbon));
        }
  });
  it('offers nine distinct assignment decisions with 27 unique replies and repeat tours', async () => {
    const { state, job } = await captain();
    let s = state;
    const replies = new Set(),
      titles = new Set();
    for (let i = 0; i < 9; i++) {
      const brief = serviceBrief(s, job)!;
      brief.replies.forEach((r) => replies.add(r));
      titles.add(brief.title);
      const done = serve(s, job, 0);
      assert.equal(done.serviceRecord?.postings, i + 1);
      s = { ...done, currentYear: done.currentYear + 1, actionsRemaining: 3 };
    }
    assert.equal(titles.size, 9);
    assert.equal(replies.size, 27);
    assert.equal(s.serviceRecord!.ribbons[0], 3);
    assert.equal(serviceBrief(s, job)!.title, serviceBrief(state, job)!.title);
    assert.equal(serviceBrief(s, job)!.choices[0].merit, 7);
  });
  it('includes deployment credit, caps merit and morale, and respects unlimited actions', async () => {
    const { state, job } = await captain();
    const deployed = {
      ...state,
      militaryCombat: {
        ...ensureMilitaryCombatState(state.militaryCombat),
        deploymentsUsedThisYear: 1,
      },
    };
    assert.equal(serviceBrief(deployed, job)!.choices[2].merit, 10);
    const s = {
      ...deployed,
      promotionMerit: 99,
      stats: { ...state.stats, morale: 100 },
      sandboxRules: { unlimitedActions: true },
    };
    const after = serve(s, job, 2);
    assert.equal(after.promotionMerit, 100);
    assert.equal(after.stats.morale, 100);
    assert.equal(after.actionsRemaining, s.actionsRemaining);
    assert.equal(serve(after, job, 0), after);
  });
});

it('carries named support across postings, bills one extraction, and rests a wounded officer',async()=>{
  const {state,catalog}=await makeMilitaryCharacter({jobId:'cw_rep_fleet_admiral'});
  const deployment=getAvailableMilitaryDeployments(state,catalog,'space')[0];
  const initial=createMilitaryBattleSession(state,deployment,catalog,()=>0.5);
  const paired=pickSupport(state,initial,'orin');
  assert.equal(paired.playerAttackBonus,initial.playerAttackBonus+6);
  const retreat=retreatFromMilitaryBattle(paired);
  const next=applyMilitaryBattleOutcome(state,retreat,catalog,()=>0.5).state;
  assert.equal(next.credits,state.credits-computeMilitaryRetreatCost(initial.rankTier!));
  assert.equal(supportOptions(next)[1].tours,1);
  assert.equal(applyMilitaryBattleOutcome(next,retreat,catalog).state,next);
  const loss=applyMilitaryBattleOutcome(next,{...paired,id:'second',outcome:'defeat'},catalog,()=>0.5).state;
  assert.equal(supportOptions(loss)[1].rest,1);
  assert.equal(pickSupport(loss,initial,'orin'),initial);
  const transferred={...loss,currentYear:loss.currentYear+1,currentJobId:null};
  assert.equal(supportOptions(transferred)[1].tours,2);
  assert.equal(supportOptions(transferred)[1].rest,0);
});

it('applies ship bay tier buffs, idempotent 3-phase approach/objective effects, and KIA replacement recruiting', async () => {
  const {
    applyMilitaryApproachToSession,
    applyMilitaryObjectiveToSession,
    computeMilitaryShipBayBuffs,
    ensureMilitarySquadmates,
    recruitReplacementSquadmate,
  } = await import('./militaryCombat');

  const { state, catalog } = await makeMilitaryCharacter({ jobId: 'cw_rep_naval_captain' });
  const upgradedState: CharacterState = {
    ...state,
    ownedStarshipIds: ['venator_cruiser'],
    shipInterior: {
      activeRoomId: 'holotable',
      lastRoomActionYear: {},
      trophies: [],
      dejarikWins: 2,
      hyperdriveTunedYear: null,
      roomTiers: {
        medbay: 3,
        cargo_hold: 2,
        holotable: 2,
      },
    },
  };

  const buffs = computeMilitaryShipBayBuffs(upgradedState);
  assert.equal(buffs.medbayTier, 3);
  assert.equal(buffs.medbayHealBonus, 22);
  assert.equal(buffs.armoryAttackBonus, 3);
  assert.equal(buffs.holoDefenseBonus, 4);
  assert.equal(buffs.holoStartingMomentum, 10);

  const dep = getAvailableMilitaryDeployments(upgradedState, catalog, 'space')[0];
  const baseSession = createMilitaryBattleSession(upgradedState, dep, catalog, () => 0.5);
  assert.equal(baseSession.momentum, 10);
  assert.ok(baseSession.playerMaxIntegrity >= 122);

  // Switching approaches repeatedly must never accumulate enemyPower rounding drift
  const oddSession = {
    ...baseSession,
    baseEnemyPower: 15,
    deployment: { ...baseSession.deployment, enemyPower: 15 },
  };
  const stealth = applyMilitaryApproachToSession(oddSession, 'stealth_spoof');
  const stealthAgain = applyMilitaryApproachToSession(stealth, 'stealth_spoof');
  assert.equal(stealthAgain, stealth);
  assert.equal(stealth.tacticalResource, oddSession.tacticalResource + 1);
  const recon = applyMilitaryApproachToSession(stealth, 'recon_lock');
  const spearhead = applyMilitaryApproachToSession(recon, 'spearhead_assault');
  assert.equal(spearhead.deployment.enemyPower, 15);
  assert.equal(spearhead.playerAttackBonus, oddSession.playerAttackBonus + 7);
  assert.equal(spearhead.momentum, oddSession.momentum + 15);
  assert.equal(spearhead.tacticalResource, oddSession.tacticalResource);

  // Phase 3 salvage objective grants +25% victory credits
  const wonBase: typeof baseSession = { ...spearhead, id: 'obj_win_base', outcome: 'victory' };
  const wonSalvage = applyMilitaryObjectiveToSession(
    { ...wonBase, id: 'obj_win_salvage' },
    'salvage_intel'
  );
  const baseResult = applyMilitaryBattleOutcome(upgradedState, wonBase, catalog, () => 0.5);
  const salvageResult = applyMilitaryBattleOutcome(upgradedState, wonSalvage, catalog, () => 0.5);
  assert.ok(salvageResult.summary.creditsDelta > baseResult.summary.creditsDelta);

  // KIA squadmate replacement clears KIA status and restores billet readiness with default morale
  const kiaState: CharacterState = {
    ...upgradedState,
    militaryCombat: {
      ...ensureMilitaryCombatState(upgradedState.militaryCombat),
      squadmates: ensureMilitarySquadmates(upgradedState).map((m) =>
        m.id === 'orin' ? { ...m, status: 'kia', kiaYear: upgradedState.currentYear } : m
      ),
    },
  };
  assert.equal(supportOptions(kiaState)[1].status, 'kia');
  const recruited = recruitReplacementSquadmate(kiaState, 'orin', () => 0.3);
  const replacedOrin = supportOptions(recruited)[1];
  const squadOrin = ensureMilitarySquadmates(recruited)[1];
  assert.equal(replacedOrin.status, 'ready');
  assert.equal(replacedOrin.morale, 70);
  assert.equal(squadOrin.morale, 70);
  assert.equal(replacedOrin.tours, 0);
  assert.equal(replacedOrin.trust, 35);
});

