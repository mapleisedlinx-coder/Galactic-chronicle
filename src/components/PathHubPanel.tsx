import { CareerMenu } from './CommandAndKin';
import React, { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  Briefcase,
  Building2,
  Crown,
  Landmark,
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
  getJobById,
  getJobsForEra,
  getYearlySovereignAgenda,
} from '../engine/engine';
import { isActiveJediYouthApprentice } from '../engine/jediYounglingRecruitment';
import {
  getUnlockedPathOperations,
  getVisiblePathSubTabs,
  isPathOperationsUnlocked,
  resolvePathSubTab,
  type PathOpsDeskId,
  type PathSubTab,
} from '../engine/subTabNavigation';
import type { CareerSubTabId } from './CareerPanel';
import type { ActivitiesSubTabId } from './ActivitiesPanel';
import type { ExpansionCommitFn } from './ExpansionPanels';
import type { GameActionId } from './ActionLauncherGrid';
import { useCollapsiblePreference } from '../hooks/useCollapsiblePreference';
import { TabActionGrid, type TabActionTile } from './TabActionGrid';
import { YouthHubCard } from './YouthHubCard';
import { UnifiedCommandDesk } from './UnifiedCommandDesk';
import { buildCareerCommandDesk } from '../engine/commandDesk';
import { checkForceDuelAccess } from '../engine/ageAndRoleGates';

const CareerPanel = lazy(() =>
  import('./CareerPanel').then((m) => ({ default: m.CareerPanel }))
);
const ActivitiesPanel = lazy(() =>
  import('./ActivitiesPanel').then((m) => ({ default: m.ActivitiesPanel }))
);

export type PathHubMode = 'career' | 'ops';

const OPS_DESK_IDS: ReadonlySet<string> = new Set([
  'syndicate',
  'fleet_covert',
  'sovereignty',
  'supremacy',
]);

function extractOpsDesk(subTab: string | undefined): PathOpsDeskId | undefined {
  if (subTab && OPS_DESK_IDS.has(subTab)) {
    return subTab as PathOpsDeskId;
  }
  return undefined;
}

interface PathHubPanelProps {
  state: CharacterState;
  catalog: GameCatalog;
  simpleMode?: boolean;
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
  onPromote: (targetJobId?: string, dilemmaChoiceId?: string) => void;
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
  const {
    state,
    catalog,
    simpleMode = false,
    showAllUnlocked,
    requestedMode,
    careerSubTabRequest,
    activitiesSubTabRequest,
  } = props;

  const isJediYouth = isActiveJediYouthApprentice(state, catalog);
  const isEarlyYounglingView = state.age <= 5 && !showAllUnlocked && isJediYouth;
  const isYouthView = state.age <= 15 && !showAllUnlocked;
  const hasActiveElectionOrOffice = Boolean(
    state.electionState?.activeCampaign || state.electionState?.heldOffice
  );

  const unlockedOps = useMemo(
    () => getUnlockedPathOperations(state, catalog, showAllUnlocked),
    [state, catalog, showAllUnlocked]
  );
  const opsUnlocked = useMemo(
    () => isPathOperationsUnlocked(state, catalog, showAllUnlocked),
    [state, catalog, showAllUnlocked]
  );
  const visiblePathIds = useMemo(
    () => getVisiblePathSubTabs(state, catalog, showAllUnlocked, isJediYouth),
    [state, catalog, showAllUnlocked, isJediYouth]
  );

  const defaultTile: PathSubTab = (isJediYouth || (state.currentJobId && state.serviceObligation?.status==='active'))
    ? 'duty'
    : isYouthView
      ? 'missions'
      : state.currentJobId || hasActiveElectionOrOffice
        ? 'duty'
        : 'jobs';

  const [activeTile, setActiveTile] = useState<PathSubTab>(() => {
    if (props.activePathTile) {
      return resolvePathSubTab(props.activePathTile, opsUnlocked, defaultTile);
    }
    if (requestedMode) {
      return resolvePathSubTab(
        requestedMode.subTab ?? (requestedMode.mode === 'ops' ? 'missions' : 'duty'),
        opsUnlocked,
        defaultTile
      );
    }
    return defaultTile;
  });
  const [preferredOpsDesk, setPreferredOpsDesk] = useState<PathOpsDeskId | undefined>(() =>
    extractOpsDesk(props.activePathTile ?? requestedMode?.subTab)
  );
  const [openYouth, toggleYouth] = useCollapsiblePreference('path_youth_hub', true);

  const lastModeNonceRef = useRef<number>(requestedMode?.nonce ?? 0);
  const lastCareerNonceRef = useRef<number>(careerSubTabRequest?.nonce ?? 0);
  const lastOpsNonceRef = useRef<number>(activitiesSubTabRequest?.nonce ?? 0);

