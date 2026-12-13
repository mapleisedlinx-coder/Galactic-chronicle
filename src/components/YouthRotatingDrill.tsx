import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Cpu,
  Crosshair,
  Grid,
  Play,
  RotateCcw,
  ShieldAlert,
  Target,
  Zap,
} from 'lucide-react';
import type { CharacterState } from '../engine/types';
import {
  evaluateMemoryDrillTier,
  evaluateSlicingDrillTier,
  evaluateTargetVolleyTier,
  getReflexDrillZones,
  getYearlyYouthDrill,
  getYouthDrillYearTier,
  getYouthStageForAge,
  resolveYouthDrillOutcome,
  resolveYouthReflexDrill,
  YOUTH_DRILL_GAMES,
  type YouthActionResult,
  type YouthDrillGameDef,
  type YouthStageDef,
} from '../engine/youthEngine';
import { isReduceMotionEnabled, subscribeReduceMotion } from '../engine/motionPreferences';
import { playDatapadTone } from '../engine/sound';

interface YouthRotatingDrillProps {
  state: CharacterState;
  open: boolean;
  onCommitResult: (res: YouthActionResult) => void;
}

const MEMORY_GLYPHS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'J'];
const MEMORY_COLORS = [
  'border-sky-400/70 bg-sky-500/35 text-sky-100',
  'border-amber-400/70 bg-amber-500/35 text-amber-100',
  'border-emerald-400/70 bg-emerald-500/35 text-emerald-100',
  'border-violet-400/70 bg-violet-500/35 text-violet-100',
  'border-cyan-400/70 bg-cyan-500/35 text-cyan-100',
  'border-rose-400/70 bg-rose-500/35 text-rose-100',
  'border-lime-400/70 bg-lime-500/35 text-lime-100',
  'border-orange-400/70 bg-orange-500/35 text-orange-100',
  'border-indigo-400/70 bg-indigo-500/35 text-indigo-100',
];

const SLICING_HEX_SYMBOLS = ['0xA7', '0x4F', '0xD2', '0x9C'];

function renderDrillIcon(gameId: YouthDrillGameDef['id']) {
  switch (gameId) {
    case 'holocron_memory':
      return <Grid className="w-3.5 h-3.5 text-[#38BDF8] shrink-0" aria-hidden="true" />;
    case 'holo_targets':
      return <Crosshair className="w-3.5 h-3.5 text-[#4EBA87] shrink-0" aria-hidden="true" />;
    case 'datapad_slicing':
      return <Cpu className="w-3.5 h-3.5 text-[#C084FC] shrink-0" aria-hidden="true" />;
    case 'reflex_pulse':
    default:
      return <Target className="w-3.5 h-3.5 text-[#E0A43E] shrink-0" aria-hidden="true" />;
  }
}

