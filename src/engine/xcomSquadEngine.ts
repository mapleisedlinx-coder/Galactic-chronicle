import type { ResolvedEraCombatLore } from './eraLoreProfile';
import {
  getGroundCombatMapById,
  selectAutoGroundCombatMap,
  type GroundTerrainKind,
} from './combatMaps';

// ============================================================================
// XCOM 2-INSPIRED SQUAD TACTICAL COMBAT ENGINE (8x6 Grid, 2-AP, Cover, Flanking, Overwatch, Terrain Maps)
// ============================================================================

export type CoverLevel = 'none' | 'half' | 'full';

export interface TacticalTile {
  x: number;
  y: number;
  obstacle: CoverLevel;
  coverHp: number;
  label: string;
  terrain: GroundTerrainKind;
  terrainLabel?: string;
}

export interface SquadUnit {
  id: string;
  name: string;
  role: 'commander' | 'heavy' | 'recon' | 'boss';
  side: 'allied' | 'enemy';
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  ap: number;
  maxAp: number;
  aim: number;
  damageMin: number;
  damageMax: number;
  grenades: number;
  medkits: number;
  overwatching: boolean;
  suppressed: boolean;
  alive: boolean;
  /** Optional tag for Bounty Hunt targets (Quarry / Rival Hunter) */
  isBountyQuarry?: boolean;
  isRivalHunter?: boolean;
  /** Persistent Veteran Squad link for XP & Promotions */
  veteranId?: string;
  rankLabel?: string;
  isSwornAllyHero?: boolean;
}

export interface VeteranDeploymentSpec {
  id: string;
  callsign: string;
  role: 'commander' | 'heavy' | 'recon';
  rankLabel: string;
  hpBonus: number;
  aimBonus: number;
  dmgBonus: number;
  extraGrenades: number;
  extraMedkits: number;
}

export interface ShotTelemetry {
  hitChance: number;
  critChance: number;
  targetCover: CoverLevel;
  flanked: boolean;
  distance: number;
  attackerVantage?: boolean;
  targetInMist?: boolean;
}

export interface TacticalActionEvent {
  kind: 'move' | 'fire' | 'overwatch_fire' | 'grenade' | 'medkit' | 'suppress' | 'overwatch_set' | 'air_strike' | 'hazard';
  actorId: string;
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
  hit?: boolean;
  crit?: boolean;
  damage?: number;
  text: string;
}

export interface XcomSquadState {
  width: number;
  height: number;
  mapId: string;
  mapName: string;
  mapBiome: string;
  mapTacticalSummary: string;
  actionsTakenOnTurn1: boolean;
  tiles: TacticalTile[][];
  units: SquadUnit[];
  selectedUnitId: string | null;
  turnNumber: number;
  turnSide: 'allied' | 'enemy';
  finished: boolean;
  won: boolean;
  alliedCasualties: number;
  coverDestroyed: number;
  flanksLanded: number;
  overwatchHits: number;
  airStrikesRemaining: number;
  totalDamageDealt: number;
  totalDamageTaken: number;
  totalRestored: number;
  critsLanded: number;
  critsTaken: number;
  highestSingleHit: number;
  lastNote: string;
  recentEvents: TacticalActionEvent[];
}

export const GRID_W = 8;
export const GRID_H = 6;

