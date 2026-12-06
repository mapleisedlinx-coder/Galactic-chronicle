import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { getAllEraLoreIds, getEraCombatLore } from './eraLoreProfile';
import {
  advanceEawOverlayAfterRound,
  captureOrBuildGroundPad,
  createInitialEawOverlay,
  deployEawReinforcement,
  selectEawHardpoint,
  setEawPowerMode,
  triggerGroundSupportStrike,
} from './empireAtWarEngine';
import {
  autoResolveXcomSquad,
  callGroundAssaultAirStrike,
  computeShotTelemetry,
  createXcomSquadState,
  endAlliedTurnAndRunEnemyPhase,
  fireSquadWeapon,
  getDirectionalCover,
  getReachableTiles,
  GRID_H,
  GRID_W,
  moveSquadUnit,
  scoreXcomSquadOutcome,
  setSquadOverwatch,
  suppressTargetUnit,
  throwThermalDetonator,
  useBactaMedkit,
} from './xcomSquadEngine';
import {
  applyKesselCheatResult,
  chooseKesselImpostorValue,
  createFathierRaceSession,
  createKesselSabaccSession,
  evaluateKesselHand,
  playKesselShiftToken,
  resolveKesselRoundShowdown,
  startNextKesselRound,
  stepFathierRaceTick,
  stepKesselPlayerAction,
  type KesselSabaccCard,
} from './outlawsGambling';
import {
  autoResolveSpaceRts,
  callRtsReinforcement,
  createSpaceRtsState,
  fireConcentratedFleetBarrage,
  issueRtsAttackOrder,
  issueRtsMoveOrder,
  selectAllAlliedRtsUnits,
  setRtsPowerMode,
  stepSpaceRtsTick,
} from './spaceRtsEngine';
import type { MilitaryBattleSession } from './types';

function makeSeededRng(seed = 42): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

function makeMockBattleSession(
  theater: 'space' | 'ground',
  difficulty: 'standard' | 'veteran' | 'elite' = 'veteran'
): MilitaryBattleSession {
  return {
    id: `test_battle_${theater}`,
    theater,
    scale: 'officer',
    deployment: {
      id: 'dep_test',
      title: theater === 'space' ? 'Battle of Scarif' : 'Assault on Hoth',
      theater,
      difficulty,
      minScale: 'frontline',
      briefing: 'Test campaign deployment',
      locationName: theater === 'space' ? 'Scarif Orbit' : 'Hoth',
      targetPlanetId: null,
      enemyFactionName: theater === 'space' ? 'Imperial Navy' : 'Imperial Army',
      enemyForceName: theater === 'space' ? 'Death Squadron' : 'Blizzard Force',
      maxRounds: 6,
      enemyIntegrity: 120,
      enemyPower: 24,
      rewardCredits: 3000,
      rewardMerit: 20,
      rewardRep: 12,
      warfrontShift: 8,
      hegemonyShift: 5,
    },
    unitDesignation: 'Rogue Task Force',
    round: 1,
    maxRounds: 6,
    playerIntegrity: 100,
    playerMaxIntegrity: 100,
    enemyIntegrity: 120,
    enemyMaxIntegrity: 120,
    tacticalResource: 60,
    maxTacticalResource: 100,
    momentum: 0,
    enemyIntent: 'heavy_assault',
    enemyIntentLabel: 'Heavy Broadside',
    enemyIntentWarning: 'Incoming turbolaser fire',
    orders: [],
    log: [],
    stats: {
      damageDealt: 0,
      damageTaken: 0,
      integrityRestored: 0,
      countersLanded: 0,
      countersAttempted: 0,
      criticalHitsLanded: 0,
      criticalHitsTaken: 0,
      highestSingleHit: 0,
      roundsFought: 0,
    },
    outcome: 'ongoing',
    statBonusesSummary: '+10% Fleet Gunnery',
    playerAttackBonus: 6,
    playerDefenseBonus: 4,
  };
}