// ============================================================================
// 1. HARDENED REFLEX PULSE (Surging Velocity + Razor-Tight Gold Gate)
// ============================================================================
const ReflexPulseSubgame: React.FC<{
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
  const posRef = useRef(0.16);
  const dirRef = useRef(1);
  const phaseRef = useRef(0);
  const markerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    posRef.current = 0.16;
    dirRef.current = 1;
    phaseRef.current = 0;
    if (markerRef.current) {
      markerRef.current.style.left = '16%';
      markerRef.current.dataset.cursorPos = '0.160';
    }
  }, [state.age]);

  useEffect(() => {
    if (!open || goldAchieved || !state.alive) {
      if (goldAchieved && markerRef.current) {
        markerRef.current.style.left = `${Math.round(posRef.current * 1000) / 10}%`;
      }
      return;
    }

    let rafId = 0;
    let prevTs: number | null = null;
    const baseSpeed = reduceMotion ? stage.drillSpeed * 0.62 : stage.drillSpeed;

    const tick = (now: number) => {
      if (prevTs === null) prevTs = now;
      const dt = Math.max(0, Math.min(0.05, (now - prevTs) / 1000));
      prevTs = now;

      phaseRef.current += dt * 3.1;
      // Dynamic speed surge near the center so timing demands genuine focus
      const centerProximity = Math.max(0, 1 - Math.abs(posRef.current - 0.5) * 2.4);
      const surge = reduceMotion
        ? 1
        : 1 + 0.32 * centerProximity + 0.16 * Math.sin(phaseRef.current);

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
  }, [open, goldAchieved, state.alive, stage.drillSpeed, reduceMotion]);

  const silverLeftPct = Math.round((0.5 - zones.silverHalfWidth) * 1000) / 10;
  const silverWidthPct = Math.round(zones.silverHalfWidth * 2000) / 10;
  const goldLeftPct = Math.round((0.5 - zones.goldHalfWidth) * 1000) / 10;
  const goldWidthPct = Math.round(zones.goldHalfWidth * 2000) / 10;

  const handleSnap = () => {
    playDatapadTone('confirm');
    onCommitResult(resolveYouthReflexDrill(state, posRef.current));
  };

  return (
    <div className="space-y-2.5">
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
          className="absolute top-1 bottom-1 w-2.5 -ml-1.5 rounded-full bg-white shadow-[0_0_12px_rgba(255,255,255,0.95)] will-change-[left]"
          style={{ left: `${Math.round(posRef.current * 1000) / 10}%` }}
        />
      </div>

      <button
        type="button"
        data-testid="youth-drill-snap-btn"
        disabled={!state.alive || goldAchieved}
        onClick={handleSnap}
        className={`w-full min-h-[46px] rounded-xl font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-2 transition-all ${
          goldAchieved
            ? 'border border-[#223A32] bg-[#0D1A17] text-[#4EBA87] cursor-default'
            : 'bg-gradient-to-r from-amber-500 to-amber-400 text-[#090D12] hover:brightness-110 active:scale-[0.99]'
        }`}
      >
        {goldAchieved ? (
          <>
            <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
            <span>Gold Drill Complete for Age {state.age}</span>
          </>
        ) : drillPlayedThisYear ? (
          <>
            <Zap className="w-4 h-4" aria-hidden="true" />
            <span>Try Again for Gold (Best: {drillYearTier.toUpperCase()})</span>
          </>
        ) : (
          <>
            <Zap className="w-4 h-4" aria-hidden="true" />
            <span>Lock Marker in Gold</span>
          </>
        )}
      </button>
    </div>
  );
};

