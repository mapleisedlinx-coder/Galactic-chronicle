import type { RngFn } from '../enginePrimitives';
// ============================================================================
// 7. HYPERWAVE SIGNAL INTERCEPT (3-Band Frequency Capture & Trace Jam)
// ============================================================================
export type SignalBand = 0 | 1 | 2;

export type SignalPacketKind = 'allied_intel' | 'cipher_burst' | 'hunter_trace';

export interface HyperwaveInterceptState {
  tick: number;
  maxTicks: number;
  captured: number;
  targetCaptures: number;
  traceRisk: number; // 0..100
  bandPackets: [SignalPacketKind | null, SignalPacketKind | null, SignalPacketKind | null];
  jamCooldown: number;
  lastNote: string;
  finished: boolean;
  won: boolean;
}

function rollBandPackets(rng: RngFn): [SignalPacketKind | null, SignalPacketKind | null, SignalPacketKind | null] {
  const bands: [SignalPacketKind | null, SignalPacketKind | null, SignalPacketKind | null] = [null, null, null];
  const primaryBand = Math.floor(rng() * 3) % 3;
  bands[primaryBand] = rng() < 0.35 ? 'cipher_burst' : 'allied_intel';
  const secondBand = (primaryBand + 1 + (Math.floor(rng() * 2) % 2)) % 3;
  if (rng() < 0.72) {
    bands[secondBand] = 'hunter_trace';
  }
  return bands;
}

export function createHyperwaveInterceptState(rng: RngFn = Math.random): HyperwaveInterceptState {
  return {
    tick: 1,
    maxTicks: 12,
    captured: 0,
    targetCaptures: 6,
    traceRisk: 12,
    bandPackets: rollBandPackets(rng),
    jamCooldown: 0,
    lastNote: 'Intercept blue/gold transmissions across Bands 1–3 while jamming red Imperial trace spikes!',
    finished: false,
    won: false,
  };
}

export function stepHyperwaveInterceptState(
  state: HyperwaveInterceptState,
  action: { kind: 'intercept'; band: SignalBand } | { kind: 'jam' } | { kind: 'pass' },
  rng: RngFn = Math.random
): HyperwaveInterceptState {
  if (state.finished) return state;

  let captured = state.captured;
  let traceRisk = state.traceRisk;
  let jamCooldown = Math.max(0, state.jamCooldown - 1);
  let note = '';

  if (action.kind === 'jam') {
    if (state.jamCooldown > 0) {
      traceRisk = Math.min(100, traceRisk + 12);
      note = 'Jammer capacitors recharging — trace crept upward!';
    } else {
      traceRisk = Math.max(0, traceRisk - 28);
      jamCooldown = 2;
      note = 'Broadcast chaff burst! Cleared -28% counter-trace risk.';
    }
  } else if (action.kind === 'intercept') {
    const packet = state.bandPackets[action.band];
    if (packet === 'cipher_burst') {
      captured += 2;
      traceRisk = Math.min(100, traceRisk + 10);
      note = `Decoded priority Gold Cipher Burst on Band ${action.band + 1} (+2 Intel)!`;
    } else if (packet === 'allied_intel') {
      captured += 1;
      traceRisk = Math.min(100, traceRisk + 7);
      note = `Captured clean subspace packet on Band ${action.band + 1} (+1 Intel).`;
    } else if (packet === 'hunter_trace') {
      traceRisk = Math.min(100, traceRisk + 28);
      note = `TRAP! Tapped a Hunter-Trace spike on Band ${action.band + 1} (+28% Trace)!`;
    } else {
      traceRisk = Math.min(100, traceRisk + 14);
      note = `Static hiss on empty Band ${action.band + 1} (+14% Trace).`;
    }
  } else {
    traceRisk = Math.max(0, traceRisk - 6);
    note = 'Went silent for one frequency cycle (-6% Trace).';
  }

  if (captured >= state.targetCaptures && traceRisk < 100) {
    return {
      ...state,
      captured,
      traceRisk,
      jamCooldown,
      lastNote: `Transmission scrubbed and archived (${captured} packets captured)!`,
      finished: true,
      won: true,
    };
  }

  const nextTick = state.tick + 1;
  if (traceRisk >= 100 || nextTick > state.maxTicks) {
    return {
      ...state,
      tick: Math.min(state.maxTicks, nextTick),
      captured,
      traceRisk: Math.min(100, traceRisk),
      jamCooldown,
      lastNote:
        traceRisk >= 100
          ? 'ISBlast counter-trace locked onto your transceiver!'
          : 'Subspace carrier window closed before full decryption!',
      finished: true,
      won: false,
    };
  }

  return {
    ...state,
    tick: nextTick,
    captured,
    traceRisk,
    jamCooldown,
    bandPackets: rollBandPackets(rng),
    lastNote: note,
  };
}

