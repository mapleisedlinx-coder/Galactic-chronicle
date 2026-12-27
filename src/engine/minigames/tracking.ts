import type { RngFn } from '../enginePrimitives';
// ============================================================================
// 3. HOLO-TRACKER BOUNTY TRIANGULATION (5x5 Probe Triangulation + Intercept)
// ============================================================================
export interface BountyScanReading {
  x: number;
  y: number;
  distance: number;
  bearingHint: string;
  signalLabel: 'LOCKED' | 'HOT' | 'WARM' | 'COLD';
}

export interface BountyTrackingState {
  gridWidth: number;
  gridHeight: number;
  targetX: number;
  targetY: number;
  probesRemaining: number;
  attemptsRemaining: number;
  scans: BountyScanReading[];
  lastNote: string;
  finished: boolean;
  won: boolean;
}

export function createBountyTrackingState(rng: RngFn = Math.random): BountyTrackingState {
  const gridWidth = 5;
  const gridHeight = 5;
  return {
    gridWidth,
    gridHeight,
    targetX: Math.floor(rng() * gridWidth) % gridWidth,
    targetY: Math.floor(rng() * gridHeight) % gridHeight,
    probesRemaining: 5,
    attemptsRemaining: 2,
    scans: [],
    lastNote: 'Deploy sensor probes to triangulate the fugitive transponder, then switch to Capture Mode!',
    finished: false,
    won: false,
  };
}

function getBearingLabel(fromX: number, fromY: number, toX: number, toY: number): string {
  if (fromX === toX && fromY === toY) return 'EXACT ORIGIN';
  const ns = toY < fromY ? 'N' : toY > fromY ? 'S' : '';
  const ew = toX < fromX ? 'W' : toX > fromX ? 'E' : '';
  return `${ns}${ew}`;
}

export function scanBountySectorCell(
  state: BountyTrackingState,
  x: number,
  y: number
): BountyTrackingState {
  if (state.finished || state.probesRemaining <= 0) return state;
  if (state.scans.some((s) => s.x === x && s.y === y)) return state;

  const dist = Math.round(Math.hypot(state.targetX - x, state.targetY - y) * 10) / 10;
  const signalLabel: BountyScanReading['signalLabel'] =
    dist === 0 ? 'LOCKED' : dist <= 1.5 ? 'HOT' : dist <= 2.6 ? 'WARM' : 'COLD';
  const bearingHint = getBearingLabel(x, y, state.targetX, state.targetY);

  return {
    ...state,
    probesRemaining: state.probesRemaining - 1,
    scans: [...state.scans, { x, y, distance: dist, bearingHint, signalLabel }],
    lastNote:
      dist === 0
        ? `Probe (${x + 1},${y + 1}) struck direct beacon! Switch to Capture Mode and intercept now!`
        : `Probe (${x + 1},${y + 1}): ${signalLabel} (${dist} pc) · Bearing ${bearingHint}`,
  };
}

export function executeBountyCapture(
  state: BountyTrackingState,
  x: number,
  y: number
): BountyTrackingState {
  if (state.finished) return state;
  const hit = x === state.targetX && y === state.targetY;
  if (hit) {
    return {
      ...state,
      finished: true,
      won: true,
      lastNote: `Target apprehended at Sector (${x + 1},${y + 1})!`,
    };
  }
  const nextAttempts = state.attemptsRemaining - 1;
  if (nextAttempts <= 0) {
    return {
      ...state,
      attemptsRemaining: 0,
      finished: true,
      won: false,
      lastNote: `Target slipped hyperlane cordon! True hideout was (${state.targetX + 1},${state.targetY + 1}).`,
    };
  }
  return {
    ...state,
    attemptsRemaining: nextAttempts,
    lastNote: `Intercept at (${x + 1},${y + 1}) missed — bearing ${getBearingLabel(x, y, state.targetX, state.targetY)}. 1 final breach left!`,
  };
}

export function scoreBountyTracking(probesRemaining: number, attemptsRemaining: number, won: boolean): number {
  if (!won) return 30;
  return Math.min(100, 72 + probesRemaining * 5 + attemptsRemaining * 5);
}
