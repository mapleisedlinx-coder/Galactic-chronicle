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

// ============================================================================
// 1. TRACTOR BEAM ESCAPE (Thrust Physics, Cooling & Emitter Overload)
// ============================================================================
export interface TractorEscapeState {
  distance: number; // 0 = captured, 100 = hyperspace jump clear
  heat: number; // 0..100 engine thermal load
  overboostCharge: number; // 0..100 capacitor charge
  emittersRemaining: number; // 3 -> 0 reduces beam pull
  pullStrength: number; // base drag per tick
  ticksElapsed: number;
  overheated: boolean;
  lastEventNote: string;
  finished: boolean;
  won: boolean;
}

export function createTractorEscapeState(): TractorEscapeState {
  return {
    distance: 46,
    heat: 18,
    overboostCharge: 35,
    emittersRemaining: 3,
    pullStrength: 3.1,
    ticksElapsed: 0,
    overheated: false,
    lastEventNote: 'Locked in cruiser tractor beam! Pulse thrusters, vent heat, and overload all 3 emitters.',
    finished: false,
    won: false,
  };
}

export function stepTractorEscapeState(
  state: TractorEscapeState,
  action: 'coast' | 'boost' | 'vent' | 'overload_emitter',
  rng: () => number = Math.random
): TractorEscapeState {
  if (state.finished) return state;

  let distance = state.distance;
  let heat = state.heat;
  let charge = state.overboostCharge;
  let emitters = state.emittersRemaining;
  let overheated = state.overheated;
  let note = state.lastEventNote;

  const drag = Math.max(1.2, state.pullStrength * (0.45 + emitters * 0.22));

  if (overheated) {
    heat = Math.max(0, heat - 22);
    distance = Math.max(0, distance - drag * 1.3);
    charge = Math.min(100, charge + 10);
    if (heat <= 35) {
      overheated = false;
      note = 'Thruster manifolds cooled—thrusters back online!';
    } else {
      note = `Thermal lockout active (${Math.round(heat)}% heat) — tractor dragging hull inward!`;
    }
  } else if (action === 'boost') {
    const push = 9.5 + rng() * 3.5;
    distance = Math.min(100, distance + push - drag);
    heat = Math.min(100, heat + 18);
    charge = Math.min(100, charge + 22);
    note = `Afterburner pulse (+${push.toFixed(1)}% separation)!`;
    if (heat >= 96) {
      overheated = true;
      note = 'Engine thermal blowout! Cooling vent engaged automatically.';
    }
  } else if (action === 'vent') {
    heat = Math.max(0, heat - 32);
    distance = Math.max(0, distance - drag * 0.85);
    charge = Math.min(100, charge + 18);
    note = 'Vented plasma coolant (-32% heat, +18% Capacitor).';
  } else if (action === 'overload_emitter') {
    if (charge >= 50 && emitters > 0) {
      emitters -= 1;
      charge = Math.max(0, charge - 50);
      heat = Math.min(100, heat + 10);
      distance = Math.min(100, distance + 11 - drag * 0.5);
      note =
        emitters === 0
          ? 'All 3 tractor emitters shattered—punch the hyperdrive!'
          : `Ion surge overloaded Tractor Emitter (${emitters} left)! Beam weakened.`;
    } else {
      distance = Math.max(0, distance - drag);
      charge = Math.min(100, charge + 12);
      note = emitters <= 0 ? 'No emitters left—boost clear!' : 'Need 50% Capacitor Charge to overload emitter.';
    }
  } else {
    distance = Math.max(0, distance - drag * 0.72);
    heat = Math.max(0, heat - 7);
    charge = Math.min(100, charge + 14);
  }

  const won = distance >= 100;
  const lost = distance <= 0 || state.ticksElapsed >= 42;
  const finished = won || lost;

  return {
    ...state,
    distance: Math.round(distance * 10) / 10,
    heat: Math.round(heat),
    overboostCharge: Math.round(charge),
    emittersRemaining: emitters,
    ticksElapsed: state.ticksElapsed + 1,
    overheated,
    lastEventNote: won
      ? 'Escaped tractor envelope — hyperdrive jump engaged!'
      : lost
        ? 'Pulled into dreadnought docking clamps!'
        : note,
    finished,
    won,
  };
}

export function scoreTractorEscape(state: TractorEscapeState): number {
  if (!state.won) {
    return Math.max(18, Math.round(state.distance * 0.58));
  }
  const emitterBonus = (3 - state.emittersRemaining) * 6;
  const speedBonus = Math.max(0, (32 - state.ticksElapsed) * 0.9);
  return Math.min(100, Math.round(74 + emitterBonus + speedBonus));
}

// ============================================================================
// 2. ASTROMECH CONDUIT CIRCUIT (4x4 Directional Power Routing)
// ============================================================================
export type ConduitShape = 'straight' | 'corner' | 'tee';

export interface CircuitTile {
  shape: ConduitShape;
  rot: 0 | 1 | 2 | 3; // 90 deg clockwise steps
  booster?: boolean;
  locked?: boolean;
}

const BASE_PORTS: Record<ConduitShape, [boolean, boolean, boolean, boolean]> = {
  // [N, E, S, W]
  straight: [false, true, false, true], // E-W at rot=0
  corner: [false, true, true, false],   // E-S at rot=0
  tee: [false, true, true, true],       // E-S-W at rot=0
};

