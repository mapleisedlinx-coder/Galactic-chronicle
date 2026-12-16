import React, { useEffect, useMemo, useState } from 'react';
import { Lock, ShoppingBag } from 'lucide-react';
import { CollapsibleSection } from './CollapsibleSection';
import { ShipModuleAndGearSvg } from './StarshipBlueprintSvg';
import type { ExpansionCommitFn } from './ExpansionPanels';
import type { DatapadToneKind } from '../engine/sound';
import type { CharacterState, GameCatalog, LifeAssetType, PlanetData } from '../engine/types';
import {
  VENUE_EMPIRE_CATALOG,
  acquireVenueBusiness,
  checkAssetEligibility,
  computeVenueAnnualNetProfit,
  formatMarketMultiplierPct,
  getBusinessOwnerPortfolioSummary,
  getEffectiveVenuePurchaseCost,
  getPlanetMarketDemandByIdOrName,
  getVenueMarketDemandMultiplier,
  manageVenueBusiness,
  sellAsset,
} from '../engine/engine';

interface LifePossessionsAndVenuesSectionProps {
  state: CharacterState;
  catalog: GameCatalog;
  currentPlanet: PlanetData | undefined;
  open: boolean;
  onToggle: () => void;
  onPurchaseAsset: (assetId: string) => void;
  onRunExpansion: (
    res: { state: CharacterState; success: boolean; message: string },
    winTone?: DatapadToneKind,
    failTone?: DatapadToneKind
  ) => void;
  onCommitExpansionState?: ExpansionCommitFn;
}

