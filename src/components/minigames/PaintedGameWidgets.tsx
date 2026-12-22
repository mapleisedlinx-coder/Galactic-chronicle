import React, { useEffect, useRef } from 'react';
import {
  paintAtmosphereMotes,
  paintBackdrop,
  paintCornerBevels,
  paintShockwave,
  paintVignette,
} from './canvasArt';

export const ForgeAnvilCanvas: React.FC<{
  heat: number;
  bandMin: number;
  bandMax: number;
  sparkPulse: boolean;
  progress: number;
}> = ({ heat, bandMin, bandMax, sparkPulse, progress }) => {
  const ref = useRef<HTMLCanvasElement | null>(null);
  const stateRef = useRef({ heat, bandMin, bandMax, sparkPulse, progress });
  stateRef.current = { heat, bandMin, bandMax, sparkPulse, progress };

  useEffect(() => {
    const c = ref.current;
    const ctx = c?.getContext('2d');
    if (!c || !ctx) return;
    let raf = 0;
    let time = 0;
    let sparkA = 0;
    let last = performance.now();
    const sparks = Array.from({ length: 22 }, (_, i) => ({
      x: 0,
      y: 0,
      vx: Math.cos((i * Math.PI * 2) / 22) * (90 + (i % 5) * 35),
      vy: -80 - (i % 4) * 45,
    }));

    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      time += dt;
      const st = stateRef.current;
      const W = c.width;
      const H = c.height;
      const inZone = st.heat >= st.bandMin && st.heat <= st.bandMax;
      const over = st.heat > st.bandMax;

      if (st.sparkPulse && sparkA < 0.3) {
        sparkA = 1;
        sparks.forEach((s, i) => {
          s.x = W / 2;
          s.y = H * 0.44;
          const a = (i / sparks.length) * Math.PI - Math.PI;
          const spd = 85 + ((i * 37) % 140);
          s.vx = Math.cos(a) * spd;
          s.vy = Math.sin(a) * spd - 30;
        });
      }

      paintBackdrop(ctx, W, H, 'forge', { dim: 0.32, zoom: 1.06 });

      // Furnace radiant glow reflecting off heat level
      const glow = ctx.createRadialGradient(W / 2, H * 0.54, 12, W / 2, H * 0.54, 180);
      glow.addColorStop(
        0,
        over ? 'rgba(239,68,68,0.52)' : inZone ? 'rgba(251,191,36,0.54)' : 'rgba(217,119,6,0.28)'
      );
      glow.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, W, H);

      // Sculpted dark iron horned anvil
      const anvilG = ctx.createLinearGradient(0, H * 0.55, 0, H * 0.92);
      anvilG.addColorStop(0, '#64748b');
      anvilG.addColorStop(0.22, '#334155');
      anvilG.addColorStop(1, '#0b0f17');
      ctx.fillStyle = anvilG;
      ctx.beginPath();
      ctx.moveTo(W * 0.14, H * 0.62);
      ctx.lineTo(W * 0.28, H * 0.56);
      ctx.lineTo(W * 0.72, H * 0.56);
      ctx.lineTo(W * 0.86, H * 0.62);
      ctx.lineTo(W * 0.76, H * 0.78);
      ctx.lineTo(W * 0.66, H * 0.78);
      ctx.lineTo(W * 0.7, H * 0.95);
      ctx.lineTo(W * 0.3, H * 0.95);
      ctx.lineTo(W * 0.34, H * 0.78);
      ctx.lineTo(W * 0.24, H * 0.78);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(203, 213, 225, 0.38)';
      ctx.lineWidth = 1.6;
      ctx.stroke();

      // Molten beskar billet flattening as forging progresses
      const barW = 190 + st.progress * 0.75;
      const barH = 38 - st.progress * 0.1;
      const bx = (W - barW) / 2;
      const by = H * 0.56 - barH;
      const ig = ctx.createLinearGradient(bx, by, bx + barW, by + barH);
      if (over) {
        ig.addColorStop(0, '#991b1b');
        ig.addColorStop(0.5, '#fecaca');
        ig.addColorStop(1, '#b91c1c');
      } else if (inZone) {
        ig.addColorStop(0, '#b45309');
        ig.addColorStop(0.5, '#fef08a');
        ig.addColorStop(1, '#d97706');
      } else {
        ig.addColorStop(0, '#44403c');
        ig.addColorStop(0.5, '#a85524');
        ig.addColorStop(1, '#292524');
      }
      ctx.save();
      ctx.shadowColor = over ? '#ef4444' : inZone ? '#facc15' : '#9a3412';
      ctx.shadowBlur = inZone || over ? 20 : 8;
      ctx.fillStyle = ig;
      ctx.beginPath();
      ctx.roundRect(bx, by, barW, barH, 8);
      ctx.fill();
      ctx.strokeStyle = inZone ? '#fef9c3' : over ? '#fca5a5' : '#78350f';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.restore();

      // Damascus ripple lines across billet
      ctx.strokeStyle = 'rgba(255, 251, 235, 0.45)';
      ctx.lineWidth = 1.3;
      for (const frac of [0.34, 0.66]) {
        ctx.beginPath();
        for (let x = bx + 14; x < bx + barW - 14; x += 6) {
          const y = by + barH * frac + Math.sin(x * 0.08 + time * 1.4) * 2.5;
          if (x === bx + 14) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
      }

      if (sparkA > 0.01) {
        paintShockwave(ctx, W / 2, H * 0.46, 18 + (1 - sparkA) * 95, sparkA, '#fde047');
        ctx.save();
        ctx.globalAlpha = sparkA;
        ctx.fillStyle = '#fef08a';
        for (const s of sparks) {
          s.x += s.vx * dt;
          s.y += s.vy * dt;
          s.vy += 260 * dt;
          ctx.beginPath();
          ctx.arc(s.x, s.y, 2.4, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
        sparkA = Math.max(0, sparkA - dt * 1.9);
      }

      paintAtmosphereMotes(ctx, W, H, time, 20, '#fdba74', -22);
      paintVignette(ctx, W, H, 0.42);
      paintCornerBevels(ctx, W, H, 'rgba(251, 146, 60, 0.5)');
      raf = window.requestAnimationFrame(loop);
    };

    raf = window.requestAnimationFrame(loop);
    return () => window.cancelAnimationFrame(raf);
  }, []);

  return (
    <canvas
      ref={ref}
      width={520}
      height={165}
      aria-label="Molten beskar ingot on forge anvil"
      className="w-full rounded-xl border border-amber-900/70 block shadow-lg shadow-black/40"
    />
  );
};

export interface TraumaNodeView {
  id: number;
  label: string;
  tool: 'bacta' | 'suture' | 'defib';
  x: number;
  y: number;
  stable: boolean;
  critical: boolean;
}

export const TraumaScannerCanvas: React.FC<{
  nodes: TraumaNodeView[];
  activeTool: 'bacta' | 'suture' | 'defib';
  onTreat: (id: number) => void;
}> = ({ nodes, activeTool, onTreat }) => {
  const ref = useRef<HTMLCanvasElement | null>(null);
  const stateRef = useRef({ nodes, activeTool });
  stateRef.current = { nodes, activeTool };

  useEffect(() => {
    const c = ref.current;
    const ctx = c?.getContext('2d');
    if (!c || !ctx) return;
    let raf = 0;
    let time = 0;
    let last = performance.now();

    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      time += dt;
      const { nodes: list, activeTool: tool } = stateRef.current;
      const W = c.width;
      const H = c.height;

      paintBackdrop(ctx, W, H, 'durasteel', { dim: 0.62, tint: 'rgba(6, 36, 34, 0.42)' });

      // Translucent bio-scan grid lines
      ctx.strokeStyle = 'rgba(52, 211, 153, 0.14)';
      ctx.lineWidth = 1;
      for (let gx = 40; gx < W; gx += 40) {
        ctx.beginPath();
        ctx.moveTo(gx, 0);
        ctx.lineTo(gx, H);
        ctx.stroke();
      }
      const sweepX = ((time * 95) % (W + 60)) - 30;
      const sg = ctx.createLinearGradient(sweepX - 24, 0, sweepX + 24, 0);
      sg.addColorStop(0, 'rgba(52,211,153,0)');
      sg.addColorStop(0.5, 'rgba(52,211,153,0.18)');
      sg.addColorStop(1, 'rgba(52,211,153,0)');
      ctx.fillStyle = sg;
      ctx.fillRect(sweepX - 24, 0, 48, H);

      // Stylized anatomical silhouette outline painted softly with radial fields
      ctx.save();
      ctx.fillStyle = 'rgba(45, 212, 191, 0.11)';
      ctx.strokeStyle = 'rgba(94, 234, 212, 0.34)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(W * 0.14, H * 0.5, 26, 20, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.roundRect(W * 0.21, H * 0.24, W * 0.62, H * 0.52, 34);
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      const badge = (t: TraumaNodeView['tool']) => (t === 'bacta' ? 'GEL' : t === 'suture' ? 'SUT' : 'DEF');
      for (const n of list) {
        const px = (n.x / 380) * W;
        const py = (n.y / 124) * H;
        const match = !n.stable && n.tool === tool;
        const base = n.stable ? '#34d399' : n.critical ? '#f87171' : '#fbbf24';
        const r = n.critical ? 27 : 23;

        if (match || n.critical) {
          ctx.save();
          ctx.strokeStyle = match ? '#7dd3fc' : '#fca5a5';
          ctx.globalAlpha = 0.5 + 0.4 * Math.sin(time * 6 + n.id);
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.arc(px, py, r + 6 + Math.sin(time * 5) * 2, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }

        const ng = ctx.createRadialGradient(px - 4, py - 4, 2, px, py, r);
        ng.addColorStop(0, n.stable ? '#a7f3d0' : n.critical ? '#fecaca' : '#fef08a');
        ng.addColorStop(0.55, base);
        ng.addColorStop(1, '#091418');
        ctx.fillStyle = ng;
        ctx.beginPath();
        ctx.arc(px, py, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.6;
        ctx.stroke();

        ctx.fillStyle = '#071216';
        ctx.font = '700 11px "IBM Plex Mono", monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(n.stable ? 'OK' : `${n.id + 1}:${badge(n.tool)}`, px, py - 3);
        ctx.font = '700 8.5px "DM Sans", sans-serif';
        ctx.fillText(n.stable ? 'DONE' : n.critical ? 'URGENT' : 'TREAT', px, py + 9);
      }

      paintVignette(ctx, W, H, 0.36);
      paintCornerBevels(ctx, W, H, 'rgba(52, 211, 153, 0.5)');
      raf = window.requestAnimationFrame(loop);
    };

    raf = window.requestAnimationFrame(loop);
    return () => window.cancelAnimationFrame(raf);
  }, []);

  const handleClick = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const c = ref.current;
    if (!c) return;
    const rect = c.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 380;
    const y = ((e.clientY - rect.top) / rect.height) * 124;
    let best: TraumaNodeView | null = null;
    let bestDist = 36;
    for (const n of nodes) {
      if (n.stable) continue;
      const d = Math.hypot(x - n.x, y - n.y);
      if (d < bestDist) {
        bestDist = d;
        best = n;
      }
    }
    if (best) onTreat(best.id);
  };

  return (
    <canvas
      ref={ref}
      width={520}
      height={165}
      onPointerDown={handleClick}
      aria-label="Interactive patient trauma scanner"
      className="w-full rounded-xl border border-emerald-900/70 block cursor-pointer shadow-lg shadow-black/40"
    />
  );
};

export const ConduitTileCanvas: React.FC<{
  ports: [boolean, boolean, boolean, boolean];
  powered: boolean;
  booster?: boolean;
  isIntake?: boolean;
  isRelay?: boolean;
  relayLit?: boolean;
}> = ({ ports, powered, booster = false, isIntake = false, isRelay = false, relayLit = false }) => {
  const ref = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const c = ref.current;
    const ctx = c?.getContext('2d');
    if (!c || !ctx) return;
    const W = c.width;
    const H = c.height;
    const cx = W / 2;
    const cy = H / 2;
    const [n, e, s, w] = ports;

    // Brushed metallic tile background
    const bg = ctx.createLinearGradient(0, 0, W, H);
    if (powered) {
      bg.addColorStop(0, '#0f2b42');
      bg.addColorStop(1, '#091827');
    } else if (booster) {
      bg.addColorStop(0, '#2a1f0e');
      bg.addColorStop(1, '#120e09');
    } else {
      bg.addColorStop(0, '#212b38');
      bg.addColorStop(1, '#111722');
    }
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // Subtle rivets in corners
    ctx.fillStyle = 'rgba(203, 213, 225, 0.25)';
    for (const [rx, ry] of [[8, 8], [W - 8, 8], [8, H - 8], [W - 8, H - 8]]) {
      ctx.beginPath();
      ctx.arc(rx, ry, 2, 0, Math.PI * 2);
      ctx.fill();
    }

    const drawPipe = (tx: number, ty: number) => {
      // Dark outer casing shadow
      ctx.strokeStyle = '#090e16';
      ctx.lineWidth = 22;
      ctx.lineCap = 'butt';
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(tx, ty);
      ctx.stroke();

      // Brushed outer conduit flange
      ctx.strokeStyle = powered ? '#0284c7' : '#475569';
      ctx.lineWidth = 16;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(tx, ty);
      ctx.stroke();

      // Energized plasma core
      ctx.save();
      if (powered) {
        ctx.shadowColor = '#38bdf8';
        ctx.shadowBlur = 12;
      }
      ctx.strokeStyle = powered ? '#bae6fd' : '#64748b';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(tx, ty);
      ctx.stroke();
      ctx.restore();
    };

    if (n) drawPipe(cx, 0);
    if (e) drawPipe(W, cy);
    if (s) drawPipe(cx, H);
    if (w) drawPipe(0, cy);

    // Center junction manifold hub
    const hg = ctx.createRadialGradient(cx - 4, cy - 4, 2, cx, cy, booster ? 19 : 14);
    if (booster) {
      hg.addColorStop(0, '#fef08a');
      hg.addColorStop(0.55, powered ? '#f59e0b' : '#78350f');
      hg.addColorStop(1, '#1c1917');
    } else if (powered) {
      hg.addColorStop(0, '#e0f2fe');
      hg.addColorStop(0.55, '#0284c7');
      hg.addColorStop(1, '#082f49');
    } else {
      hg.addColorStop(0, '#64748b');
      hg.addColorStop(1, '#0f172a');
    }
    ctx.fillStyle = hg;
    ctx.beginPath();
    ctx.arc(cx, cy, booster ? 18 : 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = booster ? '#fde68a' : powered ? '#e0f2fe' : '#94a3b8';
    ctx.lineWidth = 2.4;
    ctx.stroke();

    if (booster) {
      ctx.fillStyle = '#0f172a';
      ctx.font = '800 13px "DM Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('2×', cx, cy + 0.5);
    }

    if (isIntake) {
      ctx.fillStyle = '#34d399';
      ctx.beginPath();
      ctx.moveTo(2, cy - 11);
      ctx.lineTo(15, cy);
      ctx.lineTo(2, cy + 11);
      ctx.closePath();
      ctx.fill();
    }
    if (isRelay) {
      ctx.fillStyle = relayLit ? '#34d399' : '#fbbf24';
      ctx.beginPath();
      ctx.moveTo(W - 15, cy - 11);
      ctx.lineTo(W - 2, cy);
      ctx.lineTo(W - 15, cy + 11);
      ctx.closePath();
      ctx.fill();
    }
  }, [ports, powered, booster, isIntake, isRelay, relayLit]);

  return (
    <canvas
      ref={ref}
      width={96}
      height={96}
      aria-hidden="true"
      className="w-full h-full rounded-lg block"
    />
  );
};

