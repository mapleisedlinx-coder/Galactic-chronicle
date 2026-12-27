import React from 'react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { CheckCircle2, Play, Zap } from 'lucide-react';
import type { CharacterState } from '../../engine/types';
import {
  evaluateReflexPulseAttempt,
  getReflexDrillZones,
  REFLEX_PULSE_ROUNDS,
  resolveYouthReflexPulseSeries,
  type YouthActionResult,
  type YouthStageDef,
} from '../../engine/youthEngine';
import { playDatapadTone } from '../../engine/sound';
import { TAP_BOUNCE_GUARD_MS } from './controls';

// ============================================================================
// 1. MULTI-PULSE REFLEX DRILL (Start + 3 Timed Locks, Surging Velocity)
// ============================================================================
type PulseRoundGrade = 'pending' | 'gold' | 'silver' | 'standard';

export const ReflexPulseSubgame: React.FC<{
  state: CharacterState;
  stage: YouthStageDef;
  open: boolean;
  goldAchieved: boolean;
  drillPlayedThisYear: boolean;
  drillYearTier: string;
  reduceMotion: boolean;
  onCommitResult: (res: YouthActionResult) => void;
}> = ({
  state,
  stage,
  open,
  goldAchieved,
  drillPlayedThisYear,
  drillYearTier,
  reduceMotion,
  onCommitResult,
}) => {
  const zones = useMemo(() => getReflexDrillZones(stage.id), [stage.id]);
  const [phase, setPhase] = useState<'idle' | 'active' | 'done'>('idle');
  const [roundIndex, setRoundIndex] = useState(0);
  const [roundGrades, setRoundGrades] = useState<PulseRoundGrade[]>(() =>
    Array(REFLEX_PULSE_ROUNDS).fill('pending')
  );

  const stateRef = useRef(state);
  stateRef.current = state;
  const posRef = useRef(0.16);
  const dirRef = useRef(1);
  const phaseSweepRef = useRef(0);
  const roundIndexRef = useRef(0);
  const lockedPositionsRef = useRef<number[]>([]);
  const committedRef = useRef(false);
  const lastActionTsRef = useRef(0);
  const markerRef = useRef<HTMLDivElement | null>(null);

  const resetPulseDrill = () => {
    setPhase('idle');
    setRoundIndex(0);
    roundIndexRef.current = 0;
    setRoundGrades(Array(REFLEX_PULSE_ROUNDS).fill('pending'));
    lockedPositionsRef.current = [];
    committedRef.current = false;
    posRef.current = 0.16;
    dirRef.current = 1;
    phaseSweepRef.current = 0;
    if (markerRef.current) {
      markerRef.current.style.left = '16%';
      markerRef.current.dataset.cursorPos = '0.160';
    }
  };

  useEffect(() => {
    resetPulseDrill();
  }, [state.id, state.age]);

  useEffect(() => {
    if (!open) {
      resetPulseDrill();
    }
  }, [open]);

  useEffect(() => {
    if (!open || phase !== 'active' || goldAchieved || !state.alive) {
      if (goldAchieved && markerRef.current) {
        markerRef.current.style.left = `${Math.round(posRef.current * 1000) / 10}%`;
      }
      return;
    }

    let rafId = 0;
    let prevTs: number | null = null;
    const roundMultiplier = 1 + roundIndex * 0.14;
    const baseSpeed = (reduceMotion ? stage.drillSpeed * 0.62 : stage.drillSpeed) * roundMultiplier;

    const tick = (now: number) => {
      if (prevTs === null) prevTs = now;
      const dt = Math.max(0, Math.min(0.05, (now - prevTs) / 1000));
      prevTs = now;

      phaseSweepRef.current += dt * 3.1;
      const centerProximity = Math.max(0, 1 - Math.abs(posRef.current - 0.5) * 2.4);
      const surge = reduceMotion
        ? 1
        : 1 + 0.32 * centerProximity + 0.16 * Math.sin(phaseSweepRef.current);

      let next = posRef.current + dirRef.current * baseSpeed * surge * dt;
      if (next >= 0.96) {
        next = 0.96;
        dirRef.current = -1;
      } else if (next <= 0.04) {
        next = 0.04;
        dirRef.current = 1;
      }
      posRef.current = next;
      if (markerRef.current) {
        markerRef.current.style.left = `${Math.round(next * 1000) / 10}%`;
        markerRef.current.dataset.cursorPos = next.toFixed(3);
      }
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [open, phase, roundIndex, goldAchieved, state.alive, stage.drillSpeed, reduceMotion]);

  const silverLeftPct = Math.round((0.5 - zones.silverHalfWidth) * 1000) / 10;
  const silverWidthPct = Math.round(zones.silverHalfWidth * 2000) / 10;
  const goldLeftPct = Math.round((0.5 - zones.goldHalfWidth) * 1000) / 10;
  const goldWidthPct = Math.round(zones.goldHalfWidth * 2000) / 10;

  const startSeries = () => {
    if (!stateRef.current.alive || goldAchieved) return;
    lastActionTsRef.current = performance.now();
    committedRef.current = false;
    lockedPositionsRef.current = [];
    roundIndexRef.current = 0;
    posRef.current = 0.14;
    dirRef.current = 1;
    phaseSweepRef.current = 0;
    if (markerRef.current) {
      markerRef.current.style.left = '14%';
      markerRef.current.dataset.cursorPos = '0.140';
    }
    setRoundIndex(0);
    setRoundGrades(Array(REFLEX_PULSE_ROUNDS).fill('pending'));
    setPhase('active');
    playDatapadTone('confirm');
  };

  const handleAction = () => {
    if (!stateRef.current.alive || goldAchieved) return;
    const now = performance.now();
    if (now - lastActionTsRef.current < TAP_BOUNCE_GUARD_MS) return;

    if (phase !== 'active') {
      startSeries();
      return;
    }

    if (committedRef.current) return;
    lastActionTsRef.current = now;

    const currentIdx = roundIndexRef.current;
    const lockedPos = posRef.current;
    const attempt = evaluateReflexPulseAttempt(lockedPos, stage.id);
    const nextPositions = [...lockedPositionsRef.current, lockedPos];
    lockedPositionsRef.current = nextPositions;

    setRoundGrades((prev) => prev.map((g, i) => (i === currentIdx ? attempt.tier : g)));
    playDatapadTone(attempt.tier === 'standard' ? 'alert' : 'confirm');

    if (currentIdx + 1 >= REFLEX_PULSE_ROUNDS) {
      committedRef.current = true;
      setPhase('done');
      onCommitResult(resolveYouthReflexPulseSeries(stateRef.current, nextPositions));
    } else {
      const nextRound = currentIdx + 1;
      roundIndexRef.current = nextRound;
      setRoundIndex(nextRound);
      // Alternate start side and direction on subsequent pulses so timing stays fresh
      const nextStartPos = nextRound % 2 === 1 ? 0.86 : 0.14;
      posRef.current = nextStartPos;
      dirRef.current = nextRound % 2 === 1 ? -1 : 1;
      if (markerRef.current) {
        markerRef.current.style.left = `${Math.round(nextStartPos * 1000) / 10}%`;
        markerRef.current.dataset.cursorPos = nextStartPos.toFixed(3);
      }
    }
  };

  return (
    <div className="space-y-2.5" data-testid="youth-reflex-game" data-drill-phase={phase}>
      <div className="flex items-center justify-between gap-2 text-[11px] font-mono-tabular text-[#94A3B8]">
        <span>
          {phase === 'active'
            ? `Pulse ${roundIndex + 1} of ${REFLEX_PULSE_ROUNDS} · 2+ Golds & 0 misses = Gold`
            : `${REFLEX_PULSE_ROUNDS} pulses · 2+ Golds = Gold`}
        </span>
        <div className="flex items-center gap-1" aria-label="Pulse round scores">
          {roundGrades.map((grade, idx) => {
            const isCurrent = phase === 'active' && idx === roundIndex;
            return (
              <span
                key={idx}
                data-testid={`youth-reflex-pip-${idx}`}
                className={`px-1.5 py-0.5 rounded text-[9.5px] font-bold border ${
                  grade === 'gold'
                    ? 'border-amber-300/70 bg-amber-500/25 text-amber-200'
                    : grade === 'silver'
                      ? 'border-emerald-400/60 bg-emerald-500/20 text-emerald-200'
                      : grade === 'standard'
                        ? 'border-rose-400/60 bg-rose-500/20 text-rose-200'
                        : isCurrent
                          ? 'border-amber-300 bg-[#1B1710] text-amber-200'
                          : 'border-[#243449] bg-[#0B121D] text-[#64748B]'
                }`}
              >
                {grade === 'gold'
                  ? 'GLD'
                  : grade === 'silver'
                    ? 'SLV'
                    : grade === 'standard'
                      ? 'OUT'
                      : isCurrent
                        ? `P${idx + 1}`
                        : '—'}
              </span>
            );
          })}
        </div>
      </div>

      <div className="relative h-9 rounded-lg border border-[#243449] bg-[#070B13] overflow-hidden select-none">
        {/* Silver Zone */}
        <div
          className="absolute inset-y-0 bg-emerald-500/20 border-x border-emerald-400/35"
          style={{ left: `${silverLeftPct}%`, width: `${silverWidthPct}%` }}
        />
        {/* Tightened Gold Sweet Spot */}
        <div
          className="absolute inset-y-0 bg-amber-400/40 border-x border-amber-300 flex items-center justify-center"
          style={{ left: `${goldLeftPct}%`, width: `${goldWidthPct}%` }}
        >
          <span className="font-mono-tabular text-[9px] font-black tracking-wider text-amber-100">
            GOLD
          </span>
        </div>
        {/* Moving Target Marker */}
        <div
          ref={markerRef}
          data-testid="youth-drill-marker"
          data-cursor-pos={posRef.current.toFixed(3)}
          className={`absolute top-1 bottom-1 w-2.5 -ml-1.5 rounded-full will-change-[left] ${
            phase === 'active'
              ? 'bg-white shadow-[0_0_12px_rgba(255,255,255,0.95)]'
              : 'bg-slate-400/70'
          }`}
          style={{ left: `${Math.round(posRef.current * 1000) / 10}%` }}
        />
      </div>

      <button
        type="button"
        data-testid="youth-drill-snap-btn"
        disabled={!state.alive || goldAchieved}
        onClick={handleAction}
        className={`w-full min-h-[46px] rounded-xl font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-2 transition-all ${
          goldAchieved
            ? 'border border-[#223A32] bg-[#0D1A17] text-[#4EBA87] cursor-default'
            : phase === 'active'
              ? 'bg-gradient-to-r from-amber-500 to-amber-400 text-[#090D12] hover:brightness-110 active:scale-[0.99]'
              : 'bg-gradient-to-r from-amber-500/90 to-yellow-400/90 text-[#090D12] hover:brightness-110 active:scale-[0.99]'
        }`}
      >
        {goldAchieved ? (
          <>
            <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
            <span>Gold Drill Complete for Age {state.age}</span>
          </>
        ) : phase === 'active' ? (
          <>
            <Zap className="w-4 h-4" aria-hidden="true" />
            <span>Lock Pulse {roundIndex + 1} of {REFLEX_PULSE_ROUNDS}</span>
          </>
        ) : drillPlayedThisYear ? (
          <>
            <Play className="w-4 h-4" aria-hidden="true" />
            <span>Try Again for Gold (Best: {drillYearTier.toUpperCase()})</span>
          </>
        ) : (
          <>
            <Play className="w-4 h-4" aria-hidden="true" />
            <span>Start 3-Pulse Reflex</span>
          </>
        )}
      </button>
    </div>
  );
};
