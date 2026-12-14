import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  Award,
  Briefcase,
  CheckCircle2,
  ChevronRight,
  Circle,
  Coins,
  Crown,
  FileText,
  Gamepad2,
  Gavel,
  GitBranch,
  Globe2,
  History,
  Landmark,
  Lock,
  Megaphone,
  Rocket,
  Route,
  Scale,
  ShieldCheck,
  Sparkles,
  Store,
  Swords,
  Vote,
} from 'lucide-react';
import { CollapsibleSection } from './CollapsibleSection';
import { SubTabBar, type SubTabItem } from './SubTabBar';
import { useCollapsiblePreference } from '../hooks/useCollapsiblePreference';
import { MobileJobBoardView } from '../ui.js';
import {
  CareerLifeDeskCard,
  MilitaryAndRegimeOverhaulCard,
} from './LivingCareerOverhaulCards';
import { ElectionHubCard } from './ElectionHubCard';
import { PinnedCareerGoalCard } from './PinnedCareerGoalCard';
import {
  FactionCrestSvg,
  MedalRibbonSvg,
  RankInsigniaPlaqueSvg,
} from './FactionAndRankSvg';
import { ShipModuleAndGearSvg } from './StarshipBlueprintSvg';
import { ActivitySceneThumb } from './SceneBackdropBanner';
import { CINEMATIC_SCENES, resolveOperationSceneVisual } from '../engine/visualAtmosphere';
import { clearCareerGoal, pinCareerGoal } from '../engine/careerGoalPlanner';
import type {
  CareerPathMilestone,
  CareerPathMilestoneTier,
  CharacterState,
  ElectionCampaignActionId,
  ElectionTierId,
  GalacticDirectiveExecutionOptions,
  GalacticDirectiveId,
  GameCatalog,
  JobData,
  JobMinigameDef,
  PoliticalActionId,
  RallyCelebrationPayload,
} from '../engine/types';
import { isJediYounglingJob } from '../engine/jediYounglingRecruitment';
import {
  ADULT_AGE,
  DOCTRINE_PILLAR_LABELS,
  MIN_RETIREMENT_AGE,
  MIN_RETIREMENT_SERVICE_YEARS,
  checkPromotionEligibility,
  checkRetirementEligibility,
  computeActiveSenateLawEffects,
  computeVenueAnnualNetProfit,
  ensureGalacticTimelineState,
  evaluateStatCheck,
  formatGalacticYear,
  formatMarketMultiplierPct,
  getAllFactionApexLaddersForEra,
  getApexJobLadderForCharacter,
  getAvailableDecreeDoctrines,
  getAvailableDivergenceScenarios,
  getAvailableJobOperations,
  getBusinessOwnerPortfolioSummary,
  getUnderworldSyndicateSummary,
  getVenueMarketDemandMultiplier,
  getCareerPathSummary,
  getCareerStandingLabel,
  getCharacterCareerTier,
  getDoctrineCabinetSummary,
  getEffectiveEraData,
  getEffectiveJobSalaryWithTempEvent,
  getEffectivePlanetController,
  getElectionOverview,
  getEraHorizonForecast,
  getFactionById,
  getGalacticDirectivesForCharacter,
  getJobById,
  getJobsForEra,
  getLegislativeBills,
  getMinigamesForJob,
  getMythicSovereignActions,
  getPoliticalMenuSummary,
  getPromotionGapAnalysis,
  getRegimeStabilitySummary,
  getRequiredPlanetsForJob,
  getSovereigntyStatecraftOptions,
  getSovereigntySummaryForCharacter,
  getTierAuthorityProfile,
  getTravelCost,
  getUpcomingCareerMilestonesForEra,
  advanceAlternateEraCrisis,
  enactDynasticSuccessionLaw,
  executeMythicSovereignAction,
  executeRegimeStabilityAction,
  executeSovereigntyStatecraftAction,
  getDynasticSuccessionLaws,
  manageVenueBusiness,
  repealGalacticDecree,
  COMMAND_POLICY_CATALOG,
  CONFLICT_INSTIGATION_CATALOG,
  MIN_POLICY_AND_CONFLICT_TIER,
  MIN_SUBORDINATE_COMMAND_TIER,
  SUBORDINATE_TASK_META,
  assignSubordinateTask,
  ensureCommandHierarchyState,
  getEffectiveCommandTier,
  instigateGalacticConflict,
  issueSubordinateOrder,
  recruitSubordinate,
  toggleCommandPolicy,
  classifyMilitaryCareer,
} from '../engine/engine';
import type {
  CommandPolicyId,
  ConflictInstigationVectorId,
  CrisisApproach,
  DynasticSuccessionLawId,
  MilitaryDeploymentOption,
  MythicSovereignActionId,
  SovereigntyStatecraftActionId,
  SubordinateDelegationTask,
  SubordinateDirectOrderId,
} from '../engine/types';
import type { ExpansionCommitFn } from './ExpansionPanels';
import { CareerFleetAndEspionageSections } from './GalacticSystems2To7Panels';
import { MilitaryOperationsDesk } from './MilitaryOperationsDesk';
import { SovereigntyStatecraftDeck } from './SovereigntyStatecraftDeck';
import { UnderworldSyndicateTab } from './UnderworldSyndicateTab';
import { ActionLauncherGrid, type GameActionId } from './ActionLauncherGrid';

export type CareerSubTabId =
  | 'duty'
  | 'sovereignty'
  | 'supremacy'
  | 'syndicate'
  | 'fleet_covert'
  | 'jobs';

