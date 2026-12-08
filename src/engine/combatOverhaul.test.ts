import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  advanceMomentum,
  applyCombatLootToCharacter,
  consumeOverdriveMomentum,
  createInitialMomentumState,
  evaluateTimingStrike,
  generateArenaHazards,
  getCombatPhaseTwist,
  rollCombatLoot,
} from './combatOverhaul';
import type { CharacterState } from './types';

describe('combatOverhaul', () => {
  it('grades timing bar cursor positions into perfect, focused, and standard tiers', () => {
    const perfect = evaluateTimingStrike(50);
    assert.equal(perfect.grade, 'perfect');
    assert.equal(perfect.multiplier, 1.4);
    assert.equal(perfect.guaranteedCrit, true);

    const focused = evaluateTimingStrike(36);
    assert.equal(focused.grade, 'focused');
    assert.equal(focused.multiplier, 1.15);
    assert.equal(focused.guaranteedCrit, false);

    const standard = evaluateTimingStrike(8);
    assert.equal(standard.grade, 'standard');
    assert.equal(standard.multiplier, 1.0);
  });

  it('builds combo momentum with streak bonuses and unlocks/consumes Overdrive at 100%', () => {
    let m = createInitialMomentumState();
    m = advanceMomentum(m, 35, true);
    assert.equal(m.streak, 1);
    assert.equal(m.overdriveReady, false);

    m = advanceMomentum(m, 40, true); // +8 streak bonus -> 83
    assert.equal(m.streak, 2);
    assert.equal(m.meter, 83);

    m = advanceMomentum(m, 30, true); // clamps at 100
    assert.equal(m.meter, 100);
    assert.equal(m.overdriveReady, true);

    const after = consumeOverdriveMomentum(m);
    assert.equal(after.meter, 0);
    assert.equal(after.overdriveReady, false);
    assert.equal(after.overdriveUsedCount, 1);
  });

  it('generates two distinct interactive arena hazards per combat mode', () => {
    const modes = [
      'force_duel',
      'showdown_duel',
      'showdown_blockade',
      'showdown_senate',
      'showdown_sabacc',
      'bounty_hunt',
      'space_fleet',
      'ground_squad',
    ] as const;

    for (const mode of modes) {
      const hazards = generateArenaHazards(mode, 'clone_wars', 3);
      assert.equal(hazards.length, 2);
      assert.notEqual(hazards[0].id, hazards[1].id);
      assert.equal(hazards[0].used, false);
    }
  });

  it('produces tailored multi-phase twists and commits rolled combat loot cleanly to CharacterState', () => {
    const twist2 = getCombatPhaseTwist('force_duel', 2, 'Darth Malak', 'old_republic');
    const twist3 = getCombatPhaseTwist('force_duel', 3, 'Darth Malak', 'old_republic');
    assert.notEqual(twist2.headline, twist3.headline);
    assert.ok(twist2.narrative.includes('Darth Malak'));

    const loot = rollCombatLoot({
      mode: 'force_duel',
      eraId: 'clone_wars',
      enemyName: 'Asajj Ventress',
      crushingVictory: true,
      overdriveUsed: true,
      forceSensitive: true,
      rng: () => 0.9,
    });
    assert.equal(loot.length, 1);
    assert.equal(loot[0].rarity, 'legendary');
    assert.ok(loot[0].trophyGear);

    const mockChar = {
      credits: 500,
      peakCredits: 500,
      forceSensitive: true,
      forceLevel: 40,
      factionId: 'jedi_order',
      factionRep: { jedi_order: 20 },
      currentYear: -20,
      ownedUniqueGear: [],
      stats: {
        health: 90,
        morale: 80,
        intellect: 60,
        combat: 65,
        charisma: 55,
      },
    } as unknown as CharacterState;

    const committed = applyCombatLootToCharacter(mockChar, loot);
    assert.ok(committed.state.credits > 500);
    assert.equal(committed.state.forceLevel, 43);
    assert.equal(committed.state.ownedUniqueGear.length, 1);
    assert.ok(committed.summary.includes('Combat Loot'));
  });
});
