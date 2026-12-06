import type { ResolvedEraCombatLore } from './eraLoreProfile';

// ============================================================================
// STAR WARS OUTLAWS GAMBLING ENGINE: KESSEL SABACC + FATHIER RACING
// ============================================================================

export type KesselCardFamily = 'sand' | 'blood';
export type KesselCardKind = 'number' | 'sylop' | 'impostor';

export interface KesselSabaccCard {
  id: string;
  family: KesselCardFamily;
  kind: KesselCardKind;
  /** 1..6 for number cards; null for sylop/impostor until resolved */
  value: number | null;
  /** Assigned value during reveal (for Impostor dice or Sylop copy) */
  resolvedValue?: number;
}

export type ShiftTokenId =
  | 'free_draw'
  | 'refund'
  | 'extra_refund'
  | 'general_tariff'
  | 'target_tariff'
  | 'embargo'
  | 'exhaustion'
  | 'embezzlement'
  | 'cook_the_books';

export interface ShiftTokenDef {
  id: ShiftTokenId;
  name: string;
  description: string;
}

export const KESSEL_SHIFT_TOKENS: ShiftTokenDef[] = [
  { id: 'free_draw', name: 'Free Draw', description: 'Draw a Sand or Blood card without paying a chip tax.' },
  { id: 'refund', name: 'Refund', description: 'Retrieve 2 taxed chips from your pot back into your stack.' },
  { id: 'extra_refund', name: 'Extra Refund', description: 'Retrieve 3 taxed chips from your pot back into your stack.' },
  { id: 'general_tariff', name: 'General Tariff', description: 'Every opponent pays 1 chip tax immediately.' },
  { id: 'target_tariff', name: 'Target Tariff', description: 'Leading rival pays 2 chips into the pot.' },
  { id: 'embargo', name: 'Embargo', description: 'Next opponent is forced to Stand this turn.' },
  { id: 'exhaustion', name: 'Exhaustion', description: 'Force leading rival to discard & redraw a random card.' },
  { id: 'embezzlement', name: 'Embezzlement', description: 'Steal 1 chip from each rival into your stack.' },
  { id: 'cook_the_books', name: 'Cook the Books', description: 'Inverts Sabacc pair rankings (6-6 beats 1-1) this round!' },
];

export interface KesselPlayerSeat {
  id: string;
  name: string;
  isHuman: boolean;
  chips: number;
  taxedChips: number;
  sandCard: KesselSabaccCard;
  bloodCard: KesselSabaccCard;
  shiftTokens: ShiftTokenId[];
  eliminated: boolean;
  stoodThisTurn: boolean;
  peekedByPlayer: boolean;
  embargoed: boolean;
}

export interface KesselHandEvaluation {
  isPureSabacc: boolean;
  isSabacc: boolean;
  difference: number;
  pairValue: number | null;
  rankScore: number; // Higher is better
  label: string;
}

export interface KesselSabaccSession {
  id: string;
  stakeId: string;
  wager: number;
  potCredits: number;
  round: number;
  turn: number; // 1..3 per round
  maxTurns: number;
  phase: 'playing' | 'impostor_dice' | 'round_reveal' | 'match_over';
  seats: KesselPlayerSeat[];
  sandDiscard: KesselSabaccCard;
  bloodDiscard: KesselSabaccCard;
  freeDrawActive: boolean;
  cookTheBooksActive: boolean;
  suspicion: number; // 0..100
  caughtCheating: boolean;
  doubleDrawCards: KesselSabaccCard[] | null;
  impostorDiceRoll: [number, number] | null;
  winnerSeatId: string | null;
  outcome: 'ongoing' | 'win' | 'lose' | 'caught';
  payoutDelta: number;
  statusMessage: string;
}

let kesselSeq = 1;
function drawRandomKesselCard(family: KesselCardFamily, rng: () => number): KesselSabaccCard {
  const roll = rng();
  const id = `ks_${family}_${kesselSeq++}`;
  if (roll < 0.08) {
    return { id, family, kind: 'sylop', value: null };
  }
  if (roll < 0.2) {
    return { id, family, kind: 'impostor', value: null };
  }
  const value = 1 + Math.floor(rng() * 6);
  return { id, family, kind: 'number', value };
}

