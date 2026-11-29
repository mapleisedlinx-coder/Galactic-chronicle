import React, { useEffect, useRef, useState } from 'react';
import {
  Activity,
  Box,
  Cpu,
  Crosshair,
  Flame,
  Gauge,
  KeyRound,
  Orbit,
  Shield,
  Sparkles,
  Swords,
  Target,
  X,
  Zap,
} from 'lucide-react';
import type { MinigameType } from '../engine/types';
import { playDatapadTone } from '../engine/sound';

export interface ActiveMinigameConfig {
  mode: 'fun' | 'job' | 'crime' | 'escape';
  id: string;
  type: MinigameType;
  title: string;
  subtitle: string;
}

interface MinigameModalProps {
  config: ActiveMinigameConfig;
  onComplete: (result: { won: boolean; score: number }) => void;
  onCancel: () => void;
}

// ============================================================================
// 1. CORELLIAN SPIKE SABACC (Illustrated Holo-Table & Hexagonal Cards)
// ============================================================================
const SabaccGame: React.FC<{ onFinish: (won: boolean, score: number) => void }> = ({
  onFinish,
}) => {
  const drawCard = () => {
    const deck = [-6, -5, -4, -3, -2, -1, 1, 2, 3, 4, 5, 6];
    return deck[Math.floor(Math.random() * deck.length)];
  };

  const [hand, setHand] = useState<number[]>(() => [drawCard(), drawCard()]);
  const [dealerHand] = useState<number[]>(() => [drawCard(), drawCard()]);
  const [round, setRound] = useState(1);
  const [finished, setFinished] = useState(false);

  const playerTotal = hand.reduce((s, n) => s + n, 0);
  const dealerTotal = dealerHand.reduce((s, n) => s + n, 0);

  const conclude = (finalHand: number[]) => {
    if (finished) return;
    setFinished(true);
    const pTot = finalHand.reduce((s, n) => s + n, 0);
    const pDist = Math.abs(pTot);
    const dDist = Math.abs(dealerTotal);
    const won = pDist <= dDist;
    const score = Math.max(10, 100 - pDist * 14);
    playDatapadTone(won ? 'promote' : 'alert');
    window.setTimeout(() => onFinish(won, score), 950);
  };

  const handleDraw = () => {
    playDatapadTone('tap');
    const next = [...hand, drawCard()];
    setHand(next);
    if (round >= 3) conclude(next);
    else setRound((r) => r + 1);
  };

  const handleSwap = () => {
    playDatapadTone('tap');
    const next = [...hand];
    let worstIdx = 0;
    for (let i = 1; i < next.length; i++) {
      if (Math.abs(next[i]) > Math.abs(next[worstIdx])) worstIdx = i;
    }
    next[worstIdx] = drawCard();
    setHand(next);
    if (round >= 3) conclude(next);
    else setRound((r) => r + 1);
  };

  const renderHexCard = (val: number, idx: number, hidden = false) => {
    const isPos = val > 0;
    const stroke = hidden ? '#334155' : isPos ? '#38BDF8' : '#E0A43E';
    const fill = hidden ? '#0D131C' : isPos ? '#0D2234' : '#261B0E';
    const textCol = hidden ? '#64748B' : isPos ? '#7DD3FC' : '#F6D48F';
    return (
      <div key={`${idx}_${val}_${hidden}`} className="relative w-16 h-22 flex items-center justify-center">
        <svg viewBox="0 0 64 88" className="w-full h-full drop-shadow-[0_0_10px_rgba(224,164,62,0.18)]">
          <polygon
            points="14,2 50,2 62,16 62,72 50,86 14,86 2,72 2,16"
            fill={fill}
            stroke={stroke}
            strokeWidth="2.5"
          />
          <polygon
            points="17,8 47,8 56,18 56,70 47,80 17,80 8,70 8,18"
            fill="none"
            stroke={stroke}
            strokeOpacity="0.35"
            strokeWidth="1"
          />
          {!hidden && (
            <circle cx="32" cy="18" r="3" fill={stroke} fillOpacity="0.7" />
          )}
          <text
            x="32"
            y="50"
            textAnchor="middle"
            fill={textCol}
            fontSize="22"
            fontWeight="700"
            fontFamily="monospace"
          >
            {hidden ? '?' : val > 0 ? `+${val}` : `${val}`}
          </text>
          <text
            x="32"
            y="72"
            textAnchor="middle"
            fill={stroke}
            fontSize="8"
            fontFamily="monospace"
            opacity="0.8"
          >
            {hidden ? 'HIDDEN' : isPos ? 'CIRCLE' : 'STAVE'}
          </text>
        </svg>
      </div>
    );
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between text-xs text-[#94A3B8] font-mono-tabular">
        <span>Round {round} of 3</span>
        <span>Goal: Closest to 0 (Pure Sabacc)</span>
      </div>

      {/* Illustrated Sabacc Holo-Table */}
      <div className="relative rounded-2xl border border-[#2C3A4F] bg-gradient-to-b from-[#09151C] via-[#0B181F] to-[#081017] p-4 space-y-3 overflow-hidden">
        <div className="pointer-events-none absolute inset-0 opacity-20">
          <svg viewBox="0 0 360 180" className="w-full h-full">
            <ellipse cx="180" cy="90" rx="160" ry="74" fill="none" stroke="#4EBA87" strokeWidth="1.5" strokeDasharray="6 4" />
            <ellipse cx="180" cy="90" rx="115" ry="48" fill="none" stroke="#E0A43E" strokeWidth="1" />
          </svg>
        </div>

        {/* Dealer row */}
        <div className="relative flex items-center justify-between">
          <span className="text-[11px] font-mono-tabular uppercase text-[#94A3B8]">
            Cantina Dealer
          </span>
          <div className="flex items-center gap-1.5">
            {dealerHand.map((v, i) => renderHexCard(v, i, !finished))}
          </div>
        </div>

        <div className="border-t border-[#1E2E3B] my-1" />

        {/* Player hand */}
        <div className="relative space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-mono-tabular uppercase text-[#E0A43E]">
              Your Sabacc Staves
            </span>
            <span className="font-mono-tabular text-sm text-white">
              Sum:{' '}
              <strong className={playerTotal === 0 ? 'text-[#4EBA87]' : 'text-[#E0A43E]'}>
                {playerTotal > 0 ? `+${playerTotal}` : playerTotal}
              </strong>
            </span>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2">
            {hand.map((val, idx) => renderHexCard(val, idx, false))}
          </div>
        </div>
      </div>

      {finished ? (
        <div className="rounded-xl border border-[#E0A43E]/40 bg-[#171E28] p-3 text-sm text-center text-white">
          Dealer revealed <strong className="font-mono-tabular">{dealerTotal}</strong> vs your{' '}
          <strong className="font-mono-tabular">{playerTotal}</strong> —{' '}
          {Math.abs(playerTotal) <= Math.abs(dealerTotal) ? (
            <span className="text-[#4EBA87] font-bold">Pure Sabacc! You Win the Pot!</span>
          ) : (
            <span className="text-[#F2A0A5] font-bold">Dealer Takes the Hand</span>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-3 gap-2">
          <button
            type="button"
            onClick={handleDraw}
            className="min-h-[48px] rounded-xl border border-[#2C3A4F] bg-[#16202C] text-xs font-semibold text-white hover:border-[#E0A43E]"
          >
            Draw Card
          </button>
          <button
            type="button"
            onClick={handleSwap}
            className="min-h-[48px] rounded-xl border border-[#2C3A4F] bg-[#16202C] text-xs font-semibold text-white hover:border-[#E0A43E]"
          >
            Swap Worst
          </button>
          <button
            type="button"
            onClick={() => conclude(hand)}
            className="min-h-[48px] rounded-xl bg-[#E0A43E] text-xs font-bold text-[#0B0F14] hover:bg-[#EBBA61]"
          >
            Stand & Reveal
          </button>
        </div>
      )}
    </div>
  );
};

// ============================================================================
// 2. SMUGGLER / SWOOP 3-LANE EVASION RUN (Live Animated HTML5 Canvas!)
// ============================================================================
const SmugglerRunGame: React.FC<{ onFinish: (won: boolean, score: number) => void }> = ({
  onFinish,
}) => {
  const TOTAL_GATES = 6;
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [shipLane, setShipLane] = useState(1);
  const shipLaneRef = useRef(1);
  const [gate, setGate] = useState(1);
  const [shields, setShields] = useState(2);
  const shieldsRef = useRef(2);
  const gateRef = useRef(1);
  const doneRef = useRef(false);

  const setLane = (l: number) => {
    if (doneRef.current) return;
    shipLaneRef.current = l;
    setShipLane(l);
    playDatapadTone('tap');
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const stars = Array.from({ length: 42 }, () => ({
      x: Math.random() * 360,
      y: Math.random() * 220,
      spd: 1.5 + Math.random() * 3,
      sz: 1 + Math.random() * 1.5,
    }));

    let safeLane = Math.floor(Math.random() * 3);
    let obstacleY = -28;
    let shipX = 180;
    let flashRed = 0;
    let flashGreen = 0;
    let rafId = 0;

    const loop = () => {
      const W = canvas.width;
      const H = canvas.height;
      ctx.fillStyle = '#070B12';
      ctx.fillRect(0, 0, W, H);

      // Lane guides
      ctx.strokeStyle = 'rgba(78, 168, 222, 0.16)';
      ctx.lineWidth = 1;
      for (let i = 1; i <= 2; i++) {
        ctx.beginPath();
        ctx.moveTo((W / 3) * i, 0);
        ctx.lineTo((W / 3) * i, H);
        ctx.stroke();
      }

      // Starfield
      ctx.fillStyle = '#CBD5E1';
      for (const s of stars) {
        s.y += s.spd;
        if (s.y > H) {
          s.y = 0;
          s.x = Math.random() * W;
        }
        ctx.fillRect(s.x, s.y, s.sz, s.sz * 2.2);
      }

      // Move obstacle wave
      const speed = 2.6 + gateRef.current * 0.35;
      obstacleY += speed;

      // Draw hazards in the 2 unsafe lanes + green corridor in safe lane
      for (let lane = 0; lane < 3; lane++) {
        const cx = (W / 3) * lane + W / 6;
        if (lane === safeLane) {
          ctx.strokeStyle = 'rgba(78, 186, 135, 0.7)';
          ctx.lineWidth = 2;
          ctx.strokeRect(cx - 32, obstacleY - 12, 64, 24);
          ctx.fillStyle = 'rgba(78, 186, 135, 0.14)';
          ctx.fillRect(cx - 32, obstacleY - 12, 64, 24);
          ctx.fillStyle = '#7BE3B5';
          ctx.font = 'bold 10px monospace';
          ctx.textAlign = 'center';
          ctx.fillText('CLEAR', cx, obstacleY + 4);
        } else {
          // Asteroid / Laser Mine
          ctx.fillStyle = '#522228';
          ctx.strokeStyle = '#F07171';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(cx, obstacleY, 20, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#FF9C9C';
          ctx.beginPath();
          ctx.arc(cx - 5, obstacleY - 4, 5, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Smooth ship X interpolation
      const targetX = (W / 3) * shipLaneRef.current + W / 6;
      shipX += (targetX - shipX) * 0.28;
      const shipY = H - 36;

      // Engine thruster glow
      ctx.fillStyle = 'rgba(56, 189, 248, 0.85)';
      ctx.beginPath();
      ctx.moveTo(shipX - 7, shipY + 14);
      ctx.lineTo(shipX + 7, shipY + 14);
      ctx.lineTo(shipX, shipY + 26 + Math.random() * 8);
      ctx.closePath();
      ctx.fill();

      // Drawn Corellian freighter / starfighter sprite
      ctx.fillStyle = '#CBD5E1';
      ctx.strokeStyle = '#E0A43E';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(shipX, shipY - 20);
      ctx.lineTo(shipX + 18, shipY + 12);
      ctx.lineTo(shipX + 6, shipY + 15);
      ctx.lineTo(shipX - 6, shipY + 15);
      ctx.lineTo(shipX - 18, shipY + 12);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Cockpit canopy
      ctx.fillStyle = '#38BDF8';
      ctx.beginPath();
      ctx.ellipse(shipX, shipY - 2, 4, 7, 0, 0, Math.PI * 2);
      ctx.fill();

      // Collision / gate pass check
      if (obstacleY >= shipY - 12 && obstacleY <= shipY + 18 && !doneRef.current) {
        if (shipLaneRef.current === safeLane) {
          flashGreen = 10;
          if (gateRef.current >= TOTAL_GATES) {
            doneRef.current = true;
            playDatapadTone('promote');
            onFinish(true, 70 + shieldsRef.current * 15);
            return;
          }
          gateRef.current += 1;
          setGate(gateRef.current);
        } else {
          flashRed = 14;
          playDatapadTone('alert');
          shieldsRef.current -= 1;
          setShields(shieldsRef.current);
          if (shieldsRef.current <= 0) {
            doneRef.current = true;
            onFinish(false, (gateRef.current - 1) * 14);
            return;
          }
        }
        obstacleY = -28;
        safeLane = Math.floor(Math.random() * 3);
      } else if (obstacleY > H + 30) {
        obstacleY = -28;
        safeLane = Math.floor(Math.random() * 3);
      }

      if (flashRed > 0) {
        ctx.fillStyle = `rgba(240, 113, 113, ${flashRed * 0.025})`;
        ctx.fillRect(0, 0, W, H);
        flashRed -= 1;
      }
      if (flashGreen > 0) {
        ctx.fillStyle = `rgba(78, 186, 135, ${flashGreen * 0.02})`;
        ctx.fillRect(0, 0, W, H);
        flashGreen -= 1;
      }

      rafId = window.requestAnimationFrame(loop);
    };

    rafId = window.requestAnimationFrame(loop);
    return () => window.cancelAnimationFrame(rafId);
  }, [onFinish]);

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between font-mono-tabular text-xs text-[#94A3B8]">
        <span>Gate {gate}/{TOTAL_GATES}</span>
        <span className="text-[#4EBA87]">
          Shields: {'●'.repeat(Math.max(0, shields))}{'○'.repeat(Math.max(0, 2 - shields))}
        </span>
      </div>

      <canvas
        ref={canvasRef}
        width={360}
        height={210}
        className="w-full rounded-xl border border-[#253142] bg-[#070B12] block"
      />

      <div className="grid grid-cols-3 gap-2">
        {['Port', 'Center', 'Starboard'].map((label, idx) => (
          <button
            key={label}
            type="button"
            onClick={() => setLane(idx)}
            className={`min-h-[48px] rounded-xl border text-xs font-bold uppercase tracking-wider transition-all active:scale-95 ${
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
// 3. STARFIGHTER TARGETING COMPUTER (Live Canvas HUD + Moving Fighters!)
// ============================================================================
const StarfighterLockGame: React.FC<{ onFinish: (won: boolean, score: number) => void }> = ({
  onFinish,
}) => {
  const TARGET_GOAL = 5;
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [locked, setLocked] = useState(0);
  const lockedRef = useRef(0);
  const [timeLeft, setTimeLeft] = useState(14);
  const timeRef = useRef(14);
  const doneRef = useRef(false);
  const targetRef = useRef({ x: 180, y: 105, vx: 1.9, vy: 1.4, hitFlash: 0 });
  const laserRef = useRef<{ x: number; y: number; ttl: number } | null>(null);

  useEffect(() => {
    const id = window.setInterval(() => {
      timeRef.current -= 1;
      setTimeLeft(timeRef.current);
      if (timeRef.current <= 0) {
        window.clearInterval(id);
        if (!doneRef.current) {
          doneRef.current = true;
          onFinish(false, lockedRef.current * 16);
        }
      }
    }, 1000);
    return () => window.clearInterval(id);
  }, [onFinish]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let angle = 0;
    let rafId = 0;

    const loop = () => {
      const W = canvas.width;
      const H = canvas.height;
      angle += 0.04;
      ctx.fillStyle = '#070C10';
      ctx.fillRect(0, 0, W, H);

      // Perspective HUD trench grid
      ctx.strokeStyle = 'rgba(224, 164, 62, 0.16)';
      ctx.lineWidth = 1;
      for (let r = 30; r < 200; r += 40) {
        ctx.beginPath();
        ctx.arc(W / 2, H / 2, r, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.moveTo(0, H / 2);
      ctx.lineTo(W, H / 2);
      ctx.moveTo(W / 2, 0);
      ctx.lineTo(W / 2, H);
      ctx.stroke();

      // Update enemy starfighter position
      const t = targetRef.current;
      t.x += t.vx;
      t.y += t.vy;
      if (t.x < 36 || t.x > W - 36) t.vx *= -1;
      if (t.y < 36 || t.y > H - 36) t.vy *= -1;

      // Draw TIE-style hostile fighter silhouette
      ctx.save();
      ctx.translate(t.x, t.y);
      ctx.strokeStyle = '#F07171';
      ctx.fillStyle = '#1E1418';
      ctx.lineWidth = 2;
      // Left & right solar wings
      ctx.fillRect(-20, -14, 5, 28);
      ctx.strokeRect(-20, -14, 5, 28);
      ctx.fillRect(15, -14, 5, 28);
      ctx.strokeRect(15, -14, 5, 28);
      // Strut & cockpit ball
      ctx.beginPath();
      ctx.moveTo(-15, 0);
      ctx.lineTo(15, 0);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Rotating golden lock-on bracket
      ctx.rotate(angle);
      ctx.strokeStyle = '#E0A43E';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(0, 0, 26, 0, Math.PI * 0.45);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, 26, Math.PI, Math.PI * 1.45);
      ctx.stroke();
      ctx.restore();

      // Laser volley effect
      if (laserRef.current && laserRef.current.ttl > 0) {
        const l = laserRef.current;
        ctx.strokeStyle = '#4EBA87';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(20, H);
        ctx.lineTo(l.x, l.y);
        ctx.moveTo(W - 20, H);
        ctx.lineTo(l.x, l.y);
        ctx.stroke();
        ctx.fillStyle = 'rgba(224, 164, 62, 0.7)';
        ctx.beginPath();
        ctx.arc(l.x, l.y, 18 - l.ttl, 0, Math.PI * 2);
        ctx.fill();
        l.ttl -= 1;
      }

      rafId = window.requestAnimationFrame(loop);
    };

    rafId = window.requestAnimationFrame(loop);
    return () => window.cancelAnimationFrame(rafId);
  }, []);

  const handleCanvasTap = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (doneRef.current) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const scaleX = e.currentTarget.width / rect.width;
    const scaleY = e.currentTarget.height / rect.height;
    const x = (e.clientX - rect.left) * scaleX;
    const y = (e.clientY - rect.top) * scaleY;
    const t = targetRef.current;
    const dist = Math.hypot(x - t.x, y - t.y);
    laserRef.current = { x, y, ttl: 10 };

    if (dist <= 38) {
      playDatapadTone('tap');
      lockedRef.current += 1;
      setLocked(lockedRef.current);
      if (lockedRef.current >= TARGET_GOAL) {
        doneRef.current = true;
        playDatapadTone('promote');
        onFinish(true, Math.min(100, 68 + timeRef.current * 3));
        return;
      }
      // Respawn hostile at new vector
      t.x = 50 + Math.random() * 260;
      t.y = 45 + Math.random() * 120;
      const spd = 2.0 + lockedRef.current * 0.35;
      t.vx = (Math.random() > 0.5 ? 1 : -1) * spd;
      t.vy = (Math.random() > 0.5 ? 1 : -1) * (spd * 0.75);
    } else {
      playDatapadTone('alert');
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between font-mono-tabular text-xs text-[#94A3B8]">
        <span>Hostiles Destroyed: {locked}/{TARGET_GOAL}</span>
        <span className="text-[#E0A43E]">{timeLeft}s remaining</span>
      </div>
      <canvas
        ref={canvasRef}
        width={360}
        height={215}
        onClick={handleCanvasTap}
        className="w-full rounded-xl border border-[#2C3A4F] bg-[#070C10] cursor-crosshair block"
      />
      <p className="text-[11px] text-center text-[#94A3B8]">
        Tap directly on the weaving hostile starfighter to fire twin laser cannons!
      </p>
    </div>
  );
};

// ============================================================================
// 4. SLICER SECURITY OVERRIDE (Animated Holo-Circuit Matrix SVG)
// ============================================================================
const SlicerOverrideGame: React.FC<{ onFinish: (won: boolean, score: number) => void }> = ({
  onFinish,
}) => {
  const NODES = ['A7', 'C4', 'F9', 'X2'];
  const [sequence] = useState<number[]>(() =>
    Array.from({ length: 4 }, () => Math.floor(Math.random() * 4))
  );
  const [phase, setPhase] = useState<'showing' | 'input' | 'done'>('showing');
  const [litNode, setLitNode] = useState<number | null>(null);
  const [inputIdx, setInputIdx] = useState(0);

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
        const nextT = window.setTimeout(runStep, 230);
        timeouts.push(nextT);
      }, 450);
      timeouts.push(off);
    };

    const startT = window.setTimeout(runStep, 300);
    timeouts.push(startT);
    return () => timeouts.forEach((t) => window.clearTimeout(t));
  }, [phase, sequence]);

  const tapNode = (nodeIdx: number) => {
    if (phase !== 'input') return;
    setLitNode(nodeIdx);
    window.setTimeout(() => setLitNode(null), 180);

    if (nodeIdx === sequence[inputIdx]) {
      playDatapadTone('tap');
      const next = inputIdx + 1;
      setInputIdx(next);
      if (next >= sequence.length) {
        setPhase('done');
        playDatapadTone('promote');
        window.setTimeout(() => onFinish(true, 95), 400);
      }
    } else {
      setPhase('done');
      playDatapadTone('alert');
      window.setTimeout(() => onFinish(false, inputIdx * 20), 400);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between font-mono-tabular text-xs">
        <span className="text-[#4EA8DE]">
          {phase === 'showing'
            ? 'Scanning Cipher Traces...'
            : phase === 'input'
              ? `Repeat Sequence (${inputIdx}/${sequence.length})`
              : 'Signal Processed'}
        </span>
        <span className="text-[#94A3B8]">
          {sequence.map((s, i) => (i < inputIdx ? NODES[s] : '••')).join(' - ')}
        </span>
      </div>

      {/* Animated Holo-Circuit Core Visual */}
      <div className="relative rounded-2xl border border-[#233447] bg-[#080E16] p-4">
        <svg viewBox="0 0 320 96" className="w-full h-24 mb-3">
          <line x1="50" y1="22" x2="160" y2="48" stroke={litNode === 0 ? '#38BDF8' : '#1E2D3D'} strokeWidth="2.5" />
          <line x1="270" y1="22" x2="160" y2="48" stroke={litNode === 1 ? '#38BDF8' : '#1E2D3D'} strokeWidth="2.5" />
          <line x1="50" y1="74" x2="160" y2="48" stroke={litNode === 2 ? '#38BDF8' : '#1E2D3D'} strokeWidth="2.5" />
          <line x1="270" y1="74" x2="160" y2="48" stroke={litNode === 3 ? '#38BDF8' : '#1E2D3D'} strokeWidth="2.5" />
          <circle cx="160" cy="48" r="24" fill="#0B1926" stroke="#4EA8DE" strokeWidth="2" strokeDasharray="6 4" />
          <circle cx="160" cy="48" r="10" fill={litNode !== null ? '#38BDF8' : '#1E3A54'} />
          <text x="160" y="90" textAnchor="middle" fill="#64748B" fontSize="9" fontFamily="monospace">
            ENCRYPTION BUS :: {Math.round((inputIdx / sequence.length) * 100)}% BYPASSED
          </text>
        </svg>

        <div className="grid grid-cols-2 gap-3">
          {NODES.map((code, idx) => {
            const active = litNode === idx;
            return (
              <button
                key={code}
                type="button"
                disabled={phase !== 'input'}
                onClick={() => tapNode(idx)}
                className={`min-h-[64px] rounded-xl border font-mono-tabular text-base font-bold transition-all ${
                  active
                    ? 'border-[#4EA8DE] bg-[#163650] text-white scale-[0.98] shadow-[0_0_20px_rgba(78,168,222,0.55)]'
                    : 'border-[#253142] bg-[#0F1620] text-[#94A3B8] hover:border-[#4EA8DE]/60'
                }`}
              >
                NODE {code}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// 5. LIGHTSABER DUEL ARENA (Animated Glowing Plasma Blades SVG!)
// ============================================================================
const DUEL_ROUNDS = [
  { telegraph: 'Opponent raises for a heavy Overhead Cleave!', correct: 'soresu', stance: 'high' },
  { telegraph: 'Opponent locks into a tight Defensive Guard!', correct: 'makashi', stance: 'guard' },
  { telegraph: 'Opponent lunges with a reckless Flank Feint!', correct: 'djemso', stance: 'lunge' },
];

const LightsaberDuelGame: React.FC<{ onFinish: (won: boolean, score: number) => void }> = ({
  onFinish,
}) => {
  const [roundIdx, setRoundIdx] = useState(0);
  const [wins, setWins] = useState(0);
  const [clash, setClash] = useState<'none' | 'win' | 'hit'>('none');
  const [note, setNote] = useState<string | null>(null);
  const [seq] = useState(() =>
    Array.from({ length: 3 }, () => DUEL_ROUNDS[Math.floor(Math.random() * DUEL_ROUNDS.length)])
  );

  const pickForm = (form: string) => {
    const current = seq[roundIdx];
    const hit = form === current.correct;
    const nextWins = wins + (hit ? 1 : 0);
    setWins(nextWins);
    setClash(hit ? 'win' : 'hit');
    setNote(hit ? 'Clean counter-strike! Plasma sparks fly.' : 'Opponent slipped your guard!');
    playDatapadTone(hit ? 'tap' : 'alert');

    window.setTimeout(() => setClash('none'), 350);

    if (roundIdx + 1 >= seq.length) {
      const won = nextWins >= 2;
      window.setTimeout(() => {
        playDatapadTone(won ? 'promote' : 'alert');
        onFinish(won, nextWins * 33);
      }, 520);
    } else {
      setRoundIdx((r) => r + 1);
    }
  };

  const stance = seq[roundIdx].stance;

  return (
    <div className="space-y-3.5">
      <div className="flex items-center justify-between font-mono-tabular text-xs text-[#94A3B8]">
        <span>Exchange {roundIdx + 1} of 3</span>
        <span className="text-[#4EBA87]">Bouts Won: {wins}/3</span>
      </div>

      {/* Illustrated SVG Lightsaber Arena */}
      <div className="rounded-xl border border-[#2C3A4F] bg-gradient-to-b from-[#090E16] to-[#131926] p-3 overflow-hidden">
        <svg viewBox="0 0 340 120" className="w-full h-28">
          <defs>
            <filter id="glowBlue" x="-50%" y="-50%" width="200%" height="200%">
              <feGaussianBlur stdDeviation="3.5" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
            <filter id="glowRed" x="-50%" y="-50%" width="200%" height="200%">
              <feGaussianBlur stdDeviation="3.5" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>
          {/* Arena floor */}
          <line x1="20" y1="104" x2="320" y2="104" stroke="#253142" strokeWidth="2" />
          {/* Player Duelist (left) */}
          <circle cx="85" cy="48" r="10" fill="#4EA8DE" opacity="0.85" />
          <path d="M72 104 L85 60 L98 104 Z" fill="#1E3A54" stroke="#4EA8DE" strokeWidth="1.5" />
          {/* Player Cyan Lightsaber */}
          <line
            x1="96"
            y1="72"
            x2={clash === 'win' ? '188' : '156'}
            y2={clash === 'win' ? '44' : '30'}
            stroke="#38BDF8"
            strokeWidth="5"
            strokeLinecap="round"
            filter="url(#glowBlue)"
          />
          <line
            x1="96"
            y1="72"
            x2={clash === 'win' ? '188' : '156'}
            y2={clash === 'win' ? '44' : '30'}
            stroke="#FFFFFF"
            strokeWidth="2"
            strokeLinecap="round"
          />

          {/* Enemy Duelist (right) */}
          <circle cx="255" cy="48" r="10" fill="#F07171" opacity="0.85" />
          <path d="M242 104 L255 60 L268 104 Z" fill="#3B1A20" stroke="#F07171" strokeWidth="1.5" />
          {/* Enemy Crimson Lightsaber (changes angle by stance!) */}
          <line
            x1="244"
            y1="72"
            x2={stance === 'high' ? '200' : stance === 'lunge' ? '160' : '212'}
            y2={stance === 'high' ? '18' : stance === 'lunge' ? '66' : '38'}
            stroke="#EF4444"
            strokeWidth="5"
            strokeLinecap="round"
            filter="url(#glowRed)"
          />
          <line
            x1="244"
            y1="72"
            x2={stance === 'high' ? '200' : stance === 'lunge' ? '160' : '212'}
            y2={stance === 'high' ? '18' : stance === 'lunge' ? '66' : '38'}
            stroke="#FFFFFF"
            strokeWidth="2"
            strokeLinecap="round"
          />

          {/* Clash spark burst */}
          {clash !== 'none' && (
            <g transform="translate(170, 52)">
              <circle r="14" fill={clash === 'win' ? '#FDE047' : '#F87171'} opacity="0.65" />
              <circle r="6" fill="#FFFFFF" />
            </g>
          )}
        </svg>

        <div className="pt-2 border-t border-[#1E2937]">
          <div className="text-[10px] font-mono-tabular uppercase text-[#E0A43E]">Enemy Telegraph</div>
          <div className="text-sm font-semibold text-white">{seq[roundIdx].telegraph}</div>
          {note && <div className="text-xs text-[#94A3B8] mt-0.5">{note}</div>}
        </div>
      </div>

      <div className="space-y-2">
        <button
          type="button"
          onClick={() => pickForm('soresu')}
          className="w-full min-h-[46px] rounded-xl border border-[#253142] bg-[#16202C] px-4 text-left hover:border-[#4EA8DE]"
        >
          <div className="text-sm font-semibold text-white">Form III: Soresu Parry</div>
          <div className="text-[11px] text-[#94A3B8]">Counters Overhead Cleave</div>
        </button>
        <button
          type="button"
          onClick={() => pickForm('makashi')}
          className="w-full min-h-[46px] rounded-xl border border-[#253142] bg-[#16202C] px-4 text-left hover:border-[#E0A43E]"
        >
          <div className="text-sm font-semibold text-white">Form II: Makashi Feint</div>
          <div className="text-[11px] text-[#94A3B8]">Breaks Defensive Guard</div>
        </button>
        <button
          type="button"
          onClick={() => pickForm('djemso')}
          className="w-full min-h-[46px] rounded-xl border border-[#253142] bg-[#16202C] px-4 text-left hover:border-[#4EBA87]"
        >
          <div className="text-sm font-semibold text-white">Form V: Djem So Riposte</div>
          <div className="text-[11px] text-[#94A3B8]">Punishes Flank Feint</div>
        </button>
      </div>
    </div>
  );
};

// ============================================================================
// 6. HYPERDRIVE / KYBER CALIBRATION (Animated Reactor Core + Oscilloscope)
// ============================================================================
const HyperdriveCalibGame: React.FC<{ onFinish: (won: boolean, score: number) => void }> = ({
  onFinish,
}) => {
  const [stage, setStage] = useState(0);
  const [pos, setPos] = useState(15);
  const [hits, setHits] = useState(0);
  const dirRef = useRef(1);
  const doneRef = useRef(false);

  useEffect(() => {
    const id = window.setInterval(() => {
      setPos((p) => {
        const speed = 3.1 + stage * 0.9;
        let next = p + dirRef.current * speed;
        if (next >= 96) {
          next = 96;
          dirRef.current = -1;
        } else if (next <= 4) {
          next = 4;
          dirRef.current = 1;
        }
        return next;
      });
    }, 32);
    return () => window.clearInterval(id);
  }, [stage]);

  const lockDial = () => {
    if (doneRef.current) return;
    const inZone = pos >= 34 && pos <= 66;
    const nextHits = hits + (inZone ? 1 : 0);
    setHits(nextHits);
    playDatapadTone(inZone ? 'tap' : 'alert');

    if (stage + 1 >= 3) {
      doneRef.current = true;
      const won = nextHits >= 2;
      playDatapadTone(won ? 'promote' : 'alert');
      window.setTimeout(() => onFinish(won, nextHits * 33), 350);
    } else {
      setStage((s) => s + 1);
    }
  };

  const inSweet = pos >= 34 && pos <= 66;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between font-mono-tabular text-xs text-[#94A3B8]">
        <span>Coupling {stage + 1} of 3</span>
        <span className="text-[#4EBA87]">Aligned: {hits}/3</span>
      </div>

      {/* Animated Reactor Core SVG */}
      <div className="rounded-xl border border-[#253142] bg-[#080E16] p-3 flex flex-col items-center">
        <svg viewBox="0 0 220 96" className="w-56 h-24">
          <circle cx="110" cy="48" r="40" fill="none" stroke="#1E2E3E" strokeWidth="4" />
          <circle
            cx="110"
            cy="48"
            r="30"
            fill="none"
            stroke={inSweet ? '#4EBA87' : '#E0A43E'}
            strokeWidth="3"
            strokeDasharray="14 8"
            transform={`rotate(${pos * 3.6} 110 48)`}
          />
          <circle
            cx="110"
            cy="48"
            r="16"
            fill={inSweet ? 'rgba(78,186,135,0.35)' : 'rgba(224,164,62,0.22)'}
            stroke={inSweet ? '#4EBA87' : '#E0A43E'}
            strokeWidth="2"
          />
          <text x="110" y="52" textAnchor="middle" fill="#FFFFFF" fontSize="10" fontFamily="monospace" fontWeight="bold">
            {Math.round(pos)}%
          </text>
        </svg>

        <div className="relative h-10 w-full rounded-xl border border-[#2C3A4F] bg-[#0B1017] overflow-hidden mt-2">
          <div
            className="absolute top-0 bottom-0 bg-[#4EBA87]/25 border-x border-[#4EBA87]"
            style={{ left: '34%', width: '32%' }}
          />
          <div
            className="absolute top-1 bottom-1 w-2.5 rounded-sm bg-[#E0A43E] shadow-[0_0_12px_#E0A43E]"
            style={{ left: `calc(${pos}% - 5px)` }}
          />
        </div>
      </div>

      <button
        type="button"
        onClick={lockDial}
        className="w-full min-h-[50px] rounded-xl bg-[#E0A43E] text-sm font-bold text-[#0B0F14] hover:bg-[#EBBA61] active:scale-[0.98]"
      >
        LOCK FREQUENCY ({stage + 1}/3)
      </button>
    </div>
  );
};

// ============================================================================
// 7. DEJARIK HOLO-CHESS & SENATE DIPLOMACY (Illustrated Circular Holo-Board)
// ============================================================================
const TACTIC_PROMPTS = [
  { prompt: 'Rival opens with an Aggressive Brute Push (Savrip / Tariff Threat).', correct: 'flank', piece: 'SAVRIP' },
  { prompt: 'Rival stalls behind a Bureaucratic Shield Wall (Ngok / Filibuster).', correct: 'leverage', piece: 'NGOK' },
  { prompt: 'Rival attempts a Cunning Side-Flank Gambit (Strider / Backroom Deal).', correct: 'pressure', piece: 'STRIDER' },
];

const DiplomacyDejarikGame: React.FC<{ onFinish: (won: boolean, score: number) => void }> = ({
  onFinish,
}) => {
  const [roundIdx, setRoundIdx] = useState(0);
  const [wins, setWins] = useState(0);
  const [seq] = useState(() =>
    Array.from({ length: 3 }, (_, i) => TACTIC_PROMPTS[(i + Math.floor(Math.random() * 3)) % 3])
  );

  const pick = (move: string) => {
    const ok = move === seq[roundIdx].correct;
    const nextWins = wins + (ok ? 1 : 0);
    setWins(nextWins);
    playDatapadTone(ok ? 'tap' : 'alert');
    if (roundIdx + 1 >= seq.length) {
      const won = nextWins >= 2;
      window.setTimeout(() => {
        playDatapadTone(won ? 'promote' : 'alert');
        onFinish(won, nextWins * 33);
      }, 350);
    } else {
      setRoundIdx((r) => r + 1);
    }
  };

  return (
    <div className="space-y-3.5">
      <div className="flex items-center justify-between font-mono-tabular text-xs text-[#94A3B8]">
        <span>Move {roundIdx + 1} of 3</span>
        <span className="text-[#4EBA87]">Board Control: {wins}/3</span>
      </div>

      {/* Circular Dejarik Holo-Table SVG */}
      <div className="rounded-xl border border-[#2C3A4F] bg-[#09111A] p-3 space-y-2">
        <svg viewBox="0 0 320 110" className="w-full h-24">
          <ellipse cx="160" cy="68" rx="130" ry="34" fill="#0D2234" stroke="#38BDF8" strokeWidth="1.5" />
          <ellipse cx="160" cy="68" rx="84" ry="22" fill="none" stroke="#38BDF8" strokeOpacity="0.45" strokeDasharray="5 4" />
          <ellipse cx="160" cy="68" rx="34" ry="10" fill="rgba(56,189,248,0.18)" stroke="#38BDF8" />
          {/* Holographic rival piece */}
          <polygon points="160,14 142,58 178,58" fill="rgba(224,164,62,0.35)" stroke="#E0A43E" strokeWidth="1.5" />
          <text x="160" y="48" textAnchor="middle" fill="#F4D18C" fontSize="9" fontFamily="monospace" fontWeight="bold">
            {seq[roundIdx].piece}
          </text>
        </svg>
        <div className="text-sm font-semibold text-white text-center">{seq[roundIdx].prompt}</div>
      </div>

      <div className="space-y-2">
        <button
          type="button"
          onClick={() => pick('flank')}
          className="w-full min-h-[46px] rounded-xl border border-[#253142] bg-[#16202C] px-4 text-left hover:border-[#4EA8DE]"
        >
          <div className="text-sm font-semibold text-white">Agile Flank Counter</div>
          <div className="text-[11px] text-[#94A3B8]">Outmaneuvers Aggressive Brute Push</div>
        </button>
        <button
          type="button"
          onClick={() => pick('leverage')}
          className="w-full min-h-[46px] rounded-xl border border-[#253142] bg-[#16202C] px-4 text-left hover:border-[#E0A43E]"
        >
          <div className="text-sm font-semibold text-white">Coalition Leverage Play</div>
          <div className="text-[11px] text-[#94A3B8]">Shatters Bureaucratic Shield Wall</div>
        </button>
        <button
          type="button"
          onClick={() => pick('pressure')}
          className="w-full min-h-[46px] rounded-xl border border-[#253142] bg-[#16202C] px-4 text-left hover:border-[#4EBA87]"
        >
          <div className="text-sm font-semibold text-white">Direct Center Pressure</div>
          <div className="text-[11px] text-[#94A3B8]">Shuts down Cunning Side-Flank Gambit</div>
        </button>
      </div>
    </div>
  );
};

// ============================================================================
// 8. NEW: PODRACER / CANYON TRENCH BOOST (Live HTML5 Canvas!)
// ============================================================================
const PodraceBoostGame: React.FC<{ onFinish: (won: boolean, score: number) => void }> = ({
  onFinish,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [progress, setProgress] = useState(0);
  const [heat, setHeat] = useState(20);
  const boostingRef = useRef(false);
  const podLaneRef = useRef(1);
  const [lane, setLane] = useState(1);
  const doneRef = useRef(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let dist = 0;
    let curHeat = 20;
    let lastProg = 0;
    let lastHeat = 20;
    let rockLane = Math.floor(Math.random() * 3);
    let rockY = -20;
    let podX = 180;
    let rafId = 0;

    const loop = () => {
      const W = canvas.width;
      const H = canvas.height;
      // Canyon desert floor
      ctx.fillStyle = '#1C130E';
      ctx.fillRect(0, 0, W, H);
      // Canyon cliff walls
      ctx.fillStyle = '#3B2217';
      ctx.fillRect(0, 0, 26, H);
      ctx.fillRect(W - 26, 0, 26, H);

      const spd = boostingRef.current && curHeat < 95 ? 5.2 : 2.7;
      dist += spd * 0.25;
      curHeat = boostingRef.current ? Math.min(100, curHeat + 0.65) : Math.max(10, curHeat - 0.55);
      const nextProg = Math.min(100, Math.round(dist));
      const nextHeat = Math.round(curHeat);
      if (nextProg !== lastProg) { lastProg = nextProg; setProgress(nextProg); }
      if (nextHeat !== lastHeat) { lastHeat = nextHeat; setHeat(nextHeat); }

      if (dist >= 100 && !doneRef.current) {
        doneRef.current = true;
        playDatapadTone('promote');
        onFinish(true, 92);
        return;
      }

      // Canyon boulder obstacle
      rockY += spd;
      const rockX = 46 + rockLane * ((W - 92) / 2);
      ctx.fillStyle = '#6B3D28';
      ctx.strokeStyle = '#E0A43E';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(rockX, rockY, 18, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Smooth podracer position
      const targetX = 46 + podLaneRef.current * ((W - 92) / 2);
      podX += (targetX - podX) * 0.26;
      const podY = H - 36;

      // Twin engines
      ctx.fillStyle = '#CBD5E1';
      ctx.fillRect(podX - 18, podY - 26, 8, 22);
      ctx.fillRect(podX + 10, podY - 26, 8, 22);
      // Purple energy binder
      ctx.strokeStyle = '#C084FC';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(podX - 10, podY - 15);
      ctx.lineTo(podX + 10, podY - 15);
      ctx.stroke();
      // Cockpit pod
      ctx.fillStyle = '#E0A43E';
      ctx.fillRect(podX - 6, podY + 4, 12, 14);
      // Thruster flames
      ctx.fillStyle = boostingRef.current ? '#38BDF8' : '#FB923C';
      ctx.fillRect(podX - 16, podY - 4, 4, boostingRef.current ? 16 : 8);
      ctx.fillRect(podX + 12, podY - 4, 4, boostingRef.current ? 16 : 8);

      // Collision check
      if (Math.abs(rockY - (podY - 8)) < 20 && rockLane === podLaneRef.current && !doneRef.current) {
        doneRef.current = true;
        playDatapadTone('alert');
        onFinish(false, Math.round(dist * 0.7));
        return;
      }

      if (rockY > H + 25) {
        rockY = -22;
        rockLane = Math.floor(Math.random() * 3);
      }

      rafId = window.requestAnimationFrame(loop);
    };

    rafId = window.requestAnimationFrame(loop);
    return () => window.cancelAnimationFrame(rafId);
  }, [onFinish]);

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between font-mono-tabular text-xs">
        <span className="text-[#4EBA87]">Track: {progress}%</span>
        <span className={heat > 80 ? 'text-[#F07171]' : 'text-[#E0A43E]'}>Turbine Heat: {heat}%</span>
      </div>
      <canvas ref={canvasRef} width={360} height={200} className="w-full rounded-xl border border-[#3C2B22] block" />
      <div className="grid grid-cols-4 gap-2">
        {['Left', 'Mid', 'Right'].map((lbl, idx) => (
          <button
            key={lbl}
            type="button"
            onClick={() => {
              podLaneRef.current = idx;
              setLane(idx);
              playDatapadTone('tap');
            }}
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
          onMouseDown={() => (boostingRef.current = true)}
          onMouseUp={() => (boostingRef.current = false)}
          onMouseLeave={() => (boostingRef.current = false)}
          onTouchStart={() => (boostingRef.current = true)}
          onTouchEnd={() => (boostingRef.current = false)}
          className="min-h-[46px] rounded-xl bg-[#38BDF8] text-xs font-bold text-[#07111A] active:scale-95"
        >
          BOOST
        </button>
      </div>
    </div>
  );
};

// ============================================================================
// 9. NEW: MED-BAY BACTA SURGERY (Live ECG Canvas + Trauma Node Triage!)
// ============================================================================
const BactaSurgeryGame: React.FC<{ onFinish: (won: boolean, score: number) => void }> = ({
  onFinish,
}) => {
  const ecgRef = useRef<HTMLCanvasElement | null>(null);
  const [nodes, setNodes] = useState([
    { id: 0, label: 'Cardiac Valve', x: 110, y: 44, stable: false },
    { id: 1, label: 'Neural Conduit', x: 215, y: 34, stable: false },
    { id: 2, label: 'Bacta Lung Seal', x: 165, y: 82, stable: false },
    { id: 3, label: 'Cybernetic Spine', x: 255, y: 78, stable: false },
  ]);
  const [timeLeft, setTimeLeft] = useState(11);
  const doneRef = useRef(false);

  useEffect(() => {
    const id = window.setInterval(() => {
      setTimeLeft((t) => {
        if (t <= 1) {
          window.clearInterval(id);
          if (!doneRef.current) {
            doneRef.current = true;
            onFinish(false, 30);
          }
          return 0;
        }
        return t - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [onFinish]);

  useEffect(() => {
    const c = ecgRef.current;
    if (!c) return;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    let t = 0;
    let raf = 0;
    const draw = () => {
      t += 0.14;
      ctx.fillStyle = '#071315';
      ctx.fillRect(0, 0, c.width, c.height);
      ctx.strokeStyle = '#4EBA87';
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let x = 0; x < c.width; x += 3) {
        const phase = (x * 0.06 + t) % (Math.PI * 2);
        const spike = phase > 2.8 && phase < 3.4 ? Math.sin((phase - 2.8) * 10) * 18 : Math.sin(phase) * 2;
        const y = c.height / 2 - spike;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
      raf = window.requestAnimationFrame(draw);
    };
    raf = window.requestAnimationFrame(draw);
    return () => window.cancelAnimationFrame(raf);
  }, []);

  const stabilize = (id: number) => {
    if (doneRef.current) return;
    playDatapadTone('tap');
    setNodes((prev) => {
      const next = prev.map((n) => (n.id === id ? { ...n, stable: true } : n));
      if (next.every((n) => n.stable) && !doneRef.current) {
        doneRef.current = true;
        playDatapadTone('promote');
        window.setTimeout(() => onFinish(true, 94), 350);
      }
      return next;
    });
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between font-mono-tabular text-xs">
        <span className="text-[#4EBA87]">
          Stabilized: {nodes.filter((n) => n.stable).length}/{nodes.length}
        </span>
        <span className="text-[#E0A43E]">Vitals Window: {timeLeft}s</span>
      </div>
      <canvas ref={ecgRef} width={340} height={48} className="w-full rounded-lg border border-[#1E3B35] block" />
      <div className="rounded-xl border border-[#233834] bg-[#081316] p-3">
        <svg viewBox="0 0 340 116" className="w-full h-28">
          <rect x="20" y="14" width="300" height="88" rx="12" fill="none" stroke="#1E3B35" strokeDasharray="4 4" />
          <line x1="60" y1="58" x2="280" y2="58" stroke="#183430" strokeWidth="2" />
          {nodes.map((n) => (
            <g
              key={n.id}
              onClick={() => stabilize(n.id)}
              className="cursor-pointer"
            >
              <circle
                cx={n.x}
                cy={n.y}
                r="17"
                fill={n.stable ? 'rgba(78,186,135,0.28)' : 'rgba(240,113,113,0.32)'}
                stroke={n.stable ? '#4EBA87' : '#F07171'}
                strokeWidth="2.5"
              />
              <text x={n.x} y={n.y + 3} textAnchor="middle" fill="#FFFFFF" fontSize="9" fontFamily="monospace">
                {n.stable ? 'OK' : 'FIX'}
              </text>
            </g>
          ))}
        </svg>
        <p className="text-[11px] text-center text-[#94A3B8]">
          Tap all crimson trauma nodes to apply bacta micro-sutures!
        </p>
      </div>
    </div>
  );
};

// ============================================================================
// 10. NEW: SMUGGLER'S HOLD CARGO PACKER (Visual Hull Blueprint Grid)
// ============================================================================
const CargoSmuggleGame: React.FC<{ onFinish: (won: boolean, score: number) => void }> = ({
  onFinish,
}) => {
  const [grid, setGrid] = useState<boolean[]>(() => Array(16).fill(false));
  const [pieceSize, setPieceSize] = useState<number>(2);
  const [movesLeft, setMovesLeft] = useState(9);
  const doneRef = useRef(false);

  const filledCount = grid.filter(Boolean).length;

  const placeAt = (idx: number) => {
    if (doneRef.current || grid[idx]) return;
    const next = [...grid];
    next[idx] = true;
    if (pieceSize === 2) {
      const right = idx % 4 < 3 && !next[idx + 1] ? idx + 1 : idx + 4 < 16 && !next[idx + 4] ? idx + 4 : -1;
      if (right >= 0) next[right] = true;
    }
    playDatapadTone('tap');
    setGrid(next);
    const nextMoves = movesLeft - 1;
    setMovesLeft(nextMoves);
    setPieceSize(Math.random() > 0.35 ? 2 : 1);

    const count = next.filter(Boolean).length;
    if (count >= 12) {
      doneRef.current = true;
      playDatapadTone('promote');
      window.setTimeout(() => onFinish(true, 90), 350);
    } else if (nextMoves <= 0) {
      doneRef.current = true;
      playDatapadTone('alert');
      window.setTimeout(() => onFinish(false, count * 6), 350);
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between font-mono-tabular text-xs">
        <span className="text-[#4EBA87]">Bay Packed: {filledCount}/12 crates</span>
        <span className="text-[#E0A43E]">Moves Left: {movesLeft}</span>
      </div>
      <div className="rounded-xl border border-[#233447] bg-[#08101A] p-3 space-y-2">
        <div className="text-[11px] font-mono-tabular text-[#4EA8DE] text-center">
          Next Crate Size: {pieceSize === 2 ? 'DOUBLE (2-Cell)' : 'SINGLE (1-Cell)'} — Tap an empty bay slot
        </div>
        <div className="grid grid-cols-4 gap-2 max-w-[240px] mx-auto">
          {grid.map((filled, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => placeAt(idx)}
              className={`h-12 rounded-lg border font-mono-tabular text-xs font-bold transition-all ${
                filled
                  ? 'border-[#E0A43E] bg-[#2D210E] text-[#F4D18C] shadow-[inset_0_0_10px_rgba(224,164,62,0.3)]'
                  : 'border-[#253142] bg-[#0E1824] text-[#475569] hover:border-[#4EA8DE]'
              }`}
            >
              {filled ? 'BOX' : `${idx + 1}`}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// 11. NEW: HOLO-CIPHER CONCENTRIC RING LOCK (Interactive Rotating Vault SVG)
// ============================================================================
const HoloDecryptGame: React.FC<{ onFinish: (won: boolean, score: number) => void }> = ({
  onFinish,
}) => {
  const [rings, setRings] = useState<[number, number, number]>(() => [
    (Math.floor(Math.random() * 5) + 1) * 45,
    (Math.floor(Math.random() * 5) + 1) * 45,
    (Math.floor(Math.random() * 5) + 1) * 45,
  ]);
  const [timeLeft, setTimeLeft] = useState(16);
  const doneRef = useRef(false);

  useEffect(() => {
    const id = window.setInterval(() => {
      setTimeLeft((t) => {
        if (t <= 1) {
          window.clearInterval(id);
          if (!doneRef.current) {
            doneRef.current = true;
            onFinish(false, 25);
          }
          return 0;
        }
        return t - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [onFinish]);

  const rotateRing = (idx: 0 | 1 | 2) => {
    if (doneRef.current) return;
    playDatapadTone('tap');
    setRings((prev) => {
      const next: [number, number, number] = [...prev] as [number, number, number];
      next[idx] = (next[idx] + 45) % 360;
      if (next[0] === 0 && next[1] === 0 && next[2] === 0 && !doneRef.current) {
        doneRef.current = true;
        playDatapadTone('promote');
        window.setTimeout(() => onFinish(true, 95), 350);
      }
      return next;
    });
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between font-mono-tabular text-xs">
        <span className="text-[#4EA8DE]">Align all 3 notches to 12 o&apos;clock</span>
        <span className="text-[#E0A43E]">{timeLeft}s</span>
      </div>
      <div className="rounded-xl border border-[#253142] bg-[#080E16] p-3 flex justify-center">
        <svg viewBox="0 0 200 200" className="w-44 h-44">
          {/* Top target marker */}
          <polygon points="100,4 94,16 106,16" fill="#4EBA87" />
          {[78, 54, 30].map((r, i) => {
            const aligned = rings[i] === 0;
            return (
              <g key={r} transform={`rotate(${rings[i]} 100 100)`}>
                <circle
                  cx="100"
                  cy="100"
                  r={r}
                  fill="none"
                  stroke={aligned ? '#4EBA87' : '#4EA8DE'}
                  strokeWidth="8"
                  strokeDasharray="18 6"
                  opacity="0.7"
                />
                <circle cx="100" cy={100 - r} r="6" fill={aligned ? '#4EBA87' : '#E0A43E'} />
              </g>
            );
          })}
        </svg>
      </div>
      <div className="grid grid-cols-3 gap-2">
        {(['Outer', 'Middle', 'Inner'] as const).map((lbl, idx) => (
          <button
            key={lbl}
            type="button"
            onClick={() => rotateRing(idx as 0 | 1 | 2)}
            className={`min-h-[46px] rounded-xl border text-xs font-bold ${
              rings[idx] === 0
                ? 'border-[#4EBA87] bg-[#102920] text-[#7BE3B5]'
                : 'border-[#253142] bg-[#15202D] text-white hover:border-[#E0A43E]'
            }`}
          >
            Rotate {lbl}
          </button>
        ))}
      </div>
    </div>
  );
};

// ============================================================================
// 12. NEW: FORCE TELEKINESIS BALANCE (Live Canvas Physics!)
// ============================================================================
const ForceTelekinesisGame: React.FC<{ onFinish: (won: boolean, score: number) => void }> = ({
  onFinish,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [focusPct, setFocusPct] = useState(0);
  const orbRef = useRef({ x: 180, vx: 0.8 });
  const doneRef = useRef(false);

  const nudge = (dir: number) => {
    orbRef.current.vx += dir * 2.2;
    playDatapadTone('tap');
  };

  useEffect(() => {
    const c = canvasRef.current;
    if (!c) return;
    const ctx = c.getContext('2d');
    if (!ctx) return;

    let focus = 0;
    let lastFocus = 0;
    let ticks = 0;
    let raf = 0;
    const loop = () => {
      ticks += 1;
      const W = c.width;
      const H = c.height;
      ctx.fillStyle = '#070E16';
      ctx.fillRect(0, 0, W, H);

      // Force aura focus ring
      const inRing = Math.abs(orbRef.current.x - W / 2) <= 52;
      ctx.strokeStyle = inRing ? '#4EBA87' : '#E0A43E';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(W / 2, H / 2, 52, 0, Math.PI * 2);
      ctx.stroke();

      // Turbulence
      orbRef.current.vx += (Math.sin(ticks * 0.05) * 0.14) + ((Math.random() - 0.5) * 0.25);
      orbRef.current.vx *= 0.96;
      orbRef.current.x = Math.max(24, Math.min(W - 24, orbRef.current.x + orbRef.current.vx));

      // Floating kyber monolith
      ctx.fillStyle = '#38BDF8';
      ctx.shadowColor = '#38BDF8';
      ctx.shadowBlur = 14;
      ctx.beginPath();
      ctx.moveTo(orbRef.current.x, H / 2 - 22);
      ctx.lineTo(orbRef.current.x + 16, H / 2);
      ctx.lineTo(orbRef.current.x, H / 2 + 22);
      ctx.lineTo(orbRef.current.x - 16, H / 2);
      ctx.closePath();
      ctx.fill();
      ctx.shadowBlur = 0;

      if (inRing) focus += 0.65;
      else focus = Math.max(0, focus - 0.25);
      const nextFocus = Math.min(100, Math.round(focus));
      if (nextFocus !== lastFocus) { lastFocus = nextFocus; setFocusPct(nextFocus); }

      if (focus >= 100 && !doneRef.current) {
        doneRef.current = true;
        playDatapadTone('promote');
        onFinish(true, 96);
        return;
      }
      if (ticks > 520 && !doneRef.current) {
        doneRef.current = true;
        playDatapadTone('alert');
        onFinish(false, Math.round(focus));
        return;
      }

      raf = window.requestAnimationFrame(loop);
    };
    raf = window.requestAnimationFrame(loop);
    return () => window.cancelAnimationFrame(raf);
  }, [onFinish]);

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between font-mono-tabular text-xs">
        <span className="text-[#4EA8DE]">Hold the Kyber Monolith Centered</span>
        <span className="text-[#4EBA87]">Attunement: {focusPct}%</span>
      </div>
      <canvas ref={canvasRef} width={360} height={165} className="w-full rounded-xl border border-[#233447] block" />
      <div className="grid grid-cols-2 gap-3">
        <button
          type="button"
          onClick={() => nudge(-1)}
          className="min-h-[48px] rounded-xl border border-[#2C3A4F] bg-[#14202E] text-xs font-bold text-white hover:border-[#4EA8DE]"
        >
          ← Force Pull Left
        </button>
        <button
          type="button"
          onClick={() => nudge(1)}
          className="min-h-[48px] rounded-xl border border-[#2C3A4F] bg-[#14202E] text-xs font-bold text-white hover:border-[#4EA8DE]"
        >
          Force Push Right →
        </button>
      </div>
    </div>
  );
};

// ============================================================================
// 13. NEW: CANTINA BLASTER QUICKDRAW STANDOFF (Animated Neon SVG Reflex!)
// ============================================================================
const CantinaQuickdrawGame: React.FC<{ onFinish: (won: boolean, score: number) => void }> = ({
  onFinish,
}) => {
  const [phase, setPhase] = useState<'wait' | 'draw' | 'done'>('wait');
  const [msg, setMsg] = useState('Hold steady... wait for the neon DRAW flash!');
  const drawAtRef = useRef<number>(0);
  const doneRef = useRef(false);

  useEffect(() => {
    const delay = 1400 + Math.floor(Math.random() * 2200);
    const t = window.setTimeout(() => {
      if (doneRef.current) return;
      drawAtRef.current = performance.now();
      setPhase('draw');
      setMsg('DRAW! FIRE NOW!');
      playDatapadTone('alert');
    }, delay);
    return () => window.clearTimeout(t);
  }, []);

  const fire = () => {
    if (doneRef.current) return;
    doneRef.current = true;
    setPhase('done');
    if (phase === 'wait') {
      setMsg('Jumped the gun! Misfired before the signal.');
      playDatapadTone('alert');
      window.setTimeout(() => onFinish(false, 15), 700);
      return;
    }
    const ms = Math.round(performance.now() - drawAtRef.current);
    const won = ms <= 680;
    setMsg(won ? `Lightning draw in ${ms}ms! Target neutralized.` : `Too slow (${ms}ms) — rival beat you to the draw.`);
    playDatapadTone(won ? 'promote' : 'alert');
    window.setTimeout(() => onFinish(won, Math.max(20, 100 - Math.floor(ms / 10))), 750);
  };

  return (
    <div className="space-y-3.5">
      <div className="rounded-xl border border-[#3B262B] bg-gradient-to-b from-[#130D14] to-[#0B0F17] p-3">
        <svg viewBox="0 0 340 115" className="w-full h-28">
          <rect x="115" y="10" width="110" height="22" rx="4" fill="#1F1224" stroke={phase === 'draw' ? '#4EBA87' : '#E0A43E'} strokeWidth="1.5" />
          <text x="170" y="25" textAnchor="middle" fill={phase === 'draw' ? '#7BE3B5' : '#F4D18C'} fontSize="11" fontFamily="monospace" fontWeight="bold">
            {phase === 'draw' ? '!! DRAW !!' : 'STANDOFF'}
          </text>
          {/* Left gunslinger */}
          <circle cx="75" cy="56" r="9" fill="#4EA8DE" />
          <rect x="66" y="68" width="18" height="34" rx="4" fill="#1B354D" />
          {/* Right rival */}
          <circle cx="265" cy="56" r="9" fill="#F07171" />
          <rect x="256" y="68" width="18" height="34" rx="4" fill="#421C22" />
          {phase === 'draw' && (
            <line x1="88" y1="78" x2="252" y2="78" stroke="#E0A43E" strokeWidth="2" strokeDasharray="6 4" />
          )}
        </svg>
        <p className="text-xs text-center font-semibold text-white pt-1">{msg}</p>
      </div>
      <button
        type="button"
        onClick={fire}
        className={`w-full min-h-[54px] rounded-xl text-sm font-bold uppercase tracking-wider transition-all active:scale-95 ${
          phase === 'draw'
            ? 'bg-[#4EBA87] text-[#07140E] shadow-[0_0_24px_rgba(78,186,135,0.5)]'
            : 'bg-[#261A1E] border border-[#5A2B32] text-[#F4A6A6]'
        }`}
      >
        {phase === 'draw' ? 'FIRE BLASTER!' : 'HOLD... WAIT FOR FLASH'}
      </button>
    </div>
  );
};

// ============================================================================
// MAIN MINIGAME MODAL CONTAINER
// ============================================================================
export const MinigameModal: React.FC<MinigameModalProps> = ({
  config,
  onComplete,
  onCancel,
}) => {
  const iconMap: Record<MinigameType, React.ReactNode> = {
    sabacc: <Sparkles className="w-5 h-5 text-[#E0A43E]" />,
    smuggler_run: <Zap className="w-5 h-5 text-[#4EBA87]" />,
    starfighter_lock: <Crosshair className="w-5 h-5 text-[#E0A43E]" />,
    slicer_override: <Cpu className="w-5 h-5 text-[#4EA8DE]" />,
    lightsaber_duel: <Swords className="w-5 h-5 text-[#F4A6A6]" />,
    hyperdrive_calib: <Shield className="w-5 h-5 text-[#4EBA87]" />,
    diplomacy_senate: <Sparkles className="w-5 h-5 text-[#4EA8DE]" />,
    podrace_boost: <Gauge className="w-5 h-5 text-[#FB923C]" />,
    bacta_surgery: <Activity className="w-5 h-5 text-[#4EBA87]" />,
    cargo_smuggle: <Box className="w-5 h-5 text-[#E0A43E]" />,
    holo_decrypt: <KeyRound className="w-5 h-5 text-[#4EA8DE]" />,
    force_telekinesis: <Orbit className="w-5 h-5 text-[#38BDF8]" />,
    cantina_pazaak: <Target className="w-5 h-5 text-[#F07171]" />,
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="minigame-modal-title"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/85 sm:p-6"
    >
      <div className="w-full max-w-md max-h-[92dvh] overflow-y-auto rounded-t-2xl sm:rounded-2xl border border-[#2C3A4F] bg-[#111720] p-5 text-[#E6EDF5] shadow-2xl space-y-4">
        <div className="flex items-start justify-between gap-3 border-b border-[#1E2937] pb-3.5">
          <div className="flex items-start gap-2.5 min-w-0">
            <div className="mt-0.5 shrink-0">{iconMap[config.type] ?? <Flame className="w-5 h-5 text-[#E0A43E]" />}</div>
            <div className="min-w-0">
              <div className="font-mono-tabular text-[11px] uppercase tracking-wider text-[#E0A43E]">
                {config.mode === 'job'
                  ? 'Duty Minigame'
                  : config.mode === 'crime'
                    ? 'Underworld Heist'
                    : config.mode === 'escape'
                      ? 'Prison Breakout Override'
                      : 'Holo-Minigame'}
              </div>
              <h2
                id="minigame-modal-title"
                className="font-display text-xl font-bold tracking-wide text-white leading-snug"
              >
                {config.title}
              </h2>
              <p className="text-xs text-[#94A3B8] mt-0.5">{config.subtitle}</p>
            </div>
          </div>
          <button
            type="button"
            aria-label="Abort minigame"
            onClick={onCancel}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg text-[#94A3B8] hover:bg-[#19222E] hover:text-white shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {config.type === 'sabacc' && <SabaccGame onFinish={(won, score) => onComplete({ won, score })} />}
        {config.type === 'smuggler_run' && <SmugglerRunGame onFinish={(won, score) => onComplete({ won, score })} />}
        {config.type === 'starfighter_lock' && <StarfighterLockGame onFinish={(won, score) => onComplete({ won, score })} />}
        {config.type === 'slicer_override' && <SlicerOverrideGame onFinish={(won, score) => onComplete({ won, score })} />}
        {config.type === 'lightsaber_duel' && <LightsaberDuelGame onFinish={(won, score) => onComplete({ won, score })} />}
        {config.type === 'hyperdrive_calib' && <HyperdriveCalibGame onFinish={(won, score) => onComplete({ won, score })} />}
        {config.type === 'diplomacy_senate' && <DiplomacyDejarikGame onFinish={(won, score) => onComplete({ won, score })} />}
        {config.type === 'podrace_boost' && <PodraceBoostGame onFinish={(won, score) => onComplete({ won, score })} />}
        {config.type === 'bacta_surgery' && <BactaSurgeryGame onFinish={(won, score) => onComplete({ won, score })} />}
        {config.type === 'cargo_smuggle' && <CargoSmuggleGame onFinish={(won, score) => onComplete({ won, score })} />}
        {config.type === 'holo_decrypt' && <HoloDecryptGame onFinish={(won, score) => onComplete({ won, score })} />}
        {config.type === 'force_telekinesis' && <ForceTelekinesisGame onFinish={(won, score) => onComplete({ won, score })} />}
        {config.type === 'cantina_pazaak' && <CantinaQuickdrawGame onFinish={(won, score) => onComplete({ won, score })} />}
      </div>
    </div>
  );
};
