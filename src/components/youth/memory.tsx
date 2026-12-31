import React from 'react';
import { useEffect, useRef, useState } from 'react';
import { CheckCircle2, Play, RotateCcw } from 'lucide-react';
import type { CharacterState } from '../../engine/types';
import {
  evaluateMemoryDrillTier,
  resolveYouthDrillOutcome,
  type YouthActionResult,
  type YouthDrillGameDef,
  type YouthStageDef,
} from '../../engine/youthEngine';
import { playDatapadTone } from '../../engine/sound';
import { createInstantTapHandlers } from './controls';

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

// ============================================================================
// 2. HOLOCRON MEMORY (Fast-Tempo Sequence Recall)
// ============================================================================
export const HolocronMemorySubgame: React.FC<{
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
  const padCount = state.age >= 8 ? 9 : 4;
  const seqLength = drillDef.sequenceLengthByStage?.[stage.id] ?? 5;
  const baseStepMs = drillDef.stepMsByStage?.[stage.id] ?? 360;
  const stepMs = reduceMotion ? Math.round(baseStepMs * 1.35) : baseStepMs;

  const [phase, setPhase] = useState<'idle' | 'showing' | 'input' | 'done'>('idle');
  const [sequence, setSequence] = useState<number[]>([]);
  const [showingStep, setShowingStep] = useState(0);
  const [litPad, setLitPad] = useState<number | null>(null);
  const [inputIndex, setInputIndex] = useState(0);
  const [mistakes, setMistakes] = useState(0);
  const [wrongFlashPad, setWrongFlashPad] = useState<number | null>(null);

  const stateRef = useRef(state);
  stateRef.current = state;
  const onCommitResultRef = useRef(onCommitResult);
  onCommitResultRef.current = onCommitResult;
  const phaseRef = useRef<'idle' | 'showing' | 'input' | 'done'>('idle');
  const sequenceRef = useRef<number[]>([]);
  const inputIndexRef = useRef(0);
  const mistakesRef = useRef(0);
  const timersRef = useRef<number[]>([]);
  const litTimerRef = useRef<number | null>(null);
  const wrongTimerRef = useRef<number | null>(null);
  const committedRef = useRef(false);
  const lastPadPointerTsRef = useRef(0);

  const clearAllTimers = () => {
    for (const id of timersRef.current) {
      window.clearTimeout(id);
    }
    timersRef.current = [];
    if (litTimerRef.current !== null) {
      window.clearTimeout(litTimerRef.current);
      litTimerRef.current = null;
    }
    if (wrongTimerRef.current !== null) {
      window.clearTimeout(wrongTimerRef.current);
      wrongTimerRef.current = null;
    }
  };

  const resetMemory = () => {
    clearAllTimers();
    committedRef.current = false;
    phaseRef.current = 'idle';
    sequenceRef.current = [];
    inputIndexRef.current = 0;
    mistakesRef.current = 0;
    setPhase('idle');
    setSequence([]);
    setShowingStep(0);
    setLitPad(null);
    setInputIndex(0);
    setMistakes(0);
    setWrongFlashPad(null);
  };

  useEffect(() => {
    resetMemory();
    return clearAllTimers;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.id, state.age]);

  useEffect(() => {
    if (!open) {
      resetMemory();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const startRound = () => {
    if (!stateRef.current.alive || goldAchieved) return;
    clearAllTimers();
    committedRef.current = false;
    const nextSeq: number[] = [];
    for (let i = 0; i < seqLength; i += 1) {
      let pick = Math.floor(Math.random() * padCount);
      if (i > 0 && pick === nextSeq[i - 1]) {
        pick = (pick + 1 + Math.floor(Math.random() * (padCount - 1))) % padCount;
      }
      nextSeq.push(pick);
    }
    sequenceRef.current = nextSeq;
    inputIndexRef.current = 0;
    mistakesRef.current = 0;
    phaseRef.current = 'showing';
    setSequence(nextSeq);
    setShowingStep(0);
    setInputIndex(0);
    setMistakes(0);
    setLitPad(null);
    setWrongFlashPad(null);
    setPhase('showing');
    playDatapadTone('confirm');

    nextSeq.forEach((padIdx, idx) => {
      const onAt = idx * (stepMs + 130) + 200;
      const offAt = onAt + Math.round(stepMs * 0.76);
      timersRef.current.push(
        window.setTimeout(() => {
          setShowingStep(idx + 1);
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

    const finishShowAt = nextSeq.length * (stepMs + 130) + 240;
    timersRef.current.push(
      window.setTimeout(() => {
        setLitPad(null);
        phaseRef.current = 'input';
        setPhase('input');
      }, finishShowAt)
    );
  };

  const handlePadTap = (padIdx: number) => {
    if (
      phaseRef.current !== 'input' ||
      !stateRef.current.alive ||
      goldAchieved ||
      committedRef.current
    ) {
      return;
    }

    const seq = sequenceRef.current;
    const currentIdx = inputIndexRef.current;
    const expected = seq[currentIdx];

    if (padIdx === expected) {
      playDatapadTone('confirm');
      if (litTimerRef.current !== null) {
        window.clearTimeout(litTimerRef.current);
      }
      setLitPad(padIdx);
      litTimerRef.current = window.setTimeout(() => {
        litTimerRef.current = null;
        setLitPad(null);
      }, 160);

      const nextIdx = currentIdx + 1;
      inputIndexRef.current = nextIdx;
      if (nextIdx >= seq.length) {
        committedRef.current = true;
        clearAllTimers();
        setLitPad(null);
        setWrongFlashPad(null);
        phaseRef.current = 'done';
        setPhase('done');
        const totalMistakes = mistakesRef.current;
        const tier = evaluateMemoryDrillTier(totalMistakes, true);
        onCommitResultRef.current(
          resolveYouthDrillOutcome(
            stateRef.current,
            'holocron_memory',
            tier,
            totalMistakes === 0
              ? `${seq.length}/${seq.length} flawless`
              : `${totalMistakes} slip${totalMistakes === 1 ? '' : 's'}`
          )
        );
      } else {
        setInputIndex(nextIdx);
      }
    } else {
      playDatapadTone('alert');
      const nextMistakes = mistakesRef.current + 1;
      mistakesRef.current = nextMistakes;
      setMistakes(nextMistakes);
      if (wrongTimerRef.current !== null) {
        window.clearTimeout(wrongTimerRef.current);
      }
      setWrongFlashPad(padIdx);
      wrongTimerRef.current = window.setTimeout(() => {
        wrongTimerRef.current = null;
        setWrongFlashPad(null);
      }, 260);
      if (nextMistakes >= 3) {
        committedRef.current = true;
        clearAllTimers();
        setLitPad(null);
        phaseRef.current = 'done';
        setPhase('done');
        const tier = evaluateMemoryDrillTier(nextMistakes, false);
        onCommitResultRef.current(
          resolveYouthDrillOutcome(
            stateRef.current,
            'holocron_memory',
            tier,
            `${currentIdx}/${seq.length} recalled · 3 slips`
          )
        );
      }
    }
  };

  return (
    <div
      className="space-y-2.5"
      data-testid="youth-memory-game"
      data-drill-phase={phase}
      data-drill-active={phase === 'showing' || phase === 'input' ? 'true' : 'false'}
    >
      <div className="flex items-center justify-between text-[11px] font-mono-tabular text-[#94A3B8]">
        <span>
          {phase === 'showing'
            ? showingStep > 0
              ? `Watch signal ${showingStep} of ${sequence.length}...`
              : 'Watch sequence closely...'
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
          const padHandlers = createInstantTapHandlers(() => handlePadTap(idx), lastPadPointerTsRef);
          return (
            <button
              key={idx}
              type="button"
              data-testid={`youth-memory-pad-${idx}`}
              disabled={phase !== 'input' || goldAchieved}
              {...padHandlers}
              aria-label={`Memory pad ${MEMORY_GLYPHS[idx]}`}
              className={`min-h-[48px] rounded-lg border font-mono-tabular text-sm font-bold transition-transform duration-100 flex items-center justify-center touch-manipulation ${
                isWrong
                  ? 'border-rose-400 bg-rose-500/40 text-white scale-95'
                  : isLit
                    ? `${MEMORY_COLORS[idx]} scale-[1.03] shadow-[0_0_14px_rgba(56,189,248,0.45)] !opacity-100`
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
