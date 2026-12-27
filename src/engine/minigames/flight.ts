import type { RngFn } from '../enginePrimitives';
// ============================================================================
// KYBER HARMONIC RESONANCE (Frequency & Amplitude Wave Locking)
// ============================================================================
export function computeWaveCoherence(
  targetFreq: number,
  targetAmp: number,
  playerFreq: number,
  playerAmp: number
): number {
  const freqDiff = Math.abs(targetFreq - playerFreq); // scale ~0..6
  const ampDiff = Math.abs(targetAmp - playerAmp);   // scale ~0..50
  const freqPenalty = freqDiff * 17;
  const ampPenalty = ampDiff * 1.45;
  return Math.max(0, Math.min(100, Math.round(100 - freqPenalty - ampPenalty)));
}

// ============================================================================
// 1. TRACTOR BEAM ESCAPE (Thrust Physics, Cooling & Emitter Overload)
// ============================================================================
export interface TractorEscapeState {
  distance: number; // 0 = captured, 100 = hyperspace jump clear
  heat: number; // 0..100 engine thermal load
  overboostCharge: number; // 0..100 capacitor charge
  emittersRemaining: number; // 3 -> 0 reduces beam pull
  pullStrength: number; // base drag per tick
  ticksElapsed: number;
  overheated: boolean;
  lastEventNote: string;
  finished: boolean;
  won: boolean;
}

export function createTractorEscapeState(): TractorEscapeState {
  return {
    distance: 46,
    heat: 18,
    overboostCharge: 35,
    emittersRemaining: 3,
    pullStrength: 3.1,
    ticksElapsed: 0,
    overheated: false,
    lastEventNote: 'Locked in cruiser tractor beam! Pulse thrusters, vent heat, and overload all 3 emitters.',
    finished: false,
    won: false,
  };
}

export function stepTractorEscapeState(
  state: TractorEscapeState,
  action: 'coast' | 'boost' | 'vent' | 'overload_emitter',
  rng: RngFn = Math.random
): TractorEscapeState {
  if (state.finished) return state;

  let distance = state.distance;
  let heat = state.heat;
  let charge = state.overboostCharge;
  let emitters = state.emittersRemaining;
  let overheated = state.overheated;
  let note = state.lastEventNote;

  const drag = Math.max(1.2, state.pullStrength * (0.45 + emitters * 0.22));

  if (overheated) {
    heat = Math.max(0, heat - 22);
    distance = Math.max(0, distance - drag * 1.3);
    charge = Math.min(100, charge + 10);
    if (heat <= 35) {
      overheated = false;
      note = 'Thruster manifolds cooled—thrusters back online!';
    } else {
      note = `Thermal lockout active (${Math.round(heat)}% heat) — tractor dragging hull inward!`;
    }
  } else if (action === 'boost') {
    const push = 9.5 + rng() * 3.5;
    distance = Math.min(100, distance + push - drag);
    heat = Math.min(100, heat + 18);
    charge = Math.min(100, charge + 22);
    note = `Afterburner pulse (+${push.toFixed(1)}% separation)!`;
    if (heat >= 96) {
      overheated = true;
      note = 'Engine thermal blowout! Cooling vent engaged automatically.';
    }
  } else if (action === 'vent') {
    heat = Math.max(0, heat - 32);
    distance = Math.max(0, distance - drag * 0.85);
    charge = Math.min(100, charge + 18);
    note = 'Vented plasma coolant (-32% heat, +18% Capacitor).';
  } else if (action === 'overload_emitter') {
    if (charge >= 50 && emitters > 0) {
      emitters -= 1;
      charge = Math.max(0, charge - 50);
      heat = Math.min(100, heat + 10);
      distance = Math.min(100, distance + 11 - drag * 0.5);
      note =
        emitters === 0
          ? 'All 3 tractor emitters shattered—punch the hyperdrive!'
          : `Ion surge overloaded Tractor Emitter (${emitters} left)! Beam weakened.`;
    } else {
      distance = Math.max(0, distance - drag);
      charge = Math.min(100, charge + 12);
      note = emitters <= 0 ? 'No emitters left—boost clear!' : 'Need 50% Capacitor Charge to overload emitter.';
    }
  } else {
    distance = Math.max(0, distance - drag * 0.72);
    heat = Math.max(0, heat - 7);
    charge = Math.min(100, charge + 14);
  }

  const won = distance >= 100;
  const lost = distance <= 0 || state.ticksElapsed >= 42;
  const finished = won || lost;

  return {
    ...state,
    distance: Math.round(distance * 10) / 10,
    heat: Math.round(heat),
    overboostCharge: Math.round(charge),
    emittersRemaining: emitters,
    ticksElapsed: state.ticksElapsed + 1,
    overheated,
    lastEventNote: won
      ? 'Escaped tractor envelope — hyperdrive jump engaged!'
      : lost
        ? 'Pulled into dreadnought docking clamps!'
        : note,
    finished,
    won,
  };
}

export function scoreTractorEscape(state: TractorEscapeState): number {
  if (!state.won) {
    return Math.max(18, Math.round(state.distance * 0.58));
  }
  const emitterBonus = (3 - state.emittersRemaining) * 6;
  const speedBonus = Math.max(0, (32 - state.ticksElapsed) * 0.9);
  return Math.min(100, Math.round(74 + emitterBonus + speedBonus));
}
