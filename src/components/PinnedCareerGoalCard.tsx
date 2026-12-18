import { isOutOfActions } from '../engine/actionPoints';
import React, { useMemo } from 'react';
import {
  Bookmark,
  CheckCircle2,
  ChevronDown,
  Circle,
  Coins,
  Compass,
  Sparkles,
  X,
} from 'lucide-react';
import {
  clearCareerGoal,
  evaluateCareerGoalProgress,
  type CareerGoalEvaluation,
} from '../engine/careerGoalPlanner';
import { planTrainingSession, trainOnce } from '../engine/training';
import { getFactionById } from '../engine/engine';
import { playDatapadTone } from '../engine/sound';
import { useCollapsiblePreference } from '../hooks/useCollapsiblePreference';
import type { CharacterState, GameCatalog } from '../engine/types';
import type { ExpansionCommitFn } from './ExpansionPanels';
import type { GameActionId } from './ActionLauncherGrid';

interface PinnedCareerGoalCardProps {
  state: CharacterState;
  catalog: GameCatalog;
  onApplyJob: (jobId: string) => void;
  onTravelPlanet?: (planetId: string) => void;
  onCommitExpansionState?: ExpansionCommitFn;
  onSelectAction?: (actionId: GameActionId) => void;
  onOpenJobsBoard?: () => void;
}

