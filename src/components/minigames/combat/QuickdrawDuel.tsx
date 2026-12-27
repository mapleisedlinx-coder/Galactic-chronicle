import { RunMeter } from '../RunMeter';
import React from 'react';
import { useEffect, useRef, useState } from 'react';
import { getEraCombatLore, type ResolvedEraCombatLore } from '../../../engine/eraLoreProfile';
import { playDatapadTone } from '../../../engine/sound';
import { drawGlowBolt, drawHoloScanlinesAndBrackets, prefersReducedMotion } from '../shared';
import {
  drawTatooineDesertBackdrop,
  spawnBurstParticles,
  updateAndDrawCombatVfx,
  type CombatParticle,
  type CombatShockwave,
  type FloatingCanvasCallout,
} from '../combatCanvasShared';

// ============================================================================
// 7. OUTER RIM QUICKDRAW STANDOFF (Best-of-3 + Decoy Twitch Fake-Outs + Canvas Arena)
// ============================================================================
export const QuickdrawDuelGame: React.FC<{
  onFinish: (won: boolean, score: number) => void;
  lore?: ResolvedEraCombatLore;
}> = ({ onFinish, lore }) => {
  const eraLore = lore ?? getEraCombatLore();
  const rivalName = eraLore.syndicateRivals[0];
  const [bout, setBout] = useState(1);
  const [playerWins, setPlayerWins] = useState(0);
  const [rivalWins, setRivalWins] = useState(0);
  const [phase, setPhase] = useState<'wait' | 'twitch' | 'draw' | 'between' | 'done'>('wait');
  const [msg, setMsg] = useState(`Bout 1/3 at ${eraLore.cantinaVenue}: Drag from Holster to ${rivalName} on !! DRAW !!`);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const phaseRef = useRef(phase);
  phaseRef.current = phase;
  const boutRef = useRef(bout);
  boutRef.current = bout;
  const drawAtRef = useRef<number>(0);
  const reactionSumRef = useRef<number>(0);
  const doneRef = useRef(false);

  const aimDragRef = useRef<{
    active: boolean;
    x: number;
    y: number;
    startX: number;
    startY: number;
  }>({ active: false, x: 95, y: 120, startX: 95, startY: 120 });

  const vfxRef = useRef<{
    bolts: Array<{ x1: number; y1: number; x2: number; y2: number; color: string; ttl: number }>;
    particles: CombatParticle[];
    shockwaves: CombatShockwave[];
    callouts: FloatingCanvasCallout[];
  }>({ bolts: [], particles: [], shockwaves: [], callouts: [] });

  // A feint is still part of the same wait. Keep its DRAW timer alive.
  const waitingForSignal = phase === 'wait' || phase === 'twitch';
  useEffect(() => {
    if (!waitingForSignal) return;
    const willTwitch = bout >= 2 || Math.random() < 0.65;
    const twitchDelay = 750 + Math.floor(Math.random() * 650);
    const drawDelay = (willTwitch ? twitchDelay + 750 : 1000) + Math.floor(Math.random() * 1100);
    const timers: number[] = [];

    if (willTwitch) {
      timers.push(
        window.setTimeout(() => {
          if (doneRef.current) return;
          setPhase('twitch');
          setMsg(`Bout ${bout}/3: RIVAL SHOULDER TWITCH (DECOY — HOLD FIRE!)`);
          playDatapadTone('tap');
        }, twitchDelay)
      );
    }

    timers.push(
      window.setTimeout(() => {
        if (doneRef.current) return;
        drawAtRef.current = performance.now();
        setPhase('draw');
        setMsg(`Bout ${bout}/3: !! DRAW !! DRAG OR TAP RIVAL TO FIRE!`);
        playDatapadTone('confirm');
      }, drawDelay)
    );

    return () => timers.forEach((t) => window.clearTimeout(t));
  }, [waitingForSignal, bout]);

  const fire = (deadeyePrecision = false) => {
    if (doneRef.current || phase === 'between' || phase === 'done') return;

    let roundWon = false;
    let feedback = '';
    const cW = canvasRef.current?.width ?? 560;
    const cH = canvasRef.current?.height ?? 240;
    const leftX = cW * 0.2;
    const rightX = cW * 0.8;
    const midY = cH * 0.56;

    if (phase === 'wait' || phase === 'twitch') {
      feedback =
        phase === 'twitch'
          ? `Bout ${bout}: Baited by ${rivalName}'s decoy twitch! Point lost.`
          : `Bout ${bout}: Jumped the signal before DRAW! Point lost.`;
      vfxRef.current.bolts.push({ x1: rightX, y1: midY, x2: leftX, y2: midY, color: '#F07171', ttl: 0.25 });
      spawnBurstParticles(vfxRef.current.particles, leftX, midY, '#F07171', 12, 95);
      playDatapadTone('hazard');
    } else {
      const ms = Math.round(performance.now() - drawAtRef.current);
      const bonusMs = deadeyePrecision ? 85 : 0;
      const limitMs = Math.max(460, 740 - (bout - 1) * 65) + bonusMs;
      roundWon = ms <= limitMs;
      if (roundWon) reactionSumRef.current += Math.max(120, ms - bonusMs);
      feedback = roundWon
        ? `Bout ${bout}: ${deadeyePrecision ? 'DEADEYE AIM' : 'Quickdraw'} (${ms}ms vs ${limitMs}ms)!`
        : `Bout ${bout}: ${ms}ms — ${rivalName} beat your draw (limit ${limitMs}ms).`;

      if (roundWon) {
        vfxRef.current.bolts.push({ x1: leftX + 6, y1: midY, x2: rightX, y2: midY, color: eraLore.allied.boltColor, ttl: 0.26 });
        spawnBurstParticles(vfxRef.current.particles, rightX, midY, '#FDE047', 16, 115);
        vfxRef.current.callouts.push({
          x: rightX,
          y: midY - 36,
          vy: -24,
          text: deadeyePrecision ? 'DEADEYE!' : `${ms}MS!`,
          color: '#7BE3B5',
          life: 0.85,
          maxLife: 0.85,
        });
      } else {
        vfxRef.current.bolts.push({ x1: rightX, y1: midY, x2: leftX, y2: midY, color: '#F07171', ttl: 0.26 });
        spawnBurstParticles(vfxRef.current.particles, leftX, midY, '#F07171', 12, 95);
      }
      playDatapadTone(roundWon ? 'duel' : 'hit');
    }

    const nextPW = playerWins + (roundWon ? 1 : 0);
    const nextRW = rivalWins + (roundWon ? 0 : 1);
    setPlayerWins(nextPW);
    setRivalWins(nextRW);
    setMsg(feedback);

    if (nextPW >= 2 || nextRW >= 2) {
      doneRef.current = true;
      setPhase('done');
      const won = nextPW >= 2;
      const avgMs = Math.round(reactionSumRef.current / Math.max(1, nextPW));
      const score = won
        ? Math.min(100, Math.max(76, 106 - Math.floor(avgMs / 16)))
        : 30 + nextPW * 20;
      playDatapadTone(won ? 'victory' : 'alert');
      window.setTimeout(() => onFinish(won, score), 800);
    } else {
      setPhase('between');
      window.setTimeout(() => {
        setBout((b) => b + 1);
        setPhase('wait');
        setMsg(`Bout ${bout + 1}/3: Hold steady in holster — drag to rival on !! DRAW !!`);
      }, 850);
    }
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        if (!e.repeat) fire(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  // 60fps Tatooine Quickdraw Canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const reduced = prefersReducedMotion();
    let time = 0;
    let last = performance.now();
    let raf = 0;

    const loop = (now: number) => {
      const dt = reduced ? 0.016 : Math.min(0.05, Math.max(0.001, (now - last) / 1000));
      last = now;
      time += dt;

      const W = canvas.width;
      const H = canvas.height;
      const p = phaseRef.current;
      const vfx = vfxRef.current;

      drawTatooineDesertBackdrop(ctx, W, H, time);

      // Standoff Signal Banner
      const bannerCol = p === 'draw' ? '#4EBA87' : p === 'twitch' ? '#FB923C' : '#E0A43E';
      ctx.fillStyle = 'rgba(15, 10, 18, 0.88)';
      ctx.strokeStyle = bannerCol;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.roundRect(W / 2 - 96, 10, 192, 26, 6);
      ctx.fill();
      ctx.stroke();

      ctx.font = 'bold 11px monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = p === 'draw' ? '#7BE3B5' : p === 'twitch' ? '#FDBA74' : '#F4D18C';
      ctx.fillText(
        p === 'draw' ? '!! DRAW NOW !!' : p === 'twitch' ? '?? DECOY TWITCH ??' : `STANDOFF BOUT ${boutRef.current}`,
        W / 2,
        27
      );

      // Helper to paint shaded outlaw gunslinger silhouette with cape & holster
      const paintGunslinger = (
        gx: number,
        facing: 1 | -1,
        primaryHex: string,
        rimHex: string,
        cloakDark: string,
        twitching: boolean
      ) => {
        const footY = H - 30;
        const bob = Math.sin(time * 3.1 + (facing === 1 ? 0 : 1.8)) * 1.4;
        const capeSway = Math.sin(time * 4.2 + (facing === 1 ? 0.5 : 2.2)) * 5;
        ctx.save();
        ctx.translate(gx, footY);
        ctx.scale(facing, 1);

        // Soft cast shadow on desert sand
        ctx.fillStyle = 'rgba(12, 6, 4, 0.55)';
        ctx.beginPath();
        ctx.ellipse(-4, 2, 30, 8, 0, 0, Math.PI * 2);
        ctx.fill();

        // Flowing windblown poncho / duster tail
        const cloakG = ctx.createLinearGradient(-28, -74, 18, 0);
        cloakG.addColorStop(0, rimHex);
        cloakG.addColorStop(0.28, primaryHex);
        cloakG.addColorStop(1, cloakDark);
        ctx.fillStyle = cloakG;
        ctx.beginPath();
        ctx.moveTo(-8, -64 + bob);
        ctx.lineTo(-28 - capeSway, -6);
        ctx.lineTo(-10, -2);
        ctx.lineTo(14, -4);
        ctx.lineTo(16, -46 + bob);
        ctx.lineTo(10, -64 + bob);
        ctx.closePath();
        ctx.fill();

        // Armored boots & stance legs
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(-10, -22, 7, 22);
        ctx.fillRect(4, -22, 7, 22);
        ctx.strokeStyle = rimHex;
        ctx.globalAlpha = 0.4;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(11, -22);
        ctx.lineTo(11, 0);
        ctx.stroke();
        ctx.globalAlpha = 1;

        // Leather gunbelt & glowing buckle + holstered blaster
        ctx.fillStyle = '#291a12';
        ctx.fillRect(-12, -32 + bob, 26, 6);
        ctx.fillStyle = '#fbbf24';
        ctx.fillRect(3, -31 + bob, 5, 4);
        // Blaster pistol at ready / twitching hip hand
        const handLift = twitching ? -9 : 0;
        ctx.fillStyle = '#cbd5e1';
        ctx.fillRect(8, -28 + bob + handLift, twitching ? 18 : 11, 4);
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(8, -25 + bob + handLift, 5, 6);

        // Broad-shouldered poncho drape
        ctx.fillStyle = primaryHex;
        ctx.beginPath();
        ctx.moveTo(-16, -50 + bob);
        ctx.quadraticCurveTo(0, -68 + bob, 16, -50 + bob);
        ctx.lineTo(18, -32 + bob);
        ctx.lineTo(-18, -32 + bob);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = rimHex;
        ctx.lineWidth = 1.3;
        ctx.stroke();

        // Head, shadowy scarf & wide outlaw hat / bounty helm
        ctx.fillStyle = '#0f172a';
        ctx.beginPath();
        ctx.arc(0, -70 + bob, 9.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = rimHex;
        ctx.fillRect(1, -72 + bob, 6, 2.4);

        // Outlaw wide-brimmed hat silhouette with rim highlight
        ctx.fillStyle = cloakDark;
        ctx.beginPath();
        ctx.ellipse(0, -77 + bob, 19, 4.5, -0.06, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(-9, -77 + bob);
        ctx.lineTo(-6, -90 + bob);
        ctx.lineTo(6, -89 + bob);
        ctx.lineTo(9, -77 + bob);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = rimHex;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(-18, -77 + bob);
        ctx.lineTo(18, -79 + bob);
        ctx.stroke();

        ctx.restore();
      };

      // Left Gunslinger (Player)
      const lx = W * 0.2;
      paintGunslinger(lx, 1, '#1e3a5f', '#7dd3fc', '#0b1626', p === 'draw');

      // Right Gunslinger (Rival) + Target Bullseye Zone
      const twitchOffset = p === 'twitch' ? -6 : 0;
      const rx = W * 0.8 + twitchOffset;
      const ry = H * 0.56;
      paintGunslinger(rx, -1, '#4c1d24', '#fca5a5', '#1d0a0d', p === 'twitch' || p === 'draw');

      // Deadeye Aiming Ring on Rival when DRAW is active
      if (p === 'draw') {
        ctx.strokeStyle = '#4EBA87';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(rx, ry, 28 + Math.sin(time * 12) * 3.5, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Active Drag-Draw Vector
      if (aimDragRef.current.active) {
        drawGlowBolt(
          ctx,
          aimDragRef.current.startX,
          aimDragRef.current.startY,
          aimDragRef.current.x,
          aimDragRef.current.y,
          '#38BDF8',
          2.6
        );
        ctx.strokeStyle = '#7DD3FC';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.arc(aimDragRef.current.x, aimDragRef.current.y, 14, 0, Math.PI * 2);
        ctx.stroke();
      }

      for (let i = vfx.bolts.length - 1; i >= 0; i--) {
        const b = vfx.bolts[i];
        b.ttl -= dt;
        if (b.ttl <= 0) {
          vfx.bolts.splice(i, 1);
          continue;
        }
        drawGlowBolt(ctx, b.x1, b.y1, b.x2, b.y2, b.color, 5);
      }

      updateAndDrawCombatVfx(ctx, dt, vfx.particles, vfx.shockwaves, vfx.callouts);
      drawHoloScanlinesAndBrackets(ctx, W, H, 'rgba(224, 164, 62, 0.38)');
      raf = window.requestAnimationFrame(loop);
    };

    raf = window.requestAnimationFrame(loop);
    return () => window.cancelAnimationFrame(raf);
  }, []);

  const toPos = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) * e.currentTarget.width) / Math.max(1, rect.width),
      y: ((e.clientY - rect.top) * e.currentTarget.height) / Math.max(1, rect.height),
    };
  };

  const handleCanvasDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    const pos = toPos(e);
    aimDragRef.current = { active: true, x: pos.x, y: pos.y, startX: pos.x, startY: pos.y };
  };

  const handleCanvasMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!aimDragRef.current.active) return;
    const pos = toPos(e);
    aimDragRef.current.x = pos.x;
    aimDragRef.current.y = pos.y;
  };

  const handleCanvasUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!aimDragRef.current.active) return;
    const pos = toPos(e);
    aimDragRef.current.active = false;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    const targetX = e.currentTarget.width * 0.8;
    const targetY = e.currentTarget.height * 0.56;
    const deadeye = Math.hypot(pos.x - targetX, pos.y - targetY) <= 52;
    fire(deadeye);
  };

  const quickResolveQuickdraw = () => {
    if (doneRef.current) return;
    doneRef.current = true;
    const won = Math.random() < 0.72;
    playDatapadTone(won ? 'victory' : 'alert');
    onFinish(won, won ? 84 : 38);
  };

  return (
    <div className="space-y-3" data-testid="quickdraw-duel-game">
      <RunMeter label="Bouts" value={playerWins} max={2}
        cue={phase === 'draw' ? 'DRAW · Fire now' : phase === 'twitch' ? 'Feint · wait' : rivalWins === 1 ? 'Match point for rival' : 'Watch for DRAW'} alert={phase === 'twitch'} />
      <div className="flex flex-wrap items-center justify-between gap-2 font-mono-tabular text-xs text-[#94A3B8]">
        <span>
          {eraLore.cantinaVenue} · BOUT {bout}/3
        </span>
        <span className="text-[#E0A43E]">
          YOU {playerWins} — {rivalName.toUpperCase()} {rivalWins}
        </span>
      </div>
      <div className="rounded-xl border border-[#4A2E2B] bg-[#100A10] p-2.5 space-y-2 overflow-hidden">
        <canvas
          ref={canvasRef}
          width={560}
          height={240}
          onPointerDown={handleCanvasDown}
          onPointerMove={handleCanvasMove}
          onPointerUp={handleCanvasUp}
          onPointerCancel={() => { aimDragRef.current.active = false; }}
          className="w-full rounded-lg cursor-crosshair block touch-none"
        />
        <p className="text-xs text-center font-semibold text-white">{msg}</p>
      </div>
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={quickResolveQuickdraw}
          className="min-h-[48px] px-3.5 rounded-xl border border-[#2C3A4F] bg-[#131C27] text-xs font-semibold text-[#CBD5E1] shrink-0"
        >
          Quick Play
        </button>
        <button
          type="button"
          onClick={() => fire(false)}
          className={`flex-1 min-h-[48px] rounded-xl text-sm font-bold uppercase tracking-wider transition-all active:scale-95 ${
            phase === 'draw'
              ? 'bg-[#4EBA87] text-[#07140E] shadow-[0_0_24px_rgba(78,186,135,0.5)]'
              : phase === 'twitch'
                ? 'bg-[#2C1A12] border border-[#FB923C] text-[#FDBA74]'
                : 'bg-[#261A1E] border border-[#5A2B32] text-[#F4A6A6]'
          }`}
        >
          {phase === 'draw'
            ? 'FIRE BLASTER NOW! [Space]'
            : phase === 'twitch'
              ? 'HOLD FIRE — DECOY TWITCH!'
              : 'HOLD STEADY... WAIT FOR DRAW'}
        </button>
      </div>
    </div>
  );
};
