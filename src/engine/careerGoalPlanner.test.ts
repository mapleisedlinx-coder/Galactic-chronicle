import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { BASE_CATALOG } from './catalog';
import { createCharacter } from './engine';
import {
  clearCareerGoal,
  evaluateCareerGoalProgress,
  pinCareerGoal,
} from './careerGoalPlanner';
import type { GameCatalog, JobData } from './types';

function makeTestJob(overrides: Partial<JobData> = {}): JobData {
  return {
    id: 'test_imperial_captain',
    title: 'Star Destroyer Captain',
    era: ['age_of_rebellion'],
    faction: 'rebel_alliance',
    rankTier: 1,
    rankLabel: 'Tier I',
    salary: 22000,
    description: 'Command a sector warship.',
    requirements: {
      minAge: 18,
      minFactionRep: 20,
      planetIds: ['coruscant'],
      minStats: {
        intellect: 60,
        combat: 45,
      },
      force: {
        requiredSensitive: false,
        minForceLevel: 0,
      },
    },
    promotionPath: {
      nextJobId: null,
      yearsRequired: 2,
    },
    riskLevel: {
      level: 'moderate',
      annualInjuryChance: 0.05,
      annualFatalityChance: 0.01,
      notes: '',
    },
    annualStatGrowth: {},
    ...overrides,
  };
}

describe('careerGoalPlanner', () => {
  it('pins and clears a target career goal cleanly', () => {
    const base = createCharacter(BASE_CATALOG, {
      eraId: 'age_of_rebellion',
      name: 'Wedge Tester',
      speciesId: 'human',
      homeworld: 'Corellia',
      factionId: 'rebel_alliance',
      startingAge: 20,
    });
    const job = makeTestJob();
    const pinned = pinCareerGoal(base, job);

    assert.equal(pinned.pinnedCareerGoal?.jobId, job.id);
    assert.equal(pinned.pinnedCareerGoal?.title, job.title);
    assert.equal(base.pinnedCareerGoal ?? null, null);

    const cleared = clearCareerGoal(pinned);
    assert.equal(cleared.pinnedCareerGoal, null);
  });

  it('tracks missing stat, location, and reputation gaps and unlocks Apply when satisfied', () => {
    const job = makeTestJob({
      requirements: {
        minAge: 18,
        minFactionRep: 25,
        planetIds: [],
        minStats: {
          intellect: 60,
          combat: 40,
        },
        force: { requiredSensitive: false, minForceLevel: 0 },
      },
    });
    const catalog: GameCatalog = {
      ...BASE_CATALOG,
      jobs: [job],
    };

    const raw = createCharacter(catalog, {
      eraId: 'age_of_rebellion',
      name: 'Carlist Rook',
      speciesId: 'human',
      homeworld: 'Alderaan',
      factionId: 'rebel_alliance',
      startingAge: 22,
    });

    const lowState = pinCareerGoal(
      {
        ...raw,
        stats: { ...raw.stats, intellect: 30, combat: 35, charisma: 40, health: 90, morale: 80 },
        factionRep: { ...raw.factionRep, rebel_alliance: 5 },
      },
      job
    );

    const blockedEval = evaluateCareerGoalProgress(lowState, catalog);
    assert.ok(blockedEval);
    assert.equal(blockedEval.canApplyNow, false);
    assert.equal(blockedEval.primaryStatGap, 'intellect');
    assert.equal(blockedEval.nextActionRoute, 'train_intellect');
    assert.ok(blockedEval.progressPct < 100);

    const readyState = {
      ...lowState,
      stats: { ...lowState.stats, intellect: 75, combat: 55 },
      factionRep: { ...lowState.factionRep, rebel_alliance: 40 },
    };
    const readyEval = evaluateCareerGoalProgress(readyState, catalog);
    assert.ok(readyEval);
    assert.equal(readyEval.canApplyNow, true);
    assert.equal(readyEval.nextActionRoute, 'apply');
    assert.equal(readyEval.progressPct, 100);
  });

  it('recognizes when the player has already achieved the pinned job', () => {
    const job = makeTestJob();
    const catalog: GameCatalog = { ...BASE_CATALOG, jobs: [job] };
    const char = createCharacter(catalog, {
      eraId: 'age_of_rebellion',
      name: 'Ackbar Junior',
      speciesId: 'human',
      homeworld: 'Coruscant',
      factionId: 'rebel_alliance',
      startingAge: 25,
    });
    const achieved = pinCareerGoal({ ...char, currentJobId: job.id }, job);
    const evalRes = evaluateCareerGoalProgress(achieved, catalog);
    assert.ok(evalRes);
    assert.equal(evalRes.isCurrentRole, true);
    assert.equal(evalRes.nextActionRoute, 'completed');
    assert.equal(evalRes.progressPct, 100);
  });
});
