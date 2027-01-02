import {useGameState} from '../context/GameStateContext';
import React, { useMemo, useState } from 'react';
import { Search, Shield, Ship, Handshake, Wrench, Anchor, Play } from 'lucide-react';
import type {
  CharacterState,
  DiplomaticPosture,
  FactionDiplomacyActionId,
  FleetPatrolDirectiveId,
  GameCatalog,
} from '../engine/types';
import {
  buildFleetSupplyChainMatrix,
  filterRegionalReadiness,
  filterSupplyChainRoutes,
  type EscortReadinessBand,
  type SupplyChainRiskLevel,
  type TradeCorridorStatus,
} from '../engine/fleetSupplyChain';
import { setFleetPatrolDirective } from '../engine/fleetExpansion';
import { restoreFleetCombatReadiness, toggleFleetMothball } from '../engine/chronicleSystems';
import { executeFactionDiplomacy,getFactionDiplomacyOptions } from '../engine/engine';
import type { ExpansionCommitFn } from './ExpansionPanels';

type MatrixViewId = 'routes' | 'standings' | 'escorts';

interface FleetSupplyChainMatrixProps {
  state: CharacterState;
  catalog: GameCatalog;
  onCommitState?: ExpansionCommitFn;
  onLaunchHyperlaneConvoy?: (hyperlaneId: string) => void;
}

const POSTURE_LABEL: Record<DiplomaticPosture, string> = {
  neutral: 'Neutral',
  trade_pact: 'Trade Pact',
  ceasefire: 'Ceasefire',
  allied: 'Coalition',
  war: 'At War',
};

function riskTextClass(level: SupplyChainRiskLevel): string {
  switch (level) {
    case 'Low':
      return 'text-[#3FA372]';
    case 'Moderate':
      return 'text-[#6BA8D9]';
    case 'Elevated':
      return 'text-[#E0A43E]';
    case 'Contested':
      return 'text-[#F5A3A3]';
  }
}

function corridorTextClass(status: TradeCorridorStatus): string {
  switch (status) {
    case 'Open Corridor':
      return 'text-[#3FA372]';
    case 'Standard Customs':
      return 'text-[#B8C4D4]';
    case 'High Tariff':
      return 'text-[#E0A43E]';
    case 'Blockaded':
      return 'text-[#F5A3A3]';
  }
}

function readinessTextClass(band: EscortReadinessBand): string {
  switch (band) {
    case 'Secured':
      return 'text-[#3FA372]';
    case 'Ready':
      return 'text-[#6BA8D9]';
    case 'Strained':
      return 'text-[#E0A43E]';
    case 'Exposed':
      return 'text-[#F5A3A3]';
    case 'Mothballed':
      return 'text-[#96A3B3]';
  }
}

function readinessBarClass(band: EscortReadinessBand): string {
  switch (band) {
    case 'Secured':
      return 'bg-[#3FA372]';
    case 'Ready':
      return 'bg-[#6BA8D9]';
    case 'Strained':
      return 'bg-[#E0A43E]';
    case 'Exposed':
      return 'bg-[#E06C75]';
    case 'Mothballed':
      return 'bg-[#64748B]';
  }
}