interface CareerPanelProps {
  state: CharacterState;
  catalog: GameCatalog;
  hideHeaderNav?: boolean;
  requestedSubTab?: { tab: CareerSubTabId; nonce: number } | null;
  activeSubTab?: CareerSubTabId;
  onSubTabChange?: (tab: CareerSubTabId) => void;
  jobsLoading?: boolean;
  onApplyJob: (jobId: string) => void;
  onPromote: (targetJobId?: string) => void;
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

const RISK_LABEL: Record<string, { text: string; colorClass: string }> = {
  low: { text: 'Low Risk', colorClass: 'text-[#4EBA87]' },
  moderate: { text: 'Moderate Risk', colorClass: 'text-[#E0A43E]' },
  high: { text: 'High Risk', colorClass: 'text-[#E07A3E]' },
  extreme: { text: 'Extreme Risk', colorClass: 'text-[#D65A5A]' },
};

export const CareerPanel: React.FC<CareerPanelProps> = React.memo(({
  state,
  catalog,
  hideHeaderNav = false,
  requestedSubTab,
  activeSubTab: controlledSubTab,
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
}) => {
  const [localSubTab, setLocalSubTab] = useState<CareerSubTabId>('duty');
  const activeSubTab = controlledSubTab ?? localSubTab;
  const setActiveSubTab = (tab: CareerSubTabId) => {
    setLocalSubTab(tab);
    onSubTabChange?.(tab);
  };
  useEffect(() => {
    if (requestedSubTab?.tab) {
      setLocalSubTab(requestedSubTab.tab);
    }
  }, [requestedSubTab]);
  const [apexExplorerKey, setApexExplorerKey] = useState<string>('mine');
  const legislativeBills = useMemo(() => getLegislativeBills(catalog), [catalog]);
  const [legislationDocketOpen, setLegislationDocketOpen] = useState<boolean>(false);
  const [selectedBillId, setSelectedBillId] = useState<string>(
    () => legislativeBills[0]?.id ?? 'trade_defense_charter'
  );

  useEffect(() => {
    setApexExplorerKey('mine');
    setLegislationDocketOpen(false);
  }, [state.id, state.eraId]);
  const [openSovereignty, toggleSovereignty] = useCollapsiblePreference('path_career_sovereignty', true);
  const [openSupremacy, toggleSupremacy] = useCollapsiblePreference('path_career_supremacy', true);
  const [openCareerPath, toggleCareerPath] = useCollapsiblePreference('path_career_path', false);
  const [selectedMilestoneTier, setSelectedMilestoneTier] =
    useState<CareerPathMilestoneTier | null>(null);
  const [sovereigntyFilter, setSovereigntyFilter] = useState<'all' | 'unlocked' | 'locked'>('all');
  const [openAssignment, toggleAssignment] = useCollapsiblePreference('path_career_assignment', true);
  const [openElections, toggleElections] = useCollapsiblePreference('path_career_elections', true);
  const [openMilestones, toggleMilestones] = useCollapsiblePreference('path_career_milestones', false);
  const [openRegistry, toggleRegistry] = useCollapsiblePreference('path_career_registry', true);
  const [openHistory, toggleHistory] = useCollapsiblePreference('path_career_history', false);
  const [selectedAnnexPlanetId, setSelectedAnnexPlanetId] = useState<string>('');
  const [selectedDoctrineId, setSelectedDoctrineId] = useState<string>('');
  const [replaceDecreeId, setReplaceDecreeId] = useState<string>('');
  const [selectedScenarioId, setSelectedScenarioId] = useState<string>('');
  const [selectedConflictPlanetId, setSelectedConflictPlanetId] = useState<string>('');
  const [openCommandHierarchy, toggleCommandHierarchy] = useCollapsiblePreference('path_career_command_hierarchy', false);

  const currentJob = getJobById(catalog, state.currentJobId);
  const militaryBranch = useMemo(() => classifyMilitaryCareer(currentJob), [currentJob]);
  const currentFaction = currentJob ? getFactionById(catalog, currentJob.faction) : undefined;
  const businessPortfolio = useMemo(
    () => getBusinessOwnerPortfolioSummary(state, catalog),
    [state, catalog]
  );
  const promoCheck = checkPromotionEligibility(state, catalog);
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
  const careerPath = useMemo(
    () => getCareerPathSummary(state, catalog),
    [state, catalog]
  );
  const apexJobLadder = useMemo(
    () => getApexJobLadderForCharacter(state, catalog),
    [state, catalog]
  );
  const allFactionApexLadders = useMemo(
    () => getAllFactionApexLaddersForEra(state, catalog),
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
  const decreeDoctrines = useMemo(
    () => getAvailableDecreeDoctrines(state, catalog),
    [state, catalog]
  );
  const doctrineCabinet = useMemo(
    () => getDoctrineCabinetSummary(state, catalog),
    [state, catalog]
  );
  const divergenceScenarios = useMemo(
    () => getAvailableDivergenceScenarios(state, catalog),
    [state, catalog]
  );
  const annexablePlanets = useMemo(
    () =>
      (catalog.planets ?? []).filter(
        (p) => getEffectivePlanetController(state, p.id, catalog) !== state.factionId
      ),
    [catalog.planets, state]
  );
  const mythicActions = useMemo(
    () => getMythicSovereignActions(state, catalog),
    [state, catalog]
  );
  const regimeStability = useMemo(
    () => getRegimeStabilitySummary(state, catalog),
    [state, catalog]
  );
  const eraForecast = useMemo(
    () => getEraHorizonForecast(state, catalog),
    [state, catalog]
  );

  const statecraftOptions = useMemo(
    () => getSovereigntyStatecraftOptions(state, catalog),
    [state, catalog]
  );
  const readyStatecraftCount = useMemo(
    () =>
      statecraftOptions.filter(
        (opt) => opt.unlocked && !opt.usedThisYear && opt.cooldownRemainingYears === 0
      ).length,
    [statecraftOptions]
  );

  const handleFortifySectorStability = () => {
    if (!onCommitExpansionState) return;
    const res = executeRegimeStabilityAction(state, catalog);
    onCommitExpansionState(res.state, res.message, res.success ? 'victory' : 'alert');
  };

  const handleExecuteStatecraftAction = (actionId: SovereigntyStatecraftActionId) => {
    if (!onCommitExpansionState) return;
    const res = executeSovereigntyStatecraftAction(state, actionId, catalog);
    onCommitExpansionState(
      res.state,
      res.message,
      res.outcome === 'success' ? 'victory' : res.outcome === 'fail' ? 'hazard' : 'alert'
    );
  };

  const handleMythicAction = (actionId: MythicSovereignActionId) => {
    if (!onCommitExpansionState) return;
    const res = executeMythicSovereignAction(state, actionId, catalog);
    onCommitExpansionState(res.state, res.message, res.success ? 'victory' : 'alert');
  };

  const handleCrisisStrike = (approach: CrisisApproach) => {
    if (!onCommitExpansionState) return;
    const res = advanceAlternateEraCrisis(state, approach, catalog);
    onCommitExpansionState(
      res.state,
      res.message,
      res.success ? 'victory' : res.outcome === 'fail' ? 'hazard' : 'alert'
    );
  };

  const handleRepealDecree = (decreeId: string) => {
    if (!onCommitExpansionState) return;
    const res = repealGalacticDecree(state, decreeId, catalog);
    onCommitExpansionState(res.state, res.message, res.success ? 'alert' : 'alert');
  };

  const dynastyLaws = useMemo(
    () => getDynasticSuccessionLaws(state, catalog),
    [state, catalog]
  );

  const handleEnactDynastyLaw = (lawId: DynasticSuccessionLawId) => {
    if (!onCommitExpansionState) return;
    const res = enactDynasticSuccessionLaw(state, lawId, catalog);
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
  const effectiveCommandTier = commandProfile.activeTier;
  const maxSubordinates = commandProfile.maxSubordinates;
  const maxCommandPolicies = commandProfile.maxPolicies;
  const activeConflictPlanetId =
    selectedConflictPlanetId && (catalog.planets ?? []).some((p) => p.id === selectedConflictPlanetId)
      ? selectedConflictPlanetId
      : annexablePlanets[0]?.id ?? state.currentPlanetId ?? catalog.planets[0]?.id ?? 'coruscant';

  const handleRecruitSubordinate = () => {
    if (!onCommitExpansionState) return;
    const res = recruitSubordinate(state, catalog);
    onCommitExpansionState(res.state, res.message, res.success ? 'victory' : 'alert');
  };

  const handleAssignSubordinateTask = (
    subordinateId: string,
    task: SubordinateDelegationTask
  ) => {
    if (!onCommitExpansionState) return;
    const res = assignSubordinateTask(state, subordinateId, task);
    onCommitExpansionState(res.state, res.message, res.success ? 'victory' : 'alert');
  };

  const handleIssueSubordinateOrder = (
    subordinateId: string,
    orderId: SubordinateDirectOrderId
  ) => {
    if (!onCommitExpansionState) return;
    const res = issueSubordinateOrder(state, subordinateId, orderId, catalog);
    onCommitExpansionState(res.state, res.message, res.success ? 'victory' : 'alert');
  };

  const handleToggleCommandPolicy = (policyId: CommandPolicyId) => {
    if (!onCommitExpansionState) return;
    const res = toggleCommandPolicy(state, policyId, catalog);
    onCommitExpansionState(res.state, res.message, res.success ? 'victory' : 'alert');
  };

  const handleInstigateConflict = (vectorId: ConflictInstigationVectorId) => {
    if (!onCommitExpansionState) return;
    const res = instigateGalacticConflict(state, vectorId, activeConflictPlanetId, catalog);
    onCommitExpansionState(res.state, res.message, res.success ? 'hazard' : 'alert');
  };

  const activeAnnexPlanetId =
    selectedAnnexPlanetId && annexablePlanets.some((p) => p.id === selectedAnnexPlanetId)
      ? selectedAnnexPlanetId
      : annexablePlanets[0]?.id ?? catalog.planets[0]?.id ?? 'coruscant';
  const activeDoctrineId =
    selectedDoctrineId && decreeDoctrines.some((d) => d.id === selectedDoctrineId)
      ? selectedDoctrineId
      : (decreeDoctrines.find((d) => d.unlocked) ?? decreeDoctrines[0])?.id ?? '';
  const activeScenarioId =
    selectedScenarioId && divergenceScenarios.some((s) => s.id === selectedScenarioId)
      ? selectedScenarioId
      : divergenceScenarios[0]?.id ?? '';
  const activeScenario =
    divergenceScenarios.find((s) => s.id === activeScenarioId) ?? divergenceScenarios[0];
  const activeDoctrine =
    decreeDoctrines.find((d) => d.id === activeDoctrineId) ?? decreeDoctrines[0];
  const activeReplaceDecreeId = doctrineCabinet.isFull
    ? replaceDecreeId && doctrineCabinet.activeDoctrines.some((d) => d.id === replaceDecreeId)
      ? replaceDecreeId
      : doctrineCabinet.activeDoctrines[0]?.id ?? ''
    : '';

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
  const effectiveEra = useMemo(
    () => getEffectiveEraData(state, catalog),
    [state, catalog]
  );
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
    () => getCareerStandingLabel(state.promotionMerit ?? 0, state.yearsInCurrentJob),
    [state.promotionMerit, state.yearsInCurrentJob]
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
    state.actionsRemaining <= 0 ||
    Boolean(state.pendingEventId) ||
    Boolean(state.pendingTransitionId) ||
    Boolean(state.pendingCareerMilestoneId);

  const unlockedDirectivesCount = galacticDirectives.filter((d) => d.unlocked).length;
  const filteredSovereigntyActions = useMemo(() => {
    if (sovereigntyFilter === 'unlocked') {
      return sovereigntySummary.tierActions.filter((a) => a.unlocked);
    }
    if (sovereigntyFilter === 'locked') {
      return sovereigntySummary.tierActions.filter((a) => !a.unlocked);
    }
    return sovereigntySummary.tierActions;
  }, [sovereigntySummary.tierActions, sovereigntyFilter]);
  const currentMerit = state.promotionMerit ?? 0;

  const careerSubTabs: SubTabItem<
    'duty' | 'sovereignty' | 'supremacy' | 'syndicate' | 'fleet_covert' | 'jobs'
  >[] = [
    {
      id: 'duty',
      label: 'Current Job',
      icon: Briefcase,
      badge: currentJob ? `Tier ${currentJob.rankTier}` : undefined,
    },
    {
      id: 'sovereignty',
      label: 'Leadership',
      icon: ShieldCheck,
      badge: `${commandHierarchy.subordinates.length}/${maxSubordinates}`,
    },
    {
      id: 'supremacy',
      label: 'Supremacy',
      icon: Crown,
      badge:
        sovereigntySummary.rankTier >= 16
          ? `T${sovereigntySummary.rankTier}/20`
          : sovereigntySummary.sovereigntyLevel > 0
            ? `Ech ${sovereigntySummary.sovereigntyRoman}`
            : 'T16–20',
      alert: apexJobLadder.some((step) => step.eligibleToPromote),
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

  return (
    <div className="datapad-stack">
      {!hideHeaderNav && (
        <SubTabBar
          ariaLabel="Job sections"
          testIdPrefix="career-subtab"
          items={careerSubTabs}
          activeId={activeSubTab}
          onChange={setActiveSubTab}
          summary={
            <>
              <span className="text-[#D98A2B] font-semibold">
                {activeSubTab === 'sovereignty'
                  ? 'Leadership · Command & Cabinet'
                  : activeSubTab === 'supremacy'
                    ? 'Supremacy · Apex & Galaxy'
                    : activeSubTab === 'syndicate'
                      ? 'Syndicate · Underworld & Smuggling'
                      : sovereigntySummary.sovereigntyTitle}
              </span>{' '}
              · Tier {sovereigntySummary.rankTierRoman} · Merit {currentMerit}/100
            </>
          }
        />
      )}

      {(activeSubTab === 'duty' || activeSubTab === 'jobs') && state.pinnedCareerGoal && (
        <PinnedCareerGoalCard
          state={state}
          catalog={catalog}
          onApplyJob={onApplyJob}
          onTravelPlanet={onTravelPlanet}
          onCommitExpansionState={onCommitExpansionState}
          onSelectAction={onSelectAction}
          onOpenJobsBoard={() => setActiveSubTab('jobs')}
        />
      )}

      {/* LEADERSHIP TAB (Command & Cabinet: Subordinate Council, 5-Slot Doctrine Chamber, Policy Charters & Directives) */}
      {activeSubTab === 'sovereignty' && (
      <CollapsibleSection
        testId="sovereignty-summary-section"
        title="Leadership — Command & Cabinet"
        subtitle={`Subordinate Council (${commandHierarchy.subordinates.length}/${maxSubordinates}) · ${doctrineCabinet.occupiedSlots}/${doctrineCabinet.maxSlots} Doctrine Slots · Tier ${sovereigntySummary.rankTierRoman} Command`}
        meta={`${sovereigntySummary.unlockedCount}/${sovereigntySummary.totalDirectives} Directives`}
        icon={<ShieldCheck className="h-4 w-4 text-[#E0A43E]" />}
        open={openSovereignty}
        onToggle={toggleSovereignty}
      >
        <div className="space-y-4" data-testid="sovereignty-visual-summary">
          {/* Leadership Overview Banner & 4 Command Telemetry Cards */}
          <div className="rounded-xl border border-[#2C3A4E] bg-gradient-to-br from-[#141D29] via-[#111722] to-[#0D121A] p-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1 font-mono-tabular text-[11px]">
                  <span className="inline-flex items-center gap-1.5 font-bold uppercase tracking-wider text-[#E0A43E]">
                    <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
                    Command &amp; Cabinet · Tier {sovereigntySummary.rankTierRoman} ({sovereigntySummary.rankTier}/20)
                  </span>
                  <span className="text-[#475569]">·</span>
                  <span className="text-[#94A3B8]">{sovereigntySummary.trackTitle}</span>
                </div>
                <h4
                  data-testid="leadership-level-title"
                  className="mt-2 font-display text-lg font-bold tracking-wide text-white"
                >
                  {sovereigntySummary.jobTitle} — Command Council
                </h4>
                <p className="mt-0.5 text-xs text-[#94A3B8]">
                  Commission high-echelon Governors, Grand Admirals, and Shadow Vigos, enact 5-slot Constitutional Doctrines, and issue tier-scaled strategic directives.
                </p>
              </div>

              <button
                type="button"
                data-testid="leadership-open-supremacy-btn"
                onClick={() => setActiveSubTab('supremacy')}
                className="min-h-[44px] rounded-lg border border-[#38BDF8]/55 bg-[#0E2438] px-3.5 py-2 text-xs font-bold text-[#BAE6FD] hover:bg-[#143552] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
              >
                <Crown className="h-3.5 w-3.5 text-[#E0A43E] shrink-0" aria-hidden="true" />
                <span>Open Supremacy (Echelon {sovereigntySummary.sovereigntyRoman})</span>
                <ArrowUpRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              </button>
            </div>

            <div className="mt-3.5 grid grid-cols-2 lg:grid-cols-4 gap-2.5">
              <div className="rounded-lg border border-[#222D3D] bg-[#0D1219]/90 p-2.5">
                <div className="text-[10px] uppercase tracking-wider text-[#8C9BAE]">Subordinate Council</div>
                <div className="mt-0.5 font-mono-tabular text-base font-bold text-[#E0A43E]">
                  {commandHierarchy.subordinates.length}/{maxSubordinates} Seats
                </div>
                <div className="text-[10px] text-[#64748B]">
                  {effectiveCommandTier >= 18
                    ? 'Full 6-Seat Inner Circle'
                    : effectiveCommandTier >= 14
                      ? '5 Seats · T18+ adds 6th'
                      : 'T14 unlocks 5th · T18 adds 6th'}
                </div>
              </div>
              <div className="rounded-lg border border-[#222D3D] bg-[#0D1219]/90 p-2.5">
                <div className="text-[10px] uppercase tracking-wider text-[#8C9BAE]">Doctrine Chamber</div>
                <div className="mt-0.5 font-mono-tabular text-base font-bold text-[#7DD3FC]">
                  {doctrineCabinet.occupiedSlots}/{doctrineCabinet.maxSlots} Slots
                </div>
                <div className="text-[10px] text-[#64748B]">
                  Scrutiny {doctrineCabinet.scrutinyScore}/100 ({doctrineCabinet.scrutinyLabel})
                </div>
              </div>
              <div className="rounded-lg border border-[#222D3D] bg-[#0D1219]/90 p-2.5">
                <div className="text-[10px] uppercase tracking-wider text-[#8C9BAE]">Policy Charters</div>
                <div className="mt-0.5 font-mono-tabular text-base font-bold text-[#4EBA87]">
                  {commandHierarchy.activePolicyIds.length}/{maxCommandPolicies} Enacted
                </div>
                <div className="text-[10px] text-[#64748B]">
                  {commandHierarchy.conflictsInstigated} Proxy Wars · T18+ unlocks 6
                </div>
              </div>
              <div className="rounded-lg border border-[#222D3D] bg-[#0D1219]/90 p-2.5">
                <div className="text-[10px] uppercase tracking-wider text-[#8C9BAE]">Directives Ready</div>
                <div className="mt-0.5 font-mono-tabular text-base font-bold text-white">
                  {sovereigntySummary.unlockedCount}/{sovereigntySummary.totalDirectives}
                </div>
                <div className="text-[10px] text-[#64748B]">
                  Authority Tier {sovereigntySummary.effectiveAuthorityTier}/20
                </div>
              </div>
            </div>

            {apexJobLadder.length > 0 && (
              <div
                data-testid="leadership-apex-preview-strip"
                className="mt-3 pt-3 border-t border-white/[0.08] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
              >
                <div className="min-w-0 font-mono-tabular text-[11px] text-[#CBD5E1] space-y-0.5">
                  <div className="text-[#F4D18C] font-semibold">
                    Tier XVI–XX Supremacy Track · {currentFaction?.name ?? state.factionId}
                  </div>
                  <div className="text-[#94A3B8] truncate">
                    {apexJobLadder.map((s) => `${s.roman}: ${s.job.title}`).join(' → ')}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveSubTab('supremacy')}
                  className="min-h-[40px] px-3 rounded-lg border border-[#E0A43E]/55 bg-[#1B170F] text-xs font-semibold text-[#F4D18C] hover:border-[#E0A43E] hover:text-white whitespace-nowrap shrink-0"
                >
                  Inspect Tier XVI–XX Ladder
                </button>
              </div>
            )}
          </div>

          {/* 1. Expanded Subordinate Council & Delegation Desk (Up to 6 Seats at Tier 18–20) */}
          {onCommitExpansionState && (
            <div
              data-testid="command-hierarchy-section"
              className="rounded-xl border border-[#263547] bg-[#0D141E] p-4 space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#F4D18C]">
                    <Crown className="w-4 h-4 text-[#E0A43E] shrink-0" aria-hidden="true" />
                    Subordinate Council &amp; Delegation Desk ({commandHierarchy.subordinates.length}/{maxSubordinates})
                  </div>
                  <p className="text-[11px] text-[#94A3B8]">
                    Tier {MIN_SUBORDINATE_COMMAND_TIER}+ unlocks 2 seats · T6: 3 · T10: 4 · T14: 5 (Governors, Grand Admirals, Shadow Vigos) · T18–20: 6 Seats.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={toggleCommandHierarchy}
                  className="min-h-[36px] rounded-lg border border-[#2C3A4F] bg-[#131C28] px-2.5 py-1 font-mono-tabular text-[11px] font-semibold text-[#CBD5E1] hover:border-[#E0A43E] hover:text-white"
                >
                  {openCommandHierarchy ? 'Collapse Council' : 'Expand Council'} ({commandHierarchy.subordinates.length}/{maxSubordinates})
                </button>
              </div>

              {openCommandHierarchy && (
                <div
                  data-testid="subordinate-delegation-desk"
                  className="rounded-xl border border-[#223044] bg-[#0A1018] p-3.5 space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="text-xs font-bold uppercase tracking-wider text-white">
                        Active Command Roster ({commandHierarchy.subordinates.length}/{maxSubordinates})
                      </div>
                      <div className="font-mono-tabular text-[11px] text-[#8C9BAE]">
                        Delegated Operations Completed:{' '}
                        <span className="text-[#38BDF8]">{commandHierarchy.delegatedOpsCompleted}</span>
                        {' · '}Effective Command Tier:{' '}
                        <span className="text-[#4EBA87]">Tier {effectiveCommandTier}</span>
                      </div>
                    </div>

                    {effectiveCommandTier >= MIN_SUBORDINATE_COMMAND_TIER ? (
                      <button
                        type="button"
                        data-testid="recruit-subordinate-btn"
                        disabled={
                          dutyDisabled ||
                          commandHierarchy.subordinates.length >= maxSubordinates ||
                          state.credits < 1000
                        }
                        onClick={handleRecruitSubordinate}
                        className="min-h-[44px] rounded-xl border border-[#E0A43E]/60 bg-[#E0A43E]/15 px-3.5 py-2 font-mono-tabular text-xs font-bold text-[#F4D18C] hover:bg-[#E0A43E] hover:text-[#090D12] disabled:opacity-45 disabled:cursor-not-allowed transition-colors"
                      >
                        {commandHierarchy.subordinates.length >= maxSubordinates
                          ? `Council Full (${maxSubordinates}/${maxSubordinates})`
                          : effectiveCommandTier >= 14
                            ? 'Commission High Councilor (-1,000 cr)'
                            : 'Commission Subordinate (-1,000 cr)'}
                      </button>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-lg border border-[#2C3A4F] bg-[#131C28] px-2.5 py-1 font-mono-tabular text-[11px] text-[#94A3B8]">
                        <Lock className="w-3.5 h-3.5 text-[#E0A43E]" aria-hidden="true" />
                        Unlocks at Rank Tier {MIN_SUBORDINATE_COMMAND_TIER}+ (Current: Tier {effectiveCommandTier})
                      </span>
                    )}
                  </div>

                  {commandHierarchy.subordinates.length === 0 ? (
                    <div className="rounded-lg border border-[#1E2937] bg-[#0B1018] p-3 text-xs text-[#94A3B8]">
                      {effectiveCommandTier >= MIN_SUBORDINATE_COMMAND_TIER
                        ? 'No councilors or field subordinates commissioned yet. Commission staff to delegate field operations, intelligence networks, revenue logistics, or garrison security details.'
                        : `Advance to Rank Tier ${MIN_SUBORDINATE_COMMAND_TIER} (Manager / Officer / Knight / Capo) to commission subordinates and delegate annual operations.`}
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {commandHierarchy.subordinates.map((sub) => {
                        const taskMeta = SUBORDINATE_TASK_META[sub.standingTask];
                        return (
                          <div
                            key={sub.id}
                            data-testid={`subordinate-card-${sub.id}`}
                            className="rounded-xl border border-[#253346] bg-[#121A26] p-3 space-y-2.5 flex flex-col justify-between"
                          >
                            <div className="space-y-1.5">
                              <div className="flex items-start justify-between gap-2">
                                <div>
                                  <div className="text-sm font-bold text-white">{sub.name}</div>
                                  <div className="font-mono-tabular text-[11px] text-[#94A3B8]">
                                    {sub.title} · {sub.species}
                                  </div>
                                </div>
                                <div className="text-right font-mono-tabular text-[11px]">
                                  <div className="text-[#38BDF8]">Skill {sub.skill}</div>
                                  <div
                                    className={
                                      sub.loyalty >= 70
                                        ? 'text-[#4EBA87]'
                                        : sub.loyalty >= 45
                                          ? 'text-[#E0A43E]'
                                          : 'text-[#F07171]'
                                    }
                                  >
                                    Loyalty {sub.loyalty}%
                                  </div>
                                </div>
                              </div>

                              <div className="space-y-1 pt-1">
                                <div className="font-mono-tabular text-[10px] uppercase tracking-wider text-[#8C9BAE]">
                                  Standing Delegation:{' '}
                                  <strong className="text-[#F4D18C]">{taskMeta.shortLabel}</strong> (
                                  {taskMeta.annualEffectLabel})
                                </div>
                                <div className="flex flex-wrap gap-1">
                                  {(Object.keys(SUBORDINATE_TASK_META) as SubordinateDelegationTask[]).map(
                                    (taskKey) => {
                                      const active = sub.standingTask === taskKey;
                                      return (
                                        <button
                                          key={taskKey}
                                          type="button"
                                          onClick={() => handleAssignSubordinateTask(sub.id, taskKey)}
                                          className={`min-h-[34px] rounded-md px-2 py-1 font-mono-tabular text-[10px] font-semibold transition-colors ${
                                            active
                                              ? 'bg-[#38BDF8] text-[#090D12]'
                                              : 'border border-[#273548] bg-[#0E1520] text-[#9FB0C3] hover:border-[#38BDF8] hover:text-white'
                                          }`}
                                        >
                                          {SUBORDINATE_TASK_META[taskKey].shortLabel}
                                        </button>
                                      );
                                    }
                                  )}
                                </div>
                              </div>
                            </div>

                            <div className="grid grid-cols-2 gap-1.5 pt-2 border-t border-[#1E2A3A]">
                              <button
                                type="button"
                                data-testid={`sub-order-field-op-${sub.id}`}
                                disabled={dutyDisabled}
                                onClick={() => handleIssueSubordinateOrder(sub.id, 'delegate_field_op')}
                                className="min-h-[44px] rounded-lg border border-[#2C3E55] bg-[#162231] px-2.5 py-1.5 text-left font-mono-tabular text-[11px] font-semibold text-[#7DD3FC] hover:border-[#38BDF8] hover:bg-[#1B2A3C] disabled:opacity-45"
                              >
                                Delegate Op (1 Act)
                              </button>
                              <button
                                type="button"
                                data-testid={`sub-order-drill-${sub.id}`}
                                disabled={dutyDisabled}
                                onClick={() => handleIssueSubordinateOrder(sub.id, 'inspect_and_drill')}
                                className="min-h-[44px] rounded-lg border border-[#2C3E55] bg-[#162231] px-2.5 py-1.5 text-left font-mono-tabular text-[11px] font-semibold text-[#4EBA87] hover:border-[#4EBA87] hover:bg-[#1A2923] disabled:opacity-45"
                              >
                                Inspect &amp; Drill (1 Act)
                              </button>
                              <button
                                type="button"
                                data-testid={`sub-order-bonus-${sub.id}`}
                                disabled={state.credits < 600}
                                onClick={() => handleIssueSubordinateOrder(sub.id, 'commend_bonus')}
                                className="min-h-[44px] rounded-lg border border-[#4A3820] bg-[#1D1812] px-2.5 py-1.5 text-left font-mono-tabular text-[11px] font-semibold text-[#F4D18C] hover:border-[#E0A43E] disabled:opacity-45"
                              >
                                Bonus (-600 cr)
                              </button>
                              <button
                                type="button"
                                data-testid={`sub-order-dismiss-${sub.id}`}
                                onClick={() => handleIssueSubordinateOrder(sub.id, 'dismiss_subordinate')}
                                className="min-h-[44px] rounded-lg border border-[#4E2529] bg-[#1E1215] px-2.5 py-1.5 text-left font-mono-tabular text-[11px] font-semibold text-[#F4A6A6] hover:border-[#D65A5A]"
                              >
                                Relieve Staff
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* 2. Sovereign Doctrine Chamber & Active Cabinet Slots (Up to 5 Slots at Tier 18–20) */}
          {(tierAuthority.effectiveAuthorityTier >= 7 ||
            doctrineCabinet.activeDoctrines.length > 0 ||
            doctrineCabinet.activeInstitutions.length > 0) && (
            <div
              data-testid="doctrine-cabinet-panel"
              className="rounded-xl border border-[#243449] bg-[#0B121C] p-4 space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1A2636] pb-2.5">
                <div className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#F4D18C]">
                  <Scale className="w-4 h-4 text-[#E0A43E] shrink-0" aria-hidden="true" />
                  Sovereign Doctrine Chamber (Up to 5 Slots)
                </div>
                <div className="font-mono-tabular text-[11px] text-[#9FB0C3] flex flex-wrap items-center gap-x-2 gap-y-1">
                  <span>
                    Slots{' '}
                    <strong className="text-white">
                      {doctrineCabinet.occupiedSlots}/{doctrineCabinet.maxSlots}
                    </strong>
                  </span>
                  <span className="text-[#475569]">·</span>
                  <span
                    className={
                      doctrineCabinet.cooldownRemainingYears > 0
                        ? 'text-[#F4D18C] font-semibold'
                        : 'text-[#4EBA87]'
                    }
                  >
                    {doctrineCabinet.cooldownRemainingYears > 0
                      ? `Cooldown ${doctrineCabinet.cooldownRemainingYears} yr`
                      : 'Chamber Ready'}
                  </span>
                  <span className="text-[#475569]">·</span>
                  <span
                    data-testid="doctrine-scrutiny-readout"
                    className={
                      doctrineCabinet.scrutinyLabel === 'Critical'
                        ? 'text-[#F87171] font-semibold'
                        : doctrineCabinet.scrutinyLabel === 'High'
                          ? 'text-[#FB923C] font-semibold'
                          : doctrineCabinet.scrutinyLabel === 'Elevated'
                            ? 'text-[#F4D18C]'
                            : 'text-[#4EBA87]'
                    }
                  >
                    Scrutiny {doctrineCabinet.scrutinyScore}/100 ({doctrineCabinet.scrutinyLabel})
                  </span>
                </div>
              </div>

              {doctrineCabinet.activeDoctrines.length > 0 ? (
                <div className="space-y-2">
                  {doctrineCabinet.activeDoctrines.map((dec) => {
                    const signedMod = dec.annualCreditModifier ?? 0;
                    const pillarText = dec.pillar
                      ? DOCTRINE_PILLAR_LABELS[dec.pillar]
                      : 'Doctrine';
                    return (
                      <div
                        key={dec.id}
                        data-testid={`active-doctrine-slot-${dec.id}`}
                        className="rounded-lg border border-[#223044] bg-[#101926] px-3 py-2.5 flex flex-wrap items-center justify-between gap-2"
                      >
                        <div className="min-w-0 flex-1 space-y-0.5">
                          <div className="text-xs font-semibold text-white truncate">
                            {dec.title}
                          </div>
                          <div className="font-mono-tabular text-[11px] text-[#94A3B8]">
                            <span>{pillarText}</span>
                            {' · '}
                            <span className={signedMod >= 0 ? 'text-[#4EBA87]' : 'text-[#FCA5A5]'}>
                              {signedMod >= 0
                                ? `+${signedMod.toLocaleString()} cr/yr`
                                : `${signedMod.toLocaleString()} cr/yr upkeep`}
                            </span>
                            {(dec.annualHeatDelta ?? 0) !== 0 && (
                              <>
                                {' · '}
                                <span className="text-[#F4D18C]">
                                  {(dec.annualHeatDelta ?? 0) > 0 ? '+' : ''}
                                  {dec.annualHeatDelta} Heat/yr
                                </span>
                              </>
                            )}
                            {(dec.annualCorruptionDelta ?? 0) !== 0 && (
                              <>
                                {' · '}
                                <span className="text-[#FB923C]">
                                  {(dec.annualCorruptionDelta ?? 0) > 0 ? '+' : ''}
                                  {dec.annualCorruptionDelta} Corrupt/yr
                                </span>
                              </>
                            )}
                          </div>
                        </div>
                        {onCommitExpansionState && (
                          <button
                            type="button"
                            data-testid={`repeal-decree-${dec.id}`}
                            disabled={dutyDisabled}
                            onClick={() => handleRepealDecree(dec.id)}
                            className="min-h-[44px] shrink-0 rounded-lg border border-[#5C2D36] bg-[#211319] px-3 text-xs font-semibold text-[#FCA5A5] hover:border-[#F87171] hover:text-white disabled:opacity-40 disabled:cursor-not-allowed"
                          >
                            Repeal (-5 Stab)
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              ) : (
                <p className="text-xs text-[#8C9BAE]">
                  No active Supreme Doctrines in Cabinet. Tier 7 unlocks 1 slot, Tier 9 unlocks 2, Tier 12 unlocks 3, Tier 15 unlocks 4, and Tier 18–20 unlocks all 5 Cabinet Slots.
                </p>
              )}

              {(doctrineCabinet.synergies.length > 0 || doctrineCabinet.frictions.length > 0) && (
                <div className="space-y-1 border-t border-[#182230] pt-2 text-[11px]">
                  {doctrineCabinet.synergies.map((syn) => (
                    <div key={syn.id} className="text-[#86EFAC]">
                      Synergy — <strong>{syn.title}:</strong> {syn.effectSummary}
                    </div>
                  ))}
                  {doctrineCabinet.frictions.map((fric) => (
                    <div key={fric.id} className="text-[#FCA5A5]">
                      Friction — <strong>{fric.title}:</strong> {fric.penaltySummary}
                    </div>
                  ))}
                </div>
              )}

              {doctrineCabinet.activeInstitutions.length > 0 && (
                <div className="border-t border-[#182230] pt-2 font-mono-tabular text-[11px] text-[#7DD3FC]">
                  Institutional Charters (Slot-Free):{' '}
                  {doctrineCabinet.activeInstitutions
                    .slice(0, 3)
                    .map((inst) => `${inst.title} (+${inst.annualCreditModifier.toLocaleString()} cr/yr)`)
                    .join(' · ')}
                </div>
              )}

              {tierAuthority.effectiveAuthorityTier >= 7 && activeDoctrine && (
                <div
                  data-testid="doctrine-ledger-panel"
                  className="rounded-lg border border-[#2A394D] bg-[#0F1722] p-3 space-y-2.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label
                      htmlFor="decree-doctrine-select"
                      className="font-mono-tabular text-[11px] uppercase tracking-wider text-[#E0A43E] font-semibold"
                    >
                      Supreme Decree Doctrine Ledger ({DOCTRINE_PILLAR_LABELS[activeDoctrine.pillar]})
                    </label>
                    <span className="font-mono-tabular text-xs font-bold text-[#7DD3FC]">
                      {activeDoctrine.ratificationOdds}% Ratification Odds
                    </span>
                  </div>

                  <select
                    id="decree-doctrine-select"
                    data-testid="decree-doctrine-select"
                    value={activeDoctrineId}
                    onChange={(e) => setSelectedDoctrineId(e.target.value)}
                    className="min-h-[44px] w-full rounded-md border border-[#2C3A4F] bg-[#0B1018] px-2.5 py-2 text-xs text-white focus:border-[#E0A43E] focus:outline-none"
                  >
                    {decreeDoctrines.map((doc) => (
                      <option key={doc.id} value={doc.id}>
                        {doc.title} ({doc.annualCreditModifier >= 0 ? `+${doc.annualCreditModifier.toLocaleString()}` : doc.annualCreditModifier.toLocaleString()} cr/yr · {doc.ratificationOdds}% odds{doc.unlocked ? '' : ' · Locked'})
                      </option>
                    ))}
                  </select>

                  <p className="text-xs text-[#CBD5E1] leading-snug">{activeDoctrine.summary}</p>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                    <div className="rounded-lg border border-[#1E332B] bg-[#0C1714] p-2.5 space-y-1">
                      <div className="font-mono-tabular text-[11px] font-semibold text-[#4EBA87]">
                        Projected Gains
                      </div>
                      <div className="font-mono-tabular text-[11px] text-[#D1FAE5]">
                        Hegemony +{activeDoctrine.hegemonyBoost}% · Stability{' '}
                        {activeDoctrine.stabilityShift >= 0
                          ? `+${activeDoctrine.stabilityShift}`
                          : activeDoctrine.stabilityShift}
                      </div>
                      <div className="font-mono-tabular text-[11px] text-[#A7F3D0]">
                        {activeDoctrine.annualCreditModifier >= 0
                          ? `Treasury Dividend: +${activeDoctrine.annualCreditModifier.toLocaleString()} cr/yr`
                          : `Permanent Upkeep: ${activeDoctrine.annualCreditModifier.toLocaleString()} cr/yr`}
                      </div>
                    </div>

                    <div className="rounded-lg border border-[#3B262B] bg-[#160F13] p-2.5 space-y-1">
                      <div className="font-mono-tabular text-[11px] font-semibold text-[#FCA5A5]">
                        Trade-Offs &amp; Backlash Risk
                      </div>
                      <div className="font-mono-tabular text-[11px] text-[#FECACA]">
                        Treasury Cost: {activeDoctrine.enactmentCostCredits.toLocaleString()} cr
                        {activeDoctrine.heatDelta !== 0 &&
                          ` · ${activeDoctrine.heatDelta > 0 ? '+' : ''}${activeDoctrine.heatDelta} Heat`}
                        {activeDoctrine.corruptionDelta !== 0 &&
                          ` · ${activeDoctrine.corruptionDelta > 0 ? '+' : ''}${activeDoctrine.corruptionDelta} Corrupt`}
                      </div>
                      <div className="font-mono-tabular text-[11px] text-[#FDA4AF]">
                        Retaliation Risk {activeDoctrine.rivalRetaliationChance}%
                        {activeDoctrine.annualHeatDelta !== 0 &&
                          ` · ${activeDoctrine.annualHeatDelta > 0 ? '+' : ''}${activeDoctrine.annualHeatDelta} Heat/yr`}
                        {activeDoctrine.annualCorruptionDelta !== 0 &&
                          ` · ${activeDoctrine.annualCorruptionDelta > 0 ? '+' : ''}${activeDoctrine.annualCorruptionDelta} Corrupt/yr`}
                      </div>
                    </div>
                  </div>

                  <div className="rounded-lg border border-[#1E2B3D] bg-[#0B111A] p-2.5 space-y-1.5 text-[11px]">
                    <div className="font-mono-tabular text-[#CBD5E1]">
                      Gates:{' '}
                      <span
                        className={
                          tierAuthority.effectiveAuthorityTier >= activeDoctrine.minTier
                            ? 'text-[#4EBA87]'
                            : 'text-[#F87171]'
                        }
                      >
                        Tier {activeDoctrine.minTier}+ ({tierAuthority.effectiveAuthorityTier})
                      </span>
                      {' · '}
                      <span
                        className={
                          (state.factionRep[state.factionId] ?? 0) >= activeDoctrine.minFactionRep
                            ? 'text-[#4EBA87]'
                            : 'text-[#F87171]'
                        }
                      >
                        Rep +{activeDoctrine.minFactionRep} ({state.factionRep[state.factionId] ?? 0})
                      </span>
                      {' · '}
                      <span
                        className={
                          activeDoctrine.effectiveStatValue >= activeDoctrine.minStat.value
                            ? 'text-[#4EBA87]'
                            : 'text-[#F87171]'
                        }
                      >
                        {activeDoctrine.minStat.stat.toUpperCase()} {activeDoctrine.minStat.value}+ w/ gear ({activeDoctrine.effectiveStatValue})
                      </span>
                    </div>
                    <div className="font-mono-tabular text-[#94A3B8]">
                      Odds Drivers:{' '}
                      {activeDoctrine.oddsBreakdown
                        .map((b) => `${b.label} ${b.delta >= 0 ? `+${b.delta}` : b.delta}%`)
                        .join(' · ')}
                    </div>
                    {!activeDoctrine.unlocked && activeDoctrine.lockReasons.length > 0 && (
                      <div className="flex items-center gap-1.5 text-[#FCA5A5] font-medium">
                        <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        <span>{activeDoctrine.lockReasons.join(' · ')}</span>
                      </div>
                    )}
                  </div>

                  {doctrineCabinet.isFull && doctrineCabinet.activeDoctrines.length > 0 && (
                    <div className="space-y-1">
                      <label
                        htmlFor="replace-doctrine-select"
                        className="block font-mono-tabular text-[11px] text-[#FCA5A5]"
                      >
                        Cabinet Full — Select Slot to Repeal &amp; Swap (-5 Stability, -5 Standing, 2-yr CD):
                      </label>
                      <select
                        id="replace-doctrine-select"
                        data-testid="replace-doctrine-select"
                        value={activeReplaceDecreeId}
                        onChange={(e) => setReplaceDecreeId(e.target.value)}
                        className="min-h-[44px] w-full rounded-md border border-[#5C2D36] bg-[#160D12] px-2.5 py-2 text-xs text-white focus:border-[#F87171] focus:outline-none"
                      >
                        {doctrineCabinet.activeDoctrines.map((dec) => (
                          <option key={dec.id} value={dec.id}>
                            Replace: {dec.title}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  <button
                    type="button"
                    data-testid="propose-doctrine-btn"
                    disabled={
                      dutyDisabled ||
                      !activeDoctrine.unlocked ||
                      doctrineCabinet.cooldownRemainingYears > 0 ||
                      state.credits < activeDoctrine.enactmentCostCredits ||
                      (doctrineCabinet.isFull && !activeReplaceDecreeId)
                    }
                    onClick={() =>
                      onExecuteDirective('supreme_decree', {
                        doctrineId: activeDoctrine.id,
                        replaceDecreeId: doctrineCabinet.isFull ? activeReplaceDecreeId : undefined,
                      })
                    }
                    className="min-h-[44px] w-full rounded-lg bg-[#E0A43E] px-4 py-2 text-xs font-bold text-[#090D12] hover:bg-[#EBBA61] disabled:bg-[#1A212B] disabled:text-[#64748B] disabled:cursor-not-allowed"
                  >
                    {doctrineCabinet.cooldownRemainingYears > 0
                      ? `Constitutional Cooldown (${doctrineCabinet.cooldownRemainingYears} yr remaining)`
                      : !activeDoctrine.unlocked
                        ? activeDoctrine.lockReasons[0] ?? 'Requirements Not Met'
                        : state.credits < activeDoctrine.enactmentCostCredits
                          ? `Need ${activeDoctrine.enactmentCostCredits.toLocaleString()} cr`
                          : doctrineCabinet.isFull
                            ? `Swap Slot & Propose (${activeDoctrine.ratificationOdds}% Odds · ${activeDoctrine.enactmentCostCredits.toLocaleString()} cr)`
                            : `Propose Decree (${activeDoctrine.ratificationOdds}% Odds · ${activeDoctrine.enactmentCostCredits.toLocaleString()} cr)`}
                  </button>
                </div>
              )}
            </div>
          )}

          {/* 3. High-Command Policy Charters & Conflict Instigation Console (Tier 6+) */}
          {onCommitExpansionState && (
            <div
              data-testid="policy-and-conflict-console"
              className="rounded-xl border border-[#2B374B] bg-[#0D141E] p-4 space-y-3.5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h4 className="text-sm font-semibold text-white">
                    High-Command Policy Charters &amp; Conflict Instigation
                  </h4>
                  <div className="font-mono-tabular text-[11px] text-[#8C9BAE]">
                    Active Policies:{' '}
                    <span className="text-[#E0A43E]">
                      {commandHierarchy.activePolicyIds.length}/{maxCommandPolicies}
                    </span>{' '}
                    · Conflicts Instigated:{' '}
                    <span className="text-[#F07171]">{commandHierarchy.conflictsInstigated}</span>
                    {' · '}T6: 2 · T8: 3 · T12: 4 · T16: 5 · T18+: 6
                  </div>
                </div>
                {effectiveCommandTier < MIN_POLICY_AND_CONFLICT_TIER && (
                  <span className="inline-flex items-center gap-1 font-mono-tabular text-[11px] text-[#94A3B8]">
                    <Lock className="w-3.5 h-3.5 text-[#E0A43E]" aria-hidden="true" />
                    Unlocks at Rank Tier {MIN_POLICY_AND_CONFLICT_TIER}+ (Current: Tier {effectiveCommandTier})
                  </span>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {COMMAND_POLICY_CATALOG.map((policy) => {
                  const isActive = commandHierarchy.activePolicyIds.includes(policy.id);
                  const canToggle =
                    effectiveCommandTier >= policy.minRankTier &&
                    (isActive ||
                      (!dutyDisabled &&
                        state.credits >= policy.enactCostCredits &&
                        commandHierarchy.activePolicyIds.length < maxCommandPolicies));
                  return (
                    <div
                      key={policy.id}
                      data-testid={`command-policy-card-${policy.id}`}
                      className={`rounded-xl border p-3 flex flex-col justify-between gap-2 ${
                        isActive
                          ? 'border-[#E0A43E] bg-[#1E1912]'
                          : 'border-[#222E3E] bg-[#111823]'
                      }`}
                    >
                      <div className="space-y-1">
                        <div className="flex items-baseline justify-between gap-2">
                          <span className="text-xs font-semibold text-white">{policy.title}</span>
                          <span
                            className={`font-mono-tabular text-[10px] font-semibold ${
                              isActive ? 'text-[#F4D18C]' : 'text-[#8C9BAE]'
                            }`}
                          >
                            {isActive ? 'Enacted' : `Tier ${policy.minRankTier}+`}
                          </span>
                        </div>
                        <p className="text-[11px] text-[#9FB0C3] leading-snug">
                          {policy.description}
                        </p>
                      </div>

                      <div className="pt-2 border-t border-[#1E2937] flex items-center justify-between gap-2">
                        <span className="font-mono-tabular text-[10px] text-[#CBD5E1]">
                          {policy.annualCreditsDelta >= 0 ? '+' : ''}
                          {policy.annualCreditsDelta} cr/yr · {policy.annualHegemonyDelta >= 0 ? '+' : ''}
                          {policy.annualHegemonyDelta}% Pwr
                        </span>
                        <button
                          type="button"
                          data-testid={`toggle-policy-btn-${policy.id}`}
                          disabled={!canToggle}
                          onClick={() => handleToggleCommandPolicy(policy.id)}
                          className={`min-h-[44px] rounded-lg px-3 py-1 font-mono-tabular text-[11px] font-bold whitespace-nowrap transition-colors disabled:opacity-40 ${
                            isActive
                              ? 'border border-[#D65A5A]/70 bg-[#2A1418] text-[#F4A6A6] hover:bg-[#D65A5A] hover:text-white'
                              : 'border border-[#E0A43E]/60 bg-[#E0A43E]/15 text-[#F4D18C] hover:bg-[#E0A43E] hover:text-[#090D12]'
                          }`}
                        >
                          {isActive ? 'Repeal' : `Enact (-${policy.enactCostCredits} cr)`}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="border-t border-[#1E2937] pt-3 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-xs font-semibold text-[#F4A6A6]">
                    Instigate Galactic Sector Conflict or Proxy War (Spawns Live Sector Siege)
                  </div>
                  <div className="flex items-center gap-2">
                    <label
                      htmlFor="conflict-target-planet-select"
                      className="font-mono-tabular text-[11px] text-[#94A3B8]"
                    >
                      Target World:
                    </label>
                    <select
                      id="conflict-target-planet-select"
                      data-testid="conflict-target-planet-select"
                      value={activeConflictPlanetId}
                      onChange={(e) => setSelectedConflictPlanetId(e.target.value)}
                      className="min-h-[44px] rounded-lg border border-[#2C3A4F] bg-[#131C28] px-2.5 py-1 font-mono-tabular text-xs text-white"
                    >
                      {(catalog.planets ?? []).map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name} ({p.region})
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {CONFLICT_INSTIGATION_CATALOG.map((vec) => {
                    const canLaunch =
                      effectiveCommandTier >= vec.minRankTier &&
                      !dutyDisabled &&
                      state.credits >= vec.costCredits;
                    return (
                      <div
                        key={vec.id}
                        data-testid={`conflict-vector-card-${vec.id}`}
                        className="rounded-xl border border-[#4D252B] bg-[#191115] p-3 flex flex-col justify-between gap-2"
                      >
                        <div className="space-y-1">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-semibold text-[#FFE4E6]">{vec.title}</span>
                            <span className="font-mono-tabular text-[10px] text-[#F4D18C]">
                              -{vec.costCredits.toLocaleString()} cr · 1 Act
                            </span>
                          </div>
                          <p className="text-[11px] text-[#D8B4B8] leading-snug">
                            {vec.subtitle}
                          </p>
                        </div>
                        <div className="pt-2 border-t border-[#2E181C] flex items-center justify-between gap-2">
                          <span className="font-mono-tabular text-[10px] text-[#94A3B8]">
                            +{vec.hegemonyGain}% Hegemony · +{vec.meritGain} Merit · +{vec.rewardCredits.toLocaleString()} cr
                          </span>
                          <button
                            type="button"
                            data-testid={`instigate-conflict-btn-${vec.id}`}
                            disabled={!canLaunch}
                            onClick={() => handleInstigateConflict(vec.id)}
                            className="min-h-[44px] rounded-lg border border-[#D65A5A] bg-[#D65A5A]/20 px-3 py-1 font-mono-tabular text-[11px] font-bold text-[#FFD1D1] hover:bg-[#D65A5A] hover:text-white disabled:opacity-40 transition-colors"
                          >
                            Instigate
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* 4. Tier-Scaled Strategic Directives Grid */}
          <div className="rounded-xl border border-[#222D3D] bg-[#0D1219] p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#1E2734]">
              <div>
                <h5 className="text-xs font-bold uppercase tracking-wider text-white">
                  Tier-Scaled Strategic Directives ({sovereigntySummary.unlockedCount}/{sovereigntySummary.totalDirectives})
                </h5>
                <p className="text-[11px] text-[#8C9BAE]">
                  Exclusive {sovereigntySummary.trackTitle.toLowerCase()} strategic objectives unlocked across all 20 tiers (Tier I through Tier XX Cosmic Apex).
                </p>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setSovereigntyFilter('all')}
                  className={`min-h-[36px] rounded-md px-2.5 py-1 text-[11px] font-semibold transition ${
                    sovereigntyFilter === 'all'
                      ? 'bg-[#E0A43E] text-[#090D12]'
                      : 'border border-[#253142] bg-[#131A24] text-[#94A3B8] hover:text-white'
                  }`}
                >
                  All ({sovereigntySummary.totalDirectives})
                </button>
                <button
                  type="button"
                  onClick={() => setSovereigntyFilter('unlocked')}
                  className={`min-h-[36px] rounded-md px-2.5 py-1 text-[11px] font-semibold transition ${
                    sovereigntyFilter === 'unlocked'
                      ? 'bg-[#4EBA87] text-[#090D12]'
                      : 'border border-[#253142] bg-[#131A24] text-[#94A3B8] hover:text-white'
                  }`}
                >
                  Unlocked ({sovereigntySummary.unlockedCount})
                </button>
                <button
                  type="button"
                  onClick={() => setSovereigntyFilter('locked')}
                  className={`min-h-[36px] rounded-md px-2.5 py-1 text-[11px] font-semibold transition ${
                    sovereigntyFilter === 'locked'
                      ? 'bg-[#38BDF8] text-[#090D12]'
                      : 'border border-[#253142] bg-[#131A24] text-[#94A3B8] hover:text-white'
                  }`}
                >
                  Locked ({sovereigntySummary.totalDirectives - sovereigntySummary.unlockedCount})
                </button>
              </div>
            </div>

            {tierAuthority.effectiveAuthorityTier >= 5 && (
              <div
                data-testid="procedural-directive-options-bar"
                className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-2.5"
              >
                <div className="rounded-lg border border-[#243449] bg-[#101824] p-2.5 space-y-1">
                  <label
                    htmlFor="annex-planet-select"
                    className="block font-mono-tabular text-[10px] uppercase tracking-wider text-[#E0A43E]"
                  >
                    Target World for Annexation
                  </label>
                  <select
                    id="annex-planet-select"
                    data-testid="annex-planet-select"
                    value={activeAnnexPlanetId}
                    onChange={(e) => setSelectedAnnexPlanetId(e.target.value)}
                    className="min-h-[44px] w-full rounded-md border border-[#2C3A4F] bg-[#0B1018] px-2.5 py-2 text-xs text-white focus:border-[#E0A43E] focus:outline-none"
                  >
                    {(annexablePlanets.length > 0 ? annexablePlanets : catalog.planets).map((p) => {
                      const ctrl = getEffectivePlanetController(state, p.id, catalog);
                      const ctrlFac = getFactionById(catalog, ctrl);
                      return (
                        <option key={p.id} value={p.id}>
                          {p.name} ({ctrlFac?.shortName ?? ctrl})
                        </option>
                      );
                    })}
                  </select>
                  <p className="text-[11px] text-[#94A3B8] leading-tight">
                    Used by System Annexation / Liberation directive (Tier 5+).
                  </p>
                </div>

                <div className="rounded-lg border border-[#243449] bg-[#101824] p-2.5 space-y-1">
                  <label
                    htmlFor="divergence-scenario-select"
                    className="block font-mono-tabular text-[10px] uppercase tracking-wider text-[#38BDF8]"
                  >
                    Sovereign Throne Blueprint (Tier 12+)
                  </label>
                  <select
                    id="divergence-scenario-select"
                    data-testid="divergence-scenario-select"
                    value={activeScenarioId}
                    onChange={(e) => setSelectedScenarioId(e.target.value)}
                    className="min-h-[44px] w-full rounded-md border border-[#2C3A4F] bg-[#0B1018] px-2.5 py-2 text-xs text-white focus:border-[#38BDF8] focus:outline-none"
                  >
                    {divergenceScenarios.map((sc) => (
                      <option key={sc.id} value={sc.id}>
                        {sc.name} (Salary ×{sc.salaryMultiplier.toFixed(2)})
                      </option>
                    ))}
                  </select>
                  {activeScenario && (
                    <p className="text-[11px] text-[#BAE6FD] leading-tight">
                      Crisis: {activeScenario.crisisVector}
                    </p>
                  )}
                </div>
              </div>
            )}

            <div
              data-testid="sovereignty-tier-actions-grid"
              className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3"
            >
              {filteredSovereigntyActions.map((item) => {
                const isMythic = item.actionSource === 'mythic' && Boolean(item.mythicActionId);
                const isDynasty = item.actionSource === 'dynasty';
                const isSupremeDecree = !isMythic && !isDynasty && item.id === 'supreme_decree';
                const effectiveCost =
                  isSupremeDecree && activeDoctrine
                    ? activeDoctrine.enactmentCostCredits
                    : item.costCredits;
                const effectiveOdds =
                  isSupremeDecree && activeDoctrine
                    ? activeDoctrine.ratificationOdds
                    : item.successChance;
                const doctrineReady =
                  !isSupremeDecree ||
                  (Boolean(activeDoctrine?.unlocked) &&
                    doctrineCabinet.cooldownRemainingYears === 0 &&
                    (!doctrineCabinet.isFull || Boolean(activeReplaceDecreeId)));
                const canAfford = state.credits >= effectiveCost;
                const canExecuteNow = isDynasty
                  ? Boolean(currentJob) && item.unlocked
                  : isMythic
                    ? Boolean(currentJob) && item.unlocked && !dutyDisabled && canAfford && !item.usedThisYear
                    : Boolean(currentJob) &&
                      item.unlocked &&
                      !dutyDisabled &&
                      canAfford &&
                      doctrineReady;
                return (
                  <div
                    key={item.id}
                    data-testid={`sovereignty-action-card-${item.id}`}
                    className={`flex flex-col justify-between rounded-lg border p-2.5 transition ${
                      item.unlocked
                        ? 'border-[#2B3B4E] bg-[#131B26]'
                        : 'border-[#1B2330] bg-[#0B0F16] opacity-65'
                    }`}
                  >
                    <div>
                      <div className="flex flex-wrap items-center justify-between gap-1.5">
                        <div className="flex items-center gap-1.5">
                          <span
                            className={`rounded px-1.5 py-0.5 font-mono-tabular text-[10px] font-bold uppercase ${
                              item.unlocked
                                ? 'border border-[#E0A43E]/40 bg-[#E0A43E]/15 text-[#E0A43E]'
                                : 'border border-[#253142] bg-[#151C26] text-[#64748B]'
                            }`}
                          >
                            {item.tierRoman}+
                          </span>
                          <span className="rounded bg-[#1A2330] px-1.5 py-0.5 font-mono-tabular text-[10px] text-[#94A3B8]">
                            {item.categoryLabel}
                          </span>
                        </div>

                        {item.unlocked ? (
                          <span className="rounded bg-[#4EBA87]/15 px-1.5 py-0.5 font-mono-tabular text-[10px] font-bold uppercase text-[#4EBA87]">
                            {item.unlockedBySupremeOverride ? 'Supreme Access' : 'Unlocked'}
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded bg-[#D65A5A]/15 px-1.5 py-0.5 font-mono-tabular text-[10px] font-semibold text-[#D65A5A]">
                            <Lock className="h-2.5 w-2.5" />
                            {item.tierRoman} Req
                          </span>
                        )}
                      </div>

                      <div className="mt-1.5 text-xs font-bold text-white">{item.title}</div>
                      <div className="mt-0.5 line-clamp-2 text-[11px] text-[#8C9BAE]">
                        {item.subtitle}
                      </div>
                    </div>

                    <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-[#1D2634] pt-2">
                      <div className="font-mono-tabular text-[10px] text-[#94A3B8]">
                        <span className="text-[#38BDF8]">+{item.factionPowerShift}% Hegemony</span>
                        {' · '}
                        <span>
                          {effectiveCost > 0
                            ? `${effectiveCost.toLocaleString()} cr`
                            : `+${item.rewardCredits.toLocaleString()} cr`}
                        </span>
                      </div>

                      {item.unlocked && currentJob ? (
                        <button
                          type="button"
                          data-testid={`sovereignty-quick-exec-${item.id}`}
                          disabled={!canExecuteNow}
                          onClick={() => {
                            if (isDynasty) {
                              setActiveSubTab('supremacy');
                              return;
                            }
                            if (isMythic && item.mythicActionId) {
                              handleMythicAction(item.mythicActionId);
                              return;
                            }
                            onExecuteDirective((item.directiveId ?? item.id) as GalacticDirectiveId, {
                              targetPlanetId:
                                item.id === 'annex_planet' ? activeAnnexPlanetId : undefined,
                              doctrineId: isSupremeDecree ? activeDoctrineId : undefined,
                              replaceDecreeId:
                                isSupremeDecree && doctrineCabinet.isFull
                                  ? activeReplaceDecreeId
                                  : undefined,
                              scenarioId:
                                item.id === 'diverge_timeline' ? activeScenarioId : undefined,
                            });
                          }}
                          className="min-h-[44px] rounded border border-[#E0A43E]/50 bg-[#E0A43E]/15 px-2.5 py-1 font-mono-tabular text-[10px] font-bold text-[#E0A43E] hover:bg-[#E0A43E] hover:text-[#090D12] disabled:cursor-not-allowed disabled:opacity-40"
                        >
                          {isDynasty
                            ? item.enacted
                              ? 'Manage Laws'
                              : 'Enact in Supremacy'
                            : isMythic
                              ? item.usedThisYear
                                ? 'Enacted'
                                : 'Authorize (100%)'
                              : isSupremeDecree && doctrineCabinet.cooldownRemainingYears > 0
                                ? `CD ${doctrineCabinet.cooldownRemainingYears}y`
                                : `Authorize (${effectiveOdds}%)`}
                        </button>
                      ) : (
                        <span className="font-mono-tabular text-[10px] text-[#64748B]">
                          {item.impactScaleLabel}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </CollapsibleSection>
      )}

      {/* SUPREMACY TAB (Apex & Galaxy: 7-Echelon Matrix I–VII, Tier 16–20 Prerogatives, Dynastic Succession Laws, Mythic Powers XIII–XX & Crisis War Room) */}
      {activeSubTab === 'supremacy' && (
      <CollapsibleSection
        testId="supremacy-summary-section"
        title="Supremacy — Apex & Galaxy"
        subtitle={`Echelon ${sovereigntySummary.sovereigntyRoman}: ${sovereigntySummary.sovereigntyTitle} · ${sovereigntySummary.jobTitle} (Tier ${sovereigntySummary.rankTierRoman}/XX)`}
        meta={`Echelon ${sovereigntySummary.sovereigntyLevel}/7 · ${sovereigntySummary.impactPct}% Impact`}
        icon={<Crown className="h-4 w-4 text-[#E0A43E]" />}
        open={openSupremacy}
        onToggle={toggleSupremacy}
      >
        <div className="space-y-4" data-testid="supremacy-visual-summary">
          {/* Top Supremacy Level Banner & 4 Telemetry Cards */}
          <div className="rounded-xl border border-[#2C3A4E] bg-gradient-to-br from-[#141D29] via-[#111722] to-[#0D121A] p-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1 font-mono-tabular text-[11px]">
                  <span className="inline-flex items-center gap-1.5 font-bold uppercase tracking-wider text-[#E0A43E]">
                    <Crown className="h-3.5 w-3.5 shrink-0" />
                    Sovereignty Level {sovereigntySummary.sovereigntyLevel}/7 · Echelon {sovereigntySummary.sovereigntyRoman}
                  </span>
                  <span className="text-[#475569]">·</span>
                  <span className="text-[#94A3B8]">{sovereigntySummary.trackTitle}</span>
                  {sovereigntySummary.isSupreme && (
                    <>
                      <span className="text-[#475569]">·</span>
                      <span
                        data-testid="sovereignty-supreme-badge"
                        className="inline-flex items-center gap-1 font-bold uppercase tracking-wider text-[#38BDF8]"
                      >
                        <Sparkles className="h-3 w-3 shrink-0" />
                        Supreme Office ({sovereigntySummary.unlockedCount}/{sovereigntySummary.totalDirectives} Access)
                      </span>
                    </>
                  )}
                </div>
                <h4
                  data-testid="sovereignty-level-title"
                  className="mt-2 font-display text-lg font-bold tracking-wide text-white"
                >
                  {sovereigntySummary.sovereigntyTitle}
                </h4>
                <p className="mt-0.5 text-xs text-[#94A3B8]">
                  {sovereigntySummary.sovereigntySubtitle}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="rounded-lg border border-[#E0A43E]/40 bg-[#0D1219] px-3 py-2 text-right">
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-[#8C9BAE]">
                    Active Rank Tier
                  </div>
                  <div
                    data-testid="sovereignty-active-tier"
                    className="font-mono-tabular text-base font-bold text-[#E0A43E]"
                  >
                    Tier {sovereigntySummary.rankTierRoman} ({sovereigntySummary.rankTier}/{sovereigntySummary.maxTrackTier})
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveSubTab('sovereignty')}
                  className="min-h-[44px] rounded-lg border border-[#2C3E55] bg-[#0D141E] px-3 py-2 text-xs font-semibold text-[#CBD5E1] hover:border-[#E0A43E] hover:text-white inline-flex items-center gap-1.5 whitespace-nowrap"
                >
                  <ShieldCheck className="h-3.5 w-3.5 text-[#E0A43E] shrink-0" />
                  <span>Cabinet</span>
                </button>
              </div>
            </div>

            <div className="mt-3.5 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-lg border border-[#222D3D] bg-[#0D1219]/90 p-2.5">
                <div className="flex items-center justify-between text-[11px] text-[#8C9BAE]">
                  <span>Galactic Impact Rating</span>
                  <span className="font-mono-tabular font-bold text-[#E0A43E]">
                    {sovereigntySummary.impactPct}%
                  </span>
                </div>
                <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-[#1A222E]">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[#E0A43E] to-[#38BDF8] transition-all duration-300"
                    style={{ width: `${Math.max(4, sovereigntySummary.impactPct)}%` }}
                  />
                </div>
                <div className="mt-1 text-[10px] text-[#64748B]">
                  {tierAuthority.scopeLabel}
                </div>
              </div>

              <div className="rounded-lg border border-[#222D3D] bg-[#0D1219]/90 p-2.5">
                <div className="flex items-center justify-between text-[11px] text-[#8C9BAE]">
                  <span>Faction Hegemony</span>
                  <span className="font-mono-tabular font-bold text-[#4EBA87]">
                    {sovereigntySummary.factionHegemonyPct}%
                  </span>
                </div>
                <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-[#1A222E]">
                  <div
                    className="h-full rounded-full bg-[#4EBA87] transition-all duration-300"
                    style={{ width: `${Math.max(4, sovereigntySummary.factionHegemonyPct)}%` }}
                  />
                </div>
                <div className="mt-1 text-[10px] text-[#64748B]">
                  {currentFaction?.name ?? 'Current Faction'} Sector Control
                </div>
              </div>

              <div className="rounded-lg border border-[#222D3D] bg-[#0D1219]/90 p-2.5">
                <div className="flex items-center justify-between text-[11px] text-[#8C9BAE]">
                  <span>Directives Unlocked</span>
                  <span className="font-mono-tabular font-bold text-[#38BDF8]">
                    {Math.round((sovereigntySummary.unlockedCount / sovereigntySummary.totalDirectives) * 100)}%
                  </span>
                </div>
                <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-[#1A222E]">
                  <div
                    className="h-full rounded-full bg-[#38BDF8] transition-all duration-300"
                    style={{
                      width: `${Math.max(
                        4,
                        Math.round(
                          (sovereigntySummary.unlockedCount / sovereigntySummary.totalDirectives) * 100
                        )
                      )}%`,
                    }}
                  />
                </div>
                <div className="mt-1 text-[10px] text-[#64748B]">
                  Effective Authority Tier {sovereigntySummary.effectiveAuthorityTier}/20
                </div>
              </div>

              <div className="rounded-lg border border-[#222D3D] bg-[#0D1219]/90 p-2.5">
                <div className="text-[11px] text-[#8C9BAE]">Next Rank Tier Unlock</div>
                {sovereigntySummary.nextUnlockTier ? (
                  <>
                    <div className="mt-0.5 font-mono-tabular text-xs font-bold text-[#E0A43E]">
                      Tier {sovereigntySummary.nextUnlockTierRoman} (+{sovereigntySummary.nextUnlockActions.length} Action{sovereigntySummary.nextUnlockActions.length === 1 ? '' : 's'})
                    </div>
                    <div className="mt-0.5 truncate text-[10px] text-[#CBD5E1]">
                      {sovereigntySummary.nextUnlockActions.join(' · ')}
                    </div>
                  </>
                ) : (
                  <>
                    <div className="mt-0.5 font-mono-tabular text-xs font-bold text-[#4EBA87]">
                      Maximum Sovereignty Reached
                    </div>
                    <div className="mt-0.5 text-[10px] text-[#CBD5E1]">
                      All 20 Tiers &amp; 7 Echelons Unlocked
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>

          {/* Tier 16–20 Apex & Cosmic Sovereignty Job Ladder */}
          {apexJobLadder.length > 0 && (
            <div
              data-testid="supremacy-apex-job-ladder"
              className="rounded-xl border border-[#E0A43E]/40 bg-[#0B121C] p-4 space-y-3"
            >
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <div>
                  <div className="inline-flex items-center gap-1.5 font-mono-tabular text-xs font-bold text-[#F4D18C]">
                    <Crown className="w-4 h-4 text-[#E0A43E] shrink-0" aria-hidden="true" />
                    <span>Tier XVI–XX Apex Career Ladder</span>
                  </div>
                  <p className="text-xs text-[#94A3B8] mt-0.5">
                    Ascend from Sector Hegemon (Tier XVI) to Eternal Cosmic Sovereign (Tier XX) along your{' '}
                    {currentFaction?.name ?? state.factionId} command lineage.
                  </p>
                </div>
                <span className="font-mono-tabular text-[11px] text-[#7DD3FC]">
                  Current: Tier {sovereigntySummary.rankTierRoman} ({sovereigntySummary.rankTier}/20)
                </span>
              </div>

              <div className="space-y-2.5">
                {apexJobLadder.map((step) => {
                  const effectiveSalary = getEffectiveJobSalaryWithTempEvent(
                    step.job.salary,
                    state
                  );
                  const isCurrent = step.status === 'current';
                  const isCompleted = step.status === 'completed';
                  const isReady = step.status === 'next_eligible';
                  const isNextLocked = step.status === 'next_locked';
                  const cardClasses = isCurrent
                    ? 'border-[#E0A43E] bg-[#1C160E]/90'
                    : isReady
                      ? 'border-[#4EBA87] bg-[#0F231B]/90'
                      : isCompleted
                        ? 'border-[#38BDF8]/45 bg-[#0D1A28]/85'
                        : 'border-[#212E40] bg-[#0A1018]/90';
                  const statusLabel = isCurrent
                    ? 'Active Office'
                    : isCompleted
                      ? 'Surpassed'
                      : isReady
                        ? 'Promotion Ready'
                        : isNextLocked
                          ? 'Next Rank'
                          : 'Locked Tier';
                  const statusClass = isCurrent
                    ? 'text-[#F4D18C]'
                    : isReady
                      ? 'text-[#6EE7B7]'
                      : isCompleted
                        ? 'text-[#7DD3FC]'
                        : 'text-[#8C9BAE]';

                  return (
                    <div
                      key={step.job.id}
                      data-testid={`apex-ladder-tier-${step.tier}`}
                      className={`rounded-xl border p-3.5 space-y-2 transition-colors ${cardClasses}`}
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="min-w-0 space-y-0.5">
                          <div className="font-mono-tabular text-[11px] flex flex-wrap items-center gap-x-2 gap-y-0.5">
                            <span className="font-bold text-[#E0A43E]">
                              Tier {step.roman} ({step.tier}/20)
                            </span>
                            <span className="text-[#475569]" aria-hidden="true">·</span>
                            <span className={`font-semibold ${statusClass}`}>{statusLabel}</span>
                            <span className="text-[#475569]" aria-hidden="true">·</span>
                            <span className="text-[#94A3B8]">{step.job.rankLabel}</span>
                          </div>
                          <h5 className="font-display text-base sm:text-lg font-bold tracking-wide text-white leading-snug">
                            {step.job.title}
                          </h5>
                        </div>
                        <div className="text-right font-mono-tabular shrink-0">
                          <div className="text-sm font-bold text-[#6EE7B7]">
                            {effectiveSalary.toLocaleString()} cr/yr
                          </div>
                          <div className="text-[10px] text-[#8C9BAE]">
                            {step.tier >= 18 ? 'Echelon VII' : 'Echelon VI'}
                          </div>
                        </div>
                      </div>

                      <p className="text-xs text-[#CBD5E1] leading-relaxed">
                        {step.job.description}
                      </p>

                      <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-white/[0.06]">
                        <span className="font-mono-tabular text-[11px] text-[#9FB0C3]">
                          Requirements: {step.requiredStatsSummary}
                        </span>
                        {step.eligibleToPromote && (
                          <button
                            type="button"
                            disabled={dutyDisabled}
                            data-testid={`apex-ladder-promote-${step.job.id}`}
                            onClick={() => onPromote(step.job.id)}
                            className="min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#E0A43E] px-3.5 text-xs font-bold text-[#090D12] hover:bg-[#EBBA61] disabled:opacity-45 whitespace-nowrap"
                          >
                            <span>Promote to Tier {step.roman}</span>
                            <ChevronRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          </button>
                        )}
                      </div>

                      {isNextLocked && step.unmetReasons.length > 0 && (
                        <div className="font-mono-tabular text-[11px] text-[#FCA5A5]">
                          Remaining: {step.unmetReasons.slice(0, 2).join(' · ')}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* All-Faction Era Tier XVI–XX Apex Ladder Explorer */}
          {allFactionApexLadders.length > 0 && (
            <div
              data-testid="supremacy-era-apex-explorer"
              className="rounded-xl border border-[#222D3D] bg-[#0B111B] p-4 space-y-3"
            >
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <div>
                  <div className="font-mono-tabular text-xs font-bold text-[#CBD5E1]">
                    Era Tier XVI–XX Faction Apex Explorer ({allFactionApexLadders.length} Paths)
                  </div>
                  <p className="text-xs text-[#8C9BAE] mt-0.5">
                    Inspect every faction&apos;s Echelon VI–VII apex progression in this era, including Sovereign Command, Force Orders, and Shadow Vigo Syndicates.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveSubTab('syndicate')}
                  className="min-h-[40px] inline-flex items-center gap-1.5 rounded-lg border border-[#E07A3E]/45 bg-[#E07A3E]/12 px-3 text-xs font-semibold text-[#FDBA74] hover:bg-[#E07A3E] hover:text-[#090D12] whitespace-nowrap"
                >
                  <Route className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>Open Syndicate Routes</span>
                </button>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {allFactionApexLadders.map((group) => {
                  const key = `${group.factionId}:${group.trackLabel}`;
                  const active =
                    apexExplorerKey === key ||
                    (apexExplorerKey === 'mine' && group === allFactionApexLadders[0]);
                  return (
                    <button
                      key={key}
                      type="button"
                      data-testid={`apex-explorer-filter-${group.factionId}`}
                      onClick={() => setApexExplorerKey(key)}
                      className={`min-h-[40px] rounded-lg px-3 text-xs font-semibold transition-colors whitespace-nowrap ${
                        active
                          ? 'bg-[#E0A43E] text-[#090D12]'
                          : 'border border-[#243245] bg-[#111927] text-[#CBD5E1] hover:border-[#E0A43E]/60 hover:text-white'
                      }`}
                    >
                      {group.factionShortName} · {group.trackLabel}
                    </button>
                  );
                })}
              </div>

              {(() => {
                const selectedGroup =
                  allFactionApexLadders.find(
                    (g) => `${g.factionId}:${g.trackLabel}` === apexExplorerKey
                  ) ?? allFactionApexLadders[0];
                if (!selectedGroup) return null;
                return (
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-5">
                    {selectedGroup.steps.map((step) => (
                      <div
                        key={step.job.id}
                        className={`rounded-lg border p-2.5 space-y-1 ${
                          step.isCurrent
                            ? 'border-[#E0A43E] bg-[#E0A43E]/12'
                            : step.isEligibleNext
                              ? 'border-[#4EBA87]/70 bg-[#4EBA87]/10'
                              : 'border-[#1E2A3A] bg-[#0F1622]'
                        }`}
                      >
                        <div className="font-mono-tabular text-[10px] font-bold text-[#E0A43E]">
                          Tier {step.roman} · {step.tier >= 18 ? 'Ech VII' : 'Ech VI'}
                        </div>
                        <div className="text-xs font-bold text-white leading-snug">
                          {step.job.title}
                        </div>
                        <div className="font-mono-tabular text-[11px] text-[#6EE7B7]">
                          {step.job.salary.toLocaleString()} cr/yr
                        </div>
                        <div className="font-mono-tabular text-[10px] text-[#8C9BAE]">
                          {step.requiredStatsSummary}
                        </div>
                      </div>
                    ))}
                  </div>
                );
              })()}
            </div>
          )}

          {/* 7-Stage Sovereignty Echelon Matrix (Tiers I–XX) */}
          <div>
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[#94A3B8]">
                7-Echelon Sovereignty Matrix (Tiers I–XX)
              </span>
              <span className="font-mono-tabular text-[11px] text-[#64748B]">
                Echelon V (Tier XII–XV) · VI (XVI–XVII Superweapons) · VII (XVIII–XX Eternal Hegemony)
              </span>
            </div>
            <div
              data-testid="sovereignty-echelon-ladder"
              className="grid grid-cols-1 gap-2.5 sm:grid-cols-2"
            >
              {sovereigntySummary.echelons.map((echelon) => {
                const isActive = echelon.status === 'active';
                const isUnlocked = echelon.status === 'unlocked' || isActive;
                const isApexSeventh = echelon.echelon === 7;
                return (
                  <div
                    key={echelon.echelon}
                    data-testid={`sovereignty-echelon-${echelon.echelon}`}
                    className={`min-w-0 rounded-lg border p-3 transition ${
                      isApexSeventh ? 'sm:col-span-2' : ''
                    } ${
                      isActive
                        ? 'border-[#E0A43E] bg-[#E0A43E]/12 shadow-[0_0_16px_rgba(224,164,62,0.12)]'
                        : isUnlocked
                          ? 'border-[#4EBA87]/45 bg-[#101923]'
                          : 'border-[#1E2734] bg-[#0B0F15] opacity-70'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`font-mono-tabular text-[11px] font-bold uppercase ${
                          isActive
                            ? 'text-[#E0A43E]'
                            : isUnlocked
                              ? 'text-[#4EBA87]'
                              : 'text-[#64748B]'
                        }`}
                      >
                        Echelon {echelon.roman}
                      </span>
                      <span
                        className={`shrink-0 rounded px-1.5 py-0.5 font-mono-tabular text-[9px] font-bold uppercase ${
                          isActive
                            ? 'bg-[#E0A43E]/20 text-[#E0A43E]'
                            : isUnlocked
                              ? 'bg-[#4EBA87]/15 text-[#4EBA87]'
                              : 'bg-[#1A222E] text-[#64748B]'
                        }`}
                      >
                        {isActive ? 'Current' : isUnlocked ? 'Unlocked' : 'Locked'}
                      </span>
                    </div>
                    <div className="mt-1 text-xs font-bold text-white">{echelon.title}</div>
                    <div className="mt-0.5 font-mono-tabular text-[10px] text-[#8C9BAE]">
                      {echelon.tierRangeLabel} · {echelon.impactRangeLabel}
                    </div>
                    <div
                      className={`mt-2 border-t border-[#1F2937] pt-1.5 ${
                        isApexSeventh
                          ? 'grid grid-cols-1 sm:grid-cols-3 gap-1.5'
                          : 'space-y-1'
                      }`}
                    >
                      {echelon.unlockedActions.map((actName, idx) => (
                        <div
                          key={idx}
                          className="flex items-center gap-1.5 text-[11px] text-[#CBD5E1]"
                        >
                          <span
                            className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                              isActive
                                ? 'bg-[#E0A43E]'
                                : isUnlocked
                                  ? 'bg-[#4EBA87]'
                                  : 'bg-[#475569]'
                            }`}
                          />
                          <span className="leading-snug">{actName}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Consolidated Regime Stability & Galaxy Control War Room */}
          <div
            data-testid="sovereignty-war-room"
            className="rounded-xl border border-[#2C3A4E] bg-[#0B111A] p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
          >
            <div className="space-y-1 min-w-0">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-semibold text-white">
                <span>Regime Stability &amp; Galaxy Control War Room</span>
                <span className="text-[#475569]" aria-hidden="true">·</span>
                <span className="font-mono-tabular text-[#4EBA87]">
                  {regimeStability.controlledPlanetsCount}/{regimeStability.totalPlanetsCount} Worlds Controlled
                </span>
              </div>
              <div className="font-mono-tabular text-[11px] text-[#94A3B8] flex flex-wrap items-center gap-x-2 gap-y-1">
                <span>
                  Status:{' '}
                  <strong className="text-[#F4D18C]">
                    {regimeStability.isSupremeSovereign
                      ? 'Supreme Sovereign Throne'
                      : regimeStability.isPreservedRegime
                        ? 'Preserved Faction Regime'
                        : 'Canonical Era Trajectory'}
                  </strong>
                </span>
                <span aria-hidden="true">·</span>
                <span>Hegemony {regimeStability.hegemonyPct}%</span>
                <span aria-hidden="true">·</span>
                <span>{regimeStability.activePoliciesCount} Active Policies</span>
              </div>
            </div>

            {onCommitExpansionState && (
              <button
                type="button"
                data-testid="fortify-sector-stability-btn"
                disabled={
                  !regimeStability.canFortifySector ||
                  dutyDisabled ||
                  state.credits < regimeStability.fortifyCost
                }
                onClick={handleFortifySectorStability}
                className={`min-h-[44px] px-3.5 rounded-lg text-xs font-bold whitespace-nowrap shrink-0 transition-colors ${
                  regimeStability.canFortifySector
                    ? 'bg-[#E0A43E] text-[#0B0F14] hover:bg-[#EBBA61] disabled:opacity-45'
                    : 'border border-[#253142] bg-[#141C28] text-[#64748B] cursor-not-allowed'
                }`}
              >
                {regimeStability.canFortifySector
                  ? `Fortify Sector (${regimeStability.fortifyCost.toLocaleString()} cr)`
                  : 'Sector Fortify (Tier VI+)'}
              </button>
            )}
          </div>

          {/* Diplomatic Summit & Treaty Negotiation Chamber (High-Ranking Political & Senatorial Careers) */}
          {onSelectAction && (
            <div
              data-testid="career-sovereignty-summit-launcher"
              className="rounded-xl border border-[#2A3B52] bg-[#0C1420] p-4 flex flex-wrap items-center justify-between gap-3"
            >
              <div className="min-w-0">
                <div className="font-mono-tabular text-[11px] text-[#E0A43E]">
                  High Political &amp; Senatorial Statecraft ·{' '}
                  {state.diplomaticSummitState?.activeTreaties.length ?? 0} Active Treaties
                </div>
                <div className="text-sm font-bold text-white mt-0.5">
                  Diplomatic Summit &amp; Treaty Negotiations
                </div>
                <p className="text-xs text-[#94A3B8] mt-0.5">
                  Host multi-round interstellar summits, counter floor crises, and ratify binding
                  trade, security, and sovereignty accords.
                </p>
              </div>
              <button
                type="button"
                data-testid="career-open-diplomatic-summit-btn"
                onClick={() => onSelectAction('diplomatic_summit')}
                className="min-h-[44px] px-4 rounded-lg bg-[#E0A43E] text-xs font-bold text-[#090D12] hover:bg-[#EBBA61] whitespace-nowrap shrink-0 transition-colors"
              >
                Open Summit Chamber
              </button>
            </div>
          )}

          {/* Sovereign Statecraft Prerogatives (10 Actions across Echelons I–VII, Tiers 1–20) */}
          {onCommitExpansionState && (
            <SovereigntyStatecraftDeck
              options={statecraftOptions}
              credits={state.credits}
              actionsRemaining={state.actionsRemaining}
              disabled={dutyDisabled}
              onExecute={handleExecuteStatecraftAction}
            />
          )}

          {/* Tier XVIII–XX Dynastic Succession Laws & Automatic Heir Investiture */}
          {onCommitExpansionState && (
            <div
              data-testid="dynastic-succession-laws-panel"
              className="rounded-xl border border-[#38BDF8]/40 bg-[#0C1420] p-4 space-y-3"
            >
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <div>
                  <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#7DD3FC]">
                    <Scale className="w-4 h-4 text-[#E0A43E] shrink-0" aria-hidden="true" />
                    Dynastic Succession Laws &amp; Automatic Heir Investiture (Tier XVIII–XX)
                  </div>
                  <p className="text-[11px] text-[#94A3B8] mt-0.5">
                    Reaching Tier XVIII+ automatically invests heirs at Tier VIII+ (Tier X+ at Tier XX). Ratify a Constitutional Succession Law below to guarantee up to Tier XII heir standing and Dynasty Vault protection.
                  </p>
                </div>
                <span className="font-mono-tabular text-[11px] text-[#E0A43E]">
                  Active Law:{' '}
                  <strong>
                    {dynastyLaws.find((l) => l.enacted)?.title ??
                      (tierAuthority.rankTier >= 20
                        ? 'Auto Tier X Floor'
                        : tierAuthority.rankTier >= 18
                          ? 'Auto Tier VIII Floor'
                          : 'Unenacted (Tier XVIII+)')}
                  </strong>
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                {dynastyLaws.map((law) => {
                  const canEnact =
                    law.unlocked &&
                    !law.enacted &&
                    state.alive &&
                    !state.prison &&
                    state.credits >= law.costCredits;
                  return (
                    <div
                      key={law.id}
                      data-testid={`dynasty-law-card-${law.id}`}
                      className={`rounded-xl border p-3 flex flex-col justify-between gap-2.5 ${
                        law.enacted
                          ? 'border-[#4EBA87] bg-[#102019]'
                          : law.unlocked
                            ? 'border-[#2B3E56] bg-[#101824]'
                            : 'border-[#1E2734] bg-[#0B1017] opacity-75'
                      }`}
                    >
                      <div className="space-y-1">
                        <div className="flex items-baseline justify-between gap-2">
                          <span className="text-xs font-bold text-white">{law.title}</span>
                          <span className="font-mono-tabular text-[10px] font-bold text-[#E0A43E] shrink-0">
                            Tier {law.tierRoman}+
                          </span>
                        </div>
                        <p className="text-[11px] text-[#9FB0C3] leading-snug">{law.subtitle}</p>
                        <div className="font-mono-tabular text-[10px] text-[#7DD3FC]">
                          {law.statAffinityLabel} · +{law.inheritanceVaultBonusPct}% Vault Protection
                        </div>
                      </div>
                      <button
                        type="button"
                        data-testid={`enact-dynasty-law-${law.id}`}
                        disabled={!canEnact}
                        onClick={() => handleEnactDynastyLaw(law.id)}
                        className={`min-h-[44px] w-full rounded-lg px-3 text-xs font-bold transition-colors ${
                          law.enacted
                            ? 'border border-[#4EBA87]/60 bg-[#143025] text-[#86EFAC] cursor-default'
                            : canEnact
                              ? 'bg-[#38BDF8] text-[#081018] hover:bg-[#7DD3FC]'
                              : 'bg-[#17202C] text-[#64748B] cursor-not-allowed'
                        }`}
                      >
                        {law.enacted
                          ? `Enacted · Auto Tier ${law.guaranteedHeirTier} Heir`
                          : !law.unlocked
                            ? law.lockReason ?? `Requires Tier ${law.tierRoman}`
                            : state.credits < law.costCredits
                              ? `Need ${law.costCredits.toLocaleString()} cr`
                              : `Ratify Law (${law.costCredits.toLocaleString()} cr)`}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Tier XIII–XX Mythic & Transcendent Sovereign Powers */}
          {onCommitExpansionState && tierAuthority.rankTier >= 10 && (
            <div
              data-testid="mythic-sovereign-powers"
              className="rounded-xl border border-[#E0A43E]/40 bg-[#141410] p-4 space-y-3"
            >
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <span className="text-xs font-bold text-[#F4D18C]">
                  Mythic &amp; Transcendent Sovereign Powers (Tier XIII–XX)
                </span>
                <span className="font-mono-tabular text-[11px] text-[#94A3B8]">
                  Current Rank: Tier {tierAuthority.rankTier}/20
                </span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {mythicActions.map((act) => {
                  const disabled =
                    !act.unlocked ||
                    act.usedThisYear ||
                    !state.alive ||
                    Boolean(state.prison) ||
                    state.actionsRemaining <= 0 ||
                    state.credits < act.costCredits;
                  return (
                    <div
                      key={act.id}
                      data-testid={`mythic-power-card-${act.id}`}
                      className="rounded-lg border border-[#2C2A1E] bg-[#0E1014] p-3 flex flex-col justify-between gap-2.5"
                    >
                      <div className="space-y-1">
                        <div className="flex items-baseline justify-between gap-1">
                          <span className="text-xs font-semibold text-white">{act.title}</span>
                          <span className="font-mono-tabular text-[10px] text-[#E0A43E]">
                            Tier {act.tierRoman}
                          </span>
                        </div>
                        <p className="text-[11px] text-[#9FB0C3] leading-snug">{act.subtitle}</p>
                        <div className="font-mono-tabular text-[10px] text-[#7DD3FC]">
                          {act.rewardSummary}
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={disabled}
                        onClick={() => handleMythicAction(act.id)}
                        className="min-h-[44px] w-full rounded-lg bg-[#E0A43E] px-3 text-xs font-bold text-[#0B0F14] hover:bg-[#EBBA61] disabled:bg-[#1A212B] disabled:text-[#64748B]"
                      >
                        {act.usedThisYear
                          ? 'Enacted This Year'
                          : !act.unlocked
                            ? act.lockReason ?? `Requires Tier ${act.tierRoman}`
                            : `Enact (${act.costCredits.toLocaleString()} cr)`}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Active Divergent Timeline / Preserved Regime Banner & Playable 3-Stage Crisis Campaign */}
          {galacticState.activeAlternateEra && (
            <div
              data-testid="career-alternate-era-banner"
              className={`rounded-xl border px-4 py-3.5 space-y-2.5 ${
                galacticState.activeAlternateEra.sovereignClaimed === false
                  ? 'border-[#E0A43E]/55 bg-[#1C160E]'
                  : 'border-[#38BDF8]/50 bg-[#0F2234]'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span
                  className={`inline-flex items-center gap-1.5 font-mono-tabular text-[11px] font-bold uppercase tracking-wider ${
                    galacticState.activeAlternateEra.sovereignClaimed === false
                      ? 'text-[#F4D18C]'
                      : 'text-[#38BDF8]'
                  }`}
                >
                  {galacticState.activeAlternateEra.sovereignClaimed === false ? (
                    <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                  ) : (
                    <GitBranch className="w-3.5 h-3.5 shrink-0" />
                  )}
                  {galacticState.activeAlternateEra.sovereignClaimed === false
                    ? `Preserved Faction Regime: ${galacticState.activeAlternateEra.name}`
                    : `Active Alternate Era: ${galacticState.activeAlternateEra.name}`}
                </span>
                <span className="font-mono-tabular text-[11px] text-[#F4D18C]">
                  {galacticState.activeAlternateEra.sovereignClaimed === false
                    ? `Tier XII+ Required for Throne (Current: Tier ${tierAuthority.rankTier})`
                    : `Divergence ×${galacticState.divergenceCount} · Salary ×${galacticState.activeAlternateEra.salaryMultiplier.toFixed(2)}`}
                </span>
              </div>
              <p className="text-xs text-[#BAE6FD] leading-snug">
                {galacticState.activeAlternateEra.loreTradition} — Active Crisis Vector:{' '}
                <strong>{galacticState.activeAlternateEra.crisisVector}</strong>.
              </p>

              {onCommitExpansionState &&
                (() => {
                  const campaign = galacticState.activeAlternateEra!.crisisCampaign ?? {
                    stage: 0 as const,
                    maxStages: 3 as const,
                    status: 'active' as const,
                    stageLog: [],
                  };
                  const nextStage = campaign.stage + 1;
                  const stageCost = nextStage === 1 ? 4500 : nextStage === 2 ? 7500 : 12000;
                  const busy = !state.alive || Boolean(state.prison) || state.actionsRemaining <= 0;
                  return (
                    <div
                      data-testid="alternate-era-crisis-campaign"
                      className="rounded-lg border border-[#24435E] bg-[#0B1724] p-3 space-y-2.5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span className="font-semibold text-white">
                          Era Crisis Campaign · Stage {campaign.stage}/{campaign.maxStages}
                        </span>
                        <span
                          className={`font-mono-tabular ${
                            campaign.status === 'resolved' ? 'text-[#4EBA87]' : 'text-[#E0A43E]'
                          }`}
                        >
                          {campaign.status === 'resolved'
                            ? `Resolved · ${campaign.rewardTitle ?? 'Golden Age Secured'}`
                            : `Next Op Cost: ${stageCost.toLocaleString()} cr`}
                        </span>
                      </div>
                      {campaign.status === 'resolved' ? (
                        <p className="text-xs text-[#86EFAC]">
                          {campaign.rewardAssetName} commissioned and recorded in your Hall of Fame legacy.
                        </p>
                      ) : (
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                          <button
                            type="button"
                            disabled={busy || state.credits < stageCost}
                            onClick={() => handleCrisisStrike('military')}
                            className="min-h-[44px] rounded-lg border border-[#5A2D35] bg-[#211318] px-3 text-xs font-semibold text-[#FCA5A5] hover:border-[#F87171] disabled:opacity-40"
                          >
                            Military Strike (CBM)
                          </button>
                          <button
                            type="button"
                            disabled={busy || state.credits < stageCost}
                            onClick={() => handleCrisisStrike('diplomatic')}
                            className="min-h-[44px] rounded-lg border border-[#3B526E] bg-[#122030] px-3 text-xs font-semibold text-[#93C5FD] hover:border-[#38BDF8] disabled:opacity-40"
                          >
                            Coalition Accord (CHR)
                          </button>
                          <button
                            type="button"
                            disabled={busy || state.credits < stageCost}
                            onClick={() => handleCrisisStrike('covert')}
                            className="min-h-[44px] rounded-lg border border-[#4E4224] bg-[#1E190E] px-3 text-xs font-semibold text-[#F4D18C] hover:border-[#E0A43E] disabled:opacity-40"
                          >
                            Covert Sabotage (INT)
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })()}
            </div>
          )}
        </div>
      </CollapsibleSection>
      )}

      {/* SYNDICATE TAB (Underworld & Smuggling: Vigo / Shadow Vigo Ladders & Dynamic Influence-Based Smuggling Route Control) */}
      {activeSubTab === 'syndicate' && (
        <UnderworldSyndicateTab
          state={state}
          catalog={catalog}
          dutyDisabled={dutyDisabled}
          onApplyJob={onApplyJob}
          onPromote={onPromote}
          onCommitExpansionState={onCommitExpansionState}
          onOpenSupremacy={() => setActiveSubTab('supremacy')}
        />
      )}

      {/* Active Assignment Panel, Visual Career Path & Career Milestones */}
      {activeSubTab === 'duty' && (
      <>
      {/* Mobile Career Command Readiness Strip */}
      <div
        data-testid="career-command-strip"
        className="rounded-xl border border-[#223042] bg-[#0D131B]/95 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2.5"
      >
        <div className="font-mono-tabular text-xs text-[#CBD5E1] flex flex-wrap items-center gap-x-2 gap-y-1">
          <span>
            Actions <strong className="text-[#E0A43E]">{state.actionsRemaining}/{state.maxActionsPerYear}</strong>
          </span>
          <span className="text-[#475569]" aria-hidden="true">·</span>
          <span>
            Rank <strong className="text-white">Tier {tierAuthority.rankTier}</strong> ({tierAuthority.impactPct}% Impact)
          </span>
          {eraForecast && !eraForecast.isDivergentTimeline && eraForecast.withinWarningWindow && (
            <>
              <span className="text-[#475569]" aria-hidden="true">·</span>
              <span className="text-[#F4D18C] font-semibold">
                {eraForecast.transitionTitle} in {eraForecast.yearsRemaining} yr{eraForecast.yearsRemaining === 1 ? '' : 's'}
              </span>
            </>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
          {promoCheck.eligible && promoCheck.nextJob ? (
            <button
              type="button"
              disabled={Boolean(state.prison) || !state.alive}
              onClick={() => onPromote(promoCheck.nextJob!.id)}
              className="min-h-[44px] flex-1 sm:flex-none px-3.5 rounded-lg bg-[#4EBA87] text-xs font-bold text-[#0B0F14] hover:bg-[#6EE7B7] disabled:opacity-40 whitespace-nowrap"
            >
              Promote Now: {promoCheck.nextJob.title}
            </button>
          ) : jobOperations.length > 0 ? (
            <button
              type="button"
              disabled={dutyDisabled}
              onClick={() => onExecuteJobOperation(jobOperations[0].id)}
              className="min-h-[44px] flex-1 sm:flex-none px-3.5 rounded-lg border border-[#38BDF8]/55 bg-[#0F2233] text-xs font-semibold text-[#7DD3FC] hover:bg-[#16314A] disabled:opacity-40 whitespace-nowrap"
            >
              Run Routine Op (+{jobOperations[0].meritReward} Merit)
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setActiveSubTab('jobs')}
              className="min-h-[44px] flex-1 sm:flex-none px-3.5 rounded-lg bg-[#E0A43E] text-xs font-bold text-[#0B0F14] hover:bg-[#EBBA61] whitespace-nowrap"
            >
              Open Job Board
            </button>
          )}
        </div>
      </div>

      {/* BitLife Community Overhaul: Salary Renegotiation, Colleagues, Night Uni, Military 2.0 & Politics 2.0 */}
      {onCommitExpansionState && state.age >= 16 && (
        <CollapsibleSection
          id="career-living-overhaul"
          sectionKey="path_career_living_overhaul"
          defaultOpen
          testId="career-living-overhaul-section"
          title="Career Desk 2.0 · Colleagues, Night University & Command"
          subtitle="Renegotiate pay, interact with peers, study nights without quitting, pick Military Specialization, or issue Tier 12+ Regime Decrees"
          icon={<Briefcase className="w-5 h-5 text-[#38BDF8]" aria-hidden="true" />}
        >
          <div className="p-4 sm:p-5 space-y-3">
            <CareerLifeDeskCard
              state={state}
              catalog={catalog}
              onCommitExpansionState={onCommitExpansionState}
            />
            <MilitaryAndRegimeOverhaulCard
              state={state}
              catalog={catalog}
              onCommitExpansionState={onCommitExpansionState}
            />
          </div>
        </CollapsibleSection>
      )}

      {/* Business Owner Portfolio & Venue Operations Hub */}
      {businessPortfolio.isBusinessOwner && (
        <CollapsibleSection
          id="career-business-portfolio"
          sectionKey="path_career_business_portfolio"
          defaultOpen
          testId="business-owner-portfolio-hub"
          title={
            businessPortfolio.isUnderworldFront
              ? 'Business Owner · Underworld Front Operations'
              : 'Business Owner · Cantina & Venue Portfolio'
          }
          subtitle={
            businessPortfolio.isUnderworldFront
              ? 'Your legitimate establishments double as syndicate fronts and unlock ledger heat laundering.'
              : 'Hands-on proprietorship boosts net profit across your Cantinas, Casinos, Drydocks, and Refineries (15% off new deeds).'
          }
          meta={`${businessPortfolio.ownedCount} Venue${businessPortfolio.ownedCount === 1 ? '' : 's'}`}
          metaAccentClass="text-[#D98A2B]"
          icon={<Store className="w-4 h-4 text-[#D98A2B] shrink-0" aria-hidden="true" />}
          borderClass="border-[#3B3021]"
          bgClass="bg-[#111720]"
        >
          <div className="p-4 sm:p-5 space-y-4">
            {onOpenVenues && (
              <div className="flex justify-end">
                <button
                  type="button"
                  data-testid="career-open-venues-btn"
                  onClick={onOpenVenues}
                  className="min-h-[44px] px-4 rounded-lg bg-[#D98A2B] text-xs font-bold text-[#090B0E] hover:bg-[#EBBA61] inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0"
                >
                  <span>
                    {businessPortfolio.ownedCount > 0 ? 'Acquire New Venues' : 'Open First Cantina (15% Off)'}
                  </span>
                  <ArrowUpRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                </button>
              </div>
            )}

          {/* 4 Tabular KPI Readouts */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
            <div className="rounded-xl border border-[#223042] bg-[#0C1219] p-3">
              <div className="text-[11px] text-[#8C9BAE]">Owned Venues</div>
              <div className="font-mono-tabular text-base font-bold text-white mt-0.5">
                {businessPortfolio.ownedCount}
              </div>
              <div className="font-mono-tabular text-[11px] text-[#64748B]">
                {businessPortfolio.shadowFrontCount > 0
                  ? `${businessPortfolio.shadowFrontCount} Shadow Front${businessPortfolio.shadowFrontCount === 1 ? '' : 's'}`
                  : 'Legitimate / High-Roller'}
              </div>
            </div>

            <div className="rounded-xl border border-[#223042] bg-[#0C1219] p-3">
              <div className="text-[11px] text-[#8C9BAE]">Annual Venue Profit</div>
              <div className="font-mono-tabular text-base font-bold text-[#4EBA87] mt-0.5">
                +{businessPortfolio.totalAnnualVenueProfit.toLocaleString()} cr
              </div>
              <div className="font-mono-tabular text-[11px] text-[#64748B]">
                Paid yearly alongside draw
              </div>
            </div>

            <div className="rounded-xl border border-[#223042] bg-[#0C1219] p-3">
              <div className="text-[11px] text-[#8C9BAE]">Proprietor Bonus</div>
              <div className="font-mono-tabular text-base font-bold text-[#E0A43E] mt-0.5">
                +{businessPortfolio.baseProfitBonusPct}%
                {businessPortfolio.syndicateFrontBonusPct > 0
                  ? ` / +${businessPortfolio.baseProfitBonusPct + businessPortfolio.syndicateFrontBonusPct}%`
                  : ''}
              </div>
              <div className="font-mono-tabular text-[11px] text-[#64748B]">
                {businessPortfolio.syndicateFrontBonusPct > 0
                  ? 'Base / Syndicate Front'
                  : 'All owned venues'}
              </div>
            </div>

            <div className="rounded-xl border border-[#223042] bg-[#0C1219] p-3">
              <div className="text-[11px] text-[#8C9BAE]">Expansion Perk</div>
              <div className="font-mono-tabular text-base font-bold text-[#7DD3FC] mt-0.5">
                {businessPortfolio.deedDiscountPct}% Off Deeds
              </div>
              <div className="font-mono-tabular text-[11px] text-[#64748B]">
                {businessPortfolio.totalAnnualVenueHeat > 0
                  ? `+${businessPortfolio.totalAnnualVenueHeat} Heat/yr from fronts`
                  : '0 Heat/yr exposure'}
              </div>
            </div>
          </div>

          {/* Local Market Demand Impact Strip */}
          <div
            data-testid="career-business-local-market-strip"
            className="rounded-xl border border-[#223347] bg-[#0B121C] px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs"
          >
            <div className="font-mono-tabular text-[#CBD5E1]">
              Local Market ({businessPortfolio.localMarketPlanetName}):{' '}
              <strong
                className={
                  businessPortfolio.localMarketMultiplier >= 1.1
                    ? 'text-[#4EBA87]'
                    : businessPortfolio.localMarketMultiplier >= 0.94
                      ? 'text-[#E0A43E]'
                      : 'text-[#F07171]'
                }
              >
                {businessPortfolio.localMarketTierLabel} (
                {formatMarketMultiplierPct(businessPortfolio.localMarketMultiplier)})
              </strong>
            </div>
            <div className="font-mono-tabular text-[11px] text-[#8FA0B5]">
              Business Ledgers &amp; Duty Pay:{' '}
              <strong className="text-white">
                ×{businessPortfolio.localMarketMultiplier.toFixed(2)}
              </strong>{' '}
              · Check Travel Holomap for booming worlds
            </div>
          </div>

          {/* Owned Venues Inline Management or Empty State */}
          {(state.ownedVenues ?? []).length === 0 ? (
            <div className="rounded-xl border border-[#253142] bg-[#0C1219] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-1">
                <div className="text-sm font-semibold text-white">
                  No Cantinas or Venues Acquired Yet
                </div>
                <p className="text-xs text-[#94A3B8]">
                  Visit the Life tab’s Trade &amp; Venues catalog to open an Outer Rim Spaceport Cantina (2,975 cr with your 15% discount), Sabacc Casino, Orbital Drydock, or Bacta/Spice Refinery on any world you travel to.
                </p>
              </div>
              {onOpenVenues && (
                <button
                  type="button"
                  onClick={onOpenVenues}
                  className="min-h-[44px] px-4 rounded-lg border border-[#E0A43E]/60 bg-[#1B1710] text-xs font-semibold text-[#F4D18C] hover:bg-[#2A2216] whitespace-nowrap shrink-0"
                >
                  Browse Venue Deeds
                </button>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
              {(state.ownedVenues ?? []).map((venue) => {
                const netProfit = computeVenueAnnualNetProfit(venue, state, catalog);
                const venueDemandMult = getVenueMarketDemandMultiplier(venue, state, catalog);
                const eventUsed = venue.lastEventYear === state.currentYear;
                const secCost = venue.securityTier === 1 ? 1600 : 3200;
                const policyLabel =
                  venue.operatingPolicy === 'shadow_front'
                    ? 'Shadow Front (1.65x · +3 Heat)'
                    : venue.operatingPolicy === 'high_roller'
                      ? 'High-Roller (1.3x)'
                      : 'Legitimate (1.0x · 0 Heat)';
                return (
                  <div
                    key={venue.id}
                    data-testid={`career-venue-card-${venue.id}`}
                    className="rounded-xl border border-[#253142] bg-[#0C1219] p-3.5 space-y-2.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-white truncate">{venue.name}</div>
                        <div className="font-mono-tabular text-[11px] text-[#94A3B8]">
                          Security Tier {venue.securityTier}/3 · {policyLabel}
                        </div>
                        <div
                          className={`font-mono-tabular text-[11px] mt-0.5 ${
                            venueDemandMult >= 1.12
                              ? 'text-[#4EBA87]'
                              : venueDemandMult >= 0.95
                                ? 'text-[#E0A43E]'
                                : 'text-[#F07171]'
                          }`}
                        >
                          Local Demand: ×{venueDemandMult.toFixed(2)} (
                          {formatMarketMultiplierPct(venueDemandMult)}) on {venue.planet}
                        </div>
                      </div>
                      <span className="font-mono-tabular text-xs font-bold text-[#4EBA87] whitespace-nowrap shrink-0">
                        +{netProfit.toLocaleString()} cr/yr
                      </span>
                    </div>

                    {onCommitExpansionState && (
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5">
                        <button
                          type="button"
                          disabled={
                            venue.securityTier >= 3 ||
                            state.credits < secCost ||
                            Boolean(state.prison) ||
                            !state.alive
                          }
                          onClick={() => {
                            const res = manageVenueBusiness(state, venue.id, 'upgrade_security', catalog);
                            onCommitExpansionState(
                              res.state,
                              res.summary,
                              res.state !== state ? 'promote' : 'alert'
                            );
                          }}
                          className="min-h-[44px] rounded-lg border border-[#2C3E55] bg-[#152130] px-2 text-[11px] font-semibold text-[#7DD3FC] hover:border-[#38BDF8] disabled:opacity-40 whitespace-nowrap"
                        >
                          {venue.securityTier >= 3
                            ? 'Max Security'
                            : `Sec T${venue.securityTier + 1} (${secCost.toLocaleString()} cr)`}
                        </button>

                        <button
                          type="button"
                          disabled={Boolean(state.prison) || !state.alive}
                          onClick={() => {
                            const res = manageVenueBusiness(state, venue.id, 'cycle_policy', catalog);
                            onCommitExpansionState(res.state, res.summary, 'nav');
                          }}
                          className="min-h-[44px] rounded-lg border border-[#3C3222] bg-[#211B12] px-2 text-[11px] font-semibold text-[#F4D18C] hover:border-[#E0A43E] disabled:opacity-40 whitespace-nowrap"
                        >
                          Switch Policy
                        </button>

                        <button
                          type="button"
                          disabled={
                            eventUsed ||
                            state.actionsRemaining <= 0 ||
                            Boolean(state.prison) ||
                            !state.alive
                          }
                          onClick={() => {
                            const res = manageVenueBusiness(state, venue.id, 'host_special_event', catalog);
                            onCommitExpansionState(
                              res.state,
                              res.summary,
                              res.state !== state ? 'credits' : 'alert'
                            );
                          }}
                          className="min-h-[44px] rounded-lg border border-[#284D42] bg-[#122620] px-2 text-[11px] font-semibold text-[#86EFAC] hover:border-[#4EBA87] disabled:opacity-40 whitespace-nowrap"
                        >
                          {eventUsed ? 'Gala Hosted' : 'Host Gala'}
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
          </div>
        </CollapsibleSection>
      )}

      <CollapsibleSection
        testId="career-path-section"
        title="Career Path — Road to Tier XX"
        subtitle={
          careerPath.isSovereign
            ? `Crowned Tier ${careerPath.currentTierRoman} Sovereign · ${careerPath.activeAlternateEraName ?? careerPath.factionName}`
            : `Rank Tier ${careerPath.currentTierRoman} (${careerPath.currentTier}/20) · ${careerPath.currentJobTitle}`
        }
        meta={
          careerPath.currentTier >= 20
            ? 'Tier 20/20'
            : `Tier ${careerPath.currentTier}/20 (${careerPath.progressPct}%)`
        }
        metaAccentClass={
          careerPath.isSovereign || careerPath.currentTier >= 12
            ? 'text-[#38BDF8]'
            : 'text-[#E0A43E]'
        }
        icon={<Crown className="w-5 h-5 text-[#E0A43E]" aria-hidden="true" />}
        open={openCareerPath}
        onToggle={toggleCareerPath}
      >
        <div className="p-4 sm:p-5 space-y-4" data-testid="career-path-container">
          {/* Top Progression Summary */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="font-mono-tabular text-xs text-[#CBD5E1]">
              <span>
                Active Tier:{' '}
                <strong className="text-[#E0A43E]">
                  {careerPath.currentTier}/20 (Tier {careerPath.currentTierRoman})
                </strong>
              </span>
              <span className="mx-1.5 text-[#475569]" aria-hidden="true">·</span>
              <span className="text-[#94A3B8]">{careerPath.factionName}</span>
            </div>
            <div className="font-mono-tabular text-xs font-semibold">
              {careerPath.currentTier >= 20 ? (
                <span className="inline-flex items-center gap-1.5 text-[#38BDF8]">
                  <Crown className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  Eternal Galactic Zenith (Tier XX)
                </span>
              ) : careerPath.isSovereign ? (
                <span className="inline-flex items-center gap-1.5 text-[#38BDF8]">
                  <Crown className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  Supreme Sovereign · Goal: Tier {careerPath.nextMilestoneTier ?? 20}
                </span>
              ) : careerPath.isFactionPreserved ? (
                <span className="inline-flex items-center gap-1.5 text-[#F4D18C]">
                  <ShieldCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  Faction Preserved · Goal: Tier {careerPath.nextMilestoneTier ?? 20}
                </span>
              ) : (
                <span className="text-[#7DD3FC]">
                  Next Milestone: Tier {careerPath.nextMilestoneTier ?? 20}
                </span>
              )}
            </div>
          </div>

          {/* Stepped Tier 1 to 20 Progress Track (2x10 on Mobile Portrait, 20-col on Desktop) */}
          <div className="rounded-xl border border-[#222D3D] bg-[#0B1018] p-3.5 sm:p-4 space-y-2.5">
            <div
              role="progressbar"
              aria-label="Career tier progress toward Tier 20 Galactic Sovereign"
              aria-valuemin={0}
              aria-valuemax={20}
              aria-valuenow={careerPath.currentTier}
              data-testid="career-path-progressbar"
              className="grid grid-cols-10 sm:grid-cols-[repeat(20,minmax(0,1fr))] gap-1"
            >
              {Array.from({ length: 20 }, (_, idx) => {
                const stepTier = idx + 1;
                const filled = careerPath.currentTier >= stepTier;
                const isCurrent = careerPath.currentTier === stepTier;
                const isTranscendentZone = stepTier >= 16;
                const isApexZone = stepTier >= 12;
                const isMilestone =
                  stepTier === 1 ||
                  stepTier === 3 ||
                  stepTier === 6 ||
                  stepTier === 10 ||
                  stepTier === 12 ||
                  stepTier === 15 ||
                  stepTier === 18 ||
                  stepTier === 20;
                return (
                  <div key={stepTier} className="flex flex-col items-center gap-1">
                    <div
                      title={`Tier ${stepTier}${isMilestone ? ' Milestone' : ''}`}
                      className={`h-3 w-full rounded-sm transition-colors duration-200 ${
                        filled
                          ? isTranscendentZone
                            ? 'bg-gradient-to-r from-[#38BDF8] to-[#E0A43E]'
                            : isApexZone
                              ? 'bg-[#38BDF8]'
                              : 'bg-[#E0A43E]'
                          : isMilestone
                            ? 'bg-[#263448]'
                            : 'bg-[#17202D]'
                      } ${isCurrent ? 'ring-2 ring-white/80' : ''}`}
                    />
                    <span
                      className={`font-mono-tabular text-[10px] leading-none ${
                        isMilestone
                          ? stepTier >= 12
                            ? filled
                              ? 'font-bold text-[#38BDF8]'
                              : 'font-bold text-[#7DD3FC]'
                            : filled
                              ? 'font-bold text-[#F4D18C]'
                              : 'font-semibold text-[#E0A43E]'
                          : filled
                            ? 'text-[#CBD5E1]'
                            : 'text-[#64748B]'
                      }`}
                    >
                      {stepTier}
                    </span>
                  </div>
                );
              })}
            </div>

            {/* 8 Interactive Milestone Nodes (T1, T3, T6, T10, T12, T15, T18, T20) */}
            <div className="pt-2 grid grid-cols-4 sm:grid-cols-8 gap-1.5">
              {careerPath.milestones.map((m) => {
                const isSelected = activeCareerMilestone.tier === m.tier;
                const isReached = m.status === 'reached';
                const isCurrentGoal = m.status === 'current_goal';
                const statusWord = isReached
                  ? 'Reached'
                  : isCurrentGoal
                    ? 'Next'
                    : 'Locked';

                return (
                  <button
                    key={m.tier}
                    type="button"
                    data-testid={`career-path-node-${m.tier}`}
                    aria-pressed={isSelected}
                    onClick={() => setSelectedMilestoneTier(m.tier)}
                    className={`min-h-[54px] rounded-lg border px-1.5 py-2 text-center flex flex-col items-center justify-center gap-0.5 transition-all active:scale-[0.98] ${
                      isSelected
                        ? m.tier >= 12
                          ? 'border-[#38BDF8] bg-[#10253A] ring-1 ring-[#38BDF8]/70'
                          : 'border-[#E0A43E] bg-[#221A0F] ring-1 ring-[#E0A43E]/70'
                        : isReached
                          ? 'border-[#2B4E42] bg-[#10201A] hover:border-[#4EBA87]'
                          : isCurrentGoal
                            ? 'border-[#3B526E] bg-[#131E2D] hover:border-[#E0A43E]'
                            : 'border-[#1E2937] bg-[#0E141D] hover:border-[#334155]'
                    }`}
                  >
                    <div className="inline-flex items-center gap-1 font-mono-tabular text-[11px] font-bold text-white">
                      {isReached ? (
                        <CheckCircle2
                          className="w-3 h-3 text-[#4EBA87] shrink-0"
                          aria-hidden="true"
                        />
                      ) : isCurrentGoal ? (
                        <Sparkles
                          className="w-3 h-3 text-[#E0A43E] shrink-0"
                          aria-hidden="true"
                        />
                      ) : (
                        <Lock
                          className="w-3 h-3 text-[#64748B] shrink-0"
                          aria-hidden="true"
                        />
                      )}
                      <span>T{m.tier}</span>
                    </div>
                    <div className="text-[10px] font-medium text-[#CBD5E1] leading-tight truncate max-w-full">
                      {m.shortLabel.replace(/^T\d+\s+/, '')}
                    </div>
                    <div
                      className={`font-mono-tabular text-[9px] uppercase tracking-wider ${
                        isReached
                          ? 'text-[#4EBA87]'
                          : isCurrentGoal
                            ? 'text-[#F4D18C]'
                            : 'text-[#64748B]'
                      }`}
                    >
                      {statusWord}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Interactive Milestone Inspector & Action Shortcut */}
          <div
            data-testid="career-path-inspector"
            className="rounded-xl border border-[#243245] bg-[#111926] p-4 space-y-3"
          >
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="space-y-0.5">
                <div className="font-mono-tabular text-[11px] text-[#94A3B8]">
                  <span>Tier {activeCareerMilestone.tierRoman} Milestone</span>
                  <span className="mx-1.5 text-[#475569]" aria-hidden="true">·</span>
                  <span
                    className={
                      activeCareerMilestone.status === 'reached'
                        ? 'font-semibold text-[#4EBA87]'
                        : activeCareerMilestone.status === 'current_goal'
                          ? 'font-semibold text-[#F4D18C]'
                          : 'text-[#94A3B8]'
                    }
                  >
                    {activeCareerMilestone.status === 'reached'
                      ? 'Completed'
                      : activeCareerMilestone.status === 'current_goal'
                        ? 'Active Goal'
                        : 'Upcoming Milestone'}
                  </span>
                </div>
                <h4 className="font-display text-base font-bold text-white">
                  {activeCareerMilestone.title}
                </h4>
              </div>
              <span className="font-mono-tabular text-[11px] text-[#7DD3FC]">
                {activeCareerMilestone.unlockSummary}
              </span>
            </div>

            <p className="text-xs text-[#B2C0D0] leading-relaxed">
              {activeCareerMilestone.subtitle}
            </p>

            {/* Live Requirement Checklist */}
            <div className="space-y-1.5 border-t border-[#1E2937] pt-3">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-[#94A3B8]">
                Milestone Requirements
              </div>
              <ul className="space-y-1.5">
                {activeCareerMilestone.requirements.map((req) => (
                  <li
                    key={req.id}
                    className="flex flex-wrap items-center justify-between gap-2 text-xs"
                  >
                    <span
                      className={`inline-flex items-center gap-2 ${
                        req.met ? 'text-[#E2E8F0]' : 'text-[#F4A6A6]'
                      }`}
                    >
                      {req.met ? (
                        <CheckCircle2
                          className="w-3.5 h-3.5 text-[#4EBA87] shrink-0"
                          aria-hidden="true"
                        />
                      ) : (
                        <Circle
                          className="w-3.5 h-3.5 text-[#F4A6A6] shrink-0"
                          aria-hidden="true"
                        />
                      )}
                      <span>{req.label}</span>
                    </span>
                    {req.detail && (
                      <span className="font-mono-tabular text-[11px] text-[#94A3B8]">
                        {req.detail}
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            </div>

            {/* Remaining Faction Career Ladder Preview */}
            {activeCareerMilestone.ladderPreview.length > 0 && (
              <div className="border-t border-[#1E2937] pt-3 space-y-1.5">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-[#94A3B8]">
                  Career Ladder Steps Ahead
                </div>
                <div className="flex flex-wrap items-center gap-1.5 font-mono-tabular text-[11px] text-[#CBD5E1]">
                  {activeCareerMilestone.ladderPreview.map((step, idx) => (
                    <React.Fragment key={step.jobId}>
                      {idx > 0 && (
                        <ChevronRight
                          className="w-3.5 h-3.5 text-[#64748B] shrink-0"
                          aria-hidden="true"
                        />
                      )}
                      <span
                        className={
                          step.rankTier >= 12
                            ? 'font-semibold text-[#38BDF8]'
                            : 'text-[#F4D18C]'
                        }
                      >
                        {step.title} (T{step.rankTier})
                      </span>
                    </React.Fragment>
                  ))}
                </div>
              </div>
            )}

            {/* Direct Action Shortcut */}
            {activeCareerMilestone.shortcutLabel && (
              <div className="border-t border-[#1E2937] pt-3 flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  data-testid="career-path-shortcut-btn"
                  disabled={Boolean(activeCareerMilestone.shortcutDisabledReason)}
                  onClick={() => handleCareerPathShortcut(activeCareerMilestone)}
                  className={`min-h-[44px] px-4 py-2 rounded-lg font-semibold text-xs inline-flex items-center gap-2 transition-colors active:scale-[0.98] disabled:opacity-45 disabled:cursor-not-allowed ${
                    activeCareerMilestone.tier >= 12
                      ? 'bg-[#0E3A5C] border border-[#38BDF8] text-[#E0F2FE] hover:bg-[#155180]'
                      : 'bg-[#2C2010] border border-[#E0A43E] text-[#FFF4DC] hover:bg-[#3D2C14]'
                  }`}
                >
                  <span>{activeCareerMilestone.shortcutLabel}</span>
                  <ArrowUpRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                </button>
                {activeCareerMilestone.shortcutDisabledReason && (
                  <span className="font-mono-tabular text-[11px] text-[#F4A6A6]">
                    {activeCareerMilestone.shortcutDisabledReason}
                  </span>
                )}
              </div>
            )}
          </div>
        </div>
      </CollapsibleSection>

      <CollapsibleSection
        testId="career-assignment-section"
        title="Current Assignment"
        subtitle={
          currentJob
            ? `${currentJob.title} · ${currentJob.rankLabel} (${tierAuthority.impactPct}% Galactic Impact)`
            : state.retirement
              ? `Retired ${state.retirement.formerJobTitle}`
              : 'Unassigned Citizen'
        }
        meta={
          currentJob
            ? state.activeTempEvent?.tempSalaryDeltaPct
              ? `${getEffectiveJobSalaryWithTempEvent(state, currentJob.salary).toLocaleString()} cr/yr (${state.activeTempEvent.tempSalaryDeltaPct > 0 ? '+' : ''}${state.activeTempEvent.tempSalaryDeltaPct}% Era)`
              : `${currentJob.salary.toLocaleString()} cr/yr`
            : state.retirement
              ? `+${state.retirement.annualPension.toLocaleString()} cr/yr`
              : undefined
        }
        metaAccentClass={state.retirement && !currentJob ? 'text-[#4EBA87]' : 'text-[#E0A43E]'}
        icon={<Briefcase className="w-5 h-5 text-[#E0A43E]" aria-hidden="true" />}
        open={openAssignment}
        onToggle={toggleAssignment}
      >
        <div className="p-4 sm:p-5 space-y-4">

        {state.prison ? (
          <div className="rounded-xl border border-[#6E292E] bg-[#211115] p-3.5 text-sm text-[#F4B0B0]">
            Incarcerated at <strong>{state.prison.facilityName}</strong> ({state.prison.yearsRemaining} yr left).
            Open the <strong>Life</strong> tab to work prison shifts or attempt a jailbreak.
          </div>
        ) : currentJob ? (
          <div className="space-y-4">
            <div className="space-y-2">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex items-start gap-3 min-w-0">
                  <FactionCrestSvg
                    factionId={currentFaction?.id ?? currentJob.faction}
                    factionName={currentFaction?.name ?? currentJob.faction}
                    size={44}
                    className="shrink-0 mt-0.5"
                  />
                  <div className="min-w-0">
                    <div className="text-lg font-semibold text-[#F8FAFC] leading-snug">{currentJob.title}</div>
                    <div className="font-mono-tabular text-xs text-[#94A3B8] mt-0.5">
                      {currentFaction?.name ?? currentJob.faction} · {currentJob.rankLabel}
                    </div>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <RankInsigniaPlaqueSvg
                    rankTier={tierAuthority.rankTier}
                    factionId={currentFaction?.id ?? currentJob.faction}
                    jobCategory={currentJob.rankLabel}
                    department={currentJob.title}
                    forceRequired={Boolean(currentJob.requirements?.force_sensitivity)}
                    compact
                  />
                  <span
                    data-testid="career-tier-impact-badge"
                    className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 font-mono-tabular text-xs font-semibold ${
                      tierAuthority.impactPct >= 80
                        ? 'border-[#38BDF8]/70 bg-[#0F2437] text-[#7DD3FC]'
                        : tierAuthority.impactPct >= 45
                          ? 'border-[#E0A43E]/70 bg-[#221A10] text-[#F4D18C]'
                          : 'border-[#2C3A4F] bg-[#131C28] text-[#94A3B8]'
                    }`}
                  >
                    <Crown className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    Tier {tierAuthority.rankTier} · {tierAuthority.impactPct}% Galactic Impact
                  </span>
                </div>
              </div>
              <div className="font-mono-tabular text-xs text-[#94A3B8]">
                {state.yearsInCurrentJob} yr{state.yearsInCurrentJob === 1 ? '' : 's'} served ·{' '}
                <span className="text-[#38BDF8]">Duty Merit {currentMerit}/100</span> ·{' '}
                <span data-testid="career-standing-badge" className={`font-semibold ${standingBadge.colorClass}`}>
                  {standingBadge.label}
                </span>{' '}
                ·{' '}
                <span className={RISK_LABEL[currentJob.riskLevel.level]?.colorClass}>
                  {RISK_LABEL[currentJob.riskLevel.level]?.text}
                </span>
              </div>
              <p className="text-sm text-[#B2C0D0] leading-relaxed pt-1">
                {currentJob.description}
              </p>
            </div>

            {/* Military Space (Navy) & Ground (Army) Tactical Combat Operations Desk */}
            {militaryBranch && onLaunchMilitaryDeployment && (
              <div className="border-t border-[#1E2937] pt-3.5">
                <MilitaryOperationsDesk
                  state={state}
                  catalog={catalog}
                  currentJob={currentJob}
                  branch={militaryBranch}
                  disabled={!state.alive || Boolean(state.prison)}
                  onLaunchDeployment={onLaunchMilitaryDeployment}
                />
              </div>
            )}

            {/* Compact Leadership & Supremacy Handoff Strip */}
            <div
              data-testid="duty-sovereignty-handoff"
              className="border-t border-[#1E2937] pt-3.5"
            >
              <div className="rounded-xl border border-[#243449] bg-[#0D141F] p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-semibold text-white">
                    <Crown className="w-4 h-4 text-[#E0A43E] shrink-0" aria-hidden="true" />
                    <span>
                      Echelon {sovereigntySummary.sovereigntyRoman}/VII · {sovereigntySummary.sovereigntyTitle}
                    </span>
                  </div>
                  <div className="font-mono-tabular text-[11px] text-[#94A3B8] flex flex-wrap items-center gap-x-2 gap-y-0.5">
                    <span>
                      Staff{' '}
                      <strong className="text-[#E0A43E]">
                        {commandHierarchy.subordinates.length}/{maxSubordinates}
                      </strong>
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>
                      Cabinet{' '}
                      <strong className="text-[#7DD3FC]">
                        {doctrineCabinet.occupiedSlots}/{doctrineCabinet.maxSlots}
                      </strong>
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="text-[#4EBA87]">
                      {readyStatecraftCount} Statecraft Ready
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>
                      {unlockedDirectivesCount}/{galacticDirectives.length} Directives
                    </span>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    data-testid="open-leadership-tab-btn"
                    onClick={() => setActiveSubTab('sovereignty')}
                    className="min-h-[44px] px-3.5 py-2 rounded-lg border border-[#E0A43E]/60 bg-[#E0A43E]/15 text-xs font-semibold text-[#F4D18C] hover:bg-[#E0A43E] hover:text-[#090D12] whitespace-nowrap inline-flex items-center justify-center gap-1.5 transition-colors"
                  >
                    <span>Leadership</span>
                    <ArrowUpRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    data-testid="open-sovereignty-tab-btn"
                    onClick={() => setActiveSubTab('supremacy')}
                    className="min-h-[44px] px-3.5 py-2 rounded-lg border border-[#38BDF8]/60 bg-[#0F2233] text-xs font-semibold text-[#BAE6FD] hover:bg-[#38BDF8] hover:text-[#090D12] whitespace-nowrap inline-flex items-center justify-center gap-1.5 transition-colors"
                  >
                    <span>Supremacy</span>
                    <ArrowUpRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  </button>
                </div>
              </div>
            </div>

            {/* Politics Action Menu — shown whenever the player holds a political job */}
            {politicalSummary.isPoliticalRole && (
              <div
                data-testid="politics-action-menu"
                className="border-t border-[#1E2937] pt-3.5 space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#E0A43E]">
                    <Landmark className="w-4 h-4 shrink-0" aria-hidden="true" />
                    Politics — Chamber Actions
                  </div>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono-tabular text-[11px]">
                    <span className="text-[#4EA8DE]">
                      Promo Odds +{politicalSummary.promotionBoost}%
                    </span>
                    <span
                      className={
                        politicalSummary.corruptionRisk >= 60
                          ? 'text-[#F07171]'
                          : politicalSummary.corruptionRisk >= 30
                            ? 'text-[#E0A43E]'
                            : 'text-[#4EBA87]'
                      }
                    >
                      Scandal Risk {politicalSummary.corruptionRisk}%
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {/* 1. FEATURED HERO ACTION — Draft Legislation & Bill Docket */}
                  <div
                    data-testid="draft-legislation-hero-card"
                    className="sm:col-span-2 aaa-cinema-card aaa-cinema-frame rounded-xl overflow-hidden border-[#4EBA87]/55"
                  >
                    <div className="relative h-20 w-full overflow-hidden border-b border-[#4EBA87]/20">
                      <img
                        src={CINEMATIC_SCENES.senateRotunda}
                        alt=""
                        aria-hidden="true"
                        className="h-full w-full object-cover object-center opacity-50"
                      />
                      <div className="pointer-events-none absolute inset-0 aaa-plate-scrim-vertical" aria-hidden="true" />
                      <div className="absolute inset-x-0 bottom-0 px-4 pb-2 flex items-center justify-between gap-2">
                        <span className="font-mono-tabular text-[10px] uppercase tracking-[0.12em] text-[#6EE7B7]">
                          Signature Chamber Power · Enacts Live Multi-Year Laws
                        </span>
                        <span className="font-mono-tabular text-[10px] text-[#E2A138]">
                          {legislativeBills.length || 4} Bills on Docket
                        </span>
                      </div>
                    </div>
                    <div className="p-4 space-y-3">
                    <button
                      type="button"
                      data-testid="draft-legislation-hero-btn"
                      aria-expanded={legislationDocketOpen}
                      disabled={dutyDisabled}
                      onClick={() => setLegislationDocketOpen((prev) => !prev)}
                      className="w-full min-h-[56px] text-left disabled:opacity-45 disabled:cursor-not-allowed group"
                    >
                      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
                        <div className="flex items-start gap-3 flex-1 min-w-0">
                          <div className="w-10 h-10 rounded-lg border border-[#4EBA87]/45 bg-[#4EBA87]/15 flex items-center justify-center shrink-0">
                            <FileText className="w-5 h-5 text-[#6EE7B7]" aria-hidden="true" />
                          </div>
                          <div className="min-w-0 space-y-1">
                            <div className="font-display text-xl font-bold text-white leading-tight group-hover:text-[#A7F3D0] transition-colors">
                              Draft Legislation
                            </div>
                            <p className="text-xs text-[#C2D4D0] leading-snug">
                              Sponsor a landmark floor bill for major faction standing, treasury dividends, promotion leverage, and a live multi-year galactic law affecting taxes, salaries, fares, or heat.
                            </p>
                          </div>
                        </div>
                        <div className="flex flex-row sm:flex-col items-center sm:items-end justify-between sm:justify-start gap-1.5 pt-2 sm:pt-0 border-t border-[#4EBA87]/15 sm:border-t-0 shrink-0 font-mono-tabular">
                          <span
                            className={`text-xs font-semibold whitespace-nowrap ${
                              legislationCheck.passed ? 'text-[#6EE7B7]' : 'text-[#E0A43E]'
                            }`}
                          >
                            Intellect {politicalSummary.legislationThreshold}+ (You: {legislationCheck.current})
                          </span>
                          <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#E0A43E] whitespace-nowrap">
                            {legislationDocketOpen ? 'Hide Docket' : 'Open Bill Docket'}
                            <ChevronRight
                              className={`w-3.5 h-3.5 transition-transform ${
                                legislationDocketOpen ? 'rotate-90' : ''
                              }`}
                              aria-hidden="true"
                            />
                          </span>
                        </div>
                      </div>
                    </button>

                    {/* Expandable Inline Legislative Docket */}
                    {legislationDocketOpen && legislativeBills.length > 0 && (
                      <div
                        data-testid="legislation-docket-panel"
                        className="border-t border-[#4EBA87]/25 pt-3 space-y-3"
                      >
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          {legislativeBills.map((bill) => {
                            const billThreshold = Math.max(
                              38,
                              Math.min(84, politicalSummary.legislationThreshold + bill.thresholdOffset)
                            );
                            const billCheck = evaluateStatCheck(
                              state,
                              { stat: 'intellect', threshold: billThreshold },
                              catalog
                            );
                            const creditReward =
                              bill.creditRewardBase + (currentJob?.rankTier ?? 1) * bill.creditPerRankTier;
                            const isSelected =
                              (selectedBillId || legislativeBills[0].id) === bill.id;
                            const hasCampaign = Boolean(state.electionState?.activeCampaign);
                            const hasMandate = Boolean(state.electionState?.heldOffice);

                            return (
                              <button
                                key={bill.id}
                                type="button"
                                data-testid={`legislation-bill-${bill.id}`}
                                aria-pressed={isSelected}
                                disabled={dutyDisabled}
                                onClick={() => setSelectedBillId(bill.id)}
                                className={`min-h-[64px] rounded-lg border p-3 text-left transition-colors space-y-1.5 disabled:opacity-45 disabled:cursor-not-allowed ${
                                  isSelected
                                    ? 'border-[#E0A43E] bg-[#162825]'
                                    : 'border-[#253A38] bg-[#0C141A] hover:border-[#4EBA87]/60'
                                }`}
                              >
                                <div className="flex items-start justify-between gap-2">
                                  <div className="min-w-0">
                                    <div className="font-mono-tabular text-[10px] uppercase tracking-wider text-[#9FB8B3]">
                                      {bill.category}
                                    </div>
                                    <div className="text-xs font-semibold text-white leading-snug">
                                      {bill.title}
                                    </div>
                                  </div>
                                  <span
                                    className={`font-mono-tabular text-[11px] font-semibold shrink-0 ${
                                      billCheck.passed ? 'text-[#6EE7B7]' : 'text-[#E0A43E]'
                                    }`}
                                  >
                                    INT {billThreshold}+ · {billCheck.passed ? 'Ready' : 'Risky'}
                                  </span>
                                </div>
                                <p className="text-[11px] text-[#A4B8C4] leading-snug">
                                  {bill.summary}
                                </p>
                                <div className="font-mono-tabular text-[11px] text-[#D8E6E2] flex flex-wrap items-center gap-x-2 gap-y-0.5">
                                  <span className="text-[#6EE7B7]">+{bill.repGainBase}–{bill.repGainBase + 8} Rep</span>
                                  <span aria-hidden="true" className="text-[#4B6172]">·</span>
                                  <span className="text-[#E0A43E]">+{creditReward.toLocaleString()} cr</span>
                                  <span aria-hidden="true" className="text-[#4B6172]">·</span>
                                  <span className="text-[#4EA8DE]">+{bill.promotionBoostDelta}% Promo</span>
                                  {bill.corruptionDelta !== 0 && (
                                    <>
                                      <span aria-hidden="true" className="text-[#4B6172]">·</span>
                                      <span className={bill.corruptionDelta < 0 ? 'text-[#6EE7B7]' : 'text-[#F07171]'}>
                                        {bill.corruptionDelta > 0 ? `+${bill.corruptionDelta}%` : `${bill.corruptionDelta}%`} Scandal
                                      </span>
                                    </>
                                  )}
                                  {bill.heatDelta < 0 && (
                                    <>
                                      <span aria-hidden="true" className="text-[#4B6172]">·</span>
                                      <span className="text-[#6EE7B7]">{bill.heatDelta} Heat</span>
                                    </>
                                  )}
                                  {hasCampaign && bill.campaignPollBonus > 0 && (
                                    <>
                                      <span aria-hidden="true" className="text-[#4B6172]">·</span>
                                      <span className="text-[#6EE7B7]">+{bill.campaignPollBonus}% Poll</span>
                                    </>
                                  )}
                                  {hasMandate && bill.incumbentApprovalBonus > 0 && (
                                    <>
                                      <span aria-hidden="true" className="text-[#4B6172]">·</span>
                                      <span className="text-[#6EE7B7]">+{bill.incumbentApprovalBonus}% Approval</span>
                                    </>
                                  )}
                                </div>
                                {bill.ongoingLaw && (
                                  <div className="pt-1.5 mt-1 border-t border-white/[0.08] text-[11px] text-[#9BEBC5]">
                                    <span className="font-mono-tabular uppercase text-[10px] text-[#E2A138]">
                                      Live Law ({bill.ongoingLaw.durationYears} yrs) ·{' '}
                                    </span>
                                    {bill.ongoingLaw.effectSummary}
                                  </div>
                                )}
                              </button>
                            );
                          })}
                        </div>

                        {(() => {
                          const chosenBill =
                            legislativeBills.find((b) => b.id === selectedBillId) ??
                            legislativeBills[0];
                          const activePolicy = computeActiveSenateLawEffects(state, catalog);
                          return (
                            <div className="space-y-2 pt-1">
                              {activePolicy.highlights.length > 0 && (
                                <div className="rounded-md border border-[#4EBA87]/25 bg-[#0C1917] px-3 py-1.5 font-mono-tabular text-[11px] text-[#9BEBC5]">
                                  Active Laws Affecting You: {activePolicy.highlights.join(' · ')}
                                </div>
                              )}
                              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                                <span className="text-xs text-[#B6C8C4]">
                                  Selected: <strong className="text-white">{chosenBill.title}</strong>
                                </span>
                                <button
                                  type="button"
                                  data-testid="sponsor-legislation-submit-btn"
                                  disabled={dutyDisabled}
                                  onClick={() => {
                                    onPoliticalAction('draft_legislation', chosenBill.id);
                                  }}
                                  className="aaa-cta-primary min-h-[48px] px-4 py-2.5 rounded-lg text-sm font-bold disabled:opacity-45 disabled:cursor-not-allowed inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0"
                                >
                                  <Landmark className="w-4 h-4 shrink-0" aria-hidden="true" />
                                  Sponsor &amp; Call Floor Vote (1 AP)
                                </button>
                              </div>
                            </div>
                          );
                        })()}
                      </div>
                    )}
                    </div>
                  </div>

                  {/* 2. Secondary Action: Campaign / Lobby */}
                  <button
                    type="button"
                    disabled={dutyDisabled || state.credits < politicalSummary.campaignCost}
                    onClick={() => onPoliticalAction('campaign_lobby')}
                    className="min-h-[64px] rounded-xl border border-[#243245] bg-[#0E151E] p-3 text-left transition-colors hover:border-[#4EA8DE] hover:bg-[#15202E] disabled:opacity-45 disabled:cursor-not-allowed space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#E2E8F0]">
                        <Megaphone className="w-3.5 h-3.5 text-[#4EA8DE] shrink-0" aria-hidden="true" />
                        Campaign / Lobby
                      </span>
                      <span className="font-mono-tabular text-[11px] text-[#E0A43E] shrink-0">
                        -{politicalSummary.campaignCost.toLocaleString()} cr
                      </span>
                    </div>
                    <p className="text-[11px] text-[#8FA2B8] leading-snug">
                      Boosts faction standing, +2 Cha &amp; +15% promotion leverage.
                    </p>
                    {state.credits < politicalSummary.campaignCost && (
                      <p className="font-mono-tabular text-[10px] text-[#D68989]">
                        Need {politicalSummary.campaignCost.toLocaleString()} cr
                      </p>
                    )}
                  </button>

                  {/* 3. Secondary Action: Accept Corporate Bribe */}
                  <button
                    type="button"
                    disabled={dutyDisabled}
                    onClick={() => onPoliticalAction('accept_bribe')}
                    className="min-h-[64px] rounded-xl border border-[#493322] bg-[#171311] p-3 text-left transition-colors hover:border-[#E0A43E] hover:bg-[#221B16] disabled:opacity-45 disabled:cursor-not-allowed space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#E2E8F0]">
                        <Coins className="w-3.5 h-3.5 text-[#E0A43E] shrink-0" aria-hidden="true" />
                        Accept Corporate Bribe
                      </span>
                      <span className="font-mono-tabular text-[11px] text-[#4EBA87] shrink-0">
                        +{politicalSummary.bribePayout.toLocaleString()} cr
                      </span>
                    </div>
                    <p className="text-[11px] text-[#B8A895] leading-snug">
                      Off-ledger credit windfall; raises corruption &amp; scandal risk.
                    </p>
                  </button>

                  {/* 4. Call Vote of No Confidence (Senator Tier or Higher) */}
                  {politicalSummary.canCallVoteOfNoConfidence && politicalSummary.apexJob ? (
                    <button
                      type="button"
                      disabled={dutyDisabled}
                      onClick={() => onPoliticalAction('vote_no_confidence')}
                      className="min-h-[76px] rounded-xl border border-[#A8383B]/80 bg-[#231216] p-3.5 text-left transition-colors hover:border-[#E0A43E] hover:bg-[#2E161C] disabled:opacity-45 disabled:cursor-not-allowed space-y-1.5 sm:col-span-2"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-[#FFD1D1]">
                          <Gavel className="w-4 h-4 text-[#E0A43E] shrink-0" aria-hidden="true" />
                          Call Vote of No Confidence
                        </span>
                        <span className="font-mono-tabular text-xs font-semibold text-[#E0A43E] shrink-0">
                          {politicalSummary.voteSuccessChance}% Odds
                        </span>
                      </div>
                      <p className="text-[11px] text-[#E6B8B8] leading-snug">
                        High-risk gambit for early promotion to{' '}
                        <strong className="text-white">{politicalSummary.apexJob.title}</strong>.
                        Failure triggers severe backlash, expulsion, or sedition arrest.
                      </p>
                    </button>
                  ) : politicalSummary.isAtApex ? (
                    <div className="rounded-xl border border-[#E0A43E]/40 bg-[#1A1710] px-3.5 py-2.5 text-xs text-[#F4D18C] sm:col-span-2 flex items-center gap-2">
                      <Gavel className="w-4 h-4 text-[#E0A43E] shrink-0" aria-hidden="true" />
                      <span>
                        Supreme Office Held — You preside over the chamber as{' '}
                        <strong className="text-white">{currentJob.title}</strong>.
                      </span>
                    </div>
                  ) : (
                    <div className="rounded-xl border border-[#1E2937] bg-[#0E141D] px-3.5 py-2.5 space-y-0.5 sm:col-span-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#7B8BA0]">
                          <Gavel className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          Call Vote of No Confidence
                        </span>
                        <span className="font-mono-tabular text-[10px] uppercase tracking-wider text-[#64748B]">
                          Locked
                        </span>
                      </div>
                      <p className="text-[11px] text-[#64748B]">
                        {politicalSummary.voteUnlockReason ?? 'Unlocks at Galactic Senator tier.'}
                      </p>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Subordinate Council & Delegation Desk moved to Leadership (Command & Cabinet) tab */}

            {/* Active Career Operations & Field Missions (Archetype-Specific Interactive Missions) */}
            {jobOperations.length > 0 && (
              <div
                data-testid="career-operations-section"
                className="border-t border-[#1E2937] pt-3.5 space-y-2.5"
              >
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#38BDF8]">
                    <Swords className="w-4 h-4 shrink-0" aria-hidden="true" />
                    {isJediYounglingJob(currentJob)
                      ? `Coruscant Temple Youngling Drills (${jobOperations.length} Assignments · 1 Action)`
                      : `Active Field Operations (${jobOperations.length} Assignments · 1 Action)`}
                  </div>
                  <span className="font-mono-tabular text-[11px] text-[#94A3B8]">
                    {isJediYounglingJob(currentJob)
                      ? 'Build Force Attunement, Order Standing & Merit toward Padawan at Age 12'
                      : 'Earn Bonus Credits, Standing & Promotion Merit'}
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  {jobOperations.map((op) => {
                    const checkRes = op.statCheck
                      ? evaluateStatCheck(state, op.statCheck, catalog)
                      : null;
                    const riskColors =
                      op.riskTier === 'high_stakes'
                        ? 'border-[#A8383B]/70 bg-[#1B1115] hover:border-[#E07A3E]'
                        : op.riskTier === 'tactical'
                          ? 'border-[#E0A43E]/55 bg-[#181712] hover:border-[#E0A43E]'
                          : 'border-[#2C3A4F] bg-[#131C28] hover:border-[#4EA8DE]';
                    const badgeStyle =
                      op.riskTier === 'high_stakes'
                        ? 'bg-[#2C1418] text-[#F4A6A6]'
                        : op.riskTier === 'tactical'
                          ? 'bg-[#2A2010] text-[#F4D18C]'
                          : 'bg-[#132638] text-[#7DD3FC]';
                    const riskLabel =
                      op.riskTier === 'high_stakes'
                        ? 'High-Stakes'
                        : op.riskTier === 'tactical'
                          ? 'Tactical'
                          : 'Routine';

                    const opVisual = resolveOperationSceneVisual({
                      id: op.id,
                      title: op.title,
                      loreTag: op.loreTag,
                      riskTier: op.riskTier,
                    });

                    const opGallery = jobOperations.map((item) => {
                      const vis = resolveOperationSceneVisual({
                        id: item.id,
                        title: item.title,
                        loreTag: item.loreTag,
                        riskTier: item.riskTier,
                      });
                      return {
                        kind: 'image' as const,
                        src: vis.imageUrl,
                        alt: vis.altText,
                        title: item.title,
                        subtitle: `${item.loreTag} · +${item.creditReward.toLocaleString()} cr`,
                        accentHex: vis.accentHex,
                      };
                    });
                    const opIdx = Math.max(
                      0,
                      jobOperations.findIndex((item) => item.id === op.id)
                    );

                    return (
                      <div
                        key={op.id}
                        className={`min-h-[120px] rounded-xl border p-2.5 flex flex-col justify-between gap-2 transition-colors ${riskColors} ${
                          dutyDisabled ? 'opacity-50' : ''
                        }`}
                      >
                        <ActivitySceneThumb
                          src={opVisual.imageUrl}
                          alt={opVisual.altText}
                          accentHex={opVisual.accentHex}
                          lightboxTitle={op.title}
                          lightboxSubtitle={`${riskLabel} · ${op.loreTag}`}
                          lightboxGallery={opGallery}
                          lightboxIndex={opIdx}
                          className="w-full h-20"
                        />
                        <button
                          type="button"
                          disabled={dutyDisabled}
                          onClick={() => onExecuteJobOperation(op.id)}
                          data-testid={`job-op-btn-${op.riskTier}`}
                          className="flex-1 flex flex-col justify-between gap-2 text-left rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E0A43E] disabled:cursor-not-allowed"
                        >
                          <div className="space-y-1.5 w-full">
                            <div className="flex items-center justify-between gap-1.5">
                              <span className={`font-mono-tabular text-[10px] font-bold uppercase px-1.5 py-0.5 rounded ${badgeStyle}`}>
                                {riskLabel}
                              </span>
                              <span className="font-mono-tabular text-[10px] text-[#94A3B8] truncate">
                                {op.loreTag}
                              </span>
                            </div>
                            <div className="text-xs font-semibold text-white leading-snug">
                              {op.title}
                            </div>
                            <p className="text-[11px] text-[#9FB0C3] leading-snug">
                              {op.subtitle}
                            </p>
                          </div>

                          <div className="pt-1 border-t border-[#1E2937]/80 space-y-0.5 font-mono-tabular text-[10px] w-full">
                            <div className="text-[#4EBA87]">
                              +{op.creditReward.toLocaleString()} cr · +{op.meritReward} Merit · +{op.repReward} Rep
                            </div>
                            <div className="flex items-center justify-between gap-1">
                              <span className="text-[#CBD5E1]">{op.statDeltaSummary}</span>
                              {checkRes ? (
                                <span className={checkRes.passed ? 'text-[#4EBA87]' : 'text-[#E0A43E]'}>
                                  {checkRes.current}/{checkRes.threshold}
                                </span>
                              ) : (
                                <span className="text-[#7DD3FC]">Safe</span>
                              )}
                            </div>
                          </div>
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* 5 Tailored Interactive Duty Minigames for Every Active Job */}
            {jobMinigames.length > 0 && (
              <div className="border-t border-[#1E2937] pt-3.5 space-y-2.5">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#E0A43E]">
                    <Gamepad2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                    Duty Minigames ({jobMinigames.length} Available · +22 Merit, +34 on Mastery)
                  </div>
                  <span className="font-mono-tabular text-[11px] text-[#94A3B8]">
                    {state.actionsRemaining}/{state.maxActionsPerYear} actions left
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  {jobMinigames.map((mg) => (
                    <button
                      key={mg.id}
                      type="button"
                      disabled={dutyDisabled}
                      onClick={() => onLaunchJobMinigame(mg)}
                      className="min-h-[54px] rounded-xl border border-[#2C3A4F] bg-[#151F2C] p-3 text-left transition-colors hover:border-[#E0A43E] hover:bg-[#1B2838] disabled:opacity-45 disabled:cursor-not-allowed space-y-1"
                    >
                      <div className="text-xs font-semibold text-white leading-snug">
                        {mg.title.split('—')[1]?.trim() ?? mg.title}
                      </div>
                      <div className="font-mono-tabular text-[11px] text-[#4EBA87]">
                        +{mg.bonusCredits.toLocaleString()} cr · +5 {mg.primaryStat} · +22/+34 Merit
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Branching Promotion Paths with Rigor Progress & Investiture Impact Preview */}
            {promoCheck.options.length > 0 ? (
              <div
                data-testid="promotion-branches-section"
                className="border-t border-[#1E2937] pt-3.5 space-y-2.5"
              >
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <div className="text-xs font-semibold uppercase tracking-wider text-[#E0A43E]">
                    {promoCheck.options.length > 1
                      ? `Promotion Board & Investiture (${promoCheck.options.length} Career Paths)`
                      : 'Next Career Rank & Investiture Preview'}
                  </div>
                  <div className="font-mono-tabular text-xs text-[#94A3B8]">
                    Duty Merit: <strong className="text-[#38BDF8]">{currentMerit}/100</strong> (Every 40 Merit cuts 1 yr tenure, max -2 yrs)
                  </div>
                </div>
                <div
                  className={`grid grid-cols-1 ${
                    promoCheck.options.length > 1 ? 'sm:grid-cols-2' : ''
                  } gap-2.5`}
                >
                  {promoCheck.options.map((opt) => {
                    const effYrs = opt.effectiveYearsRequired ?? currentJob.promotionPath.yearsRequired;
                    const baseYrs = opt.baseYearsRequired ?? effYrs;
                    const yrsServed = opt.yearsServed ?? state.yearsInCurrentJob;
                    const tenurePct = Math.min(100, Math.round((yrsServed / Math.max(1, effYrs)) * 100));
                    const reqMerit = opt.requiredMerit ?? 0;
                    const meritDone = currentMerit >= reqMerit;
                    const tenureDone = yrsServed >= effYrs;
                    const repDone = (opt.currentRep ?? 0) >= (opt.reqRep ?? 0);
                    const preview = opt.rewardPreview;
                    const requiredPromoPlanets = getRequiredPlanetsForJob(opt.targetJob, catalog);
                    const isOnRequiredPromoPlanet =
                      requiredPromoPlanets.length === 0 ||
                      requiredPromoPlanets.some((p) => p.id === state.currentPlanetId);
                    const primaryPromoPlanet = requiredPromoPlanets[0] ?? null;
                    const gapAnalysis = !opt.eligible
                      ? getPromotionGapAnalysis(state, catalog, opt.targetJob.id)
                      : null;

                    return (
                      <div
                        key={opt.targetJob.id}
                        data-testid={`promotion-card-${opt.targetJob.id}`}
                        className="rounded-xl border border-[#253142] bg-[#0E141D] p-3.5 flex flex-col justify-between gap-3"
                      >
                        <div className="space-y-2">
                          <div className="flex items-baseline justify-between gap-2">
                            <span className="text-sm font-bold text-white">
                              {opt.targetJob.title}
                            </span>
                            <span className="font-mono-tabular text-xs font-semibold text-[#E0A43E] shrink-0">
                              {opt.targetJob.salary.toLocaleString()} cr/yr
                            </span>
                          </div>
                          <div className="flex flex-wrap items-center justify-between gap-2 font-mono-tabular text-[11px] text-[#94A3B8]">
                            <span>{opt.targetJob.rankLabel}</span>
                            <span>
                              Tenure: <strong className="text-white">{yrsServed}/{effYrs} yrs</strong>
                              {opt.fastTrackActive && baseYrs > effYrs
                                ? ` (Fast-Tracked from ${baseYrs} yrs)`
                                : ''}
                            </span>
                          </div>

                          {/* Promotion Gate Checklist */}
                          <div className="flex flex-wrap gap-1.5 font-mono-tabular text-[10px]">
                            <span
                              className={`rounded px-1.5 py-0.5 border ${
                                tenureDone
                                  ? 'border-[#275442] bg-[#10241C] text-[#4EBA87]'
                                  : 'border-[#3B262B] bg-[#1C1216] text-[#F4A6A6]'
                              }`}
                            >
                              {tenureDone ? '✓' : '•'} Tenure {yrsServed}/{effYrs}y
                            </span>
                            {reqMerit > 0 && (
                              <span
                                className={`rounded px-1.5 py-0.5 border ${
                                  meritDone
                                    ? 'border-[#275442] bg-[#10241C] text-[#4EBA87]'
                                    : 'border-[#3B262B] bg-[#1C1216] text-[#F4A6A6]'
                                }`}
                              >
                                {meritDone ? '✓' : '•'} Merit {currentMerit}/{reqMerit}
                              </span>
                            )}
                            {(opt.reqRep ?? 0) > 0 && (
                              <span
                                className={`rounded px-1.5 py-0.5 border ${
                                  repDone
                                    ? 'border-[#275442] bg-[#10241C] text-[#4EBA87]'
                                    : 'border-[#3B262B] bg-[#1C1216] text-[#F4A6A6]'
                                }`}
                              >
                                {repDone ? '✓' : '•'} Rep {opt.currentRep}/{opt.reqRep}
                              </span>
                            )}
                            {requiredPromoPlanets.length > 0 && (
                              <span
                                className={`rounded px-1.5 py-0.5 border ${
                                  isOnRequiredPromoPlanet
                                    ? 'border-[#275442] bg-[#10241C] text-[#4EBA87]'
                                    : 'border-[#3B262B] bg-[#1C1216] text-[#F4A6A6]'
                                }`}
                              >
                                {isOnRequiredPromoPlanet ? '✓' : '•'} Planet:{' '}
                                {requiredPromoPlanets.map((p) => p.name).join(' / ')}
                              </span>
                            )}
                          </div>

                          {/* Tenure Progress Bar */}
                          <div className="h-1.5 w-full rounded-full bg-[#182230] overflow-hidden">
                            <div
                              className={`h-full rounded-full transition-all duration-300 ${
                                opt.eligible ? 'bg-[#4EBA87]' : 'bg-[#E0A43E]'
                              }`}
                              style={{ width: `${Math.max(8, tenurePct)}%` }}
                            />
                          </div>

                          {/* Promotion Investiture Impact Preview Box */}
                          {preview && (
                            <div className="rounded-lg border border-[#1E2B3D] bg-[#121A26] p-2.5 space-y-1">
                              <div className="font-mono-tabular text-[10px] font-semibold uppercase tracking-wider text-[#38BDF8]">
                                Rank Investiture Rewards on Promotion:
                              </div>
                              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono-tabular text-[11px]">
                                <span className="text-[#4EBA87]">
                                  +{preview.signingBonusCredits.toLocaleString()} cr Signing Bonus
                                </span>
                                <span className="text-[#F4D18C]">
                                  Galactic Impact: {preview.currentImpactPct}% → {preview.newImpactPct}%
                                </span>
                                <span className="text-[#CBD5E1]">
                                  {preview.statGainSummary} · +{preview.factionRepGain} Rep
                                </span>
                              </div>
                              {preview.newlyUnlockedDirectivesCount > 0 && (
                                <div className="font-mono-tabular text-[10px] text-[#7DD3FC]">
                                  Unlocks +{preview.newlyUnlockedDirectivesCount} New Galactic Command Directive{preview.newlyUnlockedDirectivesCount === 1 ? '' : 's'}
                                </div>
                              )}
                              {preview.investitureCommendationName && (
                                <div className="font-mono-tabular text-[10px] text-[#E0A43E]">
                                  Conferred Regalia: {preview.investitureCommendationName}
                                </div>
                              )}
                            </div>
                          )}

                          {/* Actionable Promotion Gap Breakdown & 1-Tap Prep Shortcuts */}
                          {!opt.eligible && gapAnalysis && gapAnalysis.gaps.length > 0 && (
                            <div
                              data-testid={`promotion-gap-${opt.targetJob.id}`}
                              className="rounded-lg border border-[#3B2A2E] bg-[#151118] p-2.5 space-y-2"
                            >
                              <div className="font-mono-tabular text-[11px] font-semibold text-[#F4D18C]">
                                Promotion Gap Prep ({gapAnalysis.gaps.length} remaining)
                              </div>
                              <div className="space-y-1.5">
                                {gapAnalysis.gaps.map((gap, gIdx) => (
                                  <div
                                    key={`${gap.kind}-${gIdx}`}
                                    className="flex flex-wrap items-center justify-between gap-2 text-[11px]"
                                  >
                                    <span className="font-mono-tabular text-[#E2E8F0]">
                                      {gap.label}
                                    </span>
                                    {(gap.shortcut === 'duty_op' || gap.shortcut === 'train_stat') &&
                                      jobOperations.length > 0 && (
                                        <button
                                          type="button"
                                          disabled={dutyDisabled}
                                          onClick={() =>
                                            onExecuteJobOperation(
                                              (jobOperations[1] ?? jobOperations[0]).id
                                            )
                                          }
                                          className="min-h-[36px] px-2.5 rounded-md border border-[#38BDF8]/50 bg-[#0F2233] text-[11px] font-semibold text-[#7DD3FC] hover:bg-[#16314A] disabled:opacity-40 whitespace-nowrap"
                                        >
                                          {gap.shortcutLabel}
                                        </button>
                                      )}
                                    {gap.shortcut === 'travel_planet' &&
                                      gap.planetId &&
                                      onTravelPlanet && (
                                        <button
                                          type="button"
                                          onClick={() => onTravelPlanet(gap.planetId!)}
                                          className="min-h-[36px] px-2.5 rounded-md border border-[#4EA8DE]/55 bg-[#0F2233] text-[11px] font-semibold text-[#7DD3FC] hover:bg-[#16314A] whitespace-nowrap"
                                        >
                                          {gap.shortcutLabel}
                                        </button>
                                      )}
                                  </div>
                                ))}
                              </div>
                            </div>
                          )}
                        </div>
                        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                          {!isOnRequiredPromoPlanet && primaryPromoPlanet && onTravelPlanet && (
                            <button
                              type="button"
                              onClick={() => onTravelPlanet(primaryPromoPlanet.id)}
                              className="inline-flex items-center justify-center gap-1.5 min-h-[44px] rounded-lg border border-[#4EA8DE]/60 bg-[#0F2233] px-3 text-xs font-semibold text-[#7DD3FC] hover:bg-[#152F45] transition-colors whitespace-nowrap"
                            >
                              <Globe2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                              Travel to {primaryPromoPlanet.name} ({getTravelCost(state, primaryPromoPlanet.id, catalog).toLocaleString()} cr)
                            </button>
                          )}
                          <button
                            type="button"
                            disabled={!opt.eligible}
                            onClick={() => onPromote(opt.targetJob.id)}
                            className={`inline-flex items-center justify-center gap-1.5 min-h-[44px] flex-1 rounded-lg px-3 text-xs font-semibold transition-colors whitespace-nowrap ${
                              opt.eligible
                                ? 'bg-[#E0A43E] text-[#0B0F14] hover:bg-[#EBBA61]'
                                : 'border border-[#253142] bg-[#17202C] text-[#64748B] cursor-not-allowed'
                            }`}
                          >
                            <ArrowUpRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                            Promote to {opt.targetJob.title}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : (
              <p className="text-xs text-[#94A3B8] border-t border-[#1E2937] pt-3">
                You hold the highest rank in this career track.
              </p>
            )}

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="button"
                onClick={onResign}
                className="min-h-[44px] rounded-lg border border-[#2C3A4F] bg-[#161F2B] px-4 text-sm font-medium text-[#CBD5E1] hover:border-[#D65A5A] hover:text-[#F4A6A6] whitespace-nowrap"
              >
                Resign Position
              </button>
              <button
                type="button"
                disabled={!retirementCheck.eligible}
                onClick={onRetire}
                title={
                  retirementCheck.eligible
                    ? `Retire with ${retirementCheck.estimatedAnnualPension.toLocaleString()} cr/yr pension + ${retirementCheck.estimatedBonus.toLocaleString()} cr bonus`
                    : retirementCheck.reasons[0]
                }
                className={`min-h-[44px] rounded-lg px-4 text-sm font-semibold transition-colors whitespace-nowrap ${
                  retirementCheck.eligible
                    ? 'border border-[#4EBA87]/70 bg-[#12261F] text-[#7BE3B0] hover:bg-[#19352B] hover:border-[#4EBA87]'
                    : 'border border-[#253142] bg-[#141C26] text-[#64748B] cursor-not-allowed'
                }`}
              >
                {retirementCheck.eligible
                  ? `Retire (${retirementCheck.estimatedAnnualPension.toLocaleString()} cr/yr)`
                  : `Retire (Age ${MIN_RETIREMENT_AGE}+ or ${MIN_RETIREMENT_SERVICE_YEARS}+ yrs)`}
              </button>
            </div>
            {!retirementCheck.eligible && retirementCheck.reasons[0] && (
              <p className="text-[11px] text-[#7B8BA0]">
                Retirement eligibility: {retirementCheck.reasons[0]}
              </p>
            )}
          </div>
        ) : state.retirement ? (
          <div className="space-y-3.5" data-testid="retirement-summary-card">
            <div className="rounded-xl border border-[#4EBA87]/40 bg-[#0F1E1A] p-4 space-y-2">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <div className="text-base font-semibold text-[#E6EDF5]">
                  Retired — Former {state.retirement.formerJobTitle}
                </div>
                <span className="font-mono-tabular text-xs font-semibold text-[#4EBA87]">
                  Tier {state.retirement.formerRankTier} Veteran
                </span>
              </div>
              <div className="font-mono-tabular text-xs text-[#9FB0C3]">
                Retired in {formatGalacticYear(state.retirement.retiredYear)} (Age {state.retirement.retiredAge}) ·{' '}
                {state.retirement.totalYearsServed} yr{state.retirement.totalYearsServed === 1 ? '' : 's'} total service
              </div>
              <p className="text-sm text-[#B8D4C7] leading-relaxed">
                You receive a guaranteed{' '}
                <strong className="text-white">
                  {state.retirement.annualPension.toLocaleString()} cr/year
                </strong>{' '}
                pension and +2 annual morale with zero occupational hazard. Applying for a new role or returning to active duty suspends your pension until you retire again.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={onEndRetirement}
                className="min-h-[44px] rounded-lg border border-[#2C3A4F] bg-[#161F2B] px-4 text-sm font-medium text-[#CBD5E1] hover:border-[#E0A43E] hover:text-white whitespace-nowrap"
              >
                Return to Active Duty
              </button>
            </div>
          </div>
        ) : state.age < ADULT_AGE ? (
          <p className="text-sm text-[#94A3B8] leading-relaxed">
            Youth Years (Age {state.age}): Focus on growing up and playing holo-minigames in the Life tab. Force-sensitive children can enter the Jedi Order as a{' '}
            <strong className="text-[#E6EDF5]">Temple Youngling at Age 4</strong> and advance to{' '}
            <strong className="text-[#E6EDF5]">Jedi Padawan at Age 12</strong> (open the Era Career Registry below). Standard adult careers unlock at Age {ADULT_AGE}.
          </p>
        ) : (
          <div className="space-y-3">
            <p className="text-sm text-[#94A3B8] leading-relaxed">
              You are currently unassigned. Review the galactic career registry below—every role includes 5 interactive duty minigames once commissioned.
            </p>
            {state.careerHistory.length > 0 && retirementCheck.eligible && (
              <button
                type="button"
                onClick={onRetire}
                className="min-h-[44px] rounded-lg border border-[#4EBA87]/70 bg-[#12261F] px-4 text-sm font-semibold text-[#7BE3B0] hover:bg-[#19352B] hover:border-[#4EBA87] whitespace-nowrap"
              >
                Retire from Career ({retirementCheck.estimatedAnnualPension.toLocaleString()} cr/yr pension)
              </button>
            )}
          </div>
        )}
        </div>
      </CollapsibleSection>

      {/* Run for Office — Multi-Tier Galactic Elections & Appointments */}
      {state.age >= ADULT_AGE &&
        onDeclareCandidacy &&
        onCampaignAction &&
        onWithdrawCampaign &&
        onCallElectionVote && (
          <CollapsibleSection
            id="career-elections"
            testId="career-elections-section"
            title="Run for Office & Elections"
            subtitle={
              electionOverview.state.activeCampaign
                ? `${electionOverview.state.activeCampaign.officeTitle} · Poll ${electionOverview.state.activeCampaign.playerPollPct}%`
                : electionOverview.state.heldOffice
                  ? `Holding: ${electionOverview.state.heldOffice.officeTitle} (${electionOverview.state.heldOffice.termYearsLeft} yr left)`
                  : `${electionOverview.regime.label} · Tiers I–VI`
            }
            meta={
              electionOverview.canVoteNow
                ? `${electionOverview.regime.decisionDayLabel} Ready`
                : electionOverview.isFinalTermYear
                  ? 'FINAL YR · RE-RUN'
                  : electionOverview.state.activeCampaign
                    ? `${Math.max(0, electionOverview.state.activeCampaign.electionYear - state.currentYear)} yr left`
                    : electionOverview.state.heldOffice
                      ? `${(
                          electionOverview.state.heldOffice.equivalentSalary ??
                          currentJob?.salary ??
                          electionOverview.state.heldOffice.annualStipend
                        ).toLocaleString()} cr/yr`
                      : 'Tiers I–VI'
            }
            metaAccentClass={
              electionOverview.isFinalTermYear
                ? 'text-[#F59E0B] font-semibold'
                : electionOverview.canVoteNow || electionOverview.state.heldOffice
                  ? 'text-[#4EBA87]'
                  : 'text-[#E0A43E]'
            }
            icon={<Vote className="w-5 h-5 text-[#E0A43E]" aria-hidden="true" />}
            open={openElections || electionOverview.isFinalTermYear}
            onToggle={toggleElections}
          >
            <ElectionHubCard
              state={state}
              catalog={catalog}
              onDeclareCandidacy={onDeclareCandidacy}
              onCampaignAction={onCampaignAction}
              onWithdrawCampaign={onWithdrawCampaign}
              onCallElectionVote={onCallElectionVote}
              rallyCelebration={rallyCelebration}
            />
          </CollapsibleSection>
        )}

      {/* Command Vessels, Unique Gear & High-Tier Career Milestones */}
      <CollapsibleSection
        testId="career-milestones-section"
        title="Command Vessels, Unique Gear & Milestones"
        subtitle="Senior rank commendations, bespoke gear, capital ships, and faction charters"
        meta={`${(state.ownedUniqueGear ?? []).length} Unlocked`}
        icon={<Award className="w-5 h-5 text-[#E0A43E]" aria-hidden="true" />}
        open={openMilestones}
        onToggle={toggleMilestones}
      >
        <div className="p-4 sm:p-5 space-y-4">

        {(state.ownedUniqueGear ?? []).length > 0 ? (
          <div className="grid grid-cols-1 gap-2.5">
            {(state.ownedUniqueGear ?? []).map((gear) => (
              <div
                key={gear.itemId}
                className="rounded-xl border border-[#E0A43E]/40 bg-[#0D131B] p-3.5 flex items-start gap-3"
              >
                <ShipModuleAndGearSvg
                  id={gear.itemId}
                  name={gear.itemName}
                  category={gear.path}
                  size={42}
                  className="shrink-0 mt-0.5"
                />
                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <div className="text-sm font-semibold text-white">{gear.itemName}</div>
                    <span className="font-mono-tabular text-[11px] uppercase tracking-wider text-[#E0A43E]">
                      {gear.path} · {formatGalacticYear(gear.unlockedYear)}
                    </span>
                  </div>
                  <p className="text-xs text-[#A5B4C6] leading-relaxed">{gear.itemDescription}</p>
                  <div className="font-mono-tabular text-[11px] text-[#4EBA87]">
                    {gear.passiveBonus.summary}
                    {gear.annualStipend > 0 && !gear.passiveBonus.summary.includes('cr/yr')
                      ? ` · +${gear.annualStipend.toLocaleString()} cr/yr stipend`
                      : ''}
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-xs text-[#94A3B8] leading-relaxed">
            Reach senior command ranks (Tier 3–20) in Military, Civilian, Political, or Force careers to unlock personal capital ships, bespoke gear, trade charters, and ancient relics.
          </p>
        )}

        {upcomingMilestones.length > 0 && (
          <div className="border-t border-[#1E2937] pt-3.5 space-y-2">
            <div className="text-[11px] font-mono-tabular uppercase tracking-wider text-[#94A3B8]">
              Available Era Milestones ({upcomingMilestones.length})
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {upcomingMilestones.slice(0, 4).map((ms) => (
                <div
                  key={ms.id}
                  className="rounded-xl border border-[#1E2937] bg-[#0D131B] p-3 flex items-start gap-2.5"
                >
                  <MedalRibbonSvg
                    idOrTitle={ms.id}
                    category={ms.path}
                    size={34}
                    className="shrink-0 mt-0.5"
                  />
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="text-xs font-semibold text-[#E6EDF5] truncate">{ms.title}</span>
                      <span className="font-mono-tabular text-[10px] uppercase text-[#E0A43E] shrink-0">
                        {ms.path} · T{ms.min_rank_tier}+
                      </span>
                    </div>
                    <div className="text-[11px] text-[#94A3B8] leading-snug">
                      Unlocks: <span className="text-[#CBD5E1]">{ms.reward.item_name}</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
        </div>
      </CollapsibleSection>
      </>
      )}

      {/* Job Board Filter & Listings */}
      {activeSubTab === 'jobs' && (
      <>
      {state.age >= ADULT_AGE && (
        <div className="rounded-xl border border-[#E0A43E]/35 bg-[#12161E] px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0 space-y-0.5">
            <div className="text-xs font-semibold text-[#F4D18C] flex items-center gap-1.5">
              <Vote className="w-3.5 h-3.5 text-[#E0A43E] shrink-0" aria-hidden="true" />
              Elected Offices & Appointments ({electionOverview.regime.label})
            </div>
            <div className="text-xs text-[#94A3B8]">
              Any adult citizen can declare candidacy from Municipal Councilor (Tier I) up to Supreme Chancellor (Tier VI).
            </div>
          </div>
          <button
            type="button"
            data-testid="jobs-jump-elections-btn"
            onClick={() => {
              setActiveSubTab('duty');
              window.setTimeout(() => {
                document.getElementById('career-elections')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
              }, 80);
            }}
            className="min-h-[44px] rounded-lg border border-[#E0A43E]/60 bg-[#211A0E] px-3.5 text-xs font-semibold text-[#FDE68A] hover:bg-[#2E2414] whitespace-nowrap"
          >
            Run for Office →
          </button>
        </div>
      )}
      <CollapsibleSection
        testId="career-registry-section"
        title="Era Career Registry"
        subtitle={`Unlocked Tier: Tier ${playerTier} · Switch between Clone Wars and Galactic Civil War roles`}
        meta={`Tier ${playerTier} Max`}
        icon={<Landmark className="w-5 h-5 text-[#4EA8DE]" aria-hidden="true" />}
        open={openRegistry}
        onToggle={toggleRegistry}
      >
        <MobileJobBoardView
          state={state}
          catalog={catalog}
          jobsLoading={jobsLoading}
          onApplyJob={onApplyJob}
          onTravelPlanet={onTravelPlanet}
          onTogglePinGoal={(job: JobData) => {
            if (!onCommitExpansionState) return;
            const isAlreadyPinned = state.pinnedCareerGoal?.jobId === job.id;
            const nextState = isAlreadyPinned
              ? clearCareerGoal(state)
              : pinCareerGoal(state, job);
            onCommitExpansionState(
              nextState,
              isAlreadyPinned
                ? `Unpinned career goal: ${job.title}.`
                : `Pinned career goal: ${job.title} (${job.salary.toLocaleString()} cr/yr).`,
              isAlreadyPinned ? 'nav' : 'confirm'
            );
          }}
        />
      </CollapsibleSection>

      {/* Career History Record */}
      {state.careerHistory.length > 0 && (
        <CollapsibleSection
          testId="career-history-section"
          title="Service Record"
          subtitle="Completed terms, commissions, and former posts"
          meta={`${state.careerHistory.length} Roles`}
          icon={<History className="w-5 h-5 text-[#94A3B8]" aria-hidden="true" />}
          open={openHistory}
          onToggle={toggleHistory}
        >
          <div className="px-4 sm:px-5 divide-y divide-[#1E2937]">
            {[...state.careerHistory].reverse().map((item, idx) => {
              const fac = getFactionById(catalog, item.factionId);
              return (
                <div
                  key={`${item.jobId}_${item.startYear}_${idx}`}
                  className="py-2.5 flex flex-wrap items-baseline justify-between gap-2 text-sm"
                >
                  <div>
                    <span className="font-medium text-[#E6EDF5]">{item.title}</span>
                    <span className="text-xs text-[#94A3B8]">
                      {' '}· {fac?.shortName ?? item.factionId}
                    </span>
                  </div>
                  <div className="font-mono-tabular text-xs text-[#7B8BA0]">
                    {formatGalacticYear(item.startYear)} –{' '}
                    {item.endYear === null ? 'Present' : formatGalacticYear(item.endYear)} ({item.yearsServed} yr{item.yearsServed === 1 ? '' : 's'})
                  </div>
                </div>
              );
            })}
          </div>
        </CollapsibleSection>
      )}
      </>
      )}

      {/* #3 Starfighter Squadron & Capital Flagship Command + #5 Secret Identity & Fulcrum Espionage */}
      {activeSubTab === 'fleet_covert' && (
        <CareerFleetAndEspionageSections
          state={state}
          catalog={catalog}
          onCommitState={onCommitExpansionState}
          defaultOpen
        />
      )}
    </div>
  );
});
