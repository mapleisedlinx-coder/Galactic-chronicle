import { getActionRepeatPreview, isOutOfActions } from '../engine/actionPoints';
import { focusPanel } from './wayfinding';
import { AffairsDesk } from './AffairsDesk';
import { Boardroom } from './LazyConsoles';
import { ServiceDesk } from './ServiceDesk';
import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowUpRight,
  Award,
  Briefcase,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Circle,
  Coins,
  Crown,
  FileText,
  Gamepad2,
  Gavel,
  Globe2,
  History,
  Landmark,
  Lock,
  Megaphone,
  Rocket,
  Route,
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
  MythicSovereignActionId,
  PoliticalActionId,
  RallyCelebrationPayload,
} from '../engine/types';
import { isJediYounglingJob } from '../engine/jediYounglingRecruitment';
import {
  ADULT_AGE,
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
  getApexJobLadderForCharacter,
  getAvailableDivergenceScenarios,
  getAvailableJobOperations,
  getBusinessOwnerPortfolioSummary,
  getUnderworldSyndicateSummary,
  getVenueMarketDemandMultiplier,
  getCareerPathSummary,
  getCareerStandingLabel,
  getCharacterCareerTier,
  getEffectiveEraData,
  getEffectiveJobSalaryWithTempEvent,
  getElectionOverview,
  getEraHorizonForecast,
  getFactionById,
  getGalacticDirectivesForCharacter,
  getJobById,
  getJobsForEra,
  getLegislativeBills,
  getMinigamesForJob,
  getPoliticalMenuSummary,
  getPromotionGapAnalysis,
  getRequiredPlanetsForJob,
  getSovereigntySummaryForCharacter,
  getTierAuthorityProfile,
  getTravelCost,
  getUpcomingCareerMilestonesForEra,
  executeMythicSovereignAction,
  manageVenueBusiness,
  ensureCommandHierarchyState,
  getDoctrineCabinetSummary,
  getEffectiveCommandTier,
  getSovereigntyStatecraftOptions,
  classifyMilitaryCareer,
} from '../engine/engine';
import type { MilitaryDeploymentOption } from '../engine/types';
import type { ExpansionCommitFn } from './ExpansionPanels';
import { CareerFleetAndEspionageSections } from './GalacticSystems2To7Panels';
import { Frontlines } from './Frontlines';
import { BeaconCommand } from './BeaconCommand';
import { MilitaryOperationsDesk } from './MilitaryOperationsDesk';
import { UnderworldSyndicateTab } from './UnderworldSyndicateTab';
import { CareerSovereigntySection } from './CareerSovereigntySection';
import { CareerSupremacySection } from './CareerSupremacySection';
import type { GameActionId } from './ActionLauncherGrid';
import type { PathOpsDeskId } from '../engine/subTabNavigation';