export function getTilePorts(tile: CircuitTile): [boolean, boolean, boolean, boolean] {
  const base = BASE_PORTS[tile.shape];
  const r = ((tile.rot % 4) + 4) % 4;
  return [
    base[(0 - r + 4) % 4],
    base[(1 - r + 4) % 4],
    base[(2 - r + 4) % 4],
    base[(3 - r + 4) % 4],
  ];
}

export function createAstromechCircuitPuzzle(rng: () => number = Math.random): CircuitTile[][] {
  // Canonical solved layout routing W-in at (0,0) to E-out at (3,3) via both (1,2) & (2,2) boosters
  const template: Array<Array<{ shape: ConduitShape; rot: 0 | 1 | 2 | 3; booster?: boolean; locked?: boolean }>> = [
    [
      { shape: 'corner', rot: 0, locked: false }, // connects E-S (receives West via source adapter or straight -> wait let's put straight/corner!)
      { shape: 'straight', rot: 0 },
      { shape: 'corner', rot: 1 }, // S-W
      { shape: 'corner', rot: 2 },
    ],
    [
      { shape: 'straight', rot: 1 },
      { shape: 'corner', rot: 3 },
      { shape: 'tee', rot: 2, booster: true }, // N-S-W
      { shape: 'corner', rot: 1 },
    ],
    [
      { shape: 'corner', rot: 3 },
      { shape: 'tee', rot: 0 },
      { shape: 'corner', rot: 3, booster: true }, // N-E
      { shape: 'corner', rot: 1 }, // S-W
    ],
    [
      { shape: 'straight', rot: 0 },
      { shape: 'corner', rot: 0 },
      { shape: 'corner', rot: 3 },
      { shape: 'corner', rot: 3 }, // receives N or W -> wait let's verify clean path!
    ],
  ];

  // Clean guaranteed connected path:
  // (0,0) W->E: straight(0) -> (0,1) W->S: corner(1) -> (1,1) N->E: corner(3) -> (1,2) W->S tee(2)-> (2,2) N->E corner(3) -> (2,3) W->S corner(1) -> (3,3) N->E corner(3)
  template[0][0] = { shape: 'straight', rot: 0 }; // W & E
  template[0][1] = { shape: 'corner', rot: 1 };   // S & W
  template[0][2] = { shape: 'tee', rot: 1 };
  template[0][3] = { shape: 'corner', rot: 2 };
  template[1][0] = { shape: 'corner', rot: 0 };
  template[1][1] = { shape: 'corner', rot: 3 };   // N & E
  template[1][2] = { shape: 'tee', rot: 0, booster: true }; // E & S & W
  template[1][3] = { shape: 'straight', rot: 1 };
  template[2][0] = { shape: 'straight', rot: 1 };
  template[2][1] = { shape: 'corner', rot: 1 };
  template[2][2] = { shape: 'corner', rot: 3, booster: true }; // N & E
  template[2][3] = { shape: 'corner', rot: 1 };   // S & W
  template[3][0] = { shape: 'corner', rot: 3 };
  template[3][1] = { shape: 'straight', rot: 0 };
  template[3][2] = { shape: 'tee', rot: 0 };
  template[3][3] = { shape: 'corner', rot: 3 };   // N & E (wait rot=3 has [N,E] -> base [E,S] rotated 3 clockwise shifts right by 3: index0=base[(0-3+4)%4]=base[1]=E(true), index1=base[(1-3+4)%4]=base[2]=S(true)! So rot=3 is N & E!)

  // Scramble non-trivial rotations deterministically so user actually solves it
  return template.map((row, r) =>
    row.map((cell, c) => {
      const shift = (((r === 0 && c === 0) || (r === 3 && c === 3))
        ? 1
        : 1 + (Math.floor(rng() * 3) % 3)) as 0 | 1 | 2 | 3;
      return {
        ...cell,
        rot: (((cell.rot + shift) % 4) as 0 | 1 | 2 | 3),
      };
    })
  );
}

export function rotateCircuitTile(grid: CircuitTile[][], r: number, c: number): CircuitTile[][] {
  return grid.map((row, ri) =>
    row.map((tile, ci) => {
      if (ri !== r || ci !== c || tile.locked) return tile;
      return { ...tile, rot: (((tile.rot + 1) % 4) as 0 | 1 | 2 | 3) };
    })
  );
}

