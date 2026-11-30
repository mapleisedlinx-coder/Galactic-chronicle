export function prefersReducedMotion(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

export interface StarParticle {
  x: number;
  y: number;
  r: number;
  speed: number;
  alpha: number;
  hue: string;
}

export function createStarfield(width: number, height: number, count = 64): StarParticle[] {
  const hues = ['#E2E8F0', '#BAE6FD', '#FDE68A', '#CBD5E1', '#93C5FD'];
  return Array.from({ length: count }, (_, i) => ({
    x: Math.random() * width,
    y: Math.random() * height,
    r: 0.7 + Math.random() * 1.6,
    speed: 14 + (i % 3) * 28 + Math.random() * 30,
    alpha: 0.3 + Math.random() * 0.65,
    hue: hues[i % hues.length],
  }));
}

export function drawSpaceBackdrop(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  stars: StarParticle[],
  time: number,
  accentRgb: [number, number, number] = [56, 189, 248],
  secondaryRgb: [number, number, number] = [224, 164, 62]
): void {
  const bg = ctx.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, '#04080F');
  bg.addColorStop(0.55, '#070F1C');
  bg.addColorStop(1, '#04070D');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Primary nebula cloud
  const neb1 = ctx.createRadialGradient(w * 0.24, h * 0.28, 6, w * 0.24, h * 0.28, w * 0.45);
  neb1.addColorStop(0, `rgba(${accentRgb[0]}, ${accentRgb[1]}, ${accentRgb[2]}, 0.16)`);
  neb1.addColorStop(0.55, `rgba(${accentRgb[0]}, ${accentRgb[1]}, ${accentRgb[2]}, 0.05)`);
  neb1.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = neb1;
  ctx.fillRect(0, 0, w, h);

  // Secondary warm nebula accent
  const neb2 = ctx.createRadialGradient(w * 0.8, h * 0.74, 4, w * 0.8, h * 0.74, w * 0.36);
  neb2.addColorStop(0, `rgba(${secondaryRgb[0]}, ${secondaryRgb[1]}, ${secondaryRgb[2]}, 0.12)`);
  neb2.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = neb2;
  ctx.fillRect(0, 0, w, h);

  // Twinkling stars
  for (let i = 0; i < stars.length; i++) {
    const s = stars[i];
    const twinkle = 0.65 + 0.35 * Math.sin(time * 2.4 + i * 1.7);
    ctx.globalAlpha = s.alpha * twinkle;
    ctx.fillStyle = s.hue;
    ctx.fillRect(s.x, s.y, s.r, s.r);
  }
  ctx.globalAlpha = 1;
}

export function drawHoloScanlinesAndBrackets(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  frameColor = 'rgba(56, 189, 248, 0.35)'
): void {
  // Subtle CRT scanline sheen
  ctx.fillStyle = 'rgba(255, 255, 255, 0.022)';
  for (let y = 0; y < h; y += 4) {
    ctx.fillRect(0, y, w, 1);
  }

  // Vignette depth
  const vig = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.35, w / 2, h / 2, Math.max(w, h) * 0.72);
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(2, 6, 12, 0.52)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, w, h);

  // Corner tactical HUD brackets
  const b = 12;
  ctx.strokeStyle = frameColor;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  // TL
  ctx.moveTo(6, 6 + b);
  ctx.lineTo(6, 6);
  ctx.lineTo(6 + b, 6);
  // TR
  ctx.moveTo(w - 6 - b, 6);
  ctx.lineTo(w - 6, 6);
  ctx.lineTo(w - 6, 6 + b);
  // BL
  ctx.moveTo(6, h - 6 - b);
  ctx.lineTo(6, h - 6);
  ctx.lineTo(6 + b, h - 6);
  // BR
  ctx.moveTo(w - 6 - b, h - 6);
  ctx.lineTo(w - 6, h - 6);
  ctx.lineTo(w - 6, h - 6 - b);
  ctx.stroke();
}

