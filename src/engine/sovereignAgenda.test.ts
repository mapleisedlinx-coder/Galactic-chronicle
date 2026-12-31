import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { BASE_CATALOG } from './catalog';
import {
  createCharacter,
  executeRegimeStabilityAction,
  getSovereignStabilityBand,
  getYearlySovereignAgenda,
  readSovereignAgendaState,
  resolveYearlySovereignAgenda,
} from './engine';
import { computeTabBadges } from './navigation';
import type { GameCatalog } from './types';

const TEST_CATALOG: GameCatalog = {
  ...BASE_CATALOG,
  planets: JSON.parse(readFileSync('public/data/planets.json', 'utf8')),
  jobs: JSON.parse(readFileSync('public/data/jobs_clone_wars.json', 'utf8')),
};

function makeHighTierSovereign(tier: number) {
  const job =
    TEST_CATALOG.jobs.find((j) => (j.rankTier ?? 0) === tier) ??
    TEST_CATALOG.jobs.find((j) => (j.rankTier ?? 0) >= tier);
  assert.ok(job, `Expected a catalog job at tier ${tier}`);
  const era = TEST_CATALOG.eras.find((e) => e.id === job.era[0]) ?? TEST_CATALOG.eras[0];
  const base = createCharacter(TEST_CATALOG, {
    name: 'Orson Tarkin',
    speciesId: era.speciesPool[0].id,
    eraId: era.id,
    homeworld: 'Eriadu',
    factionId: job.faction,
  });
  return {
    ...base,
    age: 46,
    credits: 80000,
    currentJobId: job.id,
    factionId: job.faction,
    highestRankTier: Math.max(base.highestRankTier ?? 1, job.rankTier ?? tier),
    careerHistory:[{jobId:job.id,title:job.title,factionId:job.faction,rankTier:job.rankTier,startYear:base.currentYear,endYear:null,yearsServed:0}],
  };
}

test('Yearly Sovereign Agenda stays locked below Tier 10 and unlocks at Tier 10+', () => {
  const lowJob = TEST_CATALOG.jobs.find((j) => (j.rankTier ?? 0) === 4);
  assert.ok(lowJob);
  const era = TEST_CATALOG.eras.find((e) => e.id === lowJob.era[0]) ?? TEST_CATALOG.eras[0];
  const base = createCharacter(TEST_CATALOG, {
    name: 'Kaelen Vos',
    speciesId: era.speciesPool[0].id,
    eraId: era.id,
    homeworld: 'Corellia',
    factionId: lowJob.faction,
  });
  const lockedSnap = getYearlySovereignAgenda(
    { ...base, age: 30, currentJobId: lowJob.id, factionId: lowJob.faction },
    TEST_CATALOG
  );
  assert.equal(lockedSnap.unlocked, false);
  assert.equal(lockedSnap.agenda, null);
  assert.ok(lockedSnap.unlockReason?.includes('Tier X'));

  const sovereign = makeHighTierSovereign(15);
  const unlockedSnap = getYearlySovereignAgenda(sovereign, TEST_CATALOG);
  assert.equal(unlockedSnap.unlocked, true);
  assert.equal(unlockedSnap.resolvedThisYear, false);
  assert.ok(unlockedSnap.agenda);
  assert.equal(unlockedSnap.agenda.choices.length, 3);
  assert.ok(
    unlockedSnap.agenda.choices.some((c) => c.creditDelta >= 0),
    'Every agenda should offer an option with no upfront credit cost'
  );
});

