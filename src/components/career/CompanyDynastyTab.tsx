import { checkCompanyManagementAccess } from '../../engine/ageAndRoleGates';
import { combinedCorporateTaxRelief } from '../../engine/annualBudget';
import React, { useMemo, useState } from 'react';
import { Crown, Landmark, ScrollText } from 'lucide-react';
import type { CharacterState, GameCatalog } from '../../engine/types';
import {
  ANCESTRAL_SEAT_TIERS,
  COMMERCIAL_CHARTERS,
  NOBLE_HOUSES,
  backSenateCandidate,
  designateAncestralSeat,
  enactCommercialCharter,
  ensureTycoonEmpireState,
  forgeNobleHouseAlliance,
  getConsortiumValuation,
  hostDynasticGala,
  upgradeAncestralSeat,
} from '../../engine/simulation/tycoonEmpire';
import { playDatapadTone } from '../../engine/sound';
import { HousingIllustration } from '../HousingIllustration';
import type { ExpansionCommitFn } from '../ExpansionPanels';

interface CompanyDynastyTabProps {
  state: CharacterState;
  catalog: GameCatalog;
  companyTaxReliefPct?: number;
  disabled?: boolean;
  commit?: ExpansionCommitFn;
}

export const CompanyDynastyTab: React.FC<CompanyDynastyTabProps> = ({
  state,
  catalog,
  companyTaxReliefPct = 0,
  disabled = false,
  commit,
}) => {
  const [notice, setNotice] = useState<string | null>(null);

  const empire = useMemo(() => ensureTycoonEmpireState(state), [state]);
  const valuation = useMemo(
    () => getConsortiumValuation(state, catalog),
    [state, catalog]
  );

  const properties = state.realEstate?.properties ?? [];
  const activeSeatProp = useMemo(
    () => properties.find((p) => p.id === empire.ancestralSeatPropertyId) ?? null,
    [properties, empire.ancestralSeatPropertyId]
  );
  const currentSeatTierDef = useMemo(
    () => ANCESTRAL_SEAT_TIERS.find((t) => t.tier === empire.ancestralSeatTier) ?? null,
    [empire.ancestralSeatTier]
  );
  const nextSeatTierDef = useMemo(
    () => ANCESTRAL_SEAT_TIERS.find((t) => t.tier === empire.ancestralSeatTier + 1) ?? null,
    [empire.ancestralSeatTier]
  );

  const galaAlreadyHosted = empire.lastGalaYear === state.currentYear;
  const galaCost = 2500 + Math.max(1, empire.ancestralSeatTier) * 1500;
  const combinedTaxReliefPct = Math.round(
    combinedCorporateTaxRelief(companyTaxReliefPct, valuation.taxReliefPct) * 100
  );
  const gate = checkCompanyManagementAccess(state, true);
  const actionsDisabled = disabled || !gate.allowed || !commit;

  const execute = (
    res: { state: CharacterState; success: boolean; message: string },
    tone: 'tycoon_deal' | 'confirm' = 'tycoon_deal'
  ) => {
    setNotice(res.message);
    if (!res.success || !commit) {
      playDatapadTone('alert');
      return;
    }
    playDatapadTone(tone);
    commit(res.state, res.message, 'credits');
  };

  return (
    <div className="space-y-4" data-testid="company-house-panel">
      {/* Unified House Power Strip */}
      <div className="rounded-xl border border-[#253142] bg-[#111720] p-4 sm:p-5 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <div className="font-mono-tabular text-[11px] uppercase tracking-[0.12em] text-[#D98A2B] flex items-center gap-1.5">
              <Crown className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Ancestral Estate &amp; Dynasty Politics</span>
            </div>
            <h3 className="text-sm font-bold text-white mt-0.5">
              Convert Corporate Wealth into Generational Clout
            </h3>
          </div>
          <span className="font-mono-tabular text-xs text-[#94A3B8]">
            Inherited cleanly by Dynasty Heirs
          </span>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
          <div className="rounded-lg border border-[#223042] bg-[#0C1219] p-3">
            <div className="font-mono-tabular text-[11px] text-[#8C9BAE]">House Clout</div>
            <div
              className="font-mono-tabular text-sm font-bold text-[#F0C468] mt-0.5"
              data-testid="house-clout-value"
            >
              {empire.houseClout.toLocaleString()}
            </div>
            <div className="font-mono-tabular text-[11px] text-[#94A3B8]">
              {valuation.annualCloutYield > 0
                ? `+${valuation.annualCloutYield}/yr passive`
                : 'Earn via seat, buyouts & pacts'}
            </div>
          </div>

          <div className="rounded-lg border border-[#223042] bg-[#0C1219] p-3">
            <div className="font-mono-tabular text-[11px] text-[#8C9BAE]">House Seat</div>
            <div className="font-mono-tabular text-sm font-bold text-white mt-0.5">
              {activeSeatProp ? `Tier ${empire.ancestralSeatTier}/4` : 'Unclaimed'}
            </div>
            <div className="font-mono-tabular text-[11px] text-[#94A3B8] truncate">
              {currentSeatTierDef?.name ?? 'Crown any owned home'}
            </div>
          </div>

          <div className="rounded-lg border border-[#223042] bg-[#0C1219] p-3">
            <div className="font-mono-tabular text-[11px] text-[#8C9BAE]">Charter &amp; Pact Yield</div>
            <div className="font-mono-tabular text-sm font-bold text-[#4EBA87] mt-0.5">
              +{valuation.annualDividend.toLocaleString()} cr/yr
            </div>
            <div className="font-mono-tabular text-[11px] text-[#94A3B8]">
              {empire.enactedCharterIds.length} charters · {empire.alliedHouseIds.length} allies
            </div>
          </div>

          <div className="rounded-lg border border-[#223042] bg-[#0C1219] p-3">
            <div className="font-mono-tabular text-[11px] text-[#8C9BAE]">Total Tax Shield</div>
            <div className="font-mono-tabular text-sm font-bold text-[#7DD3FC] mt-0.5">
              -{combinedTaxReliefPct}%
            </div>
            <div className="font-mono-tabular text-[11px] text-[#94A3B8]">
              Company perks + Estate + Charters
            </div>
          </div>
        </div>

        {!gate.allowed && <p role="status" className="text-xs text-[#E0A43E]">{gate.reason}</p>}
        {notice && (
          <div
            role="status"
            className="rounded-lg border border-[#D98A2B]/40 bg-[#18140C] px-3 py-2 text-xs text-[#F5F8FC]"
          >
            {notice}
          </div>
        )}
      </div>

      {/* Ancestral House Seat & Annual Dynastic Gala */}
      <div className="rounded-xl border border-[#253142] bg-[#111720] p-4 sm:p-5 space-y-3.5">
        <div>
          <div className="font-mono-tabular text-[11px] uppercase tracking-[0.12em] text-[#D98A2B]">
            Ancestral House Seat
          </div>
          <h3 className="text-sm font-bold text-white mt-0.5">
            {activeSeatProp
              ? `${activeSeatProp.name} — ${currentSeatTierDef?.name ?? 'Civic Villa'}`
              : 'Designate Your Family Stronghold'}
          </h3>
        </div>

        {activeSeatProp ? (
          <div className="rounded-xl border border-[#3B3021] bg-[#0C1219] p-3.5 space-y-3.5">
            <HousingIllustration listingId={activeSeatProp.listingId} label={activeSeatProp.name} />
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-0.5">
                <div className="font-mono-tabular text-xs text-[#E2E8F0]">
                  {activeSeatProp.planetName} · Tier {empire.ancestralSeatTier} of 4
                </div>
                <div className="font-mono-tabular text-[11px] text-[#94A3B8]">
                  +{currentSeatTierDef?.annualClout ?? 0} Clout/yr · -
                  {Math.round((currentSeatTierDef?.taxReliefPct ?? 0) * 100)}% tax drag · +
                  {currentSeatTierDef?.annualMorale ?? 0} Morale/yr
                </div>
              </div>

              {nextSeatTierDef ? (
                <button
                  type="button"
                  data-testid="upgrade-seat-btn"
                  disabled={actionsDisabled || state.credits < nextSeatTierDef.upgradeCost}
                  onClick={() => execute(upgradeAncestralSeat(state))}
                  className="min-h-[44px] px-4 rounded-lg border border-[#D98A2B]/70 bg-[#1F190F] text-xs font-bold text-[#F8DC9F] hover:bg-[#2B2214] disabled:opacity-40 whitespace-nowrap shrink-0"
                >
                  Upgrade to {nextSeatTierDef.name} ({nextSeatTierDef.upgradeCost.toLocaleString()} cr)
                </button>
              ) : (
                <span className="font-mono-tabular text-xs font-semibold text-[#F0C468]">
                  Sovereign Spire Complete
                </span>
              )}
            </div>

            <div className="border-t border-white/[0.08] pt-3 space-y-2.5">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <span className="text-xs font-bold text-white">Annual Dynastic Gala (1/yr)</span>
                <span className="font-mono-tabular text-[11px] text-[#94A3B8]">
                  {galaAlreadyHosted
                    ? 'Hosted this year · returns next year'
                    : `Host fee ${galaCost.toLocaleString()} cr`}
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {(
                  [
                    {
                      focus: 'deals',
                      label: 'Trade Deals Gala',
                      hint: 'Net cashflow & executive deals',
                    },
                    {
                      focus: 'senate',
                      label: 'Senate Reception',
                      hint: '+Standing & bonus House Clout',
                    },
                    {
                      focus: 'family',
                      label: 'Bloodline Reunion',
                      hint: '+12 Affinity for all living kin',
                    },
                  ] as const
                ).map((g) => {
                  const canHost = !actionsDisabled && !galaAlreadyHosted && state.credits >= galaCost;
                  return (
                    <button
                      key={g.focus}
                      type="button"
                      disabled={!canHost}
                      onClick={() => execute(hostDynasticGala(state, g.focus))}
                      className="min-h-[48px] px-3 py-2 rounded-lg border border-[#253142] bg-[#111720] hover:border-[#D98A2B]/60 text-left disabled:opacity-40 transition-colors"
                    >
                      <div className="text-xs font-semibold text-white">{g.label}</div>
                      <div className="text-[11px] text-[#94A3B8] mt-0.5">{g.hint}</div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        ) : (
          <div className="rounded-xl border border-[#223042] bg-[#0C1219] p-3.5 text-xs text-[#94A3B8]">
            {properties.length > 0
              ? 'Select any owned property below to crown it as your Ancestral House Seat—unlocking annual House Clout, tax relief, and Dynastic Galas.'
              : 'Buy or lease a residence under Assets → Wealth → Homes & Real Estate to establish your Ancestral House Seat.'}
          </div>
        )}

        {properties.length > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {properties.map((prop) => {
              const isSeat = prop.id === empire.ancestralSeatPropertyId;
              return (
                <div
                  key={prop.id}
                  className="flex flex-col gap-2 rounded-xl border border-[#223042] bg-[#0C1219] px-3.5 py-2.5"
                >
                  <HousingIllustration listingId={prop.listingId} label={prop.name} />
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-white truncate">{prop.name}</div>
                    <div className="font-mono-tabular text-[11px] text-[#8C9BAE]">
                      {prop.planetName} · {prop.purchaseValue.toLocaleString()} cr
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={actionsDisabled || isSeat}
                    onClick={() => execute(designateAncestralSeat(state, prop.id))}
                    className={`shrink-0 min-h-[40px] px-3 rounded-lg border text-xs font-semibold ${
                      isSeat
                        ? 'border-[#D98A2B]/50 bg-[#1F190F] text-[#F8DC9F] cursor-default'
                        : 'border-[#2E3C4E] bg-[#151D29] text-[#E2E8F0] hover:border-[#D98A2B]/60 disabled:opacity-40'
                    }`}
                  >
                    {isSeat ? 'House Seat' : 'Set Seat'}
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Dynasty Politics: Senate Patronage, Commercial Charters & Noble House Alliances */}
      <div className="rounded-xl border border-[#253142] bg-[#111720] p-4 sm:p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3.5 border-b border-white/[0.08]">
          <div className="space-y-0.5">
            <div className="font-mono-tabular text-[11px] uppercase tracking-[0.12em] text-[#7DD3FC] flex items-center gap-1.5">
              <Landmark className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Senate Patronage</span>
            </div>
            <div className="text-xs font-bold text-white">
              Back Allied Senate Delegate
              {empire.backedCandidatesCount > 0 && (
                <span className="font-mono-tabular font-normal text-[#94A3B8]">
                  {' '}· {empire.backedCandidatesCount} backed
                </span>
              )}
            </div>
            <p className="text-[11px] text-[#94A3B8]">
              Convert credits into immediate political clout: +7 House Clout and +10 standing (once per year).
            </p>
          </div>
          <button
            type="button"
            data-testid="back-senate-btn"
            disabled={actionsDisabled || state.credits < 4500 || empire.lastCandidateBackedYear === state.currentYear}
            onClick={() => execute(backSenateCandidate(state))}
            className="min-h-[44px] px-4 rounded-lg border border-[#D98A2B]/70 bg-[#1F190F] text-xs font-bold text-[#F8DC9F] hover:bg-[#2B2214] disabled:opacity-40 whitespace-nowrap shrink-0"
          >
            {empire.lastCandidateBackedYear === state.currentYear ? "Delegate backed this year" : "Back Delegate (4,500 cr · 1/yr)"}
          </button>
        </div>

        {/* Commercial Charters */}
        <div className="space-y-2.5">
          <div className="flex items-center gap-1.5 text-xs font-bold text-white">
            <ScrollText className="w-3.5 h-3.5 text-[#7DD3FC]" aria-hidden="true" />
            <span>Commercial Charters</span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {COMMERCIAL_CHARTERS.map((ch) => {
              const enacted = empire.enactedCharterIds.includes(ch.id);
              const canEnact =
                !actionsDisabled &&
                !enacted &&
                empire.houseClout >= ch.cloutCost &&
                state.credits >= ch.creditCost;
              return (
                <div
                  key={ch.id}
                  className={`rounded-xl border p-3.5 flex flex-col justify-between gap-2.5 ${
                    enacted ? 'border-[#254E63] bg-[#0C1822]' : 'border-[#223042] bg-[#0C1219]'
                  }`}
                >
                  <div className="space-y-1">
                    <div className="text-xs font-bold text-white">{ch.name}</div>
                    <p className="text-[11px] text-[#94A3B8] leading-relaxed">{ch.description}</p>
                    <div className="flex flex-wrap gap-x-3 font-mono-tabular text-[11px]">
                      <span className="text-[#4EBA87]">
                        +{ch.annualDividendBonus.toLocaleString()} cr/yr
                      </span>
                      <span className="text-[#7DD3FC]">
                        -{Math.round(ch.taxReliefPct * 100)}% tax
                      </span>
                      <span className="text-[#F0C468]">+{ch.repBonus} standing</span>
                    </div>
                  </div>
                  {enacted ? (
                    <div className="font-mono-tabular text-xs font-semibold text-[#7DD3FC]">
                      Enacted · Inherited by Heirs
                    </div>
                  ) : (
                    <button
                      type="button"
                      disabled={!canEnact}
                      onClick={() => execute(enactCommercialCharter(state, ch.id))}
                      className="min-h-[44px] px-3 rounded-lg border border-[#2C4B68] bg-[#122232] text-xs font-semibold text-[#7DD3FC] hover:border-[#38BDF8] disabled:opacity-40"
                    >
                      Enact ({ch.cloutCost} Clout · {ch.creditCost.toLocaleString()} cr)
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Noble House Alliances */}
        <div className="space-y-2.5 pt-1">
          <div className="flex items-center gap-1.5 text-xs font-bold text-white">
            <Crown className="w-3.5 h-3.5 text-[#F0C468]" aria-hidden="true" />
            <span>Noble House Alliances</span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {NOBLE_HOUSES.map((house) => {
              const allied = empire.alliedHouseIds.includes(house.id);
              const canAlly =
                !actionsDisabled &&
                !allied &&
                empire.houseClout >= house.cloutCost &&
                state.credits >= house.creditCost;
              return (
                <div
                  key={house.id}
                  className={`rounded-xl border p-3.5 flex flex-col justify-between gap-2.5 ${
                    allied ? 'border-[#543778] bg-[#161021]' : 'border-[#223042] bg-[#0C1219]'
                  }`}
                >
                  <div className="space-y-1">
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="text-xs font-bold text-white">{house.name}</span>
                      <span className="font-mono-tabular text-[11px] text-[#8C9BAE]">
                        {house.region}
                      </span>
                    </div>
                    <p className="text-[11px] text-[#94A3B8] leading-relaxed">
                      {house.description}
                    </p>
                    <div className="flex flex-wrap gap-x-3 font-mono-tabular text-[11px]">
                      <span className="text-[#4EBA87]">
                        +{house.annualDividend.toLocaleString()} cr/yr
                      </span>
                      <span className="text-[#F0C468]">+{house.annualClout} Clout/yr</span>
                    </div>
                  </div>
                  {allied ? (
                    <div className="font-mono-tabular text-xs font-semibold text-[#D8B4FE]">
                      Sworn House Pact Active
                    </div>
                  ) : (
                    <button
                      type="button"
                      disabled={!canAlly}
                      onClick={() => execute(forgeNobleHouseAlliance(state, house.id))}
                      className="min-h-[44px] px-3 rounded-lg border border-[#6E4899] bg-[#1F1430] text-xs font-semibold text-[#E9D5FF] hover:border-[#A855F7] disabled:opacity-40"
                    >
                      Forge Pact ({house.cloutCost} Clout · {house.creditCost.toLocaleString()} cr)
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
