import { canyon, paintVector, steering } from './flightDeck';
import { prefersReducedMotion } from './shared';
import { RunMeter } from './RunMeter';
import React, { useEffect, useRef, useState } from 'react';
import { RotateCw } from 'lucide-react';
import { getEraCombatLore, type ResolvedEraCombatLore } from '../../engine/eraLoreProfile';
import {
  createHoloDecryptRings,
  isHoloDecryptSolved,
  rotateHoloDecryptRing,
  scoreHoloDecrypt,
} from '../../engine/minigameLogic';
import { playDatapadTone } from '../../engine/sound';
import {
  createStarfield,
  drawHoloScanlinesAndBrackets,
  drawPlayerStarfighterSprite,
  drawPodracerSprite,
  drawSpaceBackdrop,
} from './shared';

// ============================================================================
// 11. SMUGGLER 4-LANE BLOCKADE RUN (4 Lanes + Tractor Sweeps + Shield & Coaxium Cells!)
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

  const setLane = (l: number) => {
    if (doneRef.current) return;
    const clamped = Math.max(0, Math.min(3, l));
    if (shipLaneRef.current === clamped) return;
    shipLaneRef.current = clamped;
    setShipLane(clamped);
    playDatapadTone('nav');
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (doneRef.current) return;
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

    const stars = createStarfield(canvas.width, canvas.height, 74);
    let safeLaneA = Math.floor(Math.random() * 4);
    let safeLaneB = (safeLaneA + 2) % 4;
    let bonusLane = safeLaneA;
    let tractorLane = (safeLaneA + 1) % 4;
    let obstacleY = -28;
    let shipX = (canvas.width / 4) * 1 + canvas.width / 8;
    const reduced = prefersReducedMotion();
    let flashRed = 0;
    let flashGreen = 0;
    let time = 0;
    let rafId = 0;
    let lastTime = performance.now();

    const rollNextWave = () => {
      safeLaneA = Math.floor(Math.random() * 4);
      safeLaneB = (safeLaneA + 1 + Math.floor(Math.random() * 2)) % 4;
      bonusLane = Math.random() < 0.7 ? safeLaneA : safeLaneB;
      tractorLane = [0, 1, 2, 3].find((l) => l !== safeLaneA && l !== safeLaneB) ?? 0;
    };

    const loop = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      time += dt;

      const W = canvas.width;
      const H = canvas.height;
      for (const s of stars) {
        if (!reduced) s.y += s.speed * 3.1 * dt;
        if (s.y > H) {
          s.y = -4;
          s.x = Math.random() * W;
        }
      }
      drawSpaceBackdrop(ctx, W, H, stars, reduced ? 0 : time, [56, 189, 248], [78, 186, 135]);

      // 4-lane dividers + tractor beam column warning
      const tractorGrad = ctx.createLinearGradient(0, 0, 0, H);
      tractorGrad.addColorStop(0, 'rgba(192, 132, 252, 0.18)');
      tractorGrad.addColorStop(1, 'rgba(240, 113, 113, 0.05)');
      ctx.fillStyle = tractorGrad;
      ctx.fillRect((W / 4) * tractorLane, 0, W / 4, H);

      ctx.strokeStyle = 'rgba(78, 168, 222, 0.18)';
      ctx.lineWidth = 1;
      for (let i = 1; i <= 3; i++) {
        ctx.beginPath();
        ctx.moveTo((W / 4) * i, 0);
        ctx.lineTo((W / 4) * i, H);
        ctx.stroke();
      }

      paintVector(ctx, W * (shipLaneRef.current + 0.5) / 4,
        shipLaneRef.current === safeLaneA || shipLaneRef.current === safeLaneB, H);
      const speed = 152 + gateRef.current * 18;
      obstacleY += speed * dt;

      for (let lane = 0; lane < 4; lane++) {
        const cx = (W / 4) * lane + W / 8;
        const isSafe = lane === safeLaneA || lane === safeLaneB;
        if (isSafe) {
          const isBonus = lane === bonusLane;
          ctx.strokeStyle = isBonus ? '#E0A43E' : '#4EBA87';
          ctx.lineWidth = 2;
          ctx.fillStyle = isBonus ? 'rgba(224, 164, 62, 0.22)' : 'rgba(78, 186, 135, 0.15)';
          ctx.beginPath();
          ctx.roundRect(cx - 36, obstacleY - 13, 72, 26, 6);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = isBonus ? '#FDE68A' : '#7BE3B5';
          ctx.font = 'bold 9.5px monospace';
          ctx.textAlign = 'center';
          ctx.fillText(isBonus ? '◈ COAXIUM' : 'CLEAR VECTOR', cx, obstacleY + 4);
        } else {
          const isTractor = lane === tractorLane;
          const aura = ctx.createRadialGradient(cx, obstacleY, 3, cx, obstacleY, 26);
          aura.addColorStop(0, isTractor ? 'rgba(192, 132, 252, 0.55)' : 'rgba(240, 113, 113, 0.5)');
          aura.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = aura;
          ctx.beginPath();
          ctx.arc(cx, obstacleY, 26, 0, Math.PI * 2);
          ctx.fill();

          ctx.save();
          ctx.translate(cx, obstacleY);
          ctx.rotate(time * (isTractor ? -2.2 : 1.8));
          ctx.fillStyle = isTractor ? '#2E1042' : '#45151C';
          ctx.strokeStyle = isTractor ? '#C084FC' : '#F07171';
          ctx.lineWidth = 2;
          ctx.beginPath();
          for (let k = 0; k < 8; k++) {
            const a = (Math.PI * 2 * k) / 8;
            const rad = k % 2 === 0 ? 19 : 13;
            if (k === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
            else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
          }
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.restore();

          ctx.fillStyle = '#FFFFFF';
          ctx.font = 'bold 8px monospace';
          ctx.textAlign = 'center';
          ctx.fillText(isTractor ? 'TRACTOR' : 'MINE', cx, obstacleY + 3);
        }
      }

      const targetX = (W / 4) * shipLaneRef.current + W / 8;
      const dx = targetX - shipX;
      shipX += dx * (reduced ? 1 : 1 - Math.exp(-16 * dt));
      const shipY = H - 36;
      const bankTilt = reduced ? 0 : Math.max(-0.24, Math.min(0.24, dx * 0.0045));

      drawPlayerStarfighterSprite(ctx, shipX, shipY, 0.96, true, bankTilt);

      if (obstacleY >= shipY - 12 && obstacleY <= shipY + 18 && !doneRef.current) {
        const isSafe = shipLaneRef.current === safeLaneA || shipLaneRef.current === safeLaneB;
        if (isSafe) {
          flashGreen = 0.22;
          if (shipLaneRef.current === bonusLane) {
            bonusRef.current += 1;
            setBonusCells(bonusRef.current);
            playDatapadTone('credits');
          } else {
            playDatapadTone('confirm');
          }
          if (gateRef.current >= TOTAL_GATES) {
            doneRef.current = true;
            playDatapadTone('victory');
            onFinish(true, Math.min(100, 68 + shieldsRef.current * 10 + bonusRef.current * 4));
            return;
          }
          gateRef.current += 1;
          setGate(gateRef.current);
        } else {
          flashRed = 0.35;
          playDatapadTone('hit');
          shieldsRef.current -= 1;
          setShields(shieldsRef.current);
          if (shieldsRef.current <= 0) {
            doneRef.current = true;
            onFinish(false, (gateRef.current - 1) * 10);
            return;
          }
        }
        obstacleY = -28;
        rollNextWave();
      } else if (obstacleY > H + 30) {
        obstacleY = -28;
        rollNextWave();
      }

      if (!reduced && flashRed > 0) {
        ctx.fillStyle = `rgba(240, 113, 113, ${flashRed})`;
        ctx.fillRect(0, 0, W, H);
        flashRed = Math.max(0, flashRed - dt * 1.4);
      }
      if (!reduced && flashGreen > 0) {
        ctx.fillStyle = `rgba(78, 186, 135, ${flashGreen})`;
        ctx.fillRect(0, 0, W, H);
        flashGreen = Math.max(0, flashGreen - dt * 1.4);
      }

      drawHoloScanlinesAndBrackets(ctx, W, H, 'rgba(78, 186, 135, 0.35)');
      rafId = window.requestAnimationFrame(loop);
    };

    rafId = window.requestAnimationFrame(loop);
    return () => window.cancelAnimationFrame(rafId);
  }, [onFinish]);

  return (
    <div className="space-y-3" data-testid="smuggler-run-game">
      <RunMeter label="Cleared" value={gate - 1} max={TOTAL_GATES}
        cue={shields === 1 ? 'Last shield · play safe' : 'Gold gates give extra points'} alert={shields === 1} />
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#243447] bg-[#0B141F] px-2.5 py-1 font-mono-tabular text-[10px]">
        <span className="text-[#7DD3FC] font-bold uppercase">
          Blockade Runner: {eraLore.allied.starfighter}
        </span>
        <span className="text-[#F4A6A6] uppercase">Evading: {eraLore.tractorShip}</span>
      </div>
      <div className="flex items-center justify-between font-mono-tabular text-xs text-[#94A3B8]">
        <span>
          SECTOR GATE {gate}/{TOTAL_GATES} · COAXIUM CELLS: +{bonusCells}
        </span>
        <span className="text-[#4EBA87]">
          SHIELDS: {shields}/3 ({'●'.repeat(Math.max(0, shields))}{'○'.repeat(Math.max(0, 3 - shields))})
        </span>
      </div>

      <canvas
        {...steering(4, setLane)}
        aria-label="Run lanes · slide to steer"
        ref={canvasRef}
        width={560}
        height={280}
        className="w-full rounded-xl border border-[#253142] bg-[#070B12] block"
      />

      <div className="grid grid-cols-4 gap-2">
        {['1 · Left', '2 · Mid L', '3 · Mid R', '4 · Right'].map((label, idx) => (
          <button
            key={label}
            type="button"
            aria-pressed={shipLane === idx}
            onClick={() => setLane(idx)}
            className={`min-h-[46px] rounded-xl border text-xs font-bold uppercase tracking-wider transition-all active:scale-95 ${
              shipLane === idx
                ? 'border-[#E0A43E] bg-[#261E10] text-[#F4D18C]'
                : 'border-[#253142] bg-[#141D28] text-[#94A3B8] hover:border-[#4EA8DE]'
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
// 12. BOONTA EVE PODRACE CIRCUIT (2 Laps + Rival Podracer + Coolant Gates + Overheat Guard!)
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
    window.addEventListener('keydown', onDown);
    const release = () => { boostingRef.current = false; };
    window.addEventListener('blur', release);
    window.addEventListener('keyup', onUp);
    return () => {
      window.removeEventListener('keydown', onDown);
      window.removeEventListener('blur', release);
      window.removeEventListener('keyup', onUp);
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
    const reduced = prefersReducedMotion();
    let flashRed = 0;
    let scrollOffset = 0;
    let time = 0;
    let rafId = 0;
    let lastTime = performance.now();

    const loop = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      time += dt;
      const W = canvas.width;
      const H = canvas.height;

      const stalled = curHeat >= 96;
      const spd = stalled ? 95 : boostingRef.current ? 260 : 155;
      if (!reduced) scrollOffset += spd * dt;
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
        return;
      }

      rockY += spd * dt;
      const laneX = (idx: number) => 84 + idx * ((W - 168) / 2);
      const rockX = laneX(rockLane);
      const gateX = laneX(gateLane);

      paintVector(ctx, laneX(podLaneRef.current), podLaneRef.current !== rockLane, H);

      // Glowing Coolant / Boost Energy Gate
      ctx.save();
      ctx.shadowColor = '#38BDF8';
      ctx.shadowBlur = 10;
      ctx.strokeStyle = '#38BDF8';
      ctx.lineWidth = 2.2;
      ctx.fillStyle = 'rgba(56, 189, 248, 0.2)';
      ctx.beginPath();
      ctx.roundRect(gateX - 32, rockY - 11, 64, 22, 6);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
      ctx.fillStyle = '#E0F2FE';
      ctx.font = 'bold 9px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('COOL+BOOST', gateX, rockY + 3);

      // Textured canyon boulder with ridge highlight
      const rockGrad = ctx.createRadialGradient(rockX - 5, rockY - 5, 2, rockX, rockY, 20);
      rockGrad.addColorStop(0, '#9A5B39');
      rockGrad.addColorStop(0.7, '#5B301E');
      rockGrad.addColorStop(1, '#2D160D');
      ctx.fillStyle = rockGrad;
      ctx.strokeStyle = '#E0A43E';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(rockX, rockY, 19, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Rival Ghost Marker on right canyon wall
      const rivalY = H - 24 - (Math.min(100, rivalDist) / 100) * (H - 48);
      ctx.fillStyle = '#F07171';
      ctx.beginPath();
      ctx.roundRect(W - 24, rivalY - 5, 18, 10, 3);
      ctx.fill();

      const targetX = laneX(podLaneRef.current);
      podX += (targetX - podX) * (reduced ? 1 : 1 - Math.exp(-15 * dt));
      const podY = H - 36;

      drawPodracerSprite(ctx, podX, podY, boostingRef.current && !stalled, time);

      if (Math.abs(rockY - (podY - 8)) < 18 && !doneRef.current) {
        if (podLaneRef.current === rockLane) {
          shieldsRef.current -= 1;
          setShields(shieldsRef.current);
          flashRed = 0.35;
          playDatapadTone('hit');
          if (shieldsRef.current <= 0) {
            doneRef.current = true;
            onFinish(false, Math.round(dist * 0.75));
            return;
          }
        } else if (podLaneRef.current === gateLane) {
          curHeat = Math.max(10, curHeat - 26);
          dist += 5.5;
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

      if (!reduced && flashRed > 0) {
        ctx.fillStyle = `rgba(240, 113, 113, ${flashRed})`;
        ctx.fillRect(0, 0, W, H);
        flashRed = Math.max(0, flashRed - dt * 1.3);
      }

      drawHoloScanlinesAndBrackets(ctx, W, H, 'rgba(251, 146, 60, 0.38)');
      rafId = window.requestAnimationFrame(loop);
    };

    rafId = window.requestAnimationFrame(loop);
    return () => window.cancelAnimationFrame(rafId);
  }, [onFinish]);

  return (
    <div className="space-y-3" data-testid="podrace-boost-game">
      <RunMeter label="Race" value={progress} max={100}
        cue={heat >= 80 ? 'Release boost to cool' : rivalProgress > progress ? 'Behind · take a boost gate' : 'Ahead by ' + (progress - rivalProgress) + '%'} alert={heat >= 80} />
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#3C2B22] bg-[#160F0B] px-2.5 py-1 font-mono-tabular text-[10px]">
        <span className="text-[#F4D18C] font-bold uppercase">{eraLore.fathierTrack} · Pod Circuit</span>
        <span className="text-[#FCA5A5] uppercase">Pace Rival: {eraLore.syndicateRivals[0]}</span>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 font-mono-tabular text-xs">
        <span className="text-[#4EBA87]">
          LAP {progress >= 50 ? 2 : 1}/2 ({progress}%) · RIVAL: {rivalProgress}%
        </span>
        <span className={heat > 80 ? 'text-[#F07171] font-bold' : 'text-[#E0A43E]'}>
          TURBINE HEAT: {heat}%
        </span>
        <span className="text-[#7DD3FC]">
          HULL: {shields}/3 ({'●'.repeat(Math.max(0, shields))}{'○'.repeat(Math.max(0, 3 - shields))})
        </span>
      </div>
      <canvas
        {...steering(3, changeLane)}
        aria-label="Race lanes · slide to steer"
        ref={canvasRef}
        width={560}
        height={275}
        className="w-full rounded-xl border border-[#3C2B22] block"
      />
      <div className="grid grid-cols-4 gap-2">
        {['Left', 'Center', 'Right'].map((lbl, idx) => (
          <button
            key={lbl}
            type="button"
            aria-pressed={lane === idx}
            onClick={() => changeLane(idx)}
            className={`min-h-[46px] rounded-xl border text-xs font-bold ${
              lane === idx
                ? 'border-[#E0A43E] bg-[#281E12] text-[#F4D18C]'
                : 'border-[#253142] bg-[#141D28] text-[#94A3B8]'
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
          style={{ touchAction: "none" }}
          className="min-h-[46px] rounded-xl bg-[#38BDF8] text-xs font-bold text-[#07111A] active:scale-95"
        >
          HOLD BOOST
        </button>
      </div>
    </div>
  );
};

// ============================================================================
// 13. HYPERDRIVE / REACTOR CALIBRATION (4 Stages + Live Oscilloscope + Gold Critical Center!)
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

  useEffect(() => {
    let last = performance.now();
    let raf = 0;
    const loop = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
      last = now;
      if (!doneRef.current) {
        const band = HYPER_BANDS[stageRef.current] ?? HYPER_BANDS[3];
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
  const inCrit = Math.abs(pos - 50) <= 5;

  return (
    <div className="space-y-4" data-testid="hyperdrive-calib-game">
      <RunMeter label="Locks" value={hits} max={3}
        cue={hits === 3 ? 'Aim for gold' : 'Need ' + (3 - hits) + ' in ' + (4 - stage) + ' tries'} alert={stage > hits} />
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#243447] bg-[#0B141F] px-2.5 py-1 font-mono-tabular text-[10px]">
        <span className="text-[#7DD3FC] font-bold uppercase">
          Motivator Core: {eraLore.allied.capitalShip}
        </span>
        <span className="text-[#E0A43E] uppercase">{eraLore.eraLabel}</span>
      </div>
      <div className="flex items-center justify-between font-mono-tabular text-xs text-[#94A3B8]">
        <span>COUPLING STAGE {stage + 1}/4</span>
        <span className="text-[#4EBA87]">
          LOCKED: {hits}/4 · CRITICAL GOLD: {criticalHits}
        </span>
      </div>

      <div className="rounded-xl border border-[#253142] bg-[#080E16] p-3.5 flex flex-col items-center">
        <svg viewBox="0 0 260 106" className="w-68 h-26">
          <defs>
            <radialGradient id="reactorGlow" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor={inCrit ? '#FDE047' : inSweet ? '#4EBA87' : '#38BDF8'} stopOpacity="0.45" />
              <stop offset="100%" stopColor="#080E16" stopOpacity="0" />
            </radialGradient>
          </defs>
          <circle cx="130" cy="53" r="50" fill="url(#reactorGlow)" />
          <circle cx="130" cy="53" r="44" fill="none" stroke="#1E2E3E" strokeWidth="5" />
          <circle
            cx="130"
            cy="53"
            r="34"
            fill="none"
            stroke={inCrit ? '#E0A43E' : inSweet ? '#4EBA87' : '#38BDF8'}
            strokeWidth="3.5"
            strokeDasharray="16 8"
            transform={`rotate(${pos * 3.6} 130 53)`}
          />
          <circle
            cx="130"
            cy="53"
            r="24"
            fill="none"
            stroke="#38BDF8"
            strokeOpacity="0.4"
            strokeWidth="1.8"
            strokeDasharray="6 6"
            transform={`rotate(${-pos * 2.4} 130 53)`}
          />
          <circle
            cx="130"
            cy="53"
            r="17"
            fill={
              inCrit
                ? 'rgba(224,164,62,0.45)'
                : inSweet
                  ? 'rgba(78,186,135,0.38)'
                  : 'rgba(56,189,248,0.22)'
            }
            stroke={inCrit ? '#E0A43E' : inSweet ? '#4EBA87' : '#38BDF8'}
            strokeWidth="2.2"
          />
          <text
            x="130"
            y="57"
            textAnchor="middle"
            fill="#FFFFFF"
            fontSize="11.5"
            fontFamily="monospace"
            fontWeight="bold"
          >
            {Math.round(pos)}%
          </text>
        </svg>

        <div className="relative h-11 w-full rounded-xl border border-[#2C3A4F] bg-[#0B1017] overflow-hidden mt-2">
          {/* Outer Green Harmonic Tolerance Band */}
          <div
            className="absolute top-0 bottom-0 bg-[#4EBA87]/25 border-x border-[#4EBA87]"
            style={{ left: `${activeBand.min}%`, width: `${activeBand.max - activeBand.min}%` }}
          />
          {/* Inner Gold Critical Peak Center (45%..55%) */}
          <div
            className="absolute top-0 bottom-0 bg-[#E0A43E]/35 border-x border-[#E0A43E]"
            style={{ left: '45%', width: '10%' }}
          />
          <div
            className="absolute top-1 bottom-1 w-2.5 rounded-sm bg-[#FFFFFF] shadow-[0_0_12px_#38BDF8]"
            style={{ left: `calc(${pos}% - 5px)` }}
          />
        </div>
      </div>

      <button
        type="button"
        onClick={lockDial}
        className="w-full min-h-[50px] rounded-xl bg-[#E0A43E] text-sm font-bold text-[#0B0F14] hover:bg-[#EBBA61] active:scale-[0.98]"
      >
        LOCK COUPLING HARMONIC ({stage + 1}/4) [Space]
      </button>
    </div>
  );
};

// ============================================================================
// 14. SLICER SECURITY OVERRIDE (6 Hex Nodes + 2 Stages + Icebreaker Peek Token!)
// ============================================================================
export const SlicerOverrideGame: React.FC<{
  onFinish: (won: boolean, score: number) => void;
  lore?: ResolvedEraCombatLore;
}> = ({ onFinish, lore }) => {
  const eraLore = lore ?? getEraCombatLore();
  const NODES = ['A7', 'C4', 'F9', 'X2', 'B5', 'E8'];
  const [stage, setStage] = useState<1 | 2>(1);
  const [sequence, setSequence] = useState<number[]>(() =>
    Array.from({ length: 3 }, () => Math.floor(Math.random() * 6))
  );
  const [phase, setPhase] = useState<'showing' | 'input' | 'done'>('showing');
  const [litNode, setLitNode] = useState<number | null>(null);
  const [inputIdx, setInputIdx] = useState(0);
  const [peekAvailable, setPeekAvailable] = useState(true);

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
        const nextT = window.setTimeout(runStep, 180);
        timeouts.push(nextT);
      }, 370);
      timeouts.push(off);
    };

    const startT = window.setTimeout(runStep, 260);
    timeouts.push(startT);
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
      const partialScore = (stage === 2 ? 48 : 0) + inputIdx * 12;
      window.setTimeout(() => onFinish(false, partialScore), 340);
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
    <div className="space-y-3.5" data-testid="slicer-override-game">
      <RunMeter label="Trace" value={inputIdx} max={sequence.length}
        cue={phase === 'showing' ? 'Watch the order' : phase === 'input' ? 'Tap node ' + (inputIdx + 1) + ' in the sequence' : 'Trace ended'} />
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#243447] bg-[#0B141F] px-2.5 py-1 font-mono-tabular text-[10px]">
        <span className="text-[#7DD3FC] font-bold uppercase">
          Breaching: {eraLore.codeAgency} Firewall
        </span>
        <span className="text-[#E0A43E] uppercase">Spike Relay: {eraLore.companionDroid}</span>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 font-mono-tabular text-xs">
        <span className="text-[#4EA8DE]">
          BUS STAGE {stage}/2 ·{' '}
          {phase === 'showing'
            ? 'TRANSMITTING CIPHER...'
            : phase === 'input'
              ? `ENTER SEQUENCE (${inputIdx}/${sequence.length})`
              : 'OVERRIDE LOCKED'}
        </span>
        <span className="text-[#94A3B8]">
          {sequence.map((s, i) => (i < inputIdx ? NODES[s] : '••')).join(' - ')}
        </span>
      </div>

      <div className="relative rounded-2xl border border-[#233447] bg-[#080E16] p-4 space-y-3">
        <svg viewBox="0 0 360 92" className="w-full h-22">
          {[
            [45, 20],
            [180, 14],
            [315, 20],
            [45, 72],
            [180, 78],
            [315, 72],
          ].map(([nx, ny], idx) => (
            <line
              key={idx}
              x1={nx}
              y1={ny}
              x2="180"
              y2="46"
              stroke={litNode === idx ? '#38BDF8' : '#1E2D3D'}
              strokeWidth={litNode === idx ? '3' : '2'}
            />
          ))}
          <circle
            cx="180"
            cy="46"
            r="22"
            fill="#0B1926"
            stroke="#4EA8DE"
            strokeWidth="2"
            strokeDasharray="6 4"
          />
          <circle cx="180" cy="46" r="9" fill={litNode !== null ? '#38BDF8' : '#1E3A54'} />
        </svg>

        <div className="grid grid-cols-3 gap-2.5">
          {NODES.map((code, idx) => {
            const active = litNode === idx;
            return (
              <button
                key={code}
                type="button"
                disabled={phase !== 'input'}
                onClick={() => tapNode(idx)}
                className={`min-h-[54px] rounded-xl border font-mono-tabular text-sm font-bold transition-all ${
                  active
                    ? 'border-[#4EA8DE] bg-[#163650] text-white scale-[0.98] shadow-[0_0_20px_rgba(78,168,222,0.55)]'
                    : 'border-[#253142] bg-[#0F1620] text-[#94A3B8] hover:border-[#4EA8DE]/60'
                }`}
              >
                [{idx + 1}] NODE {code}
              </button>
            );
          })}
        </div>

        <div className="flex items-center justify-between pt-1">
          <span className="text-[11px] text-[#94A3B8]">
            Forgot the pulse order? Trigger your 1-use Icebreaker Spike to replay the trace.
          </span>
          <button
            type="button"
            disabled={phase !== 'input' || !peekAvailable}
            onClick={handleIcebreakerPeek}
            className="min-h-[38px] px-3 rounded-lg border border-[#E0A43E]/60 bg-[#231B10] text-xs font-bold text-[#F4D18C] disabled:opacity-35 shrink-0"
          >
            [P] Icebreaker Replay
          </button>
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// 15. HOLO-CIPHER CONCENTRIC RING LOCK (Coupled Rings + Keyboard [1/2/3] & [←/→]!)
// ============================================================================
export const HoloDecryptGame: React.FC<{
  onFinish: (won: boolean, score: number) => void;
  lore?: ResolvedEraCombatLore;
}> = ({ onFinish, lore }) => {
  const eraLore = lore ?? getEraCombatLore();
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
        window.setTimeout(
          () => onFinish(true, scoreHoloDecrypt(movesRef.current, timeRef.current)),
          350
        );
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
      <RunMeter label="Seconds" value={timeLeft} max={24}
        cue={timeLeft <= 6 ? 'Last few turns' : 'Inner ring moves two rings'} alert={timeLeft <= 6} />
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#243447] bg-[#0B141F] px-2.5 py-1 font-mono-tabular text-[10px]">
        <span className="text-[#7DD3FC] font-bold uppercase">
          Encrypted Cylinder: {eraLore.codeAgency}
        </span>
        <span className="text-[#E0A43E] uppercase">{eraLore.eraLabel}</span>
      </div>
      <div className="flex items-center justify-between font-mono-tabular text-xs">
        <span className="text-[#4EA8DE]">
          ALIGN ALL 3 RINGS TO 0° (12 O&apos;CLOCK) · MOVES: {moves}
        </span>
        <span className="text-[#E0A43E]">{timeLeft}S</span>
      </div>
      <div className="rounded-xl border border-[#253142] bg-[#080E16] p-3 flex flex-col items-center gap-1.5">
        <svg viewBox="0 0 210 210" className="w-44 h-44">
          <polygon points="105,4 98,17 112,17" fill="#4EBA87" />
          {[80, 56, 32].map((r, i) => {
            const aligned = rings[i] === 0;
            const isSel = selectedRing === i;
            return (
              <g key={r} transform={`rotate(${rings[i]} 105 105)`}>
                <circle
                  cx="105"
                  cy="105"
                  r={r}
                  fill="none"
                  stroke={aligned ? '#4EBA87' : isSel ? '#E0A43E' : '#4EA8DE'}
                  strokeWidth="8"
                  strokeDasharray="18 6"
                  opacity="0.8"
                />
                <circle cx="105" cy={105 - r} r="6.5" fill={aligned ? '#4EBA87' : '#E0A43E'} />
              </g>
            );
          })}
        </svg>
        <span className="text-[11px] font-mono-tabular text-[#7B8BA0] text-center">
          Tip: Inner ring is coupled to Middle ring — align Inner to 0° first, then Middle, then Outer!
        </span>
      </div>
      <div className="grid grid-cols-3 gap-2">
        {(['Outer', 'Middle', 'Inner'] as const).map((lbl, idx) => (
          <div
            key={lbl}
            className={`rounded-xl border p-2 space-y-1.5 ${
              selectedRing === idx ? 'border-[#E0A43E]/60 bg-[#181610]' : 'border-[#1E2A38] bg-[#0D151F]'
            }`}
          >
            <div
              className={`text-center font-mono-tabular text-[11px] ${
                rings[idx] === 0 ? 'text-[#4EBA87] font-bold' : 'text-[#94A3B8]'
              }`}
            >
              [{idx + 1}] {lbl}: {rings[idx]}°
            </div>
            <div className="grid grid-cols-2 gap-1">
              <button
                type="button"
                onClick={() => rotateRing(idx as 0 | 1 | 2, -1)}
                className="min-h-[40px] rounded-lg border border-[#253142] bg-[#15202D] text-xs font-bold text-white hover:border-[#E0A43E]"
              >
                -45°
              </button>
              <button
                type="button"
                onClick={() => rotateRing(idx as 0 | 1 | 2, 1)}
                className="min-h-[40px] rounded-lg border border-[#253142] bg-[#15202D] text-xs font-bold text-white hover:border-[#E0A43E]"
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
// 16. STARPORT FREIGHTER LOADMASTER (5x4 Grid + 5 Polyomino Shapes + Shielded 2x Bays!)
// ============================================================================
type CrateShapeId = 'single' | 'domino_h' | 'domino_v' | 'tri_h' | 'tri_v' | 'corner_l' | 'block_2x2';

const CRATE_OFFSETS: Record<CrateShapeId, Array<[number, number]>> = {
  single: [[0, 0]],
  domino_h: [
    [0, 0],
    [1, 0],
  ],
  domino_v: [
    [0, 0],
    [0, 1],
  ],
  tri_h: [
    [0, 0],
    [1, 0],
    [2, 0],
  ],
  tri_v: [
    [0, 0],
    [0, 1],
    [0, 2],
  ],
  corner_l: [
    [0, 0],
    [1, 0],
    [0, 1],
  ],
  block_2x2: [
    [0, 0],
    [1, 0],
    [0, 1],
    [1, 1],
  ],
};

const CRATE_LABELS: Record<CrateShapeId, string> = {
  single: '1×1 Compact Pod',
  domino_h: '2×1 Horizontal Crate',
  domino_v: '1×2 Vertical Crate',
  tri_h: '3×1 Long Bulkhead',
  tri_v: '1×3 Tall Pillar',
  corner_l: 'L-Bracket Conduit',
  block_2x2: '2×2 Heavy Container',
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
      const score = Math.min(100, 82 + nextMoves * 3 + nextBonus * 3);
      window.setTimeout(() => onFinish(true, score), 320);
    } else if (nextMoves <= 0) {
      doneRef.current = true;
      const won = count >= 12;
      playDatapadTone(won ? 'promote' : 'alert');
      window.setTimeout(() => onFinish(won, count * 6 + nextBonus * 2), 320);
    }
  };

  return (
    <div className="space-y-3" data-testid="cargo-smuggle-game">
      <RunMeter label="Packed" value={grid.filter(Boolean).length} max={TARGET_CELLS}
        cue={grid.filter(Boolean).length >= 12 ? 'Minimum met · aim for 14' : 'Need ' + (12 - grid.filter(Boolean).length) + ' more cells'} alert={movesLeft <= 2} />
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#243447] bg-[#0B141F] px-2.5 py-1 font-mono-tabular text-[10px]">
        <span className="text-[#7DD3FC] font-bold uppercase">
          Docking Bay: {eraLore.cantinaVenue}
        </span>
        <span className="text-[#E0A43E] uppercase">Broker: {eraLore.syndicateRivals[1]}</span>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 font-mono-tabular text-xs">
        <span className="text-[#4EBA87]">
          HOLD PACKED: {filledCount}/{TARGET_CELLS} CELLS · SHIELDED BAYS: +{shieldBonus}
        </span>
        <span className="text-[#E0A43E]">CRATES LEFT: {movesLeft}</span>
      </div>
      <div className="rounded-xl border border-[#233447] bg-[#08101A] p-3.5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono-tabular">
          <div className="space-x-2">
            <span className="text-[#38BDF8] font-bold">ACTIVE: {CRATE_LABELS[shape]}</span>
            <span className="text-[#94A3B8]">· NEXT: {CRATE_LABELS[nextShape]}</span>
          </div>
          <button
            type="button"
            onClick={rotatePiece}
            className="inline-flex items-center gap-1 rounded-lg border border-[#2C3A4F] bg-[#132030] px-2.5 py-1.5 text-[11px] font-semibold text-white hover:border-[#E0A43E]"
          >
            <RotateCw className="w-3.5 h-3.5" /> Rotate [R]
          </button>
        </div>

        <div className="grid grid-cols-5 gap-2 max-w-[320px] mx-auto">
          {grid.map((filled, idx) => {
            const isShieldBay = SHIELDED_SLOTS.has(idx);
            return (
              <button
                key={idx}
                type="button"
                onClick={() => placeAt(idx)}
                className={`h-12 rounded-lg border font-mono-tabular text-xs font-bold transition-all ${
                  filled
                    ? 'border-[#E0A43E] bg-[#2D210E] text-[#F4D18C] shadow-[inset_0_0_10px_rgba(224,164,62,0.3)]'
                    : isShieldBay
                      ? 'border-[#38BDF8]/60 bg-[#0D2233] text-[#7DD3FC] hover:border-[#38BDF8]'
                      : 'border-[#253142] bg-[#0E1824] text-[#64748B] hover:border-[#4EA8DE]'
                }`}
              >
                {filled ? 'CRATE' : isShieldBay ? '2×BAY' : `B${idx + 1}`}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
