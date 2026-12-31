import {SovereignScenarioPanel} from './SovereignScenarioPanel';
import React, { useMemo } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Crown,
  ScrollText,
  Shield,
  Users,
} from 'lucide-react';
import type {
  CharacterState,
  FactionData,
  GalacticDirectiveExecutionOptions,
  GalacticDirectiveId,
  GameCatalog,
  JobData,
  MythicSovereignActionId,
} from '../engine/types';
import {
  BAND_THRESHOLD_META,
  computeBandCharterAnnualEffects,
  ensureCommandHierarchyState,
  ensureGalacticTimelineState,
  formatGalacticYear,
  getApexJobLadderForCharacter,
  getAvailableDivergenceScenarios,
  getDynasticSuccessionLaws,
  getEffectiveCommandTier,
  getPlayableChildren,
  getRegimeStabilitySummary,
  getSovereigntySummaryForCharacter,
  getSwornBandChartersList,
  getTierAuthorityProfile,
  getYearlySovereignAgenda,
  resolveYearlySovereignAgenda,
} from '../engine/engine';
import type { ExpansionCommitFn } from './ExpansionPanels';
import type { GameActionId } from './ActionLauncherGrid';
import { CareerSovereigntySection } from './CareerSovereigntySection';
import { CareerSupremacySection } from './CareerSupremacySection';

export type SovereignLensId = 'reign' | 'staff' | 'dynasty';

interface SovereignCommandRoomProps {
  state: CharacterState;
  catalog: GameCatalog;
  currentJob: JobData | undefined;
  currentFaction: FactionData | undefined;
  dutyDisabled: boolean;
  activeLens: SovereignLensId;
  onSelectLens: (lens: SovereignLensId) => void;
  sovereigntySummary: ReturnType<typeof getSovereigntySummaryForCharacter>;
  tierAuthority: ReturnType<typeof getTierAuthorityProfile>;
  apexJobLadder: ReturnType<typeof getApexJobLadderForCharacter>;
  galacticState: ReturnType<typeof ensureGalacticTimelineState>;
  divergenceScenarios: ReturnType<typeof getAvailableDivergenceScenarios>;
  activeScenarioId: string;
  activeScenario: ReturnType<typeof getAvailableDivergenceScenarios>[number] | undefined;
  onSelectScenarioId: (id: string) => void;
  onOpenSyndicate: () => void;
  onPromote: (targetJobId?: string) => void;
  onSelectAction?: (actionId: GameActionId) => void;
  onExecuteDirective: (
    directiveId: GalacticDirectiveId,
    options?: GalacticDirectiveExecutionOptions
  ) => void;
  onCommitExpansionState?: ExpansionCommitFn;
  onMythicAction: (actionId: MythicSovereignActionId) => void;
}

const STABILITY_TONE_STYLES = {
  sage: {
    text: 'text-[#6EE7B7]',
    bar: 'bg-[#4EBA87]',
    border: 'border-[#4EBA87]/40',
  },
  ice: {
    text: 'text-[#7DD3FC]',
    bar: 'bg-[#38BDF8]',
    border: 'border-[#38BDF8]/40',
  },
  amber: {
    text: 'text-[#F4D18C]',
    bar: 'bg-[#E0A43E]',
    border: 'border-[#E0A43E]/45',
  },
  red: {
    text: 'text-[#FCA5A5]',
    bar: 'bg-[#E05252]',
    border: 'border-[#E05252]/55',
  },
} as const;

