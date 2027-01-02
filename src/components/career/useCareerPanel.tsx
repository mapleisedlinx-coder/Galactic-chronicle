import {useGameState} from '../../context/GameStateContext';
import { isOutOfActions } from '../../engine/actionPoints';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Briefcase, Building2, Crown, Landmark, Rocket, Route } from 'lucide-react';
import type { SubTabItem } from '../SubTabBar';
import type { SovereignLensId } from '../SovereignCommandRoom';
import { useCollapsiblePreference } from '../../hooks/useCollapsiblePreference';
import type {
  CareerPathMilestone,
  CareerPathMilestoneTier,
  CharacterState,
  ElectionCampaignActionId,
  ElectionTierId,
  GalacticDirectiveExecutionOptions,
  GalacticDirectiveId,
  GameCatalog,
  JobMinigameDef,
  MilitaryDeploymentOption,
  MythicSovereignActionId,
  PoliticalActionId,
  RallyCelebrationPayload,
} from '../../engine/types';
import {
  checkPromotionEligibility,
  checkRetirementEligibility,
  classifyMilitaryCareer,
  ensureCommandHierarchyState,
  ensureGalacticTimelineState,
  evaluateStatCheck,
  executeMythicSovereignAction,
  getApexJobLadderForCharacter,
  getAvailableDivergenceScenarios,
  getAvailableJobOperations,
  getBusinessOwnerPortfolioSummary,
  getCareerPathSummary,
  getCareerStandingLabel,
  getCharacterCareerTier,
  getDoctrineCabinetSummary,
  getEffectiveCommandTier,
  getElectionOverview,
  getEraHorizonForecast,
  getFactionById,
  getGalacticDirectivesForCharacter,
  getJobById,
  getJobsForEra,
  getLegislativeBills,
  getMinigamesForJob,
  getPoliticalMenuSummary,
  getSovereigntyStatecraftOptions,
  getSovereigntySummaryForCharacter,
  getTierAuthorityProfile,
  getUnderworldSyndicateSummary,
  getUpcomingCareerMilestonesForEra,
  getYearlySovereignAgenda,
  resolvePromotionTrack,
} from '../../engine/engine';
import type { ExpansionCommitFn } from '../ExpansionPanels';
import type { GameActionId } from '../ActionLauncherGrid';
import type { PathOpsDeskId } from '../../engine/subTabNavigation';

export type CareerSubTabId =
  | 'duty'
  | 'company'
  | 'ops'
  | 'sovereignty'
  | 'supremacy'
  | 'syndicate'
  | 'fleet_covert'
  | 'jobs';

function isOpsDesk(tab: CareerSubTabId | undefined): tab is PathOpsDeskId {
  return tab === 'syndicate' || tab === 'fleet_covert' || tab === 'sovereignty' || tab === 'supremacy';
}

export interface CareerPanelProps {
  state: CharacterState;
  catalog: GameCatalog;
  simpleMode?: boolean;
  hideHeaderNav?: boolean;
  requestedSubTab?: { tab: CareerSubTabId; nonce: number } | null;
  activeSubTab?: CareerSubTabId;
  unlockedOps?: PathOpsDeskId[];
  initialOpsDesk?: PathOpsDeskId;
  onSubTabChange?: (tab: CareerSubTabId) => void;
  jobsLoading?: boolean;
  onApplyJob: (jobId: string, dilemmaChoiceId?: string) => void;
  onPromote: (targetJobId?: string, dilemmaChoiceId?: string) => void;
  onResign: () => void;
  onRetire: () => void;
  onEndRetirement: () => void;
  onLaunchJobMinigame: (mg: JobMinigameDef) => void;
  onExecuteJobOperation: (operationId: string) => void;
  onPoliticalAction: (actionId: PoliticalActionId, billId?: string) => void;
  onExecuteDirective: (
    directiveId: GalacticDirectiveId,
    options?: GalacticDirectiveExecutionOptions
  ) => void;
  onTravelPlanet?: (planetId: string) => void;
  onOpenVenues?: () => void;
  onSelectAction?: (actionId: GameActionId) => void;
  onCommitExpansionState?: ExpansionCommitFn;
  onLaunchMilitaryDeployment?: (deployment: MilitaryDeploymentOption) => void;
  onDeclareCandidacy?: (tierId: ElectionTierId, plankIds: string[]) => void;
  onCampaignAction?: (actionId: ElectionCampaignActionId) => void;
  onWithdrawCampaign?: () => void;
  onCallElectionVote?: () => void;
  rallyCelebration?: RallyCelebrationPayload | null;
}

