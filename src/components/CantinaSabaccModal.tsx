import React, { useEffect, useMemo, useState } from 'react';
import { Dices, Ear, EyeOff, Lock, RotateCcw, Sparkles, X } from 'lucide-react';
import type { CharacterState, SabaccCard, SabaccTableSession } from '../engine/types';
import { checkCantinaRumorAccess, checkSabaccAccess } from '../engine/ageAndRoleGates';
import {
  buyCantinaRumor,
  commitSabaccOutcome,
  createSabaccSession,
  ensureGalacticExpansionState,
  EXPANSION_CATALOG,
  getSabaccHandTotal,
  stepSabaccAction,
} from '../engine/galacticExpansion';
import { playDatapadTone } from '../engine/sound';

interface CantinaSabaccModalProps {
  open: boolean;
  state: CharacterState;
  onCommitState: (nextState: CharacterState, toastMsg?: string) => void;
  onClose: () => void;
}

const SabaccCardTile: React.FC<{ card: SabaccCard; hidden?: boolean }> = ({ card, hidden }) => {
  if (hidden) {
    return (
      <div className="w-16 h-22 sm:w-20 sm:h-26 rounded-xl border border-[#2D4059] bg-[#131C2B] flex flex-col items-center justify-center font-mono-tabular text-xs text-[#475569]">
        <span>?</span>
        <span className="text-[10px] mt-1">SPIKE</span>
      </div>
    );
  }
  const isPos = card.value > 0;
  const isZero = card.value === 0;
  return (
    <div
      className={`w-16 h-22 sm:w-20 sm:h-26 rounded-xl border px-2 py-2 flex flex-col items-center justify-between font-mono-tabular transition-transform duration-150 ${
        isZero
          ? 'border-[#E0A43E] bg-[#241B0D] text-[#FDE68A]'
          : isPos
            ? 'border-[#4EBA87]/70 bg-[#0E241C] text-[#86EFAC]'
            : 'border-[#F87171]/70 bg-[#261117] text-[#FCA5A5]'
      }`}
    >
      <span className="text-[10px] opacity-80">{card.suit}</span>
      <span className="text-lg sm:text-xl font-bold">
        {card.value > 0 ? `+${card.value}` : card.value}
      </span>
      <span className="text-[10px] opacity-75">
        {isZero ? 'SYLOP' : isPos ? 'POS' : 'NEG'}
      </span>
    </div>
  );
};