export function evaluateCircuitPower(grid: CircuitTile[][]): {
  connectedKeys: string[];
  poweredOutput: boolean;
  boostersPowered: number;
} {
  const rows = grid.length;
  const cols = grid[0]?.length ?? 0;
  const visited = new Set<string>();
  const queue: Array<[number, number]> = [];

  // Entry port at (0,0) must expose West (index 3)
  if (rows > 0 && cols > 0 && getTilePorts(grid[0][0])[3]) {
    visited.add('0,0');
    queue.push([0, 0]);
  }

  const dirs: Array<{ dr: number; dc: number; outIdx: number; inIdx: number }> = [
    { dr: -1, dc: 0, outIdx: 0, inIdx: 2 },
    { dr: 0, dc: 1, outIdx: 1, inIdx: 3 },
    { dr: 1, dc: 0, outIdx: 2, inIdx: 0 },
    { dr: 0, dc: -1, outIdx: 3, inIdx: 1 },
  ];

  while (queue.length > 0) {
    const [r, c] = queue.shift()!;
    const ports = getTilePorts(grid[r][c]);
    for (const d of dirs) {
      if (!ports[d.outIdx]) continue;
      const nr = r + d.dr;
      const nc = c + d.dc;
      if (nr < 0 || nr >= rows || nc < 0 || nc >= cols) continue;
      const key = `${nr},${nc}`;
      if (visited.has(key)) continue;
      const neighborPorts = getTilePorts(grid[nr][nc]);
      if (neighborPorts[d.inIdx]) {
        visited.add(key);
        queue.push([nr, nc]);
      }
    }
  }

  const outConnected =
    visited.has(`${rows - 1},${cols - 1}`) && getTilePorts(grid[rows - 1][cols - 1])[1];
  let boostersPowered = 0;
  for (const key of visited) {
    const [rr, cc] = key.split(',').map(Number);
    if (grid[rr]?.[cc]?.booster) boostersPowered += 1;
  }

  return {
    connectedKeys: Array.from(visited),
    poweredOutput: outConnected,
    boostersPowered,
  };
}

export function scoreAstromechCircuit(moves: number, boostersPowered: number, won: boolean): number {
  if (!won) return 32;
  const par = 14;
  const moveBonus = Math.max(0, (par - moves) * 2);
  return Math.max(72, Math.min(100, Math.round(78 + boostersPowered * 8 + moveBonus)));
}

// ============================================================================
// 3. HOLO-TRACKER BOUNTY TRIANGULATION (5x5 Probe Triangulation + Intercept)
// ============================================================================
export interface BountyScanReading {
  x: number;
  y: number;
  distance: number;
  bearingHint: string;
  signalLabel: 'LOCKED' | 'HOT' | 'WARM' | 'COLD';
}

export interface BountyTrackingState {
  gridWidth: number;
  gridHeight: number;
  targetX: number;
  targetY: number;
  probesRemaining: number;
  attemptsRemaining: number;
  scans: BountyScanReading[];
  lastNote: string;
  finished: boolean;
  won: boolean;
}

export function createBountyTrackingState(rng: () => number = Math.random): BountyTrackingState {
  const gridWidth = 5;
  const gridHeight = 5;
  return {
    gridWidth,
    gridHeight,
    targetX: Math.floor(rng() * gridWidth) % gridWidth,
    targetY: Math.floor(rng() * gridHeight) % gridHeight,
    probesRemaining: 5,
    attemptsRemaining: 2,
    scans: [],
    lastNote: 'Deploy sensor probes to triangulate the fugitive transponder, then switch to Capture Mode!',
    finished: false,
    won: false,
  };
}

function getBearingLabel(fromX: number, fromY: number, toX: number, toY: number): string {
  if (fromX === toX && fromY === toY) return 'EXACT ORIGIN';
  const ns = toY < fromY ? 'N' : toY > fromY ? 'S' : '';
  const ew = toX < fromX ? 'W' : toX > fromX ? 'E' : '';
  return `${ns}${ew}`;
}

export function scanBountySectorCell(
  state: BountyTrackingState,
  x: number,
  y: number
): BountyTrackingState {
  if (state.finished || state.probesRemaining <= 0) return state;
  if (state.scans.some((s) => s.x === x && s.y === y)) return state;

  const dist = Math.round(Math.hypot(state.targetX - x, state.targetY - y) * 10) / 10;
  const signalLabel: BountyScanReading['signalLabel'] =
    dist === 0 ? 'LOCKED' : dist <= 1.5 ? 'HOT' : dist <= 2.6 ? 'WARM' : 'COLD';
  const bearingHint = getBearingLabel(x, y, state.targetX, state.targetY);

  return {
    ...state,
    probesRemaining: state.probesRemaining - 1,
    scans: [...state.scans, { x, y, distance: dist, bearingHint, signalLabel }],
    lastNote:
      dist === 0
        ? `Probe (${x + 1},${y + 1}) struck direct beacon! Switch to Capture Mode and intercept now!`
        : `Probe (${x + 1},${y + 1}): ${signalLabel} (${dist} pc) · Bearing ${bearingHint}`,
  };
}

export function executeBountyCapture(
  state: BountyTrackingState,
  x: number,
  y: number
): BountyTrackingState {
  if (state.finished) return state;
  const hit = x === state.targetX && y === state.targetY;
  if (hit) {
    return {
      ...state,
      finished: true,
      won: true,
      lastNote: `Target apprehended at Sector (${x + 1},${y + 1})!`,
    };
  }
  const nextAttempts = state.attemptsRemaining - 1;
  if (nextAttempts <= 0) {
    return {
      ...state,
      attemptsRemaining: 0,
      finished: true,
      won: false,
      lastNote: `Target slipped hyperlane cordon! True hideout was (${state.targetX + 1},${state.targetY + 1}).`,
    };
  }
  return {
    ...state,
    attemptsRemaining: nextAttempts,
    lastNote: `Intercept at (${x + 1},${y + 1}) missed — bearing ${getBearingLabel(x, y, state.targetX, state.targetY)}. 1 final breach left!`,
  };
}

export function scoreBountyTracking(probesRemaining: number, attemptsRemaining: number, won: boolean): number {
  if (!won) return 30;
  return Math.min(100, 72 + probesRemaining * 5 + attemptsRemaining * 5);
}

