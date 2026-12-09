import React, { Suspense, lazy, useEffect, useState } from 'react';
import { Briefcase, Compass, Sparkles } from 'lucide-react';
import type {
  CharacterState,
  GalacticDirectiveExecutionOptions,
  GalacticDirectiveId,
  GameCatalog,
  JobMinigameDef,
  MilitaryDeploymentOption,
  PoliticalActionId,
} from '../engine/types';
import { getLifeStageProfile } from '../engine/navigation';
import { playDatapadTone } from '../engine/sound';
import type { CareerSubTabId } from './CareerPanel';
import type { ActivitiesSubTabId } from './ActivitiesPanel';
import type { ExpansionCommitFn } from './ExpansionPanels';
import type { GameActionId } from './ActionLauncherGrid';
import { YouthHubCard } from './YouthHubCard';

const CareerPanel = lazy(() =>
  import('./CareerPanel').then((m) => ({ default: m.CareerPanel }))
);
const ActivitiesPanel = lazy(() =>
  import('./ActivitiesPanel').then((m) => ({ default: m.ActivitiesPanel }))
);

export type PathHubMode = 'career' | 'ops';

interface PathHubPanelProps {
  state: CharacterState;
  catalog: GameCatalog;
  showAllUnlocked: boolean;
  requestedMode?: { mode: PathHubMode; subTab?: string; nonce: number } | null;
  careerSubTabRequest?: { tab: CareerSubTabId; nonce: number } | null;
  activitiesSubTabRequest?: { tab: ActivitiesSubTabId; nonce: number } | null;
  lastCareerSubTab?: CareerSubTabId;
  lastActivitiesSubTab?: ActivitiesSubTabId;
  onCareerSubTabChange?: (tab: CareerSubTabId) => void;
  onActivitiesSubTabChange?: (tab: ActivitiesSubTabId) => void;
  jobsLoading: boolean;
  onApplyJob: (jobId: string) => void;
  onPromote: (targetJobId?: string) => void;
  onResign: () => void;
  onRetire: () => void;
  onEndRetirement: () => void;
  onLaunchJobMinigame: (mg: JobMinigameDef) => void;
  onExecuteJobOperation: (opId: string) => void;
  onPoliticalAction: (actionId: PoliticalActionId) => void;
  onExecuteDirective: (
    directiveId: GalacticDirectiveId,
    options?: GalacticDirectiveExecutionOptions
  ) => void;
  onTravelPlanet: (planetId: string) => void;
  onOpenVenues: () => void;
  onLaunchMilitaryDeployment?: (deployment: MilitaryDeploymentOption) => void;
  onPerformGalacticActivity: (activityId: string) => void;
  onOpenTravel: () => void;
  onSelectAction: (actionId: GameActionId) => void;
  onCommitExpansionState: ExpansionCommitFn;
}