describe('Era Combat Lore Catalog (11 Eras)', () => {
  it('exposes all 11 canonical Star Wars eras with complete profiles', () => {
    const ids = getAllEraLoreIds();
    assert.equal(ids.length, 11, 'Expected all 11 Star Wars eras in era_combat_lore.json');

    for (const eraId of ids) {
      const lore = getEraCombatLore(eraId, 'independent_civilian');
      assert.equal(lore.eraId, eraId);
      assert.ok(lore.eraLabel.length > 0);
      assert.ok(lore.allied.capitalShip.length > 0);
      assert.ok(lore.enemy.capitalShip.length > 0);
      assert.equal(lore.allied.squadRoles.length, 3);
      assert.equal(lore.enemy.squadRoles.length, 3);
      assert.equal(lore.syndicateRivals.length, 3);
      assert.ok(lore.duelArena.length > 0);
      assert.ok(lore.fathierTrack.length > 0);
      assert.ok(lore.cantinaVenue.length > 0);
    }
  });

  it('flips allied and adversary forces when player belongs to opposing belligerents', () => {
    const rebelLore = getEraCombatLore('age_of_rebellion', 'rebel_alliance');
    const imperialLore = getEraCombatLore('age_of_rebellion', 'galactic_empire');
    assert.equal(rebelLore.allied.factionName, imperialLore.enemy.factionName);
    assert.equal(rebelLore.enemy.factionName, imperialLore.allied.factionName);
    assert.notEqual(rebelLore.allied.capitalShip, imperialLore.allied.capitalShip);

    const republicCw = getEraCombatLore('clone_wars', 'galactic_republic');
    const cisCw = getEraCombatLore('clone_wars', 'cis_separatists');
    assert.equal(republicCw.allied.capitalShip, cisCw.enemy.capitalShip);

    const sithOldRep = getEraCombatLore('old_republic', 'sith_empire');
    const repOldRep = getEraCombatLore('old_republic', 'galactic_republic');
    assert.equal(sithOldRep.allied.factionName, repOldRep.enemy.factionName);

    const mandoWars = getEraCombatLore('mandalorian_wars', 'mandalorians');
    const repMandoWars = getEraCombatLore('mandalorian_wars', 'galactic_republic');
    assert.equal(mandoWars.allied.factionName, repMandoWars.enemy.factionName);
  });
});

describe('Star Wars: Empire at War Tactical Engine', () => {
  it('supports Space hardpoint targeting, power routing, destruction, and hyperspace reinforcements', () => {
    const lore = getEraCombatLore('clone_wars', 'galactic_republic');
    const session = makeMockBattleSession('space', 'veteran');
    let overlay = createInitialEawOverlay(session, lore);

    assert.equal(overlay.theater, 'space');
    assert.equal(overlay.hardpoints.length, 4);
    assert.equal(overlay.selectedHardpointId, 'shields');

    overlay = setEawPowerMode(overlay, 'weapons');
    assert.equal(overlay.powerMode, 'weapons');

    overlay = selectEawHardpoint(overlay, 'turbolasers');
    assert.equal(overlay.selectedHardpointId, 'turbolasers');

    // Deal enough damage to destroy the targeted hardpoint
    const roundRes = advanceEawOverlayAfterRound(overlay, 45);
    overlay = roundRes.overlay;
    assert.ok(roundRes.destroyedHardpoint, 'Expected turbolasers hardpoint to be destroyed');
    assert.equal(roundRes.destroyedHardpoint?.id, 'turbolasers');
    assert.notEqual(overlay.selectedHardpointId, 'turbolasers', 'Should auto-select next intact hardpoint');

    // Deploy bombers (popCost 2) and corvette (popCost 2) within popCap 6 (starts at 2/6)
    const dep1 = deployEawReinforcement(overlay, 'bombers');
    assert.equal(dep1.deployed, true);
    assert.equal(dep1.overlay.popUsed, 4);

    const dep2 = deployEawReinforcement(dep1.overlay, 'frigate'); // popCost 3 -> 4 + 3 = 7 > 6
    assert.equal(dep2.deployed, false, 'Frigate should be blocked by Pop Cap');
  });

  it('supports Ground LZ capture expanding Pop Cap, Turret/Bacta pads, Bombing Runs, and Orbital Bombardment', () => {
    const lore = getEraCombatLore('age_of_rebellion', 'rebel_alliance');
    const session = makeMockBattleSession('ground', 'elite');
    let overlay = createInitialEawOverlay(session, lore);

    assert.equal(overlay.theater, 'ground');
    assert.equal(overlay.planetaryShieldActive, true);
    assert.equal(overlay.popCap, 4);

    // Capture Central Relay LZ -> increases popCap by +3
    const capLz = captureOrBuildGroundPad(overlay, 'lz_center');
    assert.equal(capLz.changed, true);
    overlay = capLz.overlay;
    assert.equal(overlay.popCap, 7);

    // Capture North Build Pad and build a Bacta Station
    const capBuild = captureOrBuildGroundPad(overlay, 'pad_north');
    assert.equal(capBuild.changed, true);
    const buildBacta = captureOrBuildGroundPad(capBuild.overlay, 'pad_north', 'bacta_station');
    assert.equal(buildBacta.changed, true);
    assert.equal(buildBacta.healDelta, 12);
    overlay = buildBacta.overlay;

    // Charge Orbital Bombardment to 100% while Planetary Shield is STILL active -> deflected
    overlay = { ...overlay, orbitalStrikeCharge: 100, planetaryShieldHp: 40, planetaryShieldActive: true };
    const deflectedOrbital = triggerGroundSupportStrike(overlay, 'orbital_bombardment');
    assert.equal(deflectedOrbital.fired, true);
    assert.equal(deflectedOrbital.damage, 6, 'Active planetary shield should deflect orbital barrage');
    assert.equal(deflectedOrbital.overlay.planetaryShieldActive, true);

    // Charge Bombing Run to 100% -> slips under canopy and shatters Planetary Shield
    overlay = { ...deflectedOrbital.overlay, bombingRunCharge: 100 };
    const bombing = triggerGroundSupportStrike(overlay, 'bombing_run');
    assert.equal(bombing.fired, true);
    assert.equal(bombing.brokeShield, true);
    assert.equal(bombing.overlay.planetaryShieldActive, false);

    // Now fire Orbital Bombardment with shield down -> full 34 DMG
    const fullOrbital = triggerGroundSupportStrike(
      { ...bombing.overlay, orbitalStrikeCharge: 100 },
      'orbital_bombardment'
    );
    assert.equal(fullOrbital.fired, true);
    assert.equal(fullOrbital.damage, 34);
  });
});