// ============================================================================
// 4. DEFLECTOR SHIELD FREQUENCY DEFENSE (4-Sector Harmonics)
// ============================================================================
export type ShieldQuadrant = 'FORE' | 'PORT' | 'STARBOARD' | 'AFT';
export type ShieldHarmonic = 'ALPHA' | 'BETA' | 'GAMMA';

export interface ShieldWaveAttack {
  quadrant: ShieldQuadrant;
  harmonic: ShieldHarmonic;
  damage: number;
  ordnanceName: string;
}

export interface ShieldDefenseState {
  wave: number;
  maxWaves: number;
  hull: number;
  capacitors: number; // 0..3 surge charges
  activeQuadrant: ShieldQuadrant;
  activeHarmonic: ShieldHarmonic;
  blockedCount: number;
  incoming: ShieldWaveAttack;
  lastOutcome: string;
  finished: boolean;
  won: boolean;
}

const QUADRANTS: readonly ShieldQuadrant[] = ['FORE', 'PORT', 'STARBOARD', 'AFT'];
const HARMONICS: readonly ShieldHarmonic[] = ['ALPHA', 'BETA', 'GAMMA'];
const ORDNANCE_NAMES = [
  'Turbolaser Salvo',
  'Heavy Ion Torpedo',
  'TIE Bomber Run',
  'Concussion Barrage',
] as const;

function rollIncomingWave(wave: number, rng: () => number): ShieldWaveAttack {
  return {
    quadrant: QUADRANTS[Math.floor(rng() * QUADRANTS.length) % QUADRANTS.length],
    harmonic: HARMONICS[Math.floor(rng() * HARMONICS.length) % HARMONICS.length],
    damage: 18 + Math.min(14, wave * 2),
    ordnanceName: ORDNANCE_NAMES[Math.floor(rng() * ORDNANCE_NAMES.length) % ORDNANCE_NAMES.length],
  };
}

export function createShieldDefenseState(rng: () => number = Math.random): ShieldDefenseState {
  return {
    wave: 1,
    maxWaves: 7,
    hull: 100,
    capacitors: 2,
    activeQuadrant: 'FORE',
    activeHarmonic: 'ALPHA',
    blockedCount: 0,
    incoming: rollIncomingWave(1, rng),
    lastOutcome: 'Match both Shield Quadrant and Harmonic Frequency before the salvo strikes!',
    finished: false,
    won: false,
  };
}

export function resolveShieldWave(
  state: ShieldDefenseState,
  useSurge: boolean,
  rng: () => number = Math.random
): ShieldDefenseState {
  if (state.finished) return state;

  const surgeActive = useSurge && state.capacitors > 0;
  const quadMatch = state.activeQuadrant === state.incoming.quadrant;
  const harmMatch = state.activeHarmonic === state.incoming.harmonic;

  let hullDamage = 0;
  let blockedDelta = 0;
  let note = '';

  if (surgeActive) {
    hullDamage = 0;
    blockedDelta = 1;
    note = `Overcharge Surge neutralized ${state.incoming.ordnanceName} across all arcs!`;
  } else if (quadMatch && harmMatch) {
    hullDamage = 0;
    blockedDelta = 1;
    note = `FULL DEFLECTION (${state.incoming.quadrant} · ${state.incoming.harmonic}) — zero hull trauma!`;
  } else if (quadMatch || harmMatch) {
    hullDamage = Math.round(state.incoming.damage * 0.45);
    note = `Partial screen on ${state.incoming.quadrant} (${state.incoming.harmonic}) — took ${hullDamage} hull damage.`;
  } else {
    hullDamage = state.incoming.damage;
    note = `DIRECT HIT on ${state.incoming.quadrant} (${state.incoming.harmonic}) — -${hullDamage} hull!`;
  }

  const nextHull = Math.max(0, state.hull - hullDamage);
  const nextCaps = surgeActive ? state.capacitors - 1 : state.capacitors;
  const nextBlocked = state.blockedCount + blockedDelta;

  if (nextHull <= 0) {
    return {
      ...state,
      hull: 0,
      capacitors: nextCaps,
      blockedCount: nextBlocked,
      lastOutcome: 'Main deflector array collapsed — hull breach!',
      finished: true,
      won: false,
    };
  }

  if (state.wave >= state.maxWaves) {
    return {
      ...state,
      hull: nextHull,
      capacitors: nextCaps,
      blockedCount: nextBlocked,
      lastOutcome: `Survived all ${state.maxWaves} enemy barrages with ${nextHull}% hull!`,
      finished: true,
      won: true,
    };
  }

  const nextWave = state.wave + 1;
  return {
    ...state,
    wave: nextWave,
    hull: nextHull,
    capacitors: nextCaps,
    blockedCount: nextBlocked,
    incoming: rollIncomingWave(nextWave, rng),
    lastOutcome: note,
  };
}

export function scoreShieldDefense(state: ShieldDefenseState): number {
  if (!state.won) return Math.max(20, Math.round(state.wave * 7));
  return Math.min(100, Math.round(64 + state.blockedCount * 4 + state.hull * 0.14));
}

// ============================================================================
// 5. HOLOCRON KYBER LATTICE ALCHEMY (3x3 Force Equilibrium Puzzle)
// ============================================================================
export interface HolocronAlchemyState {
  grid: boolean[][]; // true = harmonic cyan, false = shadow dormant
  moves: number;
  stability: number;
  lastNote: string;
  finished: boolean;
  won: boolean;
}

