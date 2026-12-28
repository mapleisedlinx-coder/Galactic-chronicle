import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  applyMomentumFromOutcome,
  evaluateLuckyBreakEvent,
  getNearMissGoals,
  getNextYearHooks,
  getStreakTierInfo,
  spinYearlyGambit,
  tickMomentumYear,
} from './simulation/addictiveLoops';
import { resolveOutcomeBurstFromDiff } from './eventAnimations';
import { createCharacter } from './engine';
import { BASE_CATALOG } from './catalog';
import { buildCatalogForEra } from './testCatalog';
import type { CharacterState } from './types';

const ERA = BASE_CATALOG.eras[0];
const CAT = buildCatalogForEra(ERA.id);

function makeChar(overrides: Partial<CharacterState> = {}): CharacterState {
  const base = createCharacter(
    CAT,
    {
      name: 'Kael Vance',
      eraId: ERA.id,
      speciesId: ERA.speciesPool[0].id,
      factionId: ERA.defaultFactionId,
      startingAge: 0,
      sandboxRules: { difficulty: 'standard', startingAge: 0 },
    },
    () => 0.4
  );
  return { ...base, ...overrides };
}

describe('addictiveLoops (Hot Streaks, Clutch Shields, Lucky Breaks, Holo-Spin & Next-Year Hooks)', () => {
  it('scales streak multiplier tiers and grants/absorbs Clutch Save shields cleanly', () => {
    assert.equal(getStreakTierInfo(0).multiplier, 1);
    assert.equal(getStreakTierInfo(2).multiplier, 1.25);
    assert.equal(getStreakTierInfo(4).multiplier, 1.5);
    assert.equal(getStreakTierInfo(7).multiplier, 1.85);
    assert.equal(getStreakTierInfo(10).multiplier, 2.25);

    let s = makeChar({ age: 25, credits: 5000 });
    for (let i = 0; i < 5; i++) {
      const next = { ...s, credits: s.credits + 1000 };
      s = applyMomentumFromOutcome(s, next, { passed: true, eventId: `ev_${i}` });
    }
    assert.equal(s.momentum?.streak, 5);
    assert.equal(s.momentum?.shields, 1);
    // Credits should exceed naive 5000 + 5000 thanks to multiplier bonuses
    assert.ok(s.credits > 10000);

    // Hard setback should burn the Clutch Save shield and preserve the 5-streak
    const hurt = { ...s, stats: { ...s.stats, health: s.stats.health - 20 } };
    const saved = applyMomentumFromOutcome(s, hurt, { passed: false, eventId: 'ev_bad' });
    assert.equal(saved.momentum?.streak, 5);
    assert.equal(saved.momentum?.shields, 0);

    // Next setback with 0 shields resets the streak
    const hurt2 = { ...saved, stats: { ...saved.stats, health: saved.stats.health - 20 } };
    const reset = applyMomentumFromOutcome(saved, hurt2, { passed: false, eventId: 'ev_bad2' });
    assert.equal(reset.momentum?.streak, 0);
  });

  it('enforces once-per-year Holo-Spin with jackpot payout and second-spin lock', () => {
    const player = makeChar({ age: 24, credits: 10000 });
    // Roll >= 0.91 triggers JACKPOT
    const jack = spinYearlyGambit(player, () => 0.95);
    assert.equal(jack.success, true);
    assert.equal(jack.tier, 'jackpot');
    assert.ok(jack.creditsDelta >= 2400);
    assert.equal(jack.state.momentum?.totalJackpots, 1);
    assert.equal(jack.state.momentum?.shields, 1);

    // Locked for the rest of the same galactic year
    const blocked = spinYearlyGambit(jack.state, () => 0.95);
    assert.equal(blocked.success, false);

    // Young/low-credit spin is free
    const kid = makeChar({ age: 12, credits: 50 });
    const kidSpin = spinYearlyGambit(kid, () => 0.1);
    assert.equal(kidSpin.stake, 0);
    assert.equal(kidSpin.creditsDelta, 0);
  });

  it('Holo-Spin never spends or requires AP, and a free spin never loses credits', () => {
    for(const age of [2,12,17,24])for(const ap of [0,3]){
      const s=makeChar({age,credits:age<18?500:5000,actionsRemaining:ap});
      for(const roll of [0.1,0.45,0.78,0.95]){
        const r=spinYearlyGambit(s,()=>roll);
        assert.equal(r.success,true);assert.equal(r.state.actionsRemaining,ap);
        assert.deepEqual(r.state.annualApLedger,s.annualApLedger);
        if(age<18){assert.equal(r.stake,0);assert.ok(r.state.credits>=s.credits);}
        assert.equal(spinYearlyGambit(r.state,()=>roll).success,false);
      }
    }
  });

  it('triggers Lucky Break events with pity counter escalation and surfaces crisp bursts', () => {
    let s = makeChar({ age: 26, credits: 20000 });
    for (let i = 0; i < 7; i++) s = tickMomentumYear(s);
    assert.equal(s.momentum?.yearsSinceWindfall, 7);

    const ev = evaluateLuckyBreakEvent(s, CAT, () => 0.35);
    assert.ok(ev && ev.id.startsWith('lucky_break_'));

    const jackpotNext = {
      ...s,
      credits: s.credits + 12000,
      momentum: { ...s.momentum!, totalJackpots: 1, streak: 2 },
    };
    const burst = resolveOutcomeBurstFromDiff(s, jackpotNext, { source: 'event' }, 42);
    assert.equal(burst?.kind, 'jackpot');

    const streakNext = {
      ...s,
      momentum: { ...s.momentum!, streak: 4 },
    };
    const streakBurst = resolveOutcomeBurstFromDiff(
      { ...s, momentum: { ...s.momentum!, streak: 3 } },
      streakNext,
      { source: 'event' },
      43
    );
    assert.equal(streakBurst?.kind, 'streak');
  });

  it('computes real Next-Year anticipation hooks and Almost Unlocked goals', () => {
    const s = makeChar({
      age: 30,
      credits: 42000,
      currentJobId: CAT.jobs[0]?.id ?? null,
      promotionMerit: 58,
      triggeredUniqueEvents: ['arc_chain_rival_1'],
      momentum: {
        streak: 3,
        bestStreak: 4,
        shields: 0,
        yearsSinceWindfall: 7,
        totalJackpots: 0,
        lifetimeGambitNet: 0,
      },
    });
    const hooks = getNextYearHooks(s, CAT);
    assert.ok(hooks.length >= 2 && hooks.length <= 3);
    assert.ok(hooks.some((h) => h.id === 'promotion' || h.id === 'jackpot' || h.id === 'streak'));

    const goals = getNearMissGoals(s, CAT);
    assert.equal(goals.length, 3);
    assert.equal(goals[0].id, 'streak_master');
  });
});
