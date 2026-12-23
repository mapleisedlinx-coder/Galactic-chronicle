import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { BASE_CATALOG } from './catalog';
import {
  acquireTaskForceShip,
  checkFleetTacticalLaunchEligibility,
  commissionFleetCommand,
  commitFleetTacticalBattleOutcome,
  createCharacter,
  hydrateCatalogForEra,
  recruitFleetOfficer,
  recruitSquadronWingman,
  resolveBattlePrizeDecision,
  seedFleetTacticalSimulation,
  startTacticalNavalBattle,
} from './engine';
import { getEraCombatLore } from './eraLoreProfile';
import {
  activateGravityWellOverload,
  callRtsReinforcement,
  createSpaceRtsState,
  equalizeCapitalShields,
  getFlagshipUnit,
  initiateHyperspaceRetreat,
  resolveImpactQuadrantFromIncomingVector,
  scrambleInterceptorWing,
  setCapitalShieldFocus,
  setSpaceRtsPaused,
  setWingStance,
  stepSpaceRtsTick,
} from './spaceRtsEngine';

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

test('Capital Ship 4-Arc Directional Shields: quadrant isolation, focused recharge, and equalize', () => {
  const lore = getEraCombatLore('age_of_rebellion', 'rebel_alliance');
  let state = createSpaceRtsState(lore, {
    difficulty: 'standard',
    rankTier: 12,
    startPaused: false,
    autoPauseOnAlerts: false,
  });

  const flagship = getFlagshipUnit(state.units, 'allied')!;
  assert.ok(flagship.shieldArcs, 'Allied capital flagship should initialize 4-arc shield state');
  const maxPerArc = flagship.shieldArcs.maxPerArc;
  assert.equal(flagship.shieldArcs.fore, maxPerArc);
  assert.equal(flagship.shieldArcs.port, maxPerArc);
  assert.equal(flagship.shieldArcs.starboard, maxPerArc);
  assert.equal(flagship.shieldArcs.aft, maxPerArc);

  // Verify incoming vector quadrant resolution (ship facing angle = 0 / +X)
  assert.equal(resolveImpactQuadrantFromIncomingVector(0, -100, 0), 'fore');
  assert.equal(resolveImpactQuadrantFromIncomingVector(0, 100, 0), 'aft');
  assert.equal(resolveImpactQuadrantFromIncomingVector(0, 0, 100), 'port');
  assert.equal(resolveImpactQuadrantFromIncomingVector(0, 0, -100), 'starboard');

  // Inject an incoming enemy bolt hitting Fore arc directly
  state = {
    ...state,
    projectiles: [
      {
        id: 'test_fore_hit',
        side: 'enemy',
        kind: 'turbolaser',
        x: flagship.x + 4,
        y: flagship.y,
        tx: flagship.x,
        ty: flagship.y,
        vx: -200,
        vy: 0,
        color: '#F87171',
        damage: 20,
        bypassesShield: false,
        targetUnitId: flagship.id,
        targetHardpointId: null,
        life: 0.01,
        maxLife: 0.1,
      },
    ],
  };

  state = stepSpaceRtsTick(state, 0.03, lore);
  const afterHit = getFlagshipUnit(state.units, 'allied')!;
  assert.ok(afterHit.shieldArcs!.fore < maxPerArc, 'Fore arc absorbed damage');
  assert.equal(afterHit.shieldArcs!.port, maxPerArc, 'Port arc untouched by Fore hit');
  assert.equal(afterHit.shieldArcs!.starboard, maxPerArc, 'Starboard arc untouched by Fore hit');
  assert.equal(afterHit.shieldArcs!.aft, maxPerArc, 'Aft arc untouched by Fore hit');

  // Focus Fore arc and verify it regenerates faster than non-focused arcs
  const foreBeforeRegen = afterHit.shieldArcs!.fore;
  state = {
    ...state,
    units: state.units.map((u) =>
      u.id === afterHit.id && u.shieldArcs
        ? {
            ...u,
            shieldArcs: {
              ...u.shieldArcs,
              fore: Math.max(2, foreBeforeRegen - 15),
              aft: Math.max(2, u.shieldArcs.aft - 15),
            },
          }
        : u
    ),
  };
  state = setCapitalShieldFocus(state, 'fore');
  const forePre = getFlagshipUnit(state.units, 'allied')!.shieldArcs!.fore;
  const aftPre = getFlagshipUnit(state.units, 'allied')!.shieldArcs!.aft;

  state = stepSpaceRtsTick(state, 0.08, lore);
  const afterRegen = getFlagshipUnit(state.units, 'allied')!;
  const foreGain = afterRegen.shieldArcs!.fore - forePre;
  const aftGain = afterRegen.shieldArcs!.aft - aftPre;
  assert.ok(foreGain > aftGain * 2, `Focused Fore arc gain (${foreGain}) should exceed Aft (${aftGain})`);

  // Equalize rebalances all 4 arcs evenly
  state = equalizeCapitalShields(state);
  const afterEq = getFlagshipUnit(state.units, 'allied')!.shieldArcs!;
  assert.equal(afterEq.focusedArc, null);
  assert.ok(Math.abs(afterEq.fore - afterEq.port) < 0.01);
  assert.ok(Math.abs(afterEq.fore - afterEq.aft) < 0.01);
});