function toggleCell(grid: boolean[][], r: number, c: number) {
  if (r >= 0 && r < 3 && c >= 0 && c < 3) {
    grid[r][c] = !grid[r][c];
  }
}

export function applyAlchemyGridPulse(
  grid: boolean[][],
  r: number,
  c: number,
  mode: 'cross' | 'single'
): boolean[][] {
  const next = grid.map((row) => [...row]);
  toggleCell(next, r, c);
  if (mode === 'cross') {
    toggleCell(next, r - 1, c);
    toggleCell(next, r + 1, c);
    toggleCell(next, r, c - 1);
    toggleCell(next, r, c + 1);
  }
  return next;
}

export function isAlchemySolved(grid: boolean[][]): boolean {
  return grid.every((row) => row.every(Boolean));
}

export function createHolocronAlchemyState(rng: () => number = Math.random): HolocronAlchemyState {
  // Start from solved lattice and apply 3-4 reverse cross pulses so puzzle is always solvable
  let grid: boolean[][] = [
    [true, true, true],
    [true, true, true],
    [true, true, true],
  ];
  const picks: Array<[number, number]> = [
    [0, 0],
    [1, 1],
    [2, 2],
    [0, 2],
    [2, 0],
    [1, 0],
  ];
  const steps = 3 + (Math.floor(rng() * 2) % 2);
  for (let i = 0; i < steps; i++) {
    const [pr, pc] = picks[Math.floor(rng() * picks.length) % picks.length];
    grid = applyAlchemyGridPulse(grid, pr, pc, 'cross');
  }
  if (isAlchemySolved(grid)) {
    grid = applyAlchemyGridPulse(grid, 1, 1, 'cross');
  }
  return {
    grid,
    moves: 0,
    stability: 100,
    lastNote: 'Bring all 9 Kyber Lattice nodes to Luminous Cyan using Cross Pulses or Focus Taps.',
    finished: false,
    won: false,
  };
}

export function stepHolocronAlchemy(
  state: HolocronAlchemyState,
  r: number,
  c: number,
  mode: 'cross' | 'single'
): HolocronAlchemyState {
  if (state.finished) return state;
  const nextGrid = applyAlchemyGridPulse(state.grid, r, c, mode);
  const nextMoves = state.moves + 1;
  const stabilityCost = mode === 'single' ? 14 : 5;
  const nextStability = Math.max(0, state.stability - stabilityCost);
  const solved = isAlchemySolved(nextGrid);
  const collapsed = !solved && nextStability <= 0;

  return {
    grid: nextGrid,
    moves: nextMoves,
    stability: nextStability,
    lastNote: solved
      ? `Lattice unified into Living Kyber Resonance in ${nextMoves} pulses!`
      : collapsed
        ? 'Holocron crystal cracked under unstable channeling!'
        : `${mode === 'single' ? 'Precision Focus' : 'Cross Harmonic'} pulse applied at (${r + 1},${c + 1}).`,
    finished: solved || collapsed,
    won: solved,
  };
}

export function scoreHolocronAlchemy(state: HolocronAlchemyState): number {
  if (!state.won) return 28;
  return Math.max(72, Math.min(100, Math.round(70 + state.stability * 0.28 + Math.max(0, 8 - state.moves) * 2)));
}

// ============================================================================
// 6. PROTON TORPEDO TRENCH RUN (3-Lane Exhaust Port Lock)
// ============================================================================
export interface TrenchTorpedoState {
  lane: 0 | 1 | 2;
  targetLane: 0 | 1 | 2;
  turretLane: 0 | 1 | 2;
  progress: number; // 0..100 toward exhaust port
  shields: number; // 0..100
  torpedoes: number;
  lockCharge: number; // 0..100
  shotsDodged: number;
  lastNote: string;
  finished: boolean;
  won: boolean;
}

export function createTrenchTorpedoState(rng: () => number = Math.random): TrenchTorpedoState {
  const targetLane = (Math.floor(rng() * 3) % 3) as 0 | 1 | 2;
  const turretLane = ((targetLane + 1) % 3) as 0 | 1 | 2;
  return {
    lane: 1,
    targetLane,
    turretLane,
    progress: 0,
    shields: 100,
    torpedoes: 2,
    lockCharge: 0,
    shotsDodged: 0,
    lastNote: 'Stay in the thermal exhaust trench, evade red turbolaser sweeps, and fire Proton Torpedoes at 100% Lock!',
    finished: false,
    won: false,
  };
}