export const FleetSupplyChainMatrix: React.FC<FleetSupplyChainMatrixProps> = React.memo(
  ({ state, catalog, onCommitState, onLaunchHyperlaneConvoy }) => {
    const {latestStateRef}=useGameState();
    const [activeView, setActiveView] = useState<MatrixViewId>('routes');
    const [searchQuery, setSearchQuery] = useState('');
    const [routeFilter, setRouteFilter] = useState<'all' | 'safe' | 'contested'>('all');
    const [regionFilter, setRegionFilter] = useState<'all' | 'ready' | 'attention'>('all');

    const matrix = useMemo(() => buildFleetSupplyChainMatrix(state, catalog), [state, catalog]);
    const { summary } = matrix;

    const visibleRoutes = useMemo(
      () => filterSupplyChainRoutes(matrix.routes, searchQuery, routeFilter),
      [matrix.routes, searchQuery, routeFilter]
    );

    const visibleStandings = useMemo(() => {
      const q = searchQuery.trim().toLowerCase();
      if (!q) return matrix.standings;
      return matrix.standings.filter((s) =>
        `${s.name} ${s.shortName} ${s.standing} ${s.corridorStatus}`.toLowerCase().includes(q)
      );
    }, [matrix.standings, searchQuery]);

    const visibleRegions = useMemo(
      () => filterRegionalReadiness(matrix.regions, searchQuery, regionFilter),
      [matrix.regions, searchQuery, regionFilter]
    );

    const handleDeployPatrol = (directiveId: FleetPatrolDirectiveId, sectorName: string) => {
      if (!onCommitState) return;
      const res = setFleetPatrolDirective(state, directiveId, sectorName);
      onCommitState(res.state, res.message, res.success ? 'promote' : 'alert');
    };

    const handleToggleMothball = () => {
      if (!onCommitState) return;
      const res = toggleFleetMothball(state);
      onCommitState(res.state, res.message, res.success ? 'promote' : 'alert');
    };

    const handleRefitFleet = () => {
      if (!onCommitState) return;
      const res = restoreFleetCombatReadiness(state);
      onCommitState(res.state, res.message, res.success ? 'promote' : 'alert');
    };

    const handleDiplomacyAction = (targetFactionId: string, actionId: FactionDiplomacyActionId,signature?:string) => {
      if (!onCommitState) return;
      const latest=latestStateRef.current;if(!latest||!signature)return;
      const res = executeFactionDiplomacy(latest,targetFactionId,actionId,catalog,undefined,signature);
      onCommitState(res.state, res.message, res.success ? 'promote' : 'alert');
    };

    return (
      <div
        data-testid="fleet-supply-chain-matrix"
        className="divide-y divide-white/[0.08] text-[#ECEFF4]"
      >
        {/* Top Fleet Logistics Strip — spacious 2x2 grid sized for the center console rail */}
        <div className="px-4 py-3.5 bg-[#141921] space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2.5">
            <div className="min-w-0">
              <div className="text-[11px] text-[#96A3B3]">Task Force Readiness</div>
              <div className="mt-0.5 flex flex-wrap items-baseline gap-x-2 gap-y-0.5 font-mono-tabular tabular-nums">
                <span className="text-sm font-semibold text-[#ECEFF4] whitespace-nowrap">
                  {summary.hasFlagship ? `${summary.combatReadiness}%` : 'No Fleet'}
                </span>
                <span className="text-xs text-[#96A3B3]">
                  {summary.hasFlagship
                    ? `${summary.readinessLabel} · ${summary.activeWarships} hulls · ${summary.activeSquadrons} sqd`
                    : 'No flagship commissioned'}
                </span>
              </div>
            </div>

            <div className="min-w-0">
              <div className="text-[11px] text-[#96A3B3]">Active Patrol Assignment</div>
              <div className="mt-0.5 flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                <span className="text-sm font-semibold text-[#ECEFF4]">
                  {summary.patrolDirectiveName}
                </span>
                <span className="text-xs text-[#96A3B3] font-mono-tabular tabular-nums">
                  {summary.patrolSector
                    ? `${summary.patrolSector} · ${summary.effectiveAnnualUpkeep.toLocaleString()} cr/yr`
                    : summary.hasFlagship
                      ? `Unassigned · ${summary.effectiveAnnualUpkeep.toLocaleString()} cr/yr`
                      : 'Commission fleet to patrol'}
                </span>
              </div>
            </div>

            <div className="min-w-0">
              <div className="text-[11px] text-[#96A3B3]">Convoy Ledger</div>
              <div className="mt-0.5 flex flex-wrap items-baseline gap-x-2 gap-y-0.5 font-mono-tabular tabular-nums">
                <span className="text-sm font-semibold text-[#ECEFF4] whitespace-nowrap">
                  {summary.totalConvoyRuns} {summary.totalConvoyRuns === 1 ? 'run' : 'runs'}
                </span>
                <span
                  className={`text-xs ${
                    summary.lifetimeConvoyProfit > 0
                      ? 'text-[#3FA372]'
                      : summary.lifetimeConvoyProfit < 0
                        ? 'text-[#F5A3A3]'
                        : 'text-[#96A3B3]'
                  }`}
                >
                  {summary.lifetimeConvoyProfit >= 0 ? '+' : ''}
                  {summary.lifetimeConvoyProfit.toLocaleString()} cr net
                </span>
              </div>
            </div>

            <div className="min-w-0">
              <div className="text-[11px] text-[#96A3B3]">Trade Terms &amp; Corridors</div>
              <div className="mt-0.5 flex flex-wrap items-baseline gap-x-2 gap-y-0.5 font-mono-tabular tabular-nums">
                <span className="text-sm font-semibold text-[#ECEFF4] whitespace-nowrap">
                  ×{summary.legalCargoMultiplier.toFixed(2)} cargo
                </span>
                <span className="text-xs text-[#96A3B3]">
                  {summary.activeTradePacts} pacts · {summary.securedRouteCount}/{matrix.routes.length} clear · Avg{' '}
                  {summary.averageEscortReadiness}%
                </span>
              </div>
            </div>
          </div>

          {/* Direct Fleet Readiness Controls */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-2.5 border-t border-white/[0.06]">
            <div className="text-xs text-[#96A3B3]">
              {summary.hasFlagship ? (
                <>
                  Flagship <strong className="text-[#ECEFF4]">{summary.flagshipCallsign}</strong> · Ready for
                  corridor escort or regional sweep assignments
                </>
              ) : (
                <span>
                  {summary.fleetLockReason ??
                    'Commission a flagship in Career → Fleet Command to deploy regional escort patrols.'}
                </span>
              )}
            </div>

            {summary.canManageFleet && onCommitState && (
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {!summary.mothballed && summary.combatReadiness < 100 && (
                  <button
                    type="button"
                    data-testid="supply-refit-fleet-btn"
                    onClick={handleRefitFleet}
                    disabled={state.credits < summary.refitToFullCost}
                    className="min-h-[36px] px-3 py-1.5 rounded-md border border-[#3FA372]/40 bg-[#142720] text-[#7BE0AD] text-xs font-medium hover:bg-[#193329] disabled:opacity-45 disabled:cursor-not-allowed inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
                  >
                    <Wrench className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>Refit ({summary.refitToFullCost.toLocaleString()} cr)</span>
                  </button>
                )}
                <button
                  type="button"
                  data-testid="supply-toggle-mothball-btn"
                  onClick={handleToggleMothball}
                  disabled={summary.mothballed && state.credits < summary.mobilizationCost}
                  className="min-h-[36px] px-3 py-1.5 rounded-md border border-white/[0.14] bg-[#1B222D] text-[#ECEFF4] text-xs font-medium hover:bg-[#232C3A] disabled:opacity-45 disabled:cursor-not-allowed inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
                >
                  <Anchor className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>
                    {summary.mothballed
                      ? `Mobilize (${summary.mobilizationCost.toLocaleString()} cr)`
                      : 'Mothball Fleet'}
                  </span>
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Dedicated Segmented View Switcher Row + Filter Row (Zero Clipping) */}
        <div className="px-4 py-3 bg-[#11151B] space-y-2.5">
          <div
            role="tablist"
            aria-label="Supply chain matrix views"
            className="grid grid-cols-3 gap-1 p-1 rounded-lg bg-[#0B0E13] border border-white/[0.08]"
          >
            {(
              [
                { id: 'routes', label: `Routes (${matrix.routes.length})`, icon: Ship },
                { id: 'standings', label: `Standings (${matrix.standings.length})`, icon: Handshake },
                { id: 'escorts', label: `Escorts (${matrix.regions.length})`, icon: Shield },
              ] as const
            ).map((tab) => {
              const Icon = tab.icon;
              const isSelected = activeView === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  data-testid={`supply-tab-${tab.id}`}
                  onClick={() => setActiveView(tab.id)}
                  className={`min-h-[38px] px-2.5 py-1.5 rounded-md text-xs font-medium inline-flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors ${
                    isSelected
                      ? 'bg-[#1D2532] text-[#ECEFF4] border border-white/[0.14]'
                      : 'text-[#96A3B3] hover:text-[#ECEFF4] border border-transparent'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span className="truncate">{tab.label}</span>
                </button>
              );
            })}
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center gap-2">
            <label className="relative flex-1 min-w-0">
              <span className="sr-only">Filter supply chain matrix</span>
              <Search
                className="w-3.5 h-3.5 text-[#7D8B9D] pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2"
                aria-hidden="true"
              />
              <input
                type="search"
                data-testid="supply-chain-search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Filter routes, powers, or regions..."
                className="w-full min-h-[36px] pl-8 pr-3 py-1.5 rounded-md bg-[#0B0E13] border border-white/[0.1] text-xs text-[#ECEFF4] placeholder:text-[#7D8B9D] focus:outline-none focus:border-[#D98A2B]/60"
              />
            </label>

            {activeView === 'routes' && (
              <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-[#0B0E13] border border-white/[0.08] shrink-0 self-start sm:self-auto">
                {(
                  [
                    ['all', 'All'],
                    ['safe', 'Clear'],
                    ['contested', 'Contested'],
                  ] as const
                ).map(([val, label]) => (
                  <button
                    key={val}
                    type="button"
                    data-testid={`supply-route-filter-${val}`}
                    onClick={() => setRouteFilter(val)}
                    className={`min-h-[30px] px-2.5 py-1 rounded text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                      routeFilter === val
                        ? 'bg-[#1D2532] text-[#ECEFF4]'
                        : 'text-[#96A3B3] hover:text-[#ECEFF4]'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            )}

            {activeView === 'escorts' && (
              <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-[#0B0E13] border border-white/[0.08] shrink-0 self-start sm:self-auto">
                {(
                  [
                    ['all', 'All'],
                    ['ready', 'Ready'],
                    ['attention', 'Needs Escort'],
                  ] as const
                ).map(([val, label]) => (
                  <button
                    key={val}
                    type="button"
                    data-testid={`supply-region-filter-${val}`}
                    onClick={() => setRegionFilter(val)}
                    className={`min-h-[30px] px-2.5 py-1 rounded text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                      regionFilter === val
                        ? 'bg-[#1D2532] text-[#ECEFF4]'
                        : 'text-[#96A3B3] hover:text-[#ECEFF4]'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* ============================================================
            VIEW 1: CONVOY ROUTES MATRIX (Zero Horizontal Clipping)
           ============================================================ */}
        {activeView === 'routes' && (
          <div data-testid="supply-view-routes">
            {visibleRoutes.length === 0 ? (
              <div className="px-4 py-6 text-xs text-[#96A3B3] flex items-center justify-between gap-3">
                <span>No convoy corridors match the current filter.</span>
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setRouteFilter('all');
                  }}
                  className="min-h-[36px] px-3 py-1.5 rounded-md border border-white/[0.12] bg-[#171E28] text-[#ECEFF4] text-xs font-medium whitespace-nowrap shrink-0 hover:bg-[#1E2734]"
                >
                  Reset Filters
                </button>
              </div>
            ) : (
              <div className="divide-y divide-white/[0.06]">
                <div className="hidden sm:grid sm:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_auto] gap-3 px-4 py-2 bg-[#0D1117] text-[11px] font-medium text-[#96A3B3]">
                  <span>Hyperlane Corridor &amp; Power</span>
                  <span>Risk, Yield &amp; History</span>
                  <span className="text-right">Operations</span>
                </div>
                {visibleRoutes.map((route) => (
                  <div
                    key={route.id}
                    data-testid={`supply-route-row-${route.id}`}
                    className="px-4 py-3 grid grid-cols-1 sm:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_auto] gap-3 items-start hover:bg-white/[0.025] transition-colors"
                  >
                    <div className="min-w-0 space-y-0.5">
                      <div className="text-xs font-semibold text-[#ECEFF4] truncate">{route.name}</div>
                      <div className="text-[11px] text-[#96A3B3]">
                        {route.originName} → {route.terminusName} · {route.stopCount} stops
                      </div>
                      <div className="text-[11px] text-[#7D8B9D]">
                        {route.dominantFactionName} ({route.dominantStanding},{' '}
                        <span className="font-mono-tabular tabular-nums">
                          {route.dominantRep >= 0 ? `+${route.dominantRep}` : route.dominantRep}
                        </span>
                        ) · {POSTURE_LABEL[route.dominantPosture]}
                      </div>
                    </div>

                    <div className="min-w-0 space-y-0.5 text-[11px]">
                      <div className="flex flex-wrap items-baseline gap-x-2">
                        <span className={`font-semibold ${riskTextClass(route.riskLevel)}`}>
                          {route.riskLevel} Risk
                        </span>
                        <span className="font-mono-tabular tabular-nums text-[#96A3B3]">
                          ({route.riskScore}/100)
                        </span>
                        <span className="font-mono-tabular tabular-nums font-semibold text-[#ECEFF4]">
                          · ×{route.marginMultiplier.toFixed(2)}
                        </span>
                      </div>
                      <div className="text-[#96A3B3]">
                        {route.siegesOnRoute > 0 ? (
                          <span className="text-[#F5A3A3]">
                            {route.siegesOnRoute} active {route.siegesOnRoute === 1 ? 'siege' : 'sieges'}
                          </span>
                        ) : route.patrolCovered ? (
                          <span className="text-[#3FA372]">Fleet patrol active</span>
                        ) : (
                          <span>Rec. escort: {route.recommendedEscort}</span>
                        )}
                      </div>
                      <div className="font-mono-tabular tabular-nums text-[#7D8B9D]">
                        {route.completedRuns} {route.completedRuns === 1 ? 'run' : 'runs'}
                        {route.completedRuns > 0 && (
                          <span
                            className={
                              route.totalNetProfit >= 0 ? ' text-[#3FA372]' : ' text-[#F5A3A3]'
                            }
                          >
                            {' '}
                            · {route.totalNetProfit >= 0 ? '+' : ''}
                            {route.totalNetProfit.toLocaleString()} cr
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap sm:flex-col items-center sm:items-end justify-start sm:justify-start gap-1.5 shrink-0">
                      {onLaunchHyperlaneConvoy && (
                        <button
                          type="button"
                          data-testid={`supply-launch-convoy-${route.id}`}
                          onClick={() => onLaunchHyperlaneConvoy(route.id)}
                          disabled={!route.convoyEligible}
                          title={route.convoyLockReason ?? `Launch cargo convoy along ${route.name}`}
                          className="min-h-[36px] px-3 py-1.5 rounded-md border border-[#D98A2B]/45 bg-[#2A1F12] text-[#F2B866] text-xs font-semibold hover:bg-[#362716] disabled:opacity-45 disabled:cursor-not-allowed inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
                        >
                          <Play className="w-3 h-3 shrink-0" aria-hidden="true" />
                          <span>Launch Convoy</span>
                        </button>
                      )}
                      {onCommitState && summary.canManageFleet && !summary.mothballed && (
                        <button
                          type="button"
                          data-testid={`supply-patrol-route-${route.id}`}
                          onClick={() => handleDeployPatrol('trade_guard', route.name)}
                          disabled={route.patrolCovered}
                          className="min-h-[34px] px-2.5 py-1 rounded-md border border-white/[0.12] bg-[#171E28] text-[#ECEFF4] text-[11px] font-medium hover:bg-[#202A38] disabled:opacity-50 disabled:cursor-default whitespace-nowrap shrink-0 transition-colors"
                        >
                          {route.patrolCovered ? 'Patrolling' : 'Assign Patrol'}
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* ============================================================
            VIEW 2: FACTION TRADE STANDINGS MATRIX
           ============================================================ */}
        {activeView === 'standings' && (
          <div data-testid="supply-view-standings">
            {visibleStandings.length === 0 ? (
              <div className="px-4 py-6 text-xs text-[#96A3B3] flex items-center justify-between gap-3">
                <span>No active era factions match your filter.</span>
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="min-h-[36px] px-3 py-1.5 rounded-md border border-white/[0.12] bg-[#171E28] text-[#ECEFF4] text-xs font-medium whitespace-nowrap shrink-0 hover:bg-[#1E2734]"
                >
                  Clear Search
                </button>
              </div>
            ) : (
              <div className="divide-y divide-white/[0.06]">
                <div className="hidden sm:grid sm:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)_auto] gap-3 px-4 py-2 bg-[#0D1117] text-[11px] font-medium text-[#96A3B3]">
                  <span>Galactic Power &amp; Standing</span>
                  <span>Corridor &amp; Tariff Terms</span>
                  <span className="text-right">Trade Action</span>
                </div>
                {visibleStandings.map((row) => (
                  <div
                    key={row.factionId}
                    data-testid={`supply-standing-row-${row.factionId}`}
                    className="px-4 py-3 grid grid-cols-1 sm:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)_auto] gap-3 items-start hover:bg-white/[0.025] transition-colors"
                  >
                    <div className="min-w-0 space-y-0.5">
                      <div className="text-xs font-semibold text-[#ECEFF4] truncate">
                        {row.name}
                        {row.isAligned && (
                          <span className="ml-2 text-[11px] font-medium text-[#D98A2B]">
                            Aligned
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-[#96A3B3] font-mono-tabular tabular-nums">
                        Rep {row.rep >= 0 ? `+${row.rep}` : row.rep} ({row.standing}) ·{' '}
                        {POSTURE_LABEL[row.posture]}
                      </div>
                    </div>

                    <div className="min-w-0 space-y-0.5 text-[11px]">
                      <div className="flex flex-wrap items-baseline gap-x-2">
                        <span className={`font-semibold ${corridorTextClass(row.corridorStatus)}`}>
                          {row.corridorStatus}
                        </span>
                        <span
                          className={`font-mono-tabular tabular-nums font-semibold ${
                            row.tariffDeltaPct > 0
                              ? 'text-[#3FA372]'
                              : row.tariffDeltaPct < 0
                                ? 'text-[#F5A3A3]'
                                : 'text-[#96A3B3]'
                          }`}
                        >
                          · {row.tariffDeltaPct > 0 ? `+${row.tariffDeltaPct}%` : `${row.tariffDeltaPct}%`} tariff
                        </span>
                      </div>
                      <div className="font-mono-tabular tabular-nums text-[#7D8B9D]">
                        {row.controlledWorlds} worlds · {row.hyperlaneCrossings}{' '}
                        {row.hyperlaneCrossings === 1 ? 'lane' : 'lanes'}
                      </div>
                    </div>

                    <div className="flex items-center sm:justify-end shrink-0">
                      {row.isAligned ? (
                        <span className="text-[11px] text-[#7D8B9D]">Home Charter</span>
                      ) : row.recommendedActionId && row.recommendedActionLabel && onCommitState ? (
                        row.recommendedActionUnlocked ? (
                          <button
                            type="button"
                            data-testid={`supply-diplomacy-${row.factionId}`}
                            onClick={() =>
                              handleDiplomacyAction(row.factionId,row.recommendedActionId!,getFactionDiplomacyOptions(state,row.factionId,catalog).find(q=>q.id===row.recommendedActionId)?.signature)
                            }
                            disabled={!getFactionDiplomacyOptions(state,row.factionId,catalog).find(q=>q.id===row.recommendedActionId&&q.signature&&q.unlocked)}
                            className="min-h-[36px] px-3 py-1.5 rounded-md border border-[#3FA372]/45 bg-[#13261F] text-[#7BE0AD] text-xs font-medium hover:bg-[#193329] disabled:opacity-45 disabled:cursor-not-allowed whitespace-nowrap shrink-0 transition-colors"
                          >
                            {row.recommendedActionLabel} · Public {row.recommendedActionCost.toLocaleString()} cr
                          </button>
                        ) : (
                          <span className="text-[11px] text-[#7D8B9D]">
                            {row.recommendedActionLockReason ?? 'Unavailable'}
                          </span>
                        )
                      ) : (
                        <span className="text-[11px] text-[#3FA372]">Corridor Active</span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* ============================================================
            VIEW 3: REGIONAL ESCORT READINESS MATRIX
           ============================================================ */}
        {activeView === 'escorts' && (
          <div data-testid="supply-view-escorts">
            {visibleRegions.length === 0 ? (
              <div className="px-4 py-6 text-xs text-[#96A3B3] flex items-center justify-between gap-3">
                <span>No galactic regions match the current filter.</span>
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setRegionFilter('all');
                  }}
                  className="min-h-[36px] px-3 py-1.5 rounded-md border border-white/[0.12] bg-[#171E28] text-[#ECEFF4] text-xs font-medium whitespace-nowrap shrink-0 hover:bg-[#1E2734]"
                >
                  Reset Filters
                </button>
              </div>
            ) : (
              <div className="divide-y divide-white/[0.06]">
                <div className="hidden sm:grid sm:grid-cols-[minmax(0,1.25fr)_minmax(0,1.05fr)_auto] gap-3 px-4 py-2 bg-[#0D1117] text-[11px] font-medium text-[#96A3B3]">
                  <span>Galactic Region &amp; Corridors</span>
                  <span>Escort Readiness &amp; Coverage</span>
                  <span className="text-right">Assignment</span>
                </div>
                {visibleRegions.map((row) => {
                  const slug = row.region.toLowerCase().replace(/[^a-z0-9]+/g, '_');
                  return (
                    <div
                      key={row.region}
                      data-testid={`supply-region-row-${slug}`}
                      className="px-4 py-3 grid grid-cols-1 sm:grid-cols-[minmax(0,1.25fr)_minmax(0,1.05fr)_auto] gap-3 items-start hover:bg-white/[0.025] transition-colors"
                    >
                      <div className="min-w-0 space-y-0.5">
                        <div className="text-xs font-semibold text-[#ECEFF4]">{row.region}</div>
                        <div className="text-[11px] text-[#96A3B3]">
                          <span className="font-mono-tabular tabular-nums">{row.worldCount}</span> worlds ·{' '}
                          {row.dominantFactionName}
                          {row.activeSieges > 0 && (
                            <span className="text-[#F5A3A3]">
                              {' '}
                              · {row.activeSieges} {row.activeSieges === 1 ? 'siege' : 'sieges'}
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-[#7D8B9D] truncate">
                          {row.hyperlaneNames.length > 0
                            ? `${row.hyperlaneCount} lanes · ${row.hyperlaneNames.join(', ')}`
                            : 'Frontier / uncharted space'}
                        </div>
                      </div>

                      <div className="min-w-0 space-y-1">
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className={`font-semibold ${readinessTextClass(row.readinessBand)}`}>
                            {row.readinessBand}
                          </span>
                          <span className="font-mono-tabular tabular-nums text-[#ECEFF4]">
                            {row.readinessScore}%
                          </span>
                        </div>
                        <div
                          className="h-1.5 w-full rounded-full bg-white/[0.08] overflow-hidden"
                          aria-hidden="true"
                        >
                          <div
                            className={`h-full rounded-full transition-all duration-200 ${readinessBarClass(row.readinessBand)}`}
                            style={{ width: `${row.readinessScore}%` }}
                          />
                        </div>
                        <div className="text-[11px] text-[#96A3B3]">
                          {row.deploymentLabel} · Rec. escort: {row.recommendedEscort}
                        </div>
                      </div>

                      <div className="flex items-center sm:justify-end shrink-0">
                        {onCommitState ? (
                          <button
                            type="button"
                            data-testid={`supply-deploy-region-${slug}`}
                            onClick={() => handleDeployPatrol(row.recommendedDirective, row.region)}
                            disabled={!row.canDeployPatrol || row.fleetPatrollingHere}
                            title={row.deployLockReason ?? `Deploy escort patrol to ${row.region}`}
                            className="min-h-[36px] px-3 py-1.5 rounded-md border border-white/[0.12] bg-[#171E28] text-[#ECEFF4] text-xs font-medium hover:bg-[#212B3A] disabled:opacity-45 disabled:cursor-not-allowed whitespace-nowrap shrink-0 transition-colors"
                          >
                            {row.fleetPatrollingHere ? 'Patrolling' : 'Deploy Patrol'}
                          </button>
                        ) : (
                          <span className="text-[11px] text-[#7D8B9D]">Read-only</span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>
    );
  }
);
