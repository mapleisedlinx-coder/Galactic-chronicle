import React, { Suspense, lazy } from 'react';
import {
  ArrowUpRight,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Circle,
  Crown,
  Lock,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { CollapsibleSection } from './CollapsibleSection';
import { SubTabBar } from './SubTabBar';
import { useCollapsiblePreference } from '../hooks/useCollapsiblePreference';
import { PinnedCareerGoalCard } from './PinnedCareerGoalCard';
import { UnifiedConsoleTabs, type UnifiedConsoleTabItem } from './UnifiedConsoleTabs';
import {
  evaluateBorderShiftImpact,
  resolveDisplacedCareerAction,
  type DisplacedCareerActionId,
} from '../engine/borderShiftImpact';
import { useCareerPanel } from './career/useCareerPanel';
import type { CareerPanelProps } from './career/useCareerPanel';
import { AssignmentView } from './career/AssignmentView';
import { ReadinessView } from './career/ReadinessView';
import { JobBoardView } from './career/JobBoardView';
import { CareerWorkCard } from './career/CareerWorkCard';
import { WorkplaceDesk } from './WorkplaceDesk';
import { RegionalCauseCard } from './RegionalCauseCard';
import { actualCareerStation, careerNetwork } from '../engine/careerNetwork';
import { regionalLedger } from '../engine/regionalLedger';
import { regionalCausesAt } from '../engine/regionalCauses';
import { formatGalacticYear } from '../engine/enginePrimitives';
import { DirectoryContext } from './wayfinding';

const AffairsDesk = lazy(() =>
  import('./AffairsDesk').then((m) => ({ default: m.AffairsDesk }))
);
const ServiceDesk = lazy(() =>
  import('./ServiceDesk').then((m) => ({ default: m.ServiceDesk }))
);
const CareerFleetAndEspionageSections = lazy(() =>
  import('./GalacticSystems2To7Panels').then((m) => ({
    default: m.CareerFleetAndEspionageSections,
  }))
);
const Frontlines = lazy(() => import('./Frontlines').then((m) => ({ default: m.Frontlines })));
const MilitaryOperationsDesk = lazy(() =>
  import('./MilitaryOperationsDesk').then((m) => ({ default: m.MilitaryOperationsDesk }))
);
const UnderworldSyndicateTab = lazy(() =>
  import('./UnderworldSyndicateTab').then((m) => ({ default: m.UnderworldSyndicateTab }))
);
const SovereignCommandRoom = lazy(() =>
  import('./SovereignCommandRoom').then((m) => ({ default: m.SovereignCommandRoom }))
);
const BusinessView = lazy(() =>
  import('./career/BusinessView').then((m) => ({ default: m.BusinessView }))
);
const ElectionsView = lazy(() =>
  import('./career/ElectionsView').then((m) => ({ default: m.ElectionsView }))
);
const CommandView = lazy(() =>
  import('./career/CommandView').then((m) => ({ default: m.CommandView }))
);

const CareerModuleFallback = (
  <div className="rounded-xl border border-white/[0.08] bg-[#10151E] p-4 text-xs font-mono-tabular text-[#94A3B8]">
    Loading career console...
  </div>
);

export type { CareerSubTabId } from './career/useCareerPanel';

export const CareerPanel: React.FC<CareerPanelProps> = React.memo((props) => {
  const simpleMode = Boolean(props.simpleMode);
  const panel = useCareerPanel(props);
  const {
    state,
    catalog,
    onApplyJob,
    onPromote,
    onExecuteDirective,
    onTravelPlanet,
    onSelectAction,
    onCommitExpansionState,
    onLaunchMilitaryDeployment,
    hideHeaderNav,
    visibleOpsDesks,
    selectedOpsDesk,
    setSelectedOpsDesk,
    sovereignLens,
    setSovereignLens,
    sovereignAgendaPending,
    rawSubTab,
    activeSubTab,
    setActiveSubTab,
    setSelectedScenarioId,
    openCareerPath,
    toggleCareerPath,
    setSelectedMilestoneTier,
    setOpenAssignment,
    currentJob,
    militaryBranch,
    currentFaction,
    promoCheck,
    tierAuthority,
    sovereigntySummary,
    careerPath,
    apexJobLadder,
    activeCareerMilestone,
    divergenceScenarios,
    handleMythicAction,
    activeScenarioId,
    activeScenario,
    galacticState,
    handleCareerPathShortcut,
    dutyDisabled,
    currentMerit,
    careerSubTabs,
  } = panel;

  const actualStation=actualCareerStation(state,catalog);
  const employment=careerNetwork(state),notice=employment.notice,disruption=employment.lastDisruption;
  const directory=React.useContext(DirectoryContext);
  const agenda=directory.find(x=>x.id==='jump-year'&&!x.locked);
  const route=state.timeline?.id??state.id;
  const validNotice=actualStation&&notice?.owner===state.id&&notice.route===route&&notice.jobId===actualStation.job.id&&notice.employerId===actualStation.employer.id&&notice.historyIndex===actualStation.historyIndex&&notice.startedYear===actualStation.startedYear;
  const actualClosure=disruption?.owner===state.id&&disruption.route===route&&disruption.outcome==='closed'?disruption:null;
  const causeLabel=(id:string,planet:string)=>regionalCausesAt(state,planet).find(x=>x.id===id)?.label??regionalLedger(state).records.find(x=>x.cause.id===id&&x.cause.planet===planet)?.cause.label??'Recorded regional disruption';

  return (
    <div className="datapad-stack">
      {!hideHeaderNav && (
        <SubTabBar
          ariaLabel="Job sections"
          testIdPrefix="career-subtab"
          items={careerSubTabs}
          activeId={activeSubTab === 'sovereignty' ? 'supremacy' : activeSubTab}
          onChange={setActiveSubTab}
          summary={
            <>
              <span className="text-[#D98A2B] font-semibold">
                {activeSubTab === 'sovereignty' || activeSubTab === 'supremacy'
                  ? 'Sovereign Command Room · Reign, Staff & Dynasty'
                  : activeSubTab === 'syndicate'
                    ? 'Syndicate · Underworld & Smuggling'
                    : sovereigntySummary.sovereigntyTitle}
              </span>{' '}
              · Tier {sovereigntySummary.rankTierRoman} · Merit {currentMerit}/100
            </>
          }
        />
      )}

      {(activeSubTab==='duty'||activeSubTab==='jobs')&&actualStation&&<RegionalCauseCard state={state} catalog={catalog} planetId={actualStation.employer.planetId} compact pid="career-regional-cause"/>}
      {(activeSubTab==='duty'||activeSubTab==='jobs')&&validNotice&&notice?.causeId&&<section data-testid="career-regional-notice" data-source-id={notice.causeId} className="rounded-lg border border-[#D79A58]/60 bg-[#291D13] p-3 space-y-2 text-xs text-[#CBD5E1]">
        <h3 className="font-bold text-sm text-[#F4D18C]">Actual posting under review · {actualStation?.employer.name}</h3>
        <p>{actualStation?.job.title} · {causeLabel(notice.causeId,actualStation!.employer.planetId)}. Notice recorded {formatGalacticYear(notice.year)}{notice.observedYears!==undefined?' · '+notice.observedYears+' documented observation'+(notice.observedYears===1?'':'s'):''}.</p>
        <p>This notice is not a dismissal. Review the real work options in Your Year or compare eligible roles. You may continue ordinarily; decisions and any eventual change must use the owning employment system.</p>
        {agenda&&<button type="button" data-testid="career-regional-review-jump" className="min-h-[46px] w-full rounded-lg border border-amber-300/40 text-[#F4D18C] font-semibold px-3" onClick={agenda.action}>Open Your Year decisions</button>}
      </section>}
      {activeSubTab==='jobs'&&actualClosure&&<section data-testid="career-regional-closure-receipt" data-source-id={actualClosure.causeId} className="rounded-lg border border-[#41617A] bg-[#10202E] p-3 text-xs text-[#CBD5E1] space-y-1">
        <h3 className="font-bold text-white">Recorded employment closure · {formatGalacticYear(actualClosure.year)}</h3>
        <p>{causeLabel(actualClosure.causeId,actualClosure.planetId)}. Your real posting ended; recorded severance {actualClosure.severance.toLocaleString()} cr. Qualifications and rank history remain. This is a settled receipt, not a repeatable payout.</p>
      </section>}
      {(() => {
        if (activeSubTab !== 'duty' && activeSubTab !== 'jobs') return null;
        const borderImpact = evaluateBorderShiftImpact(state, catalog, actualStation?.employer.planetId??state.currentPlanetId);
        if (!borderImpact.currentJobDisplaced || !onCommitExpansionState) return null;
        const handleResolveDisplaced = (actionId: DisplacedCareerActionId) => {
          const res = resolveDisplacedCareerAction(state, catalog, actionId);
          onCommitExpansionState(res.state, res.message, res.success ? 'confirm' : 'hazard');
        };
        return (
          <section
            data-testid="career-border-displacement-card"
            aria-label="Regime change and accreditation notice"
            className="rounded-xl border border-[#D98A2B]/55 bg-[#17120A] p-3.5 sm:p-4 space-y-2.5"
          >
            <div className="space-y-0.5">
              <div className="font-mono-tabular text-[10px] uppercase tracking-[0.12em] text-[#E0A43E]">
                Border Shift · Accreditation Notice
              </div>
              <h3 className="text-sm font-bold text-white">
                {borderImpact.controllerName} now holds {borderImpact.planetName}
              </h3>
              <p className="text-xs text-[#CBD5E1] leading-relaxed">
                Your actual {borderImpact.currentJobFactionName ?? 'faction'} posting is affected by the new administration. Review the lawful options below. This notice is not an automatic job loss.
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {borderImpact.transferOptions.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  data-testid={`career-displaced-action-${opt.id}`}
                  disabled={!opt.available}
                  onClick={() => handleResolveDisplaced(opt.id)}
                  className="min-h-[46px] rounded-lg border border-white/[0.12] bg-[#0D131D] hover:border-[#E0A43E] px-3 py-2 text-left space-y-0.5 transition-colors disabled:opacity-45 disabled:cursor-not-allowed"
                >
                  <div className="text-xs font-semibold text-white">
                    {opt.label}
                    {opt.costCredits > 0 ? ` (${opt.costCredits.toLocaleString()} cr)` : ''}
                  </div>
                  <div className="text-[11px] text-[#9FB0C3] leading-snug">
                    {opt.unavailableReason ?? opt.summary}
                  </div>
                </button>
              ))}
            </div>
          </section>
        );
      })()}

      {activeSubTab === 'jobs' && !state.currentJobId && <CareerWorkCard state={state} catalog={catalog} commit={onCommitExpansionState} />}

      {activeSubTab === 'jobs' && state.pinnedCareerGoal && (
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

      {rawSubTab === 'ops' && visibleOpsDesks.length > 1 && (
        <CareerOpsDeskSwitcher
          availableOps={visibleOpsDesks}
          selectedOpsDesk={selectedOpsDesk}
          sovereignAgendaPending={sovereignAgendaPending}
          onSelect={setSelectedOpsDesk}
        />
      )}

      {/* UNIFIED SOVEREIGN COMMAND ROOM (3-Lens Switcher: Reign & Crises, Staff & Decrees, Dynasty + Yearly Sovereign Agenda) */}
      {(activeSubTab === 'sovereignty' || activeSubTab === 'supremacy') && (
        <Suspense fallback={CareerModuleFallback}>
          <SovereignCommandRoom
            state={state}
            catalog={catalog}
            currentJob={currentJob}
            currentFaction={currentFaction}
            dutyDisabled={dutyDisabled}
            activeLens={sovereignLens}
            onSelectLens={setSovereignLens}
            sovereigntySummary={sovereigntySummary}
            tierAuthority={tierAuthority}
            apexJobLadder={apexJobLadder}
            galacticState={galacticState}
            divergenceScenarios={divergenceScenarios}
            activeScenarioId={activeScenarioId}
            activeScenario={activeScenario}
            onSelectScenarioId={setSelectedScenarioId}
            onOpenSyndicate={() => setActiveSubTab('syndicate')}
            onPromote={onPromote}
            onSelectAction={onSelectAction}
            onExecuteDirective={onExecuteDirective}
            onCommitExpansionState={onCommitExpansionState}
            onMythicAction={handleMythicAction}
          />
        </Suspense>
      )}

      {/* SYNDICATE TAB (Underworld & Smuggling: Vigo / Shadow Vigo Ladders & Dynamic Influence-Based Smuggling Route Control) */}
      {activeSubTab === 'syndicate' && (
        <Suspense fallback={CareerModuleFallback}>
          <UnderworldSyndicateTab
            state={state}
            catalog={catalog}
            dutyDisabled={dutyDisabled}
            onApplyJob={onApplyJob}
            onPromote={onPromote}
            onCommitExpansionState={onCommitExpansionState}
            onOpenSupremacy={() => setActiveSubTab('supremacy')}
          />
        </Suspense>
      )}

      {/* COMPANY HQ MENU (Dedicated Career Sub-Tab: Overview, Recharts Financial History, Perks, C-Suite & Buyouts) */}
      {activeSubTab === 'company' && (
        <Suspense fallback={CareerModuleFallback}>
          <BusinessView panel={panel} mode="full" />
        </Suspense>
      )}

      {/* v8.0 Line of Work: Current Role, Workplace Desk & Promotion Review on top; extra desks folded below */}
      {activeSubTab === 'duty' && (
      <>
      <WorkplaceDesk
        state={state}
        catalog={catalog}
        commit={onCommitExpansionState}
        onOpenJobsBoard={() => setActiveSubTab('jobs')}
      />

      <AssignmentView panel={panel} />

      {/* Compact Company HQ Quick-Launch Banner inside Current Role */}
      <Suspense fallback={null}>
        <BusinessView panel={panel} mode="banner" />
      </Suspense>

      {state.pinnedCareerGoal && (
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

      {onCommitExpansionState && (() => {
        const dutyTabs: UnifiedConsoleTabItem[] = [];
        if (!state.prison && onLaunchMilitaryDeployment && ((militaryBranch && state.age >= 16) || state.frontlines)) {
          dutyTabs.push({
            id: 'frontlines',
            label: 'Frontlines',
            content: (
              <Frontlines
                key={'frontlines-' + state.id}
                state={state}
                catalog={catalog}
                commit={onCommitExpansionState}
                deploy={onLaunchMilitaryDeployment}
              />
            ),
          });
        }
        if (militaryBranch || state.serviceRecord) {
          dutyTabs.push({
            id: 'service',
            label: 'Service Desk',
            content: (
              <ServiceDesk
                state={state}
                job={currentJob}
                promotion={promoCheck}
                commit={onCommitExpansionState}
                openPromotion={() => {
                  setOpenAssignment(true);
                  requestAnimationFrame(() =>
                    document
                      .querySelector<HTMLElement>('[data-testid="promotion-branches-section"]')
                      ?.scrollIntoView({ block: 'center' })
                  );
                }}
                deploy={
                  onLaunchMilitaryDeployment && militaryBranch && currentJob ? (
                    <MilitaryOperationsDesk
                      state={state}
                      catalog={catalog}
                      currentJob={currentJob}
                      branch={militaryBranch}
                      disabled={!state.alive || Boolean(state.prison)}
                      onLaunchDeployment={onLaunchMilitaryDeployment}
                      onOpenShips={onSelectAction ? () => onSelectAction('ship_quarters') : undefined}
                    />
                  ) : null
                }
              />
            ),
          });
        }
        dutyTabs.push({
          id: 'affairs',
          label: 'Affairs',
          content: <AffairsDesk key={state.id} life={state} catalog={catalog} />,
        });

        return (
          <Suspense fallback={CareerModuleFallback}>
            <UnifiedConsoleTabs
              sectionId="career_duty"
              testIdPrefix="career-duty-consoles"
              title="Active Duty & Sector Consoles"
              subtitle="Frontlines, service desk, and sector affairs tucked cleanly below your role"
              defaultOpen={!simpleMode}
              tabs={dutyTabs}
            />
          </Suspense>
        );
      })()}

      {/* Career Command Readiness Strip */}
      {!simpleMode && <ReadinessView panel={panel} />}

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
                const isSupremacyZone = stepTier >= 15;
                const isThresholdZone = stepTier === 14;
                const isPreserveZone = stepTier >= 6 && stepTier <= 13;
                const isMilestone =
                  stepTier === 1 ||
                  stepTier === 3 ||
                  stepTier === 6 ||
                  stepTier === 10 ||
                  stepTier === 13 ||
                  stepTier === 14 ||
                  stepTier === 15 ||
                  stepTier === 18 ||
                  stepTier === 20;
                return (
                  <div key={stepTier} className="flex flex-col items-center gap-1">
                    <div
                      title={`Tier ${stepTier}${
                        isSupremacyZone
                          ? ' · True Supremacy'
                          : isThresholdZone
                            ? ' · Threshold of Supremacy'
                            : isPreserveZone
                              ? ' · Faction Preservation'
                              : ' · Local Service'
                      }${isMilestone ? ' Milestone' : ''}`}
                      className={`h-3 w-full rounded-sm transition-colors duration-200 ${
                        filled
                          ? isSupremacyZone
                            ? 'bg-[#E0A43E]'
                            : isThresholdZone
                              ? 'bg-[#F4D18C]'
                              : isPreserveZone
                                ? 'bg-[#38BDF8]'
                                : 'bg-[#64748B]'
                          : isThresholdZone
                            ? 'bg-[#3A2D18] border border-[#E0A43E]/40'
                            : isMilestone
                              ? 'bg-[#263448]'
                              : 'bg-[#17202D]'
                      } ${isCurrent ? 'ring-2 ring-white/80' : ''}`}
                    />
                    <span
                      className={`font-mono-tabular text-[10px] leading-none ${
                        isMilestone
                          ? isSupremacyZone
                            ? filled
                              ? 'font-bold text-[#FDE68A]'
                              : 'font-bold text-[#E0A43E]'
                            : isThresholdZone
                              ? 'font-bold text-[#F4D18C]'
                              : isPreserveZone
                                ? filled
                                  ? 'font-bold text-[#7DD3FC]'
                                  : 'font-semibold text-[#38BDF8]'
                                : filled
                                  ? 'font-bold text-white'
                                  : 'font-semibold text-[#CBD5E1]'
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

            {/* Unboxed 4-band legend */}
            <div
              data-testid="career-band-legend"
              className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-mono-tabular text-[#94A3B8] pt-1"
            >
              <span><strong className="text-[#CBD5E1]">T1–5</strong> Local</span>
              <span aria-hidden="true" className="text-[#475569]">·</span>
              <span><strong className="text-[#7DD3FC]">T6–13</strong> Preserve</span>
              <span aria-hidden="true" className="text-[#475569]">·</span>
              <span><strong className="text-[#F4D18C]">T14</strong> Threshold</span>
              <span aria-hidden="true" className="text-[#475569]">·</span>
              <span><strong className="text-[#FDE68A]">T15–20</strong> Supremacy</span>
            </div>

            {/* 9 Interactive Milestone Nodes (T1, T3, T6, T10, T13, T14, T15, T18, T20) */}
            <div className="pt-2 grid grid-cols-3 gap-2">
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
                        ? m.tier >= 14
                          ? 'border-[#E0A43E] bg-[#221A0F] ring-1 ring-[#E0A43E]/70'
                          : m.tier >= 6
                            ? 'border-[#38BDF8] bg-[#10253A] ring-1 ring-[#38BDF8]/70'
                            : 'border-[#CBD5E1] bg-[#18212F] ring-1 ring-[#CBD5E1]/50'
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
                          step.rankTier >= 15
                            ? 'font-semibold text-[#F4D18C]'
                            : step.rankTier >= 14
                              ? 'font-semibold text-[#38BDF8]'
                              : 'text-[#CBD5E1]'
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
      <Suspense fallback={null}>
        <ElectionsView panel={panel} />
        <CommandView panel={panel} />
      </Suspense>
      </>
      )}

      {/* Job Board Filter & Listings */}
      <JobBoardView panel={panel} />

      {/* #3 Starfighter Squadron & Capital Flagship Command + #5 Secret Identity & Fulcrum Espionage */}
      {activeSubTab === 'fleet_covert' && (
        <Suspense fallback={CareerModuleFallback}>
          <CareerFleetAndEspionageSections
            state={state}
            catalog={catalog}
            onCommitState={onCommitExpansionState}
            defaultOpen
          />
        </Suspense>
      )}
    </div>
  );
});

type OpsDeskId = 'syndicate' | 'fleet_covert' | 'sovereignty' | 'supremacy';

const OPS_DESK_LABELS: Record<OpsDeskId, string> = {
  syndicate: 'Syndicate',
  fleet_covert: 'Fleet',
  sovereignty: 'Sovereign Room',
  supremacy: 'Sovereign Room',
};

const CareerOpsDeskSwitcher: React.FC<{
  availableOps: OpsDeskId[];
  selectedOpsDesk: OpsDeskId;
  sovereignAgendaPending?: boolean;
  onSelect: (deskId: OpsDeskId) => void;
}> = ({ availableOps, selectedOpsDesk, sovereignAgendaPending = false, onSelect }) => {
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
            const isSovereignDesk = deskId === 'sovereignty' || deskId === 'supremacy';
            const active =
              selectedOpsDesk === deskId ||
              (isSovereignDesk &&
                (selectedOpsDesk === 'sovereignty' || selectedOpsDesk === 'supremacy'));
            return (
              <button
                key={deskId}
                type="button"
                role="tab"
                aria-selected={active}
                data-testid={isSovereignDesk ? 'ops-desk-sovereign' : `ops-desk-${deskId}`}
                onClick={() => onSelect(deskId)}
                className={`min-h-[44px] rounded-md px-2 text-xs font-semibold whitespace-nowrap transition-colors ${
                  active
                    ? 'bg-[#D98A2B] text-[#090B0E]'
                    : 'text-[#96A3B3] hover:text-[#ECEFF4] hover:bg-white/[0.04]'
                }`}
              >
                {OPS_DESK_LABELS[deskId]}
                {isSovereignDesk && sovereignAgendaPending && !active ? ' · Agenda' : ''}
              </button>
            );
          })}
        </div>
      )}
    </section>
  );
};

