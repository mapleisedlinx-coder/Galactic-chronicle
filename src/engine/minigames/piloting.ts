import type { RngFn } from '../enginePrimitives';
// ============================================================================
// 6. PROTON TORPEDO TRENCH RUN (3-Lane Exhaust Port Lock)
// ============================================================================
export interface TrenchTorpedoState {
  lane: 0 | 1 | 2;
  targetLane: 0 | 1 | 2;
  turretLane: 0 | 1 | 2;
  progress: number; // 0..100 toward exhaust port
  shields: number; // 0..100
  torpedoes: number;
  lockCharge: number; // 0..100
  shotsDodged: number;
  lastNote: string;
  finished: boolean;
  won: boolean;
}

export function createTrenchTorpedoState(rng: RngFn = Math.random): TrenchTorpedoState {
  const targetLane = (Math.floor(rng() * 3) % 3) as 0 | 1 | 2;
  const turretLane = ((targetLane + 1) % 3) as 0 | 1 | 2;
  return {
    lane: 1,
    targetLane,
    turretLane,
    progress: 0,
    shields: 100,
    torpedoes: 2,
    lockCharge: 0,
    shotsDodged: 0,
    lastNote: 'Stay in the thermal exhaust trench, evade red turbolaser sweeps, and fire Proton Torpedoes at 100% Lock!',
    finished: false,
    won: false,
  };
}

export function stepTrenchTorpedoState(
  state: TrenchTorpedoState,
  action: 'left' | 'right' | 'advance' | 'fire_torpedo',
  rng: RngFn = Math.random
): TrenchTorpedoState {
  if (state.finished) return state;

  let lane = state.lane;
  if (action === 'left') lane = Math.max(0, lane - 1) as 0 | 1 | 2;
  if (action === 'right') lane = Math.min(2, lane + 1) as 0 | 1 | 2;

  let progress = Math.min(100, state.progress + (action === 'advance' ? 14 : 9));
  let shields = state.shields;
  let torpedoes = state.torpedoes;
  let lockCharge = state.lockCharge;
  let shotsDodged = state.shotsDodged;
  let note = '';

  // Check torpedo launch attempt
  if (action === 'fire_torpedo') {
    if (torpedoes <= 0) {
      note = 'Torpedo bays empty!';
    } else {
      torpedoes -= 1;
      const inLockWindow = progress >= 75 && lane === state.targetLane && lockCharge >= 60;
      if (inLockWindow) {
        return {
          ...state,
          lane,
          progress: 100,
          torpedoes,
          lockCharge: 100,
          lastNote: 'Direct impact! Proton torpedoes banked into the thermal exhaust port!',
          finished: true,
          won: true,
        };
      }
      note =
        progress < 75
          ? 'Fired too early — exhaust port out of range! Wait until 75%+ distance.'
          : lane !== state.targetLane
            ? `Torpedo skimmed trench armor! Align to Lane ${state.targetLane + 1} before firing!`
            : 'Targeting computer not locked yet (need 60%+ lock charge)!';
      if (torpedoes <= 0) {
        return {
          ...state,
          lane,
          progress,
          torpedoes: 0,
          lockCharge,
          lastNote: `${note} Out of proton torpedoes — aborting trench run!`,
          finished: true,
          won: false,
        };
      }
    }
  }

  // Incoming turret fire check
  if (lane === state.turretLane) {
    const dmg = 22;
    shields = Math.max(0, shields - dmg);
    note = note || `Turbolaser sweep clipped deflector shields (-${dmg}% shields)!`;
  } else {
    shotsDodged += 1;
    if (!note) note = `Evaded turret battery in Lane ${state.turretLane + 1}.`;
  }

  if (shields <= 0) {
    return {
      ...state,
      lane,
      progress,
      shields: 0,
      torpedoes,
      lockCharge,
      shotsDodged,
      lastNote: 'Deflector shields collapsed inside the trench!',
      finished: true,
      won: false,
    };
  }

  // Target lock builds faster when aligned with targetLane
  if (lane === state.targetLane) {
    lockCharge = Math.min(100, lockCharge + 28);
    if (progress >= 75 && lockCharge >= 60 && action !== 'fire_torpedo') {
      note = `TARGET LOCK READY (${lockCharge}%) — FIRE PROTON TORPEDOES NOW!`;
    }
  } else {
    lockCharge = Math.max(0, lockCharge - 10);
  }

  // Overshot exhaust shaft without firing
  if (progress >= 100 && action !== 'fire_torpedo') {
    if (lane === state.targetLane && lockCharge >= 60 && torpedoes > 0) {
      note = 'Final moment at the exhaust shaft — FIRE NOW!';
      progress = 98;
    } else {
      return {
        ...state,
        lane,
        progress: 100,
        shields,
        torpedoes,
        lockCharge,
        shotsDodged,
        lastNote: 'Overshot the thermal exhaust port without a clean torpedo lock!',
        finished: true,
        won: false,
      };
    }
  }

  const nextTurret = (Math.floor(rng() * 3) % 3) as 0 | 1 | 2;
  const shiftTarget = progress >= 45 && progress < 72 && rng() < 0.25 ? ((state.targetLane + 1) % 3) as 0 | 1 | 2 : state.targetLane;

  return {
    ...state,
    lane,
    targetLane: shiftTarget,
    turretLane: nextTurret,
    progress,
    shields,
    torpedoes,
    lockCharge,
    shotsDodged,
    lastNote: note,
  };
}

export function scoreTrenchTorpedo(state: TrenchTorpedoState): number {
  if (!state.won) return Math.max(22, Math.round(state.progress * 0.45 + state.shotsDodged * 3));
  return Math.min(100, Math.round(74 + state.shields * 0.16 + state.torpedoes * 6 + Math.min(8, state.shotsDodged)));
}
