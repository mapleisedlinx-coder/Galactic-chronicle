import { drawTrooperSprite } from '../shared';
import type { CoverLevel } from '../../../engine/xcomSquadEngine';
import type { EawBuildStructure } from '../../../engine/empireAtWarEngine';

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