export function evaluateKesselHand(
  sand: KesselSabaccCard,
  blood: KesselSabaccCard,
  cookTheBooks = false,
  impostorFallback: [number, number] = [3, 4]
): KesselHandEvaluation {
  // Double Sylop = Pure Sabacc (ultimate hand!)
  if (sand.kind === 'sylop' && blood.kind === 'sylop') {
    return {
      isPureSabacc: true,
      isSabacc: true,
      difference: 0,
      pairValue: 0,
      rankScore: 1000,
      label: 'PURE SABACC (Sylop-Sylop)',
    };
  }

  const rawSand =
    sand.kind === 'number'
      ? (sand.value ?? 3)
      : sand.kind === 'impostor'
        ? (sand.resolvedValue ?? impostorFallback[0])
        : null;
  const rawBlood =
    blood.kind === 'number'
      ? (blood.value ?? 3)
      : blood.kind === 'impostor'
        ? (blood.resolvedValue ?? impostorFallback[1])
        : null;

  // Single Sylop copies its partner card -> instant Sabacc!
  const finalSand = rawSand ?? rawBlood ?? 1;
  const finalBlood = rawBlood ?? rawSand ?? 1;
  const diff = Math.abs(finalSand - finalBlood);

  if (diff === 0) {
    // Prime Sabacc (1-1) is highest normally; Cook the Books inverts to 6-6 highest
    const pairScore = cookTheBooks ? 500 + finalSand * 20 : 500 + (7 - finalSand) * 20;
    const tag =
      finalSand === 1 && !cookTheBooks
        ? 'PRIME SABACC (1-1)'
        : finalSand === 6 && cookTheBooks
          ? 'COOKED SABACC (6-6)'
          : `SABACC (${finalSand}-${finalBlood})`;
    return {
      isPureSabacc: false,
      isSabacc: true,
      difference: 0,
      pairValue: finalSand,
      rankScore: pairScore,
      label: tag,
    };
  }

  // Non-Sabacc: lower difference wins, then lower card value tiebreaker
  const rankScore = 200 - diff * 30 - Math.min(finalSand, finalBlood);
  return {
    isPureSabacc: false,
    isSabacc: false,
    difference: diff,
    pairValue: null,
    rankScore,
    label: `DIFF ${diff} (${finalSand} vs ${finalBlood})`,
  };
}

export function createKesselSabaccSession(
  stakeId: string,
  wager: number,
  lore: ResolvedEraCombatLore,
  startingChips = 5,
  rng: () => number = Math.random
): KesselSabaccSession {
  const [r1, r2, r3] = lore.syndicateRivals;
  const seats: KesselPlayerSeat[] = [
    {
      id: 'player',
      name: 'You',
      isHuman: true,
      chips: startingChips,
      taxedChips: 0,
      sandCard: drawRandomKesselCard('sand', rng),
      bloodCard: drawRandomKesselCard('blood', rng),
      shiftTokens: ['free_draw', 'refund', 'general_tariff'],
      eliminated: false,
      stoodThisTurn: false,
      peekedByPlayer: false,
      embargoed: false,
    },
    {
      id: 'rival_1',
      name: r1,
      isHuman: false,
      chips: startingChips,
      taxedChips: 0,
      sandCard: drawRandomKesselCard('sand', rng),
      bloodCard: drawRandomKesselCard('blood', rng),
      shiftTokens: ['refund'],
      eliminated: false,
      stoodThisTurn: false,
      peekedByPlayer: false,
      embargoed: false,
    },
    {
      id: 'rival_2',
      name: r2,
      isHuman: false,
      chips: startingChips,
      taxedChips: 0,
      sandCard: drawRandomKesselCard('sand', rng),
      bloodCard: drawRandomKesselCard('blood', rng),
      shiftTokens: ['general_tariff'],
      eliminated: false,
      stoodThisTurn: false,
      peekedByPlayer: false,
      embargoed: false,
    },
    {
      id: 'rival_3',
      name: r3,
      isHuman: false,
      chips: startingChips,
      taxedChips: 0,
      sandCard: drawRandomKesselCard('sand', rng),
      bloodCard: drawRandomKesselCard('blood', rng),
      shiftTokens: ['cook_the_books'],
      eliminated: false,
      stoodThisTurn: false,
      peekedByPlayer: false,
      embargoed: false,
    },
  ];

  return {
    id: `kessel_${Date.now()}`,
    stakeId,
    wager,
    potCredits: wager * 4,
    round: 1,
    turn: 1,
    maxTurns: 3,
    phase: 'playing',
    seats,
    sandDiscard: drawRandomKesselCard('sand', rng),
    bloodDiscard: drawRandomKesselCard('blood', rng),
    freeDrawActive: false,
    cookTheBooksActive: false,
    suspicion: 0,
    caughtCheating: false,
    doubleDrawCards: null,
    impostorDiceRoll: null,
    winnerSeatId: null,
    outcome: 'ongoing',
    payoutDelta: 0,
    statusMessage: `Kessel Sabacc at ${lore.cantinaVenue} — match your Sand & Blood cards (1-1 Prime Sabacc or Sylops).`,
  };
}

