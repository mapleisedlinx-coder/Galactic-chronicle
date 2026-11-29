export type SabaccAction = 'draw' | 'swap' | 'stand';

export interface SabaccEvaluation {
  playerTotal: number;
  dealerTotal: number;
  playerDist: number;
  dealerDist: number;
  won: boolean;
  isPureSabacc: boolean;
  score: number;
}

const SABACC_DECK = [-6, -5, -4, -3, -2, -1, 1, 2, 3, 4, 5, 6] as const;

export function drawSabaccCard(rng: () => number = Math.random): number {
  const idx = Math.min(SABACC_DECK.length - 1, Math.max(0, Math.floor(rng() * SABACC_DECK.length)));
  return SABACC_DECK[idx];
}

export function swapWorstSabaccCard(
  hand: number[],
  rng: () => number = Math.random
): number[] {
  if (hand.length === 0) return [drawSabaccCard(rng)];
  const next = [...hand];
  let worstIdx = 0;
  for (let i = 1; i < next.length; i++) {
    if (Math.abs(next[i]) > Math.abs(next[worstIdx])) {
      worstIdx = i;
    }
  }
  next[worstIdx] = drawSabaccCard(rng);
  return next;
}

/**
 * Corellian Spike Shift: rolls twin Sabacc chance cubes; doubles trigger a spike shift
 * replacing the furthest card from zero in each hand.
 */
export function rollSabaccShiftDice(rng: () => number = Math.random): {
  dieA: number;
  dieB: number;
  shifted: boolean;
} {
  const dieA = 1 + Math.floor(rng() * 6);
  const dieB = 1 + Math.floor(rng() * 6);
  return { dieA, dieB, shifted: dieA === dieB };
}

export function playDealerSabaccHand(
  initialHand: number[],
  rng: () => number = Math.random
): number[] {
  const hand = [...initialHand];
  const total = () => hand.reduce((s, n) => s + n, 0);
  // Dealer draws once if far from 0, or swaps if holding >= 3 cards and sum is unbalanced
  if (Math.abs(total()) >= 4 && hand.length < 4) {
    hand.push(drawSabaccCard(rng));
  } else if (Math.abs(total()) >= 3) {
    return swapWorstSabaccCard(hand, rng);
  }
  return hand;
}

export function evaluateSabaccHand(
  playerHand: number[],
  dealerHand: number[],
  bonusShiftHit = false
): SabaccEvaluation {
  const playerTotal = playerHand.reduce((s, n) => s + n, 0);
  const dealerTotal = dealerHand.reduce((s, n) => s + n, 0);
  const playerDist = Math.abs(playerTotal);
  const dealerDist = Math.abs(dealerTotal);
  const won =
    playerDist < dealerDist ||
    (playerDist === dealerDist && playerHand.length >= dealerHand.length);
  const isPureSabacc = playerTotal === 0;
  const rawScore = isPureSabacc
    ? 100
    : won
      ? Math.max(68, 96 - playerDist * 7 + (bonusShiftHit ? 4 : 0))
      : Math.max(15, 60 - playerDist * 7);

  return {
    playerTotal,
    dealerTotal,
    playerDist,
    dealerDist,
    won,
    isPureSabacc,
    score: Math.min(100, rawScore),
  };
}

// ============================================================================
// CANTINA PAZAAK (20-Target Card & +/- Side-Deck Rules)
// ============================================================================
export interface PazaakState {
  playerTable: number[];
  dealerTable: number[];
  playerSideHand: number[];
  dealerSideHand: number[];
  playerStood: boolean;
  dealerStood: boolean;
  sidePlayedThisTurn: boolean;
  playerSets: number;
  dealerSets: number;
  roundNumber: number;
  statusMessage: string;
  matchFinished: boolean;
  matchWon: boolean;
}

const PAZAAK_SIDE_POOL = [-4, -3, -2, -1, 1, 2, 3, 4] as const;

export function drawPazaakMainCard(rng: () => number = Math.random): number {
  return 1 + Math.min(9, Math.max(0, Math.floor(rng() * 10)));
}

export function createPazaakSideDeck(rng: () => number = Math.random): number[] {
  return Array.from({ length: 4 }, () => {
    const idx = Math.min(PAZAAK_SIDE_POOL.length - 1, Math.floor(rng() * PAZAAK_SIDE_POOL.length));
    return PAZAAK_SIDE_POOL[idx];
  });
}

export function sumCards(cards: number[]): number {
  return cards.reduce((sum, n) => sum + n, 0);
}

