import {doCareerOperation,withFixtureTenure} from '../testing/careerProofFixture';
import { applyAgeUpPromotionCheck, deferPromotionReminder, isPromotionReminderDeferred } from './simulation/promotionOffer';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { BASE_CATALOG } from './catalog';
import {createLocalFileFetcher} from '../testing/catalogFetcher';
import {actualCareerStation} from './careerNetwork';
import {
  ageUpYear,
  applyForJob,
  checkPromotionEligibility,
  createCharacter,
  evaluateAgeUpPromotionCheck,
  formatTempEraEventEffectSummary,
  getActiveEventRiskLevelDelta,
  getEraCycleEventsForEraAndFaction,
  getPromotionOptions,
  handleAgeUpEraEvent,
  hydrateCatalogForEra,
  isEventPromotionFastTrackActive,
  promoteCharacter,
  selectRandomEraCycleEvent,
} from './engine';
import type { CharacterState, GameCatalog, JobData } from './types';

async function loadCatalogForEra(eraId: string): Promise<GameCatalog> {
  const jobsPath = path.join(process.cwd(), 'public', 'data', `jobs_${eraId}.json`);
  const raw = await fs.readFile(jobsPath, 'utf-8');
  const parsed = JSON.parse(raw) as { jobs?: JobData[] } | JobData[];
  const eraJobs = Array.isArray(parsed) ? parsed : parsed.jobs ?? [];
  const mergedJobs = [...BASE_CATALOG.jobs];
  const seen = new Set(mergedJobs.map((j) => j.id));
  for (const job of eraJobs) {
    if (!seen.has(job.id)) {
      seen.add(job.id);
      mergedJobs.push(job);
    }
  }
  return {
    ...BASE_CATALOG,
    jobs: mergedJobs,
  };
}

test('era and faction event selector returns faction-matched events and era-wide dispatches', () => {
  const imperialPool = getEraCycleEventsForEraAndFaction('age_of_rebellion', 'galactic_empire');
  assert.ok(imperialPool.factionMatches.length >= 1, 'Expected Imperial faction events in Age of Rebellion');
  assert.ok(imperialPool.universalMatches.length >= 1, 'Expected era-wide events in Age of Rebellion');

  const rebelPool = getEraCycleEventsForEraAndFaction('age_of_rebellion', 'rebel_alliance');
  assert.ok(rebelPool.factionMatches.length >= 1, 'Expected Rebel Alliance faction events in Age of Rebellion');
  assert.notEqual(
    imperialPool.factionMatches[0]?.id,
    rebelPool.factionMatches[0]?.id,
    'Imperial and Rebel pools should return distinct faction dispatches'
  );

  // Weighted draw with low rng (< 0.70) favors faction-specific event
  const pickedFaction = selectRandomEraCycleEvent(
    'age_of_rebellion',
    () => 0.1,
    undefined,
    null,
    'galactic_empire'
  );
  assert.ok(pickedFaction, 'Expected a selected event');
  assert.ok(
    Array.isArray(pickedFaction.factions) && pickedFaction.factions.includes('galactic_empire'),
    `Expected galactic_empire event, got ${pickedFaction.id}`
  );

  // Weighted draw with high rng (>= 0.70) selects an era-wide dispatch
  const pickedEraWide = selectRandomEraCycleEvent(
    'age_of_rebellion',
    () => 0.9,
    undefined,
    null,
    'galactic_empire'
  );
  assert.ok(pickedEraWide, 'Expected an era-wide event');
  assert.ok(
    Array.isArray(pickedEraWide.factions) && pickedEraWide.factions.includes('all'),
    `Expected era-wide event, got ${pickedEraWide.id}`
  );
});

