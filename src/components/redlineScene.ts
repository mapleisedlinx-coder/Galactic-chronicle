import {
  curve,
  gateAt,
  ghostAt,
  HZ,
  opponents,
  rivalDistance,
  tracks,
  type Ghost,
  type Run,
  type Track,
  type Tune,
} from '../engine/redline';

type Ctx = CanvasRenderingContext2D;
const palettes = [
  ['#090e32', '#653f8c', '#ffa381', '#17152e', '#49e9fc', '#fa5799'],
  ['#473355', '#e47e56', '#ffe8aa', '#692f39', '#53faff', '#ffb65d'],
  ['#072e41', '#247d7c', '#dbfa9d', '#0a3338', '#60fff0', '#d4fe52'],
  ['#101842', '#446dc0', '#ffb7ad', '#162744', '#a9faff', '#ff7567'],
];
function poly(c: Ctx, fill: string, ...p: number[]) {
  c.beginPath();
  c.moveTo(p[0], p[1]);
  for (let i = 2; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]);
  c.closePath();
  c.fillStyle = fill;
  c.fill();
}
function oval(c: Ctx, color: string, x: number, y: number, w: number, h: number) {
  c.beginPath();
  c.ellipse(x, y, w, h, 0, 0, Math.PI * 2);
  c.fillStyle = color;
  c.fill();
}
function sky(t: Track, aspect: number) {
  const zone = tracks.indexOf(t);
  const [night, mid, day, ground, ice, hot] = palettes[zone];
  const canvas = document.createElement('canvas');
  canvas.width = 1440;
  canvas.height = 480;
  const c = canvas.getContext('2d')!;
  const gradient = c.createLinearGradient(0, 0, 0, 480);
  gradient.addColorStop(0, night);
  gradient.addColorStop(0.65, mid);
  gradient.addColorStop(0.94, day);
  c.fillStyle = gradient;
  c.fillRect(0, 0, 1440, 480);
  let seed = 3343 + zone;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 205; i++) oval(c, '#ffffff88', rand() * 1440, rand() * 300, rand() * 1.8, 1);
  const sun = zone === 3 ? 531 : 905;
  c.save();
  c.translate(sun, 239);
  // Cancel the stretch of the panoramic sky when the viewport rotates.
  c.scale(Math.min(1, 1 / aspect), Math.min(1, aspect));
  c.translate(-sun, -239);
  const bloom = c.createRadialGradient(sun, 239, 61, sun, 239, 225);
  bloom.addColorStop(0, day + 'cc');
  bloom.addColorStop(1, day + '00');
  c.fillStyle = bloom;
  c.fillRect(0, 0, 1440, 480);
  oval(c, '#fff3ce', sun, 239, 78, 78);
  if (zone === 1) oval(c, '#ffc391', 742, 287, 36, 36);
  else {
    oval(c, mid + '99', sun - 15, 224, 74, 73);
    c.beginPath();
    c.ellipse(sun, 239, 147, 13, -0.34, 0, Math.PI * 2);
    c.lineWidth = 4;
    c.strokeStyle = day + 'bd';
    c.stroke();
  }
  c.restore();
  for (let j = 0; j < 30; j++) {
    const x = rand() * 1440,
      y = rand() * 310 + 90;
    poly(c, day + '24', x, y, x + rand() * 340, y + 2, x + 30, y + rand() * 9);
  }
  // Successively darker layers give a sense of distance even with motion disabled.
  for (let layer = 0; layer < 3; layer++) {
    c.globalAlpha = [0.34, 0.6, 1][layer];
    for (let x = -10; x < 1440;) {
      const w = zone === 1 ? 40 + rand() * 145 : 18 + rand() * 63;
      const h =
        (40 + rand() * 200) *
        (Math.min(1, Math.abs(x - 714) / 320) * 0.75 + 0.32) *
        (1 - layer * 0.12);
      const y = 480 - h;
      if (zone === 1 || zone === 2) {
        const lean = zone === 1 ? 0.28 : 0.44;
        poly(
          c,
          ground,
          x - 25,
          480,
          x + w * lean,
          y + 15,
          x + w * 0.6,
          y,
          x + w * 0.78,
          y + 4,
          x + w + 20,
          480,
        );
        poly(
          c,
          day + '36',
          x + w * 0.6,
          y,
          x + w * 0.78,
          y + 4,
          x + w + 20,
          480,
          x + w * 0.78,
          480,
        );
        if (zone === 2) oval(c, ground, x + w * 0.58, y + 15, w * 0.48, 19);
      } else {
        c.fillStyle = ground;
        c.fillRect(x, y, w, h);
        c.fillRect(x + w * 0.22, y - 10, w * 0.56, 15);
        c.fillRect(x + w * 0.58, y - 55, 2, 60);
        oval(c, hot, x + w * 0.58, y - 55, 2, 2);
        if (zone === 3) {
          c.fillRect(x - 17, y - 24, w + 29, 5);
          c.fillRect(x, y - 24, 4, 36);
        }
        for (let a = 4; a < w - 4; a += 8)
          for (let b = 5; b < h; b += 10)
            if (rand() > 0.66) {
              c.fillStyle = rand() > 0.5 ? ice + '88' : day + 'a0';
              c.fillRect(x + a, y + b, 4, 3);
            }
        if (rand() > 0.52) {
          c.fillStyle = hot;
          c.fillRect(x + w * 0.8, y + 5, 3, h * 0.48);
        }
      }
      x += w + 2;
    }
  }
  return canvas;
}

