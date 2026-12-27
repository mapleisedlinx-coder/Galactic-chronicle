import { RunMeter } from '../RunMeter';
import { createSingleFireGuard, describeToleranceBand } from '../../../engine/minigames/runtime';
import React from 'react';
import { useEffect, useRef, useState } from 'react';
import { createTractorEscapeState, scoreTractorEscape, stepTractorEscapeState } from '../../../engine/minigameLogic';
import { getEraCombatLore, type ResolvedEraCombatLore } from '../../../engine/eraLoreProfile';
import { playDatapadTone } from '../../../engine/sound';
import {
  createStarfield,
  drawGlowBolt,
  drawHoloScanlinesAndBrackets,
  drawPlayerStarfighterSprite,
  drawSpaceBackdrop,
} from '../shared';

// ============================================================================
// 21. TRACTOR BEAM BREAKOUT (Star Destroyer Gravity Well Escape)
// ============================================================================
export const TractorEscapeGame: React.FC<{
  onFinish: (won: boolean, score: number) => void;
  lore?: ResolvedEraCombatLore;
}> = ({ onFinish, lore }) => {
  const eraLore = lore ?? getEraCombatLore();
  const [st, setSt] = useState(() => createTractorEscapeState());
  const stRef = useRef(st);
  stRef.current = st;
  const doneRef = useRef(false);
  const guardRef = useRef(createSingleFireGuard());
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const pulseRef = useRef<{ kind: 'boost' | 'overload' | 'vent' | null; ttl: number }>({
    kind: null,
    ttl: 0,
  });
  const shipXRef = useRef(128);

  const commit = (next: ReturnType<typeof createTractorEscapeState>) => {
    setSt(next);
    if (next.finished && !doneRef.current && guardRef.current.tryFire()) {
      doneRef.current = true;
      playDatapadTone(next.won ? 'victory' : 'alert');
      window.setTimeout(() => onFinish(next.won, scoreTractorEscape(next)), 650);
    }
  };

  const doAction = (action: 'boost' | 'vent' | 'overload_emitter') => {
    if (doneRef.current || stRef.current.finished) return;
    if (action === 'boost') {
      playDatapadTone(stRef.current.overheated ? 'hazard' : 'hyperspace');
      pulseRef.current = { kind: 'boost', ttl: 0.35 };
    } else if (action === 'vent') {
      playDatapadTone('train');
      pulseRef.current = { kind: 'vent', ttl: 0.35 };
    } else {
      playDatapadTone(stRef.current.overboostCharge >= 50 ? 'laser' : 'hazard');
      pulseRef.current = { kind: 'overload', ttl: 0.4 };
    }
    commit(stepTractorEscapeState(stRef.current, action));
  };

  const handleQuickPlay = () => {
    if (doneRef.current || stRef.current.finished) return;
    let cur = stRef.current;
    let guard = 0;
    while (!cur.finished && guard < 40) {
      if (cur.overboostCharge >= 50 && cur.emittersRemaining > 0) {
        cur = stepTractorEscapeState(cur, 'overload_emitter');
      } else if (cur.overheated || cur.heat >= 70) {
        cur = stepTractorEscapeState(cur, 'vent');
      } else {
        cur = stepTractorEscapeState(cur, 'boost');
      }
      guard += 1;
    }
    commit(cur);
  };

  const handleCanvasPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (doneRef.current || stRef.current.finished) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const cx = ((e.clientX - rect.left) / rect.width) * canvas.width;
    const cy = ((e.clientY - rect.top) / rect.height) * canvas.height;
    const H = canvas.height;

    // Check left Star Destroyer emitter nodes
    const emitterCoords: Array<[number, number]> = [
      [62, H / 2 - 34],
      [82, H / 2],
      [62, H / 2 + 34],
    ];
    const hitEmitter = emitterCoords.some(
      ([ex, ey], idx) => idx < stRef.current.emittersRemaining && Math.hypot(cx - ex, cy - ey) <= 24
    );
    if (hitEmitter && stRef.current.overboostCharge >= 50) {
      doAction('overload_emitter');
      return;
    }
    if (cx <= shipXRef.current + 12) {
      doAction('vent');
    } else {
      doAction('boost');
    }
  };

  // Passive tractor drag tick every 900ms so player feels continuous gravity pull
  useEffect(() => {
    const id = window.setInterval(() => {
      if (doneRef.current || stRef.current.finished) return;
      commit(stepTractorEscapeState(stRef.current, 'coast'));
    }, 900);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (doneRef.current) return;
      const k = e.key.toLowerCase();
      if (e.key === ' ' || k === 'w' || e.key === 'ArrowUp') {
        e.preventDefault();
        doAction('boost');
      } else if (k === 'v' || k === 'r') {
        doAction('vent');
      } else if (k === 'e' || k === 'f') {
        doAction('overload_emitter');
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const stars = createStarfield(canvas.width, canvas.height, 60);
    let t = 0;
    let last = performance.now();
    let raf = 0;

    const loop = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
      last = now;
      t += dt;
      const cur = stRef.current;
      const W = canvas.width;
      const H = canvas.height;

      for (const s of stars) {
        s.x -= (24 + (cur.distance / 100) * 85) * dt;
        if (s.x < 0) {
          s.x = W;
          s.y = Math.random() * H;
        }
      }

      drawSpaceBackdrop(ctx, W, H, stars, t, [56, 189, 248], [168, 85, 247]);

      // Star Destroyer prow on left edge
      ctx.save();
      const hullGrad = ctx.createLinearGradient(0, 20, 108, H - 20);
      hullGrad.addColorStop(0, '#475569');
      hullGrad.addColorStop(0.5, '#1E293B');
      hullGrad.addColorStop(1, '#0F172A');
      ctx.fillStyle = hullGrad;
      ctx.strokeStyle = '#64748B';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(0, 12);
      ctx.lineTo(108, H / 2);
      ctx.lineTo(0, H - 12);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Dreadnought hull trenches
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.3)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, H / 2);
      ctx.lineTo(106, H / 2);
      ctx.moveTo(0, H / 2 - 42);
      ctx.lineTo(66, H / 2 - 14);
      ctx.moveTo(0, H / 2 + 42);
      ctx.lineTo(66, H / 2 + 14);
      ctx.stroke();

      // 3 Tractor Emitter Nodes on prow
      const emitterCoords = [
        [62, H / 2 - 34],
        [82, H / 2],
        [62, H / 2 + 34],
      ];
      const ionReady = cur.overboostCharge >= 50 && cur.emittersRemaining > 0;
      emitterCoords.forEach(([ex, ey], idx) => {
        const alive = idx < cur.emittersRemaining;
        if (alive && ionReady) {
          ctx.strokeStyle = `rgba(224, 164, 62, ${0.45 + 0.35 * Math.sin(t * 7 + idx)})`;
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.arc(ex, ey, 11 + Math.sin(t * 6) * 2, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.fillStyle = alive ? (ionReady ? '#E0A43E' : '#A855F7') : '#1E293B';
        ctx.strokeStyle = alive ? '#E9D5FF' : '#475569';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(ex, ey, 6.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      });
      ctx.restore();

      // Player ship position mapped from distance 0..100
      const shipX = 128 + (cur.distance / 100) * (W - 178);
      shipXRef.current = shipX;
      const shipY = H / 2 + Math.sin(t * 4.5) * 6;

      // Tractor beam gravity cone
      if (cur.emittersRemaining > 0) {
        const beamGrad = ctx.createLinearGradient(82, H / 2, shipX, shipY);
        beamGrad.addColorStop(0, `rgba(168, 85, 247, ${0.14 + cur.emittersRemaining * 0.11})`);
        beamGrad.addColorStop(1, 'rgba(56, 189, 248, 0.06)');
        ctx.fillStyle = beamGrad;
        ctx.beginPath();
        ctx.moveTo(82, H / 2 - 18);
        ctx.lineTo(shipX + 12, shipY - 26);
        ctx.lineTo(shipX + 12, shipY + 26);
        ctx.lineTo(82, H / 2 + 18);
        ctx.closePath();
        ctx.fill();

        // Animated gravity ripple rings moving inward toward destroyer
        ctx.strokeStyle = 'rgba(192, 132, 252, 0.45)';
        ctx.lineWidth = 1.5;
        for (let i = 0; i < 4; i++) {
          const frac = ((i * 0.25 - t * 0.65) % 1 + 1) % 1;
          const rx = 92 + frac * (shipX - 92);
          const ry = 12 + frac * 14;
          ctx.beginPath();
          ctx.ellipse(rx, H / 2, 4, ry, 0, 0, Math.PI * 2);
          ctx.stroke();
        }
      }

      // Escape jump threshold line on right
      ctx.strokeStyle = '#4EBA87';
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 4]);
      ctx.beginPath();
      ctx.moveTo(W - 44, 14);
      ctx.lineTo(W - 44, H - 14);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = '#7BE3B5';
      ctx.font = 'bold 9px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('JUMP', W - 24, H / 2 - 4);
      ctx.fillText('LINE', W - 24, H / 2 + 8);

      // Ion Overload beam pulse
      if (pulseRef.current.ttl > 0) {
        pulseRef.current.ttl = Math.max(0, pulseRef.current.ttl - dt);
        if (pulseRef.current.kind === 'overload') {
          drawGlowBolt(ctx, shipX - 14, shipY, 78, H / 2, '#38BDF8', 5);
        } else if (pulseRef.current.kind === 'vent') {
          ctx.strokeStyle = 'rgba(125, 211, 252, 0.55)';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(shipX, shipY, 26 + (0.35 - pulseRef.current.ttl) * 40, 0, Math.PI * 2);
          ctx.stroke();
        }
      }

      // Draw Player Freighter rotated right (+90 deg)
      drawPlayerStarfighterSprite(
        ctx,
        shipX,
        shipY,
        0.95,
        pulseRef.current.kind === 'boost' && pulseRef.current.ttl > 0,
        Math.PI / 2
      );

      // Subtle touch guidance prompt
      ctx.fillStyle = 'rgba(203, 213, 225, 0.72)';
      ctx.font = 'bold 9px monospace';
      ctx.textAlign = 'right';
      ctx.fillText('TAP AHEAD: BOOST · TAP SHIP: VENT · TAP EMITTER: ION', W - 12, H - 10);

      drawHoloScanlinesAndBrackets(
        ctx,
        W,
        H,
        cur.overheated ? 'rgba(240, 113, 113, 0.55)' : 'rgba(56, 189, 248, 0.35)'
      );
      raf = window.requestAnimationFrame(loop);
    };

    raf = window.requestAnimationFrame(loop);
    return () => window.cancelAnimationFrame(raf);
  }, []);

  const thermal = describeToleranceBand(st.heat, 35, 25, 40);
  return (
    <div className="space-y-3" data-testid="tractor-escape-game">
      <RunMeter
        label="Escape"
        value={st.distance}
        max={100}
        symbol={st.overheated ? '!' : thermal.symbol}
        phaseLabel={st.overheated ? 'LOCKOUT' : st.heat >= 75 ? 'OVERHEAT' : 'SAFE'}
        cue={st.overheated || st.heat > 80 ? 'Vent now' : st.emittersRemaining ? 'Overload the emitters' : 'Clear to boost'}
        alert={st.heat > 80}
      />
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#243447] bg-[#0B141F] px-2.5 py-1 font-mono-tabular text-[10px]">
        <span className="text-[#F4A6A6] font-bold uppercase">
          Tractor Well: {eraLore.tractorShip}
        </span>
        <span className="text-[#7DD3FC] uppercase">Vessel: {eraLore.allied.starfighter}</span>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 font-mono-tabular text-xs">
        <span className="text-[#4EBA87]">
          SEPARATION: {Math.round(st.distance)}% · EMITTERS: {st.emittersRemaining}/3
        </span>
        <span className={st.overheated || st.heat >= 80 ? 'text-[#F07171] font-bold' : 'text-[#E0A43E]'}>
          {thermal.symbol} HEAT: {st.heat}% {st.overheated ? '· LOCKOUT' : ''}
        </span>
        <div className="flex items-center gap-2">
          <span className="text-[#38BDF8]">ION: {st.overboostCharge}%</span>
          <button
            type="button"
            disabled={st.finished}
            onClick={handleQuickPlay}
            className="min-h-[28px] rounded-md border border-[#38BDF8]/50 bg-[#0D2131] px-2 text-[10px] font-bold uppercase text-[#7DD3FC] hover:border-[#38BDF8] disabled:opacity-40"
          >
            Quick Play
          </button>
        </div>
      </div>

      <canvas
        ref={canvasRef}
        width={560}
        height={258}
        onPointerDown={handleCanvasPointerDown}
        className="w-full rounded-xl border border-[#2C3A4F] bg-[#04080F] block touch-none cursor-pointer"
      />

      <div className="text-xs text-center text-[#CBD5E1] font-medium">{st.lastEventNote}</div>

      <div className="grid grid-cols-3 gap-2">
        <button
          type="button"
          disabled={st.finished || st.overheated}
          onClick={() => doAction('boost')}
          className="min-h-[46px] rounded-xl bg-[#4EBA87] text-xs font-bold text-[#07140E] hover:bg-[#5FD09B] disabled:opacity-35 active:scale-95"
        >
          [Space] Burn Thrusters
        </button>
        <button
          type="button"
          disabled={st.finished}
          onClick={() => doAction('vent')}
          className="min-h-[46px] rounded-xl border border-[#38BDF8]/60 bg-[#0E2233] text-xs font-bold text-[#7DD3FC] hover:border-[#38BDF8] disabled:opacity-35 active:scale-95"
        >
          [V] Vent Coolant
        </button>
        <button
          type="button"
          disabled={st.finished || st.overboostCharge < 50 || st.emittersRemaining <= 0}
          onClick={() => doAction('overload_emitter')}
          className="min-h-[46px] rounded-xl bg-[#E0A43E] text-xs font-bold text-[#0B0F14] hover:bg-[#EBBA61] disabled:opacity-35 active:scale-95"
        >
          [E] Ion Emitter (50%)
        </button>
      </div>
    </div>
  );
};
