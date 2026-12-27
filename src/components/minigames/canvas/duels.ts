import { drawGlowBolt, drawSpaceBackdrop, type StarParticle } from '../shared';
import { paintAtmosphereMotes, paintBackdrop, paintCornerBevels, paintVignette } from '../canvasArt';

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
