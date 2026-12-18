import { isOutOfActions } from '../engine/actionPoints';
import React, { useMemo, useState } from 'react';
import { Gauge, Sparkles, X } from 'lucide-react';
import type { CharacterState, GameCatalog } from '../engine/types';
import {
  commitPlayableSabaccResult,
  commitPlayableSwoopResult,
  getPlanetaryLivingAlmanac,
} from '../engine/engine';
import type { DatapadToneKind } from '../engine/sound';

// ============================================================================
// 1. PLAYABLE CORELLIAN SPIKE SABACC TABLE (3-ROUND CARD STATE MACHINE)
// ============================================================================

interface SabaccCard {
  id: string;
  value: number; // -6 .. +6, 0 = Sylop
  suit: 'Circle' | 'Triangle' | 'Square' | 'Sylop';
}

function drawSabaccCard(seq: number): SabaccCard {
  const pool = [-6, -5, -4, -3, -2, -1, 0, 1, 2, 3, 4, 5, 6];
  const value = pool[Math.floor(Math.random() * pool.length)];
  const suits: Array<'Circle' | 'Triangle' | 'Square'> = ['Circle', 'Triangle', 'Square'];
  const suit = value === 0 ? 'Sylop' : suits[Math.floor(Math.random() * suits.length)];
  return { id: `c_${seq}_${Math.random().toString(36).slice(2, 6)}`, value, suit };
}

function handSum(cards: SabaccCard[]): number {
  return cards.reduce((s, c) => s + c.value, 0);
}

interface CorellianSabaccModalProps {
  state: CharacterState;
  catalog: GameCatalog;
  onClose: () => void;
  onCommit: (
    res: { state: CharacterState; success: boolean; message: string },
    winTone?: DatapadToneKind,
    failTone?: DatapadToneKind
  ) => void;
}

