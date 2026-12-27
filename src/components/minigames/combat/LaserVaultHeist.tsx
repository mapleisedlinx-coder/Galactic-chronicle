import { RunMeter } from '../RunMeter';
import React from 'react';
import { useEffect, useRef, useState } from 'react';
import { getEraCombatLore, type ResolvedEraCombatLore } from '../../../engine/eraLoreProfile';
import { isPointInVisionCone, isPointNearSegment } from '../../../engine/minigameLogic';
import { playDatapadTone } from '../../../engine/sound';
import { drawGlowBolt } from '../shared';
import { paintBackdrop, paintCornerBevels, paintVignette } from '../canvasArt';

// ============================================================================
// 10. SYNDICATE LASER VAULT HEIST (Stealth Cones + Sweeping Lasers + EMP Cloak!)
// ============================================================================
export const LaserVaultHeistGame: React.FC<{
  onFinish: (won: boolean, score: number) => void;
  lore?: ResolvedEraCombatLore;
}> = ({ onFinish, lore }) => {
  const eraLore = lore ?? getEraCombatLore();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [coresGrabbed, setCoresGrabbed] = useState(0);
  const [alarmPct, setAlarmPct] = useState(0);
  const [cloakReady, setCloakReady] = useState(true);
  const [cloaked, setCloaked] = useState(false);

  const stateRef = useRef({
    px: 52,
    py: 245,
    targetX: 52,
    targetY: 245,
    alarm: 0,
    cloakCharges: 2,
    cloakTimer: 0,
    cores: [
      { id: 0, x: 185, y: 66, taken: false },
      { id: 1, x: 375, y: 224, taken: false },
      { id: 2, x: 465, y: 72, taken: false },
    ],
    keys: new Set<string>(),
    done: false,
  });

  const activateCloak = () => {
    const st = stateRef.current;
    if (st.done || st.cloakCharges <= 0 || st.cloakTimer > 0) return;
    st.cloakCharges -= 1;
    st.cloakTimer = 2.8;
    setCloaked(true);
    setCloakReady(st.cloakCharges > 0);
    playDatapadTone('hyperspace');
  };

  const nudgeStep = (dx: number, dy: number) => {
    const st = stateRef.current;
    if (st.done) return;
    st.targetX = Math.max(24, Math.min(536, st.px + dx));
    st.targetY = Math.max(24, Math.min(266, st.py + dy));
  };

  useEffect(() => {
    const onDown = (e: KeyboardEvent) => {
      stateRef.current.keys.add(e.key.toLowerCase());
      if (e.key === ' ') {
        e.preventDefault();
        activateCloak();
      }
    };
    const onUp = (e: KeyboardEvent) => {
      stateRef.current.keys.delete(e.key.toLowerCase());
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

    let elapsed = 0;
    let lastAlarmUi = 0;
    let lastTime = performance.now();
    let rafId = 0;

    const loop = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      elapsed += dt;
      const st = stateRef.current;
      const W = canvas.width;
      const H = canvas.height;

      if (st.cloakTimer > 0) {
        st.cloakTimer = Math.max(0, st.cloakTimer - dt);
        if (st.cloakTimer === 0) setCloaked(false);
      }

      // Keyboard movement or smooth pointer target seek
      let kx = 0;
      let ky = 0;
      if (st.keys.has('arrowleft') || st.keys.has('a')) kx -= 1;
      if (st.keys.has('arrowright') || st.keys.has('d')) kx += 1;
      if (st.keys.has('arrowup') || st.keys.has('w')) ky -= 1;
      if (st.keys.has('arrowdown') || st.keys.has('s')) ky += 1;

      const moveSpd = 148;
      if (kx !== 0 || ky !== 0) {
        const len = Math.hypot(kx, ky);
        st.px = Math.max(20, Math.min(W - 20, st.px + (kx / len) * moveSpd * dt));
        st.py = Math.max(20, Math.min(H - 20, st.py + (ky / len) * moveSpd * dt));
        st.targetX = st.px;
        st.targetY = st.py;
      } else {
        const dx = st.targetX - st.px;
        const dy = st.targetY - st.py;
        const dist = Math.hypot(dx, dy);
        if (dist > 2) {
          const step = Math.min(dist, moveSpd * dt);
          st.px += (dx / dist) * step;
          st.py += (dy / dist) * step;
        }
      }

      // Vault Painted Durasteel Floor + Tactical Schematic Grid
      paintBackdrop(ctx, W, H, 'durasteel', {
        dim: 0.56,
        tint: 'rgba(10, 26, 42, 0.34)',
        zoom: 1.03,
      });
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.14)';
      ctx.lineWidth = 1;
      for (let gx = 30; gx < W; gx += 30) {
        ctx.beginPath();
        ctx.moveTo(gx, 0);
        ctx.lineTo(gx, H);
        ctx.stroke();
      }
      for (let gy = 30; gy < H; gy += 30) {
        ctx.beginPath();
        ctx.moveTo(0, gy);
        ctx.lineTo(W, gy);
        ctx.stroke();
      }

      // 2 Rotating Security Holo-Cameras with volumetric cones
      const cams = [
        { x: W * 0.34, y: H * 0.5, angle: elapsed * 1.15, range: 112, fov: 0.48 },
        { x: W * 0.68, y: H * 0.5, angle: -elapsed * 1.25 + Math.PI, range: 112, fov: 0.48 },
      ];

      let detected = false;
      for (const cam of cams) {
        const inCone =
          st.cloakTimer <= 0 &&
          isPointInVisionCone(st.px, st.py, cam.x, cam.y, cam.angle, cam.fov, cam.range);
        if (inCone) detected = true;

        const coneGrad = ctx.createRadialGradient(cam.x, cam.y, 4, cam.x, cam.y, cam.range);
        coneGrad.addColorStop(0, inCone ? 'rgba(240, 113, 113, 0.55)' : 'rgba(224, 164, 62, 0.34)');
        coneGrad.addColorStop(1, inCone ? 'rgba(240, 113, 113, 0.05)' : 'rgba(224, 164, 62, 0.02)');
        ctx.fillStyle = coneGrad;
        ctx.beginPath();
        ctx.moveTo(cam.x, cam.y);
        ctx.arc(cam.x, cam.y, cam.range, cam.angle - cam.fov, cam.angle + cam.fov);
        ctx.closePath();
        ctx.fill();

        ctx.strokeStyle = inCone ? 'rgba(240, 113, 113, 0.7)' : 'rgba(224, 164, 62, 0.35)';
        ctx.lineWidth = 1.2;
        ctx.stroke();

        ctx.fillStyle = '#0F172A';
        ctx.strokeStyle = '#E0A43E';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(cam.x, cam.y, 7.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = inCone ? '#F07171' : '#38BDF8';
        ctx.beginPath();
        ctx.arc(cam.x + Math.cos(cam.angle) * 3, cam.y + Math.sin(cam.angle) * 3, 2.4, 0, Math.PI * 2);
        ctx.fill();
      }

      // Sweeping Crimson Plasma Laser Tripwire
      const laserX = W * 0.51 + Math.sin(elapsed * 1.7) * (W * 0.2);
      const hitLaser =
        st.cloakTimer <= 0 && isPointNearSegment(st.px, st.py, laserX, 16, laserX, H - 16, 10);
      if (hitLaser) detected = true;

      drawGlowBolt(ctx, laserX, 14, laserX, H - 14, hitLaser ? '#FFFFFF' : '#F07171', 3.6);
      ctx.fillStyle = '#334155';
      ctx.fillRect(laserX - 5, 8, 10, 6);
      ctx.fillRect(laserX - 5, H - 14, 10, 6);

      if (detected && !st.done) {
        st.alarm = Math.min(100, st.alarm + 58 * dt);
        if (Math.random() < 0.15) playDatapadTone('hazard');
      } else {
        st.alarm = Math.max(0, st.alarm - 12 * dt);
      }

      const alarmRound = Math.round(st.alarm);
      if (alarmRound !== lastAlarmUi) {
        lastAlarmUi = alarmRound;
        setAlarmPct(alarmRound);
      }

      if (st.alarm >= 100 && !st.done) {
        st.done = true;
        playDatapadTone('alert');
        const grabbed = st.cores.filter((c) => c.taken).length;
        onFinish(false, 20 + grabbed * 18);
        return;
      }

      // Draw & collect 3 Glowing Vault Data Cores
      let grabbedCount = 0;
      for (const c of st.cores) {
        if (!c.taken && Math.hypot(st.px - c.x, st.py - c.y) <= 18) {
          c.taken = true;
          playDatapadTone('credits');
        }
        if (c.taken) {
          grabbedCount += 1;
          continue;
        }
        const aura = ctx.createRadialGradient(c.x, c.y, 2, c.x, c.y, 18);
        aura.addColorStop(0, 'rgba(224, 164, 62, 0.48)');
        aura.addColorStop(1, 'rgba(224, 164, 62, 0)');
        ctx.fillStyle = aura;
        ctx.beginPath();
        ctx.arc(c.x, c.y, 18, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#E0A43E';
        ctx.strokeStyle = '#FEF08A';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(c.x, c.y - 10);
        ctx.lineTo(c.x + 10, c.y);
        ctx.lineTo(c.x, c.y + 10);
        ctx.lineTo(c.x - 10, c.y);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#0B0F14';
        ctx.font = 'bold 8px monospace';
        ctx.textAlign = 'center';
        ctx.fillText('CR', c.x, c.y + 3);
      }
      setCoresGrabbed(grabbedCount);

      // Extraction Airlock
      const exX = W - 44;
      const exY = H - 44;
      const exitOpen = grabbedCount >= 3;
      ctx.strokeStyle = exitOpen ? '#4EBA87' : '#475569';
      ctx.fillStyle = exitOpen ? 'rgba(78, 186, 135, 0.28)' : 'rgba(30, 41, 59, 0.4)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(exX - 21, exY - 18, 42, 36, 5);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = exitOpen ? '#7BE3B5' : '#94A3B8';
      ctx.font = 'bold 9px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(exitOpen ? 'EXIT' : 'LOCK', exX, exY + 3);

      if (exitOpen && Math.hypot(st.px - exX, st.py - exY) <= 22 && !st.done) {
        st.done = true;
        playDatapadTone('victory');
        const score = Math.min(100, Math.max(78, Math.round(98 - st.alarm * 0.25)));
        onFinish(true, score);
        return;
      }

      // Draw Player Operative with EMP Cloak Shimmer Halo
      ctx.save();
      ctx.translate(st.px, st.py);
      if (st.cloakTimer > 0) {
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.7)';
        ctx.setLineDash([4, 3]);
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(0, 0, 14, elapsed * 3, elapsed * 3 + Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
      }
      ctx.fillStyle = st.cloakTimer > 0 ? 'rgba(56, 189, 248, 0.35)' : '#38BDF8';
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      paintVignette(ctx, W, H, 0.44);
      paintCornerBevels(ctx, W, H, detected ? 'rgba(240, 113, 113, 0.72)' : 'rgba(56, 189, 248, 0.48)');
      rafId = window.requestAnimationFrame(loop);
    };

    rafId = window.requestAnimationFrame(loop);
    return () => window.cancelAnimationFrame(rafId);
  }, [onFinish]);

  const handleCanvasPointer = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    stateRef.current.targetX = ((e.clientX - rect.left) * e.currentTarget.width) / rect.width;
    stateRef.current.targetY = ((e.clientY - rect.top) * e.currentTarget.height) / rect.height;
    playDatapadTone('nav');
  };

  return (
    <div className="space-y-3" data-testid="laser-vault-heist-game">
      <RunMeter label="Cores" value={coresGrabbed} max={3}
        cue={coresGrabbed === 3 ? 'Head to the exit' : cloaked ? 'Cloak active' : cloakReady ? 'Cloak available' : 'Watch the sweeps'} alert={alarmPct >= 75} />
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#243447] bg-[#0B141F] px-2.5 py-1 font-mono-tabular text-[10px]">
        <span className="text-[#E0A43E] font-bold uppercase">
          Target Vault: {eraLore.syndicateRivals[1]} · {eraLore.cantinaVenue}
        </span>
        <span className="text-[#7DD3FC] uppercase">Droid Support: {eraLore.companionDroid}</span>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 font-mono-tabular text-xs">
        <span className="text-[#4EBA87]">
          VAULT CORES: {coresGrabbed}/3 {coresGrabbed >= 3 ? '· EXTRACT AT EXIT!' : ''}
        </span>
        <span className={cloaked ? 'text-[#38BDF8] font-bold' : 'text-[#94A3B8]'}>
          EMP CLOAK: {cloaked ? 'ACTIVE' : cloakReady ? 'READY' : 'DEPLETED'}
        </span>
        <span className={alarmPct >= 60 ? 'text-[#F07171] font-bold' : 'text-[#E0A43E]'}>
          ALARM LEVEL: {alarmPct}%
        </span>
      </div>

      <canvas
        ref={canvasRef}
        width={560}
        height={290}
        onPointerDown={handleCanvasPointer}
        className="w-full rounded-xl border border-[#2C3A4F] bg-[#070E17] cursor-pointer block touch-none"
      />

      <div className="grid grid-cols-5 gap-1.5">
        <button
          type="button"
          onClick={() => nudgeStep(-42, 0)}
          className="min-h-[42px] rounded-xl border border-[#253142] bg-[#141D28] text-xs font-bold text-white hover:border-[#38BDF8]"
        >
          ← Left
        </button>
        <button
          type="button"
          onClick={() => nudgeStep(0, -42)}
          className="min-h-[42px] rounded-xl border border-[#253142] bg-[#141D28] text-xs font-bold text-white hover:border-[#38BDF8]"
        >
          ↑ Up
        </button>
        <button
          type="button"
          onClick={() => nudgeStep(0, 42)}
          className="min-h-[42px] rounded-xl border border-[#253142] bg-[#141D28] text-xs font-bold text-white hover:border-[#38BDF8]"
        >
          ↓ Down
        </button>
        <button
          type="button"
          onClick={() => nudgeStep(42, 0)}
          className="min-h-[42px] rounded-xl border border-[#253142] bg-[#141D28] text-xs font-bold text-white hover:border-[#38BDF8]"
        >
          Right →
        </button>
        <button
          type="button"
          disabled={!cloakReady || cloaked}
          onClick={activateCloak}
          className="min-h-[42px] rounded-xl bg-[#38BDF8] text-xs font-bold text-[#07121C] disabled:opacity-35"
        >
          Cloak [Space]
        </button>
      </div>
    </div>
  );
};
