import type { ResolvedEraCombatLore } from '../eraLoreProfile';
import type { EawHardpointId, EawPowerMode } from '../empireAtWarEngine';
import { resolveSpaceDifficultyConfig } from '../combatEchelons';
import { getFlagshipUnit, getHardpointWorldPos, getPopCost, makeFleetUnit, nextId } from './units';
import type {
  FleetFormationId,
  SpaceRtsEvent,
  SpaceRtsIncomingAlert,
  SpaceRtsProjectile,
  SpaceRtsState,
  SpaceRtsUnit,
  SpaceRtsUnitClass,
} from './units';
import { callRtsReinforcement, fireConcentratedFleetBarrage } from './orders';

function getEffectiveDamage(
  attacker: SpaceRtsUnit,
  target: SpaceRtsUnit,
  powerMode: EawPowerMode,
  formation: FleetFormationId,
  shieldsHpDestroyed: boolean
): number {
  let dmg = attacker.damage;
  if (attacker.side === 'allied') {
    if (powerMode === 'weapons') dmg *= 1.25;
    if (formation === 'wedge') dmg *= 1.15;
    else if (formation === 'broadside' && (attacker.unitClass === 'capital' || attacker.unitClass === 'frigate')) {
      dmg *= 1.22;
    } else if (formation === 'swarm' && (attacker.unitClass === 'fighter' || attacker.unitClass === 'bomber')) {
      dmg *= 1.18;
    } else if (formation === 'screen' && attacker.unitClass === 'corvette' && (target.unitClass === 'fighter' || target.unitClass === 'bomber')) {
      dmg *= 1.25;
    }
  }

  // Star Wars: Empire at War rock-paper-scissors combat multipliers
  if (attacker.unitClass === 'corvette' && (target.unitClass === 'fighter' || target.unitClass === 'bomber')) {
    dmg *= 1.85;
  } else if (attacker.unitClass === 'fighter' && (target.unitClass === 'fighter' || target.unitClass === 'bomber')) {
    dmg *= 1.45;
  } else if (attacker.unitClass === 'bomber' && (target.unitClass === 'capital' || target.unitClass === 'frigate')) {
    dmg *= 1.9;
  } else if (attacker.unitClass === 'capital' && target.unitClass === 'fighter') {
    dmg *= 0.55;
  }

  if (target.side === 'enemy' && target.unitClass === 'capital' && shieldsHpDestroyed) {
    dmg *= 1.3;
  }
  return Math.max(2, Math.round(dmg));
}

function pickAutoTarget(unit: SpaceRtsUnit, allUnits: SpaceRtsUnit[]): SpaceRtsUnit | null {
  const enemies = allUnits.filter((u) => u.side !== unit.side && u.alive);
  if (enemies.length === 0) return null;

  return enemies.reduce((best, cand) => {
    const scoreTarget = (t: SpaceRtsUnit) => {
      const dist = Math.hypot(t.x - unit.x, t.y - unit.y);
      const woundedBonus =
        unit.side === 'enemy' ? (1 - t.hp / Math.max(1, t.maxHp)) * -110 : (1 - t.hp / Math.max(1, t.maxHp)) * -45;
      const rolePref =
        (unit.unitClass === 'bomber' && (t.unitClass === 'capital' || t.unitClass === 'frigate') ? -155 : 0) +
        ((unit.unitClass === 'corvette' || unit.unitClass === 'fighter') &&
        (t.unitClass === 'fighter' || t.unitClass === 'bomber')
          ? -135
          : 0) +
        (unit.side === 'enemy' && unit.unitClass === 'frigate' && (t.unitClass === 'frigate' || t.unitClass === 'bomber')
          ? -95
          : 0);
      return dist + rolePref + woundedBonus;
    };
    return scoreTarget(cand) < scoreTarget(best) ? cand : best;
  });
}

/**
 * Advances the entire Real-Time Space RTS simulation by `dt` seconds.
 */
