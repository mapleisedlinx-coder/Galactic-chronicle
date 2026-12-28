import React, { useEffect, useMemo, useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Coins,
  Crown,
  Flame,
  Route,
  ShieldAlert,
  Swords,
} from 'lucide-react';
import { CollapsibleSection } from './CollapsibleSection';
import { useCollapsiblePreference } from '../hooks/useCollapsiblePreference';
import {
  executeSmugglingRouteAction,
  getEffectiveJobSalaryWithTempEvent,
  getUnderworldSyndicateSummary,
} from '../engine/engine';
import type {
  CharacterState,
  GameCatalog,
  UnderworldRouteActionId,
  UnderworldRouteControlTier,
} from '../engine/types';
import type { ExpansionCommitFn } from './ExpansionPanels';

interface UnderworldSyndicateTabProps {
  state: CharacterState;
  catalog: GameCatalog;
  dutyDisabled: boolean;
  onApplyJob: (jobId: string) => void;
  onPromote: (targetJobId?: string) => void;
  onCommitExpansionState?: ExpansionCommitFn;
  onOpenSupremacy: () => void;
}

const TIER_TEXT_COLOR: Record<UnderworldRouteControlTier, string> = {
  outsider: 'text-[#8C9BAE]',
  foothold: 'text-[#7DD3FC]',
  contested: 'text-[#FCD34D]',
  dominant: 'text-[#6EE7B7]',
  monopoly: 'text-[#E0A43E]',
};

const TIER_BAR_COLOR: Record<UnderworldRouteControlTier, string> = {
  outsider: 'bg-[#64748B]',
  foothold: 'bg-[#38BDF8]',
  contested: 'bg-[#E0A43E]',
  dominant: 'bg-[#4EBA87]',
  monopoly: 'bg-gradient-to-r from-[#E0A43E] to-[#4EBA87]',
};

