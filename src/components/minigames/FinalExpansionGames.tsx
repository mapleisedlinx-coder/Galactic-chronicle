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
import { playDatapadTone } from '../../engine/sound';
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
export const TrenchTorpedoRunGame: React.FC<{ onFinish: (won: boolean, score: number) => void }> = ({
  onFinish,
}) => {
  const [st, setSt] = useState(() => createTrenchTorpedoState());
  const stRef = useRef(st);
  stRef.current = st;
  const doneRef = useRef(false);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const commit = (next: ReturnType<typeof createTrenchTorpedoState>) => {
    setSt(next);
    if (next.finished && !doneRef.current) {
      doneRef.current = true;
      playDatapadTone(next.won ? 'victory' : 'alert');
      window.setTimeout(() => onFinish(next.won, scoreTrenchTorpedo(next)), 650);
    }
  };

  const act = (action: 'left' | 'right' | 'advance' | 'fire_torpedo') => {
    if (doneRef.current || stRef.current.finished) return;
    if (action === 'fire_torpedo') {
      playDatapadTone('laser');
    } else if (action === 'advance') {
      playDatapadTone('hyperspace');
    } else {
      playDatapadTone('nav');
    }
    commit(stepTrenchTorpedoState(stRef.current, action));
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

      // Trench armor walls
      ctx.fillStyle = '#0F172A';
      ctx.fillRect(0, 0, 52, H);
      ctx.fillRect(W - 52, 0, 52, H);
      ctx.strokeStyle = '#334155';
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
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.22)';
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
      ctx.fillStyle = lockReady ? 'rgba(78, 186, 135, 0.2)' : 'rgba(224, 164, 62, 0.14)';
      ctx.lineWidth = 2;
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

      // Player Starfighter
      const px = laneCenters[cur.lane];
      drawPlayerStarfighterSprite(ctx, px, H - 36, 0.92, true, 0);

      drawHoloScanlinesAndBrackets(ctx, W, H, lockReady ? 'rgba(78, 186, 135, 0.55)' : 'rgba(56, 189, 248, 0.4)');
      raf = window.requestAnimationFrame(loop);
    };

    raf = window.requestAnimationFrame(loop);
    return () => window.cancelAnimationFrame(raf);
  }, []);

  const lockReady = st.progress >= 75 && st.lockCharge >= 60 && st.lane === st.targetLane;

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-4 gap-2 text-center font-mono-tabular text-xs">
        <div className="rounded-lg border border-[#1E2937] bg-[#0D131B] p-2">
          <div className="text-[10px] text-[#7B8BA0]">TRENCH</div>
          <div className="font-bold text-[#38BDF8]">{st.progress}%</div>
        </div>
        <div className="rounded-lg border border-[#1E2937] bg-[#0D131B] p-2">
          <div className="text-[10px] text-[#7B8BA0]">LOCK</div>
          <div className={`font-bold ${st.lockCharge >= 60 ? 'text-[#4EBA87]' : 'text-[#E0A43E]'}`}>
            {st.lockCharge}%
          </div>
        </div>
        <div className="rounded-lg border border-[#1E2937] bg-[#0D131B] p-2">
          <div className="text-[10px] text-[#7B8BA0]">SHIELDS</div>
          <div className={`font-bold ${st.shields <= 35 ? 'text-[#F07171]' : 'text-[#E6EDF5]'}`}>
            {st.shields}%
          </div>
        </div>
        <div className="rounded-lg border border-[#1E2937] bg-[#0D131B] p-2">
          <div className="text-[10px] text-[#7B8BA0]">PROTONS</div>
          <div className="font-bold text-[#E0A43E]">{st.torpedoes}</div>
        </div>
      </div>

      <canvas
        ref={canvasRef}
        width={420}
        height={210}
        className="w-full rounded-xl border border-[#253142] bg-[#060B12] block"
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
}> = ({ onFinish }) => {
  const [st, setSt] = useState(() => createHyperwaveInterceptState());
  const stRef = useRef(st);
  stRef.current = st;
  const doneRef = useRef(false);

  const commit = (next: ReturnType<typeof createHyperwaveInterceptState>) => {
    setSt(next);
    if (next.finished && !doneRef.current) {
      doneRef.current = true;
      playDatapadTone(next.won ? 'victory' : 'alert');
      window.setTimeout(() => onFinish(next.won, scoreHyperwaveIntercept(next)), 650);
    }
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
    <div className="space-y-3">
      <div className="grid grid-cols-3 gap-2 text-center font-mono-tabular text-xs">
        <div className="rounded-lg border border-[#1E2937] bg-[#0D131B] p-2">
          <div className="text-[10px] text-[#7B8BA0]">INTEL CAPTURED</div>
          <div className="font-bold text-[#4EBA87]">
            {st.captured} / {st.targetCaptures}
          </div>
        </div>
        <div className="rounded-lg border border-[#1E2937] bg-[#0D131B] p-2">
          <div className="text-[10px] text-[#7B8BA0]">TRACE RISK</div>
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
              ? 'GOLD CIPHER BURST (+2 Intel)'
              : pkt === 'allied_intel'
                ? 'TARGET TELEMETRY (+1 Intel)'
                : pkt === 'hunter_trace'
                  ? 'HOSTILE TRACE SPIKE (Avoid!)'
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
        {st.lastNote}
      </p>

      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          disabled={st.finished || st.jamCooldown > 0}
          onClick={jam}
          className="min-h-[46px] rounded-xl border border-[#38BDF8]/50 bg-[#132535] text-xs font-bold text-[#BAE6FD] hover:bg-[#193248] disabled:opacity-45"
        >
          {st.jamCooldown > 0 ? `Jammer Cooling (${st.jamCooldown})` : 'Chaff Jammer (-28% Trace) [J]'}
        </button>
        <button
          type="button"
          disabled={st.finished}
          onClick={pass}
          className="min-h-[46px] rounded-xl border border-[#2C3A4F] bg-[#16202C] text-xs font-semibold text-[#CBD5E1] hover:border-[#94A3B8] disabled:opacity-45"
        >
          Go Dark (-6% Trace) [Space]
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
}> = ({ onFinish }) => {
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
    <div className="space-y-3">
      <div className="flex items-center justify-between text-xs font-mono-tabular">
        <span className="text-[#94A3B8]">
          Probes Used: <strong className="text-[#38BDF8]">{st.attempts.length} / {st.maxAttempts}</strong>
        </span>
        <span className="text-[#E0A43E]">4-Slot Chain Cipher</span>
      </div>

      {/* Active 4-Slot Probe Entry */}
      <div className="grid grid-cols-4 gap-2">
        {draft.map((glyph, i) => (
          <button
            key={i}
            type="button"
            disabled={st.finished}
            onClick={() => setCursor(i)}
            className={`min-h-[52px] rounded-xl border px-2 py-2 text-center font-mono-tabular text-xs font-bold transition-colors ${
              cursor === i
                ? 'border-[#38BDF8] bg-[#132638] text-white'
                : 'border-[#253142] bg-[#0D131B] text-[#CBD5E1]'
            }`}
          >
            <div className="text-[10px] text-[#7B8BA0]">SLOT {i + 1}</div>
            <div>{glyph}</div>
          </button>
        ))}
      </div>

      {/* Aurebesh Glyph Palette */}
      <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5">
        {AUREBESH_GLYPHS.map((g, idx) => (
          <button
            key={g}
            type="button"
            disabled={st.finished}
            onClick={() => pickGlyph(g)}
            className="min-h-[44px] rounded-lg border border-[#2C3A4F] bg-[#16202C] px-2 text-xs font-semibold text-[#E6EDF5] hover:border-[#E0A43E] disabled:opacity-45"
          >
            <span className="text-[10px] text-[#7B8BA0] mr-1">[{idx + 1}]</span>
            {g}
          </button>
        ))}
      </div>

      {/* Previous Probes History */}
      <div className="max-h-36 overflow-y-auto overscroll-y-contain touch-pan-y space-y-1.5 rounded-xl border border-[#1E2937] bg-[#0B1017] p-2.5">
        {st.attempts.length === 0 ? (
          <p className="text-xs text-[#7B8BA0] text-center py-2">
            No probes transmitted yet. Select 4 Aurebesh glyphs and Transmit Probe.
          </p>
        ) : (
          st.attempts.map((att, idx) => (
            <div
              key={idx}
              className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#1E2937] bg-[#111720] px-2.5 py-1.5 text-xs font-mono-tabular"
            >
              <span className="text-[#CBD5E1]">
                #{idx + 1}: {att.guess.join(' · ')}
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
        {st.lastNote}
      </p>

      <button
        type="button"
        disabled={st.finished}
        onClick={submitProbe}
        className="w-full min-h-[48px] rounded-xl bg-[#E0A43E] text-sm font-bold text-[#0B0F14] hover:bg-[#EBBA61] disabled:opacity-45"
      >
        Transmit Cipher Probe [Enter]
      </button>
    </div>
  );
};

// ============================================================================
// 29. CARBONITE & CRYO-STASIS CALIBRATION (Thermal & Pressure Stabilization)
// ============================================================================
export const CarboniteCalibrationGame: React.FC<{
  onFinish: (won: boolean, score: number) => void;
}> = ({ onFinish }) => {
  const [st, setSt] = useState(() => createCarboniteCalibrationState());
  const stRef = useRef(st);
  stRef.current = st;
  const doneRef = useRef(false);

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

  const tempOk = st.temperature >= 38 && st.temperature <= 62;
  const pressOk = st.pressure >= 38 && st.pressure <= 62;

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-3 gap-2 text-center font-mono-tabular text-xs">
        <div className="rounded-lg border border-[#1E2937] bg-[#0D131B] p-2">
          <div className="text-[10px] text-[#7B8BA0]">STABILITY LOCKS</div>
          <div className="font-bold text-[#4EBA87]">
            {st.stableCycles} / {st.targetStableCycles}
          </div>
        </div>
        <div className="rounded-lg border border-[#1E2937] bg-[#0D131B] p-2">
          <div className="text-[10px] text-[#7B8BA0]">CRYO TEMP</div>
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
            <span>Cryo Temperature (Target 38–62%)</span>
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
            <span>Tibanna Carbonite Pressure (Target 38–62%)</span>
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
        {st.lastNote}
      </p>

      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          disabled={st.finished}
          onClick={() => act('cool_pressurize')}
          className="min-h-[48px] rounded-xl border border-[#2C3A4F] bg-[#16202C] px-3 text-xs font-semibold text-[#BAE6FD] hover:border-[#38BDF8] disabled:opacity-45"
        >
          [Q] Cool Temp / +Pressure
        </button>
        <button
          type="button"
          disabled={st.finished}
          onClick={() => act('heat_pressurize')}
          className="min-h-[48px] rounded-xl border border-[#2C3A4F] bg-[#16202C] px-3 text-xs font-semibold text-[#F4D18C] hover:border-[#E0A43E] disabled:opacity-45"
        >
          [W] Heat Temp / +Pressure
        </button>
        <button
          type="button"
          disabled={st.finished}
          onClick={() => act('cool_bleed')}
          className="min-h-[48px] rounded-xl border border-[#2C3A4F] bg-[#16202C] px-3 text-xs font-semibold text-[#93C5FD] hover:border-[#38BDF8] disabled:opacity-45"
        >
          [A] Cool Temp / -Bleed
        </button>
        <button
          type="button"
          disabled={st.finished}
          onClick={() => act('heat_bleed')}
          className="min-h-[48px] rounded-xl border border-[#2C3A4F] bg-[#16202C] px-3 text-xs font-semibold text-[#FCA5A5] hover:border-[#F07171] disabled:opacity-45"
        >
          [S] Heat Temp / -Bleed
        </button>
      </div>
    </div>
  );
};
