import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { describe, it } from 'node:test';
import { BASE_CATALOG } from './catalog';
import { createCharacter } from './engine';
import { pinCareerGoal } from './careerGoalPlanner';
import {
  DEFAULT_ANNUAL_ROUTINE_CONFIG,
  executeAnnualRoutine,
  resolveTrainingTargetStat,
  updateAnnualRoutineConfig,
} from './annualRoutine';
import type { ActivityData, GameCatalog, JobData } from './types';

async function loadTestCatalogWithActivities(): Promise<GameCatalog> {
  const raw = await fs.readFile(
    path.resolve(process.cwd(), 'public/data/activities.json'),
    'utf8'
  );
  const parsed = JSON.parse(raw) as { activities?: ActivityData[] } | ActivityData[];
  const activities = Array.isArray(parsed) ? parsed : (parsed.activities ?? []);
  return {
    ...BASE_CATALOG,
    activities,
  };
}

describe('annualRoutine', () => {
  it('updates and persists annualRoutine config on CharacterState', () => {
    const char = createCharacter(BASE_CATALOG, {
      eraId: 'clone_wars',
      name: 'Obi Tester',
      speciesId: 'human',
      homeworld: 'Stewjon',
      factionId: 'galactic_republic',
      startingAge: 20,
    });
    const updated = updateAnnualRoutineConfig(char, {
      autoFamilyCheckIn: true,
      autoTrainFocus: 'combat',
    });
    assert.equal(updated.annualRoutine?.autoFamilyCheckIn, true);
    assert.equal(updated.annualRoutine?.autoTrainFocus, 'combat');
    assert.equal(updated.annualRoutine?.autoMedbay, DEFAULT_ANNUAL_ROUTINE_CONFIG.autoMedbay);
  });

  it('prioritizes pinned career goal stat gap when autoTrainFocus is weakest', async () => {
    const catalog = await loadTestCatalogWithActivities();
    const char = createCharacter(
      catalog,
      {
        eraId: 'clone_wars',
        name: 'Mace Pin',
        speciesId: 'human',
        homeworld: 'Haruun Kal',
        factionId: 'galactic_republic',
        startingAge: 22,
      },
      () => 0.5
    );
    const highCharismaJob: JobData = {
      id: 'goal_diplomat',
      title: 'Sector Envoy',
      era: ['clone_wars'],
      faction: 'galactic_republic',
      rankTier: 1,
      rankLabel: 'Tier I',
      salary: 12000,
      description: 'Envoy',
      requirements: {
        minAge: 18,
        minStats: { charisma: 85 },
        force: { requiredSensitive: false, minForceLevel: 0 },
      },
      promotionPath: { nextJobId: null, yearsRequired: 1 },
      riskLevel: { level: 'low', annualInjuryChance: 0, annualFatalityChance: 0, notes: '' },
      annualStatGrowth: {},
    };

    const pinned = pinCareerGoal(
      {
        ...char,
        stats: { ...char.stats, intellect: 10, combat: 50, charisma: 40 },
      },
      highCharismaJob
    );

    const picked = resolveTrainingTargetStat(pinned, catalog, 'weakest');
    assert.equal(picked, 'charisma');
  });

  it('executes Medbay, Family Check-In, and Training using annual action points', async () => {
    const catalog = await loadTestCatalogWithActivities();
    const base = createCharacter(
      catalog,
      {
        eraId: 'clone_wars',
        name: 'Routine Walker',
        speciesId: 'human',
        homeworld: 'Naboo',
        factionId: 'galactic_republic',
        startingAge: 21,
      },
      () => 0.5
    );
    const injured = {
      ...base,
      credits: 2000,
      actionsRemaining: 3,
      maxActionsPerYear: 3,
      relationships:
        base.relationships.some((r) => r.alive !== false)
          ? base.relationships
          : [
              {
                id: 'rel_kin',
                name: 'Sola Walker',
                role: 'Sibling',
                species: 'Human',
                affinity: 65,
                alive: true,
              },
            ],
      stats: { ...base.stats, health: 40, intellect: 20, combat: 60, charisma: 60 },
    };

    const res = executeAnnualRoutine(
      injured,
      catalog,
      {
        autoMedbay: true,
        autoWorkShift: false,
        autoFamilyCheckIn: true,
        autoTrainFocus: 'weakest',
      },
      () => 0.9
    );

    assert.ok(res.stepsExecuted.includes('Medbay Triage'));
    assert.ok(res.stepsExecuted.some((s) => s.startsWith('Family Check-In')));
    assert.equal(res.state.actionsRemaining, 0);
    assert.ok(res.state.stats.health > 40);
  });

  it('applies autopilot presets and runs smart multi-year simulation with coming-of-age pauses', async () => {
    const { applyAutopilotPreset, runSmartYears } = await import('./annualRoutine');
    const catalog = await loadTestCatalogWithActivities();
    const youth = createCharacter(
      catalog,
      {
        eraId: 'clone_wars',
        name: 'Ezra Sim',
        speciesId: 'human',
        homeworld: 'Lothal',
        factionId: 'galactic_republic',
        startingAge: 13,
        forceSensitive: true,
      },
      () => 0.5
    );
    const configured = applyAutopilotPreset(youth, 'youth_growth');
    assert.equal(configured.annualRoutine?.presetId, 'youth_growth');
    assert.equal(configured.annualRoutine?.autoYouthFocus, true);

    const sim = runSmartYears(configured, 5, catalog, () => 0.99);
    assert.ok(sim.yearsAdvanced >= 1);
    assert.ok(sim.state.age > youth.age);
    assert.ok(sim.totalStepsExecuted >= 1);
  });
});

