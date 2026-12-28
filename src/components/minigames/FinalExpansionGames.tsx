import type { MinigameScenario } from '../../engine/minigameScenarios';
import { RunMeter } from './RunMeter';
import { createSingleFireGuard } from '../../engine/minigames/runtime';
import React, { useEffect, useRef, useState } from 'react';
import {
  AUREBESH_GLYPHS,
  createCarboniteCalibrationState,
  createCodeCylinderState,
  createHyperwaveInterceptState,
  createTrenchTorpedoState,
  scoreCarboniteCalibration,
  scoreCodeCylinder,
  scoreHyperwaveIntercept,
  scoreTrenchTorpedo,
  stepCarboniteCalibration,
  stepHyperwaveInterceptState,
  stepTrenchTorpedoState,
  submitCodeCylinderGuess,
  type AurebeshGlyph,
  type SignalBand,
} from '../../engine/minigameLogic';
import { getEraCombatLore, type ResolvedEraCombatLore } from '../../engine/eraLoreProfile';
import { playDatapadTone } from '../../engine/sound';
import { snapCanvasXToLane } from '../../engine/combatInteractive';
import { paintBackdrop, paintCornerBevels, paintShadedStarfighter, paintVignette } from './canvasArt';
import { BackdropCanvas } from './BackdropCanvas';
import {
  createStarfield,
  drawGlowBolt,
  drawHoloScanlinesAndBrackets,
  drawPlayerStarfighterSprite,
  drawSpaceBackdrop,
} from './shared';

