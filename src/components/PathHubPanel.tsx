import React, { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  Briefcase,
  Compass,
  Crown,
  Gauge,
  Landmark,
  Rocket,
  Route,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import type {
  CharacterState,
  ElectionCampaignActionId,
  ElectionTierId,
  GalacticDirectiveExecutionOptions,
  GalacticDirectiveId,
  GameCatalog,
  JobMinigameDef,
  MilitaryDeploymentOption,
  PoliticalActionId,
  RallyCelebrationPayload,
} from '../engine/types';
import {
  checkPromotionEligibility,
  getCharacterCareerTier,
  getJobById,
  getJobsForEra,
  getUnderworldSyndicateSummary,
} from '../engine/engine';
import { getLifeStageProfile } from '../engine/navigation';
import { isActiveJediYouthApprentice } from '../engine/jediYounglingRecruitment';
import {
  evaluateAllStrategicGates,
  type StrategicSystemId,
} from '../engine/progressiveGates';
import type { CareerSubTabId } from './CareerPanel';
import type { ActivitiesSubTabId } from './ActivitiesPanel';
import type { ExpansionCommitFn } from './ExpansionPanels';
import type { GameActionId } from './ActionLauncherGrid';
import { useCollapsiblePreference } from '../hooks/useCollapsiblePreference';
import { ProgressiveGateCard } from './ProgressiveGateCard';
import { TabActionGrid, type TabActionTile } from './TabActionGrid';
import { YouthHubCard } from './YouthHubCard';

const CareerPanel = lazy(() =>
  import('./CareerPanel').then((m) => ({ default: m.CareerPanel }))
);
const ActivitiesPanel = lazy(() =>
  import('./ActivitiesPanel').then((m) => ({ default: m.ActivitiesPanel }))
);

export type PathHubMode = 'career' | 'ops';

type PathTileId =
  | CareerSubTabId
  | ActivitiesSubTabId;

const CAREER_TILE_SET = new Set<string>([
  'duty',
  'jobs',
  'sovereignty',
  'supremacy',
  'syndicate',
  'fleet_covert',
]);

const OPS_TILE_SET = new Set<string>([
  'planet',
  'racing_guild',
  'force_stories',
  'unknown_regions',
]);

function normalizePathTile(
  subTab: string | undefined,
  mode: PathHubMode | undefined,
  fallback: PathTileId
): PathTileId {
  if (subTab === 'active') return 'duty';
  if (subTab === 'market') return 'jobs';
  if (subTab && (CAREER_TILE_SET.has(subTab) || OPS_TILE_SET.has(subTab))) {
    return subTab as PathTileId;
  }
  if (mode === 'ops') return 'planet';
  if (mode === 'career') return 'duty';
  return fallback;
}

interface PathHubPanelProps {
  state: CharacterState;
  catalog: GameCatalog;
  showAllUnlocked: boolean;
  onToggleShowAllUnlocked?: () => void;
  requestedMode?: { mode: PathHubMode; subTab?: string; nonce: number } | null;
  careerSubTabRequest?: { tab: CareerSubTabId; nonce: number } | null;
  activitiesSubTabRequest?: { tab: ActivitiesSubTabId; nonce: number } | null;
  activePathTile?: string;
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
  onPoliticalAction: (actionId: PoliticalActionId, billId?: string) => void;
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
  onDeclareCandidacy?: (tierId: ElectionTierId, plankIds: string[]) => void;
  onCampaignAction?: (actionId: ElectionCampaignActionId) => void;
  onWithdrawCampaign?: () => void;
  onCallElectionVote?: () => void;
  rallyCelebration?: RallyCelebrationPayload | null;
  onFastForwardYears?: (years: number) => void;
}

export const PathHubPanel: React.FC<PathHubPanelProps> = React.memo((props) => {
  const { state, catalog, showAllUnlocked, requestedMode, careerSubTabRequest, activitiesSubTabRequest } =
    props;
  const stage = getLifeStageProfile(state, showAllUnlocked);
  const canShowCareer = stage.visiblePathModes.includes('career');
  const isJediYouth = isActiveJediYouthApprentice(state, catalog);
  const isEarlyYounglingView = state.age <= 5 && !showAllUnlocked && isJediYouth;
  const isYouthView = state.age <= 15 && !showAllUnlocked;
  const hasActiveElectionOrOffice = Boolean(
    state.electionState?.activeCampaign || state.electionState?.heldOffice
  );
  const defaultTile: PathTileId = isJediYouth
    ? 'duty'
    : isYouthView
      ? 'planet'
      : state.currentJobId || hasActiveElectionOrOffice
        ? 'duty'
        : 'jobs';

  const [activeTile, setActiveTile] = useState<PathTileId>(() => {
    if (props.activePathTile) {
      return normalizePathTile(props.activePathTile, undefined, defaultTile);
    }
    if (requestedMode) {
      return normalizePathTile(requestedMode.subTab, requestedMode.mode, defaultTile);
    }
    return defaultTile;
  });
  const [openYouth, toggleYouth] = useCollapsiblePreference('path_youth_hub', true);
  const [revealLockedPath, toggleRevealLockedPath] = useCollapsiblePreference(
    'path_reveal_locked_systems',
    false
  );

  const lastModeNonceRef = useRef<number>(requestedMode?.nonce ?? 0);
  const lastCareerNonceRef = useRef<number>(careerSubTabRequest?.nonce ?? 0);
  const lastOpsNonceRef = useRef<number>(activitiesSubTabRequest?.nonce ?? 0);

  useEffect(() => {
    if (requestedMode && requestedMode.nonce !== lastModeNonceRef.current) {
      lastModeNonceRef.current = requestedMode.nonce;
      setActiveTile(normalizePathTile(requestedMode.subTab, requestedMode.mode, defaultTile));
    }
  }, [requestedMode, defaultTile]);

  useEffect(() => {
    if (careerSubTabRequest && careerSubTabRequest.nonce !== lastCareerNonceRef.current) {
      lastCareerNonceRef.current = careerSubTabRequest.nonce;
      setActiveTile(careerSubTabRequest.tab);
    }
  }, [careerSubTabRequest]);

  useEffect(() => {
    if (activitiesSubTabRequest && activitiesSubTabRequest.nonce !== lastOpsNonceRef.current) {
      lastOpsNonceRef.current = activitiesSubTabRequest.nonce;
      setActiveTile(activitiesSubTabRequest.tab);
    }
  }, [activitiesSubTabRequest]);

  useEffect(() => {
    if (!canShowCareer && CAREER_TILE_SET.has(activeTile)) {
      setActiveTile('planet');
    }
  }, [canShowCareer, activeTile]);

  const currentJob = useMemo(
    () => getJobById(catalog, state.currentJobId),
    [catalog, state.currentJobId]
  );
  const promoEligible = useMemo(
    () => (state.currentJobId ? checkPromotionEligibility(state, catalog).eligible : false),
    [state, catalog]
  );
  const playerTier = useMemo(
    () => getCharacterCareerTier(state, catalog),
    [state, catalog]
  );
  const eraJobCount = useMemo(
    () => getJobsForEra(catalog, state.eraId).length,
    [catalog, state.eraId]
  );
  const underworldSummary = useMemo(
    () => getUnderworldSyndicateSummary(state, catalog),
    [state, catalog]
  );

  const activeRivalsStories =
    (state.rivals ?? []).filter((r) => r.status === 'active').length +
    (state.activeStoryArcs ?? []).length;
  const relicCount = state.archaeology?.ownedRelics?.length ?? 0;
  const fleetSpyCount = (state.fleetCommand ? 1 : 0) + (state.espionage?.active ? 1 : 0);
  const strategicGates = useMemo(
    () => evaluateAllStrategicGates(state, catalog, showAllUnlocked),
    [state, catalog, showAllUnlocked]
  );

  const pathTiles: Array<TabActionTile<PathTileId>> = isEarlyYounglingView
    ? [
        {
          id: 'duty',
          label: 'Temple Duty',
          icon: Briefcase,
          badge: promoEligible ? 'Promo' : 'T1',
          alert: promoEligible,
        },
        {
          id: 'planet',
          label: 'Youth',
          icon: Sparkles,
          badge: `Age ${state.age}`,
        },
      ]
    : isYouthView
      ? [
          ...(isJediYouth || currentJob
            ? [
                {
                  id: 'duty' as const,
                  label: isJediYouth ? 'Temple Duty' : 'My Role',
                  icon: Briefcase,
                  badge: promoEligible
                    ? 'Promo'
                    : currentJob
                      ? `T${currentJob.rankTier}`
                      : undefined,
                  alert: promoEligible,
                },
              ]
            : []),
          {
            id: 'planet',
            label: 'Youth',
            icon: Sparkles,
            badge: `Age ${state.age}`,
          },
          {
            id: 'jobs',
            label: 'Careers',
            icon: Landmark,
            badge: eraJobCount,
          },
          {
            id: 'force_stories',
            label: 'Force',
            icon: Activity,
            badge: activeRivalsStories > 0 ? activeRivalsStories : undefined,
          },
        ]
    : [
        {
          id: 'duty',
          label: 'My Role',
          icon: Briefcase,
          badge: state.electionState?.activeCampaign
            ? state.currentYear >= state.electionState.activeCampaign.electionYear
              ? 'Vote'
              : 'Campaign'
            : state.electionState?.heldOffice?.termYearsLeft === 1
              ? 'Re-Run'
              : promoEligible
                ? 'Promo'
                : currentJob
                  ? `T${currentJob.rankTier}`
                  : state.electionState?.heldOffice
                    ? `T${state.electionState.heldOffice.tierRoman}`
                    : undefined,
          alert:
            promoEligible ||
            Boolean(
              state.electionState?.heldOffice?.termYearsLeft === 1 &&
                !state.electionState?.activeCampaign
            ) ||
            Boolean(
              state.electionState?.activeCampaign &&
                state.currentYear >= state.electionState.activeCampaign.electionYear
            ),
        },
        {
          id: 'jobs',
          label: 'Jobs',
          icon: Landmark,
          badge: eraJobCount,
        },
        {
          id: 'planet',
          label: 'Missions',
          icon: Activity,
          badge: state.sandboxRules?.unlimitedActions ? '∞' : `${state.actionsRemaining}/${state.maxActionsPerYear}`,
        },
        {
          id: 'racing_guild',
          label: 'Guild',
          icon: Gauge,
          badge: state.bountyGuild?.activeContract ? '1' : undefined,
          alert: Boolean(state.bountyGuild?.activeContract),
        },
        {
          id: 'force_stories',
          label: 'Mentors',
          icon: Sparkles,
          badge: activeRivalsStories > 0 ? activeRivalsStories : undefined,
        },
        {
          id: 'unknown_regions',
          label: 'Explore',
          icon: Compass,
          badge: relicCount > 0 ? relicCount : undefined,
        },
        {
          id: 'syndicate',
          label: 'Syndicate',
          icon: Route,
          badge: strategicGates.syndicate.unlocked
            ? underworldSummary.routesControlledCount > 0
              ? underworldSummary.routesControlledCount
              : undefined
            : 'T3+',
          locked: !strategicGates.syndicate.unlocked,
        },
        {
          id: 'fleet_covert',
          label: 'Fleet',
          icon: Rocket,
          badge: strategicGates.fleet_covert.unlocked
            ? fleetSpyCount > 0
              ? fleetSpyCount
              : undefined
            : 'T3+',
          alert:
            strategicGates.fleet_covert.unlocked &&
            Boolean(state.espionage?.active && state.espionage.coverIntegrity <= 30),
          locked: !strategicGates.fleet_covert.unlocked,
        },
        {
          id: 'sovereignty',
          label: 'Command',
          icon: ShieldCheck,
          badge: strategicGates.sovereignty.unlocked
            ? playerTier >= 6
              ? `T${playerTier}`
              : undefined
            : 'T4+',
          locked: !strategicGates.sovereignty.unlocked,
        },
        {
          id: 'supremacy',
          label: 'Rule',
          icon: Crown,
          badge: strategicGates.supremacy.unlocked
            ? playerTier >= 16
              ? `T${playerTier}`
              : 'Echelon'
            : 'T7+',
          locked: !strategicGates.supremacy.unlocked,
        },
      ];

  const handleSelectTile = (tile: PathTileId) => {
    setActiveTile(tile);
    if (CAREER_TILE_SET.has(tile)) {
      props.onCareerSubTabChange?.(tile as CareerSubTabId);
    } else if (OPS_TILE_SET.has(tile)) {
      props.onActivitiesSubTabChange?.(tile as ActivitiesSubTabId);
    }
  };

  const lockedPathCount = pathTiles.filter((t) => t.locked).length;
  const visiblePathTiles =
    showAllUnlocked || revealLockedPath
      ? pathTiles
      : pathTiles.filter((t) => !t.locked || t.id === activeTile);

  const validTile: PathTileId = visiblePathTiles.some((t) => t.id === activeTile)
    ? activeTile
    : visiblePathTiles[0].id;
  const isCareerTile = CAREER_TILE_SET.has(validTile);
  const pathGridCols = isEarlyYounglingView
    ? 2
    : isYouthView
      ? Math.min(4, visiblePathTiles.length)
      : visiblePathTiles.length <= 6
        ? 3
        : 5;

  return (
    <div className="datapad-stack" data-testid="path-hub-panel">
      {/* Ages 0–5: Direct Youth Hub without locked adult operations clutter (unless inducted as a Jedi Youngling) */}
      {state.age <= 5 && !showAllUnlocked && !isJediYouth ? (
        <>
          <div className="rounded-lg border border-white/[0.1] bg-[#11151B] px-3.5 py-2.5 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="font-mono-tabular text-[10px] text-[#D98A2B]">
                EARLY CHILDHOOD · AGE {state.age}
              </div>
              <div className="text-xs text-[#96A3B3]">
                Careers unlock at Age 16. Build early stats with keepsakes, drills, and capers.
              </div>
            </div>
            <Sparkles className="w-4 h-4 text-[#D98A2B] shrink-0" aria-hidden="true" />
          </div>
          <YouthHubCard
            state={state}
            onCommitExpansionState={props.onCommitExpansionState}
            onFastForwardYears={props.onFastForwardYears}
            open={openYouth}
            onToggle={toggleYouth}
          />
        </>
      ) : (
        <>
          {/* Single Unified Compact Action Grid with Progressive Reveal */}
          <TabActionGrid
            ariaLabel="Path sections"
            testIdPrefix="path-subtab"
            items={visiblePathTiles}
            activeId={validTile}
            onChange={handleSelectTile}
            columns={pathGridCols as 2 | 3 | 4 | 5}
            summary={
              <>
                <span className="text-[#ECEFF4] font-semibold">
                  {currentJob
                    ? currentJob.title
                    : state.retirement
                      ? 'Retired'
                      : isYouthView
                        ? 'Youth Path'
                        : 'Unassigned'}
                </span>
                {currentJob ? ` · Tier ${currentJob.rankTier}` : ''} ·{' '}
                <span className="text-[#D98A2B] font-semibold">
                  {state.sandboxRules?.unlimitedActions?'Unlimited actions':`${state.actionsRemaining}/${state.maxActionsPerYear} actions`}
                </span>
              </>
            }
            rightSlot={
              <div className="flex items-center gap-1.5">
                {!showAllUnlocked && lockedPathCount > 0 && (
                  <button
                    type="button"
                    data-testid="path-reveal-locked-btn"
                    aria-pressed={revealLockedPath}
                    onClick={toggleRevealLockedPath}
                    className={`min-h-[34px] px-2.5 rounded-md border font-mono-tabular text-[10px] font-bold transition-colors ${
                      revealLockedPath
                        ? 'border-[#D98A2B]/60 bg-[#D98A2B]/15 text-[#F4D18C]'
                        : 'border-white/[0.12] bg-[#11151B] text-[#96A3B3] hover:text-white'
                    }`}
                  >
                    {revealLockedPath ? 'Hide Locked' : `+${lockedPathCount} Locked`}
                  </button>
                )}
                {props.onToggleShowAllUnlocked && (
                  <button
                    type="button"
                    data-testid="path-sandbox-toggle-btn"
                    aria-pressed={showAllUnlocked}
                    onClick={props.onToggleShowAllUnlocked}
                    className={`min-h-[34px] px-2.5 rounded-md border font-mono-tabular text-[10px] font-bold transition-colors ${
                      !showAllUnlocked && lockedPathCount > 0 && !revealLockedPath
                        ? 'hidden sm:inline-flex sm:items-center'
                        : 'inline-flex items-center'
                    } ${
                      showAllUnlocked
                        ? 'border-[#6BA8D9] bg-[#6BA8D9]/15 text-[#BAE6FD]'
                        : 'border-white/[0.12] bg-[#11151B] text-[#96A3B3] hover:text-white'
                    }`}
                  >
                    {showAllUnlocked ? 'Sandbox: ON' : 'Ranked Gates'}
                  </button>
                )}
              </div>
            }
          />

          <Suspense
            fallback={
              <div className="rounded-lg border border-white/[0.1] bg-[#11151B] p-6 font-mono-tabular text-xs text-[#96A3B3]">
                Loading path module...
              </div>
            }
          >
            {validTile in strategicGates &&
            !strategicGates[validTile as StrategicSystemId].unlocked ? (
              <ProgressiveGateCard
                gate={strategicGates[validTile as StrategicSystemId]}
                onEnableSandbox={props.onToggleShowAllUnlocked}
                onJumpToJobs={() => handleSelectTile('jobs')}
              />
            ) : isCareerTile ? (
              <CareerPanel
                state={state}
                catalog={catalog}
                hideHeaderNav
                requestedSubTab={props.careerSubTabRequest}
                activeSubTab={validTile as CareerSubTabId}
                onSubTabChange={(sub) => {
                  setActiveTile(sub);
                  props.onCareerSubTabChange?.(sub);
                }}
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
                onDeclareCandidacy={props.onDeclareCandidacy}
                onCampaignAction={props.onCampaignAction}
                onWithdrawCampaign={props.onWithdrawCampaign}
                onCallElectionVote={props.onCallElectionVote}
                rallyCelebration={props.rallyCelebration}
              />
            ) : (
              <ActivitiesPanel
                state={state}
                catalog={catalog}
                hideHeaderNav
                requestedSubTab={props.activitiesSubTabRequest}
                activeSubTab={validTile as ActivitiesSubTabId}
                onSubTabChange={(sub) => {
                  setActiveTile(sub);
                  props.onActivitiesSubTabChange?.(sub);
                }}
                onPerformGalacticActivity={props.onPerformGalacticActivity}
                onOpenTravel={props.onOpenTravel}
                onSelectAction={props.onSelectAction}
                onCommitState={props.onCommitExpansionState}
                onFastForwardYears={props.onFastForwardYears}
              />
            )}
          </Suspense>
        </>
      )}
    </div>
  );
});

PathHubPanel.displayName = 'PathHubPanel';
