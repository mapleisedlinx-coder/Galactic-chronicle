import React, { useEffect, useRef } from 'react';
import {
  paintAtmosphereMotes,
  paintBackdrop,
  paintCornerBevels,
  paintVignette,
  subscribeBackdropReady,
  type BackdropKey,
} from './canvasArt';

export const BackdropCanvas: React.FC<{
  backdrop: BackdropKey;
  dim?: number;
  tint?: string;
  moteColor?: string;
  moteCount?: number;
  cornerColor?: string;
  animated?: boolean;
  className?: string;
}> = ({
  backdrop,
  dim = 0.46,
  tint,
  moteColor = 'rgba(255,220,160,0.45)',
  moteCount = 14,
  cornerColor = 'rgba(226,161,56,0.4)',
  animated = true,
  className = '',
}) => {
  const ref = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    const reduced =
      !animated ||
      (typeof window !== 'undefined' &&
        window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
    let raf = 0;
    let lastDraw = 0;
    const start = performance.now();

    const paintFrame = (now: number) => {
      const t = reduced ? 0 : (now - start) / 1000;
      const w = c.width;
      const h = c.height;
      paintBackdrop(ctx, w, h, backdrop, {
        dim,
        tint,
        driftX: reduced ? 0 : Math.sin(t * 0.18) * 5,
        zoom: 1.04,
      });
      if (moteCount > 0) {
        paintAtmosphereMotes(ctx, w, h, t, moteCount, moteColor, -8);
      }
      paintVignette(ctx, w, h, 0.45);
      paintCornerBevels(ctx, w, h, cornerColor);
    };

    const draw = (now: number) => {
      if (reduced) {
        paintFrame(now);
        return;
      }
      // Ambient background drift runs smoothly at ~18fps to save CPU/battery.
      if (now - lastDraw >= 55) {
        lastDraw = now;
        paintFrame(now);
      }
      raf = window.requestAnimationFrame(draw);
    };

    paintFrame(start);
    const unsub = subscribeBackdropReady(() => paintFrame(performance.now()));
    if (!reduced) {
      raf = window.requestAnimationFrame(draw);
    }
    return () => {
      unsub();
      if (raf) window.cancelAnimationFrame(raf);
    };
  }, [backdrop, dim, tint, moteColor, moteCount, cornerColor, animated]);

  return (
    <canvas
      ref={ref}
      width={640}
      height={360}
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 w-full h-full object-cover ${className}`}
    />
  );
};
