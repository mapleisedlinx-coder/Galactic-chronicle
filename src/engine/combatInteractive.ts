import type { RngFn } from './enginePrimitives';
import { resolveBattleRound } from './military/battle';
import { EXPANSION_CATALOG } from './expansion/state';
import {
  resolveBountyConfrontation,
  submitBountyLocationGuess,
  unlockBountyClue,
} from './expansion/bountyHunts';
import { resolveForceDuelRound } from './expansion/duels';
import type { ShieldQuadrant } from './minigames/defense';
import type {
  BountyHuntSession,
  CharacterState,
  ForceDuelSession,
  MilitaryBattleSession,
  MilitaryOrderOption,
} from './types';

export interface CombatPhaseMeta {
  phase: 1 | 2 | 3;
  title: string;
  objective: string;
}

export type EnemySubsystemId = 'shields' | 'batteries' | 'bridge';

export interface EnemySubsystemTarget {
  id: EnemySubsystemId;
  label: string;
  groundLabel: string;
  lane: 0 | 1 | 2;
  preferredRole: MilitaryOrderOption['role'];
  integrity: number;
  maxIntegrity: number;
}

export function createInitialEnemySubsystems(
  theater: 'space' | 'ground',
  enemyMaxIntegrity: number
): EnemySubsystemTarget[] {
  const unit = Math.max(25, Math.round(enemyMaxIntegrity * 0.34));
  return [
    {
      id: 'shields',
      label: theater === 'space' ? 'Deflector Array' : 'Bunker Shielding',
      groundLabel: 'Bunker Shielding',
      lane: 0,
      preferredRole: 'flank',
      integrity: unit,
      maxIntegrity: unit,
    },
    {
      id: 'batteries',
      label: theater === 'space' ? 'Turbolaser Wing' : 'Heavy E-Web Line',
      groundLabel: 'Heavy E-Web Line',
      lane: 1,
      preferredRole: 'defend',
      integrity: unit,
      maxIntegrity: unit,
    },
    {
      id: 'bridge',
      label: theater === 'space' ? 'Command Bridge' : 'Command HQ',
      groundLabel: 'Command HQ',
      lane: 2,
      preferredRole: 'strike',
      integrity: unit,
      maxIntegrity: unit,
    },
  ];
}

export function getMilitaryCombatPhase(
  round: number,
  maxRounds: number,
  enemyPct: number,
  momentum: number
): CombatPhaseMeta {
  if (enemyPct <= 35 || momentum >= 55 || round >= Math.max(3, maxRounds - 1)) {
    return {
      phase: 3,
      title: 'Decisive Finisher',
      objective: 'Drag Super-Salvo onto exposed command core to shatter hostile resistance.',
    };
  }
  if (round >= 2 || enemyPct <= 75) {
    return {
      phase: 2,
      title: 'Subsystem Strike',
      objective: 'Drag fire onto glowing enemy subsystems or counter the active threat lane.',
    };
  }
  return {
    phase: 1,
    title: 'Screen & Flank Control',
    objective: 'Drag from allied flagship into the highlighted threat lane to seize initiative.',
  };
}

export function mapMilitaryIntentToLane(intent: MilitaryBattleSession['enemyIntent']): 0 | 1 | 2 {
  switch (intent) {
    case 'flank_surge':
      return 0; // High Orbit / Left Flank
    case 'heavy_assault':
      return 1; // Center Broadside
    case 'defensive_brace':
      return 2; // Low Trench / Flank Bypass
    case 'vulnerable_opening':
    default:
      return 1;
  }
}

