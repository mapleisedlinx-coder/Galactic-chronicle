import assert from 'node:assert/strict';
import test from 'node:test';
import {
  applyDealerPazaakTurn,
  computeWaveCoherence,
  createHoloDecryptRings,
  createPazaakMatch,
  createSkirmishWave,
  createTradeArbitrageState,
  drawSabaccCard,
  evaluateBeskarStrike,
  evaluateSabaccHand,
  executeTradeOrder,
  flipPazaakSideCard,
  getBeskarBandForFold,
  getTradeNetWorth,
  isHoloDecryptSolved,
  isPointInVisionCone,
  isPointNearSegment,
  pazaakEndTurnOrStand,
  playDealerSabaccHand,
  playPazaakSideCard,
  quenchBeskarHeat,
  resolveSkirmishShot,
  resolveThermalDetonator,
  rollSabaccShiftDice,
  rotateHoloDecryptRing,
  scoreHoloDecrypt,
  scoreTradeArbitrage,
  stepTradeMarket,
  sumCards,
  swapWorstSabaccCard,
} from './minigameLogic';

function seqRng(values: number[]): () => number {
  let i = 0;
  return () => {
    const val = values[i % values.length];
    i += 1;
    return val;
  };
}

test('Corellian Spike Sabacc: draw, swap worst card with Interference Field lock, shift dice, raised stakes, and Pure Sabacc scoring', () => {
  const card = drawSabaccCard(() => 0);
  assert.equal(card, -6);

  const swapped = swapWorstSabaccCard([1, -6, 2], () => 0.5);
  assert.equal(swapped.length, 3);
  assert.notEqual(swapped[1], -6);

  // Locking index 1 (-6) protects it and swaps index 2 (2) instead
  const lockedSwap = swapWorstSabaccCard([1, -6, 2], () => 0, 1);
  assert.equal(lockedSwap[1], -6);
  assert.equal(lockedSwap[2], -6);

  const shiftHit = rollSabaccShiftDice(seqRng([0.05, 0.05]));
  assert.equal(shiftHit.dieA, shiftHit.dieB);
  assert.equal(shiftHit.shifted, true);

  const shiftMiss = rollSabaccShiftDice(seqRng([0.05, 0.9]));
  assert.equal(shiftMiss.shifted, false);

  const dealerHand = playDealerSabaccHand([5, 4], () => 0.1);
  assert.equal(dealerHand.length, 3);

  const pureWin = evaluateSabaccHand([3, -3], [2, 2], true);
  assert.equal(pureWin.isPureSabacc, true);
  assert.equal(pureWin.won, true);
  assert.equal(pureWin.score, 100);

  const raisedWin = evaluateSabaccHand([1, 0], [3, 1], false, true);
  const normalWin = evaluateSabaccHand([1, 0], [3, 1], false, false);
  assert.ok(raisedWin.score > normalWin.score);

  const loss = evaluateSabaccHand([6, 4], [1, 0]);
  assert.equal(loss.won, false);
  assert.ok(loss.score < 68);
});

test('Cantina Pazaak: deals valid start state, supports flippable +/- side cards, 1-side-card-per-turn, and best-of-3 match resolution', () => {
  const match = createPazaakMatch(seqRng([0.4, 0.2, 0.1, 0.8, 0.3, 0.6]));
  assert.equal(match.playerTable.length, 1);
  assert.equal(match.dealerTable.length, 1);
  assert.equal(match.playerSideHand.length, 4);
  assert.equal(match.roundNumber, 1);

  // Flip first card (index 0 is flippable)
  const originalFirst = match.playerSideHand[0];
  const flipped = flipPazaakSideCard(match, 0);
  assert.equal(flipped.playerSideHand[0], -originalFirst);

  const sideCard = flipped.playerSideHand[0];
  const afterSide = playPazaakSideCard(flipped, 0);
  assert.equal(afterSide.playerSideHand.length, 3);
  assert.equal(afterSide.sidePlayedThisTurn, true);
  assert.equal(sumCards(afterSide.playerTable), sumCards(flipped.playerTable) + sideCard);

  // Playing a second side card in the same turn is ignored
  const secondTry = playPazaakSideCard(afterSide, 0);
  assert.equal(secondTry.playerSideHand.length, 3);

  // Force player total to 20 and dealer bust to verify set win & progression
  const rigged: typeof match = {
    ...match,
    playerTable: [10, 10],
    dealerTable: [10, 8],
    playerStood: false,
    dealerStood: false,
    sidePlayedThisTurn: false,
    playerSets: 1,
    dealerSets: 0,
  };
  const finalState = pazaakEndTurnOrStand(rigged, true, () => 0.9);
  assert.equal(finalState.matchFinished, true);
  assert.equal(finalState.matchWon, true);
  assert.equal(finalState.playerSets, 2);

  const dealerAdvance = applyDealerPazaakTurn({ ...match, dealerTable: [9] }, () => 0.5);
  assert.equal(dealerAdvance.dealerTable.length, 2);
});

