import { useGameState } from '../context/GameStateContext';
import React, { useMemo, useState } from 'react';
import {
  Building2,
  Home,
  KeyRound,
  ShieldCheck,
  Sparkles,
  Utensils,
  Wrench,
} from 'lucide-react';
import type { CharacterState } from '../engine/types';
import {
  HOME_FURNISHINGS,
  HOUSEHOLD_ACTIVITIES,
  REAL_ESTATE_LISTINGS,
  quotePropertyAction,executePropertyAction,
  ensureRealEstateState,
  getPropertyAnnualYieldAndBonuses,
  propertyAnnualGrossRent, rentalCondition, rentalRepairQuote, restoreRentalProperty, estateStewardAnnualFee,
  privateHomeRepairQuote,repairPrivateHome,
  hostHouseholdActivity,householdActivityQuote,
  installHomeFurnishing,
  toggleRealEstateSteward,
} from '../engine/realEstateHousehold';
import { checkIndependentHousingAccess } from '../engine/ageAndRoleGates';
import type { DatapadToneKind } from '../engine/sound';
import { CollapsibleSection } from './CollapsibleSection';
import { HousingIllustration, FurnishingIllustration } from './HousingIllustration';

interface RealEstateAndHouseholdSectionProps {
  state: CharacterState;
  onRunExpansion: (
    res: { state: CharacterState; success: boolean; message: string },
    winTone?: DatapadToneKind,
    failTone?: DatapadToneKind
  ) => void;
  onCommitState?: (next: CharacterState, msg: string, tone?: DatapadToneKind) => void;
}

