import React from 'react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { CheckCircle2, Play, Zap } from 'lucide-react';
import type { CharacterState } from '../../engine/types';
import {
  evaluateReflexPulseAttempt,
  getReflexDrillZones,
  getReflexPulseSpeed,
  REFLEX_PULSE_ROUNDS,
  resolveYouthReflexPulseSeries,
  type YouthActionResult,
  type YouthStageDef,
} from '../../engine/youthEngine';
import { playDatapadTone } from '../../engine/sound';
import { createInstantTapHandlers, TAP_BOUNCE_GUARD_MS } from './controls';

// ============================================================================
// 1. MULTI-PULSE REFLEX DRILL (Start + 3 Timed Locks, Smooth Escalating Sweep)
// ============================================================================
type PulseRoundGrade = 'pending' | 'gold' | 'silver' | 'standard';

const PULSE_INTERMISSION_MS = 240;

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
  const [lastLockFlash, setLastLockFlash] = useState<{
    pos: number;
    tier: 'gold' | 'silver' | 'standard';
  } | null>(null);

  const stateRef = useRef(state);
  stateRef.current = state;
  const stageRef = useRef(stage);
  stageRef.current = stage;
  const onCommitResultRef = useRef(onCommitResult);
  onCommitResultRef.current = onCommitResult;
  const phaseRef = useRef<'idle' | 'active' | 'done'>('idle');
  const posRef = useRef(0.14);
  const dirRef = useRef<1 | -1>(1);
  const roundIndexRef = useRef(0);
  const lockedPositionsRef = useRef<number[]>([]);
  const committedRef = useRef(false);
  const pauseUntilRef = useRef(0);
  const pendingLaunchRoundRef = useRef<number | null>(null);
  const lastActionTsRef = useRef(0);
  const lastPointerTsRef = useRef(0);
  const markerRef = useRef<HTMLDivElement | null>(null);

  const syncMarkerDom = (pos: number) => {
    if (markerRef.current) {
      markerRef.current.style.left = `${Math.round(pos * 1000) / 10}%`;
      markerRef.current.dataset.cursorPos = pos.toFixed(3);
    }
  };

  const resetPulseDrill = () => {
    phaseRef.current = 'idle';
    setPhase('idle');
    setRoundIndex(0);
    roundIndexRef.current = 0;
    setRoundGrades(Array(REFLEX_PULSE_ROUNDS).fill('pending'));
    setLastLockFlash(null);
    lockedPositionsRef.current = [];
    committedRef.current = false;
    pauseUntilRef.current = 0;
    pendingLaunchRoundRef.current = null;
    posRef.current = 0.14;
    dirRef.current = 1;
    syncMarkerDom(0.14);
  };

  useEffect(() => {
    resetPulseDrill();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.id, state.age]);

  useEffect(() => {
    if (!open) {
      resetPulseDrill();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  useEffect(() => {
    if (!open || phase !== 'active' || goldAchieved || !state.alive) {
      if (goldAchieved && markerRef.current) {
        syncMarkerDom(posRef.current);
      }
      return;
    }

    let rafId = 0;
    let prevTs: number | null = null;

    const tick = (now: number) => {
      if (phaseRef.current !== 'active') return;
      if (prevTs === null) prevTs = now;
      const dt = Math.max(0, Math.min(0.05, (now - prevTs) / 1000));
      prevTs = now;

      if (pauseUntilRef.current > 0) {
        if (now < pauseUntilRef.current) {
          rafId = window.requestAnimationFrame(tick);
          return;
        }
        pauseUntilRef.current = 0;
        const launchRound = pendingLaunchRoundRef.current;
        pendingLaunchRoundRef.current = null;
        if (launchRound !== null) {
          const nextStartPos = launchRound % 2 === 1 ? 0.88 : 0.12;
          posRef.current = nextStartPos;
          dirRef.current = launchRound % 2 === 1 ? -1 : 1;
          syncMarkerDom(nextStartPos);
        }
      }

      const speed = getReflexPulseSpeed(
        stageRef.current.drillSpeed,
        roundIndexRef.current,
        reduceMotion
      );
      let next = posRef.current + dirRef.current * speed * dt;
      if (next >= 0.96) {
        next = 0.96;
        dirRef.current = -1;
      } else if (next <= 0.04) {
        next = 0.04;
        dirRef.current = 1;
      }
      posRef.current = next;
      syncMarkerDom(next);
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [open, phase, goldAchieved, state.alive, reduceMotion]);

  const silverLeftPct = Math.round((0.5 - zones.silverHalfWidth) * 1000) / 10;
  const silverWidthPct = Math.round(zones.silverHalfWidth * 2000) / 10;
  const goldLeftPct = Math.round((0.5 - zones.goldHalfWidth) * 1000) / 10;
  const goldWidthPct = Math.round(zones.goldHalfWidth * 2000) / 10;

  const startSeries = () => {
    if (!stateRef.current.alive || goldAchieved) return;
    lastActionTsRef.current = performance.now();
    committedRef.current = false;
    pauseUntilRef.current = 0;
    pendingLaunchRoundRef.current = null;
    lockedPositionsRef.current = [];
    roundIndexRef.current = 0;
    posRef.current = 0.12;
    dirRef.current = 1;
    syncMarkerDom(0.12);
    setLastLockFlash(null);
    setRoundIndex(0);
    setRoundGrades(Array(REFLEX_PULSE_ROUNDS).fill('pending'));
    phaseRef.current = 'active';
    setPhase('active');
    playDatapadTone('confirm');
  };

  const handleAction = () => {
    if (!stateRef.current.alive || goldAchieved) return;
    const now = performance.now();
    if (now - lastActionTsRef.current < TAP_BOUNCE_GUARD_MS) return;

    if (phaseRef.current !== 'active') {
      startSeries();
      return;
    }

    if (committedRef.current || pauseUntilRef.current > now) return;
    lastActionTsRef.current = now;

    const currentIdx = roundIndexRef.current;
    const lockedPos = posRef.current;
    const attempt = evaluateReflexPulseAttempt(lockedPos, stageRef.current.id);
    const nextPositions = [...lockedPositionsRef.current, lockedPos];
    lockedPositionsRef.current = nextPositions;

    setLastLockFlash({ pos: lockedPos, tier: attempt.tier });
    setRoundGrades((prev) => prev.map((g, i) => (i === currentIdx ? attempt.tier : g)));
    playDatapadTone(attempt.tier === 'standard' ? 'alert' : 'confirm');

    if (currentIdx + 1 >= REFLEX_PULSE_ROUNDS) {
      committedRef.current = true;
      phaseRef.current = 'done';
      setPhase('done');
      onCommitResultRef.current(resolveYouthReflexPulseSeries(stateRef.current, nextPositions));
    } else {
      const nextRound = currentIdx + 1;
      roundIndexRef.current = nextRound;
      setRoundIndex(nextRound);
      pendingLaunchRoundRef.current = nextRound;
      pauseUntilRef.current = now + PULSE_INTERMISSION_MS;
    }
  };

  const handleActionRef = useRef(handleAction);
  handleActionRef.current = handleAction;

  useEffect(() => {
    if (!open || phase !== 'active' || goldAchieved || !state.alive) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key !== ' ' && e.key !== 'Enter') return;
      e.preventDefault();
      e.stopPropagation();
      handleActionRef.current();
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [open, phase, goldAchieved, state.alive]);

  const tapHandlers = createInstantTapHandlers(handleAction, lastPointerTsRef);

  return (
    <div
      className="space-y-2.5"
      data-testid="youth-reflex-game"
      data-drill-phase={phase}
      data-drill-active={phase === 'active' ? 'true' : 'false'}
    >
      <div className="flex items-center justify-between gap-2 text-[11px] font-mono-tabular text-[#94A3B8]">
        <span>
          {phase === 'active'
            ? `Pulse ${roundIndex + 1} of ${REFLEX_PULSE_ROUNDS} · Tap or press Space`
            : `${REFLEX_PULSE_ROUNDS} pulses · 2+ Golds & 0 misses = Gold`}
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
        {/* Last Lock Ghost Pin */}
        {lastLockFlash && (
          <div
            aria-hidden="true"
            className={`absolute top-1.5 bottom-1.5 w-1 -ml-0.5 rounded-full pointer-events-none ${
              lastLockFlash.tier === 'gold'
                ? 'bg-amber-300/80'
                : lastLockFlash.tier === 'silver'
                  ? 'bg-emerald-300/75'
                  : 'bg-rose-400/75'
            }`}
            style={{ left: `${Math.round(lastLockFlash.pos * 1000) / 10}%` }}
          />
        )}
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
        {...tapHandlers}
        className={`w-full min-h-[46px] rounded-xl font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-2 transition-all touch-manipulation ${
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
