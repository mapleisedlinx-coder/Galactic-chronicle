import React, { useEffect, useState } from 'react';
import { ArrowRight, CheckCircle2 } from 'lucide-react';
import type { CharacterState } from '../engine/types';
import { playDatapadTone } from '../engine/sound';

export const TUTORIAL_STORAGE_KEY = 'sw_life_sim_tutorial_v1';
const TUTORIAL_SYNC_EVENT = 'sw_tutorial_state_sync';

export type TutorialStepId =
  | 'step_vitals'
  | 'step_activity'
  | 'step_age_up'
  | 'step_careers'
  | 'step_market_ships'
  | 'step_story_ops';

export interface TutorialStepDef {
  id: TutorialStepId;
  stepNumber: number;
  title: string;
  shortLabel: string;
  summary: string;
  actionButtonLabel: string;
  targetHint: string;
}

export const TUTORIAL_STEPS: TutorialStepDef[] = [
  {
    id: 'step_vitals',
    stepNumber: 1,
    title: 'Dossier, Aptitude & Vitals',
    shortLabel: 'Vitals',
    summary:
      'Inspect your character vitals, Aptitude Archetype growth multipliers (0.45x–1.85x), and active Storyteller AI Director. Keep Health and Morale high to prevent injuries and stress breaks.',
    actionButtonLabel: 'Confirm Vitals',
    targetHint: 'Check your Vitals sidebar or top command strip',
  },
  {
    id: 'step_activity',
    stepNumber: 2,
    title: 'Annual Actions & Daily Life',
    shortLabel: 'Actions',
    summary:
      'You receive 2 Actions every year. Spend them on Childhood Focus (Ages 0–15), planetary slice-of-life scenes, training, Force meditation, or family bonding before advancing the year.',
    actionButtonLabel: 'Open Life & Actions',
    targetHint: 'Opens the Life & Daily Activities tab',
  },
  {
    id: 'step_age_up',
    stepNumber: 3,
    title: 'Turn Progression & Encounters',
    shortLabel: '+1 Year',
    summary:
      'Tap Advance 1 Year (+1 Year) to age up, collect annual career and estate income, advance countdown clocks, and resolve branching Star Wars story events.',
    actionButtonLabel: 'Advance +1 Year Now',
    targetHint: 'Advances your character by 1 Galactic Year',
  },
  {
    id: 'step_careers',
    stepNumber: 4,
    title: 'Careers, Academy & Promotions',
    shortLabel: 'Jobs',
    summary:
      'Force-sensitive children can induct as Jedi Younglings at Age 4 and Padawans at Age 12. At Age 16+, enroll in Academy degrees or climb Tier 1–12 faction career ladders up to Emperor or Grand Master.',
    actionButtonLabel: 'Explore Jobs Tab',
    targetHint: 'Opens the Jobs, Business & Leadership tab',
  },
  {
    id: 'step_market_ships',
    stepNumber: 5,
    title: 'Galactic Market, Shop & Starships',
    shortLabel: 'Shop & Ships',
    summary:
      'Visit the Galactic Market & Shipyard to buy weapons, armor, cybernetics, droids, planetary estates, and starships—or construct Endgame Megastructures that pay massive annual dividends.',
    actionButtonLabel: 'Open Galactic Shop',
    targetHint: 'Opens the Market, Estates & Starships section',
  },
  {
    id: 'step_story_ops',
    stepNumber: 6,
    title: 'Living Story Engine & Operations',
    shortLabel: 'Story Engine',
    summary:
      'Open the Living Story Engine to switch Storyteller AI Directors, defuse Threat Clocks, foil NPC Schemes, or launch Planetary Conquests, Underworld Heists, and Lightsaber Duels.',
    actionButtonLabel: 'Open Story Engine',
    targetHint: 'Opens the Living Story Engine modal',
  },
];

export interface TutorialProgressState {
  active: boolean;
  dismissed: boolean;
  currentStepIndex: number;
  completedStepIds: TutorialStepId[];
}

const DEFAULT_TUTORIAL_STATE: TutorialProgressState = {
  active: true,
  dismissed: false,
  currentStepIndex: 0,
  completedStepIds: [],
};

export function loadTutorialProgress(): TutorialProgressState {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return DEFAULT_TUTORIAL_STATE;
    }
    const raw = window.localStorage.getItem(TUTORIAL_STORAGE_KEY);
    if (!raw) return DEFAULT_TUTORIAL_STATE;
    const parsed = JSON.parse(raw) as Partial<TutorialProgressState>;
    const completed = Array.isArray(parsed.completedStepIds)
      ? (parsed.completedStepIds.filter((id) =>
          TUTORIAL_STEPS.some((s) => s.id === id)
        ) as TutorialStepId[])
      : [];
    const idx =
      typeof parsed.currentStepIndex === 'number'
        ? Math.max(0, Math.min(TUTORIAL_STEPS.length - 1, parsed.currentStepIndex))
        : 0;
    return {
      active: typeof parsed.active === 'boolean' ? parsed.active : true,
      dismissed: Boolean(parsed.dismissed),
      currentStepIndex: idx,
      completedStepIds: completed,
    };
  } catch {
    return DEFAULT_TUTORIAL_STATE;
  }
}

