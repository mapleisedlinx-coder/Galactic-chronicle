import { scaleRewardByMultiplier } from '../../engine/actionPoints';
import { getBusinessTierFromJobId } from '../../engine/businessEmpire';
import { getAnnualEconomyBreakdown } from '../../engine/simulation/annualEconomy';
import { quoteJobOperation } from '../../engine/simulation/jobOperations';
import { getJobMinigameRewardPreview } from '../../engine/simulation/minigameRewards';
import { quoteServiceExit, serviceExitText } from '../../engine/serviceObligations';
import { quoteBusinessExit } from '../../engine/businessExit';
import { checkJobMinigameEligibility } from '../../engine/catalogIndex';
import { useMemo, useState } from 'react';
import { getActionRepeatPreview } from '../../engine/actionPoints';
import {
  ArrowUpRight,
  Briefcase,
  Check,
  ChevronRight,
  Coins,
  Crown,
  FileText,
  Gamepad2,
  Gavel,
  Globe2,
  Landmark,
  Megaphone,
  Swords,
} from 'lucide-react';
import { CollapsibleSection } from '../CollapsibleSection';
import { ProfessionMasteryCard } from './ProfessionMasteryCard';
import { CareerArcCard } from './CareerArcCard';
import { FactionCrestSvg, RankInsigniaPlaqueSvg } from '../FactionAndRankSvg';
import { ActivitySceneThumb } from '../SceneBackdropBanner';
import { CharacterAvatar } from '../CharacterAvatar';
import { playerPortrait } from '../../engine/starlight';
import { BandAscensionModal } from '../BandAscensionModal';
import { SupremacyAscensionModal } from '../SupremacyAscensionModal';
import { SupremacyReignBanner } from '../SupremacyReignBanner';
import type { PromotionBranchOption } from '../../engine/types';
import { CINEMATIC_SCENES, resolveOperationSceneVisual } from '../../engine/visualAtmosphere';
import { isJediYounglingJob } from '../../engine/jediYounglingRecruitment';
import {
  ADULT_AGE,
  MIN_RETIREMENT_AGE,
  MIN_RETIREMENT_SERVICE_YEARS,
  buildSupremacyRoleCard,
  computeActiveSenateLawEffects,
  evaluateStatCheck,
  formatGalacticYear,
  getPromotionGapAnalysis,
  getRequiredPlanetsForJob,
  getSupremacyThronePerks,
  quoteCurrentVoyage,
} from '../../engine/engine';
import { RISK_LABEL } from './useCareerPanel';
import type { useCareerPanel } from './useCareerPanel';

type Props = Pick<ReturnType<typeof useCareerPanel>,
  | 'state'
  | 'catalog'
  | 'onPromote'
  | 'onResign'
  | 'onRetire'
  | 'onEndRetirement'
  | 'onLaunchJobMinigame'
  | 'onExecuteJobOperation'
  | 'onCommitExpansionState'
  | 'onPoliticalAction'
  | 'onTravelPlanet'
  | 'setActiveSubTab'
  | 'legislationDocketOpen'
  | 'setLegislationDocketOpen'
  | 'selectedBillId'
  | 'setSelectedBillId'
  | 'openAssignment'
  | 'toggleAssignment'
  | 'currentJob'
  | 'currentFaction'
  | 'promoCheck'
  | 'retirementCheck'
  | 'tierAuthority'
  | 'sovereigntySummary'
  | 'doctrineCabinet'
  | 'readyStatecraftCount'
  | 'legislativeBills'
  | 'galacticDirectives'
  | 'commandHierarchy'
  | 'maxSubordinates'
  | 'politicalSummary'
  | 'legislationCheck'
  | 'jobMinigames'
  | 'jobOperations'
  | 'standingBadge'
  | 'dutyDisabled'
  | 'unlockedDirectivesCount'
  | 'currentMerit'
>;

