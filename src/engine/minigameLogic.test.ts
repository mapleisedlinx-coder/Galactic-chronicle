import assert from 'node:assert/strict';
import test from 'node:test';
import {
  applyDealerPazaakTurn,
  computeWaveCoherence,
  createAstromechCircuitPuzzle,
  createBountyTrackingState,
  createHolocronAlchemyState,
  createHoloDecryptRings,
  createPazaakMatch,
  createShieldDefenseState,
  createSkirmishWave,
  createTractorEscapeState,
  createTradeArbitrageState,
  drawSabaccCard,
  evaluateBeskarStrike,
  evaluateCircuitPower,
  evaluateSabaccHand,
  executeBountyCapture,
  executeTradeOrder,
  flipPazaakSideCard,
  getBeskarBandForFold,
  getTradeNetWorth,
  isAlchemySolved,
  isHoloDecryptSolved,
  isPointInVisionCone,
  isPointNearSegment,
  pazaakEndTurnOrStand,
  playDealerSabaccHand,
  playPazaakSideCard,
  quenchBeskarHeat,
  resolveShieldWave,
  resolveSkirmishShot,
  resolveThermalDetonator,
  rollSabaccShiftDice,
  rotateCircuitTile,
  rotateHoloDecryptRing,
  scanBountySectorCell,
  scoreAstromechCircuit,
  scoreBountyTracking,
  scoreHoloDecrypt,
  scoreHolocronAlchemy,
  scoreShieldDefense,
  scoreTractorEscape,
  scoreTradeArbitrage,
  stepHolocronAlchemy,
  stepTractorEscapeState,
  stepTradeMarket,
  sumCards,
  createCarboniteCalibrationState,
  createCodeCylinderState,
  createHyperwaveInterceptState,
  createTrenchTorpedoState,
  scoreCarboniteCalibration,
  scoreCodeCylinder,
  scoreHyperwaveIntercept,
  scoreTrenchTorpedo,
  stepCarboniteCalibration,
  stepHyperwaveInterceptState,
  stepTrenchTorpedoState,
  submitCodeCylinderGuess,
  swapWorstSabaccCard,
  type CodeCylinderState,
  type HyperwaveInterceptState,
  type TrenchTorpedoState,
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

test('Tractor Beam Escape: boosting separates distance, vents cool heat, and emitter overload lowers pull drag', () => {
  let st = createTractorEscapeState();
  assert.equal(st.emittersRemaining, 3);
  st = stepTractorEscapeState(st, 'boost', () => 0.5);
  assert.ok(st.distance > 46);
  assert.ok(st.heat > 18);

  const preOverload = { ...st, overboostCharge: 60 };
  const afterOverload = stepTractorEscapeState(preOverload, 'overload_emitter', () => 0.5);
  assert.equal(afterOverload.emittersRemaining, 2);

  const wonState = stepTractorEscapeState(
    { ...afterOverload, distance: 95, heat: 20, emittersRemaining: 0 },
    'boost',
    () => 0.8
  );
  assert.equal(wonState.won, true);
  assert.ok(scoreTractorEscape(wonState) >= 80);
});

test('Astromech Conduit Circuit: puzzle starts scrambled, rotates tiles, and routes power cleanly when aligned', () => {
  const scrambled = createAstromechCircuitPuzzle(() => 0.5);
  assert.equal(evaluateCircuitPower(scrambled).poweredOutput, false);

  const solvedGrid = [
    [
      { shape: 'straight' as const, rot: 0 as const },
      { shape: 'corner' as const, rot: 1 as const },
      { shape: 'tee' as const, rot: 1 as const },
      { shape: 'corner' as const, rot: 2 as const },
    ],
    [
      { shape: 'corner' as const, rot: 0 as const },
      { shape: 'corner' as const, rot: 3 as const },
      { shape: 'tee' as const, rot: 0 as const, booster: true },
      { shape: 'straight' as const, rot: 1 as const },
    ],
    [
      { shape: 'straight' as const, rot: 1 as const },
      { shape: 'corner' as const, rot: 1 as const },
      { shape: 'corner' as const, rot: 3 as const, booster: true },
      { shape: 'corner' as const, rot: 1 as const },
    ],
    [
      { shape: 'corner' as const, rot: 3 as const },
      { shape: 'straight' as const, rot: 0 as const },
      { shape: 'tee' as const, rot: 0 as const },
      { shape: 'corner' as const, rot: 3 as const },
    ],
  ];
  const power = evaluateCircuitPower(solvedGrid);
  assert.equal(power.poweredOutput, true);
  assert.equal(power.boostersPowered, 2);
  assert.ok(scoreAstromechCircuit(10, 2, true) >= 94);

  const rotated = rotateCircuitTile(solvedGrid, 0, 0);
  assert.equal(rotated[0][0].rot, 1);
  assert.equal(evaluateCircuitPower(rotated).poweredOutput, false);
});

test('Bounty Tracking: sensor probes return distance & bearing hints, and capture resolves win/miss', () => {
  const bState = { ...createBountyTrackingState(() => 0.4), targetX: 3, targetY: 2 };
  const scanned = scanBountySectorCell(bState, 1, 2);
  assert.equal(scanned.probesRemaining, 4);
  assert.equal(scanned.scans[0].bearingHint, 'E');
  assert.equal(scanned.scans[0].signalLabel, 'WARM');

  const missed = executeBountyCapture(scanned, 0, 0);
  assert.equal(missed.finished, false);
  assert.equal(missed.attemptsRemaining, 1);

  const captured = executeBountyCapture(missed, 3, 2);
  assert.equal(captured.finished, true);
  assert.equal(captured.won, true);
  assert.ok(scoreBountyTracking(captured.probesRemaining, captured.attemptsRemaining, true) >= 90);
});

test('Shield Frequency Defense: matched quadrant and harmonic deflects salvos with zero hull trauma', () => {
  const st = {
    ...createShieldDefenseState(() => 0.1),
    incoming: { quadrant: 'PORT' as const, harmonic: 'BETA' as const, damage: 22, ordnanceName: 'Ion Salvo' },
    activeQuadrant: 'PORT' as const,
    activeHarmonic: 'BETA' as const,
  };
  const next = resolveShieldWave(st, false, () => 0.5);
  assert.equal(next.hull, 100);
  assert.equal(next.blockedCount, 1);
  assert.equal(next.wave, 2);

  const finalWon = resolveShieldWave(
    { ...next, wave: 7, activeQuadrant: next.incoming.quadrant, activeHarmonic: next.incoming.harmonic },
    false,
    () => 0.5
  );
  assert.equal(finalWon.finished, true);
  assert.equal(finalWon.won, true);
  assert.ok(scoreShieldDefense(finalWon) >= 82);
});

test('Holocron Kyber Alchemy: cross pulses invert 5 cells and solve scrambled lattice cleanly', () => {
  const init = createHolocronAlchemyState(() => 0.2);
  assert.equal(isAlchemySolved(init.grid), false);

  const oneAway = {
    grid: [
      [true, false, true],
      [false, false, false],
      [true, false, true],
    ],
    moves: 2,
    stability: 90,
    lastNote: '',
    finished: false,
    won: false,
  };
  const solved = stepHolocronAlchemy(oneAway, 1, 1, 'cross');
  assert.equal(solved.won, true);
  assert.equal(solved.finished, true);
  assert.ok(scoreHolocronAlchemy(solved) >= 90);
});

test('Proton Torpedo Trench Run: builds lock in target lane and wins on exhaust port impact', () => {
  let st: TrenchTorpedoState = {
    ...createTrenchTorpedoState(() => 0.1),
    targetLane: 1,
    turretLane: 0,
    progress: 72,
    lockCharge: 50,
  };
  st = stepTrenchTorpedoState(st, 'advance', () => 0.1);
  assert.ok(st.progress >= 75);
  assert.ok(st.lockCharge >= 60);

  const hit = stepTrenchTorpedoState(st, 'fire_torpedo', () => 0.1);
  assert.equal(hit.finished, true);
  assert.equal(hit.won, true);
  assert.ok(scoreTrenchTorpedo(hit) >= 90);
});

test('Hyperwave Signal Intercept: captures priority cipher packets and avoids trace lock', () => {
  let st: HyperwaveInterceptState = {
    ...createHyperwaveInterceptState(() => 0.2),
    captured: 4,
    bandPackets: ['cipher_burst', 'hunter_trace', null],
  };
  st = stepHyperwaveInterceptState(st, { kind: 'intercept', band: 0 }, () => 0.2);
  assert.equal(st.finished, true);
  assert.equal(st.won, true);
  assert.ok(scoreHyperwaveIntercept(st) >= 85);
});

test('Imperial Chain-Code Cipher: scores exact & misplaced glyphs and unlocks on match', () => {
  const base: CodeCylinderState = {
    ...createCodeCylinderState(() => 0.3),
    secret: ['Aurek', 'Besh', 'Cresh', 'Dorn'],
  };
  const partial = submitCodeCylinderGuess(base, ['Aurek', 'Cresh', 'Esk', 'Forn']);
  assert.equal(partial.finished, false);
  assert.equal(partial.attempts[0].exact, 1);
  assert.equal(partial.attempts[0].misplaced, 1);

  const cracked = submitCodeCylinderGuess(partial, ['Aurek', 'Besh', 'Cresh', 'Dorn']);
  assert.equal(cracked.finished, true);
  assert.equal(cracked.won, true);
  assert.ok(scoreCodeCylinder(cracked) >= 94);
});

test('Carbonite Calibration: stabilizes dual thermal/pressure gauges inside 38-62% band', () => {
  let st = {
    ...createCarboniteCalibrationState(() => 0.5),
    temperature: 58,
    pressure: 38,
    stableCycles: 3,
  };
  st = stepCarboniteCalibration(st, 'cool_pressurize', () => 0.5);
  assert.equal(st.finished, true);
  assert.equal(st.won, true);
  assert.ok(scoreCarboniteCalibration(st) >= 90);
});