export function createXcomSquadState(
  lore: ResolvedEraCombatLore,
  options?: {
    mode?: 'skirmish' | 'bounty' | 'ground_assault';
    difficulty?: 'standard' | 'veteran' | 'elite';
    quarryName?: string;
    rivalName?: string;
    enemyForceName?: string;
    includeRival?: boolean;
    playerCombatStat?: number;
    attackBonus?: number;
    defenseBonus?: number;
    orbitalStrikesBonus?: number;
    extraGrenades?: number;
    extraMedkits?: number;
    veteranRoster?: VeteranDeploymentSpec[];
    swornAllyHero?: { name: string; title: string } | null;
    mapId?: string;
    planetName?: string | null;
    locationName?: string | null;
    scenarioTitle?: string | null;
    rng?: () => number;
  }
): XcomSquadState {
  const mode = options?.mode ?? 'skirmish';
  const difficulty = options?.difficulty ?? 'standard';
  const combatStat = options?.playerCombatStat ?? 60;
  const aimBonus = Math.round((combatStat - 50) * 0.2) + Math.round((options?.attackBonus ?? 0) * 0.8);
  const hpBonus = mode === 'ground_assault' ? Math.max(0, Math.round((options?.defenseBonus ?? 0) * 0.35)) : 0;
  const dmgBonus = mode === 'ground_assault' && (options?.attackBonus ?? 0) >= 8 ? 1 : 0;

  const selectedMap = options?.mapId
    ? getGroundCombatMapById(options.mapId)
    : selectAutoGroundCombatMap({
        planetName: options?.planetName,
        locationName: options?.locationName,
        scenarioTitle: options?.scenarioTitle ?? options?.enemyForceName,
        mode,
        seed: `${lore.eraLabel}:${options?.enemyForceName ?? options?.quarryName ?? mode}`,
      });

  // Build 8x6 tactical arena from the selected data-driven Ground Combat Map
  const tiles: TacticalTile[][] = Array.from({ length: GRID_H }, (_, y) =>
    Array.from({ length: GRID_W }, (_, x) => ({
      x,
      y,
      obstacle: 'none' as CoverLevel,
      coverHp: 0,
      label: '',
      terrain: 'normal' as GroundTerrainKind,
    }))
  );

  for (const c of selectedMap.covers) {
    if (c.y >= 0 && c.y < GRID_H && c.x >= 0 && c.x < GRID_W) {
      tiles[c.y][c.x] = {
        ...tiles[c.y][c.x],
        obstacle: c.level,
        coverHp: c.hp,
        label: c.label,
      };
    }
  }

  for (const z of selectedMap.terrainZones) {
    if (z.y >= 0 && z.y < GRID_H && z.x >= 0 && z.x < GRID_W && tiles[z.y][z.x].obstacle === 'none') {
      tiles[z.y][z.x] = {
        ...tiles[z.y][z.x],
        terrain: z.terrain,
        terrainLabel: z.label,
      };
    }
  }

  const [r1, r2, r3] = lore.allied.squadRoles;
  const [e1, e2, e3] = lore.enemy.squadRoles;

  const v0 = options?.veteranRoster?.[0];
  const v1 = options?.veteranRoster?.[1];
  const v2 = options?.veteranRoster?.[2];
  const bonusNades = options?.extraGrenades ?? 0;
  const bonusMeds = options?.extraMedkits ?? 0;

  const alliedUnits: SquadUnit[] = [
    {
      id: 'ally_1',
      name: v0 ? v0.callsign : mode === 'bounty' ? 'Hunter Lead' : r1,
      role: v0 ? v0.role : 'commander',
      side: 'allied',
      x: 1,
      y: 1,
      hp: 10 + hpBonus + (v0?.hpBonus ?? 0),
      maxHp: 10 + hpBonus + (v0?.hpBonus ?? 0),
      ap: 2,
      maxAp: 2,
      aim: 74 + aimBonus + (v0?.aimBonus ?? 0),
      damageMin: 4 + dmgBonus + (v0?.dmgBonus ?? 0),
      damageMax: 5 + dmgBonus + (v0?.dmgBonus ?? 0),
      grenades: 1 + (v0?.extraGrenades ?? 0) + bonusNades,
      medkits: 1 + (v0?.extraMedkits ?? 0) + bonusMeds,
      overwatching: false,
      suppressed: false,
      alive: true,
      veteranId: v0?.id,
      rankLabel: v0?.rankLabel,
    },
    {
      id: 'ally_2',
      name: v1 ? v1.callsign : mode === 'bounty' ? 'Crew Heavy' : r2,
      role: v1 ? v1.role : 'heavy',
      side: 'allied',
      x: 1,
      y: 3,
      hp: 12 + hpBonus + (v1?.hpBonus ?? 0),
      maxHp: 12 + hpBonus + (v1?.hpBonus ?? 0),
      ap: 2,
      maxAp: 2,
      aim: 68 + aimBonus + (v1?.aimBonus ?? 0),
      damageMin: 4 + dmgBonus + (v1?.dmgBonus ?? 0),
      damageMax: 6 + dmgBonus + (v1?.dmgBonus ?? 0),
      grenades: 2 + (v1?.extraGrenades ?? 0),
      medkits: 0 + (v1?.extraMedkits ?? 0),
      overwatching: false,
      suppressed: false,
      alive: true,
      veteranId: v1?.id,
      rankLabel: v1?.rankLabel,
    },
    {
      id: 'ally_3',
      name: v2 ? v2.callsign : mode === 'bounty' ? 'Scout Spotter' : r3,
      role: v2 ? v2.role : 'recon',
      side: 'allied',
      x: 1,
      y: 4,
      hp: 9 + hpBonus + (v2?.hpBonus ?? 0),
      maxHp: 9 + hpBonus + (v2?.hpBonus ?? 0),
      ap: 2,
      maxAp: 2,
      aim: 78 + aimBonus + (v2?.aimBonus ?? 0),
      damageMin: 3 + dmgBonus + (v2?.dmgBonus ?? 0),
      damageMax: 5 + dmgBonus + (v2?.dmgBonus ?? 0),
      grenades: (mode === 'ground_assault' ? 1 : 0) + (v2?.extraGrenades ?? 0),
      medkits: 1 + (v2?.extraMedkits ?? 0),
      overwatching: false,
      suppressed: false,
      alive: true,
      veteranId: v2?.id,
      rankLabel: v2?.rankLabel,
    },
    ...(options?.swornAllyHero
      ? [
          {
            id: 'ally_hero',
            name: options.swornAllyHero.name,
            role: 'commander' as const,
            side: 'allied' as const,
            x: 1,
            y: 2,
            hp: 14 + hpBonus,
            maxHp: 14 + hpBonus,
            ap: 2,
            maxAp: 2,
            aim: 82 + aimBonus,
            damageMin: 5 + dmgBonus,
            damageMax: 7 + dmgBonus,
            grenades: 1,
            medkits: 1,
            overwatching: false,
            suppressed: false,
            alive: true,
            rankLabel: 'Sworn Hero',
            isSwornAllyHero: true,
          },
        ]
      : []),
  ];

  const enemyUnits: SquadUnit[] =
    mode === 'bounty'
      ? [
          {
            id: 'enemy_quarry',
            name: options?.quarryName ?? 'Syndicate Quarry',
            role: 'boss',
            side: 'enemy',
            x: 6,
            y: 2,
            hp: 13,
            maxHp: 13,
            ap: 2,
            maxAp: 2,
            aim: 68,
            damageMin: 3,
            damageMax: 5,
            grenades: 1,
            medkits: 0,
            overwatching: false,
            suppressed: false,
            alive: true,
            isBountyQuarry: true,
          },
          {
            id: 'enemy_2',
            name: options?.includeRival ? (options?.rivalName ?? 'Rival Hunter') : e2,
            role: options?.includeRival ? 'recon' : 'heavy',
            side: 'enemy',
            x: 6,
            y: 4,
            hp: 9,
            maxHp: 9,
            ap: 2,
            maxAp: 2,
            aim: 66,
            damageMin: 3,
            damageMax: 4,
            grenades: 0,
            medkits: 0,
            overwatching: false,
            suppressed: false,
            alive: true,
            isRivalHunter: Boolean(options?.includeRival),
          },
          {
            id: 'enemy_3',
            name: 'Cartel Guard',
            role: 'commander',
            side: 'enemy',
            x: 6,
            y: 1,
            hp: 7,
            maxHp: 7,
            ap: 2,
            maxAp: 2,
            aim: 60,
            damageMin: 2,
            damageMax: 4,
            grenades: 0,
            medkits: 0,
            overwatching: false,
            suppressed: false,
            alive: true,
          },
        ]
      : [
          {
            id: 'enemy_1',
            name: e1,
            role: 'commander',
            side: 'enemy',
            x: 6,
            y: 1,
            hp: 9,
            maxHp: 9,
            ap: 2,
            maxAp: 2,
            aim: 64,
            damageMin: 3,
            damageMax: 4,
            grenades: 0,
            medkits: 0,
            overwatching: false,
            suppressed: false,
            alive: true,
          },
          {
            id: 'enemy_2',
            name: e2,
            role: 'heavy',
            side: 'enemy',
            x: 6,
            y: 3,
            hp: 10,
            maxHp: 10,
            ap: 2,
            maxAp: 2,
            aim: 60,
            damageMin: 3,
            damageMax: 5,
            grenades: 0,
            medkits: 0,
            overwatching: false,
            suppressed: false,
            alive: true,
          },
          {
            id: 'enemy_3',
            name: e3,
            role: 'recon',
            side: 'enemy',
            x: 6,
            y: 4,
            hp: 8,
            maxHp: 8,
            ap: 2,
            maxAp: 2,
            aim: 66,
            damageMin: 2,
            damageMax: 4,
            grenades: 0,
            medkits: 0,
            overwatching: false,
            suppressed: false,
            alive: true,
          },
          ...(mode === 'ground_assault' && (difficulty === 'veteran' || difficulty === 'elite')
            ? [
                {
                  id: 'enemy_boss',
                  name:
                    difficulty === 'elite'
                      ? `${lore.enemy.walker.split(' ')[0]} Officer`
                      : `${e1} Vet`,
                  role: 'boss' as const,
                  side: 'enemy' as const,
                  x: 6,
                  y: 2,
                  hp: difficulty === 'elite' ? 14 : 11,
                  maxHp: difficulty === 'elite' ? 14 : 11,
                  ap: 2,
                  maxAp: 2,
                  aim: difficulty === 'elite' ? 70 : 66,
                  damageMin: difficulty === 'elite' ? 4 : 3,
                  damageMax: difficulty === 'elite' ? 6 : 5,
                  grenades: 0,
                  medkits: 0,
                  overwatching: false,
                  suppressed: false,
                  alive: true,
                },
              ]
            : []),
        ];

  return {
    width: GRID_W,
    height: GRID_H,
    mapId: selectedMap.id,
    mapName: selectedMap.name,
    mapBiome: selectedMap.biome,
    mapTacticalSummary: selectedMap.tacticalSummary,
    actionsTakenOnTurn1: false,
    tiles,
    units: [...alliedUnits, ...enemyUnits],
    selectedUnitId: 'ally_1',
    turnNumber: 1,
    turnSide: 'allied',
    finished: false,
    won: false,
    alliedCasualties: 0,
    coverDestroyed: 0,
    flanksLanded: 0,
    overwatchHits: 0,
    airStrikesRemaining:
      (mode === 'ground_assault' ? 1 : 0) + Math.max(0, options?.orbitalStrikesBonus ?? 0),
    totalDamageDealt: 0,
    totalDamageTaken: 0,
    totalRestored: 0,
    critsLanded: 0,
    critsTaken: 0,
    highestSingleHit: 0,
    lastNote:
      mode === 'ground_assault'
        ? `Turn 1 · ${selectedMap.name} (${selectedMap.biome}). ${selectedMap.tacticalSummary}`
        : `Turn 1 · ${selectedMap.name}. ${selectedMap.tacticalSummary}`,
    recentEvents: [],
  };
}