export function AssignmentView({ panel }: { panel: Props }) {
  const {
    state,
    catalog,
    onPromote,
    onResign,
    onRetire,
    onEndRetirement,
    onLaunchJobMinigame,
    onExecuteJobOperation,
    onCommitExpansionState,
    onPoliticalAction,
    onTravelPlanet,
    setActiveSubTab,
    legislationDocketOpen,
    setLegislationDocketOpen,
    selectedBillId,
    setSelectedBillId,
    openAssignment,
    toggleAssignment,
    currentJob,
    currentFaction,
    promoCheck,
    retirementCheck,
    tierAuthority,
    sovereigntySummary,
    doctrineCabinet,
    readyStatecraftCount,
    legislativeBills,
    galacticDirectives,
    commandHierarchy,
    maxSubordinates,
    politicalSummary,
    legislationCheck,
    jobMinigames,
    jobOperations,
    standingBadge,
    dutyDisabled,
    unlockedDirectivesCount,
    currentMerit,
  } = panel;

  const [pendingBandPromo, setPendingBandPromo] = useState<{
    option: PromotionBranchOption;
    initialChoiceId?: string;
  } | null>(null);

  const [selectedDilemmaByJob, setSelectedDilemmaByJob] = useState<Record<string, string>>({});
  const [charterOpen, setCharterOpen] = useState(false);
  const supremacyRoleCard = useMemo(
    () => buildSupremacyRoleCard(state, catalog),
    [state, catalog]
  );
  const supremacyThronePerks = useMemo(
    () => getSupremacyThronePerks(state, catalog),
    [state, catalog]
  );

  const projectedSalary = useMemo(() => currentJob && state.alive ? getAnnualEconomyBreakdown(state,catalog,true).salary : 0,[state,catalog,currentJob]);
  const serviceExit=quoteServiceExit(state,catalog);
  const pendingService=state.serviceObligation?.status==='pending'?catalog.jobs.find(j=>j.id===state.serviceObligation?.entryJobId):null;
  return (
    <>
      <CollapsibleSection
        testId="career-assignment-section"
        title="Current assignment & promotion"
        subtitle={
          currentJob
            ? `${currentJob.title} · ${currentJob.rankLabel} (${tierAuthority.impactPct}% Galactic Impact)`
            : state.retirement
              ? `Retired ${state.retirement.formerJobTitle}`
              : pendingService ? 'Training for '+pendingService.title : 'Unassigned Citizen'
        }
        meta={
          currentJob
            ? `${projectedSalary.toLocaleString()} cr/yr ${getBusinessTierFromJobId(currentJob.id)>0?'owner compensation':'wage'} forecast`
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
        {onCommitExpansionState && <CareerArcCard state={state} catalog={catalog} commit={onCommitExpansionState}/>}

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
                  <CharacterAvatar {...playerPortrait(state,state.age,currentJob)} size="xl" dataTestId="assignment-character-portrait" />
                  <FactionCrestSvg
                    factionId={currentFaction?.id ?? currentJob.faction}
                    factionName={currentFaction?.name ?? currentJob.faction}
                    size={30}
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
                      tierAuthority.rankTier >= 15
                        ? 'border-[#E0A43E]/70 bg-[#221A10] text-[#F4D18C]'
                        : tierAuthority.rankTier >= 14
                          ? 'border-[#38BDF8]/70 bg-[#0F2437] text-[#7DD3FC]'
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
                    data-testid="open-sovereignty-tab-btn"
                    onClick={() => setActiveSubTab('supremacy')}
                    className="min-h-[44px] px-4 py-2 rounded-lg border border-[#E0A43E]/65 bg-[#E0A43E]/15 text-xs font-bold text-[#F4D18C] hover:bg-[#E0A43E] hover:text-[#090D12] whitespace-nowrap inline-flex items-center justify-center gap-1.5 transition-colors"
                  >
                    <span>Sovereign Room</span>
                    <ArrowUpRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  </button>
                </div>
              </div>
              {(supremacyThronePerks.isActive || supremacyThronePerks.isThreshold) && (
                <div className="mt-3">
                  <SupremacyReignBanner
                    roleCard={supremacyRoleCard}
                    thronePerks={supremacyThronePerks}
                    lastReaction={state.lastGalaxyReaction}
                    onOpenCharter={() => setCharterOpen(true)}
                    compact
                  />
                </div>
              )}
              {charterOpen && (
                <SupremacyAscensionModal
                  state={state}
                  catalog={catalog}
                  milestoneTier={Math.max(15, supremacyRoleCard.tier)}
                  replayMode
                  onClaim={() => setCharterOpen(false)}
                  onClose={() => setCharterOpen(false)}
                />
              )}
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

            {onCommitExpansionState && <ProfessionMasteryCard state={state} catalog={catalog} commit={onCommitExpansionState}/> }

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
                      ? `Temple Youngling Drills (${jobOperations.length} Assignments · 1 Action)`
                      : `Role-specific field assignments (${jobOperations.length} · 1 Action each)`}
                  </div>
                  <span className="font-mono-tabular text-[11px] text-[#94A3B8]">
                    {isJediYounglingJob(currentJob)
                      ? 'Build Force Attunement, Order Standing & Merit toward Padawan at Age 12'
                      : currentJob.title + ' · Successful actual assignments create promotion evidence; merit alone is not a promotion.'}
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
                          const opQuote=quoteJobOperation(state,catalog,op.id);
                          return (
                            <button
                              type="button"
                              disabled={!!opQuote.lock||!opQuote.operation}
                              onClick={() => onExecuteJobOperation(op.id)}
                              data-testid={`job-op-btn-${op.riskTier}`}
                              data-operation-id={op.id}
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
                                  On success: +{scaleRewardByMultiplier(op.creditReward,opPreview.multiplier).toLocaleString()} cr · +{scaleRewardByMultiplier(op.meritReward,opPreview.multiplier)} Merit · +{scaleRewardByMultiplier(op.repReward,opPreview.multiplier)} Rep
                                </div>
                                <div className="flex items-center justify-between gap-1">
                                  <span className="text-[#CBD5E1]">{opPreview.multiplier<1?opPreview.pct+"% base skill rewards":op.statDeltaSummary}</span>
                                  {checkRes ? (
                                    <span className={checkRes.passed ? 'text-[#4EBA87]' : 'text-[#E0A43E]'}>
                                      {checkRes.current}/{checkRes.threshold}
                                    </span>
                                  ) : (
                                    <span className="text-[#7DD3FC]">Safe</span>
                                  )}
                                </div>
                                {opQuote.lock&&<p data-testid={'job-operation-lock-'+op.id} className="text-[#F4D18C] break-words">{opQuote.lock}</p>}
                                {op.setback && op.statCheck && <p className="text-[#C5A996]">Possible setback: {op.setback.healthLoss ? `${op.setback.healthLoss} Health · ` : ''}{op.setback.moraleLoss} Morale</p>}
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
                    Job-Specific Duty Minigames ({jobMinigames.filter(mg => checkJobMinigameEligibility(state,mg,catalog).eligible).length} Available · Win/Mastery rewards)
                  </div>
                  <span className="font-mono-tabular text-[11px] text-[#94A3B8]">
                    {state.sandboxRules?.unlimitedActions ? '∞' : `${state.actionsRemaining}/${state.maxActionsPerYear}`} actions left
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  {jobMinigames.map((mg) => {
                    const gate = checkJobMinigameEligibility(state,mg,catalog);
                    const repeat = getActionRepeatPreview(state, `minigame:job:${mg.id}`);
                    const win = getJobMinigameRewardPreview(state,mg);
                    const mastery = getJobMinigameRewardPreview(state,mg,true,true);
                    return <button
                      key={mg.id}
                      data-testid="job-duty-minigame"
                      type="button"
                      disabled={dutyDisabled || !gate.eligible}
                      title={gate.reasons[0]}
                      onClick={() => onLaunchJobMinigame(mg)}
                      className="min-h-[54px] rounded-xl border border-[#2C3A4F] bg-[#151F2C] p-3 text-left transition-colors hover:border-[#E0A43E] hover:bg-[#1B2838] disabled:opacity-45 disabled:cursor-not-allowed space-y-1"
                    >
                      <div className="text-xs font-semibold text-white leading-snug">
                        {mg.title.split('—')[1]?.trim() ?? mg.title}
                      </div>
                      <p className="text-[11px] text-[#9FB0C3] leading-snug">{mg.subtitle}</p>
                      <div className="text-[10px] text-[#CBD5E1]">1 AP · Tier {currentJob.rankTier}{repeat.label && <span className="text-[#F4D18C]"> · {repeat.label}</span>}
                      </div>
                      <div className="font-mono-tabular text-[11px] text-[#4EBA87]">
                        {gate.eligible ? `+${win.credits.toLocaleString()}/${mastery.credits.toLocaleString()} cr · +${win.stat}/${mastery.stat} ${mg.primaryStat} base · +${win.merit}/${mastery.merit} Merit (win/mastery)` : gate.reasons[0]}
                      </div>
                    </button>;
                  })}
                </div>
              </div>
            )}

            {/* Branching Promotion Paths with Track-Tailored Checklist, Payoff & Dilemma */}
            {promoCheck.options.length > 0 ? (
              <div
                data-testid="promotion-branches-section"
                className="border-t border-[#1E2937] pt-3.5 space-y-3"
              >
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <div className="text-xs font-semibold uppercase tracking-wider text-[#E0A43E]">
                    {promoCheck.options.length > 1
                      ? `Promotion Paths (${promoCheck.options.length} Tracks Open)`
                      : 'Next Rank & Readiness'}
                  </div>
                  <div className="font-mono-tabular text-xs text-[#94A3B8]">
                    Duty Merit <strong className="text-[#38BDF8]">{currentMerit}/100</strong>
                  </div>
                </div>
                <div
                  className={`grid grid-cols-1 ${
                    promoCheck.options.length > 1 ? 'sm:grid-cols-2' : ''
                  } gap-3`}
                >
                  {promoCheck.options.map((opt) => {
                    const effYrs = opt.effectiveYearsRequired ?? currentJob.promotionPath.yearsRequired;
                    const baseYrs = opt.baseYearsRequired ?? effYrs;
                    const yrsServed = opt.yearsServed ?? state.yearsInCurrentJob;
                    const tenurePct = Math.min(100, Math.round((yrsServed / Math.max(1, effYrs)) * 100));
                    const preview = opt.rewardPreview;
                    const trackId = opt.trackId ?? preview?.trackId ?? 'civilian';
                    const trackLabel = opt.trackLabel ?? preview?.trackLabel ?? 'Career Track';
                    const darkForce = trackId === 'force' && state.forceAlignment <= -20;
                    const trackAccentText = darkForce
                      ? 'text-[#F87171]'
                      : trackId === 'senate'
                        ? 'text-[#38BDF8]'
                        : trackId === 'force'
                          ? 'text-[#7DD3FC]'
                          : trackId === 'syndicate'
                            ? 'text-[#4EBA87]'
                            : 'text-[#E0A43E]';
                    const trackBarBg = darkForce
                      ? 'bg-[#F87171]'
                      : trackId === 'senate'
                        ? 'bg-[#38BDF8]'
                        : trackId === 'force'
                          ? 'bg-[#7DD3FC]'
                          : trackId === 'syndicate'
                            ? 'bg-[#4EBA87]'
                            : 'bg-[#E0A43E]';
                    const trackBtnBg = darkForce
                      ? 'bg-[#EF4444] text-[#090D12] hover:bg-[#F87171]'
                      : trackId === 'senate' || trackId === 'force'
                        ? 'bg-[#38BDF8] text-[#090D12] hover:bg-[#7DD3FC]'
                        : trackId === 'syndicate'
                          ? 'bg-[#4EBA87] text-[#090D12] hover:bg-[#6EE7B7]'
                          : 'bg-[#E0A43E] text-[#090D12] hover:bg-[#EBBA61]';
                    const trackActiveRow = darkForce
                      ? 'border-[#F87171] bg-[#F87171]/10'
                      : trackId === 'senate' || trackId === 'force'
                        ? 'border-[#38BDF8] bg-[#38BDF8]/10'
                        : trackId === 'syndicate'
                          ? 'border-[#4EBA87] bg-[#4EBA87]/10'
                          : 'border-[#E0A43E] bg-[#E0A43E]/10';

                    const requiredPromoPlanets = getRequiredPlanetsForJob(opt.targetJob, catalog);
                    const isOnRequiredPromoPlanet =
                      requiredPromoPlanets.length === 0 ||
                      requiredPromoPlanets.some((p) => p.id === state.currentPlanetId);
                    const primaryPromoPlanet = requiredPromoPlanets[0] ?? null;
                    const promoTrip=primaryPromoPlanet?quoteCurrentVoyage(state,primaryPromoPlanet.id,catalog):null;

                    const checklist = opt.checklist ?? [];
                    const unmetCount = checklist.filter((item) => !item.met).length;
                    const gapAnalysis = !opt.eligible
                      ? getPromotionGapAnalysis(state, catalog, opt.targetJob.id)
                      : null;

                    const dilemma = opt.eligible ? preview?.dilemma : undefined;
                    const defaultChoice = dilemma
                      ? (dilemma.choices.find((c) => c.isDefault) ?? dilemma.choices[0])
                      : undefined;
                    const activeChoice = dilemma
                      ? (dilemma.choices.find((c) => c.id === selectedDilemmaByJob[opt.targetJob.id]) ??
                        defaultChoice)
                      : undefined;
                    const baseBonus = preview?.signingBonusCredits ?? 0;
                    const displayedBonus = activeChoice
                      ? Math.round((baseBonus * activeChoice.signingBonusMult) / 50) * 50
                      : baseBonus;
                    const salaryRaise =
                      preview?.salaryRaise ?? Math.max(0, opt.targetJob.salary - currentJob.salary);

                    return (
                      <div
                        key={opt.targetJob.id}
                        data-testid={`promotion-card-${opt.targetJob.id}`}
                        className="rounded-xl border border-[#253142] bg-[#0E141D] p-3.5 sm:p-4 flex flex-col justify-between gap-3.5"
                      >
                        <div className="space-y-3">
                          {/* Unboxed Header & Track Metadata */}
                          <div className="space-y-1">
                            <div className={`font-mono-tabular text-[11px] font-semibold ${trackAccentText}`}>
                              {trackLabel}
                              {preview?.standingLabel ? ` · ${preview.standingLabel}` : ''}
                              {opt.fastTrackActive && baseYrs > effYrs
                                ? ` · Fast-Tracked (${baseYrs}y → ${effYrs}y)`
                                : ''}
                            </div>
                            <div className="flex items-baseline justify-between gap-2">
                              <span className="text-base font-bold text-white leading-tight">
                                {opt.targetJob.title}
                              </span>
                              <span className="font-mono-tabular text-xs font-semibold text-[#6EE7B7] shrink-0">
                                {opt.targetJob.salary.toLocaleString()} cr/yr
                                {salaryRaise > 0 && (
                                  <span className="ml-1 text-[#86EFAC]">
                                    (+{salaryRaise.toLocaleString()})
                                  </span>
                                )}
                              </span>
                            </div>
                            <div className="font-mono-tabular text-[11px] text-[#94A3B8]">
                              {/^tier\s+/i.test(opt.targetJob.rankLabel)
                                ? opt.targetJob.rankLabel
                                : `Tier ${opt.targetJob.rankTier} · ${opt.targetJob.rankLabel}`}
                              {opt.trackNote ? ` · ${opt.trackNote}` : ''}
                            </div>
                          </div>

                          {/* Tenure Progress Bar */}
                          <div className="h-1.5 w-full rounded-full bg-[#182230] overflow-hidden">
                            <div
                              className={`h-full rounded-full transition-all duration-300 ${
                                opt.eligible ? 'bg-[#4EBA87]' : trackBarBg
                              }`}
                              style={{ width: `${Math.max(8, tenurePct)}%` }}
                            />
                          </div>

                          {/* Unboxed Tabular Readiness Checklist */}
                          {checklist.length > 0 && (
                            <div
                              data-testid={`promotion-checklist-${opt.targetJob.id}`}
                              className="border-t border-[#1E2937] pt-2.5 space-y-1.5"
                            >
                              <div className="flex items-baseline justify-between gap-2 font-mono-tabular text-[10px] uppercase tracking-wider text-[#94A3B8]">
                                <span>Readiness Checklist</span>
                                <span className={unmetCount === 0 ? 'text-[#4EBA87]' : 'text-[#F4D18C]'}>
                                  {unmetCount === 0 ? 'Ready' : `${unmetCount} remaining`}
                                </span>
                              </div>
                              <div className="divide-y divide-[#182230]">
                                {checklist.map((item, idx) => (
                                  <div
                                    key={`${item.kind}-${item.label}-${idx}`}
                                    data-checklist-kind={item.kind}
                                    data-checklist-label={item.label}
                                    data-checklist-met={String(item.met)}
                                    className="py-1.5 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-xs"
                                  >
                                    <div className="min-w-0 flex-1 space-y-0.5">
                                      <div className="flex flex-wrap items-baseline gap-2">
                                        <span
                                          className={`font-mono-tabular text-[11px] font-semibold ${
                                            item.met ? 'text-[#4EBA87]' : 'text-[#FCA5A5]'
                                          }`}
                                        >
                                          {item.met ? '✓ Met' : '• Short'}
                                        </span>
                                        <span className="font-medium text-[#E2E8F0]">{item.label}</span>
                                      </div>
                                      {item.note && (
                                        <div className="text-xs text-[#CBD5E1] leading-relaxed break-words">
                                          {item.note}
                                        </div>
                                      )}
                                    </div>
                                    <div className="flex items-center gap-2 shrink-0 ml-auto">
                                      <span className="font-mono-tabular text-[11px] text-[#CBD5E1]">
                                        {item.currentText} / {item.requiredText}
                                      </span>
                                      {!item.met &&
                                        (item.shortcut === 'duty_op' || item.shortcut === 'train_stat') &&
                                        jobOperations.length > 0 && (
                                          <button
                                            type="button"
                                            disabled={dutyDisabled}
                                            onClick={() =>
                                              onExecuteJobOperation(
                                                (jobOperations[1] ?? jobOperations[0]).id
                                              )
                                            }
                                            className="min-h-[32px] px-2 rounded border border-[#38BDF8]/45 bg-transparent text-[11px] font-semibold text-[#7DD3FC] hover:bg-[#0F2233] disabled:opacity-40 whitespace-nowrap"
                                          >
                                            {item.shortcutLabel}
                                          </button>
                                        )}
                                      {!item.met &&
                                        item.shortcut === 'travel_planet' &&
                                        item.planetId &&
                                        onTravelPlanet && (
                                          <button
                                            type="button"
                                            onClick={() => onTravelPlanet(item.planetId!)}
                                            className="min-h-[32px] px-2 rounded border border-[#4EA8DE]/50 bg-transparent text-[11px] font-semibold text-[#7DD3FC] hover:bg-[#0F2233] whitespace-nowrap"
                                          >
                                            {item.shortcutLabel}
                                          </button>
                                        )}
                                    </div>
                                  </div>
                                ))}
                              </div>
                            </div>
                          )}

                          {/* Flattened Payoff & Perks Summary */}
                          {preview && (
                            <div className="border-t border-[#1E2937] pt-2.5 space-y-1">
                              <div className="font-mono-tabular text-[10px] font-semibold uppercase tracking-wider text-[#94A3B8]">
                                On Promotion
                              </div>
                              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 font-mono-tabular text-[11px] text-[#CBD5E1]">
                                <span className="font-semibold text-[#4EBA87]">
                                  +{displayedBonus.toLocaleString()} cr bonus
                                </span>
                                {(preview.currentImpactPct > 0 || preview.newImpactPct > 0) && (
                                  <>
                                    <span className="text-[#475569]" aria-hidden="true"> · </span>
                                    <span className="text-[#F4D18C]">
                                      Impact {preview.currentImpactPct}% → {preview.newImpactPct}%
                                    </span>
                                  </>
                                )}
                                <span className="text-[#475569]" aria-hidden="true"> · </span>
                                <span>
                                  {preview.statGainSummary} · +{preview.factionRepGain} Rep
                                </span>
                              </div>
                              {preview.unlockedDutySummary && (
                                <div className="font-mono-tabular text-[11px] text-[#9FB0C3]">
                                  Duties: {preview.unlockedDutySummary}
                                </div>
                              )}
                              {preview.investitureCommendationName && (
                                <div className={`font-mono-tabular text-[11px] ${trackAccentText}`}>
                                  Regalia: {preview.investitureCommendationName}
                                  {preview.commendationSummary ? ` (${preview.commendationSummary})` : ''}
                                </div>
                              )}
                              {preview.newlyUnlockedDirectivesCount > 0 && (
                                <div className="font-mono-tabular text-[11px] text-[#7DD3FC]">
                                  Unlocks +{preview.newlyUnlockedDirectivesCount} galactic command directive
                                  {preview.newlyUnlockedDirectivesCount === 1 ? '' : 's'}
                                </div>
                              )}
                            </div>
                          )}

                          {/* Fallback Gap Prep list only if checklist wasn't populated */}
                          {checklist.length === 0 &&
                            !opt.eligible &&
                            gapAnalysis &&
                            gapAnalysis.gaps.length > 0 && (
                              <div
                                data-testid={`promotion-gap-${opt.targetJob.id}`}
                                className="border-t border-[#1E2937] pt-2.5 space-y-1.5"
                              >
                                <div className="font-mono-tabular text-[11px] font-semibold text-[#F4D18C]">
                                  Gap Prep ({gapAnalysis.gaps.length} remaining)
                                </div>
                                {gapAnalysis.gaps.map((gap, gIdx) => (
                                  <div
                                    key={`${gap.kind}-${gIdx}`}
                                    className="flex flex-wrap items-center justify-between gap-2 text-[11px]"
                                  >
                                    <span className="font-mono-tabular text-[#E2E8F0]">
                                      {gap.label}
                                    </span>
                                  </div>
                                ))}
                              </div>
                            )}

                          {/* Inline Pivotal Promotion Dilemma (only when eligible) */}
                          {dilemma && (
                            <div
                              data-testid={`inline-dilemma-${opt.targetJob.id}`}
                              className="border-t border-[#1E2937] pt-2.5 space-y-2"
                            >
                              <div className="space-y-0.5">
                                {dilemma.bandLabel && (
                                  <div className="font-mono-tabular text-[10px] font-semibold text-[#F4D18C]">
                                    {dilemma.bandLabel}
                                  </div>
                                )}
                                <div className={`font-mono-tabular text-[10px] font-semibold uppercase tracking-wider ${trackAccentText}`}>
                                  {dilemma.title}
                                </div>
                                <div className="text-xs text-[#CBD5E1] leading-snug">
                                  {dilemma.prompt}
                                </div>
                                {dilemma.bandUnlockHighlights && dilemma.bandUnlockHighlights.length > 0 && (
                                  <div className="font-mono-tabular text-[10px] text-[#9FB0C3] pt-0.5">
                                    Unlocks: {dilemma.bandUnlockHighlights.join(' · ')}
                                  </div>
                                )}
                              </div>
                              <div className="space-y-1.5">
                                {dilemma.choices.map((choice) => {
                                  const isSelected = activeChoice?.id === choice.id;
                                  const cBonus = Math.round((baseBonus * choice.signingBonusMult) / 50) * 50;
                                  return (
                                    <button
                                      key={choice.id}
                                      type="button"
                                      data-testid={`inline-dilemma-choice-${choice.id}`}
                                      aria-pressed={isSelected}
                                      onClick={() =>
                                        setSelectedDilemmaByJob((prev) => ({
                                          ...prev,
                                          [opt.targetJob.id]: choice.id,
                                        }))
                                      }
                                      className={`w-full min-h-[48px] rounded-lg border px-3 py-2 text-left transition-colors space-y-0.5 ${
                                        isSelected
                                          ? trackActiveRow
                                          : 'border-[#1E2937] bg-[#121A26] hover:border-[#334155]'
                                      }`}
                                    >
                                      <div className="flex items-center justify-between gap-2">
                                        <span className="flex items-center gap-1.5 text-xs font-bold text-white">
                                          {isSelected && (
                                            <Check className={`w-3.5 h-3.5 shrink-0 ${trackAccentText}`} aria-hidden="true" />
                                          )}
                                          <span>{choice.label}</span>
                                        </span>
                                        <span className="font-mono-tabular text-[11px] font-semibold text-[#F4D18C] shrink-0">
                                          +{cBonus.toLocaleString()} cr
                                        </span>
                                      </div>
                                      <div className="font-mono-tabular text-[10px] leading-snug">
                                        <span className="text-[#6EE7B7]">{choice.upsideSummary}</span>
                                        <span className="text-[#475569] mx-1" aria-hidden="true"> · </span>
                                        <span className="text-[#FCA5A5]">{choice.tradeoffSummary}</span>
                                      </div>
                                      {choice.charterTitle && (
                                        <div className="font-mono-tabular text-[10px] text-[#CBD5E1]">
                                          <span className={trackAccentText}>Charter: {choice.charterTitle}</span>
                                          {choice.charterPassiveSummary ? (
                                            <>
                                              <span className="text-[#475569] mx-1" aria-hidden="true"> · </span>
                                              <span className="text-[#9FB0C3]">{choice.charterPassiveSummary}</span>
                                            </>
                                          ) : null}
                                        </div>
                                      )}
                                    </button>
                                  );
                                })}
                              </div>
                            </div>
                          )}
                        </div>

                        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                          {!isOnRequiredPromoPlanet && primaryPromoPlanet && onTravelPlanet && (
                            <button
                              type="button"
                              onClick={() => onTravelPlanet(primaryPromoPlanet.id)}
                              disabled={!promoTrip?.allowed}
                              title={promoTrip?.reason ?? undefined}
                              className="inline-flex items-center justify-center gap-1.5 min-h-[44px] rounded-lg border border-[#4EA8DE]/60 bg-[#0F2233] px-3 text-xs font-semibold text-[#7DD3FC] hover:bg-[#152F45] transition-colors whitespace-normal break-words disabled:opacity-50"
                            >
                              <Globe2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                              {promoTrip?.allowed ? `Travel to ${primaryPromoPlanet.name} (${promoTrip.fare.toLocaleString()} cr · ${promoTrip.apCost} AP)` : promoTrip?.reason ?? 'Route unavailable'}
                            </button>
                          )}
                          <button
                            type="button"
                            data-testid={`promote-branch-btn-${opt.targetJob.id}`}
                            disabled={!opt.eligible}
                            onClick={() => {
                              if (dilemma?.bandThresholdTier) {
                                setPendingBandPromo({
                                  option: opt,
                                  initialChoiceId: activeChoice?.id,
                                });
                              } else {
                                onPromote(opt.targetJob.id, activeChoice?.id);
                              }
                            }}
                            className={`inline-flex items-center justify-center gap-1.5 min-h-[44px] flex-1 rounded-lg px-3 text-xs font-bold transition-colors whitespace-nowrap ${
                              opt.eligible
                                ? trackBtnBg
                                : 'border border-[#253142] bg-[#141C26] text-[#64748B] cursor-not-allowed'
                            }`}
                          >
                            <ArrowUpRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                            {opt.eligible && dilemma?.bandThresholdTier
                              ? `Ascend to Tier ${opt.targetJob.rankTier} — Review Band Charter`
                              : opt.eligible && activeChoice
                                ? `Confirm: ${activeChoice.label}`
                                : `Promote to ${opt.targetJob.title}`}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : (
              <div data-testid="career-promotion-end-status" data-path-end={promoCheck.pathEnd} className="rounded-xl border border-[#2C3A4F] bg-[#131C28] p-3 space-y-1.5">
                <p className="text-sm font-semibold text-[#CBD5E1]">{promoCheck.reasons[0] ?? 'No linked promotion is currently available.'}</p>
                {promoCheck.pathEnd === 'ceiling' && (
                  <>
                    <p className="text-xs text-[#CBD5E1]">You can continue working as {currentJob.title}. Actual duties and operations, when available, retain their ordinary rewards and role-specific outcomes, including performance reviews where supported.</p>
                    <p className="text-xs text-[#94A3B8]">Merit is capped at 100. Staying longer at this rank does not grant an extra promotion or signing bonus.</p>
                  </>
                )}
              </div>
            )}

            {serviceExit && <p data-testid="service-obligation-summary" className="rounded-lg border border-[#B68C51]/45 bg-[#191710] p-3 text-xs text-[#F4D18C]">{state.age<18?'Assigned service: independent release unlocks at age 18.':serviceExitText(serviceExit)}</p>}
            {quoteBusinessExit(state,catalog) && <p className="rounded-lg border border-[#B68C51]/45 bg-[#191710] p-3 text-xs text-[#F4D18C]">
              Leaving your business career sells your company and corporate venues. Review the settlement before accepting another career or resigning.
            </p>}
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="button"
                onClick={onResign}
                disabled={Boolean(serviceExit&&state.age<18)}
                className="min-h-[44px] rounded-lg border border-[#2C3A4F] bg-[#161F2B] px-4 text-sm font-medium text-[#CBD5E1] hover:border-[#D65A5A] hover:text-[#F4A6A6] whitespace-nowrap"
              >
                {quoteBusinessExit(state,catalog) ? 'Sell Company & Resign' : serviceExit ? (state.age<18?'Release at age 18':'Review Service Release') : 'Resign Position'}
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
        ) : pendingService ? (
          <p className="text-sm text-[#94A3B8]" data-testid="pending-service-posting">Your upbringing prepares you for <strong>{pendingService.title}</strong>. Assigned service starts at age {pendingService.requirements.minAge}. Until then, focus on training and growing up.</p>
        ) : state.age < ADULT_AGE ? (
          <p className="text-sm text-[#94A3B8] leading-relaxed">
            Youth Years (Age {state.age}): Focus on growing up and playing holo-minigames in the Life tab. Force-sensitive children can enter the Jedi Order as a{' '}
            <strong className="text-[#E6EDF5]">Temple Youngling at Age 4</strong> and advance to{' '}
            <strong className="text-[#E6EDF5]">Jedi Padawan at Age 12</strong> (open the Job Board). Standard adult careers unlock at Age {ADULT_AGE}.
          </p>
        ) : (
          <div className="space-y-3">
            <p className="text-sm text-[#94A3B8] leading-relaxed">
              You are currently unassigned. Review the galactic career registry below—each role has at least 3 interactive duty minigames, with more unlocked at higher ranks.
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
      {pendingBandPromo && pendingBandPromo.option.rewardPreview?.dilemma && (
        <BandAscensionModal
          state={state}
          catalog={catalog}
          targetJob={pendingBandPromo.option.targetJob}
          dilemma={pendingBandPromo.option.rewardPreview.dilemma}
          initialChoiceId={pendingBandPromo.initialChoiceId}
          baseSigningBonus={pendingBandPromo.option.rewardPreview.signingBonusCredits}
          salaryDelta={pendingBandPromo.option.rewardPreview.salaryRaise ?? 0}
          previousTier={currentJob?.rankTier ?? 0}
          mode="promote"
          onConfirm={(choiceId) => {
            const jobId = pendingBandPromo.option.targetJob.id;
            setPendingBandPromo(null);
            onPromote(jobId, choiceId);
          }}
          onCancel={() => setPendingBandPromo(null)}
        />
      )}
    </>
  );
}