test('handleAgeUpEraEvent applies credits, promotion merit, fast-track, and risk level effects cleanly', () => {
  const catalog = BASE_CATALOG;
  const baseChar = createCharacter(catalog, {
    name: 'Kaelen Vex',
    speciesId: 'human',
    eraId: 'age_of_rebellion',
    factionId: 'galactic_empire',
    startingAge: 24,
    homeworld: 'Coruscant',
  });

  const customEvents = [
    {
      id: 'test_evt_imperial_commendation',
      era: 'age_of_rebellion',
      factions: ['galactic_empire'],
      title: 'Imperial High Command Commendation',
      description: 'Sector command awards an emergency billet fast-track and operational stipend.',
      creditsDelta: 1850,
      promotionMeritDelta: 12,
      promotionFastTrack: true,
      riskLevelDelta: 2,
      tempStatModifiers: { intellect: 4, combat: 3 },
      tempSalaryDeltaPct: 12,
    },
  ];

  const startCredits = baseChar.credits;
  const startMerit = baseChar.promotionMerit ?? 0;
  const startHeat = baseChar.galactic_heat ?? 0;

  const updated = handleAgeUpEraEvent(baseChar, {
    rng: () => 0.05,
    eventsList: customEvents,
    factionId: 'galactic_empire',
  }) as CharacterState;

  assert.ok(updated.activeTempEvent, 'Expected activeTempEvent to be set');
  assert.equal(updated.activeTempEvent?.eventId, 'test_evt_imperial_commendation');
  assert.equal(updated.activeTempEvent?.factionMatched, true);
  assert.equal(updated.activeTempEvent?.creditsDelta, 1850);
  assert.equal(updated.activeTempEvent?.promotionMeritDelta, 12);
  assert.equal(updated.activeTempEvent?.promotionFastTrack, true);
  assert.equal(updated.activeTempEvent?.riskLevelDelta, 2);

  assert.equal(updated.credits, startCredits + 1850, 'Credits should increase by creditsDelta');
  assert.equal(
    updated.promotionMerit,
    startMerit + 12,
    'Promotion merit should increase by promotionMeritDelta'
  );
  assert.equal(
    updated.galactic_heat,
    Math.min(100, startHeat + 8),
    'Risk level +2 should raise galactic heat by 8'
  );
  assert.equal(getActiveEventRiskLevelDelta(updated), 2);
  assert.equal(isEventPromotionFastTrackActive(updated), true);

  const summary = formatTempEraEventEffectSummary(
    updated.activeTempEvent!.appliedStatDeltas,
    updated.activeTempEvent!.tempSalaryDeltaPct,
    updated.activeTempEvent!.yearsRemaining,
    {
      creditsDelta: updated.activeTempEvent!.creditsDelta,
      promotionMeritDelta: updated.activeTempEvent!.promotionMeritDelta,
      promotionFastTrack: updated.activeTempEvent!.promotionFastTrack,
      riskLevelDelta: updated.activeTempEvent!.riskLevelDelta,
    }
  );
  assert.match(summary, /\+1,850 cr/);
  assert.match(summary, /\+12 Promotion Merit/);
  assert.match(summary, /Promotion Fast-Track/);
  assert.match(summary, /\+2 Risk/);
});

test('event promotion fast-track reduces tenure and merit friction for promotion eligibility', async () => {
  const catalog = await loadCatalogForEra('clone_wars');
  const starterJob = catalog.jobs.find(
    (j) =>
      j.id === 'cw_rep_navy_cadet' &&
      j.rankTier === 1 &&
      Boolean(j.promotionPath?.nextJobId || j.promotion_path || (j.promotion_paths && j.promotion_paths.length > 0)) &&
      !j.requirements?.force_sensitivity && (!j.requirements.species?.length || j.requirements.species.includes('human'))
  );
  assert.ok(starterJob, 'Expected a tier-1 Republic job with a promotion path');

  let character = createCharacter(catalog, {
    name: 'Orson Tal',
    speciesId: 'human',
    eraId: 'clone_wars',
    factionId: 'galactic_republic',
    startingAge: 22,
    homeworld: 'Coruscant',
  });
  character = {
    ...character,
    stats: {
      health: 95,
      morale: 90,
      intellect: 92,
      combat: 92,
      charisma: 92,
    },
    factionRep: {
      ...character.factionRep,
      galactic_republic: 85,
    },
  };

  const hired = applyForJob(character, starterJob.id, catalog);
  assert.equal(hired.success, true, hired.message);

  const baselineOptions = getPromotionOptions(hired.state, catalog);
  assert.ok(baselineOptions.length >= 1, 'Expected at least one promotion branch');
  const baseOpt = baselineOptions[0];

  const fastTrackedState: CharacterState = {
    ...hired.state,
    activeTempEvent: {
      eventId: 'test_fast_track',
      title: 'Republic War Board Fast-Track',
      description: 'Accelerated battlefield commissions authorized.',
      eraId: 'clone_wars',
      factionId: 'galactic_republic',
      factionMatched: true,
      appliedYear: hired.state.currentYear,
      yearsRemaining: 2,
      durationYears: 2,
      creditsDelta: 500,
      promotionMeritDelta: 10,
      promotionFastTrack: true,
      riskLevelDelta: 1,
      appliedStatDeltas: {},
      tempSalaryDeltaPct: 8,
    },
  };

  const fastOptions = getPromotionOptions(fastTrackedState, catalog);
  assert.equal(fastOptions[0].fastTrackActive, true, 'Fast-track flag should be active');
  assert.ok(
    (fastOptions[0].effectiveYearsRequired ?? 99) <= (baseOpt.effectiveYearsRequired ?? 99),
    'Fast-track should reduce or cap effective years required'
  );
  assert.ok(
    (fastOptions[0].requiredMerit ?? 99) <= (baseOpt.requiredMerit ?? 99),
    'Fast-track should reduce required merit threshold'
  );
});