const LegacySovereignCommandRoom: React.FC<SovereignCommandRoomProps> = ({
  state,
  catalog,
  currentJob,
  currentFaction,
  dutyDisabled,
  activeLens,
  onSelectLens,
  sovereigntySummary,
  tierAuthority,
  apexJobLadder,
  galacticState,
  divergenceScenarios,
  activeScenarioId,
  activeScenario,
  onSelectScenarioId,
  onOpenSyndicate,
  onPromote,
  onSelectAction,
  onExecuteDirective,
  onCommitExpansionState,
  onMythicAction,
}) => {
  const agendaSnapshot = useMemo(
    () => getYearlySovereignAgenda(state, catalog),
    [state, catalog]
  );
  const regimeSummary = useMemo(
    () => getRegimeStabilitySummary(state, catalog),
    [state, catalog]
  );
  const swornBandCharters = useMemo(() => getSwornBandChartersList(state), [state]);
  const bandCharterEffects = useMemo(() => computeBandCharterAnnualEffects(state), [state]);
  const commandHierarchy = useMemo(() => ensureCommandHierarchyState(state), [state]);
  const commandProfile = useMemo(() => getEffectiveCommandTier(state, catalog), [state, catalog]);
  const dynastyLaws = useMemo(
    () => getDynasticSuccessionLaws(state, catalog),
    [state, catalog]
  );
  const livingChildren = useMemo(
    () => getPlayableChildren(state).filter((c) => c.alive !== false),
    [state]
  );
  const activeLaw = dynastyLaws.find((l) => l.enacted);
  const stabilityStyle = STABILITY_TONE_STYLES[agendaSnapshot.stabilityBand.tone];

  const handleEnactAgendaChoice = (choiceId: string) => {
    if (!onCommitExpansionState) return;
    const res = resolveYearlySovereignAgenda(state, catalog, choiceId);
    onCommitExpansionState(
      res.state,
      res.message,
      res.success ? (res.stabilityDelta >= 0 ? 'victory' : 'alert') : 'hazard'
    );
  };

  const agendaPending = agendaSnapshot.unlocked && !agendaSnapshot.resolvedThisYear;

  const lenses: Array<{
    id: SovereignLensId;
    label: string;
    shortLabel: string;
    meta: string;
    urgent?: boolean;
    icon: React.ReactNode;
  }> = [
    {
      id: 'reign',
      label: 'Reign & Crises',
      shortLabel: 'Reign',
      meta: agendaPending
        ? agendaSnapshot.agenda?.isEmergency
          ? 'Crisis Ready'
          : 'Agenda Ready'
        : `${agendaSnapshot.stabilityScore}% ${agendaSnapshot.stabilityBand.label}`,
      urgent: agendaPending,
      icon: <Crown className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />,
    },
    {
      id: 'staff',
      label: 'Staff & Decrees',
      shortLabel: 'Staff',
      meta: `${commandHierarchy.subordinates.length}/${commandProfile.maxSubordinates} Staff`,
      icon: <Shield className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />,
    },
    {
      id: 'dynasty',
      label: 'Dynasty',
      shortLabel: 'Dynasty',
      meta: activeLaw
        ? `T${activeLaw.guaranteedHeirTier} Law`
        : `${livingChildren.length} ${livingChildren.length === 1 ? 'Heir' : 'Heirs'}`,
      icon: <Users className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />,
    },
  ];

  return (
    <section
      aria-label="Sovereign Command Room"
      data-testid="sovereign-command-room"
      className="space-y-4"
    >
      {/* Unified Sovereign Command Header */}
      <div className="rounded-xl border border-[#2A394E] bg-[#0E141E] p-4 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0 space-y-1">
            <div className="font-mono-tabular text-[11px] text-[#94A3B8] flex flex-wrap items-center gap-x-2 gap-y-0.5">
              <span className="font-bold uppercase tracking-wider text-[#E0A43E]">
                Sovereign Command Room
              </span>
              <span className="text-[#475569]" aria-hidden="true">·</span>
              <span>Echelon {sovereigntySummary.sovereigntyRoman}/VII</span>
              <span className="text-[#475569]" aria-hidden="true">·</span>
              <span>Tier {sovereigntySummary.rankTierRoman}/XX</span>
              <span className="text-[#475569]" aria-hidden="true">·</span>
              <span>{sovereigntySummary.trackTitle}</span>
            </div>
            <h3
              data-testid="sovereign-room-title"
              className="font-display text-xl sm:text-2xl font-bold tracking-wide text-white leading-tight"
            >
              {sovereigntySummary.jobTitle}
            </h3>
            <p className="text-xs text-[#9FB0C3]">
              {sovereigntySummary.sovereigntyTitle} · {currentFaction?.name ?? state.factionId}
            </p>
          </div>

          <div className="font-mono-tabular text-right shrink-0">
            <div className="text-[10px] uppercase tracking-wider text-[#8C9BAE]">
              Galactic Year
            </div>
            <div className="text-sm font-bold text-[#F4F7FB]">
              {formatGalacticYear(state.currentYear)}
            </div>
            <div className="text-[11px] text-[#94A3B8]">
              {state.credits.toLocaleString()} cr
            </div>
          </div>
        </div>

        {/* Unified 3-Metric Telemetry Bar */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-3 border-t border-white/[0.07]">
          {/* 1. Regime Stability */}
          <div className="space-y-1.5" data-testid="sovereign-stability-meter">
            <div className="flex items-baseline justify-between gap-2 text-xs">
              <span className="text-[#94A3B8] font-medium">Regime Stability</span>
              <span className={`font-mono-tabular font-bold ${stabilityStyle.text}`}>
                {agendaSnapshot.stabilityScore}% · {agendaSnapshot.stabilityBand.label}
              </span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#1A2433]">
              <div
                className={`h-full rounded-full transition-all duration-300 ${stabilityStyle.bar}`}
                style={{ width: `${Math.max(4, agendaSnapshot.stabilityScore)}%` }}
              />
            </div>
            <div className="font-mono-tabular text-[11px] text-[#7D8FA3]">
              {agendaSnapshot.stableYearsStreak >= 2
                ? `${agendaSnapshot.stableYearsStreak}-year stable reign`
                : agendaSnapshot.stabilityBand.summary}
            </div>
          </div>

          {/* 2. Faction Hegemony & Worlds */}
          <div className="space-y-1.5">
            <div className="flex items-baseline justify-between gap-2 text-xs">
              <span className="text-[#94A3B8] font-medium">Faction Hegemony</span>
              <span className="font-mono-tabular font-bold text-[#6EE7B7]">
                {regimeSummary.hegemonyPct}%
              </span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#1A2433]">
              <div
                className="h-full rounded-full bg-[#4EBA87] transition-all duration-300"
                style={{ width: `${Math.max(4, regimeSummary.hegemonyPct)}%` }}
              />
            </div>
            <div className="font-mono-tabular text-[11px] text-[#7D8FA3]">
              {regimeSummary.controlledPlanetsCount}/{regimeSummary.totalPlanetsCount} worlds held ·{' '}
              {regimeSummary.activePoliciesCount} policies
            </div>
          </div>

          {/* 3. Galactic Impact & Authority */}
          <div className="space-y-1.5">
            <div className="flex items-baseline justify-between gap-2 text-xs">
              <span className="text-[#94A3B8] font-medium">Galactic Impact</span>
              <span className="font-mono-tabular font-bold text-[#E0A43E]">
                {sovereigntySummary.impactPct}%
              </span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#1A2433]">
              <div
                className="h-full rounded-full bg-[#E0A43E] transition-all duration-300"
                style={{ width: `${Math.max(4, sovereigntySummary.impactPct)}%` }}
              />
            </div>
            <div className="font-mono-tabular text-[11px] text-[#7D8FA3]">
              {sovereigntySummary.unlockedCount}/{sovereigntySummary.totalDirectives} directives · Authority T{sovereigntySummary.effectiveAuthorityTier}/20
            </div>
          </div>
        </div>

        {/* Clean 3-Lens Segmented Switcher */}
        <div
          role="tablist"
          aria-label="Sovereign Command Room lenses"
          data-testid="sovereign-lens-switcher"
          className="grid grid-cols-3 gap-1.5 rounded-lg border border-white/[0.08] bg-[#080C12] p-1"
        >
          {lenses.map((lens) => {
            const active = activeLens === lens.id;
            return (
              <button
                key={lens.id}
                type="button"
                role="tab"
                aria-selected={active}
                data-testid={`sovereign-lens-${lens.id}`}
                onClick={() => onSelectLens(lens.id)}
                className={`min-h-[44px] min-w-0 overflow-hidden rounded-md px-2 sm:px-2.5 py-2 text-center flex flex-col items-center justify-center gap-0.5 transition-colors ${
                  active
                    ? 'bg-[#E0A43E] text-[#090D12]'
                    : 'text-[#CBD5E1] hover:bg-white/[0.05] hover:text-white'
                }`}
              >
                <span className="inline-flex max-w-full min-w-0 items-center justify-center gap-1.5 text-xs font-bold leading-tight">
                  {lens.icon}
                  <span className="sm:hidden truncate">{lens.shortLabel}</span>
                  <span className="hidden sm:inline truncate">{lens.label}</span>
                </span>
                <span
                  className={`font-mono-tabular text-[10px] leading-tight truncate max-w-full ${
                    active
                      ? 'text-[#090D12]/80 font-semibold'
                      : lens.urgent
                        ? 'text-[#F4D18C] font-semibold'
                        : 'text-[#7D8FA3]'
                  }`}
                >
                  {lens.meta}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* LENS 1: REIGN & CRISES */}
      {activeLens === 'reign' && (
        <div className="space-y-4" data-testid="sovereign-panel-reign">
          {/* Yearly Sovereign Agenda Card */}
          <div
            data-testid="yearly-sovereign-agenda-card"
            className={`rounded-xl border p-4 space-y-3.5 ${
              agendaSnapshot.agenda?.isEmergency && !agendaSnapshot.resolvedThisYear
                ? 'border-[#E05252]/65 bg-[#191015]'
                : agendaPending
                  ? 'border-[#E0A43E]/55 bg-[#121721]'
                  : 'border-[#243245] bg-[#0D131D]'
            }`}
          >
            {!agendaSnapshot.unlocked ? (
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="space-y-0.5">
                  <div className="font-mono-tabular text-[11px] font-bold uppercase tracking-wider text-[#94A3B8]">
                    Yearly Sovereign Agenda · Unlocks at Tier X
                  </div>
                  <p className="text-xs text-[#CBD5E1]">{agendaSnapshot.unlockReason}</p>
                </div>
                <span className="font-mono-tabular text-xs font-bold text-[#E0A43E]">
                  Tier {agendaSnapshot.effectiveTier}/10
                </span>
              </div>
            ) : agendaSnapshot.resolvedThisYear ? (
              <div data-testid="yearly-sovereign-agenda-resolved" className="space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="inline-flex items-center gap-2 text-xs font-bold text-[#6EE7B7]">
                    <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>Yearly Sovereign Agenda Enacted ({formatGalacticYear(state.currentYear)})</span>
                  </div>
                  <span className="font-mono-tabular text-[11px] text-[#94A3B8]">
                    Next docket opens next year
                  </span>
                </div>
                {agendaSnapshot.resolvedOutcomeSummary && (
                  <p className="text-xs text-[#E2E8F0] leading-relaxed">
                    {agendaSnapshot.resolvedOutcomeSummary}
                  </p>
                )}
                {agendaSnapshot.recentHistory.length > 1 && (
                  <div className="pt-2 border-t border-white/[0.07] space-y-1">
                    <div className="font-mono-tabular text-[10px] uppercase tracking-wider text-[#7D8FA3]">
                      Recent Rulings
                    </div>
                    {agendaSnapshot.recentHistory.slice(1, 3).map((item) => (
                      <div
                        key={`${item.year}:${item.agendaId}`}
                        className="flex flex-wrap items-center justify-between gap-2 font-mono-tabular text-[11px] text-[#94A3B8]"
                      >
                        <span className="truncate">
                          {formatGalacticYear(item.year)} · {item.agendaTitle}: {item.choiceLabel}
                        </span>
                        <span
                          className={
                            item.stabilityDelta >= 0 ? 'text-[#6EE7B7]' : 'text-[#FCA5A5]'
                          }
                        >
                          {item.stabilityDelta >= 0 ? '+' : ''}
                          {item.stabilityDelta} Stability
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ) : agendaSnapshot.agenda ? (
              <>
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="space-y-1 min-w-0">
                    <div className="inline-flex items-center gap-1.5 font-mono-tabular text-[11px] font-bold uppercase tracking-wider">
                      {agendaSnapshot.agenda.isEmergency ? (
                        <AlertTriangle
                          className="w-3.5 h-3.5 text-[#FCA5A5] shrink-0"
                          aria-hidden="true"
                        />
                      ) : (
                        <ScrollText
                          className="w-3.5 h-3.5 text-[#E0A43E] shrink-0"
                          aria-hidden="true"
                        />
                      )}
                      <span
                        className={
                          agendaSnapshot.agenda.isEmergency ? 'text-[#FCA5A5]' : 'text-[#E0A43E]'
                        }
                      >
                        {agendaSnapshot.agenda.kicker}
                      </span>
                      <span className="text-[#475569]" aria-hidden="true">·</span>
                      <span className="text-[#94A3B8]">{formatGalacticYear(state.currentYear)}</span>
                    </div>
                    <h4 className="font-display text-lg font-bold text-white leading-snug">
                      {agendaSnapshot.agenda.title}
                    </h4>
                  </div>
                  <span className="font-mono-tabular text-[11px] text-[#94A3B8] shrink-0">
                    0 AP · 1 ruling per year
                  </span>
                </div>

                <p className="text-xs sm:text-sm text-[#CBD5E1] leading-relaxed">
                  {agendaSnapshot.agenda.briefing}
                </p>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
                  {agendaSnapshot.agenda.choices.map((choice) => (
                    <div
                      key={choice.id}
                      data-testid={`sovereign-agenda-choice-${choice.id}`}
                      className="rounded-lg border border-[#243245] bg-[#0B1018] p-3 flex flex-col justify-between gap-3"
                    >
                      <div className="space-y-1.5">
                        <div className="font-mono-tabular text-[10px] font-bold uppercase tracking-wider text-[#E0A43E]">
                          {choice.stance}
                        </div>
                        <div className="text-sm font-bold text-white leading-snug">
                          {choice.label}
                        </div>
                        <p className="text-xs text-[#9FB0C3] leading-relaxed">{choice.detail}</p>
                        <div className="pt-1 font-mono-tabular text-[11px] text-[#CBD5E1] leading-snug">
                          {choice.previewParts.join(' · ')}
                        </div>
                      </div>

                      <button
                        type="button"
                        data-testid={`enact-sovereign-agenda-${choice.id}`}
                        disabled={!choice.affordable || !state.alive || Boolean(state.prison)}
                        onClick={() => handleEnactAgendaChoice(choice.id)}
                        className={`min-h-[44px] w-full rounded-lg px-3 text-xs font-bold transition-colors ${
                          choice.affordable
                            ? 'bg-[#E0A43E] text-[#090D12] hover:bg-[#EBBA61]'
                            : 'bg-[#17202C] text-[#64748B] cursor-not-allowed'
                        }`}
                      >
                        {choice.affordable
                          ? 'Enact Ruling'
                          : `Need ${Math.abs(choice.creditDelta).toLocaleString()} cr`}
                      </button>
                    </div>
                  ))}
                </div>
              </>
            ) : null}
          </div>

          {/* Sworn Band Charters Ledger Strip */}
          {swornBandCharters.length > 0 && (() => {
            const summaryParts: string[] = [];
            if (bandCharterEffects.annualStabilityDelta !== 0) {
              summaryParts.push(
                `${bandCharterEffects.annualStabilityDelta > 0 ? '+' : ''}${bandCharterEffects.annualStabilityDelta} Stability/yr`
              );
            }
            if (bandCharterEffects.annualRepDelta !== 0) {
              summaryParts.push(
                `${bandCharterEffects.annualRepDelta > 0 ? '+' : ''}${bandCharterEffects.annualRepDelta} Standing/yr`
              );
            }
            if (bandCharterEffects.annualStipendBonusPct > 0) {
              summaryParts.push(`+${bandCharterEffects.annualStipendBonusPct}% Pay/yr`);
            }
            if (bandCharterEffects.meritGainBonusPct > 0) {
              summaryParts.push(`+${bandCharterEffects.meritGainBonusPct}% Merit`);
            }
            if (bandCharterEffects.annualHeatDelta !== 0) {
              summaryParts.push(
                `${bandCharterEffects.annualHeatDelta > 0 ? '+' : ''}${bandCharterEffects.annualHeatDelta} Heat/yr`
              );
            }

            return (
              <section
                data-testid="sovereign-band-charters"
                aria-label="Sworn Band Charters"
                className="rounded-xl border border-[#243245] bg-[#0D131D] p-4 space-y-3"
              >
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <div className="font-mono-tabular text-[11px] font-bold uppercase tracking-wider text-[#E0A43E]">
                    Sworn Band Charters ({swornBandCharters.length})
                  </div>
                  {summaryParts.length > 0 && (
                    <div className="font-mono-tabular text-[11px] text-[#6EE7B7]">
                      {summaryParts.join(' · ')}
                    </div>
                  )}
                </div>
                <div className="divide-y divide-white/[0.07]">
                  {swornBandCharters.map((charter) => {
                    const meta = BAND_THRESHOLD_META[charter.bandTier];
                    return (
                      <div
                        key={charter.bandTier}
                        data-testid={`sovereign-band-charter-${charter.bandTier}`}
                        className="py-2 first:pt-0 last:pb-0 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1"
                      >
                        <div className="min-w-0 space-y-0.5">
                          <div className="text-xs sm:text-sm font-semibold text-white">
                            <span className="font-mono-tabular text-[#F4D18C]">
                              Tier {meta.roman}
                            </span>
                            <span className="text-[#475569] mx-1.5" aria-hidden="true">·</span>
                            <span>{charter.title}</span>
                          </div>
                          <div className="font-mono-tabular text-[11px] text-[#94A3B8]">
                            {charter.bandLabel} · {charter.jobTitle} ({formatGalacticYear(charter.swornYear)})
                          </div>
                        </div>
                        <div className="font-mono-tabular text-[11px] text-[#CBD5E1] shrink-0">
                          {charter.passiveSummary}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            );
          })()}

          {/* Core Reign, Stability War Room, Statecraft Deck, Mythic Powers & Crisis Campaign */}
          <CareerSupremacySection
            state={state}
            catalog={catalog}
            currentFaction={currentFaction}
            dutyDisabled={dutyDisabled}
            sovereigntySummary={sovereigntySummary}
            tierAuthority={tierAuthority}
            apexJobLadder={apexJobLadder}
            galacticState={galacticState}
            onOpenSovereignty={() => onSelectLens('staff')}
            onOpenSyndicate={onOpenSyndicate}
            onPromote={onPromote}
            onSelectAction={onSelectAction}
            onCommitExpansionState={onCommitExpansionState}
            onMythicAction={onMythicAction}
            viewMode="reign"
          />
        </div>
      )}

      {/* LENS 2: STAFF & DECREES */}
      {activeLens === 'staff' && (
        <div className="space-y-4" data-testid="sovereign-panel-staff">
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
            selectedScenarioId={activeScenarioId}
            activeScenarioId={activeScenarioId}
            activeScenario={activeScenario}
            onSelectScenarioId={onSelectScenarioId}
            onOpenSupremacy={() => onSelectLens('dynasty')}
            onExecuteDirective={onExecuteDirective}
            onCommitExpansionState={onCommitExpansionState}
            onMythicAction={onMythicAction}
            embedded
          />
        </div>
      )}

      {/* LENS 3: DYNASTY */}
      {activeLens === 'dynasty' && (
        <div className="space-y-4" data-testid="sovereign-panel-dynasty">
          {/* Dynasty Readiness Summary Strip */}
          <div
            data-testid="sovereign-dynasty-readiness"
            className="rounded-xl border border-[#243245] bg-[#0D131D] p-4 flex flex-wrap items-center justify-between gap-3"
          >
            <div className="space-y-1 min-w-0">
              <div className="font-mono-tabular text-[11px] text-[#7DD3FC]">
                House {state.dynastyName} · Generation {state.generation} ·{' '}
                {livingChildren.length} Living {livingChildren.length === 1 ? 'Heir' : 'Heirs'}
              </div>
              <div className="text-sm font-bold text-white">
                {activeLaw
                  ? `${activeLaw.title} Active (Guaranteed Tier ${activeLaw.guaranteedHeirTier} Heir)`
                  : tierAuthority.rankTier >= 15
                    ? `Automatic Heir Investiture Active (Tier ${tierAuthority.rankTier >= 20 ? 12 : tierAuthority.rankTier >= 18 ? 8 : 5}+ Floor)`
                    : 'Ratify Succession Laws at Tier XV+ to Guarantee Heir Standing'}
              </div>
              {state.sovereignHorizon?.testament?.motto && (
                <div className="text-xs text-[#9FB0C3] italic">
                  &ldquo;{state.sovereignHorizon.testament.motto}&rdquo;
                </div>
              )}
            </div>
            <div className="font-mono-tabular text-right shrink-0">
              <div className="text-[10px] uppercase tracking-wider text-[#8C9BAE]">
                Heir Roster
              </div>
              <div className="text-xs font-semibold text-[#E2E8F0]">
                {livingChildren.length > 0
                  ? livingChildren
                      .slice(0, 2)
                      .map((c) => c.name)
                      .join(', ')
                  : 'No living children yet'}
              </div>
            </div>
          </div>

          <CareerSupremacySection
            state={state}
            catalog={catalog}
            currentFaction={currentFaction}
            dutyDisabled={dutyDisabled}
            sovereigntySummary={sovereigntySummary}
            tierAuthority={tierAuthority}
            apexJobLadder={apexJobLadder}
            galacticState={galacticState}
            onOpenSovereignty={() => onSelectLens('staff')}
            onOpenSyndicate={onOpenSyndicate}
            onPromote={onPromote}
            onSelectAction={onSelectAction}
            onCommitExpansionState={onCommitExpansionState}
            onMythicAction={onMythicAction}
            viewMode="dynasty"
          />
        </div>
      )}
    </section>
  );
};

/** A scenario office uses its owning public account, never generic private rank powers. */
export const SovereignCommandRoom: React.FC<SovereignCommandRoomProps> = props=>props.state.sovereignScenario?<SovereignScenarioPanel state={props.state} catalog={props.catalog} commit={props.onCommitExpansionState}/>:<LegacySovereignCommandRoom {...props}/>;