export type CareerSubTabId =
  | 'duty'
  | 'ops'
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
  unlockedOps?: PathOpsDeskId[];
  initialOpsDesk?: PathOpsDeskId;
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
}) => {
  const [localSubTab, setLocalSubTab] = useState<CareerSubTabId>('duty');
  const availableOps = useMemo<PathOpsDeskId[]>(
    () =>
      unlockedOps && unlockedOps.length > 0
        ? unlockedOps
        : ['syndicate', 'fleet_covert', 'sovereignty', 'supremacy'],
    [unlockedOps]
  );
  const [selectedOpsDesk, setSelectedOpsDesk] = useState<PathOpsDeskId>(
    () => (initialOpsDesk && availableOps.includes(initialOpsDesk) ? initialOpsDesk : availableOps[0])
  );
  useEffect(() => {
    if (initialOpsDesk && availableOps.includes(initialOpsDesk)) {
      setSelectedOpsDesk(initialOpsDesk);
    } else if (!availableOps.includes(selectedOpsDesk)) {
      setSelectedOpsDesk(availableOps[0]);
    }
  }, [initialOpsDesk, availableOps, selectedOpsDesk]);

  const rawSubTab = controlledSubTab ?? localSubTab;
  const activeSubTab: Exclude<CareerSubTabId, 'ops'> =
    rawSubTab === 'ops' ? selectedOpsDesk : rawSubTab;
  const setActiveSubTab = (tab: CareerSubTabId) => {
    if (tab === 'syndicate' || tab === 'fleet_covert' || tab === 'sovereignty' || tab === 'supremacy') {
      if (availableOps.includes(tab)) {
        setSelectedOpsDesk(tab);
      }
      if (controlledSubTab === 'ops') {
        onSubTabChange?.('ops');
        return;
      }
    }
    setLocalSubTab(tab);
    onSubTabChange?.(tab);
  };
  useEffect(() => {
    if (requestedSubTab?.tab) {
      setLocalSubTab(requestedSubTab.tab);
    }
  }, [requestedSubTab]);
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
        (opt) => opt.unlocked && !opt.usedThisYear && opt.cooldownRemainingYears === 0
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

  const handleMythicAction = (actionId: MythicSovereignActionId) => {
    if (!onCommitExpansionState) return;
    const res = executeMythicSovereignAction(state, actionId, catalog);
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
    isOutOfActions(state) ||
    Boolean(state.pendingEventId) ||
    Boolean(state.pendingTransitionId) ||
    Boolean(state.pendingCareerMilestoneId);

  const unlockedDirectivesCount = galacticDirectives.filter((d) => d.unlocked).length;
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

      {activeSubTab === 'duty' && !state.prison && onCommitExpansionState && onLaunchMilitaryDeployment &&
        ((militaryBranch && state.age>=16) || state.frontlines) && (
          <Frontlines key={'frontlines-'+state.id} state={state} catalog={catalog}
            commit={onCommitExpansionState} deploy={onLaunchMilitaryDeployment} />
      )}
      {activeSubTab === 'duty' && !state.prison && onCommitExpansionState && onLaunchMilitaryDeployment &&
        (militaryBranch || state.beacon || Boolean(state.militaryCombat?.kiaMemorials?.length)) && (
          <BeaconCommand key={'beacon-'+state.id} state={state} catalog={catalog}
            commit={onCommitExpansionState} deploy={onLaunchMilitaryDeployment} />
        )}

      {activeSubTab === 'duty' && onCommitExpansionState && (militaryBranch || state.serviceRecord) && (
        <ServiceDesk state={state} job={currentJob} promotion={promoCheck} commit={onCommitExpansionState}
          openPromotion={() => {
            setOpenAssignment(true);
            requestAnimationFrame(() => document.querySelector<HTMLElement>('[data-testid="promotion-branches-section"]')?.scrollIntoView({block:'center'}));
          }}
          deploy={onLaunchMilitaryDeployment && militaryBranch && currentJob ?
            <MilitaryOperationsDesk state={state} catalog={catalog} currentJob={currentJob} branch={militaryBranch}
              disabled={!state.alive || Boolean(state.prison)} onLaunchDeployment={onLaunchMilitaryDeployment}
              onOpenShips={onSelectAction ? () => onSelectAction('ship_quarters') : undefined}/> : null}
        />
      )}

      {activeSubTab === 'duty' && onCommitExpansionState && (
        <>
          <AffairsDesk key={state.id} life={state} catalog={catalog} />
          <Boardroom state={state} catalog={catalog} commit={onCommitExpansionState} />
        </>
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

      {rawSubTab === 'ops' && availableOps.length > 1 && (
        <CareerOpsDeskSwitcher
          availableOps={availableOps}
          selectedOpsDesk={selectedOpsDesk}
          onSelect={setSelectedOpsDesk}
        />
      )}

      {/* LEADERSHIP TAB (Command & Cabinet: Subordinate Council, 5-Slot Doctrine Chamber, Policy Charters & Directives) */}
      {activeSubTab === 'sovereignty' && (
        <CareerSovereigntySection
          state={state}
          catalog={catalog}
          currentJob={currentJob}
          currentFaction={currentFaction}
          dutyDisabled={dutyDisabled}
          sovereigntySummary={sovereigntySummary}
          tierAuthority={tierAuthority}
          apexJobLadder={apexJobLadder}
          divergenceScenarios={divergenceScenarios}
          selectedScenarioId={selectedScenarioId}
          onSelectScenarioId={setSelectedScenarioId}
          activeScenarioId={activeScenarioId}
          activeScenario={activeScenario}
          onOpenSupremacy={() => setActiveSubTab('supremacy')}
          onExecuteDirective={onExecuteDirective}
          onCommitExpansionState={onCommitExpansionState}
          onMythicAction={handleMythicAction}
        />
      )}

      {/* SUPREMACY TAB (Apex & Galaxy: 7-Echelon Matrix I–VII, Tier 16–20 Prerogatives, Dynastic Succession Laws, Mythic Powers XIII–XX & Crisis War Room) */}
      {activeSubTab === 'supremacy' && (
        <CareerSupremacySection
          state={state}
          catalog={catalog}
          currentFaction={currentFaction}
          dutyDisabled={dutyDisabled}
          sovereigntySummary={sovereigntySummary}
          tierAuthority={tierAuthority}
          apexJobLadder={apexJobLadder}
          galacticState={galacticState}
          onOpenSovereignty={() => setActiveSubTab('sovereignty')}
          onOpenSyndicate={() => setActiveSubTab('syndicate')}
          onPromote={onPromote}
          onSelectAction={onSelectAction}
          onCommitExpansionState={onCommitExpansionState}
          onMythicAction={handleMythicAction}
        />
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
      <CollapsibleSection
        testId="career-assignment-section"
        title="Current assignment & promotion"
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
                        {(() => {
                          const opPreview = getActionRepeatPreview(state, `job_op:${op.id}`);
                          return (
                            <button
                              type="button"
                              disabled={dutyDisabled}
                              onClick={() => onExecuteJobOperation(op.id)}
                              data-testid={`job-op-btn-${op.riskTier}`}
                              aria-label={
                                opPreview.multiplier < 1
                                  ? `${op.title} (${opPreview.pct}% gain)`
                                  : op.title
                              }
                              className="flex-1 flex flex-col justify-between gap-2 text-left rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E0A43E] disabled:cursor-not-allowed"
                            >
                              <div className="space-y-1.5 w-full">
                                <div className="flex items-center justify-between gap-1.5">
                                  <span className={`font-mono-tabular text-[10px] font-bold uppercase px-1.5 py-0.5 rounded ${badgeStyle}`}>
                                    {riskLabel}
                                  </span>
                                  <span className="font-mono-tabular text-[10px] text-[#94A3B8] truncate">
                                    {opPreview.multiplier < 1 ? (
                                      <span
                                        className={`font-semibold ${
                                          opPreview.pct <= 35 ? 'text-[#F5A3A3]' : 'text-[#F4D18C]'
                                        }`}
                                      >
                                        {opPreview.pct}% gain ·{' '}
                                      </span>
                                    ) : null}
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
                          );
                        })()}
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
                    {state.sandboxRules?.unlimitedActions ? '∞' : `${state.actionsRemaining}/${state.maxActionsPerYear}`} actions left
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

      {/* Career Command Readiness Strip */}
      <CollapsibleSection
        sectionKey="career_command_strip"
        defaultOpen={false}
        compact
        testId="career-command-strip"
        title="Command Readiness"
        meta={`Tier ${tierAuthority.rankTier} · ${state.sandboxRules?.unlimitedActions ? '∞ AP' : `${state.actionsRemaining}/${state.maxActionsPerYear} AP`}`}
        borderClass="border-[#223042]"
        bgClass="bg-[#0D131B]/95"
      >
        <div className="px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2.5">
          <div className="font-mono-tabular text-xs text-[#CBD5E1] flex flex-wrap items-center gap-x-2 gap-y-1">
            <span>
              Actions <strong className="text-[#E0A43E]">{state.sandboxRules?.unlimitedActions ? '∞' : `${state.actionsRemaining}/${state.maxActionsPerYear}`}</strong>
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
      </CollapsibleSection>

      {/* BitLife Community Overhaul: Salary Renegotiation, Colleagues, Night Uni, Military 2.0 & Politics 2.0 */}
      {onCommitExpansionState && state.age >= 16 && (
        <CollapsibleSection
          id="career-living-overhaul"
          sectionKey="path_career_living_overhaul"
          defaultOpen={false}
          testId="career-living-overhaul-section"
          title="Pay, colleagues & night school"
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
                            isOutOfActions(state) ||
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
        title="Ranks & promotion requirements"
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
      <CollapsibleSection
        testId="career-registry-section"
        title="Era Career Registry"
        subtitle={`Tier ${playerTier} · Filter by service, faction or era`}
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
                const panel = document.getElementById('career-elections');
                if (panel) focusPanel(panel);
              }, 80);
            }}
            className="min-h-[44px] rounded-lg border border-[#E0A43E]/60 bg-[#211A0E] px-3.5 text-xs font-semibold text-[#FDE68A] hover:bg-[#2E2414] whitespace-nowrap"
          >
            Run for Office →
          </button>
        </div>
      )}

      {/* Career History Record */}
      {state.careerHistory.length > 0 && (
        <CollapsibleSection
          testId="career-history-section"
          title="Employment history"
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

type OpsDeskId = 'syndicate' | 'fleet_covert' | 'sovereignty' | 'supremacy';

const OPS_DESK_LABELS: Record<OpsDeskId, string> = {
  syndicate: 'Syndicate',
  fleet_covert: 'Fleet',
  sovereignty: 'Command',
  supremacy: 'Rule',
};

const CareerOpsDeskSwitcher: React.FC<{
  availableOps: OpsDeskId[];
  selectedOpsDesk: OpsDeskId;
  onSelect: (deskId: OpsDeskId) => void;
}> = ({ availableOps, selectedOpsDesk, onSelect }) => {
  const [isOpen, toggleOpen] = useCollapsiblePreference('menu_ops_desk_switcher', true);
  return (
    <section
      aria-label="Unlocked operations switcher"
      data-testid="career-ops-desk-switcher"
      data-collapsed={isOpen ? 'false' : 'true'}
      className="rounded-lg border border-white/[0.1] bg-[#0B0F15] p-1.5 space-y-1.5"
    >
      <button
        type="button"
        data-testid="career-ops-desk-switcher-toggle"
        aria-expanded={isOpen}
        aria-label={`${isOpen ? 'Collapse' : 'Expand'} unlocked operations switcher`}
        onClick={toggleOpen}
        className="w-full min-h-[40px] px-2 rounded-md flex items-center justify-between gap-2 text-left hover:bg-white/[0.04] transition-colors"
      >
        <span className="text-xs font-bold text-[#F4F7FB] truncate">
          Operations · {OPS_DESK_LABELS[selectedOpsDesk]}
        </span>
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

      {isOpen && (
        <div
          role="tablist"
          aria-label="Unlocked operations"
          className="grid gap-1 pt-1 border-t border-white/[0.07]"
          style={{ gridTemplateColumns: `repeat(${availableOps.length}, minmax(0, 1fr))` }}
        >
          {availableOps.map((deskId) => {
            const active = selectedOpsDesk === deskId;
            return (
              <button
                key={deskId}
                type="button"
                role="tab"
                aria-selected={active}
                data-testid={`ops-desk-${deskId}`}
                onClick={() => onSelect(deskId)}
                className={`min-h-[40px] rounded-md px-2 text-xs font-semibold whitespace-nowrap transition-colors ${
                  active
                    ? 'bg-[#D98A2B] text-[#090B0E]'
                    : 'text-[#96A3B3] hover:text-[#ECEFF4] hover:bg-white/[0.04]'
                }`}
              >
                {OPS_DESK_LABELS[deskId]}
              </button>
            );
          })}
        </div>
      )}
    </section>
  );
};