export const UnderworldSyndicateTab: React.FC<UnderworldSyndicateTabProps> = ({
  state,
  catalog,
  dutyDisabled,
  onApplyJob,
  onPromote,
  onCommitExpansionState,
  onOpenSupremacy,
}) => {
  const [openSection, toggleSection] = useCollapsiblePreference('path_underworld_syndicate', true);
  const [innerView, setInnerView] = useState<'routes' | 'vigo_ladder'>('routes');
  const [expandedRouteId, setExpandedRouteId] = useState<string>('route_kessel_run');
  const [ladderFilter, setLadderFilter] = useState<'vigo_apex' | 'all'>('vigo_apex');
  const [lastFeedback, setLastFeedback] = useState<{ text: string; positive: boolean } | null>(
    null
  );

  useEffect(() => {
    setLastFeedback(null);
  }, [state.id, state.eraId]);

  const summary = useMemo(
    () => getUnderworldSyndicateSummary(state, catalog),
    [state, catalog]
  );

  const filteredLadder = useMemo(() => {
    if (ladderFilter === 'all') return summary.vigoLadder;
    return summary.vigoLadder.filter(
      (step) =>
        step.isVigoRole ||
        step.isShadowVigoRole ||
        step.tier === 1 ||
        step.tier >= 16 ||
        step.status === 'current' ||
        step.status === 'next_eligible' ||
        step.status === 'next_locked'
    );
  }, [summary.vigoLadder, ladderFilter]);

  const handleRouteAction = (routeId: string, actionId: UnderworldRouteActionId) => {
    if (!onCommitExpansionState) return;
    const res = executeSmugglingRouteAction(state, catalog, routeId, actionId);
    setLastFeedback({ text: res.message, positive: res.success });
    if (res.outcome !== 'blocked') {
      onCommitExpansionState(res.state, res.message, res.success ? 'victory' : 'alert');
    }
  };

  const heatStatusLabel =
    summary.averageCustomsHeat >= 70
      ? 'Crackdown Risk'
      : summary.averageCustomsHeat >= 45
        ? 'Elevated'
        : 'Quiet Lanes';
  const heatStatusColor =
    summary.averageCustomsHeat >= 70
      ? 'text-[#FCA5A5]'
      : summary.averageCustomsHeat >= 45
        ? 'text-[#FCD34D]'
        : 'text-[#6EE7B7]';

  return (
    <CollapsibleSection
      testId="underworld-syndicate-section"
      title="Syndicate — Underworld & Smuggling"
      subtitle={`${summary.activeSyndicateName} · ${summary.routesControlledCount}/${summary.routes.length} Dominant Lanes · Vigo Standing ${summary.vigoCouncilStanding}/100`}
      meta={`+${summary.totalProjectedAnnualDividend.toLocaleString()} cr/yr`}
      icon={<Route className="h-4 w-4 text-[#E07A3E]" />}
      open={openSection}
      onToggle={toggleSection}
    >
      <div className="space-y-4">
        {/* Syndicate Standing Overview & 4 Telemetry Readouts */}
        <div className="rounded-xl border border-[#2C3A4E] bg-gradient-to-br from-[#161822] via-[#111722] to-[#0B1018] p-4 space-y-3.5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 font-mono-tabular text-[11px]">
                <span className="font-bold uppercase tracking-wider text-[#E07A3E]">
                  {summary.activeSyndicateName}
                </span>
                <span className="text-[#475569]" aria-hidden="true">·</span>
                <span className="text-[#CBD5E1]">
                  {summary.currentRoleIsShadowVigo
                    ? 'Shadow Vigo Authority Active (+35% Tariff Yield)'
                    : summary.currentRoleIsVigo
                      ? 'Vigo Council Seat Active (+20% Tariff Yield)'
                      : summary.isUnderworldFaction
                        ? 'Syndicate Operative'
                        : 'Cross-Faction Black-Market Access'}
                </span>
              </div>
              <h4 className="font-display text-lg font-bold tracking-wide text-white">
                Underworld Smuggling Network &amp; Vigo Directorate
              </h4>
              <p className="text-xs text-[#94A3B8] leading-relaxed">
                Expand syndicate influence across contested Star Wars hyperlanes to unlock annual illicit tariffs, undercut rival cartels, and fast-track Vigo, Shadow Vigo, and Tier XVI–XX Shadow Sovereign promotions.
              </p>
            </div>

            <button
              type="button"
              onClick={onOpenSupremacy}
              className="min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#E0A43E]/45 bg-[#E0A43E]/12 px-3.5 text-xs font-bold text-[#E0A43E] hover:bg-[#E0A43E] hover:text-[#090D12] transition-colors whitespace-nowrap shrink-0"
            >
              <Crown className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Apex &amp; Galaxy</span>
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
            <div className="rounded-lg border border-[#222D3D] bg-[#0D1219]/90 p-2.5">
              <div className="text-[11px] text-[#8C9BAE]">Vigo Standing</div>
              <div
                data-testid="syndicate-vigo-standing"
                className="mt-1 font-mono-tabular text-base font-bold text-[#E0A43E]"
              >
                {summary.vigoCouncilStanding}/100
              </div>
              <div className="mt-0.5 text-[10px] text-[#64748B]">
                {summary.promotionFastTrackActive
                  ? 'Fast-Track (-1 yr tenure)'
                  : 'Control 2+ lanes for fast-track'}
              </div>
            </div>

            <div className="rounded-lg border border-[#222D3D] bg-[#0D1219]/90 p-2.5">
              <div className="text-[11px] text-[#8C9BAE]">Controlled Lanes</div>
              <div
                data-testid="syndicate-controlled-lanes"
                className="mt-1 font-mono-tabular text-base font-bold text-white"
              >
                {summary.routesControlledCount}/{summary.routes.length}
              </div>
              <div className="mt-0.5 font-mono-tabular text-[10px] text-[#6EE7B7]">
                {summary.monopolyCount} Shadow Monopol{summary.monopolyCount === 1 ? 'y' : 'ies'}
              </div>
            </div>

            <div className="rounded-lg border border-[#222D3D] bg-[#0D1219]/90 p-2.5">
              <div className="text-[11px] text-[#8C9BAE]">Projected Dividend</div>
              <div
                data-testid="syndicate-projected-dividend"
                className="mt-1 font-mono-tabular text-base font-bold text-[#6EE7B7]"
              >
                +{summary.totalProjectedAnnualDividend.toLocaleString()} cr
              </div>
              <div className="mt-0.5 font-mono-tabular text-[10px] text-[#8C9BAE]">
                Lifetime: {summary.totalDividendsEarned.toLocaleString()} cr
              </div>
            </div>

            <div className="rounded-lg border border-[#222D3D] bg-[#0D1219]/90 p-2.5">
              <div className="text-[11px] text-[#8C9BAE]">Avg Customs Heat</div>
              <div className={`mt-1 font-mono-tabular text-base font-bold ${heatStatusColor}`}>
                {summary.averageCustomsHeat}%
              </div>
              <div className="mt-0.5 text-[10px] text-[#8C9BAE]">{heatStatusLabel}</div>
            </div>
          </div>
        </div>

        {lastFeedback && (
          <div
            data-testid="syndicate-action-feedback"
            className={`rounded-lg border px-3.5 py-2.5 text-xs leading-relaxed ${
              lastFeedback.positive
                ? 'border-[#4EBA87]/40 bg-[#4EBA87]/10 text-[#D1FAE5]'
                : 'border-[#E07A3E]/45 bg-[#E07A3E]/12 text-[#FED7AA]'
            }`}
          >
            {lastFeedback.text}
          </div>
        )}

        {/* Inner Segmented Switcher (Mobile-First >= 44px touch targets) */}
        <div
          className="grid grid-cols-2 gap-1.5 rounded-xl border border-[#222D3D] bg-[#0B1018] p-1"
          role="tablist"
          aria-label="Underworld syndicate sections"
        >
          <button
            type="button"
            role="tab"
            aria-selected={innerView === 'routes'}
            data-testid="syndicate-view-routes"
            onClick={() => setInnerView('routes')}
            className={`min-h-[44px] rounded-lg px-3 text-xs font-bold transition-colors whitespace-nowrap truncate ${
              innerView === 'routes'
                ? 'bg-[#E07A3E] text-[#090D12]'
                : 'text-[#CBD5E1] hover:bg-[#141D2A] hover:text-white'
            }`}
          >
            Smuggling Routes ({summary.routes.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={innerView === 'vigo_ladder'}
            data-testid="syndicate-view-vigo"
            onClick={() => setInnerView('vigo_ladder')}
            className={`min-h-[44px] rounded-lg px-3 text-xs font-bold transition-colors whitespace-nowrap truncate ${
              innerView === 'vigo_ladder'
                ? 'bg-[#E0A43E] text-[#090D12]'
                : 'text-[#CBD5E1] hover:bg-[#141D2A] hover:text-white'
            }`}
          >
            Vigo &amp; Shadow Vigo Ladder
          </button>
        </div>

        {/* VIEW 1: DYNAMIC INFLUENCE-BASED SMUGGLING ROUTE CONTROL */}
        {innerView === 'routes' && (
          <div className="space-y-3" data-testid="smuggling-routes-board">
            {summary.tycoonSynergy && (() => {
              const syn = summary.tycoonSynergy;
              const totalTariffBonusPct = syn.routeDividendBonusPct + syn.scarcityDividendBonusPct;
              const convoyOddsPct = Math.round(syn.convoyOddsBonus * 100);
              const arbitrageBonus = syn.controlledLanes * 80 + syn.monopolyLanes * 60;
              return (
                <div
                  data-testid="syndicate-tycoon-synergy"
                  className="rounded-xl border border-[#243449] bg-[#0B121C] px-3.5 py-2.5 space-y-1"
                >
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <span className="text-xs font-semibold text-white">
                      Tycoon Depots &amp; Scarcity Coupling
                    </span>
                    <span className="font-mono-tabular text-[11px] text-[#6EE7B7]">
                      {totalTariffBonusPct > 0
                        ? `+${totalTariffBonusPct}% Tariff Yield`
                        : 'No Depot Bonus Active'}
                      {convoyOddsPct > 0 ? ` · +${convoyOddsPct}% Convoy Odds` : ''}
                      {syn.supplyShieldPct > 0
                        ? ` · -${syn.supplyShieldPct}% Supply Disruption`
                        : ''}
                    </span>
                  </div>
                  <p className="text-[11px] text-[#94A3B8] leading-relaxed">
                    {syn.depotCount > 0 || syn.scarceRegionCount > 0 || arbitrageBonus > 0
                      ? `${syn.depotCount} Corporate Freight Depot${syn.depotCount === 1 ? '' : 's'} · ${syn.scarceRegionCount} Scarce Trade Region${syn.scarceRegionCount === 1 ? '' : 's'} · +${arbitrageBonus.toLocaleString()} cr Tycoon arbitrage (${syn.controlledLanes} controlled lane${syn.controlledLanes === 1 ? '' : 's'})`
                      : 'Expand your corporate logistics network in Company HQ or exploit scarce Trade Winds regions to amplify smuggling tariffs and Ghost Convoy payouts.'}
                  </p>
                </div>
              );
            })()}
            {summary.routes.map((route) => {
              const isExpanded = expandedRouteId === route.def.id;
              const opsLeft = Math.max(0, route.maxOpsPerYear - route.state.opsUsedThisYear);
              const heatHigh = route.state.customsHeat >= 70;

              return (
                <div
                  key={route.def.id}
                  data-testid={`smuggling-route-card-${route.def.id}`}
                  className="rounded-xl border border-[#222D3D] bg-[#0E141E] overflow-hidden"
                >
                  <button
                    type="button"
                    data-testid={`smuggling-route-toggle-${route.def.id}`}
                    onClick={() => setExpandedRouteId(isExpanded ? '' : route.def.id)}
                    className="w-full min-h-[56px] p-3.5 text-left hover:bg-[#131C2A] transition-colors"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 font-mono-tabular text-[11px]">
                          <span className={`font-bold ${TIER_TEXT_COLOR[route.state.controlTier]}`}>
                            {route.controlTierLabel}
                          </span>
                          <span className="text-[#475569]" aria-hidden="true">·</span>
                          <span className="text-[#94A3B8]">{route.def.commodity}</span>
                        </div>
                        <div className="font-display text-sm sm:text-base font-bold text-white leading-snug">
                          {route.def.name}
                        </div>
                        <div className="text-[11px] text-[#8C9BAE]">{route.def.sectorSpan}</div>
                      </div>

                      <div className="flex items-center gap-2.5 shrink-0">
                        <div className="text-right font-mono-tabular">
                          <div className="text-sm font-bold text-[#6EE7B7]">
                            +{route.projectedAnnualDividend.toLocaleString()} cr/yr
                          </div>
                          <div className="text-[10px] text-[#8C9BAE]">
                            {opsLeft}/{route.maxOpsPerYear} ops left
                          </div>
                        </div>
                        {isExpanded ? (
                          <ChevronUp className="h-4 w-4 text-[#8C9BAE] shrink-0" aria-hidden="true" />
                        ) : (
                          <ChevronDown className="h-4 w-4 text-[#8C9BAE] shrink-0" aria-hidden="true" />
                        )}
                      </div>
                    </div>

                    {/* Dynamic Influence Progress Bar & Rival Share */}
                    <div className="mt-3 space-y-1.5">
                      <div className="flex flex-wrap items-center justify-between gap-2 font-mono-tabular text-[11px]">
                        <span className="text-white font-semibold">
                          Your Influence: {route.state.playerInfluence}%
                        </span>
                        <span className="text-[#94A3B8]">
                          Top Rival ({route.topRivalName}): {route.topRivalInfluence}%
                        </span>
                        <span className={heatHigh ? 'text-[#FCA5A5] font-semibold' : 'text-[#8C9BAE]'}>
                          Heat {route.state.customsHeat}%{heatHigh ? ' (Crackdown)' : ''}
                        </span>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-[#1A222E] flex">
                        <div
                          className={`h-full transition-all duration-300 ${TIER_BAR_COLOR[route.state.controlTier]}`}
                          style={{ width: `${Math.max(2, route.state.playerInfluence)}%` }}
                        />
                        <div
                          className="h-full bg-[#D65A5A]/75 transition-all duration-300"
                          style={{
                            width: `${Math.min(
                              Math.max(0, 100 - route.state.playerInfluence),
                              route.topRivalInfluence
                            )}%`,
                          }}
                        />
                      </div>
                    </div>
                  </button>

                  {isExpanded && (
                    <div className="border-t border-white/[0.06] bg-[#0B1018] p-3.5 space-y-3">
                      <p className="text-xs text-[#CBD5E1] leading-relaxed">{route.def.loreNote}</p>

                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                        {route.actions.map((act) => {
                          const disabled = dutyDisabled || Boolean(act.disabledReason);
                          const ActionIcon =
                            act.id === 'bribe_customs'
                              ? Coins
                              : act.id === 'deploy_enforcers'
                                ? Swords
                                : act.id === 'run_ghost_convoy'
                                  ? Flame
                                  : ShieldAlert;

                          return (
                            <button
                              key={act.id}
                              type="button"
                              disabled={disabled}
                              data-testid={`route-action-${route.def.id}-${act.id}`}
                              onClick={() => handleRouteAction(route.def.id, act.id)}
                              className="min-h-[56px] flex flex-col justify-between gap-1 rounded-lg border border-[#283549] bg-[#121A26] p-3 text-left hover:border-[#E07A3E] hover:bg-[#172233] disabled:cursor-not-allowed disabled:opacity-45 transition-colors"
                            >
                              <div className="flex items-center justify-between gap-2 w-full">
                                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-white whitespace-nowrap truncate">
                                  <ActionIcon className="h-3.5 w-3.5 text-[#E07A3E] shrink-0" aria-hidden="true" />
                                  <span>{act.label}</span>
                                </span>
                                <span className="font-mono-tabular text-[11px] font-bold text-[#E0A43E] shrink-0">
                                  {act.costCredits > 0 ? `${act.costCredits.toLocaleString()} cr` : 'No Fee'}
                                </span>
                              </div>
                              <div className="text-[11px] text-[#94A3B8] leading-snug">
                                {act.summary}
                              </div>
                              <div className="font-mono-tabular text-[10px] text-[#CBD5E1]">
                                {act.disabledReason ? (
                                  <span className="text-[#FCA5A5]">{act.disabledReason}</span>
                                ) : (
                                  <span>
                                    Influence {act.influenceDeltaPreview} · Heat{' '}
                                    {act.heatDeltaPreview >= 0
                                      ? `+${act.heatDeltaPreview}`
                                      : act.heatDeltaPreview}
                                  </span>
                                )}
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {/* VIEW 2: VIGO & SHADOW VIGO CAREER LADDER */}
        {innerView === 'vigo_ladder' && (
          <div className="space-y-3" data-testid="vigo-career-ladder">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs text-[#94A3B8]">
                {summary.activeSyndicateName} Shadow Syndicate Ladder (Tiers I–XX)
              </div>
              <div className="inline-flex items-center gap-1 rounded-lg border border-[#222D3D] bg-[#0B1018] p-1">
                <button
                  type="button"
                  onClick={() => setLadderFilter('vigo_apex')}
                  className={`min-h-[36px] rounded px-2.5 text-[11px] font-semibold whitespace-nowrap ${
                    ladderFilter === 'vigo_apex'
                      ? 'bg-[#E0A43E] text-[#090D12]'
                      : 'text-[#CBD5E1] hover:text-white'
                  }`}
                >
                  Vigo &amp; Apex Key Ranks
                </button>
                <button
                  type="button"
                  onClick={() => setLadderFilter('all')}
                  className={`min-h-[36px] rounded px-2.5 text-[11px] font-semibold whitespace-nowrap ${
                    ladderFilter === 'all'
                      ? 'bg-[#E0A43E] text-[#090D12]'
                      : 'text-[#CBD5E1] hover:text-white'
                  }`}
                >
                  All 20 Tiers
                </button>
              </div>
            </div>

            <div className="space-y-2">
              {filteredLadder.map((step) => {
                const salary = getEffectiveJobSalaryWithTempEvent(state, step.job.salary);
                const isCurrent = step.status === 'current';
                const isPromoteReady = step.status === 'next_eligible';
                const isApplyReady = step.status === 'available_entry';

                const statusText = isCurrent
                  ? 'Active Seat'
                  : isPromoteReady
                    ? 'Ready to Promote'
                    : step.status === 'completed'
                      ? 'Surpassed'
                      : isApplyReady
                        ? 'Open Entry'
                        : step.status === 'next_locked'
                          ? 'Next Rank (Locked)'
                          : 'Upcoming';

                const roleTag = step.isShadowVigoRole
                  ? 'Shadow Vigo Rank'
                  : step.isVigoRole
                    ? 'Vigo Council Rank'
                    : step.tier >= 16
                      ? 'Tier XVI–XX Apex'
                      : 'Syndicate Track';

                return (
                  <div
                    key={step.job.id}
                    data-testid={`vigo-ladder-tier-${step.tier}`}
                    className={`rounded-xl border p-3.5 space-y-1.5 ${
                      isCurrent
                        ? 'border-[#E0A43E] bg-[#E0A43E]/10'
                        : isPromoteReady
                          ? 'border-[#4EBA87]/70 bg-[#4EBA87]/10'
                          : 'border-[#1E2A3A] bg-[#0D131D]'
                    }`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 font-mono-tabular text-[11px]">
                          <span className="font-bold text-[#E0A43E]">Tier {step.tier}/20</span>
                          <span className="text-[#475569]" aria-hidden="true">·</span>
                          <span
                            className={
                              step.isShadowVigoRole
                                ? 'font-bold text-[#E07A3E]'
                                : step.isVigoRole
                                  ? 'font-bold text-[#7DD3FC]'
                                  : 'text-[#94A3B8]'
                            }
                          >
                            {roleTag}
                          </span>
                          <span className="text-[#475569]" aria-hidden="true">·</span>
                          <span className="text-[#CBD5E1]">{statusText}</span>
                        </div>
                        <h5 className="font-display text-sm sm:text-base font-bold text-white">
                          {step.job.title}
                        </h5>
                      </div>

                      <div className="text-right font-mono-tabular shrink-0">
                        <div className="text-sm font-bold text-[#6EE7B7]">
                          {salary.toLocaleString()} cr/yr
                        </div>
                        <div className="text-[10px] text-[#8C9BAE]">{step.job.rankLabel}</div>
                      </div>
                    </div>

                    <p className="text-xs text-[#94A3B8] leading-relaxed">{step.job.description}</p>

                    {(isPromoteReady || isApplyReady || step.unmetReasons.length > 0) && (
                      <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-white/[0.06]">
                        <span className="font-mono-tabular text-[11px] text-[#9FB0C3]">
                          {step.unmetReasons.length > 0
                            ? `Needs: ${step.unmetReasons.slice(0, 2).join(' · ')}`
                            : `Rep ${step.job.requirements?.minFactionRep ?? 0}+ · Age ${step.job.requirements?.minAge ?? 16}+`}
                        </span>

                        {isPromoteReady && (
                          <button
                            type="button"
                            disabled={dutyDisabled}
                            data-testid={`vigo-promote-${step.job.id}`}
                            onClick={() => onPromote(step.job.id)}
                            className="min-h-[44px] inline-flex items-center gap-1.5 rounded-lg bg-[#E0A43E] px-3.5 text-xs font-bold text-[#090D12] hover:bg-[#EBBA61] disabled:opacity-45 whitespace-nowrap"
                          >
                            <span>Promote</span>
                            <ChevronRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          </button>
                        )}

                        {isApplyReady && !isPromoteReady && (
                          <button
                            type="button"
                            disabled={dutyDisabled}
                            data-testid={`vigo-apply-${step.job.id}`}
                            onClick={() => onApplyJob(step.job.id)}
                            className="min-h-[44px] inline-flex items-center gap-1.5 rounded-lg border border-[#E07A3E]/60 bg-[#E07A3E]/15 px-3.5 text-xs font-bold text-[#FDBA74] hover:bg-[#E07A3E] hover:text-[#090D12] disabled:opacity-45 whitespace-nowrap"
                          >
                            <span>Enlist in Syndicate</span>
                            <ChevronRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </CollapsibleSection>
  );
};
