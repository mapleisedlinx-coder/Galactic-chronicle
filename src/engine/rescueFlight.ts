import { readSafeJson, writeSafeJson } from './safeStorage';
// Last Light. A flight is a sequence of inputs. Board, path and hull are the only
// sources of truth for the pilot, the route adviser and settlement of rewards.
export const ships = [
  { name: 'Piper', skill: 'Reserve tank', tip: 'Start with 2 extra fuel.' },
  {
    name: 'Kite',
    skill: 'Vault',
    tip: 'Once, jump two squares in a straight line. Skip the middle square.',
  },
  {
    name: 'Moth',
    skill: 'Tractor',
    tip: 'Once, collect all pods one square away, even diagonally. No fuel cost.',
  },
] as const;
export type Hull = 0 | 1 | 2;
export type Board = {
  cells: string;
  start: number;
  exit: number;
  pods: number[];
  fuel: number;
};
export type Pilot = {
  pos: number;
  fuel: number;
  mask: number;
  used: boolean;
  tank: boolean;
  moves: number;
};
export const TRACTOR = 25;
export const count = (mask: number) => (mask & 1) + ((mask >> 1) & 1) + ((mask >> 2) & 1);
export const square = (i: number) => 'ABCDE'[i % 5] + (1 + Math.floor(i / 5));
export const bits = (cells: string, glyph: string) =>
  Array.from(cells, (v, i) => (v === glyph ? i : -1)).filter((i) => i >= 0);
