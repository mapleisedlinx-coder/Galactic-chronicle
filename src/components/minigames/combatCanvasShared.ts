import {
  drawGlowBolt,
  drawSpaceBackdrop,
  drawTrooperSprite,
  type StarParticle,
} from './shared';
import {
  paintAtmosphereMotes,
  paintBackdrop,
  paintCornerBevels,
  paintVignette,
} from './canvasArt';
import type { CapitalShipArchetype } from '../../engine/eraLoreProfile';
import type { CoverLevel, SquadUnit } from '../../engine/xcomSquadEngine';
import type { EawBuildStructure } from '../../engine/empireAtWarEngine';

export interface CombatParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
}

export interface CombatShockwave {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  life: number;
  maxLife: number;
  color: string;
}

export interface FloatingCanvasCallout {
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
  scale?: number;
}

export interface CombatSlashArc {
  x: number;
  y: number;
  radius: number;
  startAngle: number;
  endAngle: number;
  color: string;
  life: number;
  maxLife: number;
  lineWidth?: number;
}

export function spawnBurstParticles(
  pool: CombatParticle[],
  x: number,
  y: number,
  color: string,
  count = 14,
  speed = 110
): void {
  for (let i = 0; i < count; i++) {
    const a = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.45;
    const spd = speed * (0.45 + Math.random() * 0.85);
    const maxLife = 0.28 + Math.random() * 0.28;
    pool.push({
      x,
      y,
      vx: Math.cos(a) * spd,
      vy: Math.sin(a) * spd,
      life: maxLife,
      maxLife,
      size: 1.8 + Math.random() * 2.4,
      color,
    });
  }
}

export function drawSlashArcs(
  ctx: CanvasRenderingContext2D,
  dt: number,
  slashArcs: CombatSlashArc[]
): void {
  for (let i = slashArcs.length - 1; i >= 0; i--) {
    const arc = slashArcs[i];
    arc.life -= dt;
    if (arc.life <= 0) {
      slashArcs.splice(i, 1);
      continue;
    }
    const alpha = Math.max(0, arc.life / arc.maxLife);
    const baseW = arc.lineWidth ?? 5;
    ctx.save();
    ctx.globalAlpha = alpha * 0.92;
    ctx.strokeStyle = arc.color;
    ctx.shadowColor = arc.color;
    ctx.shadowBlur = 14;
    ctx.lineCap = 'round';
    ctx.lineWidth = baseW * (0.6 + alpha * 0.7);
    ctx.beginPath();
    ctx.arc(arc.x, arc.y, arc.radius, arc.startAngle, arc.endAngle);
    ctx.stroke();

    // Hot white plasma core
    ctx.strokeStyle = '#FFFFFF';
    ctx.shadowBlur = 4;
    ctx.lineWidth = Math.max(1.4, baseW * 0.32 * alpha);
    ctx.beginPath();
    ctx.arc(arc.x, arc.y, arc.radius, arc.startAngle, arc.endAngle);
    ctx.stroke();
    ctx.restore();
  }
}

