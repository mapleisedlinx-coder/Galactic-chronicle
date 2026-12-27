import type { RngFn } from '../enginePrimitives';
import type { CoverLevel, SquadUnit, TacticalActionEvent, XcomSquadState } from './model';
import { computeShotTelemetry, getReachableTiles } from './terrain';

export function finalizeWinLoss(state: XcomSquadState): XcomSquadState {
  const alliesAlive = state.units.filter((u) => u.side === 'allied' && u.alive).length;
  const enemiesAlive = state.units.filter((u) => u.side === 'enemy' && u.alive).length;
  if (enemiesAlive === 0) {
    return {
      ...state,
      finished: true,
      won: true,
      lastNote: 'SECTOR SECURED! All hostile formations neutralized.',
    };
  }
  if (alliesAlive === 0) {
    return {
      ...state,
      finished: true,
      won: false,
      lastNote: 'FORCE OVERRUN! Tactical evac beacon deployed.',
    };
  }
  return state;
}

function triggerOverwatchReactions(
  state: XcomSquadState,
  mover: SquadUnit,
  rng: RngFn
): XcomSquadState {
  const watchers = state.units.filter(
    (u) => u.alive && u.side !== mover.side && u.overwatching
  );
  if (watchers.length === 0) return state;

  let next = state;
  for (const w of watchers) {
    const curMover = next.units.find((u) => u.id === mover.id);
    if (!curMover || !curMover.alive) break;
    const tel = computeShotTelemetry(next, w, curMover);
    const owHitChance = Math.max(15, tel.hitChance - 10);
    const hit = rng() * 100 <= owHitChance;
    const dmg = hit
      ? w.damageMin + Math.floor(rng() * (w.damageMax - w.damageMin + 1))
      : 0;
    const updatedUnits = next.units.map((u) => {
      if (u.id === w.id) return { ...u, overwatching: false };
      if (u.id === curMover.id && hit) {
        const hp = Math.max(0, u.hp - dmg);
        return { ...u, hp, alive: hp > 0 };
      }
      return u;
    });
    const ev: TacticalActionEvent = {
      kind: 'overwatch_fire',
      actorId: w.id,
      fromX: w.x,
      fromY: w.y,
      toX: curMover.x,
      toY: curMover.y,
      hit,
      damage: dmg,
      text: hit
        ? `OVERWATCH! ${w.name} hit ${curMover.name} for ${dmg} DMG!`
        : `OVERWATCH! ${w.name} fired at ${curMover.name} — missed!`,
    };
    next = {
      ...next,
      units: updatedUnits,
      overwatchHits: next.overwatchHits + (hit && w.side === 'allied' ? 1 : 0),
      totalDamageDealt: next.totalDamageDealt + (hit && w.side === 'allied' ? dmg : 0),
      totalDamageTaken: next.totalDamageTaken + (hit && w.side === 'enemy' ? dmg : 0),
      highestSingleHit:
        hit && w.side === 'allied' ? Math.max(next.highestSingleHit, dmg) : next.highestSingleHit,
      alliedCasualties:
        next.alliedCasualties + (hit && curMover.side === 'allied' && curMover.hp - dmg <= 0 ? 1 : 0),
      lastNote: ev.text,
      recentEvents: [...next.recentEvents.slice(-7), ev],
    };
  }
  return finalizeWinLoss(next);
}

