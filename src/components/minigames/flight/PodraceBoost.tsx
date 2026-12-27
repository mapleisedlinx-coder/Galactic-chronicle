import React from 'react';
import { useEffect, useRef, useState } from 'react';
import { getEraCombatLore, type ResolvedEraCombatLore } from '../../../engine/eraLoreProfile';
import { playDatapadTone } from '../../../engine/sound';
import { paintCornerBevels, paintShadedPodracer, paintShockwave, paintVignette } from '../canvasArt';
import { canyon, paintVector, steering } from '../flightDeck';
import { RunMeter } from '../RunMeter';
import { prefersReducedMotion } from '../shared';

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
