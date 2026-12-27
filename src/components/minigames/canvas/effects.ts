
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
