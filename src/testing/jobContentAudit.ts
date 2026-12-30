// Shared all-era duty catalog audit. Run from the hydrated engine catalog pass
// so each real job's duty list is generated just once for the catalog assertions.
// Functional reward/age/role tests remain in their original suites.
import assert from 'node:assert/strict';
import { BASE_CATALOG, TOTAL_PLAYABLE_JOBS } from '../engine/catalog';
import { buildCatalogForEra } from '../engine/testCatalog';
import { createCharacter, getAvailableJobOperations } from '../engine/engine';
import { checkJobMinigameEligibility } from '../engine/catalogIndex';
import { getMeritSpecialty } from '../engine/simulation/jobMeritProfiles';
import { getJobMinimumAge } from '../engine/ageAndRoleGates';
import { SCENARIO_TYPES, getScenarioBriefing } from '../engine/minigameScenarios';
import { arcade } from '../engine/arcade';
import type { GameCatalog, JobData, JobMinigameDef } from '../engine/types';

export function newJobContentAudit() {
  // Preserve both original eligibility fixtures: actual job-specific sensitivity
  // and the separately Force-sensitive scenario fixture with four actions.
  const fixtureCatalog = buildCatalogForEra('clone_wars');
  const meritBase = createCharacter(fixtureCatalog, { name: 'Merit QA', startingAge: 35, eraId: 'clone_wars', factionId: 'galactic_republic' }, () => .5);
  const scenarioBase = createCharacter(fixtureCatalog, { name: 'Scenario QA', startingAge: 35, eraId: 'clone_wars', factionId: 'galactic_republic' }, () => .5);
  const ids = new Set<string>(), specialties = new Set<string>(), kinds = new Set<string>();
  const authoredTypes = new Set(Object.values(BASE_CATALOG.minigames.jobArchetypes).flat().map(m => m.type));
  let count = 0, minigames = 0, tierOne = 0;

  function check(job: JobData, catalog: GameCatalog, eraId: string, category: string, games: JobMinigameDef[]) {
    const minAge = getJobMinimumAge(job);
    const state = { ...meritBase, currentJobId: job.id, eraId, factionId: job.faction, age: Math.max(minAge, 4), actionsRemaining: 10, pendingEventId: null, pendingTransitionId: null, pendingCareerMilestoneId: null, forceSensitive: Boolean(job.requirements.force?.requiredSensitive || job.requirements.force_sensitivity), promotionMerit: 0 };
    const specialty = getMeritSpecialty(job, category);
    const ops = getAvailableJobOperations(state, catalog);
    assert.equal(ops.length, 3, job.id);
    // The rank-band count is checked exactly once in engine.test's hydrated pass.
    assert.equal(new Set(games.map(g => g.type)).size, games.length, job.id);
    specialties.add(specialty);
    for (const op of ops) {
      assert.ok(op.id.startsWith(job.id+'__op_'), op.id);
      assert.ok(!ids.has(op.id), op.id); ids.add(op.id);
      assert.ok(op.meritReward > 0 && op.subtitle.length > 10, op.id);
    }
    for (const mg of games) {
      assert.ok(authoredTypes.has(mg.type), mg.id);
      // The original separate scenario-only ID set is a subset of this
      // catalog-wide set tracking both operations and games.
      assert.ok(!ids.has(mg.id), mg.id); ids.add(mg.id);
      assert.equal(mg.jobId, job.id);
      assert.ok(mg.title.includes(job.title), mg.id);
      assert.ok(mg.subtitle.includes(job.title), mg.id);
      const actual = mg.scenario ? getScenarioBriefing(mg.scenario) : arcade[mg.type];
      assert.ok(mg.subtitle.includes(actual.goal), mg.id);
      if (mg.scenario) {
        kinds.add(mg.scenario.kind);
        assert.equal(SCENARIO_TYPES[mg.scenario.kind], mg.type);
        assert.equal(mg.scenario.specialty, specialty);
        assert.ok(mg.title.includes(mg.scenario.label));
      }
      if (mg.type === 'shield_frequency_defense') assert.ok(['infantry','recon','navy','pilot','force','jedi','sith','mandalorian'].includes(specialty), mg.id);
      if (mg.type === 'tractor_escape') assert.ok(['navy','pilot','bounty','smuggling'].includes(specialty), mg.id);
      if (mg.type === 'cargo_smuggle' && !['syndicate','smuggling','bounty'].includes(specialty)) assert.equal(mg.scenario?.kind, 'legal_cargo', mg.id);
      if (specialty === 'smuggling' && minAge < 18) {
        assert.ok(!['smuggler_run','tractor_escape','laser_vault_heist'].includes(mg.type), mg.id);
        if (mg.type === 'cargo_smuggle') assert.equal(mg.scenario?.kind, 'legal_cargo', mg.id);
      }
      if (mg.type === 'bounty_tracking' && specialty !== 'bounty') assert.equal(mg.scenario?.kind, 'radar_search', mg.id);
      if (mg.type === 'diplomacy_senate' && !['diplomacy','governance'].includes(specialty)) assert.equal(mg.scenario?.kind, 'professional_negotiation', mg.id);
      if (mg.type === 'hyperwave_intercept' && !['recon','intelligence','navy','pilot','infantry','smuggling','syndicate','bounty'].includes(specialty)) assert.equal(mg.scenario?.kind, 'signal_reception', mg.id);
    }
    if (job.rankTier === 1) {
      tierOne++;
      assert.equal(games.filter(g => checkJobMinigameEligibility(state, g, catalog).eligible).length, 3, job.id);
      const scenarioState = { ...scenarioBase, eraId, currentJobId: job.id, factionId: job.faction, age: minAge, forceSensitive: true, actionsRemaining: 4, pendingEventId: null, pendingTransitionId: null, pendingCareerMilestoneId: null };
      assert.ok(games.every(mg => checkJobMinigameEligibility(scenarioState, mg, catalog).eligible), job.id);
    }
    minigames += games.length; count++;
  }

  function finish() {
    assert.equal(count, TOTAL_PLAYABLE_JOBS);
    assert.equal(count, 12652);
    assert.equal(minigames, 62670);
    assert.ok(specialties.size >= 20);
    assert.deepEqual([...kinds].sort(), Object.keys(SCENARIO_TYPES).sort());
    console.log(`Audited ${count} jobs, ${tierOne} Tier 1 jobs, ${specialties.size} specialties, ${minigames} duty games and ${count*3} field operations.`);
    console.log(`Validated ${count} jobs and ${minigames} title/objective bindings across ${kinds.size} actual playable variants.`);
  }

  return { check, finish };
}