describe('XCOM 2-Inspired Squad Tactical Engine', () => {
  it('builds an 8x6 grid with Blue/Yellow BFS movement, directional cover, and flanking telemetry', () => {
    const lore = getEraCombatLore('clone_wars', 'galactic_republic');
    const state = createXcomSquadState(lore, { mode: 'skirmish', playerCombatStat: 65 });

    assert.equal(state.width, GRID_W);
    assert.equal(state.height, GRID_H);
    assert.equal(state.units.length, 6);

    const ally1 = state.units.find((u) => u.id === 'ally_1')!;
    const reachable = getReachableTiles(state, ally1);
    assert.ok(reachable.some((t) => t.apCost === 1), 'Should have 1-AP Blue moves');
    assert.ok(reachable.some((t) => t.apCost === 2), 'Should have 2-AP Yellow dashes');
    // Cover obstacle at (2,1) must NOT be reachable
    assert.equal(
      reachable.some((t) => t.x === 2 && t.y === 1),
      false,
      'Obstacles must block movement'
    );

    // Directional cover: defender at (1,1), attacker at (6,1) -> half cover at (2,1) protects defender
    assert.equal(getDirectionalCover(state.tiles, 6, 1, 1, 1), 'half');
    // Attacker flanking from (1,3) -> no obstacle between (1,3) and (1,1) -> flanked!
    assert.equal(getDirectionalCover(state.tiles, 1, 3, 1, 1), 'none');

    const enemy1 = state.units.find((u) => u.id === 'enemy_1')!;
    const coveredShot = computeShotTelemetry(state, ally1, enemy1);
    assert.equal(coveredShot.targetCover, 'half');
    assert.equal(coveredShot.flanked, false);
    assert.equal(coveredShot.critChance, 10);

    // Move a unit behind the enemy's cover so enemy is flanked
    const flankingAlly = { ...ally1, x: 6, y: 0 };
    const flankedShot = computeShotTelemetry(state, flankingAlly, enemy1);
    assert.equal(flankedShot.flanked, true);
    assert.ok(flankedShot.critChance >= 45, 'Flanking must boost crit chance');
    assert.ok(flankedShot.hitChance > coveredShot.hitChance, 'Flanking must bypass cover defense');
  });

  it('triggers Overwatch, Thermal Detonator cover destruction, Suppression, Bacta Medkit, and Quick Play', () => {
    const lore = getEraCombatLore('age_of_rebellion', 'rebel_alliance');
    const rng = makeSeededRng(7);
    let state = createXcomSquadState(lore, { mode: 'bounty', quarryName: 'Vex Korr', includeRival: true });

    // 1. Set ally_1 to Overwatch and verify enemy moving triggers reaction shot
    state = setSquadOverwatch(state, 'ally_1');
    assert.equal(state.units.find((u) => u.id === 'ally_1')?.overwatching, true);

    // Move an enemy so Overwatch fires deterministically (rng returning 0.01 always hits)
    state = moveSquadUnit(state, 'enemy_3', 5, 0, () => 0.01);
    assert.equal(state.units.find((u) => u.id === 'ally_1')?.overwatching, false);
    assert.ok(state.overwatchHits >= 1, 'Overwatch should register a reaction hit');

    // 2. Throw Thermal Detonator at (5,1) -> destroys bulkhead cover & damages nearby units
    const coverBefore = state.tiles[1][5].obstacle;
    assert.equal(coverBefore, 'half');
    state = throwThermalDetonator(state, 'ally_2', 5, 1);
    assert.equal(state.tiles[1][5].obstacle, 'none', 'Thermal detonator must shatter cover');
    assert.ok(state.coverDestroyed >= 1);

    // 3. Suppress a target (-25% aim)
    state = suppressTargetUnit(state, 'ally_3', 'enemy_quarry');
    assert.equal(state.units.find((u) => u.id === 'enemy_quarry')?.suppressed, true);

    // 4. End turn -> runs enemy phase & restores allied AP
    state = endAlliedTurnAndRunEnemyPhase(state, rng);
    assert.equal(state.turnNumber, 2);
    assert.equal(state.turnSide, 'allied');
    const liveAlly = state.units.find((u) => u.side === 'allied' && u.alive)!;
    assert.equal(liveAlly.ap, 2);

    // 5. Injure ally_1 slightly and apply Bacta Medkit
    state = {
      ...state,
      units: state.units.map((u) => (u.id === 'ally_1' ? { ...u, hp: 4, medkits: 1, ap: 2 } : u)),
    };
    state = useBactaMedkit(state, 'ally_1');
    assert.equal(state.units.find((u) => u.id === 'ally_1')?.hp, 9);

    // 6. Fire weapon directly & Quick Play auto-resolve to finish
    state = fireSquadWeapon(state, 'ally_1', 'enemy_quarry', () => 0.05);
    const resolved = autoResolveXcomSquad(state, makeSeededRng(101));
    assert.equal(resolved.finished, true);
    const score = scoreXcomSquadOutcome(resolved);
    assert.ok(score >= 25 && score <= 100);
  });

  it('supports ground_assault mode with Elite difficulty scaling, Orbital Air Strike, and AAR telemetry', () => {
    const lore = getEraCombatLore('clone_wars', 'galactic_republic');
    let state = createXcomSquadState(lore, {
      mode: 'ground_assault',
      difficulty: 'elite',
      enemyForceName: 'Separatist Droid Garrison',
      attackBonus: 10,
      defenseBonus: 8,
    });

    assert.equal(state.airStrikesRemaining, 1);
    const enemies = state.units.filter((u) => u.side === 'enemy');
    assert.equal(enemies.length, 4, 'Elite Ground Assault should field 4 hostiles including an Officer boss');
    assert.ok(enemies.some((e) => e.role === 'boss'));

    // Call Orbital Air Strike onto enemy cluster at (6, 2) -> deals 6 AoE DMG & shatters cover
    state = callGroundAssaultAirStrike(state, 'ally_1', 6, 2, `${lore.allied.starfighter} Wing`);
    assert.equal(state.airStrikesRemaining, 0);
    assert.ok(state.totalDamageDealt >= 12, 'Air strike should deal AoE damage across multiple hostiles');
    assert.ok(state.highestSingleHit >= 6);
    assert.ok(state.critsLanded >= 1);
  });
});

