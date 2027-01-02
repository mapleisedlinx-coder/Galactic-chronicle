import { custodySupportQuote, financeQuote, financePlans } from '../../engine/familyRealism';
import { familyBudgetQuote } from '../../engine/lifePath';
import { FamilySupport } from '../LifeOverview';
import {
  ADULT_AGE,
  HOUSING_TIERS,
  getHousingTierById,
  getAnnualEconomyBreakdown,
  getSpouseCareerInfo,
  getSpouseHouseholdIncome,
  quoteHousingTierChange,
} from '../../engine/engine';
import {propertyResidencePlanet} from '../../engine/propertyIntegrity';
import {useGameState} from '../../context/GameStateContext';
import {executeHousingTierChange} from '../../engine/simulation/housingQuote';
import { CollapsibleSection } from '../CollapsibleSection';
import { RealEstateAndHouseholdSection } from '../RealEstateAndHouseholdSection';
import { HousingIllustration } from '../HousingIllustration';
import { AnnualReceiptCard } from '../AnnualReceiptCard';
import { HomeShowcase } from '../HomeShowcase';
import { getPropertyAnnualYieldAndBonuses,housingPressureQuote,ensureRealEstateState } from '../../engine/realEstateHousehold';
import { LifeHealthSection } from '../LifeHealthSection';
import { PlanetaryLivingAlmanacCard } from '../PlanetaryLivingAlmanacCard';
import { LocalChapterCard } from '../LocalChapterCard';
import { HomeMobilityContext } from '../HomeMobilityContext';
import type { useLifePanel } from './useLifePanel';

type Props = Pick<ReturnType<typeof useLifePanel>,
  | 'state'
  | 'catalog'
  | 'onTravelPlanet'
  | 'onCommitExpansionState'
  | 'activeTile'
  | 'runExpansion'
  | 'activeRoommate'
  | 'housingRentInfo'
  | 'housingTier'
  | 'clinicCard'
>;