test('Holo-Decrypt Rings: coupled inner ring shifts middle ring, solves back to [0,0,0], and scores cleanly', () => {
  const rings = createHoloDecryptRings(() => 0.2);
  assert.equal(rings.length, 3);
  assert.equal(isHoloDecryptSolved(rings), false);

  const start: [number, number, number] = [0, 315, 315];
  const solved = rotateHoloDecryptRing(start, 2, 1);
  assert.deepEqual(solved, [0, 0, 0]);
  assert.equal(isHoloDecryptSolved(solved), true);
  assert.ok(scoreHoloDecrypt(4, 15) >= 90);
});

test('Beskar Forging: evaluates 3 narrowing fold windows, oil quench cooling, and integrity deltas accurately', () => {
  const fold0 = getBeskarBandForFold(0);
  const fold2 = getBeskarBandForFold(2);
  assert.ok(fold2.max - fold2.min < fold0.max - fold0.min);

  const perfect = evaluateBeskarStrike(67);
  assert.equal(perfect.quality, 'perfect');
  assert.equal(perfect.progressGain, 34);
  assert.equal(perfect.integrityDelta, 0);

  const good = evaluateBeskarStrike(58);
  assert.equal(good.quality, 'good');

  const cold = evaluateBeskarStrike(30);
  assert.equal(cold.quality, 'cold');
  assert.ok(cold.integrityDelta < 0);

  const hot = evaluateBeskarStrike(90);
  assert.equal(hot.quality, 'overheated');
  assert.equal(hot.integrityDelta, -26);

  assert.equal(quenchBeskarHeat(88), 60);
});

test('Tactical Skirmish: wave generation, lane shot resolution, and thermal detonator AoE', () => {
  const wave1 = createSkirmishWave(1);
  assert.equal(wave1.length, 3);

  const shot1 = resolveSkirmishShot(wave1, 0, 1);
  assert.equal(shot1.hit, true);
  assert.equal(shot1.killed, false);

  const shot2 = resolveSkirmishShot(shot1.nextTargets, 0, 1);
  assert.equal(shot2.hit, true);
  assert.equal(shot2.killed, true);
  assert.equal(shot2.nextTargets.length, 2);

  const det = resolveThermalDetonator(wave1);
  assert.equal(det.kills, 2);
  assert.equal(det.nextTargets.length, 1);
  assert.equal(det.nextTargets[0].hp, 1);
});

test('Laser Vault Heist: security camera vision cone and laser segment proximity math', () => {
  assert.equal(isPointInVisionCone(150, 100, 100, 100, 0, 0.5, 80), true);
  assert.equal(isPointInVisionCone(50, 100, 100, 100, 0, 0.5, 80), false);
  assert.equal(isPointInVisionCone(250, 100, 100, 100, 0, 0.5, 80), false);

  assert.equal(isPointNearSegment(104, 60, 100, 20, 100, 120, 8), true);
  assert.equal(isPointNearSegment(130, 60, 100, 20, 100, 120, 8), false);
});

test('Galactic Exchange Trade Arbitrage: buy/sell execution, market ticks, and closing liquidation', () => {
  let state = createTradeArbitrageState(() => 0);
  assert.equal(state.credits, 2000);
  assert.equal(getTradeNetWorth(state), 2000);

  state = executeTradeOrder(state, 'coaxium', 'buy', 4);
  assert.equal(state.coaxiumQty, 4);
  assert.equal(state.credits, 2000 - 4 * 220);

  const afterTick = stepTradeMarket(state, () => 0.7);
  assert.equal(afterTick.tick, 2);
  assert.ok(afterTick.coaxiumPrice > state.coaxiumPrice);

  const afterSell = executeTradeOrder(afterTick, 'coaxium', 'sell', 4);
  assert.equal(afterSell.coaxiumQty, 0);
  assert.ok(afterSell.credits > 2000);
  assert.ok(scoreTradeArbitrage(3400, 3100) >= 82);
});

test('Kyber Harmonic Resonance: wave coherence calculation rewards matched frequency and amplitude', () => {
  assert.equal(computeWaveCoherence(4, 30, 4, 30), 100);
  assert.ok(computeWaveCoherence(4, 30, 4.5, 32) >= 85);
  assert.ok(computeWaveCoherence(4, 30, 1, 54) < 30);
});
