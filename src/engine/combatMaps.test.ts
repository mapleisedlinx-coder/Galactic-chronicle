import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  GROUND_COMBAT_MAPS,
  SPACE_COMBAT_MAPS,
  rerollGroundCombatMap,
  rerollSpaceCombatMap,
  selectAutoGroundCombatMap,
  selectAutoSpaceCombatMap,
  type GroundTerrainKind,
} from './combatMaps';
import { getEraCombatLore } from './eraLoreProfile';
import {
  computeShotTelemetry,
  createXcomSquadState,
  endAlliedTurnAndRunEnemyPhase,
  setSquadOverwatch,
  type CoverLevel,
} from './xcomSquadEngine';
import {
  autoResolveSpaceRts,
  createSpaceRtsState,
  stepSpaceRtsTick,
} from './spaceRtsEngine';

describe('combatMaps catalog, auto-matching, and rerolling', () => {
  it('loads 6 distinct Ground maps and 6 distinct Space maps from data', () => {
    assert.equal(GROUND_COMBAT_MAPS.length, 6);
    assert.equal(SPACE_COMBAT_MAPS.length, 6);
    assert.equal(new Set(GROUND_COMBAT_MAPS.map((m) => m.id)).size, 6);
    assert.equal(new Set(SPACE_COMBAT_MAPS.map((m) => m.id)).size, 6);

    for (const gm of GROUND_COMBAT_MAPS) {
      assert.ok(gm.covers.length >= 4, `${gm.id} has tactical covers`);
      assert.ok(gm.terrainZones.length >= 2, `${gm.id} has real terrain zones`);
    }
    for (const sm of SPACE_COMBAT_MAPS) {
      assert.ok(sm.zones.length >= 2, `${sm.id} has spatial hazard/objective zones`);
    }
  });

  it('auto-matches planets and theaters to lore-accurate Ground and Space maps', () => {
    assert.equal(
      selectAutoGroundCombatMap({ planetName: 'Tatooine', locationName: 'Jundland Wastes' }).id,
      'tatooine_canyon'
    );
    assert.equal(
      selectAutoGroundCombatMap({ planetName: 'Mustafar', scenarioTitle: 'Lava Foundry Raid' }).id,
      'mustafar_catwalks'
    );
    assert.equal(
      selectAutoGroundCombatMap({ planetName: 'Hoth', scenarioTitle: 'Echo Perimeter' }).id,
      'hoth_trenches'
    );
    assert.equal(
      selectAutoGroundCombatMap({ planetName: 'Coruscant', locationName: 'Level 1313' }).id,
      'coruscant_underlevel'
    );

    assert.equal(
      selectAutoSpaceCombatMap({ planetName: 'Hoth', scenarioTitle: 'Asteroid Pursuit' }).id,
      'hoth_asteroid_belt'
    );
    assert.equal(
      selectAutoSpaceCombatMap({ planetName: 'Kuat', locationName: 'Orbital Drive Yards' }).id,
      'kuat_shipyards'
    );
    assert.equal(
      selectAutoSpaceCombatMap({ planetName: 'Scarif', scenarioTitle: 'Shield Gate Siege' }).id,
      'scarif_shield_gate'
    );
    assert.equal(
      selectAutoSpaceCombatMap({ planetName: 'Kessel', locationName: 'The Maw' }).id,
      'maw_singularity'
    );
  });

  it('cycles cleanly through all 6 maps without repeats until wrapping on reroll', () => {
    const visitedGround = new Set<string>();
    let curGround = GROUND_COMBAT_MAPS[0];
    for (let i = 0; i < 6; i += 1) {
      visitedGround.add(curGround.id);
      curGround = rerollGroundCombatMap(curGround.id);
    }
    assert.equal(visitedGround.size, 6);
    assert.equal(curGround.id, GROUND_COMBAT_MAPS[0].id);

    const visitedSpace = new Set<string>();
    let curSpace = SPACE_COMBAT_MAPS[0];
    for (let i = 0; i < 6; i += 1) {
      visitedSpace.add(curSpace.id);
      curSpace = rerollSpaceCombatMap(curSpace.id);
    }
    assert.equal(visitedSpace.size, 6);
    assert.equal(curSpace.id, SPACE_COMBAT_MAPS[0].id);
  });
});

