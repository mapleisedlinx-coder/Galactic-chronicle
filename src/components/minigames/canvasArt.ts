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
  color = 'rgba(226, 161, 56, 0.55)'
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
    ctx.lineTo(x, y);
    ctx.lineTo(x + sx * len, y);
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

  // Soft thruster plume
  const plumeLen = boost ? 38 : 22;
  for (const ex of [-9, 9]) {
    const pg = ctx.createLinearGradient(ex, 16, ex, 16 + plumeLen);
    pg.addColorStop(0, '#fff7dc');
    pg.addColorStop(0.35, boost ? '#7dd3fc' : '#f59e0b');
    pg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = pg;
    ctx.beginPath();
    ctx.moveTo(ex - 4.2, 16);
    ctx.lineTo(ex + 4.2, 16);
    ctx.lineTo(ex, 16 + plumeLen);
    ctx.closePath();
    ctx.fill();
  }

  // Drop shadow on plane below
  ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
  ctx.beginPath();
  ctx.ellipse(3, 10, 24, 14, 0, 0, Math.PI * 2);
  ctx.fill();

  // S-foil swept wings with brushed metallic gradient
  const wingG = ctx.createLinearGradient(-28, -4, 28, 16);
  wingG.addColorStop(0, '#475569');
  wingG.addColorStop(0.35, '#cbd5e1');
  wingG.addColorStop(0.5, '#f8fafc');
  wingG.addColorStop(0.75, '#64748b');
  wingG.addColorStop(1, '#334155');
  ctx.fillStyle = wingG;
  ctx.beginPath();
  ctx.moveTo(0, -14);
  ctx.lineTo(28, 10);
  ctx.lineTo(26, 17);
  ctx.lineTo(10, 14);
  ctx.lineTo(0, 19);
  ctx.lineTo(-10, 14);
  ctx.lineTo(-26, 17);
  ctx.lineTo(-28, 10);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 1.4;
  ctx.stroke();

  // Wing tip laser cannons
  for (const side of [-1, 1]) {
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(side * 26 - 1.5, -6, 3, 21);
    ctx.fillStyle = accent;
    ctx.fillRect(side * 26 - 1.2, -9, 2.4, 4);
  }

  // Squadron paint stripes
  ctx.fillStyle = accent;
  ctx.fillRect(-19, 6, 6, 7);
  ctx.fillRect(13, 6, 6, 7);

  // Sculpted fuselage nose cone
  const hullG = ctx.createLinearGradient(-9, 0, 9, 0);
  hullG.addColorStop(0, '#475569');
  hullG.addColorStop(0.42, '#f1f5f9');
  hullG.addColorStop(0.65, '#94a3b8');
  hullG.addColorStop(1, '#1e293b');
  ctx.fillStyle = hullG;
  ctx.beginPath();
  ctx.moveTo(0, -30);
  ctx.lineTo(8, 2);
  ctx.lineTo(7, 19);
  ctx.lineTo(-7, 19);
  ctx.lineTo(-8, 2);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  // Glass canopy with sky specular reflection
  const glassG = ctx.createLinearGradient(-3.5, -10, 4, 6);
  glassG.addColorStop(0, '#bae6fd');
  glassG.addColorStop(0.5, '#0284c7');
  glassG.addColorStop(1, '#082f49');
  ctx.fillStyle = glassG;
  ctx.beginPath();
  ctx.ellipse(0, -2, 3.6, 8.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.65)';
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.moveTo(-1.2, -7);
  ctx.lineTo(-1.2, 2);
  ctx.stroke();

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

  const primary = hue === 'amber' ? '#f59e0b' : '#ef4444';
  const bright = hue === 'amber' ? '#fef08a' : '#fecaca';
  const dark = hue === 'amber' ? '#78350f' : '#7f1d1d';

  // Cast shadow on desert sand
  ctx.fillStyle = 'rgba(30, 12, 4, 0.42)';
  ctx.beginPath();
  ctx.ellipse(6, 12, 26, 22, 0, 0, Math.PI * 2);
  ctx.fill();

  // Energy binder arc between twin turbine nacelles
  ctx.save();
  ctx.strokeStyle = boost ? '#ffffff' : '#e879f9';
  ctx.lineWidth = boost ? 3.5 : 2.2;
  ctx.shadowColor = '#c084fc';
  ctx.shadowBlur = boost ? 16 : 9;
  ctx.beginPath();
  ctx.moveTo(-15, -14);
  ctx.quadraticCurveTo(0, -10 + Math.sin(performance.now() * 0.04) * 3, 15, -14);
  ctx.stroke();
  ctx.restore();

  // Steel tow cables
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 1.6;
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(s * 14, -4);
    ctx.lineTo(s * 5, 16);
    ctx.stroke();
  }

  // Twin cylindrical turbine pods
  const flameH = boost ? 32 : 16;
  for (const s of [-1, 1]) {
    const px = s * 15;
    // Exhaust jet
    const fg = ctx.createLinearGradient(px, 6, px, 6 + flameH);
    fg.addColorStop(0, '#ffffff');
    fg.addColorStop(0.35, boost ? '#38bdf8' : primary);
    fg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = fg;
    ctx.beginPath();
    ctx.moveTo(px - 5, 6);
    ctx.lineTo(px + 5, 6);
    ctx.lineTo(px, 6 + flameH);
    ctx.closePath();
    ctx.fill();

    // Metallic housing
    const podG = ctx.createLinearGradient(px - 7, 0, px + 7, 0);
    podG.addColorStop(0, dark);
    podG.addColorStop(0.4, bright);
    podG.addColorStop(0.7, primary);
    podG.addColorStop(1, '#1e1b18');
    ctx.fillStyle = podG;
    ctx.beginPath();
    ctx.roundRect(px - 6.5, -24, 13, 30, 5);
    ctx.fill();
    ctx.strokeStyle = '#18181b';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    // Intake ring
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.ellipse(px, -21, 4.5, 2.5, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Armored cockpit sled
  const sledG = ctx.createLinearGradient(-8, 10, 8, 28);
  sledG.addColorStop(0, '#e2e8f0');
  sledG.addColorStop(0.55, primary);
  sledG.addColorStop(1, dark);
  ctx.fillStyle = sledG;
  ctx.beginPath();
  ctx.roundRect(-8, 10, 16, 18, 6);
  ctx.fill();
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  // Pilot visor helmet
  ctx.fillStyle = '#1e293b';
  ctx.beginPath();
  ctx.arc(0, 16, 4.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#38bdf8';
  ctx.fillRect(-2.6, 14.5, 5.2, 2);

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