export function playKesselShiftToken(
  session: KesselSabaccSession,
  tokenId: ShiftTokenId,
  rng: () => number = Math.random
): KesselSabaccSession {
  if (session.phase !== 'playing') return session;
  const player = session.seats[0];
  if (!player.shiftTokens.includes(tokenId)) return session;

  const remainingTokens = player.shiftTokens.filter((t) => t !== tokenId);
  let seats = session.seats.map((s, idx) =>
    idx === 0 ? { ...s, shiftTokens: remainingTokens } : { ...s }
  );
  let freeDrawActive = session.freeDrawActive;
  let cookTheBooksActive = session.cookTheBooksActive;
  let msg = '';

  if (tokenId === 'free_draw') {
    freeDrawActive = true;
    msg = 'Shift Token: FREE DRAW active — your next draw costs 0 chips!';
  } else if (tokenId === 'refund' || tokenId === 'extra_refund') {
    const amount = tokenId === 'extra_refund' ? 3 : 2;
    const recovered = Math.min(seats[0].taxedChips, amount);
    seats[0] = {
      ...seats[0],
      chips: seats[0].chips + recovered,
      taxedChips: seats[0].taxedChips - recovered,
    };
    msg = `Shift Token: REFUND recovered +${recovered} taxed chips to your stack!`;
  } else if (tokenId === 'general_tariff') {
    seats = seats.map((s, idx) => {
      if (idx === 0 || s.eliminated || s.chips <= 0) return s;
      return { ...s, chips: s.chips - 1, taxedChips: s.taxedChips + 1 };
    });
    msg = 'Shift Token: GENERAL TARIFF — every rival paid 1 chip tax!';
  } else if (tokenId === 'target_tariff') {
    const rival = seats.slice(1).filter((s) => !s.eliminated).sort((a, b) => b.chips - a.chips)[0];
    if (rival) {
      const paid = Math.min(2, rival.chips);
      seats = seats.map((s) =>
        s.id === rival.id ? { ...s, chips: s.chips - paid, taxedChips: s.taxedChips + paid } : s
      );
      msg = `Shift Token: TARGET TARIFF forced ${rival.name} to pay ${paid} chips!`;
    }
  } else if (tokenId === 'embargo') {
    const nextRival = seats.slice(1).find((s) => !s.eliminated);
    if (nextRival) {
      seats = seats.map((s) => (s.id === nextRival.id ? { ...s, embargoed: true } : s));
      msg = `Shift Token: EMBARGO — ${nextRival.name} is forced to Stand!`;
    }
  } else if (tokenId === 'exhaustion') {
    const rival = seats.slice(1).filter((s) => !s.eliminated)[0];
    if (rival) {
      seats = seats.map((s) =>
        s.id === rival.id ? { ...s, sandCard: drawRandomKesselCard('sand', rng) } : s
      );
      msg = `Shift Token: EXHAUSTION scrambled ${rival.name}'s Sand card!`;
    }
  } else if (tokenId === 'embezzlement') {
    let stolen = 0;
    seats = seats.map((s, idx) => {
      if (idx === 0 || s.eliminated || s.chips <= 0) return s;
      stolen += 1;
      return { ...s, chips: s.chips - 1 };
    });
    seats[0] = { ...seats[0], chips: seats[0].chips + stolen };
    msg = `Shift Token: EMBEZZLEMENT siphoned +${stolen} chips from rival stacks!`;
  } else if (tokenId === 'cook_the_books') {
    cookTheBooksActive = true;
    msg = 'Shift Token: COOK THE BOOKS — Sabacc rankings inverted (6-6 now beats 1-1)!';
  }

  return {
    ...session,
    seats,
    freeDrawActive,
    cookTheBooksActive,
    statusMessage: msg || 'Shift Token played.',
  };
}

