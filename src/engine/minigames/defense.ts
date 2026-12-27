import type { RngFn } from '../enginePrimitives';
// ============================================================================
// 4. DEFLECTOR SHIELD FREQUENCY DEFENSE (4-Sector Harmonics)
// ============================================================================
export type ShieldQuadrant = 'FORE' | 'PORT' | 'STARBOARD' | 'AFT';

export type ShieldHarmonic = 'ALPHA' | 'BETA' | 'GAMMA';

export interface ShieldWaveAttack {
  quadrant: ShieldQuadrant;
  harmonic: ShieldHarmonic;
  damage: number;
  ordnanceName: string;
}

export interface ShieldDefenseState {
  wave: number;
  maxWaves: number;
  hull: number;
  capacitors: number; // 0..3 surge charges
  activeQuadrant: ShieldQuadrant;
  activeHarmonic: ShieldHarmonic;
  blockedCount: number;
  incoming: ShieldWaveAttack;
  lastOutcome: string;
  finished: boolean;
  won: boolean;
}

const QUADRANTS: readonly ShieldQuadrant[] = ['FORE', 'PORT', 'STARBOARD', 'AFT'];

const HARMONICS: readonly ShieldHarmonic[] = ['ALPHA', 'BETA', 'GAMMA'];

const ORDNANCE_NAMES = [
  'Turbolaser Salvo',
  'Heavy Ion Torpedo',
  'TIE Bomber Run',
  'Concussion Barrage',
] as const;

function rollIncomingWave(wave: number, rng: RngFn): ShieldWaveAttack {
  return {
    quadrant: QUADRANTS[Math.floor(rng() * QUADRANTS.length) % QUADRANTS.length],
    harmonic: HARMONICS[Math.floor(rng() * HARMONICS.length) % HARMONICS.length],
    damage: 18 + Math.min(14, wave * 2),
    ordnanceName: ORDNANCE_NAMES[Math.floor(rng() * ORDNANCE_NAMES.length) % ORDNANCE_NAMES.length],
  };
}

export function createShieldDefenseState(rng: RngFn = Math.random): ShieldDefenseState {
  return {
    wave: 1,
    maxWaves: 7,
    hull: 100,
    capacitors: 2,
    activeQuadrant: 'FORE',
    activeHarmonic: 'ALPHA',
    blockedCount: 0,
    incoming: rollIncomingWave(1, rng),
    lastOutcome: 'Match both Shield Quadrant and Harmonic Frequency before the salvo strikes!',
    finished: false,
    won: false,
  };
}

export function resolveShieldWave(
  state: ShieldDefenseState,
  useSurge: boolean,
  rng: RngFn = Math.random
): ShieldDefenseState {
  if (state.finished) return state;

  const surgeActive = useSurge && state.capacitors > 0;
  const quadMatch = state.activeQuadrant === state.incoming.quadrant;
  const harmMatch = state.activeHarmonic === state.incoming.harmonic;

  let hullDamage = 0;
  let blockedDelta = 0;
  let note = '';

  if (surgeActive) {
    hullDamage = 0;
    blockedDelta = 1;
    note = `Overcharge Surge neutralized ${state.incoming.ordnanceName} across all arcs!`;
  } else if (quadMatch && harmMatch) {
    hullDamage = 0;
    blockedDelta = 1;
    note = `FULL DEFLECTION (${state.incoming.quadrant} · ${state.incoming.harmonic}) — zero hull trauma!`;
  } else if (quadMatch || harmMatch) {
    hullDamage = Math.round(state.incoming.damage * 0.45);
    note = `Partial screen on ${state.incoming.quadrant} (${state.incoming.harmonic}) — took ${hullDamage} hull damage.`;
  } else {
    hullDamage = state.incoming.damage;
    note = `DIRECT HIT on ${state.incoming.quadrant} (${state.incoming.harmonic}) — -${hullDamage} hull!`;
  }

  const nextHull = Math.max(0, state.hull - hullDamage);
  const nextCaps = surgeActive ? state.capacitors - 1 : state.capacitors;
  const nextBlocked = state.blockedCount + blockedDelta;

  if (nextHull <= 0) {
    return {
      ...state,
      hull: 0,
      capacitors: nextCaps,
      blockedCount: nextBlocked,
      lastOutcome: 'Main deflector array collapsed — hull breach!',
      finished: true,
      won: false,
    };
  }

  if (state.wave >= state.maxWaves) {
    return {
      ...state,
      hull: nextHull,
      capacitors: nextCaps,
      blockedCount: nextBlocked,
      lastOutcome: `Survived all ${state.maxWaves} enemy barrages with ${nextHull}% hull!`,
      finished: true,
      won: true,
    };
  }

  const nextWave = state.wave + 1;
  return {
    ...state,
    wave: nextWave,
    hull: nextHull,
    capacitors: nextCaps,
    blockedCount: nextBlocked,
    incoming: rollIncomingWave(nextWave, rng),
    lastOutcome: note,
  };
}

export function scoreShieldDefense(state: ShieldDefenseState): number {
  if (!state.won) return Math.max(20, Math.round(state.wave * 7));
  return Math.min(100, Math.round(64 + state.blockedCount * 4 + state.hull * 0.14));
}
