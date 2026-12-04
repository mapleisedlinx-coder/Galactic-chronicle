import React, { useMemo, useState } from 'react';
import {
  Gavel,
  Package,
  ShieldAlert,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import type { CharacterState, GameCatalog } from '../engine/types';
import {
  abandonSmugglingContract,
  acceptSmugglingContract,
  checkShadowAuctionAccess,
  checkSmugglingContractAccess,
  commitShadowAuctionOutcome,
  ensureFrontierState,
  getAvailableSmugglingContracts,
  getMaxActiveContracts,
  getSeasonalAuctionLot,
  getShadowRelics,
} from '../engine/engine';
import type { DatapadToneKind } from '../engine/sound';

interface SmugglingAndAuctionSectionProps {
  state: CharacterState;
  catalog: GameCatalog;
  onRunExpansion: (
    res: { state: CharacterState; success: boolean; message: string },
    winTone?: DatapadToneKind,
    failTone?: DatapadToneKind
  ) => void;
}

interface LiveAuctionState {
  relicId: string;
  currentBid: number;
  highBidder: 'player' | 'bidder1' | 'bidder2';
  highBidderLabel: string;
  round: number;
  maxRounds: number;
  b1Active: boolean;
  b2Active: boolean;
  bluffUsed: boolean;
  log: string[];
  finished: boolean;
}

export const SmugglingAndAuctionSection: React.FC<SmugglingAndAuctionSectionProps> = ({
  state,
  catalog,
  onRunExpansion,
}) => {
  const frontier = useMemo(() => ensureFrontierState(state), [state]);
  const contracts = useMemo(
    () => getAvailableSmugglingContracts(state, catalog),
    [state, catalog]
  );
  const maxContracts = useMemo(() => getMaxActiveContracts(state, catalog), [state, catalog]);
  const auctionLot = useMemo(() => getSeasonalAuctionLot(state, catalog), [state, catalog]);
  const allRelics = useMemo(() => getShadowRelics(catalog), [catalog]);
  const ownedRelics = useMemo(
    () => allRelics.filter((r) => frontier.ownedRelicIds.includes(r.id)),
    [allRelics, frontier.ownedRelicIds]
  );

  const [liveAuction, setLiveAuction] = useState<LiveAuctionState | null>(null);

  const locked = !state.alive || Boolean(state.prison);
  const ownsShip = (state.ownedStarshipIds ?? []).length > 0;

  const startAuction = () => {
    if (!auctionLot) return;
    setLiveAuction({
      relicId: auctionLot.relic.id,
      currentBid: auctionLot.relic.openingBid,
      highBidder: 'bidder1',
      highBidderLabel: auctionLot.bidders[0].name,
      round: 1,
      maxRounds: 4,
      b1Active: true,
      b2Active: true,
      bluffUsed: false,
      log: [
        `Auctioneer opens bidding on ${auctionLot.relic.name} at ${auctionLot.relic.openingBid.toLocaleString()} cr.`,
        `${auctionLot.bidders[0].name} raises a numbered paddle immediately.`,
      ],
      finished: false,
    });
  };

  const handleAuctionAction = (action: 'raise' | 'bluff' | 'fold') => {
    if (!liveAuction || !auctionLot || liveAuction.finished) return;
    const { relic, bidders } = auctionLot;
    const [b1, b2] = bidders;

    if (action === 'fold') {
      const res = commitShadowAuctionOutcome(state, relic.id, liveAuction.currentBid, false, catalog);
      onRunExpansion(res, 'nav');
      setLiveAuction(null);
      return;
    }

    const increment = action === 'raise' ? 200 : 150;
    const nextPlayerBid = liveAuction.currentBid + increment;
    if (state.credits < nextPlayerBid) {
      onRunExpansion(
        { state, success: false, message: `Need ${nextPlayerBid.toLocaleString()} cr to place that bid.` },
        'alert'
      );
      return;
    }

    const nextLog = [...liveAuction.log];
    let b1Active = liveAuction.b1Active;
    let b2Active = liveAuction.b2Active;
    let currentBid = nextPlayerBid;
    let highBidder: LiveAuctionState['highBidder'] = 'player';
    let highBidderLabel = state.name;
    let bluffUsed = liveAuction.bluffUsed;

    if (action === 'bluff') {
      bluffUsed = true;
      const chaEdge = (state.stats.charisma - 40) * 0.008;
      nextLog.push(`You lock eyes across the hall and tap ${nextPlayerBid.toLocaleString()} cr with syndicate authority.`);
      if (b1Active && Math.random() < b1.bluffSusceptibility + chaEdge) {
        b1Active = false;
        nextLog.push(`${b1.name} hesitates and lowers their paddle.`);
      }
      if (b2Active && Math.random() < b2.bluffSusceptibility + chaEdge) {
        b2Active = false;
        nextLog.push(`${b2.name} shakes their head and withdraws.`);
      }
    } else {
      nextLog.push(`You bid ${nextPlayerBid.toLocaleString()} cr.`);
    }

    const nextRound = liveAuction.round + 1;
    const cap1 = Math.round(relic.maxValuation * (0.72 + b1.aggressiveness * 0.25));
    const cap2 = Math.round(relic.maxValuation * (0.7 + b2.aggressiveness * 0.28));

    // Rival responses if not already at final gavel
    if (nextRound <= liveAuction.maxRounds) {
      if (b1Active && currentBid + 150 <= cap1 && Math.random() < b1.aggressiveness) {
        currentBid += 150;
        highBidder = 'bidder1';
        highBidderLabel = b1.name;
        nextLog.push(`${b1.name} counters cleanly at ${currentBid.toLocaleString()} cr!`);
      } else if (b1Active) {
        b1Active = false;
        nextLog.push(`${b1.name} drops out.`);
      }

      if (
        b2Active &&
        currentBid + 150 <= cap2 &&
        Math.random() < b2.aggressiveness
      ) {
        currentBid += 150;
        highBidder = 'bidder2';
        highBidderLabel = b2.name;
        nextLog.push(`${b2.name} flashes a crisp ${currentBid.toLocaleString()} cr counter-bid!`);
      } else if (b2Active) {
        b2Active = false;
        nextLog.push(`${b2.name} folds their paddle.`);
      }
    }

    const bothOut = !b1Active && !b2Active;
    const finished = bothOut || nextRound > liveAuction.maxRounds;

    if (finished && highBidder === 'player') {
      const res = commitShadowAuctionOutcome(state, relic.id, currentBid, true, catalog);
      onRunExpansion(res, 'victory');
      setLiveAuction(null);
      return;
    }

    if (finished && highBidder !== 'player') {
      const res = commitShadowAuctionOutcome(state, relic.id, currentBid, false, catalog);
      onRunExpansion(res, 'alert');
      setLiveAuction(null);
      return;
    }

    setLiveAuction({
      ...liveAuction,
      currentBid,
      highBidder,
      highBidderLabel,
      round: nextRound,
      b1Active,
      b2Active,
      bluffUsed,
      log: nextLog.slice(-5),
      finished: false,
    });
  };

  return (
    <div className="space-y-4">
      {/* 1. Smuggling & Live Freight Contracts */}
      <section
        id="frontier-smuggling-board"
        data-testid="smuggling-contracts-section"
        className="rounded-2xl border border-[#223042] bg-[#111720] overflow-hidden"
      >
        <div className="px-4 py-3.5 sm:px-5 border-b border-[#1E2937] flex flex-wrap items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <Package className="w-4 h-4 text-[#E0A43E] shrink-0" aria-hidden="true" />
              <h3 className="text-sm sm:text-base font-bold text-white">
                Smuggling &amp; Live Freight Contracts
              </h3>
            </div>
            <p className="text-xs text-[#94A3B8] mt-0.5">
              Payouts scale live with destination Local Market Demand · Deliver via Holomap jump
            </p>
          </div>
          <span className="font-mono-tabular text-[11px] text-[#7DD3FC] whitespace-nowrap">
            Active: {frontier.activeContracts.length}/{maxContracts} · Completed: {frontier.completedContractsCount}
          </span>
        </div>

        <div className="p-4 sm:p-5 space-y-4">
          {frontier.activeContracts.length > 0 && (
            <div className="space-y-2">
              <div className="text-[11px] font-bold uppercase tracking-wider text-[#4EBA87]">
                Loaded in Hold (Jump to Destination to Settle)
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                {frontier.activeContracts.map((c) => (
                  <div
                    key={c.id}
                    className="rounded-xl border border-[#244137] bg-[#0E1A16] p-3 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-white truncate">{c.cargoName}</div>
                      <div className="font-mono-tabular text-[11px] text-[#86EFAC]">
                        To {c.destinationPlanetName} · {c.payoutCredits.toLocaleString()} cr
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onRunExpansion(abandonSmugglingContract(state, c.id), 'alert')}
                      className="min-h-[38px] px-2.5 rounded-lg border border-[#5A2D35] bg-[#201216] text-[11px] font-semibold text-[#F4A6A6] whitespace-nowrap"
                    >
                      Drop
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {contracts.map((c) => {
              const alreadyLoaded = frontier.activeContracts.some((a) => a.id === c.id);
              const contractGate = checkSmugglingContractAccess(state, c.isContraband);
              const needsShip = c.isContraband && !ownsShip;
              const full = frontier.activeContracts.length >= maxContracts;
              const disabled =
                locked || alreadyLoaded || !contractGate.allowed || needsShip || full;

              return (
                <div
                  key={c.id}
                  className="rounded-xl border border-[#253142] bg-[#0D131B] p-3.5 flex flex-col justify-between gap-3"
                >
                  <div className="space-y-1">
                    <div className="flex items-start justify-between gap-2">
                      <span className="text-xs font-bold text-white">{c.cargoName}</span>
                      <span className="font-mono-tabular text-xs font-bold text-[#E0A43E] whitespace-nowrap">
                        {c.payoutCredits.toLocaleString()} cr
                      </span>
                    </div>
                    <div className="font-mono-tabular text-[11px] text-[#94A3B8]">
                      {c.originPlanetName} → <span className="text-white">{c.destinationPlanetName}</span> ·{' '}
                      <span className={c.isContraband ? 'text-[#F4A6A6]' : 'text-[#4EBA87]'}>
                        {c.isContraband ? 'Contraband' : 'Licensed Freight'}
                      </span>
                    </div>
                    <div className="inline-flex items-center gap-1 font-mono-tabular text-[10px] text-[#7DD3FC]">
                      <TrendingUp className="w-3 h-3 shrink-0" aria-hidden="true" />
                      <span>
                        Market Multiplier ×{c.marketMultiplier}
                        {c.heatOnComplete > 0 ? ` · +${c.heatOnComplete} Heat on delivery` : ' · Clean Customs'}
                      </span>
                    </div>
                  </div>

                  <button
                    type="button"
                    data-testid={`accept-contract-${c.templateId}`}
                    disabled={disabled}
                    onClick={() =>
                      onRunExpansion(
                        acceptSmugglingContract(state, c, catalog),
                        c.isContraband ? 'crime' : 'confirm'
                      )
                    }
                    className="min-h-[44px] w-full rounded-lg border border-[#2E4159] bg-[#14202E] px-3 text-xs font-semibold text-[#E6EDF5] hover:border-[#E0A43E] hover:text-[#E0A43E] disabled:opacity-40 whitespace-nowrap"
                  >
                    {alreadyLoaded
                      ? 'Loaded in Hold'
                      : !contractGate.allowed
                        ? `Unlocks Age ${contractGate.minAge}+`
                        : needsShip
                          ? 'Requires Personal Starship'
                          : full
                            ? 'Hold Manifest Full'
                            : 'Sign Manifest & Load'}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 2. Shadow Relic Auction House */}
      <section
        id="frontier-shadow-auction"
        data-testid="shadow-auction-section"
        className="rounded-2xl border border-[#223042] bg-[#111720] overflow-hidden"
      >
        <div className="px-4 py-3.5 sm:px-5 border-b border-[#1E2937] flex flex-wrap items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <Gavel className="w-4 h-4 text-[#C084FC] shrink-0" aria-hidden="true" />
              <h3 className="text-sm sm:text-base font-bold text-white">
                Shadow Market Relic Auction
              </h3>
            </div>
            <p className="text-xs text-[#94A3B8] mt-0.5">
              Outbid syndicate proxies for rare Star Wars relics granting permanent bonuses &amp; Legacy prestige
            </p>
          </div>
          <span className="font-mono-tabular text-[11px] text-[#D8B4FE] whitespace-nowrap">
            Vault: {ownedRelics.length}/{allRelics.length} Relics
          </span>
        </div>

        <div className="p-4 sm:p-5 space-y-4">
          {auctionLot ? (
            liveAuction ? (
              <div
                data-testid="live-auction-room"
                className="rounded-xl border border-[#4C2F66] bg-[#140F1C] p-4 space-y-3"
              >
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <div>
                    <div className="text-xs font-mono-tabular text-[#D8B4FE]">
                      Round {liveAuction.round}/{liveAuction.maxRounds} · Active Lot
                    </div>
                    <h4 className="text-sm font-bold text-white">{auctionLot.relic.name}</h4>
                  </div>
                  <div className="text-right font-mono-tabular">
                    <div className="text-[11px] text-[#94A3B8]">
                      High Bidder: {liveAuction.highBidderLabel}
                    </div>
                    <div className="text-base font-bold text-[#E0A43E]">
                      {liveAuction.currentBid.toLocaleString()} cr
                    </div>
                  </div>
                </div>

                <div className="rounded-lg border border-[#2C203B] bg-[#0D0A12] p-3 space-y-1 text-xs text-[#D5E0EC]">
                  {liveAuction.log.map((line, i) => (
                    <div key={i}>{line}</div>
                  ))}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <button
                    type="button"
                    data-testid="auction-raise-btn"
                    disabled={state.credits < liveAuction.currentBid + 200}
                    onClick={() => handleAuctionAction('raise')}
                    className="min-h-[44px] rounded-lg bg-[#E0A43E] text-xs font-bold text-[#0B0F14] hover:bg-[#EBBA61] disabled:opacity-40 whitespace-nowrap"
                  >
                    Bid {(liveAuction.currentBid + 200).toLocaleString()} cr
                  </button>
                  <button
                    type="button"
                    data-testid="auction-bluff-btn"
                    disabled={liveAuction.bluffUsed || state.credits < liveAuction.currentBid + 150}
                    onClick={() => handleAuctionAction('bluff')}
                    className="min-h-[44px] rounded-lg border border-[#8B5CF6] bg-[#211536] text-xs font-semibold text-[#E9D5FF] hover:border-[#C084FC] disabled:opacity-40 whitespace-nowrap"
                  >
                    {liveAuction.bluffUsed
                      ? 'Bluff Used'
                      : `Syndicate Bluff (${(liveAuction.currentBid + 150).toLocaleString()} cr)`}
                  </button>
                  <button
                    type="button"
                    data-testid="auction-fold-btn"
                    onClick={() => handleAuctionAction('fold')}
                    className="min-h-[44px] rounded-lg border border-[#3B4B61] bg-[#111720] text-xs font-semibold text-[#CBD5E1] hover:text-white whitespace-nowrap"
                  >
                    Step Back
                  </button>
                </div>
              </div>
            ) : (
              <div className="rounded-xl border border-[#29374B] bg-[#0D131B] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-1 min-w-0">
                  <div className="font-mono-tabular text-[11px] text-[#D8B4FE]">
                    Featured Lot · {auctionLot.relic.eraTag} · Opening {auctionLot.relic.openingBid.toLocaleString()} cr
                  </div>
                  <div className="text-sm font-bold text-white">{auctionLot.relic.name}</div>
                  <p className="text-xs text-[#A5B4C6] leading-relaxed">{auctionLot.relic.lore}</p>
                  <div className="font-mono-tabular text-[11px] text-[#4EBA87]">
                    {auctionLot.relic.bonusSummary} · Rivals: {auctionLot.bidders[0].name} &amp;{' '}
                    {auctionLot.bidders[1].name}
                  </div>
                </div>
                <button
                  type="button"
                  data-testid="enter-shadow-auction-btn"
                  disabled={
                    locked ||
                    !checkShadowAuctionAccess(state.age).allowed ||
                    auctionLot.alreadyParticipatedThisYear ||
                    state.credits < auctionLot.relic.openingBid + 200
                  }
                  onClick={startAuction}
                  className="min-h-[44px] px-4 rounded-lg bg-[#E0A43E] text-xs font-bold text-[#0B0F14] hover:bg-[#EBBA61] disabled:opacity-40 whitespace-nowrap shrink-0"
                >
                  {!checkShadowAuctionAccess(state.age).allowed
                    ? `Unlocks Age ${checkShadowAuctionAccess(state.age).minAge}+`
                    : auctionLot.alreadyParticipatedThisYear
                      ? 'Auction Closed This Year'
                      : state.credits < auctionLot.relic.openingBid + 200
                        ? `Need ${(auctionLot.relic.openingBid + 200).toLocaleString()} cr`
                        : 'Enter Auction Room'}
                </button>
              </div>
            )
          ) : (
            <div className="text-xs text-[#4EBA87] inline-flex items-center gap-1.5">
              <Sparkles className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>You have collected every legendary relic in the Shadow Market Vault!</span>
            </div>
          )}

          {ownedRelics.length > 0 && (
            <div className="pt-2 border-t border-[#1E2937] space-y-2">
              <div className="text-[11px] font-bold uppercase tracking-wider text-[#94A3B8]">
                Your Vaulted Star Wars Relics
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {ownedRelics.map((r) => (
                  <div
                    key={r.id}
                    className="rounded-lg border border-[#2D3D52] bg-[#0E1520] px-3 py-2"
                  >
                    <div className="text-xs font-bold text-[#F5C96B]">{r.name}</div>
                    <div className="font-mono-tabular text-[10px] text-[#94A3B8]">
                      {r.eraTag} · {r.bonusSummary}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {!ownsShip && (
            <div className="inline-flex items-center gap-1.5 text-[11px] text-[#94A3B8]">
              <ShieldAlert className="w-3.5 h-3.5 text-[#E0A43E] shrink-0" aria-hidden="true" />
              <span>Tip: Own any personal starship to unlock high-payout Contraband smuggling contracts.</span>
            </div>
          )}
        </div>
      </section>
    </div>
  );
};