export const KyberCrystalCanvas: React.FC<{
  lit: boolean;
  index: number;
}> = ({ lit, index }) => {
  const ref = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const c = ref.current;
    const ctx = c?.getContext('2d');
    if (!c || !ctx) return;
    const W = c.width;
    const H = c.height;
    const cx = W / 2;
    const cy = H / 2;
    ctx.clearRect(0, 0, W, H);

    // Aura glow
    const glow = ctx.createRadialGradient(cx, cy, 4, cx, cy, 42);
    glow.addColorStop(0, lit ? 'rgba(125, 211, 252, 0.72)' : 'rgba(139, 92, 246, 0.25)');
    glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, W, H);

    // Faceted sculpted crystal geometry
    const drawFacet = (pts: Array<[number, number]>, color: string) => {
      ctx.fillStyle = color;
      ctx.beginPath();
      pts.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
      ctx.closePath();
      ctx.fill();
    };

    const top: [number, number] = [cx, 8];
    const bot: [number, number] = [cx, H - 8];
    const left: [number, number] = [14, cy];
    const right: [number, number] = [W - 14, cy];
    const inL: [number, number] = [cx - 12, cy];
    const inR: [number, number] = [cx + 12, cy];

    drawFacet([top, left, inL], lit ? '#bae6fd' : '#581c87');
    drawFacet([top, inR, right], lit ? '#0284c7' : '#3b0764');
    drawFacet([bot, inL, left], lit ? '#0369a1' : '#1e1b4b');
    drawFacet([bot, right, inR], lit ? '#0c4a6e' : '#0f172a');
    drawFacet([top, inL, bot, inR], lit ? '#e0f2fe' : '#6b21a8');

    ctx.strokeStyle = lit ? '#f0f9ff' : '#a78bfa';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(...top);
    ctx.lineTo(...right);
    ctx.lineTo(...bot);
    ctx.lineTo(...left);
    ctx.closePath();
    ctx.stroke();

    ctx.fillStyle = lit ? '#082f49' : '#e2e8f0';
    ctx.font = '700 18px "IBM Plex Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(index), cx, cy + 1);
  }, [lit, index]);

  return (
    <canvas
      ref={ref}
      width={92}
      height={92}
      aria-hidden="true"
      className="w-12 h-12 sm:w-14 sm:h-14 block"
    />
  );
};
