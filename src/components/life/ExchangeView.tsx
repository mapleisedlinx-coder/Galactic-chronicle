import { TrendingUp } from 'lucide-react';
import {
  buyMarketAsset,
  getMarketPrice,
  getWarAndDiplomacyEconomyModifiers,
  sellMarketAsset,
} from '../../engine/engine';
import { CollapsibleSection } from '../CollapsibleSection';
import type { useLifePanel } from './useLifePanel';

type Props = Pick<ReturnType<typeof useLifePanel>,
  | 'state'
  | 'catalog'
  | 'toggleSection'
  | 'isSectionVisible'
  | 'isSectionOpen'
  | 'runExpansion'
  | 'totalSharesOwned'
>;

export function ExchangeView({ panel }: { panel: Props }) {
  const {
    state,
    catalog,
    toggleSection,
    isSectionVisible,
    isSectionOpen,
    runExpansion,
    totalSharesOwned,
  } = panel;

  return (
    <>
      {isSectionVisible('exchange') && (
        <CollapsibleSection
          id="life-exchange"
          testId="life-exchange-section"
          title="Galactic Exchange"
          subtitle="Trade Core shipyards, Beskar bullion, and Coaxium futures for dividends on Age Up"
          meta={`${(catalog.life.galacticMarket ?? []).length} Tickers · ${totalSharesOwned} Shares`}
          metaAccentClass="text-[#4EA8DE]"
          icon={<TrendingUp className="w-5 h-5 text-[#4EA8DE]" aria-hidden="true" />}
          open={isSectionOpen('exchange')}
          onToggle={() => toggleSection('exchange')}
        >
          <div className="px-4 sm:px-5 pt-4 space-y-2">
            <div className="rounded-lg border border-[#1E2B3D] bg-[#0D131B] px-3 py-2 text-xs text-[#CBD5E1] flex flex-wrap items-center justify-between gap-2">
              <span className="font-medium text-[#7DD3FC]">Galactic Market Pulse</span>
              <span className="font-mono-tabular text-[11px] text-[#E0A43E]">
                {getWarAndDiplomacyEconomyModifiers(state).summaryLabel}
              </span>
            </div>
            {state.age < 16 && (
              <div className="rounded-lg border border-[#3B2E1E] bg-[#18130C] px-3 py-2 text-xs text-[#F4D18C]">
                Requires Age 16+ to hold a Galactic Exchange brokerage account.
              </div>
            )}
          </div>
          <div className="p-4 sm:p-5 grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {(catalog.life.galacticMarket ?? []).map((sec) => {
              const price = getMarketPrice(state, sec);
              const diffPct = Math.round(((price - sec.basePrice) / sec.basePrice) * 100);
              const holding = state.portfolio?.[sec.id];
              const shares = holding?.shares ?? 0;
              const exchangeLocked = state.age < 16 || !state.alive || Boolean(state.prison);
              return (
                <div key={sec.id} className="rounded-xl border border-[#223042] bg-[#0D131B] p-3.5 space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-sm font-bold text-white">
                        <span className="font-mono-tabular text-[#E0A43E] mr-1.5">{sec.ticker}</span>
                        {sec.name}
                      </div>
                      <div className="text-[11px] text-[#94A3B8]">
                        {sec.sector} · Div {(sec.dividendYield * 100).toFixed(1)}%/yr
                      </div>
                    </div>
                    <div className="text-right font-mono-tabular">
                      <div className="text-sm font-bold text-white">{price.toLocaleString()} cr</div>
                      <div className={`text-[11px] ${diffPct >= 0 ? 'text-[#4EBA87]' : 'text-[#F07171]'}`}>
                        {diffPct >= 0 ? `+${diffPct}%` : `${diffPct}%`}
                      </div>
                    </div>
                  </div>
                  {shares > 0 && (
                    <div className="font-mono-tabular text-[11px] text-[#7DD3FC]">
                      Owned: {shares} shares (Val {(shares * price).toLocaleString()} cr · Avg {holding?.avgCost.toLocaleString()} cr)
                    </div>
                  )}
                  <div className="grid grid-cols-4 gap-1.5">
                    <button
                      type="button"
                      disabled={exchangeLocked || state.credits < price}
                      onClick={() => runExpansion(buyMarketAsset(state, sec.id, 1, catalog), 'credits')}
                      className="min-h-[36px] rounded-lg bg-[#163129] border border-[#2B5D4A] text-[11px] font-bold text-[#7BE3B5] disabled:opacity-35"
                    >
                      Buy 1
                    </button>
                    <button
                      type="button"
                      disabled={exchangeLocked || state.credits < price * 5}
                      onClick={() => runExpansion(buyMarketAsset(state, sec.id, 5, catalog), 'credits')}
                      className="min-h-[36px] rounded-lg bg-[#163129] border border-[#2B5D4A] text-[11px] font-bold text-[#7BE3B5] disabled:opacity-35"
                    >
                      Buy 5
                    </button>
                    <button
                      type="button"
                      disabled={exchangeLocked || shares < 1}
                      onClick={() => runExpansion(sellMarketAsset(state, sec.id, 1, catalog), 'credits')}
                      className="min-h-[36px] rounded-lg bg-[#2D1A1E] border border-[#5A2D35] text-[11px] font-bold text-[#F4A6A6] disabled:opacity-35"
                    >
                      Sell 1
                    </button>
                    <button
                      type="button"
                      disabled={exchangeLocked || shares < 1}
                      onClick={() => runExpansion(sellMarketAsset(state, sec.id, shares, catalog), 'credits')}
                      className="min-h-[36px] rounded-lg bg-[#2D1A1E] border border-[#5A2D35] text-[11px] font-bold text-[#F4A6A6] disabled:opacity-35"
                    >
                      Sell All
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </CollapsibleSection>
      )}
    </>
  );
}
