import type { CapitalShipArchetype } from '../../../engine/eraLoreProfile';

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