export function getBestAdjacentCover(tiles: TacticalTile[][], x: number, y: number): CoverLevel {
  const dirs = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ];
  let best: CoverLevel = 'none';
  for (const [dx, dy] of dirs) {
    const nx = x + dx;
    const ny = y + dy;
    if (ny >= 0 && ny < tiles.length && nx >= 0 && nx < tiles[0].length) {
      const obs = tiles[ny][nx].obstacle;
      if (obs === 'full') return 'full';
      if (obs === 'half') best = 'half';
    }
  }
  return best;
}

/**
 * Checks directional cover between attacker and defender (XCOM 2 flanking rules).
 * If an obstacle lies adjacent to the defender in the direction of the attacker, it provides cover;
 * otherwise the defender is FLANKED (0 cover defense +40% crit chance).
 */
export function getDirectionalCover(
  tiles: TacticalTile[][],
  attackerX: number,
  attackerY: number,
  targetX: number,
  targetY: number
): CoverLevel {
  const dx = attackerX - targetX;
  const dy = attackerY - targetY;
  const checkDirs: Array<[number, number]> = [];
  if (dx > 0) checkDirs.push([1, 0]);
  if (dx < 0) checkDirs.push([-1, 0]);
  if (dy > 0) checkDirs.push([0, 1]);
  if (dy < 0) checkDirs.push([0, -1]);

  let best: CoverLevel = 'none';
  for (const [cx, cy] of checkDirs) {
    const nx = targetX + cx;
    const ny = targetY + cy;
    if (ny >= 0 && ny < tiles.length && nx >= 0 && nx < tiles[0].length) {
      const obs = tiles[ny][nx].obstacle;
      if (obs === 'full') return 'full';
      if (obs === 'half') best = 'half';
    }
  }
  return best;
}