// ============================================================================
// 26. PROTON TORPEDO TRENCH RUN (3-Lane Exhaust Port Alignment)
// ============================================================================
export const TrenchTorpedoRunGame: React.FC<{
  onFinish: (won: boolean, score: number) => void;
  lore?: ResolvedEraCombatLore;
}> = ({ onFinish, lore }) => {
  const eraLore = lore ?? getEraCombatLore();
  const [st, setSt] = useState(() => createTrenchTorpedoState());
  const stRef = useRef(st);
  stRef.current = st;
  const doneRef = useRef(false);
  const guardRef = useRef(createSingleFireGuard());
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const dragStartRef = useRef<{ x: number; y: number } | null>(null);
  const torpedoFlashRef = useRef(0);

  const commit = (next: ReturnType<typeof createTrenchTorpedoState>) => {
    setSt(next);
    if (next.finished && !doneRef.current && guardRef.current.tryFire()) {
      doneRef.current = true;
      playDatapadTone(next.won ? 'victory' : 'alert');
      window.setTimeout(() => onFinish(next.won, scoreTrenchTorpedo(next)), 650);
    }
  };

  const act = (action: 'left' | 'right' | 'advance' | 'fire_torpedo') => {
    if (doneRef.current || stRef.current.finished) return;
    if (action === 'fire_torpedo') {
      playDatapadTone('laser');
      torpedoFlashRef.current = 0.45;
    } else if (action === 'advance') {
      playDatapadTone('hyperspace');
    } else {
      playDatapadTone('nav');
    }
    commit(stepTrenchTorpedoState(stRef.current, action));
  };

  const steerToLane = (targetLane: number) => {
    if (doneRef.current || stRef.current.finished) return;
    const curLane = stRef.current.lane;
    if (targetLane < curLane) act('left');
    else if (targetLane > curLane) act('right');
  };

  const handleQuickPlay = () => {
    if (doneRef.current || stRef.current.finished) return;
    let cur = stRef.current;
    let guard = 0;
    while (!cur.finished && guard < 24) {
      const ready = cur.progress >= 75 && cur.lockCharge >= 60 && cur.lane === cur.targetLane;
      if (ready && cur.torpedoes > 0) {
        cur = stepTrenchTorpedoState(cur, 'fire_torpedo');
      } else if (cur.progress >= 75 && cur.lockCharge >= 60 && cur.lane !== cur.targetLane) {
        cur = stepTrenchTorpedoState(cur, cur.lane < cur.targetLane ? 'right' : 'left');
      } else if (cur.lane === cur.turretLane) {
        const safe = cur.lane === 0 ? 'right' : 'left';
        cur = stepTrenchTorpedoState(cur, safe);
      } else {
        cur = stepTrenchTorpedoState(cur, 'advance');
      }
      guard += 1;
    }
    commit(cur);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (doneRef.current) return;
      const k = e.key.toLowerCase();
      if (k === 'a' || e.key === 'ArrowLeft') {
        e.preventDefault();
        act('left');
      } else if (k === 'd' || e.key === 'ArrowRight') {
        e.preventDefault();
        act('right');
      } else if (k === 'w' || e.key === 'ArrowUp') {
        e.preventDefault();
        act('advance');
      } else if (e.key === ' ' || k === 'f') {
        e.preventDefault();
        act('fire_torpedo');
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

    const loop = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
      last = now;
      t += dt;

      const cur = stRef.current;
      const W = canvas.width;
      const H = canvas.height;
      for (const s of stars) {
        s.y += 65 * dt;
        if (s.y > H) {
          s.y = 0;
          s.x = Math.random() * W;
        }
      }

      drawSpaceBackdrop(ctx, W, H, stars, t, [56, 189, 248], [240, 113, 113]);

      // Brushed durasteel trench armor walls with rivets & caution strips
      const leftWallG = ctx.createLinearGradient(0, 0, 56, 0);
      leftWallG.addColorStop(0, '#090e15');
      leftWallG.addColorStop(0.65, '#1f2937');
      leftWallG.addColorStop(1, '#334155');
      ctx.fillStyle = leftWallG;
      ctx.fillRect(0, 0, 52, H);

      const rightWallG = ctx.createLinearGradient(W, 0, W - 56, 0);
      rightWallG.addColorStop(0, '#090e15');
      rightWallG.addColorStop(0.65, '#1f2937');
      rightWallG.addColorStop(1, '#334155');
      ctx.fillStyle = rightWallG;
      ctx.fillRect(W - 52, 0, 52, H);

      // Scrolling bulkhead ribs & running lights
      const wallScroll = (t * 165) % 44;
      for (let ry = -44 + wallScroll; ry < H + 44; ry += 44) {
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(4, ry, 44, 6);
        ctx.fillRect(W - 48, ry, 44, 6);
        ctx.fillStyle = 'rgba(224, 164, 62, 0.55)';
        ctx.fillRect(44, ry + 14, 4, 8);
        ctx.fillRect(W - 48, ry + 14, 4, 8);
      }

      ctx.strokeStyle = '#64748b';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(52, 0);
      ctx.lineTo(52, H);
      ctx.moveTo(W - 52, 0);
      ctx.lineTo(W - 52, H);
      ctx.stroke();

      const laneW = (W - 104) / 3;
      const laneCenters = [52 + laneW * 0.5, 52 + laneW * 1.5, 52 + laneW * 2.5];

      // Lane dividers scrolling
      const scroll = (t * 140) % 36;
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.25)';
      ctx.setLineDash([14, 22]);
      ctx.lineDashOffset = -scroll;
      for (let i = 1; i <= 2; i++) {
        const lx = 52 + laneW * i;
        ctx.beginPath();
        ctx.moveTo(lx, 0);
        ctx.lineTo(lx, H);
        ctx.stroke();
      }
      ctx.setLineDash([]);

      // Thermal Exhaust Target Zone at top
      const tx = laneCenters[cur.targetLane];
      const lockReady = cur.progress >= 75 && cur.lockCharge >= 60;
      ctx.save();
      ctx.strokeStyle = lockReady ? '#4EBA87' : '#E0A43E';
      ctx.fillStyle = lockReady ? 'rgba(78, 186, 135, 0.22)' : 'rgba(224, 164, 62, 0.16)';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(tx, 34, 18 + Math.sin(t * 6) * 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#F8FAFC';
      ctx.font = 'bold 10px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(lockReady ? 'LOCK!' : 'PORT', tx, 37);
      ctx.restore();

      // Turret sweep hazard laser in turretLane
      const hazardX = laneCenters[cur.turretLane];
      drawGlowBolt(ctx, hazardX, 18, hazardX, H - 18, '#F07171', 5);

      // Proton Torpedo Launch Glow
      if (torpedoFlashRef.current > 0) {
        torpedoFlashRef.current = Math.max(0, torpedoFlashRef.current - dt);
        const pxCur = laneCenters[cur.lane];
        drawGlowBolt(ctx, pxCur - 6, H - 46, tx, 38, '#4EBA87', 4.5);
        drawGlowBolt(ctx, pxCur + 6, H - 46, tx, 38, '#4EBA87', 4.5);
      }

      // Shaded Player Starfighter
      const px = laneCenters[cur.lane];
      void drawPlayerStarfighterSprite;
      paintShadedStarfighter(ctx, px, H - 38, 0.88, 0, cur.progress >= 50, '#38bdf8');

      ctx.fillStyle = 'rgba(226, 232, 240, 0.82)';
      ctx.font = 'bold 9px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('DRAG/TAP LANES · SWIPE ↑ BOOST OR FIRE TORPEDO', W / 2, H - 8);

      paintVignette(ctx, W, H, 0.42);
      paintCornerBevels(ctx, W, H, lockReady ? 'rgba(78, 186, 135, 0.7)' : 'rgba(56, 189, 248, 0.5)');
      raf = window.requestAnimationFrame(loop);
    };

    raf = window.requestAnimationFrame(loop);
    return () => window.cancelAnimationFrame(raf);
  }, []);

  const lockReady = st.progress >= 75 && st.lockCharge >= 60 && st.lane === st.targetLane;

  return (
    <div className="space-y-3" data-testid="trench-torpedo-game">
      <RunMeter label="Run" value={st.progress} max={100}
        cue={st.lane !== st.targetLane ? 'Move ' + (st.lane > st.targetLane ? 'left' : 'right') : st.progress >= 75 && st.lockCharge >= 60 ? 'In range · fire now' : 'Hold this lane for lock'} />
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#243447] bg-[#0B141F] px-2.5 py-1.5 font-mono-tabular text-[10px]">
        <span className="text-[#7DD3FC] font-bold uppercase">
          Craft: {eraLore.allied.starfighter}
        </span>
        <span className="text-[#E0A43E] uppercase">Target: {eraLore.trenchTarget}</span>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 font-mono-tabular text-xs">
        <div className="grid grid-cols-4 gap-1.5 flex-1 text-center">
          <div className="rounded-lg border border-[#1E2937] bg-[#0D131B] px-2 py-1.5">
            <div className="text-[9px] text-[#7B8BA0]">TRENCH</div>
            <div className="font-bold text-[#38BDF8]">{st.progress}%</div>
          </div>
          <div className="rounded-lg border border-[#1E2937] bg-[#0D131B] px-2 py-1.5">
            <div className="text-[9px] text-[#7B8BA0]">LOCK</div>
            <div className={`font-bold ${st.lockCharge >= 60 ? 'text-[#4EBA87]' : 'text-[#E0A43E]'}`}>
              {st.lockCharge}%
            </div>
          </div>
          <div className="rounded-lg border border-[#1E2937] bg-[#0D131B] px-2 py-1.5">
            <div className="text-[9px] text-[#7B8BA0]">SHIELDS</div>
            <div className={`font-bold ${st.shields <= 35 ? 'text-[#F07171]' : 'text-[#E6EDF5]'}`}>
              {st.shields}%
            </div>
          </div>
          <div className="rounded-lg border border-[#1E2937] bg-[#0D131B] px-2 py-1.5">
            <div className="text-[9px] text-[#7B8BA0]">PROTONS</div>
            <div className="font-bold text-[#E0A43E]">{st.torpedoes}</div>
          </div>
        </div>
        <button
          type="button"
          disabled={st.finished}
          onClick={handleQuickPlay}
          className="min-h-[34px] rounded-lg border border-[#38BDF8]/50 bg-[#0D2131] px-2.5 text-[10px] font-bold uppercase text-[#7DD3FC] hover:border-[#38BDF8] disabled:opacity-40"
        >
          Quick Play
        </button>
      </div>

      <canvas
        ref={canvasRef}
        width={560}
        height={280}
        onPointerDown={(e) => {
          if (doneRef.current || stRef.current.finished) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          const rect = e.currentTarget.getBoundingClientRect();
          const cx = ((e.clientX - rect.left) / rect.width) * e.currentTarget.width;
          const cy = ((e.clientY - rect.top) / rect.height) * e.currentTarget.height;
          dragStartRef.current = { x: cx, y: cy };
          const tappedLane = snapCanvasXToLane(cx, 52, e.currentTarget.width, 3);
          if (
            cy <= 68 &&
            stRef.current.progress >= 75 &&
            stRef.current.lockCharge >= 60 &&
            stRef.current.lane === stRef.current.targetLane
          ) {
            act('fire_torpedo');
            dragStartRef.current = null;
            return;
          }
          if (tappedLane !== stRef.current.lane) {
            steerToLane(tappedLane);
          }
        }}
        onPointerMove={(e) => {
          if (!dragStartRef.current) return;
          const rect = e.currentTarget.getBoundingClientRect();
          const cx = ((e.clientX - rect.left) / rect.width) * e.currentTarget.width;
          const lane = snapCanvasXToLane(cx, 52, e.currentTarget.width, 3);
          if (lane !== stRef.current.lane) {
            steerToLane(lane);
          }
        }}
        onPointerCancel={() => { dragStartRef.current = null; }}
        onPointerUp={(e) => {
          if (e.currentTarget.hasPointerCapture(e.pointerId)) {
            e.currentTarget.releasePointerCapture(e.pointerId);
          }
          if (!dragStartRef.current) return;
          const rect = e.currentTarget.getBoundingClientRect();
          const cy = ((e.clientY - rect.top) / rect.height) * e.currentTarget.height;
          const dy = cy - dragStartRef.current.y;
          dragStartRef.current = null;
          if (dy < -32) {
            const ready =
              stRef.current.progress >= 75 &&
              stRef.current.lockCharge >= 60 &&
              stRef.current.lane === stRef.current.targetLane;
            act(ready ? 'fire_torpedo' : 'advance');
          }
        }}
        className="w-full rounded-xl border border-[#253142] bg-[#060B12] block touch-none cursor-crosshair"
      />

      <p className="rounded-lg border border-[#1E2937] bg-[#0D131B] px-3 py-2 text-xs text-[#CBD5E1] leading-snug">
        {st.lastNote}
      </p>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        <button
          type="button"
          disabled={st.finished || st.lane === 0}
          onClick={() => act('left')}
          className="min-h-[46px] rounded-xl border border-[#2C3A4F] bg-[#16202C] text-xs font-semibold text-white hover:border-[#38BDF8] disabled:opacity-40"
        >
          ← Port [A]
        </button>
        <button
          type="button"
          disabled={st.finished}
          onClick={() => act('advance')}
          className="min-h-[46px] rounded-xl border border-[#2C3A4F] bg-[#16202C] text-xs font-semibold text-[#38BDF8] hover:border-[#38BDF8] disabled:opacity-40"
        >
          Boost Ahead [W]
        </button>
        <button
          type="button"
          disabled={st.finished || st.lane === 2}
          onClick={() => act('right')}
          className="min-h-[46px] rounded-xl border border-[#2C3A4F] bg-[#16202C] text-xs font-semibold text-white hover:border-[#38BDF8] disabled:opacity-40"
        >
          Starboard [D] →
        </button>
        <button
          type="button"
          disabled={st.finished || st.torpedoes <= 0}
          onClick={() => act('fire_torpedo')}
          className={`min-h-[46px] rounded-xl text-xs font-bold transition-colors disabled:opacity-40 ${
            lockReady
              ? 'bg-[#4EBA87] text-[#08120D] shadow-[0_0_14px_rgba(78,186,135,0.45)]'
              : 'bg-[#E0A43E] text-[#0B0F14]'
          }`}
        >
          Fire Torpedo [Space]
        </button>
      </div>
    </div>
  );
};

