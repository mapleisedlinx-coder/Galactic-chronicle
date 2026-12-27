import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  OVERTIME_STEPS,
  hasActionPoints,
  isOutOfActions,
  takeOvertimeActionPoint,
} from './actionPoints';
import { BASE_CATALOG } from './catalog';
import { practiceHobby } from './dailyLife';
import {
  createCharacter,
  interactWithRelationship,
  performLifeActivity,
  performPoliticalAction,
} from './engine';
import type { CharacterState, GameCatalog, JobData, LifeActivity } from './types';

function makePoliticalJob(): JobData {
  return {
    id: 'test_republic_senator',
    title: 'Junior Senator',
    era: ['clone_wars'],
    faction: 'galactic_republic',
    rankTier: 4,
    rankLabel: 'Senator',
    salary: 24000,
    description: 'Test Senate seat for AP integrity checks.',
    requirements: {
      minAge: 18,
      minStats: {},
      force: { requiredSensitive: false, minForceLevel: 0 },
    },
    promotionPath: { nextJobId: null, yearsRequired: 2 },
    riskLevel: { level: 'low', annualInjuryChance: 0, annualFatalityChance: 0, notes: '' },
    annualStatGrowth: {},
  };
}

function makeTestLifeActivity(): LifeActivity {
  return {
    id: 'test_civic_study',
    name: 'Civic Study',
    category: 'growth',
    description: 'Pure intellect training with zero HP or Morale restoration.',
    cost: 0,
    minAge: 16,
    requiresForceSensitive: false,
    effects: { intellect: 4 },
    logText: 'Studied sector archives and civic charters.',
  };
}

function buildTestCatalog(): GameCatalog {
  return {
    ...BASE_CATALOG,
    jobs: [...BASE_CATALOG.jobs, makePoliticalJob()],
    life: {
      ...BASE_CATALOG.life,
      activities: [...BASE_CATALOG.life.activities, makeTestLifeActivity()],
    },
  };
}

function createAdultBase(catalog: GameCatalog, overrides: Partial<CharacterState> = {}): CharacterState {
  const base = createCharacter(
    catalog,
    {
      eraId: 'clone_wars',
      name: 'Bail Integrity',
      speciesId: 'human',
      homeworld: 'Alderaan',
      factionId: 'galactic_republic',
      startingAge: 26,
    },
    () => 0.5
  );
  return {
    ...base,
    credits: 10000,
    stats: {
      ...base.stats,
      health: 90,
      morale: 80,
      intellect: 40,
      combat: 40,
      charisma: 55,
    },
    ...overrides,
  };
}