export function moveSquadUnit(
  state: XcomSquadState,
  unitId: string,
  destX: number,
  destY: number,
  rng: RngFn = Math.random
): XcomSquadState {
  if (state.finished) return state;
  const unit = state.units.find((u) => u.id === unitId && u.alive);
  if (!unit) return state;
  const reachable = getReachableTiles(state, unit);
  const slot = reachable.find((r) => r.x === destX && r.y === destY);
  if (!slot) return state;

  const movedUnit: SquadUnit = {
    ...unit,
    x: destX,
    y: destY,
    ap: Math.max(0, unit.ap - slot.apCost),
    overwatching: false,
  };

  const destTile = state.tiles[destY]?.[destX];
  const terrainSuffix =
    destTile?.terrain === 'vantage'
      ? ` — ${destTile.terrainLabel ?? 'High Ground'} (+15% Aim, +10% Crit)!`
      : destTile?.terrain === 'mist'
        ? ` — ${destTile.terrainLabel ?? 'Mist'} (-15% Enemy Hit)!`
        : destTile?.terrain === 'hazard'
          ? ` — WARNING: ${destTile.terrainLabel ?? 'Hazard'} burns at turn end!`
          : '.';

  const ev: TacticalActionEvent = {
    kind: 'move',
    actorId: unit.id,
    fromX: unit.x,
    fromY: unit.y,
    toX: destX,
    toY: destY,
    text: `${unit.name} ${slot.apCost === 2 ? 'dashed' : 'repositioned'} to (${destX + 1},${destY + 1})${terrainSuffix}`,
  };

  let next: XcomSquadState = {
    ...state,
    actionsTakenOnTurn1: true,
    units: state.units.map((u) => (u.id === unit.id ? movedUnit : u)),
    lastNote: ev.text,
    recentEvents: [...state.recentEvents.slice(-7), ev],
  };

  next = triggerOverwatchReactions(next, movedUnit, rng);
  return next;
}

export function fireSquadWeapon(
  state: XcomSquadState,
  attackerId: string,
  targetId: string,
  rng: RngFn = Math.random
): XcomSquadState {
  if (state.finished) return state;
  const attacker = state.units.find((u) => u.id === attackerId && u.alive);
  const target = state.units.find((u) => u.id === targetId && u.alive);
  if (!attacker || !target || attacker.ap <= 0 || attacker.side === target.side) return state;

  const tel = computeShotTelemetry(state, attacker, target);
  const hit = rng() * 100 <= tel.hitChance;
  const crit = hit && rng() * 100 <= tel.critChance;
  const baseDmg =
    attacker.damageMin + Math.floor(rng() * (attacker.damageMax - attacker.damageMin + 1));
  const dmg = hit ? baseDmg + (crit ? 3 : 0) : 0;

  const killed = hit && target.hp - dmg <= 0;
  const nextUnits = state.units.map((u) => {
    if (u.id === attacker.id) return { ...u, ap: 0, overwatching: false };
    if (u.id === target.id && hit) {
      const hp = Math.max(0, u.hp - dmg);
      return { ...u, hp, alive: hp > 0 };
    }
    return u;
  });

  const ev: TacticalActionEvent = {
    kind: 'fire',
    actorId: attacker.id,
    fromX: attacker.x,
    fromY: attacker.y,
    toX: target.x,
    toY: target.y,
    hit,
    crit,
    damage: dmg,
    text: hit
      ? `${attacker.name} ${crit ? 'FLANK CRIT' : 'hit'} ${target.name} for ${dmg} DMG${killed ? ' — DOWN!' : ''}`
      : `${attacker.name} fired (${tel.hitChance}%) at ${target.name} — GRAZED COVER!`,
  };

  const next: XcomSquadState = {
    ...state,
    actionsTakenOnTurn1: true,
    units: nextUnits,
    flanksLanded: state.flanksLanded + (hit && tel.flanked && attacker.side === 'allied' ? 1 : 0),
    alliedCasualties: state.alliedCasualties + (killed && target.side === 'allied' ? 1 : 0),
    totalDamageDealt: state.totalDamageDealt + (hit && attacker.side === 'allied' ? dmg : 0),
    totalDamageTaken: state.totalDamageTaken + (hit && attacker.side === 'enemy' ? dmg : 0),
    critsLanded: state.critsLanded + (hit && crit && attacker.side === 'allied' ? 1 : 0),
    critsTaken: state.critsTaken + (hit && crit && attacker.side === 'enemy' ? 1 : 0),
    highestSingleHit:
      hit && attacker.side === 'allied' ? Math.max(state.highestSingleHit, dmg) : state.highestSingleHit,
    lastNote: ev.text,
    recentEvents: [...state.recentEvents.slice(-7), ev],
  };
  return finalizeWinLoss(next);
}