test('Interceptor Wing Command: scramble reserves, cooldown, stances, and escort torpedo interception', () => {
  const lore = getEraCombatLore('clone_wars', 'galactic_republic');
  let state = createSpaceRtsState(lore, {
    difficulty: 'standard',
    rankTier: 12,
    wingReserves: 4,
    wingMaxReserves: 4,
    startPaused: false,
    autoPauseOnAlerts: false,
  });

  assert.equal(state.wingCommand?.hangarReserves, 4);

  const firstScramble = scrambleInterceptorWing(state, lore);
  assert.equal(firstScramble.launched, true);
  state = firstScramble.state;
  assert.equal(state.wingCommand?.hangarReserves, 2);
  assert.equal(state.wingCommand?.interceptorsLaunched, 2);
  assert.ok((state.wingCommand?.scrambleCooldown ?? 0) > 0);

  // Blocked while cooldown active
  const blocked = scrambleInterceptorWing(state, lore);
  assert.equal(blocked.launched, false);

  // Switch to Escort stance & place enemy torpedo near an allied wing interceptor
  state = setWingStance(state, 'escort');
  assert.equal(state.wingCommand?.wingStance, 'escort');

  const interceptor = state.units.find((u) => u.side === 'allied' && u.isWingInterceptor && u.alive)!;
  const flagship = getFlagshipUnit(state.units, 'allied')!;
  state = {
    ...state,
    projectiles: [
      {
        id: 'enemy_torp_1',
        side: 'enemy',
        kind: 'torpedo',
        x: interceptor.x + 8,
        y: interceptor.y,
        tx: flagship.x,
        ty: flagship.y,
        vx: -180,
        vy: 0,
        color: '#FB923C',
        damage: 25,
        bypassesShield: true,
        targetUnitId: flagship.id,
        targetHardpointId: null,
        life: 0.4,
        maxLife: 0.4,
      },
    ],
  };

  state = stepSpaceRtsTick(state, 0.05, lore);
  assert.equal(state.wingCommand?.torpedoesIntercepted, 1, 'Escort interceptor should shoot down incoming torpedo');
  assert.equal(
    state.projectiles.some((p) => p.id === 'enemy_torp_1'),
    false,
    'Intercepted torpedo projectile should be removed'
  );

  // Flank stance updates cleanly
  state = setWingStance(state, 'flank');
  assert.equal(state.wingCommand?.wingStance, 'flank');
});