export const CorellianSabaccModal: React.FC<CorellianSabaccModalProps> = ({
  state,
  catalog,
  onClose,
  onCommit,
}) => {
  const almanac = useMemo(() => getPlanetaryLivingAlmanac(state, catalog), [state, catalog]);
  const opponentName = useMemo(() => {
    const rival = (state.rivals ?? []).find((r) => r.status === 'active');
    return rival ? `${rival.name} (Rival)` : `${almanac.cantinaName} Shark`;
  }, [state.rivals, almanac.cantinaName]);

  const [phase, setPhase] = useState<'SETUP' | 'PLAYING' | 'RESULT'>('SETUP');
  const [wager, setWager] = useState<number>(Math.min(150, Math.max(50, state.credits)));
  const [round, setRound] = useState(1);
  const [playerHand, setPlayerHand] = useState<SabaccCard[]>([]);
  const [opponentHand, setOpponentHand] = useState<SabaccCard[]>([]);
  const [tableNote, setTableNote] = useState<string>('');
  const [botThinking, setBotThinking] = useState(false);

  const playerTotal = handSum(playerHand);
  const opponentTotal = handSum(opponentHand);

  const dealFreshHand = () => {
    setPlayerHand([drawSabaccCard(1), drawSabaccCard(2)]);
    setOpponentHand([drawSabaccCard(3), drawSabaccCard(4)]);
    setRound(1);
    setTableNote('Closest hand to 0 wins. Exact 0 is Pure Sabacc (2.4× pot)!');
    setPhase('PLAYING');
  };

  const runBotTurnAndAdvance = (nextPlayerHand: SabaccCard[], actionSummary: string) => {
    setBotThinking(true);
    setTableNote(`${actionSummary} · ${opponentName} considers their tiles...`);
    window.setTimeout(() => {
      let nextOpp = [...opponentHand];
      const oppAbs = Math.abs(handSum(nextOpp));
      let oppMsg = `${opponentName} stands pat.`;
      if (oppAbs > 2 && nextOpp.length < 4) {
        const pulled = drawSabaccCard(Date.now());
        nextOpp = [...nextOpp, pulled];
        oppMsg = `${opponentName} draws from the Spike deck.`;
      }

      // Chance of Sabacc Shift on round 2
      let shiftMsg = '';
      if (round === 2 && Math.random() < 0.35) {
        const replaceIdx = Math.floor(Math.random() * nextPlayerHand.length);
        const shifted = [...nextPlayerHand];
        shifted[replaceIdx] = drawSabaccCard(Date.now() + 7);
        setPlayerHand(shifted);
        shiftMsg = ' Spike Dice doubles—Sabacc Shift swaps one card!';
      }

      setOpponentHand(nextOpp);
      setBotThinking(false);
      if (round >= 3) {
        setTableNote(`${oppMsg}${shiftMsg} Final reveal!`);
        setPhase('RESULT');
      } else {
        setRound((r) => r + 1);
        setTableNote(`${oppMsg}${shiftMsg} Round ${round + 1}/3—your turn.`);
      }
    }, 420);
  };

  const handleDraw = () => {
    if (botThinking || playerHand.length >= 4) return;
    const card = drawSabaccCard(Date.now());
    const next = [...playerHand, card];
    setPlayerHand(next);
    runBotTurnAndAdvance(
      next,
      `You drew ${card.value > 0 ? `+${card.value}` : card.value} (${card.suit})`
    );
  };

  const handleSwapWorst = () => {
    if (botThinking || playerHand.length === 0) return;
    let worstIdx = 0;
    let bestDist = Infinity;
    for (let i = 0; i < playerHand.length; i += 1) {
      const sumWithout = playerTotal - playerHand[i].value;
      if (Math.abs(sumWithout) < bestDist) {
        bestDist = Math.abs(sumWithout);
        worstIdx = i;
      }
    }
    const replacement = drawSabaccCard(Date.now() + 2);
    const next = playerHand.map((c, idx) => (idx === worstIdx ? replacement : c));
    setPlayerHand(next);
    runBotTurnAndAdvance(
      next,
      `Swapped a tile for ${replacement.value > 0 ? `+${replacement.value}` : replacement.value}`
    );
  };

  const handleStand = () => {
    if (botThinking) return;
    runBotTurnAndAdvance(playerHand, `You stand on ${playerTotal}`);
  };

  const playerDist = Math.abs(playerTotal);
  const oppDist = Math.abs(opponentTotal);
  const playerWon =
    playerDist < oppDist || (playerDist === oppDist && playerTotal >= opponentTotal);
  const isPureSabacc = playerTotal === 0;

  const handleClaimAndClose = () => {
    const res = commitPlayableSabaccResult(
      state,
      wager,
      playerWon,
      isPureSabacc,
      opponentName,
      catalog
    );
    onCommit(res, playerWon ? 'victory' : 'alert');
    onClose();
  };

  return (
    <div
      data-testid="corellian-sabacc-modal"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/80 backdrop-blur-sm p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Corellian Spike Sabacc"
    >
      <div className="w-full sm:max-w-lg max-h-[92dvh] flex flex-col rounded-t-3xl sm:rounded-2xl border border-[#2C3E55] bg-[#0E1621] overflow-hidden shadow-2xl">
        <div className="shrink-0 px-5 py-3.5 border-b border-[#1E2C3E] bg-[#121D2B] flex items-center justify-between gap-2">
          <div>
            <div className="font-mono-tabular text-[11px] text-[#E0A43E]">
              {almanac.cantinaName} · Corellian Spike Sabacc
            </div>
            <h2 className="text-base font-bold text-white">vs. {opponentName}</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Sabacc Table"
            className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-lg border border-[#253142] text-[#94A3B8] hover:text-white"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 min-h-0 max-h-[calc(92dvh-5rem)] overflow-y-auto overscroll-y-contain touch-pan-y p-5 space-y-4">
          {phase === 'SETUP' && (
            <div className="space-y-4">
              <p className="text-xs sm:text-sm text-[#D5E0EC] leading-relaxed">
                Three rounds on the cantina felt. Build a hand total as close to{' '}
                <strong className="text-[#E0A43E]">0 (Pure Sabacc)</strong> as possible using positive and negative Corellian Spike tiles. Costs 1 annual action.
              </p>

              <div className="space-y-2">
                <div className="text-xs font-semibold text-[#94A3B8]">Choose Table Wager</div>
                <div className="grid grid-cols-3 gap-2">
                  {[100, 250, 500].map((amt) => {
                    const affordable = state.credits >= amt;
                    const active = wager === amt;
                    return (
                      <button
                        key={amt}
                        type="button"
                        disabled={!affordable}
                        onClick={() => setWager(amt)}
                        className={`min-h-[44px] rounded-xl border font-mono-tabular text-xs font-bold transition-colors ${
                          active
                            ? 'border-[#E0A43E] bg-[#211A0E] text-[#F5C96B]'
                            : 'border-[#253142] bg-[#0B1018] text-[#CBD5E1] disabled:opacity-40'
                        }`}
                      >
                        {amt} cr
                      </button>
                    );
                  })}
                </div>
              </div>

              <button
                type="button"
                data-testid="sabacc-deal-btn"
                disabled={state.credits < wager || isOutOfActions(state)}
                onClick={dealFreshHand}
                className="min-h-[48px] w-full rounded-xl bg-[#E0A43E] text-sm font-bold text-[#0B0F14] hover:bg-[#EBBA61] disabled:opacity-40"
              >
                Deal Corellian Spike ({wager} cr Ante)
              </button>
            </div>
          )}

          {(phase === 'PLAYING' || phase === 'RESULT') && (
            <div className="space-y-4">
              {/* Opponent Zone */}
              <div className="rounded-xl border border-[#223042] bg-[#0B111A] p-3.5 space-y-2">
                <div className="flex items-center justify-between font-mono-tabular text-xs">
                  <span className="text-[#94A3B8]">{opponentName}</span>
                  <span className="text-white font-semibold">
                    {phase === 'RESULT'
                      ? `Total: ${opponentTotal}`
                      : `${opponentHand.length} Tiles (Hidden)`}
                  </span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {opponentHand.map((c, idx) => (
                    <div
                      key={c.id}
                      className="w-12 h-16 rounded-lg border border-[#32465E] bg-[#162233] flex flex-col items-center justify-center font-mono-tabular"
                    >
                      {phase === 'RESULT' ? (
                        <>
                          <span
                            className={`text-sm font-bold ${
                              c.value === 0
                                ? 'text-[#E0A43E]'
                                : c.value > 0
                                  ? 'text-[#4EBA87]'
                                  : 'text-[#F4A6A6]'
                            }`}
                          >
                            {c.value > 0 ? `+${c.value}` : c.value}
                          </span>
                          <span className="text-[9px] text-[#94A3B8]">{c.suit.slice(0, 3)}</span>
                        </>
                      ) : (
                        <span className="text-xs text-[#64748B]">#{idx + 1}</span>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              {/* Center Status */}
              <div className="rounded-xl border border-[#2C3E52] bg-[#111C29] px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="text-[#D5E0EC]">{tableNote}</span>
                <span className="font-mono-tabular font-bold text-[#E0A43E] whitespace-nowrap">
                  Pot: {(wager * 2).toLocaleString()} cr · Rd {round}/3
                </span>
              </div>

              {/* Player Zone */}
              <div className="rounded-xl border border-[#2E4863] bg-[#0F1B28] p-3.5 space-y-2">
                <div className="flex items-center justify-between font-mono-tabular text-xs">
                  <span className="text-[#7DD3FC] font-semibold">Your Hand</span>
                  <span
                    data-testid="sabacc-player-total"
                    className={`font-bold ${
                      playerTotal === 0 ? 'text-[#4EBA87]' : 'text-white'
                    }`}
                  >
                    Sum: {playerTotal > 0 ? `+${playerTotal}` : playerTotal}
                    {playerTotal === 0 ? ' (PURE SABACC!)' : ''}
                  </span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {playerHand.map((c) => (
                    <div
                      key={c.id}
                      className="w-14 h-18 py-2 rounded-lg border border-[#4EA8DE]/60 bg-[#15263A] flex flex-col items-center justify-center font-mono-tabular"
                    >
                      <span
                        className={`text-base font-bold ${
                          c.value === 0
                            ? 'text-[#E0A43E]'
                            : c.value > 0
                              ? 'text-[#4EBA87]'
                              : 'text-[#F4A6A6]'
                        }`}
                      >
                        {c.value > 0 ? `+${c.value}` : c.value}
                      </span>
                      <span className="text-[10px] text-[#94A3B8]">{c.suit}</span>
                    </div>
                  ))}
                </div>
              </div>

              {phase === 'PLAYING' ? (
                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    data-testid="sabacc-draw-btn"
                    disabled={botThinking || playerHand.length >= 4}
                    onClick={handleDraw}
                    className="min-h-[44px] rounded-xl bg-[#4EA8DE] text-xs font-bold text-[#081018] hover:bg-[#70BEF0] disabled:opacity-40 whitespace-nowrap"
                  >
                    Draw Tile
                  </button>
                  <button
                    type="button"
                    data-testid="sabacc-swap-btn"
                    disabled={botThinking}
                    onClick={handleSwapWorst}
                    className="min-h-[44px] rounded-xl border border-[#E0A43E] bg-[#211A0E] text-xs font-bold text-[#F5C96B] hover:bg-[#2C2211] disabled:opacity-40 whitespace-nowrap"
                  >
                    Swap Tile
                  </button>
                  <button
                    type="button"
                    data-testid="sabacc-stand-btn"
                    disabled={botThinking}
                    onClick={handleStand}
                    className="min-h-[44px] rounded-xl border border-[#3B4B61] bg-[#141E2B] text-xs font-bold text-white hover:border-[#4EBA87] disabled:opacity-40 whitespace-nowrap"
                  >
                    Stand
                  </button>
                </div>
              ) : (
                <div className="space-y-3">
                  <div
                    className={`rounded-xl border p-3.5 text-center space-y-1 ${
                      playerWon
                        ? 'border-[#4EBA87] bg-[#10241C]'
                        : 'border-[#5A2D35] bg-[#201216]'
                    }`}
                  >
                    <div className="inline-flex items-center gap-1.5 text-sm font-bold text-white">
                      <Sparkles className="w-4 h-4 text-[#E0A43E]" aria-hidden="true" />
                      <span>
                        {playerWon
                          ? isPureSabacc
                            ? 'Pure Sabacc Victory!'
                            : 'You Drag the Pot!'
                          : `${opponentName} Takes the Hand`}
                      </span>
                    </div>
                    <div className="font-mono-tabular text-xs text-[#CBD5E1]">
                      Your Sum {playerTotal} vs Opponent {opponentTotal}
                    </div>
                  </div>
                  <button
                    type="button"
                    data-testid="sabacc-claim-btn"
                    onClick={handleClaimAndClose}
                    className="min-h-[48px] w-full rounded-xl bg-[#E0A43E] text-sm font-bold text-[#0B0F14] hover:bg-[#EBBA61]"
                  >
                    Collect Result &amp; Return
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// 2. PLAYABLE SWOOP CANYON SPRINT (3-SECTOR WEATHER-REACTIVE RACE)
// ============================================================================

interface SwoopCanyonSprintModalProps {
  state: CharacterState;
  catalog: GameCatalog;
  onClose: () => void;
  onCommit: (
    res: { state: CharacterState; success: boolean; message: string },
    winTone?: DatapadToneKind,
    failTone?: DatapadToneKind
  ) => void;
}

const SWOOP_SECTORS = [
  {
    name: 'Sector 1: Launch Trench',
    ideal: 'boost' as const,
    cue: 'Wide canyon floor opens up—raw turbine thrust pulls ahead early.',
  },
  {
    name: 'Sector 2: Hairpin Spire Chicane',
    ideal: 'drift' as const,
    cue: 'Razor limestone pillars demand tight lateral thruster feathering.',
  },
  {
    name: 'Sector 3: Dust-Shear Finish Straight',
    ideal: 'trim' as const,
    cue: 'Crosswinds and gravel gusts hammer stabilizers right before the finish gate.',
  },
];

export const SwoopCanyonSprintModal: React.FC<SwoopCanyonSprintModalProps> = ({
  state,
  catalog,
  onClose,
  onCommit,
}) => {
  const almanac = useMemo(() => getPlanetaryLivingAlmanac(state, catalog), [state, catalog]);
  const entryFee = 120;
  const [sectorIdx, setSectorIdx] = useState(0);
  const [sectorsWon, setSectorsWon] = useState(0);
  const [sectorLog, setSectorLog] = useState<string[]>([]);
  const [finished, setFinished] = useState(false);

  const weatherTough = /storm|dust|rain|fog|sand|snow|ash/i.test(almanac.weather);

  const handleManeuver = (maneuver: 'boost' | 'drift' | 'trim') => {
    if (finished) return;
    const sec = SWOOP_SECTORS[sectorIdx];
    const combatEdge = (state.stats.combat - 40) * 0.45;
    const matched = maneuver === sec.ideal;
    const weatherMod = weatherTough && maneuver === 'boost' ? -12 : weatherTough && maneuver === 'trim' ? 10 : 0;
    const winChance = Math.max(25, Math.min(95, (matched ? 76 : 48) + combatEdge + weatherMod));
    const wonSector = Math.random() * 100 < winChance;

    const nextWon = sectorsWon + (wonSector ? 1 : 0);
    setSectorsWon(nextWon);
    setSectorLog((prev) => [
      ...prev,
      `${sec.name}: ${maneuver.toUpperCase()} — ${wonSector ? 'Took the lead!' : 'Rival edged past!'}`,
    ]);

    if (sectorIdx + 1 >= SWOOP_SECTORS.length) {
      setFinished(true);
    } else {
      setSectorIdx((i) => i + 1);
    }
  };

  const raceWon = sectorsWon >= 2;

  const handleFinish = () => {
    const res = commitPlayableSwoopResult(
      state,
      entryFee,
      raceWon,
      sectorsWon,
      almanac.weather,
      catalog
    );
    onCommit(res, raceWon ? 'victory' : 'train');
    onClose();
  };

  return (
    <div
      data-testid="swoop-sprint-modal"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/80 backdrop-blur-sm p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Swoop Canyon Sprint"
    >
      <div className="w-full sm:max-w-lg max-h-[92dvh] flex flex-col rounded-t-3xl sm:rounded-2xl border border-[#2C3E55] bg-[#0E1621] overflow-hidden shadow-2xl">
        <div className="shrink-0 px-5 py-3.5 border-b border-[#1E2C3E] bg-[#121D2B] flex items-center justify-between gap-2">
          <div>
            <div className="font-mono-tabular text-[11px] text-[#E0A43E]">
              {almanac.planetName} Circuit · Weather: {almanac.weather}
            </div>
            <h2 className="text-base font-bold text-white inline-flex items-center gap-1.5">
              <Gauge className="w-4 h-4 text-[#4EA8DE]" aria-hidden="true" />
              <span>Swoop Canyon Sprint ({entryFee} cr Entry)</span>
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Swoop Race"
            className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-lg border border-[#253142] text-[#94A3B8] hover:text-white"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 min-h-0 max-h-[calc(92dvh-5rem)] overflow-y-auto overscroll-y-contain touch-pan-y p-5 space-y-4">
          {/* Progress Bar */}
          <div className="flex items-center justify-between font-mono-tabular text-xs text-[#94A3B8]">
            <span>Sectors Won: {sectorsWon}/3 (Need 2+ to win pot)</span>
            <span>{weatherTough ? 'Heavy Weather: Shield Trim Favored' : 'Clean Track Grip'}</span>
          </div>
          <div className="grid grid-cols-3 gap-1.5">
            {SWOOP_SECTORS.map((s, idx) => (
              <div
                key={s.name}
                className={`h-2 rounded-full transition-colors ${
                  idx < sectorIdx || finished
                    ? 'bg-[#4EA8DE]'
                    : idx === sectorIdx
                      ? 'bg-[#E0A43E]'
                      : 'bg-[#1D2A3A]'
                }`}
              />
            ))}
          </div>

          {!finished ? (
            <div className="space-y-3">
              <div className="rounded-xl border border-[#253447] bg-[#0B111A] p-3.5">
                <div className="text-xs font-bold text-white">{SWOOP_SECTORS[sectorIdx].name}</div>
                <p className="text-xs text-[#CBD5E1] mt-1">{SWOOP_SECTORS[sectorIdx].cue}</p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <button
                  type="button"
                  data-testid="swoop-boost-btn"
                  onClick={() => handleManeuver('boost')}
                  className="min-h-[48px] rounded-xl border border-[#E0A43E]/60 bg-[#211A0E] px-3 text-xs font-bold text-[#F5C96B] hover:border-[#E0A43E]"
                >
                  Full Boost
                </button>
                <button
                  type="button"
                  data-testid="swoop-drift-btn"
                  onClick={() => handleManeuver('drift')}
                  className="min-h-[48px] rounded-xl border border-[#4EA8DE]/60 bg-[#0F2133] px-3 text-xs font-bold text-[#7DD3FC] hover:border-[#4EA8DE]"
                >
                  Precision Drift
                </button>
                <button
                  type="button"
                  data-testid="swoop-trim-btn"
                  onClick={() => handleManeuver('trim')}
                  className="min-h-[48px] rounded-xl border border-[#4EBA87]/60 bg-[#10241C] px-3 text-xs font-bold text-[#86EFAC] hover:border-[#4EBA87]"
                >
                  Shield Trim
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              <div
                className={`rounded-xl border p-4 text-center space-y-1 ${
                  raceWon ? 'border-[#4EBA87] bg-[#10241C]' : 'border-[#5A2D35] bg-[#201216]'
                }`}
              >
                <div className="text-sm font-bold text-white">
                  {raceWon ? 'Checkered Flag — Podium Victory!' : 'Finished Off the Podium'}
                </div>
                <div className="font-mono-tabular text-xs text-[#CBD5E1]">
                  Mastered {sectorsWon} of 3 Canyon Sectors
                </div>
              </div>
              <button
                type="button"
                data-testid="swoop-claim-btn"
                onClick={handleFinish}
                className="min-h-[48px] w-full rounded-xl bg-[#E0A43E] text-sm font-bold text-[#0B0F14] hover:bg-[#EBBA61]"
              >
                Collect Prize &amp; Log Race
              </button>
            </div>
          )}

          {sectorLog.length > 0 && (
            <div className="rounded-lg border border-[#1E2937] bg-[#0B1018] p-2.5 space-y-1 font-mono-tabular text-[11px] text-[#94A3B8]">
              {sectorLog.map((line, i) => (
                <div key={i}>{line}</div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
