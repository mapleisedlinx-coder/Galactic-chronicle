import type { RngFn } from '../enginePrimitives';
import { resolveGroundDifficultyConfig } from '../combatEchelons';
import type { SquadUnit, TacticalActionEvent, XcomSquadState } from './model';
import {
  getBestAdjacentCover,
  getDirectionalCover,
  computeShotTelemetry,
  getReachableTiles,
} from './terrain';
import {
  finalizeWinLoss,
  moveSquadUnit,
  fireSquadWeapon,
  suppressTargetUnit,
  throwThermalDetonator,
} from './actions';

/**
 * Picks the highest-value allied target for an enemy AI unit (focuses wounded, flanked, and lethal targets).
 */
function pickEnemyPriorityTarget(
  state: XcomSquadState,
  enemy: SquadUnit,
  allies: SquadUnit[],
  focusWoundedWeight: number
): SquadUnit {
  return allies.reduce((best, cand) => {
    const scoreAlly = (a: SquadUnit) => {
      const dist = Math.abs(a.x - enemy.x) + Math.abs(a.y - enemy.y);
      const tel = computeShotTelemetry(state, enemy, a);
      const missingRatio = 1 - a.hp / Math.max(1, a.maxHp);
      const lethalBonus = a.hp <= enemy.damageMax + (tel.flanked ? 2 : 0) ? 5.5 : 0;
      return (
        tel.hitChance * 0.08 +
        (tel.flanked ? 4.2 : 0) +
        missingRatio * focusWoundedWeight * 2.0 +
        lethalBonus -
        dist * 0.65
      );
    };
    return scoreAlly(cand) > scoreAlly(best) ? cand : best;
  });
}

/**
 * Evaluates whether an enemy unit should throw a Thermal Detonator to hit clustered allies or blow up full cover.
 */
function findBestEnemyGrenadeTarget(
  state: XcomSquadState,
  enemy: SquadUnit,
  allies: SquadUnit[]
): { x: number; y: number } | null {
  if (enemy.grenades <= 0 || enemy.ap <= 0) return null;
  let bestSpot: { x: number; y: number; score: number } | null = null;

  for (const a of allies) {
    const dist = Math.abs(a.x - enemy.x) + Math.abs(a.y - enemy.y);
    if (dist > 4) continue;
    // Never blast own adjacent squadmates
    const hitsFriendly = state.units.some(
      (u) =>
        u.side === 'enemy' &&
        u.alive &&
        Math.abs(u.x - a.x) <= 1 &&
        Math.abs(u.y - a.y) <= 1
    );
    if (hitsFriendly) continue;

    const alliesHit = allies.filter(
      (o) => Math.abs(o.x - a.x) <= 1 && Math.abs(o.y - a.y) <= 1
    ).length;
    const targetCover = getDirectionalCover(state.tiles, enemy.x, enemy.y, a.x, a.y);
    const coverDestroyScore = targetCover === 'full' ? 2.5 : targetCover === 'half' ? 1.2 : 0;
    const score = alliesHit * 3.5 + coverDestroyScore;

    if (alliesHit >= 2 || (targetCover === 'full' && score >= 5.5)) {
      if (!bestSpot || score > bestSpot.score) {
        bestSpot = { x: a.x, y: a.y, score };
      }
    }
  }

  return bestSpot ? { x: bestSpot.x, y: bestSpot.y } : null;
}

/**
 * Resolves the entire enemy activity turn with upgraded Flanking, High-Ground, Focus-Fire,
 * Thermal Grenade, and Suppression AI, then applies environmental hazards and restores allied AP.
 */
