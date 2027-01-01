import {doCareerOperation} from '../testing/careerProofFixture';
import test from 'node:test';
import assert from 'node:assert/strict';
import { createLocalFileFetcher } from '../testing/catalogFetcher';
import { BASE_CATALOG } from './catalog';
import {
  ageUpYear,
  applyForJob,
  checkEventChoiceAvailable,
  checkJobEligibility,
  checkPromotionEligibility,
  createCharacter,
  getTurnAdvisorHint,
  getEventById,
  hydrateCatalogForEra,
  promoteCharacter,
  resolveEventChoice,
} from './engine';
import {
  checkForcePathActionAccess,
  checkGearForgeAccess,
} from './ageAndRoleGates';

const JEDI_ERA_PROGRESSION_EXPECTATIONS: Array<{
  eraId: string;
  younglingId: string;
  padawanId: string;
}> = [
  { eraId: 'dawn_of_jedi', younglingId: 'doj_jedaii_youngling', padawanId: 'doj_jedaii_journeyer' },
  { eraId: 'great_hyperspace_war', younglingId: 'ghw_jedi_youngling', padawanId: 'ghw_jedi_padawan' },
  { eraId: 'mandalorian_wars', younglingId: 'mw_jedi_youngling', padawanId: 'mw_jedi_padawan' },
  { eraId: 'jedi_civil_war', younglingId: 'jcw_jedi_youngling', padawanId: 'jcw_jedi_padawan' },
  { eraId: 'old_republic', younglingId: 'or_jedi_tython_initiate', padawanId: 'or_jedi_padawan' },
  { eraId: 'new_sith_wars', younglingId: 'nsw_jedi_youngling', padawanId: 'nsw_jedi_padawan' },
  { eraId: 'high_republic', younglingId: 'hr_jedi_youngling', padawanId: 'hr_jedi_padawan' },
  { eraId: 'late_republic', younglingId: 'lr_jedi_youngling', padawanId: 'lr_jedi_padawan' },
  { eraId: 'clone_wars', younglingId: 'cw_jedi_youngling', padawanId: 'cw_jedi_padawan' },
  { eraId: 'new_republic', younglingId: 'nr_jedi_ossus_initiate', padawanId: 'nr_jedi_padawan' },
  { eraId: 'new_jedi_order', younglingId: 'njo_jedi_youngling', padawanId: 'njo_jedi_padawan' },
  { eraId: 'legacy_era', younglingId: 'leg_jedi_youngling', padawanId: 'leg_jedi_padawan' },
];