describe('Ground Tactical Combat terrain effects', () => {
  const lore = getEraCombatLore('galactic_civil_war', 'rebel_alliance');

  it('applies Vantage (+15% Aim / +10% Crit) and Mist (-15% Aim) in computeShotTelemetry', () => {
    const tatooine = createXcomSquadState(lore, {
      mode: 'ground_assault',
      difficulty: 'standard',
      mapId: 'tatooine_canyon',
    });
    const felucia = createXcomSquadState(lore, {
      mode: 'ground_assault',
      difficulty: 'standard',
      mapId: 'felucia_fungal',
    });
    assert.equal(tatooine.mapId, 'tatooine_canyon');
    assert.equal(felucia.mapId, 'felucia_fungal');
    assert.equal(felucia.actionsTakenOnTurn1, false);

    assert.ok(
      tatooine.tiles.flat().some((t) => t.obstacle === 'none' && t.terrain === 'vantage'),
      'Tatooine Canyon includes open Vantage tiles'
    );
    assert.ok(
      felucia.tiles.flat().some((t) => t.obstacle === 'none' && t.terrain === 'mist'),
      'Felucia Jungle includes open Spore Mist tiles'
    );

    const attacker = { ...felucia.units.find((u) => u.side === 'allied')!, x: 1, y: 1, aim: 60 };
    const defender = { ...felucia.units.find((u) => u.side === 'enemy')!, x: 5, y: 1 };

    // Use isolated obstacle-free grid with explicit terrain to verify exact Vantage/Mist math
    const cleanTiles = felucia.tiles.map((row) =>
      row.map((t) => ({
        ...t,
        obstacle: 'none' as CoverLevel,
        terrain: 'normal' as GroundTerrainKind,
      }))
    );
    cleanTiles[1][1].terrain = 'vantage';
    cleanTiles[1][4].terrain = 'mist';
    const testState = { ...felucia, tiles: cleanTiles };

    const baseTel = computeShotTelemetry(
      testState,
      { ...attacker, x: 2, y: 1 },
      { ...defender, x: 5, y: 1 }
    );
    const vantageTel = computeShotTelemetry(
      testState,
      { ...attacker, x: 1, y: 1 },
      { ...defender, x: 4, y: 2 } // same dist=4, normal target tile
    );
    const mistTel = computeShotTelemetry(
      testState,
      { ...attacker, x: 1, y: 2 },
      { ...defender, x: 4, y: 1 } // same dist=4, target in mist
    );

    assert.equal(baseTel.attackerVantage, false);
    assert.equal(baseTel.targetInMist, false);
    assert.equal(vantageTel.attackerVantage, true);
    assert.equal(vantageTel.hitChance, baseTel.hitChance + 15);
    assert.equal(vantageTel.critChance, baseTel.critChance + 10);

    assert.equal(mistTel.targetInMist, true);
    assert.equal(mistTel.hitChance, baseTel.hitChance - 15);
  });

  it('inflicts end-of-round hazard burn damage on units standing in Mustafar lava tiles and locks Turn-1 reroll on actions', () => {
    const state = createXcomSquadState(lore, {
      mode: 'ground_assault',
      difficulty: 'standard',
      mapId: 'mustafar_catwalks',
    });
    assert.equal(state.actionsTakenOnTurn1, false);

    // Taking Overwatch locks Turn-1 map reroll
    const afterOverwatch = setSquadOverwatch(state, 'ally_1');
    assert.equal(afterOverwatch.actionsTakenOnTurn1, true);

    // Place an allied unit onto a Mustafar hazard tile and end turn
    const hazardTile = state.tiles.flat().find((t) => t.terrain === 'hazard');
    assert.ok(hazardTile, 'Mustafar Catwalks includes hazard lava tiles');

    const staged = {
      ...state,
      units: state.units.map((u) =>
        u.id === 'ally_1' ? { ...u, x: hazardTile.x, y: hazardTile.y, hp: 10, maxHp: 10 } : u
      ),
    };

    const nextRound = endAlliedTurnAndRunEnemyPhase(staged, () => 0.99);
    const unitAfter = nextRound.units.find((u) => u.id === 'ally_1')!;
    assert.equal(unitAfter.hp, 8, 'Standing on hazard tile deals 2 burn damage at end of round');
    assert.ok(
      nextRound.recentEvents.some((ev) => ev.kind === 'hazard' && ev.actorId === 'ally_1'),
      'Hazard burn emits a hazard tactical event'
    );
  });
});

