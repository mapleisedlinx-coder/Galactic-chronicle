import type { MinigameScenario } from '../../engine/minigameScenarios';
import { RunMeter } from './RunMeter';
import React, { useEffect, useRef, useState } from 'react';
import { getEraCombatLore, type ResolvedEraCombatLore } from '../../engine/eraLoreProfile';
import {
  createPazaakMatch,
  createTradeArbitrageState,
  executeTradeOrder,
  flipPazaakSideCard,
  getTradeNetWorth,
  pazaakEndTurnOrStand,
  playPazaakSideCard,
  scoreTradeArbitrage,
  stepTradeMarket,
  sumCards,
} from '../../engine/minigameLogic';
import {
  KESSEL_SHIFT_TOKENS,
  applyKesselCheatResult,
  chooseKesselImpostorValue,
  createKesselSabaccSession,
  evaluateKesselHand,
  playKesselShiftToken,
  stepKesselPlayerAction,
  type KesselSabaccCard,
  type KesselSabaccSession,
  type ShiftTokenId,
} from '../../engine/outlawsGambling';
import { playDatapadTone } from '../../engine/sound';
import { drawHoloScanlinesAndBrackets } from './shared';
import { drawHoloDejarikCreature } from './combatCanvasShared';
import { BackdropCanvas } from './BackdropCanvas';
import { paintBackdrop, paintCornerBevels, paintVignette } from './canvasArt';
import {
  clearUndoStack,
  createSingleFireGuard,
  createUndoStack,
  popUndoSnapshot,
  pushUndoSnapshot,
} from '../../engine/minigames/runtime';