export function setSquadOverwatch(state: XcomSquadState, unitId: string): XcomSquadState {
  const unit = state.units.find((u) => u.id === unitId && u.alive);
  if (!unit || unit.ap <= 0) return state;
  const ev: TacticalActionEvent = {
    kind: 'overwatch_set',
    actorId: unit.id,
    fromX: unit.x,
    fromY: unit.y,
    toX: unit.x,
    toY: unit.y,
    text: `${unit.name} locked Overwatch — will fire automatically on moving hostiles.`,
  };
  return {
    ...state,
    actionsTakenOnTurn1: true,
    units: state.units.map((u) => (u.id === unit.id ? { ...u, ap: 0, overwatching: true } : u)),
    lastNote: ev.text,
    recentEvents: [...state.recentEvents.slice(-7), ev],
  };
}

export function suppressTargetUnit(
  state: XcomSquadState,
  attackerId: string,
  targetId: string
): XcomSquadState {
  const attacker = state.units.find((u) => u.id === attackerId && u.alive);
  const target = state.units.find((u) => u.id === targetId && u.alive);
  if (!attacker || !target || attacker.ap <= 0) return state;
  const ev: TacticalActionEvent = {
    kind: 'suppress',
    actorId: attacker.id,
    fromX: attacker.x,
    fromY: attacker.y,
    toX: target.x,
    toY: target.y,
    text: `${attacker.name} pinned ${target.name} with Suppressing Fire (-25% Aim).`,
  };
  return {
    ...state,
    actionsTakenOnTurn1: true,
    units: state.units.map((u) => {
      if (u.id === attacker.id) return { ...u, ap: 0 };
      if (u.id === target.id) return { ...u, suppressed: true };
      return u;
    }),
    lastNote: ev.text,
    recentEvents: [...state.recentEvents.slice(-7), ev],
  };
}

export function throwThermalDetonator(
  state: XcomSquadState,
  throwerId: string,
  targetX: number,
  targetY: number
): XcomSquadState {
  const thrower = state.units.find((u) => u.id === throwerId && u.alive);
  if (!thrower || thrower.ap <= 0 || thrower.grenades <= 0) return state;

  let destroyedCover = 0;
  const nextTiles = state.tiles.map((row, y) =>
    row.map((tile, x) => {
      if (Math.abs(x - targetX) <= 1 && Math.abs(y - targetY) <= 1 && tile.obstacle !== 'none') {
        destroyedCover += 1;
        return { ...tile, obstacle: 'none' as CoverLevel, coverHp: 0, label: 'Rubble' };
      }
      return tile;
    })
  );

  let casualties = 0;
  let enemyDmgTotal = 0;
  let allyDmgTotal = 0;
  const nextUnits = state.units.map((u) => {
    if (u.id === thrower.id) {
      return { ...u, ap: 0, grenades: u.grenades - 1 };
    }
    if (u.alive && Math.abs(u.x - targetX) <= 1 && Math.abs(u.y - targetY) <= 1) {
      const hp = Math.max(0, u.hp - 4);
      const actual = Math.min(u.hp, 4);
      if (u.side === 'enemy') enemyDmgTotal += actual;
      else allyDmgTotal += actual;
      if (hp <= 0 && u.side === 'allied') casualties += 1;
      return { ...u, hp, alive: hp > 0 };
    }
    return u;
  });

  const ev: TacticalActionEvent = {
    kind: 'grenade',
    actorId: thrower.id,
    fromX: thrower.x,
    fromY: thrower.y,
    toX: targetX,
    toY: targetY,
    hit: true,
    damage: 4,
    text: `THERMAL DETONATOR! ${thrower.name} blasted (${targetX + 1},${targetY + 1}) for 4 AoE DMG & shattered ${destroyedCover} cover!`,
  };

  return finalizeWinLoss({
    ...state,
    actionsTakenOnTurn1: true,
    tiles: nextTiles,
    units: nextUnits,
    coverDestroyed: state.coverDestroyed + destroyedCover,
    alliedCasualties: state.alliedCasualties + casualties,
    totalDamageDealt: state.totalDamageDealt + enemyDmgTotal,
    totalDamageTaken: state.totalDamageTaken + allyDmgTotal,
    highestSingleHit: Math.max(state.highestSingleHit, enemyDmgTotal > 0 ? 4 : 0),
    lastNote: ev.text,
    recentEvents: [...state.recentEvents.slice(-7), ev],
  });
}