test('Age Up automatically checks promotion eligibility, populates pendingPromotionOffer, and allows promotion to next rank tier', async () => {
  const catalog = await hydrateCatalogForEra(BASE_CATALOG,'clone_wars',{fetcher:createLocalFileFetcher()});
  const starterJob = catalog.jobs.find(
    (j) =>
      j.id === 'cw_rep_navy_cadet' &&
      j.rankTier === 1 &&
      Boolean(j.promotionPath?.nextJobId || j.promotion_path || (j.promotion_paths && j.promotion_paths.length > 0)) &&
      !j.requirements?.force_sensitivity && (!j.requirements.species?.length || j.requirements.species.includes('human'))
  );
  assert.ok(starterJob, 'Expected a tier-1 Republic job with a next rank tier');

  let character = createCharacter(catalog, {
    name: 'Lyra Vance',
    speciesId: 'human',
    eraId: 'clone_wars',
    factionId: 'galactic_republic',
    startingAge: 23,
    homeworld: 'Coruscant',
  });

  // Give strong stats and faction reputation so she qualifies after tenure advances on Age Up
  character = {
    ...character,
    stats: {
      health: 95,
      morale: 92,
      intellect: 95,
      combat: 95,
      charisma: 95,
    },
    factionRep: {
      ...character.factionRep,
      galactic_republic: 95,
    },
    politicalPromotionBoost: 30,
  };

  const applied = applyForJob(character, starterJob.id, catalog);
  assert.equal(applied.success, true, applied.message);

  // Controlled existing tenure is dated before doing actual earned work,
  // so appointment identity and source receipts agree across the year boundary.
  const dated=withFixtureTenure(applied.state,3);assert.ok(actualCareerStation(dated,catalog));
  const preAgeUp: CharacterState = {...doCareerOperation(dated,catalog),pendingPromotionOffer:null};

  // Age Up with deterministic RNG (avoid death/event interruption)
  const aged = ageUpYear(preAgeUp, catalog, () => 0.99);
  assert.equal(aged.alive, true, 'Character should stay alive on Age Up');
  assert.ok(aged.activeTempEvent, 'Age Up should select an era/faction event from events.json');

  const check = evaluateAgeUpPromotionCheck(aged, catalog);
  assert.equal(check.qualified, true, 'Character should qualify for next rank tier after Age Up');
  assert.ok(aged.pendingPromotionOffer, 'Age Up should attach pendingPromotionOffer on state');
  assert.equal(aged.pendingPromotionOffer?.fromJobId, starterJob.id);
  assert.ok(
    (aged.pendingPromotionOffer?.eligibleJobIds.length ?? 0) >= 1,
    'Offer should list at least one eligible next rank job ID'
  );

  // An identical offer stays snoozed, but the original promotion remains legal.
  const deferred = deferPromotionReminder(aged);
  assert.equal(deferred.pendingPromotionOffer, null);
  assert.equal(deferred.deferredPromotionOffer?.untilAge, aged.age + 3);
  // Controlled future reminder boundary; do not manufacture additional work.
  const future=(years:number)=>({...deferred,age:deferred.age+years,currentYear:deferred.currentYear+years,yearsInCurrentJob:deferred.yearsInCurrentJob+years,careerHistory:deferred.careerHistory.map(h=>h.endYear===null?{...h,yearsServed:h.yearsServed+years}:h)});
  for (const years of [0, 1, 2]) {
    const later = future(years);
    assert.equal(applyAgeUpPromotionCheck(later, catalog).pendingPromotionOffer, null);
    assert.equal(evaluateAgeUpPromotionCheck(later, catalog).qualified, true);
  }
  const afterThree = future(3);
  assert.ok(applyAgeUpPromotionCheck(afterThree, catalog).pendingPromotionOffer);
  assert.equal(isPromotionReminderDeferred(deferred, {...aged.pendingPromotionOffer!, eligibleJobIds:['new-eligible-branch']}), false);
  assert.equal(isPromotionReminderDeferred({...deferred, id:'different-heir'}, aged.pendingPromotionOffer!), false);
  assert.equal(isPromotionReminderDeferred({...deferred, yearsInCurrentJob:0}, aged.pendingPromotionOffer!), false);
  const targetJobId = aged.pendingPromotionOffer!.eligibleJobIds[0];
  const eligibility = checkPromotionEligibility(aged, catalog, targetJobId);
  assert.equal(eligibility.eligible, true, 'Selected offer job must pass checkPromotionEligibility');

  const promoted = promoteCharacter(deferred, catalog, targetJobId);
  assert.equal(promoted.success, true, promoted.message);
  assert.equal(promoted.state.currentJobId, targetJobId, 'Should advance to the next rank tier');
  assert.equal(
    promoted.state.pendingPromotionOffer,
    null,
    'Promoting should clear pendingPromotionOffer'
  );
  assert.ok(
    (promoted.state.highestRankTier ?? 1) >= starterJob.rankTier + 1,
    'Highest rank tier should reflect promotion'
  );
});
