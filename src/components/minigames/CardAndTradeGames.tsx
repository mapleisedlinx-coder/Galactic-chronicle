import React, { useEffect, useRef, useState } from 'react';
import {
  createPazaakMatch,
  createTradeArbitrageState,
  drawSabaccCard,
  evaluateSabaccHand,
  executeTradeOrder,
  flipPazaakSideCard,
  getTradeNetWorth,
  pazaakEndTurnOrStand,
  playDealerSabaccHand,
  playPazaakSideCard,
  rollSabaccShiftDice,
  scoreTradeArbitrage,
  stepTradeMarket,
  sumCards,
  swapWorstSabaccCard,
} from '../../engine/minigameLogic';
import { playDatapadTone } from '../../engine/sound';
import { drawHoloScanlinesAndBrackets } from './shared';

// ============================================================================
// 1. CORELLIAN SPIKE SABACC (Interference Field Card Lock + Chance Cubes + Raise Stakes)
// ============================================================================
export const SabaccGame: React.FC<{ onFinish: (won: boolean, score: number) => void }> = ({
  onFinish,
}) => {
  const [hand, setHand] = useState<number[]>(() => [drawSabaccCard(), drawSabaccCard()]);
  const [dealerInitialHand] = useState<number[]>(() => [drawSabaccCard(), drawSabaccCard()]);
  const [revealedDealerHand, setRevealedDealerHand] = useState<number[] | null>(null);
  const [lockedIdx, setLockedIdx] = useState<number | null>(null);
  const [round, setRound] = useState(1);
  const [shiftUsed, setShiftUsed] = useState(false);
  const [diceRoll, setDiceRoll] = useState<{ dieA: number; dieB: number; shifted: boolean } | null>(
    null
  );
  const [raisedStakes, setRaisedStakes] = useState(false);
  const [shiftInfo, setShiftInfo] = useState<string>(
    'Click any stave or press [L] to engage Interference Field lock before swapping or rolling.'
  );
  const [finished, setFinished] = useState(false);

  const playerTotal = hand.reduce((s, n) => s + n, 0);

  const conclude = (finalHand: number[], bonusShift = false, raised = raisedStakes) => {
    if (finished) return;
    setFinished(true);
    const dealerFinal = playDealerSabaccHand(dealerInitialHand);
    setRevealedDealerHand(dealerFinal);
    const evalRes = evaluateSabaccHand(finalHand, dealerFinal, bonusShift, raised);
    playDatapadTone(evalRes.won ? 'victory' : 'alert');
    window.setTimeout(() => onFinish(evalRes.won, evalRes.score), 1100);
  };

  const toggleLock = (idx: number) => {
    if (finished) return;
    playDatapadTone('nav');
    setLockedIdx((prev) => (prev === idx ? null : idx));
  };

  const handleDraw = () => {
    if (finished) return;
    playDatapadTone('sabacc');
    const next = [...hand, drawSabaccCard()];
    setHand(next);
    if (round >= 3) conclude(next);
    else setRound((r) => r + 1);
  };

  const handleSwap = () => {
    if (finished) return;
    playDatapadTone('sabacc');
    const next = swapWorstSabaccCard(hand, Math.random, lockedIdx);
    setHand(next);
    if (round >= 3) conclude(next);
    else setRound((r) => r + 1);
  };

  const handleChanceShift = () => {
    if (finished || shiftUsed) return;
    setShiftUsed(true);
    const roll = rollSabaccShiftDice();
    setDiceRoll(roll);
    if (roll.shifted) {
      const next = swapWorstSabaccCard(hand, Math.random, lockedIdx);
      setHand(next);
      setShiftInfo(
        `SPIKE SHIFT (${roll.dieA}·${roll.dieB})! Unshielded worst card replaced!`
      );
      playDatapadTone('promote');
    } else {
      setShiftInfo(`Chance Cubes rolled ${roll.dieA} & ${roll.dieB} — table polarity holds.`);
      playDatapadTone('tap');
    }
  };

  const handleRaiseStakes = () => {
    if (finished || raisedStakes) return;
    setRaisedStakes(true);
    setShiftInfo('Pot stakes raised! Victory grants +5 Mastery bonus.');
    playDatapadTone('credits');
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (finished) return;
      if (e.key === '1') handleDraw();
      else if (e.key === '2') handleSwap();
      else if (e.key === '3') handleChanceShift();
      else if (e.key === '4') handleRaiseStakes();
      else if (e.key.toLowerCase() === 'l') {
        toggleLock(lockedIdx === null ? 0 : (lockedIdx + 1) % hand.length);
      } else if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        conclude(hand);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const renderHexCard = (val: number, idx: number, hidden = false, interactive = false) => {
    const isPos = val > 0;
    const isLocked = interactive && lockedIdx === idx;
    const stroke = hidden ? '#334155' : isLocked ? '#4EBA87' : isPos ? '#38BDF8' : '#E0A43E';
    const fill = hidden ? '#0D131C' : isPos ? '#0D2234' : '#261B0E';
    const textCol = hidden ? '#64748B' : isPos ? '#7DD3FC' : '#F6D48F';
    const suitLabel = hidden
      ? 'HIDDEN'
      : Math.abs(val) <= 2
        ? 'CIRCLE'
        : Math.abs(val) <= 4
          ? 'TRIANGLE'
          : 'SQUARE';

    const CardTag = interactive ? 'button' : 'div';

    return (
      <CardTag
        key={`${idx}_${val}_${hidden}`}
        type={interactive ? 'button' : undefined}
        onClick={interactive ? () => toggleLock(idx) : undefined}
        aria-label={
          interactive
            ? `Sabacc stave ${val > 0 ? `+${val}` : val} ${isLocked ? '(Locked)' : '(Click to lock)'}`
            : undefined
        }
        className={`relative w-16 h-24 flex items-center justify-center transition-transform ${
          interactive ? 'cursor-pointer hover:-translate-y-0.5' : ''
        }`}
      >
        <svg viewBox="0 0 68 96" className="w-full h-full">
          <polygon
            points="15,2 53,2 66,16 66,80 53,94 15,94 2,80 2,16"
            fill={fill}
            stroke={stroke}
            strokeWidth={isLocked ? '3' : '2.2'}
          />
          <polygon
            points="18,8 50,8 60,18 60,78 50,88 18,88 8,78 8,18"
            fill="none"
            stroke={stroke}
            strokeOpacity="0.35"
            strokeWidth="1"
          />
          {!hidden && (
            <>
              {suitLabel === 'CIRCLE' && (
                <circle cx="34" cy="19" r="3.5" fill={stroke} fillOpacity="0.85" />
              )}
              {suitLabel === 'TRIANGLE' && (
                <polygon points="34,14 29,22 39,22" fill={stroke} fillOpacity="0.85" />
              )}
              {suitLabel === 'SQUARE' && (
                <rect x="30.5" y="15" width="7" height="7" fill={stroke} fillOpacity="0.85" />
              )}
            </>
          )}
          <text
            x="34"
            y="53"
            textAnchor="middle"
            fill={textCol}
            fontSize="22"
            fontWeight="700"
            fontFamily="monospace"
          >
            {hidden ? '?' : val > 0 ? `+${val}` : `${val}`}
          </text>
          <text
            x="34"
            y="72"
            textAnchor="middle"
            fill={stroke}
            fontSize="7.5"
            fontFamily="monospace"
            opacity="0.9"
          >
            {suitLabel}
          </text>
          {isLocked && (
            <text
              x="34"
              y="84"
              textAnchor="middle"
              fill="#4EBA87"
              fontSize="7.5"
              fontWeight="700"
              fontFamily="monospace"
            >
              [LOCKED]
            </text>
          )}
        </svg>
      </CardTag>
    );
  };

  const finalDealerTotal = revealedDealerHand
    ? revealedDealerHand.reduce((s, n) => s + n, 0)
    : 0;

  return (
    <div className="space-y-3.5" data-testid="sabacc-board">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#94A3B8] font-mono-tabular">
        <span>ROUND {round}/3 · STAKES: {raisedStakes ? 'HIGH (+5 PTS)' : 'STANDARD'}</span>
        <span>TARGET: 0 (PURE SABACC) · LOCKED: {lockedIdx !== null ? `CARD #${lockedIdx + 1}` : 'NONE'}</span>
      </div>

      <div className="relative rounded-2xl border border-[#2C4A3E] bg-[radial-gradient(ellipse_at_center,_#12382A_0%,_#081B14_70%,_#05110C_100%)] p-4 space-y-3 overflow-hidden shadow-[inset_0_0_32px_rgba(78,186,135,0.12)]">
        <div className="pointer-events-none absolute inset-0 opacity-30">
          <svg viewBox="0 0 420 200" className="w-full h-full">
            <ellipse
              cx="210"
              cy="100"
              rx="192"
              ry="84"
              fill="none"
              stroke="#4EBA87"
              strokeWidth="1.5"
              strokeDasharray="8 5"
            />
            <ellipse cx="210" cy="100" rx="140" ry="54" fill="none" stroke="#E0A43E" strokeWidth="1" />
            <circle cx="210" cy="100" r="24" fill="none" stroke="#38BDF8" strokeOpacity="0.5" />
          </svg>
        </div>

        {/* Dealer + Chance Cubes Header */}
        <div className="relative flex flex-wrap items-center justify-between gap-2">
          <div className="space-y-0.5">
            <div className="text-[11px] font-mono-tabular uppercase text-[#94A3B8]">
              Cantina House Dealer
            </div>
            <div className="text-xs font-mono-tabular text-[#CBD5E1]">
              {finished ? `Revealed Sum: ${finalDealerTotal > 0 ? `+${finalDealerTotal}` : finalDealerTotal}` : 'Staves shielded until showdown'}
            </div>
          </div>

          {/* Twin Gold Chance Cubes */}
          <div className="flex items-center gap-2">
            <svg viewBox="0 0 64 28" className="w-16 h-7">
              <rect
                x="2"
                y="2"
                width="24"
                height="24"
                rx="4"
                fill="#271D0D"
                stroke="#E0A43E"
                strokeWidth="1.5"
              />
              <text
                x="14"
                y="18"
                textAnchor="middle"
                fill="#F6D48F"
                fontSize="12"
                fontWeight="bold"
                fontFamily="monospace"
              >
                {diceRoll ? diceRoll.dieA : '◈'}
              </text>
              <rect
                x="36"
                y="2"
                width="24"
                height="24"
                rx="4"
                fill="#271D0D"
                stroke="#E0A43E"
                strokeWidth="1.5"
              />
              <text
                x="48"
                y="18"
                textAnchor="middle"
                fill="#F6D48F"
                fontSize="12"
                fontWeight="bold"
                fontFamily="monospace"
              >
                {diceRoll ? diceRoll.dieB : '◈'}
              </text>
            </svg>
            <div className="flex items-center gap-1.5">
              {(revealedDealerHand ?? dealerInitialHand).map((v, i) =>
                renderHexCard(v, i, !finished, false)
              )}
            </div>
          </div>
        </div>

        <div className="border-t border-[#1D3B30] my-1" />

        {/* Player Staves */}
        <div className="relative space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-mono-tabular uppercase text-[#E0A43E]">
              Your Sabacc Staves (Tap card or [L] to Lock)
            </span>
            <span className="font-mono-tabular text-sm text-white">
              Hand Sum:{' '}
              <strong className={playerTotal === 0 ? 'text-[#4EBA87]' : 'text-[#E0A43E]'}>
                {playerTotal > 0 ? `+${playerTotal}` : playerTotal}
              </strong>{' '}
              · Dist {Math.abs(playerTotal)}
            </span>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2.5">
            {hand.map((val, idx) => renderHexCard(val, idx, false, true))}
          </div>
        </div>

        <div className="relative text-center font-mono-tabular text-[11px] text-[#7DD3FC]">
          {shiftInfo}
        </div>
      </div>

      {finished ? (
        <div className="rounded-xl border border-[#E0A43E]/40 bg-[#171E28] p-3 text-sm text-center text-white">
          Dealer revealed <strong className="font-mono-tabular">{finalDealerTotal}</strong> vs your{' '}
          <strong className="font-mono-tabular">{playerTotal}</strong> —{' '}
          {Math.abs(playerTotal) <= Math.abs(finalDealerTotal) ? (
            <span className="text-[#4EBA87] font-bold">
              {playerTotal === 0 ? 'PURE SABACC! ' : ''}Pot Won!
            </span>
          ) : (
            <span className="text-[#F2A0A5] font-bold">Dealer Takes the Pot</span>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
          <button
            type="button"
            onClick={handleDraw}
            className="min-h-[44px] rounded-xl border border-[#2C3A4F] bg-[#16202C] text-xs font-semibold text-white hover:border-[#E0A43E]"
          >
            [1] Draw Stave
          </button>
          <button
            type="button"
            onClick={handleSwap}
            className="min-h-[44px] rounded-xl border border-[#2C3A4F] bg-[#16202C] text-xs font-semibold text-white hover:border-[#E0A43E]"
          >
            [2] Swap Worst
          </button>
          <button
            type="button"
            disabled={shiftUsed}
            onClick={handleChanceShift}
            className="min-h-[44px] rounded-xl border border-[#2B4257] bg-[#11202F] text-xs font-semibold text-[#7DD3FC] hover:border-[#38BDF8] disabled:opacity-40"
          >
            [3] Shift Cubes
          </button>
          <button
            type="button"
            disabled={raisedStakes}
            onClick={handleRaiseStakes}
            className="min-h-[44px] rounded-xl border border-[#4EBA87]/50 bg-[#0F261E] text-xs font-semibold text-[#7BE3B5] hover:border-[#4EBA87] disabled:opacity-40"
          >
            [4] Raise Pot
          </button>
          <button
            type="button"
            onClick={() => conclude(hand)}
            className="col-span-2 sm:col-span-1 min-h-[44px] rounded-xl bg-[#E0A43E] text-xs font-bold text-[#0B0F14] hover:bg-[#EBBA61]"
          >
            Stand [Space]
          </button>
        </div>
      )}
    </div>
  );
};

// ============================================================================
// 2. CANTINA PAZAAK (9-Slot Holo-Table + Flippable +/- Side Deck!)
// ============================================================================
export const CantinaPazaakGame: React.FC<{ onFinish: (won: boolean, score: number) => void }> = ({
  onFinish,
}) => {
  const [pazaak, setPazaak] = useState(() => createPazaakMatch());
  const doneRef = useRef(false);

  const pSum = sumCards(pazaak.playerTable);
  const dSum = sumCards(pazaak.dealerTable);

  const triggerNext = (nextState: ReturnType<typeof createPazaakMatch>) => {
    setPazaak(nextState);
    if (nextState.matchFinished && !doneRef.current) {
      doneRef.current = true;
      const score = nextState.matchWon
        ? Math.min(
            100,
            82 + nextState.playerSideHand.length * 4 + (nextState.dealerSets === 0 ? 6 : 0)
          )
        : Math.max(25, 35 + nextState.playerSets * 20);
      playDatapadTone(nextState.matchWon ? 'victory' : 'alert');
      window.setTimeout(() => onFinish(nextState.matchWon, score), 950);
    }
  };

  const handlePlaySide = (idx: number) => {
    if (doneRef.current || pazaak.matchFinished) return;
    playDatapadTone('sabacc');
    triggerNext(playPazaakSideCard(pazaak, idx));
  };

  const handleFlipSide = (idx: number) => {
    if (doneRef.current || pazaak.matchFinished) return;
    playDatapadTone('nav');
    setPazaak((prev) => flipPazaakSideCard(prev, idx));
  };

  const handleEndTurn = () => {
    if (doneRef.current || pazaak.matchFinished) return;
    playDatapadTone('tap');
    triggerNext(pazaakEndTurnOrStand(pazaak, false));
  };

  const handleStand = () => {
    if (doneRef.current || pazaak.matchFinished) return;
    playDatapadTone('sabacc');
    triggerNext(pazaakEndTurnOrStand(pazaak, true));
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (doneRef.current || pazaak.matchFinished) return;
      if (e.key >= '1' && e.key <= '4') {
        const idx = Number(e.key) - 1;
        if (idx < pazaak.playerSideHand.length) handlePlaySide(idx);
      } else if (e.key.toLowerCase() === 'f') {
        const flipIdx = pazaak.playerSideFlippable.findIndex(Boolean);
        if (flipIdx >= 0) handleFlipSide(flipIdx);
      } else if (e.key.toLowerCase() === 'e' || e.key === ' ') {
        e.preventDefault();
        handleEndTurn();
      } else if (e.key.toLowerCase() === 's') {
        handleStand();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const renderTableGrid = (cards: number[]) => {
    return (
      <div className="grid grid-cols-9 gap-1.5">
        {Array.from({ length: 9 }, (_, slotIdx) => {
          const val = cards[slotIdx];
          const filled = typeof val === 'number';
          const neg = filled && val < 0;
          return (
            <div
              key={slotIdx}
              className={`h-10 rounded-lg border flex items-center justify-center font-mono-tabular text-xs font-bold ${
                !filled
                  ? 'border-[#1E2C3A] bg-[#0B141E] text-[#334155]'
                  : neg
                    ? 'border-[#F07171] bg-[#2D151B] text-[#FCA5A5]'
                    : 'border-[#E0A43E]/70 bg-[#1A2330] text-white'
              }`}
            >
              {!filled ? `·${slotIdx + 1}` : val > 0 ? `+${val}` : val}
            </div>
          );
        })}
      </div>
    );
  };

  return (
    <div className="space-y-3.5" data-testid="pazaak-board">
      <div className="flex items-center justify-between font-mono-tabular text-xs text-[#94A3B8]">
        <span>SET {pazaak.roundNumber} · BEST OF 3 (9-CARD TABLE FILL = AUTO WIN)</span>
        <span className="text-[#E0A43E]">
          SETS: YOU {pazaak.playerSets}/2 — RIVAL {pazaak.dealerSets}/2
        </span>
      </div>

      <div className="rounded-2xl border border-[#2C3A4F] bg-[#09121B] p-4 space-y-3">
        {/* Opponent 9-Slot Table */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs font-mono-tabular">
            <span className="text-[#F4A6A6]">
              Rival Shark · Side Cards Left: {pazaak.dealerSideHand.length}
            </span>
            <span className={dSum > 20 ? 'text-[#F07171] font-bold' : 'text-white font-bold'}>
              SUM: {dSum}/20 {pazaak.dealerStood ? '· STOOD' : dSum > 20 ? '· BUSTED' : '· ACTIVE'}
            </span>
          </div>
          {renderTableGrid(pazaak.dealerTable)}
        </div>

        <div className="border-t border-[#1D2B3A]" />

        {/* Player 9-Slot Table */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs font-mono-tabular">
            <span className="text-[#4EBA87]">
              Your Table ({pazaak.playerTable.length}/9 slots)
            </span>
            <span
              className={
                pSum > 20
                  ? 'text-[#F07171] font-bold'
                  : pSum === 20
                    ? 'text-[#4EBA87] font-bold'
                    : 'text-white font-bold'
              }
            >
              SUM: {pSum}/20 {pSum === 20 ? '· LOCKED 20!' : pSum > 20 ? '· BUST RISK' : ''}
            </span>
          </div>
          {renderTableGrid(pazaak.playerTable)}
        </div>

        {/* Player +/- Side Deck with Polarity Flip */}
        <div className="border-t border-[#1D2B3A] pt-2.5 space-y-1.5">
          <div className="flex items-center justify-between text-[11px] font-mono-tabular text-[#94A3B8]">
            <span>Side Deck (1 per turn · ± cards can flip sign)</span>
            <span>{pazaak.sidePlayedThisTurn ? 'SIDE CARD USED THIS TURN' : 'READY'}</span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {pazaak.playerSideHand.map((card, idx) => {
              const canFlip = pazaak.playerSideFlippable[idx];
              return (
                <div key={`${idx}_${card}`} className="flex flex-col gap-1">
                  <button
                    type="button"
                    disabled={pazaak.matchFinished || pazaak.sidePlayedThisTurn}
                    onClick={() => handlePlaySide(idx)}
                    className={`min-h-[42px] rounded-xl border font-mono-tabular text-sm font-bold transition-all disabled:opacity-35 ${
                      card < 0
                        ? 'border-[#F07171]/70 bg-[#271419] text-[#FCA5A5] hover:border-[#F07171]'
                        : 'border-[#38BDF8]/70 bg-[#0F2334] text-[#7DD3FC] hover:border-[#38BDF8]'
                    }`}
                  >
                    [{idx + 1}] Play {card > 0 ? `+${card}` : card}
                  </button>
                  {canFlip && (
                    <button
                      type="button"
                      disabled={pazaak.matchFinished}
                      onClick={() => handleFlipSide(idx)}
                      className="min-h-[28px] rounded-lg border border-[#E0A43E]/40 bg-[#1B1710] font-mono-tabular text-[10px] font-semibold text-[#F4D18C] hover:border-[#E0A43E]"
                    >
                      Flip ± Sign [F]
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        <p className="text-xs text-center text-[#CBD5E1] font-medium pt-0.5">
          {pazaak.statusMessage}
        </p>
      </div>

      <div className="grid grid-cols-2 gap-2.5">
        <button
          type="button"
          disabled={pazaak.matchFinished}
          onClick={handleEndTurn}
          className="min-h-[46px] rounded-xl border border-[#2C3A4F] bg-[#16202C] text-xs font-bold text-white hover:border-[#4EA8DE] disabled:opacity-40"
        >
          End Turn &amp; Draw [E]
        </button>
        <button
          type="button"
          disabled={pazaak.matchFinished}
          onClick={handleStand}
          className="min-h-[46px] rounded-xl bg-[#E0A43E] text-xs font-bold text-[#0B0F14] hover:bg-[#EBBA61] disabled:opacity-40"
        >
          Stand ({pSum}/20) [S]
        </button>
      </div>
    </div>
  );
};

// ============================================================================
// 3. SENATE DIPLOMACY & DEJARIK HOLO-CHESS (5 Rounds + Leverage & Composure Meters)
// ============================================================================
const DIPLOMACY_ROUNDS = [
  {
    prompt: 'Rival launches an Aggressive Tariff & Savrip Vanguard Push.',
    mood: 'AGGRESSIVE · FLANK VULNERABLE',
    best: 'flank',
    alt: 'evidence',
    piece: 'SAVRIP',
  },
  {
    prompt: 'Rival stalls behind a Procedural Filibuster & Ngok Shield Wall.',
    mood: 'FORTIFIED · COALITION BREAKABLE',
    best: 'leverage',
    alt: 'evidence',
    piece: 'NGOK',
  },
  {
    prompt: 'Rival attempts a Covert Backroom Bribe & Strider Side-Gambit.',
    mood: 'SUBVERSIVE · EXPOSE OR PRESSURE',
    best: 'pressure',
    alt: 'evidence',
    piece: 'STRIDER',
  },
  {
    prompt: 'Rival circulates a doctored HoloNet dossier to sway Core delegates.',
    mood: 'DECEPTIVE · COUNTER-EVIDENCE WEAKNESS',
    best: 'evidence',
    alt: 'leverage',
    piece: 'HOUNJ',
  },
  {
    prompt: 'Final Floor Vote: Rival demands emergency executive veto power!',
    mood: 'ALL-IN GAMBIT · DIRECT COALITION CHECK',
    best: 'leverage',
    alt: 'pressure',
    piece: 'MANTEL',
  },
] as const;

export const DiplomacyDejarikGame: React.FC<{ onFinish: (won: boolean, score: number) => void }> = ({
  onFinish,
}) => {
  const [roundIdx, setRoundIdx] = useState(0);
  const [leverage, setLeverage] = useState(52);
  const [composure, setComposure] = useState(76);
  const [wins, setWins] = useState(0);
  const [lastOutcome, setLastOutcome] = useState<string>(
    'Match your diplomatic stance to the rival posture while keeping Composure above 25%.'
  );
  const doneRef = useRef(false);

  const pick = (move: 'flank' | 'leverage' | 'pressure' | 'evidence') => {
    if (doneRef.current) return;
    const cur = DIPLOMACY_ROUNDS[roundIdx];
    const isBest = move === cur.best;
    const isAlt = move === cur.alt;

    const levDelta = isBest ? 16 : isAlt ? 7 : -14;
    const compDelta = isBest ? 4 : isAlt ? -4 : -18;
    const nextWins = wins + (isBest || isAlt ? 1 : 0);
    const nextLev = Math.max(0, Math.min(100, leverage + levDelta));
    const nextComp = Math.max(0, Math.min(100, composure + compDelta));

    setWins(nextWins);
    setLeverage(nextLev);
    setComposure(nextComp);
    setLastOutcome(
      isBest
        ? `Decisive Counter! Coalition Leverage +${levDelta}%, Composure +${compDelta}%.`
        : isAlt
          ? `Measured Response: Coalition Leverage +${levDelta}%, Composure ${compDelta}%.`
          : `Outmaneuvered! Lost ${Math.abs(levDelta)}% Leverage and ${Math.abs(compDelta)}% Composure.`
    );
    playDatapadTone(isBest ? 'promote' : isAlt ? 'confirm' : 'hazard');

    if (nextComp <= 0 || roundIdx + 1 >= DIPLOMACY_ROUNDS.length) {
      doneRef.current = true;
      const won = nextComp > 0 && (nextLev >= 55 || nextWins >= 3);
      const score = Math.min(100, Math.max(20, Math.round(nextLev * 0.65 + nextComp * 0.25 + nextWins * 5)));
      window.setTimeout(() => {
        playDatapadTone(won ? 'victory' : 'alert');
        onFinish(won, score);
      }, 420);
    } else {
      setRoundIdx((r) => r + 1);
    }
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === '1') pick('flank');
      else if (e.key === '2') pick('leverage');
      else if (e.key === '3') pick('pressure');
      else if (e.key === '4') pick('evidence');
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const cur = DIPLOMACY_ROUNDS[roundIdx];

  return (
    <div className="space-y-3.5" data-testid="diplomacy-senate-game">
      {/* Dual Non-Hue-Only Telemetry Meters */}
      <div className="grid grid-cols-2 gap-3 text-[11px] font-mono-tabular">
        <div>
          <div className="flex justify-between text-[#4EBA87] mb-1">
            <span>COALITION LEVERAGE</span>
            <span>{leverage}% · {leverage >= 55 ? 'MAJORITY' : 'CONTESTED'}</span>
          </div>
          <div className="h-2.5 rounded-full bg-[#14231F] overflow-hidden border border-[#244239]">
            <div className="h-full bg-[#4EBA87] transition-all" style={{ width: `${leverage}%` }} />
          </div>
        </div>
        <div>
          <div className="flex justify-between text-[#38BDF8] mb-1">
            <span>DELEGATE COMPOSURE</span>
            <span>{composure}% · {composure >= 40 ? 'STEADY' : 'SHAKEN'}</span>
          </div>
          <div className="h-2.5 rounded-full bg-[#131F2C] overflow-hidden border border-[#233B52]">
            <div className="h-full bg-[#38BDF8] transition-all" style={{ width: `${composure}%` }} />
          </div>
        </div>
      </div>

      {/* Senate Rotunda & Dejarik Holo-Grid Arena */}
      <div className="rounded-xl border border-[#2C3A4F] bg-[#09111A] p-3.5 space-y-2">
        <div className="flex items-center justify-between font-mono-tabular text-[11px] text-[#E0A43E]">
          <span>CHAMBER ROUND {roundIdx + 1}/{DIPLOMACY_ROUNDS.length}</span>
          <span>RIVAL POSTURE: {cur.mood}</span>
        </div>

        <svg viewBox="0 0 380 116" className="w-full h-28">
          {/* Concentric Senate Repulsor Pods & Dejarik Grid */}
          <ellipse cx="190" cy="76" rx="164" ry="34" fill="#0D2234" stroke="#38BDF8" strokeWidth="1.5" />
          <ellipse
            cx="190"
            cy="76"
            rx="114"
            ry="22"
            fill="none"
            stroke="#38BDF8"
            strokeOpacity="0.45"
            strokeDasharray="6 4"
          />
          <ellipse cx="190" cy="76" rx="52" ry="12" fill="rgba(56,189,248,0.18)" stroke="#38BDF8" />
          {/* Left Player Repulsor Pod */}
          <g transform="translate(66, 56)">
            <ellipse cx="0" cy="12" rx="22" ry="7" fill="#17384C" stroke="#4EBA87" strokeWidth="1.5" />
            <circle cx="0" cy="2" r="5" fill="#4EBA87" />
          </g>
          {/* Right Rival Repulsor Pod */}
          <g transform="translate(314, 56)">
            <ellipse cx="0" cy="12" rx="22" ry="7" fill="#3A1D24" stroke="#F07171" strokeWidth="1.5" />
            <circle cx="0" cy="2" r="5" fill="#F07171" />
          </g>
          {/* Central Holo Projection */}
          <polygon
            points="190,12 162,68 218,68"
            fill="rgba(224,164,62,0.28)"
            stroke="#E0A43E"
            strokeWidth="1.5"
          />
          <text
            x="190"
            y="50"
            textAnchor="middle"
            fill="#F4D18C"
            fontSize="10"
            fontFamily="monospace"
            fontWeight="bold"
          >
            {cur.piece}
          </text>
        </svg>

        <div className="text-sm font-semibold text-white text-center">{cur.prompt}</div>
        <div className="text-xs text-[#94A3B8] text-center">{lastOutcome}</div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => pick('flank')}
          className="min-h-[46px] rounded-xl border border-[#253142] bg-[#16202C] px-3.5 py-2 text-left hover:border-[#4EA8DE]"
        >
          <div className="text-xs font-bold text-white">[1] Agile Flank Maneuver</div>
          <div className="text-[11px] text-[#94A3B8]">Counters Aggressive Tariff &amp; Savrip Push</div>
        </button>
        <button
          type="button"
          onClick={() => pick('leverage')}
          className="min-h-[46px] rounded-xl border border-[#253142] bg-[#16202C] px-3.5 py-2 text-left hover:border-[#E0A43E]"
        >
          <div className="text-xs font-bold text-white">[2] Coalition Bloc Vote</div>
          <div className="text-[11px] text-[#94A3B8]">Shatters Filibusters &amp; Executive Vetoes</div>
        </button>
        <button
          type="button"
          onClick={() => pick('pressure')}
          className="min-h-[46px] rounded-xl border border-[#253142] bg-[#16202C] px-3.5 py-2 text-left hover:border-[#4EBA87]"
        >
          <div className="text-xs font-bold text-white">[3] Direct Floor Pressure</div>
          <div className="text-[11px] text-[#94A3B8]">Shuts down Backroom Gambits</div>
        </button>
        <button
          type="button"
          onClick={() => pick('evidence')}
          className="min-h-[46px] rounded-xl border border-[#253142] bg-[#16202C] px-3.5 py-2 text-left hover:border-[#38BDF8]"
        >
          <div className="text-xs font-bold text-white">[4] Present HoloNet Audit</div>
          <div className="text-[11px] text-[#94A3B8]">Debunks Doctored Smears &amp; Stabilizes Vote</div>
        </button>
      </div>
    </div>
  );
};

// ============================================================================
// 4. NEW: GALACTIC EXCHANGE SPOT ARBITRAGE (Live Dual Price Chart + News Wire)
// ============================================================================
export const TradeArbitrageGame: React.FC<{ onFinish: (won: boolean, score: number) => void }> = ({
  onFinish,
}) => {
  const [trade, setTrade] = useState(() => createTradeArbitrageState());
  const chartRef = useRef<HTMLCanvasElement | null>(null);
  const doneRef = useRef(false);

  const netWorth = getTradeNetWorth(trade);

  const checkFinish = (next: ReturnType<typeof createTradeArbitrageState>) => {
    setTrade(next);
    if (next.finished && !doneRef.current) {
      doneRef.current = true;
      const finalWorth = getTradeNetWorth(next);
      const score = scoreTradeArbitrage(finalWorth, next.targetCredits);
      playDatapadTone(next.won ? 'victory' : 'alert');
      window.setTimeout(() => onFinish(next.won, score), 900);
    }
  };

  const handleOrder = (commodity: 'coaxium' | 'bacta', action: 'buy' | 'sell', qty: number) => {
    if (doneRef.current || trade.finished) return;
    playDatapadTone(action === 'buy' ? 'tap' : 'credits');
    setTrade((prev) => executeTradeOrder(prev, commodity, action, qty));
  };

  const handleAdvanceTick = () => {
    if (doneRef.current || trade.finished) return;
    playDatapadTone('nav');
    checkFinish(stepTradeMarket(trade));
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (doneRef.current || trade.finished) return;
      const k = e.key.toLowerCase();
      if (k === 'q') handleOrder('coaxium', 'buy', 2);
      else if (k === 'w') handleOrder('coaxium', 'sell', 2);
      else if (k === 'a') handleOrder('bacta', 'buy', 2);
      else if (k === 's') handleOrder('bacta', 'sell', 2);
      else if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        handleAdvanceTick();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  useEffect(() => {
    const canvas = chartRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const W = canvas.width;
    const H = canvas.height;
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#07111D');
    bg.addColorStop(1, '#040910');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // Subtle exchange grid lines
    ctx.strokeStyle = 'rgba(78, 168, 222, 0.14)';
    ctx.lineWidth = 1;
    for (let y = 24; y < H; y += 30) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(W, y);
      ctx.stroke();
    }

    const drawSeries = (history: number[], color: string, rgb: string, label: string) => {
      if (history.length < 2) return;
      const minP = 70;
      const maxP = 470;
      const pts = history.map((p, idx) => ({
        x: 18 + (idx / Math.max(1, history.length - 1)) * (W - 76),
        y: H - 18 - ((p - minP) / (maxP - minP)) * (H - 36),
      }));

      // Translucent gradient area fill beneath curve
      const areaGrad = ctx.createLinearGradient(0, 12, 0, H - 12);
      areaGrad.addColorStop(0, `rgba(${rgb}, 0.28)`);
      areaGrad.addColorStop(1, `rgba(${rgb}, 0.01)`);
      ctx.fillStyle = areaGrad;
      ctx.beginPath();
      ctx.moveTo(pts[0].x, H - 12);
      pts.forEach((pt) => ctx.lineTo(pt.x, pt.y));
      ctx.lineTo(pts[pts.length - 1].x, H - 12);
      ctx.closePath();
      ctx.fill();

      // Glowing curve line
      ctx.save();
      ctx.shadowColor = color;
      ctx.shadowBlur = 8;
      ctx.strokeStyle = color;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      pts.forEach((pt, idx) => {
        if (idx === 0) ctx.moveTo(pt.x, pt.y);
        else ctx.lineTo(pt.x, pt.y);
      });
      ctx.stroke();
      ctx.restore();

      const lastP = history[history.length - 1];
      const lastPt = pts[pts.length - 1];
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(lastPt.x, lastPt.y, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(lastPt.x, lastPt.y, 1.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = color;
      ctx.font = 'bold 10px monospace';
      ctx.fillText(`${label} ${lastP}`, lastPt.x + 8, Math.max(12, Math.min(H - 8, lastPt.y + 3)));
    };

    drawSeries(trade.coaxiumHistory, '#E0A43E', '224, 164, 62', 'CX');
    drawSeries(trade.bactaHistory, '#38BDF8', '56, 189, 248', 'BC');
    drawHoloScanlinesAndBrackets(ctx, W, H, 'rgba(78, 186, 135, 0.35)');
  }, [trade.coaxiumHistory, trade.bactaHistory]);

  return (
    <div className="space-y-3" data-testid="trade-arbitrage-game">
      <div className="flex flex-wrap items-center justify-between gap-2 font-mono-tabular text-xs">
        <span className="text-[#94A3B8]">
          MARKET TICK {trade.tick}/{trade.maxTicks} · CASH: {trade.credits.toLocaleString()} CR
        </span>
        <span className={netWorth >= trade.targetCredits ? 'text-[#4EBA87] font-bold' : 'text-[#E0A43E] font-bold'}>
          NET WORTH: {netWorth.toLocaleString()} / {trade.targetCredits.toLocaleString()} CR
        </span>
      </div>

      {/* Live HoloNet Exchange Chart + Upcoming Catalyst Wire */}
      <div className="rounded-xl border border-[#2C3A4F] bg-[#08101A] p-3 space-y-2">
        <div className="flex items-center justify-between text-[11px] font-mono-tabular">
          <span className="text-[#E0A43E]">■ COAXIUM (CX): {trade.coaxiumPrice} CR</span>
          <span className="text-[#38BDF8]">● BACTA (BC): {trade.bactaPrice} CR</span>
        </div>
        <canvas
          ref={chartRef}
          width={420}
          height={126}
          className="w-full rounded-lg border border-[#1E2C3D] bg-[#070D15] block"
        />
        <div className="rounded-lg border border-[#25364A] bg-[#0D1824] px-3 py-2">
          <div className="text-[10px] font-mono-tabular uppercase text-[#4EBA87]">
            HoloNet Market Wire (Next Tick Forecast)
          </div>
          <div className="text-xs font-semibold text-white mt-0.5">
            {trade.upcomingNews.headline}
          </div>
        </div>
      </div>

      {/* Dual Commodity Trading Desks */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        {/* Coaxium Desk */}
        <div className="rounded-xl border border-[#3B2E1E] bg-[#14110C] p-3 space-y-2">
          <div className="flex items-center justify-between font-mono-tabular text-xs">
            <span className="font-bold text-[#F4D18C]">COAXIUM CELLS</span>
            <span className="text-[#94A3B8]">HELD: {trade.coaxiumQty}</span>
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              disabled={trade.finished || trade.credits < trade.coaxiumPrice}
              onClick={() => handleOrder('coaxium', 'buy', 2)}
              className="min-h-[40px] rounded-lg border border-[#E0A43E]/60 bg-[#261D10] text-xs font-bold text-[#F4D18C] hover:border-[#E0A43E] disabled:opacity-35"
            >
              [Q] Buy 2×
            </button>
            <button
              type="button"
              disabled={trade.finished || trade.credits < trade.coaxiumPrice}
              onClick={() => handleOrder('coaxium', 'buy', 99)}
              className="min-h-[40px] rounded-lg border border-[#E0A43E]/40 bg-[#1C160D] text-xs font-semibold text-[#E0A43E] hover:border-[#E0A43E] disabled:opacity-35"
            >
              Buy Max
            </button>
            <button
              type="button"
              disabled={trade.finished || trade.coaxiumQty <= 0}
              onClick={() => handleOrder('coaxium', 'sell', 2)}
              className="min-h-[40px] rounded-lg border border-[#2C3A4F] bg-[#18222F] text-xs font-bold text-white hover:border-[#4EBA87] disabled:opacity-35"
            >
              [W] Sell 2×
            </button>
            <button
              type="button"
              disabled={trade.finished || trade.coaxiumQty <= 0}
              onClick={() => handleOrder('coaxium', 'sell', 99)}
              className="min-h-[40px] rounded-lg border border-[#2C3A4F] bg-[#18222F] text-xs font-semibold text-[#7BE3B5] hover:border-[#4EBA87] disabled:opacity-35"
            >
              Sell All
            </button>
          </div>
        </div>

        {/* Bacta Desk */}
        <div className="rounded-xl border border-[#1E3346] bg-[#0C141D] p-3 space-y-2">
          <div className="flex items-center justify-between font-mono-tabular text-xs">
            <span className="font-bold text-[#7DD3FC]">BACTA CYLINDERS</span>
            <span className="text-[#94A3B8]">HELD: {trade.bactaQty}</span>
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              disabled={trade.finished || trade.credits < trade.bactaPrice}
              onClick={() => handleOrder('bacta', 'buy', 2)}
              className="min-h-[40px] rounded-lg border border-[#38BDF8]/60 bg-[#0F2436] text-xs font-bold text-[#7DD3FC] hover:border-[#38BDF8] disabled:opacity-35"
            >
              [A] Buy 2×
            </button>
            <button
              type="button"
              disabled={trade.finished || trade.credits < trade.bactaPrice}
              onClick={() => handleOrder('bacta', 'buy', 99)}
              className="min-h-[40px] rounded-lg border border-[#38BDF8]/40 bg-[#0B1B29] text-xs font-semibold text-[#38BDF8] hover:border-[#38BDF8] disabled:opacity-35"
            >
              Buy Max
            </button>
            <button
              type="button"
              disabled={trade.finished || trade.bactaQty <= 0}
              onClick={() => handleOrder('bacta', 'sell', 2)}
              className="min-h-[40px] rounded-lg border border-[#2C3A4F] bg-[#18222F] text-xs font-bold text-white hover:border-[#4EBA87] disabled:opacity-35"
            >
              [S] Sell 2×
            </button>
            <button
              type="button"
              disabled={trade.finished || trade.bactaQty <= 0}
              onClick={() => handleOrder('bacta', 'sell', 99)}
              className="min-h-[40px] rounded-lg border border-[#2C3A4F] bg-[#18222F] text-xs font-semibold text-[#7BE3B5] hover:border-[#4EBA87] disabled:opacity-35"
            >
              Sell All
            </button>
          </div>
        </div>
      </div>

      <div className="flex items-center justify-between gap-3">
        <span className="text-xs text-[#CBD5E1] truncate">{trade.lastActionNote}</span>
        <button
          type="button"
          disabled={trade.finished}
          onClick={handleAdvanceTick}
          className="min-h-[44px] px-4 rounded-xl bg-[#E0A43E] text-xs font-bold text-[#0B0F14] hover:bg-[#EBBA61] shrink-0 disabled:opacity-40"
        >
          {trade.tick >= trade.maxTicks ? 'Closing Bell [Space]' : 'Next Market Tick [Space]'}
        </button>
      </div>
    </div>
  );
};