export function stepTrenchTorpedoState(
  state: TrenchTorpedoState,
  action: 'left' | 'right' | 'advance' | 'fire_torpedo',
  rng: () => number = Math.random
): TrenchTorpedoState {
  if (state.finished) return state;

  let lane = state.lane;
  if (action === 'left') lane = Math.max(0, lane - 1) as 0 | 1 | 2;
  if (action === 'right') lane = Math.min(2, lane + 1) as 0 | 1 | 2;

  let progress = Math.min(100, state.progress + (action === 'advance' ? 14 : 9));
  let shields = state.shields;
  let torpedoes = state.torpedoes;
  let lockCharge = state.lockCharge;
  let shotsDodged = state.shotsDodged;
  let note = '';

  // Check torpedo launch attempt
  if (action === 'fire_torpedo') {
    if (torpedoes <= 0) {
      note = 'Torpedo bays empty!';
    } else {
      torpedoes -= 1;
      const inLockWindow = progress >= 75 && lane === state.targetLane && lockCharge >= 60;
      if (inLockWindow) {
        return {
          ...state,
          lane,
          progress: 100,
          torpedoes,
          lockCharge: 100,
          lastNote: 'Direct impact! Proton torpedoes banked into the thermal exhaust port!',
          finished: true,
          won: true,
        };
      }
      note =
        progress < 75
          ? 'Fired too early — exhaust port out of range! Wait until 75%+ distance.'
          : lane !== state.targetLane
            ? `Torpedo skimmed trench armor! Align to Lane ${state.targetLane + 1} before firing!`
            : 'Targeting computer not locked yet (need 60%+ lock charge)!';
      if (torpedoes <= 0) {
        return {
          ...state,
          lane,
          progress,
          torpedoes: 0,
          lockCharge,
          lastNote: `${note} Out of proton torpedoes — aborting trench run!`,
          finished: true,
          won: false,
        };
      }
    }
  }

  // Incoming turret fire check
  if (lane === state.turretLane) {
    const dmg = 22;
    shields = Math.max(0, shields - dmg);
    note = note || `Turbolaser sweep clipped deflector shields (-${dmg}% shields)!`;
  } else {
    shotsDodged += 1;
    if (!note) note = `Evaded turret battery in Lane ${state.turretLane + 1}.`;
  }

  if (shields <= 0) {
    return {
      ...state,
      lane,
      progress,
      shields: 0,
      torpedoes,
      lockCharge,
      shotsDodged,
      lastNote: 'Deflector shields collapsed inside the trench!',
      finished: true,
      won: false,
    };
  }

  // Target lock builds faster when aligned with targetLane
  if (lane === state.targetLane) {
    lockCharge = Math.min(100, lockCharge + 28);
    if (progress >= 75 && lockCharge >= 60 && action !== 'fire_torpedo') {
      note = `TARGET LOCK READY (${lockCharge}%) — FIRE PROTON TORPEDOES NOW!`;
    }
  } else {
    lockCharge = Math.max(0, lockCharge - 10);
  }

  // Overshot exhaust shaft without firing
  if (progress >= 100 && action !== 'fire_torpedo') {
    if (lane === state.targetLane && lockCharge >= 60 && torpedoes > 0) {
      note = 'Final moment at the exhaust shaft — FIRE NOW!';
      progress = 98;
    } else {
      return {
        ...state,
        lane,
        progress: 100,
        shields,
        torpedoes,
        lockCharge,
        shotsDodged,
        lastNote: 'Overshot the thermal exhaust port without a clean torpedo lock!',
        finished: true,
        won: false,
      };
    }
  }

  const nextTurret = (Math.floor(rng() * 3) % 3) as 0 | 1 | 2;
  const shiftTarget = progress >= 45 && progress < 72 && rng() < 0.25 ? ((state.targetLane + 1) % 3) as 0 | 1 | 2 : state.targetLane;

  return {
    ...state,
    lane,
    targetLane: shiftTarget,
    turretLane: nextTurret,
    progress,
    shields,
    torpedoes,
    lockCharge,
    shotsDodged,
    lastNote: note,
  };
}

export function scoreTrenchTorpedo(state: TrenchTorpedoState): number {
  if (!state.won) return Math.max(22, Math.round(state.progress * 0.45 + state.shotsDodged * 3));
  return Math.min(100, Math.round(74 + state.shields * 0.16 + state.torpedoes * 6 + Math.min(8, state.shotsDodged)));
}

// ============================================================================
// 7. HYPERWAVE SIGNAL INTERCEPT (3-Band Frequency Capture & Trace Jam)
// ============================================================================
export type SignalBand = 0 | 1 | 2;
export type SignalPacketKind = 'allied_intel' | 'cipher_burst' | 'hunter_trace';

export interface HyperwaveInterceptState {
  tick: number;
  maxTicks: number;
  captured: number;
  targetCaptures: number;
  traceRisk: number; // 0..100
  bandPackets: [SignalPacketKind | null, SignalPacketKind | null, SignalPacketKind | null];
  jamCooldown: number;
  lastNote: string;
  finished: boolean;
  won: boolean;
}

function rollBandPackets(rng: () => number): [SignalPacketKind | null, SignalPacketKind | null, SignalPacketKind | null] {
  const bands: [SignalPacketKind | null, SignalPacketKind | null, SignalPacketKind | null] = [null, null, null];
  const primaryBand = Math.floor(rng() * 3) % 3;
  bands[primaryBand] = rng() < 0.35 ? 'cipher_burst' : 'allied_intel';
  const secondBand = (primaryBand + 1 + (Math.floor(rng() * 2) % 2)) % 3;
  if (rng() < 0.72) {
    bands[secondBand] = 'hunter_trace';
  }
  return bands;
}

export function createHyperwaveInterceptState(rng: () => number = Math.random): HyperwaveInterceptState {
  return {
    tick: 1,
    maxTicks: 12,
    captured: 0,
    targetCaptures: 6,
    traceRisk: 12,
    bandPackets: rollBandPackets(rng),
    jamCooldown: 0,
    lastNote: 'Intercept blue/gold transmissions across Bands 1–3 while jamming red Imperial trace spikes!',
    finished: false,
    won: false,
  };
}