export function scoreHyperwaveIntercept(state: HyperwaveInterceptState): number {
  if (!state.won) return Math.max(20, Math.round(state.captured * 9));
  const speedBonus = Math.max(0, (state.maxTicks - state.tick) * 2.5);
  const stealthBonus = Math.max(0, Math.round((100 - state.traceRisk) * 0.18));
  return Math.min(100, Math.round(74 + speedBonus + stealthBonus));
}

// ============================================================================
// 8. IMPERIAL CHAIN-CODE CIPHER (4-Slot Aurebesh Mastermind)
// ============================================================================
export const AUREBESH_GLYPHS = ['Aurek', 'Besh', 'Cresh', 'Dorn', 'Esk', 'Forn'] as const;

export type AurebeshGlyph = (typeof AUREBESH_GLYPHS)[number];

export interface CodeCylinderAttempt {
  guess: [AurebeshGlyph, AurebeshGlyph, AurebeshGlyph, AurebeshGlyph];
  exact: number;
  misplaced: number;
}

export interface CodeCylinderState {
  secret: [AurebeshGlyph, AurebeshGlyph, AurebeshGlyph, AurebeshGlyph];
  attempts: CodeCylinderAttempt[];
  maxAttempts: number;
  lastNote: string;
  finished: boolean;
  won: boolean;
}

export function createCodeCylinderState(rng: RngFn = Math.random): CodeCylinderState {
  const pool = [...AUREBESH_GLYPHS];
  const secret: AurebeshGlyph[] = [];
  for (let i = 0; i < 4; i++) {
    const idx = Math.floor(rng() * pool.length) % pool.length;
    secret.push(pool[idx]);
    pool.splice(idx, 1);
  }
  return {
    secret: secret as [AurebeshGlyph, AurebeshGlyph, AurebeshGlyph, AurebeshGlyph],
    attempts: [],
    maxAttempts: 6,
    lastNote: 'Deduce the 4-glyph Imperial Chain-Code sequence in 6 probes. Green = exact slot, Amber = wrong slot.',
    finished: false,
    won: false,
  };
}

export function evaluateCodeCylinderGuess(
  secret: readonly AurebeshGlyph[],
  guess: readonly AurebeshGlyph[]
): { exact: number; misplaced: number } {
  let exact = 0;
  const secretRest: AurebeshGlyph[] = [];
  const guessRest: AurebeshGlyph[] = [];
  for (let i = 0; i < 4; i++) {
    if (guess[i] === secret[i]) {
      exact += 1;
    } else {
      secretRest.push(secret[i]);
      guessRest.push(guess[i]);
    }
  }
  let misplaced = 0;
  for (const g of guessRest) {
    const foundIdx = secretRest.indexOf(g);
    if (foundIdx !== -1) {
      misplaced += 1;
      secretRest.splice(foundIdx, 1);
    }
  }
  return { exact, misplaced };
}

export function submitCodeCylinderGuess(
  state: CodeCylinderState,
  guess: [AurebeshGlyph, AurebeshGlyph, AurebeshGlyph, AurebeshGlyph]
): CodeCylinderState {
  if (state.finished) return state;
  const { exact, misplaced } = evaluateCodeCylinderGuess(state.secret, guess);
  const nextAttempts: CodeCylinderAttempt[] = [...state.attempts, { guess, exact, misplaced }];
  const won = exact === 4;
  const lost = !won && nextAttempts.length >= state.maxAttempts;

  return {
    ...state,
    attempts: nextAttempts,
    finished: won || lost,
    won,
    lastNote: won
      ? `Chain-code cylinder unlocked in ${nextAttempts.length} probe${nextAttempts.length === 1 ? '' : 's'}!`
      : lost
        ? `Cipher cylinder locked down! Secret was ${state.secret.join(' · ')}.`
        : `Probe #${nextAttempts.length}: ${exact} Exact · ${misplaced} Present elsewhere.`,
  };
}