export function HomeLifeView({ panel }: { panel: Props }) {
  const {
    state,
    catalog,
    onTravelPlanet,
    onCommitExpansionState,
    activeTile,
    runExpansion,
    activeRoommate,
    housingRentInfo,
    housingTier,
    clinicCard,
  } = panel;

  const {latestStateRef}=useGameState();
  const primaryHome = getPropertyAnnualYieldAndBonuses(state).primaryHome;
  const re=ensureRealEstateState(state);
  const designatedHome=re.properties.find(p=>p.id===re.primaryPropertyId&&p.mode==='residence'&&p.planetId===propertyResidencePlanet(state));
  const housingPressure=housingPressureQuote(state);
  const budget = activeTile==='living' && state.age>=ADULT_AGE ? getAnnualEconomyBreakdown(state,catalog,true) : undefined;

  return (
    <>
      {activeTile === 'living' && onCommitExpansionState && (
        <>
          <LifeHealthSection
            state={state}
            catalog={catalog}
            clinicCard={clinicCard}
            runExpansion={runExpansion}
            onCommitExpansionState={onCommitExpansionState}
          />
          {state.age >= 6 && <FamilySupport state={state} commit={onCommitExpansionState} />}
          <LocalChapterCard state={state} catalog={catalog} commit={onCommitExpansionState} scope="residence" showArt/>
          <PlanetaryLivingAlmanacCard
            state={state}
            catalog={catalog}
            onCommitExpansionState={onCommitExpansionState}
            onTravelPlanet={onTravelPlanet}
            defaultOpen={false}
          />
          <RealEstateAndHouseholdSection
            state={state}
            onRunExpansion={runExpansion}
            onCommitState={onCommitExpansionState}
          />
          {state.age >= ADULT_AGE && (
            <CollapsibleSection id="life-residence" title="Residence & household income"
              meta={housingTier.name} defaultOpen={false}>
              <div data-testid="everyday-life-household-block" className="p-3 space-y-3">
              {housingPressure&&<aside data-testid="housing-pressure-recovery" className="rounded-lg border border-[#D79A58]/55 p-3 space-y-1 text-xs text-[#CBD5E1]"><h4 className="font-bold text-[#F4D18C]">Housing obligations and recovery</h4><p>{housingPressure.message}</p><p>Last settled deficit: {housingPressure.closingDebt.toLocaleString()} cr · Housing rent {housingPressure.rentalPaid.toLocaleString()} cr · Net property costs {housingPressure.estateNet.toLocaleString()} cr.</p><p>Existing recorded deeds and leases remain. Review exact prices at Real Estate &amp; Homes; an affordable housing tier does not sell assets automatically.</p></aside>}
              <HomeMobilityContext state={state} catalog={catalog} receipt={budget?.receipt} scope="residence-home"/>
              {budget?.receipt&&<>
                <AnnualReceiptCard receipt={budget.receipt} ownerId={state.id} kind="forecast" compact/>
                {budget.freightStatus&&<p data-testid="household-freight-status" className="text-xs rounded border border-white/15 p-2 text-[#CBD5E1]">{budget.freightStatus.message}</p>}
                {budget.receipt.closingCredits<0&&<aside data-testid="household-recovery" className="rounded-lg border border-[#A38744]/60 p-3 space-y-2 text-xs">
                  <h4 className="font-semibold text-[#F4D18C]">Making ends meet</h4>
                  <p>Your estimated closing cash is below zero. You can choose a lower-cost residence, review leases, seek eligible employment, or sell a possession you actually own. Nothing is sold automatically.</p>
                  <p>Review Real Estate &amp; Homes above for actual rental/deed terms. Career → Jobs lists eligibility; Assets → Inventory &amp; Shop → Owned lists sale prices; Assets → Finance shows existing credit obligations.</p>
                </aside>}
              </>}
              {state.lastBudget?.receipt&&<AnnualReceiptCard receipt={state.lastBudget.receipt} ownerId={state.id} kind="settled" compact/>}
              {/* Spouse Career & Shared Household Income */}
              {(() => {
                const spouseInfo = getSpouseCareerInfo(state,catalog);
                if (!spouseInfo) return null;
                return (
                  <div className="rounded-xl border border-[#243B35] bg-[#0D1716] px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2">
                    <div className="text-xs">
                      <span className="font-semibold text-white">Household Partner: {spouseInfo.spouseName}</span>
                      <span className="text-[#94A3B8]"> · {spouseInfo.occupation} ({spouseInfo.sector})</span>
                    </div>
                    <span className="font-mono-tabular text-xs font-semibold text-[#4EBA87]">
                      +{getSpouseHouseholdIncome(state,catalog).toLocaleString()} cr/yr Shared Income
                      <span className="block text-[#94A3B8] font-normal">{spouseInfo.annualIncome.toLocaleString()} cr/yr gross · {financePlans[financeQuote(state)?.plan??'pooled'].label}</span>
                    </span>
                  </div>
                );
              })()}

              {custodySupportQuote(state).children.length>0&&<div data-testid="custody-household-summary" className="rounded-lg border border-white/10 bg-[#0D131B] p-3 text-xs">
                <b>Co-parenting · {custodySupportQuote(state).amount.toLocaleString()} cr/year care and support</b>
                {familyBudgetQuote(state).custodyOverlap>0&&<p>{familyBudgetQuote(state).custodyOverlap.toLocaleString()} cr already included in your dependent budget.</p>}
                <p className="text-[#B8C6D8]">Review each child's arrangement in My Life → Story &amp; Path → Life journey.</p>
              </div>}
              {/* Adult Housing & Residence Tiers */}
              {state.age >= ADULT_AGE && (
                <div className="rounded-xl border border-[#243449] bg-[#0D131B] p-3.5 space-y-2.5">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <span className="text-xs font-bold text-white">Independent accommodation tier</span>
                    <span className="font-mono-tabular text-[11px] text-[#E0A43E]">
                      Current: {getHousingTierById(state.realEstate?.accommodationTier??state.housingTierId).name} (
                      {quoteHousingTierChange(state,housingTier.id,catalog).currentAnnualHousing.toLocaleString()} cr/yr tier rent
                      {housingRentInfo.hasRoommateSplit && activeRoommate && !primaryHome
                        ? ` · Roommate Split -${housingRentInfo.rentSavings.toLocaleString()} cr/yr with ${activeRoommate.name}`
                        : ''}
                      )
                    </span>
                  </div>
                  <div data-testid="housing-current-art" className="grid grid-cols-[minmax(0,9rem)_minmax(0,1fr)] gap-3 items-center">
                    <HousingIllustration listingId={primaryHome?.listingId} tierId={housingTier.id} label={primaryHome?.name ?? housingTier.name} compact />
                    <span className="text-xs text-[#CBD5E1]">{primaryHome?.name ?? housingTier.name}</span>
                  </div>
                  {primaryHome&&<p className="text-xs text-[#A9B9CB]">This listing at your household address is a recorded deed or lease. A visit does not transfer the household address; other property locations do not replace the household rent. Review its actual terms in Real Estate &amp; Homes; choosing independent accommodation leaves the current occupancy but does not sell or terminate the deed or lease.</p>}
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
                    {HOUSING_TIERS.map((tier) => {
                      const active = !designatedHome&&(state.realEstate?.accommodationTier??state.housingTierId??'spacer_berth')===tier.id;
                      const quote = quoteHousingTierChange(state,tier.id,catalog);
                      const disabled = active || !quote.eligible;
                      const rentDelta = quote.projectedAnnualHousing - quote.currentAnnualHousing;
                      return (
                        <button
                          key={tier.id}
                          type="button"
                          data-testid={`housing-tier-${tier.id}`}
                          disabled={disabled}
                          onClick={() => {const latest=latestStateRef.current;if(latest)runExpansion(executeHousingTierChange(latest,quote,catalog),'credits');}}
                          className={`min-h-[44px] rounded-lg border p-2.5 text-left transition-colors ${
                            active
                              ? 'border-[#E0A43E] bg-[#1D180F] text-white'
                              : 'border-[#253142] bg-[#111720] text-[#CBD5E1] hover:border-[#38BDF8] disabled:opacity-45'
                          }`}
                        >
                          <HousingIllustration tierId={tier.id} label={tier.name} />
                          <div className="flex items-center justify-between gap-1 mt-2">
                            <span className="text-xs font-semibold break-words">{tier.name}</span>
                            {active && (
                              <span className="font-mono-tabular text-[10px] text-[#E0A43E] shrink-0">Active</span>
                            )}
                          </div>
                          <div className="font-mono-tabular text-[10px] text-[#94A3B8]">
                            {tier.annualCost === 0 ? 'Included' : `${tier.annualCost.toLocaleString()} cr/yr`} · {tier.annualMoraleDelta >= 0 ? `+${tier.annualMoraleDelta}` : tier.annualMoraleDelta} Morale
                          </div>
                          {!active && (
                            <div className={`font-mono-tabular text-[10px] mt-0.5 ${!quote.eligible ? 'text-[#FCA5A5]' : rentDelta <= 0 ? 'text-[#86EFAC]' : 'text-[#F4D18C]'}`}>
                              <p>{!quote.eligible?quote.reason:quote.deposit===0?'No move-in deposit':`Move-in deposit: ${quote.deposit.toLocaleString()} cr`}</p>
                              {designatedHome&&quote.eligible&&<p>Choose independent accommodation; current deed/lease retained.</p>}
                              {quote.eligible&&<p>{rentDelta===0?'Same annual tier rent':`${rentDelta>0?'+':''}${rentDelta.toLocaleString()} cr/yr tier rent`}</p>}
                              {quote.retainsProperty&&<p className="text-[#A9B9CB]">Existing property commitments remain; property net {quote.separatePropertyNet.toLocaleString()} cr/yr.</p>}
                            </div>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              <HomeShowcase state={state} catalog={catalog}/>
              </div>
            </CollapsibleSection>
          )}
        </>
      )}
    </>
  );
}