describe('Star Wars Outlaws Gambling Engine (Kessel Sabacc & Fathier Racing)', () => {
  it('ranks Kessel Sabacc hands accurately including Pure Sabacc, Prime Sabacc, Sylops, and Cook the Books', () => {
    const sylopS: KesselSabaccCard = { id: 's1', family: 'sand', kind: 'sylop', value: null };
    const sylopB: KesselSabaccCard = { id: 'b1', family: 'blood', kind: 'sylop', value: null };
    const num1S: KesselSabaccCard = { id: 's2', family: 'sand', kind: 'number', value: 1 };
    const num1B: KesselSabaccCard = { id: 'b2', family: 'blood', kind: 'number', value: 1 };
    const num6S: KesselSabaccCard = { id: 's3', family: 'sand', kind: 'number', value: 6 };
    const num6B: KesselSabaccCard = { id: 'b3', family: 'blood', kind: 'number', value: 6 };
    const num3B: KesselSabaccCard = { id: 'b4', family: 'blood', kind: 'number', value: 3 };

    const pure = evaluateKesselHand(sylopS, sylopB, false);
    const prime = evaluateKesselHand(num1S, num1B, false);
    const pair6 = evaluateKesselHand(num6S, num6B, false);
    const diff2 = evaluateKesselHand(num1S, num3B, false);
    const sylopWild = evaluateKesselHand(sylopS, num1B, false);

    assert.equal(pure.isPureSabacc, true);
    assert.ok(pure.rankScore > prime.rankScore);
    assert.ok(prime.rankScore > pair6.rankScore);
    assert.ok(pair6.rankScore > diff2.rankScore);
    assert.equal(sylopWild.isSabacc, true);
    assert.equal(sylopWild.rankScore, prime.rankScore);

    // Cook the Books inverts pair rankings so 6-6 beats 1-1!
    const cookedPrime = evaluateKesselHand(num1S, num1B, true);
    const cookedSix = evaluateKesselHand(num6S, num6B, true);
    assert.ok(cookedSix.rankScore > cookedPrime.rankScore, 'Cook the Books must make 6-6 beat 1-1');
  });

  it('executes Kessel Shift Tokens, draws, Impostor reveal, cheats, and suspicion busts', () => {
    const lore = getEraCombatLore('age_of_rebellion', 'independent_civilian');
    const rng = makeSeededRng(19);
    let session = createKesselSabaccSession('high_roller', 1000, lore, 5, rng);

    assert.equal(session.seats.length, 4);
    assert.equal(session.potCredits, 4000);

    // Play Free Draw shift token -> drawing costs 0 chips
    session = playKesselShiftToken(session, 'free_draw', rng);
    assert.equal(session.freeDrawActive, true);
    session = stepKesselPlayerAction(session, { kind: 'draw_deck', family: 'sand' }, rng);
    assert.equal(session.seats[0].chips, 5, 'Free Draw should prevent chip taxation');
    assert.equal(session.turn, 2);

    // Play General Tariff -> rivals lose 1 chip each
    const rival1Before = session.seats[1].chips;
    session = playKesselShiftToken(session, 'general_tariff', rng);
    assert.equal(session.seats[1].chips, rival1Before - 1);

    // Successful Companion Peek cheat reveals rival cards & increases suspicion
    session = applyKesselCheatResult(session, 'companion_peek', true, { targetSeatId: 'rival_1' }, rng);
    assert.equal(session.seats[1].peekedByPlayer, true);
    assert.equal(session.suspicion, 18);

    // Double Draw cheat gives 2 cards to choose from
    session = applyKesselCheatResult(session, 'double_draw', true, { family: 'blood' }, rng);
    assert.equal(session.doubleDrawCards?.length, 2);
    session = stepKesselPlayerAction(
      session,
      { kind: 'pick_double_draw', cardId: session.doubleDrawCards![0].id },
      rng
    );
    assert.equal(session.turn, 3);

    // Impostor value selection resolves showdown cleanly
    const withImpostor = {
      ...session,
      seats: session.seats.map((s, idx) =>
        idx === 0
          ? {
              ...s,
              sandCard: { id: 'imp_1', family: 'sand' as const, kind: 'impostor' as const, value: null },
              bloodCard: { id: 'num_b', family: 'blood' as const, kind: 'number' as const, value: 2 },
            }
          : s
      ),
    };
    const afterShowdown = chooseKesselImpostorValue(withImpostor, 2, rng);
    assert.ok(afterShowdown.phase === 'round_reveal' || afterShowdown.phase === 'match_over');
    if (afterShowdown.phase === 'round_reveal') {
      const round2 = startNextKesselRound(afterShowdown, rng);
      assert.equal(round2.round, 2);
      assert.equal(round2.phase, 'playing');
    }

    // Excessive failed cheats trigger Suspicion >= 100 bust
    const busted = applyKesselCheatResult(
      { ...session, suspicion: 70 },
      'double_draw',
      false,
      undefined,
      rng
    );
    assert.equal(busted.caughtCheating, true);
    assert.equal(busted.outcome, 'caught');
    assert.equal(busted.phase, 'match_over');
    assert.equal(busted.payoutDelta, -1500);
  });

  it('generates Fathier Racing with Syndicate Fixed-Race tips and resolves winning payouts', () => {
    const lore = getEraCombatLore('rise_of_first_order', 'independent_civilian');
    const rng = makeSeededRng(33);
    const race = createFathierRaceSession(lore, true, rng);

    assert.equal(race.racers.length, 6);
    assert.equal(race.isFixedRace, true);
    assert.ok(race.fixedClueText && race.fixedClueText.includes('SYNDICATE DATAPAD TIP'));

    const fixedRacer = race.racers.find((r) => r.isFixedWinner)!;
    assert.ok(fixedRacer, 'Fixed race must designate a rigged winner');
    assert.ok(fixedRacer.odds >= 5.5, 'Rigged underdog should carry high odds');

    // Back the rigged Fathier and simulate race ticks to finish
    let cur: ReturnType<typeof createFathierRaceSession> = {
      ...race,
      selectedRacerId: fixedRacer.id,
      wager: 1000,
      phase: 'racing',
    };
    let guard = 0;
    while (cur.phase === 'racing' && guard < 120) {
      cur = stepFathierRaceTick(cur, 0.1, rng);
      guard += 1;
    }

    assert.equal(cur.phase, 'finished');
    assert.equal(cur.winnerId, fixedRacer.id, 'Fixed-race Fathier should win the race');
    assert.equal(cur.payoutDelta, Math.round(1000 * fixedRacer.odds) - 1000);
  });
});

