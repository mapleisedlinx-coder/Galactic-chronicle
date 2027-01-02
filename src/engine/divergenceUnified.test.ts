import {withFixtureEarnedHistoricalAuthority} from '../testing/historicalProofFixture';
import {withFixtureCurrentAppointment} from '../testing/careerProofFixture';
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { BASE_CATALOG } from './catalog';
import {
  computeActiveDivergenceWorldEffects,
  createCharacter,
  getCanonFlashpointsForCharacter,
  triggerCanonDivergence,
} from './engine';
import {
  PERSONAL_THREAD_PRESSURE_CAP,
  REGIONAL_THREAD_PRESSURE_CAP,
  advanceReactiveDivergenceOnAgeUp,
  buildCausalGraphSnapshot,
  carrySplintersAcrossEra,
  enactReactiveDivergenceFork,
  enactRegionalCompact,
  ensureReactiveDivergenceState,
  getReactiveDivergenceGateSummary,
  getThreadMeta,
  inheritDivergenceEngineForHeir,
  interactWithDivergenceSplinter,
  recordDivergenceInput,
  resolveValidSplinterHomeworld,
  spawnDivergenceSplinter,
  steerDivergenceThread,
} from './divergenceEngine';
import { conductLocalLoreMasterHearing } from './localLoreMaster';
import {
  buildLiveRippleTrace,
  previewOracleDirectiveRipple,
} from './divergenceRippleTrace';
import { resolveFlashpointThreadId } from './canonDivergence';
import type { CharacterState, PlanetData, JobData } from './types';

const loadedPlanets: PlanetData[] = JSON.parse(
  readFileSync(resolve(process.cwd(), 'public/data/planets.json'), 'utf8')
);
const apexJobs=JSON.parse(readFileSync(resolve(process.cwd(),'public/data/jobs_clone_wars.json'),'utf8')) as JobData[];
const TEST_CATALOG = {
  ...BASE_CATALOG,
  jobs:apexJobs,
  planets: loadedPlanets,
};

function makeCharacter(rankTier: number, age = 28): CharacterState {
  const base = createCharacter(
    TEST_CATALOG,
    {
      name: 'Kaelen Voss',
      speciesId: 'human',
      gender: 'male',
      eraId: 'clone_wars',
      factionId: 'galactic_republic',
      forceSensitive: true,
      startingAge: age,
    },
    () => 0.42
  );
  const job=rankTier>=15?apexJobs.find(j=>j.rankTier===rankTier&&j.faction==='galactic_republic'):undefined;
  return {
    ...base,
    age:Math.max(base.age,job?.requirements.minAge??0),
    credits: 120000,
    actionsRemaining: 5,
    highestRankTier: rankTier,
    currentJobId:job?.id??base.currentJobId,
    careerHistory:job?[{jobId:job.id,title:job.title,factionId:job.faction,rankTier:job.rankTier,startYear:base.currentYear,endYear:null,yearsServed:0}]:base.careerHistory,
    stats: {
      ...base.stats,
      intellect: 88,
      charisma: 86,
      combat: 84,
      morale: 80,
      health: 92,
    },
    forceLevel: 75,
    factionRep: {
      ...base.factionRep,
      galactic_republic: 85,
    },
  };
}