export function scoreCodeCylinder(state: CodeCylinderState): number {
  if (!state.won) {
    const bestExact = state.attempts.reduce((max, a) => Math.max(max, a.exact), 0);
    return Math.max(22, 24 + bestExact * 9);
  }
  const attemptsUsed = state.attempts.length;
  return Math.max(75, Math.min(100, 104 - attemptsUsed * 5));
}

// ============================================================================
// 9. CARBONITE & CRYO-STASIS CALIBRATION (Dual-Valve Thermal/Pressure Lock)
// ============================================================================
export interface CarboniteCalibrationState {
  cycle: number;
  maxCycles: number;
  temperature: number; // target 38..62
  pressure: number; // target 38..62
  stableCycles: number;
  targetStableCycles: number;
  lastNote: string;
  finished: boolean;
  won: boolean;
}

export function createCarboniteCalibrationState(
  rng: RngFn = Math.random
): CarboniteCalibrationState {
  return {
    cycle: 1,
    maxCycles: 10,
    temperature: 24 + Math.round(rng() * 14),
    pressure: 64 + Math.round(rng() * 14),
    stableCycles: 0,
    targetStableCycles: 4,
    lastNote: 'Keep BOTH Cryo Temp and Chamber Pressure inside 38–62% for 4 stabilization cycles!',
    finished: false,
    won: false,
  };
}

export function stepCarboniteCalibration(
  state: CarboniteCalibrationState,
  action: 'cool_pressurize' | 'heat_bleed' | 'cool_bleed' | 'heat_pressurize',
  rng: RngFn = Math.random
): CarboniteCalibrationState {
  if (state.finished) return state;

  const driftTemp = Math.round((rng() - 0.5) * 8);
  const driftPress = Math.round((rng() - 0.5) * 8);

  let dT = 0;
  let dP = 0;
  if (action === 'cool_pressurize') {
    dT = -12;
    dP = 12;
  } else if (action === 'heat_bleed') {
    dT = 12;
    dP = -12;
  } else if (action === 'cool_bleed') {
    dT = -12;
    dP = -12;
  } else {
    dT = 12;
    dP = 12;
  }

  const nextTemp = Math.max(0, Math.min(100, state.temperature + dT + driftTemp));
  const nextPress = Math.max(0, Math.min(100, state.pressure + dP + driftPress));

  const inZone = nextTemp >= 38 && nextTemp <= 62 && nextPress >= 38 && nextPress <= 62;
  const nextStable = state.stableCycles + (inZone ? 1 : 0);
  const won = nextStable >= state.targetStableCycles;
  const lost = !won && (nextTemp <= 4 || nextTemp >= 96 || nextPress <= 4 || nextPress >= 96 || state.cycle >= state.maxCycles);

  return {
    ...state,
    cycle: won || lost ? state.cycle : state.cycle + 1,
    temperature: nextTemp,
    pressure: nextPress,
    stableCycles: nextStable,
    finished: won || lost,
    won,
    lastNote: won
      ? 'Perfect carbonite crystal seal achieved — specimen alive in stable hibernation!'
      : lost
        ? 'Cryo-chamber containment ruptured — hibernation failed!'
        : inZone
          ? `Stabilization lock held (${nextStable}/${state.targetStableCycles})! Keep gauges balanced.`
          : `Gauges shifted (Temp ${nextTemp}%, Press ${nextPress}%) — adjust valves toward 38–62%!`,
  };
}

export function scoreCarboniteCalibration(state: CarboniteCalibrationState): number {
  if (!state.won) return Math.max(22, Math.round(state.stableCycles * 13));
  const cycleBonus = Math.max(0, (state.maxCycles - state.cycle) * 4);
  return Math.min(100, 78 + cycleBonus);
}