export const RealEstateAndHouseholdSection: React.FC<RealEstateAndHouseholdSectionProps> = ({
  state,
  onRunExpansion,
  onCommitState,
}) => {
  const {latestStateRef}=useGameState();
  const re = useMemo(() => ensureRealEstateState(state), [state]);
  const yieldInfo = useMemo(() => getPropertyAnnualYieldAndBonuses(state), [state]);
  const housingGate = useMemo(() => checkIndependentHousingAccess(state.age), [state.age]);

  const [tab, setTab] = useState<'portfolio' | 'listings' | 'household'>('portfolio');
  const [furnishTargetId, setFurnishTargetId] = useState<string | null>(null);
  type Quote=ReturnType<typeof quotePropertyAction>;
  const [propertyReview,setPropertyReview]=useState<Quote>();
  const [propertyNotice,setPropertyNotice]=useState('');
  const makeQuote=(action:Quote['action'],id:string)=>quotePropertyAction(state,action,id);
  const propertyActions={buy:'Buy deed',lease:'Begin annual lease',sell:'Sell deed or terminate lease',primary:'Register local primary home',rental:'Change rental mode'} as const;
  const propertyReviewCard=(id:string)=>{
    if(!propertyReview||propertyReview.id!==id)return null;
    const now=makeQuote(propertyReview.action,id),stable=JSON.stringify(now)===JSON.stringify(propertyReview);
    const property=re.properties.find(p=>p.id===id),site=property?.planetName??propertyReview.planetId.replaceAll('_',' ');
    return <div data-testid="property-review" className="rounded-lg border border-[#D79A58]/60 p-3 text-xs text-[#CBD5E1] space-y-2 min-w-0">
      <h4 className="font-bold text-white">{propertyActions[propertyReview.action]}</h4><p>Site: {site} · Current station: {state.currentPlanetId.replaceAll('_',' ')}. A deed and a registered household address are separate records; neither your job nor family travels automatically.</p>
      <p>Exact cost {propertyReview.cost.toLocaleString()} cr · Personal proceeds {propertyReview.proceeds.toLocaleString()} cr · {propertyReview.ap} AP.</p>{!now.eligible&&<p className="text-[#F5A3A3]">{now.reason}</p>}
      {!stable&&<p role="status">Terms changed. Refresh before confirming.</p>}
      <div className="flex gap-2 flex-wrap"><button type="button" data-testid="property-confirm" disabled={!stable||!now.eligible} onClick={()=>{const result=executePropertyAction(state,propertyReview);setPropertyReview(undefined);setPropertyNotice(result.message);onRunExpansion(result,'confirm');if(result.success&&(propertyReview.action==='buy'||propertyReview.action==='lease'))setTab('portfolio');}} className="min-h-[46px] rounded-lg bg-[#725225] px-3 py-2 font-bold text-[#F9EACF] disabled:opacity-45">Confirm exact terms</button><button data-testid="property-cancel" type="button" onClick={()=>setPropertyReview(undefined)} className="min-h-[46px] rounded-lg border border-white/15 px-3 py-2">Cancel</button>{!stable&&<button data-testid="property-refresh" type="button" onClick={()=>setPropertyReview(now)} className="min-h-[46px] rounded-lg border border-white/15 px-3 py-2">Refresh quote</button>}</div>
    </div>;
  };

  const locked = !state.alive || Boolean(state.prison) || !housingGate.allowed;
  const householdDone = re.lastHouseholdActivityYear === state.currentYear;
  const effectiveTab = re.properties.length === 0 && tab === 'portfolio' ? 'listings' : tab;

  const metaSummary =
    re.properties.length > 0
      ? `${re.properties.length} Home${re.properties.length === 1 ? '' : 's'} · ${
          yieldInfo.netAnnualRent >= 0 ? '+' : ''
        }${yieldInfo.netAnnualRent.toLocaleString()} cr/yr`
      : 'No Property Owned';

  return (
    <CollapsibleSection
      id="life-real-estate"
      sectionKey="self_real_estate_household"
      defaultOpen={false}
      testId="real-estate-household-section"
      title="Real Estate, Homes & Household"
      subtitle={
        yieldInfo.primaryHome
          ? `Primary Home: ${yieldInfo.primaryHome.name} · Condition ${yieldInfo.primaryHome.condition}%`
          : 'Buy or lease homes across worlds, rent to tenants, furnish rooms, and host household nights'
      }
      meta={metaSummary}
      metaAccentClass={yieldInfo.netAnnualRent >= 0 ? 'text-[#4EBA87]' : 'text-[#D98A2B]'}
      icon={<Home className="w-4 h-4 text-[#D98A2B]" aria-hidden="true" />}
      borderClass="border-[#223042]"
      bgClass="bg-[#111720]"
    >
      <div className="p-4 sm:p-5 space-y-4">
        {!housingGate.allowed && (
          <p data-testid="real-estate-trust-lock" className="text-xs text-[#E0A43E]">
            {housingGate.reason} Inherited homes remain in family trust; property management and hosting unlock at the independent housing age.
          </p>
        )}
        {propertyNotice&&<p role="status" data-testid="property-action-notice" className="rounded-lg border border-white/15 p-2 text-xs text-[#CBD5E1]">{propertyNotice}</p>}
        {!!re.quarantinedProperties?.length&&<aside data-testid="property-quarantine" className="rounded-lg border border-[#D79A58]/55 p-3 text-xs space-y-1"><b>Unverified property records ({re.quarantinedProperties.length})</b><p>These legacy records are preserved for recovery, not treated as transferable homes or rental income. No confiscation or sale has occurred.</p><ul className="list-disc pl-4">{re.quarantinedProperties.slice(0,5).map((record,i)=><li key={i}>{record.reason}</li>)}</ul></aside>}
        {/* Top Metrics Strip & Estate Steward Switch */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pb-3 border-b border-white/[0.08]">
          <div className="font-mono-tabular text-xs text-[#CBD5E1] flex flex-wrap items-center gap-x-2 gap-y-1">
            <span>
              Yield before steward:{' '}
              <strong className={yieldInfo.netAnnualRent >= 0 ? 'text-[#4EBA87]' : 'text-[#F07171]'}>
                {yieldInfo.netAnnualRent >= 0 ? '+' : ''}
                {yieldInfo.netAnnualRent.toLocaleString()} cr/yr
              </strong>
            </span>
            <span className="text-[#64748B]" aria-hidden="true">·</span>
            <span>
              Rent Collected:{' '}
              <strong className="text-[#ECEFF4]">{re.totalRentCollected.toLocaleString()} cr</strong>
            </span>
            {(yieldInfo.moraleBonus > 0 || yieldInfo.healthBonus > 0) && (
              <>
                <span className="text-[#64748B]" aria-hidden="true">·</span>
                <span className="text-[#7DD3FC]">
                  Home Perks: +{yieldInfo.moraleBonus} Morale
                  {yieldInfo.healthBonus > 0 ? ` / +${yieldInfo.healthBonus} Health` : ''}
                </span>
              </>
            )}
          </div>

          {onCommitState && (
            <button
              type="button"
              data-testid="toggle-estate-steward-btn"
              disabled={locked}
              onClick={() => {
                const next = toggleRealEstateSteward(state);
                onCommitState(
                  next,
                  next.realEstate?.stewardAutoCollect
                    ? `Estate Steward enabled: maintains property condition each year (${estateStewardAnnualFee(re).toLocaleString()} cr/yr for current portfolio).`
                    : 'Estate Steward disabled.',
                  'confirm'
                );
              }}
              className={`min-h-[44px] px-3 rounded-lg border text-xs font-semibold inline-flex items-center justify-center gap-1.5 shrink-0 transition-colors ${
                re.stewardAutoCollect
                  ? 'border-[#4EBA87] bg-[#0F2119] text-[#A7F3D0]'
                  : 'border-[#253142] bg-[#0D131B] text-[#CBD5E1] hover:border-[#D98A2B]'
              }`}
            >
              <ShieldCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Steward: {re.stewardAutoCollect ? 'Active' : 'Off'} · {estateStewardAnnualFee(re).toLocaleString()} cr/yr</span>
            </button>
          )}
        </div>

        {/* Sub-Navigation Tabs */}
        <div
          className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-[#0A0E14] border border-[#1E2937]"
          role="tablist"
          aria-label="Real estate views"
        >
          <button
            type="button"
            role="tab"
            aria-selected={effectiveTab === 'portfolio'}
            data-testid="re-tab-portfolio"
            onClick={() => setTab('portfolio')}
            className={`min-h-[44px] px-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
              effectiveTab === 'portfolio'
                ? 'bg-[#D98A2B] text-[#090B0E]'
                : 'text-[#CBD5E1] hover:text-white'
            }`}
          >
            My Homes ({re.properties.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={effectiveTab === 'listings'}
            data-testid="re-tab-listings"
            onClick={() => setTab('listings')}
            className={`min-h-[44px] px-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
              effectiveTab === 'listings'
                ? 'bg-[#D98A2B] text-[#090B0E]'
                : 'text-[#CBD5E1] hover:text-white'
            }`}
          >
            Listings ({REAL_ESTATE_LISTINGS.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={effectiveTab === 'household'}
            data-testid="re-tab-household"
            onClick={() => setTab('household')}
            className={`min-h-[44px] px-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
              effectiveTab === 'household'
                ? 'bg-[#D98A2B] text-[#090B0E]'
                : 'text-[#CBD5E1] hover:text-white'
            }`}
          >
            Household
          </button>
        </div>

        {/* Tab 1: Owned / Leased Portfolio */}
        {effectiveTab === 'portfolio' && (
          <div className="space-y-3" data-testid="re-portfolio-list">
            {re.properties.length === 0 ? (
              <div className="rounded-xl border border-[#1E2937] bg-[#0D131B] p-4 text-xs text-[#94A3B8]">
                No residential deeds or leases yet. Switch to Listings to buy or lease a home on your current world.
              </div>
            ) : (
              re.properties.map((prop) => {
                const isPrimary = re.primaryPropertyId === prop.id;
                const showFurnish = furnishTargetId === prop.id;
                const tenantStatus = rentalCondition(prop);
                const repair = rentalRepairQuote(state, prop.id);
                const privateRepair=privateHomeRepairQuote(state,prop.id);
                const primary=makeQuote('primary',prop.id),rent=makeQuote('rental',prop.id),sale=makeQuote('sell',prop.id);
                return (
                  <article
                    key={prop.id}
                    data-testid={`owned-property-${prop.listingId}`}
                    className={`rounded-xl border p-3.5 space-y-3 ${
                      isPrimary
                        ? 'border-[#D98A2B]/65 bg-[#15120D]'
                        : 'border-[#253142] bg-[#0D131B]'
                    }`}
                  >
                    <HousingIllustration listingId={prop.listingId} label={prop.name} />
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-sm font-bold text-white truncate">{prop.name}</div><p className="text-xs text-[#93D5FF] break-words">{prop.planetName} · {prop.planetId===state.currentPlanetId?'At current station':'Offworld holding'}</p>
                        <div className="font-mono-tabular text-[11px] text-[#94A3B8] mt-0.5">
                          {isPrimary
                            ? 'Primary Residence'
                            : prop.mode === 'rental'
                              ? `${tenantStatus === 'vacant' ? 'Vacant' : tenantStatus === 'at-risk' ? 'Tenants at risk' : 'Rented Out'} · Tenant Mood ${prop.tenantHappiness}%`
                              : 'Private Quarters'}{' '}
                          · {prop.ownership === 'owned' ? 'Owned Deed' : 'Annual Lease'} · Condition{' '}
                          <span className={prop.condition < 65 ? 'text-[#F07171]' : 'text-[#4EBA87]'}>
                            {prop.condition}%
                          </span>
                        </div>
                      </div>
                      <div className="text-right font-mono-tabular text-[11px] shrink-0">
                        <div className="text-[#E0A43E] font-semibold">
                          Upkeep {prop.annualUpkeep.toLocaleString()} cr/yr
                        </div>
                        {prop.mode === 'rental' && prop.ownership === 'owned' && (
                          <div className={tenantStatus === 'vacant' ? 'text-[#F07171]' : 'text-[#4EBA87]'}>
                            Gross Rent {propertyAnnualGrossRent(prop).toLocaleString()} cr/yr
                          </div>
                        )}
                      </div>
                    </div>

                    {privateRepair&&<div data-testid={'private-home-repair-'+prop.listingId} className="rounded-lg border border-[#D98A2B]/50 p-3 text-xs space-y-2">
                      <b className="text-[#F4D18C]">Private home recovery</b>
                      <p>Condition {privateRepair.condition}% → {privateRepair.targetCondition}% · Exact quoted cost {privateRepair.cost.toLocaleString()} cr · {privateRepair.ap} AP. No automatic sale or relocation.</p>
                      {privateRepair.reason&&<p className="text-[#F4D18C]">{privateRepair.reason}</p>}
                      <button type="button" data-testid={'repair-private-home-'+prop.listingId} disabled={!!privateRepair.reason} onClick={()=>{const latest=latestStateRef.current;if(latest){const result=repairPrivateHome(latest,privateRepair);setPropertyNotice(result.message);onRunExpansion(result,'confirm');}}} className="min-h-[44px] px-3 rounded border border-[#D98A2B] text-[#F4D18C] disabled:opacity-40">Repair for {privateRepair.cost.toLocaleString()} cr · {privateRepair.ap} AP</button>
                    </div>}
                    {repair && housingGate.allowed && (
                      <div className="rounded-lg border border-[#D98A2B]/50 p-3 text-xs space-y-2">
                        <p>{tenantStatus === 'vacant' ? 'No rent: tenants have left. Upkeep still applies.' : 'The tenants are considering leaving. Repair the property before income stops.'}</p>
                        <button type="button" data-testid={`restore-rental-${prop.listingId}`} disabled={Boolean(repair.reason)}
                          onClick={() => onRunExpansion(restoreRentalProperty(state, repair), 'confirm')}
                          className="min-h-[44px] px-3 rounded-lg border border-[#D98A2B]/55 text-[#F4D18C] disabled:opacity-45">
                          Repair &amp; tenant relief · {repair.cost.toLocaleString()} cr · 1 AP
                        </button>
                        {repair.reason && <p className="text-[#94A3B8]">{repair.reason}</p>}
                      </div>
                    )}
                    {prop.installedFurnishings.length > 0 && (
                      <div className="text-[11px] text-[#7DD3FC]">
                        Upgrades:{' '}
                        {prop.installedFurnishings
                          .map((fid) => HOME_FURNISHINGS.find((f) => f.id === fid)?.name ?? fid)
                          .join(' · ')}
                      </div>
                    )}

                    <div className="flex flex-wrap gap-2">
                      {!isPrimary && (
                        <button
                          type="button"
                          disabled={!primary.eligible}
                          data-testid={`primary-property-${prop.listingId}`}
                          onClick={() => setPropertyReview(primary)}
                          className="min-h-[44px] px-3 rounded-lg border border-[#D98A2B]/55 bg-[#1C160E] text-xs font-semibold text-[#F4D18C] hover:border-[#D98A2B] disabled:opacity-45 whitespace-nowrap"
                        >
                          Set Primary Home
                        </button>
                      )}
                      {prop.ownership === 'owned' && (
                        <button
                          type="button"
                          data-testid={`toggle-rent-${prop.listingId}`}
                          disabled={!rent.eligible}
                          onClick={() => setPropertyReview(rent)}
                          className="min-h-[44px] px-3 rounded-lg border border-[#38BDF8]/45 bg-[#0F2030] text-xs font-semibold text-[#93D5FF] hover:border-[#38BDF8] disabled:opacity-45 whitespace-nowrap"
                        >
                          {prop.mode === 'rental' ? 'Switch to Personal' : 'Rent to Tenants'}
                        </button>
                      )}
                      <button
                        type="button"
                        data-testid={`open-furnish-${prop.listingId}`}
                        disabled={locked}
                        onClick={() => setFurnishTargetId(showFurnish ? null : prop.id)}
                        className="min-h-[44px] px-3 rounded-lg border border-[#2C3A4F] bg-[#121A26] text-xs font-semibold text-[#E2E8F0] hover:border-[#4EBA87] disabled:opacity-45 inline-flex items-center gap-1.5 whitespace-nowrap"
                      >
                        <Wrench className="w-3.5 h-3.5 text-[#4EBA87]" aria-hidden="true" />
                        <span>{showFurnish ? 'Hide Upgrades' : 'Furnish & Upgrade'}</span>
                      </button>
                      <button
                        type="button"
                        disabled={!sale.eligible}
                        data-testid={`sell-property-${prop.listingId}`}
                        onClick={() => setPropertyReview(sale)}
                        className="min-h-[44px] px-3 rounded-lg border border-[#4A252C] bg-[#1A1014] text-xs font-semibold text-[#FCA5A5] hover:border-[#EF4444] disabled:opacity-45 whitespace-nowrap"
                      >
                        {prop.ownership === 'owned' ? `Sell Deed · ${sale.proceeds.toLocaleString()} cr` : 'End Lease'}
                      </button>
                    </div>

                    {(!isPrimary&&!primary.eligible||!rent.eligible&&prop.ownership==='owned'||!sale.eligible)&&<p className="text-xs text-[#F4D18C]">{[!isPrimary&&!primary.eligible?primary.reason:null,!rent.eligible&&prop.ownership==='owned'?rent.reason:null,!sale.eligible?sale.reason:null].filter(Boolean).filter((v,i,a)=>a.indexOf(v)===i).join(' · ')}</p>}
                    {propertyReviewCard(prop.id)}
                    {showFurnish && (
                      <div className="pt-2 border-t border-white/[0.08] grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {HOME_FURNISHINGS.map((furn) => {
                          const installed = prop.installedFurnishings.includes(furn.id);
                          const canAfford = state.credits >= furn.cost;
                          return (
                            <button
                              key={furn.id}
                              type="button"
                              data-testid={`install-furnishing-${furn.id}`}
                              disabled={locked || installed || !canAfford}
                              onClick={() =>
                                onRunExpansion(
                                  installHomeFurnishing(state, prop.id, furn.id),
                                  'credits'
                                )
                              }
                              className={`min-h-[48px] rounded-lg border p-2.5 text-left transition-colors ${
                                installed
                                  ? 'border-[#4EBA87]/50 bg-[#0F2119] text-[#A7F3D0]'
                                  : 'border-[#253142] bg-[#0A1018] text-[#CBD5E1] hover:border-[#E0A43E] disabled:opacity-45'
                              }`}
                            >
                              <FurnishingIllustration furnishingId={furn.id} label={furn.name} />
                              <div className="flex items-baseline justify-between gap-2 mt-2">
                                <span className="text-xs font-bold text-white break-words">
                                  {furn.name}
                                </span>
                                <span className="font-mono-tabular text-[11px] text-[#E0A43E] shrink-0">
                                  {installed ? 'Installed' : `${furn.cost.toLocaleString()} cr`}
                                </span>
                              </div>
                              <p className="text-[11px] text-[#94A3B8] mt-0.5 leading-snug">
                                {furn.description}
                              </p>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </article>
                );
              })
            )}
          </div>
        )}

        {/* Tab 2: Available Planetary Listings */}
        {effectiveTab === 'listings' && (
          <div className="space-y-3" data-testid="re-listings-grid">
            {!housingGate.allowed && (
              <div className="rounded-xl border border-[#3B301E] bg-[#17130D] p-3 text-xs text-[#F4D18C]">
                {housingGate.reason ?? 'Independent real estate unlocks at Age 16+.'}
              </div>
            )}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
              {REAL_ESTATE_LISTINGS.map((listing) => {
                const buy=makeQuote('buy',listing.id),lease=makeQuote('lease',listing.id);
                const canBuy=buy.eligible,canLease=lease.eligible;
                return (
                  <div
                    key={listing.id}
                    data-testid={`re-listing-${listing.id}`}
                    className="rounded-xl border border-[#253142] bg-[#0D131B] p-3.5 flex flex-col justify-between gap-3"
                  >
                    <div className="space-y-1.5">
                      <HousingIllustration listingId={listing.id} label={listing.name} />
                      <div className="flex items-center justify-between gap-2 font-mono-tabular text-[10px] uppercase tracking-[0.04em] text-[#7DD3FC]">
                        <span className="truncate">{listing.archetypeLabel}</span>
                        <span className="shrink-0 font-semibold">Tier {listing.tier}</span>
                      </div>
                      <div className="text-sm font-bold text-white leading-snug flex items-start gap-1.5">
                        <Building2 className="w-3.5 h-3.5 text-[#7DD3FC] shrink-0 mt-0.5" aria-hidden="true" />
                        <span>{listing.name}</span>
                      </div>
                      <p className="text-[11px] text-[#94A3B8] leading-snug">{listing.description}</p>
                      <div className="font-mono-tabular text-[11px] text-[#CBD5E1] pt-0.5">
                        Rent ~{listing.baseAnnualRent.toLocaleString()} cr/yr · Upkeep {listing.annualUpkeep.toLocaleString()} cr/yr
                      </div>
                      <div className="font-mono-tabular text-[10px] text-[#4EBA87]">
                        {[
                          listing.moraleBonus > 0 ? `+${listing.moraleBonus} Morale` : null,
                          listing.charismaBonus > 0 ? `+${listing.charismaBonus} Charisma` : null,
                          listing.healthBonus > 0 ? `+${listing.healthBonus} Health` : null,
                        ]
                          .filter(Boolean)
                          .join(' · ')}
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        data-testid={`lease-property-${listing.id}`}
                        disabled={!canLease}
                        onClick={() => setPropertyReview(lease)}
                        className="min-h-[44px] rounded-lg border border-[#38BDF8]/50 bg-[#0F2030] px-2.5 text-xs font-semibold text-[#93D5FF] hover:bg-[#163048] disabled:opacity-40 whitespace-nowrap"
                      >
                        <KeyRound className="w-3 h-3 inline mr-1" aria-hidden="true" />
                        Lease {lease.cost.toLocaleString()}
                      </button>
                      <button
                        type="button"
                        data-testid={`buy-property-${listing.id}`}
                        disabled={!canBuy}
                        onClick={() => setPropertyReview(buy)}
                        className="min-h-[44px] rounded-lg bg-[#E0A43E] px-2.5 text-xs font-bold text-[#090B0E] hover:bg-[#EBBA61] disabled:opacity-40 whitespace-nowrap"
                      >
                        Buy {buy.cost.toLocaleString()}
                      </button>
                    </div>
                    {(!canBuy||!canLease)&&<p className="text-xs text-[#F4D18C]">{[!canBuy?buy.reason:null,!canLease?lease.reason:null].filter(Boolean).filter((v,i,a)=>a.indexOf(v)===i).join(' · ')}</p>}
                    {propertyReviewCard(listing.id)}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Tab 3: Household Life & Gatherings */}
        {effectiveTab === 'household' && (
          <div className="space-y-3" data-testid="re-household-activities">
            {yieldInfo.primaryHome && (
              <div className="grid grid-cols-[minmax(0,9rem)_minmax(0,1fr)] items-center gap-3">
                <HousingIllustration listingId={yieldInfo.primaryHome.listingId} label={yieldInfo.primaryHome.name} compact />
                <span className="text-xs text-[#CBD5E1]">Primary home: {yieldInfo.primaryHome.name}</span>
              </div>
            )}
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#94A3B8]">
              <span>Host one household event each year to strengthen family bonds, morale, and home condition.</span>
              <span className="font-mono-tabular text-[#E0A43E]">
                Shared Dinners Hosted: {re.sharedDinnersHosted}
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {HOUSEHOLD_ACTIVITIES.map((act) => {
                const q=householdActivityQuote(state,act.id);
                const disabled=!q.eligible;
                return (
                  <button
                    key={act.id}
                    type="button"
                    data-testid={`household-activity-${act.id}`}
                    disabled={disabled}
                    onClick={() => {const latest=latestStateRef.current;if(latest)onRunExpansion(hostHouseholdActivity(latest,act.id),'heal');}}
                    className="min-h-[52px] rounded-xl border border-[#253142] bg-[#0D131B] p-3 text-left hover:border-[#4EBA87] disabled:opacity-45 transition-colors space-y-1"
                  >
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="text-xs font-bold text-white inline-flex items-center gap-1.5">
                        {act.id === 'shared_dinner' ? (
                          <Utensils className="w-3.5 h-3.5 text-[#E0A43E]" aria-hidden="true" />
                        ) : (
                          <Sparkles className="w-3.5 h-3.5 text-[#4EBA87]" aria-hidden="true" />
                        )}
                        {act.name}
                      </span>
                      <span className="font-mono-tabular text-[11px] text-[#E0A43E] shrink-0">
                        {householdDone ? 'Done This Year' : `${act.costCredits.toLocaleString()} cr`}
                      </span>
                    </div>
                    <p className="text-[11px] text-[#94A3B8] leading-snug">{act.description}</p>
                    {!q.eligible&&<p className="text-[11px] text-[#F4D18C]">{q.reason}</p>}
                    <div className="font-mono-tabular text-[10px] text-[#4EBA87]">
                      +{act.moraleDelta} Morale · +{act.affinityDelta} Bond
                      {act.healthDelta > 0 ? ` · +${act.healthDelta} Health` : ''}
                      {act.charismaDelta > 0 ? ` · +${act.charismaDelta} Charisma` : ''}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </CollapsibleSection>
  );
};
