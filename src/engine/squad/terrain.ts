import type {
  CoverLevel,
  TacticalTile,
  SquadUnit,
  ShotTelemetry,
  GroundForceSummary,
  XcomSquadState,
} from './model';

export function getGroundForceSummary(state: XcomSquadState): GroundForceSummary {
  let alliedAlive = 0;
  let alliedTotal = 0;
  let alliedTroopsAlive = 0;
  let alliedTroopsTotal = 0;
  let enemyAlive = 0;
  let enemyTotal = 0;
  let enemyTroopsAlive = 0;
  let enemyTroopsTotal = 0;

  for (const u of state.units) {
    const liveTroops = u.alive
      ? Math.max(1, Math.ceil((u.hp / Math.max(1, u.maxHp)) * u.troopCount))
      : 0;
    if (u.side === 'allied') {
      alliedTotal += 1;
      alliedTroopsTotal += u.troopCount;
      if (u.alive) {
        alliedAlive += 1;
        alliedTroopsAlive += liveTroops;
      }
    } else {
      enemyTotal += 1;
      enemyTroopsTotal += u.troopCount;
      if (u.alive) {
        enemyAlive += 1;
        enemyTroopsAlive += liveTroops;
      }
    }
  }

  return {
    alliedAlive,
    alliedTotal,
    alliedTroopsAlive,
    alliedTroopsTotal,
    enemyAlive,
    enemyTotal,
    enemyTroopsAlive,
    enemyTroopsTotal,
  };
}

export function selectNextReadyAlliedUnit(state: XcomSquadState): XcomSquadState {
  const ready = state.units.filter((u) => u.side === 'allied' && u.alive && u.ap > 0);
  if (ready.length === 0) return state;
  const curIdx = ready.findIndex((u) => u.id === state.selectedUnitId);
  const next = ready[(curIdx + 1) % ready.length];
  return {
    ...state,
    selectedUnitId: next.id,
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
 * otherwise the defender is FLANKED (0 cover defense +45% crit chance).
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
 * Returns reachable tiles for a unit: 1 AP (Blue Move, dist <= 3) and 2 AP (Yellow Dash, dist <= 5).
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
