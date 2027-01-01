import React from 'react';
import { useEffect, useMemo, useState } from 'react';
import { Cpu, Crosshair, Grid, Target } from 'lucide-react';
import type { CharacterState } from '../../engine/types';
import {
  getYearlyYouthDrill,
  getYouthDrillYearTier,
  remainingYouthDrillCredits,
  getYouthStageForAge,
  YOUTH_DRILL_GAMES,
  type YouthActionResult,
  type YouthDrillGameDef,
} from '../../engine/youthEngine';
import { isReduceMotionEnabled, subscribeReduceMotion } from '../../engine/motionPreferences';
import { HolocronMemorySubgame } from './memory';
import { DatapadSlicingSubgame } from './slicing';
import { ReflexPulseSubgame } from './reflex';
import { HoloTargetVolleySubgame } from './volley';

interface YouthRotatingDrillProps {
  state: CharacterState;
  open: boolean;
  onCommitResult: (res: YouthActionResult) => void;
}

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
  const drillPlayedThisYear = drillYearTier !== 'none';
  const goldAchievedThisYear = drillYearTier === 'gold';

  const [reduceMotion, setReduceMotion] = useState(() => isReduceMotionEnabled());
  useEffect(() => subscribeReduceMotion((next) => setReduceMotion(next)), []);

  const [lastDrillResult, setLastDrillResult] = useState<{
    headline: string;
    narrative: string;
    rewardSummary: string;
    tone: YouthActionResult['tone'];
  } | null>(null);

  useEffect(() => {
    setLastDrillResult(null);
  }, [state.id, state.age]);

  const handleDrillCommit = (res: YouthActionResult) => {
    setLastDrillResult({
      headline: res.headline,
      narrative: res.narrative,
      rewardSummary: res.rewardSummary,
      tone: res.tone,
    });
    onCommitResult(res);
  };

  const titleText =
    activeDrill.id === 'reflex_pulse' ? stage.drillTitle : activeDrill.name;
  const subtitleText =
    activeDrill.id === 'reflex_pulse' ? stage.drillSubtitle : activeDrill.subtitle;

  return (
    <div
      id="youth-reflex-drill"
      role="group"
      aria-label={titleText}
      data-testid="youth-reflex-drill"
      data-drill-game={activeDrill.id}
      className="rounded-xl border border-[#243449] bg-[#0B111B] p-3 space-y-2.5"
    >
      {/* Header + Clean Unboxed Rotation Metadata */}
      <div className="space-y-1">
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono-tabular text-[#94A3B8]">
          <div className="break-words">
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
            {goldAchievedThisYear ? 'Reward collected' : `Up to +${remainingYouthDrillCredits(state)} cr${drillPlayedThisYear ? ' more' : ''}`}
          </span>
        </div>

        <div className="text-xs font-bold text-white flex items-center gap-1.5">
          {renderDrillIcon(activeDrill.id)}
          <span className="break-words">{titleText}</span>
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
          onCommitResult={handleDrillCommit}
        />
      )}

      {activeDrill.id === 'holocron_memory' && (
        <HolocronMemorySubgame
          state={state}
          stage={stage}
          drillDef={activeDrill}
          open={open}
          goldAchieved={goldAchievedThisYear}
          drillPlayedThisYear={drillPlayedThisYear}
          drillYearTier={drillYearTier}
          reduceMotion={reduceMotion}
          onCommitResult={handleDrillCommit}
        />
      )}

      {activeDrill.id === 'holo_targets' && (
        <HoloTargetVolleySubgame
          state={state}
          stage={stage}
          drillDef={activeDrill}
          open={open}
          goldAchieved={goldAchievedThisYear}
          drillPlayedThisYear={drillPlayedThisYear}
          drillYearTier={drillYearTier}
          reduceMotion={reduceMotion}
          onCommitResult={handleDrillCommit}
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
          onCommitResult={handleDrillCommit}
        />
      )}

      {lastDrillResult && (
        <div
          data-testid="youth-drill-inline-result"
          aria-live="polite"
          className={`rounded-lg border px-2.5 py-2 space-y-0.5 text-[11px] ${
            lastDrillResult.tone === 'promote'
              ? 'border-[#4EBA87]/55 bg-[#0D1E18] text-[#D1FAE5]'
              : lastDrillResult.tone === 'confirm'
                ? 'border-[#E0A43E]/45 bg-[#18150D] text-[#FEF3C7]'
                : 'border-[#38BDF8]/35 bg-[#0D1724] text-[#E2E8F0]'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-1.5">
            <span className="font-bold text-white">{lastDrillResult.headline}</span>
            <span className="font-mono-tabular text-[10px] font-semibold text-[#4EBA87]">
              {lastDrillResult.rewardSummary}
            </span>
          </div>
          <p className="text-[#CBD5E1] leading-snug">{lastDrillResult.narrative}</p>
        </div>
      )}

      {reduceMotion && !goldAchievedThisYear && state.alive && (
        <div
          data-testid="youth-drill-reduce-motion-note"
          className="text-[10.5px] font-mono-tabular text-[#7DD3FC]/80 text-center pt-0.5"
        >
          Reduced-motion pacing active (slower target cadence)
        </div>
      )}
    </div>
  );
};