export function stepSpaceRtsTick(
  state: SpaceRtsState,
  rawDt: number,
  lore: ResolvedEraCombatLore
): SpaceRtsState {
  if (state.finished || state.paused) return state;
  const dt = Math.min(0.08, Math.max(0.001, rawDt)) * state.speedMultiplier;

  const events: SpaceRtsEvent[] = [];
  const hardpoints = state.enemyHardpoints.map((h) => ({ ...h }));
  const hasHardpoints = hardpoints.length > 0;
  const shieldsDestroyed = hasHardpoints ? (hardpoints.find((h) => h.id === 'shields')?.destroyed ?? false) : false;
  const turboDestroyed = hasHardpoints ? (hardpoints.find((h) => h.id === 'turbolasers')?.destroyed ?? false) : false;
  const hangarDestroyed = hasHardpoints ? (hardpoints.find((h) => h.id === 'hangar')?.destroyed ?? false) : false;
  const enginesDestroyed = hasHardpoints ? (hardpoints.find((h) => h.id === 'engines')?.destroyed ?? false) : false;

  let totalDamageDealt = state.totalDamageDealt;
  let totalDamageTaken = state.totalDamageTaken;
  let totalShieldsRestored = state.totalShieldsRestored;
  let hardpointsDestroyed = state.hardpointsDestroyed;
  let enemyShipsDestroyed = state.enemyShipsDestroyed;
  let alliedShipsLost = state.alliedShipsLost;
  let highestSingleHit = state.highestSingleHit;
  let lastCallout = state.lastCallout;
  let popUsed = state.popUsed;
  let focusedHardpointId = state.focusedHardpointId;

  const units = state.units.map((u) => ({ ...u }));
  const projectiles: SpaceRtsProjectile[] = [];

  const enemyLeadId = getFlagshipUnit(units, 'enemy')?.id;

  const mapZones = state.mapZones ?? [];
  const nextRelayOwners: Record<string, 'allied' | 'enemy' | 'neutral'> = {
    ...(state.relayOwners ?? {}),
  };
  const nextPylonCooldowns: Record<string, number> = {
    ...(state.pylonCooldowns ?? {}),
  };

  // 1. Advance projectiles and apply impacts (including asteroid/debris/pylon occlusion)
  for (const p of state.projectiles) {
    const nextLife = p.life - dt;
    const nx = p.x + p.vx * dt;
    const ny = p.y + p.vy * dt;

    // Check if projectile strikes solid asteroid core, wreckage hulk, or shield pylon
    let occluded = false;
    if (p.kind !== 'ion') {
      for (const z of mapZones) {
        if (z.kind === 'asteroid' || z.kind === 'debris' || z.kind === 'defense_pylon') {
          const coreR = z.radius * 0.52;
          if (Math.hypot(nx - z.x, ny - z.y) <= coreR) {
            occluded = true;
            events.push({ kind: 'hit', x: nx, y: ny, color: '#94A3B8' });
            break;
          }
        }
      }
    }
    if (occluded) continue;

    if (nextLife <= 0) {
      const target = units.find((u) => u.id === p.targetUnitId && u.alive);
      if (target) {
        let remainingDmg = p.damage;

        const canUseShield =
          !p.bypassesShield &&
          !(target.side === 'enemy' && target.unitClass === 'capital' && target.id === enemyLeadId && shieldsDestroyed);

        let shieldAbsorbed = false;
        if (canUseShield && target.shield > 0) {
          const absorbed = Math.min(target.shield, remainingDmg);
          target.shield -= absorbed;
          remainingDmg -= absorbed;
          shieldAbsorbed = absorbed > 0;
        }

        if (remainingDmg > 0) {
          target.hp = Math.max(0, target.hp - remainingDmg);
        }

        // Apply direct damage to targeted enemy lead Capital Ship Hardpoint
        if (hasHardpoints && target.side === 'enemy' && target.unitClass === 'capital' && target.id === enemyLeadId) {
          const hpId = p.targetHardpointId ?? focusedHardpointId;
          const hp = hardpoints.find((h) => h.id === hpId && !h.destroyed);
          if (hp) {
            const baseHpFactor = p.kind === 'torpedo' || p.kind === 'ion' ? 1.15 : 0.72;
            const hpDmg = Math.round(p.damage * baseHpFactor * (state.aceHardpointMult ?? 1));
            hp.hp = Math.max(0, hp.hp - hpDmg);
            if (hp.hp <= 0) {
              hp.destroyed = true;
              hardpointsDestroyed += 1;
              const hpPos = getHardpointWorldPos(target, hp);
              events.push({
                kind: 'hardpoint_destroyed',
                x: hpPos.x,
                y: hpPos.y,
                color: '#FDE047',
                text: `${hp.label.toUpperCase()} DESTROYED!`,
              });
              lastCallout = `${hp.label} DESTROYED! ${hp.effectText}.`;
              if (hp.id === 'shields') {
                target.shield = 0;
              }
              const nextHp = hardpoints.find((h) => !h.destroyed);
              if (nextHp) focusedHardpointId = nextHp.id;
            }
          }
        }

        if (p.side === 'allied') {
          totalDamageDealt += p.damage;
          if (p.damage > highestSingleHit) highestSingleHit = p.damage;
        } else {
          totalDamageTaken += p.damage;
        }

        const impactAngle = Math.atan2(p.y - target.y, p.x - target.x);
        events.push({
          kind: 'hit',
          x: nx,
          y: ny,
          color: shieldAbsorbed ? '#38BDF8' : p.color,
          targetUnitId: target.id,
          shieldAbsorbed,
          impactAngle,
        });

        if (target.hp <= 0) {
          target.alive = false;
          events.push({
            kind: 'explosion',
            x: target.x,
            y: target.y,
            color: target.side === 'enemy' ? '#FB923C' : '#F87171',
            text: `${target.name.toUpperCase()} LOST`,
          });
          if (target.side === 'enemy') {
            enemyShipsDestroyed += 1;
          } else {
            alliedShipsLost += 1;
            const popBack = getPopCost(target.unitClass);
            popUsed = Math.max(0, popUsed - popBack);
          }
        }
      }
      continue;
    }

    projectiles.push({ ...p, x: nx, y: ny, life: nextLife });
  }

  // 1b. Space Map Zone Ticks: Orbital Relay Control & Defense Pylon Pulses
  let bonusAlliedCpRate = 0;
  for (const z of mapZones) {
    if (z.kind === 'relay') {
      let alliedNear = 0;
      let enemyNear = 0;
      const capR = z.radius * 1.45;
      for (const u of units) {
        if (!u.alive) continue;
        if (Math.hypot(u.x - z.x, u.y - z.y) <= capR) {
          if (u.side === 'allied') alliedNear += 1;
          else enemyNear += 1;
        }
      }
      if (alliedNear > enemyNear) {
        nextRelayOwners[z.id] = 'allied';
      } else if (enemyNear > alliedNear) {
        nextRelayOwners[z.id] = 'enemy';
      }
      if (nextRelayOwners[z.id] === 'allied') {
        bonusAlliedCpRate += 2.0;
      }
    } else if (z.kind === 'defense_pylon') {
      const nextCd = Math.max(0, (nextPylonCooldowns[z.id] ?? 2.4) - dt);
      if (nextCd <= 0) {
        // Pylon fires a defensive ion pulse at the nearest ship inside perimeter
        let nearest: SpaceRtsUnit | null = null;
        let bestD = z.radius * 2.7;
        for (const u of units) {
          if (!u.alive) continue;
          const d = Math.hypot(u.x - z.x, u.y - z.y);
          if (d < bestD) {
            bestD = d;
            nearest = u;
          }
        }
        if (nearest) {
          const dx = nearest.x - z.x;
          const dy = nearest.y - z.y;
          const norm = Math.max(1, Math.hypot(dx, dy));
          const speed = 290;
          projectiles.push({
            id: nextId('pylon'),
            side: nearest.side === 'allied' ? 'enemy' : 'allied',
            kind: 'ion',
            x: z.x,
            y: z.y,
            tx: nearest.x,
            ty: nearest.y,
            vx: (dx / norm) * speed,
            vy: (dy / norm) * speed,
            color: '#2DD4BF',
            damage: 7,
            bypassesShield: false,
            targetUnitId: nearest.id,
            targetHardpointId: null,
            life: norm / speed,
            maxLife: norm / speed,
          });
          nextPylonCooldowns[z.id] = 3.4;
        } else {
          nextPylonCooldowns[z.id] = 0.6;
        }
      } else {
        nextPylonCooldowns[z.id] = nextCd;
      }
    }
  }

  // 2. Unit movement, scarcer shield regeneration, map-zone effects, smarter enemy AI, and firing
  const diffCfg = resolveSpaceDifficultyConfig(state.difficulty ?? 'standard');
  const shieldRegenMult =
    (state.powerMode === 'shields' ? 1.9 : 1.0) *
    (state.formation === 'screen' ? 1.15 : 1.0) *
    diffCfg.alliedShieldRegenScale;
  const baseSpeedMult =
    (state.powerMode === 'engines' ? 1.3 : 1.0) * (state.formation === 'wedge' ? 1.1 : 1.0);
  const unownedEnemyRelays = mapZones.filter(
    (z) => z.kind === 'relay' && nextRelayOwners[z.id] !== 'enemy'
  );
  let relayRaidersAssigned = 0;

  for (const u of units) {
    if (!u.alive) continue;
    if (u.hyperspaceTimer > 0) {
      u.hyperspaceTimer = Math.max(0, u.hyperspaceTimer - dt);
    }

    // Evaluate environmental space zones on this unit
    let inIonNebula = false;
    let zoneSpeedMult = 1.0;
    for (const z of mapZones) {
      const distZ = Math.hypot(u.x - z.x, u.y - z.y);
      if (z.kind === 'nebula' && distZ <= z.radius) {
        inIonNebula = true;
      } else if (z.kind === 'asteroid' && distZ <= z.radius + u.radius * 0.5) {
        if (u.unitClass === 'capital' || u.unitClass === 'frigate') {
          zoneSpeedMult = Math.min(zoneSpeedMult, 0.7);
        }
      } else if (z.kind === 'gravity' && distZ <= z.radius * 1.35 && distZ > 12) {
        const pullStrength = (u.unitClass === 'fighter' || u.unitClass === 'bomber' ? 14 : 9) * dt;
        const gx = (z.x - u.x) / distZ;
        const gy = (z.y - u.y) / distZ;
        u.x = Math.max(36, Math.min(state.width - 36, u.x + gx * pullStrength - gy * pullStrength * 0.55));
        u.y = Math.max(30, Math.min(state.height - 30, u.y + gy * pullStrength + gx * pullStrength * 0.55));
        if ((u.unitClass === 'fighter' || u.unitClass === 'bomber') && distZ >= z.radius * 0.55) {
          zoneSpeedMult = Math.max(zoneSpeedMult, 1.35);
        }
      }
    }

    const allowShieldRegen =
      !inIonNebula &&
      u.maxShield > 0 &&
      !(u.side === 'enemy' && u.unitClass === 'capital' && u.id === enemyLeadId && shieldsDestroyed);
    if (inIonNebula && u.shield > 0) {
      u.shield = Math.max(0, u.shield - 6.5 * dt);
    } else if (allowShieldRegen && u.shield < u.maxShield) {
      const regen =
        (u.unitClass === 'capital' ? 3.0 : 1.35) * (u.side === 'allied' ? shieldRegenMult : 0.95) * dt;
      const before = u.shield;
      u.shield = Math.min(u.maxShield, u.shield + regen);
      if (u.side === 'allied') totalShieldsRestored += u.shield - before;
    }

    let target = u.targetUnitId
      ? units.find((t) => t.id === u.targetUnitId && t.alive) ?? null
      : null;
    if (!target) {
      target = pickAutoTarget(u, units);
    }

    let destX: number | null = null;
    let destY: number | null = null;
    let stopDist = 10;

    if (u.moveTarget) {
      destX = u.moveTarget.x;
      destY = u.moveTarget.y;
      stopDist = 10;
    } else if (
      u.side === 'enemy' &&
      (u.unitClass === 'corvette' || u.unitClass === 'fighter') &&
      unownedEnemyRelays.length > 0 &&
      relayRaidersAssigned < 2
    ) {
      // Smarter Enemy AI: fast escorts actively contest neutral/allied Orbital Relays
      const relay = unownedEnemyRelays[relayRaidersAssigned % unownedEnemyRelays.length];
      relayRaidersAssigned += 1;
      destX = relay.x;
      destY = relay.y;
      stopDist = Math.max(14, relay.radius * 0.55);
    } else if (u.unitClass === 'capital') {
      if (!(u.side === 'enemy' && u.id === enemyLeadId && enginesDestroyed)) {
        destX = u.side === 'allied' ? 114 : state.width - 118;
        const offsetPhase = u.isFlagship ? 0 : 1.4;
        destY =
          (u.isFlagship ? state.height * 0.5 : Math.min(state.height - 65, Math.max(65, u.y))) +
          Math.sin(state.elapsed * 0.45 + offsetPhase + (u.side === 'allied' ? 0 : 1.8)) * 42;
        stopDist = 6;
      }
    } else if (target) {
      destX = target.x;
      destY = target.y;
      // Enemy bombers & fighters flank slightly around central obstacles instead of flying straight in
      if (u.side === 'enemy' && (u.unitClass === 'bomber' || u.unitClass === 'fighter')) {
        const flankOffset = (u.y < state.height * 0.5 ? -1 : 1) * 38;
        if (Math.hypot(target.x - u.x, target.y - u.y) > u.range * 0.85) {
          destY = Math.max(36, Math.min(state.height - 36, target.y + flankOffset));
        }
      }
      const rangeBoost = u.side === 'allied' && state.formation === 'broadside' && u.unitClass === 'frigate' ? 1.1 : 1;
      stopDist = Math.max(u.range * rangeBoost * 0.72, u.radius + target.radius + 30);
    }

    if (destX !== null && destY !== null) {
      const dx = destX - u.x;
      const dy = destY - u.y;
      const dist = Math.hypot(dx, dy);
      if (dist > stopDist) {
        const swarmBonus =
          u.side === 'allied' && state.formation === 'swarm' && (u.unitClass === 'fighter' || u.unitClass === 'bomber')
            ? 1.25
            : 1.0;
        const effSpeed = u.speed * zoneSpeedMult * (u.side === 'allied' ? baseSpeedMult * swarmBonus : 1.0);
        u.vx = (dx / dist) * effSpeed;
        u.vy = (dy / dist) * effSpeed;
        u.x = Math.max(36, Math.min(state.width - 36, u.x + u.vx * dt));
        u.y = Math.max(30, Math.min(state.height - 30, u.y + u.vy * dt));
        u.angle = Math.atan2(dy, dx);
      } else {
        u.vx = 0;
        u.vy = 0;
        if (u.moveTarget) u.moveTarget = null;
        if (target) {
          if (u.unitClass === 'fighter' || u.unitClass === 'bomber') {
            const orbitAngle = Math.atan2(u.y - target.y, u.x - target.x) + dt * 1.15;
            const orbitR = stopDist;
            u.x = Math.max(36, Math.min(state.width - 36, target.x + Math.cos(orbitAngle) * orbitR));
            u.y = Math.max(30, Math.min(state.height - 30, target.y + Math.sin(orbitAngle) * orbitR));
            u.angle = Math.atan2(target.y - u.y, target.x - u.x);
          } else {
            u.angle = Math.atan2(target.y - u.y, target.x - u.x);
          }
        }
      }
    }

    const fireRateMult = u.side === 'enemy' && u.unitClass === 'capital' && u.id === enemyLeadId && turboDestroyed ? 0.52 : 1.0;
    u.fireCooldown = Math.max(0, u.fireCooldown - dt * fireRateMult);

    if (target && u.fireCooldown <= 0) {
      let aimX = target.x;
      let aimY = target.y;
      let hpId: EawHardpointId | null = null;
      if (hasHardpoints && u.side === 'allied' && target.unitClass === 'capital' && target.id === enemyLeadId) {
        const wantedHp =
          hardpoints.find((h) => h.id === (u.targetHardpointId ?? focusedHardpointId) && !h.destroyed) ??
          hardpoints.find((h) => !h.destroyed) ??
          null;
        if (wantedHp) {
          const hpPos = getHardpointWorldPos(target, wantedHp);
          aimX = hpPos.x;
          aimY = hpPos.y;
          hpId = wantedHp.id;
        }
      }

      const targetInNebula = mapZones.some(
        (z) => z.kind === 'nebula' && Math.hypot(target.x - z.x, target.y - z.y) <= z.radius
      );
      const nebulaRangeMult = inIonNebula || targetInNebula ? 0.78 : 1.0;
      const rangeBonus =
        (u.side === 'allied' && state.formation === 'broadside' && (u.unitClass === 'capital' || u.unitClass === 'frigate')
          ? 1.1
          : 1.0) * nebulaRangeMult;
      const dist = Math.hypot(aimX - u.x, aimY - u.y);
      if (dist <= u.range * rangeBonus + target.radius) {
        u.fireCooldown = u.fireInterval * (0.9 + Math.random() * 0.2);
        const dmg = getEffectiveDamage(u, target, state.powerMode, state.formation, shieldsDestroyed);
        const isTorpedo = u.unitClass === 'bomber';
        const projSpeed = isTorpedo ? 175 : u.unitClass === 'capital' ? 230 : 280;
        const dx = aimX - u.x;
        const dy = aimY - u.y;
        const norm = Math.max(1, Math.hypot(dx, dy));

        projectiles.push({
          id: nextId('proj'),
          side: u.side,
          kind: isTorpedo ? 'torpedo' : u.unitClass === 'capital' || u.unitClass === 'frigate' ? 'turbolaser' : 'laser',
          x: u.x,
          y: u.y,
          tx: aimX,
          ty: aimY,
          vx: (dx / norm) * projSpeed,
          vy: (dy / norm) * projSpeed,
          color: isTorpedo ? '#38BDF8' : u.side === 'allied' ? lore.allied.boltColor : lore.enemy.boltColor,
          damage: dmg,
          bypassesShield: isTorpedo,
          targetUnitId: target.id,
          targetHardpointId: hpId,
          life: norm / projSpeed,
          maxLife: norm / projSpeed,
        });
      }
    }
  }

  // 3. Enemy Hangar Bay fighter launches, Hyperspace Reinforcements & Coordinated Broadside Salvos
  let enemyHangarTimer = state.enemyHangarTimer - dt;
  const enemyCap = units.find((u) => u.side === 'enemy' && u.unitClass === 'capital' && u.alive);
  const enemySmallCount = units.filter(
    (u) => u.side === 'enemy' && u.alive && (u.unitClass === 'fighter' || u.unitClass === 'bomber')
  ).length;
  if (enemyCap && !hangarDestroyed && enemyHangarTimer <= 0 && enemySmallCount < diffCfg.enemyHangarMaxSmall) {
    enemyHangarTimer = diffCfg.enemyHangarInterval;
    const spawned = makeFleetUnit(
      'enemy',
      enemySmallCount % 2 === 0 ? 'fighter' : 'bomber',
      enemyCap.x - 42,
      enemyCap.y + (Math.random() - 0.5) * 60,
      lore,
      diffCfg.enemyStatScale
    );
    units.push(spawned);
    lastCallout = `Hostile Hangar Bay scrambled ${spawned.name}! Destroy the Hangar hardpoint to stop waves.`;
  }

  let enemyReinforceTimer = state.enemyReinforceTimer - dt;
  let enemyReinforcementsLeft = state.enemyReinforcementsLeft;
  let reinforcementArrivedNow = false;
  if (enemyReinforcementsLeft > 0 && enemyReinforceTimer <= 0 && units.some((u) => u.side === 'enemy' && u.alive)) {
    enemyReinforcementsLeft -= 1;
    enemyReinforceTimer = 22.0;
    reinforcementArrivedNow = true;
    const rx = state.width - 78;
    const ry = 76 + Math.random() * (state.height - 152);
    const reinforceClass: SpaceRtsUnitClass =
      state.rankTier >= 14 ? 'frigate' : state.rankTier <= 6 ? 'fighter' : 'corvette';
    const escort = makeFleetUnit('enemy', reinforceClass, rx, ry, lore, diffCfg.enemyStatScale, 0.75);
    units.push(escort);
    events.push({
      kind: 'hyperspace',
      x: rx,
      y: ry,
      color: '#F87171',
      text: `HOSTILE ${escort.name.toUpperCase()}`,
    });
    lastCallout = `Warning: Hostile ${escort.name} dropped out of hyperspace!`;
  }

  let enemyBroadsideTimer = (state.enemyBroadsideTimer ?? diffCfg.enemyBroadsideCooldown * 1.25) - dt;
  if (enemyCap && !turboDestroyed && enemyBroadsideTimer <= 0) {
    enemyBroadsideTimer = diffCfg.enemyBroadsideCooldown * 1.25;
    const alliedTargets = units.filter((u) => u.side === 'allied' && u.alive);
    const flagshipTarget =
      alliedTargets.find((u) => u.isFlagship || u.unitClass === 'capital') ?? alliedTargets[0];
    if (flagshipTarget) {
      const boltCount = state.rankTier >= 14 ? 4 : 3;
      for (let b = 0; b < boltCount; b += 1) {
        const tgt = alliedTargets[b % alliedTargets.length] ?? flagshipTarget;
        const dx = tgt.x - enemyCap.x;
        const dy = tgt.y - enemyCap.y;
        const norm = Math.max(1, Math.hypot(dx, dy));
        const speed = 235;
        projectiles.push({
          id: nextId('enemy_salvo'),
          side: 'enemy',
          kind: 'turbolaser',
          x: enemyCap.x - 16,
          y: enemyCap.y + (b - (boltCount - 1) / 2) * 14,
          tx: tgt.x,
          ty: tgt.y,
          vx: (dx / norm) * speed,
          vy: (dy / norm) * speed,
          color: '#FB923C',
          damage: Math.round(14 * diffCfg.enemyStatScale),
          bypassesShield: false,
          targetUnitId: tgt.id,
          targetHardpointId: null,
          life: norm / speed,
          maxLife: norm / speed,
        });
      }
      events.push({
        kind: 'barrage',
        x: enemyCap.x,
        y: enemyCap.y,
        color: '#FB923C',
        text: 'HOSTILE BROADSIDE!',
      });
      lastCallout = `ALERT! ${enemyCap.name} unleashed a Heavy Broadside Salvo!`;
    }
  }

  // 3b. Build 3-second advance tactical threat telegraphs so the player always sees attacks coming
  const incomingAlerts: SpaceRtsIncomingAlert[] = [];
  if (enemyCap && !turboDestroyed && enemyBroadsideTimer > 0 && enemyBroadsideTimer <= 3.0) {
    incomingAlerts.push({
      id: 'alert_broadside',
      kind: 'broadside',
      label: `${enemyCap.name} Broadside Salvo`,
      countdownSec: enemyBroadsideTimer,
      x: enemyCap.x,
      y: enemyCap.y,
      color: '#FB923C',
    });
  }
  if (enemyReinforcementsLeft > 0 && enemyReinforceTimer > 0 && enemyReinforceTimer <= 3.0) {
    incomingAlerts.push({
      id: 'alert_reinforce',
      kind: 'reinforcement',
      label: 'Hostile Hyperspace Reinforcements',
      countdownSec: enemyReinforceTimer,
      x: state.width - 78,
      y: state.height * 0.5,
      color: '#F87171',
    });
  }

  // 4. Victory / Defeat Check (supports single-ship Tiers 1-8 and Multi-Capital Grand Armadas)
  const hadAlliedCapital = units.some((u) => u.side === 'allied' && u.unitClass === 'capital');
  const hadEnemyCapital = units.some((u) => u.side === 'enemy' && u.unitClass === 'capital');

  const alliedAlive = hadAlliedCapital
    ? units.some((u) => u.side === 'allied' && u.unitClass === 'capital' && u.alive)
    : units.some((u) => u.side === 'allied' && u.alive);

  const enemyCapAlive = units.some((u) => u.side === 'enemy' && u.unitClass === 'capital' && u.alive);
  const anyEnemyAlive = units.some((u) => u.side === 'enemy' && u.alive);
  const allHardpointsGone = hasHardpoints && hardpoints.every((h) => h.destroyed);

  let finished = false;
  let won = false;
  if ((hadEnemyCapital && (!enemyCapAlive || allHardpointsGone)) || (!hadEnemyCapital && !anyEnemyAlive)) {
    finished = true;
    won = true;
    for (const u of units) {
      if (u.side === 'enemy' && u.unitClass === 'capital') u.alive = false;
    }
    lastCallout = `VICTORY! ${lore.allied.factionName} ${state.echelonLabel} controls orbital space!`;
  } else if (!alliedAlive) {
    finished = true;
    won = false;
    lastCallout = `${state.echelonLabel} LOST! Surviving squadrons jumping to emergency rally point.`;
  }

  // 4b. Auto-Pause on Major Tactical Shifts (if enabled & battle still active)
  let nextPaused: boolean = state.paused;
  let nextPauseReason = state.pauseReason;
  let flagshipLowShieldAlerted = state.flagshipLowShieldAlerted ?? false;
  if (!finished && state.autoPauseOnAlerts) {
    const allyLeadNow = getFlagshipUnit(units, 'allied');
    const shieldLowNow =
      Boolean(allyLeadNow && allyLeadNow.alive && allyLeadNow.maxShield > 0 && allyLeadNow.shield <= allyLeadNow.maxShield * 0.25);

    if (hardpointsDestroyed > state.hardpointsDestroyed) {
      nextPaused = true;
      nextPauseReason = 'HARDPOINT DESTROYED — Redirect your fleet to the next target, then Resume.';
    } else if (reinforcementArrivedNow) {
      nextPaused = true;
      nextPauseReason = 'HOSTILE REINFORCEMENTS ARRIVED — Re-assign escorts or focus fire, then Resume.';
    } else if (shieldLowNow && !flagshipLowShieldAlerted) {
      flagshipLowShieldAlerted = true;
      nextPaused = true;
      nextPauseReason = 'FLAGSHIP SHIELDS BELOW 25% — Shift Power to Shields or trigger Shield Overcharge!';
    }
  }

  const liveSelected = state.selectedUnitIds.filter((id) =>
    units.some((u) => u.id === id && u.alive)
  );

  return {
    ...state,
    elapsed: state.elapsed + dt,
    paused: nextPaused,
    pauseReason: nextPauseReason,
    flagshipLowShieldAlerted,
    incomingAlerts,
    commandPoints: Math.min(
      state.maxCommandPoints,
      state.commandPoints + dt * (5.2 + bonusAlliedCpRate + (state.aceCpRateBonus ?? 0))
    ),
    relayOwners: nextRelayOwners,
    pylonCooldowns: nextPylonCooldowns,
    popUsed,
    units,
    projectiles,
    enemyHardpoints: hardpoints,
    selectedUnitIds: liveSelected,
    focusedHardpointId,
    barrageCooldown: Math.max(0, state.barrageCooldown - dt),
    ionCooldown: Math.max(0, state.ionCooldown - dt),
    torpedoRunCooldown: Math.max(0, state.torpedoRunCooldown - dt),
    shieldOverchargeCooldown: Math.max(0, state.shieldOverchargeCooldown - dt),
    enemyHangarTimer,
    enemyReinforceTimer,
    enemyReinforcementsLeft,
    enemyBroadsideTimer,
    finished,
    won,
    totalDamageDealt,
    totalDamageTaken,
    totalShieldsRestored,
    hardpointsDestroyed,
    enemyShipsDestroyed,
    alliedShipsLost,
    highestSingleHit,
    lastCallout,
    pendingEvents: events,
  };
}

