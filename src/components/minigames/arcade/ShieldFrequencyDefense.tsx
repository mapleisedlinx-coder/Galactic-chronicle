import { RunMeter } from '../RunMeter';
import React from 'react';
import { useEffect, useRef, useState } from 'react';
import {
  createShieldDefenseState,
  resolveShieldWave,
  scoreShieldDefense,
  type ShieldHarmonic,
  type ShieldQuadrant,
} from '../../../engine/minigameLogic';
import { getEraCombatLore, type ResolvedEraCombatLore } from '../../../engine/eraLoreProfile';
import { playDatapadTone } from '../../../engine/sound';
import { computeRadialShieldQuadrant } from '../../../engine/combatInteractive';
import { createStarfield, drawGlowBolt, drawHoloScanlinesAndBrackets, drawSpaceBackdrop } from '../shared';
import {
  spawnBurstParticles,
  updateAndDrawCombatVfx,
  type CombatParticle,
  type CombatShockwave,
  type FloatingCanvasCallout,
} from '../combatCanvasShared';

// ============================================================================
// 24. DEFLECTOR SHIELD FREQUENCY DEFENSE (360° Interactive Cruiser Canvas)
// ============================================================================
const QUAD_KEYS: Array<{ id: ShieldQuadrant; label: string; key: string }> = [
  { id: 'FORE', label: 'FORE', key: 'W' },
  { id: 'PORT', label: 'PORT', key: 'A' },
  { id: 'STARBOARD', label: 'STARBOARD', key: 'D' },
  { id: 'AFT', label: 'AFT', key: 'S' },
];

const HARM_KEYS: Array<{ id: ShieldHarmonic; label: string; color: string; key: string }> = [
  { id: 'ALPHA', label: 'ALPHA', color: '#38BDF8', key: '1' },
  { id: 'BETA', label: 'BETA', color: '#E0A43E', key: '2' },
  { id: 'GAMMA', label: 'GAMMA', color: '#C084FC', key: '3' },
];