export function callGroundAssaultAirStrike(
  state: XcomSquadState,
  callerId: string,
  targetX: number,
  targetY: number,
  starfighterLabel = 'Close Air Support'
): XcomSquadState {
  const caller = state.units.find((u) => u.id === callerId && u.alive && u.side === 'allied');
  if (!caller || caller.ap <= 0 || state.airStrikesRemaining <= 0) return state;

  let destroyedCover = 0;
  const nextTiles = state.tiles.map((row, y) =>
    row.map((tile, x) => {
      if (Math.abs(x - targetX) <= 1 && Math.abs(y - targetY) <= 1 && tile.obstacle !== 'none') {
        destroyedCover += 1;
        return { ...tile, obstacle: 'none' as CoverLevel, coverHp: 0, label: 'Crater' };
      }
      return tile;
    })
  );

  let casualties = 0;
  let enemyDmgTotal = 0;
  const strikeDmg = 6;
  const nextUnits = state.units.map((u) => {
    if (u.id === caller.id) {
      return { ...u, ap: Math.max(0, u.ap - 1) };
    }
    if (u.alive && Math.abs(u.x - targetX) <= 1 && Math.abs(u.y - targetY) <= 1) {
      const hp = Math.max(0, u.hp - strikeDmg);
      if (u.side === 'enemy') enemyDmgTotal += Math.min(u.hp, strikeDmg);
      if (hp <= 0 && u.side === 'allied') casualties += 1;
      return { ...u, hp, alive: hp > 0 };
    }
    return u;
  });

  const ev: TacticalActionEvent = {
    kind: 'air_strike',
    actorId: caller.id,
    fromX: caller.x,
    fromY: caller.y,
    toX: targetX,
    toY: targetY,
    hit: true,
    crit: true,
    damage: strikeDmg,
    text: `ORBITAL AIR STRIKE! ${starfighterLabel} leveled (${targetX + 1},${targetY + 1}) for ${strikeDmg} AoE DMG & pulverized ${destroyedCover} cover!`,
  };

  return finalizeWinLoss({
    ...state,
    actionsTakenOnTurn1: true,
    tiles: nextTiles,
    units: nextUnits,
    airStrikesRemaining: state.airStrikesRemaining - 1,
    coverDestroyed: state.coverDestroyed + destroyedCover,
    alliedCasualties: state.alliedCasualties + casualties,
    totalDamageDealt: state.totalDamageDealt + enemyDmgTotal,
    critsLanded: state.critsLanded + (enemyDmgTotal > 0 ? 1 : 0),
    highestSingleHit: Math.max(state.highestSingleHit, enemyDmgTotal > 0 ? strikeDmg : 0),
    lastNote: ev.text,
    recentEvents: [...state.recentEvents.slice(-7), ev],
  });
}

export function useBactaMedkit(state: XcomSquadState, unitId: string): XcomSquadState {
  const unit = state.units.find((u) => u.id === unitId && u.alive);
  if (!unit || unit.ap <= 0 || unit.medkits <= 0) return state;
  const healCap = state.bactaHealAmount ?? 4;
  const healed = Math.min(unit.maxHp, unit.hp + healCap);
  const delta = healed - unit.hp;
  const ev: TacticalActionEvent = {
    kind: 'medkit',
    actorId: unit.id,
    fromX: unit.x,
    fromY: unit.y,
    toX: unit.x,
    toY: unit.y,
    damage: delta,
    text: `${unit.name} applied Bacta Stim (+${delta} HP).`,
  };
  return {
    ...state,
    actionsTakenOnTurn1: true,
    units: state.units.map((u) =>
      u.id === unit.id ? { ...u, hp: healed, ap: Math.max(0, u.ap - 1), medkits: u.medkits - 1 } : u
    ),
    totalRestored: state.totalRestored + delta,
    lastNote: ev.text,
    recentEvents: [...state.recentEvents.slice(-7), ev],
  };
}
