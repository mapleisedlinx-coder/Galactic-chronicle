import React, { useEffect, useRef } from 'react';
import { wings, type Wing } from '../../engine/arcade';
import { paintWingCrest } from './canvasArt';

export const WingCrest: React.FC<{ wing: Wing; size?: number; className?: string }> = ({
  wing,
  size = 58,
  className = '',
}) => {
  const ref = useRef<HTMLCanvasElement | null>(null);
  const accent = wings[wing][1];

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(size * dpr);
    canvas.height = Math.round(size * dpr);
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    paintWingCrest(ctx, size, wing, accent);
  }, [wing, size, accent]);

  return (
    <canvas
      ref={ref}
      width={size}
      height={size}
      aria-hidden="true"
      className={className}
      style={{ width: size, height: size, flexShrink: 0 }}
    />
  );
};