export const LifePossessionsAndVenuesSection: React.FC<LifePossessionsAndVenuesSectionProps> = ({
  state,
  catalog,
  currentPlanet,
  open,
  onToggle,
  onPurchaseAsset,
  onRunExpansion,
  onCommitExpansionState,
}) => {
  const [shopCatFilter, setShopCatFilter] = useState<'all' | LifeAssetType>('all');
  const [shopOwnedOnly, setShopOwnedOnly] = useState(false);
  const [visibleShopCount, setVisibleShopCount] = useState(24);

  useEffect(() => {
    setVisibleShopCount(24);
  }, [shopCatFilter, shopOwnedOnly]);

  const filteredShopAssets = useMemo(
    () =>
      catalog.life.assets.filter((asset) => {
        if (shopOwnedOnly && !state.ownedAssetIds.includes(asset.id)) return false;
        return shopCatFilter === 'all' || asset.type === shopCatFilter;
      }),
    [catalog.life.assets, shopOwnedOnly, state.ownedAssetIds, shopCatFilter]
  );
  const displayedShopAssets = useMemo(
    () => filteredShopAssets.slice(0, visibleShopCount),
    [filteredShopAssets, visibleShopCount]
  );

  return (
    <CollapsibleSection
      id="life-shop"
      testId="life-shop-section"
      title="Quarters, Possessions & Resale"
      subtitle="Purchase housing, droids, cybernetics, and vehicles—or liquidate owned holdings at 72% value"
      meta={`${state.ownedAssetIds.length}/${catalog.life.assets.length} Owned`}
      icon={<ShoppingBag className="w-5 h-5 text-[#E0A43E]" aria-hidden="true" />}
      open={open}
      onToggle={onToggle}
    >
      <div className="divide-y divide-[#1E2937]">
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 sm:px-5 py-3 bg-[#0E131B]">
          <div className="flex flex-wrap gap-1.5">
            {(['all', 'housing', 'vehicle', 'starship', 'droid', 'cybernetic', 'collectible'] as const).map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setShopCatFilter(cat)}
                className={`rounded-lg px-2.5 py-1 text-[11px] font-mono-tabular uppercase ${
                  shopCatFilter === cat
                    ? 'bg-[#E0A43E] text-[#0B0F14] font-bold'
                    : 'bg-[#0D131B] border border-[#253142] text-[#94A3B8]'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => setShopOwnedOnly((v) => !v)}
            className={`rounded-lg px-2.5 py-1 text-[11px] font-mono-tabular ${
              shopOwnedOnly
                ? 'bg-[#213247] text-white border border-[#4EA8DE]/60 font-semibold'
                : 'bg-[#0D131B] border border-[#253142] text-[#94A3B8]'
            }`}
          >
            {shopOwnedOnly ? 'Showing Owned Only' : 'Filter: Owned / Resale'}
          </button>
        </div>

        {/* Cantina Business & Criminal Syndicate Venue Empire */}
        {onCommitExpansionState && (() => {
          const businessSummary = getBusinessOwnerPortfolioSummary(state, catalog);
          const currentPlanetDemand = getPlanetMarketDemandByIdOrName(
            state.currentPlanetId,
            state,
            catalog
          );
          return (
            <div
              data-testid="venue-empire-section"
              className="p-4 sm:px-5 bg-[#0C1219] space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="text-xs font-bold uppercase tracking-wider text-[#E0A43E]">
                    Cantina Business &amp; Syndicate Venue Empire ({(state.ownedVenues ?? []).length} Owned)
                  </div>
                  <p className="text-[11px] text-[#94A3B8]">
                    Own and manage spaceport cantinas, Sabacc casinos, orbital drydocks, and spice/bacta refineries. Local planetary demand fluctuates with galactic eras, blockades, and recent events.
                  </p>
                  {businessSummary.isBusinessOwner && (
                    <div
                      data-testid="life-venue-business-owner-bonus"
                      className="font-mono-tabular text-[11px] text-[#4EBA87] mt-1"
                    >
                      Business Owner Active · +{businessSummary.baseProfitBonusPct}% Venue Profit
                      {businessSummary.syndicateFrontBonusPct > 0
                        ? ` · +${businessSummary.syndicateFrontBonusPct}% Syndicate Shadow Front`
                        : ''}{' '}
                      · {businessSummary.deedDiscountPct}% Deed Discount
                    </div>
                  )}
                </div>
                {(state.ownedVenues ?? []).length > 0 && (
                  <span className="font-mono-tabular text-xs font-bold text-[#4EBA87]">
                    +{businessSummary.totalAnnualVenueProfit.toLocaleString()} cr/yr Net Profit
                  </span>
                )}
              </div>

              {currentPlanetDemand && (
                <div
                  data-testid="life-venue-local-market-banner"
                  className="rounded-xl border border-[#223347] bg-[#0B121C] px-3.5 py-2.5 space-y-1"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="font-mono-tabular text-[#CBD5E1]">
                      {currentPlanetDemand.planetName} Local Market:{' '}
                      <strong style={{ color: currentPlanetDemand.colorHex }}>
                        {currentPlanetDemand.tierLabel} (
                        {formatMarketMultiplierPct(currentPlanetDemand.overallMultiplier)})
                      </strong>
                    </div>
                    <div className="font-mono-tabular text-[11px] text-[#8FA0B5]">
                      Top Venue:{' '}
                      <strong className="text-white">
                        {currentPlanetDemand.bestVenueLabel} (×
                        {currentPlanetDemand.venueMultipliers[currentPlanetDemand.bestVenueTypeId].toFixed(2)})
                      </strong>
                    </div>
                  </div>
                  {currentPlanetDemand.drivers.length > 0 && (
                    <div className="font-mono-tabular text-[10px] text-[#8FA0B5]">
                      Drivers: {currentPlanetDemand.drivers.join(' · ')}
                    </div>
                  )}
                </div>
              )}

              {(state.ownedVenues ?? []).length > 0 && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                  {(state.ownedVenues ?? []).map((venue) => {
                    const netProfit = computeVenueAnnualNetProfit(venue, state, catalog);
                    const venueDemandMult = getVenueMarketDemandMultiplier(venue, state, catalog);
                    const eventUsed = venue.lastEventYear === state.currentYear;
                    const secCost = venue.securityTier === 1 ? 1600 : 3200;
                    const policyLabel =
                      venue.operatingPolicy === 'shadow_front'
                        ? 'Shadow Smuggler Front (1.65x · +3 Heat/yr)'
                        : venue.operatingPolicy === 'high_roller'
                          ? 'High-Roller House Odds (1.3x)'
                          : 'Legitimate Hospitality (1.0x · 0 Heat)';
                    return (
                      <div
                        key={venue.id}
                        data-testid={`owned-venue-${venue.id}`}
                        className="rounded-xl border border-[#3B3021] bg-[#131720] p-3.5 space-y-2.5"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="text-sm font-bold text-white">{venue.name}</div>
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
                          <span className="font-mono-tabular text-xs font-bold text-[#4EBA87] shrink-0">
                            +{netProfit.toLocaleString()} cr/yr
                          </span>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5">
                          <button
                            type="button"
                            data-testid={`venue-upgrade-sec-${venue.id}`}
                            disabled={
                              state.age < 18 ||
                              venue.securityTier >= 3 ||
                              state.credits < secCost ||
                              Boolean(state.prison) ||
                              !state.alive
                            }
                            onClick={() => {
                              const res = manageVenueBusiness(state, venue.id, 'upgrade_security', catalog);
                              onRunExpansion(
                                { state: res.state, success: res.state !== state, message: res.summary },
                                'promote'
                              );
                            }}
                            className="min-h-[34px] rounded-lg border border-[#2C3E55] bg-[#152130] px-2 text-[11px] font-semibold text-[#7DD3FC] hover:border-[#38BDF8] disabled:opacity-40"
                          >
                            {venue.securityTier >= 3
                              ? 'Tier 3 Mando Grid'
                              : state.age < 18
                                ? 'Age 18+'
                                : `Sec Tier ${venue.securityTier + 1} (${secCost.toLocaleString()} cr)`}
                          </button>

                          <button
                            type="button"
                            data-testid={`venue-cycle-policy-${venue.id}`}
                            disabled={state.age < 18 || Boolean(state.prison) || !state.alive}
                            onClick={() => {
                              const res = manageVenueBusiness(state, venue.id, 'cycle_policy', catalog);
                              onRunExpansion(
                                { state: res.state, success: true, message: res.summary },
                                'nav'
                              );
                            }}
                            className="min-h-[34px] rounded-lg border border-[#3C3222] bg-[#211B12] px-2 text-[11px] font-semibold text-[#F4D18C] hover:border-[#E0A43E] disabled:opacity-40"
                          >
                            {state.age < 18 ? 'Age 18+' : 'Cycle Policy'}
                          </button>

                          <button
                            type="button"
                            data-testid={`venue-host-event-${venue.id}`}
                            disabled={
                              state.age < 18 ||
                              eventUsed ||
                              state.actionsRemaining <= 0 ||
                              Boolean(state.prison) ||
                              !state.alive
                            }
                            onClick={() => {
                              const res = manageVenueBusiness(state, venue.id, 'host_special_event', catalog);
                              onRunExpansion(
                                { state: res.state, success: res.state !== state, message: res.summary },
                                'credits'
                              );
                            }}
                            className="min-h-[34px] rounded-lg border border-[#284D42] bg-[#122620] px-2 text-[11px] font-semibold text-[#86EFAC] hover:border-[#4EBA87] disabled:opacity-40"
                          >
                            {state.age < 18 ? 'Age 18+' : eventUsed ? 'Gala Hosted' : 'Host Gala (+Cr)'}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                {VENUE_EMPIRE_CATALOG.map((vDef) => {
                  const effectiveCost = getEffectiveVenuePurchaseCost(state, vDef.purchaseCost);
                  const isDiscounted = effectiveCost < vDef.purchaseCost;
                  const cantAfford = state.credits < effectiveCost;
                  const ageLocked = state.age < 18;
                  const localVenueMult = currentPlanetDemand?.venueMultipliers[vDef.id] ?? 1.0;
                  const proprietorMult = businessSummary.isBusinessOwner
                    ? 1 + businessSummary.baseProfitBonusPct / 100
                    : 1.0;
                  const projectedBaseProfit = Math.round(
                    vDef.baseAnnualProfit * proprietorMult * localVenueMult
                  );
                  return (
                    <div
                      key={vDef.id}
                      className="rounded-xl border border-[#223042] bg-[#0E141D] p-3 flex flex-col justify-between gap-2"
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold text-white">{vDef.name}</span>
                          <span className="font-mono-tabular text-xs font-semibold text-[#E0A43E] whitespace-nowrap">
                            {isDiscounted && (
                              <span className="line-through text-[#64748B] mr-1.5 font-normal">
                                {vDef.purchaseCost.toLocaleString()}
                              </span>
                            )}
                            {effectiveCost.toLocaleString()} cr
                          </span>
                        </div>
                        <p className="text-[11px] text-[#94A3B8] mt-1">{vDef.description}</p>
                        <div className="font-mono-tabular text-[11px] text-[#4EBA87] mt-1">
                          Projected Net Yield: +{projectedBaseProfit.toLocaleString()} cr/yr · Market{' '}
                          <span
                            className={
                              localVenueMult >= 1.12
                                ? 'text-[#4EBA87]'
                                : localVenueMult >= 0.95
                                  ? 'text-[#E0A43E]'
                                  : 'text-[#F07171]'
                            }
                          >
                            ×{localVenueMult.toFixed(2)} ({formatMarketMultiplierPct(localVenueMult)})
                          </span>
                          {businessSummary.isBusinessOwner ? ' · +25% Proprietor' : ''}
                        </div>
                      </div>
                      <button
                        type="button"
                        data-testid={`buy-venue-${vDef.id}`}
                        disabled={ageLocked || cantAfford || Boolean(state.prison) || !state.alive}
                        onClick={() => {
                          const res = acquireVenueBusiness(state, vDef.id, catalog);
                          onRunExpansion(
                            { state: res.state, success: res.state !== state, message: res.summary },
                            'promote'
                          );
                        }}
                        className="min-h-[44px] rounded-lg bg-[#E0A43E] text-xs font-bold text-[#0B0F14] hover:bg-[#EBBA61] disabled:bg-[#151D27] disabled:text-[#5B6B7F]"
                      >
                        {ageLocked
                          ? 'Requires Age 18+'
                          : `Acquire on ${currentPlanet?.name ?? 'Current Planet'} (${effectiveCost.toLocaleString()} cr)`}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })()}

        {displayedShopAssets.map((asset) => {
          const owned = state.ownedAssetIds.includes(asset.id);
          const check = checkAssetEligibility(state, asset);
          const minAge = asset.minAge ?? 0;
          const ageLocked = !owned && state.age < minAge;
          const canBuy = !owned && check.eligible;
          const resale = Math.round(asset.price * 0.72);

          return (
            <div
              key={asset.id}
              className="p-4 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div className="flex items-start gap-3 min-w-0 flex-1">
                <ShipModuleAndGearSvg
                  id={asset.id}
                  name={asset.name}
                  category={asset.type}
                  size={40}
                  className="shrink-0 mt-0.5"
                />
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-baseline gap-x-2">
                    <span className="text-sm font-semibold text-white">{asset.name}</span>
                    <span className="font-mono-tabular text-xs text-[#E0A43E]">
                      {asset.price === 0 ? 'Starter' : `${asset.price.toLocaleString()} cr`}
                    </span>
                    <span className="font-mono-tabular text-[11px] uppercase text-[#7B8BA0]">
                      {asset.type}
                    </span>
                    {minAge > 0 && (
                      <span
                        className={`font-mono-tabular text-[11px] ${
                          ageLocked ? 'text-[#D68989]' : 'text-[#64748B]'
                        }`}
                      >
                        Age {minAge}+
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-[#A5B4C6] leading-relaxed">{asset.description}</p>
                  <div className="font-mono-tabular text-[11px] text-[#7B8BA0]">
                    Upkeep {asset.annualUpkeep.toLocaleString()} cr/yr · +{asset.annualMoraleBonus} Morale/yr
                    {asset.annualIncomeBonus ? ` · +${asset.annualIncomeBonus.toLocaleString()} cr freight income/yr` : ''}
                  </div>
                </div>
              </div>

              {owned && asset.price > 0 && onCommitExpansionState ? (
                <button
                  type="button"
                  disabled={Boolean(state.prison) || !state.alive}
                  onClick={() => onRunExpansion(sellAsset(state, asset.id, catalog), 'credits')}
                  className="min-h-[44px] rounded-lg border border-[#5A2D35] bg-[#261619] px-4 text-xs font-bold text-[#F4A6A6] hover:bg-[#3A1E24] disabled:opacity-40 whitespace-nowrap shrink-0"
                >
                  Sell (+{resale.toLocaleString()} cr)
                </button>
              ) : (
                <button
                  type="button"
                  disabled={!canBuy}
                  onClick={() => onPurchaseAsset(asset.id)}
                  className={`min-h-[44px] px-4 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 ${
                    owned
                      ? 'bg-[#1A2823] text-[#4EBA87] cursor-default'
                      : canBuy
                        ? 'bg-[#E0A43E] text-[#0B0F14] hover:bg-[#EBBA61]'
                        : 'bg-[#17202C] text-[#64748B] cursor-not-allowed'
                  }`}
                >
                  {owned ? (
                    'Owned'
                  ) : ageLocked ? (
                    <>
                      <Lock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>Age {minAge}+ Required</span>
                    </>
                  ) : state.credits < asset.price ? (
                    'Need Credits'
                  ) : (
                    'Purchase'
                  )}
                </button>
              )}
            </div>
          );
        })}
        {filteredShopAssets.length > displayedShopAssets.length && (
          <div className="p-4 flex flex-wrap items-center justify-between gap-2 bg-[#0B1018]">
            <span className="font-mono-tabular text-xs text-[#94A3B8]">
              Showing {displayedShopAssets.length} of {filteredShopAssets.length} items
            </span>
            <button
              type="button"
              onClick={() => setVisibleShopCount((c) => c + 24)}
              className="min-h-[38px] rounded-lg border border-[#253142] bg-[#141D29] px-4 text-xs font-semibold text-[#E0A43E] hover:border-[#E0A43E]"
            >
              Load {Math.min(24, filteredShopAssets.length - displayedShopAssets.length)} More Items
            </button>
          </div>
        )}
      </div>
    </CollapsibleSection>
  );
};