test('Resolving a Yearly Sovereign Agenda mutates stability, credits, and chronicle and blocks duplicate same-year enactment', () => {
  const sovereign = makeHighTierSovereign(15);
  const before = getYearlySovereignAgenda(sovereign, TEST_CATALOG);
  assert.ok(before.agenda);

  const chosen = before.agenda.choices[0];
  const res = resolveYearlySovereignAgenda(sovereign, TEST_CATALOG, chosen.id);
  assert.equal(res.success, true);
  assert.equal(res.stabilityDelta, chosen.stabilityDelta);
  assert.equal(res.state.credits, sovereign.credits + chosen.creditDelta);
  assert.equal(
    res.state.sovereignAgenda?.stabilityScore,
    Math.min(100, Math.max(0, before.stabilityScore + chosen.stabilityDelta))
  );
  assert.equal(res.state.sovereignAgenda?.resolvedYear, sovereign.currentYear);
  assert.equal(res.state.sovereignAgenda?.history.length, 1);
  assert.ok(res.state.chronicle[0]?.title.startsWith('Sovereign Agenda:'));

  // Second enactment in the same year is rejected cleanly
  const dup = resolveYearlySovereignAgenda(res.state, TEST_CATALOG, before.agenda.choices[1].id);
  assert.equal(dup.success, false);

  // Next year unlocks a fresh agenda that does not immediately repeat last year's agenda
  const nextYearState = {
    ...res.state,
    currentYear: res.state.currentYear + 1,
    age: res.state.age + 1,
  };
  const nextSnap = getYearlySovereignAgenda(nextYearState, TEST_CATALOG);
  assert.equal(nextSnap.unlocked, true);
  assert.equal(nextSnap.resolvedThisYear, false);
  assert.ok(nextSnap.agenda);
  assert.notEqual(nextSnap.agenda.id, before.agenda.id);
});

test('Low stability (<40) triggers an emergency Stability Crisis agenda and Fortify Sector boosts stability', () => {
  const sovereign = makeHighTierSovereign(15);
  const strainedState = {
    ...sovereign,
    sovereignAgenda: {
      stabilityScore: 28,
      resolvedYear: null,
      resolvedAgendaId: null,
      resolvedChoiceId: null,
      resolvedOutcomeSummary: null,
      stableYearsStreak: 0,
      history: [],
    },
  };

  const snap = getYearlySovereignAgenda(strainedState, TEST_CATALOG);
  assert.equal(snap.stabilityBand.id, 'crisis');
  assert.equal(snap.stabilityBand.label, 'Crisis');
  assert.equal(snap.agenda?.isEmergency, true);

  const fortified = executeRegimeStabilityAction(strainedState, TEST_CATALOG);
  assert.equal(fortified.success, true);
  assert.equal(fortified.state.sovereignAgenda?.stabilityScore, 36);
  assert.equal(getSovereignStabilityBand(36).id, 'strained');
});

test('readSovereignAgendaState restores valid saves and rejects malformed payloads', () => {
  assert.equal(readSovereignAgendaState(null), undefined);
  assert.equal(readSovereignAgendaState({ stabilityScore: 'bad' }), undefined);
  const restored = readSovereignAgendaState({
    stabilityScore: 142,
    resolvedYear: -19,
    resolvedAgendaId: 'senate_budget_accord',
    resolvedChoiceId: 'balanced_compromise',
    resolvedOutcomeSummary: 'Brokered compromise',
    stableYearsStreak: 4,
    history: [
      {
        year: -19,
        age: 46,
        agendaId: 'senate_budget_accord',
        agendaTitle: 'Galactic Treasury Appropriation',
        choiceId: 'balanced_compromise',
        choiceLabel: 'Broker Split Committee Bill',
        stabilityDelta: 6,
        outcomeSummary: 'Brokered compromise',
      },
    ],
  });
  assert.ok(restored);
  assert.equal(restored.stabilityScore, 100);
  assert.equal(restored.stableYearsStreak, 4);
  assert.equal(restored.history.length, 1);
});

test('computeTabBadges surfaces unresolved Yearly Sovereign Agenda on Career tab and clears it once resolved', () => {
  const sovereign = makeHighTierSovereign(15);
  const badgesBefore = computeTabBadges(sovereign, TEST_CATALOG, null);
  assert.ok(
    badgesBefore.path.reasons.some((r) => r.includes('Sovereign Agenda')),
    `Expected Career badge reasons to mention Sovereign Agenda, got: ${badgesBefore.path.reasons.join(', ')}`
  );
  assert.equal(badgesBefore.path.alert, true);

  const snap = getYearlySovereignAgenda(sovereign, TEST_CATALOG);
  assert.ok(snap.agenda);
  const resolved = resolveYearlySovereignAgenda(sovereign, TEST_CATALOG, snap.agenda.choices[1].id);
  assert.equal(resolved.success, true);

  const badgesAfter = computeTabBadges(resolved.state, TEST_CATALOG, null);
  assert.equal(
    badgesAfter.path.reasons.some((r) => r.includes('Sovereign Agenda')),
    false
  );
});