export function endAlliedTurnAndRunEnemyPhase(
  state: XcomSquadState,
  rng: RngFn = Math.random
): XcomSquadState {
  if (state.finished) return state;
  const diffCfg = resolveGroundDifficultyConfig(state.difficulty);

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

    const target = pickEnemyPriorityTarget(cur, liveEnemy, allies, diffCfg.aiFocusWoundedWeight);

    // Evaluate current tile vs 1-AP flanking / cover / vantage repositioning
    const scoreTile = (tx: number, ty: number) => {
      const dirCoverFromTarget = getDirectionalCover(cur.tiles, target.x, target.y, tx, ty);
      const anyCover = getBestAdjacentCover(cur.tiles, tx, ty);
      const coverVal =
        dirCoverFromTarget === 'full'
          ? 4.6
          : dirCoverFromTarget === 'half'
            ? 2.6
            : anyCover === 'full'
              ? 2.2
              : anyCover === 'half'
                ? 1.1
                : 0;

      // Explicit Flanking Bonus: does firing from (tx, ty) expose ANY living ally with no cover?
      const flanksPrimary = getDirectionalCover(cur.tiles, tx, ty, target.x, target.y) === 'none';
      const flanksAny =
        flanksPrimary ||
        allies.some(
          (a) =>
            Math.abs(a.x - tx) + Math.abs(a.y - ty) <= 5 &&
            getDirectionalCover(cur.tiles, tx, ty, a.x, a.y) === 'none'
        );
      const flankVal = flanksPrimary
        ? diffCfg.aiFlankBonus
        : flanksAny
          ? diffCfg.aiFlankBonus * 0.65
          : 0;

      const tileTerrain = cur.tiles[ty]?.[tx]?.terrain ?? 'normal';
      const terrainVal =
        tileTerrain === 'vantage'
          ? diffCfg.aiVantageBonus
          : tileTerrain === 'mist'
            ? diffCfg.aiMistBonus
            : tileTerrain === 'hazard'
              ? diffCfg.aiHazardPenalty
              : 0;

      const distToTarget = Math.abs(tx - target.x) + Math.abs(ty - target.y);
      const distPenalty = distToTarget <= 1 ? -1.2 : Math.abs(distToTarget - 3) * 0.65;

      return coverVal + flankVal + terrainVal - distPenalty;
    };

    const currentTileScore = scoreTile(liveEnemy.x, liveEnemy.y);
    const curTileTerrain = cur.tiles[liveEnemy.y]?.[liveEnemy.x]?.terrain ?? 'normal';
    const reachable1Ap = getReachableTiles(cur, liveEnemy).filter((t) => t.apCost === 1);

    if (reachable1Ap.length > 0) {
      const bestTile = reachable1Ap.reduce((best, t) =>
        scoreTile(t.x, t.y) > scoreTile(best.x, best.y) ? t : best
      );
      const bestScore = scoreTile(bestTile.x, bestTile.y);
      // Move if standing in a hazard OR if a better flanking/vantage/cover tile exists
      if (curTileTerrain === 'hazard' || bestScore > currentTileScore + 0.75) {
        cur = moveSquadUnit(cur, liveEnemy.id, bestTile.x, bestTile.y, rng);
      }
    }

    if (cur.finished) break;
    const postMoveEnemy = cur.units.find((u) => u.id === enemy.id && u.alive);
    const liveAlliesPost = cur.units.filter((u) => u.side === 'allied' && u.alive);
    if (!postMoveEnemy || postMoveEnemy.ap <= 0 || liveAlliesPost.length === 0) continue;

    // 1. Check Thermal Detonator opportunity against clustered or entrenched allies
    const nadeTarget = findBestEnemyGrenadeTarget(cur, postMoveEnemy, liveAlliesPost);
    if (nadeTarget) {
      cur = throwThermalDetonator(cur, postMoveEnemy.id, nadeTarget.x, nadeTarget.y);
      continue;
    }

    // 2. Re-evaluate best post-move target (may have just flanked a fresh unit!)
    const postTarget = pickEnemyPriorityTarget(
      cur,
      postMoveEnemy,
      liveAlliesPost,
      diffCfg.aiFocusWoundedWeight
    );
    const shotTel = computeShotTelemetry(cur, postMoveEnemy, postTarget);

    // 3. Heavy / Commander / Boss tactical Suppression when facing an entrenched full-cover target
    if (
      (postMoveEnemy.role === 'heavy' || postMoveEnemy.role === 'boss') &&
      !postTarget.suppressed &&
      shotTel.targetCover === 'full' &&
      shotTel.hitChance < 48
    ) {
      cur = suppressTargetUnit(cur, postMoveEnemy.id, postTarget.id);
    } else {
      cur = fireSquadWeapon(cur, postMoveEnemy.id, postTarget.id, rng);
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
      recentEvents: [...cur.recentEvents, ...hazardEvents].slice(-8),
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
  rng: RngFn = Math.random
): XcomSquadState {
  let cur = state;
  let guard = 0;
  while (!cur.finished && guard < 24) {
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
  const initialCount = Math.max(1, state.alliedInitialCount || 3);
  const survivalRatio = Math.max(0, (initialCount - state.alliedCasualties) / initialCount);
  if (!state.won) return Math.max(25, Math.round(45 - (1 - survivalRatio) * 20));
  return Math.min(
    100,
    Math.round(
      76 +
        survivalRatio * 18 +
        Math.min(10, state.flanksLanded * 3 + state.overwatchHits * 3 + state.coverDestroyed * 2)
    )
  );
}
