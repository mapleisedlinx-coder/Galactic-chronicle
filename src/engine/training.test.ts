import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { readFileSync } from 'node:fs';
import { BASE_CATALOG } from './catalog';
import { applyAutopilotPreset, executeAnnualRoutine, runSmartYears, updateAnnualRoutineConfig } from './annualRoutine';
import { createCharacter, migrateCharacterState } from './engine';
import { planTrainingSession, trainingFeesThisYear, trainOnce } from './training';
import type { CharacterState, GameCatalog } from './types';

const catalog: GameCatalog = {
  ...BASE_CATALOG,
  activities: JSON.parse(readFileSync('public/data/activities.json', 'utf8')),
  forcePowers: JSON.parse(readFileSync('public/data/force_powers.json', 'utf8')),
};
const steady = () => 0.99;

function player(age = 20): CharacterState {
  const base = createCharacter(catalog, {
    name: 'Ari',
    startingAge: age,
    eraId: 'old_republic',
    factionId: 'galactic_republic',
    speciesId: 'human',
    forceSensitive: false,
  }, () => 0.5);
  return {
    ...base,
    credits: 5000,
    actionsRemaining: 3,
    stats: { health: 85, morale: 80, intellect: 25, combat: 10, charisma: 30 },
  };
}

describe('Training sessions', () => {
  it('previews without changing the save and spends one AP without running other tasks', () => {
    const original = player();
    const state = applyAutopilotPreset({
      ...original, stats: { ...original.stats, health: 35 },
    }, 'balanced');
    const snapshot = structuredClone(state);
    const session = planTrainingSession(state, catalog, 'intellect');
    assert.ok(session);
    assert.deepEqual(snapshot, state);
    const result = trainOnce(state, catalog, 'intellect', steady);
    assert.equal(result.step, session.name);
    assert.equal(result.state.age, state.age);
    assert.equal(result.state.actionsRemaining, 2);
    assert.equal(result.state.credits, state.credits - session.cost);
    assert.equal(result.state.stats.health, 35);
    assert.ok(result.state.stats.intellect > state.stats.intellect);
    assert.deepEqual(state, snapshot);
  });

  it('counts fees across single sessions, preset changes, saves and the remaining routine', () => {
    const state = updateAnnualRoutineConfig(player(), { autoTrainBudget: 250, autoTrainFocus: 'intellect' });
    const first = trainOnce(state, catalog, 'intellect', steady).state;
    assert.equal(trainingFeesThisYear(first), 250);
    assert.equal(first.activities_this_year?.act_holonet_study, 1);
    const saved = JSON.parse(JSON.stringify(applyAutopilotPreset(first, 'career')));
    const restored = migrateCharacterState(saved)!;
    assert.equal(restored.annualRoutine?.autoTrainBudget, 250);
    assert.equal(planTrainingSession(restored, catalog, 'intellect')?.cost, 0);
    const run = executeAnnualRoutine(restored, catalog, { autoTrainFocus: 'intellect' }, steady);
    assert.equal(run.state.actionsRemaining, 0);
    assert.equal(trainingFeesThisYear(run.state), 250);
    const next = { ...run.state, currentYear: run.state.currentYear + 1, actionsRemaining: 3, activities_this_year: {} };
    assert.equal(trainingFeesThisYear(next), 0);
    assert.equal(planTrainingSession(next, catalog, 'intellect')?.cost, 250);
  });

  it('keeps fixed training on target and lets Smart Goal find a skill available in childhood', () => {
    const child = player(0);
    assert.equal(planTrainingSession(child, catalog, 'combat'), null);
    assert.equal(trainOnce(child, catalog, 'combat').state, child);
    assert.equal(planTrainingSession(child, catalog, 'weakest')?.stat, 'intellect');
    assert.equal(planTrainingSession(child, catalog, 'force'), null);
    assert.equal(planTrainingSession(child, catalog, 'none'), null);
  });

  it('skips capped skills, gambling and underworld activities, even when affordable', () => {
    const state = player();
    assert.equal(planTrainingSession({
      ...state, stats: { ...state.stats, intellect: 100 },
    }, catalog, 'intellect'), null);
    const restricted = {
      ...catalog,
      activities: catalog.activities.filter((a) => a.gambling || a.category === 'underworld_heat')
        .map((a) => ({ ...a, required_service: null })),
      life: { ...catalog.life, activities: [] },
    };
    assert.ok(restricted.activities.length > 0);
    assert.equal(planTrainingSession(state, restricted, 'intellect'), null);
    assert.equal(planTrainingSession(state, restricted, 'combat'), null);
  });

  it('moves past learned powers and keeps the cost and damage of a failed roll', () => {
    const [learned, next] = catalog.forcePowers;
    const state = {
      ...player(), forceSensitive: true, forceLevel: 40, learnedForcePowerIds: [learned.id],
      actionsRemaining: 1,
    };
    assert.equal(planTrainingSession(state, catalog, 'force')?.id, next.id);
    const failed = executeAnnualRoutine(state, catalog, { autoTrainFocus: 'force' }, () => 0);
    assert.equal(failed.state.actionsRemaining, 0);
    assert.ok(failed.state.stats.health < state.stats.health);
    assert.match(failed.stepsExecuted[0], /setback/);
    assert.deepEqual(failed.state.learnedForcePowerIds, [learned.id]);
    const passed = trainOnce(state, catalog, 'force', steady);
    assert.deepEqual(passed.state.learnedForcePowerIds, [learned.id, next.id]);
    assert.equal(passed.state.actionsRemaining, 0);
    const allLearned = { ...state, learnedForcePowerIds: catalog.forcePowers.map((p) => p.id) };
    assert.equal(planTrainingSession(allLearned, catalog, 'force')?.stat, 'force');
  });
});