describe('Star Wars: Empire at War Real-Time Space RTS Engine', () => {
  it('supports unit selection, real-time movement waypoints, focus hardpoint orders, reinforcements, barrage, and Quick Play', () => {
    const lore = getEraCombatLore('age_of_rebellion', 'rebel_alliance');
    let rts = createSpaceRtsState(lore, {
      difficulty: 'veteran',
      attackBonus: 8,
      defenseBonus: 6,
      enemyForceName: 'Death Squadron',
    });

    assert.equal(rts.units.filter((u) => u.side === 'allied').length, 4);
    assert.equal(rts.units.filter((u) => u.side === 'enemy').length, 4);
    assert.equal(rts.enemyHardpoints.length, 4);

    // Select all allied ships and plot a movement waypoint
    rts = selectAllAlliedRtsUnits(rts);
    assert.equal(rts.selectedUnitIds.length, 4);
    rts = issueRtsMoveOrder(rts, 320, 140);
    const bomberBefore = rts.units.find((u) => u.side === 'allied' && u.unitClass === 'bomber')!;
    assert.ok(bomberBefore.moveTarget, 'Move order should assign waypoint');

    // Advance real-time simulation -> units move toward waypoint & earn Command Points
    const cpBefore = rts.commandPoints;
    for (let i = 0; i < 12; i++) {
      rts = stepSpaceRtsTick(rts, 0.08, lore);
    }
    const bomberAfter = rts.units.find((u) => u.id === bomberBefore.id)!;
    assert.ok(rts.commandPoints > cpBefore, 'Command Points should recharge in real time');
    assert.ok(
      Math.hypot(bomberAfter.x - bomberBefore.x, bomberAfter.y - bomberBefore.y) > 8,
      'Selected units must move continuously in real time'
    );

    // Focus fire on enemy Capital Ship's Shield Generator hardpoint
    const enemyCap = rts.units.find((u) => u.side === 'enemy' && u.unitClass === 'capital')!;
    rts = issueRtsAttackOrder(rts, enemyCap.id, 'shields');
    assert.equal(rts.focusedHardpointId, 'shields');

    // Switch Power to Weapons & fire Concentrate All Fire ion barrage
    rts = setRtsPowerMode(rts, 'weapons');
    assert.equal(rts.powerMode, 'weapons');
    const barrage = fireConcentratedFleetBarrage(rts, lore);
    assert.equal(barrage.fired, true);
    rts = barrage.state;
    assert.ok(rts.barrageCooldown > 0);
    assert.ok(rts.projectiles.length >= 4);

    // Jump a Hyperspace Reinforcement (Bomber Wing costs 40 CP, 2 Pop)
    const call = callRtsReinforcement(rts, 'bomber', lore);
    assert.equal(call.deployed, true);
    rts = call.state;
    assert.equal(rts.units.filter((u) => u.side === 'allied' && u.alive).length, 5);

    // Quick Play auto-resolves the RTS battle cleanly to completion
    const resolved = autoResolveSpaceRts(rts, lore);
    assert.equal(resolved.finished, true);
    assert.ok(resolved.totalDamageDealt > 0);
  });
});
