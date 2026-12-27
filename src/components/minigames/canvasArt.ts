import orbitalBattleUrl from '../../assets/images/mg_orbital_battle_1797950205552.jpg';
import canyonRunUrl from '../../assets/images/mg_canyon_run_1797950205416.jpg';
import cantinaFeltUrl from '../../assets/images/mg_cantina_felt_1797950210327.jpg';
import beskarForgeUrl from '../../assets/images/mg_beskar_forge_1797950206415.jpg';
import templeSanctumUrl from '../../assets/images/mg_temple_sanctum_1797950207870.jpg';
import durasteelPanelUrl from '../../assets/images/mg_durasteel_panel_1797950206044.jpg';
import type { Wing } from '../../engine/arcade';

export const GAME_BACKDROPS = {
  orbital: orbitalBattleUrl,
  canyon: canyonRunUrl,
  cantina: cantinaFeltUrl,
  forge: beskarForgeUrl,
  sanctum: templeSanctumUrl,
  durasteel: durasteelPanelUrl,
} as const;

export type BackdropKey = keyof typeof GAME_BACKDROPS;

const imageCache = new Map<BackdropKey, HTMLImageElement>();
const readySet = new Set<BackdropKey>();
const readyListeners = new Set<() => void>();

export function subscribeBackdropReady(listener: () => void): () => void {
  readyListeners.add(listener);
  return () => { readyListeners.delete(listener); };
}

export function getBackdropImage(key: BackdropKey): HTMLImageElement | null {
  if (typeof Image === 'undefined') return null;
  let img = imageCache.get(key);
  if (!img) {
    img = new Image();
    img.decoding = 'async';
    img.onload = () => {
      readySet.add(key);
      readyListeners.forEach((fn) => fn());
    };
    img.src = GAME_BACKDROPS[key];
    imageCache.set(key, img);
  }
  return readySet.has(key) && img.complete && img.naturalWidth > 0 ? img : null;
}

// Warm up all 6 raster textures once on the client so minigame canvas frames start crisp.
export function preloadAllBackdrops(): void {
  (Object.keys(GAME_BACKDROPS) as BackdropKey[]).forEach(getBackdropImage);
}

const FALLBACK_GRADIENTS: Record<BackdropKey, [string, string, string]> = {
  orbital: ['#050b16', '#0e2238', '#1a1524'],
  canyon: ['#2f1812', '#7a3f28', '#1f1215'],
  cantina: ['#082420', '#0d3630', '#18100c'],
  forge: ['#160c08', '#3d1e0c', '#0e0c0d'],
  sanctum: ['#0d1722', '#1a2a38', '#0a1017'],
  durasteel: ['#11161d', '#222b36', '#0d1117'],
};

export function paintBackdrop(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  key: BackdropKey,
  options?: {
    scrollY?: number;
    driftX?: number;
    dim?: number;
    tint?: string;
    zoom?: number;
  }
): void {
  const scrollY = options?.scrollY ?? 0;
  const driftX = options?.driftX ?? 0;
  const dim = options?.dim ?? 0.35;
  const zoom = options?.zoom ?? 1;
  const img = getBackdropImage(key);

  if (img) {
    const imgRatio = img.naturalWidth / img.naturalHeight;
    const dstRatio = w / Math.max(h, 1);
    let drawW = w * zoom;
    let drawH = h * zoom;
    if (imgRatio > dstRatio) {
      drawW = drawH * imgRatio;
    } else {
      drawH = drawW / imgRatio;
    }

    if (scrollY !== 0) {
      const wrapped = ((scrollY % drawH) + drawH) % drawH;
      const dx = (w - drawW) * 0.5 + driftX;
      ctx.drawImage(img, dx, wrapped - drawH, drawW, drawH);
      ctx.drawImage(img, dx, wrapped, drawW, drawH);
      // Mirror-blend seam softness across wrapped vertical scroll
      const seam = ctx.createLinearGradient(0, wrapped - 28, 0, wrapped + 28);
      seam.addColorStop(0, 'rgba(0,0,0,0)');
      seam.addColorStop(0.5, key === 'canyon' ? 'rgba(92,46,26,0.34)' : 'rgba(5,10,20,0.45)');
      seam.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = seam;
      ctx.fillRect(0, wrapped - 28, w, 56);
    } else {
      ctx.drawImage(img, (w - drawW) * 0.5 + driftX, (h - drawH) * 0.5, drawW, drawH);
    }
  } else {
    const [a, b, c] = FALLBACK_GRADIENTS[key];
    const g = ctx.createLinearGradient(0, 0, w * 0.4, h);
    g.addColorStop(0, a);
    g.addColorStop(0.55, b);
    g.addColorStop(1, c);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  }

  if (dim > 0) {
    ctx.fillStyle = `rgba(4, 8, 14, ${Math.min(0.92, Math.max(0, dim))})`;
    ctx.fillRect(0, 0, w, h);
  }
  if (options?.tint) {
    ctx.fillStyle = options.tint;
    ctx.fillRect(0, 0, w, h);
  }
}

