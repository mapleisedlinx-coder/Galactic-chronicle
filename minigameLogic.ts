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
  rng: () => number = Math.random,
  lockedIndex: number | null = null
): number[] {
  if (hand.length === 0) return [drawSabaccCard(rng)];
  const next = [...hand];
  let worstIdx = -1;
  for (let i = 0; i < next.length; i++) {
    if (i === lockedIndex) continue;
    if (worstIdx === -1 || Math.abs(next[i]) > Math.abs(next[worstIdx])) {
      worstIdx = i;
    }
  }
  if (worstIdx === -1) worstIdx = 0;
  next[worstIdx] = drawSabaccCard(rng);
  return next;
}

/**
 * Corellian Spike Shift: rolls twin Sabacc chance cubes; doubles trigger a spike shift
 * replacing the furthest unlocked card from zero in each hand.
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
  bonusShiftHit = false,
  raisedStakes = false
): SabaccEvaluation {
  const playerTotal = playerHand.reduce((s, n) => s + n, 0);
  const dealerTotal = dealerHand.reduce((s, n) => s + n, 0);
  const playerDist = Math.abs(playerTotal);
  const dealerDist = Math.abs(dealerTotal);
  const won =
    playerDist < dealerDist ||
    (playerDist === dealerDist && playerHand.length >= dealerHand.length);
  const isPureSabacc = playerTotal === 0;
  const stakeBonus = raisedStakes ? 5 : 0;
  const rawScore = isPureSabacc
    ? 100
    : won
      ? Math.max(68, 92 - playerDist * 6 + (bonusShiftHit ? 4 : 0) + stakeBonus)
      : Math.max(15, 58 - playerDist * 7 - (raisedStakes ? 5 : 0));

  return {
    playerTotal,
    dealerTotal,
    playerDist,
    dealerDist,
    won,
    isPureSabacc,
    score: Math.min(100, Math.max(10, rawScore)),
  };
}

// ============================================================================
// CANTINA PAZAAK (Best-of-3 Sets to 20 with Flippable +/- Side Cards)
// ============================================================================
export interface PazaakState {
  playerTable: number[];
  dealerTable: number[];
  playerSideHand: number[];
  playerSideFlippable: boolean[];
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
    playerSideFlippable: [true, false, true, false],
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

export function flipPazaakSideCard(state: PazaakState, sideIndex: number): PazaakState {
  if (state.matchFinished || state.playerStood) return state;
  if (!state.playerSideFlippable[sideIndex]) return state;
  const val = state.playerSideHand[sideIndex];
  if (typeof val !== 'number') return state;
  const nextSide = [...state.playerSideHand];
  nextSide[sideIndex] = -val;
  return {
    ...state,
    playerSideHand: nextSide,
    statusMessage: `Flipped +/- card to ${nextSide[sideIndex] > 0 ? `+${nextSide[sideIndex]}` : nextSide[sideIndex]}.`,
  };
}

export function pickDealerPazaakSideCard(
  dealerSum: number,
  dealerSideHand: number[]
): number | null {
  if (dealerSideHand.length === 0) return null;
  if (dealerSum > 20) {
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
  const pNineFill = !pBust && state.playerTable.length >= 9;

  let winner: 'player' | 'dealer' | 'tie' = 'tie';
  if (pNineFill) winner = 'player';
  else if (pBust && !dBust) winner = 'dealer';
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
  const nextFlippable = state.playerSideFlippable.filter((_, idx) => idx !== sideIndex);
  const pSum = sumCards(nextTable);
  return {
    ...state,
    playerTable: nextTable,
    playerSideHand: nextSideHand,
    playerSideFlippable: nextFlippable,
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
  if (pSum > 20 || next.playerTable.length >= 9) {
    return settlePazaakSet({ ...next, playerStood: true, dealerStood: true }, rng);
  }

  if (stand) {
    let guard = 0;
    while (!next.dealerStood && guard < 8) {
      next = applyDealerPazaakTurn(next, rng);
      guard += 1;
    }
    return settlePazaakSet(next, rng);
  }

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
  if (afterDrawSum > 20 || playerTable.length >= 9) {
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
  if (ringIndex === 2) {
    next[1] = (next[1] + direction * 45 + 360) % 360;
  }
  return next;
}

export function isHoloDecryptSolved(rings: [number, number, number]): boolean {
  return rings[0] === 0 && rings[1] === 0 && rings[2] === 0;
}

export function scoreHoloDecrypt(movesUsed: number, timeLeft: number): number {
  const moveBonus = Math.max(0, 18 - movesUsed) * 2;
  return Math.min(100, Math.max(72, 74 + moveBonus + Math.floor(timeLeft * 0.7)));
}

// ============================================================================
// BESKAR FORGING THERMAL WINDOW & FOLD PROGRESSION
// ============================================================================
export function getBeskarBandForFold(foldIndex: number): { min: number; max: number } {
  if (foldIndex <= 0) return { min: 52, max: 78 };
  if (foldIndex === 1) return { min: 57, max: 76 };
  return { min: 61, max: 75 };
}

export function evaluateBeskarStrike(
  heat: number,
  targetMin = 56,
  targetMax = 78
): {
  quality: 'perfect' | 'good' | 'cold' | 'overheated';
  progressGain: number;
  scoreDelta: number;
  integrityDelta: number;
} {
  if (heat >= targetMin && heat <= targetMax) {
    const center = (targetMin + targetMax) / 2;
    const perfect = Math.abs(heat - center) <= 4.5;
    return {
      quality: perfect ? 'perfect' : 'good',
      progressGain: perfect ? 34 : 25,
      scoreDelta: perfect ? 26 : 18,
      integrityDelta: 0,
    };
  }
  if (heat > targetMax) {
    return { quality: 'overheated', progressGain: 8, scoreDelta: 4, integrityDelta: -26 };
  }
  return { quality: 'cold', progressGain: 10, scoreDelta: 6, integrityDelta: -14 };
}

export function quenchBeskarHeat(currentHeat: number): number {
  return Math.max(16, Math.round(currentHeat - 28));
}

// ============================================================================
// TACTICAL SKIRMISH (Cover Lanes, Laser Sight Dodge & Thermal Detonators)
// ============================================================================
export type SkirmishEnemyKind = 'trooper' | 'heavy' | 'captain';

export interface SkirmishTarget {
  id: number;
  lane: 0 | 1 | 2;
  kind: SkirmishEnemyKind;
  hp: number;
  maxHp: number;
  charge: number; // 0..1; fires at 1
  exposed: boolean;
}

export function createSkirmishWave(wave: 1 | 2): SkirmishTarget[] {
  if (wave === 1) {
    return [
      { id: 1, lane: 0, kind: 'trooper', hp: 2, maxHp: 2, charge: 0.15, exposed: true },
      { id: 2, lane: 1, kind: 'trooper', hp: 2, maxHp: 2, charge: 0.45, exposed: true },
      { id: 3, lane: 2, kind: 'heavy', hp: 3, maxHp: 3, charge: 0.05, exposed: false },
    ];
  }
  return [
    { id: 4, lane: 0, kind: 'heavy', hp: 3, maxHp: 3, charge: 0.3, exposed: true },
    { id: 5, lane: 1, kind: 'captain', hp: 4, maxHp: 4, charge: 0.1, exposed: true },
    { id: 6, lane: 2, kind: 'trooper', hp: 2, maxHp: 2, charge: 0.5, exposed: true },
  ];
}

export function resolveSkirmishShot(
  targets: SkirmishTarget[],
  lane: number,
  damage = 1
): { nextTargets: SkirmishTarget[]; hit: boolean; killed: boolean } {
  let hit = false;
  let killed = false;
  const nextTargets: SkirmishTarget[] = [];
  for (const t of targets) {
    if (!hit && t.lane === lane && t.hp > 0) {
      hit = true;
      const effDmg = t.exposed ? damage : Math.max(1, damage);
      const nextHp = Math.max(0, t.hp - effDmg);
      if (nextHp === 0) killed = true;
      else nextTargets.push({ ...t, hp: nextHp, charge: Math.max(0, t.charge - 0.2) });
    } else {
      nextTargets.push(t);
    }
  }
  return { nextTargets, hit, killed };
}

export function resolveThermalDetonator(targets: SkirmishTarget[]): {
  nextTargets: SkirmishTarget[];
  kills: number;
} {
  let kills = 0;
  const nextTargets: SkirmishTarget[] = [];
  for (const t of targets) {
    const nextHp = Math.max(0, t.hp - 2);
    if (nextHp === 0) {
      kills += 1;
    } else {
      nextTargets.push({ ...t, hp: nextHp, charge: 0, exposed: true });
    }
  }
  return { nextTargets, kills };
}

// ============================================================================
// LASER VAULT HEIST (Security Cones, Tripwire Lasers & Core Extraction)
// ============================================================================
export function isPointInVisionCone(
  px: number,
  py: number,
  camX: number,
  camY: number,
  camAngle: number,
  halfFovRad: number,
  range: number
): boolean {
  const dx = px - camX;
  const dy = py - camY;
  const dist = Math.hypot(dx, dy);
  if (dist > range || dist < 4) return false;
  const angleToPoint = Math.atan2(dy, dx);
  let diff = angleToPoint - camAngle;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  return Math.abs(diff) <= halfFovRad;
}

export function isPointNearSegment(
  px: number,
  py: number,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  threshold: number
): boolean {
  const vx = x2 - x1;
  const vy = y2 - y1;
  const lenSq = vx * vx + vy * vy;
  if (lenSq === 0) return Math.hypot(px - x1, py - y1) <= threshold;
  const t = Math.max(0, Math.min(1, ((px - x1) * vx + (py - y1) * vy) / lenSq));
  const projX = x1 + t * vx;
  const projY = y1 + t * vy;
  return Math.hypot(px - projX, py - projY) <= threshold;
}

// ============================================================================
// GALACTIC EXCHANGE TRADE ARBITRAGE (Live Catalysts & Portfolio Margin)
// ============================================================================
export type TradeCommodity = 'coaxium' | 'bacta';

export interface TradeNewsEvent {
  headline: string;
  coaxiumBias: number;
  bactaBias: number;
}

export interface TradeArbitrageState {
  tick: number;
  maxTicks: number;
  credits: number;
  targetCredits: number;
  coaxiumPrice: number;
  bactaPrice: number;
  coaxiumQty: number;
  bactaQty: number;
  coaxiumHistory: number[];
  bactaHistory: number[];
  upcomingNews: TradeNewsEvent;
  lastActionNote: string;
  finished: boolean;
  won: boolean;
}

const NEWS_DECK: TradeNewsEvent[] = [
  { headline: 'Hydian Way blockade tightens coaxium tankers (+Coaxium)', coaxiumBias: 48, bactaBias: -6 },
  { headline: 'Manaan & Thyferra announce record bacta harvest (-Bacta)', coaxiumBias: 8, bactaBias: -38 },
  { headline: 'Outer Rim border clashes surge fleet & med-bay demand (+Both)', coaxiumBias: 28, bactaBias: 36 },
  { headline: 'Corellian fuel guild releases reserve coaxium canisters (-Coaxium)', coaxiumBias: -44, bactaBias: 14 },
  { headline: 'Sector quarantine drives emergency bacta orders (+Bacta)', coaxiumBias: -8, bactaBias: 46 },
  { headline: 'Free-trade summit stabilizes hyperlane tariffs (Mild Shift)', coaxiumBias: 12, bactaBias: 10 },
];

export function createTradeArbitrageState(rng: () => number = Math.random): TradeArbitrageState {
  const newsIdx = Math.floor(rng() * NEWS_DECK.length);
  return {
    tick: 1,
    maxTicks: 10,
    credits: 2000,
    targetCredits: 3100,
    coaxiumPrice: 220,
    bactaPrice: 160,
    coaxiumQty: 0,
    bactaQty: 0,
    coaxiumHistory: [205, 212, 220],
    bactaHistory: [172, 165, 160],
    upcomingNews: NEWS_DECK[newsIdx],
    lastActionNote: 'Analyze HoloNet Wire catalysts, buy low, and beat 3,100 cr by Tick 10!',
    finished: false,
    won: false,
  };
}

export function getTradeNetWorth(state: TradeArbitrageState): number {
  return (
    state.credits +
    state.coaxiumQty * state.coaxiumPrice +
    state.bactaQty * state.bactaPrice
  );
}

export function executeTradeOrder(
  state: TradeArbitrageState,
  commodity: TradeCommodity,
  action: 'buy' | 'sell',
  qty = 1
): TradeArbitrageState {
  if (state.finished || qty <= 0) return state;
  const price = commodity === 'coaxium' ? state.coaxiumPrice : state.bactaPrice;
  const held = commodity === 'coaxium' ? state.coaxiumQty : state.bactaQty;

  if (action === 'buy') {
    const affordable = Math.min(qty, Math.floor(state.credits / price));
    if (affordable <= 0) {
      return { ...state, lastActionNote: 'Insufficient trading credits for order.' };
    }
    const cost = affordable * price;
    return {
      ...state,
      credits: state.credits - cost,
      coaxiumQty: commodity === 'coaxium' ? state.coaxiumQty + affordable : state.coaxiumQty,
      bactaQty: commodity === 'bacta' ? state.bactaQty + affordable : state.bactaQty,
      lastActionNote: `Bought ${affordable}× ${commodity === 'coaxium' ? 'Coaxium' : 'Bacta'} @ ${price} cr.`,
    };
  }

  const sellQty = Math.min(qty, held);
  if (sellQty <= 0) {
    return { ...state, lastActionNote: `No ${commodity} units held to liquidate.` };
  }
  const proceeds = sellQty * price;
  return {
    ...state,
    credits: state.credits + proceeds,
    coaxiumQty: commodity === 'coaxium' ? state.coaxiumQty - sellQty : state.coaxiumQty,
    bactaQty: commodity === 'bacta' ? state.bactaQty - sellQty : state.bactaQty,
    lastActionNote: `Sold ${sellQty}× ${commodity === 'coaxium' ? 'Coaxium' : 'Bacta'} @ ${price} cr.`,
  };
}

export function stepTradeMarket(
  state: TradeArbitrageState,
  rng: () => number = Math.random
): TradeArbitrageState {
  if (state.finished) return state;
  const noiseC = Math.round((rng() - 0.45) * 26);
  const noiseB = Math.round((rng() - 0.45) * 22);
  const nextCoaxium = Math.max(95, Math.min(460, state.coaxiumPrice + state.upcomingNews.coaxiumBias + noiseC));
  const nextBacta = Math.max(75, Math.min(360, state.bactaPrice + state.upcomingNews.bactaBias + noiseB));

  const nextTick = state.tick + 1;
  const nextNewsIdx = Math.floor(rng() * NEWS_DECK.length);

  if (nextTick > state.maxTicks) {
    const liquidatedWorth =
      state.credits + state.coaxiumQty * nextCoaxium + state.bactaQty * nextBacta;
    const won = liquidatedWorth >= state.targetCredits;
    return {
      ...state,
      tick: state.maxTicks,
      credits: liquidatedWorth,
      coaxiumQty: 0,
      bactaQty: 0,
      coaxiumPrice: nextCoaxium,
      bactaPrice: nextBacta,
      coaxiumHistory: [...state.coaxiumHistory, nextCoaxium],
      bactaHistory: [...state.bactaHistory, nextBacta],
      finished: true,
      won,
      lastActionNote: won
        ? `Closing Bell! Liquidated portfolio at ${liquidatedWorth.toLocaleString()} cr!`
        : `Closing Bell: Final worth ${liquidatedWorth.toLocaleString()} cr (target ${state.targetCredits.toLocaleString()} cr).`,
    };
  }

  return {
    ...state,
    tick: nextTick,
    coaxiumPrice: nextCoaxium,
    bactaPrice: nextBacta,
    coaxiumHistory: [...state.coaxiumHistory, nextCoaxium],
    bactaHistory: [...state.bactaHistory, nextBacta],
    upcomingNews: NEWS_DECK[nextNewsIdx],
    lastActionNote: `Tick ${nextTick}: Coaxium ${nextCoaxium} cr · Bacta ${nextBacta} cr.`,
  };
}

export function scoreTradeArbitrage(netWorth: number, targetCredits = 3100): number {
  if (netWorth >= targetCredits) {
    const surplus = netWorth - targetCredits;
    return Math.min(100, Math.round(76 + surplus / 45));
  }
  return Math.max(18, Math.round((netWorth / targetCredits) * 68));
}

// ============================================================================
// KYBER HARMONIC RESONANCE (Frequency & Amplitude Wave Locking)
// ============================================================================
export function computeWaveCoherence(
  targetFreq: number,
  targetAmp: number,
  playerFreq: number,
  playerAmp: number
): number {
  const freqDiff = Math.abs(targetFreq - playerFreq); // scale ~0..6
  const ampDiff = Math.abs(targetAmp - playerAmp);   // scale ~0..50
  const freqPenalty = freqDiff * 17;
  const ampPenalty = ampDiff * 1.45;
  return Math.max(0, Math.min(100, Math.round(100 - freqPenalty - ampPenalty)));
}