export function drawArenaPropNode(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  label: string,
  accentHex: string,
  used: boolean,
  time: number
): void {
  ctx.save();
  ctx.translate(x, y);
  const pulse = used ? 0 : 0.5 + 0.5 * Math.sin(time * 5.2);

  if (!used) {
    ctx.strokeStyle = accentHex;
    ctx.globalAlpha = 0.25 + pulse * 0.35;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(0, 0, 14 + pulse * 4, 0, Math.PI * 2);
    ctx.stroke();
  }

  ctx.globalAlpha = used ? 0.32 : 0.92;
  ctx.fillStyle = used ? '#182230' : '#0B1220';
  ctx.strokeStyle = used ? '#475569' : accentHex;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(0, -10);
  ctx.lineTo(10, 0);
  ctx.lineTo(0, 10);
  ctx.lineTo(-10, 0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  if (!used) {
    ctx.fillStyle = accentHex;
    ctx.shadowColor = accentHex;
    ctx.shadowBlur = 8;
    ctx.beginPath();
    ctx.arc(0, 0, 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;

    ctx.font = 'bold 9px monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#05080E';
    ctx.fillText(label, 1, 22);
    ctx.fillStyle = '#E2E8F0';
    ctx.fillText(label, 0, 21);
  }
  ctx.restore();
}

export function updateAndDrawCombatVfx(
  ctx: CanvasRenderingContext2D,
  dt: number,
  particles: CombatParticle[],
  shockwaves: CombatShockwave[],
  callouts: FloatingCanvasCallout[]
): void {
  for (let i = shockwaves.length - 1; i >= 0; i--) {
    const sw = shockwaves[i];
    sw.life -= dt;
    if (sw.life <= 0) {
      shockwaves.splice(i, 1);
      continue;
    }
    const t = 1 - sw.life / sw.maxLife;
    const r = sw.radius + (sw.maxRadius - sw.radius) * t;
    ctx.save();
    ctx.globalAlpha = Math.max(0, sw.life / sw.maxLife) * 0.85;
    ctx.strokeStyle = sw.color;
    ctx.lineWidth = 2.8 * (1 - t * 0.5);
    ctx.beginPath();
    ctx.arc(sw.x, sw.y, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.life -= dt;
    if (p.life <= 0) {
      particles.splice(i, 1);
      continue;
    }
    const prevX = p.x;
    const prevY = p.y;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= 0.93;
    p.vy *= 0.93;
    const alpha = Math.max(0, p.life / p.maxLife);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = p.color;
    ctx.fillStyle = p.color;
    ctx.shadowColor = p.color;
    ctx.shadowBlur = 7;
    // Kinetic directional spark streak
    ctx.lineWidth = Math.max(1.2, p.size * 0.85);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(prevX, prevY);
    ctx.lineTo(p.x, p.y);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size * 0.85, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  for (let i = callouts.length - 1; i >= 0; i--) {
    const c = callouts[i];
    c.life -= dt;
    if (c.life <= 0) {
      callouts.splice(i, 1);
      continue;
    }
    c.y += c.vy * dt;
    const lifeRatio = c.life / c.maxLife;
    const popScale =
      (c.scale ?? 1) * (lifeRatio > 0.82 ? 1 + (1 - lifeRatio) * 1.1 : 1);
    const fontSize = Math.round(12 * popScale);
    ctx.save();
    ctx.globalAlpha = Math.min(1, lifeRatio * 1.45);
    ctx.font = `900 ${fontSize}px ui-monospace, SFMono-Regular, Menlo, monospace`;
    ctx.textAlign = 'center';
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#05080E';
    ctx.strokeText(c.text, c.x, c.y);
    ctx.fillStyle = c.color;
    ctx.fillText(c.text, c.x, c.y);
    ctx.restore();
  }
}

export function drawCapitalShipSprite(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  side: 'allied' | 'enemy',
  hpRatio: number,
  shieldPulse: number,
  time: number
): void {
  ctx.save();
  ctx.translate(x, y);
  const dir = side === 'allied' ? 1 : -1;
  ctx.scale(dir * scale, scale);

  const hullPrimary = side === 'allied' ? '#475569' : '#33242A';
  const hullSecondary = side === 'allied' ? '#94A3B8' : '#7F4D56';
  const trimCol = side === 'allied' ? '#38BDF8' : '#F07171';
  const thrusterCol = side === 'allied' ? '#38BDF8' : '#FB923C';

  // Rear ion thruster plumes
  const pulse = 1 + Math.sin(time * 16) * 0.18;
  for (const ey of [-11, 0, 11]) {
    const grad = ctx.createLinearGradient(-46, ey, -46 - 18 * pulse, ey);
    grad.addColorStop(0, '#FFFFFF');
    grad.addColorStop(0.4, thrusterCol);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(-44, ey - 3.5);
    ctx.lineTo(-44, ey + 3.5);
    ctx.lineTo(-44 - 18 * pulse, ey);
    ctx.closePath();
    ctx.fill();
  }

  // Main capital hull silhouette (wedge Star Cruiser / Dreadnought)
  ctx.fillStyle = hullPrimary;
  ctx.strokeStyle = hullSecondary;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(48, 0);
  ctx.lineTo(-34, -26);
  ctx.lineTo(-44, -18);
  ctx.lineTo(-44, 18);
  ctx.lineTo(-34, 26);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Upper tiered superstructure & command bridge tower
  ctx.fillStyle = side === 'allied' ? '#334155' : '#26171C';
  ctx.strokeStyle = trimCol;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(16, 0);
  ctx.lineTo(-26, -13);
  ctx.lineTo(-32, 0);
  ctx.lineTo(-26, 13);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Command bridge + dorsal shield domes
  ctx.fillStyle = '#0F172A';
  ctx.strokeStyle = trimCol;
  ctx.fillRect(-29, -8, 10, 16);
  ctx.strokeRect(-29, -8, 10, 16);
  ctx.fillStyle = trimCol;
  ctx.beginPath();
  ctx.arc(-24, -12, 2.8, 0, Math.PI * 2);
  ctx.arc(-24, 12, 2.8, 0, Math.PI * 2);
  ctx.fill();

  // Broadside spine lights
  ctx.strokeStyle = 'rgba(226, 232, 240, 0.35)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(-20, 0);
  ctx.lineTo(38, 0);
  ctx.stroke();

  // Deflector shield dome shimmer
  if (hpRatio > 0.08) {
    const shieldAlpha = Math.min(0.45, 0.1 + shieldPulse * 0.35);
    ctx.strokeStyle =
      side === 'allied'
        ? `rgba(56, 189, 248, ${shieldAlpha})`
        : `rgba(240, 113, 113, ${shieldAlpha})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(0, 0, 56, 33, 0, -Math.PI * 0.72, Math.PI * 0.72);
    ctx.stroke();
  }

  ctx.restore();
}

export function drawGroundWalkerOrSquad(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  side: 'allied' | 'enemy',
  lane: number,
  hpRatio: number,
  time: number
): void {
  ctx.save();
  ctx.translate(x, y);
  if (side === 'enemy') {
    if (lane === 1) {
      // Enemy AT-ST style scout walker silhouette
      const bob = Math.sin(time * 4) * 1.5;
      ctx.strokeStyle = '#94A3B8';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(-6, 4 + bob);
      ctx.lineTo(-10, 15);
      ctx.lineTo(-5, 22);
      ctx.moveTo(6, 4 + bob);
      ctx.lineTo(10, 15);
      ctx.lineTo(6, 22);
      ctx.stroke();

      ctx.fillStyle = '#3B2329';
      ctx.strokeStyle = '#F07171';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.roundRect(-14, -14 + bob, 26, 18, 4);
      ctx.fill();
      ctx.stroke();

      // Viewports + chin cannons
      ctx.fillStyle = '#FCA5A5';
      ctx.fillRect(-10, -9 + bob, 5, 3);
      ctx.fillRect(-2, -9 + bob, 5, 3);
      ctx.strokeStyle = '#CBD5E1';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-14, 0 + bob);
      ctx.lineTo(-22, 2 + bob);
      ctx.stroke();

      ctx.fillStyle = 'rgba(15,23,42,0.88)';
      ctx.fillRect(-16, -22, 32, 3.5);
      ctx.fillStyle = '#F07171';
      ctx.fillRect(-16, -22, Math.max(0, hpRatio) * 32, 3.5);
    } else {
      drawTrooperSprite(ctx, 0, 0, lane === 0 ? 'heavy' : 'captain', hpRatio, 0.4 + Math.abs(Math.sin(time * 2)) * 0.45);
    }
  } else {
    // Allied Squad Barricade + Twin Troopers
    ctx.fillStyle = '#112233';
    ctx.strokeStyle = '#4EBA87';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.roundRect(-18, 6, 36, 12, 4);
    ctx.fill();
    ctx.stroke();

    // Allied visor helmets
    for (const ox of [-9, 9]) {
      ctx.fillStyle = '#1E3A5F';
      ctx.strokeStyle = '#38BDF8';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(ox, -4, 6.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#7DD3FC';
      ctx.fillRect(ox - 2, -6, 6, 2.5);
    }
  }
  ctx.restore();
}

export type DuelAnimStance = 'idle' | 'high' | 'guard' | 'lunge' | 'whirl' | 'force';

export function drawDuelistSprite(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  facing: 1 | -1,
  bladeHex: string,
  stance: DuelAnimStance,
  robeFill: string,
  accentStroke: string,
  time: number,
  clashOffset = 0
): void {
  ctx.save();
  const breath = Math.sin(time * 3.5 + (facing === 1 ? 0 : 1.7)) * 1.8;
  ctx.translate(x + facing * clashOffset, y + breath);
  ctx.scale(facing, 1);

  // Floor shadow
  ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
  ctx.beginPath();
  ctx.ellipse(0, 38, 22, 6, 0, 0, Math.PI * 2);
  ctx.fill();

  // Flowing cloak tail
  const capeFlutter = Math.sin(time * 5 + (facing === 1 ? 0 : 2)) * 4;
  ctx.fillStyle = robeFill;
  ctx.globalAlpha = 0.85;
  ctx.beginPath();
  ctx.moveTo(-4, -14);
  ctx.lineTo(-26 - capeFlutter, 32);
  ctx.lineTo(-7, 36);
  ctx.closePath();
  ctx.fill();
  ctx.globalAlpha = 1;

  // Armored robes / Tunic
  ctx.fillStyle = robeFill;
  ctx.strokeStyle = accentStroke;
  ctx.lineWidth = 1.7;
  ctx.beginPath();
  ctx.moveTo(-12, 36);
  ctx.lineTo(-8, -12);
  ctx.lineTo(10, -12);
  ctx.lineTo(14, 36);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Head / Hood
  ctx.fillStyle = '#0F172A';
  ctx.strokeStyle = accentStroke;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.arc(1, -22, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Visor / Eyes glow
  ctx.fillStyle = accentStroke;
  ctx.fillRect(2, -24, 7, 3);

  // Hilt & Blade angle by stance
  let hiltX = 14;
  let hiltY = 2;
  let tipX = 56;
  let tipY = -34;

  if (stance === 'high') {
    hiltX = 11;
    hiltY = -12;
    tipX = 48;
    tipY = -56;
  } else if (stance === 'guard') {
    hiltX = 15;
    hiltY = 4;
    tipX = 30;
    tipY = -44;
  } else if (stance === 'lunge') {
    hiltX = 20;
    hiltY = 3;
    tipX = 76;
    tipY = -2;
  } else if (stance === 'whirl') {
    const spin = Math.sin(time * 9);
    hiltX = 15;
    hiltY = 0;
    tipX = 58;
    tipY = spin * 38;
  } else if (stance === 'force') {
    hiltX = -6;
    hiltY = 10;
    tipX = -32;
    tipY = -24;
    // Extended Force hand aura
    ctx.fillStyle = accentStroke;
    ctx.shadowColor = accentStroke;
    ctx.shadowBlur = 12;
    ctx.beginPath();
    ctx.arc(24, -4, 6 + Math.sin(time * 12) * 1.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
  }

  // Metallic hilt
  ctx.strokeStyle = '#CBD5E1';
  ctx.lineWidth = 4.2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(hiltX - 5, hiltY + 3);
  ctx.lineTo(hiltX + 4, hiltY - 2);
  ctx.stroke();

  // Glowing kyber blade + white core
  drawGlowBolt(ctx, hiltX + 4, hiltY - 2, tipX, tipY, bladeHex, 6.2);

  ctx.restore();
}

export function drawTempleDuelBackdrop(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  stars: StarParticle[],
  time: number,
  darkTheme: boolean
): void {
  // Painted carved basalt temple sanctum backdrop
  paintBackdrop(ctx, w, h, 'sanctum', {
    dim: darkTheme ? 0.42 : 0.3,
    tint: darkTheme ? 'rgba(92, 18, 32, 0.28)' : 'rgba(14, 42, 74, 0.24)',
    driftX: Math.sin(time * 0.2) * 5,
    zoom: 1.05,
  });
  void drawSpaceBackdrop;
  void stars;

  // Soft overhead shafts of moonlight / crimson light
  const shaft = ctx.createLinearGradient(w * 0.5, 0, w * 0.5, h * 0.85);
  shaft.addColorStop(0, darkTheme ? 'rgba(240, 113, 113, 0.20)' : 'rgba(125, 211, 252, 0.18)');
  shaft.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = shaft;
  ctx.beginPath();
  ctx.moveTo(w * 0.36, 0);
  ctx.lineTo(w * 0.64, 0);
  ctx.lineTo(w * 0.82, h * 0.86);
  ctx.lineTo(w * 0.18, h * 0.86);
  ctx.closePath();
  ctx.fill();

  // Ambient floating embers / dust motes
  paintAtmosphereMotes(
    ctx,
    w,
    h,
    time,
    18,
    darkTheme ? 'rgba(252, 165, 165, 0.65)' : 'rgba(186, 230, 253, 0.6)',
    -12
  );

  // Subtle carved duel floor horizon for duelist grounding
  const floorY = h - 34;
  const floorGrad = ctx.createLinearGradient(0, floorY, 0, h);
  floorGrad.addColorStop(0, darkTheme ? 'rgba(29, 12, 18, 0.72)' : 'rgba(12, 24, 38, 0.72)');
  floorGrad.addColorStop(1, 'rgba(5, 8, 14, 0.92)');
  ctx.fillStyle = floorGrad;
  ctx.fillRect(0, floorY, w, 34);

  ctx.strokeStyle = darkTheme ? 'rgba(240, 113, 113, 0.5)' : 'rgba(56, 189, 248, 0.5)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(14, floorY);
  ctx.lineTo(w - 14, floorY);
  ctx.stroke();

  paintVignette(ctx, w, h, 0.48);
  paintCornerBevels(ctx, w, h, darkTheme ? 'rgba(240, 113, 113, 0.45)' : 'rgba(56, 189, 248, 0.42)');
}

export function drawTatooineDesertBackdrop(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  time: number
): void {
  // Painted sunlit sandstone canyon texture tinted for golden-hour standoff
  paintBackdrop(ctx, w, h, 'canyon', {
    dim: 0.24,
    tint: 'rgba(120, 46, 24, 0.26)',
    driftX: Math.sin(time * 0.16) * 4,
    zoom: 1.06,
  });

  // Dusk sky wash across upper half
  const skyWash = ctx.createLinearGradient(0, 0, 0, h * 0.62);
  skyWash.addColorStop(0, 'rgba(24, 10, 22, 0.78)');
  skyWash.addColorStop(0.55, 'rgba(72, 28, 28, 0.45)');
  skyWash.addColorStop(1, 'rgba(120, 52, 24, 0)');
  ctx.fillStyle = skyWash;
  ctx.fillRect(0, 0, w, h * 0.62);

  // Twin Suns with warm atmospheric bloom
  const sunA = ctx.createRadialGradient(w * 0.39, h * 0.31, 4, w * 0.39, h * 0.31, 36);
  sunA.addColorStop(0, '#FEF08A');
  sunA.addColorStop(0.45, 'rgba(245, 158, 11, 0.46)');
  sunA.addColorStop(1, 'rgba(245, 158, 11, 0)');
  ctx.fillStyle = sunA;
  ctx.beginPath();
  ctx.arc(w * 0.39, h * 0.31, 36, 0, Math.PI * 2);
  ctx.fill();

  const sunB = ctx.createRadialGradient(w * 0.56, h * 0.39, 3, w * 0.56, h * 0.39, 24);
  sunB.addColorStop(0, '#FCA5A5');
  sunB.addColorStop(0.45, 'rgba(239, 68, 68, 0.38)');
  sunB.addColorStop(1, 'rgba(239, 68, 68, 0)');
  ctx.fillStyle = sunB;
  ctx.beginPath();
  ctx.arc(w * 0.56, h * 0.39, 24, 0, Math.PI * 2);
  ctx.fill();

  // Warm sand floor grounding strip
  const sandFloor = ctx.createLinearGradient(0, h * 0.72, 0, h);
  sandFloor.addColorStop(0, 'rgba(42, 18, 14, 0.15)');
  sandFloor.addColorStop(1, 'rgba(20, 9, 10, 0.78)');
  ctx.fillStyle = sandFloor;
  ctx.fillRect(0, h * 0.72, w, h * 0.28);

  // Drifting golden desert dust
  paintAtmosphereMotes(ctx, w, h, time, 20, 'rgba(253, 224, 130, 0.45)', -6);
  paintVignette(ctx, w, h, 0.45);
  paintCornerBevels(ctx, w, h, 'rgba(224, 164, 62, 0.45)');
}

// ============================================================================
// EMPIRE AT WAR: ERA-AUTHENTIC CAPITAL SHIP ARCHETYPES & GROUND PAD SPRITES
// ============================================================================

export function drawEraCapitalShip(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  facingRight: boolean,
  archetype: CapitalShipArchetype,
  accentColor: string,
  shieldsUp: boolean,
  time: number
): void {
  ctx.save();
  ctx.translate(x, y);
  if (!facingRight) ctx.scale(-1, 1);
  ctx.scale(scale, scale);

  // Sublight Ion Engine Exhausts
  const glowR = 9 + Math.sin(time * 9) * 2;
  const engGrad = ctx.createRadialGradient(-72, 0, 2, -72, 0, glowR * 2.2);
  engGrad.addColorStop(0, '#FFFFFF');
  engGrad.addColorStop(0.45, accentColor);
  engGrad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = engGrad;
  ctx.beginPath();
  ctx.arc(-68, -11, glowR * 1.4, 0, Math.PI * 2);
  ctx.arc(-72, 0, glowR * 1.7, 0, Math.PI * 2);
  ctx.arc(-68, 11, glowR * 1.4, 0, Math.PI * 2);
  ctx.fill();

  const hullGrad = ctx.createLinearGradient(-68, -32, 76, 32);
  hullGrad.addColorStop(0, '#334155');
  hullGrad.addColorStop(0.55, '#1E293B');
  hullGrad.addColorStop(1, '#0F172A');
  ctx.fillStyle = hullGrad;
  ctx.strokeStyle = '#94A3B8';
  ctx.lineWidth = 1.6;

  if (archetype === 'mc80') {
    // Organic Mon Calamari Star Cruiser hull with blisters
    ctx.beginPath();
    ctx.ellipse(0, 0, 74, 24, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#334155';
    ctx.beginPath();
    ctx.ellipse(12, -9, 28, 8, 0.1, 0, Math.PI * 2);
    ctx.ellipse(-10, 10, 24, 7, -0.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = accentColor;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-50, 0);
    ctx.lineTo(54, 0);
    ctx.stroke();
  } else if (archetype === 'venator') {
    // Republic Venator-class twin-bridge notched dagger + crimson stripe
    ctx.beginPath();
    ctx.moveTo(78, 0);
    ctx.lineTo(14, -22);
    ctx.lineTo(4, -15);
    ctx.lineTo(-10, -34);
    ctx.lineTo(-68, -28);
    ctx.lineTo(-62, 0);
    ctx.lineTo(-68, 28);
    ctx.lineTo(-10, 34);
    ctx.lineTo(4, 15);
    ctx.lineTo(14, 22);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Iconic Republic crimson dorsal hangar runway stripe
    ctx.fillStyle = '#B91C1C';
    ctx.fillRect(-30, -4, 88, 8);
    // Twin bridge towers
    ctx.fillStyle = '#475569';
    ctx.fillRect(-52, -16, 12, 7);
    ctx.fillRect(-52, 9, 12, 7);
  } else if (archetype === 'hammerhead') {
    // Old Republic Hammerhead vertical prow cruiser
    ctx.beginPath();
    ctx.moveTo(70, -28);
    ctx.lineTo(78, -22);
    ctx.lineTo(78, 22);
    ctx.lineTo(70, 28);
    ctx.lineTo(44, 16);
    ctx.lineTo(-64, 22);
    ctx.lineTo(-70, 0);
    ctx.lineTo(-64, -22);
    ctx.lineTo(44, -16);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = accentColor;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(64, -22);
    ctx.lineTo(64, 22);
    ctx.stroke();
  } else if (archetype === 'providence') {
    // CIS Providence-class / Lucrehulk sleek dorsal fin dreadnought
    ctx.beginPath();
    ctx.moveTo(78, 0);
    ctx.lineTo(32, -16);
    ctx.lineTo(-34, -24);
    ctx.lineTo(-70, -14);
    ctx.lineTo(-66, 14);
    ctx.lineTo(-34, 24);
    ctx.lineTo(32, 16);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Dorsal command spire & CIS blue-grey trim
    ctx.fillStyle = '#38BDF8';
    ctx.globalAlpha = 0.35;
    ctx.fillRect(-42, -5, 90, 10);
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#475569';
    ctx.fillRect(-38, -28, 10, 14);
  } else if (archetype === 'resurgent') {
    // First Order Resurgent-class slotted dagger
    ctx.beginPath();
    ctx.moveTo(80, -3);
    ctx.lineTo(-66, -34);
    ctx.lineTo(-72, 0);
    ctx.lineTo(-66, 34);
    ctx.lineTo(80, 3);
    ctx.lineTo(26, 2);
    ctx.lineTo(26, -2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#EF4444';
    ctx.fillRect(-46, -2, 68, 4);
  } else {
    // Classic Imperial Star Destroyer wedge + twin deflector shield domes
    ctx.beginPath();
    ctx.moveTo(80, 0);
    ctx.lineTo(-64, -36);
    ctx.lineTo(-70, 0);
    ctx.lineTo(-64, 36);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Terraced superstructure & bridge
    ctx.fillStyle = '#334155';
    ctx.beginPath();
    ctx.moveTo(32, 0);
    ctx.lineTo(-50, -20);
    ctx.lineTo(-50, 20);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#64748B';
    ctx.fillRect(-52, -13, 10, 26);
    // Twin ISD shield generator globes
    ctx.fillStyle = '#CBD5E1';
    ctx.beginPath();
    ctx.arc(-47, -9, 3.2, 0, Math.PI * 2);
    ctx.arc(-47, 9, 3.2, 0, Math.PI * 2);
    ctx.fill();
  }

  // Translucent Deflector Shield Shell when active
  if (shieldsUp) {
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.45)';
    ctx.fillStyle = 'rgba(56, 189, 248, 0.06)';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.ellipse(2, 0, 88, 42, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  ctx.restore();
}

export function drawGroundPadSprite(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  kind: 'reinforcement' | 'build',
  owner: 'allied' | 'neutral' | 'enemy',
  structure: EawBuildStructure,
  label: string,
  time: number
): void {
  const col =
    owner === 'allied' ? '#4EBA87' : owner === 'enemy' ? '#EF4444' : '#E0A43E';

  ctx.save();
  ctx.translate(x, y);

  // Glowing capture ring
  const pulse = 1 + Math.sin(time * 4.5) * 0.08;
  ctx.strokeStyle = col;
  ctx.fillStyle =
    owner === 'allied'
      ? 'rgba(78, 186, 135, 0.16)'
      : owner === 'enemy'
        ? 'rgba(239, 68, 68, 0.16)'
        : 'rgba(224, 164, 62, 0.14)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(0, 0, 26 * pulse, 15 * pulse, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  if (kind === 'reinforcement') {
    // Landing Zone H-beacon
    ctx.strokeStyle = col;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-7, -5);
    ctx.lineTo(-7, 5);
    ctx.moveTo(7, -5);
    ctx.lineTo(7, 5);
    ctx.moveTo(-7, 0);
    ctx.lineTo(7, 0);
    ctx.stroke();
  } else if (structure !== 'none') {
    // Built Turret / Bacta Station
    ctx.fillStyle = structure === 'bacta_station' ? '#38BDF8' : col;
    ctx.fillRect(-8, -7, 16, 12);
    if (structure !== 'bacta_station') {
      ctx.strokeStyle = '#F8FAFC';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(6, -2);
      ctx.lineTo(18, -5);
      ctx.stroke();
    } else {
      ctx.fillStyle = '#F8FAFC';
      ctx.fillRect(-2, -5, 4, 8);
      ctx.fillRect(-4, -3, 8, 4);
    }
  } else {
    ctx.fillStyle = col;
    ctx.font = 'bold 11px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('+', 0, 4);
  }

  ctx.fillStyle = '#E2E8F0';
  ctx.font = 'bold 9px monospace';
  ctx.textAlign = 'center';
  ctx.fillText(label.toUpperCase(), 0, 25);
  ctx.restore();
}

export function drawPlanetaryShieldDome(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  rx: number,
  ry: number,
  time: number
): void {
  ctx.save();
  const alpha = 0.24 + Math.sin(time * 4) * 0.06;
  ctx.fillStyle = `rgba(56, 189, 248, ${alpha * 0.55})`;
  ctx.strokeStyle = `rgba(125, 211, 252, ${alpha + 0.35})`;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, Math.PI, Math.PI * 2);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

export function drawOrbitalBeamStrike(
  ctx: CanvasRenderingContext2D,
  x: number,
  targetY: number,
  intensity: number,
  color = '#38BDF8'
): void {
  if (intensity <= 0) return;
  ctx.save();
  ctx.globalAlpha = Math.min(1, intensity);
  const w = 18 * intensity;
  const beam = ctx.createLinearGradient(x - w, 0, x + w, 0);
  beam.addColorStop(0, 'rgba(0,0,0,0)');
  beam.addColorStop(0.5, color);
  beam.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = beam;
  ctx.fillRect(x - w, 0, w * 2, targetY);

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(x - w * 0.25, 0, w * 0.5, targetY);

  ctx.strokeStyle = color;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.ellipse(x, targetY, 34 * (1.2 - intensity * 0.4), 14 * (1.2 - intensity * 0.4), 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

// ============================================================================
// XCOM 2 SQUAD TACTICAL GRID RENDERERS
// ============================================================================

export function drawXcomCoverObstacle(
  ctx: CanvasRenderingContext2D,
  rx: number,
  ry: number,
  rw: number,
  rh: number,
  level: CoverLevel,
  label: string,
  coverFill?: string,
  coverStroke?: string
): void {
  if (level === 'none') return;
  ctx.save();
  const isFull = level === 'full';
  ctx.fillStyle = coverFill ?? (isFull ? '#1E293B' : '#263345');
  ctx.strokeStyle = coverStroke ?? (isFull ? '#64748B' : '#475569');
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.roundRect(rx + 4, ry + (isFull ? 4 : 11), rw - 8, rh - (isFull ? 8 : 16), 5);
  ctx.fill();
  ctx.stroke();

  // Top highlight bevel
  ctx.fillStyle = 'rgba(255, 255, 255, 0.12)';
  ctx.fillRect(rx + 8, ry + (isFull ? 7 : 13), rw - 16, 4);

  // Explicit Half / Full Shield Indicator Icon (Non-Hue-Only!)
  ctx.fillStyle = isFull ? '#38BDF8' : '#E0A43E';
  ctx.font = 'bold 9px monospace';
  ctx.textAlign = 'center';
  ctx.fillText(isFull ? '◼ FULL' : '◩ HALF', rx + rw / 2, ry + rh - 8);
  if (label) {
    ctx.fillStyle = 'rgba(226,232,240,0.82)';
    ctx.font = 'bold 7.5px monospace';
    ctx.fillText(label.toUpperCase(), rx + rw / 2, ry + (isFull ? 20 : 23), rw - 14);
  }
  ctx.restore();
}

export interface XcomSoldierAnimState {
  isMoving?: boolean;
  movePhase?: number;
  recoilTimer?: number;
  hitFlashTimer?: number;
  aimAngle?: number;
  boltColor?: string;
  reducedMotion?: boolean;
}

export function drawGroundTerrainHazardTile(
  ctx: CanvasRenderingContext2D,
  rx: number,
  ry: number,
  tileW: number,
  tileH: number,
  terrain: 'vantage' | 'mist' | 'hazard',
  gx: number,
  gy: number,
  time: number,
  reducedMotion: boolean
): void {
  ctx.save();
  const seed = gx * 7.1 + gy * 13.3;

  if (terrain === 'vantage') {
    const pulse = reducedMotion ? 0.2 : 0.16 + Math.sin(time * 3.2 + seed) * 0.06;
    const grad = ctx.createLinearGradient(rx, ry + tileH, rx, ry);
    grad.addColorStop(0, `rgba(14, 165, 233, ${pulse * 0.65})`);
    grad.addColorStop(1, `rgba(56, 189, 248, ${pulse * 1.45})`);
    ctx.fillStyle = grad;
    ctx.fillRect(rx + 2, ry + 2, tileW - 4, tileH - 4);

    // Glowing elevation corner brackets
    ctx.strokeStyle = 'rgba(125, 211, 252, 0.8)';
    ctx.lineWidth = 1.6;
    const b = 9;
    ctx.beginPath();
    ctx.moveTo(rx + 3, ry + 3 + b);
    ctx.lineTo(rx + 3, ry + 3);
    ctx.lineTo(rx + 3 + b, ry + 3);
    ctx.moveTo(rx + tileW - 3 - b, ry + 3);
    ctx.lineTo(rx + tileW - 3, ry + 3);
    ctx.lineTo(rx + tileW - 3, ry + 3 + b);
    ctx.moveTo(rx + 3, ry + tileH - 3 - b);
    ctx.lineTo(rx + 3, ry + tileH - 3);
    ctx.lineTo(rx + 3 + b, ry + tileH - 3);
    ctx.moveTo(rx + tileW - 3 - b, ry + tileH - 3);
    ctx.lineTo(rx + tileW - 3, ry + tileH - 3);
    ctx.lineTo(rx + tileW - 3, ry + tileH - 3 - b);
    ctx.stroke();

    // Sweeping upward elevation holo-scanline
    if (!reducedMotion) {
      const sweepY = ry + tileH - 5 - ((time * 24 + seed * 5) % (tileH - 10));
      ctx.strokeStyle = 'rgba(186, 230, 253, 0.55)';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(rx + 6, sweepY);
      ctx.lineTo(rx + tileW - 6, sweepY);
      ctx.stroke();
    }

    ctx.font = 'bold 8.5px monospace';
    ctx.textAlign = 'left';
    ctx.fillStyle = '#BAE6FD';
    ctx.fillText('▲ HIGH', rx + 6, ry + 13);
  } else if (terrain === 'mist') {
    const pulse = reducedMotion ? 0.19 : 0.16 + Math.sin(time * 2.1 + seed) * 0.05;
    ctx.fillStyle = `rgba(192, 132, 252, ${pulse})`;
    ctx.fillRect(rx + 2, ry + 2, tileW - 4, tileH - 4);

    // Drifting translucent spore/cryo mist clouds
    const drift1 = reducedMotion ? 0 : Math.sin(time * 1.4 + seed) * 6;
    const drift2 = reducedMotion ? 0 : Math.cos(time * 1.1 + seed * 1.7) * 5;
    ctx.fillStyle = 'rgba(216, 180, 254, 0.22)';
    ctx.beginPath();
    ctx.ellipse(rx + tileW * 0.38 + drift1, ry + tileH * 0.58, 15, 7, 0.15, 0, Math.PI * 2);
    ctx.ellipse(rx + tileW * 0.66 + drift2, ry + tileH * 0.42, 13, 6.5, -0.2, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = 'rgba(216, 180, 254, 0.62)';
    ctx.setLineDash([4, 3]);
    ctx.lineWidth = 1.3;
    ctx.strokeRect(rx + 3, ry + 3, tileW - 6, tileH - 6);
    ctx.setLineDash([]);

    ctx.font = 'bold 8.5px monospace';
    ctx.textAlign = 'left';
    ctx.fillStyle = '#E9D5FF';
    ctx.fillText('≈ MIST', rx + 6, ry + 13);
  } else if (terrain === 'hazard') {
    const pulse = reducedMotion ? 0.28 : 0.24 + Math.sin(time * 5.2 + seed) * 0.1;
    const cx = rx + tileW / 2;
    const cy = ry + tileH / 2;

    // Glowing molten / acid radial heat core
    const grad = ctx.createRadialGradient(cx, cy, 4, cx, cy, tileW * 0.62);
    grad.addColorStop(0, `rgba(251, 146, 60, ${pulse + 0.18})`);
    grad.addColorStop(0.65, `rgba(234, 88, 12, ${pulse})`);
    grad.addColorStop(1, 'rgba(124, 45, 18, 0.12)');
    ctx.fillStyle = grad;
    ctx.fillRect(rx + 2, ry + 2, tileW - 4, tileH - 4);

    // Animated perimeter danger glow
    ctx.strokeStyle = `rgba(253, 186, 116, ${reducedMotion ? 0.8 : 0.65 + Math.sin(time * 6 + seed) * 0.28})`;
    ctx.lineWidth = 1.7;
    ctx.strokeRect(rx + 3, ry + 3, tileW - 6, tileH - 6);

    // Crisp hazard warning stripes (non-hue-only visual cue)
    ctx.strokeStyle = 'rgba(254, 215, 170, 0.34)';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(rx + 6, ry + tileH - 6);
    ctx.lineTo(rx + tileW - 6, ry + 6);
    ctx.moveTo(rx + 6, ry + tileH * 0.52);
    ctx.lineTo(rx + tileW * 0.52, ry + 6);
    ctx.moveTo(rx + tileW * 0.48, ry + tileH - 6);
    ctx.lineTo(rx + tileW - 6, ry + tileH * 0.48);
    ctx.stroke();

    // Rising glowing molten embers & heat ripple
    if (!reducedMotion) {
      for (let e = 0; e < 3; e += 1) {
        const phase = (time * 1.15 + seed * 0.3 + e * 0.34) % 1;
        const ex = rx + 10 + ((e * 23 + gx * 11) % Math.max(12, tileW - 20)) + Math.sin(time * 5 + e) * 3;
        const ey = ry + tileH - 6 - phase * (tileH - 12);
        ctx.fillStyle = `rgba(254, 240, 138, ${Math.sin(phase * Math.PI) * 0.95})`;
        ctx.beginPath();
        ctx.arc(ex, ey, 1.8, 0, Math.PI * 2);
        ctx.fill();
      }
      const rippleR = 6 + ((time * 18 + seed * 3) % (tileW * 0.35));
      ctx.strokeStyle = `rgba(251, 146, 60, ${Math.max(0, 0.5 - rippleR / (tileW * 0.7))})`;
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.ellipse(cx, cy + 4, rippleR, rippleR * 0.48, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.font = 'bold 8.5px monospace';
    ctx.textAlign = 'left';
    ctx.fillStyle = '#FED7AA';
    ctx.fillText('! BURN', rx + 6, ry + 13);
  }
  ctx.restore();
}

export function drawShieldImpactRipple(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  impactAngle: number,
  lifeRatio: number,
  color = '#38BDF8'
): void {
  if (lifeRatio <= 0) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(impactAngle);
  const spread = 0.72 + (1 - lifeRatio) * 0.55;
  const r = radius + 4 + (1 - lifeRatio) * 8;

  // Primary bright shield arc facing incoming bolt
  ctx.strokeStyle = color;
  ctx.globalAlpha = Math.min(1, lifeRatio * 1.15);
  ctx.lineWidth = 3.2 * lifeRatio + 1.2;
  ctx.shadowColor = color;
  ctx.shadowBlur = 12;
  ctx.beginPath();
  ctx.arc(0, 0, r, -spread, spread);
  ctx.stroke();

  // Secondary inner harmonic echo ring
  ctx.strokeStyle = '#E0F2FE';
  ctx.globalAlpha = lifeRatio * 0.75;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(0, 0, r - 3.5, -spread * 0.7, spread * 0.7);
  ctx.stroke();
  ctx.restore();
}

export function drawHullDamageSmokeAndSparks(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  hpRatio: number,
  time: number,
  reducedMotion: boolean
): void {
  if (hpRatio >= 0.48 || hpRatio <= 0) return;
  ctx.save();
  const severity = 1 - hpRatio / 0.48;
  const count = radius >= 32 ? 3 : 2;
  for (let i = 0; i < count; i += 1) {
    const phase = reducedMotion ? 0.45 : (time * (0.9 + i * 0.25) + i * 0.37 + x * 0.02) % 1;
    const ox = Math.cos(i * 2.1 + 0.5) * radius * 0.36;
    const oy = Math.sin(i * 2.1 + 0.5) * radius * 0.3;
    const sx = x + ox - phase * 10;
    const sy = y + oy - phase * 14;

    // Dark smoke plume
    ctx.fillStyle = `rgba(30, 41, 59, ${(1 - phase) * 0.55 * severity})`;
    ctx.beginPath();
    ctx.arc(sx, sy, 3.2 + phase * 6.5, 0, Math.PI * 2);
    ctx.fill();

    // Glowing hull fire ember at breach point
    const emberPulse = reducedMotion ? 0.8 : 0.55 + Math.sin(time * 16 + i * 3) * 0.4;
    ctx.fillStyle = `rgba(251, 146, 60, ${emberPulse * severity})`;
    ctx.beginPath();
    ctx.arc(x + ox, y + oy, 2.2 + severity * 1.4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function getClusterOffsets(visibleCount: number): Array<{ dx: number; dy: number; scale: number }> {
  if (visibleCount <= 1) return [{ dx: 0, dy: 0, scale: 1.0 }];
  if (visibleCount === 2) {
    return [
      { dx: -9, dy: -2, scale: 0.82 },
      { dx: 9, dy: 3, scale: 0.82 },
    ];
  }
  if (visibleCount === 3) {
    return [
      { dx: 0, dy: -6, scale: 0.72 },
      { dx: -11, dy: 5, scale: 0.72 },
      { dx: 11, dy: 5, scale: 0.72 },
    ];
  }
  if (visibleCount === 4) {
    return [
      { dx: -10, dy: -6, scale: 0.64 },
      { dx: 10, dy: -6, scale: 0.64 },
      { dx: -10, dy: 6, scale: 0.64 },
      { dx: 10, dy: 6, scale: 0.64 },
    ];
  }
  return [
    { dx: 0, dy: -8, scale: 0.58 },
    { dx: -13, dy: -1, scale: 0.58 },
    { dx: 13, dy: -1, scale: 0.58 },
    { dx: -9, dy: 8, scale: 0.58 },
    { dx: 9, dy: 8, scale: 0.58 },
  ];
}

function drawAnimatedTrooperFigure(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  side: 'allied' | 'enemy',
  role: SquadUnit['role'],
  armorColor: string,
  visorColor: string,
  isOfficer: boolean,
  coverLevel: CoverLevel,
  time: number,
  phaseOffset: number,
  anim?: XcomSoldierAnimState
): void {
  const reduced = Boolean(anim?.reducedMotion);
  const isMoving = Boolean(anim?.isMoving) && !reduced;
  const recoil = anim?.recoilTimer ?? 0;
  const hitFlash = anim?.hitFlashTimer ?? 0;
  const aimDir = side === 'allied' ? 1 : -1;

  const breathY = reduced ? 0 : Math.sin(time * 3.6 + phaseOffset) * 1.1;
  const strideWave = isMoving ? Math.sin(time * 22 + phaseOffset) : 0;
  const runBounce = isMoving ? Math.abs(Math.cos(time * 22 + phaseOffset)) * 2.6 : 0;
  const crouchY = !isMoving && coverLevel !== 'none' ? 2.4 : 0;
  const hitKickX = hitFlash > 0 && !reduced ? -aimDir * Math.sin((hitFlash / 0.3) * Math.PI) * 3.2 : 0;
  const recoilKickX = recoil > 0 && !reduced ? -aimDir * Math.sin((recoil / 0.25) * Math.PI) * 2.4 : 0;

  ctx.save();
  ctx.translate(x + hitKickX + recoilKickX, y + crouchY - runBounce + breathY);
  ctx.scale(scale, scale);

  // Subtle ground contact shadow
  ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
  ctx.beginPath();
  ctx.ellipse(0, 12.5 - crouchY * 0.4, 8, 3.2, 0, 0, Math.PI * 2);
  ctx.fill();

  // Animated Striding Legs
  ctx.strokeStyle = hitFlash > 0.08 ? '#FFFFFF' : side === 'allied' ? '#94A3B8' : '#64748B';
  ctx.lineWidth = 2.4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  const legSpread = isMoving ? strideWave * 4.5 : coverLevel !== 'none' ? 3.2 : 2.2;
  ctx.moveTo(-2.5, 5);
  ctx.lineTo(-2.5 - legSpread, 11.5);
  ctx.moveTo(2.5, 5);
  ctx.lineTo(2.5 + legSpread, 11.5);
  ctx.stroke();

  // Armor Torso
  const bodyFill =
    hitFlash > 0.1
      ? '#FFFFFF'
      : hitFlash > 0
        ? '#FCA5A5'
        : side === 'allied'
          ? armorColor
          : '#334155';
  ctx.fillStyle = bodyFill;
  ctx.strokeStyle = side === 'allied' ? '#38BDF8' : '#EF4444';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.roundRect(-6.5, -4, 13, 10.5, 3.5);
  ctx.fill();
  ctx.stroke();

  // Officer / Boss Pauldron Banner Accent
  if (isOfficer || role === 'commander' || role === 'boss') {
    ctx.fillStyle = role === 'boss' ? '#F59E0B' : side === 'allied' ? '#E0A43E' : '#F87171';
    ctx.fillRect(-7, -4.5, 5, 3.2);
  }

  // Helmet + Glowing Visor
  ctx.fillStyle = bodyFill;
  ctx.beginPath();
  ctx.arc(0, -9.2, 5.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = hitFlash > 0.1 ? '#FDE047' : visorColor;
  ctx.fillRect(aimDir > 0 ? -1.5 : -4.8, -11, 6.2, 2.4);

  // Aimed Blaster Rifle + Firing Muzzle Flash
  const sway = reduced || isMoving ? 0 : Math.sin(time * 2.4 + phaseOffset) * 0.08;
  const weaponAngle =
    anim?.aimAngle !== undefined
      ? anim.aimAngle
      : (side === 'allied' ? 0 : Math.PI) + sway;

  ctx.save();
  ctx.translate(0, 0.5);
  ctx.rotate(weaponAngle);
  ctx.strokeStyle = '#E2E8F0';
  ctx.lineWidth = role === 'heavy' ? 2.6 : 2.0;
  ctx.beginPath();
  ctx.moveTo(2, 0);
  ctx.lineTo(role === 'heavy' ? 14.5 : 12.5, 0);
  ctx.stroke();

  if (recoil > 0.06) {
    const flashCol = anim?.boltColor ?? (side === 'allied' ? '#38BDF8' : '#F87171');
    const flashR = 4.5 + (recoil / 0.28) * 5;
    ctx.fillStyle = flashCol;
    ctx.globalAlpha = Math.min(1, recoil * 4);
    ctx.beginPath();
    ctx.arc(14, 0, flashR, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(14, 0, flashR * 0.45, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  ctx.restore();
}

export function drawXcomSquadSoldier(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  unit: SquadUnit,
  isSelected: boolean,
  armorColor: string,
  visorColor: string,
  coverLevel: CoverLevel,
  time: number,
  anim?: XcomSoldierAnimState
): void {
  if (!unit.alive) return;
  ctx.save();
  const reduced = Boolean(anim?.reducedMotion);

  // Selection ring or Overwatch aura
  if (isSelected) {
    const pulse = reduced ? 0 : Math.sin(time * 7) * 2.2;
    ctx.strokeStyle = '#38BDF8';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.ellipse(cx, cy + 12, 20 + pulse, 10, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  if (unit.overwatching) {
    // Sweeping Overwatch reaction cone
    ctx.save();
    const sweep = reduced ? 0 : Math.sin(time * 3.5) * 0.14;
    ctx.fillStyle =
      unit.side === 'allied' ? 'rgba(56, 189, 248, 0.16)' : 'rgba(239, 68, 68, 0.16)';
    ctx.strokeStyle =
      unit.side === 'allied' ? 'rgba(125, 211, 252, 0.45)' : 'rgba(252, 165, 165, 0.45)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    const dir = (unit.side === 'allied' ? 0 : Math.PI) + sweep;
    ctx.arc(cx, cy, 58, dir - 0.48, dir + 0.48);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // Multi-Soldier Platoon Cluster Formation (dynamically drops sprites as unit takes damage!)
  const maxCluster = Math.max(1, Math.min(5, unit.clusterSize ?? 1));
  const hpRatio = Math.max(0, unit.hp / Math.max(1, unit.maxHp));
  const visibleCount = Math.max(1, Math.ceil(hpRatio * maxCluster));
  const slots = getClusterOffsets(visibleCount);

  slots.forEach((slot, idx) => {
    drawAnimatedTrooperFigure(
      ctx,
      cx + slot.dx,
      cy + slot.dy,
      slot.scale,
      unit.side,
      unit.role,
      armorColor,
      visorColor,
      idx === 0,
      coverLevel,
      time,
      idx * 1.45 + unit.x * 0.7 + unit.y * 1.1,
      anim
    );
  });

  // HP Bar above unit
  const barW = maxCluster >= 3 ? 36 : 30;
  const barY = maxCluster >= 3 ? cy - 27 : cy - 24;
  ctx.fillStyle = '#0B111A';
  ctx.fillRect(cx - barW / 2, barY, barW, 5);
  ctx.fillStyle = unit.side === 'allied' ? '#4EBA87' : '#EF4444';
  ctx.fillRect(cx - barW / 2, barY, barW * hpRatio, 5);

  // Cluster Platoon Size Badge (e.g. ×4)
  if (maxCluster > 1) {
    ctx.font = 'bold 7.5px monospace';
    ctx.textAlign = 'right';
    ctx.fillStyle = unit.side === 'allied' ? '#E0A43E' : '#FCA5A5';
    ctx.fillText(`×${visibleCount}`, cx - barW / 2 - 2, barY + 5);
  }

  // AP Pips (for allied units)
  if (unit.side === 'allied') {
    for (let i = 0; i < unit.maxAp; i++) {
      ctx.fillStyle = i < unit.ap ? '#38BDF8' : '#1E293B';
      ctx.fillRect(cx - 7 + i * 8, barY - 6, 6, 3.5);
    }
  }

  // Cover Shield Badge next to unit
  if (coverLevel !== 'none') {
    ctx.fillStyle = coverLevel === 'full' ? '#38BDF8' : '#E0A43E';
    ctx.font = 'bold 9px monospace';
    ctx.textAlign = 'left';
    ctx.fillText(coverLevel === 'full' ? '◼' : '◩', cx + barW / 2 + 2, barY + 5);
  }

  if (unit.overwatching) {
    ctx.fillStyle = '#7DD3FC';
    ctx.font = 'bold 8px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('OW', cx, cy + 20);
  } else if (unit.suppressed) {
    ctx.fillStyle = '#FCA5A5';
    ctx.font = 'bold 8px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('PIN', cx, cy + 20);
  }

  ctx.restore();
}

// ============================================================================
// OUTLAWS FATHIER RUNNER & HOLO-DEJARIK SPRITES
// ============================================================================

export function drawFathierRunnerSprite(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  silkColor: string,
  time: number,
  galloping: boolean
): void {
  ctx.save();
  ctx.translate(x, y);
  const stride = galloping ? Math.sin(time * 18) * 6 : 0;
  const bob = galloping ? Math.abs(Math.cos(time * 18)) * 2.5 : 0;
  ctx.translate(0, -bob);

  // Long galloping legs
  ctx.strokeStyle = '#D6C7B2';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(-8, 4);
  ctx.lineTo(-12 - stride, 13);
  ctx.moveTo(8, 4);
  ctx.lineTo(12 + stride, 13);
  ctx.stroke();

  // Sleek Fathier body
  ctx.fillStyle = '#B8A68E';
  ctx.beginPath();
  ctx.ellipse(0, 1, 14, 6, 0, 0, Math.PI * 2);
  ctx.fill();

  // Racing Silk Saddle
  ctx.fillStyle = silkColor;
  ctx.fillRect(-5, -4, 10, 7);

  // Iconic long Fathier ears & head
  ctx.fillStyle = '#D6C7B2';
  ctx.beginPath();
  ctx.ellipse(14, -5, 5.5, 3.5, -0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#E2D5C3';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(12, -7);
  ctx.lineTo(6, -14);
  ctx.moveTo(14, -7);
  ctx.lineTo(10, -14);
  ctx.stroke();

  ctx.restore();
}

export function drawHoloDejarikCreature(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  kind: 'savrip' | 'strider' | 'ngok' | 'houjix',
  color: string,
  time: number
): void {
  ctx.save();
  ctx.translate(x, y + Math.sin(time * 3.5) * 2.5);
  ctx.strokeStyle = color;
  ctx.fillStyle = `${color}33`;
  ctx.lineWidth = 1.8;
  ctx.shadowColor = color;
  ctx.shadowBlur = 10;

  if (kind === 'savrip') {
    // Hulking Mantellian Savrip
    ctx.beginPath();
    ctx.moveTo(-14, 14);
    ctx.lineTo(-10, -12);
    ctx.lineTo(0, -18);
    ctx.lineTo(10, -12);
    ctx.lineTo(14, 14);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (kind === 'strider') {
    // Kintan Strider with battle club
    ctx.beginPath();
    ctx.arc(0, -12, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-10, 14);
    ctx.lineTo(0, -6);
    ctx.lineTo(10, 14);
    ctx.moveTo(4, -2);
    ctx.lineTo(16, -12);
    ctx.stroke();
  } else {
    // Quadruped Ng'ok / Houjix
    ctx.beginPath();
    ctx.ellipse(0, 2, 13, 8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(10, -5, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

