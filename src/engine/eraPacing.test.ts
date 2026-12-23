import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { getEraPacingGuidance, getDeadEndEraAftermathMilestone } from './simulation/eraPacing';
import { CRISIS_QUIET_PERIOD_YEARS, stepAnnualGalacticCrises } from './galacticCrises';
import { accidentRisk } from './infiniteLives';
import { calculateAnnualTaxAndInterest, getUniversalCreditRiskEvents } from './creditSinks';
import { annualRates } from './simulation/annualEconomy';
import { getTrackTenureAndMeritTargets } from './simulation/promotionTracks';
import { createCharacter } from './engine';
import { BASE_CATALOG } from './catalog';
import { buildCatalogForEra } from './testCatalog';
import type { CharacterState, JobData } from './types';

const TEST_ERA = BASE_CATALOG.eras[0];
const TEST_CATALOG = buildCatalogForEra(TEST_ERA.id);

function makeState(overrides: Partial<CharacterState> = {}): CharacterState {
  const base = createCharacter(
    TEST_CATALOG,
    {
      name: 'Tester',
      gender: 'female',
      eraId: TEST_ERA.id,
      speciesId: TEST_ERA.speciesPool[0].id,
      homeworld: TEST_ERA.speciesPool[0].homeworlds[0],
      factionId: TEST_ERA.defaultFactionId,
      sandboxRules: { difficulty: 'standard', startingAge: 0 },
    },
    () => 0.5
  );
  return { ...base, ...overrides };
}

describe('era pacing guidance and dead-end aftermath milestones', () => {
  it('flags short eras (<= 4 yr) for Age 18 start and compact eras (<= 10 yr) for Age 12-18', () => {
    const veryShort = getEraPacingGuidance({
      id: 'rise_of_first_order',
      name: 'Rise of the First Order',
      startYear: 34,
      endYear: 35,
      nextEraId: 'new_jedi_order',
    });
    assert.equal(veryShort.isShortEra, true);
    assert.equal(veryShort.recommendedStartingAge, 18);
    assert.ok(veryShort.badgeText?.includes('Age 18'));

    const compact = getEraPacingGuidance({
      id: 'clone_wars',
      name: 'Clone Wars',
      startYear: -22,
      endYear: -19,
      nextEraId: 'reign_of_empire',
    });
    assert.equal(compact.isShortEra, true);
    assert.equal(compact.recommendedStartingAge, 18);

    const midCompact = getEraPacingGuidance({
      id: 'jedi_civil_war',
      name: 'Jedi Civil War',
      startYear: -3959,
      endYear: -3951,
      nextEraId: null,
    });
    assert.equal(midCompact.isShortEra, true);
    assert.equal(midCompact.isDeadEndEra, true);
    assert.ok(midCompact.badgeText?.includes('Age 12–18'));

    const longEra = getEraPacingGuidance({
      id: 'high_republic',
      name: 'High Republic',
      startYear: -300,
      endYear: -200,
      nextEraId: null,
    });
    assert.equal(longEra.isShortEra, false);
    assert.equal(longEra.isDeadEndEra, true);
    assert.equal(longEra.noteText, null);
  });

  it('emits deterministic aftermath chapters every 12 years past endYear for dead-end eras up to 6', () => {
    const era = { id: 'legacy_era', name: 'Legacy Era', endYear: 138, nextEraId: null };
    assert.equal(getDeadEndEraAftermathMilestone(era, 145, 25, [], false), null);
    assert.equal(getDeadEndEraAftermathMilestone(era, 150, 30, [], true), null);

    const first = getDeadEndEraAftermathMilestone(era, 150, 30, [], false);
    assert.ok(first);
    assert.equal(first.key, 'legacy_era:aftermath:1');
    assert.equal(getDeadEndEraAftermathMilestone(era, 150, 30, [first.key], false), null);

    const sixth = getDeadEndEraAftermathMilestone(era, 138 + 72, 90, [], false);
    assert.ok(sixth);
    assert.equal(sixth.key, 'legacy_era:aftermath:6');

    const seventh = getDeadEndEraAftermathMilestone(era, 138 + 84, 102, [], false);
    assert.equal(seventh, null);
  });
});

