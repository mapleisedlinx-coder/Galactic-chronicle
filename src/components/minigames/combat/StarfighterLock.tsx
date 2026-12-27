import { RunMeter } from '../RunMeter';
import React from 'react';
import { useEffect, useRef, useState } from 'react';
import { getEraCombatLore, type ResolvedEraCombatLore } from '../../../engine/eraLoreProfile';
import { playDatapadTone } from '../../../engine/sound';
import {
  createStarfield,
  drawGlowBolt,
  drawHoloScanlinesAndBrackets,
  drawSpaceBackdrop,
  drawTieFighterSprite,
} from '../shared';

// ============================================================================
// 6. STARFIGHTER TARGETING COMPUTER (Reticle Lock Charge 0-100% + Proton Torpedo + Flak!)
// ============================================================================
export const StarfighterLockGame: React.FC<{
  onFinish: (won: boolean, score: number) => void;
  lore?: ResolvedEraCombatLore;
}> = ({ onFinish, lore }) => {
  const eraLore = lore ?? getEraCombatLore();
  const boltColorRef = useRef(eraLore.allied.boltColor);
  boltColorRef.current = eraLore.allied.boltColor;
  const TARGET_GOAL = 7;
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [locked, setLocked] = useState(0);
  const [lockCharge, setLockCharge] = useState(0);
  const [timeLeft, setTimeLeft] = useState(18);
  const lockedRef = useRef(0);
  const timeRef = useRef(18);
  const lockChargeRef = useRef(0);
  const doneRef = useRef(false);
  const targetRef = useRef({ x: 280, y: 145, vx: 130, vy: 95, hp: 2, maxHp: 2, gunship: false });
  const reticleRef = useRef({ x: 280, y: 145 });
  const keysRef = useRef(new Set<string>());
  const laserRef = useRef<{ x: number; y: number; ttl: number; hit: boolean; torpedo: boolean } | null>(
    null
  );

  const spawnNextTarget = () => {
    const t = targetRef.current;
    const W = canvasRef.current?.width ?? 560;
    const H = canvasRef.current?.height ?? 300;
    t.x = 60 + Math.random() * (W - 120);
    t.y = 50 + Math.random() * (H - 100);
    t.gunship = lockedRef.current >= 2 && lockedRef.current % 2 === 1;
    t.maxHp = t.gunship ? 2 : 1;
    t.hp = t.maxHp;
    const spd = (t.gunship ? 105 : 142) + lockedRef.current * 18;
    t.vx = (Math.random() > 0.5 ? 1 : -1) * spd;
    t.vy = (Math.random() > 0.5 ? 1 : -1) * (spd * 0.78);
    lockChargeRef.current = 0;
    setLockCharge(0);
  };

  const fireAt = (x: number, y: number, forceTorpedo = false) => {
    if (doneRef.current) return;
    const t = targetRef.current;
    const dist = Math.hypot(x - t.x, y - t.y);
    const isTorpedo = forceTorpedo || lockChargeRef.current >= 95;
    const hit = dist <= (isTorpedo ? 52 : 40);
    laserRef.current = { x, y, ttl: 0.22, hit, torpedo: isTorpedo };
    playDatapadTone(isTorpedo ? 'hyperspace' : 'laser');

    if (hit) {
      playDatapadTone('hit');
      t.hp -= isTorpedo ? 2 : 1;
      if (t.hp <= 0) {
        lockedRef.current += 1;
        setLocked(lockedRef.current);
        if (lockedRef.current >= TARGET_GOAL) {
          doneRef.current = true;
          playDatapadTone('victory');
          onFinish(true, Math.min(100, 72 + timeRef.current * 2));
          return;
        }
        spawnNextTarget();
      }
    }
  };

  useEffect(() => {
    const id = window.setInterval(() => {
      timeRef.current -= 1;
      setTimeLeft(timeRef.current);
      if (timeRef.current <= 0) {
        window.clearInterval(id);
        if (!doneRef.current) {
          doneRef.current = true;
          onFinish(false, lockedRef.current * 13);
        }
      }
    }, 1000);
    return () => window.clearInterval(id);
  }, [onFinish]);

  useEffect(() => {
    const onDown = (e: KeyboardEvent) => {
      keysRef.current.add(e.key.toLowerCase());
      if (e.key === ' ') {
        e.preventDefault();
        fireAt(reticleRef.current.x, reticleRef.current.y);
      } else if (e.key.toLowerCase() === 't') {
        fireAt(targetRef.current.x, targetRef.current.y, true);
      }
    };
    const onUp = (e: KeyboardEvent) => {
      keysRef.current.delete(e.key.toLowerCase());
    };
    window.addEventListener('keydown', onDown);
    window.addEventListener('keyup', onUp);
    return () => {
      window.removeEventListener('keydown', onDown);
      window.removeEventListener('keyup', onUp);
    };
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const stars = createStarfield(canvas.width, canvas.height, 56);
    let angle = 0;
    let time = 0;
    let lastChargeUi = 0;
    let rafId = 0;
    let lastTime = performance.now();

    const loop = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      time += dt;
      const W = canvas.width;
      const H = canvas.height;
      angle += 2.4 * dt;

      const rSpd = 230 * dt;
      if (keysRef.current.has('arrowleft') || keysRef.current.has('a')) reticleRef.current.x -= rSpd;
      if (keysRef.current.has('arrowright') || keysRef.current.has('d')) reticleRef.current.x += rSpd;
      if (keysRef.current.has('arrowup') || keysRef.current.has('w')) reticleRef.current.y -= rSpd;
      if (keysRef.current.has('arrowdown') || keysRef.current.has('s')) reticleRef.current.y += rSpd;
      reticleRef.current.x = Math.max(22, Math.min(W - 22, reticleRef.current.x));
      reticleRef.current.y = Math.max(22, Math.min(H - 22, reticleRef.current.y));

      drawSpaceBackdrop(ctx, W, H, stars, time, [224, 164, 62], [56, 189, 248]);

      // Cockpit HUD perspective range rings + pitch ladder
      ctx.strokeStyle = 'rgba(224, 164, 62, 0.16)';
      ctx.lineWidth = 1;
      for (let r = 34; r < 220; r += 42) {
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

      const t = targetRef.current;
      t.x += t.vx * dt;
      t.y += t.vy * dt;
      if (t.x < 36 || t.x > W - 36) {
        t.vx *= -1;
        t.x = Math.max(36, Math.min(W - 36, t.x));
      }
      if (t.y < 36 || t.y > H - 36) {
        t.vy *= -1;
        t.y = Math.max(36, Math.min(H - 36, t.y));
      }

      // Update lock-on charge if reticle is close to hostile
      const distToReticle = Math.hypot(reticleRef.current.x - t.x, reticleRef.current.y - t.y);
      if (distToReticle <= 48) {
        lockChargeRef.current = Math.min(100, lockChargeRef.current + 68 * dt);
      } else {
        lockChargeRef.current = Math.max(0, lockChargeRef.current - 22 * dt);
      }
      const nextChargeUi = Math.round(lockChargeRef.current);
      if (nextChargeUi !== lastChargeUi) {
        lastChargeUi = nextChargeUi;
        setLockCharge(nextChargeUi);
      }

      drawTieFighterSprite(
        ctx,
        t.x,
        t.y,
        t.gunship ? 1.2 : 1.05,
        t.gunship ? 'gunship' : 'interceptor',
        t.maxHp > 1 ? t.hp / t.maxHp : undefined
      );

      // Rotating targeting lock arc around hostile
      ctx.save();
      ctx.translate(t.x, t.y);
      ctx.strokeStyle = '#9afbd8';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(0, 0, 35, -Math.PI / 2, Math.PI * (lockChargeRef.current / 50 - 0.5));
      ctx.stroke();
      ctx.rotate(angle);
      ctx.strokeStyle = lockChargeRef.current >= 95 ? '#4EBA87' : '#E0A43E';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 28, 0, Math.PI * 0.45);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, 28, Math.PI, Math.PI * 1.45);
      ctx.stroke();
      ctx.restore();

      // Player HUD Reticle
      const r = reticleRef.current;
      ctx.save();
      ctx.strokeStyle = lockChargeRef.current >= 95 ? '#4EBA87' : 'rgba(56, 189, 248, 0.9)';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(r.x, r.y, 16, 0, Math.PI * 2);
      ctx.moveTo(r.x - 22, r.y);
      ctx.lineTo(r.x - 10, r.y);
      ctx.moveTo(r.x + 10, r.y);
      ctx.lineTo(r.x + 22, r.y);
      ctx.moveTo(r.x, r.y - 22);
      ctx.lineTo(r.x, r.y - 10);
      ctx.moveTo(r.x, r.y + 10);
      ctx.lineTo(r.x, r.y + 22);
      ctx.stroke();
      if (lockChargeRef.current > 4) {
        ctx.strokeStyle = lockChargeRef.current >= 95 ? '#4EBA87' : '#E0A43E';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.arc(r.x, r.y, 20, -Math.PI / 2, -Math.PI / 2 + (lockChargeRef.current / 100) * Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();

      if (laserRef.current && laserRef.current.ttl > 0) {
        const l = laserRef.current;
        const col = l.torpedo ? '#38BDF8' : l.hit ? boltColorRef.current : '#F07171';
        drawGlowBolt(ctx, 26, H, l.x, l.y, col, l.torpedo ? 5 : 3.5);
        drawGlowBolt(ctx, W - 26, H, l.x, l.y, col, l.torpedo ? 5 : 3.5);
        ctx.fillStyle = l.torpedo ? 'rgba(56,189,248,0.65)' : l.hit ? 'rgba(224, 164, 62, 0.7)' : 'rgba(240,113,113,0.38)';
        ctx.beginPath();
        ctx.arc(l.x, l.y, l.torpedo ? 18 : 13, 0, Math.PI * 2);
        ctx.fill();
        l.ttl -= dt;
      }

      drawHoloScanlinesAndBrackets(ctx, W, H, 'rgba(224, 164, 62, 0.4)');
      rafId = window.requestAnimationFrame(loop);
    };

    rafId = window.requestAnimationFrame(loop);
    return () => window.cancelAnimationFrame(rafId);
  }, []);

  const reticleDragRef = useRef(false);

  const toReticlePos = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) * e.currentTarget.width) / Math.max(1, rect.width),
      y: ((e.clientY - rect.top) * e.currentTarget.height) / Math.max(1, rect.height),
    };
  };

  const handleCanvasDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    reticleDragRef.current = true;
    const pos = toReticlePos(e);
    reticleRef.current = pos;
    fireAt(pos.x, pos.y);
  };

  const handleCanvasMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!reticleDragRef.current) return;
    const pos = toReticlePos(e);
    reticleRef.current = pos;
    if (lockChargeRef.current >= 95) {
      fireAt(targetRef.current.x, targetRef.current.y, true);
    }
  };

  const handleCanvasUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!reticleDragRef.current) return;
    reticleDragRef.current = false;
    const pos = toReticlePos(e);
    reticleRef.current = pos;
    if (lockChargeRef.current >= 95) {
      fireAt(targetRef.current.x, targetRef.current.y, true);
    }
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
  };

  const quickResolveStarfighter = () => {
    if (doneRef.current) return;
    doneRef.current = true;
    const won = Math.random() < 0.72 + lockedRef.current * 0.04;
    playDatapadTone(won ? 'victory' : 'alert');
    onFinish(won, won ? Math.min(92, 74 + lockedRef.current * 3) : 28 + lockedRef.current * 7);
  };

  return (
    <div className="space-y-3" data-testid="starfighter-lock-game">
      <RunMeter label="Down" value={locked} max={TARGET_GOAL}
        cue={lockCharge >= 95 ? 'Torpedo ready' : 'Track the target · ' + timeLeft + 's'} alert={timeLeft <= 5} />
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#243447] bg-[#0B141F] px-2.5 py-1.5 font-mono-tabular text-[10px]">
        <span className="text-[#7DD3FC] font-bold uppercase">
          Cockpit: {eraLore.allied.starfighter}
        </span>
        <span className="text-[#F4A6A6] uppercase">
          Bandits: {eraLore.enemy.starfighter} ({eraLore.enemy.factionName})
        </span>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 font-mono-tabular text-xs">
        <span className="text-[#4EBA87]">
          HOSTILES SPLASHED: {locked}/{TARGET_GOAL}
        </span>
        <span className={lockCharge >= 95 ? 'text-[#4EBA87] font-bold' : 'text-[#38BDF8]'}>
          TORPEDO LOCK: {lockCharge}% {lockCharge >= 95 ? '· ARMED' : ''}
        </span>
        <span className="text-[#E0A43E]">{timeLeft}S REMAINING</span>
      </div>
      <canvas
        ref={canvasRef}
        width={560}
        height={300}
        onPointerDown={handleCanvasDown}
        onPointerMove={handleCanvasMove}
        onPointerUp={handleCanvasUp}
        onPointerCancel={() => { reticleDragRef.current = false; }}
        className="w-full rounded-xl border border-[#2C3A4F] bg-[#070C10] cursor-crosshair block touch-none"
      />
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-[11px] text-[#94A3B8]">
          Drag reticle over {eraLore.enemy.starfighter} to lock Torpedo, or tap to fire!
        </span>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={quickResolveStarfighter}
            className="min-h-[40px] px-3 rounded-xl border border-[#2C3A4F] bg-[#131C27] text-xs font-semibold text-[#CBD5E1]"
          >
            Quick Play
          </button>
          <button
            type="button"
            disabled={lockCharge < 95}
            onClick={() => fireAt(targetRef.current.x, targetRef.current.y, true)}
            className="min-h-[40px] px-3.5 rounded-xl bg-[#38BDF8] text-xs font-bold text-[#07131D] disabled:opacity-35"
          >
            Torpedo [T]
          </button>
        </div>
      </div>
    </div>
  );
};