test('Hyperdrive Blockade & Gravity Well: locks hyperspace until Interdictor neutralized + overload slow', async () => {
  const catalog = await hydrateCatalogForEra(BASE_CATALOG, 'age_of_rebellion', {
    fetcher: createLocalFileFetcher(),
  });
  let charState = createCharacter(
    catalog,
    {
      name: 'Admiral Raddus',
      eraId: 'age_of_rebellion',
      speciesId: 'human',
      factionId: 'rebel_alliance',
      startingAge: 34,
      homeworld: 'Mon Cala',
    },
    fixedRng(0.35)
  );
  charState = {
    ...charState,
    credits: 400000,
    factionRep: { ...charState.factionRep, rebel_alliance: 80 },
  };
  charState = commissionFleetCommand(charState, 'mc80_mon_cal_cruiser', 'Profundity', 'purchased').state;
  charState = acquireTaskForceShip(charState, 'nebulon_b_frigate', 'purchased', 'Redemption').state;

  const seeded = seedFleetTacticalSimulation(charState, 'planetary_blockade_assault', catalog, fixedRng(0.25))!;
  assert.ok(seeded, 'Seed result should build cleanly');

  let rts = setSpaceRtsPaused(seeded.rtsState, false);
  rts = stepSpaceRtsTick(rts, 0.02, seeded.lore);

  assert.equal(rts.blockade?.mode, 'break_blockade');
  assert.equal(rts.blockade?.gravityWellActive, true);
  assert.equal(rts.blockade?.hyperspaceLocked, true);
  assert.ok(
    rts.enemyHardpoints.some((h) => h.id === 'gravity_well' && !h.destroyed),
    'Break-blockade mission must expose gravity_well hardpoint'
  );

  // Hyperspace reinforcements & withdrawal are locked while inside active gravity well
  const blockedReinforce = callRtsReinforcement(rts, 'fighter', seeded.lore);
  assert.equal(blockedReinforce.deployed, false);
  assert.match(blockedReinforce.message, /Gravity Well/i);

  const blockedRetreat = initiateHyperspaceRetreat(rts);
  assert.equal(blockedRetreat.retreated, false);
  assert.match(blockedRetreat.message, /Gravity Well/i);

  // Gravity Well Overload freezes enemy reinforcement countdown and activates timer
  const enemyTimerBefore = rts.enemyReinforceTimer;
  const overloadRes = activateGravityWellOverload(rts);
  assert.equal(overloadRes.activated, true);
  rts = overloadRes.state;
  assert.ok((rts.blockade?.alliedOverloadTimer ?? 0) > 9);
  rts = stepSpaceRtsTick(rts, 0.08, seeded.lore);
  assert.equal(
    rts.enemyReinforceTimer,
    enemyTimerBefore,
    'Enemy reinforcement countdown must freeze during Gravity Well Overload'
  );

  // Destroying the Interdictor collapses gravity_well & unlocks hyperspace retreat/reinforcements
  const interdictor = rts.units.find((u) => u.side === 'enemy' && u.isInterdictor)!;
  assert.ok(interdictor);
  rts = {
    ...rts,
    units: rts.units.map((u) => (u.id === interdictor.id ? { ...u, hp: 0, alive: false } : u)),
    enemyHardpoints: rts.enemyHardpoints.map((h) =>
      h.id === 'gravity_well' ? { ...h, hp: 0, destroyed: true } : h
    ),
  };
  rts = stepSpaceRtsTick(rts, 0.04, seeded.lore);

  assert.equal(rts.blockade?.gravityWellActive, false);
  assert.equal(rts.blockade?.hyperspaceLocked, false);

  const unlockedReinforce = callRtsReinforcement(rts, 'fighter', seeded.lore);
  assert.equal(unlockedReinforce.deployed, true, 'Reinforcements should unlock after Gravity Well collapses');

  const unlockedRetreat = initiateHyperspaceRetreat(unlockedReinforce.state);
  assert.equal(unlockedRetreat.retreated, true, 'Hyperspace retreat should succeed once Gravity Well collapses');
});