test('All 12 Jedi eras support Youngling induction at Age 4 and Padawan promotion at Age 12', async () => {
  const fetcher = createLocalFileFetcher();

  for (const { eraId, younglingId, padawanId } of JEDI_ERA_PROGRESSION_EXPECTATIONS) {
    const catalog = await hydrateCatalogForEra(BASE_CATALOG, eraId, { fetcher });
    const younglingJob = catalog.jobs.find((j) => j.id === younglingId);
    const padawanJob = catalog.jobs.find((j) => j.id === padawanId);

    assert.ok(younglingJob, `Expected Youngling job ${younglingId} in ${eraId}`);
    assert.ok(padawanJob, `Expected Padawan job ${padawanId} in ${eraId}`);
    assert.equal(younglingJob.rankTier, 1, `${younglingId} must be Tier 1`);
    assert.equal(younglingJob.requirements.minAge, 4, `${younglingId} must have minAge 4`);
    assert.equal(padawanJob.rankTier, 2, `${padawanId} must be Tier 2`);
    assert.equal(padawanJob.requirements.minAge, 12, `${padawanId} must have minAge 12`);
    assert.equal(
      younglingJob.promotionPath?.nextJobId,
      padawanId,
      `${younglingId} must promote directly to ${padawanId}`
    );

    // Age 3 Force-sensitive child cannot join yet
    const childAt3 = {
      ...createCharacter(
        catalog,
        {
          name: `Test Youngling ${eraId}`,
          eraId,
          speciesId: 'human',
          startingAge: 3,
          forceSensitive: true,
        },
        () => 0.4
      ),
      forceSensitive: true,
      forceLevel: 12,
      forceAlignment: 15,
    };
    const eligAt3 = checkJobEligibility(childAt3, younglingJob, catalog);
    assert.equal(eligAt3.eligible, false, `${eraId}: Age 3 should be too young for Youngling`);

    // Age 4 Force-sensitive child CAN join Youngling immediately
    const childAt4 = { ...childAt3, age: 4 };
    const eligAt4 = checkJobEligibility(childAt4, younglingJob, catalog);
    assert.equal(
      eligAt4.eligible,
      true,
      `${eraId}: Age 4 Force-sensitive child should qualify for Youngling (reasons: ${eligAt4.reasons.join(', ')})`
    );
    const joined = applyForJob(childAt4, younglingJob.id, catalog);
    assert.equal(joined.success, true, `${eraId}: applyForJob should succeed at Age 4`);
    assert.equal(joined.state.currentJobId, younglingJob.id);
    assert.equal(joined.state.forcePathState?.jediOrderTitle, 'Youngling');

    // At Age 11 with strong stats and years served, Padawan promotion is STILL gated until Age 12
    const trainedAt11 = {
      ...joined.state,
      age: 11,
      currentYear: joined.state.currentYear + 7,
      yearsInCurrentJob: 7,
      forceLevel: 45,
      factionRep: { ...joined.state.factionRep, jedi_order: 40 },
      stats: { ...joined.state.stats, intellect: 45, combat: 45 },
    };
    const promoAt11 = checkPromotionEligibility(trainedAt11, catalog, padawanJob.id);
    assert.equal(
      promoAt11.eligible,
      false,
      `${eraId}: Padawan promotion must be blocked before Age 12`
    );
    assert.ok(
      promoAt11.reasons.some((r) => r.includes('Age 12')),
      `${eraId}: Age 11 block reason should cite Age 12+`
    );

    // At Age 12, promotion to Padawan succeeds cleanly and updates Jedi Order title
    const drilledAt11=doCareerOperation(trainedAt11,catalog);
    const trainedAt12 = { ...drilledAt11, age: 12, currentYear: trainedAt11.currentYear+1, yearsInCurrentJob: 8 };
    const promoAt12 = checkPromotionEligibility(trainedAt12, catalog, padawanJob.id);
    assert.equal(
      promoAt12.eligible,
      true,
      `${eraId}: Age 12 Youngling should be eligible for Padawan (reasons: ${promoAt12.reasons.join(', ')})`
    );
    const promoted = promoteCharacter(trainedAt12, catalog, padawanJob.id);
    assert.equal(promoted.success, true, `${eraId}: promoteCharacter to Padawan must succeed`);
    assert.equal(promoted.state.currentJobId, padawanJob.id);
    assert.equal(promoted.state.forcePathState?.jediOrderTitle, 'Padawan');
  }
});