export function createPazaakMatch(rng: () => number = Math.random): PazaakState {
  const firstPlayerCard = drawPazaakMainCard(rng);
  const firstDealerCard = drawPazaakMainCard(rng);
  return {
    playerTable: [firstPlayerCard],
    dealerTable: [firstDealerCard],
    playerSideHand: createPazaakSideDeck(rng),
    dealerSideHand: createPazaakSideDeck(rng),
    playerStood: false,
    dealerStood: false,
    sidePlayedThisTurn: false,
    playerSets: 0,
    dealerSets: 0,
    roundNumber: 1,
    statusMessage: `Set 1: Drew ${firstPlayerCard}. Reach 20 without busting!`,
    matchFinished: false,
    matchWon: false,
  };
}

export function pickDealerPazaakSideCard(
  dealerSum: number,
  dealerSideHand: number[]
): number | null {
  if (dealerSideHand.length === 0) return null;
  if (dealerSum > 20) {
    // Try to pull sum back <= 20 as close to 20 as possible
    let bestIdx: number | null = null;
    let bestSum = -999;
    dealerSideHand.forEach((card, idx) => {
      const candidate = dealerSum + card;
      if (candidate <= 20 && candidate > bestSum) {
        bestSum = candidate;
        bestIdx = idx;
      }
    });
    return bestIdx;
  }
  if (dealerSum >= 15 && dealerSum < 19) {
    let bestIdx: number | null = null;
    let bestSum = dealerSum;
    dealerSideHand.forEach((card, idx) => {
      const candidate = dealerSum + card;
      if (candidate >= 19 && candidate <= 20 && candidate > bestSum) {
        bestSum = candidate;
        bestIdx = idx;
      }
    });
    return bestIdx;
  }
  return null;
}

export function applyDealerPazaakTurn(
  state: PazaakState,
  rng: () => number = Math.random
): PazaakState {
  if (state.dealerStood) return state;

  let dealerTable = [...state.dealerTable, drawPazaakMainCard(rng)];
  let dealerSideHand = [...state.dealerSideHand];
  let dealerSum = sumCards(dealerTable);

  const sideIdx = pickDealerPazaakSideCard(dealerSum, dealerSideHand);
  if (sideIdx !== null) {
    const played = dealerSideHand[sideIdx];
    dealerSideHand = dealerSideHand.filter((_, i) => i !== sideIdx);
    dealerTable = [...dealerTable, played];
    dealerSum = sumCards(dealerTable);
  }

  const dealerStood = dealerSum >= 17 || dealerSum > 20;
  return {
    ...state,
    dealerTable,
    dealerSideHand,
    dealerStood,
  };
}

export function settlePazaakSet(
  state: PazaakState,
  rng: () => number = Math.random
): PazaakState {
  const pSum = sumCards(state.playerTable);
  const dSum = sumCards(state.dealerTable);
  const pBust = pSum > 20;
  const dBust = dSum > 20;

  let winner: 'player' | 'dealer' | 'tie' = 'tie';
  if (pBust && !dBust) winner = 'dealer';
  else if (!pBust && dBust) winner = 'player';
  else if (!pBust && !dBust) {
    if (pSum > dSum) winner = 'player';
    else if (dSum > pSum) winner = 'dealer';
  }

  const nextPlayerSets = state.playerSets + (winner === 'player' ? 1 : 0);
  const nextDealerSets = state.dealerSets + (winner === 'dealer' ? 1 : 0);

  if (nextPlayerSets >= 2 || nextDealerSets >= 2) {
    const matchWon = nextPlayerSets >= 2;
    return {
      ...state,
      playerSets: nextPlayerSets,
      dealerSets: nextDealerSets,
      matchFinished: true,
      matchWon,
      statusMessage: matchWon
        ? `Set ${state.roundNumber}: You ${pSum} vs Rival ${dSum} — Match Victory (${nextPlayerSets}-${nextDealerSets})!`
        : `Set ${state.roundNumber}: You ${pSum} vs Rival ${dSum} — Rival Wins (${nextPlayerSets}-${nextDealerSets}).`,
    };
  }

  const nextP = drawPazaakMainCard(rng);
  const nextD = drawPazaakMainCard(rng);
  const resultLabel =
    winner === 'player'
      ? `Won Set ${state.roundNumber} (${pSum} vs ${dSum})!`
      : winner === 'dealer'
        ? `Lost Set ${state.roundNumber} (${pSum} vs ${dSum}).`
        : `Tied Set ${state.roundNumber} (${pSum}-${dSum}).`;

  return {
    ...state,
    playerTable: [nextP],
    dealerTable: [nextD],
    playerStood: false,
    dealerStood: false,
    sidePlayedThisTurn: false,
    playerSets: nextPlayerSets,
    dealerSets: nextDealerSets,
    roundNumber: state.roundNumber + 1,
    statusMessage: `${resultLabel} Set ${state.roundNumber + 1}: Drew ${nextP}.`,
  };
}

