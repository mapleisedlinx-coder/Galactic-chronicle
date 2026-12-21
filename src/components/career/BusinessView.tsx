import { isOutOfActions } from '../../engine/actionPoints';
import { ArrowUpRight, Store } from 'lucide-react';
import { CollapsibleSection } from '../CollapsibleSection';
import {
  computeVenueAnnualNetProfit,
  formatMarketMultiplierPct,
  getVenueMarketDemandMultiplier,
  manageVenueBusiness,
} from '../../engine/engine';
import type { useCareerPanel } from './useCareerPanel';

type Props = Pick<ReturnType<typeof useCareerPanel>,
  | 'state'
  | 'catalog'
  | 'onOpenVenues'
  | 'onCommitExpansionState'
  | 'businessPortfolio'
>;

export function BusinessView({ panel }: { panel: Props }) {
  const {
    state,
    catalog,
    onOpenVenues,
    onCommitExpansionState,
    businessPortfolio,
  } = panel;

  return (
    <>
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
    </>
  );
}