function vehicle(
  c: Ctx,
  x: number,
  y: number,
  size: number,
  color: string,
  lean: number,
  pod: boolean,
  power: boolean,
  ghost = false,
) {
  c.save();
  c.translate(x, y);
  c.scale(size / 100, size / 100);
  if (ghost) c.globalAlpha = 0.48;
  oval(c, '#02081399', 0, 5, 45, 6);
  c.rotate(lean * 0.095);
  const dark = '#0a1426';
  for (const side of [-1, 1]) {
    c.save();
    c.scale(side, 1);
    poly(c, dark, 0, -19, 49, -27, 39, -6, 4, -3);
    poly(c, color, 8, -18, 49, -27, 39, -13, 6, -10);
    poly(c, '#fff9', 10, -17, 47, -26, 37, -21);
    const start = pod ? 32 : 20,
      r = pod ? 15 : 9;
    c.translate(start, -14);
    poly(c, dark, -r, 1, -r * 0.7, -15, r * 0.6, -24, r, 1);
    poly(c, color, -r * 0.75, -8, r * 0.6, -23, r * 0.84, -5);
    oval(c, '#b3c9df', 0, 0, r, r * 0.86);
    oval(c, dark, 0, 1, r * 0.86, r * 0.76);
    oval(c, color, 0, 1, r * 0.63, r * 0.53);
    if (power) poly(c, color + '9c', -r * 0.6, 2, 0, 36, r * 0.6, 2);
    oval(c, '#fff', 0, 1, r * 0.4, r * 0.33);
    c.restore();
  }
  poly(c, '#152238', -20, -8, -10, -29, 0, -36, 10, -29, 20, -8, 11, -2, -11, -2);
  poly(c, '#bdcddb', -16, -10, -9, -27, 0, -32, 9, -27, 16, -10, 0, -6);
  poly(c, color, -12, -10, -6, -27, 6, -27, 12, -10, 0, -6);
  oval(c, dark, 0, -24, 8, 10);
  oval(c, '#375579', 0, -27, 6, 5);
  oval(c, '#befcff', 1, -29, 4, 1);
  c.fillStyle = '#fff6bd';
  c.fillRect(-6, -8, 12, 2);
  c.restore();
}

