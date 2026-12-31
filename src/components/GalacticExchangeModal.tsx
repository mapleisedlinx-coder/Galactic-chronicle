import React, { useMemo, useState } from 'react';
import { ArrowDownRight, ArrowUpRight, Compass, Lock, Minus, Package, X } from 'lucide-react';
import { AGE_GATES } from '../engine/ageAndRoleGates';
import { lifeDecisionBusy } from '../engine/lifeAvailability';
import type { CharacterState, GameCatalog } from '../engine/types';
import {
  buyGalacticCommodity,
  ensureGalacticMarketPortfolio,
  getCargoHoldCapacity,
  getCurrentPlanet,
  getGalacticMarketQuotes,
  resolvePlanetMarketBiome,
  sellGalacticCommodity,
} from '../engine/engine';
import { playDatapadTone } from '../engine/sound';
import { computeTopArbitrageRoutes } from '../engine/tacticalFeedback';
import { computeExchangePercentQuantity } from '../engine/livingGalaxyOverhaul';
import { CINEMATIC_SCENES } from '../engine/visualAtmosphere';
import { CommodityGlyphSvg } from './CommodityAndCompanionSvg';
import { SceneBackdropBanner } from './SceneBackdropBanner';

interface GalacticExchangeViewProps {
  state: CharacterState;
  catalog: GameCatalog;
  inline?: boolean;
  onCommitState: (nextState: CharacterState, toastMsg?: string) => void;
  onTravelPlanet?: (planetId: string) => void;
  onOpenGalaxyMap?: () => void;
  onClose?: () => void;
  breadcrumbBar?: React.ReactNode;
}