function advanceAiTurnsAndCheckReveal(
  session: KesselSabaccSession,
  rng: () => number
): KesselSabaccSession {
  let sandDiscard = session.sandDiscard;
  let bloodDiscard = session.bloodDiscard;
  let cook = session.cookTheBooksActive;

  const nextSeats = session.seats.map((seat) => {
    if (seat.isHuman || seat.eliminated) return seat;
    if (seat.embargoed) {
      return { ...seat, embargoed: false, stoodThisTurn: true };
    }
    const evalHand = evaluateKesselHand(seat.sandCard, seat.bloodCard, cook);
    if (evalHand.isSabacc || seat.chips <= 0) {
      return { ...seat, stoodThisTurn: true };
    }
    // AI draws one card to chase a match
    const drawSand = rng() < 0.5;
    if (drawSand) {
      const drawn = drawRandomKesselCard('sand', rng);
      sandDiscard = seat.sandCard;
      return {
        ...seat,
        sandCard: drawn,
        chips: seat.chips - 1,
        taxedChips: seat.taxedChips + 1,
        stoodThisTurn: false,
      };
    }
    const drawn = drawRandomKesselCard('blood', rng);
    bloodDiscard = seat.bloodCard;
    return {
      ...seat,
      bloodCard: drawn,
      chips: seat.chips - 1,
      taxedChips: seat.taxedChips + 1,
      stoodThisTurn: false,
    };
  });

  const nextTurn = session.turn + 1;
  if (nextTurn > session.maxTurns) {
    // Check if human player holds an Impostor card -> trigger Impostor Dice Roll phase!
    const player = nextSeats[0];
    const hasImpostor =
      player.sandCard.kind === 'impostor' || player.bloodCard.kind === 'impostor';
    if (hasImpostor) {
      const d1 = 1 + Math.floor(rng() * 6);
      const d2 = 1 + Math.floor(rng() * 6);
      return {
        ...session,
        seats: nextSeats,
        sandDiscard,
        bloodDiscard,
        phase: 'impostor_dice',
        impostorDiceRoll: [d1, d2],
        statusMessage: `IMPOSTOR REVEAL! Sabacc dice rolled [${d1}] and [${d2}]. Choose a die — or engage Magnetic Dice cheat!`,
      };
    }
    return resolveKesselRoundShowdown(
      { ...session, seats: nextSeats, sandDiscard, bloodDiscard, cookTheBooksActive: cook },
      rng
    );
  }

  return {
    ...session,
    turn: nextTurn,
    seats: nextSeats,
    sandDiscard,
    bloodDiscard,
    freeDrawActive: false,
    doubleDrawCards: null,
    statusMessage: `Turn ${nextTurn}/${session.maxTurns} · Rivals made their plays. Draw, Swap Discard, Play Shift Token, or Stand.`,
  };
}