export const ShieldFrequencyDefenseGame: React.FC<{
  onFinish: (won: boolean, score: number) => void;
  lore?: ResolvedEraCombatLore;
}> = ({ onFinish, lore }) => {
  const eraLore = lore ?? getEraCombatLore();
  const [st, setSt] = useState(() => createShieldDefenseState());
  const stRef = useRef(st);
  stRef.current = st;
  const doneRef = useRef(false);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const draggingRef = useRef(false);
  const vfxParticlesRef = useRef<CombatParticle[]>([]);
  const vfxRingsRef = useRef<CombatShockwave[]>([]);
  const vfxCalloutsRef = useRef<FloatingCanvasCallout[]>([]);

  const setQuad = (quad: ShieldQuadrant) => {
    if (doneRef.current || stRef.current.finished) return;
    if (stRef.current.activeQuadrant !== quad) {
      setSt((prev) => ({ ...prev, activeQuadrant: quad }));
      playDatapadTone('nav');
    }
  };

  const setHarm = (harm: ShieldHarmonic) => {
    if (doneRef.current || stRef.current.finished) return;
    setSt((prev) => ({ ...prev, activeHarmonic: harm }));
    playDatapadTone('tap');
  };

  const commitDeflect = (useSurge: boolean) => {
    if (doneRef.current || stRef.current.finished) return;
    const prev = stRef.current;
    const next = resolveShieldWave(prev, useSurge);
    const matchedBoth =
      useSurge ||
      (prev.activeQuadrant === prev.incoming.quadrant &&
        prev.activeHarmonic === prev.incoming.harmonic);
    playDatapadTone(useSurge ? 'force' : matchedBoth ? 'confirm' : 'hit');

    const cW = canvasRef.current?.width ?? 560;
    const cH = canvasRef.current?.height ?? 278;
    const midX = cW / 2;
    const midY = cH / 2;
    const impactCoords: Record<ShieldQuadrant, [number, number]> = {
      FORE: [midX, midY - 68],
      STARBOARD: [midX + 68, midY],
      AFT: [midX, midY + 68],
      PORT: [midX - 68, midY],
    };
    const [ix, iy] = impactCoords[prev.incoming.quadrant];
    const col = useSurge ? '#C084FC' : matchedBoth ? '#4EBA87' : '#F07171';
    spawnBurstParticles(vfxParticlesRef.current, ix, iy, col, 16, 120);
    vfxRingsRef.current.push({
      x: useSurge ? midX : ix,
      y: useSurge ? midY : iy,
      radius: 8,
      maxRadius: useSurge ? 96 : 44,
      life: 0.42,
      maxLife: 0.42,
      color: col,
    });
    vfxCalloutsRef.current.push({
      x: ix,
      y: iy - 8,
      vy: -26,
      text: useSurge ? 'SURGE DEFLECT!' : matchedBoth ? 'DEFLECTED!' : 'HULL IMPACT!',
      color: col,
      life: 0.8,
      maxLife: 0.8,
    });

    setSt(next);
    if (next.finished && !doneRef.current) {
      doneRef.current = true;
      playDatapadTone(next.won ? 'victory' : 'alert');
      window.setTimeout(() => onFinish(next.won, scoreShieldDefense(next)), 650);
    }
  };

  const handleQuickPlay = () => {
    if (doneRef.current || stRef.current.finished) return;
    let cur = stRef.current;
    let guard = 0;
    while (!cur.finished && guard < 12) {
      cur = {
        ...cur,
        activeQuadrant: cur.incoming.quadrant,
        activeHarmonic: cur.incoming.harmonic,
      };
      cur = resolveShieldWave(cur, false);
      guard += 1;
    }
    setSt(cur);
    if (cur.finished && !doneRef.current) {
      doneRef.current = true;
      playDatapadTone(cur.won ? 'victory' : 'alert');
      window.setTimeout(() => onFinish(cur.won, scoreShieldDefense(cur)), 650);
    }
  };

  const mapCanvasPointer = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    const px = ((e.clientX - rect.left) / rect.width) * canvas.width;
    const py = ((e.clientY - rect.top) / rect.height) * canvas.height;
    const cx = canvas.width / 2;
    const cy = canvas.height / 2;
    const dx = px - cx;
    const dy = py - cy;
    const dist = Math.hypot(dx, dy);
    return { px, py, dx, dy, dist, quad: computeRadialShieldQuadrant(dx, dy) };
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (doneRef.current) return;
      const k = e.key.toLowerCase();
      if (k === 'w' || e.key === 'ArrowUp') setQuad('FORE');
      else if (k === 'a' || e.key === 'ArrowLeft') setQuad('PORT');
      else if (k === 'd' || e.key === 'ArrowRight') setQuad('STARBOARD');
      else if (k === 's' || e.key === 'ArrowDown') setQuad('AFT');
      else if (k === '1') setHarm('ALPHA');
      else if (k === '2') setHarm('BETA');
      else if (k === '3') setHarm('GAMMA');
      else if (k === 'q') commitDeflect(true);
      else if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        commitDeflect(false);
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

    const stars = createStarfield(canvas.width, canvas.height, 44);
    let t = 0;
    let last = performance.now();
    let raf = 0;

    const harmColor = (h: ShieldHarmonic) =>
      HARM_KEYS.find((k) => k.id === h)?.color ?? '#38BDF8';

    const loop = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
      last = now;
      t += dt;

      const cur = stRef.current;
      const W = canvas.width;
      const H = canvas.height;
      const cx = W / 2;
      const cy = H / 2;

      drawSpaceBackdrop(ctx, W, H, stars, t, [56, 189, 248], [192, 132, 252]);

      const activeCol = harmColor(cur.activeHarmonic);
      const incomingCol = harmColor(cur.incoming.harmonic);

      // Draw 4 Deflector Shield Arcs around cruiser
      const arcAngles: Record<ShieldQuadrant, [number, number]> = {
        FORE: [-Math.PI * 0.72, -Math.PI * 0.28],
        STARBOARD: [-Math.PI * 0.22, Math.PI * 0.22],
        AFT: [Math.PI * 0.28, Math.PI * 0.72],
        PORT: [Math.PI * 0.78, Math.PI * 1.22],
      };

      (['FORE', 'STARBOARD', 'AFT', 'PORT'] as ShieldQuadrant[]).forEach((q) => {
        const [a1, a2] = arcAngles[q];
        const active = cur.activeQuadrant === q;
        ctx.save();
        ctx.strokeStyle = active ? activeCol : '#1F2F42';
        ctx.lineWidth = active ? 9 : 4.5;
        ctx.lineCap = 'round';
        if (active) {
          ctx.shadowColor = activeCol;
          ctx.shadowBlur = 12;
        }
        ctx.beginPath();
        ctx.arc(cx, cy, 66, a1, a2);
        ctx.stroke();
        ctx.restore();
      });

      // Animated incoming ordnance volley traveling along incoming quadrant vector
      const vecStart: Record<ShieldQuadrant, [number, number, number, number]> = {
        FORE: [cx, 12, cx, cy - 72],
        STARBOARD: [W - 34, cy, cx + 72, cy],
        AFT: [cx, H - 12, cx, cy + 72],
        PORT: [34, cy, cx - 72, cy],
      };
      const [sx, sy, ex, ey] = vecStart[cur.incoming.quadrant];
      ctx.save();
      ctx.strokeStyle = incomingCol;
      ctx.globalAlpha = 0.45;
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 4]);
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(ex, ey);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();

      // Pulse bolt traveling inward
      const prog = (t * 1.3) % 1;
      const bx = sx + (ex - sx) * prog;
      const by = sy + (ey - sy) * prog;
      drawGlowBolt(ctx, sx + (ex - sx) * Math.max(0, prog - 0.16), sy + (ey - sy) * Math.max(0, prog - 0.16), bx, by, incomingCol, 6);

      // Tap-target ring on outer incoming tip
      ctx.save();
      ctx.strokeStyle = incomingCol;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(ex, ey, 11 + Math.sin(t * 7) * 2.5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      // Top-down Capital Cruiser Silhouette
      ctx.save();
      ctx.fillStyle = '#1E293B';
      ctx.strokeStyle = '#94A3B8';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(cx, cy - 36);
      ctx.lineTo(cx + 26, cy + 20);
      ctx.lineTo(cx + 14, cy + 32);
      ctx.lineTo(cx - 14, cy + 32);
      ctx.lineTo(cx - 26, cy + 20);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#334155';
      ctx.beginPath();
      ctx.moveTo(cx, cy - 26);
      ctx.lineTo(cx + 12, cy + 16);
      ctx.lineTo(cx - 12, cy + 16);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#0F172A';
      ctx.strokeStyle = '#38BDF8';
      ctx.lineWidth = 1.2;
      ctx.fillRect(cx - 6, cy + 6, 12, 16);
      ctx.strokeRect(cx - 6, cy + 6, 12, 16);

      // Twin sublight engine glows
      ctx.fillStyle = '#38BDF8';
      ctx.beginPath();
      ctx.arc(cx - 9, cy + 32, 3.2, 0, Math.PI * 2);
      ctx.arc(cx + 9, cy + 32, 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      updateAndDrawCombatVfx(
        ctx,
        dt,
        vfxParticlesRef.current,
        vfxRingsRef.current,
        vfxCalloutsRef.current
      );

      ctx.fillStyle = 'rgba(203, 213, 225, 0.72)';
      ctx.font = 'bold 9px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('DRAG RING TO ORIENT · TAP INCOMING BOLT TO DEFLECT · TAP CORE: SURGE', cx, H - 8);

      drawHoloScanlinesAndBrackets(ctx, W, H, `${activeCol}66`);
      raf = window.requestAnimationFrame(loop);
    };

    raf = window.requestAnimationFrame(loop);
    return () => window.cancelAnimationFrame(raf);
  }, []);

  return (
    <div className="space-y-3" data-testid="shield-defense-game">
      <RunMeter label="Salvo" value={st.wave} max={st.maxWaves}
        cue={st.blockedCount + ' blocked · ' + st.capacitors + ' charge left'} />
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#243447] bg-[#0B141F] px-2.5 py-1 font-mono-tabular text-[10px]">
        <span className="text-[#7DD3FC] font-bold uppercase">
          Deflectors: {eraLore.allied.capitalShip}
        </span>
        <span className="text-[#F4A6A6] uppercase">Broadside: {eraLore.enemy.capitalShip}</span>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 font-mono-tabular text-xs">
        <span className="text-[#4EBA87]">
          SALVO {st.wave}/{st.maxWaves} · BLOCKED: {st.blockedCount}
        </span>
        <span className={st.hull <= 40 ? 'text-[#F07171] font-bold' : 'text-[#38BDF8]'}>
          HULL: {st.hull}%
        </span>
        <div className="flex items-center gap-2">
          <span className="text-[#E0A43E]">SURGES: {st.capacitors}/2</span>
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

      <div className="rounded-2xl border border-[#253549] bg-[#060D17] p-2.5 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2 font-mono-tabular text-[11px] px-1">
          <span className="text-[#F4A6A6] font-bold">
            INCOMING: {st.incoming.ordnanceName} ({st.incoming.quadrant} · {st.incoming.harmonic})
          </span>
          <span className="text-[#7DD3FC]">
            SHIELD: {st.activeQuadrant} · {st.activeHarmonic}
          </span>
        </div>

        <canvas
          ref={canvasRef}
          width={560}
          height={278}
          onPointerDown={(e) => {
            if (doneRef.current || stRef.current.finished) return;
            e.currentTarget.setPointerCapture(e.pointerId);
            draggingRef.current = true;
            const info = mapCanvasPointer(e);
            if (!info) return;
            if (info.dist <= 30 && stRef.current.capacitors > 0) {
              commitDeflect(true);
              draggingRef.current = false;
              return;
            }
            setQuad(info.quad);
          }}
          onPointerMove={(e) => {
            if (!draggingRef.current) return;
            const info = mapCanvasPointer(e);
            if (info && info.dist > 28) {
              setQuad(info.quad);
            }
          }}
          onPointerCancel={() => { draggingRef.current = false; }}
          onPointerUp={(e) => {
            if (e.currentTarget.hasPointerCapture(e.pointerId)) {
              e.currentTarget.releasePointerCapture(e.pointerId);
            }
            if (!draggingRef.current) return;
            draggingRef.current = false;
            const info = mapCanvasPointer(e);
            if (info && info.dist >= 78 && info.quad === stRef.current.incoming.quadrant) {
              commitDeflect(false);
            }
          }}
          className="w-full rounded-xl border border-[#1E2F42] bg-[#040911] block touch-none cursor-crosshair"
        />

        <p className="text-xs text-center text-[#CBD5E1]">{st.lastOutcome}</p>
      </div>

      {/* Quadrant & Harmonic Controls */}
      <div className="grid grid-cols-4 gap-1.5">
        {QUAD_KEYS.map((q) => (
          <button
            key={q.id}
            type="button"
            disabled={st.finished}
            onClick={() => setQuad(q.id)}
            className={`min-h-[40px] rounded-xl border font-mono-tabular text-[11px] font-bold ${
              st.activeQuadrant === q.id
                ? 'border-[#38BDF8] bg-[#102638] text-white'
                : 'border-[#253142] bg-[#131C27] text-[#94A3B8]'
            }`}
          >
            [{q.key}] {q.label}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-3 gap-1.5">
        {HARM_KEYS.map((h) => (
          <button
            key={h.id}
            type="button"
            disabled={st.finished}
            onClick={() => setHarm(h.id)}
            className={`min-h-[40px] rounded-xl border font-mono-tabular text-[11px] font-bold ${
              st.activeHarmonic === h.id
                ? 'border-[#E0A43E] bg-[#251D10] text-white'
                : 'border-[#253142] bg-[#131C27] text-[#94A3B8]'
            }`}
          >
            [{h.key}] {h.label}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          disabled={st.finished || st.capacitors <= 0}
          onClick={() => commitDeflect(true)}
          className="min-h-[44px] rounded-xl border border-[#C084FC]/60 bg-[#231433] text-xs font-bold text-[#E9D5FF] hover:border-[#C084FC] disabled:opacity-35"
        >
          [Q] Overcharge Surge ({st.capacitors})
        </button>
        <button
          type="button"
          disabled={st.finished}
          onClick={() => commitDeflect(false)}
          className="min-h-[44px] rounded-xl bg-[#4EBA87] text-xs font-bold text-[#07140E] hover:bg-[#5FD09B] disabled:opacity-35"
        >
          [Space] Brace &amp; Deflect Salvo
        </button>
      </div>
    </div>
  );
};