export function computeShotTelemetry(
  state: XcomSquadState,
  attacker: SquadUnit,
  target: SquadUnit
): ShotTelemetry {
  const dist = Math.abs(attacker.x - target.x) + Math.abs(attacker.y - target.y);
  const cover = getDirectionalCover(state.tiles, attacker.x, attacker.y, target.x, target.y);
  const flanked = cover === 'none';
  const coverDefense = cover === 'full' ? 40 : cover === 'half' ? 20 : 0;
  const distMod = dist <= 2 ? 12 : dist >= 6 ? -10 : 0;
  const suppressPenalty = attacker.suppressed ? -25 : 0;

  const attackerTile = state.tiles[attacker.y]?.[attacker.x];
  const targetTile = state.tiles[target.y]?.[target.x];
  const attackerVantage = attackerTile?.terrain === 'vantage';
  const targetInMist = targetTile?.terrain === 'mist';
  const vantageAimBonus = attackerVantage ? 15 : 0;
  const mistPenalty = targetInMist ? -15 : 0;

  const hitChance = Math.max(
    15,
    Math.min(98, attacker.aim + distMod + suppressPenalty + vantageAimBonus + mistPenalty - coverDefense)
  );
  const critChance = Math.max(
    5,
    Math.min(90, (flanked ? 45 : 10) + (attacker.role === 'recon' ? 15 : 0) + (attackerVantage ? 10 : 0))
  );
  return {
    hitChance,
    critChance,
    targetCover: cover,
    flanked,
    distance: dist,
    attackerVantage,
    targetInMist,
  };
}