export const PinnedCareerGoalCard: React.FC<PinnedCareerGoalCardProps> = React.memo(
  ({
    state,
    catalog,
    onApplyJob,
    onTravelPlanet,
    onCommitExpansionState,
    onSelectAction,
    onOpenJobsBoard,
  }) => {
    const [isOpen, toggleOpen] = useCollapsiblePreference('menu_pinned_career_goal', false);
    const goalEval = useMemo(
      () => evaluateCareerGoalProgress(state, catalog),
      [state, catalog]
    );

    if (!goalEval) {
      return null;
    }

    const { goal, checklist, progressPct, canApplyNow, isCurrentRole, statusLabel, nextActionLabel, nextActionRoute, targetPlanetId } =
      goalEval;
    const fac = getFactionById(catalog, goal.factionId);

    const trainingFocus = nextActionRoute.startsWith('train_') && nextActionRoute !== 'train_force'
      ? goalEval.primaryStatGap
      : null;
    const session = trainingFocus ? planTrainingSession(state, catalog, trainingFocus) : null;

    const handleUnpin = () => {
      if (!onCommitExpansionState) return;
      onCommitExpansionState(
        clearCareerGoal(state),
        `Unpinned target career goal: ${goal.title}.`,
        'nav'
      );
    };

    const handlePrimaryAction = (evaluation: CareerGoalEvaluation) => {
      switch (evaluation.nextActionRoute) {
        case 'apply':
          onApplyJob(goal.jobId);
          break;
        case 'travel':
          if (targetPlanetId && onTravelPlanet) {
            onTravelPlanet(targetPlanetId);
          } else {
            onSelectAction?.('galaxy_map');
          }
          break;
        case 'train_intellect':
        case 'train_combat':
        case 'train_charisma': {
          if (trainingFocus && session && onCommitExpansionState) {
            const result = trainOnce(state, catalog, trainingFocus);
            onCommitExpansionState(result.state, result.message, result.setback ? 'alert' : 'confirm');
          }
          break;
        }
        case 'train_force':
          onSelectAction?.('force_mando_paths');
          break;
        case 'faction_op':
        case 'defect':
          onSelectAction?.('proxy_espionage');
          break;
        case 'promote':
          onOpenJobsBoard?.();
          break;
        default:
          break;
      }
    };

    const canTriggerPrimary =
      !isCurrentRole &&
      nextActionRoute !== 'locked' &&
      nextActionRoute !== 'wait_age' &&
      nextActionRoute !== 'completed';

    return (
      <section
        data-testid="pinned-career-goal-card"
        data-collapsed={isOpen ? 'false' : 'true'}
        aria-label="Pinned Career Goal Roadmap"
        className="rounded-xl border border-[#E0A43E]/55 bg-gradient-to-br from-[#17130B] via-[#10151E] to-[#0D1219] p-3.5 sm:p-4 space-y-3"
      >
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <button
            type="button"
            data-testid="pinned-goal-collapse-toggle"
            aria-expanded={isOpen}
            aria-label={`${isOpen ? 'Collapse' : 'Expand'} pinned career goal`}
            onClick={() => {
              playDatapadTone('nav');
              toggleOpen();
            }}
            className="min-w-0 flex-1 min-h-[44px] py-0.5 pr-1 rounded-md flex items-center justify-between gap-2 text-left hover:bg-white/[0.03] transition-colors focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#E0A43E]"
          >
            <div className="min-w-0 space-y-0.5">
              <div className="inline-flex items-center gap-1.5 font-mono-tabular text-[11px] font-semibold uppercase tracking-wider text-[#F4D18C]">
                <Bookmark className="w-3.5 h-3.5 text-[#E0A43E] shrink-0" aria-hidden="true" />
                <span>Pinned Career Goal · Tier {goal.rankTier}</span>
              </div>
              <h3 className="text-sm sm:text-base font-bold text-white truncate">
                {goal.title}
              </h3>
              <div className="font-mono-tabular text-xs text-[#94A3B8] flex flex-wrap items-center gap-x-2.5 gap-y-0.5">
                <span>{fac?.shortName ?? goal.factionId}</span>
                <span>·</span>
                <span className="inline-flex items-center gap-1 text-[#E0A43E] font-semibold">
                  <Coins className="w-3 h-3 shrink-0" aria-hidden="true" />
                  {goal.salary.toLocaleString()} cr/yr
                </span>
                <span>·</span>
                <span
                  className={
                    canApplyNow || isCurrentRole ? 'text-[#4EBA87] font-semibold' : 'text-[#CBD5E1]'
                  }
                >
                  {statusLabel}
                </span>
              </div>
            </div>

            <span
              className="w-7 h-7 rounded-md border border-white/[0.12] bg-[#07090D] flex items-center justify-center text-[#A3B2C5] shrink-0"
              aria-hidden="true"
            >
              <ChevronDown
                className={`w-3.5 h-3.5 transition-transform duration-150 ${
                  isOpen ? 'rotate-180' : 'rotate-0'
                }`}
              />
            </span>
          </button>

          <div className="flex items-center gap-2 shrink-0">
            <span
              data-testid="pinned-goal-progress-pct"
              className={`font-mono-tabular text-xs font-bold px-2.5 py-1 rounded-md border ${
                progressPct === 100
                  ? 'border-[#4EBA87]/60 bg-[#10241B] text-[#6EE7B7]'
                  : 'border-[#E0A43E]/50 bg-[#231B0E] text-[#F4D18C]'
              }`}
            >
              {progressPct}% Ready
            </span>
            {onCommitExpansionState && (
              <button
                type="button"
                data-testid="unpin-career-goal-btn"
                onClick={handleUnpin}
                aria-label="Unpin career goal"
                title="Unpin career goal"
                className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-lg border border-[#2B3748] bg-[#111822] text-[#94A3B8] hover:border-[#D65A5A] hover:text-white transition-colors"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>

        {isOpen && (
          <>
            {/* Progress Bar */}
            <div className="h-2 w-full rounded-full bg-[#0A0E14] border border-white/10 overflow-hidden">
              <div
                className={`h-full transition-all duration-300 ${
                  progressPct === 100 ? 'bg-[#4EBA87]' : 'bg-[#E0A43E]'
                }`}
                style={{ width: `${progressPct}%` }}
              />
            </div>

            {/* Prerequisite Checklist Grid */}
            <div
              data-testid="pinned-goal-checklist"
              className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 pt-0.5"
            >
              {checklist.map((item) => (
                <div
                  key={item.id}
                  className={`flex items-center justify-between gap-2 rounded-lg border px-2.5 py-1.5 text-xs ${
                    item.met
                      ? 'border-[#214535] bg-[#0D1D16]/80 text-[#A7F3D0]'
                      : 'border-[#2A3647] bg-[#0E141D] text-[#CBD5E1]'
                  }`}
                >
                  <span className="inline-flex items-center gap-1.5 min-w-0 truncate">
                    {item.met ? (
                      <CheckCircle2
                        className="w-3.5 h-3.5 text-[#4EBA87] shrink-0"
                        aria-hidden="true"
                      />
                    ) : (
                      <Circle className="w-3.5 h-3.5 text-[#E0A43E] shrink-0" aria-hidden="true" />
                    )}
                    <span className="font-medium truncate">{item.label}</span>
                  </span>
                  <span className="font-mono-tabular text-[11px] shrink-0">
                    {item.met ? (
                      <span className="text-[#6EE7B7]">{item.currentText}</span>
                    ) : (
                      <span className="text-[#F4D18C]">
                        {item.gapText ?? `${item.currentText}/${item.requiredText}`}
                      </span>
                    )}
                  </span>
                </div>
              ))}
            </div>

            {/* Recommended Action Footer */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-t border-white/10 pt-2.5">
              <div className="text-xs text-[#94A3B8]">
                {canApplyNow
                  ? 'All prerequisites satisfied — claim this commission now.'
                  : isCurrentRole
                    ? 'You are currently serving in this pinned role.'
                    : trainingFocus
                      ? session
                        ? `${session.name} · 1 AP · ${session.cost.toLocaleString()} cr${session.risky ? ' · Risk of setback' : ''}`
                        : isOutOfActions(state)
                          ? 'No action points left this year.'
                          : 'No eligible session. Check your skill cap and Autopilot training budget.'
                      : 'Smart Goal training prioritizes your missing skills.'}
              </div>

              {canTriggerPrimary && (
                <button
                  type="button"
                  data-testid="pinned-goal-primary-cta"
                  disabled={Boolean(trainingFocus && (!session || !onCommitExpansionState))}
                  onClick={() => handlePrimaryAction(goalEval)}
                  className={`min-h-[44px] px-4 rounded-lg text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors disabled:opacity-45 whitespace-nowrap shrink-0 ${
                    canApplyNow
                      ? 'bg-[#4EBA87] text-[#08120D] hover:bg-[#6EE7B7]'
                      : 'bg-[#E0A43E] text-[#0B0F14] hover:bg-[#F4D18C]'
                  }`}
                >
                  {canApplyNow ? (
                    <Sparkles className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  ) : (
                    <Compass className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  )}
                  <span>{nextActionLabel}</span>
                </button>
              )}
            </div>
          </>
        )}
      </section>
    );
  }
);

PinnedCareerGoalCard.displayName = 'PinnedCareerGoalCard';