describe('Unified Divergence Engine Overhaul', () => {
  it('enforces Personal Scope (Tier 1) <= 35% cap while unlocking Regional Influence (Tier 6–13) up to 75%', () => {
    const rookie = makeCharacter(1, 22);
    const rookieGates = getReactiveDivergenceGateSummary(rookie);
    assert.equal(rookieGates.canSteerRegionalThreads, false);
    assert.equal(rookieGates.canEnactRegionalCompact, false);
    assert.equal(rookieGates.authorityTierLabel, 'Personal');

    const pushedRookie = recordDivergenceInput(
      rookie,
      {
        source: 'lore_master',
        threadId: 'diplomatic_reform',
        pressureDelta: 80,
        divergenceDelta: 25,
        summary: 'Grassroots civic rally',
      },
      TEST_CATALOG
    );
    const rookieThread = ensureReactiveDivergenceState(pushedRookie).threads.find(
      (t) => t.id === 'diplomatic_reform'
    );
    assert.ok(
      (rookieThread?.progress ?? 0) <= PERSONAL_THREAD_PRESSURE_CAP,
      `Expected Tier 1 thread progress <= ${PERSONAL_THREAD_PRESSURE_CAP}, got ${rookieThread?.progress}`
    );

    const loreRes = conductLocalLoreMasterHearing(
      rookie,
      TEST_CATALOG,
      'senate_floor',
      'What if the Republic signed an early armistice?'
    );
    assert.equal(loreRes.advisoryOnly, true);
    assert.equal(ensureReactiveDivergenceState(loreRes.state).divergenceIndex, 0);

    // Mid-career Regional Officer (Tier 8)
    let officer = makeCharacter(8, 29);
    const officerGates = getReactiveDivergenceGateSummary(officer);
    assert.equal(officerGates.canSteerRegionalThreads, true);
    assert.equal(officerGates.canEnactRegionalCompact, true);
    assert.equal(officerGates.authorityTierLabel, 'Regional');

    officer = recordDivergenceInput(
      officer,
      {
        source: 'regional_maneuver',
        threadId: 'diplomatic_reform',
        pressureDelta: 80,
        divergenceDelta: 18,
        summary: 'Secured sector trade corridor charter',
      },
      TEST_CATALOG
    );
    const officerThread = ensureReactiveDivergenceState(officer).threads.find(
      (t) => t.id === 'diplomatic_reform'
    );
    assert.equal(officerThread?.progress, REGIONAL_THREAD_PRESSURE_CAP);

    // Controlled actual regional appointment for the institutional compact.
    const regionalJob=apexJobs.find(j=>j.rankTier===8&&j.faction===officer.factionId&&!j.civilianInstitution)!;assert.ok(regionalJob);
    officer=withFixtureCurrentAppointment({...officer,currentJobId:regionalJob.id,age:Math.max(officer.age,regionalJob.requirements.minAge??18),originId:regionalJob.requirements.originId as CharacterState['originId']??officer.originId,speciesId:regionalJob.requirements.species?.[0]??officer.speciesId,yearsInCurrentJob:2},TEST_CATALOG);
    const compactRes = enactRegionalCompact(officer, TEST_CATALOG, 'diplomatic_reform');
    assert.equal(compactRes.success, true, compactRes.message);assert.equal(compactRes.state.actionsRemaining,officer.actionsRemaining-1);assert.equal(compactRes.state.credits,officer.credits);
    const compactDiv = ensureReactiveDivergenceState(compactRes.state);
    assert.equal((compactDiv.regionalCompacts ?? []).length, 1);
    assert.equal((compactDiv.splinters ?? []).length, 1);
    assert.equal((compactDiv.splinters ?? [])[0].posture, 'allied');

    const worldFx = computeActiveDivergenceWorldEffects(compactRes.state);
    assert.equal(worldFx.regionalCompactCount, 1);
    assert.equal(worldFx.annualRippleDividend,0,'A public Regional Compact does not create private household income');
  });

  it('builds counter-thread backlash on opposing threads and lets Regional steering ease tension', () => {
    let leader = makeCharacter(10, 31);
    const counterId = getThreadMeta('diplomatic_reform').counterThreadId;

    leader = recordDivergenceInput(
      leader,
      {
        source: 'diplomatic_summit',
        threadId: 'diplomatic_reform',
        pressureDelta: 36,
        divergenceDelta: 10,
        summary: 'Brokered Mid Rim decentralization pact',
      },
      TEST_CATALOG
    );
    const beforeSteer = ensureReactiveDivergenceState(leader);
    const counter = beforeSteer.threads.find((t) => t.id === counterId);
    const beforeCounterPressure = counter?.counterPressure ?? 0;
    assert.ok(
      beforeCounterPressure > 0,
      `Pushing diplomatic_reform raises counterPressure on opposing ${counterId}`
    );

    const steered = steerDivergenceThread(leader, TEST_CATALOG, counterId);
    assert.equal(steered.success, true, steered.message);
    const afterSteer = ensureReactiveDivergenceState(steered.state);
    const counterAfter = afterSteer.threads.find((t) => t.id === counterId);
    assert.ok(
      (counterAfter?.counterPressure ?? 999) < beforeCounterPressure,
      'Steering a thread dampens its counter-pressure backlash'
    );

    // Second steer in same year blocked
    const secondSteer = steerDivergenceThread(steered.state, TEST_CATALOG, 'diplomatic_reform');
    assert.equal(secondSteer.success, false);
  });

  it('spawns deduplicated splinters with valid catalog homeworlds, supports diplomacy, and carries across eras and heirs', () => {
    let leader = withFixtureEarnedHistoricalAuthority(makeCharacter(15, 36),TEST_CATALOG);
    const validIds = new Set(TEST_CATALOG.planets.map((p) => p.id));

    // Validate fallback homeworld resolution against catalog.planets
    const fallbackHw = resolveValidSplinterHomeworld(['nonexistent_planet_xyz'], leader, TEST_CATALOG);
    assert.ok(
      validIds.has(fallbackHw.id),
      `Fallback homeworld ${fallbackHw.id} must exist in catalog.planets`
    );

    // Spawn a splinter movement and verify homeworld validity + deduplication
    const firstList = spawnDivergenceSplinter(leader, TEST_CATALOG, {
      threadId: 'rim_independence',
      posture: 'contested',
      foundingCause: 'Outer Rim charter declaration',
      initialStrength: 55,
    });
    leader = {
      ...leader,
      divergenceEngine: {
        ...ensureReactiveDivergenceState(leader),
        splinters: firstList,
      },
    };
    const firstSplinter = firstList[0];
    assert.ok(firstSplinter, 'Splinter was created');
    assert.ok(
      validIds.has(firstSplinter.homeworldId),
      `Splinter homeworld ${firstSplinter.homeworldId} must exist in catalog.planets`
    );

    // Duplicate spawn for same thread updates strength in place rather than duplicating
    const dedupedList = spawnDivergenceSplinter(leader, TEST_CATALOG, {
      threadId: 'rim_independence',
      foundingCause: 'Reinforced Rim charter',
      initialStrength: 68,
    });
    assert.equal(dedupedList.length, 1);
    assert.ok(dedupedList[0].strength > firstSplinter.strength);
    leader = {
      ...leader,
      divergenceEngine: {
        ...ensureReactiveDivergenceState(leader),
        splinters: dedupedList,
      },
    };

    // Physical visit fixture: local parley is not a remote command or a dividend.
    const localVisitor={...leader,currentPlanetId:firstSplinter.homeworldId};
    const parley = interactWithDivergenceSplinter(localVisitor, TEST_CATALOG, firstSplinter.id, 'parley');
    assert.equal(parley.success, true, parley.message);
    assert.equal(parley.state.credits,leader.credits);
    assert.equal(
      (ensureReactiveDivergenceState(parley.state).splinters ?? [])[0].lastInteractedYear,
      leader.currentYear
    );

    // Same-year repeat blocked
    const repeat = interactWithDivergenceSplinter(
      parley.state,
      TEST_CATALOG,
      firstSplinter.id,
      'back'
    );
    assert.equal(repeat.success, false);

    // Cross-era carry-over
    const carriedList = carrySplintersAcrossEra(
      ensureReactiveDivergenceState(parley.state).splinters,
      'age_of_rebellion',
      'Age of Rebellion',
      TEST_CATALOG
    );
    assert.equal(carriedList.length, 1);
    assert.equal(carriedList[0].foundedEraId, 'clone_wars');
    assert.equal(carriedList[0].activeEraId, 'age_of_rebellion');
    assert.ok(validIds.has(carriedList[0].homeworldId));

    // Heir inheritance preserves splinters & compacts
    const inheritedDiv = inheritDivergenceEngineForHeir(parley.state);
    assert.equal((inheritedDiv.splinters ?? []).length, 1);
    assert.ok((inheritedDiv.splinters ?? [])[0].strength >= 25);

    // Enacting a Canon Fork spawns linked splinter
    const primedForFork: CharacterState = {
      ...leader,
      divergenceEngine: {
        ...ensureReactiveDivergenceState(leader),
        threads: ensureReactiveDivergenceState(leader).threads.map((t) =>
          t.id === 'order_survival' ? { ...t, progress: 72 } : t
        ),
      },
    };
    const forked = enactReactiveDivergenceFork(
      primedForFork,
      TEST_CATALOG,
      'order_survival',
      'fracture_open'
    );
    assert.equal(forked.success, true, forked.message);
    assert.ok(
      (ensureReactiveDivergenceState(forked.state).splinters ?? []).some(
        (s) => s.linkedThreadId === 'order_survival'
      ),
      'Open fracture spawns a linked splinter movement'
    );

    // Enacting a canon flashpoint spawns a linked splinter
    const eraFp = getCanonFlashpointsForCharacter(leader, TEST_CATALOG).find(
      (fp) => fp.eraMatches && fp.eligible
    );
    assert.ok(eraFp, 'Leader has an eligible Clone Wars Canon Flashpoint');
    const fpState = triggerCanonDivergence(leader, TEST_CATALOG, eraFp!.def.id);
    assert.equal(fpState.success, true, fpState.message);
    assert.ok(
      (ensureReactiveDivergenceState(fpState.state).splinters ?? []).some(
        (s) => s.sourceFlashpointId === eraFp!.def.id
      ),
      'Enacting a Canon Flashpoint spawns a linked splinter movement'
    );
  });

  it('builds a valid 3-column Causal Web snapshot linking catalysts, threads, counter-threads, and outcomes', () => {
    let leader = makeCharacter(14, 34);
    const counterId = getThreadMeta('diplomatic_reform').counterThreadId;

    leader = recordDivergenceInput(
      leader,
      {
        source: 'legislation',
        threadId: 'diplomatic_reform',
        pressureDelta: 55,
        divergenceDelta: 12,
        summary: 'Passed Outer Rim Relief Charter',
      },
      TEST_CATALOG
    );
    leader = advanceReactiveDivergenceOnAgeUp(leader, TEST_CATALOG);
    const snapshot = buildCausalGraphSnapshot(leader, TEST_CATALOG, 'diplomatic_reform');

    assert.equal(snapshot.selectedThreadId, 'diplomatic_reform');
    assert.ok(snapshot.catalysts.length >= 1, 'Includes catalyst nodes');
    assert.ok(
      snapshot.threads.some((n) => n.threadId === 'diplomatic_reform'),
      'Includes selected thread node'
    );
    assert.ok(
      snapshot.threads.some((n) => n.threadId === counterId && n.isCounter),
      'Includes opposing counter-thread node'
    );
    assert.ok(snapshot.outcomes.length >= 1, 'Includes downstream outcome nodes');
    assert.ok(snapshot.edges.some((e) => e.kind === 'counter'), 'Includes counter-pressure edge');
    assert.ok(snapshot.edges.some((e) => e.kind === 'catalyst'), 'Includes catalyst edge');
  });

  it('traces live Oracle prompt ripples, butterfly cascades, flashpoint links, and unified ripple ledger', () => {
    let leader = withFixtureEarnedHistoricalAuthority(makeCharacter(15, 34),TEST_CATALOG);
    leader = recordDivergenceInput(
      leader,
      {
        source: 'legislation',
        threadId: 'order_survival',
        pressureDelta: 30,
        divergenceDelta: 8,
        summary: 'Funded hidden sanctuary transport lanes',
      },
      TEST_CATALOG
    );

    const oraclePrompt =
      'Evacuate Jedi younglings to an independent Outer Rim Mandalorian sanctuary';
    const preview = previewOracleDirectiveRipple(leader, TEST_CATALOG, oraclePrompt);
    assert.ok(preview, 'Returns live Oracle ripple preview');
    assert.equal(preview!.primaryThreadId, 'order_survival');
    assert.ok(preview!.projectedPrimaryDelta > 0, 'Projects positive primary thread delta');
    assert.ok(preview!.secondaryThreadId !== null, 'Detects butterfly secondary thread');

    const traceWithOracle = buildLiveRippleTrace(leader, TEST_CATALOG, {
      selectedThreadId: 'diplomatic_reform',
      draftOraclePrompt: oraclePrompt,
      draftOracleMode: 'divergence_oracle',
    });
    assert.equal(traceWithOracle.selectedThreadId, 'order_survival');
    assert.equal(traceWithOracle.focusedNodeId, 'cat_oracle_draft');
    assert.ok(
      traceWithOracle.catalysts.some((n) => n.id === 'cat_oracle_draft' && n.isDraft),
      'Injects draft Oracle catalyst node into column 1'
    );
    assert.ok(
      traceWithOracle.highlightedNodeIds.includes('cat_oracle_draft') &&
        traceWithOracle.highlightedNodeIds.includes('th_order_survival'),
      'Highlights full forward trace from draft Oracle catalyst to primary thread'
    );
    assert.ok(
      traceWithOracle.edges.some((e) => e.kind === 'preview'),
      'Includes preview edge from Oracle draft to target thread'
    );
    assert.equal(traceWithOracle.traceSteps.length, 4, 'Builds 4-stage live trace readout');

    // Flashpoint preview resolves linked thread and highlights full causal chain
    const eraFp = getCanonFlashpointsForCharacter(leader, TEST_CATALOG).find(
      (fp) => fp.eraMatches && fp.eligible
    );
    assert.ok(eraFp, 'Eligible era flashpoint exists');
    const expectedFpThread = resolveFlashpointThreadId(eraFp!.def);
    const traceWithFp = buildLiveRippleTrace(leader, TEST_CATALOG, {
      previewFlashpointId: eraFp!.def.id,
    });
    assert.equal(traceWithFp.selectedThreadId, expectedFpThread);
    assert.ok(
      traceWithFp.outcomes.some((o) => o.flashpointId === eraFp!.def.id),
      'Places hovered/previewed flashpoint in outcomes column'
    );
    assert.ok(
      traceWithFp.actionPreviewText?.includes(eraFp!.def.shortLabel),
      'Generates live action preview summary for flashpoint'
    );

    // Unified ledger merges Lore Oracle hearings and catalysts
    const afterHearing = conductLocalLoreMasterHearing(
      leader,
      TEST_CATALOG,
      'senate_floor',
      'Pass an Outer Rim peace charter to curb corporate monopolies'
    );
    assert.equal(afterHearing.success, true);
    const traceAfterHearing = buildLiveRippleTrace(afterHearing.state, TEST_CATALOG, {
      previewAction: 'steer',
    });
    assert.ok(
      traceAfterHearing.ledger.some((e) => e.kind === 'oracle'),
      'Includes Lore Oracle testimony in unified live ledger'
    );
    assert.ok(
      traceAfterHearing.actionPreviewText?.includes('Steer preview'),
      'Includes hovered steer action ripple preview'
    );
  });
});