export function pickOrderForLaneOrSubsystem(
  session: MilitaryBattleSession,
  lane: 0 | 1 | 2,
  preferSpecial = false
): MilitaryOrderOption {
  const affordable = session.orders.filter((o) => session.tacticalResource >= o.resourceCost);
  if (affordable.length === 0) return session.orders[0];

  if (preferSpecial) {
    const special = affordable.find((o) => o.role === 'special');
    if (special) return special;
  }

  const threatLane = mapMilitaryIntentToLane(session.enemyIntent);
  if (lane === threatLane) {
    const counter = affordable.find(
      (o) =>
        o.countersIntent === session.enemyIntent ||
        (o.role === 'special' && session.enemyIntent === 'vulnerable_opening')
    );
    if (counter) return counter;
  }

  const desiredRole: MilitaryOrderOption['role'] =
    lane === 0 ? 'flank' : lane === 1 ? 'defend' : 'strike';
  return affordable.find((o) => o.role === desiredRole) ?? affordable[0];
}

export function autoResolveMilitaryBattle(
  session: MilitaryBattleSession,
  rng: RngFn = Math.random
): MilitaryBattleSession {
  let current = session;
  let guard = 0;
  while (current.outcome === 'ongoing' && guard < 16) {
    const affordable = current.orders.filter((o) => current.tacticalResource >= o.resourceCost);
    const counter =
      affordable.find(
        (o) =>
          o.countersIntent === current.enemyIntent ||
          (o.role === 'special' && current.enemyIntent === 'vulnerable_opening')
      ) ??
      affordable.find((o) => o.role === 'special') ??
      affordable[0] ??
      current.orders[0];
    if (!counter) break;
    current = resolveBattleRound(current, counter.id, rng);
    guard += 1;
  }
  return current;
}

export type QuickDuelStance = 'soresu' | 'makashi' | 'djemso';

export function classifyQuickDuelSwipe(
  dx: number,
  dy: number
): QuickDuelStance | 'force_break' | null {
  const dist = Math.hypot(dx, dy);
  if (dist < 20) return null;
  const absX = Math.abs(dx);
  const absY = Math.abs(dy);

  // Steep upward vertical parry -> Soresu High Guard
  if (dy < -22 && absY >= absX * 0.9) {
    return 'soresu';
  }
  // Strong downward diagonal or steep downward slash -> Djem So Riposte
  if (dy > 20 && (dx > 12 || absY > absX)) {
    return 'djemso';
  }
  // Wide left-to-right horizontal pierce -> Makashi Thrust
  if (dx > 22 && absX > absY) {
    return 'makashi';
  }
  // Reverse left pull -> Force Clash Break attempt
  if (dx < -24) {
    return 'force_break';
  }
  return 'makashi';
}

export function classifyExpansionDuelSwipe(
  dx: number,
  dy: number,
  enemyStance: ForceDuelSession['enemyStance'],
  forcePool: number
): { kind: 'form' | 'power'; id: string } {
  const dist = Math.hypot(dx, dy);
  // Short tap / quick center surge if Force is high or enemy in force surge
  if (dist < 18) {
    const counterForm =
      EXPANSION_CATALOG.lightsaberForms.find(
        (f) =>
          f.countersStance === enemyStance &&
          (f.forceDelta >= 0 || forcePool >= Math.abs(f.forceDelta))
      ) ?? EXPANSION_CATALOG.lightsaberForms[0];
    return { kind: 'form', id: counterForm.id };
  }

  const absX = Math.abs(dx);
  const absY = Math.abs(dy);

  // Upward swipe -> Soresu (High) or Tutaminis if Force surging
  if (dy < -24 && absY >= absX * 0.85) {
    if (enemyStance === 'force_surge' && forcePool >= 25) {
      return { kind: 'power', id: 'tutaminis' };
    }
    return { kind: 'form', id: 'soresu' };
  }

  // Downward diagonal right -> Djem So / Shien
  if (dy > 20 && dx >= 0) {
    return { kind: 'form', id: enemyStance === 'flurry' ? 'shien' : 'djemso' };
  }

  // Horizontal right thrust -> Makashi (or Ataru if steep speed)
  if (dx > 24 && absX > absY) {
    return {
      kind: 'form',
      id: enemyStance === 'defensive_wall' ? 'makashi' : 'ataru',
    };
  }

  // Leftward sweep / Force release -> Force Push or Vaapad
  if (dx < -22) {
    if (forcePool >= 20) {
      return { kind: 'power', id: 'force_push' };
    }
    return { kind: 'form', id: 'vaapad' };
  }

  return { kind: 'form', id: 'shii_cho' };
}

