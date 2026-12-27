import type { RngFn } from '../enginePrimitives';
// ============================================================================
// 2. ASTROMECH CONDUIT CIRCUIT (4x4 Directional Power Routing)
// ============================================================================
export type ConduitShape = 'straight' | 'corner' | 'tee';

export interface CircuitTile {
  shape: ConduitShape;
  rot: 0 | 1 | 2 | 3; // 90 deg clockwise steps
  booster?: boolean;
  locked?: boolean;
}

const BASE_PORTS: Record<ConduitShape, [boolean, boolean, boolean, boolean]> = {
  // [N, E, S, W]
  straight: [false, true, false, true], // E-W at rot=0
  corner: [false, true, true, false],   // E-S at rot=0
  tee: [false, true, true, true],       // E-S-W at rot=0
};

export function getTilePorts(tile: CircuitTile): [boolean, boolean, boolean, boolean] {
  const base = BASE_PORTS[tile.shape];
  const r = ((tile.rot % 4) + 4) % 4;
  return [
    base[(0 - r + 4) % 4],
    base[(1 - r + 4) % 4],
    base[(2 - r + 4) % 4],
    base[(3 - r + 4) % 4],
  ];
}

export function createAstromechCircuitPuzzle(rng: RngFn = Math.random): CircuitTile[][] {
  // Canonical solved layout routing W-in at (0,0) to E-out at (3,3) via both (1,2) & (2,2) boosters
  const template: Array<Array<{ shape: ConduitShape; rot: 0 | 1 | 2 | 3; booster?: boolean; locked?: boolean }>> = [
    [
      { shape: 'corner', rot: 0, locked: false }, // connects E-S (receives West via source adapter or straight -> wait let's put straight/corner!)
      { shape: 'straight', rot: 0 },
      { shape: 'corner', rot: 1 }, // S-W
      { shape: 'corner', rot: 2 },
    ],
    [
      { shape: 'straight', rot: 1 },
      { shape: 'corner', rot: 3 },
      { shape: 'tee', rot: 2, booster: true }, // N-S-W
      { shape: 'corner', rot: 1 },
    ],
    [
      { shape: 'corner', rot: 3 },
      { shape: 'tee', rot: 0 },
      { shape: 'corner', rot: 3, booster: true }, // N-E
      { shape: 'corner', rot: 1 }, // S-W
    ],
    [
      { shape: 'straight', rot: 0 },
      { shape: 'corner', rot: 0 },
      { shape: 'corner', rot: 3 },
      { shape: 'corner', rot: 3 }, // receives N or W -> wait let's verify clean path!
    ],
  ];

  // Clean guaranteed connected path:
  // (0,0) W->E: straight(0) -> (0,1) W->S: corner(1) -> (1,1) N->E: corner(3) -> (1,2) W->S tee(2)-> (2,2) N->E corner(3) -> (2,3) W->S corner(1) -> (3,3) N->E corner(3)
  template[0][0] = { shape: 'straight', rot: 0 }; // W & E
  template[0][1] = { shape: 'corner', rot: 1 };   // S & W
  template[0][2] = { shape: 'tee', rot: 1 };
  template[0][3] = { shape: 'corner', rot: 2 };
  template[1][0] = { shape: 'corner', rot: 0 };
  template[1][1] = { shape: 'corner', rot: 3 };   // N & E
  template[1][2] = { shape: 'tee', rot: 0, booster: true }; // E & S & W
  template[1][3] = { shape: 'straight', rot: 1 };
  template[2][0] = { shape: 'straight', rot: 1 };
  template[2][1] = { shape: 'corner', rot: 1 };
  template[2][2] = { shape: 'corner', rot: 3, booster: true }; // N & E
  template[2][3] = { shape: 'corner', rot: 1 };   // S & W
  template[3][0] = { shape: 'corner', rot: 3 };
  template[3][1] = { shape: 'straight', rot: 0 };
  template[3][2] = { shape: 'tee', rot: 0 };
  template[3][3] = { shape: 'corner', rot: 3 };   // N & E (wait rot=3 has [N,E] -> base [E,S] rotated 3 clockwise shifts right by 3: index0=base[(0-3+4)%4]=base[1]=E(true), index1=base[(1-3+4)%4]=base[2]=S(true)! So rot=3 is N & E!)

  // Scramble non-trivial rotations deterministically so user actually solves it
  return template.map((row, r) =>
    row.map((cell, c) => {
      const shift = (((r === 0 && c === 0) || (r === 3 && c === 3))
        ? 1
        : 1 + (Math.floor(rng() * 3) % 3)) as 0 | 1 | 2 | 3;
      return {
        ...cell,
        rot: (((cell.rot + shift) % 4) as 0 | 1 | 2 | 3),
      };
    })
  );
}

export function rotateCircuitTile(grid: CircuitTile[][], r: number, c: number): CircuitTile[][] {
  return grid.map((row, ri) =>
    row.map((tile, ci) => {
      if (ri !== r || ci !== c || tile.locked) return tile;
      return { ...tile, rot: (((tile.rot + 1) % 4) as 0 | 1 | 2 | 3) };
    })
  );
}

export function evaluateCircuitPower(grid: CircuitTile[][]): {
  connectedKeys: string[];
  poweredOutput: boolean;
  boostersPowered: number;
} {
  const rows = grid.length;
  const cols = grid[0]?.length ?? 0;
  const visited = new Set<string>();
  const queue: Array<[number, number]> = [];

  // Entry port at (0,0) must expose West (index 3)
  if (rows > 0 && cols > 0 && getTilePorts(grid[0][0])[3]) {
    visited.add('0,0');
    queue.push([0, 0]);
  }

  const dirs: Array<{ dr: number; dc: number; outIdx: number; inIdx: number }> = [
    { dr: -1, dc: 0, outIdx: 0, inIdx: 2 },
    { dr: 0, dc: 1, outIdx: 1, inIdx: 3 },
    { dr: 1, dc: 0, outIdx: 2, inIdx: 0 },
    { dr: 0, dc: -1, outIdx: 3, inIdx: 1 },
  ];

  while (queue.length > 0) {
    const [r, c] = queue.shift()!;
    const ports = getTilePorts(grid[r][c]);
    for (const d of dirs) {
      if (!ports[d.outIdx]) continue;
      const nr = r + d.dr;
      const nc = c + d.dc;
      if (nr < 0 || nr >= rows || nc < 0 || nc >= cols) continue;
      const key = `${nr},${nc}`;
      if (visited.has(key)) continue;
      const neighborPorts = getTilePorts(grid[nr][nc]);
      if (neighborPorts[d.inIdx]) {
        visited.add(key);
        queue.push([nr, nc]);
      }
    }
  }

  const outConnected =
    visited.has(`${rows - 1},${cols - 1}`) && getTilePorts(grid[rows - 1][cols - 1])[1];
  let boostersPowered = 0;
  for (const key of visited) {
    const [rr, cc] = key.split(',').map(Number);
    if (grid[rr]?.[cc]?.booster) boostersPowered += 1;
  }

  return {
    connectedKeys: Array.from(visited),
    poweredOutput: outConnected,
    boostersPowered,
  };
}

export function scoreAstromechCircuit(moves: number, boostersPowered: number, won: boolean): number {
  if (!won) return 32;
  const par = 14;
  const moveBonus = Math.max(0, (par - moves) * 2);
  return Math.max(72, Math.min(100, Math.round(78 + boostersPowered * 8 + moveBonus)));
}