export function playPazaakSideCard(state: PazaakState, sideIndex: number): PazaakState {
  if (state.matchFinished || state.playerStood || state.sidePlayedThisTurn) return state;
  const card = state.playerSideHand[sideIndex];
  if (typeof card !== 'number') return state;
  const nextTable = [...state.playerTable, card];
  const nextSideHand = state.playerSideHand.filter((_, idx) => idx !== sideIndex);
  const pSum = sumCards(nextTable);
  return {
    ...state,
    playerTable: nextTable,
    playerSideHand: nextSideHand,
    sidePlayedThisTurn: true,
    statusMessage: `Played ${card > 0 ? `+${card}` : card} side card (Total ${pSum}/20).`,
  };
}

export function pazaakEndTurnOrStand(
  state: PazaakState,
  stand: boolean,
  rng: () => number = Math.random
): PazaakState {
  if (state.matchFinished) return state;
  let next: PazaakState = {
    ...state,
    playerStood: stand ? true : state.playerStood,
    sidePlayedThisTurn: false,
  };

  const pSum = sumCards(next.playerTable);
  if (pSum > 20) {
    return settlePazaakSet({ ...next, playerStood: true, dealerStood: true }, rng);
  }

  if (stand) {
    // Dealer plays remaining turns until standing or busting
    let guard = 0;
    while (!next.dealerStood && guard < 8) {
      next = applyDealerPazaakTurn(next, rng);
      guard += 1;
    }
    return settlePazaakSet(next, rng);
  }

  // Player ended turn -> dealer acts once, then player draws next main card
  next = applyDealerPazaakTurn(next, rng);
  const dSum = sumCards(next.dealerTable);
  if (dSum > 20) {
    return settlePazaakSet(next, rng);
  }

  const drawn = drawPazaakMainCard(rng);
  const playerTable = [...next.playerTable, drawn];
  const afterDrawSum = sumCards(playerTable);
  next = {
    ...next,
    playerTable,
    statusMessage: `Drew ${drawn} (Total ${afterDrawSum}/20).`,
  };
  if (afterDrawSum > 20) {
    return settlePazaakSet({ ...next, playerStood: true, dealerStood: true }, rng);
  }
  return next;
}

// ============================================================================
// HOLO-DECRYPT CONCENTRIC RING LOCK
// ============================================================================
export function createHoloDecryptRings(rng: () => number = Math.random): [number, number, number] {
  const steps = [1, 2, 3, 5, 6, 7];
  const pick = () => steps[Math.floor(rng() * steps.length)] * 45;
  return [pick(), pick(), pick()];
}

export function rotateHoloDecryptRing(
  rings: [number, number, number],
  ringIndex: 0 | 1 | 2,
  direction: 1 | -1
): [number, number, number] {
  const next: [number, number, number] = [...rings] as [number, number, number];
  next[ringIndex] = (next[ringIndex] + direction * 45 + 360) % 360;
  // Coupled outer ring mechanic: rotating inner ring also shifts middle ring subtly
  if (ringIndex === 2) {
    next[1] = (next[1] + direction * 45 + 360) % 360;
  }
  return next;
}

export function isHoloDecryptSolved(rings: [number, number, number]): boolean {
  return rings[0] === 0 && rings[1] === 0 && rings[2] === 0;
}

export function scoreHoloDecrypt(movesUsed: number, timeLeft: number): number {
  const moveBonus = Math.max(0, 14 - movesUsed) * 2;
  return Math.min(100, Math.max(72, 76 + moveBonus + Math.floor(timeLeft * 0.8)));
}

// ============================================================================
// BESKAR FORGING THERMAL WINDOW
// ============================================================================
export function evaluateBeskarStrike(
  heat: number,
  targetMin = 56,
  targetMax = 78
): { quality: 'perfect' | 'good' | 'cold' | 'overheated'; progressGain: number; scoreDelta: number } {
  if (heat >= targetMin && heat <= targetMax) {
    const center = (targetMin + targetMax) / 2;
    const perfect = Math.abs(heat - center) <= 5;
    return {
      quality: perfect ? 'perfect' : 'good',
      progressGain: perfect ? 34 : 25,
      scoreDelta: perfect ? 26 : 18,
    };
  }
  if (heat > targetMax) {
    return { quality: 'overheated', progressGain: 8, scoreDelta: 4 };
  }
  return { quality: 'cold', progressGain: 10, scoreDelta: 6 };
}