export function paintVignette(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  strength = 0.58
): void {
  const g = ctx.createRadialGradient(
    w * 0.5,
    h * 0.48,
    Math.min(w, h) * 0.25,
    w * 0.5,
    h * 0.5,
    Math.max(w, h) * 0.72
  );
  g.addColorStop(0, 'rgba(0,0,0,0)');
  g.addColorStop(1, `rgba(2,5,10,${strength})`);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
}

export function paintCornerBevels(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  color = 'rgba(255, 188, 102, 0.78)'
): void {
  const len = Math.min(18, Math.max(10, Math.min(w, h) * 0.06));
  const pad = 8;
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  ctx.lineCap = 'round';
  const corners = [
    [pad, pad, 1, 1],
    [w - pad, pad, -1, 1],
    [pad, h - pad, 1, -1],
    [w - pad, h - pad, -1, -1],
  ];
  for (const [x, y, sx, sy] of corners) {
    ctx.beginPath();
    ctx.moveTo(x, y + sy * len);
    ctx.lineTo(x, y + sy * 6);
    ctx.lineTo(x + sx * 6, y);
    ctx.lineTo(x + sx * len, y);
    ctx.moveTo(x + sx * (len + 4), y);
    ctx.lineTo(x + sx * (len + 7), y);
    ctx.stroke();
  }
  ctx.restore();
}