describe('AP integrity, Overtime persistence, and Sandbox bypass', () => {
  it('hasActionPoints and isOutOfActions honor Sandbox unlimitedActions and normal limits', () => {
    assert.equal(hasActionPoints({ actionsRemaining: 0 }), false);
    assert.equal(isOutOfActions({ actionsRemaining: 0 }), true);
    assert.equal(hasActionPoints({ actionsRemaining: 1 }), true);
    assert.equal(isOutOfActions({ actionsRemaining: 1 }), false);
    assert.equal(hasActionPoints({ actionsRemaining: 0, sandboxRules: { unlimitedActions: true } }), true);
    assert.equal(isOutOfActions({ actionsRemaining: 0, sandboxRules: { unlimitedActions: true } }), false);
  });

  it('preserves Overtime #1 and #2 HP/Morale penalties across performLifeActivity', () => {
    const catalog = buildTestCatalog();
    const exhausted = createAdultBase(catalog, { actionsRemaining: 0 });

    const ot1 = takeOvertimeActionPoint(exhausted);
    assert.equal(ot1.success, true);
    assert.equal(ot1.step, 1);
    assert.equal(ot1.state.stats.health, 90 - OVERTIME_STEPS[0].healthCost);
    assert.equal(ot1.state.stats.morale, 80 - OVERTIME_STEPS[0].moraleCost);

    const afterAct1 = performLifeActivity(ot1.state, 'test_civic_study', catalog, () => 0.5);
    assert.equal(afterAct1.success, true);
    assert.equal(afterAct1.state.stats.health, 90 - OVERTIME_STEPS[0].healthCost);
    assert.equal(afterAct1.state.stats.morale, 80 - OVERTIME_STEPS[0].moraleCost);
    assert.equal(afterAct1.state.actionsRemaining, 0);

    const ot2 = takeOvertimeActionPoint(afterAct1.state);
    assert.equal(ot2.success, true);
    assert.equal(ot2.step, 2);
    const expectedHp2 = 90 - OVERTIME_STEPS[0].healthCost - OVERTIME_STEPS[1].healthCost;
    const expectedMorale2 = 80 - OVERTIME_STEPS[0].moraleCost - OVERTIME_STEPS[1].moraleCost;
    assert.equal(ot2.state.stats.health, expectedHp2);
    assert.equal(ot2.state.stats.morale, expectedMorale2);
    assert.equal(ot2.state.annualApLedger?.overtimeActiveAction, true);

    const afterAct2 = performLifeActivity(ot2.state, 'test_civic_study', catalog, () => 0.5);
    assert.equal(afterAct2.success, true);
    assert.equal(afterAct2.state.stats.health, expectedHp2);
    assert.equal(afterAct2.state.stats.morale, expectedMorale2);
    assert.equal(afterAct2.state.annualApLedger?.overtimeActiveAction, false);
  });

  it('preserves Overtime penalties across interactWithRelationship and rejects invalid targets without spending AP', () => {
    const catalog = buildTestCatalog();
    const withRel = createAdultBase(catalog, {
      actionsRemaining: 1,
      relationships: [
        {
          id: 'rel_ally',
          name: 'Breha Organa',
          role: 'Friend',
          species: 'Human',
          affinity: 60,
          alive: true,
        },
      ],
    });

    const missingRes = interactWithRelationship(withRel, 'rel_missing', 'compliment', () => 0.5);
    assert.equal(missingRes.success, false);
    assert.equal(missingRes.state.actionsRemaining, 1);
    assert.equal(Object.keys(missingRes.state.annualApLedger?.actionUsage ?? {}).length, 0);

    const ot1 = takeOvertimeActionPoint({ ...withRel, actionsRemaining: 0 });
    assert.equal(ot1.success, true);
    const res = interactWithRelationship(ot1.state, 'rel_ally', 'compliment', () => 0.5);
    assert.equal(res.success, true);
    assert.equal(res.state.stats.health, ot1.state.stats.health);
    assert.ok(res.state.stats.morale <= ot1.state.stats.morale + 10);
    assert.equal(res.state.actionsRemaining, 1);
    const loan = interactWithRelationship(res.state, 'rel_ally', 'ask_loan', () => 0.5);
    assert.ok(loan.success);
    assert.equal(loan.state.actionsRemaining, 0);
    const ot2 = takeOvertimeActionPoint(loan.state);
    assert.ok(ot2.success);
    const talk = interactWithRelationship(ot2.state, 'rel_ally', 'deep_talk');
    assert.ok(talk.success);
    assert.equal(talk.state.annualApLedger?.overtimeActiveAction, true);
    const paid = interactWithRelationship(talk.state, 'rel_ally', 'ask_loan', () => 0.5);
    assert.equal(paid.state.annualApLedger?.overtimeActiveAction, false);
  });

  it('allows practiceHobby in Sandbox unlimitedActions mode even when actionsRemaining is 0', () => {
    const catalog = buildTestCatalog();
    const sandboxChar = createAdultBase(catalog, {
      actionsRemaining: 0,
      sandboxRules: { unlimitedActions: true },
    });
    const res = practiceHobby(sandboxChar, 'sabacc_nights', catalog, () => 0.5);
    assert.equal(res.success, true);
    assert.equal(res.state.actionsRemaining, 0);
  });

  it('performPoliticalAction campaign_lobby validates preconditions before spending strictly 1 AP and preserves Overtime costs', () => {
    const catalog = buildTestCatalog();
    const noOffice = createAdultBase(catalog, {
      currentJobId: null,
      actionsRemaining: 3,
      credits: 50000,
    });
    const noOfficeRes = performPoliticalAction(noOffice, 'campaign_lobby', catalog, () => 0.5);
    assert.equal(noOfficeRes.success, false);
    assert.equal(noOfficeRes.state.actionsRemaining, 3);
    assert.equal(noOfficeRes.state.annualApLedger?.actionUsage['politics:campaign_lobby'] ?? 0, 0);

    const brokeSenator = createAdultBase(catalog, {
      currentJobId: 'test_republic_senator',
      highestRankTier: 4,
      actionsRemaining: 3,
      credits: 0,
    });
    const brokeRes = performPoliticalAction(brokeSenator, 'campaign_lobby', catalog, () => 0.5);
    assert.equal(brokeRes.success, false);
    assert.equal(brokeRes.state.actionsRemaining, 3);
    assert.equal(brokeRes.state.annualApLedger?.actionUsage['politics:campaign_lobby'] ?? 0, 0);

    const senatorExhausted = createAdultBase(catalog, {
      currentJobId: 'test_republic_senator',
      highestRankTier: 4,
      actionsRemaining: 0,
      credits: 50000,
    });
    const ot1 = takeOvertimeActionPoint(senatorExhausted);
    assert.equal(ot1.success, true);
    const okRes = performPoliticalAction(ot1.state, 'campaign_lobby', catalog, () => 0.5);
    assert.equal(okRes.success, true);
    assert.equal(okRes.state.actionsRemaining, 0);
    assert.equal(okRes.state.annualApLedger?.actionUsage['politics:campaign_lobby'], 1);
    assert.equal(okRes.state.stats.health, ot1.state.stats.health);
    // campaign_lobby grants +2 morale on top of Overtime #1's -10 morale (70 -> 72, not 82).
    assert.equal(okRes.state.stats.morale, ot1.state.stats.morale + 2);
  });
});