export function stepKesselPlayerAction(
  session: KesselSabaccSession,
  action:
    | { kind: 'draw_deck'; family: KesselCardFamily }
    | { kind: 'take_discard'; family: KesselCardFamily }
    | { kind: 'stand' }
    | { kind: 'pick_double_draw'; cardId: string },
  rng: () => number = Math.random
): KesselSabaccSession {
  if (session.phase !== 'playing') return session;
  const player = session.seats[0];
  let nextPlayer = { ...player };
  let sandDiscard = session.sandDiscard;
  let bloodDiscard = session.bloodDiscard;

  if (action.kind === 'pick_double_draw' && session.doubleDrawCards) {
    const chosen = session.doubleDrawCards.find((c) => c.id === action.cardId) ?? session.doubleDrawCards[0];
    if (chosen.family === 'sand') {
      sandDiscard = nextPlayer.sandCard;
      nextPlayer.sandCard = chosen;
    } else {
      bloodDiscard = nextPlayer.bloodCard;
      nextPlayer.bloodCard = chosen;
    }
    const updated: KesselSabaccSession = {
      ...session,
      seats: session.seats.map((s, idx) => (idx === 0 ? nextPlayer : s)),
      sandDiscard,
      bloodDiscard,
      doubleDrawCards: null,
    };
    return advanceAiTurnsAndCheckReveal(updated, rng);
  }

  if (action.kind === 'stand') {
    nextPlayer.stoodThisTurn = true;
    const updated: KesselSabaccSession = {
      ...session,
      seats: session.seats.map((s, idx) => (idx === 0 ? nextPlayer : s)),
    };
    return advanceAiTurnsAndCheckReveal(updated, rng);
  }

  const taxCost = session.freeDrawActive ? 0 : 1;
  if (nextPlayer.chips < taxCost) {
    return {
      ...session,
      statusMessage: 'Out of chips to pay draw tax — you must Stand or play Refund / Free Draw!',
    };
  }

  nextPlayer.chips -= taxCost;
  nextPlayer.taxedChips += taxCost;
  nextPlayer.stoodThisTurn = false;

  if (action.kind === 'draw_deck') {
    const drawn = drawRandomKesselCard(action.family, rng);
    if (action.family === 'sand') {
      sandDiscard = nextPlayer.sandCard;
      nextPlayer.sandCard = drawn;
    } else {
      bloodDiscard = nextPlayer.bloodCard;
      nextPlayer.bloodCard = drawn;
    }
  } else if (action.kind === 'take_discard') {
    if (action.family === 'sand') {
      const taken = sandDiscard;
      sandDiscard = nextPlayer.sandCard;
      nextPlayer.sandCard = taken;
    } else {
      const taken = bloodDiscard;
      bloodDiscard = nextPlayer.bloodCard;
      nextPlayer.bloodCard = taken;
    }
  }

  const updated: KesselSabaccSession = {
    ...session,
    freeDrawActive: false,
    seats: session.seats.map((s, idx) => (idx === 0 ? nextPlayer : s)),
    sandDiscard,
    bloodDiscard,
  };
  return advanceAiTurnsAndCheckReveal(updated, rng);
}

/**
 * Resolves the 3 Star Wars Outlaws cheat maneuvers:
 * - companion_peek: reveals a rival's hidden cards (+18 suspicion on success, +45 on miss)
 * - double_draw: draws 2 cards from Sand/Blood deck to pick the best (+22 suspicion on success, +50 on miss)
 * - magnetic_dice: rigs an Impostor card to match the partner card (+24 suspicion on success, +55 on miss)
 */