// ============================================================================
// 27. HYPERWAVE SIGNAL INTERCEPT (3-Band Telemetry & Trace Jammer)
// ============================================================================
export const HyperwaveInterceptGame: React.FC<{
  onFinish: (won: boolean, score: number) => void;
  lore?: ResolvedEraCombatLore;
  scenario?: MinigameScenario;
}> = ({ onFinish, lore, scenario }) => {
  const eraLore = lore ?? getEraCombatLore();
  const reception = scenario?.kind === 'signal_reception';
  const subject = scenario?.subject ?? 'authorized transmissions';
  const [st, setSt] = useState(() => createHyperwaveInterceptState());
  const stRef = useRef(st);
  stRef.current = st;
  const doneRef = useRef(false);
  const specCanvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = specCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    let phase = 0;
    let last = performance.now();
    let raf = 0;

    const loop = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
      last = now;
      phase += dt * 6;
      const W = canvas.width;
      const H = canvas.height;
      paintBackdrop(ctx, W, H, 'orbital', {
        dim: 0.68,
        driftX: Math.sin(phase * 0.08) * 5,
        zoom: 1.05,
      });

      // Subtle oscilloscope grid
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.14)';
      ctx.lineWidth = 1;
      for (let gx = 45; gx < W; gx += 45) {
        ctx.beginPath();
        ctx.moveTo(gx, 0);
        ctx.lineTo(gx, H);
        ctx.stroke();
      }

      const cur = stRef.current;
      ([0, 1, 2] as SignalBand[]).forEach((band) => {
        const pkt = cur.bandPackets[band];
        const yMid = (H / 3) * band + H / 6;
        const col =
          pkt === 'cipher_burst'
            ? '#E0A43E'
            : pkt === 'allied_intel'
              ? '#38BDF8'
              : pkt === 'hunter_trace'
                ? '#F07171'
                : '#64748B';
        const amp = pkt === 'hunter_trace' ? 12 : pkt === 'cipher_burst' ? 11 : pkt === 'allied_intel' ? 9 : 3;
        const freq = pkt === 'hunter_trace' ? 0.085 : 0.04 + band * 0.014;
        ctx.save();
        ctx.shadowColor = col;
        ctx.shadowBlur = pkt ? 10 : 0;
        ctx.strokeStyle = col;
        ctx.lineWidth = pkt ? 2.6 : 1.2;
        ctx.beginPath();
        for (let x = 0; x <= W; x += 6) {
          const y = yMid + Math.sin(x * freq + phase + band * 2) * amp;
          if (x === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
        ctx.restore();
      });
      paintVignette(ctx, W, H, 0.45);
      paintCornerBevels(ctx, W, H, 'rgba(56, 189, 248, 0.5)');
      raf = window.requestAnimationFrame(loop);
    };
    raf = window.requestAnimationFrame(loop);
    return () => window.cancelAnimationFrame(raf);
  }, []);

  const commit = (next: ReturnType<typeof createHyperwaveInterceptState>) => {
    setSt(next);
    if (next.finished && !doneRef.current) {
      doneRef.current = true;
      playDatapadTone(next.won ? 'victory' : 'alert');
      window.setTimeout(() => onFinish(next.won, scoreHyperwaveIntercept(next)), 650);
    }
  };

  const receptionNote = (next: ReturnType<typeof createHyperwaveInterceptState>) => {
    if (!reception) return next.lastNote;
    if (next.finished) return next.won
      ? `Reception complete: ${next.captured} packets recovered and archived from ${subject}.`
      : next.traceRisk >= 100 ? 'Receiver overwhelmed by interference.' : 'Carrier window closed before enough packets were recovered.';
    if (next.tick === 1) return `Receive blue/gold packets from ${subject} across all three bands. Avoid red interference, apply a noise filter, or pause reception.`;
    return next.lastNote
      .replace('Jammer capacitors recharging — trace crept upward!', 'Noise filter cooling — interference increased.')
      .replace('Broadcast chaff burst! Cleared -28% counter-trace risk.', 'Applied receiver filter (−28% interference).')
      .replace('Decoded priority Gold Cipher Burst', 'Received priority gold packet')
      .replace('Captured clean subspace packet', 'Received clean subspace packet')
      .replace(/\+([12]) Intel/g, '+$1 packets')
      .replace('TRAP! Tapped a Hunter-Trace spike', 'Receiver encountered an interference spike')
      .replace('Went silent for one frequency cycle', 'Paused reception for one frequency cycle')
      .replace(/Trace/g, 'Interference');
  };

  const intercept = (band: SignalBand) => {
    if (doneRef.current || stRef.current.finished) return;
    const pkt = stRef.current.bandPackets[band];
    playDatapadTone(pkt === 'hunter_trace' || !pkt ? 'hazard' : 'confirm');
    commit(stepHyperwaveInterceptState(stRef.current, { kind: 'intercept', band }));
  };

  const jam = () => {
    if (doneRef.current || stRef.current.finished) return;
    playDatapadTone(stRef.current.jamCooldown > 0 ? 'hazard' : 'laser');
    commit(stepHyperwaveInterceptState(stRef.current, { kind: 'jam' }));
  };

  const pass = () => {
    if (doneRef.current || stRef.current.finished) return;
    playDatapadTone('nav');
    commit(stepHyperwaveInterceptState(stRef.current, { kind: 'pass' }));
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (doneRef.current) return;
      const k = e.key.toLowerCase();
      if (k === '1') intercept(0);
      else if (k === '2') intercept(1);
      else if (k === '3') intercept(2);
      else if (k === 'j') jam();
      else if (e.key === ' ') {
        e.preventDefault();
        pass();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const bandLabels = ['Band I · Low', 'Band II · Mid', 'Band III · High'];

  return (
    <div className="space-y-3" data-testid="hyperwave-intercept-game" data-scenario={reception ? scenario.kind : "default"}>
      <RunMeter label={reception ? "Packets" : "Intel"} value={st.captured} max={st.targetCaptures}
        cue={st.traceRisk > 70 ? (reception ? 'Pause reception' : 'Go dark') : (st.maxTicks - st.tick) + ' ticks left'} alert={st.traceRisk > 70} />
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#243447] bg-[#0B141F] px-2.5 py-1 font-mono-tabular text-[10px]">
        <span className="text-[#7DD3FC] font-bold uppercase">
          {reception ? `Receiving: ${subject}` : `Intercepting: ${eraLore.enemy.factionName} HoloNet Relay`}
        </span>
        <span className="text-[#E0A43E] uppercase">{reception ? scenario.label : eraLore.codeAgency}</span>
      </div>
      <canvas
        ref={specCanvasRef}
        width={540}
        height={104}
        className="w-full rounded-xl border border-[#1E2E3F] bg-[#060D16] block"
      />
      <div className="grid grid-cols-3 gap-2 text-center font-mono-tabular text-xs">
        <div className="rounded-lg border border-[#1E2937] bg-[#0D131B] p-2">
          <div className="text-[10px] text-[#7B8BA0]">{reception ? 'PACKETS RECEIVED' : 'INTEL CAPTURED'}</div>
          <div className="font-bold text-[#4EBA87]">
            {st.captured} / {st.targetCaptures}
          </div>
        </div>
        <div className="rounded-lg border border-[#1E2937] bg-[#0D131B] p-2">
          <div className="text-[10px] text-[#7B8BA0]">{reception ? 'INTERFERENCE' : 'TRACE RISK'}</div>
          <div className={`font-bold ${st.traceRisk >= 70 ? 'text-[#F07171]' : 'text-[#E0A43E]'}`}>
            {st.traceRisk}%
          </div>
        </div>
        <div className="rounded-lg border border-[#1E2937] bg-[#0D131B] p-2">
          <div className="text-[10px] text-[#7B8BA0]">CYCLE</div>
          <div className="font-bold text-[#38BDF8]">
            {st.tick} / {st.maxTicks}
          </div>
        </div>
      </div>

      <div className="space-y-2">
        {([0, 1, 2] as SignalBand[]).map((band) => {
          const pkt = st.bandPackets[band];
          const toneClass =
            pkt === 'cipher_burst'
              ? 'border-[#E0A43E]/70 bg-[#241C0F] text-[#F4D18C]'
              : pkt === 'allied_intel'
                ? 'border-[#38BDF8]/65 bg-[#0F2131] text-[#BAE6FD]'
                : pkt === 'hunter_trace'
                  ? 'border-[#F07171]/65 bg-[#2A1215] text-[#FCA5A5]'
                  : 'border-[#253142] bg-[#0D131B] text-[#7B8BA0]';

          const statusText =
            pkt === 'cipher_burst'
              ? (reception ? 'PRIORITY PACKET (+2)' : 'GOLD CIPHER BURST (+2 Intel)')
              : pkt === 'allied_intel'
                ? (reception ? 'CLEAN PACKET (+1)' : 'TARGET TELEMETRY (+1 Intel)')
                : pkt === 'hunter_trace'
                  ? (reception ? 'INTERFERENCE SPIKE (Avoid!)' : 'HOSTILE TRACE SPIKE (Avoid!)')
                  : 'Static Carrier';

          return (
            <button
              key={band}
              type="button"
              disabled={st.finished}
              onClick={() => intercept(band)}
              className={`w-full min-h-[54px] flex items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-left transition-colors hover:brightness-110 disabled:opacity-50 ${toneClass}`}
            >
              <div>
                <div className="font-mono-tabular text-[11px] uppercase tracking-wider opacity-85">
                  [{band + 1}] {bandLabels[band]}
                </div>
                <div className="text-sm font-semibold">{statusText}</div>
              </div>
              <span className="shrink-0 rounded-md border border-current/30 px-2.5 py-1 text-[11px] font-bold">
                Tap Band
              </span>
            </button>
          );
        })}
      </div>

      <p className="rounded-lg border border-[#1E2937] bg-[#0D131B] px-3 py-2 text-xs text-[#CBD5E1] leading-snug">
        {receptionNote(st)}
      </p>

      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          disabled={st.finished || st.jamCooldown > 0}
          onClick={jam}
          className="min-h-[46px] rounded-xl border border-[#38BDF8]/50 bg-[#132535] text-xs font-bold text-[#BAE6FD] hover:bg-[#193248] disabled:opacity-45"
        >
          {st.jamCooldown > 0 ? `${reception ? 'Filter' : 'Jammer'} Cooling (${st.jamCooldown})` : reception ? 'Apply Filter (-28% Interference) [J]' : 'Chaff Jammer (-28% Trace) [J]'}
        </button>
        <button
          type="button"
          disabled={st.finished}
          onClick={pass}
          className="min-h-[46px] rounded-xl border border-[#2C3A4F] bg-[#16202C] text-xs font-semibold text-[#CBD5E1] hover:border-[#94A3B8] disabled:opacity-45"
        >
          {reception ? 'Pause (-6% Interference) [Space]' : 'Go Dark (-6% Trace) [Space]'}
        </button>
      </div>
    </div>
  );
};

// ============================================================================
// 28. IMPERIAL CHAIN-CODE CIPHER (4-Slot Aurebesh Mastermind)
// ============================================================================
export const ImperialCodeCylinderGame: React.FC<{
  onFinish: (won: boolean, score: number) => void;
  lore?: ResolvedEraCombatLore;
  scenario?: MinigameScenario;
}> = ({ onFinish, lore, scenario }) => {
  const eraLore = lore ?? getEraCombatLore();
  const authorized = scenario?.kind === 'authorized_cipher';
  const subject = scenario?.subject ?? 'authorized access code';
  const [st, setSt] = useState(() => createCodeCylinderState());
  const stRef = useRef(st);
  stRef.current = st;
  const [draft, setDraft] = useState<AurebeshGlyph[]>(['Aurek', 'Besh', 'Cresh', 'Dorn']);
  const [cursor, setCursor] = useState<number>(0);
  const doneRef = useRef(false);

  const pickGlyph = (g: AurebeshGlyph) => {
    if (doneRef.current || stRef.current.finished) return;
    playDatapadTone('nav');
    setDraft((prev) => {
      const next = [...prev];
      next[cursor] = g;
      return next;
    });
    setCursor((prev) => (prev + 1) % 4);
  };

  const submitProbe = () => {
    if (doneRef.current || stRef.current.finished) return;
    const next = submitCodeCylinderGuess(
      stRef.current,
      draft as [AurebeshGlyph, AurebeshGlyph, AurebeshGlyph, AurebeshGlyph]
    );
    setSt(next);
    if (next.finished && !doneRef.current) {
      doneRef.current = true;
      playDatapadTone(next.won ? 'victory' : 'alert');
      window.setTimeout(() => onFinish(next.won, scoreCodeCylinder(next)), 700);
    } else {
      playDatapadTone('confirm');
    }
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (doneRef.current) return;
      const idx = Number(e.key) - 1;
      if (idx >= 0 && idx < AUREBESH_GLYPHS.length) {
        pickGlyph(AUREBESH_GLYPHS[idx]);
      } else if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        submitProbe();
      } else if (e.key === 'ArrowLeft') {
        setCursor((c) => (c + 3) % 4);
      } else if (e.key === 'ArrowRight') {
        setCursor((c) => (c + 1) % 4);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  return (
    <div className="space-y-3" data-testid="imperial-code-cylinder-game" data-scenario={authorized ? scenario.kind : "default"}>
      <RunMeter label="Probes" value={st.maxAttempts - st.attempts.length} max={st.maxAttempts}
        cue={'Editing slot ' + (cursor + 1) + ' of 4'} alert={st.attempts.length + 1 >= st.maxAttempts} />
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono-tabular">
        <span className="text-[#94A3B8]">
          Probes Used: <strong className="text-[#38BDF8]">{st.attempts.length} / {st.maxAttempts}</strong>
        </span>
        <span className="text-[#E0A43E] font-bold uppercase">{authorized ? `${scenario.label} · ${subject}` : `${eraLore.codeAgency} · Chain Cipher`}</span>
      </div>

      {/* Active 4-Slot Probe Entry & Glyph Palette on Painted Durasteel Plate */}
      <div className="relative rounded-2xl border border-[#3a4b61] p-3 space-y-2.5 overflow-hidden">
        <BackdropCanvas backdrop="durasteel" dim={0.62} moteColor="rgba(224,164,62,0.28)" moteCount={10} cornerColor="rgba(56,189,248,0.5)" />
        <div className="relative z-10 grid grid-cols-4 gap-2">
          {draft.map((glyph, i) => (
            <button
              key={i}
              type="button"
              disabled={st.finished}
              aria-pressed={cursor === i}
              onClick={() => setCursor(i)}
              className={`min-h-[54px] rounded-xl border px-2 py-2 text-center font-mono-tabular text-xs font-bold transition-colors backdrop-blur-[1px] ${
                cursor === i
                  ? 'border-[#38BDF8] bg-[#132638]/92 text-white shadow-[0_0_12px_rgba(56,189,248,0.25)]'
                  : 'border-[#334459] bg-[#0D131B]/86 text-[#CBD5E1]'
              }`}
            >
              <div className="text-[10px] text-[#7DD3FC]">SLOT {i + 1}</div>
              <div>{glyph}</div>
            </button>
          ))}
        </div>

        {/* Aurebesh Glyph Palette */}
        <div className="relative z-10 grid grid-cols-3 sm:grid-cols-6 gap-1.5">
          {AUREBESH_GLYPHS.map((g, idx) => (
            <button
              key={g}
              type="button"
              disabled={st.finished}
              onClick={() => pickGlyph(g)}
              className="min-h-[44px] rounded-lg border border-[#3c4f68] bg-[#121c28]/90 px-2 text-xs font-semibold text-[#E6EDF5] hover:border-[#E0A43E] disabled:opacity-45"
            >
              <span className="text-[10px] text-[#E0A43E] mr-1">[{idx + 1}]</span>
              {g}
            </button>
          ))}
        </div>
      </div>

      {/* Previous Probes History */}
      <div className="max-h-36 overflow-y-auto overscroll-y-contain touch-pan-y space-y-1.5 rounded-xl border border-[#1E2937] bg-[#0B1017] p-2.5">
        {st.attempts.length === 0 ? (
          <p className="text-xs text-[#7B8BA0] text-center py-2">
            {authorized ? 'No verification attempts yet. Select four distinct glyphs and submit for verification.' : 'No probes transmitted yet. Select 4 Aurebesh glyphs and Transmit Probe.'}
          </p>
        ) : (
          [...st.attempts].reverse().map((att, idx) => (
            <div
              key={idx}
              className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#1E2937] bg-[#111720] px-2.5 py-1.5 text-xs font-mono-tabular"
            >
              <span className="text-[#CBD5E1]">
                #{st.attempts.length - idx}: {att.guess.join(' · ')}
              </span>
              <span className="flex items-center gap-2">
                <span className="text-[#4EBA87]">{att.exact} Exact</span>
                <span className="text-[#E0A43E]">{att.misplaced} Misplaced</span>
              </span>
            </div>
          ))
        )}
      </div>

      <p className="rounded-lg border border-[#1E2937] bg-[#0D131B] px-3 py-2 text-xs text-[#CBD5E1]">
        {authorized
          ? st.finished
            ? st.won ? `Verification complete for ${subject} in ${st.attempts.length} attempts.` : `Verification closed. Correct sequence: ${st.secret.join(' · ')}.`
            : st.attempts.length === 0 ? `Verify the four-glyph authorized code for ${subject} within six attempts. Feedback distinguishes exact slots from misplaced glyphs.` : st.lastNote
          : st.lastNote}
      </p>

      <button
        type="button"
        disabled={st.finished}
        onClick={submitProbe}
        className="w-full min-h-[48px] rounded-xl bg-[#E0A43E] text-sm font-bold text-[#0B0F14] hover:bg-[#EBBA61] disabled:opacity-45"
      >
        {authorized ? 'Verify Access Code [Enter]' : 'Transmit Cipher Probe [Enter]'}
      </button>
    </div>
  );
};

// ============================================================================
// 29. CARBONITE & CRYO-STASIS CALIBRATION (Thermal & Pressure Stabilization)
// ============================================================================
export const CarboniteCalibrationGame: React.FC<{
  onFinish: (won: boolean, score: number) => void;
  lore?: ResolvedEraCombatLore;
  scenario?: MinigameScenario;
}> = ({ onFinish, lore, scenario }) => {
  const eraLore = lore ?? getEraCombatLore();
  const calibration = scenario?.kind === 'chamber_calibration';
  const subject = scenario?.subject ?? 'equipment chamber';
  const [st, setSt] = useState(() => createCarboniteCalibrationState());
  const stRef = useRef(st);
  stRef.current = st;
  const doneRef = useRef(false);
  const cryoCanvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = cryoCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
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
      const ok = cur.temperature >= 38 && cur.temperature <= 62 && cur.pressure >= 38 && cur.pressure <= 62;

      paintBackdrop(ctx, W, H, 'durasteel', {
        dim: 0.44,
        tint: ok ? 'rgba(14, 62, 54, 0.34)' : cur.temperature > 65 ? 'rgba(92, 26, 20, 0.38)' : 'rgba(14, 42, 72, 0.36)',
        zoom: 1.04,
      });

      // Brushed Metallic Hydraulic Pistons
      const pistonInset = 32 + (cur.pressure / 100) * 60;
      const pGrad = ctx.createLinearGradient(0, H / 2 - 20, 0, H / 2 + 20);
      pGrad.addColorStop(0, '#64748B');
      pGrad.addColorStop(0.35, '#CBD5E1');
      pGrad.addColorStop(0.75, '#334155');
      pGrad.addColorStop(1, '#0F172A');
      ctx.fillStyle = pGrad;
      ctx.strokeStyle = '#0F172A';
      ctx.lineWidth = 2;
      ctx.fillRect(0, H / 2 - 18, pistonInset, 36);
      ctx.strokeRect(0, H / 2 - 18, pistonInset, 36);
      ctx.fillRect(W - pistonInset, H / 2 - 18, pistonInset, 36);
      ctx.strokeRect(W - pistonInset, H / 2 - 18, pistonInset, 36);

      // Central Carbonite Chamber Cylinder
      const glow = ok ? '#4EBA87' : cur.temperature > 65 ? '#F07171' : '#38BDF8';
      const chamberG = ctx.createLinearGradient(W / 2 - 58, 0, W / 2 + 58, 0);
      chamberG.addColorStop(0, `${glow}33`);
      chamberG.addColorStop(0.5, `${glow}18`);
      chamberG.addColorStop(1, `${glow}44`);
      ctx.strokeStyle = glow;
      ctx.fillStyle = chamberG;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.roundRect(W / 2 - 58, 16, 116, H - 32, 10);
      ctx.fill();
      ctx.stroke();

      // Rising cryo vapor particles
      for (let i = 0; i < 16; i++) {
        const px = W / 2 - 44 + ((i * 23 + Math.sin(t * 2 + i) * 14) % 88);
        const py = H - 18 - (((t * 34 + i * 19) % (H - 36)));
        ctx.fillStyle = ok ? 'rgba(123, 227, 181, 0.58)' : 'rgba(125, 211, 252, 0.52)';
        ctx.beginPath();
        ctx.arc(px, py, 3.2, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'bold 10px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(calibration ? (ok ? 'CALIBRATION NOMINAL' : 'ADJUST HEAT / PRESSURE') : (ok ? 'STASIS LOCK NOMINAL' : 'CALIBRATING TIBANNA VAPOR'), W / 2, H / 2 + 4);

      paintVignette(ctx, W, H, 0.44);
      paintCornerBevels(ctx, W, H, `${glow}aa`);
      void drawHoloScanlinesAndBrackets;
      raf = window.requestAnimationFrame(loop);
    };
    raf = window.requestAnimationFrame(loop);
    return () => window.cancelAnimationFrame(raf);
  }, []);

  const act = (action: 'cool_pressurize' | 'heat_bleed' | 'cool_bleed' | 'heat_pressurize') => {
    if (doneRef.current || stRef.current.finished) return;
    const next = stepCarboniteCalibration(stRef.current, action);
    setSt(next);
    if (next.finished && !doneRef.current) {
      doneRef.current = true;
      playDatapadTone(next.won ? 'victory' : 'alert');
      window.setTimeout(() => onFinish(next.won, scoreCarboniteCalibration(next)), 650);
    } else {
      playDatapadTone(next.stableCycles > stRef.current.stableCycles ? 'confirm' : 'nav');
    }
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (doneRef.current) return;
      const k = e.key.toLowerCase();
      if (k === 'q') act('cool_pressurize');
      else if (k === 'w') act('heat_pressurize');
      else if (k === 'a') act('cool_bleed');
      else if (k === 's') act('heat_bleed');
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const forecast = (action: Parameters<typeof stepCarboniteCalibration>[1]) => {
    const next = stepCarboniteCalibration(st, action, () => 0.5);
    return <span className="block mt-1 text-xs text-white">≈ {next.temperature}% / {next.pressure}%</span>;
  };
  const tempOk = st.temperature >= 38 && st.temperature <= 62;
  const pressOk = st.pressure >= 38 && st.pressure <= 62;

  return (
    <div className="space-y-3" data-testid="carbonite-calibration-game" data-scenario={calibration ? scenario.kind : "default"}>
      <RunMeter label="Stable" value={st.stableCycles} max={st.targetStableCycles}
        cue={(tempOk ? 'Heat OK' : st.temperature > 62 ? 'Cool' : 'Heat') + ' · ' + (pressOk ? 'Pressure OK' : st.pressure > 62 ? 'Bleed' : 'Pressurize')} alert={!tempOk || !pressOk} />
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#243447] bg-[#0B141F] px-2.5 py-1 font-mono-tabular text-[10px]">
        <span className="text-[#7DD3FC] font-bold uppercase">
          {calibration ? scenario.label : 'Cryo-Freeze Facility'} · {eraLore.eraLabel}
        </span>
        <span className="text-[#E0A43E] uppercase">{calibration ? `Equipment: ${subject}` : `Contractor: ${eraLore.syndicateRivals[2]}`}</span>
      </div>
      <canvas
        ref={cryoCanvasRef}
        width={540}
        height={118}
        className="w-full rounded-xl border border-[#253142] bg-[#060B12] block"
      />
      <div className="grid grid-cols-3 gap-2 text-center font-mono-tabular text-xs">
        <div className="rounded-lg border border-[#1E2937] bg-[#0D131B] p-2">
          <div className="text-[10px] text-[#7B8BA0]">STABILITY LOCKS</div>
          <div className="font-bold text-[#4EBA87]">
            {st.stableCycles} / {st.targetStableCycles}
          </div>
        </div>
        <div className="rounded-lg border border-[#1E2937] bg-[#0D131B] p-2">
          <div className="text-[10px] text-[#7B8BA0]">{calibration ? 'TEMPERATURE' : 'CRYO TEMP'}</div>
          <div className={`font-bold ${tempOk ? 'text-[#4EBA87]' : 'text-[#38BDF8]'}`}>
            {st.temperature}%
          </div>
        </div>
        <div className="rounded-lg border border-[#1E2937] bg-[#0D131B] p-2">
          <div className="text-[10px] text-[#7B8BA0]">PRESSURE</div>
          <div className={`font-bold ${pressOk ? 'text-[#4EBA87]' : 'text-[#E0A43E]'}`}>
            {st.pressure}%
          </div>
        </div>
      </div>

      {/* Dual Chamber Gauges with Target 38-62% Band */}
      <div className="space-y-3 rounded-xl border border-[#253142] bg-[#0B1017] p-3.5">
        <div>
          <div className="flex justify-between text-[11px] font-mono-tabular text-[#CBD5E1] mb-1">
            <span>{calibration ? 'Temperature' : 'Cryo Temperature'} (Target 38–62%)</span>
            <span className={tempOk ? 'text-[#4EBA87]' : 'text-[#F07171]'}>
              {tempOk ? 'NOMINAL' : 'OUT OF BAND'}
            </span>
          </div>
          <div className="relative h-5 rounded-full bg-[#131D29] overflow-hidden border border-[#253142]">
            <div className="absolute inset-y-0 left-[38%] w-[24%] bg-[#4EBA87]/25 border-x border-[#4EBA87]/60" />
            <div
              className="absolute inset-y-0.5 w-2.5 -ml-1.5 rounded-full bg-[#38BDF8] shadow-[0_0_8px_#38BDF8]"
              style={{ left: `${st.temperature}%` }}
            />
          </div>
        </div>

        <div>
          <div className="flex justify-between text-[11px] font-mono-tabular text-[#CBD5E1] mb-1">
            <span>{calibration ? 'Chamber Pressure' : 'Tibanna Carbonite Pressure'} (Target 38–62%)</span>
            <span className={pressOk ? 'text-[#4EBA87]' : 'text-[#E0A43E]'}>
              {pressOk ? 'NOMINAL' : 'OUT OF BAND'}
            </span>
          </div>
          <div className="relative h-5 rounded-full bg-[#131D29] overflow-hidden border border-[#253142]">
            <div className="absolute inset-y-0 left-[38%] w-[24%] bg-[#4EBA87]/25 border-x border-[#4EBA87]/60" />
            <div
              className="absolute inset-y-0.5 w-2.5 -ml-1.5 rounded-full bg-[#E0A43E] shadow-[0_0_8px_#E0A43E]"
              style={{ left: `${st.pressure}%` }}
            />
          </div>
        </div>

        <div className="text-center font-mono-tabular text-[11px] text-[#7B8BA0]">
          Chamber Cycle {st.cycle} / {st.maxCycles} · Avoid extreme &lt;5% or &gt;95% rupture!
        </div>
      </div>

      <p className="rounded-lg border border-[#1E2937] bg-[#0D131B] px-3 py-2 text-xs text-[#CBD5E1]">
        {calibration
          ? st.finished
            ? st.won ? `${subject} passed four stabilization cycles. Calibration complete.` : `${subject} failed the chamber calibration trial.`
            : st.cycle === 1 ? `Set temperature and chamber pressure for ${subject} within 38–62% for four stabilization cycles.` : st.lastNote
          : st.lastNote}
      </p>

      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          disabled={st.finished}
          onClick={() => act('cool_pressurize')}
          className="min-h-[48px] rounded-xl border border-[#2C3A4F] bg-[#16202C] px-3 text-xs font-semibold text-[#BAE6FD] hover:border-[#38BDF8] disabled:opacity-45"
        >
          [Q] Cool Temp / +Pressure
          {forecast('cool_pressurize')}
        </button>
        <button
          type="button"
          disabled={st.finished}
          onClick={() => act('heat_pressurize')}
          className="min-h-[48px] rounded-xl border border-[#2C3A4F] bg-[#16202C] px-3 text-xs font-semibold text-[#F4D18C] hover:border-[#E0A43E] disabled:opacity-45"
        >
          [W] Heat Temp / +Pressure
          {forecast('heat_pressurize')}
        </button>
        <button
          type="button"
          disabled={st.finished}
          onClick={() => act('cool_bleed')}
          className="min-h-[48px] rounded-xl border border-[#2C3A4F] bg-[#16202C] px-3 text-xs font-semibold text-[#93C5FD] hover:border-[#38BDF8] disabled:opacity-45"
        >
          [A] Cool Temp / -Bleed
          {forecast('cool_bleed')}
        </button>
        <button
          type="button"
          disabled={st.finished}
          onClick={() => act('heat_bleed')}
          className="min-h-[48px] rounded-xl border border-[#2C3A4F] bg-[#16202C] px-3 text-xs font-semibold text-[#FCA5A5] hover:border-[#F07171] disabled:opacity-45"
        >
          [S] Heat Temp / -Bleed
          {forecast('heat_bleed')}
        </button>
      </div>
    </div>
  );
};
