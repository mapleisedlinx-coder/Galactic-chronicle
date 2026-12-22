import type { PointerEvent } from 'react';
import { laneAt } from '../../engine/arcade';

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
  ctx.fillStyle = safe ? '#72e8b617' : '#ff7a711e';
  ctx.fillRect(-44, 0, 88, height);
  ctx.lineWidth = 3;
  ctx.strokeStyle = safe ? '#72e8b6' : '#ff9385';
  ctx.beginPath();
  for (const y of [18, 28]) {
    ctx.moveTo(-13, y + 6);
    ctx.lineTo(0, safe ? y - 1 : y + 6);
    ctx.lineTo(13, y + 6);
  }
  ctx.stroke();
  ctx.restore();
}

// The three cliff layers scroll at different speeds. Each repeating seam has
// matching endpoints so the rock faces never pop as they leave the viewport.
export function canyon(ctx: CanvasRenderingContext2D, w: number, h: number, distance: number, boost: boolean) {
  ctx.save();
  const sand = ctx.createLinearGradient(0, 0, w, 0);
  sand.addColorStop(0, '#1a1420');
  sand.addColorStop(0.22, '#653527');
  sand.addColorStop(0.55, '#8c4c31');
  sand.addColorStop(0.86, '#593025');
  sand.addColorStop(1, '#1e1520');
  ctx.fillStyle = sand;
  ctx.fillRect(0, 0, w, h);
  for (let i = 0; i < 70; ++i) {
    const x = (i * 157) % w;
    const y = (i * 61 + distance * (1 + i % 3 / 6)) % (h + 36);
    ctx.fillStyle = boost ? '#ffe7a95c' : '#ffbe7736';
    ctx.fillRect(x, y - 36, 1.6, boost ? 32 : 5 + i % 10);
  }
  for (const side of [0, 1]) {
    ctx.save();
    if (side) { ctx.translate(w, 0); ctx.scale(-1, 1); }
    for (const [i, color] of ['#c27342','#653026','#2b1920'].entries()) {
      const offset = (distance * (0.72 + i * 0.21) + 43 * side + 27 * i) % 116;
      const edge = 40 - i * 13;
      ctx.fillStyle = color;
      for (let y = offset - 116; y < h; y += 116) {
        ctx.beginPath();
        ctx.moveTo(0, y - 1);
        ctx.lineTo(edge, y - 1);
        ctx.lineTo(edge + 9, y + 16);
        ctx.lineTo(edge - 6, y + 56);
        ctx.lineTo(edge + 14, y + 84);
        ctx.lineTo(edge, y + 116);
        ctx.lineTo(0, y + 116);
        ctx.fill();
      }
    }
    ctx.restore();
  }
  ctx.restore();
}