export const RISK_LABEL: Record<string, { text: string; colorClass: string }> = {
  low: { text: 'Low Risk', colorClass: 'text-[#4EBA87]' },
  moderate: { text: 'Moderate Risk', colorClass: 'text-[#E0A43E]' },
  high: { text: 'High Risk', colorClass: 'text-[#E07A3E]' },
  extreme: { text: 'Extreme Risk', colorClass: 'text-[#D65A5A]' },
};

export function useCareerPanel({
  state,
  catalog,
  hideHeaderNav = false,
  requestedSubTab,
  activeSubTab: controlledSubTab,
  unlockedOps,
  initialOpsDesk,
  onSubTabChange,
  jobsLoading = false,
  onApplyJob,
  onPromote,
  onResign,
  onRetire,
  onEndRetirement,
  onLaunchJobMinigame,
  onExecuteJobOperation,
  onPoliticalAction,
  onExecuteDirective,
  onTravelPlanet,
  onOpenVenues,
  onSelectAction,
  onCommitExpansionState,
  onLaunchMilitaryDeployment,
  onDeclareCandidacy,
  onCampaignAction,
  onWithdrawCampaign,
  onCallElectionVote,
  rallyCelebration = null,
}: CareerPanelProps) {
  const {latestStateRef}=useGameState();
  const [localSubTab, setLocalSubTab] = useState<CareerSubTabId>(() =>
    controlledSubTab ?? requestedSubTab?.tab ?? 'duty'
  );
  const firstOpsDesk = initialOpsDesk ??
    (controlledSubTab === undefined && isOpsDesk(requestedSubTab?.tab) ? requestedSubTab.tab : undefined);
  const [sovereignLens, setSovereignLens] = useState<SovereignLensId>(() =>
    firstOpsDesk === 'sovereignty' ? 'staff' : 'reign'
  );
  const availableOps = useMemo<PathOpsDeskId[]>(
    () => unlockedOps ?? ['syndicate', 'fleet_covert', 'sovereignty', 'supremacy'],
    [unlockedOps]
  );
  // Collapse separate 'sovereignty' + 'supremacy' desks into ONE unified Sovereign Command Room desk.
  const visibleOpsDesks = useMemo<PathOpsDeskId[]>(() => {
    const out: PathOpsDeskId[] = [];
    let hasSovereignRoom = false;
    for (const id of availableOps) {
      if (id === 'sovereignty' || id === 'supremacy') {
        if (!hasSovereignRoom) {
          hasSovereignRoom = true;
          out.push(availableOps.includes('supremacy') ? 'supremacy' : id);
        }
      } else {
        out.push(id);
      }
    }
    return out;
  }, [availableOps]);

  const normalizeOpsDesk = (desk: PathOpsDeskId | undefined): PathOpsDeskId => {
    if (desk === 'sovereignty' || desk === 'supremacy') {
      if (visibleOpsDesks.includes('supremacy')) return 'supremacy';
      if (visibleOpsDesks.includes('sovereignty')) return 'sovereignty';
    }
    if (desk && visibleOpsDesks.includes(desk)) return desk;
    // An empty set cannot open Operations in PathHubPanel; keep a stable internal default.
    return visibleOpsDesks[0] ?? 'syndicate';
  };

  const [opsDeskPreference, setOpsDeskPreference] = useState<PathOpsDeskId | undefined>(firstOpsDesk);
  const selectedOpsDesk = normalizeOpsDesk(opsDeskPreference);
  const lastEntryDesk = useRef(initialOpsDesk);
  useEffect(() => {
    // The parent preference is an entry hint, not an instruction to replay on every
    // game state update. Staff orders recalculate unlockedOps and used to reset the lens.
    if (lastEntryDesk.current === initialOpsDesk) return;
    lastEntryDesk.current = initialOpsDesk;
    if (initialOpsDesk && availableOps.includes(initialOpsDesk)) {
      setOpsDeskPreference(initialOpsDesk);
    }
  }, [initialOpsDesk, availableOps]);

  const rawSubTab = controlledSubTab ?? localSubTab;
  const activeSubTab: Exclude<CareerSubTabId, 'ops'> =
    rawSubTab === 'ops' ? selectedOpsDesk : rawSubTab;

  const setSelectedOpsDesk = (desk: PathOpsDeskId) => {
    if (!availableOps.includes(desk) || normalizeOpsDesk(desk) === selectedOpsDesk) return;
    setOpsDeskPreference(desk);
    // Save the concrete desk so leaving and returning to Career restores it.
    onSubTabChange?.(desk);
  };

  const setActiveSubTab = (tab: CareerSubTabId) => {
    if (isOpsDesk(tab)) {
      if (!availableOps.includes(tab)) return;
      if (tab === 'sovereignty') setSovereignLens('staff');
      if (tab === 'supremacy') setSovereignLens('reign');
      setOpsDeskPreference(tab);
      if (controlledSubTab === 'ops') {
        onSubTabChange?.(tab);
        return;
      }
    }
    setLocalSubTab(tab);
    onSubTabChange?.(tab);
  };

  // PathHubPanel handles the initial route on mount. Only a new navigation
  // request should change the currently selected lens/desk, not stale requests
  // retained by the app or changes in available operations.
  const lastRequestNonce = useRef(requestedSubTab?.nonce);
  useEffect(() => {
    if (!requestedSubTab || requestedSubTab.nonce === lastRequestNonce.current) return;
    lastRequestNonce.current = requestedSubTab.nonce;
    const tab = requestedSubTab.tab;
    if (isOpsDesk(tab)) {
      if (!availableOps.includes(tab)) return;
      if (tab === 'sovereignty') setSovereignLens('staff');
      if (tab === 'supremacy') setSovereignLens('reign');
      setOpsDeskPreference(tab);
    }
    if (controlledSubTab === undefined) setLocalSubTab(tab);
  }, [requestedSubTab, availableOps, controlledSubTab]);
  const [selectedScenarioId, setSelectedScenarioId] = useState<string>('');
  const [legislationDocketOpen, setLegislationDocketOpen] = useState<boolean>(false);
  const [selectedBillId, setSelectedBillId] = useState<string>('');

  useEffect(() => {
    setLegislationDocketOpen(false);
    setSelectedBillId('');
  }, [state.id, state.eraId]);
  const [openCareerPath, toggleCareerPath] = useCollapsiblePreference('path_career_path', false);
  const [selectedMilestoneTier, setSelectedMilestoneTier] =
    useState<CareerPathMilestoneTier | null>(null);
  const [openAssignment, toggleAssignment, setOpenAssignment] = useCollapsiblePreference('path_career_assignment', true);
  const [openElections, toggleElections] = useCollapsiblePreference('path_career_elections', false);
  const [openMilestones, toggleMilestones] = useCollapsiblePreference('path_career_milestones', false);
  const [openRegistry, toggleRegistry] = useCollapsiblePreference('path_career_registry', true);
  const [openHistory, toggleHistory] = useCollapsiblePreference('path_career_history', false);

  const currentJob = getJobById(catalog, state.currentJobId);
  const militaryBranch = useMemo(() => classifyMilitaryCareer(currentJob), [currentJob]);
  const currentFaction = currentJob ? getFactionById(catalog, currentJob.faction) : undefined;
  const businessPortfolio = useMemo(
    () => getBusinessOwnerPortfolioSummary(state, catalog),
    [state, catalog]
  );
  const promoCheck = useMemo(() => checkPromotionEligibility(state, catalog), [state, catalog]);
  const playerTier = getCharacterCareerTier(state, catalog);
  const retirementCheck = checkRetirementEligibility(state, catalog);
  const electionOverview = useMemo(
    () => getElectionOverview(state, catalog),
    [state, catalog]
  );
  const tierAuthority = useMemo(
    () => getTierAuthorityProfile(state, catalog),
    [state, catalog]
  );
  const sovereigntySummary = useMemo(
    () => getSovereigntySummaryForCharacter(state, catalog),
    [state, catalog]
  );
  const doctrineCabinet = useMemo(
    () => getDoctrineCabinetSummary(state, catalog),
    [state, catalog]
  );
  const readyStatecraftCount = useMemo(
    () =>
      getSovereigntyStatecraftOptions(state, catalog).filter(
        (opt) => opt.unlocked&&!opt.lockReason
      ).length,
    [state, catalog]
  );
  const legislativeBills = useMemo(() => getLegislativeBills(catalog), [catalog]);
  const careerPath = useMemo(
    () => getCareerPathSummary(state, catalog),
    [state, catalog]
  );
  const apexJobLadder = useMemo(
    () => getApexJobLadderForCharacter(state, catalog),
    [state, catalog]
  );
  const underworldSummary = useMemo(
    () => getUnderworldSyndicateSummary(state, catalog),
    [state, catalog]
  );
  const activeMilestoneTier: CareerPathMilestoneTier =
    selectedMilestoneTier ?? careerPath.nextMilestoneTier ?? 20;
  const activeCareerMilestone: CareerPathMilestone =
    careerPath.milestones.find((m) => m.tier === activeMilestoneTier) ??
    careerPath.milestones[careerPath.milestones.length - 1];
  const galacticDirectives = useMemo(
    () => getGalacticDirectivesForCharacter(state, catalog),
    [state, catalog]
  );
  const divergenceScenarios = useMemo(
    () => getAvailableDivergenceScenarios(state, catalog),
    [state, catalog]
  );
  const eraForecast = useMemo(
    () => getEraHorizonForecast(state, catalog),
    [state, catalog]
  );

  const handleMythicAction = (actionId: MythicSovereignActionId,signature?:string) => {
    if (!onCommitExpansionState) return;
    const latest=latestStateRef.current;if(!latest||!signature)return;
    const res = executeMythicSovereignAction(latest,actionId,catalog,undefined,signature);
    onCommitExpansionState(res.state, res.message, res.success ? 'victory' : 'alert');
  };

  const commandHierarchy = useMemo(
    () => ensureCommandHierarchyState(state),
    [state]
  );
  const commandProfile = useMemo(
    () => getEffectiveCommandTier(state, catalog),
    [state, catalog]
  );
  const maxSubordinates = commandProfile.maxSubordinates;

  const activeScenarioId =
    selectedScenarioId && divergenceScenarios.some((s) => s.id === selectedScenarioId)
      ? selectedScenarioId
      : divergenceScenarios[0]?.id ?? '';
  const activeScenario =
    divergenceScenarios.find((s) => s.id === activeScenarioId) ?? divergenceScenarios[0];

  const galacticState = useMemo(
    () => ensureGalacticTimelineState(state, catalog),
    [state, catalog]
  );
  const handleCareerPathShortcut = (milestone: CareerPathMilestone) => {
    if (milestone.shortcutDisabledReason) return;
    switch (milestone.shortcutType) {
      case 'open_jobs':
        setActiveSubTab('jobs');
        break;
      case 'open_leadership':
      case 'open_sovereignty':
        setActiveSubTab('sovereignty');
        break;
      case 'open_supremacy':
        setActiveSubTab('supremacy');
        break;
      case 'promote_next':
        onPromote(milestone.shortcutTargetJobId);
        break;
      case 'preserve_faction':
        onExecuteDirective('preserve_faction_regime');
        break;
      case 'claim_throne':
        onExecuteDirective('diverge_timeline', { scenarioId: activeScenarioId });
        break;
      default:
        break;
    }
  };
  const politicalSummary = useMemo(
    () => getPoliticalMenuSummary(state, catalog),
    [state, catalog]
  );
  const legislationCheck = useMemo(
    () =>
      evaluateStatCheck(
        state,
        { stat: 'intellect', threshold: politicalSummary.legislationThreshold },
        catalog
      ),
    [state, catalog, politicalSummary.legislationThreshold]
  );
  const jobMinigames = useMemo(
    () => (currentJob ? getMinigamesForJob(currentJob, catalog) : []),
    [currentJob, catalog]
  );
  const jobOperations = useMemo(
    () => (currentJob ? getAvailableJobOperations(state, catalog) : []),
    [currentJob, state, catalog]
  );
  const standingBadge = useMemo(
    () =>
      getCareerStandingLabel(
        state.promotionMerit ?? 0,
        state.yearsInCurrentJob,
        currentJob ? resolvePromotionTrack(currentJob) : undefined
      ),
    [state.promotionMerit, state.yearsInCurrentJob, currentJob]
  );

  const activeEraJobCount = useMemo(
    () => getJobsForEra(catalog, state.eraId).length,
    [catalog, state.eraId]
  );

  const upcomingMilestones = useMemo(
    () => getUpcomingCareerMilestonesForEra(state, catalog),
    [state, catalog]
  );

  const dutyDisabled =
    !state.alive ||
    Boolean(state.prison) ||
    isOutOfActions(state) ||
    Boolean(state.pendingEventId) ||
    Boolean(state.pendingTransitionId) ||
    Boolean(state.pendingCareerMilestoneId) ||
    Boolean(state.pendingTurningPoint);

  const unlockedDirectivesCount = galacticDirectives.filter((d) => d.unlocked).length;
  const currentMerit = state.promotionMerit ?? 0;

  const sovereignAgendaSnap = useMemo(
    () => getYearlySovereignAgenda(state, catalog),
    [state, catalog]
  );
  const sovereignAgendaPending = Boolean(
    sovereignAgendaSnap.unlocked && !sovereignAgendaSnap.resolvedThisYear
  );

  const careerSubTabs: SubTabItem<
    'duty' | 'company' | 'sovereignty' | 'supremacy' | 'syndicate' | 'fleet_covert' | 'jobs'
  >[] = [
    {
      id: 'duty',
      label: 'Current Job',
      icon: Briefcase,
      badge: currentJob ? `Tier ${currentJob.rankTier}` : undefined,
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
      id: 'supremacy',
      label: 'Sovereign Room',
      icon: Crown,
      badge: sovereignAgendaPending
        ? 'Agenda'
        : sovereigntySummary.rankTier >= 16
          ? `T${sovereigntySummary.rankTier}/20`
          : sovereigntySummary.sovereigntyLevel > 0
            ? `Ech ${sovereigntySummary.sovereigntyRoman}`
            : 'Command',
      alert: sovereignAgendaPending || apexJobLadder.some((step) => step.eligibleToPromote),
    },
    {
      id: 'syndicate',
      label: 'Syndicate',
      icon: Route,
      badge:
        underworldSummary.routesControlledCount > 0
          ? `${underworldSummary.routesControlledCount}/${underworldSummary.routes.length}`
          : underworldSummary.currentRoleIsShadowVigo
            ? 'Shadow Vigo'
            : underworldSummary.currentRoleIsVigo
              ? 'Vigo'
              : 'Routes',
      alert: underworldSummary.vigoLadder.some((step) => step.status === 'next_eligible'),
    },
    {
      id: 'fleet_covert',
      label: 'Fleet & Spies',
      icon: Rocket,
      badge:
        (state.fleetCommand ? 1 : 0) + (state.espionage?.active ? 1 : 0) > 0
          ? (state.fleetCommand ? 1 : 0) + (state.espionage?.active ? 1 : 0)
          : undefined,
      alert: Boolean(state.espionage?.active && state.espionage.coverIntegrity <= 30),
    },
    {
      id: 'jobs',
      label: 'Job Board',
      icon: Landmark,
      badge: activeEraJobCount,
    },
  ];

  return {
    state,
    catalog,
    onApplyJob,
    onPromote,
    onResign,
    onRetire,
    onEndRetirement,
    onLaunchJobMinigame,
    onExecuteJobOperation,
    onPoliticalAction,
    onExecuteDirective,
    onTravelPlanet,
    onOpenVenues,
    onSelectAction,
    onCommitExpansionState,
    onLaunchMilitaryDeployment,
    onDeclareCandidacy,
    onCampaignAction,
    onWithdrawCampaign,
    onCallElectionVote,
    hideHeaderNav,
    jobsLoading,
    rallyCelebration,
    availableOps,
    visibleOpsDesks,
    selectedOpsDesk,
    setSelectedOpsDesk,
    sovereignLens,
    setSovereignLens,
    sovereignAgendaPending,
    rawSubTab,
    activeSubTab,
    setActiveSubTab,
    selectedScenarioId,
    setSelectedScenarioId,
    legislationDocketOpen,
    setLegislationDocketOpen,
    selectedBillId,
    setSelectedBillId,
    openCareerPath,
    toggleCareerPath,
    setSelectedMilestoneTier,
    openAssignment,
    toggleAssignment,
    setOpenAssignment,
    openElections,
    toggleElections,
    openMilestones,
    toggleMilestones,
    openRegistry,
    toggleRegistry,
    openHistory,
    toggleHistory,
    currentJob,
    militaryBranch,
    currentFaction,
    businessPortfolio,
    promoCheck,
    playerTier,
    retirementCheck,
    electionOverview,
    tierAuthority,
    sovereigntySummary,
    doctrineCabinet,
    readyStatecraftCount,
    legislativeBills,
    careerPath,
    apexJobLadder,
    activeCareerMilestone,
    galacticDirectives,
    divergenceScenarios,
    eraForecast,
    handleMythicAction,
    commandHierarchy,
    maxSubordinates,
    activeScenarioId,
    activeScenario,
    galacticState,
    handleCareerPathShortcut,
    politicalSummary,
    legislationCheck,
    jobMinigames,
    jobOperations,
    standingBadge,
    upcomingMilestones,
    dutyDisabled,
    unlockedDirectivesCount,
    currentMerit,
    careerSubTabs,
  };
}
