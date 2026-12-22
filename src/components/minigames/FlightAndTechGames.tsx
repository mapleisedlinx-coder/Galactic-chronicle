import React, { useEffect, useRef, useState } from 'react';
import { getEraCombatLore, type ResolvedEraCombatLore } from '../../engine/eraLoreProfile';
import {
  createHoloDecryptRings,
  isHoloDecryptSolved,
  rotateHoloDecryptRing,
  scoreHoloDecrypt,
} from '../../engine/minigameLogic';
import { playDatapadTone } from '../../engine/sound';
import { BackdropCanvas } from './BackdropCanvas';
import {
  paintAtmosphereMotes,
  paintBackdrop,
  paintCornerBevels,
  paintShadedPodracer,
  paintShadedStarfighter,
  paintShockwave,
  paintVignette,
} from './canvasArt';
import { canyon, paintVector, steering } from './flightDeck';
import { RunMeter } from './RunMeter';
import { createStarfield, prefersReducedMotion } from './shared';
import {
  advanceFixedStep,
  createFixedStepAccumulator,
  createSingleFireGuard,
} from '../../engine/minigames/runtime';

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

// ============================================================================
// 12. CANYON CIRCUIT — Painted Desert Canyon Podrace
// ============================================================================
export const PodraceBoostGame: React.FC<{
  onFinish: (won: boolean, score: number) => void;
  lore?: ResolvedEraCombatLore;
}> = ({ onFinish, lore }) => {
  const eraLore = lore ?? getEraCombatLore();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [progress, setProgress] = useState(0);
  const [rivalProgress, setRivalProgress] = useState(0);
  const [heat, setHeat] = useState(20);
  const [shields, setShields] = useState(3);
  const boostingRef = useRef(false);
  const podLaneRef = useRef(1);
  const shieldsRef = useRef(3);
  const [lane, setLane] = useState(1);
  const doneRef = useRef(false);

  const changeLane = (next: number) => {
    if (doneRef.current) return;
    const clamped = Math.max(0, Math.min(2, next));
    if (podLaneRef.current === clamped) return;
    podLaneRef.current = clamped;
    setLane(clamped);
    playDatapadTone('nav');
  };

  useEffect(() => {
    const onDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft' || e.key.toLowerCase() === 'a') changeLane(podLaneRef.current - 1);
      else if (e.key === 'ArrowRight' || e.key.toLowerCase() === 'd') changeLane(podLaneRef.current + 1);
      else if (e.key === ' ') {
        e.preventDefault();
        if (!boostingRef.current) playDatapadTone('hyperspace');
        boostingRef.current = true;
      }
    };
    const onUp = (e: KeyboardEvent) => {
      if (e.key === ' ') boostingRef.current = false;
    };
    const release = () => { boostingRef.current = false; };
    window.addEventListener('keydown', onDown);
    window.addEventListener('keyup', onUp);
    window.addEventListener('blur', release);
    return () => {
      window.removeEventListener('keydown', onDown);
      window.removeEventListener('keyup', onUp);
      window.removeEventListener('blur', release);
    };
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let dist = 0;
    let rivalDist = 4;
    let curHeat = 20;
    let lastProg = 0;
    let lastRival = 0;
    let lastHeat = 20;
    let rockLane = Math.floor(Math.random() * 3);
    let gateLane = (rockLane + 1) % 3;
    let rockY = -20;
    let podX = canvas.width / 2;
    let scrollOffset = 0;
    let shake = 0;
    let pulseA = 0;
    let pulseR = 10;
    let pulseCol = '#38bdf8';
    let rafId = 0;
    let lastTime = performance.now();
    const reduced = prefersReducedMotion();

    const loop = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      const W = canvas.width;
      const H = canvas.height;
      const stalled = curHeat >= 96;
      const spd = stalled ? 95 : boostingRef.current ? 260 : 155;
      if (!reduced) scrollOffset += spd * dt;

      ctx.save();
      if (shake > 0 && !reduced) {
        ctx.translate((Math.random() - 0.5) * shake * 10, (Math.random() - 0.5) * shake * 10);
        shake = Math.max(0, shake - dt * 3.5);
      }

      canyon(ctx, W, H, scrollOffset, !reduced && boostingRef.current && !stalled);

      dist += (stalled ? 6.5 : boostingRef.current ? 20.5 : 12.2) * dt;
      rivalDist += 11.4 * dt;
      curHeat = boostingRef.current
        ? Math.min(100, curHeat + 30 * dt)
        : Math.max(10, curHeat - 25 * dt);

      const nextProg = Math.min(100, Math.round(dist));
      const nextRival = Math.min(100, Math.round(rivalDist));
      const nextHeat = Math.round(curHeat);
      if (nextProg !== lastProg) {
        lastProg = nextProg;
        setProgress(nextProg);
      }
      if (nextRival !== lastRival) {
        lastRival = nextRival;
        setRivalProgress(nextRival);
      }
      if (nextHeat !== lastHeat) {
        lastHeat = nextHeat;
        setHeat(nextHeat);
      }

      if (dist >= 100 && !doneRef.current) {
        doneRef.current = true;
        const beatRival = dist >= rivalDist;
        playDatapadTone('victory');
        onFinish(true, Math.min(100, 74 + shieldsRef.current * 7 + (beatRival ? 6 : 0)));
        ctx.restore();
        return;
      }

      rockY += spd * dt;
      const laneX = (idx: number) => 102 + idx * ((W - 204) / 2);
      const rockX = laneX(rockLane);
      const gateX = laneX(gateLane);

      paintVector(ctx, laneX(podLaneRef.current), podLaneRef.current !== rockLane, H);

      // Coolant boost gate rendered as twin steel pylons & plasma arc
      const gg = ctx.createLinearGradient(gateX - 38, rockY, gateX + 38, rockY);
      gg.addColorStop(0, 'rgba(56, 189, 248, 0.12)');
      gg.addColorStop(0.5, 'rgba(125, 211, 252, 0.42)');
      gg.addColorStop(1, 'rgba(56, 189, 248, 0.12)');
      ctx.fillStyle = gg;
      ctx.strokeStyle = '#7dd3fc';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(gateX - 38, rockY - 13, 76, 26, 7);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#0c4a6e';
      ctx.fillRect(gateX - 42, rockY - 16, 7, 32);
      ctx.fillRect(gateX + 35, rockY - 16, 7, 32);
      ctx.fillStyle = '#f0f9ff';
      ctx.font = '700 10px "DM Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('COOL + BOOST', gateX, rockY + 3.5);

      // Sculpted desert sandstone boulder with cast shadow & sunlit facet
      ctx.fillStyle = 'rgba(20, 8, 2, 0.48)';
      ctx.beginPath();
      ctx.ellipse(rockX + 6, rockY + 9, 22, 16, 0, 0, Math.PI * 2);
      ctx.fill();
      const rg = ctx.createRadialGradient(rockX - 7, rockY - 7, 2, rockX, rockY, 22);
      rg.addColorStop(0, '#d97745');
      rg.addColorStop(0.55, '#7c381f');
      rg.addColorStop(1, '#31130a');
      ctx.fillStyle = rg;
      ctx.beginPath();
      ctx.moveTo(rockX - 18, rockY - 8);
      ctx.lineTo(rockX - 6, rockY - 21);
      ctx.lineTo(rockX + 14, rockY - 15);
      ctx.lineTo(rockX + 22, rockY + 2);
      ctx.lineTo(rockX + 12, rockY + 19);
      ctx.lineTo(rockX - 14, rockY + 17);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#f59e0b';
      ctx.lineWidth = 1.4;
      ctx.stroke();

      // Rival track progress gauge along right wall
      ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
      ctx.beginPath();
      ctx.roundRect(W - 22, 18, 12, H - 36, 6);
      ctx.fill();
      const rivalY = H - 24 - (Math.min(100, rivalDist) / 100) * (H - 48);
      ctx.fillStyle = '#f87171';
      ctx.beginPath();
      ctx.arc(W - 16, rivalY, 6, 0, Math.PI * 2);
      ctx.fill();
      const youY = H - 24 - (Math.min(100, dist) / 100) * (H - 48);
      ctx.fillStyle = '#fbbf24';
      ctx.beginPath();
      ctx.arc(W - 16, youY, 5, 0, Math.PI * 2);
      ctx.fill();

      const targetX = laneX(podLaneRef.current);
      const dx = targetX - podX;
      podX += dx * (reduced ? 1 : 1 - Math.exp(-15 * dt));
      const podY = H - 38;
      paintShadedPodracer(
        ctx,
        podX,
        podY,
        0.96,
        reduced ? 0 : Math.max(-0.24, Math.min(0.24, dx * 0.004)),
        boostingRef.current && !stalled,
        'amber'
      );

      if (pulseA > 0) {
        paintShockwave(ctx, podX, podY, pulseR, pulseA, pulseCol);
        pulseR += dt * 190;
        pulseA = Math.max(0, pulseA - dt * 2.4);
      }

      if (Math.abs(rockY - (podY - 8)) < 18 && !doneRef.current) {
        if (podLaneRef.current === rockLane) {
          shieldsRef.current -= 1;
          setShields(shieldsRef.current);
          shake = 1;
          pulseR = 14;
          pulseA = 0.85;
          pulseCol = '#ef4444';
          playDatapadTone('hit');
          if (shieldsRef.current <= 0) {
            doneRef.current = true;
            onFinish(false, Math.round(dist * 0.75));
            ctx.restore();
            return;
          }
        } else if (podLaneRef.current === gateLane) {
          curHeat = Math.max(10, curHeat - 26);
          dist += 5.5;
          pulseR = 10;
          pulseA = 0.75;
          pulseCol = '#38bdf8';
          playDatapadTone('train');
        }
        rockY = -24;
        rockLane = Math.floor(Math.random() * 3);
        gateLane = (rockLane + 1 + Math.floor(Math.random() * 2)) % 3;
      }

      if (rockY > H + 25) {
        rockY = -22;
        rockLane = Math.floor(Math.random() * 3);
        gateLane = (rockLane + 1 + Math.floor(Math.random() * 2)) % 3;
      }

      paintVignette(ctx, W, H, 0.42);
      paintCornerBevels(ctx, W, H, 'rgba(251, 146, 60, 0.48)');
      ctx.restore();
      rafId = window.requestAnimationFrame(loop);
    };

    rafId = window.requestAnimationFrame(loop);
    return () => window.cancelAnimationFrame(rafId);
  }, [onFinish]);

  return (
    <div className="space-y-3" data-testid="podrace-boost-game">
      <RunMeter
        label="Race"
        value={progress}
        max={100}
        cue={
          heat >= 80
            ? 'Release boost to cool'
            : rivalProgress > progress
              ? 'Behind · take a boost gate'
              : 'Ahead by ' + (progress - rivalProgress) + '%'
        }
        alert={heat >= 80}
      />
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-xs font-mono-tabular text-slate-300">
        <span className="text-amber-200 font-semibold truncate">{eraLore.fathierTrack}</span>
        <span>
          Lap {progress >= 50 ? 2 : 1}/2 · {progress}% vs {rivalProgress}%
        </span>
        <span className={heat > 80 ? 'text-rose-300 font-bold' : 'text-sky-300'}>
          Heat {heat}% · Hull {shields}/3
        </span>
      </div>
      <canvas
        {...steering(3, changeLane)}
        aria-label="Race lanes · slide to steer"
        ref={canvasRef}
        width={560}
        height={285}
        className="w-full rounded-xl border border-amber-900/70 block shadow-lg shadow-black/40"
      />
      <div className="grid grid-cols-4 gap-2">
        {['Left', 'Center', 'Right'].map((lbl, idx) => (
          <button
            key={lbl}
            type="button"
            aria-pressed={lane === idx}
            onClick={() => changeLane(idx)}
            className={`min-h-[46px] rounded-xl border text-xs font-bold whitespace-nowrap ${
              lane === idx
                ? 'border-amber-400 bg-amber-950/70 text-amber-200'
                : 'border-slate-700 bg-slate-900 text-slate-300'
            }`}
          >
            {lbl}
          </button>
        ))}
        <button
          type="button"
          onPointerDown={() => {
            if (!boostingRef.current) playDatapadTone('hyperspace');
            boostingRef.current = true;
          }}
          onPointerUp={() => (boostingRef.current = false)}
          onPointerLeave={() => (boostingRef.current = false)}
          onPointerCancel={() => (boostingRef.current = false)}
          style={{ touchAction: 'none' }}
          className="min-h-[46px] rounded-xl bg-sky-400 text-xs font-bold text-slate-950 active:scale-95 whitespace-nowrap"
        >
          HOLD BOOST
        </button>
      </div>
    </div>
  );
};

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
}> = ({ onFinish, lore }) => {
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
  }, []);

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
        label="Locks"
        value={hits}
        max={3}
        cue={hits === 3 ? 'Aim for gold' : 'Need ' + (3 - hits) + ' in ' + (4 - stage) + ' tries'}
        alert={stage > hits}
      />
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono-tabular text-slate-300">
        <span className="text-sky-300 font-semibold">{eraLore.allied.capitalShip}</span>
        <span>
          Stage {stage + 1}/4 · Locked {hits}/4 · Gold {criticalHits}
        </span>
      </div>
      <canvas
        ref={canvasRef}
        width={560}
        height={230}
        onClick={lockDial}
        aria-label="Hyperdrive motivator harmonic gauge"
        className="w-full rounded-xl border border-slate-700/80 block cursor-pointer shadow-lg shadow-black/40"
      />
      <button
        type="button"
        onClick={lockDial}
        className={`w-full min-h-[50px] rounded-xl text-sm font-bold text-slate-950 transition-transform active:scale-[0.98] ${
          inSweet ? 'bg-emerald-400 hover:bg-emerald-300' : 'bg-amber-400 hover:bg-amber-300'
        }`}
      >
        LOCK COUPLING HARMONIC ({stage + 1}/4) [Space]
      </button>
    </div>
  );
};