describe('six-point balance adjustments', () => {
  it('enforces a multi-year quiet-period cooldown after a crisis resolves', () => {
    assert.ok(CRISIS_QUIET_PERIOD_YEARS >= 5);
    const cloneCatalog = buildCatalogForEra('clone_wars');
    const cloneEra = cloneCatalog.eras.find((e) => e.id === 'clone_wars')!;
    const s = createCharacter(cloneCatalog, {
      name: 'Crisis Tester',
      eraId: 'clone_wars',
      speciesId: 'human',
      factionId: 'galactic_republic',
      startingAge: 25,
    });
    const baseState: CharacterState = {
      ...s,
      currentYear: cloneEra.startYear + 10,
      galacticState: {
        ...s.galacticState!,
        timelineMode: 'canonical',
        divergenceCount: 0,
        activeAlternateEra: null,
        activeGalacticDecrees: [],
        proceduralLoreLog: [],
        galacticStability: 70,
        factionPowerBalance: {},
        planetControlOverrides: {},
        activeCrises: [],
        crisisHistory: [
          {
            id: 'c1',
            title: 'Prior Border War',
            eraId: 'clone_wars',
            startedYear: cloneEra.startYear + 4,
            resolvedYear: cloneEra.startYear + 8,
            winnerFactionId: 'galactic_republic',
            loserFactionId: 'confederacy_independent_systems',
            outcomeType: 'ceasefire',
            flippedWorlds: [],
            summary: 'Stalemate reached across border sectors.',
          },
        ],
        lastCrisisYear: cloneEra.startYear + 4,
      },
    };
    const tooSoon = stepAnnualGalacticCrises(
      baseState,
      cloneCatalog,
      cloneEra.startYear + 10,
      26,
      () => 0.01
    );
    assert.equal(tooSoon.galacticState.activeCrises?.length ?? 0, 0);

    const afterCooldown = stepAnnualGalacticCrises(
      baseState,
      cloneCatalog,
      cloneEra.startYear + 8 + CRISIS_QUIET_PERIOD_YEARS,
      31,
      () => 0.01
    );
    assert.equal(afterCooldown.galacticState.activeCrises?.length ?? 0, 1);
  });

  it('keeps universal expense events present with lowered weights', () => {
    const events = getUniversalCreditRiskEvents();
    assert.equal(events.length, 15);
    assert.ok(events.every((ev) => (ev.weight ?? 0) <= 5));
  });

  it('orders healthy accident risk casual < standard < survival', () => {
    const base = makeState({ age: 30 });
    const casual = accidentRisk({ ...base, sandboxRules: { difficulty: 'casual' } }, 80, false);
    const standard = accidentRisk({ ...base, sandboxRules: { difficulty: 'standard' } }, 80, false);
    const survival = accidentRisk({ ...base, sandboxRules: { difficulty: 'survival' } }, 80, false);
    assert.ok(casual < standard && standard < survival);
  });

  it('scales progressive wealth tithe cap and adult lifestyle upkeep for high ranks and fortunes', () => {
    const multiMillionaire = calculateAnnualTaxAndInterest({ age: 40, credits: 10_000_000 }, 200_000, false);
    assert.ok(multiMillionaire.wealthTithe > 25_000);

    const kid = makeState({ age: 10, credits: 500_000 });
    const lowAdult = makeState({ age: 30, credits: 50_000, currentJobId: null });
    const richAdult = makeState({ age: 45, credits: 5_000_000, currentJobId: null });
    const kidRate = annualRates(kid, TEST_CATALOG, 0, false, TEST_ERA.id, TEST_ERA.costOfLivingBase);
    const lowRate = annualRates(lowAdult, TEST_CATALOG, 0, false, TEST_ERA.id, TEST_ERA.costOfLivingBase);
    const richRate = annualRates(richAdult, TEST_CATALOG, 0, false, TEST_ERA.id, TEST_ERA.costOfLivingBase);
    assert.ok(richRate.livingCost > lowRate.livingCost * 10);
    assert.ok(kidRate.livingCost < lowRate.livingCost);
  });

  it('tightens apex promotion tiers 14-20 while preserving lower tiers', () => {
    const s = makeState({ age: 35, stats: { health: 90, morale: 85, intellect: 80, combat: 80, charisma: 80 } });
    const makeJob = (tier: number): JobData => ({
      id: `job_${tier}`,
      title: `Rank ${tier}`,
      rankLabel: `Tier ${tier}`,
      promotionPath: { nextJobId: null, yearsRequired: 1 },
      annualStatGrowth: {},
      faction: s.factionId,
      era: [s.eraId],
      rankTier: tier,
      salary: 10000 + tier * 2000,
      description: '',
      requirements: { minAge: 18, minStats: {}, force: { requiredSensitive: false } },
      riskLevel: { level: 'low', annualInjuryChance: 0.05, annualFatalityChance: 0.005, notes: '' },
    });
    const t12 = getTrackTenureAndMeritTargets('military', 12, makeJob(11), makeJob(12), s);
    const t14 = getTrackTenureAndMeritTargets('military', 14, makeJob(13), makeJob(14), s);
    const t18 = getTrackTenureAndMeritTargets('military', 18, makeJob(17), makeJob(18), s);
    const t20 = getTrackTenureAndMeritTargets('military', 20, makeJob(19), makeJob(20), s);
    assert.ok(t14.tierTenureFloor > t12.tierTenureFloor);
    assert.ok(t18.tierTenureFloor > t14.tierTenureFloor);
    assert.ok(t20.tierTenureFloor > t18.tierTenureFloor);
    assert.equal(t20.baseRequiredMerit, 100);
    assert.equal(t20.tierRepFloor, 90);
  });
});
