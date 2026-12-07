import assert from 'node:assert/strict';
import test from 'node:test';
import { BASE_CATALOG } from './catalog';
import { createCharacter } from './engine';
import {
  getEventEntranceClasses,
  resolveOutcomeBurstFromDiff,
} from './eventAnimations';
import {
  computeEffectiveReduceMotion,
  isReduceMotionEnabled,
  resetReduceMotionPreferenceForTests,
  setReduceMotionEnabled,
  subscribeReduceMotion,
} from './motionPreferences';

test('motionPreferences respects OS reduced-motion auto fallback and manual overrides', () => {
  resetReduceMotionPreferenceForTests();
  assert.equal(computeEffectiveReduceMotion('auto', false), false);
  assert.equal(computeEffectiveReduceMotion('auto', true), true);
  assert.equal(computeEffectiveReduceMotion('on', false), true);
  assert.equal(computeEffectiveReduceMotion('off', true), false);

  const observed: boolean[] = [];
  const unsub = subscribeReduceMotion((v) => observed.push(v));
  try {
    setReduceMotionEnabled(true);
    assert.equal(isReduceMotionEnabled(), true);
    setReduceMotionEnabled(false);
    assert.equal(isReduceMotionEnabled(), false);
    assert.deepEqual(observed, [true, false]);
  } finally {
    unsub();
    resetReduceMotionPreferenceForTests();
  }
});

test('getEventEntranceClasses maps every major event & encounter type to thematic Star Wars classes', () => {
  assert.equal(getEventEntranceClasses('transition').theme, 'transition_klaxon');
  assert.equal(getEventEntranceClasses('transition').modalClass, 'cinema-enter-transition');
  assert.equal(getEventEntranceClasses('milestone').modalClass, 'cinema-enter-milestone');
  assert.equal(getEventEntranceClasses('duel').theme, 'force_vision');
  assert.equal(getEventEntranceClasses('event', 'force').headerEffectClass, 'cinema-header-kyber');
  assert.equal(getEventEntranceClasses('heist').theme, 'underworld_breach');
  assert.equal(getEventEntranceClasses('event', 'underworld').modalClass, 'cinema-enter-underworld');
  assert.equal(getEventEntranceClasses('hyperspace').modalClass, 'cinema-enter-hyperspace');
  assert.equal(getEventEntranceClasses('combat').theme, 'galactic_crisis');
  assert.equal(getEventEntranceClasses('event', 'galactic').headerEffectClass, 'cinema-header-klaxon');
  assert.equal(getEventEntranceClasses('event', 'career').modalClass, 'cinema-enter-career');
  assert.equal(getEventEntranceClasses('event', 'personal').modalClass, 'cinema-enter-personal');
});

test('resolveOutcomeBurstFromDiff emits appropriate choice outcome bursts', () => {
  const base = createCharacter(BASE_CATALOG, {
    name: 'Kaelen Voss',
    eraId: 'galactic_civil_war',
    factionId: 'galactic_empire',
    speciesId: 'human',
  });

  // 1. Era Transition
  const nextEra = { ...base, eraId: 'new_republic' };
  const transitionBurst = resolveOutcomeBurstFromDiff(base, nextEra, { source: 'transition' }, 1);
  assert.equal(transitionBurst?.kind, 'hyperspace');
  assert.equal(transitionBurst?.title, 'GALACTIC ERA SHIFT');

  // 2. Promotion
  const promoted = { ...base, credits: base.credits + 2500 };
  const promoBurst = resolveOutcomeBurstFromDiff(
    base,
    promoted,
    { source: 'promotion', labelOverride: 'Tier 16 · Grand Moff' },
    2
  );
  assert.equal(promoBurst?.kind, 'victory');
  assert.equal(promoBurst?.title, 'RANK ELEVATED');
  assert.equal(promoBurst?.detail, 'Tier 16 · Grand Moff');

  // 3. New Life Ribbon Unlocked
  const withRibbon = { ...base, unlockedRibbonIds: ['rib_first'] };
  const ribbonBurst = resolveOutcomeBurstFromDiff(base, withRibbon, { source: 'activity' }, 3);
  assert.equal(ribbonBurst?.kind, 'ribbon');
  assert.equal(ribbonBurst?.title, 'LIFE RIBBON UNLOCKED');

  // 4. Force Surge
  const forceSurge = { ...base, forceLevel: base.forceLevel + 14 };
  const forceBurst = resolveOutcomeBurstFromDiff(
    base,
    forceSurge,
    { source: 'event', category: 'force' },
    4
  );
  assert.equal(forceBurst?.kind, 'force');
  assert.equal(forceBurst?.title, 'FORCE RESONANCE');
  assert.ok(forceBurst?.detail?.includes('+14 Force'));

  // 5. Underworld Heist Score
  const heistWin = { ...base, credits: base.credits + 15000 };
  const heistBurst = resolveOutcomeBurstFromDiff(
    base,
    heistWin,
    { source: 'heist', passed: true },
    5
  );
  assert.equal(heistBurst?.kind, 'underworld');
  assert.equal(heistBurst?.title, 'SYNDICATE SCORE');

  // 6. Critical Hazard / Detention
  const injured = { ...base, stats: { ...base.stats, health: Math.max(5, base.stats.health - 22) } };
  const hazardBurst = resolveOutcomeBurstFromDiff(
    base,
    injured,
    { source: 'event', category: 'galactic' },
    6
  );
  assert.equal(hazardBurst?.kind, 'hazard');
  assert.equal(hazardBurst?.title, 'CRITICAL HAZARD');
});