// ============================================================================
// 1. STAR WARS OUTLAWS KESSEL SABACC (Sand & Blood Decks, Sylops, Impostor Dice, Shift Tokens & Cheats)
// ============================================================================
export const SabaccGame: React.FC<{
  onFinish: (won: boolean, score: number) => void;
  lore?: ResolvedEraCombatLore;
}> = ({ onFinish, lore }) => {
  const eraLore = lore ?? getEraCombatLore();
  const [session, setSession] = useState<KesselSabaccSession>(() =>
    createKesselSabaccSession('minigame', 250, eraLore, 4)
  );
  const doneRef = useRef(false);

  const playerSeat = session.seats[0];
  const playerEval = evaluateKesselHand(
    playerSeat.sandCard,
    playerSeat.bloodCard,
    session.cookTheBooksActive
  );

  const settleIfEnded = (next: KesselSabaccSession) => {
    setSession(next);
    if (doneRef.current) return;
    if (next.phase === 'round_reveal' || next.phase === 'match_over') {
      doneRef.current = true;
      const won = next.outcome === 'win' || next.winnerSeatId === 'player';
      const evalFinal = evaluateKesselHand(
        next.seats[0].sandCard,
        next.seats[0].bloodCard,
        next.cookTheBooksActive
      );
      const score = next.caughtCheating
        ? 18
        : won
          ? Math.min(100, evalFinal.isPureSabacc ? 100 : evalFinal.isSabacc ? 92 : 82)
          : Math.max(25, 42 - evalFinal.difference * 5);
      playDatapadTone(won ? 'victory' : 'alert');
      window.setTimeout(() => onFinish(won, score), 1150);
    }
  };

  const doAction = (
    action:
      | { kind: 'draw_deck'; family: 'sand' | 'blood' }
      | { kind: 'take_discard'; family: 'sand' | 'blood' }
      | { kind: 'stand' }
      | { kind: 'pick_double_draw'; cardId: string }
  ) => {
    if (doneRef.current || session.phase !== 'playing') return;
    playDatapadTone(action.kind === 'stand' ? 'confirm' : 'sabacc');
    settleIfEnded(stepKesselPlayerAction(session, action));
  };

  const handleShiftToken = (tokenId: ShiftTokenId) => {
    if (doneRef.current || session.phase !== 'playing') return;
    playDatapadTone('promote');
    setSession((prev) => playKesselShiftToken(prev, tokenId));
  };

  const handleQuickCheat = (cheat: 'companion_peek' | 'double_draw' | 'magnetic_dice') => {
    if (doneRef.current) return;
    const success = Math.random() < 0.78;
    playDatapadTone(success ? 'hyperspace' : 'hazard');
    settleIfEnded(
      applyKesselCheatResult(session, cheat, success, {
        family: Math.random() < 0.5 ? 'sand' : 'blood',
      })
    );
  };

  const handleImpostorPick = (val: number) => {
    if (doneRef.current || session.phase !== 'impostor_dice') return;
    playDatapadTone('sabacc');
    settleIfEnded(chooseKesselImpostorValue(session, val));
  };

  const handleQuickPlay = () => {
    if (doneRef.current) return;
    let cur = session;
    let guard = 0;
    while (cur.phase === 'playing' && guard < 6) {
      cur = stepKesselPlayerAction(cur, { kind: 'stand' });
      guard += 1;
    }
    if (cur.phase === 'impostor_dice' && cur.impostorDiceRoll) {
      cur = chooseKesselImpostorValue(cur, cur.impostorDiceRoll[0]);
    }
    settleIfEnded(cur);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (doneRef.current || session.phase !== 'playing') return;
      if (e.key === '1') doAction({ kind: 'draw_deck', family: 'sand' });
      else if (e.key === '2') doAction({ kind: 'draw_deck', family: 'blood' });
      else if (e.key === '3') doAction({ kind: 'take_discard', family: 'sand' });
      else if (e.key === '4') doAction({ kind: 'take_discard', family: 'blood' });
      else if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        doAction({ kind: 'stand' });
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const renderKesselCard = (card: KesselSabaccCard, hidden = false, small = false) => {
    const isSand = card.family === 'sand';
    const stroke = hidden
      ? '#334155'
      : card.kind === 'sylop'
        ? '#38BDF8'
        : isSand
          ? '#E0A43E'
          : '#F07171';
    const bg = hidden ? '#0D131C' : isSand ? '#261C0D' : '#2C1216';
    const label = hidden
      ? '?'
      : card.kind === 'sylop'
        ? 'SYL'
        : card.kind === 'impostor'
          ? card.resolvedValue
            ? `${card.resolvedValue}*`
            : 'IMP'
          : `${card.value}`;
    return (
      <div
        className={`${small ? 'w-11 h-14 text-xs' : 'w-16 h-24 text-lg'} rounded-xl border-2 flex flex-col items-center justify-center font-mono-tabular font-bold shadow-md`}
        style={{ borderColor: stroke, backgroundColor: bg, color: hidden ? '#64748B' : '#FFFFFF' }}
      >
        <span className="text-[8px] uppercase tracking-wider opacity-75">
          {hidden ? 'LOCK' : isSand ? 'SAND' : 'BLOOD'}
        </span>
        <span className="leading-none mt-0.5">{label}</span>
      </div>
    );
  };

  return (
    <div className="space-y-3" data-testid="sabacc-board">
      <RunMeter label="Suspicion" value={session.suspicion} max={100}
        cue={session.suspicion >= 60 ? 'High risk · play it safe' : 'A lower pair beats a higher pair'} alert={session.suspicion >= 60} />
      <div className="flex flex-wrap items-center justify-between gap-2 font-mono-tabular text-xs text-[#94A3B8]">
        <span className="text-[#E0A43E] font-bold">
          {eraLore.cantinaVenue} · KESSEL SABACC · TURN {session.turn}/{session.maxTurns}
        </span>
        <span className={session.suspicion >= 60 ? 'text-[#F07171] font-bold' : 'text-[#7DD3FC]'}>
          CHIPS: {playerSeat.chips} · SUSPICION: {session.suspicion}%
        </span>
      </div>

      {/* 4-Player Outlaws Cantina Table — Painted Emerald Baize & Mahogany */}
      <div className="relative rounded-2xl border border-[#7c5c38] p-3.5 space-y-3 overflow-hidden shadow-[0_14px_34px_rgba(0,0,0,0.48)]">
        <BackdropCanvas backdrop="cantina" dim={0.34} moteColor="rgba(244,209,140,0.34)" moteCount={12} cornerColor="rgba(224,164,62,0.55)" />
        {/* 3 Syndicate Rivals */}
        <div className="relative z-10 grid grid-cols-3 gap-2">
          {session.seats.slice(1).map((seat) => {
            const revealed =
              seat.peekedByPlayer || session.phase === 'round_reveal' || session.phase === 'match_over';
            return (
              <div
                key={seat.id}
                className="rounded-xl border border-[#1E3B30] bg-[#071510]/85 p-2 flex flex-col items-center gap-1"
              >
                <div className="text-[10px] font-mono-tabular font-bold text-[#CBD5E1] truncate max-w-full">
                  {seat.name}
                </div>
                <div className="flex items-center gap-1">
                  {renderKesselCard(seat.sandCard, !revealed, true)}
                  {renderKesselCard(seat.bloodCard, !revealed, true)}
                </div>
                <div className="text-[9px] font-mono-tabular text-[#E0A43E]">
                  {seat.chips} CHIPS {seat.stoodThisTurn ? '· STOOD' : ''}
                </div>
              </div>
            );
          })}
        </div>

        {/* Center Discard Wells */}
        <div className="relative z-10 flex items-center justify-center gap-6 py-1.5 border-y border-[#E0A43E]/25 bg-[#051410]/45 rounded-lg">
          <div className="flex flex-col items-center gap-1">
            <span className="text-[9px] font-mono-tabular uppercase text-[#F4D18C]">Sand Discard</span>
            {renderKesselCard(session.sandDiscard, false, true)}
          </div>
          <div className="text-center font-mono-tabular">
            <div className="text-[10px] uppercase text-[#7BE3B5]">TARGET</div>
            <div className="text-xs font-bold text-white">
              {session.cookTheBooksActive ? '6-6 COOKED!' : '1-1 PRIME'}
            </div>
            <div className="text-[9px] text-[#CBD5E1]">or Sylop Pair</div>
          </div>
          <div className="flex flex-col items-center gap-1">
            <span className="text-[9px] font-mono-tabular uppercase text-[#FCA5A5]">Blood Discard</span>
            {renderKesselCard(session.bloodDiscard, false, true)}
          </div>
        </div>

        {/* Player Hand */}
        <div className="relative z-10 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            {renderKesselCard(playerSeat.sandCard, false, false)}
            {renderKesselCard(playerSeat.bloodCard, false, false)}
          </div>
          <div className="flex-1 min-w-[160px] space-y-1">
            <div className="text-[10px] font-mono-tabular uppercase text-[#7DD3FC]">Your Hand Rank</div>
            <div className="text-sm font-bold font-mono-tabular text-[#4EBA87]">{playerEval.label}</div>
            <div className="text-[11px] text-[#CBD5E1] leading-snug">{session.statusMessage}</div>
          </div>
        </div>

        {/* Double Draw Choice */}
        {session.doubleDrawCards && (
          <div className="relative z-10 rounded-xl border border-[#38BDF8] bg-[#0B2030]/92 p-2.5 space-y-1.5">
            <div className="text-[10px] font-mono-tabular uppercase text-[#7DD3FC]">
              Double Draw Cheat — Pick 1 Card to Slip Into Hand:
            </div>
            <div className="flex items-center gap-2">
              {session.doubleDrawCards.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => doAction({ kind: 'pick_double_draw', cardId: c.id })}
                  className="min-h-[42px] px-3 rounded-lg border border-[#38BDF8] bg-[#102E44] text-xs font-bold text-white"
                >
                  Keep {c.family.toUpperCase()} {c.kind === 'number' ? c.value : c.kind.toUpperCase()}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Impostor Dice Reveal */}
        {session.phase === 'impostor_dice' && session.impostorDiceRoll && (
          <div className="relative z-10 rounded-xl border border-[#E0A43E] bg-[#21180D]/92 p-2.5 space-y-2">
            <div className="text-xs font-bold text-[#F4D18C]">
              IMPOSTOR DICE REVEAL — Pick Die Value or Rig Magnetic Dice:
            </div>
            <div className="flex flex-wrap gap-2">
              {session.impostorDiceRoll.map((die, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => handleImpostorPick(die)}
                  className="min-h-[42px] px-4 rounded-lg bg-[#E0A43E] text-xs font-bold text-[#0B0F14]"
                >
                  Assign [{die}]
                </button>
              ))}
              <button
                type="button"
                onClick={() => handleQuickCheat('magnetic_dice')}
                className="min-h-[42px] px-3 rounded-lg border border-[#F07171] bg-[#2D1418] text-xs font-bold text-[#FCA5A5]"
              >
                Magnetic Dice Cheat
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Shift Tokens + Outlaws Cheats Row */}
      {session.phase === 'playing' && (
        <div className="flex flex-wrap items-center gap-1.5">
          {playerSeat.shiftTokens.map((tokId) => {
            const def = KESSEL_SHIFT_TOKENS.find((d) => d.id === tokId);
            return (
              <button
                key={tokId}
                type="button"
                onClick={() => handleShiftToken(tokId)}
                className="min-h-[44px] px-3 rounded-lg border border-[#E0A43E]/60 bg-[#221A0E] text-xs font-bold text-[#F4D18C] hover:border-[#E0A43E]"
              >
                Token: {def?.name ?? tokId}
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => handleQuickCheat('companion_peek')}
            className="min-h-[44px] px-3 rounded-lg border border-[#38BDF8]/60 bg-[#0E2233] text-xs font-bold text-[#7DD3FC]"
          >
            {eraLore.companionDroid} Peek
          </button>
          <button
            type="button"
            onClick={() => handleQuickCheat('double_draw')}
            className="min-h-[44px] px-3 rounded-lg border border-[#C084FC]/60 bg-[#211333] text-xs font-bold text-[#E9D5FF]"
          >
            Double Draw Cheat
          </button>
          <button
            type="button"
            onClick={handleQuickPlay}
            className="min-h-[44px] px-3 rounded-lg border border-[#2C3A4F] bg-[#131C27] text-xs font-semibold text-[#CBD5E1] ml-auto"
          >
            Quick Play
          </button>
        </div>
      )}

      {/* Primary Action Controls */}
      {session.phase === 'playing' && (
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
          <button
            type="button"
            onClick={() => doAction({ kind: 'draw_deck', family: 'sand' })}
            className="min-h-[44px] rounded-xl border border-[#E0A43E]/60 bg-[#241B0D] text-xs font-bold text-[#F4D18C]"
          >
            [1] Draw Sand
          </button>
          <button
            type="button"
            onClick={() => doAction({ kind: 'draw_deck', family: 'blood' })}
            className="min-h-[44px] rounded-xl border border-[#F07171]/60 bg-[#281317] text-xs font-bold text-[#FCA5A5]"
          >
            [2] Draw Blood
          </button>
          <button
            type="button"
            onClick={() => doAction({ kind: 'take_discard', family: 'sand' })}
            className="min-h-[44px] rounded-xl border border-[#2C3A4F] bg-[#16202C] text-xs font-semibold text-white"
          >
            [3] Take Sand
          </button>
          <button
            type="button"
            onClick={() => doAction({ kind: 'take_discard', family: 'blood' })}
            className="min-h-[44px] rounded-xl border border-[#2C3A4F] bg-[#16202C] text-xs font-semibold text-white"
          >
            [4] Take Blood
          </button>
          <button
            type="button"
            onClick={() => doAction({ kind: 'stand' })}
            className="col-span-2 sm:col-span-1 min-h-[44px] rounded-xl bg-[#4EBA87] text-xs font-bold text-[#07140E]"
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
export const CantinaPazaakGame: React.FC<{
  onFinish: (won: boolean, score: number) => void;
  lore?: ResolvedEraCombatLore;
}> = ({ onFinish, lore }) => {
  const eraLore = lore ?? getEraCombatLore();
  const [pazaak, setPazaak] = useState(() => createPazaakMatch());
  const [turnUndo, setTurnUndo] = useState(() => createUndoStack<ReturnType<typeof createPazaakMatch>>(6));
  const doneRef = useRef(false);
  const guardRef = useRef(createSingleFireGuard());

  const pSum = sumCards(pazaak.playerTable);
  const dSum = sumCards(pazaak.dealerTable);

  const triggerNext = (nextState: ReturnType<typeof createPazaakMatch>) => {
    setPazaak(nextState);
    if (nextState.matchFinished && !doneRef.current && guardRef.current.tryFire()) {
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
    if (doneRef.current || pazaak.matchFinished || pazaak.sidePlayedThisTurn) return;
    setTurnUndo((u) => pushUndoSnapshot(u, pazaak));
    playDatapadTone('sabacc');
    triggerNext(playPazaakSideCard(pazaak, idx));
  };

  const handleFlipSide = (idx: number) => {
    if (doneRef.current || pazaak.matchFinished) return;
    setTurnUndo((u) => pushUndoSnapshot(u, pazaak));
    playDatapadTone('nav');
    setPazaak((prev) => flipPazaakSideCard(prev, idx));
  };

  const handleUndoPazaak = () => {
    if (doneRef.current || pazaak.matchFinished) return;
    const { stack, snapshot } = popUndoSnapshot(turnUndo);
    if (!snapshot) return;
    setTurnUndo(stack);
    setPazaak(snapshot);
    playDatapadTone('tap');
  };

  const handleEndTurn = () => {
    if (doneRef.current || pazaak.matchFinished) return;
    setTurnUndo((u) => clearUndoStack(u));
    playDatapadTone('tap');
    triggerNext(pazaakEndTurnOrStand(pazaak, false));
  };

  const handleStand = () => {
    if (doneRef.current || pazaak.matchFinished) return;
    setTurnUndo((u) => clearUndoStack(u));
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
      } else if (e.key.toLowerCase() === 'z') {
        handleUndoPazaak();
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
      <RunMeter label="Table" value={pSum} max={20}
        cue={pSum > 20 ? 'Cut ' + (pSum - 20) + ' to avoid a bust' : pSum === 20 ? 'Perfect · stand' : 'Room for +' + (20 - pSum)} alert={pSum > 20} />
      <div className="flex flex-wrap items-center justify-between gap-2 font-mono-tabular text-xs text-[#94A3B8]">
        <span>
          {eraLore.cantinaVenue} · SET {pazaak.roundNumber} · BEST OF 3
        </span>
        <span className="text-[#E0A43E]">
          SETS: YOU {pazaak.playerSets}/2 — {eraLore.syndicateRivals[0].toUpperCase()} {pazaak.dealerSets}/2
        </span>
      </div>

      <div className="relative rounded-2xl border border-[#7c5c38] p-4 space-y-3 overflow-hidden shadow-[0_14px_34px_rgba(0,0,0,0.48)]">
        <BackdropCanvas backdrop="cantina" dim={0.38} moteColor="rgba(125,211,252,0.28)" moteCount={10} cornerColor="rgba(224,164,62,0.5)" />
        {/* Opponent 9-Slot Table */}
        <div className="relative z-10 space-y-1.5">
          <div className="flex items-center justify-between text-xs font-mono-tabular">
            <span className="text-[#F4A6A6]">
              {eraLore.syndicateRivals[0]} · Side Cards Left: {pazaak.dealerSideHand.length}
            </span>
            <span className={dSum > 20 ? 'text-[#F07171] font-bold' : 'text-white font-bold'}>
              SUM: {dSum}/20 {pazaak.dealerStood ? '· STOOD' : dSum > 20 ? '· BUSTED' : '· ACTIVE'}
            </span>
          </div>
          {renderTableGrid(pazaak.dealerTable)}
        </div>

        <div className="relative z-10 border-t border-[#E0A43E]/25" />

        {/* Player 9-Slot Table */}
        <div className="relative z-10 space-y-1.5">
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
        <div className="relative z-10 border-t border-[#E0A43E]/25 pt-2.5 space-y-1.5">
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
                    className={`min-h-[44px] rounded-xl border font-mono-tabular text-sm font-bold transition-all disabled:opacity-35 ${
                      card < 0
                        ? 'border-[#F07171]/70 bg-[#271419] text-[#FCA5A5] hover:border-[#F07171]'
                        : 'border-[#38BDF8]/70 bg-[#0F2334] text-[#7DD3FC] hover:border-[#38BDF8]'
                    }`}
                  >
                    [{idx + 1}] Play {card > 0 ? `+${card}` : card}
                    <span className="block text-[11px]">
                      {pSum + card > 20 ? 'Bust' : pSum + card === 20 ? 'Perfect 20' : 'Total ' + (pSum + card)}
                    </span>
                  </button>
                  {canFlip && (
                    <button
                      type="button"
                      disabled={pazaak.matchFinished}
                      onClick={() => handleFlipSide(idx)}
                      className="min-h-[44px] rounded-lg border border-[#E0A43E]/40 bg-[#1B1710] font-mono-tabular text-xs font-semibold text-[#F4D18C] hover:border-[#E0A43E]"
                    >
                      Flip ± Sign [F]
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        <p className="relative z-10 text-xs text-center text-[#F1F5F9] font-medium pt-0.5 bg-[#051410]/55 rounded-md py-1 px-2">
          {pazaak.statusMessage}
        </p>
      </div>

      <div className="grid grid-cols-3 gap-2">
        <button
          type="button"
          data-testid="pazaak-undo"
          disabled={pazaak.matchFinished || turnUndo.past.length === 0}
          onClick={handleUndoPazaak}
          className="gc-undo-btn"
        >
          Undo [Z]
        </button>
        <button
          type="button"
          disabled={pazaak.matchFinished}
          onClick={handleEndTurn}
          className="min-h-[46px] rounded-xl border border-[#2C3A4F] bg-[#16202C] text-xs font-bold text-white hover:border-[#4EA8DE] disabled:opacity-40"
        >
          End Turn [E]
        </button>
        <button
          type="button"
          disabled={pazaak.matchFinished}
          onClick={handleStand}
          className="min-h-[46px] rounded-xl bg-[#E0A43E] text-xs font-bold text-[#0B0F14] hover:bg-[#EBBA61] disabled:opacity-40"
        >
          Stand ({pSum}) [S]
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

export const DiplomacyDejarikGame: React.FC<{
  onFinish: (won: boolean, score: number) => void;
  lore?: ResolvedEraCombatLore;
}> = ({ onFinish, lore }) => {
  const eraLore = lore ?? getEraCombatLore();
  const [roundIdx, setRoundIdx] = useState(0);
  const [leverage, setLeverage] = useState(52);
  const [composure, setComposure] = useState(76);
  const [wins, setWins] = useState(0);
  const [lastOutcome, setLastOutcome] = useState<string>(
    `${eraLore.allied.factionName} Delegation vs ${eraLore.enemy.factionName} Bloc — counter the rival Dejarik posture!`
  );
  const doneRef = useRef(false);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const roundIdxRef = useRef(roundIdx);
  roundIdxRef.current = roundIdx;
  const leverageRef = useRef(leverage);
  leverageRef.current = leverage;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    let time = 0;
    let last = performance.now();
    let raf = 0;

    const pieceKinds: Array<'savrip' | 'ngok' | 'strider' | 'houjix'> = [
      'savrip',
      'ngok',
      'strider',
      'houjix',
      'savrip',
    ];

    const loop = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
      last = now;
      time += dt;
      const W = canvas.width;
      const H = canvas.height;
      const cx = W / 2;
      const cy = H * 0.62;

      paintBackdrop(ctx, W, H, 'sanctum', {
        dim: 0.42,
        tint: 'rgba(12, 36, 58, 0.3)',
        driftX: Math.sin(time * 0.18) * 5,
        zoom: 1.05,
      });

      // Concentric Glowing Dejarik Holo-Table Rings
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.35)';
      ctx.lineWidth = 1.6;
      [190, 134, 72].forEach((rx, idx) => {
        ctx.beginPath();
        ctx.ellipse(cx, cy, rx, rx * 0.25, 0, 0, Math.PI * 2);
        ctx.stroke();
        if (idx === 1) {
          for (let a = 0; a < 8; a++) {
            const ang = (a * Math.PI) / 4 + time * 0.15;
            ctx.beginPath();
            ctx.moveTo(cx + Math.cos(ang) * 72, cy + Math.sin(ang) * 18);
            ctx.lineTo(cx + Math.cos(ang) * 190, cy + Math.sin(ang) * 48);
            ctx.stroke();
          }
        }
      });

      // Holographic projection beams from table center
      const beam = ctx.createLinearGradient(cx, cy, cx, 16);
      beam.addColorStop(0, 'rgba(56, 189, 248, 0.22)');
      beam.addColorStop(1, 'rgba(56, 189, 248, 0)');
      ctx.fillStyle = beam;
      ctx.beginPath();
      ctx.moveTo(cx - 110, cy);
      ctx.lineTo(cx - 165, 16);
      ctx.lineTo(cx + 165, 16);
      ctx.lineTo(cx + 110, cy);
      ctx.closePath();
      ctx.fill();

      // Allied Holo-Monster (Left) vs Rival Holo-Monster (Right)
      const shift = ((leverageRef.current - 50) / 50) * 32;
      drawHoloDejarikCreature(ctx, cx - 108 + shift, cy - 28, 'strider', '#4EBA87', time);
      const enemyKind = pieceKinds[roundIdxRef.current] ?? 'savrip';
      drawHoloDejarikCreature(ctx, cx + 108 + shift * 0.3, cy - 28, enemyKind, '#F07171', time + 1.4);

      // Center Clash Energy Arc
      ctx.strokeStyle = 'rgba(224, 164, 62, 0.7)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(cx - 82 + shift, cy - 30);
      ctx.quadraticCurveTo(cx, cy - 62 + Math.sin(time * 7) * 8, cx + 82 + shift * 0.3, cy - 30);
      ctx.stroke();

      ctx.fillStyle = '#F4D18C';
      ctx.font = 'bold 11px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(`RIVAL PIECE: ${DIPLOMACY_ROUNDS[roundIdxRef.current].piece}`, cx, 22);

      paintVignette(ctx, W, H, 0.42);
      paintCornerBevels(ctx, W, H, 'rgba(56, 189, 248, 0.48)');
      void drawHoloScanlinesAndBrackets;
      raf = window.requestAnimationFrame(loop);
    };
    raf = window.requestAnimationFrame(loop);
    return () => window.cancelAnimationFrame(raf);
  }, []);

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
      <RunMeter label="Wins" value={wins} max={3}
        cue={composure <= 25 ? 'Protect composure' : leverage >= 55 ? 'Hold the majority' : 'Need ' + (55 - leverage) + '% more leverage'} alert={composure <= 25} />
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

        <canvas
          ref={canvasRef}
          width={540}
          height={196}
          className="w-full rounded-lg border border-[#1E3145] bg-[#040911] block"
        />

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
export const TradeArbitrageGame: React.FC<{
  onFinish: (won: boolean, score: number) => void;
  lore?: ResolvedEraCombatLore;
  scenario?: MinigameScenario;
}> = ({ onFinish, lore, scenario }) => {
  const eraLore = lore ?? getEraCombatLore();
  const goods = scenario?.kind === 'market_trade' ? scenario.goods : undefined;
  const first = goods?.[0] ?? 'Coaxium';
  const second = goods?.[1] ?? 'Bacta';
  const [trade, setTrade] = useState(() => createTradeArbitrageState(Math.random, goods));
  const [tradeUndo, setTradeUndo] = useState(() => createUndoStack<ReturnType<typeof createTradeArbitrageState>>(12));
  const chartRef = useRef<HTMLCanvasElement | null>(null);
  const doneRef = useRef(false);
  const guardRef = useRef(createSingleFireGuard());

  const netWorth = getTradeNetWorth(trade);
  const quote = (commodity: 'coaxium' | 'bacta', action: 'buy' | 'sell', qty: number) => {
    const next = executeTradeOrder(trade, commodity, action, qty);
    const cost = Math.abs(next.credits - trade.credits);
    const count = cost / (commodity === 'coaxium' ? trade.coaxiumPrice : trade.bactaPrice);
    if (!count) return action === 'buy' ? 'Cannot buy' : 'None held';
    return (action === 'buy' ? 'Buy ' : 'Sell ') + count + ' · ' + cost + ' cr';
  };

  const checkFinish = (next: ReturnType<typeof createTradeArbitrageState>) => {
    setTrade(next);
    if (next.finished && !doneRef.current && guardRef.current.tryFire()) {
      doneRef.current = true;
      const finalWorth = getTradeNetWorth(next);
      const score = scoreTradeArbitrage(finalWorth, next.targetCredits);
      playDatapadTone(next.won ? 'victory' : 'alert');
      window.setTimeout(() => onFinish(next.won, score), 900);
    }
  };

  const handleOrder = (commodity: 'coaxium' | 'bacta', action: 'buy' | 'sell', qty: number) => {
    if (doneRef.current || trade.finished) return;
    const next = executeTradeOrder(trade, commodity, action, qty);
    if (next === trade) return;
    setTradeUndo((u) => pushUndoSnapshot(u, trade));
    playDatapadTone(action === 'buy' ? 'tap' : 'credits');
    setTrade(next);
  };

  const handleUndoTrade = () => {
    if (doneRef.current || trade.finished) return;
    const { stack, snapshot } = popUndoSnapshot(tradeUndo);
    if (!snapshot) return;
    setTradeUndo(stack);
    setTrade(snapshot);
    playDatapadTone('tap');
  };

  const handleAdvanceTick = () => {
    if (doneRef.current || trade.finished) return;
    setTradeUndo((u) => clearUndoStack(u));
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
      else if (k === 'z') handleUndoTrade();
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
    paintBackdrop(ctx, W, H, 'durasteel', {
      dim: 0.64,
      tint: 'rgba(8, 22, 34, 0.32)',
      zoom: 1.03,
    });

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

    drawSeries(trade.coaxiumHistory, '#E0A43E', '224, 164, 62', goods ? 'A' : 'CX');
    drawSeries(trade.bactaHistory, '#38BDF8', '56, 189, 248', goods ? 'B' : 'BC');
    paintVignette(ctx, W, H, 0.38);
    paintCornerBevels(ctx, W, H, 'rgba(78, 186, 135, 0.46)');
  }, [trade.coaxiumHistory, trade.bactaHistory, goods]);

  return (
    <div className="space-y-3" data-testid="trade-arbitrage-game" data-scenario={scenario?.kind}>
      <RunMeter label="Worth" value={netWorth} max={trade.targetCredits}
        cue={netWorth >= trade.targetCredits ? 'Target met · protect gains' : (trade.targetCredits - netWorth) + ' cr short'} />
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
        <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] font-mono-tabular text-[#7DD3FC] uppercase">
          <span>{goods ? scenario?.label + " · Simulated exchange" : eraLore.eraLabel + " · " + eraLore.allied.factionName + " Commodity Exchange"}</span>
          <span>{goods ? "Training account · no personal funds at risk" : "Hub: " + eraLore.cantinaVenue}</span>
        </div>
        <div className="flex items-center justify-between text-[11px] font-mono-tabular">
          <span className="text-[#E0A43E]">■ {first} ({goods ? "A" : "CX"}): {trade.coaxiumPrice} CR</span>
          <span className="text-[#38BDF8]">● {second} ({goods ? "B" : "BC"}): {trade.bactaPrice} CR</span>
        </div>
        <canvas
          ref={chartRef}
          width={560}
          height={176}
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
            <span className="font-bold text-[#F4D18C]">{first}</span>
            <span className="text-[#94A3B8]">HELD: {trade.coaxiumQty}</span>
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              disabled={trade.finished || trade.credits < trade.coaxiumPrice}
              onClick={() => handleOrder('coaxium', 'buy', 2)}
              className="min-h-[40px] rounded-lg border border-[#E0A43E]/60 bg-[#261D10] text-xs font-bold text-[#F4D18C] hover:border-[#E0A43E] disabled:opacity-35"
            >
              [Q] {quote('coaxium', 'buy', 2)}
            </button>
            <button
              type="button"
              disabled={trade.finished || trade.credits < trade.coaxiumPrice}
              onClick={() => handleOrder('coaxium', 'buy', 99)}
              className="min-h-[40px] rounded-lg border border-[#E0A43E]/40 bg-[#1C160D] text-xs font-semibold text-[#E0A43E] hover:border-[#E0A43E] disabled:opacity-35"
            >
              Max · {quote('coaxium', 'buy', 99)}
            </button>
            <button
              type="button"
              disabled={trade.finished || trade.coaxiumQty <= 0}
              onClick={() => handleOrder('coaxium', 'sell', 2)}
              className="min-h-[40px] rounded-lg border border-[#2C3A4F] bg-[#18222F] text-xs font-bold text-white hover:border-[#4EBA87] disabled:opacity-35"
            >
              [W] {quote('coaxium', 'sell', 2)}
            </button>
            <button
              type="button"
              disabled={trade.finished || trade.coaxiumQty <= 0}
              onClick={() => handleOrder('coaxium', 'sell', 99)}
              className="min-h-[40px] rounded-lg border border-[#2C3A4F] bg-[#18222F] text-xs font-semibold text-[#7BE3B5] hover:border-[#4EBA87] disabled:opacity-35"
            >
              All · {quote('coaxium', 'sell', 99)}
            </button>
          </div>
        </div>

        {/* Bacta Desk */}
        <div className="rounded-xl border border-[#1E3346] bg-[#0C141D] p-3 space-y-2">
          <div className="flex items-center justify-between font-mono-tabular text-xs">
            <span className="font-bold text-[#7DD3FC]">{second}</span>
            <span className="text-[#94A3B8]">HELD: {trade.bactaQty}</span>
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              disabled={trade.finished || trade.credits < trade.bactaPrice}
              onClick={() => handleOrder('bacta', 'buy', 2)}
              className="min-h-[40px] rounded-lg border border-[#38BDF8]/60 bg-[#0F2436] text-xs font-bold text-[#7DD3FC] hover:border-[#38BDF8] disabled:opacity-35"
            >
              [A] {quote('bacta', 'buy', 2)}
            </button>
            <button
              type="button"
              disabled={trade.finished || trade.credits < trade.bactaPrice}
              onClick={() => handleOrder('bacta', 'buy', 99)}
              className="min-h-[40px] rounded-lg border border-[#38BDF8]/40 bg-[#0B1B29] text-xs font-semibold text-[#38BDF8] hover:border-[#38BDF8] disabled:opacity-35"
            >
              Max · {quote('bacta', 'buy', 99)}
            </button>
            <button
              type="button"
              disabled={trade.finished || trade.bactaQty <= 0}
              onClick={() => handleOrder('bacta', 'sell', 2)}
              className="min-h-[40px] rounded-lg border border-[#2C3A4F] bg-[#18222F] text-xs font-bold text-white hover:border-[#4EBA87] disabled:opacity-35"
            >
              [S] {quote('bacta', 'sell', 2)}
            </button>
            <button
              type="button"
              disabled={trade.finished || trade.bactaQty <= 0}
              onClick={() => handleOrder('bacta', 'sell', 99)}
              className="min-h-[40px] rounded-lg border border-[#2C3A4F] bg-[#18222F] text-xs font-semibold text-[#7BE3B5] hover:border-[#4EBA87] disabled:opacity-35"
            >
              All · {quote('bacta', 'sell', 99)}
            </button>
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs text-[#CBD5E1] truncate min-w-0 flex-1">
          {tradeUndo.past.length > 0 ? `${tradeUndo.past.length} staged · ` : ''}
          {trade.lastActionNote}
        </span>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            data-testid="trade-undo"
            disabled={trade.finished || tradeUndo.past.length === 0}
            onClick={handleUndoTrade}
            className="gc-undo-btn"
          >
            Undo last [Z]
          </button>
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
    </div>
  );
};