export function applyKesselCheatResult(
  session: KesselSabaccSession,
  cheat: 'companion_peek' | 'double_draw' | 'magnetic_dice',
  qteSucceeded: boolean,
  options?: { targetSeatId?: string; family?: KesselCardFamily },
  rng: () => number = Math.random
): KesselSabaccSession {
  const suspicionGain =
    cheat === 'companion_peek'
      ? qteSucceeded
        ? 18
        : 45
      : cheat === 'double_draw'
        ? qteSucceeded
          ? 22
          : 50
        : qteSucceeded
          ? 24
          : 55;

  const nextSuspicion = Math.min(100, session.suspicion + suspicionGain);
  if (nextSuspicion >= 100) {
    return {
      ...session,
      suspicion: 100,
      caughtCheating: true,
      phase: 'match_over',
      outcome: 'caught',
      payoutDelta: -Math.round(session.wager * 1.5),
      statusMessage: `BUSTED! Table security caught your ${cheat.replace('_', ' ')} — forfeited ${Math.round(session.wager * 1.5).toLocaleString()} cr!`,
    };
  }

  if (!qteSucceeded) {
    return {
      ...session,
      suspicion: nextSuspicion,
      statusMessage: `Cheat fumbled! Suspicion jumped to ${nextSuspicion}% — rivals are watching your hands.`,
    };
  }

  if (cheat === 'companion_peek') {
    const targetId =
      options?.targetSeatId ??
      session.seats.slice(1).find((s) => !s.eliminated && !s.peekedByPlayer)?.id ??
      session.seats[1].id;
    const seats = session.seats.map((s) =>
      s.id === targetId ? { ...s, peekedByPlayer: true } : s
    );
    const rival = seats.find((s) => s.id === targetId);
    return {
      ...session,
      suspicion: nextSuspicion,
      seats,
      statusMessage: `Companion Peek succeeded! ${rival?.name}'s Sand & Blood cards are now revealed.`,
    };
  }

  if (cheat === 'double_draw') {
    const fam = options?.family ?? 'sand';
    const c1 = drawRandomKesselCard(fam, rng);
    const c2 = drawRandomKesselCard(fam, rng);
    return {
      ...session,
      suspicion: nextSuspicion,
      doubleDrawCards: [c1, c2],
      statusMessage: `Double Draw slipped 2 ${fam.toUpperCase()} cards — pick the better one to keep!`,
    };
  }

  // Magnetic Dice -> rig player's Impostor card to match partner card!
  const p = session.seats[0];
  const partnerVal =
    p.sandCard.kind === 'impostor'
      ? (p.bloodCard.value ?? 1)
      : (p.sandCard.value ?? 1);
  return chooseKesselImpostorValue(
    { ...session, suspicion: nextSuspicion },
    partnerVal,
    rng
  );
}

export function chooseKesselImpostorValue(
  session: KesselSabaccSession,
  dieValue: number,
  rng: () => number = Math.random
): KesselSabaccSession {
  const seats = session.seats.map((s, idx) => {
    if (idx !== 0) return s;
    return {
      ...s,
      sandCard: s.sandCard.kind === 'impostor' ? { ...s.sandCard, resolvedValue: dieValue } : s.sandCard,
      bloodCard: s.bloodCard.kind === 'impostor' ? { ...s.bloodCard, resolvedValue: dieValue } : s.bloodCard,
    };
  });
  return resolveKesselRoundShowdown({ ...session, seats, impostorDiceRoll: null }, rng);
}

export function resolveKesselRoundShowdown(
  session: KesselSabaccSession,
  rng: () => number = Math.random
): KesselSabaccSession {
  const activeSeats = session.seats.filter((s) => !s.eliminated);
  const evals = activeSeats.map((s) => ({
    seat: s,
    eval: evaluateKesselHand(s.sandCard, s.bloodCard, session.cookTheBooksActive, [
      1 + Math.floor(rng() * 6),
      1 + Math.floor(rng() * 6),
    ]),
  }));
  evals.sort((a, b) => b.eval.rankScore - a.eval.rankScore);
  const best = evals[0];

  const updatedSeats = session.seats.map((s) => {
    if (s.eliminated) return s;
    const entry = evals.find((e) => e.seat.id === s.id)!;
    if (s.id === best.seat.id) {
      // Round winner recovers their taxed chips!
      return {
        ...s,
        chips: s.chips + s.taxedChips,
        taxedChips: 0,
      };
    }
    // Losers forfeit taxed chips + hand difference penalty (1 chip if they had a Sabacc, else diff)
    const penalty = entry.eval.isSabacc ? 1 : Math.min(3, Math.max(1, entry.eval.difference));
    const remaining = Math.max(0, s.chips - penalty);
    return {
      ...s,
      chips: remaining,
      taxedChips: 0,
      eliminated: remaining <= 0,
    };
  });

  const player = updatedSeats[0];
  const aliveRivals = updatedSeats.slice(1).filter((s) => !s.eliminated);

  if (player.eliminated) {
    return {
      ...session,
      seats: updatedSeats,
      phase: 'match_over',
      winnerSeatId: best.seat.id,
      outcome: 'lose',
      payoutDelta: -session.wager,
      statusMessage: `${best.seat.name} won the round with ${best.eval.label}. You ran out of chips (-${session.wager.toLocaleString()} cr).`,
    };
  }

  if (aliveRivals.length === 0) {
    const netWin = session.potCredits - session.wager;
    return {
      ...session,
      seats: updatedSeats,
      phase: 'match_over',
      winnerSeatId: 'player',
      outcome: 'win',
      payoutDelta: netWin,
      statusMessage: `TABLE CLEARED! You won the Kessel Sabacc pot (+${netWin.toLocaleString()} cr) with ${best.eval.label}!`,
    };
  }

  return {
    ...session,
    seats: updatedSeats,
    phase: 'round_reveal',
    winnerSeatId: best.seat.id,
    statusMessage: `Round ${session.round} Winner: ${best.seat.name} (${best.eval.label}). Surviving players deal next round!`,
  };
}

