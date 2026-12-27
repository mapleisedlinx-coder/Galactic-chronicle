import type { RngFn } from '../enginePrimitives';
// ============================================================================
// 5. HOLOCRON KYBER LATTICE ALCHEMY (3x3 Force Equilibrium Puzzle)
// ============================================================================
export interface HolocronAlchemyState {
  grid: boolean[][]; // true = harmonic cyan, false = shadow dormant
  moves: number;
  stability: number;
  lastNote: string;
  finished: boolean;
  won: boolean;
}

function toggleCell(grid: boolean[][], r: number, c: number) {
  if (r >= 0 && r < 3 && c >= 0 && c < 3) {
    grid[r][c] = !grid[r][c];
  }
}

export function applyAlchemyGridPulse(
  grid: boolean[][],
  r: number,
  c: number,
  mode: 'cross' | 'single'
): boolean[][] {
  const next = grid.map((row) => [...row]);
  toggleCell(next, r, c);
  if (mode === 'cross') {
    toggleCell(next, r - 1, c);
    toggleCell(next, r + 1, c);
    toggleCell(next, r, c - 1);
    toggleCell(next, r, c + 1);
  }
  return next;
}

export function isAlchemySolved(grid: boolean[][]): boolean {
  return grid.every((row) => row.every(Boolean));
}

export function createHolocronAlchemyState(rng: RngFn = Math.random): HolocronAlchemyState {
  // Start from solved lattice and apply 3-4 reverse cross pulses so puzzle is always solvable
  let grid: boolean[][] = [
    [true, true, true],
    [true, true, true],
    [true, true, true],
  ];
  const picks: Array<[number, number]> = [
    [0, 0],
    [1, 1],
    [2, 2],
    [0, 2],
    [2, 0],
    [1, 0],
  ];
  const steps = 3 + (Math.floor(rng() * 2) % 2);
  for (let i = 0; i < steps; i++) {
    const [pr, pc] = picks[Math.floor(rng() * picks.length) % picks.length];
    grid = applyAlchemyGridPulse(grid, pr, pc, 'cross');
  }
  if (isAlchemySolved(grid)) {
    grid = applyAlchemyGridPulse(grid, 1, 1, 'cross');
  }
  return {
    grid,
    moves: 0,
    stability: 100,
    lastNote: 'Bring all 9 Kyber Lattice nodes to Luminous Cyan using Cross Pulses or Focus Taps.',
    finished: false,
    won: false,
  };
}

export function stepHolocronAlchemy(
  state: HolocronAlchemyState,
  r: number,
  c: number,
  mode: 'cross' | 'single'
): HolocronAlchemyState {
  if (state.finished) return state;
  const nextGrid = applyAlchemyGridPulse(state.grid, r, c, mode);
  const nextMoves = state.moves + 1;
  const stabilityCost = mode === 'single' ? 14 : 5;
  const nextStability = Math.max(0, state.stability - stabilityCost);
  const solved = isAlchemySolved(nextGrid);
  const collapsed = !solved && nextStability <= 0;

  return {
    grid: nextGrid,
    moves: nextMoves,
    stability: nextStability,
    lastNote: solved
      ? `Lattice unified into Living Kyber Resonance in ${nextMoves} pulses!`
      : collapsed
        ? 'Holocron crystal cracked under unstable channeling!'
        : `${mode === 'single' ? 'Precision Focus' : 'Cross Harmonic'} pulse applied at (${r + 1},${c + 1}).`,
    finished: solved || collapsed,
    won: solved,
  };
}

export function scoreHolocronAlchemy(state: HolocronAlchemyState): number {
  if (!state.won) return 28;
  return Math.max(72, Math.min(100, Math.round(70 + state.stability * 0.28 + Math.max(0, 8 - state.moves) * 2)));
}
