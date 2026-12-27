import React from 'react';
import { useEffect, useRef, useState } from 'react';
import { getEraCombatLore, type ResolvedEraCombatLore } from '../../../engine/eraLoreProfile';
import { playDatapadTone } from '../../../engine/sound';
import {
  paintBackdrop,
  paintCornerBevels,
  paintShadedStarfighter,
  paintShockwave,
  paintVignette,
} from '../canvasArt';
import { paintVector, steering } from '../flightDeck';
import { RunMeter } from '../RunMeter';
import { createStarfield, prefersReducedMotion } from '../shared';
import { advanceFixedStep, createFixedStepAccumulator, createSingleFireGuard } from '../../../engine/minigames/runtime';

// ============================================================================
// 11. BLOCKADE RUN — 4-Lane Orbital Run (Painted Raster + Metallic Starfighter)
// ============================================================================
export const SmugglerRunGame: React.FC<{
  onFinish: (won: boolean, score: number) => void;
  lore?: ResolvedEraCombatLore;
}> = ({ onFinish, lore }) => {
  const eraLore = lore ?? getEraCombatLore();
  const TOTAL_GATES = 9;
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [shipLane, setShipLane] = useState(1);
  const shipLaneRef = useRef(1);
  const [gate, setGate] = useState(1);
  const [shields, setShields] = useState(3);
  const [bonusCells, setBonusCells] = useState(0);
  const shieldsRef = useRef(3);
  const gateRef = useRef(1);
  const bonusRef = useRef(0);
  const doneRef = useRef(false);
  const guardRef = useRef(createSingleFireGuard());
  const pausedRef = useRef(false);
  const [paused, setPaused] = useState(false);

  const togglePause = () => {
    if (doneRef.current) return;
    pausedRef.current = !pausedRef.current;
    setPaused(pausedRef.current);
  };

  const setLane = (l: number) => {
    if (doneRef.current || pausedRef.current) return;
    const clamped = Math.max(0, Math.min(3, l));
    if (shipLaneRef.current === clamped) return;
    shipLaneRef.current = clamped;
    setShipLane(clamped);
    playDatapadTone('nav');
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (doneRef.current) return;
      if (e.key.toLowerCase() === 'p') { togglePause(); return; }
      if (pausedRef.current) return;
      if (e.key === 'ArrowLeft' || e.key.toLowerCase() === 'a') setLane(shipLaneRef.current - 1);
      else if (e.key === 'ArrowRight' || e.key.toLowerCase() === 'd') setLane(shipLaneRef.current + 1);
      else if (e.key >= '1' && e.key <= '4') setLane(Number(e.key) - 1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const stars = createStarfield(canvas.width, canvas.height, 64);
    let safeLaneA = Math.floor(Math.random() * 4);
    let safeLaneB = (safeLaneA + 2) % 4;
    let bonusLane = safeLaneA;
    let tractorLane = (safeLaneA + 1) % 4;
    let obstacleY = -28;
    let shipX = (canvas.width / 4) * 1 + canvas.width / 8;
    let pulseR = 0;
    let pulseA = 0;
    let pulseX = shipX;
    let pulseCol = '#4eba87';
    let shake = 0;
    let time = 0;
    let stepAcc = createFixedStepAccumulator();
    let rafId = 0;
    let lastTime = performance.now();
    const reduced = prefersReducedMotion();

    const rollNextWave = () => {
      safeLaneA = Math.floor(Math.random() * 4);
      safeLaneB = (safeLaneA + 1 + Math.floor(Math.random() * 2)) % 4;
      bonusLane = Math.random() < 0.7 ? safeLaneA : safeLaneB;
      tractorLane = [0, 1, 2, 3].find((l) => l !== safeLaneA && l !== safeLaneB) ?? 0;
    };

    const loop = (now: number) => {
      const rawDt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      const dt = pausedRef.current ? 0 : rawDt;
      if (!pausedRef.current) {
        stepAcc = advanceFixedStep(stepAcc, rawDt, (fixedDt) => {
          time += fixedDt;
          obstacleY += (152 + gateRef.current * 18) * fixedDt;
        });
      }
      const W = canvas.width;
      const H = canvas.height;

      ctx.save();
      if (shake > 0 && !reduced) {
        ctx.translate((Math.random() - 0.5) * shake * 10, (Math.random() - 0.5) * shake * 10);
        shake = Math.max(0, shake - dt * 3.5);
      }

      paintBackdrop(ctx, W, H, 'orbital', {
        scrollY: reduced ? 0 : time * (52 + gateRef.current * 8),
        dim: 0.34,
        zoom: 1.08,
      });

      // Moving foreground warp stars
      ctx.save();
      for (const s of stars) {
        if (!reduced) s.y += s.speed * 3.4 * dt;
        if (s.y > H) {
          s.y = -4;
          s.x = Math.random() * W;
        }
        ctx.globalAlpha = s.alpha * 0.7;
        ctx.fillStyle = s.hue;
        ctx.fillRect(s.x, s.y, s.r, reduced ? s.r : s.r + 3);
      }
      ctx.restore();

      // Tractor gravity column warning
      const tg = ctx.createLinearGradient(0, 0, 0, H);
      tg.addColorStop(0, 'rgba(192, 132, 252, 0.24)');
      tg.addColorStop(0.6, 'rgba(168, 85, 247, 0.08)');
      tg.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = tg;
      ctx.fillRect((W / 4) * tractorLane, 0, W / 4, H);

      // Lane guide lines
      ctx.strokeStyle = 'rgba(148, 210, 255, 0.16)';
      ctx.lineWidth = 1;
      for (let i = 1; i <= 3; i++) {
        ctx.beginPath();
        ctx.moveTo((W / 4) * i, 0);
        ctx.lineTo((W / 4) * i, H);
        ctx.stroke();
      }

      paintVector(
        ctx,
        (W * (shipLaneRef.current + 0.5)) / 4,
        shipLaneRef.current === safeLaneA || shipLaneRef.current === safeLaneB,
        H
      );

      // Obstacle vertical progression handled by fixed-timestep accumulator above.

      for (let l = 0; l < 4; l++) {
        const cx = (W / 4) * l + W / 8;
        const isSafe = l === safeLaneA || l === safeLaneB;
        if (isSafe) {
          const isBonus = l === bonusLane;
          const base = isBonus ? '#f59e0b' : '#34d399';
          const bg = ctx.createLinearGradient(cx - 42, obstacleY - 16, cx + 42, obstacleY + 16);
          bg.addColorStop(0, isBonus ? 'rgba(245, 158, 11, 0.4)' : 'rgba(52, 211, 153, 0.28)');
          bg.addColorStop(1, isBonus ? 'rgba(180, 83, 9, 0.2)' : 'rgba(16, 185, 129, 0.14)');
          ctx.fillStyle = bg;
          ctx.strokeStyle = base;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.roundRect(cx - 40, obstacleY - 15, 80, 30, 8);
          ctx.fill();
          ctx.stroke();

          if (isBonus) {
            // Faceted glowing coaxium vial
            const cg = ctx.createRadialGradient(cx - 24, obstacleY - 2, 1, cx - 24, obstacleY, 8);
            cg.addColorStop(0, '#fef9c3');
            cg.addColorStop(1, '#d97706');
            ctx.fillStyle = cg;
            ctx.beginPath();
            ctx.arc(cx - 24, obstacleY, 6, 0, Math.PI * 2);
            ctx.fill();
          }

          ctx.fillStyle = isBonus ? '#fef3c7' : '#d1fae5';
          ctx.font = '700 10px "DM Sans", sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(isBonus ? 'COAXIUM' : 'CLEAR', isBonus ? cx + 6 : cx, obstacleY + 3.5);
        } else {
          const isTractor = l === tractorLane;
          const mineG = ctx.createRadialGradient(cx - 5, obstacleY - 5, 2, cx, obstacleY, 24);
          mineG.addColorStop(0, isTractor ? '#e9d5ff' : '#fca5a5');
          mineG.addColorStop(0.35, isTractor ? '#7e22ce' : '#b91c1c');
          mineG.addColorStop(1, '#0f0a12');
          ctx.save();
          ctx.translate(cx, obstacleY);
          ctx.rotate(time * (isTractor ? -2.2 : 1.7));
          ctx.fillStyle = mineG;
          ctx.strokeStyle = isTractor ? '#d8b4fe' : '#f87171';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          for (let k = 0; k < 10; k++) {
            const a = (Math.PI * 2 * k) / 10;
            const r = k % 2 === 0 ? 21 : 14;
            if (k === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
            else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
          }
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.restore();

          ctx.fillStyle = '#fff';
          ctx.font = '700 8px "IBM Plex Mono", monospace';
          ctx.textAlign = 'center';
          ctx.fillText(isTractor ? 'PULL' : 'MINE', cx, obstacleY + 3);
        }
      }

      const targetX = (W / 4) * shipLaneRef.current + W / 8;
      const dx = targetX - shipX;
      shipX += dx * (reduced ? 1 : 1 - Math.exp(-16 * dt));
      const shipY = H - 38;
      const bankTilt = reduced ? 0 : Math.max(-0.28, Math.min(0.28, dx * 0.005));

      paintShadedStarfighter(ctx, shipX, shipY, 0.98, bankTilt, false, '#38bdf8');

      if (pulseA > 0) {
        paintShockwave(ctx, pulseX, shipY, pulseR, pulseA, pulseCol);
        pulseR += dt * 210;
        pulseA = Math.max(0, pulseA - dt * 2.2);
      }

      if (obstacleY >= shipY - 12 && obstacleY <= shipY + 18 && !doneRef.current) {
        const isSafe = shipLaneRef.current === safeLaneA || shipLaneRef.current === safeLaneB;
        pulseX = shipX;
        pulseR = 12;
        if (isSafe) {
          pulseA = 0.7;
          pulseCol = shipLaneRef.current === bonusLane ? '#fbbf24' : '#34d399';
          if (shipLaneRef.current === bonusLane) {
            bonusRef.current += 1;
            setBonusCells(bonusRef.current);
            playDatapadTone('credits');
          } else {
            playDatapadTone('confirm');
          }
          if (gateRef.current >= TOTAL_GATES) {
            if (guardRef.current.tryFire()) {
              doneRef.current = true;
              playDatapadTone('victory');
              onFinish(true, Math.min(100, 68 + shieldsRef.current * 10 + bonusRef.current * 4));
            }
            ctx.restore();
            return;
          }
          gateRef.current += 1;
          setGate(gateRef.current);
        } else {
          pulseA = 0.9;
          pulseCol = '#f87171';
          shake = 1;
          playDatapadTone('hit');
          shieldsRef.current -= 1;
          setShields(shieldsRef.current);
          if (shieldsRef.current <= 0) {
            if (guardRef.current.tryFire()) {
              doneRef.current = true;
              onFinish(false, (gateRef.current - 1) * 10);
            }
            ctx.restore();
            return;
          }
        }
        obstacleY = -28;
        rollNextWave();
      } else if (obstacleY > H + 30) {
        obstacleY = -28;
        rollNextWave();
      }

      paintVignette(ctx, W, H, 0.48);
      paintCornerBevels(ctx, W, H, 'rgba(56, 189, 248, 0.45)');
      ctx.restore();
      rafId = window.requestAnimationFrame(loop);
    };

    rafId = window.requestAnimationFrame(loop);
    return () => window.cancelAnimationFrame(rafId);
  }, [onFinish]);

  return (
    <div className="space-y-3" data-testid="smuggler-run-game">
      <RunMeter
        label="Cleared"
        value={gate - 1}
        max={TOTAL_GATES}
        phaseLabel={paused ? 'PAUSED' : undefined}
        cue={paused ? 'Press Resume or [P]' : shields === 1 ? 'Last shield · play safe' : 'Gold gates give extra points'}
        alert={shields === 1}
      />
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-xs font-mono-tabular text-slate-300">
        <span className="text-sky-300 font-semibold truncate">{eraLore.allied.starfighter}</span>
        <span>
          Gate {gate}/{TOTAL_GATES} · Coaxium +{bonusCells}
        </span>
        <span className="text-emerald-300 font-semibold">Shields {shields}/3</span>
        <button
          type="button"
          data-testid="smuggler-pause"
          aria-pressed={paused}
          onClick={togglePause}
          className="gc-pause-btn"
        >
          {paused ? 'Resume [P]' : 'Pause [P]'}
        </button>
      </div>

      <canvas
        {...steering(4, setLane)}
        aria-label="Run lanes · slide to steer"
        ref={canvasRef}
        width={560}
        height={290}
        className="w-full rounded-xl border border-slate-700/80 bg-[#070B12] block shadow-lg shadow-black/40"
      />

      <div className="grid grid-cols-4 gap-2">
        {['1 · Left', '2 · Mid L', '3 · Mid R', '4 · Right'].map((label, idx) => (
          <button
            key={label}
            type="button"
            aria-pressed={shipLane === idx}
            onClick={() => setLane(idx)}
            className={`min-h-[46px] rounded-xl border text-xs font-bold whitespace-nowrap transition-transform active:scale-95 ${
              shipLane === idx
                ? 'border-amber-400 bg-amber-950/70 text-amber-200'
                : 'border-slate-700 bg-slate-900/90 text-slate-300 hover:border-sky-400'
            }`}
          >
            {label}
          </button>
        ))}
      </div>
    </div>
  );
};
