import assert from 'node:assert/strict';
import test from 'node:test';
import {
  applyDealerPazaakTurn,
  createHoloDecryptRings,
  createPazaakMatch,
  drawSabaccCard,
  evaluateBeskarStrike,
  evaluateSabaccHand,
  isHoloDecryptSolved,
  pazaakEndTurnOrStand,
  playDealerSabaccHand,
  playPazaakSideCard,
  rollSabaccShiftDice,
  rotateHoloDecryptRing,
  scoreHoloDecrypt,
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

test('Corellian Spike Sabacc: draw, swap worst card, shift dice, dealer AI, and Pure Sabacc scoring', () => {
  const card = drawSabaccCard(() => 0);
  assert.equal(card, -6);

  const swapped = swapWorstSabaccCard([1, -6, 2], () => 0.5);
  assert.equal(swapped.length, 3);
  assert.notEqual(swapped[1], -6);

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

  const loss = evaluateSabaccHand([6, 4], [1, 0]);
  assert.equal(loss.won, false);
  assert.ok(loss.score < 68);
});

test('Cantina Pazaak: deals valid start state, supports 1-side-card-per-turn, bust detection, and best-of-3 match resolution', () => {
  const match = createPazaakMatch(seqRng([0.4, 0.2, 0.1, 0.8, 0.3, 0.6]));
  assert.equal(match.playerTable.length, 1);
  assert.equal(match.dealerTable.length, 1);
  assert.equal(match.playerSideHand.length, 4);
  assert.equal(match.roundNumber, 1);

  const sideCard = match.playerSideHand[0];
  const afterSide = playPazaakSideCard(match, 0);
  assert.equal(afterSide.playerSideHand.length, 3);
  assert.equal(afterSide.sidePlayedThisTurn, true);
  assert.equal(sumCards(afterSide.playerTable), sumCards(match.playerTable) + sideCard);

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
  const finalState = pazaakEndTurnOrStand(rigged, true, () => 0.9); // dealer draws 10 -> 28 bust -> player wins 2nd set
  assert.equal(finalState.matchFinished, true);
  assert.equal(finalState.matchWon, true);
  assert.equal(finalState.playerSets, 2);

  // Verify dealer side card rescue logic runs cleanly when dealer is standing below 17
  const dealerAdvance = applyDealerPazaakTurn({ ...match, dealerTable: [9] }, () => 0.5);
  assert.equal(dealerAdvance.dealerTable.length, 2);
});

test('Holo-Decrypt Rings: coupled inner ring shifts middle ring, solves back to [0,0,0], and scores cleanly', () => {
  const rings = createHoloDecryptRings(() => 0.2);
  assert.equal(rings.length, 3);
  assert.equal(isHoloDecryptSolved(rings), false);

  const start: [number, number, number] = [0, 315, 315];
  // Rotating inner ring (index 2) by +1 (+45) rotates both ring 2 and ring 1 to 0!
  const solved = rotateHoloDecryptRing(start, 2, 1);
  assert.deepEqual(solved, [0, 0, 0]);
  assert.equal(isHoloDecryptSolved(solved), true);
  assert.ok(scoreHoloDecrypt(4, 15) >= 90);
});

test('Beskar Forging: evaluates perfect, good, cold, and overheated thermal strikes accurately', () => {
  const perfect = evaluateBeskarStrike(67);
  assert.equal(perfect.quality, 'perfect');
  assert.equal(perfect.progressGain, 34);

  const good = evaluateBeskarStrike(58);
  assert.equal(good.quality, 'good');

  const cold = evaluateBeskarStrike(30);
  assert.equal(cold.quality, 'cold');

  const hot = evaluateBeskarStrike(90);
  assert.equal(hot.quality, 'overheated');
});