// ============================================================================
// 2. HOLOCRON MEMORY (Fast-Tempo Sequence Recall)
// ============================================================================
const HolocronMemorySubgame: React.FC<{
  state: CharacterState;
  stage: YouthStageDef;
  drillDef: YouthDrillGameDef;
  goldAchieved: boolean;
  drillPlayedThisYear: boolean;
  drillYearTier: string;
  reduceMotion: boolean;
  onCommitResult: (res: YouthActionResult) => void;
}> = ({
  state,
  stage,
  drillDef,
  goldAchieved,
  drillPlayedThisYear,
  drillYearTier,
  reduceMotion,
  onCommitResult,
}) => {
  const padCount = state.age >= 8 ? 9 : 4;
  const seqLength = drillDef.sequenceLengthByStage?.[stage.id] ?? 5;
  const baseStepMs = drillDef.stepMsByStage?.[stage.id] ?? 360;
  const stepMs = reduceMotion ? Math.round(baseStepMs * 1.35) : baseStepMs;

  const [phase, setPhase] = useState<'idle' | 'showing' | 'input' | 'done'>('idle');
  const [sequence, setSequence] = useState<number[]>([]);
  const [litPad, setLitPad] = useState<number | null>(null);
  const [inputIndex, setInputIndex] = useState(0);
  const [mistakes, setMistakes] = useState(0);
  const [wrongFlashPad, setWrongFlashPad] = useState<number | null>(null);
  const timersRef = useRef<number[]>([]);

  const clearAllTimers = () => {
    for (const id of timersRef.current) {
      window.clearTimeout(id);
    }
    timersRef.current = [];
  };

  useEffect(() => {
    clearAllTimers();
    setPhase('idle');
    setSequence([]);
    setLitPad(null);
    setInputIndex(0);
    setMistakes(0);
    setWrongFlashPad(null);
    return clearAllTimers;
  }, [state.age]);

  const startRound = () => {
    if (!state.alive || goldAchieved) return;
    clearAllTimers();
    const nextSeq: number[] = [];
    for (let i = 0; i < seqLength; i += 1) {
      let pick = Math.floor(Math.random() * padCount);
      if (i > 0 && pick === nextSeq[i - 1]) {
        pick = (pick + 1 + Math.floor(Math.random() * (padCount - 1))) % padCount;
      }
      nextSeq.push(pick);
    }
    setSequence(nextSeq);
    setInputIndex(0);
    setMistakes(0);
    setWrongFlashPad(null);
    setPhase('showing');
    playDatapadTone('confirm');

    nextSeq.forEach((padIdx, idx) => {
      const onAt = idx * (stepMs + 120) + 180;
      const offAt = onAt + Math.round(stepMs * 0.72);
      timersRef.current.push(
        window.setTimeout(() => {
          setLitPad(padIdx);
          playDatapadTone('tap');
        }, onAt)
      );
      timersRef.current.push(
        window.setTimeout(() => {
          setLitPad(null);
        }, offAt)
      );
    });

    const finishShowAt = nextSeq.length * (stepMs + 120) + 240;
    timersRef.current.push(
      window.setTimeout(() => {
        setLitPad(null);
        setPhase('input');
      }, finishShowAt)
    );
  };

  const handlePadTap = (padIdx: number) => {
    if (phase !== 'input' || !state.alive || goldAchieved) return;
    const expected = sequence[inputIndex];
    if (padIdx === expected) {
      playDatapadTone('confirm');
      setLitPad(padIdx);
      timersRef.current.push(window.setTimeout(() => setLitPad(null), 160));
      const nextIdx = inputIndex + 1;
      if (nextIdx >= sequence.length) {
        setPhase('done');
        const tier = evaluateMemoryDrillTier(mistakes, true);
        onCommitResult(
          resolveYouthDrillOutcome(
            state,
            'holocron_memory',
            tier,
            mistakes === 0 ? `${sequence.length}/${sequence.length} flawless` : `${mistakes} slip${mistakes === 1 ? '' : 's'}`
          )
        );
      } else {
        setInputIndex(nextIdx);
      }
    } else {
      playDatapadTone('alert');
      const nextMistakes = mistakes + 1;
      setMistakes(nextMistakes);
      setWrongFlashPad(padIdx);
      timersRef.current.push(window.setTimeout(() => setWrongFlashPad(null), 260));
      if (nextMistakes >= 3) {
        setPhase('done');
        const tier = evaluateMemoryDrillTier(nextMistakes, false);
        onCommitResult(
          resolveYouthDrillOutcome(
            state,
            'holocron_memory',
            tier,
            `${inputIndex}/${sequence.length} recalled · 3 slips`
          )
        );
      }
    }
  };

  return (
    <div className="space-y-2.5" data-testid="youth-memory-game">
      <div className="flex items-center justify-between text-[11px] font-mono-tabular text-[#94A3B8]">
        <span>
          {phase === 'showing'
            ? 'Watch sequence closely...'
            : phase === 'input'
              ? `Repeat signal ${inputIndex + 1} of ${sequence.length}`
              : `Length: ${seqLength} signals · 0 slips = Gold`}
        </span>
        <span className={mistakes > 0 ? 'text-rose-400' : 'text-[#7DD3FC]'}>
          Slips: {mistakes}/3
        </span>
      </div>

      <div
        className={`grid gap-2 ${padCount === 9 ? 'grid-cols-3' : 'grid-cols-2'}`}
        role="group"
        aria-label="Holocron memory signal pads"
      >
        {Array.from({ length: padCount }, (_, idx) => {
          const isLit = litPad === idx;
          const isWrong = wrongFlashPad === idx;
          return (
            <button
              key={idx}
              type="button"
              data-testid={`youth-memory-pad-${idx}`}
              disabled={phase !== 'input' || goldAchieved}
              onClick={() => handlePadTap(idx)}
              aria-label={`Memory pad ${MEMORY_GLYPHS[idx]}`}
              className={`min-h-[48px] rounded-lg border font-mono-tabular text-sm font-bold transition-transform duration-100 flex items-center justify-center ${
                isWrong
                  ? 'border-rose-400 bg-rose-500/40 text-white scale-95'
                  : isLit
                    ? `${MEMORY_COLORS[idx]} scale-[1.03] shadow-[0_0_14px_rgba(56,189,248,0.45)]`
                    : 'border-[#243449] bg-[#0D1522] text-[#94A3B8] hover:border-[#38BDF8]/60 active:scale-95 disabled:opacity-75'
              }`}
            >
              {MEMORY_GLYPHS[idx]}
            </button>
          );
        })}
      </div>

      <button
        type="button"
        data-testid="youth-memory-start-btn"
        disabled={!state.alive || goldAchieved || phase === 'showing'}
        onClick={startRound}
        className={`w-full min-h-[46px] rounded-xl font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-2 transition-all ${
          goldAchieved
            ? 'border border-[#223A32] bg-[#0D1A17] text-[#4EBA87] cursor-default'
            : phase === 'showing'
              ? 'border border-[#38BDF8]/40 bg-[#0E1E30] text-[#7DD3FC] cursor-wait'
              : 'bg-gradient-to-r from-sky-500 to-cyan-400 text-[#071019] hover:brightness-110 active:scale-[0.99]'
        }`}
      >
        {goldAchieved ? (
          <>
            <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
            <span>Gold Memory Complete for Age {state.age}</span>
          </>
        ) : phase === 'showing' ? (
          <span>Memorize Sequence...</span>
        ) : phase === 'input' ? (
          <>
            <RotateCcw className="w-4 h-4" aria-hidden="true" />
            <span>Restart Sequence</span>
          </>
        ) : drillPlayedThisYear ? (
          <>
            <Play className="w-4 h-4" aria-hidden="true" />
            <span>Try Again for Gold (Best: {drillYearTier.toUpperCase()})</span>
          </>
        ) : (
          <>
            <Play className="w-4 h-4" aria-hidden="true" />
            <span>Start Memory Sequence</span>
          </>
        )}
      </button>
    </div>
  );
};

