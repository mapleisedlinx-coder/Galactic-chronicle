import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowUpRight,
  Award,
  Briefcase,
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
  ShieldAlert,
  Sparkles,
  Swords,
} from 'lucide-react';
import { CollapsibleSection } from './CollapsibleSection';
import type {
  CharacterState,
  GalacticDirectiveCategory,
  GalacticDirectiveExecutionOptions,
  GalacticDirectiveId,
  GameCatalog,
  JobMinigameDef,
  PoliticalActionId,
} from '../engine/types';
import {
  ADULT_AGE,
  MIN_RETIREMENT_AGE,
  MIN_RETIREMENT_SERVICE_YEARS,
  checkJobEligibility,
  checkPromotionEligibility,
  checkRetirementEligibility,
  ensureGalacticTimelineState,
  evaluateStatCheck,
  formatGalacticYear,
  getActiveFactionsForEra,
  getCharacterCareerTier,
  getAvailableDivergenceScenarios,
  getEffectiveEraData,
  getFactionById,
  getGalacticDirectivesForCharacter,
  getSelectableTargetPlanets,
  getJobArchetype,
  getJobById,
  getJobsForEra,
  getMinigamesForJob,
  getPoliticalMenuSummary,
  getTierAuthorityProfile,
  getUpcomingCareerMilestonesForEra,
} from '../engine/engine';

interface CareerPanelProps {
  state: CharacterState;
  catalog: GameCatalog;
  jobsLoading?: boolean;
  onApplyJob: (jobId: string) => void;
  onPromote: (targetJobId?: string) => void;
  onResign: () => void;
  onRetire: () => void;
  onEndRetirement: () => void;
  onLaunchJobMinigame: (mg: JobMinigameDef) => void;
  onPoliticalAction: (actionId: PoliticalActionId) => void;
  onExecuteDirective: (directiveId: GalacticDirectiveId, options?: GalacticDirectiveExecutionOptions) => void;
  onActivateRelic?: (relicId: string) => void;
}

const RISK_LABEL: Record<string, { text: string; colorClass: string }> = {
  low: { text: 'Low Risk', colorClass: 'text-[#4EBA87]' },
  moderate: { text: 'Moderate Risk', colorClass: 'text-[#E0A43E]' },
  high: { text: 'High Risk', colorClass: 'text-[#E07A3E]' },
  extreme: { text: 'Extreme Risk', colorClass: 'text-[#D65A5A]' },
};

const TRACK_BADGE_LABEL: Record<string, string> = {
  political: 'Political & Chancellery Command',
  military: 'Grand Military & Fleet Command',
  force: 'Force Order Council & Conclave',
  underworld: 'Underworld Syndicate Sovereignty',
  corporate_science: 'Techno-Corporate & Guild Directorate',
};