test('Fleet Tactical Bridge: eligibility, full battle commit, escort damage/loss, prize capture, and AP guards', async () => {
  const catalog = await hydrateCatalogForEra(BASE_CATALOG, 'age_of_rebellion', {
    fetcher: createLocalFileFetcher(),
  });
  let state = createCharacter(
    catalog,
    {
      name: 'Admiral Ackbar',
      eraId: 'age_of_rebellion',
      speciesId: 'human',
      factionId: 'rebel_alliance',
      startingAge: 36,
      homeworld: 'Mon Cala',
    },
    fixedRng(0.4)
  );
  state = {
    ...state,
    credits: 500000,
    factionRep: { ...state.factionRep, rebel_alliance: 80 },
  };
  state = commissionFleetCommand(state, 'mc80_mon_cal_cruiser', 'Home One', 'purchased').state;
  state = acquireTaskForceShip(state, 'cr90_corellian_corvette', 'purchased', 'Tantive IV').state;
  state = acquireTaskForceShip(state, 'nebulon_b_frigate', 'purchased', 'Redemption').state;
  state = recruitSquadronWingman(state).state;
  state = recruitFleetOfficer(state, 'tactician').state;

  const escorts = state.fleetCommand!.escortShips!;
  assert.equal(escorts.length, 2);
  const elig = checkFleetTacticalLaunchEligibility(state, 'planetary_blockade_assault');
  assert.equal(elig.allowed, true);

  const seeded = seedFleetTacticalSimulation(state, 'planetary_blockade_assault', catalog, fixedRng(0.3))!;
  assert.ok(seeded.rtsState.units.some((u) => u.sourceEscortId === escorts[0].id));
  assert.ok(seeded.rtsState.units.some((u) => u.sourceEscortId === escorts[1].id));

  // Simulate outcome: Tantive IV takes 50% hull damage, Redemption destroyed, enemy defeated
  const finalRts = {
    ...seeded.rtsState,
    finished: true,
    won: true,
    enemyShipsDestroyed: 4,
    hardpointsDestroyed: 3,
    units: seeded.rtsState.units.map((u) => {
      if (u.sourceEscortId === escorts[0].id) {
        return { ...u, hp: Math.round(u.maxHp * 0.5) };
      }
      if (u.sourceEscortId === escorts[1].id) {
        return { ...u, hp: 0, alive: false };
      }
      if (u.side === 'enemy') {
        return { ...u, hp: 0, alive: false };
      }
      return u;
    }),
  };

  const prevCredits = state.credits;
  const prevAp = state.actionsRemaining;
  const commit = commitFleetTacticalBattleOutcome(state, finalRts, seeded.context, catalog, fixedRng(0.05));
  assert.equal(commit.success, true);
  assert.ok(commit.report);
  assert.equal(commit.report.outcome, 'victory');
  assert.equal(commit.report.escortsLost.length, 1);
  assert.equal(commit.report.escortsDamaged.length, 1);
  assert.ok(commit.report.prizeOffer, 'Expected disabled hostile vessel prize offer on low RNG roll');

  const nextState = commit.state;
  assert.equal(nextState.actionsRemaining, prevAp - 1);
  assert.ok(nextState.credits > prevCredits);
  assert.ok(nextState.fleetCommand!.readiness < 100);
  assert.equal(nextState.fleetCommand!.escortShips!.length, 1, 'Destroyed escort should be removed from roster');
  assert.ok(nextState.fleetCommand!.escortShips![0].integrity < 100, 'Damaged escort should persist reduced integrity');
  assert.equal(nextState.fleetCommand!.battleStats!.majorBattlesWon, 1);

  // Capture disabled prize ship into Task Force
  const captureRes = resolveBattlePrizeDecision(nextState, 'capture');
  assert.equal(captureRes.success, true);
  assert.equal(captureRes.state.fleetCommand!.escortShips!.length, 2);
  assert.equal(captureRes.state.fleetCommand!.battleStats!.shipsCaptured, 1);

  // Same-year launch is blocked
  const blockedSameYear = checkFleetTacticalLaunchEligibility(
    captureRes.state,
    'orbital_shipyard_raid'
  );
  assert.equal(blockedSameYear.allowed, false);
});

test('Fleet Tactical Bridge: ongoing phase battle resumes cleanly without double-spending AP', async () => {
  const catalog = await hydrateCatalogForEra(BASE_CATALOG, 'age_of_rebellion', {
    fetcher: createLocalFileFetcher(),
  });
  let state = createCharacter(
    catalog,
    {
      name: 'Hera Syndulla',
      eraId: 'age_of_rebellion',
      speciesId: 'human',
      factionId: 'rebel_alliance',
      startingAge: 29,
      homeworld: 'Ryloth',
    },
    fixedRng(0.4)
  );
  state = {
    ...state,
    credits: 300000,
    factionRep: { ...state.factionRep, rebel_alliance: 75 },
  };
  state = commissionFleetCommand(state, 'mc80_mon_cal_cruiser', 'Phoenix Home', 'purchased').state;
  const started = startTacticalNavalBattle(state, 'contested_sector_siege', catalog, fixedRng(0.2));
  assert.equal(started.success, true);
  state = started.state;
  const apAfterStart = state.actionsRemaining;

  const elig = checkFleetTacticalLaunchEligibility(
    state,
    'contested_sector_siege',
    state.fleetCommand?.activeBattle
  );
  assert.equal(elig.allowed, true);

  const seeded = seedFleetTacticalSimulation(state, 'contested_sector_siege', catalog, fixedRng(0.2))!;
  assert.equal(seeded.context.existingBattleId, state.fleetCommand!.activeBattle!.id);

  const retreatState = initiateHyperspaceRetreat({
    ...seeded.rtsState,
    blockade: seeded.rtsState.blockade
      ? { ...seeded.rtsState.blockade, gravityWellActive: false, hyperspaceLocked: false }
      : undefined,
  }).state;
  const committed = commitFleetTacticalBattleOutcome(state, retreatState, seeded.context, catalog);
  assert.equal(committed.success, true);
  assert.equal(committed.report?.outcome, 'retreat');
  assert.equal(committed.state.actionsRemaining, apAfterStart, 'Resumed active battle should not charge extra AP');
});
