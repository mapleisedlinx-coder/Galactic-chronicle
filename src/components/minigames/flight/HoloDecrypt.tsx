import React from 'react';
import type { MinigameScenario } from '../../../engine/minigameScenarios';
import { useEffect, useRef, useState } from 'react';
import { getEraCombatLore, type ResolvedEraCombatLore } from '../../../engine/eraLoreProfile';
import {
  createHoloDecryptRings,
  isHoloDecryptSolved,
  rotateHoloDecryptRing,
  scoreHoloDecrypt,
} from '../../../engine/minigameLogic';
import { playDatapadTone } from '../../../engine/sound';
import { paintBackdrop, paintCornerBevels, paintVignette } from '../canvasArt';
import { RunMeter } from '../RunMeter';

// ============================================================================
// 15. HOLO RINGS — Canvas Brass & Sanctum Astrolabe Lock (zero SVG)
// ============================================================================
export const HoloDecryptGame: React.FC<{
  onFinish: (won: boolean, score: number) => void;
  lore?: ResolvedEraCombatLore;
  scenario?: MinigameScenario;
}> = ({ onFinish, lore, scenario }) => {
  const record = scenario?.kind === 'record_decrypt';
  const eraLore = lore ?? getEraCombatLore();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [rings, setRings] = useState<[number, number, number]>(() => createHoloDecryptRings());
  const [selectedRing, setSelectedRing] = useState<0 | 1 | 2>(2);
  const [moves, setMoves] = useState(0);
  const [timeLeft, setTimeLeft] = useState(24);
  const movesRef = useRef(0);
  const timeRef = useRef(24);
  const doneRef = useRef(false);

  useEffect(() => {
    const id = window.setInterval(() => {
      timeRef.current -= 1;
      setTimeLeft(timeRef.current);
      if (timeRef.current <= 0) {
        window.clearInterval(id);
        if (!doneRef.current) {
          doneRef.current = true;
          onFinish(false, 25);
        }
      }
    }, 1000);
    return () => window.clearInterval(id);
  }, [onFinish]);

  useEffect(() => {
    const c = canvasRef.current;
    const ctx = c?.getContext('2d');
    if (!c || !ctx) return;
    const W = c.width;
    const H = c.height;
    const cx = W / 2;
    const cy = H / 2;
    paintBackdrop(ctx, W, H, record ? 'durasteel' : 'sanctum', { dim: 0.42 });

    // Top alignment keystone marker (12 o'clock)
    ctx.fillStyle = '#34d399';
    ctx.beginPath();
    ctx.moveTo(cx, 18);
    ctx.lineTo(cx - 10, 4);
    ctx.lineTo(cx + 10, 4);
    ctx.closePath();
    ctx.fill();

    const radii = [84, 58, 33];
    for (let i = 0; i < 3; i++) {
      const r = radii[i];
      const aligned = rings[i] === 0;
      const isSel = selectedRing === i;
      const col = aligned ? '#34d399' : isSel ? '#fbbf24' : '#38bdf8';

      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate((rings[i] * Math.PI) / 180);

      // Machined bronze/steel ring body
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.85)';
      ctx.lineWidth = 14;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.stroke();

      // Lit etched arc segments
      ctx.strokeStyle = col;
      ctx.lineWidth = 6;
      if (aligned || isSel) {
        ctx.shadowColor = col;
        ctx.shadowBlur = 12;
      }
      for (let s = 0; s < 8; s++) {
        ctx.beginPath();
        ctx.arc(0, 0, r, (s * Math.PI) / 4 + 0.08, (s * Math.PI) / 4 + 0.62);
        ctx.stroke();
      }

      // 12 o'clock alignment jewel node
      ctx.fillStyle = aligned ? '#6ee7b7' : '#fde047';
      ctx.beginPath();
      ctx.arc(0, -r, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1.6;
      ctx.stroke();
      ctx.restore();
    }

    // Center lock medallion
    const cg = ctx.createRadialGradient(cx - 3, cy - 3, 2, cx, cy, 16);
    cg.addColorStop(0, rings.every((v) => v === 0) ? '#a7f3d0' : '#fde68a');
    cg.addColorStop(1, '#1e293b');
    ctx.fillStyle = cg;
    ctx.beginPath();
    ctx.arc(cx, cy, 14, 0, Math.PI * 2);
    ctx.fill();
    paintVignette(ctx, W, H, 0.42);
    paintCornerBevels(ctx, W, H, 'rgba(251, 191, 36, 0.45)');
  }, [rings, selectedRing, record]);

  const rotateRing = (idx: 0 | 1 | 2, dir: 1 | -1) => {
    if (doneRef.current) return;
    playDatapadTone('nav');
    setSelectedRing(idx);
    movesRef.current += 1;
    setMoves(movesRef.current);
    setRings((prev) => {
      const next = rotateHoloDecryptRing(prev, idx, dir);
      if (isHoloDecryptSolved(next) && !doneRef.current) {
        doneRef.current = true;
        playDatapadTone('victory');
        window.setTimeout(() => onFinish(true, scoreHoloDecrypt(movesRef.current, timeRef.current)), 350);
      }
      return next;
    });
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (doneRef.current) return;
      if (e.key === '1' || e.key === '2' || e.key === '3') {
        setSelectedRing((Number(e.key) - 1) as 0 | 1 | 2);
        playDatapadTone('tap');
      } else if (e.key === 'ArrowLeft' || e.key.toLowerCase() === 'a') {
        rotateRing(selectedRing, -1);
      } else if (e.key === 'ArrowRight' || e.key.toLowerCase() === 'd') {
        rotateRing(selectedRing, 1);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  return (
    <div className="space-y-3" data-testid="holo-decrypt-game">
      <RunMeter
        label="Seconds"
        value={timeLeft}
        max={24}
        cue={timeLeft <= 6 ? 'Last few turns' : record ? 'Validation ring also shifts index ring' : 'Inner ring moves two rings'}
        alert={timeLeft <= 6}
      />
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono-tabular text-slate-300">
        <span className="text-sky-300 font-semibold">{record ? scenario.label : eraLore.codeAgency} · Align to 0°</span>
        <span className="text-amber-200">
          Moves {moves} · {timeLeft}s
        </span>
      </div>
      {record && <p className="text-xs text-slate-300">Authenticate {scenario.subject} by aligning the source, index and validation seals to the authorized reference mark. Start with validation; it also shifts the index.</p>}
      <canvas
        ref={canvasRef}
        width={420}
        height={220}
        aria-label={record ? `${scenario.subject} verification rings` : "Concentric astrolabe lock rings"}
        className="w-full rounded-xl border border-slate-700/80 block shadow-lg shadow-black/40"
      />
      <div className="grid grid-cols-3 gap-2">
        {(record ? ['Source', 'Index', 'Validation'] : ['Outer', 'Middle', 'Inner']).map((lbl, idx) => (
          <div
            key={lbl}
            className={`rounded-xl border p-2 space-y-1.5 ${
              selectedRing === idx ? 'border-amber-400/70 bg-amber-950/35' : 'border-slate-700 bg-slate-900/80'
            }`}
          >
            <div
              className={`text-center font-mono-tabular text-xs ${
                rings[idx] === 0 ? 'text-emerald-300 font-bold' : 'text-slate-300'
              }`}
            >
              [{idx + 1}] {lbl}: {rings[idx]}°
            </div>
            <div className="grid grid-cols-2 gap-1">
              <button
                type="button"
                onClick={() => rotateRing(idx as 0 | 1 | 2, -1)}
                aria-label={record ? `Turn ${lbl} verification ring counterclockwise` : undefined}
                className="min-h-[44px] rounded-lg border border-slate-600 bg-slate-800 text-xs font-bold text-white hover:border-amber-400"
              >
                -45°
              </button>
              <button
                type="button"
                onClick={() => rotateRing(idx as 0 | 1 | 2, 1)}
                aria-label={record ? `Turn ${lbl} verification ring clockwise` : undefined}
                className="min-h-[44px] rounded-lg border border-slate-600 bg-slate-800 text-xs font-bold text-white hover:border-amber-400"
              >
                +45°
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