export function createScene(canvas: HTMLCanvasElement, t: Track, reduced: boolean) {
  const c = canvas.getContext('2d', { alpha: false })!;
  let bg: HTMLCanvasElement;
  const [, mid, day, ground, ice, hot] = palettes[tracks.indexOf(t)];
  let w = 0,
    h = 0;
  function resize() {
    const ratio = Math.min(devicePixelRatio || 1, 1.75, 1200 / Math.max(1, canvas.clientWidth));
    const before = w / h;
    w = canvas.width = Math.max(1, Math.round(canvas.clientWidth * ratio));
    h = canvas.height = Math.max(1, Math.round(canvas.clientHeight * ratio));
    if (before !== w / h) bg = sky(t, (1.24 * w) / (0.363 * h + 2) / 3);
  }
  resize();
  function draw(s: Run, bike: Tune, ghost?: Ghost) {
    const d = s.distance,
      horizon = h * 0.363,
      half = Math.min(w * 0.53, h * 0.89);
    const pan = reduced ? 0 : 0.045 * Math.sin(d * 0.008);
    c.fillStyle = ground;
    c.fillRect(0, 0, w, h);
    c.drawImage(bg, (-0.12 + pan) * w, 0, 1.24 * w, horizon + 2);
    const project = (z: number, side = 0) => {
      const scale = 46 / (46 + z);
      const bend = curve(t, d + z * 0.35) * 0.000033 * z * z;
      return {
        x: w * 0.5 + half * ((bend + side - s.x) * scale + s.x * 0.36),
        y: horizon + h * 0.47 * scale,
        r: half * scale,
      };
    };
    // Draw from the horizon to the camera, snapping stripes and posts to world space.
    for (let i = Math.floor((d + 470) / 8); i >= Math.floor((d - 16) / 8); i--) {
      const z = i * 8 - d,
        a = project(z),
        b = project(z + 8);
      const ribbon = (left: number, right: number, color: string) =>
        poly(
          c,
          color,
          a.x + left * a.r,
          a.y + 1,
          a.x + right * a.r,
          a.y + 1,
          b.x + right * b.r,
          b.y,
          b.x + left * b.r,
          b.y,
        );
      ribbon(-1.55, 1.55, i % 2 ? ground : mid + '66');
      ribbon(-1, 1, i % 2 ? '#1c2539' : '#1e293f');
      ribbon(-0.99, 0.99, i % 6 === 0 ? '#ffffff08' : '#0000');
      for (const sign of [-1, 1]) {
        ribbon(sign * 0.98, sign * 1.055, i % 4 < 2 ? hot : '#e4deed');
        ribbon(sign * 0.945, sign * 0.958, ice);
        ribbon(sign * 0.74, sign * 0.8, '#0003');
        if (i % 4 === 0) ribbon(sign * 0.332, sign * 0.35, '#d8e4fc7a');
        if (i % 5 === 0) {
          const px = a.x + sign * 1.16 * a.r,
            py = a.y,
            r = a.r;
          poly(
            c,
            '#0a1728',
            px,
            py,
            px + sign * 0.09 * r,
            py,
            px + sign * 0.18 * r,
            py - r * 0.64,
            px + sign * 0.06 * r,
            py - r * 0.64,
          );
          poly(
            c,
            ice,
            px + sign * 0.03 * r,
            py - 0.1 * r,
            px + sign * 0.06 * r,
            py - 0.1 * r,
            px + sign * 0.12 * r,
            py - 0.56 * r,
            px + sign * 0.09 * r,
            py - 0.56 * r,
          );
          if (i % 15 === 0)
            poly(
              c,
              hot,
              px + sign * 0.05 * r,
              py - r * 0.61,
              px + sign * 0.185 * r,
              py - r * 0.61,
              px + sign * 0.19 * r,
              py - r * 0.66,
              px + sign * 0.05 * r,
              py - r * 0.66,
            );
        }
      }
    }
    const finish = t.length - d;
    if (finish < 465) {
      const a = project(finish);
      for (let i = 0; i < 20; i++)
        for (let j = 0; j < 2; j++) {
          c.fillStyle = (i + j) % 2 ? '#fff' : '#050a13';
          c.fillRect(a.x - a.r + (i * a.r) / 10, a.y - j * a.r * 0.06, a.r * 0.101, a.r * 0.06);
        }
    }
    for (let i = t.gates.length - 1; i >= s.passed; i--) {
      const z = gateAt(t, i) - d;
      if (z > 460) continue;
      const { x, y, r } = project(z, t.gates[i]);
      const q = r * 0.29;
      c.fillStyle = '#48ffcf3b';
      c.fillRect(x - q, y - q * 1.35, 2 * q, q * 1.35);
      c.strokeStyle = '#69ffcb';
      c.lineWidth = Math.max(1, q * 0.075);
      c.beginPath();
      c.moveTo(x - q, y);
      c.lineTo(x - q, y - q * 1.35);
      c.lineTo(x + q, y - q * 1.35);
      c.lineTo(x + q, y);
      c.stroke();
      for (let k = 0; k < 2; k++) {
        const v = y - q * (0.28 + k * 0.31);
        poly(
          c,
          '#afffe9',
          x - q * 0.42,
          v,
          x,
          v - q * 0.23,
          x + q * 0.42,
          v,
          x + q * 0.42,
          v + q * 0.15,
          x,
          v - q * 0.08,
          x - q * 0.42,
          v + q * 0.15,
        );
      }
    }
    const rivals = opponents.map((_, i) => ({
      x: [-0.63, 0.4, -0.28, 0.67, 0][i] + Math.sin(i + s.tick * 0.016) * 0.12,
      distance: rivalDistance(t, i, s.tick / HZ),
      color: [hot, day, '#b49aff', '#73da92', '#f79a6c'][i],
      ghost: false,
      pod: i % 2 === 0,
    }));
    const best = ghost && ghostAt(ghost, s.tick);
    if (best) rivals.push({ ...best, color: '#ffe080', ghost: true, pod: bike.pod });
    for (const racer of rivals.sort((a, b) => b.distance - a.distance)) {
      const z = racer.distance - d;
      if (z < -9 || z > 460) continue;
      const a = project(z, racer.x);
      vehicle(c, a.x, a.y, a.r * 0.35, racer.color, 0, racer.pod, false, racer.ghost);
    }
    const pilot = project(0, s.x);
    vehicle(c, pilot.x, pilot.y, half * 0.53, '#27dfff', s.lateral, bike.pod, s.turbo);
    if (s.turbo && !reduced) {
      for (let k = 0; k < 28; k++) {
        const a = k * 2.41,
          f = ((k * 137 + s.tick * 7) % 100) / 100;
        const x = Math.cos(a) * w,
          y = Math.sin(a) * h;
        c.strokeStyle = '#b6fdff5e';
        c.lineWidth = 1.5;
        c.beginPath();
        c.moveTo(w / 2 + x * (0.35 + f * 0.44), horizon + y * (0.35 + f * 0.44));
        c.lineTo(w / 2 + x * (0.4 + f * 0.49), horizon + y * (0.4 + f * 0.49));
        c.stroke();
      }
    }
    if (s.impact) {
      c.strokeStyle = '#ff654b';
      c.lineWidth = 8;
      c.strokeRect(0, 0, w, h);
    }
  }
  return { draw, resize };
}
