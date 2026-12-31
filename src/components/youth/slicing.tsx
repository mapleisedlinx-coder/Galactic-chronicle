import React from 'react';
import { useEffect, useRef, useState } from 'react';
import { CheckCircle2, Play, Zap } from 'lucide-react';
import type { CharacterState } from '../../engine/types';
import {
  evaluateSlicingDrillTier,
  getSlicingTrackSpeed,
  getSlicingTrackStart,
  resolveYouthDrillOutcome,
  type YouthActionResult,
  type YouthDrillGameDef,
  type YouthStageDef,
} from '../../engine/youthEngine';
import { playDatapadTone } from '../../engine/sound';
import { createInstantTapHandlers, TAP_BOUNCE_GUARD_MS } from './controls';

const SLICING_HEX_SYMBOLS = ['0xA7', '0x4F', '0xD2', '0x9C'];

// ============================================================================
// 4. DATAPAD SLICING (Multi-Track Cipher Lock with Countdown)
// ============================================================================
export const DatapadSlicingSubgame: React.FC<{
  state: CharacterState;
  stage: YouthStageDef;
  drillDef: YouthDrillGameDef;
  open: boolean;
  goldAchieved: boolean;
  drillPlayedThisYear: boolean;
  drillYearTier: string;
  reduceMotion: boolean;
  onCommitResult: (res: YouthActionResult) => void;
}> = ({
  state,
  stage,
  drillDef,
  open,
  goldAchieved,
  drillPlayedThisYear,
  drillYearTier,
  reduceMotion,
  onCommitResult,
}) => {
  const trackCount = drillDef.tracksByStage?.[stage.id] ?? 3;
  const timeLimitSec = drillDef.timeLimitSecByStage?.[stage.id] ?? 8.5;
  const lockHalfWidth = drillDef.lockHalfWidthByStage?.[stage.id] ?? 0.08;

  const [activeTrack, setActiveTrack] = useState(0);
  const [lockedResults, setLockedResults] = useState<Array<'pending' | 'hit' | 'miss'>>(() =>
    Array(trackCount).fill('pending')
  );
  const [running, setRunning] = useState(false);
  const [timeLeftMs, setTimeLeftMs] = useState(Math.round(timeLimitSec * 1000));

  const stateRef = useRef(state);
  stateRef.current = state;
  const trackCountRef = useRef(trackCount);
  trackCountRef.current = trackCount;
  const lockHalfWidthRef = useRef(lockHalfWidth);
  lockHalfWidthRef.current = lockHalfWidth;
  const onCommitResultRef = useRef(onCommitResult);
  onCommitResultRef.current = onCommitResult;

  const positionsRef = useRef<number[]>(
    Array.from({ length: trackCount }, (_, i) => getSlicingTrackStart(i).pos)
  );
  const dirsRef = useRef<Array<1 | -1>>(
    Array.from({ length: trackCount }, (_, i) => getSlicingTrackStart(i).dir)
  );
  const markerRefs = useRef<Array<HTMLDivElement | null>>([]);
  const countdownRef = useRef<HTMLSpanElement | null>(null);
  const activeTrackRef = useRef(0);
  const lockedRef = useRef<Array<'pending' | 'hit' | 'miss'>>(Array(trackCount).fill('pending'));
  const endTsRef = useRef(0);
  const runningRef = useRef(false);
  const committedRef = useRef(false);
  const lastActionTsRef = useRef(0);
  const lastPointerTsRef = useRef(0);

  const syncCountdownDom = (ms: number, isRunning: boolean) => {
    const el = countdownRef.current;
    if (!el) return;
    el.textContent = `Trace: ${(ms / 1000).toFixed(1)}s`;
    if (ms < 2500 && isRunning) {
      el.className = 'text-rose-400 font-bold';
    } else {
      el.className = 'text-[#C084FC]';
    }
  };

  const initTrackState = (keepRunning: boolean) => {
    committedRef.current = false;
    activeTrackRef.current = 0;
    const initLocked: Array<'pending' | 'hit' | 'miss'> = Array(trackCount).fill('pending');
    lockedRef.current = initLocked;
    positionsRef.current = Array.from({ length: trackCount }, (_, i) => getSlicingTrackStart(i).pos);
    dirsRef.current = Array.from({ length: trackCount }, (_, i) => getSlicingTrackStart(i).dir);
    positionsRef.current.forEach((p, idx) => {
      const el = markerRefs.current[idx];
      if (el) {
        el.style.left = `${Math.round(p * 1000) / 10}%`;
        el.dataset.cursorPos = p.toFixed(3);
      }
    });
    const fullMs = Math.round(timeLimitSec * 1000);
    setActiveTrack(0);
    setLockedResults(initLocked);
    setTimeLeftMs(fullMs);
    syncCountdownDom(fullMs, keepRunning);
    runningRef.current = keepRunning;
    setRunning(keepRunning);
  };

  const resetTracks = () => initTrackState(false);

  useEffect(() => {
    resetTracks();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.id, state.age, trackCount, timeLimitSec]);

  useEffect(() => {
    if (!open) {
      resetTracks();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const finishSlicing = (timedOut: boolean, remainingMs = 0) => {
    if (!runningRef.current || committedRef.current) return;
    committedRef.current = true;
    runningRef.current = false;
    setRunning(false);
    setTimeLeftMs(remainingMs);
    syncCountdownDom(remainingMs, false);
    const totalTracks = trackCountRef.current;
    const hits = lockedRef.current.filter((r) => r === 'hit').length;
    const tier = evaluateSlicingDrillTier(hits, totalTracks, timedOut);
    onCommitResultRef.current(
      resolveYouthDrillOutcome(
        stateRef.current,
        'datapad_slicing',
        tier,
        timedOut
          ? `trace expired · ${hits}/${totalTracks} locked`
          : `${hits}/${totalTracks} ciphers aligned`
      )
    );
  };

  useEffect(() => {
    if (!open || !running || goldAchieved || !state.alive) return;

    let rafId = 0;
    let prevTs: number | null = null;
    let lastCountdownUi = 0;

    const tick = (now: number) => {
      if (!runningRef.current) return;
      if (prevTs === null) prevTs = now;
      const dt = Math.max(0, Math.min(0.05, (now - prevTs) / 1000));
      prevTs = now;

      const remaining = Math.max(0, endTsRef.current - Date.now());
      if (now - lastCountdownUi >= 80 || remaining === 0) {
        lastCountdownUi = now;
        syncCountdownDom(remaining, true);
      }
      if (remaining <= 0) {
        finishSlicing(true, 0);
        return;
      }

      const idx = activeTrackRef.current;
      const speed = getSlicingTrackSpeed(idx, reduceMotion);
      let next = positionsRef.current[idx] + dirsRef.current[idx] * speed * dt;
      if (next >= 0.95) {
        next = 0.95;
        dirsRef.current[idx] = -1;
      } else if (next <= 0.05) {
        next = 0.05;
        dirsRef.current[idx] = 1;
      }
      positionsRef.current[idx] = next;
      const el = markerRefs.current[idx];
      if (el) {
        el.style.left = `${Math.round(next * 1000) / 10}%`;
        el.dataset.cursorPos = next.toFixed(3);
      }

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, running, goldAchieved, state.alive, reduceMotion]);

  const handleStartOrLock = () => {
    if (!stateRef.current.alive || goldAchieved) return;
    const now = performance.now();
    if (now - lastActionTsRef.current < TAP_BOUNCE_GUARD_MS) return;
    lastActionTsRef.current = now;

    if (!runningRef.current) {
      endTsRef.current = Date.now() + Math.round(timeLimitSec * 1000);
      initTrackState(true);
      playDatapadTone('confirm');
      return;
    }

    if (committedRef.current) return;

    const idx = activeTrackRef.current;
    const pos = positionsRef.current[idx];
    const aligned = Math.abs(pos - 0.5) <= lockHalfWidthRef.current;
    const nextLocked = [...lockedRef.current];
    nextLocked[idx] = aligned ? 'hit' : 'miss';
    lockedRef.current = nextLocked;
    setLockedResults(nextLocked);
    playDatapadTone(aligned ? 'confirm' : 'alert');

    if (idx + 1 >= trackCountRef.current) {
      const remaining = Math.max(0, endTsRef.current - Date.now());
      finishSlicing(false, remaining);
    } else {
      activeTrackRef.current = idx + 1;
      setActiveTrack(idx + 1);
    }
  };

  const handleStartOrLockRef = useRef(handleStartOrLock);
  handleStartOrLockRef.current = handleStartOrLock;

  useEffect(() => {
    if (!open || !running || goldAchieved || !state.alive) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key !== ' ' && e.key !== 'Enter') return;
      e.preventDefault();
      e.stopPropagation();
      handleStartOrLockRef.current();
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [open, running, goldAchieved, state.alive]);

  const tapHandlers = createInstantTapHandlers(handleStartOrLock, lastPointerTsRef);

  const gateLeftPct = Math.round((0.5 - lockHalfWidth) * 1000) / 10;
  const gateWidthPct = Math.round(lockHalfWidth * 2000) / 10;

  return (
    <div
      className="space-y-2.5"
      data-testid="youth-slicing-game"
      data-drill-phase={running ? 'active' : 'idle'}
      data-drill-active={running ? 'true' : 'false'}
    >
      <div className="flex items-center justify-between text-[11px] font-mono-tabular text-[#94A3B8]">
        <span>
          {running
            ? `Cipher ${Math.min(activeTrack + 1, trackCount)}/${trackCount} · Tap or press Space`
            : `Cipher ${Math.min(activeTrack + 1, trackCount)}/${trackCount} · All locked = Gold`}
        </span>
        <span
          ref={countdownRef}
          className={timeLeftMs < 2500 && running ? 'text-rose-400 font-bold' : 'text-[#C084FC]'}
        >
          Trace: {(timeLeftMs / 1000).toFixed(1)}s
        </span>
      </div>

      <div className="space-y-1.5">
        {Array.from({ length: trackCount }, (_, idx) => {
          const status = lockedResults[idx] ?? 'pending';
          const isCurrent = running && activeTrack === idx;
          const pos = positionsRef.current[idx] ?? getSlicingTrackStart(idx).pos;
          return (
            <div key={idx} className="flex items-center gap-2">
              <span className="font-mono-tabular text-[10px] w-9 text-[#94A3B8] shrink-0">
                {SLICING_HEX_SYMBOLS[idx] ?? `0x0${idx}`}
              </span>
              <div
                className={`relative flex-1 h-7 rounded-md border overflow-hidden select-none ${
                  status === 'hit'
                    ? 'border-emerald-400/60 bg-[#0A1A15]'
                    : status === 'miss'
                      ? 'border-rose-400/60 bg-[#1B0E14]'
                      : isCurrent
                        ? 'border-violet-400/70 bg-[#090D18]'
                        : 'border-[#243449] bg-[#070B13]'
                }`}
              >
                <div
                  className="absolute inset-y-0 bg-violet-400/30 border-x border-violet-300/80"
                  style={{ left: `${gateLeftPct}%`, width: `${gateWidthPct}%` }}
                />
                <div
                  ref={(node) => {
                    markerRefs.current[idx] = node;
                  }}
                  data-testid={`youth-slicing-marker-${idx}`}
                  data-cursor-pos={pos.toFixed(3)}
                  className={`absolute top-1 bottom-1 w-2 -ml-1 rounded-full will-change-[left] ${
                    status === 'hit'
                      ? 'bg-emerald-300'
                      : status === 'miss'
                        ? 'bg-rose-400'
                        : isCurrent
                          ? 'bg-white shadow-[0_0_10px_rgba(255,255,255,0.9)]'
                          : 'bg-slate-500/70'
                  }`}
                  style={{ left: `${Math.round(pos * 1000) / 10}%` }}
                />
              </div>
              <span className="font-mono-tabular text-[10px] w-10 text-right shrink-0">
                {status === 'hit' ? (
                  <span className="text-emerald-400">OK</span>
                ) : status === 'miss' ? (
                  <span className="text-rose-400">ERR</span>
                ) : isCurrent ? (
                  <span className="text-violet-300">LIVE</span>
                ) : (
                  <span className="text-[#475569]">WAIT</span>
                )}
              </span>
            </div>
          );
        })}
      </div>

      <button
        type="button"
        data-testid="youth-slicing-action-btn"
        disabled={!state.alive || goldAchieved}
        {...tapHandlers}
        className={`w-full min-h-[46px] rounded-xl font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-2 transition-all touch-manipulation ${
          goldAchieved
            ? 'border border-[#223A32] bg-[#0D1A17] text-[#4EBA87] cursor-default'
            : running
              ? 'bg-gradient-to-r from-violet-500 to-fuchsia-400 text-white hover:brightness-110 active:scale-[0.99]'
              : 'bg-gradient-to-r from-violet-500 to-indigo-400 text-white hover:brightness-110 active:scale-[0.99]'
        }`}
      >
        {goldAchieved ? (
          <>
            <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
            <span>Gold Slice Complete for Age {state.age}</span>
          </>
        ) : running ? (
          <>
            <Zap className="w-4 h-4" aria-hidden="true" />
            <span>Lock Cipher {activeTrack + 1} of {trackCount}</span>
          </>
        ) : drillPlayedThisYear ? (
          <>
            <Play className="w-4 h-4" aria-hidden="true" />
            <span>Try Again for Gold (Best: {drillYearTier.toUpperCase()})</span>
          </>
        ) : (
          <>
            <Play className="w-4 h-4" aria-hidden="true" />
            <span>Start Cipher Slice</span>
          </>
        )}
      </button>
    </div>
  );
};