export function startNextKesselRound(
  session: KesselSabaccSession,
  rng: () => number = Math.random
): KesselSabaccSession {
  if (session.phase !== 'round_reveal') return session;
  const seats = session.seats.map((s) =>
    s.eliminated
      ? s
      : {
          ...s,
          sandCard: drawRandomKesselCard('sand', rng),
          bloodCard: drawRandomKesselCard('blood', rng),
          stoodThisTurn: false,
          peekedByPlayer: false,
          embargoed: false,
        }
  );
  return {
    ...session,
    round: session.round + 1,
    turn: 1,
    phase: 'playing',
    seats,
    sandDiscard: drawRandomKesselCard('sand', rng),
    bloodDiscard: drawRandomKesselCard('blood', rng),
    freeDrawActive: false,
    cookTheBooksActive: false,
    doubleDrawCards: null,
    impostorDiceRoll: null,
    statusMessage: `Round ${session.round + 1} dealt — ${seats.filter((s) => !s.eliminated).length} players remain.`,
  };
}

// ============================================================================
// STAR WARS OUTLAWS: FATHIER RACING & FIXED-RACE SYNDICATE TIP-OFFS
// ============================================================================

export type FathierForm = 'Focused' | 'Competitive' | 'Well-Rested' | 'Steady' | 'Struggling';

export interface FathierRacer {
  id: string;
  name: string;
  silkColor: string;
  age: number;
  heightCm: number;
  weightKg: number;
  form: FathierForm;
  history: string;
  odds: number; // e.g. 2.5 means 2.5x payout
  progress: number; // 0..100
  isFixedWinner: boolean;
}

export interface FathierRaceSession {
  id: string;
  trackName: string;
  racers: FathierRacer[];
  isFixedRace: boolean;
  fixedClueText: string | null;
  selectedRacerId: string | null;
  wager: number;
  phase: 'betting' | 'racing' | 'finished';
  winnerId: string | null;
  payoutDelta: number;
  commentary: string;
}

const FATHIER_NAMES = [
  'Kessel Comet',
  'Mirogana Ghost',
  'Canto Gold',
  'Corellian Dusk',
  'Crimson Strider',
  'Tatooine Mirage',
  'Pyke Runner',
  'Hutt Sovereign',
  'Bespin Zephyr',
  'Sullust Ember',
];

const FATHIER_SILKS = ['#38BDF8', '#E0A43E', '#EF4444', '#4EBA87', '#C084FC', '#FB923C'];