  useEffect(() => {
    if (requestedMode && requestedMode.nonce !== lastModeNonceRef.current) {
      lastModeNonceRef.current = requestedMode.nonce;
      const desk = extractOpsDesk(requestedMode.subTab);
      if (desk) setPreferredOpsDesk(desk);
      setActiveTile(
        resolvePathSubTab(
          requestedMode.subTab ?? (requestedMode.mode === 'ops' ? 'missions' : 'duty'),
          opsUnlocked,
          defaultTile
        )
      );
    }
  }, [requestedMode, opsUnlocked, defaultTile]);

  useEffect(() => {
    if (careerSubTabRequest && careerSubTabRequest.nonce !== lastCareerNonceRef.current) {
      lastCareerNonceRef.current = careerSubTabRequest.nonce;
      const desk = extractOpsDesk(careerSubTabRequest.tab);
      if (desk) setPreferredOpsDesk(desk);
      setActiveTile(resolvePathSubTab(careerSubTabRequest.tab, opsUnlocked, defaultTile));
    }
  }, [careerSubTabRequest, opsUnlocked, defaultTile]);

  useEffect(() => {
    if (activitiesSubTabRequest && activitiesSubTabRequest.nonce !== lastOpsNonceRef.current) {
      lastOpsNonceRef.current = activitiesSubTabRequest.nonce;
      setActiveTile('missions');
    }
  }, [activitiesSubTabRequest]);

  const currentJob = useMemo(
    () => getJobById(catalog, state.currentJobId),
    [catalog, state.currentJobId]
  );
  const promoEligible = useMemo(
    () => (state.currentJobId ? checkPromotionEligibility(state, catalog).eligible : false),
    [state, catalog]
  );
  const eraJobCount = useMemo(
    () => getJobsForEra(catalog, state.eraId).length,
    [catalog, state.eraId]
  );

  const allPathTiles: Array<TabActionTile<PathSubTab>> = [
    {
      id: 'duty',
      label: isJediYouth ? 'Temple' : 'My Role',
      icon: Briefcase,
      badge: state.electionState?.activeCampaign
        ? state.currentYear >= state.electionState.activeCampaign.electionYear
          ? 'Vote'
          : 'Run'
        : state.electionState?.heldOffice?.termYearsLeft === 1
          ? 'Term'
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
      id: 'company',
      label: 'Company HQ',
      icon: Building2,
      badge: state.businessEmpire
        ? state.businessEmpire.isPublic
          ? `$${state.businessEmpire.ticker}`
          : `T${state.businessEmpire.peakTier}`
        : undefined,
    },
    {
      id: 'jobs',
      label: 'Careers',
      icon: Landmark,
      badge: eraJobCount,
    },
    {
      id: 'missions',
      label: isEarlyYounglingView || isYouthView ? 'Youth' : 'Missions',
      icon: isEarlyYounglingView || isYouthView ? Sparkles : Activity,
      badge: state.bountyGuild?.activeContract
        ? '1'
        : isYouthView
          ? `Age ${state.age}`
          : undefined,
      alert: Boolean(state.bountyGuild?.activeContract),
    },
    {
      id: 'ops',
      label: 'Operations',
      icon: Crown,
      badge: (() => {
        const agendaSnap = getYearlySovereignAgenda(state, catalog);
        if (agendaSnap.unlocked && !agendaSnap.resolvedThisYear) return 'Agenda';
        const collapsedCount =
          unlockedOps.filter((d) => d !== 'sovereignty' && d !== 'supremacy').length +
          (unlockedOps.some((d) => d === 'sovereignty' || d === 'supremacy') ? 1 : 0);
        return collapsedCount > 1 ? collapsedCount : undefined;
      })(),
      alert:
        Boolean(state.espionage?.active && state.espionage.coverIntegrity <= 30) ||
        (() => {
          const agendaSnap = getYearlySovereignAgenda(state, catalog);
          return Boolean(agendaSnap.unlocked && !agendaSnap.resolvedThisYear);
        })(),
    },
  ];

  const visiblePathTiles = allPathTiles.filter((t) => visiblePathIds.includes(t.id));

  const validTile: PathSubTab = visiblePathTiles.some((t) => t.id === activeTile)
    ? activeTile
    : visiblePathTiles[0]?.id ?? 'missions';

  const handleSelectTile = (tile: PathSubTab) => {
    setActiveTile(tile);
    if (tile === 'missions') {
      props.onActivitiesSubTabChange?.('missions');
    } else {
      props.onCareerSubTabChange?.(tile === 'ops' && preferredOpsDesk && unlockedOps.includes(preferredOpsDesk) ? preferredOpsDesk : tile);
    }
  };