describe('Space Fleet RTS zone mechanics & full-map autoresolve stability', () => {
  const lore = getEraCombatLore('galactic_civil_war', 'rebel_alliance');

  it('drains shields inside Ion Nebula zones on Kaliida Ion Nebula', () => {
    const base = createSpaceRtsState(lore, {
      rankTier: 3,
      difficulty: 'standard',
      mapId: 'kaliida_ion_nebula',
    });
    assert.equal(base.mapId, 'kaliida_ion_nebula');
    const nebula = base.mapZones.find((z) => z.kind === 'nebula');
    assert.ok(nebula, 'Kaliida map contains an Ion Nebula zone');

    const staged = {
      ...base,
      units: base.units.map((u) =>
        u.isFlagship && u.side === 'allied'
          ? { ...u, x: nebula.x, y: nebula.y, hyperspaceTimer: 0, shield: 100, maxShield: 100 }
          : u.side === 'enemy'
            ? { ...u, x: 700, y: 390, fireCooldown: 99 }
            : { ...u, hyperspaceTimer: 0 }
      ),
    };

    const after = stepSpaceRtsTick(staged, 0.08, lore);
    const flagshipAfter = after.units.find((u) => u.isFlagship && u.side === 'allied')!;
    assert.ok(flagshipAfter.shield < 100, 'Ion Nebula actively drains unit shields');
  });

  it('captures Sensor Relay zones and awards +2.0 CP/s bonus generation on Kuat Shipyards', () => {
    const base = createSpaceRtsState(lore, {
      rankTier: 3,
      difficulty: 'standard',
      mapId: 'kuat_shipyards',
    });
    const relay = base.mapZones.find((z) => z.kind === 'relay');
    assert.ok(relay, 'Kuat Shipyards contains a Sensor Relay');

    let withRelay = {
      ...base,
      commandPoints: 10,
      units: base.units.map((u) =>
        u.isFlagship && u.side === 'allied'
          ? { ...u, x: relay.x, y: relay.y, moveTarget: { x: relay.x, y: relay.y }, hyperspaceTimer: 0 }
          : u.side === 'enemy'
            ? { ...u, x: 690, y: 380, hyperspaceTimer: 0 }
            : { ...u, x: 40, y: 40, hyperspaceTimer: 0 }
      ),
    };
    let withoutRelay = {
      ...base,
      commandPoints: 10,
      units: base.units.map((u) =>
        u.side === 'allied'
          ? { ...u, x: 40, y: 40, moveTarget: { x: 40, y: 40 }, hyperspaceTimer: 0 }
          : { ...u, x: 690, y: 380, hyperspaceTimer: 0 }
      ),
    };

    // Step 13 ticks of 0.08s (~1.04s simulated) to measure real +2.0 CP/s bonus
    for (let i = 0; i < 13; i += 1) {
      withRelay = stepSpaceRtsTick(withRelay, 0.08, lore);
      withoutRelay = stepSpaceRtsTick(withoutRelay, 0.08, lore);
    }
    assert.equal(withRelay.relayOwners[relay.id], 'allied');
    assert.ok(
      withRelay.commandPoints - withoutRelay.commandPoints >= 1.9,
      'Owned Sensor Relay adds +2.0 CP/s generation'
    );
  });

  it('occludes non-ion bolts crossing Asteroid zones on Hoth Asteroid Belt', () => {
    const base = createSpaceRtsState(lore, {
      rankTier: 3,
      difficulty: 'standard',
      mapId: 'hoth_asteroid_belt',
    });
    const asteroid = base.mapZones.find((z) => z.kind === 'asteroid');
    assert.ok(asteroid, 'Hoth Asteroid Belt contains Asteroid cover zones');

    const staged = {
      ...base,
      projectiles: [
        {
          id: 'proj_laser_blocked',
          side: 'allied' as const,
          kind: 'turbolaser' as const,
          x: asteroid.x - 10,
          y: asteroid.y,
          tx: asteroid.x + 80,
          ty: asteroid.y,
          vx: 160,
          vy: 0,
          color: '#38BDF8',
          damage: 25,
          bypassesShield: false,
          targetUnitId: 'enemy_flagship',
          targetHardpointId: null,
          life: 1.0,
          maxLife: 1.0,
        },
        {
          id: 'proj_ion_passes',
          side: 'allied' as const,
          kind: 'ion' as const,
          x: asteroid.x - 10,
          y: asteroid.y,
          tx: asteroid.x + 80,
          ty: asteroid.y,
          vx: 160,
          vy: 0,
          color: '#60A5FA',
          damage: 25,
          bypassesShield: false,
          targetUnitId: 'enemy_flagship',
          targetHardpointId: null,
          life: 1.0,
          maxLife: 1.0,
        },
      ],
    };

    const next = stepSpaceRtsTick(staged, 0.05, lore);
    assert.equal(
      next.projectiles.some((p) => p.id === 'proj_laser_blocked'),
      false,
      'Turbolaser bolt crossing asteroid rock is occluded'
    );
    assert.equal(
      next.projectiles.some((p) => p.id === 'proj_ion_passes'),
      true,
      'Ion projectile bypasses asteroid occlusion'
    );
  });

  it('auto-resolves cleanly across all 6 space maps without stalemating', () => {
    for (const sm of SPACE_COMBAT_MAPS) {
      const initial = createSpaceRtsState(lore, {
        rankTier: 3,
        difficulty: 'standard',
        mapId: sm.id,
      });
      const finalState = autoResolveSpaceRts(initial, lore);
      assert.equal(finalState.finished, true, `Auto-resolve completes cleanly on ${sm.id}`);
      assert.equal(finalState.mapId, sm.id);
    }
  });
});
