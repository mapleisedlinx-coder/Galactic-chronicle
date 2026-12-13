import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { getEraCombatLore } from './eraLoreProfile';
import {
  GROUND_ECHELONS,
  SPACE_ECHELONS,
  resolveGroundEchelon,
  resolveGroundDifficultyConfig,
  resolveSpaceEchelon,
  resolveSpaceDifficultyConfig,
  matchesSpaceTaskForceGroup,
} from './combatEchelons';
import {
  createXcomSquadState,
  endAlliedTurnAndRunEnemyPhase,
  getGroundForceSummary,
  selectNextReadyAlliedUnit,
  useBactaMedkit,
  autoResolveXcomSquad,
  scoreXcomSquadOutcome,
} from './xcomSquadEngine';
import {
  createSpaceRtsState,
  resolveTierFleetOrderOfBattle,
  getSpaceTaskForceCounts,
  selectRtsTaskForceGroup,
  activateShieldOvercharge,
  stepSpaceRtsTick,
  autoResolveSpaceRts,
} from './spaceRtsEngine';

function makeSeededRng(seed = 42): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

describe('Combat Echelons & High Command Scaling', () => {
  it('defines progressive ground and space echelon tiers cleanly in JSON catalog', () => {
    assert.equal(GROUND_ECHELONS.length, 5);
    assert.equal(SPACE_ECHELONS.length, 8);

    const lowGround = resolveGroundEchelon(2);
    const highGround = resolveGroundEchelon(18);
    assert.equal(lowGround.alliedUnitCount, 3);
    assert.equal(lowGround.clusterSize, 1);
    assert.equal(highGround.alliedUnitCount, 7);
    assert.equal(highGround.clusterSize, 5);
    assert.ok(highGround.troopsPerUnit >= 150);
    assert.ok(highGround.bonusAirStrikes >= 1);

    const lowSpace = resolveSpaceEchelon(1);
    const midSpace = resolveSpaceEchelon(12);
    const highSpace = resolveSpaceEchelon(19);
    assert.equal(lowSpace.alliedClasses.length, 1);
    assert.ok(midSpace.alliedClasses.length >= 9);
    assert.equal(highSpace.alliedClasses.length, 22);
    assert.equal(highSpace.hasDreadnought, true);
    assert.equal(highSpace.popCap, 40);
  });

  it('scales Ground Assault squads from 3 fireteam troopers up to 7 multi-soldier platoon clusters at High Command', () => {
    const lore = getEraCombatLore('clone_wars', 'galactic_republic');

    const fireteam = createXcomSquadState(lore, {
      mode: 'ground_assault',
      difficulty: 'standard',
      rankTier: 2,
      mapId: 'coruscant_plaza',
    });
    const legion = createXcomSquadState(lore, {
      mode: 'ground_assault',
      difficulty: 'elite',
      rankTier: 18,
      mapId: 'coruscant_plaza',
    });

    const fireteamAllies = fireteam.units.filter((u) => u.side === 'allied');
    const legionAllies = legion.units.filter((u) => u.side === 'allied');
    const legionEnemies = legion.units.filter((u) => u.side === 'enemy');

    assert.equal(fireteamAllies.length, 3);
    assert.equal(fireteamAllies[0].clusterSize, 1);
    assert.equal(fireteam.airStrikesRemaining, 1);

    assert.equal(legionAllies.length, 7, 'Supreme Legion should deploy 7 allied platoon clusters');
    assert.equal(legionAllies[0].clusterSize, 5, 'Supreme Legion clusters should render 5 soldiers');
    assert.ok(legionEnemies.length >= 7, 'Elite Supreme Legion battles should field 7+ enemy clusters');
    assert.equal(legion.airStrikesRemaining, 2, 'High Command grants +1 bonus Orbital Air Strike');

    // Verify no unit spawned on an obstacle or stacked on top of another unit
    const occupied = new Set<string>();
    for (const u of legion.units) {
      const tile = legion.tiles[u.y][u.x];
      assert.equal(tile.obstacle, 'none', `Unit ${u.id} must not spawn on an obstacle`);
      const key = `${u.x},${u.y}`;
      assert.equal(occupied.has(key), false, `Unit ${u.id} must not overlap another unit at ${key}`);
      occupied.add(key);
    }

    // Force summary reports live headcount (~1,120 allied troops at Tier 18)
    const summary = getGroundForceSummary(legion);
    assert.equal(summary.alliedTotal, 7);
    assert.equal(summary.alliedAlive, 7);
    assert.ok(summary.alliedTroopsAlive >= 1000, 'High Command legion should command 1,000+ troops');

    // One-tap Next Ready cycles cleanly across all 7 ready squads
    let cycled = legion;
    const firstId = cycled.selectedUnitId;
    cycled = selectNextReadyAlliedUnit(cycled);
    assert.notEqual(cycled.selectedUnitId, firstId);
  });

  it('tightens Ground combat difficulty: tougher enemies, scarcer Bacta healing, and smarter flanking/grenade AI', () => {
    const lore = getEraCombatLore('age_of_rebellion', 'rebel_alliance');
    const stdDiff = resolveGroundDifficultyConfig('standard');
    const eliteDiff = resolveGroundDifficultyConfig('elite');

    assert.ok(eliteDiff.enemyHpMult > stdDiff.enemyHpMult);
    assert.ok(eliteDiff.enemyAimBonus > stdDiff.enemyAimBonus);
    assert.ok(eliteDiff.bactaHealAmount <= stdDiff.bactaHealAmount);

    const standardState = createXcomSquadState(lore, {
      mode: 'ground_assault',
      difficulty: 'standard',
      rankTier: 10,
      mapId: 'coruscant_plaza',
    });
    const eliteState = createXcomSquadState(lore, {
      mode: 'ground_assault',
      difficulty: 'elite',
      rankTier: 10,
      mapId: 'coruscant_plaza',
    });

    // Elite enemies should have higher max HP than Standard enemies
    const stdEnemyHp = standardState.units.filter((u) => u.side === 'enemy').reduce((s, u) => s + u.maxHp, 0);
    const eliteEnemyHp = eliteState.units.filter((u) => u.side === 'enemy').reduce((s, u) => s + u.maxHp, 0);
    assert.ok(eliteEnemyHp > stdEnemyHp, 'Elite hostiles must have substantially higher HP pool');

    // Scarcer Bacta healing on Elite (+3 HP instead of old +5 HP)
    const injuredElite = {
      ...eliteState,
      units: eliteState.units.map((u) => (u.id === 'ally_1' ? { ...u, hp: 3, medkits: 1, ap: 2 } : u)),
    };
    const healedElite = useBactaMedkit(injuredElite, 'ally_1');
    assert.equal(healedElite.units.find((u) => u.id === 'ally_1')?.hp, 3 + eliteDiff.bactaHealAmount);

    // Smarter AI: when 2 allied units cluster closely, an enemy with a grenade in range should throw it
    let staged = createXcomSquadState(lore, {
      mode: 'ground_assault',
      difficulty: 'elite',
      rankTier: 2,
      mapId: 'coruscant_plaza',
    });
    staged = {
      ...staged,
      units: staged.units.map((u) => {
        if (u.id === 'ally_1') return { ...u, x: 4, y: 2, hp: 10, maxHp: 10 };
        if (u.id === 'ally_2') return { ...u, x: 4, y: 3, hp: 10, maxHp: 10 };
        if (u.id === 'enemy_1') return { ...u, x: 6, y: 2, grenades: 2, ap: 2 };
        return u;
      }),
    };
    const afterEnemyTurn = endAlliedTurnAndRunEnemyPhase(staged, makeSeededRng(7));
    assert.ok(
      afterEnemyTurn.recentEvents.some((e) => e.kind === 'grenade' || e.kind === 'fire' || e.kind === 'move'),
      'Enemy AI should execute tactical actions during its phase'
    );
    const enemy1After = afterEnemyTurn.units.find((u) => u.id === 'enemy_1');
    assert.ok(enemy1After && enemy1After.grenades < 2, 'Enemy AI should throw a Thermal Detonator at clustered allies');

    // Auto-resolve still completes cleanly at High Command scale
    const legion = createXcomSquadState(lore, {
      mode: 'ground_assault',
      difficulty: 'veteran',
      rankTier: 17,
      mapId: 'kashyyyk_canopy',
    });
    const finished = autoResolveXcomSquad(legion, makeSeededRng(99));
    assert.equal(finished.finished, true);
    const score = scoreXcomSquadOutcome(finished);
    assert.ok(score >= 25 && score <= 100);
  });

  it('scales Space Fleets up to a 22-ship Supreme Grand Armada with one-tap Task-Force groups', () => {
    const lore = getEraCombatLore('age_of_rebellion', 'galactic_empire');

    const oobLow = resolveTierFleetOrderOfBattle(2, 'standard', lore);
    const oobHigh = resolveTierFleetOrderOfBattle(19, 'elite', lore);
    assert.equal(oobLow.alliedClasses.length, 1);
    assert.equal(oobHigh.alliedClasses.length, 22);
    assert.equal(oobHigh.hasDreadnought, true);
    assert.ok(oobHigh.enemyClasses.length >= 20);

    let state = createSpaceRtsState(lore, {
      rankTier: 19,
      difficulty: 'elite',
      mapId: 'endor_debris',
    });

    const allied = state.units.filter((u) => u.side === 'allied');
    assert.equal(allied.length, 22, 'Tier 19 Supreme Grand Armada must deploy 22 allied vessels');
    assert.ok(allied.some((u) => u.isDreadnought), 'Supreme Grand Armada must include a Super Dreadnought flagship');

    // One-tap Task-Force group counts & selection filtering
    const counts = getSpaceTaskForceCounts(state.units);
    assert.equal(counts.all, 22);
    assert.equal(counts.capitals, 4, 'Supreme Grand Armada fields 4 capital warships');
    assert.equal(counts.escorts, 8, 'Supreme Grand Armada fields 8 frigate/corvette escorts');
    assert.equal(counts.strike, 10, 'Supreme Grand Armada fields 10 fighter/bomber strike craft');
    assert.equal(counts.capitals + counts.escorts + counts.strike, counts.all);

    state = selectRtsTaskForceGroup(state, 'capitals');
    assert.equal(state.selectedUnitIds.length, 4);
    assert.ok(
      state.selectedUnitIds.every((id) => {
        const u = state.units.find((unit) => unit.id === id);
        return u && matchesSpaceTaskForceGroup(u.unitClass, 'capitals');
      })
    );

    state = selectRtsTaskForceGroup(state, 'escorts');
    assert.equal(state.selectedUnitIds.length, 8);

    state = selectRtsTaskForceGroup(state, 'strike');
    assert.equal(state.selectedUnitIds.length, 10);

    state = selectRtsTaskForceGroup(state, 'all');
    assert.equal(state.selectedUnitIds.length, 22);
  });

  it('tightens Space difficulty (scarcer Shield Overcharge, directional shield telemetry, enemy broadsides & relay flanking)', () => {
    const lore = getEraCombatLore('clone_wars', 'galactic_republic');
    const stdDiff = resolveSpaceDifficultyConfig('standard');
    const eliteDiff = resolveSpaceDifficultyConfig('elite');

    assert.ok(eliteDiff.enemyStatScale > stdDiff.enemyStatScale);
    assert.ok(eliteDiff.shieldOverchargeRestorePct < stdDiff.shieldOverchargeRestorePct);
    assert.ok(eliteDiff.alliedShieldRegenScale < stdDiff.alliedShieldRegenScale);

    let state = createSpaceRtsState(lore, {
      rankTier: 14,
      difficulty: 'elite',
      mapId: 'scarif_shield_gate',
    });

    // Verify Shield Overcharge restores the reduced Elite percentage (26% instead of 40%)
    const damagedCapital = state.units.find((u) => u.side === 'allied' && u.unitClass === 'capital')!;
    const expectedRestore = Math.round(damagedCapital.maxShield * eliteDiff.shieldOverchargeRestorePct);
    state = {
      ...state,
      units: state.units.map((u) => (u.id === damagedCapital.id ? { ...u, shield: 0 } : u)),
    };
    const overcharged = activateShieldOvercharge(state);
    assert.equal(overcharged.activated, true);
    const updatedCap = overcharged.state.units.find((u) => u.id === damagedCapital.id)!;
    assert.equal(updatedCap.shield, expectedRestore, 'Shield Overcharge must respect Elite restore cap');

    // Simulate ticks and verify combat produces directional shield impact events & finishes cleanly
    let sim = overcharged.state;
    let sawShieldImpactEvent = false;
    for (let i = 0; i < 400 && !sim.finished; i++) {
      sim = stepSpaceRtsTick(sim, 0.08, lore);
      if (sim.pendingEvents.some((ev) => ev.kind === 'hit' && ev.shieldAbsorbed && typeof ev.impactAngle === 'number')) {
        sawShieldImpactEvent = true;
      }
    }
    assert.equal(sawShieldImpactEvent, true, 'Space combat ticks must emit directional shield impact telemetry');

    const resolved = autoResolveSpaceRts(sim, lore);
    assert.equal(resolved.finished, true);
  });
});