export const CareerPanel: React.FC<CareerPanelProps> = ({
  state,
  catalog,
  jobsLoading = false,
  onApplyJob,
  onPromote,
  onResign,
  onRetire,
  onEndRetirement,
  onLaunchJobMinigame,
  onPoliticalAction,
  onExecuteDirective,
  onActivateRelic,
}) => {
  const activeFactions = useMemo(
    () => getActiveFactionsForEra(catalog, state.eraId),
    [catalog, state.eraId]
  );
  const [selectedFaction, setSelectedFaction] = useState<string>('all');
  const [selectedBranch, setSelectedBranch] = useState<string>('all');
  const [openAssignment, setOpenAssignment] = useState(true);
  const [openMilestones, setOpenMilestones] = useState(false);
  const [openRegistry, setOpenRegistry] = useState(true);
  const [openHistory, setOpenHistory] = useState(false);
  const [showLockedDirectives, setShowLockedDirectives] = useState(true);
  const [selectedDirectiveCategory, setSelectedDirectiveCategory] = useState<'all' | GalacticDirectiveCategory>('all');
  const [selectedTargetPlanetId, setSelectedTargetPlanetId] = useState<string>('');
  const [selectedDivergenceId, setSelectedDivergenceId] = useState<string>('');

  useEffect(() => {
    setSelectedFaction('all');
    setSelectedBranch('all');
    setSelectedTargetPlanetId('');
    setSelectedDivergenceId('');
  }, [state.eraId]);

  const currentJob = getJobById(catalog, state.currentJobId);
  const currentFaction = currentJob ? getFactionById(catalog, currentJob.faction) : undefined;
  const promoCheck = checkPromotionEligibility(state, catalog);
  const playerTier = getCharacterCareerTier(state, catalog);
  const retirementCheck = checkRetirementEligibility(state, catalog);
  const tierAuthority = useMemo(
    () => getTierAuthorityProfile(state, catalog),
    [state, catalog]
  );
  const selectableTargetPlanets = useMemo(
    () => getSelectableTargetPlanets(state, catalog),
    [state, catalog]
  );
  const divergenceScenarios = useMemo(
    () => getAvailableDivergenceScenarios(state, catalog),
    [state, catalog]
  );
  const effectiveTargetPlanetId =
    selectedTargetPlanetId && selectableTargetPlanets.some((p) => p.id === selectedTargetPlanetId)
      ? selectedTargetPlanetId
      : selectableTargetPlanets[0]?.id ?? '';
  const effectiveDivergenceId =
    selectedDivergenceId && divergenceScenarios.some((s) => s.id === selectedDivergenceId)
      ? selectedDivergenceId
      : divergenceScenarios[0]?.id ?? '';
  const galacticDirectives = useMemo(
    () =>
      getGalacticDirectivesForCharacter(state, catalog, {
        targetPlanetId: effectiveTargetPlanetId || undefined,
        divergenceScenarioId: effectiveDivergenceId || undefined,
      }),
    [state, catalog, effectiveTargetPlanetId, effectiveDivergenceId]
  );
  const galacticState = useMemo(
    () => ensureGalacticTimelineState(state, catalog),
    [state, catalog]
  );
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

  const eraJobs = useMemo(() => {
    const list = getJobsForEra(
      catalog,
      state.eraId,
      selectedFaction === 'all' ? undefined : selectedFaction
    ).filter((job) => {
      if (selectedBranch === 'all') return true;
      const arch = getJobArchetype(job);
      return arch === selectedBranch;
    });
    return [...list].sort((a, b) => {
      if (a.faction === state.factionId && b.faction !== state.factionId) return -1;
      if (b.faction === state.factionId && a.faction !== state.factionId) return 1;
      if (a.rankTier !== b.rankTier) return a.rankTier - b.rankTier;
      return a.title.localeCompare(b.title);
    });
  }, [catalog, state.eraId, state.factionId, selectedFaction, selectedBranch]);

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

  const allExpanded = openAssignment && openMilestones && openRegistry && (state.careerHistory.length === 0 || openHistory);
  const setAll = (next: boolean) => {
    setOpenAssignment(next);
    setOpenMilestones(next);
    setOpenRegistry(next);
    setOpenHistory(next);
  };

  const unlockedDirectivesCount = galacticDirectives.filter((d) => d.unlocked).length;
  const visibleDirectives = galacticDirectives.filter((d) => {
    if (!showLockedDirectives && !d.unlocked) return false;
    if (selectedDirectiveCategory !== 'all' && d.category !== selectedDirectiveCategory) return false;
    return true;
  });

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 px-1">
        <span className="font-mono-tabular text-xs text-[#E0A43E]">
          Unlocked Tier: Tier {playerTier} · Galactic Impact: {tierAuthority.impactPct}% ({tierAuthority.scopeLabel})
        </span>
        <button
          type="button"
          onClick={() => setAll(!allExpanded)}
          className="min-h-[36px] rounded-lg border border-[#253142] bg-[#111720] px-3 text-xs font-semibold text-[#CBD5E1] hover:border-[#E0A43E] hover:text-white whitespace-nowrap"
        >
          {allExpanded ? 'Collapse All' : 'Expand All Categories'}
        </button>
      </div>

      {/* Active Assignment Panel */}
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
            ? `${currentJob.salary.toLocaleString()} cr/yr`
            : state.retirement
              ? `+${state.retirement.annualPension.toLocaleString()} cr/yr`
              : undefined
        }
        metaAccentClass={state.retirement && !currentJob ? 'text-[#4EBA87]' : 'text-[#E0A43E]'}
        icon={<Briefcase className="w-5 h-5 text-[#E0A43E]" aria-hidden="true" />}
        open={openAssignment}
        onToggle={() => setOpenAssignment((v) => !v)}
      >
        <div className="p-4 sm:p-5 space-y-4">

        {state.prison ? (
          <div className="rounded-xl border border-[#6E292E] bg-[#211115] p-3.5 text-sm text-[#F4B0B0]">
            Incarcerated at <strong>{state.prison.facilityName}</strong> ({state.prison.yearsRemaining} yr left).
            Open the <strong>Life</strong> tab to work prison shifts or attempt a jailbreak.
          </div>
        ) : currentJob ? (
          <div className="space-y-4">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-lg font-semibold text-[#F8FAFC]">{currentJob.title}</div>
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
              <div className="font-mono-tabular text-xs text-[#94A3B8]">
                {currentFaction?.name ?? currentJob.faction} · {currentJob.rankLabel} ·{' '}
                {state.yearsInCurrentJob} yr{state.yearsInCurrentJob === 1 ? '' : 's'} served ·{' '}
                <span className={RISK_LABEL[currentJob.riskLevel.level]?.colorClass}>
                  {RISK_LABEL[currentJob.riskLevel.level]?.text}
                </span>
              </div>
              <p className="text-sm text-[#B2C0D0] leading-relaxed pt-1">
                {currentJob.description}
              </p>
            </div>

            {/* Galactic Authority & Procedural Sovereignty Console (Scales across Tiers 1 -> 10) */}
            <div
              data-testid="galactic-authority-console"
              className="border-t border-[#1E2937] pt-3.5 space-y-3"
            >
              <div className="rounded-xl border border-[#243449] bg-[#0D141F] p-3.5 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#38BDF8]">
                    <Globe2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                    Galactic Impact &amp; Procedural Authority ({TRACK_BADGE_LABEL[tierAuthority.trackCategory] ?? tierAuthority.trackTitle})
                  </div>
                  <div className="flex flex-wrap items-center gap-2 font-mono-tabular text-[11px]">
                    <span className="text-[#E0A43E]">
                      {currentFaction?.shortName ?? state.factionId} Hegemony:{' '}
                      <strong>{galacticState.factionPowerBalance[state.factionId] ?? 50}%</strong>
                    </span>
                    <span className="text-[#475569]">·</span>
                    <span className={galacticState.galacticStability >= 80 ? 'text-[#4EBA87]' : galacticState.galacticStability <= 40 ? 'text-[#F07171]' : 'text-[#CBD5E1]'}>
                      Stability <strong>{galacticState.galacticStability}%</strong>
                    </span>
                    <span className="text-[#475569]">·</span>
                    <span className={(galacticState.crisisThreatLevel ?? 18) >= 65 ? 'text-[#F07171]' : 'text-[#F4D18C]'}>
                      Crisis Threat <strong>{galacticState.crisisThreatLevel ?? 18}%</strong>
                    </span>
                    <span className="text-[#475569]">·</span>
                    <span
                      data-testid="timeline-mode-indicator"
                      className={
                        galacticState.timelineMode === 'divergent'
                          ? 'text-[#38BDF8] font-bold'
                          : 'text-[#94A3B8]'
                      }
                    >
                      {galacticState.timelineMode === 'divergent'
                        ? `DIVERGENT TIMELINE (${effectiveEra?.name ?? state.eraId})`
                        : 'Canonical Era Trajectory'}
                    </span>
                  </div>
                </div>

                {/* Non-linear Tier Impact Progress Bar */}
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-[#E2E8F0]">
                      Scope: <span className="text-[#F4D18C]">{tierAuthority.scopeLabel}</span>
                    </span>
                    <span className="font-mono-tabular text-[11px] text-[#7DD3FC]">
                      {unlockedDirectivesCount}/{galacticDirectives.length} Command Directives Unlocked
                    </span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-[#182230] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-[#475569] via-[#E0A43E] to-[#38BDF8] transition-all duration-300"
                      style={{ width: `${Math.max(5, tierAuthority.impactPct)}%` }}
                    />
                  </div>
                  <p className="text-xs text-[#9FB0C3] leading-relaxed">
                    {tierAuthority.tierDescription}
                  </p>
                </div>

                {/* Active Divergent Timeline Banner inside Console */}
                {galacticState.activeAlternateEra && (
                  <div
                    data-testid="career-alternate-era-banner"
                    className="rounded-lg border border-[#38BDF8]/50 bg-[#0F2234] px-3 py-2.5 space-y-1"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 font-mono-tabular text-[11px] font-bold uppercase tracking-wider text-[#38BDF8]">
                        <GitBranch className="w-3.5 h-3.5 shrink-0" />
                        Active Alternate Era: {galacticState.activeAlternateEra.name}
                      </span>
                      <span className="font-mono-tabular text-[11px] text-[#F4D18C]">
                        Divergence ×{galacticState.divergenceCount}
                      </span>
                    </div>
                    <p className="text-[11px] text-[#BAE6FD] leading-snug">
                      {galacticState.activeAlternateEra.loreTradition} — Predetermined era transitions are suspended; procedural Canon/Legends crisis vectors and decrees now govern the galaxy.
                    </p>
                  </div>
                )}

                {/* Enacted Galactic Decrees Summary */}
                {galacticState.activeGalacticDecrees.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                    <span className="font-mono-tabular text-[10px] uppercase tracking-wider text-[#94A3B8]">
                      Enacted Decrees ({galacticState.activeGalacticDecrees.length}):
                    </span>
                    {galacticState.activeGalacticDecrees.slice(0, 4).map((dec) => (
                      <span
                        key={dec.id}
                        className="inline-flex items-center gap-1 rounded-md border border-[#E0A43E]/40 bg-[#1B1710] px-2 py-0.5 font-mono-tabular text-[10px] text-[#F4D18C]"
                      >
                        {dec.title} (+{dec.annualCreditModifier.toLocaleString()} cr/yr)
                      </span>
                    ))}
                  </div>
                )}

                {/* Emergent Galactic Nemesis Alert */}
                {galacticState.activeRival && !galacticState.activeRival.defeated && (
                  <div className="rounded-lg border border-[#A8383B]/60 bg-[#211116] px-3 py-2 space-y-1">
                    <div className="flex flex-wrap items-center justify-between gap-2 font-mono-tabular text-[11px]">
                      <span className="font-bold text-[#FCA5A5]">
                        Active Nemesis: {galacticState.activeRival.title} {galacticState.activeRival.name} ({galacticState.activeRival.factionName})
                      </span>
                      <span className="text-[#F87171]">
                        Threat {galacticState.activeRival.threatLevel}% · {galacticState.activeRival.hyperlane}
                      </span>
                    </div>
                    <p className="text-[11px] text-[#E6B8B8] leading-snug">
                      Doctrine: <strong>{galacticState.activeRival.doctrine}</strong> — Opposes you for: {galacticState.activeRival.grudgeReason}.
                    </p>
                  </div>
                )}

                {/* Active Archaeological Excavation Progress */}
                {galacticState.activeExcavation && (
                  <div className="rounded-lg border border-[#38BDF8]/40 bg-[#0D1E2E] px-3 py-2 space-y-1">
                    <div className="flex flex-wrap items-center justify-between gap-2 font-mono-tabular text-[11px]">
                      <span className="font-semibold text-[#7DD3FC]">
                        Excavation ({galacticState.activeExcavation.stage}/{galacticState.activeExcavation.maxStages}): {galacticState.activeExcavation.siteName}
                      </span>
                      <span className="text-[#94A3B8]">
                        {galacticState.activeExcavation.precursorCivilization} · {galacticState.activeExcavation.planetName}
                      </span>
                    </div>
                    <p className="text-[11px] text-[#BAE6FD] leading-snug">
                      {galacticState.activeExcavation.loreSummary}
                    </p>
                  </div>
                )}

                {/* Excavated Galactic Relics Vault (Passive Bonuses + Activatable Triumphs) */}
                {(galacticState.discoveredRelics ?? []).length > 0 && (
                  <div className="space-y-1.5 pt-1">
                    <div className="font-mono-tabular text-[10px] uppercase tracking-wider text-[#38BDF8]">
                      Excavated Galactic Relics ({galacticState.discoveredRelics!.length})
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {galacticState.discoveredRelics!.map((rel) => {
                        const onCooldown =
                          rel.lastActivatedYear !== null &&
                          Math.abs(state.currentYear - rel.lastActivatedYear) < 3;
                        const waitYrs =
                          rel.lastActivatedYear !== null
                            ? Math.max(0, 3 - Math.abs(state.currentYear - rel.lastActivatedYear))
                            : 0;
                        return (
                          <div
                            key={rel.id}
                            className="rounded-lg border border-[#38BDF8]/40 bg-[#0B1724] p-2.5 flex flex-col justify-between gap-1.5"
                          >
                            <div className="space-y-0.5">
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-xs font-semibold text-white">{rel.name}</span>
                                <span className="font-mono-tabular text-[10px] text-[#4EBA87]">
                                  +{rel.annualStipend.toLocaleString()} cr/yr
                                </span>
                              </div>
                              <div className="font-mono-tabular text-[10px] text-[#7DD3FC]">
                                {rel.originCivilization} · {rel.passiveSummary}
                              </div>
                            </div>
                            {onActivateRelic && (
                              <button
                                type="button"
                                disabled={!state.alive || Boolean(state.prison) || onCooldown}
                                onClick={() => onActivateRelic(rel.id)}
                                className={`min-h-[32px] w-full rounded-md px-2 text-[11px] font-semibold transition-colors ${
                                  onCooldown
                                    ? 'border border-[#253142] bg-[#131C28] text-[#64748B] cursor-not-allowed'
                                    : 'bg-[#38BDF8] text-[#081018] hover:bg-[#7DD3FC]'
                                }`}
                              >
                                {onCooldown
                                  ? `Recharging (${waitYrs} yr${waitYrs === 1 ? '' : 's'})`
                                  : `Activate: ${rel.triumphName}`}
                              </button>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Allied Force Traditions */}
                {(galacticState.alliedForceTraditions ?? []).length > 0 && (
                  <div className="font-mono-tabular text-[10px] text-[#A78BFA] pt-0.5">
                    Allied Force Traditions ({galacticState.alliedForceTraditions!.length}):{' '}
                    <span className="text-[#DDD6FE]">
                      {galacticState.alliedForceTraditions!.length} Order Concordat{galacticState.alliedForceTraditions!.length === 1 ? '' : 's'} active in Galactic Codex
                    </span>
                  </div>
                )}
              </div>

              {/* Directive Header + Filter */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#E0A43E]">
                  <Swords className="w-4 h-4 shrink-0" aria-hidden="true" />
                  Tier-Scaled Command &amp; Sovereignty Directives
                </div>
                <button
                  type="button"
                  onClick={() => setShowLockedDirectives((v) => !v)}
                  className="font-mono-tabular text-[11px] text-[#94A3B8] hover:text-white underline"
                >
                  {showLockedDirectives
                    ? `Hide Higher-Tier Locked Directives`
                    : `Show All ${galacticDirectives.length} Tier Directives`}
                </button>
              </div>

              {/* Directive Category Filter Tabs */}
              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    { id: 'all', label: `All (${galacticDirectives.length})` },
                    { id: 'operations', label: 'Operations & Intel' },
                    { id: 'expansion', label: 'Expansion & Conquest' },
                    { id: 'governance', label: 'Governance & Megaprojects' },
                    { id: 'timeline', label: 'Timeline & Crisis' },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setSelectedDirectiveCategory(tab.id)}
                    className={`min-h-[30px] rounded-md px-2.5 text-[11px] font-semibold transition-colors ${
                      selectedDirectiveCategory === tab.id
                        ? 'bg-[#E0A43E] text-[#0B0F14]'
                        : 'border border-[#243449] bg-[#101824] text-[#94A3B8] hover:text-white'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              {/* Procedural Strategic Targeting Controls (Target World + Alternate Era Selector) */}
              {(tierAuthority.effectiveAuthorityTier >= 4 || tierAuthority.effectiveAuthorityTier >= 7) && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 rounded-xl border border-[#1E2D40] bg-[#0B111A] p-2.5">
                  {tierAuthority.effectiveAuthorityTier >= 4 && selectableTargetPlanets.length > 0 && (
                    <label className="flex flex-col gap-1 text-[11px]">
                      <span className="font-mono-tabular uppercase tracking-wider text-[#94A3B8]">
                        Target World (Annex / Proxy Ops)
                      </span>
                      <select
                        value={effectiveTargetPlanetId}
                        onChange={(e) => setSelectedTargetPlanetId(e.target.value)}
                        className="min-h-[34px] rounded-lg border border-[#2C3A4F] bg-[#131C28] px-2.5 text-xs text-white focus:border-[#E0A43E] focus:outline-none"
                      >
                        {selectableTargetPlanets.map((pl) => (
                          <option key={pl.id} value={pl.id}>
                            {pl.name} ({pl.region})
                          </option>
                        ))}
                      </select>
                    </label>
                  )}
                  {tierAuthority.effectiveAuthorityTier >= 7 && divergenceScenarios.length > 0 && (
                    <label className="flex flex-col gap-1 text-[11px]">
                      <span className="font-mono-tabular uppercase tracking-wider text-[#38BDF8]">
                        Timeline Divergence Doctrine
                      </span>
                      <select
                        value={effectiveDivergenceId}
                        onChange={(e) => setSelectedDivergenceId(e.target.value)}
                        className="min-h-[34px] rounded-lg border border-[#38BDF8]/50 bg-[#0F2032] px-2.5 text-xs text-[#E0F2FE] focus:border-[#38BDF8] focus:outline-none"
                      >
                        {divergenceScenarios.map((sc) => (
                          <option key={sc.id} value={sc.id}>
                            {sc.name}{sc.isRecommended ? ' ★ Recommended' : ''} (×{sc.salaryMultiplier.toFixed(2)} Econ)
                          </option>
                        ))}
                      </select>
                    </label>
                  )}
                </div>
              )}

              {/* Directives Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {visibleDirectives.map((dir) => {
                  const isDiverge = dir.id === 'diverge_timeline';
                  const isApexDirective = dir.minTier >= 7;
                  const canAfford = state.credits >= dir.costCredits;
                  const btnDisabled = dutyDisabled || !dir.unlocked || !canAfford;

                  return (
                    <button
                      key={dir.id}
                      type="button"
                      disabled={btnDisabled}
                      onClick={() => onExecuteDirective(dir.id, { targetPlanetId: effectiveTargetPlanetId || undefined, divergenceScenarioId: effectiveDivergenceId || undefined })}
                      data-testid={`directive-btn-${dir.id}`}
                      className={`min-h-[86px] rounded-xl p-3 text-left transition-colors flex flex-col justify-between gap-1.5 ${
                        isDiverge ? 'sm:col-span-2' : ''
                      } ${
                        !dir.unlocked
                          ? 'border border-[#1E2937] bg-[#0C1118] opacity-65 cursor-not-allowed'
                          : isDiverge
                            ? 'border-2 border-[#38BDF8]/80 bg-gradient-to-r from-[#0F2336] via-[#152234] to-[#231B12] hover:border-[#F8D07A] disabled:opacity-45 disabled:cursor-not-allowed'
                            : isApexDirective
                              ? 'border border-[#E0A43E]/65 bg-[#1B1711] hover:border-[#E0A43E] hover:bg-[#241E14] disabled:opacity-45 disabled:cursor-not-allowed'
                              : 'border border-[#2C3A4F] bg-[#151F2C] hover:border-[#4EA8DE] hover:bg-[#1B2838] disabled:opacity-45 disabled:cursor-not-allowed'
                      }`}
                    >
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-white">
                            {!dir.unlocked ? (
                              <Lock className="w-3.5 h-3.5 text-[#64748B] shrink-0" aria-hidden="true" />
                            ) : isDiverge ? (
                              <GitBranch className="w-3.5 h-3.5 text-[#38BDF8] shrink-0" aria-hidden="true" />
                            ) : isApexDirective ? (
                              <Crown className="w-3.5 h-3.5 text-[#E0A43E] shrink-0" aria-hidden="true" />
                            ) : (
                              <Sparkles className="w-3.5 h-3.5 text-[#4EA8DE] shrink-0" aria-hidden="true" />
                            )}
                            {dir.title}
                          </span>
                          <span
                            className={`font-mono-tabular text-[10px] font-semibold uppercase px-1.5 py-0.5 rounded ${
                              !dir.unlocked
                                ? 'bg-[#17202C] text-[#64748B]'
                                : isDiverge
                                  ? 'bg-[#0C2D48] text-[#7DD3FC]'
                                  : isApexDirective
                                    ? 'bg-[#2C2110] text-[#F4D18C]'
                                    : 'bg-[#1A2736] text-[#93C5FD]'
                            }`}
                          >
                            {dir.unlocked ? `${dir.successChance}% Odds` : `Tier ${dir.minTier}+ Locked`}
                          </span>
                        </div>

                        <div className="font-mono-tabular text-[10px] text-[#7DD3FC]">
                          <span className="text-[#E0A43E]">{dir.impactScaleLabel}</span>
                          {dir.targetPlanetName ? ` · Target: ${dir.targetPlanetName}` : ''}
                        </div>

                        <p className="text-[11px] text-[#B2C0D0] leading-snug">
                          {dir.subtitle}
                        </p>
                      </div>

                      <div className="pt-1 border-t border-[#1E2937]/80 flex flex-wrap items-center justify-between gap-2 font-mono-tabular text-[10px]">
                        <span className="text-[#94A3B8] truncate max-w-full">
                          Lore: {dir.loreReference}
                        </span>
                        {dir.unlocked ? (
                          <span className="shrink-0">
                            {dir.costCredits > 0 ? (
                              <span className={canAfford ? 'text-[#E0A43E]' : 'text-[#F07171]'}>
                                Cost {dir.costCredits.toLocaleString()} cr
                              </span>
                            ) : (
                              <span className="text-[#4EBA87]">No Cost</span>
                            )}
                            {' · '}
                            <span className="text-[#4EBA87]">
                              +{dir.rewardCredits.toLocaleString()} cr / +{dir.factionPowerShift}% Hegemony
                            </span>
                          </span>
                        ) : (
                          <span className="text-[#D68989] shrink-0">{dir.lockReason}</span>
                        )}
                      </div>
                    </button>
                  );
                })}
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
                  {/* 1. Campaign / Lobby */}
                  <button
                    type="button"
                    disabled={dutyDisabled || state.credits < politicalSummary.campaignCost}
                    onClick={() => onPoliticalAction('campaign_lobby')}
                    className="min-h-[68px] rounded-xl border border-[#2C3A4F] bg-[#151F2C] p-3 text-left transition-colors hover:border-[#4EA8DE] hover:bg-[#1B2838] disabled:opacity-45 disabled:cursor-not-allowed space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-white">
                        <Megaphone className="w-3.5 h-3.5 text-[#4EA8DE] shrink-0" aria-hidden="true" />
                        Campaign / Lobby
                      </span>
                      <span className="font-mono-tabular text-[11px] text-[#E0A43E] shrink-0">
                        -{politicalSummary.campaignCost.toLocaleString()} cr
                      </span>
                    </div>
                    <p className="text-[11px] text-[#9FB0C3] leading-snug">
                      Boosts faction standing, +2 Cha &amp; +15% promotion leverage.
                    </p>
                    {state.credits < politicalSummary.campaignCost && (
                      <p className="font-mono-tabular text-[10px] text-[#D68989]">
                        Need {politicalSummary.campaignCost.toLocaleString()} cr
                      </p>
                    )}
                  </button>

                  {/* 2. Accept Corporate Bribe */}
                  <button
                    type="button"
                    disabled={dutyDisabled}
                    onClick={() => onPoliticalAction('accept_bribe')}
                    className="min-h-[68px] rounded-xl border border-[#5B3E26] bg-[#1D1815] p-3 text-left transition-colors hover:border-[#E0A43E] hover:bg-[#271F19] disabled:opacity-45 disabled:cursor-not-allowed space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-white">
                        <Coins className="w-3.5 h-3.5 text-[#E0A43E] shrink-0" aria-hidden="true" />
                        Accept Corporate Bribe
                      </span>
                      <span className="font-mono-tabular text-[11px] text-[#4EBA87] shrink-0">
                        +{politicalSummary.bribePayout.toLocaleString()} cr
                      </span>
                    </div>
                    <p className="text-[11px] text-[#C8B8A2] leading-snug">
                      Major off-ledger credit windfall; raises corruption &amp; scandal risk.
                    </p>
                  </button>

                  {/* 3. Draft Legislation */}
                  <button
                    type="button"
                    disabled={dutyDisabled}
                    onClick={() => onPoliticalAction('draft_legislation')}
                    className="min-h-[68px] rounded-xl border border-[#2C3A4F] bg-[#151F2C] p-3 text-left transition-colors hover:border-[#4EBA87] hover:bg-[#1B2838] disabled:opacity-45 disabled:cursor-not-allowed space-y-1 sm:col-span-2"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-white">
                        <FileText className="w-3.5 h-3.5 text-[#4EBA87] shrink-0" aria-hidden="true" />
                        Draft Legislation
                      </span>
                      <span
                        className={`font-mono-tabular text-[11px] shrink-0 ${
                          legislationCheck.passed ? 'text-[#4EBA87]' : 'text-[#E0A43E]'
                        }`}
                      >
                        Intellect {politicalSummary.legislationThreshold}+ (You: {legislationCheck.current})
                      </span>
                    </div>
                    <p className="text-[11px] text-[#9FB0C3] leading-snug">
                      Intellect check for major faction reputation gain, +3 Int, and lower scandal risk.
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

            {/* 3 Tailored Interactive Duty Minigames for Every Active Job */}
            {jobMinigames.length > 0 && (
              <div className="border-t border-[#1E2937] pt-3.5 space-y-2.5">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#E0A43E]">
                    <Gamepad2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                    Duty Minigames ({jobMinigames.length} Available)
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
                        +{mg.bonusCredits.toLocaleString()} cr · +5 {mg.primaryStat}
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Branching Promotion Paths */}
            {promoCheck.options.length > 0 ? (
              <div className="border-t border-[#1E2937] pt-3.5 space-y-2.5">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <div className="text-xs font-semibold uppercase tracking-wider text-[#E0A43E]">
                    {promoCheck.options.length > 1
                      ? `Promotion Branches (${promoCheck.options.length} Career Paths)`
                      : 'Next Career Rank'}
                  </div>
                  <div className="font-mono-tabular text-xs text-[#94A3B8]">
                    Tenure {state.yearsInCurrentJob}/{promoCheck.options[0]?.effectiveYearsRequired ?? currentJob.promotionPath.yearsRequired} yrs
                  </div>
                </div>
                <div
                  className={`grid grid-cols-1 ${
                    promoCheck.options.length > 1 ? 'sm:grid-cols-2' : ''
                  } gap-2.5`}
                >
                  {promoCheck.options.map((opt) => {
                    const reqYrs = opt.effectiveYearsRequired ?? currentJob.promotionPath.yearsRequired;
                    const tenurePct = Math.min(100, Math.round((state.yearsInCurrentJob / Math.max(1, reqYrs)) * 100));
                    const imp = opt.impactPreview;
                    return (
                    <div
                      key={opt.targetJob.id}
                      className="rounded-xl border border-[#253142] bg-[#0E141D] p-3 flex flex-col justify-between gap-2.5"
                    >
                      <div className="space-y-1.5">
                        <div className="flex items-baseline justify-between gap-2">
                          <span className="text-sm font-semibold text-white">
                            {opt.targetJob.title}
                          </span>
                          <span className="font-mono-tabular text-xs text-[#E0A43E] shrink-0">
                            {opt.targetJob.salary.toLocaleString()} cr/yr
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-2 font-mono-tabular text-[11px] text-[#94A3B8]">
                          <span>{opt.targetJob.rankLabel}</span>
                          <span>Service: {state.yearsInCurrentJob}/{reqYrs} yrs</span>
                        </div>
                        <div className="h-1.5 w-full rounded-full bg-[#182230] overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-all ${opt.eligible ? 'bg-[#4EBA87]' : 'bg-[#E0A43E]'}`}
                            style={{ width: `${tenurePct}%` }}
                          />
                        </div>
                        {imp && (
                          <div className="rounded-lg border border-[#1E2D40] bg-[#0A1018] px-2.5 py-2 space-y-1 font-mono-tabular text-[10px]">
                            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[#4EBA87]">
                              <span>+{imp.commissioningBonus.toLocaleString()} cr bonus</span>
                              {imp.salaryDelta > 0 && <span>· +{imp.salaryDelta.toLocaleString()} cr/yr raise</span>}
                              <span>· +{imp.factionRepGain} Standing</span>
                              {imp.hegemonyGain > 0 && <span>· +{imp.hegemonyGain}% Hegemony</span>}
                            </div>
                            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[#7DD3FC]">
                              {imp.impactPctAfter > imp.impactPctBefore && (
                                <span>Impact {imp.impactPctBefore}% → {imp.impactPctAfter}%</span>
                              )}
                              {imp.newMaxActionsPerYear && (
                                <span className="text-[#F4D18C] font-semibold">
                                  ★ Staff +{imp.newMaxActionsPerYear} Actions/Yr
                                </span>
                              )}
                              {imp.unlockedDirectiveTitles.length > 0 && (
                                <span>Unlocks: {imp.unlockedDirectiveTitles.slice(0, 2).join(', ')}</span>
                              )}
                            </div>
                          </div>
                        )}
                        {!opt.eligible && opt.reasons.length > 0 && (
                          <p className="text-[11px] text-[#D68989] leading-snug">
                            Pending: {opt.reasons.join(' · ')}
                          </p>
                        )}
                      </div>
                      <button
                        type="button"
                        disabled={!opt.eligible}
                        onClick={() => onPromote(opt.targetJob.id)}
                        className={`inline-flex items-center justify-center gap-1.5 min-h-[44px] w-full rounded-lg px-3 text-xs font-semibold transition-colors whitespace-nowrap ${
                          opt.eligible
                            ? 'bg-[#E0A43E] text-[#0B0F14] hover:bg-[#EBBA61]'
                            : 'border border-[#253142] bg-[#17202C] text-[#64748B] cursor-not-allowed'
                        }`}
                      >
                        <ArrowUpRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                        Promote to {opt.targetJob.title}
                      </button>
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
            Youth Years (Age {state.age}): Focus on growing up and playing holo-minigames in the Life tab. Adult careers open at Age {ADULT_AGE}, though select Force Orders and Mandalorian clans accept initiates earlier.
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

      {/* Command Vessels, Unique Gear & High-Tier Career Milestones */}
      <CollapsibleSection
        testId="career-milestones-section"
        title="Command Vessels, Unique Gear & Milestones"
        subtitle="Senior rank commendations, bespoke gear, capital ships, and faction charters"
        meta={`${(state.ownedUniqueGear ?? []).length} Unlocked`}
        icon={<Award className="w-5 h-5 text-[#E0A43E]" aria-hidden="true" />}
        open={openMilestones}
        onToggle={() => setOpenMilestones((v) => !v)}
      >
        <div className="p-4 sm:p-5 space-y-4">

        {(state.ownedUniqueGear ?? []).length > 0 ? (
          <div className="grid grid-cols-1 gap-2.5">
            {(state.ownedUniqueGear ?? []).map((gear) => (
              <div
                key={gear.itemId}
                className="rounded-xl border border-[#E0A43E]/40 bg-[#0D131B] p-3.5 space-y-1.5"
              >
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
            ))}
          </div>
        ) : (
          <p className="text-xs text-[#94A3B8] leading-relaxed">
            Reach senior command ranks (Tier 3–14) in Military, Civilian, Political, or Force careers to unlock personal capital ships, bespoke gear, trade charters, and ancient relics.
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
                  className="rounded-xl border border-[#1E2937] bg-[#0D131B] p-3 space-y-1"
                >
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-xs font-semibold text-[#E6EDF5]">{ms.title}</span>
                    <span className="font-mono-tabular text-[10px] uppercase text-[#E0A43E] shrink-0">
                      {ms.path} · T{ms.min_rank_tier}+
                    </span>
                  </div>
                  <div className="text-[11px] text-[#94A3B8] leading-snug">
                    Unlocks: <span className="text-[#CBD5E1]">{ms.reward.item_name}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
        </div>
      </CollapsibleSection>

      {/* Job Board Filter & Listings */}
      <CollapsibleSection
        testId="career-registry-section"
        title={`Era Career Registry (${eraJobs.length})`}
        subtitle={`Unlocked Tier: Tier ${playerTier} · Apply to Tier ${playerTier} or lower (higher tiers via promotion)`}
        meta={`Tier ${playerTier} Max`}
        icon={<Landmark className="w-5 h-5 text-[#4EA8DE]" aria-hidden="true" />}
        open={openRegistry}
        onToggle={() => setOpenRegistry((v) => !v)}
      >
        <div className="p-4 sm:p-5 space-y-3.5">
        <div className="flex flex-col gap-2.5">
          <div
            className="flex items-center gap-1 overflow-x-auto max-w-full rounded-lg bg-[#111720] p-1 border border-[#253142]"
            role="tablist"
            aria-label="Filter jobs by faction"
          >
            <button
              type="button"
              role="tab"
              aria-selected={selectedFaction === 'all'}
              onClick={() => setSelectedFaction('all')}
              className={`min-h-[38px] px-3 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                selectedFaction === 'all'
                  ? 'bg-[#253142] text-white'
                  : 'text-[#94A3B8] hover:text-white'
              }`}
            >
              All Factions
            </button>
            {activeFactions.map((fac) => (
              <button
                key={fac.id}
                type="button"
                role="tab"
                aria-selected={selectedFaction === fac.id}
                onClick={() => setSelectedFaction(fac.id)}
                className={`min-h-[38px] px-3 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                  selectedFaction === fac.id
                    ? 'bg-[#253142] text-white'
                    : 'text-[#94A3B8] hover:text-white'
                }`}
              >
                {fac.shortName}
              </button>
            ))}
          </div>

          <div
            className="flex items-center gap-1 overflow-x-auto max-w-full rounded-lg bg-[#0D131B] p-1 border border-[#1E2937]"
            role="tablist"
            aria-label="Filter jobs by branch"
          >
            {[
              { id: 'all', label: 'All Branches' },
              { id: 'politics_intel', label: 'Politics & Gov' },
              { id: 'civilian_tech', label: 'Independent & Civilian' },
              { id: 'medical_science', label: 'Medical & Science' },
              { id: 'artisan_merchant', label: 'Trade & Artisan' },
              { id: 'military_combat', label: 'Army & Ground' },
              { id: 'pilot_navy', label: 'Navy & Starfighter' },
              { id: 'force_order', label: 'Force Orders' },
              { id: 'underworld_bounty', label: 'Underworld & Guild' },
            ].map((branch) => (
              <button
                key={branch.id}
                type="button"
                role="tab"
                aria-selected={selectedBranch === branch.id}
                onClick={() => setSelectedBranch(branch.id)}
                className={`min-h-[36px] px-3 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                  selectedBranch === branch.id
                    ? 'bg-[#E0A43E] text-[#0B0F14] font-semibold'
                    : 'text-[#94A3B8] hover:text-white'
                }`}
              >
                {branch.label}
              </button>
            ))}
          </div>
        </div>

        <div className="divide-y divide-[#1E2937] rounded-xl border border-[#1E2937] bg-[#0D131B] overflow-hidden">
          {jobsLoading && eraJobs.length === 0 ? (
            <div className="p-6 text-sm text-[#94A3B8]">
              Synchronizing era career registry (<span className="font-mono-tabular">data/jobs_{state.eraId}.json</span>)...
            </div>
          ) : null}
          {eraJobs.map((job) => {
            const check = checkJobEligibility(state, job, catalog);
            const fac = getFactionById(catalog, job.faction);
            const branchTargets = (
              job.promotionPath.branchJobIds ??
              job.promotion_paths ??
              (job.promotionPath.nextJobId ? [job.promotionPath.nextJobId] : [])
            )
              .map((tid) => getJobById(catalog, tid))
              .filter((t): t is NonNullable<typeof t> => Boolean(t));
            const isCurrent = state.currentJobId === job.id;
            const riskInfo = RISK_LABEL[job.riskLevel.level] ?? RISK_LABEL.low;

            const reqParts: string[] = [];
            if (job.requirements.minAge > 0) reqParts.push(`Age ${job.requirements.minAge}+`);
            if (Array.isArray(job.requirements.species) && job.requirements.species.length > 0) {
              reqParts.push(
                `${job.requirements.species.map((s) => s[0].toUpperCase() + s.slice(1)).join('/')} Only`
              );
            }
            if (job.requirements.education && job.requirements.education !== 'None') {
              reqParts.push(job.requirements.education);
            }
            if (job.requirements.minFactionRep && job.requirements.minFactionRep > 0) {
              reqParts.push(`${fac?.shortName ?? job.faction} Rep ${job.requirements.minFactionRep}+`);
            }
            for (const [k, v] of Object.entries(job.requirements.minStats)) {
              if (typeof v === 'number') {
                reqParts.push(`${k[0].toUpperCase() + k.slice(1)} ${v}+`);
              }
            }
            if (job.requirements.force.requiredSensitive) {
              const align = job.requirements.force.allowedAlignment?.join('/');
              reqParts.push(
                `Force ${job.requirements.force.minForceLevel ?? 1}+${align ? ` (${align})` : ''}`
              );
            }

            return (
              <article key={job.id} className="p-4 sm:p-5 space-y-2.5">
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                      <h4 className="text-base font-semibold text-white">{job.title}</h4>
                      <span className="font-mono-tabular text-xs font-medium text-[#E0A43E]">
                        {job.salary.toLocaleString()} cr/yr
                      </span>
                    </div>
                    <div className="font-mono-tabular text-xs text-[#94A3B8]">
                      {fac?.shortName ?? job.faction} · {job.rankLabel} ·{' '}
                      <span className={riskInfo.colorClass}>
                        {riskInfo.text}
                        {typeof job.risk_level === 'number' ? ` (${job.risk_level}/100)` : ''}
                      </span>
                      {branchTargets.length > 1
                        ? ` · Branches to ${branchTargets.map((b) => b.title).join(' OR ')}`
                        : branchTargets.length === 1
                          ? ` · Advances to ${branchTargets[0].title}`
                          : ' · Peak Track Rank'}
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={!check.eligible || isCurrent}
                    onClick={() => onApplyJob(job.id)}
                    aria-label={isCurrent ? `${job.title} active` : `Apply for ${job.title}`}
                    className={`min-h-[44px] px-4 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                      isCurrent
                        ? 'bg-[#1D2A3A] text-[#4EBA87] cursor-default'
                        : check.eligible
                          ? 'bg-[#E0A43E] text-[#0B0F14] hover:bg-[#EBBA61]'
                          : 'bg-[#17202C] text-[#64748B] cursor-not-allowed'
                    }`}
                  >
                    {isCurrent
                      ? 'Active Role'
                      : job.rankTier > playerTier
                        ? 'Promotion Only'
                        : 'Apply'}
                  </button>
                </div>

                <p className="text-sm text-[#A5B4C6] leading-relaxed">{job.description}</p>

                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#7B8BA0]">
                  <span>
                    Requirements: {reqParts.length > 0 ? reqParts.join(' · ') : 'Open entry'}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <ShieldAlert className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    Injury {Math.round(job.riskLevel.annualInjuryChance * 100)}% / Fatality{' '}
                    {Math.round(job.riskLevel.annualFatalityChance * 100)}%
                  </span>
                  <span className="text-[#4EA8DE]">5 Duty Minigames</span>
                </div>

                {!check.eligible && !isCurrent && (
                  <p className="text-xs text-[#D68989]">
                    Locked: {check.reasons[0]}
                  </p>
                )}
              </article>
            );
          })}
        </div>
        </div>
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
          onToggle={() => setOpenHistory((v) => !v)}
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
    </div>
  );
};