/**
 * Returns reachable tiles for a unit: 1 AP (Blue Move, dist <= 3) and 2 AP (Yellow Dash, dist <= 6).
 */
export function getReachableTiles(
  state: XcomSquadState,
  unit: SquadUnit
): Array<{ x: number; y: number; apCost: 1 | 2 }> {
  if (!unit.alive || unit.ap <= 0) return [];
  const maxRange = unit.ap >= 2 ? 5 : 3;
  const occupied = new Set(
    state.units.filter((u) => u.alive && u.id !== unit.id).map((u) => `${u.x},${u.y}`)
  );

  // BFS for accurate movement around cover obstacles
  const queue: Array<{ x: number; y: number; d: number }> = [{ x: unit.x, y: unit.y, d: 0 }];
  const visited = new Map<string, number>([[`${unit.x},${unit.y}`, 0]]);
  const results: Array<{ x: number; y: number; apCost: 1 | 2 }> = [];

  while (queue.length > 0) {
    const cur = queue.shift()!;
    if (cur.d > 0) {
      results.push({ x: cur.x, y: cur.y, apCost: cur.d <= 3 ? 1 : 2 });
    }
    if (cur.d >= maxRange) continue;

    for (const [dx, dy] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]) {
      const nx = cur.x + dx;
      const ny = cur.y + dy;
      if (nx < 0 || nx >= state.width || ny < 0 || ny >= state.height) continue;
      if (state.tiles[ny][nx].obstacle !== 'none') continue;
      const key = `${nx},${ny}`;
      if (occupied.has(key)) continue;
      if (!visited.has(key)) {
        visited.set(key, cur.d + 1);
        queue.push({ x: nx, y: ny, d: cur.d + 1 });
      }
    }
  }
  return results;
}