export function drawGlowBolt(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  outerColor: string,
  width = 4
): void {
  ctx.save();
  ctx.lineCap = 'round';
  ctx.shadowColor = outerColor;
  ctx.shadowBlur = 12;
  ctx.strokeStyle = outerColor;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();

  ctx.shadowBlur = 0;
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = Math.max(1.2, width * 0.42);
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
  ctx.restore();
}

export function drawTieFighterSprite(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale = 1,
  variant: 'interceptor' | 'bomber' | 'gunship' = 'interceptor',
  hpRatio?: number
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);

  const isHeavy = variant === 'bomber' || variant === 'gunship';
  const accent = isHeavy ? '#FB923C' : '#F07171';
  const panelFill = isHeavy ? '#1F1612' : '#131924';

  // Subtle threat aura
  const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, isHeavy ? 24 : 18);
  glow.addColorStop(0, isHeavy ? 'rgba(251, 146, 60, 0.25)' : 'rgba(240, 113, 113, 0.22)');
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(0, 0, isHeavy ? 24 : 18, 0, Math.PI * 2);
  ctx.fill();

  // Horizontal wing pylons
  ctx.strokeStyle = '#94A3B8';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(isHeavy ? -15 : -12, 0);
  ctx.lineTo(isHeavy ? 15 : 12, 0);
  ctx.stroke();

  // Left & Right Hexagonal Solar Wings
  const drawWing = (sign: number) => {
    const wx = sign * (isHeavy ? 15 : 12);
    ctx.fillStyle = panelFill;
    ctx.strokeStyle = accent;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(wx, -13);
    ctx.lineTo(wx + sign * 4, -8);
    ctx.lineTo(wx + sign * 4, 8);
    ctx.lineTo(wx, 13);
    ctx.lineTo(wx - sign * 2, 8);
    ctx.lineTo(wx - sign * 2, -8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Solar ribs
    ctx.strokeStyle = 'rgba(226, 232, 240, 0.25)';
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(wx - sign * 1, -5);
    ctx.lineTo(wx + sign * 3, -5);
    ctx.moveTo(wx - sign * 1, 5);
    ctx.lineTo(wx + sign * 3, 5);
    ctx.stroke();
  };
  drawWing(-1);
  drawWing(1);

  // Center fuselage pod(s)
  if (isHeavy) {
    ctx.fillStyle = '#334155';
    ctx.strokeStyle = '#E2E8F0';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(-4.5, 0, 6.2, 0, Math.PI * 2);
    ctx.arc(4.5, 0, 6.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Cockpit viewport
    ctx.fillStyle = '#FB923C';
    ctx.beginPath();
    ctx.arc(-4.5, 0, 2.5, 0, Math.PI * 2);
    ctx.fill();
    // Ordnance bay glow
    ctx.fillStyle = '#38BDF8';
    ctx.beginPath();
    ctx.arc(4.5, 0, 2.1, 0, Math.PI * 2);
    ctx.fill();
  } else {
    const bodyGrad = ctx.createRadialGradient(-2, -2, 1, 0, 0, 7);
    bodyGrad.addColorStop(0, '#64748B');
    bodyGrad.addColorStop(1, '#1E293B');
    ctx.fillStyle = bodyGrad;
    ctx.strokeStyle = '#CBD5E1';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(0, 0, 6.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Octagonal viewport
    ctx.fillStyle = '#0F172A';
    ctx.strokeStyle = accent;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(0, 0, 3.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Optional armor bar
  if (typeof hpRatio === 'number' && hpRatio < 1.01) {
    ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
    ctx.fillRect(-13, -19, 26, 3.5);
    ctx.fillStyle = hpRatio > 0.5 ? '#4EBA87' : '#F07171';
    ctx.fillRect(-13, -19, Math.max(0, hpRatio) * 26, 3.5);
  }

  ctx.restore();
}

export function drawPlayerStarfighterSprite(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale = 1,
  boosting = false,
  tilt = 0
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(tilt);
  ctx.scale(scale, scale);

  // Twin ion engine plumes
  const plumeLen = (boosting ? 22 : 12) + Math.random() * (boosting ? 9 : 4);
  for (const ex of [-7, 7]) {
    const grad = ctx.createLinearGradient(ex, 12, ex, 12 + plumeLen);
    grad.addColorStop(0, '#FFFFFF');
    grad.addColorStop(0.35, boosting ? '#38BDF8' : '#7DD3FC');
    grad.addColorStop(1, 'rgba(56, 189, 248, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(ex - 3.2, 12);
    ctx.lineTo(ex + 3.2, 12);
    ctx.lineTo(ex, 12 + plumeLen);
    ctx.closePath();
    ctx.fill();
  }

  // Swept S-Foil wings
  ctx.fillStyle = '#334155';
  ctx.strokeStyle = '#94A3B8';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(-4, -4);
  ctx.lineTo(-22, 10);
  ctx.lineTo(-20, 15);
  ctx.lineTo(-5, 11);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(4, -4);
  ctx.lineTo(22, 10);
  ctx.lineTo(20, 15);
  ctx.lineTo(5, 11);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Wingtip laser cannons
  ctx.strokeStyle = '#E0A43E';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-21, 11);
  ctx.lineTo(-21, -5);
  ctx.moveTo(21, 11);
  ctx.lineTo(21, -5);
  ctx.stroke();

  // Central tapered hull
  const hullGrad = ctx.createLinearGradient(0, -22, 0, 16);
  hullGrad.addColorStop(0, '#F1F5F9');
  hullGrad.addColorStop(0.55, '#94A3B8');
  hullGrad.addColorStop(1, '#475569');
  ctx.fillStyle = hullGrad;
  ctx.strokeStyle = '#E0A43E';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(0, -23);
  ctx.lineTo(7, 2);
  ctx.lineTo(10, 14);
  ctx.lineTo(-10, 14);
  ctx.lineTo(-7, 2);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Squadron gold stripe
  ctx.fillStyle = '#E0A43E';
  ctx.fillRect(-1.5, -15, 3, 10);

  // Canopy glass
  const glass = ctx.createLinearGradient(0, -7, 0, 5);
  glass.addColorStop(0, '#7DD3FC');
  glass.addColorStop(1, '#0369A1');
  ctx.fillStyle = glass;
  ctx.beginPath();
  ctx.ellipse(0, 0, 3.6, 6.8, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

export function drawQuadTurretSprite(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  angle: number,
  overheated: boolean,
  heatRatio: number
): void {
  ctx.save();
  ctx.translate(cx, cy);

  // Turret docking ring
  const ringGrad = ctx.createRadialGradient(0, 0, 6, 0, 0, 22);
  ringGrad.addColorStop(0, '#1E293B');
  ringGrad.addColorStop(0.8, '#0F172A');
  ringGrad.addColorStop(1, 'rgba(56, 189, 248, 0.2)');
  ctx.fillStyle = ringGrad;
  ctx.beginPath();
  ctx.arc(0, 0, 21, 0, Math.PI * 2);
  ctx.fill();

  // Heat gauge arc around turret housing
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.25)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(0, 0, 20, 0, Math.PI * 2);
  ctx.stroke();

  if (heatRatio > 0.02) {
    ctx.strokeStyle = overheated ? '#F07171' : heatRatio > 0.72 ? '#FB923C' : '#38BDF8';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, 20, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.min(1, heatRatio));
    ctx.stroke();
  }

  // Rotating quad-barrel assembly
  ctx.rotate(angle);
  ctx.strokeStyle = overheated ? '#F07171' : '#7DD3FC';
  ctx.lineWidth = 2.6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(6, -8);
  ctx.lineTo(27, -8);
  ctx.moveTo(6, -3.5);
  ctx.lineTo(24, -3.5);
  ctx.moveTo(6, 3.5);
  ctx.lineTo(24, 3.5);
  ctx.moveTo(6, 8);
  ctx.lineTo(27, 8);
  ctx.stroke();

  // Muzzle tips
  ctx.fillStyle = overheated ? '#FCA5A5' : '#4EBA87';
  ctx.fillRect(25, -9.5, 3, 3);
  ctx.fillRect(25, 6.5, 3, 3);

  // Armored cupola dome
  const dome = ctx.createRadialGradient(-3, -3, 2, 0, 0, 14);
  dome.addColorStop(0, '#475569');
  dome.addColorStop(1, '#1E293B');
  ctx.fillStyle = dome;
  ctx.strokeStyle = overheated ? '#F07171' : '#E0A43E';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, 14, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Targeting visor slit
  ctx.fillStyle = overheated ? '#F07171' : '#38BDF8';
  ctx.fillRect(3, -5, 5, 10);

  ctx.restore();
}

export function drawPodracerSprite(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  boosting: boolean,
  time: number
): void {
  ctx.save();
  ctx.translate(x, y);

  // Energy coupling cables from turbines to cockpit
  ctx.strokeStyle = 'rgba(224, 164, 62, 0.85)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-16, -8);
  ctx.lineTo(-5, 10);
  ctx.moveTo(16, -8);
  ctx.lineTo(5, 10);
  ctx.stroke();

  // Crackling magenta plasma binder beam between twin turbines
  ctx.save();
  ctx.shadowColor = '#D946EF';
  ctx.shadowBlur = 10;
  ctx.strokeStyle = '#E879F9';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(-13, -18);
  for (let i = -8; i <= 8; i += 4) {
    ctx.lineTo(i, -18 + Math.sin(time * 28 + i * 2) * 2.8);
  }
  ctx.lineTo(13, -18);
  ctx.stroke();
  ctx.restore();

  // Twin turbine nacelles
  for (const side of [-1, 1]) {
    const tx = side * 17;
    // Exhaust flame
    const flameH = (boosting ? 22 : 11) + Math.random() * 6;
    const flame = ctx.createLinearGradient(tx, -4, tx, -4 + flameH);
    flame.addColorStop(0, '#FFFFFF');
    flame.addColorStop(0.4, boosting ? '#38BDF8' : '#FB923C');
    flame.addColorStop(1, 'rgba(251, 146, 60, 0)');
    ctx.fillStyle = flame;
    ctx.beginPath();
    ctx.moveTo(tx - 4, -4);
    ctx.lineTo(tx + 4, -4);
    ctx.lineTo(tx, -4 + flameH);
    ctx.closePath();
    ctx.fill();

    // Nacelle metal shell
    const shell = ctx.createLinearGradient(tx - 6, -32, tx + 6, -4);
    shell.addColorStop(0, '#E2E8F0');
    shell.addColorStop(0.5, '#64748B');
    shell.addColorStop(1, '#334155');
    ctx.fillStyle = shell;
    ctx.strokeStyle = boosting ? '#38BDF8' : '#E0A43E';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.roundRect(tx - 5.5, -31, 11, 27, 4);
    ctx.fill();
    ctx.stroke();

    // Intake ring
    ctx.fillStyle = '#0F172A';
    ctx.fillRect(tx - 4, -31, 8, 4);
    // Airbrake fins
    ctx.fillStyle = '#E0A43E';
    ctx.fillRect(tx + side * 5, -24, side * 3, 9);
  }

  // Trailing racing cockpit pod
  const podGrad = ctx.createLinearGradient(0, 2, 0, 20);
  podGrad.addColorStop(0, '#F59E0B');
  podGrad.addColorStop(1, '#92400E');
  ctx.fillStyle = podGrad;
  ctx.strokeStyle = '#FEF08A';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(0, 1);
  ctx.lineTo(8, 12);
  ctx.lineTo(6, 20);
  ctx.lineTo(-6, 20);
  ctx.lineTo(-8, 12);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Pilot helmet canopy
  ctx.fillStyle = '#38BDF8';
  ctx.beginPath();
  ctx.arc(0, 11, 3.2, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

export function drawTrooperSprite(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  kind: 'trooper' | 'heavy' | 'captain',
  hpRatio: number,
  charge: number
): void {
  ctx.save();
  ctx.translate(x, y);

  const armorBase = kind === 'captain' ? '#7F1D1D' : kind === 'heavy' ? '#78350F' : '#334155';
  const armorTrim = kind === 'captain' ? '#F07171' : kind === 'heavy' ? '#FB923C' : '#CBD5E1';
  const visorCol = kind === 'captain' ? '#FCA5A5' : kind === 'heavy' ? '#FDE047' : '#38BDF8';

  // Ground shadow
  ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
  ctx.beginPath();
  ctx.ellipse(0, 22, 16, 4.5, 0, 0, Math.PI * 2);
  ctx.fill();

  // Pauldrons & armored torso
  ctx.fillStyle = armorBase;
  ctx.strokeStyle = armorTrim;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.roundRect(-15, -2, 30, 22, 6);
  ctx.fill();
  ctx.stroke();

  // Chestplate core detail
  ctx.fillStyle = 'rgba(15, 23, 42, 0.75)';
  ctx.fillRect(-8, 3, 16, 8);
  ctx.fillStyle = armorTrim;
  ctx.fillRect(-3, 5, 6, 4);

  // Helmet dome
  ctx.fillStyle = '#0F172A';
  ctx.strokeStyle = armorTrim;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.arc(0, -11, 9.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // T-Visor glow
  ctx.fillStyle = visorCol;
  ctx.fillRect(-6, -13, 12, 3);
  ctx.fillRect(-1.5, -10, 3, 6);

  // Blaster carbine barrel
  ctx.strokeStyle = '#94A3B8';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(11, 5);
  ctx.lineTo(15, 19);
  ctx.stroke();

  if (charge >= 0.65) {
    ctx.fillStyle = '#F07171';
    ctx.shadowColor = '#F07171';
    ctx.shadowBlur = 10;
    ctx.beginPath();
    ctx.arc(15, 19, 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
  }

  // Health & Charge telemetry above helmet
  ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
  ctx.fillRect(-24, -31, 48, 5);
  ctx.fillStyle = hpRatio > 0.5 ? '#4EBA87' : '#FB923C';
  ctx.fillRect(-24, -31, Math.max(0, hpRatio) * 48, 5);

  ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
  ctx.fillRect(-24, -24, 48, 2.5);
  ctx.fillStyle = charge >= 0.65 ? '#F07171' : '#E0A43E';
  ctx.fillRect(-24, -24, Math.min(1, charge) * 48, 2.5);

  ctx.restore();
}

export function drawFacetedMonolith(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  inRing: boolean,
  time: number
): void {
  ctx.save();
  ctx.translate(x, y);
  const pulse = 1 + Math.sin(time * 5) * 0.05;
  ctx.scale(pulse, pulse);

  const glowCol = inRing ? '#4EBA87' : '#38BDF8';
  const aura = ctx.createRadialGradient(0, 0, 4, 0, 0, 36);
  aura.addColorStop(0, inRing ? 'rgba(78, 186, 135, 0.5)' : 'rgba(56, 189, 248, 0.45)');
  aura.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = aura;
  ctx.beginPath();
  ctx.arc(0, 0, 36, 0, Math.PI * 2);
  ctx.fill();

  // Left bright crystal facet
  ctx.fillStyle = inRing ? '#A7F3D0' : '#BAE6FD';
  ctx.beginPath();
  ctx.moveTo(0, -24);
  ctx.lineTo(-16, 0);
  ctx.lineTo(0, 24);
  ctx.closePath();
  ctx.fill();

  // Right deeper crystal facet
  ctx.fillStyle = inRing ? '#10B981' : '#0284C7';
  ctx.beginPath();
  ctx.moveTo(0, -24);
  ctx.lineTo(16, 0);
  ctx.lineTo(0, 24);
  ctx.closePath();
  ctx.fill();

  // Inner luminous core diamond
  ctx.fillStyle = '#FFFFFF';
  ctx.globalAlpha = 0.72;
  ctx.beginPath();
  ctx.moveTo(0, -11);
  ctx.lineTo(6, 0);
  ctx.lineTo(0, 11);
  ctx.lineTo(-6, 0);
  ctx.closePath();
  ctx.fill();
  ctx.globalAlpha = 1;

  // Outline glow
  ctx.strokeStyle = glowCol;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(0, -24);
  ctx.lineTo(16, 0);
  ctx.lineTo(0, 24);
  ctx.lineTo(-16, 0);
  ctx.closePath();
  ctx.stroke();

  ctx.restore();
}
