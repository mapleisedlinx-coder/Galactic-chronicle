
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
