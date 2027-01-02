import {doCareerOperation,withFixtureTenure} from '../testing/careerProofFixture';
import assert from 'node:assert/strict';
import test from 'node:test';
import { applyForJob, createCharacter, migrateCharacterState } from './engine';
import { buildCatalogForEra } from './testCatalog';
import {
  WORKPLACE_ARCS,
  claimWorkplaceConsequence,
  conductPromotionReview,
  getPromotionReviewSummary,
  getWorkplaceRoster,
  isWorkplaceConsequenceReady,
  meetWorkplaceTeam,
  performWorkplaceAction,
  resolveWorkplaceArcChoice,
  sanitizeWorkplaceState,
  startWorkplaceArc,
  tickWorkplaceYear,
} from './workplaceStories';

function makeEmployedAdult() {
  const catalog = buildCatalogForEra('age_of_rebellion');
  const base = createCharacter(catalog, {
    name: 'Kaelen Voss',
    eraId: 'age_of_rebellion',
    speciesId: 'human',
    factionId: 'rebel_alliance',
    homeworld: 'Coruscant',
    startingAge: 22,
  });
  const job =
    catalog.jobs.find(
      (j) => j.faction === 'rebel_alliance' && j.rankTier === 1 && j.promotionPath?.nextJobId
    ) ?? catalog.jobs.find((j) => j.rankTier === 1 && j.promotionPath?.nextJobId)!;
  const hired = applyForJob(
    {
      ...base,
      stats: { ...base.stats, intellect: 65, combat: 65, charisma: 68, health: 90, morale: 80 },
    },
    job.id,
    catalog
  );
  assert.equal(hired.success, true, 'test helper should hire into tier-1 job');
  return { catalog, job, state: { ...hired.state, actionsRemaining: 4 } };
}

test('meetWorkplaceTeam populates Boss, Coworker, and Rival once without duplicating', () => {
  const { catalog, state } = makeEmployedAdult();
  const cleared = {
    ...state,
    relationships: state.relationships.filter(
      (r) => r.role !== 'Boss' && r.role !== 'Coworker' && r.role !== 'Rival'
    ),
  };
  assert.equal(getWorkplaceRoster(cleared).teamCount, 0);

  const met = meetWorkplaceTeam(cleared, catalog);
  assert.equal(met.success, true);
  assert.equal(getWorkplaceRoster(met.state).teamCount, 3);

  const again = meetWorkplaceTeam(met.state, catalog);
  assert.equal(again.success, false);
});

test('performWorkplaceAction supports back_team and negotiate_raise with annual cooldowns', () => {
  const { catalog, state } = makeEmployedAdult();
  const met = meetWorkplaceTeam(state, catalog).state;

  const backed = performWorkplaceAction(met, catalog, 'back_team');
  assert.equal(backed.success, true);
  assert.ok((backed.state.promotionMerit ?? 0) >= (met.promotionMerit ?? 0) + 10);
  assert.equal(performWorkplaceAction(backed.state, catalog, 'back_team').success, false);

  // Guaranteed win RNG (0.01) grants permanent raise + retroactive lump sum
  const raised = performWorkplaceAction(backed.state, catalog, 'negotiate_raise', () => 0.01);
  assert.equal(raised.success, true);
  assert.ok((raised.state.workplace?.salaryBonusPct ?? 0) >= 4);
  assert.ok(raised.state.credits > backed.state.credits);
  assert.equal(performWorkplaceAction(raised.state, catalog, 'negotiate_raise', () => 0.01).success, false);

  // Deferred raise path on next year (RNG 0.99) logs +4 merit without crashing
  const nextYear = { ...raised.state, currentYear: raised.state.currentYear + 1, actionsRemaining: 3 };
  const deferred = performWorkplaceAction(nextYear, catalog, 'negotiate_raise', () => 0.99);
  assert.equal(deferred.success, true);
  assert.equal(deferred.state.workplace?.salaryBonusPct, raised.state.workplace?.salaryBonusPct);
});

