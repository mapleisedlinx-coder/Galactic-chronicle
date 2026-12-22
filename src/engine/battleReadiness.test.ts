import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeBattleStakesBrief,
  evaluateApproachBaySynergies,
} from './battleReadiness';

test('evaluateApproachBaySynergies flags Tier 0 bays with explicit upgrade lock hints and unlocks Tier 1+ bays', () => {
  const locked = evaluateApproachBaySynergies(
    {
      medbayTier: 0,
      medbayHealBonus: 0,
      armoryTier: 0,
      armoryAttackBonus: 0,
      holoTableTier: 0,
      holoDefenseBonus: 0,
    },
    'Lt. Talia'
  );

  assert.equal(locked.stealth_spoof.unlocked, false);
  assert.ok(locked.stealth_spoof.lockHint?.includes('Holo-Table'));
  assert.equal(locked.spearhead_assault.unlocked, false);
  assert.ok(locked.spearhead_assault.lockHint?.includes('Armory'));
  assert.equal(locked.recon_lock.unlocked, false);
  assert.ok(locked.recon_lock.lockHint?.includes('Med-Bay'));

  const upgraded = evaluateApproachBaySynergies(
    {
      medbayTier: 2,
      medbayHealBonus: 18,
      armoryTier: 2,
      armoryAttackBonus: 12,
      holoTableTier: 1,
      holoDefenseBonus: 10,
    },
    'Lt. Talia'
  );

  assert.equal(upgraded.stealth_spoof.unlocked, true);
  assert.equal(upgraded.stealth_spoof.lockHint, undefined);
  assert.equal(upgraded.spearhead_assault.unlocked, true);
  assert.ok(upgraded.spearhead_assault.badgeText.includes('Lt. Talia'));
  assert.equal(upgraded.recon_lock.unlocked, true);
});

test('computeBattleStakesBrief previews retreat repair cost, lost objective, named wingman survival, and campaign ribbon', () => {
  const brief = computeBattleStakesBrief(
    {
      theater: 'space',
      playerIntegrity: 32,
      playerMaxIntegrity: 100,
      deployment: {
        id: 'dep_ryloth',
        title: 'Break Ryloth Blockade',
        locationName: 'Ryloth',
        enemyForceName: 'Lucrehulk Patrol',
        enemyFactionName: 'CIS',
        difficulty: 'hard',
        enemyPower: 70,
        subtitle: '',
        theater: 'space',
        rewardCredits: 1200,
        rewardMerit: 18,
        rewardRep: 12,
      } as never,
    },
    7,
    'protect_squad',
    'Ensign Jax'
  );

  assert.ok(brief.retreatRepairCost > 0);
  assert.ok(brief.objectiveLostLabel.includes('Ryloth'));
  assert.ok(brief.wingmanSurvivalNote.includes('Ensign Jax'));
  assert.ok(brief.wingmanSurvivalNote.includes('retreating preserves'));
  assert.ok(brief.campaignRibbonPreview.includes('Ryloth Campaign Ribbon'));
  assert.ok(brief.objectiveSummary.includes('Ensign Jax'));
});