function finalizeWinLoss(state: XcomSquadState): XcomSquadState {
  const alliesAlive = state.units.filter((u) => u.side === 'allied' && u.alive).length;
  const enemiesAlive = state.units.filter((u) => u.side === 'enemy' && u.alive).length;
  if (enemiesAlive === 0) {
    return {
      ...state,
      finished: true,
      won: true,
      lastNote: 'SECTOR SECURED! All hostile squad contacts neutralized.',
    };
  }
  if (alliesAlive === 0) {
    return {
      ...state,
      finished: true,
      won: false,
      lastNote: 'SQUAD OVERRUN! Tactical evac beacon deployed.',
    };
  }
  return state;
}

function triggerOverwatchReactions(
  state: XcomSquadState,
  mover: SquadUnit,
  rng: () => number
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
      recentEvents: [...next.recentEvents.slice(-5), ev],
    };
  }
  return finalizeWinLoss(next);
}

export function moveSquadUnit(
  state: XcomSquadState,
  unitId: string,
  destX: number,
  destY: number,
  rng: () => number = Math.random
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
    recentEvents: [...state.recentEvents.slice(-5), ev],
  };

  next = triggerOverwatchReactions(next, movedUnit, rng);
  return next;
}

export function fireSquadWeapon(
  state: XcomSquadState,
  attackerId: string,
  targetId: string,
  rng: () => number = Math.random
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
    recentEvents: [...state.recentEvents.slice(-5), ev],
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
    recentEvents: [...state.recentEvents.slice(-5), ev],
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
    recentEvents: [...state.recentEvents.slice(-5), ev],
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
  const nextUnits = state.units.map((u) => {
    if (u.id === thrower.id) {
      return { ...u, ap: 0, grenades: u.grenades - 1 };
    }
    if (u.alive && Math.abs(u.x - targetX) <= 1 && Math.abs(u.y - targetY) <= 1) {
      const hp = Math.max(0, u.hp - 4);
      if (u.side === 'enemy') enemyDmgTotal += Math.min(u.hp, 4);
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
    highestSingleHit: Math.max(state.highestSingleHit, enemyDmgTotal > 0 ? 4 : 0),
    lastNote: ev.text,
    recentEvents: [...state.recentEvents.slice(-5), ev],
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
    recentEvents: [...state.recentEvents.slice(-5), ev],
  });
}

export function useBactaMedkit(state: XcomSquadState, unitId: string): XcomSquadState {
  const unit = state.units.find((u) => u.id === unitId && u.alive);
  if (!unit || unit.ap <= 0 || unit.medkits <= 0) return state;
  const healed = Math.min(unit.maxHp, unit.hp + 5);
  const delta = healed - unit.hp;
  const ev: TacticalActionEvent = {
    kind: 'medkit',
    actorId: unit.id,
    fromX: unit.x,
    fromY: unit.y,
    toX: unit.x,
    toY: unit.y,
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
    recentEvents: [...state.recentEvents.slice(-5), ev],
  };
}

/**
 * Resolves the entire enemy activity turn (AI moves into flanking/cover, triggers player Overwatch, fires)
 * and restores 2 AP to all surviving allied squad troopers.
 */
export function endAlliedTurnAndRunEnemyPhase(
  state: XcomSquadState,
  rng: () => number = Math.random
): XcomSquadState {
  if (state.finished) return state;

  let cur: XcomSquadState = {
    ...state,
    turnSide: 'enemy',
    units: state.units.map((u) =>
      u.side === 'enemy' && u.alive ? { ...u, ap: u.maxAp, overwatching: false } : u
    ),
  };

  const enemies = cur.units.filter((u) => u.side === 'enemy' && u.alive);
  for (const enemy of enemies) {
    if (cur.finished) break;
    const liveEnemy = cur.units.find((u) => u.id === enemy.id && u.alive);
    if (!liveEnemy) continue;

    const allies = cur.units.filter((u) => u.side === 'allied' && u.alive);
    if (allies.length === 0) break;

    // Pick closest ally
    const target = allies.reduce((best, a) =>
      Math.abs(a.x - liveEnemy.x) + Math.abs(a.y - liveEnemy.y) <
      Math.abs(best.x - liveEnemy.x) + Math.abs(best.y - liveEnemy.y)
        ? a
        : best
    );

    // Move 1 AP toward cover/vantage closer to target, avoiding hazard tiles
    const curCover = getBestAdjacentCover(cur.tiles, liveEnemy.x, liveEnemy.y);
    const curTile = cur.tiles[liveEnemy.y]?.[liveEnemy.x];
    const dist = Math.abs(target.x - liveEnemy.x) + Math.abs(target.y - liveEnemy.y);
    if (dist > 3 || curCover === 'none' || curTile?.terrain === 'hazard') {
      const reachable = getReachableTiles(cur, liveEnemy).filter((t) => t.apCost === 1);
      if (reachable.length > 0) {
        const scoreTile = (tx: number, ty: number) => {
          const coverVal =
            getBestAdjacentCover(cur.tiles, tx, ty) === 'full'
              ? 4
              : getBestAdjacentCover(cur.tiles, tx, ty) === 'half'
                ? 2
                : 0;
          const tileTerrain = cur.tiles[ty]?.[tx]?.terrain ?? 'normal';
          const terrainVal =
            tileTerrain === 'vantage'
              ? 2.2
              : tileTerrain === 'mist'
                ? 1.5
                : tileTerrain === 'hazard'
                  ? -6.5
                  : 0;
          return coverVal + terrainVal - Math.abs(tx - target.x) * 0.6 - Math.abs(ty - target.y) * 0.4;
        };
        const bestTile = reachable.reduce((best, t) =>
          scoreTile(t.x, t.y) > scoreTile(best.x, best.y) ? t : best
        );
        cur = moveSquadUnit(cur, liveEnemy.id, bestTile.x, bestTile.y, rng);
      }
    }

    if (cur.finished) break;
    const postMoveEnemy = cur.units.find((u) => u.id === enemy.id && u.alive);
    const postMoveTarget = cur.units.find((u) => u.id === target.id && u.alive);
    if (postMoveEnemy && postMoveEnemy.ap > 0 && postMoveTarget) {
      cur = fireSquadWeapon(cur, postMoveEnemy.id, postMoveTarget.id, rng);
    }
  }

  if (cur.finished) return cur;

  // Apply end-of-round environmental hazard burn to any unit standing on a hazard tile
  let hazardCasualties = 0;
  let hazardEnemyDmg = 0;
  let hazardAllyDmg = 0;
  const hazardEvents: TacticalActionEvent[] = [];
  const postHazardUnits = cur.units.map((u) => {
    if (!u.alive) return u;
    const tile = cur.tiles[u.y]?.[u.x];
    if (tile?.terrain === 'hazard') {
      const burn = 2;
      const nextHp = Math.max(0, u.hp - burn);
      const actual = Math.min(u.hp, burn);
      if (u.side === 'enemy') hazardEnemyDmg += actual;
      else hazardAllyDmg += actual;
      if (nextHp <= 0 && u.side === 'allied') hazardCasualties += 1;
      hazardEvents.push({
        kind: 'hazard',
        actorId: u.id,
        fromX: u.x,
        fromY: u.y,
        toX: u.x,
        toY: u.y,
        hit: true,
        damage: actual,
        text: `${tile.terrainLabel ?? 'Hazard'} burned ${u.name} for ${actual} DMG${nextHp <= 0 ? ' — DOWN!' : ''}`,
      });
      return { ...u, hp: nextHp, alive: nextHp > 0 };
    }
    return u;
  });

  if (hazardEvents.length > 0) {
    cur = finalizeWinLoss({
      ...cur,
      units: postHazardUnits,
      alliedCasualties: cur.alliedCasualties + hazardCasualties,
      totalDamageDealt: cur.totalDamageDealt + hazardEnemyDmg,
      totalDamageTaken: cur.totalDamageTaken + hazardAllyDmg,
      lastNote: hazardEvents[hazardEvents.length - 1].text,
      recentEvents: [...cur.recentEvents, ...hazardEvents].slice(-6),
    });
    if (cur.finished) return cur;
  }

  const firstAliveAlly = cur.units.find((u) => u.side === 'allied' && u.alive)?.id ?? null;
  return {
    ...cur,
    actionsTakenOnTurn1: true,
    turnNumber: cur.turnNumber + 1,
    turnSide: 'allied',
    selectedUnitId: firstAliveAlly,
    units: cur.units.map((u) =>
      u.side === 'allied' && u.alive
        ? { ...u, ap: u.maxAp, suppressed: false }
        : { ...u, suppressed: false }
    ),
  };
}

export function autoResolveXcomSquad(
  state: XcomSquadState,
  rng: () => number = Math.random
): XcomSquadState {
  let cur = state;
  let guard = 0;
  while (!cur.finished && guard < 18) {
    const allies = cur.units.filter((u) => u.side === 'allied' && u.alive);
    for (const ally of allies) {
      if (cur.finished) break;
      const liveAlly = cur.units.find((u) => u.id === ally.id && u.alive);
      if (!liveAlly || liveAlly.ap <= 0) continue;
      const enemies = cur.units.filter((u) => u.side === 'enemy' && u.alive);
      if (enemies.length === 0) break;
      const target = enemies[0];
      if (liveAlly.grenades > 0 && Math.abs(liveAlly.x - target.x) <= 4) {
        cur = throwThermalDetonator(cur, liveAlly.id, target.x, target.y);
      } else {
        cur = fireSquadWeapon(cur, liveAlly.id, target.id, rng);
      }
    }
    if (!cur.finished) {
      cur = endAlliedTurnAndRunEnemyPhase(cur, rng);
    }
    guard += 1;
  }
  return cur;
}

export function scoreXcomSquadOutcome(state: XcomSquadState): number {
  if (!state.won) return Math.max(25, 45 - state.alliedCasualties * 8);
  return Math.min(
    100,
    76 +
      (3 - state.alliedCasualties) * 6 +
      Math.min(10, state.flanksLanded * 3 + state.overwatchHits * 3 + state.coverDestroyed * 2)
  );
}