test('workplace multi-beat arc progresses from decision to next-year fallout, memory, and annual raise payout', () => {
  const { catalog, job, state } = makeEmployedAdult();
  const started = startWorkplaceArc(state, catalog);
  assert.equal(started.success, true);
  assert.equal(started.state.workplace?.activeArc?.stage, 'decide');

  const arcId = started.state.workplace!.activeArc!.id;
  assert.ok(Object.hasOwn(WORKPLACE_ARCS, arcId));

  const decided = resolveWorkplaceArcChoice(started.state, catalog, 'collaborate');
  assert.equal(decided.success, true);
  assert.equal(decided.state.workplace?.activeArc?.stage, 'consequence');
  assert.equal(isWorkplaceConsequenceReady(decided.state), false);
  assert.equal(claimWorkplaceConsequence(decided.state, catalog).success, false);

  // Advance one year -> tickWorkplaceYear announces follow-up
  const nextYearState = tickWorkplaceYear(
    { ...decided.state, currentYear: decided.state.currentYear + 1, age: decided.state.age + 1 },
    catalog
  );
  assert.equal(isWorkplaceConsequenceReady(nextYearState), true);
  assert.ok(nextYearState.chronicle.some((e) => e.id.startsWith('workplace_due_')));

  const resolved = claimWorkplaceConsequence(nextYearState, catalog);
  assert.equal(resolved.success, true);
  assert.equal(resolved.state.workplace?.activeArc, null);
  assert.ok(resolved.state.workplace?.completedArcIds.includes(arcId));
  assert.equal(resolved.state.workplace?.memories.length, 1);
  assert.ok((resolved.state.workplace?.salaryBonusPct ?? 0) > 0);

  // Following year pays out negotiated salary bonus automatically once per year
  const beforePay = resolved.state.credits;
  const expectedBonus = Math.round(job.salary * ((resolved.state.workplace?.salaryBonusPct ?? 0) / 100));
  const paidYear = tickWorkplaceYear(
    { ...resolved.state, currentYear: resolved.state.currentYear + 1, age: resolved.state.age + 1 },
    catalog
  );
  assert.equal(paidYear.credits, beforePay + expectedBonus);
  // Idempotent on repeat tick in same year
  assert.equal(tickWorkplaceYear(paidYear, catalog).credits, paidYear.credits);
});

test('interactive promotion review evaluates requirements and applies chosen review approach', () => {
  const { catalog, state } = makeEmployedAdult();
  const notReady = getPromotionReviewSummary(state, catalog);
  assert.equal(notReady.eligible, false);
  assert.ok(notReady.checks.length > 0);

  const passive = withFixtureTenure({
    ...meetWorkplaceTeam(state, catalog).state,
    yearsInCurrentJob: 5,
    promotionMerit: 95,
    stats: { ...state.stats, intellect: 85, combat: 85, charisma: 85, health: 90, morale: 85 },
  });
  assert.equal(getPromotionReviewSummary(passive,catalog).eligible,false,'A workplace review cannot replace earned appointment work');
  const readyState=doCareerOperation(passive,catalog);
  const readySummary = getPromotionReviewSummary(readyState, catalog);
  assert.equal(readySummary.eligible, true);
  assert.ok(readySummary.nextJob);

  // This authored courier-to-pilot promotion changes the actual employer
  // specialty. The old civic supervisor cannot award flight pay terms.
  const optional=readySummary.approaches.find(a=>a.id==='negotiate')!;
  assert.match(optional.lock??'',/changes employer/i);
  assert.equal(conductPromotionReview(readyState,catalog,'negotiate',readySummary.nextJob!.id,undefined,()=>{throw Error('unavailable review drew RNG');},optional.ticket).state,readyState);
  const ordinary=readySummary.approaches.find(a=>a.id==='record')!;
  const promoted = conductPromotionReview(readyState,catalog,'record',readySummary.nextJob!.id,undefined,()=>.05,ordinary.ticket);
  assert.equal(promoted.success, true);
  assert.equal(promoted.state.currentJobId, readySummary.nextJob!.id);
  assert.equal(promoted.state.apexPromotionProof,undefined);
  assert.equal(promoted.state.workplace?.reviewsPassed, 1);
  assert.equal(promoted.state.workplace?.salaryBonusPct ?? 0,0);
  assert.ok(promoted.state.chronicle.some((e) => e.id.startsWith('workplace_review_')));
});

test('sanitizeWorkplaceState and migrateCharacterState safely restore workplace data and reject malformed values', () => {
  const { state } = makeEmployedAdult();
  assert.equal(sanitizeWorkplaceState(null), undefined);
  const cleaned = sanitizeWorkplaceState({
    salaryBonusPct: 999,
    completedArcIds: ['credit_theft', 'invalid_arc'],
    memories: [{ id: 'credit_theft', title: 'Test', year: 0, age: 22, jobTitle: 'Pilot', outcome: 'Won', reputationTag: 'Team Player' }],
    reviewsPassed: 2,
  });
  assert.equal(cleaned?.salaryBonusPct, 30);
  assert.deepEqual(cleaned?.completedArcIds, ['credit_theft']);
  assert.equal(cleaned?.reviewsPassed, 2);

  const migrated = migrateCharacterState({ ...state, workplace: cleaned });
  assert.equal(migrated?.workplace?.salaryBonusPct, 30);
  assert.equal(migrated?.workplace?.reviewsPassed, 2);
});