export function stepHyperwaveInterceptState(
  state: HyperwaveInterceptState,
  action: { kind: 'intercept'; band: SignalBand } | { kind: 'jam' } | { kind: 'pass' },
  rng: () => number = Math.random
): HyperwaveInterceptState {
  if (state.finished) return state;

  let captured = state.captured;
  let traceRisk = state.traceRisk;
  let jamCooldown = Math.max(0, state.jamCooldown - 1);
  let note = '';

  if (action.kind === 'jam') {
    if (state.jamCooldown > 0) {
      traceRisk = Math.min(100, traceRisk + 12);
      note = 'Jammer capacitors recharging — trace crept upward!';
    } else {
      traceRisk = Math.max(0, traceRisk - 28);
      jamCooldown = 2;
      note = 'Broadcast chaff burst! Cleared -28% counter-trace risk.';
    }
  } else if (action.kind === 'intercept') {
    const packet = state.bandPackets[action.band];
    if (packet === 'cipher_burst') {
      captured += 2;
      traceRisk = Math.min(100, traceRisk + 10);
      note = `Decoded priority Gold Cipher Burst on Band ${action.band + 1} (+2 Intel)!`;
    } else if (packet === 'allied_intel') {
      captured += 1;
      traceRisk = Math.min(100, traceRisk + 7);
      note = `Captured clean subspace packet on Band ${action.band + 1} (+1 Intel).`;
    } else if (packet === 'hunter_trace') {
      traceRisk = Math.min(100, traceRisk + 28);
      note = `TRAP! Tapped a Hunter-Trace spike on Band ${action.band + 1} (+28% Trace)!`;
    } else {
      traceRisk = Math.min(100, traceRisk + 14);
      note = `Static hiss on empty Band ${action.band + 1} (+14% Trace).`;
    }
  } else {
    traceRisk = Math.max(0, traceRisk - 6);
    note = 'Went silent for one frequency cycle (-6% Trace).';
  }

  if (captured >= state.targetCaptures && traceRisk < 100) {
    return {
      ...state,
      captured,
      traceRisk,
      jamCooldown,
      lastNote: `Transmission scrubbed and archived (${captured} packets captured)!`,
      finished: true,
      won: true,
    };
  }

  const nextTick = state.tick + 1;
  if (traceRisk >= 100 || nextTick > state.maxTicks) {
    return {
      ...state,
      tick: Math.min(state.maxTicks, nextTick),
      captured,
      traceRisk: Math.min(100, traceRisk),
      jamCooldown,
      lastNote:
        traceRisk >= 100
          ? 'ISBlast counter-trace locked onto your transceiver!'
          : 'Subspace carrier window closed before full decryption!',
      finished: true,
      won: false,
    };
  }

  return {
    ...state,
    tick: nextTick,
    captured,
    traceRisk,
    jamCooldown,
    bandPackets: rollBandPackets(rng),
    lastNote: note,
  };
}

export function scoreHyperwaveIntercept(state: HyperwaveInterceptState): number {
  if (!state.won) return Math.max(20, Math.round(state.captured * 9));
  const speedBonus = Math.max(0, (state.maxTicks - state.tick) * 2.5);
  const stealthBonus = Math.max(0, Math.round((100 - state.traceRisk) * 0.18));
  return Math.min(100, Math.round(74 + speedBonus + stealthBonus));
}

// ============================================================================
// 8. IMPERIAL CHAIN-CODE CIPHER (4-Slot Aurebesh Mastermind)
// ============================================================================
export const AUREBESH_GLYPHS = ['Aurek', 'Besh', 'Cresh', 'Dorn', 'Esk', 'Forn'] as const;
export type AurebeshGlyph = (typeof AUREBESH_GLYPHS)[number];

export interface CodeCylinderAttempt {
  guess: [AurebeshGlyph, AurebeshGlyph, AurebeshGlyph, AurebeshGlyph];
  exact: number;
  misplaced: number;
}

export interface CodeCylinderState {
  secret: [AurebeshGlyph, AurebeshGlyph, AurebeshGlyph, AurebeshGlyph];
  attempts: CodeCylinderAttempt[];
  maxAttempts: number;
  lastNote: string;
  finished: boolean;
  won: boolean;
}

export function createCodeCylinderState(rng: () => number = Math.random): CodeCylinderState {
  const pool = [...AUREBESH_GLYPHS];
  const secret: AurebeshGlyph[] = [];
  for (let i = 0; i < 4; i++) {
    const idx = Math.floor(rng() * pool.length) % pool.length;
    secret.push(pool[idx]);
    pool.splice(idx, 1);
  }
  return {
    secret: secret as [AurebeshGlyph, AurebeshGlyph, AurebeshGlyph, AurebeshGlyph],
    attempts: [],
    maxAttempts: 6,
    lastNote: 'Deduce the 4-glyph Imperial Chain-Code sequence in 6 probes. Green = exact slot, Amber = wrong slot.',
    finished: false,
    won: false,
  };
}