export const GalacticExchangeView: React.FC<GalacticExchangeViewProps> = ({
  state,
  catalog,
  inline = false,
  onCommitState,
  onTravelPlanet,
  onOpenGalaxyMap,
  onClose,
  breadcrumbBar,
}) => {
  const [feedback, setFeedback] = useState<string | null>(null);
  const [filterMode, setFilterMode] = useState<'all' | 'legal' | 'illegal' | 'owned'>('all');
  const [sortMode, setSortMode] = useState<'default' | 'margin' | 'surplus'>('default');
  const exchangeAgeLocked = state.age < AGE_GATES.GALACTIC_EXCHANGE;
  const contrabandAgeLocked = state.age < AGE_GATES.TRADE_CARGO;

  const planet = useMemo(() => getCurrentPlanet(state, catalog), [state, catalog]);
  const biome = useMemo(
    () => resolvePlanetMarketBiome(state.currentPlanetId, planet?.name ?? state.homeworld),
    [state.currentPlanetId, planet?.name, state.homeworld]
  );
  const portfolio = useMemo(() => ensureGalacticMarketPortfolio(state), [state]);
  const hold = useMemo(() => getCargoHoldCapacity(state), [state]);
  const quotes = useMemo(() => getGalacticMarketQuotes(state, catalog), [state, catalog]);
  const allRoutes = useMemo(
    () => computeTopArbitrageRoutes(state, catalog, 16),
    [state, catalog]
  );
  const topRoutes = useMemo(() => allRoutes.filter(r=>r.projectedNet>0).slice(0, 3), [allRoutes]);
  const bestRouteByCommodity = useMemo(() => {
    const map = new Map<string, (typeof allRoutes)[number]>();
    for (const r of allRoutes) {
      if (!map.has(r.commodityId)) {
        map.set(r.commodityId, r);
      }
    }
    return map;
  }, [allRoutes]);

  const displayedQuotes = useMemo(() => {
    const filtered = quotes.filter((q) => {
      if (filterMode === 'legal') return !q.def.illegal;
      if (filterMode === 'illegal') return Boolean(q.def.illegal);
      if (filterMode === 'owned') return q.ownedUnits > 0;
      return true;
    });
    if (sortMode === 'margin') {
      return [...filtered].sort((a, b) => {
        const aMargin = bestRouteByCommodity.get(a.def.id)?.projectedNet ?? -9999;
        const bMargin = bestRouteByCommodity.get(b.def.id)?.projectedNet ?? -9999;
        return bMargin - aMargin;
      });
    }
    if (sortMode === 'surplus') {
      return [...filtered].sort((a, b) => a.deltaPct - b.deltaPct);
    }
    return filtered;
  }, [quotes, filterMode, sortMode, bestRouteByCommodity]);

  const handleBuy = (commodityId: string, qty: number) => {
    const res = buyGalacticCommodity(state, catalog, commodityId, qty);
    setFeedback(res.message);
    if (res.success) {
      playDatapadTone('credits');
      onCommitState(res.state, res.message);
    } else {
      playDatapadTone('alert');
    }
  };

  const handleSell = (commodityId: string, qty: number) => {
    const res = sellGalacticCommodity(state, catalog, commodityId, qty);
    setFeedback(res.message);
    if (res.success) {
      playDatapadTone('credits');
      onCommitState(res.state, res.message);
    } else {
      playDatapadTone('alert');
    }
  };

  return (
    <div
      data-testid={inline ? 'galactic-exchange-inline' : undefined}
      className={
        inline
          ? 'w-full flex flex-col rounded-2xl border border-[#243449] bg-[#0B111A] text-white overflow-hidden'
          : 'w-full max-w-4xl max-h-[92dvh] flex flex-col rounded-t-3xl sm:rounded-2xl border border-[#243449] bg-[#0B111A] text-white overflow-hidden'
      }
    >
      {!inline && (
        <div className="sm:hidden pt-2.5 pb-1 flex justify-center bg-[#0F1622]">
          <div className="w-10 h-1.5 rounded-full bg-[#334155]" aria-hidden="true" />
        </div>
      )}
      {breadcrumbBar}

      <header className="shrink-0 border-b border-[#1C2736] bg-[#0F1622] px-4 py-3.5 sm:px-5 flex items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="font-mono-tabular text-[11px] text-[#94A3B8] truncate">
            {planet?.name ?? state.homeworld} · {biome.toUpperCase()} Port · {state.credits.toLocaleString()} cr
          </div>
          <h2 className="text-base sm:text-lg font-bold text-white truncate">
            Galactic Commodities Exchange
          </h2>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {onOpenGalaxyMap && (
            <button
              type="button"
              onClick={() => {
                onClose?.();
                onOpenGalaxyMap();
              }}
              className="min-h-[44px] px-3 rounded-lg border border-[#2B4360] bg-[#101C2C] text-xs font-semibold text-[#7DD3FC] hover:text-white inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <Compass className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Jump Planet</span>
            </button>
          )}
          {!inline && onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Exchange"
              className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-lg border border-[#243449] bg-[#101824] text-[#94A3B8] hover:text-white"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          )}
        </div>
      </header>

      {/* Cargo Hold & Profit Summary */}
      <div className="shrink-0 border-b border-[#1A2433] bg-[#0D131D] px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs font-mono-tabular">
        <div className="flex items-center gap-2 text-[#CBD5E1]">
          <Package className="w-4 h-4 text-[#E0A43E] shrink-0" aria-hidden="true" />
          <span>
            Cargo Hold <strong className="text-white">{hold.used}/{hold.capacity}</strong> crates
            {!hold.hasStarship ? ' (Buy a ship or Hidden Hold for 22+ crates)' : ''}
          </span>
        </div>
        <div className="text-[#94A3B8]">
          Lifetime Profit{' '}
          <strong className={portfolio.totalProfitEarned >= 0 ? 'text-[#6EE7B7]' : 'text-[#FCA5A5]'}>
            {portfolio.totalProfitEarned >= 0
              ? `+${portfolio.totalProfitEarned.toLocaleString()}`
              : portfolio.totalProfitEarned.toLocaleString()}{' '}
            cr
          </strong>{' '}
          · {portfolio.tradesCompleted} trades
        </div>
      </div>

      <div className={inline ? 'p-4 sm:p-5 space-y-3' : 'flex-1 overflow-y-auto p-4 sm:p-5 space-y-3'}>
          {exchangeAgeLocked && (
            <div
              data-testid="exchange-age-lock-banner"
              className="rounded-xl border border-[#38BDF8]/40 bg-[#0F2030] px-3.5 py-2.5 text-xs text-[#93D5FF] flex items-center gap-2"
            >
              <Lock className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>
                Galactic Exchange brokerage accounts require Age {AGE_GATES.GALACTIC_EXCHANGE}+
                (contraband requires Age {AGE_GATES.TRADE_CARGO}+). Currently Age {state.age}.
              </span>
            </div>
          )}
          {lifeDecisionBusy(state) && state.alive && !state.prison && (
            <p data-testid="exchange-decision-lock" className="rounded-xl border border-[#3B2E1E] bg-[#18130C] px-3.5 py-2.5 text-xs text-[#F4D18C]">Complete the current decision or voyage before trading cargo. Market quotes remain available to review.</p>
          )}
          {feedback && (
            <div className="rounded-xl border border-[#2B4360] bg-[#101B2A] px-3.5 py-2.5 text-xs text-[#E6EDF5]">
              {feedback}
            </div>
          )}

          <SceneBackdropBanner
            src={CINEMATIC_SCENES.cantinaBazaar}
            alt={`${planet?.name ?? state.homeworld} starport trade bazaar and commodities floor`}
            accentHex="#E0A43E"
            heightClass="h-24 sm:h-28"
            lightboxTitle={`${planet?.name ?? state.homeworld} Trade Bazaar`}
            lightboxSubtitle={`${biome.toUpperCase()} Trade Port · Live Hyperlane Floor`}
          >
            <div className="flex flex-wrap items-end justify-between gap-2">
              <div>
                <div className="font-mono-tabular text-[10px] uppercase tracking-[0.14em] text-[#F4D18C]">
                  {biome.toUpperCase()} Trade Port · Live Hyperlane Floor
                </div>
                <div className="text-xs sm:text-sm font-semibold text-white">
                  Buy at local surplus ports and ship to Core or wartime siege worlds for peak margin.
                </div>
              </div>
            </div>
          </SceneBackdropBanner>

          {topRoutes.length > 0 && (
            <div
              data-testid="exchange-arbitrage-routes"
              className="rounded-xl border border-[#22384F] bg-[#0D1623] p-3 space-y-2"
            >
              <div className="font-mono-tabular text-[10px] uppercase tracking-wider text-[#7DD3FC]">
                Best projected trade trips from {planet?.name ?? state.homeworld}
              </div>
              <div className="divide-y divide-[#1A293B]">
                {topRoutes.map((route) => (
                  <div
                    key={`${route.commodityId}_${route.sellPlanetId}`}
                    className="py-2 first:pt-0.5 last:pb-0 flex flex-wrap items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-white truncate">
                        {route.commodityName}
                        {route.ownedUnits > 0 ? (
                          <span className="font-mono-tabular text-[11px] text-[#E0A43E] ml-1.5">
                            ({route.ownedUnits} in hold)
                          </span>
                        ) : null}
                      </div>
                      <div className="font-mono-tabular text-[11px] text-[#94A3B8]">
                        Buy {route.buyPrice.toLocaleString()} cr → Sell on{' '}
                        <strong className="text-[#E6EDF5]">{route.sellPlanetName}</strong> ({route.sellPrice.toLocaleString()} cr) ·{' '}
                        <span className="text-[#6EE7B7] font-semibold">
                          +{route.profitPerUnit.toLocaleString()} cr/crate gross
                        </span>
                      </div>
                      <p className="text-[11px] text-[#B8C7D5]" data-testid={`route-net-${route.commodityId}`}>
                        {route.projectedUnits} crates · +{route.projectedNet.toLocaleString()} cr vs local sale after {route.fare.toLocaleString()} cr one-way fare · {route.apCost} AP. Prices may change after an encounter.
                      </p>
                    </div>
                    {onTravelPlanet && (
                      <button
                        type="button"
                        disabled={
                          exchangeAgeLocked ||
                          !route.canAffordJump ||
                          !state.alive ||
                          Boolean(state.prison)
                        }
                        onClick={() => onTravelPlanet(route.sellPlanetId)}
                        className="min-h-[44px] px-3 rounded-lg border border-[#2B4360] bg-[#101C2C] text-[11px] font-semibold text-[#7DD3FC] hover:border-[#4EA8DE] disabled:opacity-40 whitespace-normal break-words max-w-full"
                      >
                        {route.canAffordJump
                          ? `Jump (${route.fare} cr · ${route.apCost} AP)`
                          : route.lockReason ?? 'Travel unavailable'}
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Filter & Arbitrage Sort Toolbar */}
          <div
            data-testid="exchange-filter-bar"
            className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#1E2C3E] bg-[#0D141F] p-2"
          >
            <div className="flex flex-wrap items-center gap-1" role="tablist" aria-label="Filter commodities">
              {(
                [
                  { id: 'all', label: 'All Goods' },
                  { id: 'legal', label: 'Legal Only' },
                  { id: 'illegal', label: 'Contraband' },
                  { id: 'owned', label: `In Hold (${hold.used})` },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={filterMode === tab.id}
                  data-testid={`exchange-filter-${tab.id}`}
                  onClick={() => setFilterMode(tab.id)}
                  className={`min-h-[38px] px-2.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                    filterMode === tab.id
                      ? 'bg-[#25374D] text-white'
                      : 'text-[#94A3B8] hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1">
              {(
                [
                  { id: 'default', label: 'Default' },
                  { id: 'margin', label: 'Best Margin' },
                  { id: 'surplus', label: 'Lowest Price' },
                ] as const
              ).map((s) => (
                <button
                  key={s.id}
                  type="button"
                  data-testid={`exchange-sort-${s.id}`}
                  onClick={() => setSortMode(s.id)}
                  className={`min-h-[38px] px-2.5 rounded-lg border text-xs font-mono-tabular font-semibold transition-colors whitespace-nowrap ${
                    sortMode === s.id
                      ? 'border-[#E0A43E] bg-[#241B0E] text-[#F4D18C]'
                      : 'border-[#1E2C3E] bg-[#0B111A] text-[#94A3B8] hover:text-white'
                  }`}
                >
                  {s.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {displayedQuotes.map((q) => {
              const bestRoute = bestRouteByCommodity.get(q.def.id);
              const freeSpace = hold.capacity - hold.used;
              const itemAgeLocked = exchangeAgeLocked || (Boolean(q.def.illegal) && contrabandAgeLocked);
              const canBuy1 =
                !itemAgeLocked && freeSpace >= 1 && state.credits >= q.unitPrice && !lifeDecisionBusy(state);
              const canBuy5 =
                !itemAgeLocked && freeSpace >= 5 && state.credits >= q.unitPrice * 5 && !lifeDecisionBusy(state);
              const canSell = !itemAgeLocked && q.ownedUnits >= 1 && !lifeDecisionBusy(state);
              const trendColor =
                q.trend === 'surge'
                  ? 'text-[#6EE7B7]'
                  : q.trend === 'surplus'
                    ? 'text-[#7DD3FC]'
                    : 'text-[#CBD5E1]';
              const trendText =
                q.trend === 'surge'
                  ? `Surge +${q.deltaPct}%`
                  : q.trend === 'surplus'
                    ? `Surplus ${q.deltaPct}%`
                    : `Steady ${q.deltaPct >= 0 ? `+${q.deltaPct}` : q.deltaPct}%`;

              return (
                <article
                  key={q.def.id}
                  className="rounded-xl border border-[#1E2C3E] bg-[#0F1622] p-4 flex flex-col justify-between gap-3"
                >
                  <div className="space-y-1.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <CommodityGlyphSvg commodityId={q.def.id} name={q.def.name} size={40} />
                        <div className="min-w-0">
                          <div className="text-[11px] text-[#94A3B8]">
                            {q.def.category}
                            {q.def.illegal ? ' · Contraband (+Heat)' : ''}
                          </div>
                          <h3 className="text-sm font-bold text-white truncate">{q.def.name}</h3>
                        </div>
                      </div>
                      <div className="text-right shrink-0 font-mono-tabular">
                        <div className="text-sm font-bold text-[#E0A43E]">
                          {q.unitPrice.toLocaleString()} cr
                        </div>
                        <div className={`text-[11px] font-semibold inline-flex items-center gap-0.5 ${trendColor}`}>
                          {q.trend === 'surge' ? (
                            <ArrowUpRight className="w-3 h-3" aria-hidden="true" />
                          ) : q.trend === 'surplus' ? (
                            <ArrowDownRight className="w-3 h-3" aria-hidden="true" />
                          ) : (
                            <Minus className="w-3 h-3" aria-hidden="true" />
                          )}
                          <span>{trendText}</span>
                        </div>
                      </div>
                    </div>

                    <p className="text-xs text-[#94A3B8] leading-snug">{q.reason}</p>

                    {bestRoute && bestRoute.profitPerUnit > 0 && (
                      <div className="font-mono-tabular text-[11px] text-[#7DD3FC] pt-0.5">
                        Best Route: Sell on <strong className="text-white">{bestRoute.sellPlanetName}</strong> ({bestRoute.sellPrice.toLocaleString()} cr ·{' '}
                        <span className="text-[#6EE7B7] font-semibold">
                          +{bestRoute.profitPerUnit.toLocaleString()} cr/crate gross
                        </span>
                        ) · {bestRoute.breakEvenUnits} crates to cover {bestRoute.fare.toLocaleString()} cr fare
                      </div>
                    )}

                    {q.ownedUnits > 0 && (
                      <div className="font-mono-tabular text-xs text-[#E2E8F0] pt-0.5">
                        In Hold: <strong>{q.ownedUnits}</strong> · Avg {q.avgCostBasis.toLocaleString()} cr ·{' '}
                        <span className={q.unrealizedProfitPerUnit >= 0 ? 'text-[#6EE7B7]' : 'text-[#FCA5A5]'}>
                          {q.unrealizedProfitPerUnit >= 0
                            ? `+${q.unrealizedProfitPerUnit.toLocaleString()}`
                            : q.unrealizedProfitPerUnit.toLocaleString()}{' '}
                          cr/crate
                        </span>
                      </div>
                    )}
                  </div>

                  <div className="space-y-1.5 pt-1">
                    <div className="grid grid-cols-4 gap-1.5">
                      <button
                        type="button"
                        disabled={!canBuy1}
                        onClick={() => handleBuy(q.def.id, 1)}
                        className="min-h-[44px] rounded-lg border border-[#2C425E] bg-[#132033] text-xs font-semibold text-white hover:border-[#E0A43E] disabled:opacity-35"
                      >
                        Buy 1
                      </button>
                      <button
                        type="button"
                        disabled={!canBuy5}
                        onClick={() => handleBuy(q.def.id, 5)}
                        className="min-h-[44px] rounded-lg border border-[#2C425E] bg-[#132033] text-xs font-semibold text-white hover:border-[#E0A43E] disabled:opacity-35"
                      >
                        Buy 5
                      </button>
                      <button
                        type="button"
                        disabled={!canSell}
                        onClick={() => handleSell(q.def.id, 1)}
                        className="min-h-[44px] rounded-lg border border-[#2A5344] bg-[#10241D] text-xs font-semibold text-[#6EE7B7] hover:border-[#6EE7B7] disabled:opacity-35"
                      >
                        Sell 1
                      </button>
                      <button
                        type="button"
                        disabled={!canSell}
                        onClick={() => handleSell(q.def.id, q.ownedUnits)}
                        className="min-h-[44px] rounded-lg bg-[#E0A43E] text-[#090D12] text-xs font-bold disabled:opacity-35"
                      >
                        Sell All
                      </button>
                    </div>
                    <div className="grid grid-cols-3 gap-1.5">
                      {([25, 50, 100] as const).map((pct) => {
                        const qtyPct = computeExchangePercentQuantity(
                          state.credits,
                          q.unitPrice,
                          freeSpace,
                          pct
                        );
                        return (
                          <button
                            key={pct}
                            type="button"
                            data-testid={`exchange-buy-pct-${q.def.id}-${pct}`}
                            disabled={itemAgeLocked || qtyPct < 1 || lifeDecisionBusy(state)}
                            onClick={() => handleBuy(q.def.id, qtyPct)}
                            className="min-h-[38px] rounded-lg border border-[#21344A] bg-[#0B1524] font-mono-tabular text-[11px] font-semibold text-[#7DD3FC] hover:border-[#38BDF8] disabled:opacity-35"
                          >
                            {itemAgeLocked
                              ? `Age ${q.def.illegal ? AGE_GATES.TRADE_CARGO : AGE_GATES.GALACTIC_EXCHANGE}+`
                              : `Buy ${pct}% (${qtyPct})`}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      </div>
  );
};

interface GalacticExchangeModalProps {
  open: boolean;
  state: CharacterState;
  catalog: GameCatalog;
  onCommitState: (nextState: CharacterState, toastMsg?: string) => void;
  onTravelPlanet?: (planetId: string) => void;
  onOpenGalaxyMap?: () => void;
  onClose: () => void;
  breadcrumbBar?: React.ReactNode;
}

export const GalacticExchangeModal: React.FC<GalacticExchangeModalProps> = ({
  open,
  state,
  catalog,
  onCommitState,
  onTravelPlanet,
  onOpenGalaxyMap,
  onClose,
  breadcrumbBar,
}) => {
  if (!open) return null;
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Galactic Commodities Exchange"
      data-testid="galactic-exchange-modal"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#04070C]/85 sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <GalacticExchangeView
        state={state}
        catalog={catalog}
        onCommitState={onCommitState}
        onTravelPlanet={onTravelPlanet}
        onOpenGalaxyMap={onOpenGalaxyMap}
        onClose={onClose}
        breadcrumbBar={breadcrumbBar}
      />
    </div>
  );
};
