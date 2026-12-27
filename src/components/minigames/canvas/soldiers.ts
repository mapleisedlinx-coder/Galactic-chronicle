import type { CoverLevel, SquadUnit } from '../../../engine/xcomSquadEngine';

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