describe('Autopilot reports', () => {
  it('accounts for every completed year, resets the budget and keeps only the most recent run', () => {
    const state = updateAnnualRoutineConfig(player(), { autoTrainFocus: 'intellect', autoTrainBudget: 250 });
    const sim = runSmartYears(state, 3, catalog, steady);
    const report = sim.state.lastAutopilotRun!;
    assert.equal(sim.yearsAdvanced, 3, sim.stopReason);
    assert.equal(report.characterId, state.id);
    assert.deepEqual(report.years.map((y) => y.age), [21, 22, 23]);
    assert.deepEqual(report.years.map((y) => y.trainingFees), [250, 250, 250]);
    assert.equal(report.years.reduce((sum, y) => sum + y.creditDelta, 0), sim.state.credits - state.credits);
    assert.equal(report.years.reduce((sum, y) => sum + y.statDeltas.intellect, 0),
      sim.state.stats.intellect - state.stats.intellect);
    assert.equal(report.years.reduce((sum, y) => sum + y.steps.length, 0), sim.totalStepsExecuted);
    assert.equal(report.years[0].actionsSpent, state.actionsRemaining);
    const saved = migrateCharacterState(JSON.parse(JSON.stringify(sim.state)))!;
    assert.deepEqual(saved.lastAutopilotRun?.years, report.years);
    const second = runSmartYears(saved, 1, catalog, steady);
    assert.equal(second.state.lastAutopilotRun?.years.length, 1);
    assert.equal(second.state.lastAutopilotRun?.years[0].age, 24);
  });

  it('pauses when a pinned job becomes available and reports only elapsed years', () => {
    const state = player();
    state.pinnedCareerGoal = {
      jobId: 'archivist', title: 'Archivist', rankTier: 1, salary: 1000,
      factionId: state.factionId, eraId: state.eraId, minAge: 21, pinnedYear: state.currentYear,
    };
    const sim = runSmartYears(state, 5, catalog, steady);
    assert.equal(sim.stoppedEarly, true);
    assert.equal(sim.yearsAdvanced, 1, sim.stopReason);
    assert.equal(sim.state.lastAutopilotRun?.years.length, 1);
    assert.match(sim.state.lastAutopilotRun?.pauseReason ?? '', /Archivist/);
  });

  it('cannot spend AP, roll or advance through a pending decision', () => {
    const state = { ...player(), pendingEventId: 'choice' };
    const blocked = updateAnnualRoutineConfig(state, { stopOnEvent: false });
    const fail = () => assert.fail('Unexpected random roll');
    const sim = runSmartYears(blocked, 5, catalog, fail);
    assert.equal(sim.state, blocked);
    assert.equal(sim.yearsAdvanced, 0);
    assert.equal(sim.stoppedEarly, true);
    assert.equal(sim.state.lastAutopilotRun, undefined);
    assert.equal(trainOnce(blocked, catalog, 'intellect', fail).state, blocked);
  });
});
