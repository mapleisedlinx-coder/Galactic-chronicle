import React, { useMemo, useState } from 'react';
import {
  Building2,
  Crown,
  Landmark,
  ScrollText,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import type { CharacterState, GameCatalog } from '../engine/types';
import {
  ANCESTRAL_SEAT_TIERS,
  COMMERCIAL_CHARTERS,
  NOBLE_HOUSES,
  SUBSIDIARY_TARGETS,
  backSenateCandidate,
  designateAncestralSeat,
  enactCommercialCharter,
  ensureTycoonEmpireState,
  forgeNobleHouseAlliance,
  getConsortiumValuation,
  hostDynasticGala,
  launchConsortiumIpo,
  launchSubsidiaryAcquisition,
  upgradeAncestralSeat,
} from '../engine/simulation/tycoonEmpire';
import { playDatapadTone } from '../engine/sound';
import type { ExpansionCommitFn } from './ExpansionPanels';

type ConsortiumLens = 'consortium' | 'estate' | 'politics';

interface ConsortiumDeskProps {
  state: CharacterState;
  catalog: GameCatalog;
  commit: ExpansionCommitFn;
}

export const ConsortiumDesk: React.FC<ConsortiumDeskProps> = ({
  state,
  catalog,
  commit,
}) => {
  const [lens, setLens] = useState<ConsortiumLens>('consortium');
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

  const execute = (
    res: { state: CharacterState; success: boolean; message: string },
    tone: 'tycoon_deal' | 'jackpot' | 'confirm' = 'tycoon_deal'
  ) => {
    setNotice(res.message);
    if (!res.success) {
      playDatapadTone('alert');
      return;
    }
    playDatapadTone(tone);
    commit(res.state, res.message, tone === 'jackpot' ? 'victory' : 'credits');
  };

  return (
    <section
      data-testid="consortium-desk"
      aria-label="Galactic Consortium and Dynasty Politics"
      className="rounded-2xl border border-[#E0A43E]/30 bg-[#0C121C]/95 p-4 sm:p-5 space-y-4"
    >
      {/* Executive Header & Valuation Strip */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 border-b border-white/[0.08] pb-3.5">
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-[#F0C468]">
            <Building2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>Golden Consortium</span>
            {empire.ipoPublic && (
              <span className="text-[#4EBA87]">· Publicly Traded (+24% Dividends)</span>
            )}
          </div>
          <h3 className="text-base sm:text-lg font-bold text-[#F5F8FC] truncate mt-0.5">
            {empire.consortiumName}
          </h3>
        </div>

        <div className="grid grid-cols-2 sm:flex sm:items-center gap-x-5 gap-y-2 text-xs">
          <div>
            <div className="text-[10px] uppercase tracking-wider text-[#8FA0B5]">Valuation</div>
            <div className="font-mono-tabular font-bold text-[#F5F8FC]" data-testid="consortium-valuation">
              {valuation.totalValuation.toLocaleString()} cr
            </div>
          </div>
          <div>
            <div className="text-[10px] uppercase tracking-wider text-[#8FA0B5]">Dividends</div>
            <div className="font-mono-tabular font-bold text-[#4EBA87]">
              +{valuation.annualDividend.toLocaleString()} cr/yr
            </div>
          </div>
          <div>
            <div className="text-[10px] uppercase tracking-wider text-[#8FA0B5]">House Clout</div>
            <div className="font-mono-tabular font-bold text-[#F0C468]" data-testid="house-clout-value">
              {empire.houseClout.toLocaleString()}
              {valuation.annualCloutYield > 0 ? ` (+${valuation.annualCloutYield}/yr)` : ''}
            </div>
          </div>
          <div>
            <div className="text-[10px] uppercase tracking-wider text-[#8FA0B5]">Tax Shelter</div>
            <div className="font-mono-tabular font-bold text-[#7DD3FC]">
              -{Math.round(valuation.taxReliefPct * 100)}%
            </div>
          </div>
        </div>
      </div>

      {/* 3-Lens Segmented Control */}
      <div
        role="tablist"
        aria-label="Consortium views"
        className="grid grid-cols-3 gap-1.5 rounded-xl bg-[#070B12] p-1 border border-white/[0.06]"
      >
        {(
          [
            { id: 'consortium', label: 'Consortium & M&A', Icon: TrendingUp },
            { id: 'estate', label: 'Ancestral Estate', Icon: Crown },
            { id: 'politics', label: 'Dynasty Politics', Icon: Landmark },
          ] as const
        ).map(({ id, label, Icon }) => {
          const active = lens === id;
          return (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={active}
              data-testid={`consortium-tab-${id}`}
              onClick={() => {
                setLens(id);
                setNotice(null);
              }}
              className={`min-h-[38px] px-2.5 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors ${
                active
                  ? 'bg-[#1A2434] text-[#FDE68A] border border-[#E0A43E]/50'
                  : 'text-[#8FA0B5] hover:text-[#E6EDF5] border border-transparent'
              }`}
            >
              <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span className="truncate">{label}</span>
            </button>
          );
        })}
      </div>

      {notice && (
        <div
          role="status"
          className="rounded-lg border border-[#E0A43E]/30 bg-[#141A24] px-3 py-2 text-xs text-[#F5F8FC]"
        >
          {notice}
        </div>
      )}

      {/* LENS 1: Consortium Acquisitions & Galactic IPO */}
      {lens === 'consortium' && (
        <div className="space-y-3.5">
          {/* IPO Action Row */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-white/[0.08] bg-[#0A0F18] px-3.5 py-3">
            <div className="min-w-0 space-y-0.5">
              <div className="flex items-center gap-1.5 text-xs font-bold text-[#F5F8FC]">
                <Sparkles className="w-3.5 h-3.5 text-[#F0C468] shrink-0" aria-hidden="true" />
                <span>
                  {empire.ipoPublic
                    ? `Public IPO Completed (${empire.ipoYear ? `${empire.ipoYear}` : 'Listed'})`
                    : 'Core Exchange Public Offering (IPO)'}
                </span>
              </div>
              <p className="text-[11px] text-[#9BB0C6]">
                {empire.ipoPublic
                  ? 'All subsidiary dividends receive a permanent +24% public multiplier and +6 House Clout/yr.'
                  : valuation.ipoEligible
                    ? `Ready to ring the Core bell: raise +${valuation.ipoPayoutPreview.toLocaleString()} cr immediately and boost all subsidiary payouts +24%.`
                    : 'Acquire 2 subsidiaries (or reach 90,000 cr in corporate equity) to unlock a Galactic IPO.'}
              </p>
            </div>
            <button
              type="button"
              data-testid="launch-ipo-btn"
              disabled={empire.ipoPublic || !valuation.ipoEligible}
              onClick={() => execute(launchConsortiumIpo(state, catalog), 'jackpot')}
              className={`shrink-0 min-h-[38px] px-3.5 rounded-lg border text-xs font-bold whitespace-nowrap transition-colors ${
                empire.ipoPublic
                  ? 'border-[#4EBA87]/35 bg-[#0F241B] text-[#6EE7B7] cursor-default'
                  : valuation.ipoEligible
                    ? 'border-[#E0A43E] bg-[#2B1F09] text-[#FEF08A] hover:brightness-110'
                    : 'border-white/10 bg-[#0D131D] text-[#697B91] cursor-not-allowed'
              }`}
            >
              {empire.ipoPublic
                ? 'Listed on Exchange'
                : `Launch IPO (+${valuation.ipoPayoutPreview.toLocaleString()} cr)`}
            </button>
          </div>

          {/* 6 Subsidiary M&A Targets */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {SUBSIDIARY_TARGETS.map((target) => {
              const owned = empire.acquiredSubsidiaryIds.includes(target.id);
              const canFriendly = !owned && state.credits >= target.buyoutCost;
              const canHostile = !owned && state.credits >= target.hostileCost;
              return (
                <div
                  key={target.id}
                  data-testid={`subsidiary-card-${target.id}`}
                  className={`rounded-xl border p-3 flex flex-col justify-between gap-2.5 ${
                    owned
                      ? 'border-[#4EBA87]/40 bg-[#0C1C16]/75'
                      : 'border-white/[0.08] bg-[#0A0F18]'
                  }`}
                >
                  <div className="space-y-1">
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="text-xs font-bold text-[#F5F8FC] leading-snug">
                        {target.name}
                      </span>
                      <span className="text-[10px] font-medium text-[#8FA0B5] shrink-0">
                        {target.sector}
                      </span>
                    </div>
                    <p className="text-[11px] text-[#9BB0C6] leading-snug">
                      {target.summary}
                    </p>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 pt-0.5 font-mono-tabular text-[11px]">
                      <span className="text-[#4EBA87] font-semibold">
                        +{target.annualDividend.toLocaleString()} cr/yr
                      </span>
                      <span className="text-[#F0C468]">
                        +{target.cloutPerYear} Clout/yr
                      </span>
                      <span className="text-[#8FA0B5]">
                        Value {target.valuationWeight.toLocaleString()} cr
                      </span>
                    </div>
                  </div>

                  {owned ? (
                    <div className="text-[11px] font-semibold text-[#6EE7B7]">
                      Controlled Subsidiary · Paying Annual Dividends
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 gap-1.5 pt-1">
                      <button
                        type="button"
                        disabled={!canFriendly}
                        title={`Friendly buyout: ${target.buyoutCost.toLocaleString()} cr`}
                        onClick={() =>
                          execute(launchSubsidiaryAcquisition(state, target.id, 'friendly'))
                        }
                        className={`min-h-[34px] px-2 rounded-lg border text-[11px] font-semibold whitespace-nowrap transition-colors ${
                          canFriendly
                            ? 'border-[#4EBA87]/60 bg-[#10261D] text-[#D1FAE5] hover:brightness-110'
                            : 'border-white/10 bg-[#0D131D] text-[#66778C] cursor-not-allowed'
                        }`}
                      >
                        Buyout {Math.round(target.buyoutCost / 1000)}k cr
                      </button>
                      <button
                        type="button"
                        disabled={!canHostile}
                        title={`Hostile takeover: ${target.hostileCost.toLocaleString()} cr (+8 Galactic Heat, +2 bonus Clout)`}
                        onClick={() =>
                          execute(launchSubsidiaryAcquisition(state, target.id, 'hostile'))
                        }
                        className={`min-h-[34px] px-2 rounded-lg border text-[11px] font-semibold whitespace-nowrap transition-colors ${
                          canHostile
                            ? 'border-[#F59E0B]/60 bg-[#261A0A] text-[#FDE68A] hover:brightness-110'
                            : 'border-white/10 bg-[#0D131D] text-[#66778C] cursor-not-allowed'
                        }`}
                      >
                        Hostile {Math.round(target.hostileCost / 1000)}k cr
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* LENS 2: Ancestral Estate Seat & Dynastic Galas */}
      {lens === 'estate' && (
        <div className="space-y-3.5">
          {activeSeatProp ? (
            <div className="rounded-xl border border-[#E0A43E]/35 bg-[#121620] p-3.5 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <div className="text-[10px] uppercase tracking-wider text-[#F0C468] font-semibold">
                    Ancestral House Seat · Tier {empire.ancestralSeatTier} of 4
                  </div>
                  <div className="text-sm font-bold text-[#F5F8FC] mt-0.5">
                    {activeSeatProp.name} — {currentSeatTierDef?.name ?? 'Civic Villa'}
                  </div>
                  <div className="text-[11px] text-[#9BB0C6] mt-0.5">
                    {activeSeatProp.planetName} · +{currentSeatTierDef?.annualClout ?? 0} Clout/yr · -
                    {Math.round((currentSeatTierDef?.taxReliefPct ?? 0) * 100)}% tax drag · +
                    {currentSeatTierDef?.annualMorale ?? 0} Morale/yr
                  </div>
                </div>

                {nextSeatTierDef ? (
                  <button
                    type="button"
                    data-testid="upgrade-seat-btn"
                    disabled={state.credits < nextSeatTierDef.upgradeCost}
                    onClick={() => execute(upgradeAncestralSeat(state))}
                    className={`shrink-0 min-h-[38px] px-3.5 rounded-lg border text-xs font-bold whitespace-nowrap transition-colors ${
                      state.credits >= nextSeatTierDef.upgradeCost
                        ? 'border-[#E0A43E] bg-[#2B1F09] text-[#FEF08A] hover:brightness-110'
                        : 'border-white/10 bg-[#0D131D] text-[#697B91] cursor-not-allowed'
                    }`}
                  >
                    Upgrade to {nextSeatTierDef.name} ({nextSeatTierDef.upgradeCost.toLocaleString()} cr)
                  </button>
                ) : (
                  <span className="text-xs font-semibold text-[#F0C468]">
                    Sovereign Spire Complete
                  </span>
                )}
              </div>

              {/* Annual Dynastic Gala */}
              <div className="border-t border-white/[0.08] pt-3 space-y-2">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-xs font-bold text-[#F5F8FC]">
                    Annual Dynastic Gala
                  </span>
                  <span className="font-mono-tabular text-[11px] text-[#8FA0B5]">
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
                        hint: 'Net cashflow & consortium deals',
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
                    const canHost = !galaAlreadyHosted && state.credits >= galaCost;
                    return (
                      <button
                        key={g.focus}
                        type="button"
                        disabled={!canHost}
                        onClick={() => execute(hostDynasticGala(state, g.focus))}
                        className={`min-h-[44px] px-3 py-2 rounded-lg border text-left transition-colors ${
                          canHost
                            ? 'border-white/15 bg-[#0A0F18] hover:border-[#E0A43E]/60 text-[#F5F8FC]'
                            : 'border-white/[0.06] bg-[#0A0E15] text-[#66778C] cursor-not-allowed'
                        }`}
                      >
                        <div className="text-xs font-semibold">{g.label}</div>
                        <div className="text-[10px] text-[#8FA0B5] mt-0.5">{g.hint}</div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          ) : (
            <div className="rounded-xl border border-white/[0.08] bg-[#0A0F18] p-3.5 text-xs text-[#9BB0C6]">
              {properties.length > 0
                ? 'Choose any property below to crown it as your Ancestral House Seat—unlocking annual House Clout, sector tax relief, and Dynastic Galas.'
                : 'Purchase or lease a residence in Real Estate below to designate your Ancestral House Seat.'}
            </div>
          )}

          {properties.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {properties.map((prop) => {
                const isSeat = prop.id === empire.ancestralSeatPropertyId;
                return (
                  <div
                    key={prop.id}
                    className="flex items-center justify-between gap-2 rounded-xl border border-white/[0.08] bg-[#0A0F18] px-3 py-2.5"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-[#F5F8FC] truncate">
                        {prop.name}
                      </div>
                      <div className="text-[11px] text-[#8FA0B5]">
                        {prop.planetName} · {prop.purchaseValue.toLocaleString()} cr
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={isSeat}
                      onClick={() => execute(designateAncestralSeat(state, prop.id))}
                      className={`shrink-0 min-h-[32px] px-2.5 rounded-lg border text-[11px] font-semibold ${
                        isSeat
                          ? 'border-[#E0A43E]/40 bg-[#201809] text-[#F0C468] cursor-default'
                          : 'border-white/15 bg-[#121A27] text-[#E6EDF5] hover:border-[#E0A43E]/60'
                      }`}
                    >
                      {isSeat ? 'House Seat' : 'Set House Seat'}
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* LENS 3: Dynasty Politics (Senate Backing, Commercial Charters, Noble Houses) */}
      {lens === 'politics' && (
        <div className="space-y-4">
          {/* Quick Senate Patronage */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-white/[0.08] bg-[#0A0F18] px-3.5 py-3">
            <div>
              <div className="text-xs font-bold text-[#F5F8FC]">
                Back Allied Senate Delegate
                {empire.backedCandidatesCount > 0 && (
                  <span className="font-normal text-[#8FA0B5]">
                    {' '}· {empire.backedCandidatesCount} backed
                  </span>
                )}
              </div>
              <p className="text-[11px] text-[#9BB0C6] mt-0.5">
                Convert wealth into immediate political leverage: +7 House Clout, +10 faction standing, and +8 career merit.
              </p>
            </div>
            <button
              type="button"
              data-testid="back-senate-btn"
              disabled={state.credits < 4500}
              onClick={() => execute(backSenateCandidate(state))}
              className={`shrink-0 min-h-[36px] px-3.5 rounded-lg border text-xs font-bold whitespace-nowrap transition-colors ${
                state.credits >= 4500
                  ? 'border-[#E0A43E]/70 bg-[#251B09] text-[#FDE68A] hover:brightness-110'
                  : 'border-white/10 bg-[#0D131D] text-[#66778C] cursor-not-allowed'
              }`}
            >
              Back Candidate (4,500 cr)
            </button>
          </div>

          {/* Commercial Charters */}
          <div className="space-y-2">
            <div className="flex items-center gap-1.5 text-xs font-bold text-[#E6EDF5]">
              <ScrollText className="w-3.5 h-3.5 text-[#7DD3FC]" aria-hidden="true" />
              <span>Commercial Charters</span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
              {COMMERCIAL_CHARTERS.map((ch) => {
                const enacted = empire.enactedCharterIds.includes(ch.id);
                const canEnact =
                  !enacted &&
                  empire.houseClout >= ch.cloutCost &&
                  state.credits >= ch.creditCost;
                return (
                  <div
                    key={ch.id}
                    className={`rounded-xl border p-3 flex flex-col justify-between gap-2 ${
                      enacted
                        ? 'border-[#7DD3FC]/40 bg-[#0D1B2A]/75'
                        : 'border-white/[0.08] bg-[#0A0F18]'
                    }`}
                  >
                    <div className="space-y-1">
                      <div className="text-xs font-bold text-[#F5F8FC]">{ch.name}</div>
                      <p className="text-[11px] text-[#9BB0C6] leading-snug">{ch.description}</p>
                      <div className="flex flex-wrap gap-x-3 font-mono-tabular text-[11px]">
                        <span className="text-[#4EBA87]">
                          +{ch.annualDividendBonus.toLocaleString()} cr/yr
                        </span>
                        <span className="text-[#7DD3FC]">
                          -{Math.round(ch.taxReliefPct * 100)}% tax
                        </span>
                        <span className="text-[#F0C468]">+{ch.repBonus} rep</span>
                      </div>
                    </div>
                    {enacted ? (
                      <div className="text-[11px] font-semibold text-[#7DD3FC]">
                        Enacted Charter · Inherited by Heirs
                      </div>
                    ) : (
                      <button
                        type="button"
                        disabled={!canEnact}
                        onClick={() => execute(enactCommercialCharter(state, ch.id))}
                        className={`min-h-[34px] px-3 rounded-lg border text-[11px] font-semibold transition-colors ${
                          canEnact
                            ? 'border-[#7DD3FC]/60 bg-[#102438] text-[#E0F2FE] hover:brightness-110'
                            : 'border-white/10 bg-[#0D131D] text-[#66778C] cursor-not-allowed'
                        }`}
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
          <div className="space-y-2">
            <div className="flex items-center gap-1.5 text-xs font-bold text-[#E6EDF5]">
              <Crown className="w-3.5 h-3.5 text-[#F0C468]" aria-hidden="true" />
              <span>Noble House Alliances</span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
              {NOBLE_HOUSES.map((house) => {
                const allied = empire.alliedHouseIds.includes(house.id);
                const canAlly =
                  !allied &&
                  empire.houseClout >= house.cloutCost &&
                  state.credits >= house.creditCost;
                return (
                  <div
                    key={house.id}
                    className={`rounded-xl border p-3 flex flex-col justify-between gap-2 ${
                      allied
                        ? 'border-[#C084FC]/45 bg-[#191026]/75'
                        : 'border-white/[0.08] bg-[#0A0F18]'
                    }`}
                  >
                    <div className="space-y-1">
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="text-xs font-bold text-[#F5F8FC]">{house.name}</span>
                        <span className="text-[10px] text-[#8FA0B5]">{house.region}</span>
                      </div>
                      <p className="text-[11px] text-[#9BB0C6] leading-snug">{house.description}</p>
                      <div className="flex flex-wrap gap-x-3 font-mono-tabular text-[11px]">
                        <span className="text-[#4EBA87]">
                          +{house.annualDividend.toLocaleString()} cr/yr
                        </span>
                        <span className="text-[#F0C468]">+{house.annualClout} Clout/yr</span>
                      </div>
                    </div>
                    {allied ? (
                      <div className="text-[11px] font-semibold text-[#D8B4FE]">
                        Sworn House Pact Active
                      </div>
                    ) : (
                      <button
                        type="button"
                        disabled={!canAlly}
                        onClick={() => execute(forgeNobleHouseAlliance(state, house.id))}
                        className={`min-h-[34px] px-3 rounded-lg border text-[11px] font-semibold transition-colors ${
                          canAlly
                            ? 'border-[#C084FC]/60 bg-[#231538] text-[#F3E8FF] hover:brightness-110'
                            : 'border-white/10 bg-[#0D131D] text-[#66778C] cursor-not-allowed'
                        }`}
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
      )}
    </section>
  );
};