export function autoResolveForceDuel(session: ForceDuelSession): ForceDuelSession {
  let current = session;
  let guard = 0;
  while (current.outcome === 'ongoing' && guard < 12) {
    const counterForm = EXPANSION_CATALOG.lightsaberForms.find(
      (f) =>
        f.countersStance === current.enemyStance &&
        (f.forceDelta >= 0 || current.forcePool >= Math.abs(f.forceDelta))
    );
    const affordablePower =
      current.forcePool >= 42
        ? EXPANSION_CATALOG.duelForcePowers.find(
            (p) => p.breaksGuard && current.forcePool >= p.cost
          )
        : undefined;

    if (affordablePower && current.round >= 2) {
      current = resolveForceDuelRound(current, 'power', affordablePower.id);
    } else if (counterForm) {
      current = resolveForceDuelRound(current, 'form', counterForm.id);
    } else {
      const fallback =
        EXPANSION_CATALOG.lightsaberForms.find(
          (f) => f.forceDelta >= 0 || current.forcePool >= Math.abs(f.forceDelta)
        ) ?? EXPANSION_CATALOG.lightsaberForms[0];
      current = resolveForceDuelRound(current, 'form', fallback.id);
    }
    guard += 1;
  }
  return current;
}

export function autoResolveBountyHunt(
  session: BountyHuntSession,
  state: CharacterState,
  preferCarbonite = true
): BountyHuntSession {
  let current = session;
  let guard = 0;
  while (current.stage === 'track' && guard < 4) {
    if (current.cluesUnlocked < 3) {
      current = unlockBountyClue(current);
    } else {
      current = submitBountyLocationGuess(current, current.targetPlanetId);
    }
    guard += 1;
  }
  if (current.stage === 'track') {
    current = submitBountyLocationGuess(current, current.targetPlanetId);
  }
  if (current.stage === 'confront' && current.rivalAmbushActive) {
    current = resolveBountyConfrontation(current, state, 'counter_rival');
  }
  if (current.stage === 'confront') {
    current = resolveBountyConfrontation(
      current,
      state,
      preferCarbonite ? 'carbonite' : 'eliminate'
    );
  }
  return current;
}

export function computeRadialShieldQuadrant(dx: number, dy: number): ShieldQuadrant {
  if (Math.abs(dx) >= Math.abs(dy)) {
    return dx >= 0 ? 'STARBOARD' : 'PORT';
  }
  return dy <= 0 ? 'FORE' : 'AFT';
}

export function snapCanvasXToLane(
  x: number,
  leftMargin: number,
  canvasWidth: number,
  laneCount = 3
): number {
  const usable = Math.max(1, canvasWidth - leftMargin * 2);
  const rel = Math.max(0, Math.min(usable - 0.001, x - leftMargin));
  return Math.min(laneCount - 1, Math.max(0, Math.floor((rel / usable) * laneCount)));
}

export function pointToSectorGrid(
  x: number,
  y: number,
  offsetX: number,
  offsetY: number,
  gridPixelW: number,
  gridPixelH: number,
  cols = 5,
  rows = 5
): { gx: number; gy: number } | null {
  if (x < offsetX || x > offsetX + gridPixelW || y < offsetY || y > offsetY + gridPixelH) {
    return null;
  }
  const gx = Math.min(cols - 1, Math.max(0, Math.floor(((x - offsetX) / gridPixelW) * cols)));
  const gy = Math.min(rows - 1, Math.max(0, Math.floor(((y - offsetY) / gridPixelH) * rows)));
  return { gx, gy };
}
