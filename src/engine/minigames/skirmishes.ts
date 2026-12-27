import type { RngFn } from '../enginePrimitives';
// ============================================================================
// HOLO-DECRYPT CONCENTRIC RING LOCK
// ============================================================================
export function createHoloDecryptRings(rng: RngFn = Math.random): [number, number, number] {
  const steps = [1, 2, 3, 5, 6, 7];
  const pick = () => steps[Math.floor(rng() * steps.length)] * 45;
  return [pick(), pick(), pick()];
}

export function rotateHoloDecryptRing(
  rings: [number, number, number],
  ringIndex: 0 | 1 | 2,
  direction: 1 | -1
): [number, number, number] {
  const next: [number, number, number] = [...rings] as [number, number, number];
  next[ringIndex] = (next[ringIndex] + direction * 45 + 360) % 360;
  if (ringIndex === 2) {
    next[1] = (next[1] + direction * 45 + 360) % 360;
  }
  return next;
}

export function isHoloDecryptSolved(rings: [number, number, number]): boolean {
  return rings[0] === 0 && rings[1] === 0 && rings[2] === 0;
}

export function scoreHoloDecrypt(movesUsed: number, timeLeft: number): number {
  const moveBonus = Math.max(0, 18 - movesUsed) * 2;
  return Math.min(100, Math.max(72, 74 + moveBonus + Math.floor(timeLeft * 0.7)));
}

// ============================================================================
// BESKAR FORGING THERMAL WINDOW & FOLD PROGRESSION
// ============================================================================
export function getBeskarBandForFold(foldIndex: number): { min: number; max: number } {
  if (foldIndex <= 0) return { min: 52, max: 78 };
  if (foldIndex === 1) return { min: 57, max: 76 };
  return { min: 61, max: 75 };
}

export function evaluateBeskarStrike(
  heat: number,
  targetMin = 56,
  targetMax = 78
): {
  quality: 'perfect' | 'good' | 'cold' | 'overheated';
  progressGain: number;
  scoreDelta: number;
  integrityDelta: number;
} {
  if (heat >= targetMin && heat <= targetMax) {
    const center = (targetMin + targetMax) / 2;
    const perfect = Math.abs(heat - center) <= 4.5;
    return {
      quality: perfect ? 'perfect' : 'good',
      progressGain: perfect ? 34 : 25,
      scoreDelta: perfect ? 26 : 18,
      integrityDelta: 0,
    };
  }
  if (heat > targetMax) {
    return { quality: 'overheated', progressGain: 8, scoreDelta: 4, integrityDelta: -26 };
  }
  return { quality: 'cold', progressGain: 10, scoreDelta: 6, integrityDelta: -14 };
}

export function quenchBeskarHeat(currentHeat: number): number {
  return Math.max(16, Math.round(currentHeat - 28));
}

// ============================================================================
// TACTICAL SKIRMISH (Cover Lanes, Laser Sight Dodge & Thermal Detonators)
// ============================================================================
export type SkirmishEnemyKind = 'trooper' | 'heavy' | 'captain';

export interface SkirmishTarget {
  id: number;
  lane: 0 | 1 | 2;
  kind: SkirmishEnemyKind;
  hp: number;
  maxHp: number;
  charge: number; // 0..1; fires at 1
  exposed: boolean;
}

export function createSkirmishWave(wave: 1 | 2): SkirmishTarget[] {
  if (wave === 1) {
    return [
      { id: 1, lane: 0, kind: 'trooper', hp: 2, maxHp: 2, charge: 0.15, exposed: true },
      { id: 2, lane: 1, kind: 'trooper', hp: 2, maxHp: 2, charge: 0.45, exposed: true },
      { id: 3, lane: 2, kind: 'heavy', hp: 3, maxHp: 3, charge: 0.05, exposed: false },
    ];
  }
  return [
    { id: 4, lane: 0, kind: 'heavy', hp: 3, maxHp: 3, charge: 0.3, exposed: true },
    { id: 5, lane: 1, kind: 'captain', hp: 4, maxHp: 4, charge: 0.1, exposed: true },
    { id: 6, lane: 2, kind: 'trooper', hp: 2, maxHp: 2, charge: 0.5, exposed: true },
  ];
}

export function resolveSkirmishShot(
  targets: SkirmishTarget[],
  lane: number,
  damage = 1
): { nextTargets: SkirmishTarget[]; hit: boolean; killed: boolean } {
  let hit = false;
  let killed = false;
  const nextTargets: SkirmishTarget[] = [];
  for (const t of targets) {
    if (!hit && t.lane === lane && t.hp > 0) {
      hit = true;
      const effDmg = t.exposed ? damage : Math.max(1, damage);
      const nextHp = Math.max(0, t.hp - effDmg);
      if (nextHp === 0) killed = true;
      else nextTargets.push({ ...t, hp: nextHp, charge: Math.max(0, t.charge - 0.2) });
    } else {
      nextTargets.push(t);
    }
  }
  return { nextTargets, hit, killed };
}

export function resolveThermalDetonator(targets: SkirmishTarget[]): {
  nextTargets: SkirmishTarget[];
  kills: number;
} {
  let kills = 0;
  const nextTargets: SkirmishTarget[] = [];
  for (const t of targets) {
    const nextHp = Math.max(0, t.hp - 2);
    if (nextHp === 0) {
      kills += 1;
    } else {
      nextTargets.push({ ...t, hp: nextHp, charge: 0, exposed: true });
    }
  }
  return { nextTargets, kills };
}

// ============================================================================
// LASER VAULT HEIST (Security Cones, Tripwire Lasers & Core Extraction)
// ============================================================================
export function isPointInVisionCone(
  px: number,
  py: number,
  camX: number,
  camY: number,
  camAngle: number,
  halfFovRad: number,
  range: number
): boolean {
  const dx = px - camX;
  const dy = py - camY;
  const dist = Math.hypot(dx, dy);
  if (dist > range || dist < 4) return false;
  const angleToPoint = Math.atan2(dy, dx);
  let diff = angleToPoint - camAngle;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  return Math.abs(diff) <= halfFovRad;
}

export function isPointNearSegment(
  px: number,
  py: number,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  threshold: number
): boolean {
  const vx = x2 - x1;
  const vy = y2 - y1;
  const lenSq = vx * vx + vy * vy;
  if (lenSq === 0) return Math.hypot(px - x1, py - y1) <= threshold;
  const t = Math.max(0, Math.min(1, ((px - x1) * vx + (py - y1) * vy) / lenSq));
  const projX = x1 + t * vx;
  const projY = y1 + t * vy;
  return Math.hypot(px - projX, py - projY) <= threshold;
}