export const PathHubPanel: React.FC<PathHubPanelProps> = React.memo((props) => {
  const { state, catalog, showAllUnlocked, requestedMode } = props;
  const stage = getLifeStageProfile(state, showAllUnlocked);
  const canShowCareer = stage.visiblePathModes.includes('career');
  const defaultMode: PathHubMode = state.age <= 15 && !showAllUnlocked ? 'ops' : 'career';

  const [mode, setMode] = useState<PathHubMode>(defaultMode);
  const [openYouth, setOpenYouth] = useState(true);

  useEffect(() => {
    if (requestedMode) {
      setMode(requestedMode.mode);
    }
  }, [requestedMode]);

  useEffect(() => {
    if (!canShowCareer && mode === 'career') {
      setMode('ops');
    }
  }, [canShowCareer, mode]);

  const effectiveMode: PathHubMode = !canShowCareer ? 'ops' : mode;

  return (
    <div className="datapad-stack" data-testid="path-hub-panel">
      {/* Stage-Aware Top Switcher (hidden for Ages 0-5 where only Youth & Local Ops are active) */}
      {canShowCareer ? (
        <div
          role="tablist"
          aria-label="Path mode"
          className="grid grid-cols-2 gap-1 rounded-lg border border-white/[0.11] bg-[#0F1319] p-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={effectiveMode === 'career'}
            data-testid="path-mode-career"
            onClick={() => {
              if (effectiveMode !== 'career') {
                playDatapadTone('nav');
                setMode('career');
              }
            }}
            className={`min-h-[44px] rounded-md inline-flex items-center justify-center gap-2 text-xs font-bold transition-colors ${
              effectiveMode === 'career'
                ? 'bg-[#D98A2B] text-[#090B0E]'
                : 'text-[#96A3B3] hover:text-[#ECEFF4] hover:bg-white/[0.04]'
            }`}
          >
            <Briefcase className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>{state.age <= 16 ? 'Apprentice & Careers' : 'Career & Ranks'}</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={effectiveMode === 'ops'}
            data-testid="path-mode-ops"
            onClick={() => {
              if (effectiveMode !== 'ops') {
                playDatapadTone('nav');
                setMode('ops');
              }
            }}
            className={`min-h-[44px] rounded-md inline-flex items-center justify-center gap-2 text-xs font-bold transition-colors ${
              effectiveMode === 'ops'
                ? 'bg-[#D98A2B] text-[#090B0E]'
                : 'text-[#96A3B3] hover:text-[#ECEFF4] hover:bg-white/[0.04]'
            }`}
          >
            <Compass className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>{state.age <= 16 ? 'Youth & Activities' : 'Operations & Ops'}</span>
          </button>
        </div>
      ) : (
        <div className="rounded-lg border border-white/[0.1] bg-[#11151B] px-3.5 py-2.5 flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="font-mono-tabular text-[10px] text-[#D98A2B]">
              EARLY CHILDHOOD PATH · AGE {state.age}
            </div>
            <div className="text-xs text-[#96A3B3]">
              Careers unlock at Age 16. Focus on childhood keepsakes, drills, and capers to build early stats.
            </div>
          </div>
          <Sparkles className="w-4 h-4 text-[#D98A2B] shrink-0" aria-hidden="true" />
        </div>
      )}

      {/* Ages 0–5: Direct Youth Hub without locked adult operations clutter */}
      {state.age <= 5 && !showAllUnlocked ? (
        <YouthHubCard
          state={state}
          onCommitExpansionState={props.onCommitExpansionState}
          open={openYouth}
          onToggle={() => setOpenYouth((v) => !v)}
        />
      ) : (
        <Suspense
          fallback={
            <div className="rounded-lg border border-white/[0.1] bg-[#11151B] p-6 font-mono-tabular text-xs text-[#96A3B3]">
              Loading path module...
            </div>
          }
        >
          {effectiveMode === 'career' ? (
            <CareerPanel
              state={state}
              catalog={catalog}
              requestedSubTab={props.careerSubTabRequest}
              activeSubTab={props.lastCareerSubTab}
              onSubTabChange={props.onCareerSubTabChange}
              jobsLoading={props.jobsLoading}
              onApplyJob={props.onApplyJob}
              onPromote={props.onPromote}
              onResign={props.onResign}
              onRetire={props.onRetire}
              onEndRetirement={props.onEndRetirement}
              onLaunchJobMinigame={props.onLaunchJobMinigame}
              onExecuteJobOperation={props.onExecuteJobOperation}
              onPoliticalAction={props.onPoliticalAction}
              onExecuteDirective={props.onExecuteDirective}
              onTravelPlanet={props.onTravelPlanet}
              onOpenVenues={props.onOpenVenues}
              onSelectAction={props.onSelectAction}
              onCommitExpansionState={props.onCommitExpansionState}
              onLaunchMilitaryDeployment={props.onLaunchMilitaryDeployment}
            />
          ) : (
            <ActivitiesPanel
              state={state}
              catalog={catalog}
              requestedSubTab={props.activitiesSubTabRequest}
              activeSubTab={props.lastActivitiesSubTab}
              onSubTabChange={props.onActivitiesSubTabChange}
              onPerformGalacticActivity={props.onPerformGalacticActivity}
              onOpenTravel={props.onOpenTravel}
              onSelectAction={props.onSelectAction}
              onCommitState={props.onCommitExpansionState}
            />
          )}
        </Suspense>
      )}
    </div>
  );
});

PathHubPanel.displayName = 'PathHubPanel';