export function createFathierRaceSession(
  lore: ResolvedEraCombatLore,
  hasSyndicateTip: boolean,
  rng: () => number = Math.random
): FathierRaceSession {
  const pool = [...FATHIER_NAMES].sort(() => rng() - 0.5).slice(0, 6);
  const forms: FathierForm[] = ['Focused', 'Competitive', 'Well-Rested', 'Steady', 'Struggling'];

  const racers: FathierRacer[] = pool.map((name, idx) => {
    const form = forms[Math.floor(rng() * forms.length)];
    const age = 1 + Math.floor(rng() * 4);
    const heightCm = 215 + idx * 8 + Math.floor(rng() * 5);
    const weightKg = 420 + (5 - idx) * 14 + Math.floor(rng() * 8);
    const baseOdds =
      form === 'Focused'
        ? 2.2
        : form === 'Competitive'
          ? 2.8
          : form === 'Well-Rested'
            ? 3.4
            : form === 'Steady'
              ? 4.6
              : 7.5;
    const odds = Number((baseOdds + rng() * 1.4).toFixed(1));
    const history =
      form === 'Focused' || form === 'Competitive'
        ? '1st · 2nd · 1st'
        : form === 'Struggling'
          ? '5th · 6th · 4th'
          : '3rd · 2nd · 4th';
    return {
      id: `fathier_${idx + 1}`,
      name,
      silkColor: FATHIER_SILKS[idx],
      age,
      heightCm,
      weightKg,
      form,
      history,
      odds,
      progress: 0,
      isFixedWinner: false,
    };
  });

  // Ensure an exciting Syndicate Fixed Race when tip is active or 45% chance
  const isFixedRace = hasSyndicateTip || rng() < 0.45;
  let fixedClueText: string | null = null;

  if (isFixedRace) {
    // Pick an underdog (tallest or lightest) so the Syndicate payout feels huge!
    const useTallest = rng() < 0.5;
    const target = useTallest
      ? racers.reduce((a, b) => (a.heightCm > b.heightCm ? a : b))
      : racers.reduce((a, b) => (a.weightKg < b.weightKg ? a : b));
    target.isFixedWinner = true;
    target.odds = Math.max(target.odds, 5.5);
    if (hasSyndicateTip) {
      fixedClueText = useTallest
        ? `SYNDICATE DATAPAD TIP: "The TALLEST Fathier on the slate is rigged to take the purse at ${lore.fathierTrack}."`
        : `SYNDICATE DATAPAD TIP: "Back the LIGHTEST Fathier in the gates — handlers drugged the favorites."`;
    }
  }

  return {
    id: `fathier_race_${Date.now()}`,
    trackName: lore.fathierTrack,
    racers,
    isFixedRace,
    fixedClueText,
    selectedRacerId: racers[0].id,
    wager: 500,
    phase: 'betting',
    winnerId: null,
    payoutDelta: 0,
    commentary: hasSyndicateTip && fixedClueText
      ? 'Syndicate fixed-race intel decrypted! Match the trait and bet max credits.'
      : 'Inspect Fathier Form, Age, and Race History before locking your wager.',
  };
}

export function stepFathierRaceTick(
  session: FathierRaceSession,
  dt: number,
  rng: () => number = Math.random
): FathierRaceSession {
  if (session.phase !== 'racing') return session;

  let winner: FathierRacer | null = null;
  const nextRacers = session.racers.map((r) => {
    const formSpeed =
      r.form === 'Focused'
        ? 18.5
        : r.form === 'Competitive'
          ? 17.6
          : r.form === 'Well-Rested'
            ? 17.0
            : r.form === 'Steady'
              ? 16.0
              : 14.2;
    const fixedBoost = r.isFixedWinner ? 5.2 : 0;
    const burst = (rng() - 0.35) * 9;
    const nextProg = Math.min(100, r.progress + Math.max(4, formSpeed + fixedBoost + burst) * dt);
    const updated = { ...r, progress: nextProg };
    if (nextProg >= 100 && (!winner || nextProg > winner.progress)) {
      winner = updated;
    }
    return updated;
  });

  if (winner) {
    const winRacer = winner as FathierRacer;
    const wonBet = winRacer.id === session.selectedRacerId;
    const payoutDelta = wonBet
      ? Math.round(session.wager * winRacer.odds) - session.wager
      : -session.wager;
    return {
      ...session,
      racers: nextRacers,
      phase: 'finished',
      winnerId: winRacer.id,
      payoutDelta,
      commentary: wonBet
        ? `PHOTO FINISH! ${winRacer.name} takes 1st at ${winRacer.odds}× — won +${payoutDelta.toLocaleString()} cr!`
        : `${winRacer.name} crosses first! Your ticket loses -${session.wager.toLocaleString()} cr.`,
    };
  }

  const leader = nextRacers.reduce((a, b) => (a.progress > b.progress ? a : b));
  return {
    ...session,
    racers: nextRacers,
    commentary: `${leader.name} surges to the lead down the stretch!`,
  };
}