export function saveTutorialProgress(next: TutorialProgressState): TutorialProgressState {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(TUTORIAL_STORAGE_KEY, JSON.stringify(next));
      window.dispatchEvent(new CustomEvent(TUTORIAL_SYNC_EVENT));
    }
  } catch {
    // ignore storage errors
  }
  return next;
}

export function resetAndStartTutorial(): TutorialProgressState {
  return saveTutorialProgress({
    active: true,
    dismissed: false,
    currentStepIndex: 0,
    completedStepIds: [],
  });
}

export function dismissTutorialCoach(): TutorialProgressState {
  const current = loadTutorialProgress();
  return saveTutorialProgress({
    ...current,
    active: false,
    dismissed: true,
  });
}

export function completeTutorialStep(stepId: TutorialStepId): TutorialProgressState {
  const current = loadTutorialProgress();
  if (current.completedStepIds.includes(stepId)) {
    return current;
  }
  const nextCompleted = [...current.completedStepIds, stepId];
  const allDone = nextCompleted.length >= TUTORIAL_STEPS.length;
  const firstIncompleteIdx = TUTORIAL_STEPS.findIndex((s) => !nextCompleted.includes(s.id));
  return saveTutorialProgress({
    ...current,
    active: !allDone && !current.dismissed,
    currentStepIndex: firstIncompleteIdx >= 0 ? firstIncompleteIdx : TUTORIAL_STEPS.length - 1,
    completedStepIds: nextCompleted,
  });
}

interface TutorialCoachStripProps {
  state: CharacterState;
  onSelectTab?: (tab: 'chronicle' | 'career' | 'activities' | 'factions' | 'life') => void;
  onAgeUp: () => void;
  onOpenStoryEngine?: () => void;
  onOpenGuideModal: () => void;
}

