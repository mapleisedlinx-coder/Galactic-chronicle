import {
  drawGlowBolt,
  drawSpaceBackdrop,
  drawTrooperSprite,
  type StarParticle,
} from './shared';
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
  drawSpaceBackdrop(
    ctx,
    w,
    h,
    stars,
    time,
    darkTheme ? [240, 113, 113] : [56, 189, 248],
    darkTheme ? [251, 146, 60] : [192, 132, 252]
  );

  // Architectural Temple / Throne Room Pillars
  const pillarFill = darkTheme ? '#180E14' : '#0E1A2A';
  const pillarBorder = darkTheme ? '#3B1E28' : '#1E344D';
  for (const px of [38, w * 0.5 - 8, w - 54]) {
    ctx.fillStyle = pillarFill;
    ctx.strokeStyle = pillarBorder;
    ctx.lineWidth = 1.2;
    ctx.fillRect(px, 10, 16, h - 38);
    ctx.strokeRect(px, 10, 16, h - 38);
  }

  // Reflective Obsidian / Marble Duel Floor
  const floorY = h - 34;
  const floorGrad = ctx.createLinearGradient(0, floorY, 0, h);
  floorGrad.addColorStop(0, darkTheme ? '#1D1016' : '#0F1C2D');
  floorGrad.addColorStop(1, '#06090F');
  ctx.fillStyle = floorGrad;
  ctx.fillRect(0, floorY, w, 34);

  ctx.strokeStyle = darkTheme ? 'rgba(240, 113, 113, 0.35)' : 'rgba(56, 189, 248, 0.35)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(12, floorY);
  ctx.lineTo(w - 12, floorY);
  ctx.stroke();
}

export function drawTatooineDesertBackdrop(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  time: number
): void {
  const sky = ctx.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, '#160B1A');
  sky.addColorStop(0.55, '#3E1C22');
  sky.addColorStop(1, '#632D1B');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);

  // Twin Suns with warm atmospheric glow
  const sunA = ctx.createRadialGradient(w * 0.38, h * 0.34, 4, w * 0.38, h * 0.34, 34);
  sunA.addColorStop(0, '#FEF08A');
  sunA.addColorStop(0.45, 'rgba(245, 158, 11, 0.45)');
  sunA.addColorStop(1, 'rgba(245, 158, 11, 0)');
  ctx.fillStyle = sunA;
  ctx.beginPath();
  ctx.arc(w * 0.38, h * 0.34, 34, 0, Math.PI * 2);
  ctx.fill();

  const sunB = ctx.createRadialGradient(w * 0.56, h * 0.42, 3, w * 0.56, h * 0.42, 22);
  sunB.addColorStop(0, '#FCA5A5');
  sunB.addColorStop(0.5, 'rgba(239, 68, 68, 0.38)');
  sunB.addColorStop(1, 'rgba(239, 68, 68, 0)');
  ctx.fillStyle = sunB;
  ctx.beginPath();
  ctx.arc(w * 0.56, h * 0.42, 22, 0, Math.PI * 2);
  ctx.fill();

  // Drifting sand/dust motes
  ctx.fillStyle = 'rgba(253, 224, 71, 0.25)';
  for (let i = 0; i < 20; i++) {
    const dx = ((i * 53 + time * (26 + (i % 4) * 9)) % (w + 20)) - 10;
    const dy = h * 0.45 + ((i * 29) % (h * 0.45)) + Math.sin(time * 2 + i) * 3;
    ctx.fillRect(dx, dy, 3, 1.5);
  }

  // Distant Mesa & Sand Floor
  ctx.fillStyle = '#190C13';
  ctx.beginPath();
  ctx.moveTo(0, h * 0.78);
  ctx.lineTo(w * 0.14, h * 0.63);
  ctx.lineTo(w * 0.28, h * 0.71);
  ctx.lineTo(w * 0.48, h * 0.65);
  ctx.lineTo(w * 0.68, h * 0.70);
  ctx.lineTo(w * 0.85, h * 0.60);
  ctx.lineTo(w, h * 0.74);
  ctx.lineTo(w, h);
  ctx.lineTo(0, h);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = 'rgba(224, 164, 62, 0.32)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(0, h * 0.78);
  ctx.lineTo(w, h * 0.78);
  ctx.stroke();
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

export function drawXcomSquadSoldier(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  unit: SquadUnit,
  isSelected: boolean,
  armorColor: string,
  visorColor: string,
  coverLevel: CoverLevel,
  time: number
): void {
  if (!unit.alive) return;
  ctx.save();

  // Selection ring or Overwatch aura
  if (isSelected) {
    ctx.strokeStyle = '#38BDF8';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.ellipse(cx, cy + 12, 18 + Math.sin(time * 7) * 2, 9, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  if (unit.overwatching) {
    // Overwatch reaction cone
    ctx.save();
    ctx.fillStyle =
      unit.side === 'allied' ? 'rgba(56, 189, 248, 0.14)' : 'rgba(239, 68, 68, 0.14)';
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    const dir = unit.side === 'allied' ? 0 : Math.PI;
    ctx.arc(cx, cy, 56, dir - 0.5, dir + 0.5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // Stylized Star Wars Trooper silhouette
  ctx.fillStyle = unit.side === 'allied' ? armorColor : '#334155';
  ctx.strokeStyle = unit.side === 'allied' ? '#38BDF8' : '#EF4444';
  ctx.lineWidth = 1.5;

  // Shoulders & Torso
  ctx.beginPath();
  ctx.roundRect(cx - 8, cy - 4, 16, 14, 4);
  ctx.fill();
  ctx.stroke();

  // Helmet + Visor
  ctx.beginPath();
  ctx.arc(cx, cy - 10, 6.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = visorColor;
  ctx.fillRect(cx - 4, cy - 12, 8, 2.5);

  // Blaster rifle
  ctx.strokeStyle = '#CBD5E1';
  ctx.lineWidth = 2;
  ctx.beginPath();
  const aimDir = unit.side === 'allied' ? 1 : -1;
  ctx.moveTo(cx + aimDir * 4, cy + 1);
  ctx.lineTo(cx + aimDir * 15, cy - 1);
  ctx.stroke();

  // HP Bar above unit
  const barW = 30;
  const pct = Math.max(0, unit.hp / unit.maxHp);
  ctx.fillStyle = '#0B111A';
  ctx.fillRect(cx - barW / 2, cy - 24, barW, 5);
  ctx.fillStyle = unit.side === 'allied' ? '#4EBA87' : '#EF4444';
  ctx.fillRect(cx - barW / 2, cy - 24, barW * pct, 5);

  // AP Pips (for allied units)
  if (unit.side === 'allied') {
    for (let i = 0; i < unit.maxAp; i++) {
      ctx.fillStyle = i < unit.ap ? '#38BDF8' : '#1E293B';
      ctx.fillRect(cx - 7 + i * 8, cy - 30, 6, 3.5);
    }
  }

  // Cover Shield Badge next to unit
  if (coverLevel !== 'none') {
    ctx.fillStyle = coverLevel === 'full' ? '#38BDF8' : '#E0A43E';
    ctx.font = 'bold 9px monospace';
    ctx.textAlign = 'left';
    ctx.fillText(coverLevel === 'full' ? '◼' : '◩', cx + 12, cy - 12);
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

