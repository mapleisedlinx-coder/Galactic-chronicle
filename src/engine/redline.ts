import type { OwnedRacerRecord } from './types';

// One physics tick always represents 1/60 second. Course coordinates are in
// metres longitudinally and half-track widths laterally.
export const HZ = 60;
export const tracks = [
  {
    id: 'taris_swoop_strip',
    name: 'Neon Mile',
    planet: 'Taris',
    length: 2400,
    pace: 24.0,
    bend: 1,
    gates: [0, -0.55, -0.35, 0.48, 0.57, 0, -0.49, 0.42, -0.32, 0],
  },
  {
    id: 'boonta_eve_classic',
    name: 'Twin Suns',
    planet: 'Tatooine',
    length: 2850,
    pace: 25.0,
    bend: 1.25,
    gates: [0.3, 0.58, -0.22, -0.6, 0.1, 0.55, -0.5, -0.62, 0.4, 0.12, -0.56, 0.28],
  },
  {
    id: 'malastare_dug_derby',
    name: 'Vapor Run',
    planet: 'Malastare',
    length: 3000,
    pace: 24.6,
    bend: 1.5,
    gates: [-0.4, 0.3, 0.65, -0.32, 0.6, 0, -0.6, 0.5, -0.35, -0.64, 0.48, -0.25, 0.44],
  },
  {
    id: 'corellian_five_gp',
    name: 'Sky Foundry',
    planet: 'Corellia',
    length: 3400,
    pace: 25.7,
    bend: 1.7,
    gates: [
      0.42, -0.55, 0.45, 0.61, -0.42, 0.24, -0.6, 0.54, -0.3, 0.64, -0.47, -0.65, 0.52, -0.52, 0,
    ],
  },
];
export type Track = (typeof tracks)[number];
export type Drive = { steer: number; boost: boolean; brake: boolean };
export type Tune = ReturnType<typeof tune>;
export type Ghost = { time: number; samples: [number, number][] };
export function tune(r?: OwnedRacerRecord | null) {
  return {
    top: r ? 94 + (r.baseSpeed - 54) * 0.48 + (r.engineLevel - 1) * 4 : 106,
    recharge: r ? 18 + (r.coolingLevel - 1) * 4 : 22,
    turn: r ? 1.35 + (r.steeringLevel - 1) * 0.17 : 1.52,
    pod: r?.vehicleClass === 'podracer',
  };
}
export function gateAt(t: Track, i: number) {
  return ((i + 1) * t.length) / (t.gates.length + 1);
}
export function curve(t: Track, d: number) {
  return t.bend * (Math.sin(d * 0.008) + 0.55 * Math.sin(d * 0.014 + t.bend));
}
export function grid() {
  return {
    tick: 0,
    x: 0,
    lateral: 0,
    speed: 0,
    distance: 0,
    charge: 50,
    turbo: false,
    hits: 0,
    passed: 0,
    bumps: 0,
    impact: 0,
    flash: 0,
    samples: [[0, 0]] as Ghost['samples'],
  };
}
export type Run = ReturnType<typeof grid>;
const limit = (x: number, n: number) => Math.max(-n, Math.min(n, x));
export function drive(s: Run, t: Track, bike: Tune, input: Drive) {
  if (s.distance >= t.length) return;
  s.tick++;
  s.impact = Math.max(0, s.impact - 1);
  s.flash -= Math.sign(s.flash);
  s.turbo = input.boost && !input.brake && s.charge > 0;
  if (s.turbo) s.charge = Math.max(0, s.charge - 32 / HZ);
  const target = bike.top * (input.brake ? 0.53 : s.turbo ? 1.39 : 1);
  s.speed += ((target - s.speed) * (input.brake || s.turbo ? 3.2 : 1.6)) / HZ;
  const drift = curve(t, s.distance) * 0.22 * (s.speed / 100) ** 2;
  s.lateral += ((limit(input.steer, 1) * bike.turn - s.lateral) * 10) / HZ;
  s.x += (s.lateral - drift) / HZ;
  if (Math.abs(s.x) > 1) {
    s.speed *= 0.61;
    s.x = Math.sign(s.x) * 0.86;
    s.lateral = -Math.sign(s.x) * 0.6;
    s.impact = 20;
    s.bumps++;
  }
  s.distance = Math.min(t.length, s.distance + s.speed / HZ);
  if (s.passed < t.gates.length && s.distance >= gateAt(t, s.passed)) {
    const hit = Math.abs(s.x - t.gates[s.passed++]) <= 0.29;
    if (hit) {
      s.hits++;
      s.charge = Math.min(100, s.charge + bike.recharge);
    } else s.speed *= 0.76;
    s.flash = hit ? 32 : -32;
  }
  if (s.tick % 6 === 0 || s.distance === t.length)
    s.samples.push([Math.round(s.distance * 10) / 10, Math.round(100 * s.x) / 100]);
}
export const opponents = ['Vela', 'Orr', 'Kato', 'Juno', 'Pax'];
export function rivalTime(t: Track, i: number) {
  return t.pace * [1, 1.055, 1.12, 1.21, 1.34][i];
}
export function rivalDistance(t: Track, i: number, sec: number) {
  const progress = sec / rivalTime(t, i);
  return (
    [19, 12, 9, 5, 0][i] * Math.max(0, 1 - (progress * t.length) / 180) +
    progress * t.length +
    Math.sin(progress * Math.PI * 4) * (i % 2 ? -13 : 10)
  );
}
export function position(t: Track, s: Run) {
  return (
    1 + opponents.filter((_, i) => rivalDistance(t, i, s.tick / HZ) > s.distance + 1e-6).length
  );
}
export function ghostAt(ghost: Ghost, tick: number) {
  const i = Math.floor(tick / 6);
  const a = ghost.samples[i],
    b = ghost.samples[i + 1];
  if (!a || !b || tick / HZ > ghost.time) return;
  const f = (tick % 6) / 6;
  return { distance: a[0] + (b[0] - a[0]) * f, x: a[1] + (b[1] - a[1]) * f };
}
export function validGhost(g: Ghost | null, t: Track): g is Ghost {
  return (
    !!g &&
    Number.isFinite(g.time) &&
    g.time > 10 &&
    g.time < 180 &&
    Array.isArray(g.samples) &&
    g.samples.length === Math.ceil(Math.round(g.time * HZ) / 6) + 1 &&
    g.samples.every(
      (p) =>
        Array.isArray(p) &&
        p.length === 2 &&
        p.every(Number.isFinite) &&
        p[0] >= 0 &&
        p[0] <= t.length &&
        Math.abs(p[1]) <= 1,
    ) &&
    g.samples.at(-1)?.[0] === t.length
  );
}

// Follow the gate centre with drift compensation. A manual turn always takes over.
export function guidance(s: Run, t: Track) {
  return limit(((t.gates[s.passed] ?? 0) - s.x) * 3 + curve(t, s.distance) * 0.16, 1);
}
