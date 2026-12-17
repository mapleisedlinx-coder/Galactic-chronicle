import { lanes, type Course, type Flight, type Paint } from '../engine/afterlight';
import { seeded } from '../engine/livingWorld';

type C = CanvasRenderingContext2D;
const tau = Math.PI * 2;
const colors = [
  ['#172b59', '#ff9868', '#418aca', '#94f5ff'],
  ['#0e545b', '#77fff4', '#3989e8', '#ffdd94'],
  ['#4b285f', '#ffa76e', '#d74f72', '#ffedba'],
  ['#342965', '#fec59a', '#7d78f0', '#8efdea'],
];
const hulls = {
  Pearl: ['#eff4ff', '#ff793d'],
  Solar: ['#ffda82', '#f45525'],
  Aurora: ['#76fbf0', '#267bad'],
  Eclipse: ['#b097ec', '#fb6ec9'],
};
const rnd = seeded(300);
const noiseTable = Float32Array.from({ length: 256 * 256 }, rnd);
function noise(x: number, y: number) {
  const i = Math.floor(x),
    j = Math.floor(y),
    f = x - i,
    g = y - j,
    u = f * f * (3 - 2 * f),
    v = g * g * (3 - 2 * g);
  const k = (i & 255) + ((j & 255) << 8);
  const a = noiseTable[k],
    b = noiseTable[(k + 1) & 65535],
    c = noiseTable[(k + 256) & 65535],
    d = noiseTable[(k + 257) & 65535];
  return (a + (b - a) * u) * (1 - v) + (c + (d - c) * u) * v;
}
function halo(ctx: C, x: number, y: number, r: number, color: string, alpha = 1) {
  const grad = ctx.createRadialGradient(x, y, 0, x, y, r);
  grad.addColorStop(0, color);
  grad.addColorStop(1, color + '00');
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.fillStyle = grad;
  ctx.fillRect(x - r, y - r, 2 * r, 2 * r);
  ctx.restore();
}
function disc(ctx: C, x: number, y: number, r: number, color: string) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, tau);
  ctx.fill();
}
function ring(ctx: C, r: number, near: boolean, tint: string) {
  const rand = seeded(562);
  ctx.save();
  ctx.rotate(-0.34);
  ctx.scale(1, 0.185);
  for (let i = 0; i < 184; i++) {
    const d = 1.28 + i * 0.005;
    if ((d > 1.8 && d < 1.87) || (d > 1.96 && d < 2.09)) continue;
    ctx.lineWidth = r * 0.006;
    ctx.globalAlpha = (0.12 + 0.4 * rand()) * (near ? 1 : 0.64);
    ctx.strokeStyle = i % 7 < 3 ? tint : '#e3eaff';
    ctx.beginPath();
    ctx.arc(0, 0, r * d, near ? 0 : Math.PI, near ? Math.PI : tau);
    ctx.stroke();
  }
  ctx.restore();
}