// ============================================================================
// 14. RELAY OVERRIDE — Canvas Security Hub & Durasteel Relay Grid (zero SVG)
// ============================================================================
export const SlicerOverrideGame: React.FC<{
  onFinish: (won: boolean, score: number) => void;
  lore?: ResolvedEraCombatLore;
}> = ({ onFinish, lore }) => {
  const eraLore = lore ?? getEraCombatLore();
  const NODES = ['A7', 'C4', 'F9', 'X2', 'B5', 'E8'];
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [stage, setStage] = useState<1 | 2>(1);
  const [sequence, setSequence] = useState<number[]>(() =>
    Array.from({ length: 3 }, () => Math.floor(Math.random() * 6))
  );
  const [phase, setPhase] = useState<'showing' | 'input' | 'done'>('showing');
  const [litNode, setLitNode] = useState<number | null>(null);
  const [inputIdx, setInputIdx] = useState(0);
  const [peekAvailable, setPeekAvailable] = useState(true);

  useEffect(() => {
    const c = canvasRef.current;
    const ctx = c?.getContext('2d');
    if (!c || !ctx) return;
    const W = c.width;
    const H = c.height;
    paintBackdrop(ctx, W, H, 'durasteel', { dim: 0.45 });
    const pts = [
      [W * 0.16, H * 0.25],
      [W * 0.5, H * 0.18],
      [W * 0.84, H * 0.25],
      [W * 0.16, H * 0.75],
      [W * 0.5, H * 0.82],
      [W * 0.84, H * 0.75],
    ];
    for (let i = 0; i < pts.length; i++) {
      const [px, py] = pts[i];
      const active = litNode === i;
      ctx.save();
      ctx.strokeStyle = active ? '#7dd3fc' : 'rgba(100,116,139,0.55)';
      ctx.lineWidth = active ? 4.5 : 2;
      if (active) {
        ctx.shadowColor = '#38bdf8';
        ctx.shadowBlur = 14;
      }
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(W / 2, H / 2);
      ctx.stroke();

      ctx.fillStyle = active ? '#38bdf8' : '#1e293b';
      ctx.beginPath();
      ctx.arc(px, py, active ? 10 : 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = active ? '#082f49' : '#cbd5e1';
      ctx.font = '700 9px "IBM Plex Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(i + 1), px, py + 0.5);
      ctx.restore();
    }
    const cg = ctx.createRadialGradient(W / 2, H / 2, 2, W / 2, H / 2, 28);
    cg.addColorStop(0, litNode !== null ? '#e0f2fe' : '#38bdf8');
    cg.addColorStop(0.5, litNode !== null ? '#0284c7' : '#0c4a6e');
    cg.addColorStop(1, '#09111d');
    ctx.fillStyle = cg;
    ctx.beginPath();
    ctx.arc(W / 2, H / 2, 24, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = litNode !== null ? '#bae6fd' : '#334155';
    ctx.lineWidth = 2;
    ctx.stroke();
    paintVignette(ctx, W, H, 0.35);
    paintCornerBevels(ctx, W, H, 'rgba(56, 189, 248, 0.45)');
  }, [litNode]);

  useEffect(() => {
    if (phase !== 'showing') return;
    let step = 0;
    const timeouts: number[] = [];
    const runStep = () => {
      if (step >= sequence.length) {
        setLitNode(null);
        setPhase('input');
        return;
      }
      setLitNode(sequence[step]);
      playDatapadTone('tap');
      const off = window.setTimeout(() => {
        setLitNode(null);
        step += 1;
        timeouts.push(window.setTimeout(runStep, 180));
      }, 370);
      timeouts.push(off);
    };
    timeouts.push(window.setTimeout(runStep, 260));
    return () => timeouts.forEach((t) => window.clearTimeout(t));
  }, [phase, sequence]);

  const handleIcebreakerPeek = () => {
    if (phase !== 'input' || !peekAvailable) return;
    setPeekAvailable(false);
    setInputIdx(0);
    setPhase('showing');
    playDatapadTone('hyperspace');
  };

  const tapNode = (nodeIdx: number) => {
    if (phase !== 'input') return;
    setLitNode(nodeIdx);
    window.setTimeout(() => setLitNode(null), 160);
    if (nodeIdx === sequence[inputIdx]) {
      playDatapadTone('confirm');
      const next = inputIdx + 1;
      setInputIdx(next);
      if (next >= sequence.length) {
        if (stage === 1) {
          playDatapadTone('promote');
          setStage(2);
          setInputIdx(0);
          setSequence(Array.from({ length: 4 }, () => Math.floor(Math.random() * 6)));
          setPhase('showing');
        } else {
          setPhase('done');
          playDatapadTone('victory');
          window.setTimeout(() => onFinish(true, peekAvailable ? 98 : 90), 340);
        }
      }
    } else {
      setPhase('done');
      playDatapadTone('hazard');
      window.setTimeout(() => onFinish(false, (stage === 2 ? 48 : 0) + inputIdx * 12), 340);
    }
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (phase !== 'input') return;
      if (e.key >= '1' && e.key <= '6') tapNode(Number(e.key) - 1);
      else if (e.key.toLowerCase() === 'p') handleIcebreakerPeek();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  return (
    <div className="space-y-3" data-testid="slicer-override-game">
      <RunMeter
        label="Trace"
        value={inputIdx}
        max={sequence.length}
        cue={
          phase === 'showing'
            ? 'Watch the order'
            : phase === 'input'
              ? 'Tap node ' + (inputIdx + 1) + ' in the sequence'
              : 'Trace ended'
        }
      />
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono-tabular text-slate-300">
        <span className="text-sky-300 font-semibold">
          {eraLore.codeAgency} · Stage {stage}/2
        </span>
        <span>{sequence.map((s, i) => (i < inputIdx ? NODES[s] : '••')).join(' - ')}</span>
      </div>
      <div className="relative overflow-hidden rounded-2xl border border-slate-700/80 p-3.5 space-y-3">
        <BackdropCanvas backdrop="durasteel" dim={0.62} moteCount={8} moteColor="rgba(56,189,248,0.4)" />
        <canvas
          ref={canvasRef}
          width={520}
          height={120}
          aria-hidden="true"
          className="relative w-full rounded-xl border border-slate-700/70 block"
        />
        <div className="relative grid grid-cols-3 gap-2.5">
          {NODES.map((code, idx) => {
            const active = litNode === idx;
            return (
              <button
                key={code}
                type="button"
                disabled={phase !== 'input'}
                onClick={() => tapNode(idx)}
                className={`min-h-[54px] rounded-xl border font-mono-tabular text-sm font-bold transition-transform active:scale-95 ${
                  active
                    ? 'border-sky-300 bg-sky-500/35 text-white shadow-[0_0_20px_rgba(56,189,248,0.5)]'
                    : 'border-slate-700 bg-slate-900/85 text-slate-200 hover:border-sky-400'
                }`}
              >
                [{idx + 1}] {code}
              </button>
            );
          })}
        </div>
        <div className="relative flex flex-wrap items-center justify-between gap-2 pt-1">
          <span className="text-xs text-slate-300">Replay the trace once with the Icebreaker spike.</span>
          <button
            type="button"
            disabled={phase !== 'input' || !peekAvailable}
            onClick={handleIcebreakerPeek}
            className="min-h-[44px] px-3.5 rounded-lg border border-amber-400/60 bg-amber-950/75 text-xs font-bold text-amber-200 disabled:opacity-40 shrink-0"
          >
            [P] Icebreaker Replay
          </button>
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// 15. HOLO RINGS — Canvas Brass & Sanctum Astrolabe Lock (zero SVG)
// ============================================================================
export const HoloDecryptGame: React.FC<{
  onFinish: (won: boolean, score: number) => void;
  lore?: ResolvedEraCombatLore;
}> = ({ onFinish, lore }) => {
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
    paintBackdrop(ctx, W, H, 'sanctum', { dim: 0.42 });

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
  }, [rings, selectedRing]);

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
        cue={timeLeft <= 6 ? 'Last few turns' : 'Inner ring moves two rings'}
        alert={timeLeft <= 6}
      />
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono-tabular text-slate-300">
        <span className="text-sky-300 font-semibold">{eraLore.codeAgency} · Align to 0°</span>
        <span className="text-amber-200">
          Moves {moves} · {timeLeft}s
        </span>
      </div>
      <canvas
        ref={canvasRef}
        width={420}
        height={220}
        aria-label="Concentric astrolabe lock rings"
        className="w-full rounded-xl border border-slate-700/80 block shadow-lg shadow-black/40"
      />
      <div className="grid grid-cols-3 gap-2">
        {(['Outer', 'Middle', 'Inner'] as const).map((lbl, idx) => (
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
                className="min-h-[44px] rounded-lg border border-slate-600 bg-slate-800 text-xs font-bold text-white hover:border-amber-400"
              >
                -45°
              </button>
              <button
                type="button"
                onClick={() => rotateRing(idx as 0 | 1 | 2, 1)}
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

// ============================================================================
// 16. HIDDEN CARGO — Durasteel Cargo Bay Loadmaster (zero SVG)
// ============================================================================
type CrateShapeId = 'single' | 'domino_h' | 'domino_v' | 'tri_h' | 'tri_v' | 'corner_l' | 'block_2x2';

const CRATE_OFFSETS: Record<CrateShapeId, Array<[number, number]>> = {
  single: [[0, 0]],
  domino_h: [[0, 0], [1, 0]],
  domino_v: [[0, 0], [0, 1]],
  tri_h: [[0, 0], [1, 0], [2, 0]],
  tri_v: [[0, 0], [0, 1], [0, 2]],
  corner_l: [[0, 0], [1, 0], [0, 1]],
  block_2x2: [[0, 0], [1, 0], [0, 1], [1, 1]],
};

const CRATE_LABELS: Record<CrateShapeId, string> = {
  single: '1×1 Pod',
  domino_h: '2×1 Flat',
  domino_v: '1×2 Tall',
  tri_h: '3×1 Beam',
  tri_v: '1×3 Pillar',
  corner_l: 'L-Bracket',
  block_2x2: '2×2 Heavy',
};

const SHIELDED_SLOTS = new Set([6, 8, 11, 13]);

function randomCrateShape(): CrateShapeId {
  const pool: CrateShapeId[] = ['single', 'domino_h', 'domino_v', 'tri_h', 'corner_l', 'block_2x2'];
  return pool[Math.floor(Math.random() * pool.length)];
}

export const CargoSmuggleGame: React.FC<{
  onFinish: (won: boolean, score: number) => void;
  lore?: ResolvedEraCombatLore;
}> = ({ onFinish, lore }) => {
  const eraLore = lore ?? getEraCombatLore();
  const COLS = 5;
  const ROWS = 4;
  const TARGET_CELLS = 14;
  const [grid, setGrid] = useState<boolean[]>(() => Array(COLS * ROWS).fill(false));
  const [shape, setShape] = useState<CrateShapeId>('domino_h');
  const [nextShape, setNextShape] = useState<CrateShapeId>('corner_l');
  const [movesLeft, setMovesLeft] = useState(9);
  const [shieldBonus, setShieldBonus] = useState(0);
  const doneRef = useRef(false);

  const filledCount = grid.filter(Boolean).length;

  const rotatePiece = () => {
    setShape((cur) => {
      if (cur === 'domino_h') return 'domino_v';
      if (cur === 'domino_v') return 'domino_h';
      if (cur === 'tri_h') return 'tri_v';
      if (cur === 'tri_v') return 'tri_h';
      return cur;
    });
    playDatapadTone('nav');
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() === 'r') rotatePiece();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const placeAt = (idx: number) => {
    if (doneRef.current || grid[idx]) return;
    const baseCol = idx % COLS;
    const baseRow = Math.floor(idx / COLS);
    const next = [...grid];
    let placedAny = false;
    let newShieldHits = 0;

    for (const [dc, dr] of CRATE_OFFSETS[shape]) {
      const c = baseCol + dc;
      const r = baseRow + dr;
      if (c >= 0 && c < COLS && r >= 0 && r < ROWS) {
        const slot = r * COLS + c;
        if (!next[slot]) {
          next[slot] = true;
          placedAny = true;
          if (SHIELDED_SLOTS.has(slot)) newShieldHits += 1;
        }
      }
    }
    if (!placedAny) return;
    playDatapadTone(newShieldHits > 0 ? 'credits' : 'confirm');
    const nextBonus = shieldBonus + newShieldHits;
    setShieldBonus(nextBonus);
    setGrid(next);

    const nextMoves = movesLeft - 1;
    setMovesLeft(nextMoves);
    setShape(nextShape);
    setNextShape(randomCrateShape());

    const count = next.filter(Boolean).length;
    if (count >= TARGET_CELLS) {
      doneRef.current = true;
      playDatapadTone('victory');
      window.setTimeout(() => onFinish(true, Math.min(100, 82 + nextMoves * 3 + nextBonus * 3)), 320);
    } else if (nextMoves <= 0) {
      doneRef.current = true;
      const won = count >= 12;
      playDatapadTone(won ? 'promote' : 'alert');
      window.setTimeout(() => onFinish(won, count * 6 + nextBonus * 2), 320);
    }
  };

  return (
    <div className="space-y-3" data-testid="cargo-smuggle-game">
      <RunMeter
        label="Packed"
        value={filledCount}
        max={TARGET_CELLS}
        cue={filledCount >= 12 ? 'Minimum met · aim for 14' : 'Need ' + (12 - filledCount) + ' more cells'}
        alert={movesLeft <= 2}
      />
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono-tabular text-slate-300">
        <span className="text-emerald-300 font-semibold">
          {eraLore.cantinaVenue} · {filledCount}/{TARGET_CELLS} · Shielded +{shieldBonus}
        </span>
        <span className="text-amber-300">Moves left {movesLeft}</span>
      </div>
      <div className="relative overflow-hidden rounded-2xl border border-slate-700/80 p-3.5 space-y-3">
        <BackdropCanvas backdrop="durasteel" dim={0.55} moteCount={8} moteColor="rgba(251,191,36,0.3)" />
        <div className="relative flex flex-wrap items-center justify-between gap-2 text-xs font-mono-tabular">
          <div className="space-x-2">
            <span className="text-sky-300 font-bold">Active: {CRATE_LABELS[shape]}</span>
            <span className="text-slate-400">· Next: {CRATE_LABELS[nextShape]}</span>
          </div>
          <button
            type="button"
            onClick={rotatePiece}
            className="min-h-[44px] rounded-lg border border-slate-600 bg-slate-900/90 px-3.5 text-xs font-bold text-white hover:border-amber-400 whitespace-nowrap"
          >
            Rotate [R]
          </button>
        </div>

        <div className="relative grid grid-cols-5 gap-2 max-w-[340px] mx-auto">
          {grid.map((filled, idx) => {
            const isShieldBay = SHIELDED_SLOTS.has(idx);
            return (
              <button
                key={idx}
                type="button"
                onClick={() => placeAt(idx)}
                className={`h-12 rounded-lg border font-mono-tabular text-xs font-bold transition-transform active:scale-95 ${
                  filled
                    ? 'border-amber-300 bg-gradient-to-br from-amber-600/80 via-amber-800/85 to-stone-900 text-amber-100 shadow-inner'
                    : isShieldBay
                      ? 'border-sky-400/75 bg-sky-950/75 text-sky-200 hover:border-sky-300'
                      : 'border-slate-600/70 bg-slate-900/75 text-slate-400 hover:border-sky-400'
                }`}
              >
                {filled ? 'BOX' : isShieldBay ? '2×BAY' : `B${idx + 1}`}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
