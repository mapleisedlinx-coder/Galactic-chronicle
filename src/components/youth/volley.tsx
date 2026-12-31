import React from 'react';
import { useEffect, useRef, useState } from 'react';
import { CheckCircle2, Crosshair, Play, ShieldAlert } from 'lucide-react';
import type { CharacterState } from '../../engine/types';
import {
  evaluateTargetVolleyTier,
  generateVolleyWave,
  resolveYouthDrillOutcome,
  VOLLEY_MINE_GRACE_MS,
  type VolleyCellKind,
  type YouthActionResult,
  type YouthDrillGameDef,
  type YouthStageDef,
} from '../../engine/youthEngine';
import { playDatapadTone } from '../../engine/sound';
import { createInstantTapHandlers } from './controls';

// ============================================================================
// 3. HOLO-TARGET VOLLEY (Fast 3x3 Reaction Grid with Red Decoy Mines)
// ============================================================================
export const HoloTargetVolleySubgame: React.FC<{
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
  const durationSec = drillDef.durationSec ?? 8;
  const goldReq = drillDef.goldHitsByStage?.[stage.id] ?? 8;
  const baseDwellMs = drillDef.dwellMsByStage?.[stage.id] ?? 820;
  const dwellMs = reduceMotion ? Math.round(baseDwellMs * 1.35) : baseDwellMs;

  const [running, setRunning] = useState(false);
  const [timeLeftMs, setTimeLeftMs] = useState(durationSec * 1000);
  const [cells, setCells] = useState<VolleyCellKind[]>(() => Array(9).fill('empty'));
  const [hits, setHits] = useState(0);
  const [decoyHits, setDecoyHits] = useState(0);

  const stateRef = useRef(state);
  stateRef.current = state;
  const stageRef = useRef(stage);
  stageRef.current = stage;
  const dwellMsRef = useRef(dwellMs);
  dwellMsRef.current = dwellMs;
  const onCommitResultRef = useRef(onCommitResult);
  onCommitResultRef.current = onCommitResult;

  const cellsRef = useRef<VolleyCellKind[]>(Array(9).fill('empty'));
  const prevTargetIdxRef = useRef<number | null>(null);
  const lastAutoSwapTsRef = useRef(0);
  const lastCellPointerTsRef = useRef(0);
  const hitsRef = useRef(0);
  const decoyRef = useRef(0);
  const runningRef = useRef(false);
  const committedRef = useRef(false);
  const spawnTimerRef = useRef<number | null>(null);
  const tickTimerRef = useRef<number | null>(null);
  const endTsRef = useRef(0);

  const clearSpawnTimer = () => {
    if (spawnTimerRef.current !== null) {
      window.clearTimeout(spawnTimerRef.current);
      spawnTimerRef.current = null;
    }
  };

  const stopLoops = () => {
    runningRef.current = false;
    clearSpawnTimer();
    if (tickTimerRef.current !== null) {
      window.clearInterval(tickTimerRef.current);
      tickTimerRef.current = null;
    }
  };

  const resetVolley = () => {
    stopLoops();
    committedRef.current = false;
    const emptyCells: VolleyCellKind[] = Array(9).fill('empty');
    cellsRef.current = emptyCells;
    prevTargetIdxRef.current = null;
    lastAutoSwapTsRef.current = 0;
    setRunning(false);
    setTimeLeftMs(durationSec * 1000);
    setCells(emptyCells);
    setHits(0);
    setDecoyHits(0);
    hitsRef.current = 0;
    decoyRef.current = 0;
  };

  useEffect(() => {
    resetVolley();
    return stopLoops;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.id, state.age, durationSec]);

  useEffect(() => {
    if (!open) {
      resetVolley();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const scheduleNextWave = () => {
    clearSpawnTimer();
    if (!runningRef.current) return;
    spawnTimerRef.current = window.setTimeout(() => {
      if (!runningRef.current) return;
      spawnWave(null, true);
    }, dwellMsRef.current);
  };

  const spawnWave = (lastTappedIdx: number | null, isAutoSwap: boolean) => {
    const next = generateVolleyWave(
      stateRef.current.age,
      prevTargetIdxRef.current,
      lastTappedIdx
    );
    prevTargetIdxRef.current = next.indexOf('target');
    if (isAutoSwap) {
      lastAutoSwapTsRef.current = performance.now();
    } else {
      lastAutoSwapTsRef.current = 0;
    }
    cellsRef.current = next;
    setCells(next);
    scheduleNextWave();
  };

  const finishRound = () => {
    if (!runningRef.current || committedRef.current) return;
    committedRef.current = true;
    stopLoops();
    const emptyCells: VolleyCellKind[] = Array(9).fill('empty');
    cellsRef.current = emptyCells;
    setRunning(false);
    setCells(emptyCells);
    setTimeLeftMs(0);
    const totalHits = hitsRef.current;
    const totalDecoys = decoyRef.current;
    const tier = evaluateTargetVolleyTier(totalHits, totalDecoys, stageRef.current.id);
    onCommitResultRef.current(
      resolveYouthDrillOutcome(
        stateRef.current,
        'holo_targets',
        tier,
        `${totalHits} hits${totalDecoys > 0 ? ` · ${totalDecoys} mine${totalDecoys === 1 ? '' : 's'}` : ' · clean sweep'}`
      )
    );
  };

  const startVolley = () => {
    if (!stateRef.current.alive || goldAchieved) return;
    stopLoops();
    committedRef.current = false;
    prevTargetIdxRef.current = null;
    lastAutoSwapTsRef.current = 0;
    hitsRef.current = 0;
    decoyRef.current = 0;
    setHits(0);
    setDecoyHits(0);
    setTimeLeftMs(durationSec * 1000);
    setRunning(true);
    runningRef.current = true;
    endTsRef.current = Date.now() + durationSec * 1000;
    playDatapadTone('confirm');
    spawnWave(null, false);

    tickTimerRef.current = window.setInterval(() => {
      const remaining = Math.max(0, endTsRef.current - Date.now());
      setTimeLeftMs(remaining);
      if (remaining <= 0) {
        finishRound();
      }
    }, 100);
  };

  const handleCellTap = (idx: number) => {
    if (!runningRef.current || committedRef.current) return;
    const kind = cellsRef.current[idx];
    if (kind === 'target') {
      hitsRef.current += 1;
      setHits(hitsRef.current);
      playDatapadTone('confirm');
      spawnWave(idx, false);
    } else if (kind === 'decoy') {
      // Protect against in-flight clicks landing right as a wave auto-swaps
      if (
        lastAutoSwapTsRef.current > 0 &&
        performance.now() - lastAutoSwapTsRef.current < VOLLEY_MINE_GRACE_MS
      ) {
        return;
      }
      decoyRef.current += 1;
      setDecoyHits(decoyRef.current);
      playDatapadTone('alert');
      const next = cellsRef.current.map((c, i) => (i === idx ? 'empty' : c));
      cellsRef.current = next;
      setCells(next);
    }
  };

  return (
    <div
      className="space-y-2.5"
      data-testid="youth-targets-game"
      data-drill-phase={running ? 'active' : 'idle'}
      data-drill-active={running ? 'true' : 'false'}
    >
      <div className="flex items-center justify-between text-[11px] font-mono-tabular text-[#94A3B8]">
        <span>
          Hits: <strong className="text-[#4EBA87]">{hits}/{goldReq}</strong>
          {' · '}
          Mines: <strong className={decoyHits > 0 ? 'text-rose-400' : 'text-[#CBD5E1]'}>{decoyHits}</strong>
        </span>
        <span className="text-[#E0A43E]">{(timeLeftMs / 1000).toFixed(1)}s</span>
      </div>

      <div
        className="grid grid-cols-3 gap-2"
        role="group"
        aria-label="Holo-target firing grid"
      >
        {cells.map((kind, idx) => {
          const cellHandlers = createInstantTapHandlers(
            () => handleCellTap(idx),
            lastCellPointerTsRef
          );
          return (
            <button
              key={idx}
              type="button"
              data-testid={`youth-target-cell-${idx}`}
              data-cell-kind={kind}
              disabled={!running || goldAchieved}
              {...cellHandlers}
              aria-label={
                kind === 'target'
                  ? `Gold target in slot ${idx + 1}`
                  : kind === 'decoy'
                    ? `Red shock mine in slot ${idx + 1}`
                    : `Empty slot ${idx + 1}`
              }
              className={`min-h-[48px] rounded-lg border font-mono-tabular text-[11px] font-bold !transition-none flex items-center justify-center gap-1 touch-manipulation ${
                kind === 'target'
                  ? 'border-amber-300 bg-amber-500/35 text-amber-100 shadow-[0_0_12px_rgba(245,158,11,0.4)] active:scale-95'
                  : kind === 'decoy'
                    ? 'border-rose-400/80 bg-rose-500/30 text-rose-200 active:scale-95'
                    : 'border-[#243449] bg-[#0B121E] text-[#475569]'
              }`}
            >
              {kind === 'target' ? (
                <>
                  <Crosshair className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>HIT</span>
                </>
              ) : kind === 'decoy' ? (
                <>
                  <ShieldAlert className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>MINE</span>
                </>
              ) : (
                <span>·</span>
              )}
            </button>
          );
        })}
      </div>

      <button
        type="button"
        data-testid="youth-targets-start-btn"
        disabled={!state.alive || goldAchieved || running}
        onClick={startVolley}
        className={`w-full min-h-[46px] rounded-xl font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-2 transition-all ${
          goldAchieved
            ? 'border border-[#223A32] bg-[#0D1A17] text-[#4EBA87] cursor-default'
            : running
              ? 'border border-emerald-400/40 bg-[#0D1E19] text-emerald-300 cursor-default'
              : 'bg-gradient-to-r from-emerald-500 to-teal-400 text-[#071310] hover:brightness-110 active:scale-[0.99]'
        }`}
      >
        {goldAchieved ? (
          <>
            <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
            <span>Gold Volley Complete for Age {state.age}</span>
          </>
        ) : running ? (
          <span>Tap Gold Targets — Dodge Red Mines!</span>
        ) : drillPlayedThisYear ? (
          <>
            <Play className="w-4 h-4" aria-hidden="true" />
            <span>Try Again for Gold (Best: {drillYearTier.toUpperCase()})</span>
          </>
        ) : (
          <>
            <Play className="w-4 h-4" aria-hidden="true" />
            <span>Start {durationSec}s Target Volley</span>
          </>
        )}
      </button>
    </div>
  );
};
