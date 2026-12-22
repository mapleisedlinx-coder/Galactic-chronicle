import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createRivalShowdownSession,
  evaluateStanceAdvantage,
  getCounterStance,
  mapForceDuelStanceToTriangle,
  mapMilitaryIntentToTriangle,
  offerRivalTruce,
  resolveRivalShowdownRound,
  unleashRivalOverdrive,
} from './tacticalStance';

test('Stance triangle enforces Press > Counter > Guard > Press and rewards counter picks with higher damage and momentum', () => {
  assert.equal(getCounterStance('press'), 'guard');
  assert.equal(getCounterStance('guard'), 'counter');
  assert.equal(getCounterStance('counter'), 'press');

  const win = evaluateStanceAdvantage('guard', 'press');
  const loss = evaluateStanceAdvantage('counter', 'press');
  const clash = evaluateStanceAdvantage('press', 'press');

  assert.equal(win.outcome, 'advantage');
  assert.equal(win.staggeredEnemy, true);
  assert.ok(win.damageMultiplier > clash.damageMultiplier);
  assert.ok(win.momentumGain > clash.momentumGain);
  assert.equal(loss.outcome, 'disadvantage');
  assert.ok(loss.incomingMultiplier > win.incomingMultiplier);
});

test('Force Duel stances and Military Battle intents map onto readable non-color enemy tells', () => {
  const wall = mapForceDuelStanceToTriangle('defensive_wall');
  assert.equal(wall.stance, 'guard');
  assert.equal(wall.counterStance, 'counter');
  assert.ok(wall.symbol.length > 0 && wall.counterHint.includes('Counter'));

  const surge = mapForceDuelStanceToTriangle('force_surge');
  assert.equal(surge.stance, 'counter');
  assert.equal(surge.counterStance, 'press');

  const milShield = mapMilitaryIntentToTriangle('shield_wall');
  assert.equal(milShield.stance, 'guard');
  const milAmbush = mapMilitaryIntentToTriangle('flank_ambush');
  assert.equal(milAmbush.stance, 'counter');
});

test('Rival Showdown session tracks telegraphed counters, fills Momentum to 100, and unleashes Overdrive Finisher', () => {
  let session = createRivalShowdownSession({
    dispatchId: 'rival_1',
    rivalId: 'vex_ordo',
    rivalName: 'Vex Ordo',
    rivalTitle: 'Guild Tracker',
    location: 'Corellia',
    playerCombat: 70,
    playerHealth: 90,
    rivalThreat: 45,
    seed: 19,
  });

  // Pick the exact counter stance each round until Overdrive charges or victory occurs
  let safety = 0;
  while (session.outcome === 'ongoing' && session.momentum < 100 && safety < 5) {
    session = resolveRivalShowdownRound(session, session.enemyTell.counterStance);
    safety += 1;
  }

  assert.ok(session.countersLanded >= 1);
  if (session.outcome === 'ongoing') {
    assert.equal(session.momentum, 100);
    const hpBefore = session.enemyHp;
    session = unleashRivalOverdrive(session);
    assert.equal(session.overdriveUsed, true);
    assert.equal(session.momentum, 0);
    assert.ok(session.enemyHp < hpBefore);
  } else {
    assert.equal(session.outcome, 'victory');
  }

  // Truce resolves ongoing showdown cleanly
  const fresh = createRivalShowdownSession({
    dispatchId: 'rival_2',
    rivalId: 'korrigan',
    rivalName: 'Commander Korrigan',
    rivalTitle: 'Rival Officer',
    location: 'Ryloth',
    playerCombat: 40,
    playerHealth: 80,
  });
  const truced = offerRivalTruce(fresh);
  assert.equal(truced.outcome, 'truce');
});
