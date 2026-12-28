import React from 'react';
import type { MinigameScenario } from '../../../engine/minigameScenarios';
import { useEffect, useRef, useState } from 'react';
import { getEraCombatLore, type ResolvedEraCombatLore } from '../../../engine/eraLoreProfile';
import { playDatapadTone } from '../../../engine/sound';
import {
  paintAtmosphereMotes,
  paintBackdrop,
  paintCornerBevels,
  paintShockwave,
  paintVignette,
} from '../canvasArt';
import { RunMeter } from '../RunMeter';

// ============================================================================
// 13. HYPERDRIVE — Canvas Painted Motivator Core & Live Harmonic Gauge (zero SVG)
// ============================================================================
const HYPER_BANDS: Array<{ min: number; max: number; speed: number }> = [
  { min: 32, max: 68, speed: 92 },
  { min: 36, max: 64, speed: 116 },
  { min: 39, max: 61, speed: 136 },
  { min: 41, max: 59, speed: 154 },
];

export const HyperdriveCalibGame: React.FC<{
  onFinish: (won: boolean, score: number) => void;
  lore?: ResolvedEraCombatLore;
  scenario?: MinigameScenario;
}> = ({ onFinish, lore, scenario }) => {
  const equipment = scenario?.kind === 'equipment_calibration';
  const eraLore = lore ?? getEraCombatLore();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [stage, setStage] = useState(0);
  const [pos, setPos] = useState(15);
  const [hits, setHits] = useState(0);
  const [criticalHits, setCriticalHits] = useState(0);
  const posRef = useRef(15);
  const dirRef = useRef(1);
  const stageRef = useRef(0);
  const hitsRef = useRef(0);
  const critRef = useRef(0);
  const doneRef = useRef(false);
  const flashRef = useRef({ a: 0, col: '#34d399' });

  useEffect(() => {
    let last = performance.now();
    let raf = 0;
    let time = 0;
    const loop = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
      last = now;
      time += dt;
      const band = HYPER_BANDS[stageRef.current] ?? HYPER_BANDS[3];
      if (!doneRef.current) {
        let next = posRef.current + dirRef.current * band.speed * dt;
        if (next >= 96) {
          next = 96;
          dirRef.current = -1;
        } else if (next <= 4) {
          next = 4;
          dirRef.current = 1;
        }
        posRef.current = next;
        setPos(next);
      }

      const c = canvasRef.current;
      const ctx = c?.getContext('2d');
      if (c && ctx) {
        const W = c.width;
        const H = c.height;
        const cx = W / 2;
        const cy = H * 0.44;
        const p = posRef.current;
        const inZone = p >= band.min && p <= band.max;
        const inCrit = Math.abs(p - 50) <= 5;
        const coreColor = inCrit ? '#fbbf24' : inZone ? '#34d399' : '#38bdf8';

        paintBackdrop(ctx, W, H, 'durasteel', { dim: 0.48 });

        // A neutral test-bench readout replaces the ship-core illustration for equipment duties.
        if (equipment) {
          ctx.save();
          ctx.fillStyle = '#08151b';
          ctx.strokeStyle = coreColor;
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.roundRect(cx - 130, cy - 57, 260, 105, 12);
          ctx.fill();
          ctx.stroke();
          ctx.font = '600 12px monospace';
          ctx.textAlign = 'center';
          ctx.fillStyle = '#b9d2d9';
          ctx.fillText('TEST BENCH · READING ' + (stageRef.current + 1) + '/4', cx, cy - 34);
          ctx.fillStyle = coreColor;
          ctx.font = '700 32px monospace';
          ctx.fillText(Math.round(p) + '%', cx, cy + 3);
          ctx.font = '600 11px monospace';
          ctx.fillText(inCrit ? 'PRECISION WINDOW' : inZone ? 'WITHIN TOLERANCE' : 'OUTSIDE TOLERANCE', cx, cy + 29);
          ctx.restore();
        } else {
          // Soft glowing plasma reactor chamber
          const rg = ctx.createRadialGradient(cx, cy, 8, cx, cy, 118);
          rg.addColorStop(0, inCrit ? 'rgba(251,191,36,0.52)' : inZone ? 'rgba(52,211,153,0.42)' : 'rgba(56,189,248,0.28)');
          rg.addColorStop(0.6, 'rgba(10,18,30,0.18)');
          rg.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = rg;
          ctx.fillRect(0, 0, W, H);

          // Outer machined turbine bezel
          ctx.save();
          ctx.translate(cx, cy);
          ctx.strokeStyle = '#334155';
          ctx.lineWidth = 10;
          ctx.beginPath();
          ctx.arc(0, 0, 56, 0, Math.PI * 2);
          ctx.stroke();

          // Counter-rotating brass & cobalt accelerator rings
          ctx.save();
          ctx.rotate(p * 0.0628);
          ctx.strokeStyle = coreColor;
          ctx.lineWidth = 5;
          for (let i = 0; i < 6; i++) {
            ctx.beginPath();
            ctx.arc(0, 0, 44, (i * Math.PI) / 3, (i * Math.PI) / 3 + 0.65);
            ctx.stroke();
          }
          ctx.restore();

          ctx.save();
          ctx.rotate(-time * 1.9);
          ctx.strokeStyle = 'rgba(226,232,240,0.55)';
          ctx.lineWidth = 2;
          for (let i = 0; i < 12; i++) {
            const a = (i * Math.PI) / 6;
            ctx.beginPath();
            ctx.moveTo(Math.cos(a) * 28, Math.sin(a) * 28);
            ctx.lineTo(Math.cos(a) * 35, Math.sin(a) * 35);
            ctx.stroke();
          }
          ctx.restore();

          // Inner incandescent core
          const ig = ctx.createRadialGradient(-4, -5, 2, 0, 0, 24);
          ig.addColorStop(0, '#ffffff');
          ig.addColorStop(0.55, coreColor);
          ig.addColorStop(1, '#0f172a');
          ctx.fillStyle = ig;
          ctx.beginPath();
          ctx.arc(0, 0, 24, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#08111c';
          ctx.font = '700 13px "IBM Plex Mono", monospace';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(`${Math.round(p)}%`, 0, 1);
          ctx.restore();

        }

        // Horizontal harmonic timing bar rendered smoothly on canvas
        const bx = 28;
        const bw = W - 56;
        const by = H - 52;
        const bh = 32;
        ctx.fillStyle = 'rgba(8, 15, 26, 0.9)';
        ctx.strokeStyle = '#475569';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(bx, by, bw, bh, 8);
        ctx.fill();
        ctx.stroke();

        // Green tolerance zone
        const zx = bx + (band.min / 100) * bw;
        const zw = ((band.max - band.min) / 100) * bw;
        ctx.fillStyle = 'rgba(52, 211, 153, 0.34)';
        ctx.fillRect(zx, by + 2, zw, bh - 4);
        ctx.fillStyle = '#34d399';
        ctx.fillRect(zx, by, 2, bh);
        ctx.fillRect(zx + zw - 2, by, 2, bh);

        // Gold critical center band (45–55%)
        const gx = bx + 0.45 * bw;
        const gw = 0.1 * bw;
        ctx.fillStyle = 'rgba(251, 191, 36, 0.48)';
        ctx.fillRect(gx, by + 2, gw, bh - 4);

        // Sweeping needle marker
        const nx = bx + (p / 100) * bw;
        ctx.save();
        ctx.shadowColor = coreColor;
        ctx.shadowBlur = 14;
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.roundRect(nx - 5, by - 4, 10, bh + 8, 4);
        ctx.fill();
        ctx.restore();

        if (flashRef.current.a > 0) {
          paintShockwave(ctx, cx, cy, 24 + (1 - flashRef.current.a) * 90, flashRef.current.a, flashRef.current.col);
          flashRef.current.a = Math.max(0, flashRef.current.a - dt * 2.2);
        }

        paintAtmosphereMotes(ctx, W, H, time, 14, coreColor, -12);
        paintVignette(ctx, W, H, 0.42);
        paintCornerBevels(ctx, W, H, 'rgba(56, 189, 248, 0.45)');
      }
      raf = window.requestAnimationFrame(loop);
    };
    raf = window.requestAnimationFrame(loop);
    return () => window.cancelAnimationFrame(raf);
  }, [equipment]);

  const lockDial = () => {
    if (doneRef.current) return;
    const band = HYPER_BANDS[stageRef.current] ?? HYPER_BANDS[3];
    const inZone = posRef.current >= band.min && posRef.current <= band.max;
    const isCrit = Math.abs(posRef.current - 50) <= 5;
    if (inZone && isCrit) {
      critRef.current += 1;
      setCriticalHits(critRef.current);
    }
    flashRef.current = { a: 0.9, col: isCrit ? '#fbbf24' : inZone ? '#34d399' : '#f87171' };
    const nextHits = hitsRef.current + (inZone ? 1 : 0);
    hitsRef.current = nextHits;
    setHits(nextHits);
    playDatapadTone(isCrit ? 'promote' : inZone ? 'hyperspace' : 'hazard');

    if (stageRef.current + 1 >= HYPER_BANDS.length) {
      doneRef.current = true;
      const won = nextHits >= 3;
      const finalScore = won
        ? Math.min(100, 64 + nextHits * 8 + critRef.current * 5)
        : nextHits * 24;
      playDatapadTone(won ? 'victory' : 'alert');
      window.setTimeout(() => onFinish(won, finalScore), 350);
    } else {
      stageRef.current += 1;
      setStage(stageRef.current);
    }
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        if (!e.repeat) lockDial();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const activeBand = HYPER_BANDS[stage] ?? HYPER_BANDS[3];
  const inSweet = pos >= activeBand.min && pos <= activeBand.max;

  return (
    <div className="space-y-3" data-testid="hyperdrive-calib-game">
      <RunMeter
        label={equipment ? 'Valid readings' : 'Locks'}
        value={hits}
        max={3}
        cue={hits === 3 ? 'Aim for gold' : 'Need ' + (3 - hits) + ' in ' + (4 - stage) + ' tries'}
        alert={stage > hits}
      />
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono-tabular text-slate-300">
        <span className="text-sky-300 font-semibold">{equipment ? scenario.label : eraLore.allied.capitalShip}</span>
        <span>
          Stage {stage + 1}/4 · {equipment ? 'Valid' : 'Locked'} {hits}/4 · {equipment ? 'Precision' : 'Gold'} {criticalHits}
        </span>
      </div>
      {equipment && <p className="text-xs text-slate-300">Calibrate {scenario.subject} on the test bench. Record three valid readings in four checks; gold readings earn precision credit.</p>}
      <canvas
        ref={canvasRef}
        width={560}
        height={230}
        onClick={lockDial}
        aria-label={equipment ? `${scenario.subject} calibration gauge` : "Hyperdrive motivator harmonic gauge"}
        className="w-full rounded-xl border border-slate-700/80 block cursor-pointer shadow-lg shadow-black/40"
      />
      <button
        type="button"
        onClick={lockDial}
        className={`w-full min-h-[50px] rounded-xl text-sm font-bold text-slate-950 transition-transform active:scale-[0.98] ${
          inSweet ? 'bg-emerald-400 hover:bg-emerald-300' : 'bg-amber-400 hover:bg-amber-300'
        }`}
      >
        {equipment ? 'RECORD CALIBRATION READING' : 'LOCK COUPLING HARMONIC'} ({stage + 1}/4) [Space]
      </button>
    </div>
  );
};