export const TutorialCoachStrip: React.FC<TutorialCoachStripProps> = ({
  state,
  onSelectTab,
  onAgeUp,
  onOpenStoryEngine,
  onOpenGuideModal,
}) => {
  const [progress, setProgress] = useState<TutorialProgressState>(() => loadTutorialProgress());

  useEffect(() => {
    const onSync = () => setProgress(loadTutorialProgress());
    window.addEventListener(TUTORIAL_SYNC_EVENT, onSync);
    return () => window.removeEventListener(TUTORIAL_SYNC_EVENT, onSync);
  }, []);

  useEffect(() => {
    const current = loadTutorialProgress();
    if (current.dismissed) return;
    let changed = false;
    const completed = new Set<TutorialStepId>(current.completedStepIds);

    if (state.actionsRemaining < state.maxActionsPerYear && !completed.has('step_activity')) {
      completed.add('step_activity');
      changed = true;
    }
    if (state.age >= 1 && !completed.has('step_age_up')) {
      completed.add('step_age_up');
      changed = true;
    }
    if (
      (state.currentJobId || (state.completedEducationIds?.length ?? 0) > 0) &&
      !completed.has('step_careers')
    ) {
      completed.add('step_careers');
      changed = true;
    }
    if (
      ((state.ownedAssetIds?.length ?? 0) > 0 || (state.ownedStarshipIds?.length ?? 0) > 0) &&
      !completed.has('step_market_ships')
    ) {
      completed.add('step_market_ships');
      changed = true;
    }

    if (changed) {
      const nextCompleted = Array.from(completed);
      const allDone = nextCompleted.length >= TUTORIAL_STEPS.length;
      const firstIncompleteIdx = TUTORIAL_STEPS.findIndex((s) => !nextCompleted.includes(s.id));
      const updated = saveTutorialProgress({
        ...current,
        active: !allDone && !current.dismissed,
        currentStepIndex: firstIncompleteIdx >= 0 ? firstIncompleteIdx : TUTORIAL_STEPS.length - 1,
        completedStepIds: nextCompleted,
      });
      setProgress(updated);
    }
  }, [
    state.actionsRemaining,
    state.maxActionsPerYear,
    state.age,
    state.currentJobId,
    state.completedEducationIds?.length,
    state.ownedAssetIds?.length,
    state.ownedStarshipIds?.length,
  ]);

  if (progress.dismissed || !progress.active) {
    return null;
  }

  const activeStep =
    TUTORIAL_STEPS[progress.currentStepIndex] ??
    TUTORIAL_STEPS.find((s) => !progress.completedStepIds.includes(s.id)) ??
    TUTORIAL_STEPS[0];

  const completedCount = progress.completedStepIds.length;

  const handlePerformStepAction = () => {
    playDatapadTone('confirm');
    switch (activeStep.id) {
      case 'step_vitals':
        completeTutorialStep('step_vitals');
        break;
      case 'step_activity':
        completeTutorialStep('step_activity');
        onSelectTab?.('life');
        break;
      case 'step_age_up':
        completeTutorialStep('step_age_up');
        if (
          state.alive &&
          !state.pendingEventId &&
          !state.pendingTransitionId &&
          !state.pendingCareerMilestoneId
        ) {
          onAgeUp();
        }
        break;
      case 'step_careers':
        completeTutorialStep('step_careers');
        onSelectTab?.('career');
        break;
      case 'step_market_ships':
        completeTutorialStep('step_market_ships');
        onSelectTab?.('life');
        break;
      case 'step_story_ops':
        completeTutorialStep('step_story_ops');
        onOpenStoryEngine?.();
        break;
    }
  };

  const handleNextStep = () => {
    playDatapadTone('nav');
    completeTutorialStep(activeStep.id);
  };

  const handleSelectStepIndex = (idx: number) => {
    playDatapadTone('nav');
    const next = saveTutorialProgress({
      ...progress,
      currentStepIndex: idx,
    });
    setProgress(next);
  };

  const handleDismiss = () => {
    playDatapadTone('nav');
    setProgress(dismissTutorialCoach());
  };

  return (
    <section
      data-testid="tutorial-coach-strip"
      aria-label="Interactive Holocron Tutorial Coach"
      className="rounded-xl border border-[#38BDF8]/45 bg-gradient-to-r from-[#0C1929]/95 via-[#0E1826]/95 to-[#151824]/95 p-3.5 space-y-2.5 shadow-lg"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex items-center gap-2 min-w-0">
          <span className="inline-flex items-center justify-center w-6 h-6 rounded-md bg-[#38BDF8]/20 border border-[#38BDF8]/50 text-[#7DD3FC] font-mono-tabular text-xs font-bold shrink-0">
            {activeStep.stepNumber}
          </span>
          <div className="min-w-0">
            <div className="font-mono-tabular text-[11px] font-semibold text-[#7DD3FC]">
              Holocron Training Coach · Step {activeStep.stepNumber} of {TUTORIAL_STEPS.length} ({completedCount}/{TUTORIAL_STEPS.length} done)
            </div>
            <h3 className="text-xs sm:text-sm font-bold text-white truncate">
              {activeStep.title}
            </h3>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            data-testid="tutorial-open-guide-btn"
            onClick={() => {
              playDatapadTone('nav');
              onOpenGuideModal();
            }}
            className="min-h-[34px] px-2.5 rounded-lg border border-[#2C3F57] bg-[#111C2B] text-[11px] font-semibold text-[#93D5FF] hover:border-[#38BDF8] hover:text-white whitespace-nowrap"
          >
            Full Guide
          </button>
          <button
            type="button"
            data-testid="tutorial-dismiss-btn"
            onClick={handleDismiss}
            aria-label="Dismiss tutorial coach"
            title="Hide tutorial coach (re-enable anytime from Guide)"
            className="min-h-[34px] px-2 rounded-lg border border-[#283548] bg-[#0D141F] text-[11px] font-semibold text-[#94A3B8] hover:border-[#F87171] hover:text-white whitespace-nowrap"
          >
            Dismiss
          </button>
        </div>
      </div>

      <p className="text-xs text-[#CBD5E1] leading-relaxed">{activeStep.summary}</p>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pt-0.5">
        <div className="flex flex-wrap items-center gap-1" role="tablist" aria-label="Tutorial steps">
          {TUTORIAL_STEPS.map((step, idx) => {
            const isDone = progress.completedStepIds.includes(step.id);
            const isCurrent = idx === progress.currentStepIndex;
            return (
              <button
                key={step.id}
                type="button"
                role="tab"
                aria-selected={isCurrent}
                onClick={() => handleSelectStepIndex(idx)}
                className={`min-h-[30px] px-2 rounded-md border font-mono-tabular text-[10px] font-semibold transition-colors whitespace-nowrap inline-flex items-center gap-1 ${
                  isCurrent
                    ? 'border-[#38BDF8] bg-[#162B42] text-white'
                    : isDone
                      ? 'border-[#2B664E] bg-[#10241C] text-[#9BEBC5]'
                      : 'border-[#1E2C3E] bg-[#0B111A] text-[#8FA0B5] hover:text-white'
                }`}
              >
                {isDone && <CheckCircle2 className="w-3 h-3 text-[#67D69F]" aria-hidden="true" />}
                <span>
                  {step.stepNumber}. {step.shortLabel}
                </span>
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            data-testid="tutorial-step-action-btn"
            onClick={handlePerformStepAction}
            className="min-h-[38px] px-3.5 rounded-lg bg-[#38BDF8] text-[#081018] text-xs font-bold hover:bg-[#7DD3FC] inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <span>{activeStep.actionButtonLabel}</span>
            <ArrowRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          </button>
          <button
            type="button"
            data-testid="tutorial-next-step-btn"
            onClick={handleNextStep}
            className="min-h-[38px] px-3 rounded-lg border border-[#354962] bg-[#131F2E] text-xs font-semibold text-[#F4D18C] hover:border-[#E0A43E] hover:text-white whitespace-nowrap"
          >
            {completedCount >= TUTORIAL_STEPS.length - 1 ? 'Finish Coach' : 'Mark Done'}
          </button>
        </div>
      </div>
    </section>
  );
};