export function chart(rows: string, fuel: number): Board {
  const cells = rows.replaceAll('/', '');
  return {
    cells,
    start: cells.indexOf('S'),
    exit: cells.indexOf('E'),
    pods: bits(cells, 'p'),
    fuel,
  };
}
export function initial(b: Board, h: Hull): Pilot {
  return {
    pos: b.start,
    fuel: b.fuel + (h === 0 ? 2 : 0),
    mask: 0,
    used: false,
    tank: false,
    moves: 0,
  };
}
export const storm = (cell: string, moves: number) => cell === String(moves % 3);
export function nearby(b: Board, p: Pilot) {
  return (
    b.pods.reduce((m, t, i) => {
      const dx = Math.abs((t % 5) - (p.pos % 5)),
        dy = Math.abs(Math.floor(t / 5) - Math.floor(p.pos / 5));
      return Math.max(dx, dy) === 1 ? m | (1 << i) : m;
    }, 0) & ~p.mask
  );
}
export function step(b: Board, h: Hull, p: Pilot, t: number): Pilot | undefined {
  if (p.pos === b.exit || !Number.isInteger(t)) return;
  if (t === TRACTOR) {
    if (h !== 2 || p.used) return;
    const gain = nearby(b, p);
    if (!gain) return;
    return { ...p, used: true, mask: p.mask | gain };
  }
  const cell = b.cells[t];
  if (!cell || cell === '#' || (t === b.exit && !p.mask)) return;
  const dx = Math.abs((t % 5) - (p.pos % 5)),
    dy = Math.abs(Math.floor(t / 5) - Math.floor(p.pos / 5));
  const leap = h === 1 && !p.used && dx + dy === 2 && dx * dy === 0;
  if (!leap && dx + dy !== 1) return;
  const cost = storm(cell, p.moves) ? 3 : 1;
  if (p.fuel < cost) return;
  const gain = cell === '+' && !p.tank;
  const pos =
    cell === '@'
      ? t === b.cells.indexOf('@')
        ? b.cells.lastIndexOf('@')
        : b.cells.indexOf('@')
      : t;
  return {
    pos,
    mask: cell === 'p' ? p.mask | (1 << b.pods.indexOf(t)) : p.mask,
    used: p.used || leap,
    fuel: p.fuel - cost + (gain ? 3 : 0),
    tank: p.tank || gain,
    moves: p.moves + 1,
  };
}
export function replay(b: Board, h: Hull, path: number[]) {
  if (!Array.isArray(path) || path.length > b.fuel + 6 || ![0, 1, 2].includes(h)) return;
  const history = [initial(b, h)];
  for (const t of path) {
    const p = step(b, h, history[history.length - 1], t);
    if (!p) return;
    history.push(p);
  }
  return history;
}
export function options(b: Board, h: Hull, p: Pilot) {
  const valid = new Map<number, Pilot>();
  const u = p.pos;
  const targets = [u - 5, u + 1, u + 5, u - 1];
  if (!p.used && h === 1) targets.push(u - 10, u + 2, u + 10, u - 2);
  if (!p.used && h === 2 && nearby(b, p)) valid.set(TRACTOR, step(b, h, p, TRACTOR)!);
  for (const t of targets) {
    if (t < 0 || t >= 25) continue;
    const n = step(b, h, p, t);
    if (n) valid.set(t, n);
  }
  return valid;
}
// Breadth first, with dominance pruning. Identical positions with the same
// storm phase and resources never benefit from a later, less fuelled arrival.
export function solve(b: Board, h: Hull, p = initial(b, h), goal = 7) {
  const queue = [{ p, path: [] as number[] }],
    seen = new Map<number, number>();
  for (let i = 0; i < queue.length; i++) {
    const { p: from, path } = queue[i];
    for (const [t, n] of options(b, h, from)) {
      if (n.pos === b.exit) {
        if ((n.mask & goal) === goal) return [...path, t];
        continue;
      }
      const key =
        n.pos + 25 * (n.mask + 8 * (Number(n.used) + 2 * Number(n.tank) + 4 * (n.moves % 3)));
      if ((seen.get(key) ?? -1) >= n.fuel) continue;
      seen.set(key, n.fuel);
      queue.push({ p: n, path: [...path, t] });
    }
  }
}
export function dayKey(date = new Date()) {
  return date.toISOString().slice(0, 10);
}
// A stable UTC seed and a bounded search keep all clients on the same
// solvable flight, including offline. One charge can be picked up per route.
export function daily(day: string) {
  let seed = Number(day.replaceAll('-', '')) >>> 0;
  const roll = (n: number) =>
    Math.floor(((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296) * n);
  const hull = roll(3) as Hull;
  for (let i = 0; i < 32; i++) {
    const cells = Array.from('SEppp####+@@012..........');
    for (let j = 24; j > 0; j--) {
      const k = roll(j + 1);
      [cells[j], cells[k]] = [cells[k], cells[j]];
    }
    const b = chart(cells.join(''), 13);
    const route = solve(b, hull);
    if (route && route.length >= 9) return { board: b, hull, par: route.length };
  }
  const board = chart('....E/.#.#p/..p../.###./Sp..+', 14);
  return { board, hull, par: solve(board, hull)!.length };
}
export type DailyLog = {
  day: string;
  path: number[];
  best: number;
  streak: number;
  lastWin: string;
};
const key = 'gc_lastlight_daily_v1';
export function readDaily(day: string, b: Board, h: Hull): DailyLog {
  const blank = { day, path: [], best: 0, streak: 0, lastWin: '' };
  try {
    const data = readSafeJson<Record<string, unknown> | null>(key, null);
    if (!data || typeof data !== 'object') return blank;
    const streak = data.streak;
    const lastWin = data.lastWin;
    if (
      typeof streak !== 'number' ||
      !Number.isSafeInteger(streak) ||
      streak < 0 ||
      typeof lastWin !== 'string'
    )
      return blank;
    if (data.day !== day)
      return Date.parse(day) - Date.parse(lastWin) === 86400000
        ? { ...blank, streak, lastWin }
        : blank;
    const path = Array.isArray(data.path) && data.path.every((n) => typeof n === 'number')
      ? (data.path as number[])
      : [];
    const best = data.best;
    return {
      day,
      path: replay(b, h, path) ? path : [],
      best:
        typeof best === 'number' && Number.isSafeInteger(best) && best > 0 && best <= b.fuel + 6
          ? best
          : 0,
      streak,
      lastWin,
    };
  } catch {
    return blank;
  }
}
export function updateDaily(log: DailyLog, path: number[], p: Pilot, b: Board): DailyLog {
  if (p.pos !== b.exit || p.mask !== 7) return { ...log, path };
  return {
    ...log,
    path,
    best: log.best ? Math.min(log.best, path.length) : path.length,
    streak: log.lastWin === log.day ? log.streak : log.streak + 1,
    lastWin: log.day,
  };
}
export function writeDaily(log: DailyLog) {
  if (log.day !== dayKey()) return false;
  return writeSafeJson(key, log);
}