test('Organic Age 4 to Age 12 Jedi playthrough in High Republic unlocks Turn Advisor hint, Padawan promotion, Gathering lightsaber forge, and early Jedi trials', async () => {
  const catalog = await hydrateCatalogForEra(BASE_CATALOG, 'high_republic', {
    fetcher: createLocalFileFetcher(),
  });

  let state = {
    ...createCharacter(
      catalog,
      {
        name: 'Vernestra Initiate',
        eraId: 'high_republic',
        speciesId: 'togruta',
        startingAge: 4,
        forceSensitive: true,
      },
      () => 0.45
    ),
    forceSensitive: true,
    forceAlignment: 20,
  };

  // Turn Advisor points a 4-year-old Force-sensitive toward Jedi Temple induction
  const hint = getTurnAdvisorHint(state, catalog);
  assert.ok(hint, 'Should provide an advisor hint at Age 4');
  assert.equal(hint?.targetTab, 'career');
  assert.ok(hint?.title.includes('Jedi Temple Induction'));

  // Join Temple Youngling at Age 4
  const joined = applyForJob(state, 'hr_jedi_youngling', catalog);
  assert.equal(joined.success, true);
  state = joined.state;
  assert.equal(state.forcePathState?.jediOrderTitle, 'Youngling');

  // Cannot forge Gathering lightsaber or attempt Jedi trials before Age 12
  assert.equal(checkGearForgeAccess(state).allowed, false);
  assert.equal(checkForcePathActionAccess(state, 'attempt_jedi_trial').allowed, false);

  // Train organically year-by-year from Age 4 to Age 12 (resolving any interactive events).
  const acknowledgeYounglingEvent=()=>{
    if (state.pendingEventId) {
      const ev =
        getEventById(catalog, state.pendingEventId, state) ??
        (state.pendingProceduralEvent?.id === state.pendingEventId
          ? state.pendingProceduralEvent
          : undefined);
      const choiceId = ev?.choices.find(c=>checkEventChoiceAvailable(state,c,catalog,ev).eligible)?.id;
      if (choiceId) {
        const result=resolveEventChoice(state, choiceId, catalog, () => 0.5);
        assert.ok(result.success,result.message);
        state = result.state;
      } else if(ev) {
        const result=resolveEventChoice(state,'age_safe_observe',catalog,()=>0.5);
        assert.ok(result.success,result.message);
        state=result.state;
      } else {
        assert.fail('Expected an available pending event definition');
      }
    }
  };
  for (let yr = 0; yr < 8; yr += 1) {
    acknowledgeYounglingEvent();
    state=doCareerOperation(state,catalog);
    state = ageUpYear(state, catalog, () => 0.55);
  }
  // The age-12 annual roll may present one last mandatory guardian event.
  acknowledgeYounglingEvent();
  assert.equal(state.age, 12);
  assert.equal(state.currentJobId, 'hr_jedi_youngling');

  // Natural Youngling annualStatGrowth should qualify for Padawan at Age 12
  const promoCheck = checkPromotionEligibility(state, catalog, 'hr_jedi_padawan');
  assert.equal(
    promoCheck.eligible,
    true,
    `Expected organic Age 4->12 Youngling to qualify for Padawan (reasons: ${promoCheck.reasons.join(', ')})`
  );

  const promoted = promoteCharacter(state, catalog, 'hr_jedi_padawan');
  assert.equal(promoted.success, true);
  state = promoted.state;
  assert.equal(state.currentJobId, 'hr_jedi_padawan');
  assert.equal(state.forcePathState?.jediOrderTitle, 'Padawan');

  // At Age 12 as a Jedi Padawan, The Gathering lightsaber forge and Padawan Jedi Trials unlock
  assert.equal(checkGearForgeAccess(state).allowed, true);
  assert.equal(checkForcePathActionAccess(state, 'attempt_jedi_trial').allowed, true);
});

test('A Force-sensitive 12-year-old who meets Padawan thresholds can also directly join as a Tier II Jedi Padawan', async () => {
  const catalog = await hydrateCatalogForEra(BASE_CATALOG, 'clone_wars', {
    fetcher: createLocalFileFetcher(),
  });
  const padawanJob = catalog.jobs.find((j) => j.id === 'cw_jedi_padawan');
  assert.ok(padawanJob);

  const teen12 = {
    ...createCharacter(
      catalog,
      {
        name: 'Late Initiate',
        eraId: 'clone_wars',
        speciesId: 'human',
        startingAge: 12,
        forceSensitive: true,
      },
      () => 0.5
    ),
    forceSensitive: true,
    forceLevel: 28,
    forceAlignment: 25,
    factionRep: { jedi_order: 15 },
    stats: { health: 85, morale: 85, intellect: 28, combat: 26, charisma: 25 },
  };

  const elig = checkJobEligibility(teen12, padawanJob, catalog);
  assert.equal(elig.eligible, true, `Direct Age 12 Padawan entry failed: ${elig.reasons.join(', ')}`);

  const applied = applyForJob(teen12, padawanJob.id, catalog);
  assert.equal(applied.success, true);
  assert.equal(applied.state.currentJobId, 'cw_jedi_padawan');
  assert.equal(applied.state.forcePathState?.jediOrderTitle, 'Padawan');
});