export function paintAtmosphereMotes(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  time: number,
  count: number,
  color: string,
  speedY = -14
): void {
  ctx.save();
  for (let i = 0; i < count; i++) {
    const seed = i * 97.31;
    const x = ((seed * 13.7 + Math.sin(time * 0.6 + i) * 14) % w + w) % w;
    const y = ((seed * 7.1 + time * speedY * (0.55 + (i % 5) * 0.14)) % h + h) % h;
    const r = 0.9 + (i % 3) * 0.65;
    const alpha = 0.2 + 0.35 * (0.5 + 0.5 * Math.sin(time * 2.1 + i * 1.7));
    ctx.globalAlpha = alpha;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

export function paintShockwave(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  alpha: number,
  color: string
): void {
  if (alpha <= 0.01) return;
  ctx.save();
  ctx.globalAlpha = alpha;
  const g = ctx.createRadialGradient(x, y, radius * 0.5, x, y, radius);
  g.addColorStop(0, 'rgba(255,255,255,0)');
  g.addColorStop(0.78, color);
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

// Local ship geometry is drawn around the original hit-box centres.
function panel(ctx: CanvasRenderingContext2D, fill: string, ...points: number[]) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.moveTo(points[0], points[1]);
  for (let i = 2; i < points.length; i += 2) ctx.lineTo(points[i], points[i + 1]);
  ctx.closePath();
  ctx.fill();
}

function jet(ctx: CanvasRenderingContext2D, x: number, y: number, boost: boolean) {
  const length = boost ? 37 : 19;
  const glow = ctx.createLinearGradient(x, y, x, y + length);
  glow.addColorStop(0, '#fffde8');
  glow.addColorStop(.32, boost ? '#53ddff' : '#ff9734');
  glow.addColorStop(1, 'transparent');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.ellipse(x, y + length * .44, 4.4, length * .56, 0, 0, Math.PI * 2);
  ctx.fill();
  panel(ctx, '#fffada', x - 2.5,y, x + 2.5,y, x,y + length * .55);
}

export function paintShadedStarfighter(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale = 1,
  banking = 0,
  boost = false,
  accent = '#38bdf8'
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(banking);
  ctx.scale(scale, scale);

  const ink = '#111927';
  const hull = '#f3e4c5';
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.scale(side, 1);
    jet(ctx, 11, 15, boost);
    panel(ctx, ink, 0,-15, 17,0, 26,-7, 28,17, 13,13, 0,18);
    panel(ctx, hull, 4,-8, 17,4, 25,-4, 26,14, 14,9, 6,11);
    panel(ctx, '#ca4724', 15,5, 24,-1, 24,4, 17,8);
    panel(ctx, ink, 7,-5, 12,-13, 16,-6, 16,12, 14,17, 7,17);
    panel(ctx, side < 0 ? hull : '#afac9e', 8,-4, 12,-10, 14,-5, 14,9, 8,11);
    ctx.fillStyle = '#3c515c';
    ctx.fillRect(9,0,5,3);
    ctx.fillStyle = accent;
    ctx.fillRect(8,13,6,2);
    ctx.fillStyle = hull;
    ctx.fillRect(24,-14,1.6,14);
    ctx.restore();
  }
  panel(ctx, ink, -2,-29, 2,-29, 9,9, 5,19, -5,19, -9,9);
  panel(ctx, hull, 0,-27, 7,10, 3,15, -5,15, -7,10);
  panel(ctx, '#aa9583', 0,-25, 6,11, 1,13);
  panel(ctx, ink, 0,-12, 5,0, 4,8, -4,8, -5,0);
  panel(ctx, accent, 0,-8, 3,1, -3,4, -3,0);
  panel(ctx, '#fffce8', 0,-8, -1,2, -3,3, -3,0);
  ctx.restore();
}

export function paintShadedPodracer(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale = 1,
  banking = 0,
  boost = false,
  hue: 'amber' | 'crimson' = 'amber'
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(banking);
  ctx.scale(scale, scale);

  const paint = hue === 'amber' ? '#ffac31' : '#f24a33';
  const ink = '#181729';
  ctx.fillStyle = 'rgba(39, 16, 6, 0.34)';
  ctx.beginPath();
  ctx.ellipse(5, 9, 26, 23, 0, 0, Math.PI * 2);
  ctx.fill();

  // An electrical arc connects the turbine housings above the tow cables.
  panel(ctx, boost ? '#fcfff3' : '#96dfff', -14,-11, -5,-13, 0,-10, 6,-14, 15,-11,
    7,-10, -1,-6, -6,-10, -14,-8);
  for (const side of [-1,1]) {
    ctx.save();
    ctx.scale(side,1);
    panel(ctx, ink, 2,17, 13,-2, 15,-1, 6,18);
    jet(ctx,17,4,boost);
    panel(ctx, ink, 8,-17, 12,-26, 23,-26, 26,-17, 23,0, 21,6, 12,6);
    panel(ctx, paint, 10,-17, 13,-24, 22,-24, 24,-17, 21,-6, 12,-6);
    panel(ctx, '#fff0ca', 13,-22, 16,-22, 14,-7, 12,-10);
    panel(ctx, '#873020', 22,-21, 24,-18, 21,-6, 19,-6);
    ctx.fillStyle = ink;
    ctx.fillRect(10,-18,14,3);
    ctx.fillStyle = '#cabca7';
    ctx.fillRect(12,-4,10,3);
    ctx.fillStyle = paint;
    ctx.fillRect(14,1,6,2);
    ctx.restore();
  }
  panel(ctx, ink, -11,10, 0,6, 11,10, 7,29, -7,29);
  panel(ctx, paint, -9,12, 0,8, 9,12, 6,26, -6,26);
  panel(ctx, '#fff0c7', -6,21, 6,21, 6,24, -6,24);
  panel(ctx, ink, -5,14, 0,9, 5,14, 4,20, -4,20);
  ctx.fillStyle = '#81deef';
  ctx.fillRect(-3.5,14,7,2);
  ctx.restore();
}

// Painted metallic emblem canvas for the six Practice Arcade wings (zero SVG).
export function paintWingCrest(
  ctx: CanvasRenderingContext2D,
  size: number,
  wing: Wing,
  accent: string
): void {
  const cx = size / 2;
  const cy = size / 2;
  const r = size * 0.44;
  ctx.clearRect(0, 0, size, size);

  // Brushed dark bronze/steel coin disc
  const discG = ctx.createRadialGradient(cx * 0.72, cy * 0.65, r * 0.08, cx, cy, r);
  discG.addColorStop(0, '#2a3b4e');
  discG.addColorStop(0.65, '#121d2b');
  discG.addColorStop(1, '#070c14');
  ctx.fillStyle = discG;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();

  // Outer beveled metallic rim
  const rimG = ctx.createLinearGradient(0, 0, size, size);
  rimG.addColorStop(0, accent);
  rimG.addColorStop(0.45, '#f8fafc');
  rimG.addColorStop(0.75, accent);
  rimG.addColorStop(1, '#1e293b');
  ctx.strokeStyle = rimG;
  ctx.lineWidth = Math.max(2, size * 0.045);
  ctx.beginPath();
  ctx.arc(cx, cy, r - 1.5, 0, Math.PI * 2);
  ctx.stroke();

  // Compass calibration ticks around inner bezel
  ctx.save();
  ctx.strokeStyle = 'rgba(255,255,255,0.28)';
  ctx.lineWidth = Math.max(1, size * 0.02);
  for (let i = 0; i < 12; i++) {
    const a = (i * Math.PI * 2) / 12;
    const len = i % 3 === 0 ? r * 0.16 : r * 0.09;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * (r * 0.84), cy + Math.sin(a) * (r * 0.84));
    ctx.lineTo(cx + Math.cos(a) * (r * 0.84 - len), cy + Math.sin(a) * (r * 0.84 - len));
    ctx.stroke();
  }
  ctx.restore();

  // Center wing emblem rendered as shaded metallic geometry
  ctx.save();
  ctx.translate(cx, cy);
  const s = r * 0.56;
  const fg = ctx.createLinearGradient(-s, -s, s, s);
  fg.addColorStop(0, '#ffffff');
  fg.addColorStop(0.5, accent);
  fg.addColorStop(1, '#334155');
  ctx.fillStyle = fg;
  ctx.strokeStyle = '#08111b';
  ctx.lineWidth = Math.max(1.2, size * 0.022);
  ctx.shadowColor = accent;
  ctx.shadowBlur = size * 0.12;

  if (wing === 'flight') {
    ctx.beginPath();
    ctx.moveTo(0, -s * 1.15);
    ctx.lineTo(s * 0.9, s * 0.85);
    ctx.lineTo(0, s * 0.42);
    ctx.lineTo(-s * 0.9, s * 0.85);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (wing === 'combat') {
    ctx.strokeStyle = fg;
    ctx.lineWidth = Math.max(2.5, size * 0.052);
    ctx.beginPath();
    ctx.arc(0, 0, s * 0.68, 0, Math.PI * 2);
    ctx.stroke();
    for (const [dx, dy] of [[0, -1], [1, 0], [0, 1], [-1, 0]]) {
      ctx.beginPath();
      ctx.moveTo(dx * s * 0.36, dy * s * 0.36);
      ctx.lineTo(dx * s * 1.05, dy * s * 1.05);
      ctx.stroke();
    }
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(0, 0, s * 0.18, 0, Math.PI * 2);
    ctx.fill();
  } else if (wing === 'table') {
    for (const [ox, oy, rot] of [[-s * 0.24, s * 0.08, -0.22], [s * 0.24, -s * 0.06, 0.2]]) {
      ctx.save();
      ctx.translate(ox, oy);
      ctx.rotate(rot);
      ctx.beginPath();
      ctx.roundRect(-s * 0.42, -s * 0.66, s * 0.84, s * 1.32, s * 0.14);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  } else if (wing === 'craft') {
    ctx.beginPath();
    ctx.moveTo(0, -s * 1.15);
    ctx.lineTo(s * 0.68, -s * 0.15);
    ctx.lineTo(0, s * 1.15);
    ctx.lineTo(-s * 0.68, -s * 0.15);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.beginPath();
    ctx.moveTo(0, -s * 0.9);
    ctx.lineTo(s * 0.26, -s * 0.15);
    ctx.lineTo(0, s * 0.65);
    ctx.closePath();
    ctx.fill();
  } else if (wing === 'field') {
    for (let i = 0; i < 3; i++) {
      const y = (i - 1) * s * 0.45;
      ctx.beginPath();
      ctx.moveTo(0, y - s * 0.34);
      ctx.lineTo(s * 0.92, y);
      ctx.lineTo(0, y + s * 0.34);
      ctx.lineTo(-s * 0.92, y);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  } else {
    // deep: chevron wings
    ctx.lineWidth = Math.max(2.5, size * 0.056);
    ctx.strokeStyle = fg;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (const dy of [-s * 0.48, 0, s * 0.48]) {
      ctx.beginPath();
      ctx.moveTo(-s * 0.85, dy + s * 0.32);
      ctx.lineTo(0, dy - s * 0.3);
      ctx.lineTo(s * 0.85, dy + s * 0.32);
      ctx.stroke();
    }
  }
  ctx.restore();
}