export function evaluateCodeCylinderGuess(
  secret: readonly AurebeshGlyph[],
  guess: readonly AurebeshGlyph[]
): { exact: number; misplaced: number } {
  let exact = 0;
  const secretRest: AurebeshGlyph[] = [];
  const guessRest: AurebeshGlyph[] = [];
  for (let i = 0; i < 4; i++) {
    if (guess[i] === secret[i]) {
      exact += 1;
    } else {
      secretRest.push(secret[i]);
      guessRest.push(guess[i]);
    }
  }
  let misplaced = 0;
  for (const g of guessRest) {
    const foundIdx = secretRest.indexOf(g);
    if (foundIdx !== -1) {
      misplaced += 1;
      secretRest.splice(foundIdx, 1);
    }
  }
  return { exact, misplaced };
}

export function submitCodeCylinderGuess(
  state: CodeCylinderState,
  guess: [AurebeshGlyph, AurebeshGlyph, AurebeshGlyph, AurebeshGlyph]
): CodeCylinderState {
  if (state.finished) return state;
  const { exact, misplaced } = evaluateCodeCylinderGuess(state.secret, guess);
  const nextAttempts: CodeCylinderAttempt[] = [...state.attempts, { guess, exact, misplaced }];
  const won = exact === 4;
  const lost = !won && nextAttempts.length >= state.maxAttempts;

  return {
    ...state,
    attempts: nextAttempts,
    finished: won || lost,
    won,
    lastNote: won
      ? `Chain-code cylinder unlocked in ${nextAttempts.length} probe${nextAttempts.length === 1 ? '' : 's'}!`
      : lost
        ? `Cipher cylinder locked down! Secret was ${state.secret.join(' · ')}.`
        : `Probe #${nextAttempts.length}: ${exact} Exact · ${misplaced} Present elsewhere.`,
  };
}

export function scoreCodeCylinder(state: CodeCylinderState): number {
  if (!state.won) {
    const bestExact = state.attempts.reduce((max, a) => Math.max(max, a.exact), 0);
    return Math.max(22, 24 + bestExact * 9);
  }
  const attemptsUsed = state.attempts.length;
  return Math.max(75, Math.min(100, 104 - attemptsUsed * 5));
}

// ============================================================================
// 9. CARBONITE & CRYO-STASIS CALIBRATION (Dual-Valve Thermal/Pressure Lock)
// ============================================================================
export interface CarboniteCalibrationState {
  cycle: number;
  maxCycles: number;
  temperature: number; // target 38..62
  pressure: number; // target 38..62
  stableCycles: number;
  targetStableCycles: number;
  lastNote: string;
  finished: boolean;
  won: boolean;
}

export function createCarboniteCalibrationState(
  rng: () => number = Math.random
): CarboniteCalibrationState {
  return {
    cycle: 1,
    maxCycles: 10,
    temperature: 24 + Math.round(rng() * 14),
    pressure: 64 + Math.round(rng() * 14),
    stableCycles: 0,
    targetStableCycles: 4,
    lastNote: 'Keep BOTH Cryo Temp and Chamber Pressure inside 38–62% for 4 stabilization cycles!',
    finished: false,
    won: false,
  };
}

export function stepCarboniteCalibration(
  state: CarboniteCalibrationState,
  action: 'cool_pressurize' | 'heat_bleed' | 'cool_bleed' | 'heat_pressurize',
  rng: () => number = Math.random
): CarboniteCalibrationState {
  if (state.finished) return state;

  const driftTemp = Math.round((rng() - 0.5) * 8);
  const driftPress = Math.round((rng() - 0.5) * 8);

  let dT = 0;
  let dP = 0;
  if (action === 'cool_pressurize') {
    dT = -12;
    dP = 12;
  } else if (action === 'heat_bleed') {
    dT = 12;
    dP = -12;
  } else if (action === 'cool_bleed') {
    dT = -12;
    dP = -12;
  } else {
    dT = 12;
    dP = 12;
  }

  const nextTemp = Math.max(0, Math.min(100, state.temperature + dT + driftTemp));
  const nextPress = Math.max(0, Math.min(100, state.pressure + dP + driftPress));

  const inZone = nextTemp >= 38 && nextTemp <= 62 && nextPress >= 38 && nextPress <= 62;
  const nextStable = state.stableCycles + (inZone ? 1 : 0);
  const won = nextStable >= state.targetStableCycles;
  const lost = !won && (nextTemp <= 4 || nextTemp >= 96 || nextPress <= 4 || nextPress >= 96 || state.cycle >= state.maxCycles);

  return {
    ...state,
    cycle: won || lost ? state.cycle : state.cycle + 1,
    temperature: nextTemp,
    pressure: nextPress,
    stableCycles: nextStable,
    finished: won || lost,
    won,
    lastNote: won
      ? 'Perfect carbonite crystal seal achieved — specimen alive in stable hibernation!'
      : lost
        ? 'Cryo-chamber containment ruptured — hibernation failed!'
        : inZone
          ? `Stabilization lock held (${nextStable}/${state.targetStableCycles})! Keep gauges balanced.`
          : `Gauges shifted (Temp ${nextTemp}%, Press ${nextPress}%) — adjust valves toward 38–62%!`,
  };
}

export function scoreCarboniteCalibration(state: CarboniteCalibrationState): number {
  if (!state.won) return Math.max(22, Math.round(state.stableCycles * 13));
  const cycleBonus = Math.max(0, (state.maxCycles - state.cycle) * 4);
  return Math.min(100, 78 + cycleBonus);
}