// ============================================================================
// 3. HOLO-TARGET VOLLEY (Fast 3x3 Reaction Grid with Red Decoy Mines)
// ============================================================================
type TargetCellKind = 'empty' | 'target' | 'decoy';

const HoloTargetVolleySubgame: React.FC<{
  state: CharacterState;
  stage: YouthStageDef;
  drillDef: YouthDrillGameDef;
  goldAchieved: boolean;
  drillPlayedThisYear: boolean;
  drillYearTier: string;
  reduceMotion: boolean;
  onCommitResult: (res: YouthActionResult) => void;
}> = ({
  state,
  stage,
  drillDef,
  goldAchieved,
  drillPlayedThisYear,
  drillYearTier,
  reduceMotion,
  onCommitResult,
}) => {
  const durationSec = drillDef.durationSec ?? 8;
  const goldReq = drillDef.goldHitsByStage?.[stage.id] ?? 8;
  const baseDwellMs = drillDef.dwellMsByStage?.[stage.id] ?? 620;
  const dwellMs = reduceMotion ? Math.round(baseDwellMs * 1.35) : baseDwellMs;

  const [running, setRunning] = useState(false);
  const [timeLeftMs, setTimeLeftMs] = useState(durationSec * 1000);
  const [cells, setCells] = useState<TargetCellKind[]>(() => Array(9).fill('empty'));
  const [hits, setHits] = useState(0);
  const [decoyHits, setDecoyHits] = useState(0);

  const hitsRef = useRef(0);
  const decoyRef = useRef(0);
  const runningRef = useRef(false);
  const spawnTimerRef = useRef<number | null>(null);
  const tickTimerRef = useRef<number | null>(null);
  const endTsRef = useRef(0);

  const stopLoops = () => {
    runningRef.current = false;
    if (spawnTimerRef.current !== null) {
      window.clearInterval(spawnTimerRef.current);
      spawnTimerRef.current = null;
    }
    if (tickTimerRef.current !== null) {
      window.clearInterval(tickTimerRef.current);
      tickTimerRef.current = null;
    }
  };

  useEffect(() => {
    stopLoops();
    setRunning(false);
    setTimeLeftMs(durationSec * 1000);
    setCells(Array(9).fill('empty'));
    setHits(0);
    setDecoyHits(0);
    hitsRef.current = 0;
    decoyRef.current = 0;
    return stopLoops;
  }, [state.age, durationSec]);

  const spawnWave = () => {
    const next: TargetCellKind[] = Array(9).fill('empty');
    const targetIdx = Math.floor(Math.random() * 9);
    next[targetIdx] = 'target';
    // Spawn 1–2 decoy shock mines to punish blind tapping
    const decoyCount = state.age >= 8 ? 2 : 1;
    for (let d = 0; d < decoyCount; d += 1) {
      let decoyIdx = Math.floor(Math.random() * 9);
      let guard = 0;
      while (next[decoyIdx] !== 'empty' && guard < 12) {
        decoyIdx = (decoyIdx + 1) % 9;
        guard += 1;
      }
      next[decoyIdx] = 'decoy';
    }
    setCells(next);
  };

  const finishRound = () => {
    if (!runningRef.current) return;
    stopLoops();
    setRunning(false);
    setCells(Array(9).fill('empty'));
    setTimeLeftMs(0);
    const totalHits = hitsRef.current;
    const totalDecoys = decoyRef.current;
    const tier = evaluateTargetVolleyTier(totalHits, totalDecoys, stage.id);
    onCommitResult(
      resolveYouthDrillOutcome(
        state,
        'holo_targets',
        tier,
        `${totalHits} hits${totalDecoys > 0 ? ` · ${totalDecoys} mine${totalDecoys === 1 ? '' : 's'}` : ' · clean sweep'}`
      )
    );
  };

  const startVolley = () => {
    if (!state.alive || goldAchieved) return;
    stopLoops();
    hitsRef.current = 0;
    decoyRef.current = 0;
    setHits(0);
    setDecoyHits(0);
    setTimeLeftMs(durationSec * 1000);
    setRunning(true);
    runningRef.current = true;
    endTsRef.current = Date.now() + durationSec * 1000;
    playDatapadTone('confirm');
    spawnWave();

    spawnTimerRef.current = window.setInterval(() => {
      if (!runningRef.current) return;
      spawnWave();
    }, dwellMs);

    tickTimerRef.current = window.setInterval(() => {
      const remaining = Math.max(0, endTsRef.current - Date.now());
      setTimeLeftMs(remaining);
      if (remaining <= 0) {
        finishRound();
      }
    }, 100);
  };

  const handleCellTap = (idx: number) => {
    if (!runningRef.current) return;
    const kind = cells[idx];
    if (kind === 'target') {
      hitsRef.current += 1;
      setHits(hitsRef.current);
      playDatapadTone('confirm');
      spawnWave();
    } else if (kind === 'decoy') {
      decoyRef.current += 1;
      setDecoyHits(decoyRef.current);
      playDatapadTone('alert');
      setCells((prev) => prev.map((c, i) => (i === idx ? 'empty' : c)));
    }
  };

  return (
    <div className="space-y-2.5" data-testid="youth-targets-game">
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
        {cells.map((kind, idx) => (
          <button
            key={idx}
            type="button"
            data-testid={`youth-target-cell-${idx}`}
            data-cell-kind={kind}
            disabled={!running || goldAchieved}
            onClick={() => handleCellTap(idx)}
            aria-label={
              kind === 'target'
                ? `Gold target in slot ${idx + 1}`
                : kind === 'decoy'
                  ? `Red shock mine in slot ${idx + 1}`
                  : `Empty slot ${idx + 1}`
            }
            className={`min-h-[48px] rounded-lg border font-mono-tabular text-[11px] font-bold transition-transform duration-75 flex items-center justify-center gap-1 ${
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
        ))}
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
            <span>Start 8s Target Volley</span>
          </>
        )}
      </button>
    </div>
  );
};

// ============================================================================
// 4. DATAPAD SLICING (Multi-Track Cipher Lock with Countdown)
// ============================================================================
const DatapadSlicingSubgame: React.FC<{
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

  const positionsRef = useRef<number[]>(Array(trackCount).fill(0.18));
  const dirsRef = useRef<number[]>(Array.from({ length: trackCount }, (_, i) => (i % 2 === 0 ? 1 : -1)));
  const markerRefs = useRef<Array<HTMLDivElement | null>>([]);
  const activeTrackRef = useRef(0);
  const lockedRef = useRef<Array<'pending' | 'hit' | 'miss'>>(Array(trackCount).fill('pending'));
  const endTsRef = useRef(0);
  const runningRef = useRef(false);

  const resetTracks = () => {
    runningRef.current = false;
    setRunning(false);
    setActiveTrack(0);
    activeTrackRef.current = 0;
    const initLocked: Array<'pending' | 'hit' | 'miss'> = Array(trackCount).fill('pending');
    lockedRef.current = initLocked;
    setLockedResults(initLocked);
    setTimeLeftMs(Math.round(timeLimitSec * 1000));
    positionsRef.current = Array.from({ length: trackCount }, (_, i) => 0.14 + i * 0.16);
    dirsRef.current = Array.from({ length: trackCount }, (_, i) => (i % 2 === 0 ? 1 : -1));
    positionsRef.current.forEach((p, idx) => {
      const el = markerRefs.current[idx];
      if (el) {
        el.style.left = `${Math.round(p * 1000) / 10}%`;
        el.dataset.cursorPos = p.toFixed(3);
      }
    });
  };

  useEffect(() => {
    resetTracks();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.age, trackCount, timeLimitSec]);

  const finishSlicing = (timedOut: boolean) => {
    if (!runningRef.current) return;
    runningRef.current = false;
    setRunning(false);
    const hits = lockedRef.current.filter((r) => r === 'hit').length;
    const tier = evaluateSlicingDrillTier(hits, trackCount, timedOut);
    onCommitResult(
      resolveYouthDrillOutcome(
        state,
        'datapad_slicing',
        tier,
        timedOut ? `trace expired · ${hits}/${trackCount} locked` : `${hits}/${trackCount} ciphers aligned`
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
        setTimeLeftMs(remaining);
      }
      if (remaining <= 0) {
        finishSlicing(true);
        return;
      }

      const idx = activeTrackRef.current;
      const speedBase = (1.12 + idx * 0.24) * (reduceMotion ? 0.62 : 1);
      let next = positionsRef.current[idx] + dirsRef.current[idx] * speedBase * dt;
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
    if (!state.alive || goldAchieved) return;
    if (!runningRef.current) {
      resetTracks();
      runningRef.current = true;
      endTsRef.current = Date.now() + Math.round(timeLimitSec * 1000);
      setRunning(true);
      playDatapadTone('confirm');
      return;
    }

    const idx = activeTrackRef.current;
    const pos = positionsRef.current[idx];
    const aligned = Math.abs(pos - 0.5) <= lockHalfWidth;
    const nextLocked = [...lockedRef.current];
    nextLocked[idx] = aligned ? 'hit' : 'miss';
    lockedRef.current = nextLocked;
    setLockedResults(nextLocked);
    playDatapadTone(aligned ? 'confirm' : 'alert');

    if (idx + 1 >= trackCount) {
      finishSlicing(false);
    } else {
      activeTrackRef.current = idx + 1;
      setActiveTrack(idx + 1);
    }
  };

  const gateLeftPct = Math.round((0.5 - lockHalfWidth) * 1000) / 10;
  const gateWidthPct = Math.round(lockHalfWidth * 2000) / 10;

  return (
    <div className="space-y-2.5" data-testid="youth-slicing-game">
      <div className="flex items-center justify-between text-[11px] font-mono-tabular text-[#94A3B8]">
        <span>
          Cipher {Math.min(activeTrack + 1, trackCount)}/{trackCount} · All locked = Gold
        </span>
        <span className={timeLeftMs < 2500 && running ? 'text-rose-400 font-bold' : 'text-[#C084FC]'}>
          Trace: {(timeLeftMs / 1000).toFixed(1)}s
        </span>
      </div>

      <div className="space-y-1.5">
        {Array.from({ length: trackCount }, (_, idx) => {
          const status = lockedResults[idx] ?? 'pending';
          const isCurrent = running && activeTrack === idx;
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
                  data-cursor-pos={(positionsRef.current[idx] ?? 0.18).toFixed(3)}
                  className={`absolute top-1 bottom-1 w-2 -ml-1 rounded-full will-change-[left] ${
                    status === 'hit'
                      ? 'bg-emerald-300'
                      : status === 'miss'
                        ? 'bg-rose-400'
                        : isCurrent
                          ? 'bg-white shadow-[0_0_10px_rgba(255,255,255,0.9)]'
                          : 'bg-slate-500/70'
                  }`}
                  style={{ left: `${Math.round((positionsRef.current[idx] ?? 0.18) * 1000) / 10}%` }}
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
        onClick={handleStartOrLock}
        className={`w-full min-h-[46px] rounded-xl font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-2 transition-all ${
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

// ============================================================================
// ROTATING YEARLY YOUTH DRILL HOST
// ============================================================================
export const YouthRotatingDrill: React.FC<YouthRotatingDrillProps> = ({
  state,
  open,
  onCommitResult,
}) => {
  const stage = useMemo(() => getYouthStageForAge(state.age), [state.age]);
  const activeDrill = useMemo(() => getYearlyYouthDrill(state.age), [state.age]);
  const drillYearTier = getYouthDrillYearTier(state);
  const drillPlayedThisYear = (state.youthJourney?.drillPlayedAge ?? null) === state.age;
  const goldAchievedThisYear = drillYearTier === 'gold';

  const [reduceMotion, setReduceMotion] = useState(() => isReduceMotionEnabled());
  useEffect(() => subscribeReduceMotion((next) => setReduceMotion(next)), []);

  const titleText =
    activeDrill.id === 'reflex_pulse' ? stage.drillTitle : activeDrill.name;
  const subtitleText =
    activeDrill.id === 'reflex_pulse' ? stage.drillSubtitle : activeDrill.subtitle;

  const handleAccessibleAutoComplete = () => {
    playDatapadTone('confirm');
    onCommitResult(
      resolveYouthDrillOutcome(state, activeDrill.id, 'gold', 'Reduce Motion Assist')
    );
  };

  return (
    <div
      data-testid="youth-reflex-drill"
      data-drill-game={activeDrill.id}
      className="rounded-xl border border-[#243449] bg-[#0B111B] p-3 space-y-2.5"
    >
      {/* Header + Clean Unboxed Rotation Metadata */}
      <div className="space-y-1">
        <div className="flex items-center justify-between gap-2 text-[11px] font-mono-tabular text-[#94A3B8]">
          <div className="truncate">
            <span>Drill {activeDrill.rotationIndex + 1}/{YOUTH_DRILL_GAMES.length}</span>
            <span aria-hidden="true"> · </span>
            <span style={{ color: activeDrill.accentHex }}>{activeDrill.shortLabel}</span>
            {drillYearTier !== 'none' && (
              <>
                <span aria-hidden="true"> · </span>
                <span className={goldAchievedThisYear ? 'text-[#4EBA87]' : 'text-[#E0A43E]'}>
                  {drillYearTier.toUpperCase()}
                </span>
              </>
            )}
          </div>
          <span className="font-semibold text-[#E0A43E] shrink-0">
            Up to +{stage.drillCredits} cr
          </span>
        </div>

        <div className="text-xs font-bold text-white flex items-center gap-1.5">
          {renderDrillIcon(activeDrill.id)}
          <span className="truncate">{titleText}</span>
        </div>
        <p className="text-[11px] text-[#94A3B8] leading-snug">{subtitleText}</p>
      </div>

      {/* Active Yearly Mini-Game */}
      {activeDrill.id === 'reflex_pulse' && (
        <ReflexPulseSubgame
          state={state}
          stage={stage}
          open={open}
          goldAchieved={goldAchievedThisYear}
          drillPlayedThisYear={drillPlayedThisYear}
          drillYearTier={drillYearTier}
          reduceMotion={reduceMotion}
          onCommitResult={onCommitResult}
        />
      )}

      {activeDrill.id === 'holocron_memory' && (
        <HolocronMemorySubgame
          state={state}
          stage={stage}
          drillDef={activeDrill}
          goldAchieved={goldAchievedThisYear}
          drillPlayedThisYear={drillPlayedThisYear}
          drillYearTier={drillYearTier}
          reduceMotion={reduceMotion}
          onCommitResult={onCommitResult}
        />
      )}

      {activeDrill.id === 'holo_targets' && (
        <HoloTargetVolleySubgame
          state={state}
          stage={stage}
          drillDef={activeDrill}
          goldAchieved={goldAchievedThisYear}
          drillPlayedThisYear={drillPlayedThisYear}
          drillYearTier={drillYearTier}
          reduceMotion={reduceMotion}
          onCommitResult={onCommitResult}
        />
      )}

      {activeDrill.id === 'datapad_slicing' && (
        <DatapadSlicingSubgame
          state={state}
          stage={stage}
          drillDef={activeDrill}
          open={open}
          goldAchieved={goldAchievedThisYear}
          drillPlayedThisYear={drillPlayedThisYear}
          drillYearTier={drillYearTier}
          reduceMotion={reduceMotion}
          onCommitResult={onCommitResult}
        />
      )}

      {reduceMotion && !goldAchievedThisYear && state.alive && (
        <button
          type="button"
          data-testid="youth-drill-accessible-btn"
          onClick={handleAccessibleAutoComplete}
          className="w-full min-h-[44px] rounded-lg border border-[#38BDF8]/40 bg-[#0D1A2B] text-[#BAE6FD] text-[11px] font-semibold hover:border-[#38BDF8]"
        >
          Reduce Motion Assist: Auto-Complete Drill
        </button>
      )}
    </div>
  );
};