/**
 * Fast-forwards an active Space RTS battle cleanly for Quick Play.
 */
export function autoResolveSpaceRts(
  state: SpaceRtsState,
  lore: ResolvedEraCombatLore
): SpaceRtsState {
  let cur: SpaceRtsState = {
    ...state,
    paused: false,
    pauseReason: null,
    autoPauseOnAlerts: false,
    speedMultiplier: 2,
  };
  let guard = 0;
  while (!cur.finished && guard < 1200) {
    if (cur.barrageCooldown <= 0) {
      cur = fireConcentratedFleetBarrage(cur, lore).state;
    }
    if (cur.commandPoints >= 40 && cur.popUsed + 2 <= cur.popCap) {
      cur = callRtsReinforcement(cur, 'bomber', lore).state;
    }
    cur = stepSpaceRtsTick(cur, 0.08, lore);
    guard += 1;
  }
  if (!cur.finished) {
    const allyLead = getFlagshipUnit(cur.units, 'allied');
    const enemyLead = getFlagshipUnit(cur.units, 'enemy');
    const allyPct = allyLead && allyLead.maxHp > 0 ? allyLead.hp / allyLead.maxHp : 0;
    const enemyPct = enemyLead && enemyLead.maxHp > 0 ? enemyLead.hp / enemyLead.maxHp : 0;
    const won = allyPct >= enemyPct;
    return {
      ...cur,
      finished: true,
      won,
      lastCallout: won
        ? `Fleet superiority secured over ${lore.enemy.factionName}!`
        : `Hostile battle group forced an orbital withdrawal.`,
    };
  }
  return cur;
}
