import type { PointerEvent } from 'react';
import { laneAt } from '../../engine/arcade';
import { getBackdropImage, paintAtmosphereMotes } from './canvasArt';

export function steering(count: number, change: (lane: number) => void) {
  const steer = (e: PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    change(laneAt(e.clientX - rect.left, rect.width, count));
  };
  return {
    style: { touchAction: 'none' },
    onPointerDown(e: PointerEvent<HTMLCanvasElement>) {
      e.currentTarget.setPointerCapture(e.pointerId);
      steer(e);
    },
    onPointerMove(e: PointerEvent<HTMLCanvasElement>) {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) steer(e);
    },
  };
}

export function paintVector(ctx: CanvasRenderingContext2D, x: number, safe: boolean, height: number) {
  ctx.save();
  ctx.translate(x, 0);
  const g = ctx.createLinearGradient(0, 0, 0, height);
  if (safe) {
    g.addColorStop(0, 'rgba(78, 224, 168, 0.04)');
    g.addColorStop(0.6, 'rgba(78, 224, 168, 0.16)');
    g.addColorStop(1, 'rgba(78, 224, 168, 0.05)');
  } else {
    g.addColorStop(0, 'rgba(248, 113, 113, 0.05)');
    g.addColorStop(0.55, 'rgba(248, 113, 113, 0.22)');
    g.addColorStop(1, 'rgba(248, 113, 113, 0.06)');
  }
  ctx.fillStyle = g;
  ctx.fillRect(-48, 0, 96, height);

  ctx.lineWidth = 2.5;
  ctx.lineCap = 'round';
  ctx.strokeStyle = safe ? '#72e8b6' : '#ff9385';
  ctx.beginPath();
  for (const y of [16, 28]) {
    if (safe) {
      ctx.moveTo(-13, y + 6);
      ctx.lineTo(0, y - 2);
      ctx.lineTo(13, y + 6);
    } else {
      ctx.moveTo(-12, y);
      ctx.lineTo(12, y);
    }
  }
  ctx.stroke();
  ctx.restore();
}

// Seamless painted desert sandstone canyon race track (crops sky horizon so there is zero horizontal seam).
export function canyon(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  distance: number,
  boost: boolean
) {
  ctx.save();
  const img = getBackdropImage('canyon');
  if (img) {
    // Crop strictly from the lower canyon corridor (avoiding top sky horizon)
    const srcX = img.naturalWidth * 0.06;
    const srcY = img.naturalHeight * 0.30;
    const srcW = img.naturalWidth * 0.88;
    const srcH = img.naturalHeight * 0.70;
    const zoom = boost ? 1.09 : 1.03;
    const swayX = Math.sin(distance * 0.008) * 10;
    const drawW = w * zoom;
    const drawH = h * zoom;
    ctx.drawImage(
      img,
      srcX,
      srcY,
      srcW,
      srcH,
      (w - drawW) * 0.5 + swayX,
      (h - drawH) * 0.5,
      drawW,
      drawH
    );
  } else {
    const g = ctx.createLinearGradient(0, 0, w, 0);
    g.addColorStop(0, '#3a1b10');
    g.addColorStop(0.5, '#b66e3c');
    g.addColorStop(1, '#3a1b10');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  }

  // Soft sunlit race corridor wash for crisp lane & obstacle contrast
  const trackG = ctx.createLinearGradient(0, 0, w, 0);
  trackG.addColorStop(0, 'rgba(22, 10, 6, 0.72)');
  trackG.addColorStop(0.14, 'rgba(26, 12, 8, 0.28)');
  trackG.addColorStop(0.5, 'rgba(255, 224, 178, 0.05)');
  trackG.addColorStop(0.86, 'rgba(26, 12, 8, 0.28)');
  trackG.addColorStop(1, 'rgba(22, 10, 6, 0.72)');
  ctx.fillStyle = trackG;
  ctx.fillRect(0, 0, w, h);

  // Seamless looping sunlit track lane stripes & sandstone side marker posts
  const laneW = (w - 40) / 3;
  const scrollMod = ((distance * (boost ? 2.4 : 1.6)) % 48 + 48) % 48;
  ctx.strokeStyle = 'rgba(254, 240, 198, 0.28)';
  ctx.lineWidth = 2;
  ctx.setLineDash([18, 30]);
  ctx.lineDashOffset = -scrollMod;
  for (let i = 1; i <= 2; i++) {
    const lx = 20 + laneW * i;
    ctx.beginPath();
    ctx.moveTo(lx, 0);
    ctx.lineTo(lx, h);
    ctx.stroke();
  }
  ctx.setLineDash([]);

  // Rushing side beacon markers conveying intense forward speed
  const markerStep = 56;
  const mOff = ((distance * (boost ? 2.9 : 1.9)) % markerStep + markerStep) % markerStep;
  for (let y = -markerStep + mOff; y < h + markerStep; y += markerStep) {
    ctx.fillStyle = 'rgba(251, 191, 36, 0.65)';
    ctx.fillRect(10, y, 4, 16);
    ctx.fillRect(w - 14, y, 4, 16);
    ctx.fillStyle = 'rgba(15, 8, 6, 0.45)';
    ctx.fillRect(14, y + 4, 10, 8);
    ctx.fillRect(w - 24, y + 4, 10, 8);
  }

  // Warm atmospheric dust streaks & floating sand motes
  const streakCount = boost ? 46 : 22;
  for (let i = 0; i < streakCount; i++) {
    const x = ((i * 157 + 23) % (w - 40)) + 20;
    const y = ((i * 73 + distance * (boost ? 3.5 : 1.9)) % (h + 44)) - 22;
    ctx.fillStyle = boost ? 'rgba(255, 245, 200, 0.5)' : 'rgba(255, 210, 150, 0.24)';
    ctx.fillRect(x, y, boost ? 2.2 : 1.3, boost ? 36 : 14);
  }

  paintAtmosphereMotes(ctx, w, h, distance * 0.01, 14, '#fde68a', 26);
  ctx.restore();
}