// Build the atmosphere and layered clouds once per palette, outside the frame loop.
const planets = new Map<number, HTMLCanvasElement>();
function planet(id: number) {
  const cached = planets.get(id);
  if (cached) return cached;
  const buf = document.createElement('canvas');
  buf.width = buf.height = 440;
  const g = buf.getContext('2d')!,
    pixels = g.createImageData(440, 440);
  const rgb = colors[id].map((hex) => [1, 3, 5].map((k) => parseInt(hex.slice(k, k + 2), 16)));
  for (let py = 0; py < 440; py++)
    for (let px = 0; px < 440; px++) {
      const x = (px - 219.5) / 219.5,
        y = (py - 219.5) / 219.5;
      const z2 = 1 - x * x - y * y;
      if (z2 <= 0) continue;
      const z = Math.sqrt(z2),
        edge = (1 - z) ** 4;
      const lat = 0.93 * y + 0.32 * x + 0.14 * z;
      const a = lat * 25 + noise(3 * x, lat * 6) * 2.5 + noise(x * 11, lat * 20) * 0.7;
      const vapour =
        noise(x * 8 + z * 2, a) * 0.36 +
        noise(x * 15, a * 3) * 0.32 +
        noise(x * 43, a * 9) * 0.24 +
        noise(px, py) * 0.08;
      const lit = Math.max(
        0,
        Math.min(1, (-0.64 * x - 0.75 * y - 0.15 * z + 0.21 + vapour * 0.12) * 1.38),
      );
      const cloud = Math.max(0.06, vapour * 1.65 - 0.32);
      const k = 4 * (px + py * 440);
      for (let i = 0; i < 3; i++) {
        const tint = rgb[1][i] * lit + rgb[2][i] * (1 - lit);
        pixels.data[k + i] =
          [8, 15, 35][i] +
          tint * (0.055 + cloud * lit) +
          rgb[2][i] * (1 - z) ** 2 * 0.32 +
          edge * (120 + 100 * lit);
      }
      pixels.data[k + 3] = 255;
    }
  g.putImageData(pixels, 0, 0);
  planets.set(id, buf);
  return buf;
}
export function sky(ctx: C, w: number, h: number, palette: number, compact: boolean) {
  const [navy, sun, blue] = colors[palette],
    random = seeded(480 + palette);
  const bg = ctx.createLinearGradient(0, 0, w * 0.2, h);
  bg.addColorStop(0, navy);
  bg.addColorStop(0.65, '#080f23');
  bg.addColorStop(1, '#030911');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);
  const px = w * (compact ? 0.81 : 0.68),
    py = h * (compact ? 0.57 : 0.28),
    r = compact ? Math.min(w * 0.26, h * 0.72) : Math.min(w * 0.31, h * 0.23);
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  for (let i = 0; i < 108; i++) {
    const x = random() * w,
      y = py + (px - x) * 0.38 + (random() - 0.5) * r * 2.8;
    halo(ctx, x, y, (0.09 + random() * 0.75) * r, i % 3 ? blue : sun, 0.025 + random() * 0.1);
  }
  for (let i = 0; i < 640; i++) {
    const x = random() * w,
      y = random() * h,
      size = random() ** 5 * 1.3 + 0.24;
    ctx.globalAlpha = random() * 0.78 + 0.18;
    disc(ctx, x, y, size, i % 4 ? '#c4e5ff' : '#ffe0aa');
    if (i % 43 === 0) {
      halo(ctx, x, y, 7, blue, 0.7);
      ctx.fillStyle = '#effdff';
      ctx.fillRect(x - 4, y, 8, 0.6);
      ctx.fillRect(x, y - 4, 0.6, 8);
    }
  }
  ctx.restore();
  halo(ctx, px, py, r * 1.52, blue, 0.76);
  halo(ctx, px - r * 0.82, py - r * 0.55, r * 0.92, sun, 0.9);
  ctx.save();
  ctx.translate(px, py);
  ring(ctx, r, false, sun);
  ctx.drawImage(planet(palette), -r, -r, r * 2, r * 2);
  ring(ctx, r, true, sun);
  ctx.restore();
  const sx = px - r * 0.856,
    sy = py - r * 0.507;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  halo(ctx, sx, sy, r * 0.37, sun);
  halo(ctx, sx, sy, r * 0.115, '#fffad4');
  ctx.translate(sx, sy);
  ctx.scale(1, 0.03);
  halo(ctx, 0, 0, r * 1.45, sun, 0.86);
  ctx.restore();
  disc(ctx, px - r * 1.34, py + r * 0.18, r * 0.108, '#b9e5ff');
  disc(ctx, px - r * 1.33, py + r * 0.188, r * 0.105, '#14203a');
  if (!compact) {
    const shade = ctx.createLinearGradient(0, 0, 0, h);
    shade.addColorStop(0, '#03081347');
    shade.addColorStop(0.32, '#07132724');
    shade.addColorStop(0.8, '#040b1ace');
    shade.addColorStop(1, '#071225');
    ctx.fillStyle = shade;
    ctx.fillRect(0, 0, w, h);
  }
}
function poly(ctx: C, pts: number[], fill: string | CanvasGradient, stroke?: string) {
  ctx.beginPath();
  ctx.moveTo(pts[0], pts[1]);
  for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) {
    ctx.lineWidth = 1;
    ctx.strokeStyle = stroke;
    ctx.stroke();
  }
}
export function ship(
  ctx: C,
  x: number,
  y: number,
  size: number,
  angle: number,
  paint: Paint,
  t: number,
) {
  const [white, accent] = hulls[paint];
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.scale(size / 100, size / 100);
  const metal = ctx.createLinearGradient(0, -47, 0, 39);
  metal.addColorStop(0, '#ffffff');
  metal.addColorStop(0.54, white);
  metal.addColorStop(1, '#5d7596');
  for (const dir of [-1, 1]) {
    ctx.save();
    ctx.scale(dir, 1);
    const jet = ctx.createLinearGradient(0, 31, 0, 118);
    jet.addColorStop(0, '#edffff');
    jet.addColorStop(0.17, '#4aefff');
    jet.addColorStop(1, '#008aff00');
    halo(ctx, 17, 44, 31, '#24d8ff', 0.61);
    poly(ctx, [10, 29, 24, 29, 17, 107 + Math.sin(t * 29) * 9], jet);
    poly(ctx, [14, 31, 20, 31, 17, 70 + Math.sin(t * 35) * 7], '#eeffff');
    poly(ctx, [5, -24, 51, 23, 52, 37, 18, 25, 6, 27], '#273957', '#061225');
    poly(ctx, [6, -26, 50, 21, 51, 29, 16, 17, 9, 10], metal);
    poly(ctx, [31, 2, 38, 9, 39, 24, 32, 22], accent);
    poly(ctx, [16, -20, 23, -13, 26, 24, 23, 33, 10, 33, 7, 8], '#334a6b', '#071329');
    poly(ctx, [16, -23, 22, -11, 22, 19, 12, 17, 10, -7], metal);
    poly(ctx, [14, -18, 18, -14, 19, 11, 15, 9], accent);
    ctx.fillStyle = '#8bfaff';
    ctx.fillRect(11, 31, 12, 3);
    disc(ctx, 50, 26, 1.7, dir === 1 ? '#ff805c' : '#77fdfa');
    ctx.restore();
  }
  poly(ctx, [0, -56, 9, -21, 12, 19, 8, 34, 0, 27, -8, 34, -12, 19, -9, -21], metal, '#243b56');
  poly(ctx, [0, -52, 0, 27, 7, 31, 9, 14, 6, -24], '#647a965e');
  poly(ctx, [0, -32, 6, -12, 5, 0, 0, 4, -5, 0, -6, -12], '#102640', '#91edff');
  poly(ctx, [0, -30, -3, -10, -1, -4, 3, -19], '#4990b0');
  poly(ctx, [-3, 10, 0, 8, 3, 10, 3, 24, -3, 24], accent);
  ctx.restore();
}
export function drawCover(canvas: HTMLCanvasElement, palette: number, paint: Paint) {
  const rect = canvas.getBoundingClientRect();
  const w = rect.width,
    h = rect.height;
  if (!w || !h) return;
  canvas.width = w * 2;
  canvas.height = h * 2;
  const ctx = canvas.getContext('2d')!;
  ctx.scale(2, 2);
  sky(ctx, w, h, palette, true);
  ship(ctx, w * 0.77, h * 0.58, Math.min(h * 0.64, w * 0.19), 0.62, paint, 0);
}
const stars = (() => {
  const r = seeded(714);
  return Array.from({ length: 100 }, () => [r(), r(), r()]);
})();
export function renderFlight(
  ctx: C,
  background: HTMLCanvasElement,
  w: number,
  h: number,
  c: Course,
  f: Flight,
  paint: Paint,
  reduced: boolean,
) {
  const t = f.time,
    base = h * 0.783,
    size = Math.min(w, h * 0.76),
    unit = size / 390;
  ctx.drawImage(background, 0, 0, w, h);
  const pulse = t - f.pulse,
    hit = t - f.hit;
  ctx.save();
  if (!reduced) {
    if (hit < 0.22) ctx.translate(Math.sin(t * 132) * 4 * (1 - hit / 0.22), 0);
    for (const [x, y, z] of stars) {
      const py = ((y + t * (0.045 + z * 0.16)) % 1) * h;
      ctx.fillStyle = 'rgba(193,227,255,' + (0.22 + z * 0.45) + ')';
      ctx.fillRect(x * w, py, 0.6 + z, 1 + ((z * py) / h) * 5);
    }
  }
  for (const x of lanes) {
    const active = x === f.target;
    if (active) {
      const light = ctx.createLinearGradient(0, h * 0.35, 0, base);
      light.addColorStop(0, '#54ebfa00');
      light.addColorStop(1, '#54ebfa15');
      ctx.fillStyle = light;
      ctx.fillRect((x - 0.157) * w, 0, w * 0.314, h);
    }
    ctx.strokeStyle = '#a5ddff2d';
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 8]);
    ctx.beginPath();
    ctx.moveTo(x * w, 0);
    ctx.lineTo(x * w, base);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  ctx.fillStyle = '#a3f9ff42';
  ctx.fillRect(0, base, w, 1);
  for (let i = f.passed; i < c.rows.length; i++) {
    const row = c.rows[i],
      eta = row.at - t;
    if (eta > 2.55) break;
    const y = base * (1 - eta / 2.45),
      x = w * lanes[row.lane],
      gold = row.bonus;
    const color = gold ? '#ffcf61' : '#5bfff1';
    const radius = (gold ? 23 : 21) * unit;
    halo(ctx, x, y, radius * 2, color, 0.4);
    disc(ctx, x, y, radius, '#061d2fc9');
    ctx.strokeStyle = color;
    ctx.lineWidth = 3 * unit;
    ctx.stroke();
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(unit, unit);
    ctx.rotate(reduced ? 0 : t * 0.95);
    for (let j = 0; j < 4; j++) {
      ctx.rotate(tau / 4);
      ctx.fillStyle = color;
      ctx.fillRect(-1, 17, 2, 8);
    }
    poly(ctx, [0, -10, 7, 0, 0, 10, -7, 0], gold ? '#fff1bb' : '#bcfff9');
    ctx.restore();
    if (row.pod != null) {
      ctx.save();
      ctx.translate(lanes[row.pod] * w, y);
      ctx.scale(unit, unit);
      halo(ctx, 0, 0, 43, '#ff74cc', 0.66);
      ctx.fillStyle = '#491d41';
      ctx.strokeStyle = '#ffa1e5';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.roundRect(-16, -22, 32, 44, 14);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ffbce6';
      ctx.fillRect(-3, -10, 6, 20);
      ctx.fillRect(-10, -3, 20, 6);
      ctx.restore();
    }
    if (row.hazard != null) {
      ctx.save();
      ctx.translate(lanes[row.hazard] * w, y);
      ctx.scale(unit, unit);
      halo(ctx, 0, 0, 45, '#fe4828', 0.44);
      ctx.rotate(reduced ? 0 : t * 0.57 + i);
      poly(
        ctx,
        [-23, 5, -19, -13, -4, -23, 16, -18, 24, -2, 13, 19, -6, 23, -19, 15],
        '#441f31',
        '#ff846c',
      );
      poly(ctx, [-22, 4, -18, -13, -4, -22, 14, -17, 3, -8, -12, -5], '#d65c45');
      poly(ctx, [22, -2, 12, 18, -5, 21, 1, 10], '#9c3d39');
      ctx.rotate(reduced ? 0 : -t * 0.57 - i);
      ctx.lineWidth = 3;
      ctx.strokeStyle = '#ffb29b';
      ctx.beginPath();
      ctx.moveTo(-6, -6);
      ctx.lineTo(6, 6);
      ctx.moveTo(-6, 6);
      ctx.lineTo(6, -6);
      ctx.stroke();
      ctx.restore();
    }
  }
  const x = f.x * w;
  if (pulse < 0.45) {
    ctx.save();
    ctx.globalAlpha = 1 - pulse / 0.45;
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#85fff5';
    ctx.beginPath();
    ctx.arc(x, base, (26 + 85 * pulse) * unit, 0, tau);
    ctx.stroke();
    if (!reduced)
      for (let i = 0; i < 16; i++) {
        const a = i * 2.4,
          r = (23 + 130 * pulse * (1 + (i % 3) * 0.36)) * unit;
        disc(ctx, x + r * Math.cos(a), base + r * Math.sin(a), 2, '#c4fffa');
      }
    ctx.restore();
  }
  if (hit < 0.35) {
    ctx.fillStyle = 'rgba(255,74,40,' + 0.28 * (1 - hit / 0.35) + ')';
    ctx.fillRect(0, 0, w, h);
  }
  ship(ctx, x, base, 68 * unit, (f.target - f.x) * 0.78, paint, reduced ? 0 : t);
  ctx.restore();
}