  const hasMilitary = Boolean(
    state.militaryCombat ||
      state.fleetCommand?.hullName ||
      (currentJob &&
        /trooper|pilot|admiral|general|commander|captain|lieutenant|officer|marine|soldier|fleet|navy|army/i.test(
          currentJob.title,
        )),
  );
  const canForceDuel = checkForceDuelAccess(state).allowed;
  const careerDesk = useMemo(
    () =>
      buildCareerCommandDesk(state, catalog, {
        promoEligible,
        hasActiveJob: Boolean(currentJob),
        hasMilitary,
        canForceDuel,
      }),
    [state, catalog, promoEligible, currentJob, hasMilitary, canForceDuel],
  );

  const handleCareerDeskAction = (actionId: string) => {
    if (actionId === 'career_promote') {
      handleSelectTile('duty');
      if (promoEligible) props.onPromote();
      return;
    }
    if (actionId === 'career_duty') {
      handleSelectTile('duty');
      return;
    }
    if (actionId === 'career_jobs') {
      handleSelectTile('jobs');
      return;
    }
    if (actionId === 'career_ops') {
      handleSelectTile(opsUnlocked ? 'ops' : 'missions');
      return;
    }
    if (actionId === 'career_duel') {
      props.onSelectAction('force_duel');
    }
  };

  return (
    <div className="datapad-stack" data-testid="path-hub-panel">
      {/* Ages 0–5: Direct Youth Hub without adult operations clutter (unless inducted as a Jedi Youngling) */}
      {state.age <= 5 && !showAllUnlocked && !isJediYouth ? (
        <>
          <div className="rounded-lg border border-white/[0.1] bg-[#11151B] px-3.5 py-2.5 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="font-mono-tabular text-[10px] text-[#D98A2B]">
                EARLY CHILDHOOD · AGE {state.age}
              </div>
              <div className="text-xs text-[#96A3B3]">
                {state.serviceObligation?.status==='pending'?'Your assigned training will begin at the appropriate age.':'Early years are caregiver-led. Optional play and learning are available; lawful work and preparation begin at age-appropriate gates.'}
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
          {state.age>=16 && !isJediYouth ? <CareerMenu showAllUnlocked={showAllUnlocked} s={state} c={catalog} job={currentJob}
            tile={validTile} select={handleSelectTile} ops={opsUnlocked} eligible={promoEligible} count={eraJobCount}/> :
          <TabActionGrid
            ariaLabel="Career sections"
            related={
              simpleMode
                ? undefined
                : state.age < 18
                  ? [['youth','Study focus'], ['school','Education']]
                  : validTile === 'duty'
                    ? [['service','Service'], ['role','Assignment'], ['school','Education']]
                    : validTile === 'jobs'
                      ? [['school','Education'], ['history','Past roles']]
                      : [['garage','Garage'], ['gear','Armory'], ['atlas','Atlas'], ['wars','Front lines']]
            }
            testIdPrefix="path-subtab"
            items={visiblePathTiles}
            activeId={validTile}
            onChange={handleSelectTile}
          />}

          {!simpleMode && <UnifiedCommandDesk model={careerDesk} onAction={handleCareerDeskAction} />}

          <Suspense
            fallback={
              <div className="rounded-lg border border-white/[0.1] bg-[#11151B] p-6 font-mono-tabular text-xs text-[#96A3B3]">
                Loading path module...
              </div>
            }
          >
            {validTile === 'missions' ? (
              <ActivitiesPanel
                state={state}
                catalog={catalog}
                hideHeaderNav
                requestedSubTab={props.activitiesSubTabRequest}
                activeSubTab="missions"
                onSubTabChange={(sub) => {
                  setActiveTile('missions');
                  props.onActivitiesSubTabChange?.(sub);
                }}
                onPerformGalacticActivity={props.onPerformGalacticActivity}
                onOpenTravel={props.onOpenTravel}
                onSelectAction={props.onSelectAction}
                onCommitState={props.onCommitExpansionState}
                onFastForwardYears={props.onFastForwardYears}
              />
            ) : (
              <CareerPanel
                state={state}
                catalog={catalog}
                simpleMode={simpleMode}
                hideHeaderNav
                requestedSubTab={props.careerSubTabRequest}
                activeSubTab={validTile}
                unlockedOps={unlockedOps}
                initialOpsDesk={preferredOpsDesk}
                onSubTabChange={(sub) => {
                  const resolved = resolvePathSubTab(sub, opsUnlocked, 'duty');
                  const desk = extractOpsDesk(sub);
                  if (desk) setPreferredOpsDesk(desk);
                  setActiveTile(resolved);
                  if (resolved !== 'missions') {
                    props.onCareerSubTabChange?.(desk ?? resolved);
                  }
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
            )}
          </Suspense>
        </>
      )}
    </div>
  );
});

PathHubPanel.displayName = 'PathHubPanel';
