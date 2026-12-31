import { isOutOfActions } from '../engine/actionPoints';
import React, { useEffect, useMemo, useState } from 'react';
import {
  ChevronRight,
  Crown,
  GitBranch,
  Route,
  Scale,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { CollapsibleSection } from './CollapsibleSection';
import { useCollapsiblePreference } from '../hooks/useCollapsiblePreference';
import { SovereigntyStatecraftDeck } from './SovereigntyStatecraftDeck';
import { SupremacyAscensionModal } from './SupremacyAscensionModal';
import { SupremacyReignBanner } from './SupremacyReignBanner';
import { SupremacyRoleCard } from './SupremacyRoleCard';
import type { ExpansionCommitFn } from './ExpansionPanels';
import type { GameActionId } from './ActionLauncherGrid';
import type {
  CharacterState,
  CrisisApproach,
  DynasticSuccessionLawId,
  FactionData,
  GameCatalog,
  MythicSovereignActionId,
  SovereigntyStatecraftActionId,
} from '../engine/types';
import {
  advanceAlternateEraCrisis,
  getAlternateEraCrisisBlockReason,
  buildSupremacyRoleCard,
  enactDynasticSuccessionLaw,
  ensureGalacticTimelineState,
  executeRegimeStabilityAction,
  executeSovereigntyStatecraftAction,
  getAllFactionApexLaddersForEra,
  getApexJobLadderForCharacter,
  getDynasticSuccessionLaws,
  getEffectiveJobSalaryWithTempEvent,
  getMythicSovereignActions,
  getRegimeStabilitySummary,
  getSovereigntyStatecraftOptions,
  getSovereigntySummaryForCharacter,
  getSupremacyThronePerks,
  getTierAuthorityProfile,
} from '../engine/engine';

interface CareerSupremacySectionProps {
  state: CharacterState;
  catalog: GameCatalog;
  currentFaction: FactionData | undefined;
  dutyDisabled: boolean;
  sovereigntySummary: ReturnType<typeof getSovereigntySummaryForCharacter>;
  tierAuthority: ReturnType<typeof getTierAuthorityProfile>;
  apexJobLadder: ReturnType<typeof getApexJobLadderForCharacter>;
  galacticState: ReturnType<typeof ensureGalacticTimelineState>;
  onOpenSovereignty: () => void;
  onOpenSyndicate: () => void;
  onPromote: (targetJobId?: string) => void;
  onSelectAction?: (actionId: GameActionId) => void;
  onCommitExpansionState?: ExpansionCommitFn;
  onMythicAction: (actionId: MythicSovereignActionId) => void;
  /** When embedded inside SovereignCommandRoom, splits stacked panels cleanly across Reign & Dynasty lenses */
  viewMode?: 'full' | 'reign' | 'dynasty';
}

export const CareerSupremacySection: React.FC<CareerSupremacySectionProps> = ({
  state,
  catalog,
  currentFaction,
  dutyDisabled,
  sovereigntySummary,
  tierAuthority,
  apexJobLadder,
  galacticState,
  onOpenSovereignty,
  onOpenSyndicate,
  onPromote,
  onSelectAction,
  onCommitExpansionState,
  onMythicAction,
  viewMode = 'full',
}) => {
  const [openSupremacy, toggleSupremacy] = useCollapsiblePreference('path_career_supremacy', true);
  const [apexExplorerKey, setApexExplorerKey] = useState<string>('mine');

  useEffect(() => {
    setApexExplorerKey('mine');
  }, [state.id, state.eraId]);

  const [charterOpen, setCharterOpen] = useState(false);

  const roleCard = useMemo(
    () => buildSupremacyRoleCard(state, catalog),
    [state, catalog]
  );
  const thronePerks = useMemo(
    () => getSupremacyThronePerks(state, catalog),
    [state, catalog]
  );
  const allFactionApexLadders = useMemo(
    () => getAllFactionApexLaddersForEra(state, catalog),
    [state, catalog]
  );
  const mythicActions = useMemo(
    () => getMythicSovereignActions(state, catalog),
    [state, catalog]
  );
  const regimeStability = useMemo(
    () => getRegimeStabilitySummary(state, catalog),
    [state, catalog]
  );
  const statecraftOptions = useMemo(
    () => getSovereigntyStatecraftOptions(state, catalog),
    [state, catalog]
  );
  const dynastyLaws = useMemo(
    () => getDynasticSuccessionLaws(state, catalog),
    [state, catalog]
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

  const handleCrisisStrike = (approach: CrisisApproach) => {
    if (!onCommitExpansionState) return;
    const res = advanceAlternateEraCrisis(state, approach, catalog);
    onCommitExpansionState(
      res.state,
      res.message,
      res.success ? 'victory' : res.outcome === 'fail' ? 'hazard' : 'alert'
    );
  };

  const handleEnactDynastyLaw = (lawId: DynasticSuccessionLawId) => {
    if (!onCommitExpansionState) return;
    const res = enactDynasticSuccessionLaw(state, lawId, catalog);
    onCommitExpansionState(res.state, res.message, res.success ? 'victory' : 'alert');
  };

  const showReign = viewMode === 'full' || viewMode === 'reign';
  const showDynasty = viewMode === 'full' || viewMode === 'dynasty';
  const isEmbedded = viewMode !== 'full';

  const content = (
    <>
      <div className="space-y-4" data-testid="supremacy-visual-summary">
        {showReign && (
          <>
            <SupremacyReignBanner
              roleCard={roleCard}
              thronePerks={thronePerks}
              lastReaction={state.lastGalaxyReaction}
              onOpenCharter={() => setCharterOpen(true)}
            />

            {(!isEmbedded || (!thronePerks.isActive && !thronePerks.isThreshold)) && (
              <SupremacyRoleCard roleCard={roleCard} />
            )}
          </>
        )}

        {/* Top Supremacy Level Banner & 4 Telemetry Cards (standalone full mode only) */}
        {viewMode === 'full' && (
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
                onClick={onOpenSovereignty}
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
        )}

        {/* Tier 16–20 Apex & Cosmic Sovereignty Job Ladder */}
        {showDynasty && apexJobLadder.length > 0 && (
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
        {showDynasty && allFactionApexLadders.length > 0 && (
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
                onClick={onOpenSyndicate}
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

        {/* 7-Stage Sovereignty Echelon Matrix */}
        {showDynasty && (
        <div>
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-[#94A3B8]">
              7-Echelon Sovereignty Matrix (Tiers I–XX)
            </span>
            <span className="font-mono-tabular text-[11px] text-[#64748B]">
              Threshold (Tier XIV) · True Supremacy (Tier XV) · VI (XVI–XVII) · VII (XVIII–XX Eternal Hegemony)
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
        )}

        {/* Consolidated Regime Stability & Galaxy Control War Room */}
        {showReign && (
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
        )}

        {/* Diplomatic Summit & Treaty Negotiation Chamber */}
        {showReign && onSelectAction && (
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

        {/* Sovereign Statecraft Prerogatives */}
        {showReign && onCommitExpansionState && (
          <SovereigntyStatecraftDeck
            options={statecraftOptions}
            credits={state.credits}
            actionsRemaining={state.actionsRemaining}
            unlimitedActions={Boolean(state.sandboxRules?.unlimitedActions)}
            disabled={dutyDisabled}
            onExecute={handleExecuteStatecraftAction}
          />
        )}

        {/* Tier XVIII–XX Dynastic Succession Laws & Automatic Heir Investiture */}
        {showDynasty && onCommitExpansionState && (
          <div
            data-testid="dynastic-succession-laws-panel"
            className="rounded-xl border border-[#38BDF8]/40 bg-[#0C1420] p-4 space-y-3"
          >
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <div>
                <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#7DD3FC]">
                  <Scale className="w-4 h-4 text-[#E0A43E] shrink-0" aria-hidden="true" />
                  Dynastic Succession Laws &amp; Automatic Heir Investiture (Tier XV–XX)
                </div>
                <p className="text-[11px] text-[#94A3B8] mt-0.5">
                  Reaching True Supremacy (Tier XV+) automatically invests heirs with a Dynastic Title and Tier V+ standing (Tier VIII+ at Tier XVIII, Tier XII+ at Tier XX). Ratify a Constitutional Succession Law below for additional Dynasty Vault protection.
                </p>
              </div>
              <span className="font-mono-tabular text-[11px] text-[#E0A43E]">
                Active Law:{' '}
                <strong>
                  {dynastyLaws.find((l) => l.enacted)?.title ??
                    (tierAuthority.rankTier >= 20
                      ? 'Auto Tier XII Floor'
                      : tierAuthority.rankTier >= 18
                        ? 'Auto Tier VIII Floor'
                        : tierAuthority.rankTier >= 15
                          ? 'Auto Tier V Floor'
                          : 'Unenacted (Tier XV+)')}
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
        {showReign && onCommitExpansionState && tierAuthority.rankTier >= 10 && (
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
                  isOutOfActions(state) ||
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
                      onClick={() => onMythicAction(act.id)}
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
        {showReign && galacticState.activeAlternateEra && (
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
                  ? `Tier XV+ Required for True Supremacy (Current: Tier ${tierAuthority.rankTier})`
                  : `Divergence ×${galacticState.divergenceCount} · Salary ×${galacticState.activeAlternateEra.salaryMultiplier.toFixed(2)}`}
              </span>
            </div>
            <p className="text-xs text-[#BAE6FD] leading-snug">
              {galacticState.activeAlternateEra.loreTradition} — Active Crisis Vector:{' '}
              <strong>{galacticState.activeAlternateEra.crisisVector}</strong>.
            </p>
            <p className="text-xs text-[#F4D18C]" data-testid="alternate-era-founding-consequences">
              {galacticState.activeAlternateEra.summary}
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
                const crisisBlockReason = getAlternateEraCrisisBlockReason(state, catalog);
                const busy = Boolean(crisisBlockReason) || isOutOfActions(state);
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
                    ) : crisisBlockReason ? (
                      <p className="text-xs text-[#F4D18C]" data-testid="alternate-crisis-command-locked">{crisisBlockReason}</p>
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

      {charterOpen && (
        <SupremacyAscensionModal
          state={state}
          catalog={catalog}
          milestoneTier={Math.max(15, roleCard.tier)}
          replayMode
          onClaim={() => setCharterOpen(false)}
          onClose={() => setCharterOpen(false)}
        />
      )}
    </>
  );

  if (isEmbedded) {
    return content;
  }

  return (
    <CollapsibleSection
      testId="supremacy-summary-section"
      title="Supremacy — Apex & Galaxy"
      subtitle={`Echelon ${sovereigntySummary.sovereigntyRoman}: ${sovereigntySummary.sovereigntyTitle} · ${sovereigntySummary.jobTitle} (Tier ${sovereigntySummary.rankTierRoman}/XX)`}
      meta={`Echelon ${sovereigntySummary.sovereigntyLevel}/7 · ${sovereigntySummary.impactPct}% Impact`}
      icon={<Crown className="h-4 w-4 text-[#E0A43E]" />}
      open={openSupremacy}
      onToggle={toggleSupremacy}
    >
      {content}
    </CollapsibleSection>
  );
};