export const CantinaSabaccModal: React.FC<CantinaSabaccModalProps> = ({
  open,
  state,
  onCommitState,
  onClose,
}) => {
  const [tab, setTab] = useState<'sabacc' | 'rumors'>('sabacc');
  const [selectedStakeId, setSelectedStakeId] = useState<string>(
    EXPANSION_CATALOG.sabaccStakes[0].id
  );
  const [session, setSession] = useState<SabaccTableSession | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const exp = useMemo(() => ensureGalacticExpansionState(state), [state]);
  const sabaccGate = useMemo(() => checkSabaccAccess(state), [state]);
  const rumorGate = useMemo(() => checkCantinaRumorAccess(state), [state]);

  useEffect(() => {
    if (!open) {
      setSession(null);
      setNotice(null);
    }
  }, [open, state.id]);

  if (!open) return null;

  const selectedStake =
    EXPANSION_CATALOG.sabaccStakes.find((s) => s.id === selectedStakeId) ??
    EXPANSION_CATALOG.sabaccStakes[0];

  const handleDeal = () => {
    if (!sabaccGate.allowed) {
      playDatapadTone('alert');
      setNotice(sabaccGate.reason);
      return;
    }
    if (state.credits < selectedStake.wager) {
      playDatapadTone('alert');
      setNotice(`Need at least ${selectedStake.wager.toLocaleString()} cr to sit at this table.`);
      return;
    }
    playDatapadTone('confirm');
    setNotice(null);
    setSession(createSabaccSession(selectedStake.id));
  };

  const handleAction = (action: 'draw' | 'swap' | 'stand' | 'cheat') => {
    if (!session || session.phase !== 'playing') return;
    const next = stepSabaccAction(session, action, state.stats.charisma);
    setSession(next);

    if (next.phase === 'showdown') {
      const committed = commitSabaccOutcome(state, next);
      playDatapadTone(next.outcome === 'win' ? 'victory' : 'alert');
      onCommitState(committed.state, committed.message);
    } else {
      playDatapadTone(next.shiftTriggered ? 'alert' : 'nav');
    }
  };

  const handleBuyRumor = (rumorId: string) => {
    const res = buyCantinaRumor(state, rumorId);
    setNotice(res.message);
    if (res.success) {
      playDatapadTone('victory');
      onCommitState(res.state, res.message);
    } else {
      playDatapadTone('alert');
    }
  };

  const playerTotal = session ? getSabaccHandTotal(session.playerHand) : 0;
  const opponentTotal = session ? getSabaccHandTotal(session.opponentHand) : 0;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Cantina Sabacc Table and Rumor Broker"
      data-testid="cantina-sabacc-modal"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#04070C]/90 sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-2xl max-h-[93dvh] flex flex-col rounded-t-3xl sm:rounded-2xl border border-[#243449] bg-[#0B111A] text-white overflow-hidden">
        {/* Header */}
        <header className="shrink-0 border-b border-[#1C2736] bg-[#0F1622] px-4 py-3.5 sm:px-5 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="font-mono-tabular text-[11px] text-[#94A3B8]">
              Cantina Lounge · {state.credits.toLocaleString()} cr · Sabacc Wins: {exp.sabaccHandsWon}
            </div>
            <h2 className="text-base sm:text-lg font-semibold text-white truncate">
              Corellian Spike Sabacc &amp; Rumor Broker
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Cantina Lounge"
            className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-lg border border-[#243449] bg-[#101824] text-[#94A3B8] hover:text-white"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </header>

        {/* Tabs */}
        <div className="shrink-0 px-4 py-3 sm:px-5 border-b border-[#182230] flex items-center gap-2">
          <button
            type="button"
            data-testid="cantina-tab-sabacc"
            onClick={() => {
              playDatapadTone('nav');
              setTab('sabacc');
            }}
            className={`min-h-[40px] px-3.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 ${
              tab === 'sabacc'
                ? 'bg-[#E0A43E] text-[#0B0F14]'
                : 'border border-[#233246] bg-[#101824] text-[#9FB0C3]'
            }`}
          >
            <Dices className="w-3.5 h-3.5" aria-hidden="true" />
            Sabacc Table
          </button>
          <button
            type="button"
            data-testid="cantina-tab-rumors"
            onClick={() => {
              playDatapadTone('nav');
              setTab('rumors');
            }}
            className={`min-h-[40px] px-3.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 ${
              tab === 'rumors'
                ? 'bg-[#38BDF8] text-[#06121C]'
                : 'border border-[#233246] bg-[#101824] text-[#9FB0C3]'
            }`}
          >
            <Ear className="w-3.5 h-3.5" aria-hidden="true" />
            Rumor Broker ({exp.activeRumors.filter((r) => !r.consumed).length} Active)
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 min-h-0 max-h-[calc(93dvh-8.5rem)] overflow-y-auto overscroll-y-contain touch-pan-y px-4 py-4 sm:px-5 space-y-4">
          {notice && (
            <div className="rounded-lg border border-[#2B435E] bg-[#101C2B] px-3.5 py-2.5 text-xs text-[#CBD5E1]">
              {notice}
            </div>
          )}

          {tab === 'sabacc' && !session && (
            <div className="space-y-4">
              {!sabaccGate.allowed && (
                <div
                  data-testid="sabacc-locked-banner"
                  className="rounded-lg border border-[#7F2929] bg-[#211116] px-3.5 py-2.5 text-xs text-[#FCA5A5] flex items-start gap-2"
                >
                  <Lock className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{sabaccGate.reason}</span>
                </div>
              )}

              <div className="rounded-xl border border-[#1E2C3E] bg-[#101824] p-4 space-y-2">
                <div className="text-sm font-semibold text-white">House Rules — Corellian Spike</div>
                <p className="text-xs text-[#CBD5E1] leading-relaxed">
                  Combine positive (green) and negative (red) cards to finish as close to{' '}
                  <strong className="text-[#E0A43E]">0 (Pure Sabacc)</strong> as possible over 3 turns.
                  Watch out for random <strong>Sabacc Shift Dice</strong> scrambling every hand mid-round—or risk slipping a hidden <strong>Skifter</strong> card up your sleeve.
                </p>
              </div>

              <div className="space-y-2">
                <div className="text-xs font-semibold text-[#94A3B8]">Select Table Stakes</div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {EXPANSION_CATALOG.sabaccStakes.map((stake) => {
                    const active = selectedStakeId === stake.id;
                    const affordable = state.credits >= stake.wager;
                    return (
                      <button
                        key={stake.id}
                        type="button"
                        data-testid={`sabacc-stake-${stake.id}`}
                        onClick={() => setSelectedStakeId(stake.id)}
                        className={`min-h-[56px] p-3 rounded-xl border text-left transition-colors ${
                          active
                            ? 'border-[#E0A43E] bg-[#1C180E]'
                            : 'border-[#233246] bg-[#101824] hover:border-[#3B526E]'
                        } ${!affordable ? 'opacity-55' : ''}`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-white">{stake.label}</span>
                          <span className="font-mono-tabular text-xs font-bold text-[#E0A43E]">
                            {stake.wager.toLocaleString()} cr
                          </span>
                        </div>
                        <div className="font-mono-tabular text-[11px] text-[#94A3B8] mt-0.5">
                          vs {stake.opponentTitle}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <button
                type="button"
                data-testid="sabacc-deal-btn"
                disabled={!sabaccGate.allowed || state.credits < selectedStake.wager}
                onClick={handleDeal}
                className="min-h-[48px] w-full rounded-xl bg-[#E0A43E] text-[#0B0F14] text-sm font-bold hover:bg-[#EBBA61] disabled:bg-[#192330] disabled:text-[#64748B] disabled:cursor-not-allowed"
              >
                {!sabaccGate.allowed
                  ? `Locked · Requires Age ${sabaccGate.minAge ?? 18}+`
                  : `Ante ${selectedStake.wager.toLocaleString()} cr & Deal Cards`}
              </button>
            </div>
          )}

          {tab === 'sabacc' && session && (
            <div data-testid="sabacc-active-table" className="space-y-4">
              {/* Opponent Zone */}
              <div className="rounded-xl border border-[#1E2C3E] bg-[#0D1520] p-3.5 space-y-2.5">
                <div className="flex items-center justify-between font-mono-tabular text-xs">
                  <span className="text-[#CBD5E1] font-semibold">{session.opponentTitle}</span>
                  <span className="text-[#94A3B8]">
                    {session.phase === 'showdown'
                      ? `Revealed Total: ${opponentTotal > 0 ? `+${opponentTotal}` : opponentTotal}`
                      : `Turn ${session.turn}/${session.maxTurns} · Pot ${session.pot.toLocaleString()} cr`}
                  </span>
                </div>
                <div className="flex flex-wrap items-center justify-center gap-2">
                  {session.opponentHand.map((card) => (
                    <SabaccCardTile
                      key={card.id}
                      card={card}
                      hidden={session.phase !== 'showdown'}
                    />
                  ))}
                </div>
              </div>

              {/* Center Discard & Table Status */}
              <div className="rounded-xl border border-[#2A3C52] bg-[#0E1926] p-3.5 flex flex-wrap items-center justify-between gap-3">
                <div className="space-y-1 flex-1 min-w-[180px]">
                  <div className="font-mono-tabular text-[11px] text-[#E0A43E] font-semibold">
                    {session.phase === 'showdown'
                      ? session.outcome === 'win'
                        ? `TABLE WON (+${session.payoutDelta.toLocaleString()} cr)`
                        : session.outcome === 'caught'
                          ? `CAUGHT CHEATING (${session.payoutDelta.toLocaleString()} cr)`
                          : session.outcome === 'lose'
                            ? `HOUSE WINS (${session.payoutDelta.toLocaleString()} cr)`
                            : 'PUSH — ANTE RETURNED'
                      : 'ACTIVE POT · AIM FOR 0'}
                  </div>
                  <p className="text-xs text-[#CBD5E1] leading-relaxed">
                    {session.statusMessage}
                  </p>
                </div>
                {session.phase === 'playing' && (
                  <div className="text-center">
                    <div className="font-mono-tabular text-[10px] text-[#94A3B8] mb-1">
                      Face-Up Discard
                    </div>
                    <SabaccCardTile card={session.faceUpDiscard} />
                  </div>
                )}
              </div>

              {/* Player Hand Zone */}
              <div className="rounded-xl border border-[#243449] bg-[#101824] p-3.5 space-y-2.5">
                <div className="flex items-center justify-between font-mono-tabular text-xs">
                  <span className="font-semibold text-white">Your Hand</span>
                  <span
                    className={`font-bold ${
                      playerTotal === 0
                        ? 'text-[#E0A43E]'
                        : Math.abs(playerTotal) <= 3
                          ? 'text-[#86EFAC]'
                          : 'text-[#CBD5E1]'
                    }`}
                  >
                    Total: {playerTotal > 0 ? `+${playerTotal}` : playerTotal}
                    {playerTotal === 0 ? ' (PURE SABACC!)' : ''}
                  </span>
                </div>
                <div className="flex flex-wrap items-center justify-center gap-2">
                  {session.playerHand.map((card) => (
                    <SabaccCardTile key={card.id} card={card} />
                  ))}
                </div>
              </div>

              {/* Thumb-Zone Controls */}
              {session.phase === 'playing' ? (
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    data-testid="sabacc-draw-btn"
                    onClick={() => handleAction('draw')}
                    className="min-h-[48px] rounded-xl border border-[#284863] bg-[#0F1E2E] hover:border-[#38BDF8] text-xs font-semibold text-white"
                  >
                    Draw Card
                  </button>
                  <button
                    type="button"
                    data-testid="sabacc-swap-btn"
                    onClick={() => handleAction('swap')}
                    className="min-h-[48px] rounded-xl border border-[#284863] bg-[#0F1E2E] hover:border-[#4EBA87] text-xs font-semibold text-white"
                  >
                    Swap with Discard
                  </button>
                  <button
                    type="button"
                    data-testid="sabacc-stand-btn"
                    onClick={() => handleAction('stand')}
                    className="min-h-[48px] rounded-xl bg-[#E0A43E] text-[#0B0F14] hover:bg-[#EBBA61] text-xs font-bold"
                  >
                    Stand &amp; Reveal
                  </button>
                  <button
                    type="button"
                    data-testid="sabacc-cheat-btn"
                    disabled={session.cheated}
                    onClick={() => handleAction('cheat')}
                    className="min-h-[48px] rounded-xl border border-[#7F2929] bg-[#241116] hover:bg-[#31171D] text-xs font-semibold text-[#FCA5A5] disabled:opacity-40 inline-flex items-center justify-center gap-1.5"
                  >
                    <EyeOff className="w-3.5 h-3.5" aria-hidden="true" />
                    Slip Skifter (Cheat)
                  </button>
                </div>
              ) : (
                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    data-testid="sabacc-play-again-btn"
                    onClick={() => setSession(null)}
                    className="min-h-[48px] flex-1 rounded-xl bg-[#E0A43E] text-[#0B0F14] text-sm font-bold inline-flex items-center justify-center gap-1.5"
                  >
                    <RotateCcw className="w-4 h-4" aria-hidden="true" />
                    Play Another Hand
                  </button>
                </div>
              )}
            </div>
          )}

          {tab === 'rumors' && (
            <div className="space-y-3">
              {!rumorGate.allowed && (
                <div
                  data-testid="rumor-locked-banner"
                  className="rounded-lg border border-[#7F2929] bg-[#211116] px-3.5 py-2.5 text-xs text-[#FCA5A5] flex items-start gap-2"
                >
                  <Lock className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{rumorGate.reason}</span>
                </div>
              )}
              <p className="text-xs text-[#9FB0C3]">
                Purchase verified cantina leads from local information brokers. Active leads automatically trigger discounts and bonuses on your next Forge, Hyperlane Convoy, Bounty Hunt, or Proxy Espionage op.
              </p>
              {EXPANSION_CATALOG.rumorLeads.map((rumor) => {
                const owned = exp.activeRumors.some((r) => r.id === rumor.id && !r.consumed);
                const canAfford = rumorGate.allowed && state.credits >= rumor.cost;
                return (
                  <div
                    key={rumor.id}
                    className="rounded-xl border border-[#1E2C3E] bg-[#101824] p-4 space-y-2.5"
                  >
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <div className="text-sm font-semibold text-white">{rumor.title}</div>
                      <span className="font-mono-tabular text-xs font-semibold text-[#E0A43E]">
                        {rumor.cost.toLocaleString()} cr · Sector {rumor.targetSector}
                      </span>
                    </div>
                    <p className="text-xs text-[#CBD5E1] leading-relaxed">{rumor.summary}</p>
                    <button
                      type="button"
                      data-testid={`buy-rumor-${rumor.id}`}
                      disabled={owned || !canAfford}
                      onClick={() => handleBuyRumor(rumor.id)}
                      className={`min-h-[42px] px-4 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 ${
                        owned
                          ? 'bg-[#12261E] border border-[#2E6F52] text-[#86EFAC]'
                          : canAfford
                            ? 'bg-[#38BDF8] text-[#06121C] hover:bg-[#58CAFA]'
                            : 'bg-[#192330] text-[#64748B] cursor-not-allowed'
                      }`}
                    >
                      <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                      {owned
                        ? 'Lead Active in Datapad'
                        : !rumorGate.allowed
                          ? `Requires Age ${rumorGate.minAge ?? 16}+`
                          : `Buy Intel (${rumor.cost.toLocaleString()} cr)`}
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
