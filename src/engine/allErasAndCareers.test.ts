import {historicalCrossroadsReceipts} from './historicalCrossroads';
import {createEmptyAnnualApLedger} from './actionPoints';
import {withFixtureCurrentAppointment} from '../testing/careerProofFixture';
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildCatalogForEra, makeSeededRng, jobsForEra, MILESTONES, TRANSITIONS, FORCE_POWERS, PLANETS } from './testCatalog';
import { BASE_CATALOG } from './catalog';
import { recoverPendingDecisions } from './saves/pendingDecisions';
import {
  ageUpYear,
  applyForJob,
  transferBusinessCapital,
  getVenuePurchaseOffer,
  checkJobEligibility,
  checkPromotionEligibility,
  createCharacter,
  executeJobOperation,
  getActiveFactionsForEra,
  getAvailableJobOperations,
  getEventById,
  getPromotionOptions,
  getRequiredPlanetsForJob,
  getTransitionOutcomeForCharacter,
  incarcerateCharacter,
  migrateCharacterState,
  promoteCharacter,
  resolveCareerMilestone,
  resolveEraTransition,
  resolveEventChoice,
  trainForcePower,
} from './engine';
import {
  acquireVenueBusiness,
  buildOrPurchaseCustomDroid,
  executeHolocronLegacyAction,
  tameExoticCreature,
} from './droidsVenuesHolocrons';
import { executeForcePathAction, executeSenateLobbyAction } from './forceAndSenate';
import { getRegisteredProceduralEvent } from './proceduralLoreEngine';
import type {
  CharacterState,
  EventData,
  ForceAlignmentTag,
  JobData,
} from './types';

function alignmentValueForTags(tags?: ForceAlignmentTag[]): number {
  if (!tags || tags.length === 0) return 0;
  if (tags.includes('light')) return 80;
  if (tags.includes('dark')) return -80;
  return 0;
}

test('every career is reachable from Tier 1 with no cycles, rank jumps, regressions or non-Force dead ends', () => {
  const planetIds = new Set(PLANETS.map((p) => p.id));
  let totalJobsChecked = 0;

  for (const era of BASE_CATALOG.eras) {
    const catalog = buildCatalogForEra(era.id);
    const { jobs } = catalog;
    const activeFactions = new Set(getActiveFactionsForEra(catalog, era.id).map((f) => f.id));
    const jobMap = new Map<string, JobData>();

    assert.ok(jobs.length > 0, `Era ${era.id} must have playable jobs`);

    for (const job of jobs) {
      assert.ok(!jobMap.has(job.id), `[${era.id}] Duplicate job id: ${job.id}`);
      jobMap.set(job.id, job);
      totalJobsChecked++;

      assert.ok(
        activeFactions.has(job.faction),
        `[${era.id}] Job ${job.id} belongs to inactive faction "${job.faction}"`
      );
      assert.ok(
        typeof job.salary === 'number' && !Number.isNaN(job.salary) && job.salary >= 0,
        `[${era.id}] Job ${job.id} has invalid salary ${job.salary}`
      );
      if (Array.isArray(job.requirements?.planetIds)) {
        for (const pid of job.requirements.planetIds) {
          assert.ok(
            planetIds.has(pid),
            `[${era.id}] Job ${job.id} requires missing planet "${pid}"`
          );
        }
      }
    }

    // Every active faction in the era must have at least one Tier 1 entry job
    for (const fid of activeFactions) {
      const fJobs = jobs.filter((j) => j.faction === fid);
      assert.ok(fJobs.length > 0, `[${era.id}] Active faction ${fid} has zero jobs`);
      assert.ok(
        fJobs.some((j) => (j.rankTier || 1) === 1),
        `[${era.id}] Active faction ${fid} has no Tier 1 entry job`
      );
    }

    const adj = new Map<string, string[]>();

    for (const job of jobs) {
      const nexts = new Set<string>();
      if (job.promotionPath?.nextJobId) nexts.add(job.promotionPath.nextJobId);
      for (const b of job.promotionPath?.branchJobIds ?? []) nexts.add(b);
      adj.set(job.id, [...nexts]);

      for (const targetId of nexts) {
        const target = jobMap.get(targetId);
        assert.ok(target, `[${era.id}] Job ${job.id} promotes to missing job "${targetId}"`);
        assert.ok(
          target.rankTier >= job.rankTier && target.rankTier <= job.rankTier + 1,
          `[${era.id}] Invalid promotion step: ${job.id} (T${job.rankTier}) -> ${target.id} (T${target.rankTier})`
        );
      }

      // Non-Force jobs below Tier 12 apex must not have ONLY Force-required outgoing promotions
      const isNonForce = !job.requirements?.force?.requiredSensitive;
      if (isNonForce && job.rankTier < 12 && nexts.size > 0) {
        const hasNonForceNext = [...nexts].some(
          (nid) => !jobMap.get(nid)?.requirements?.force?.requiredSensitive
        );
        assert.ok(
          hasNonForceNext,
          `[${era.id}] Non-Force dead-end: ${job.id} (T${job.rankTier}) only promotes into Force-only jobs [${[...nexts].join(', ')}]`
        );
      }
    }

    // Visiting from Tier 1 also detects orphans. Check each shared path only once.
    const active = new Set<string>();
    const reached = new Set<string>();
    function visit(id: string) {
      if (reached.has(id)) return;
      assert.ok(!active.has(id), `[${era.id}] Promotion cycle detected involving ${id}`);
      active.add(id);
      for (const next of adj.get(id) ?? []) visit(next);
      active.delete(id);
      reached.add(id);
    }
    for (const job of jobs) if (job.rankTier === 1) visit(job.id);
    for (const job of jobs) {
      assert.ok(reached.has(job.id), `[${era.id}] Tier ${job.rankTier} job ${job.id} unreachable from Tier 1`);
    }
  }

  assert.ok(totalJobsChecked >= 1500, `Expected 1500+ total jobs audited, got ${totalJobsChecked}`);
});

test('Every Tier 1 job is hireable and every promotion edge is promotable', () => {
  let totalHires = 0;
  let totalPromos = 0;

  for (const era of BASE_CATALOG.eras) {
    const catalog = buildCatalogForEra(era.id);
    const { jobs } = catalog;

    for (const job of jobs) {
      const req = job.requirements;
      const speciesId = Array.isArray(req.species) && req.species.length > 0 ? req.species[0] : 'human';
      const needsForce = Boolean(req.force?.requiredSensitive || req.force_sensitivity);
      const baseState = createCharacter(catalog, {
        name: 'Career Auditor',
        speciesId,
        eraId: era.id,
        homeworld: PLANETS[0].name,
        forceSensitive: needsForce,
        originId: req.originId as import('./types').CharacterOriginId|undefined,
      });

      const reqPlanets = getRequiredPlanetsForJob(job, catalog);
      const ch: CharacterState = {
        ...baseState,
        age: 55,
        // An already trained character may voluntarily enter any eligible job.
        serviceObligation: undefined,
        currentJobId: null,
        factionId: job.faction,
        factionRep: { ...baseState.factionRep, [job.faction]: 100 },
        credits: 500000,
        stats: { health: 100, morale: 100, intellect: 100, combat: 100, charisma: 100 },
        forceSensitive: needsForce,
        forceLevel: needsForce ? 100 : 0,
        forceAlignment: alignmentValueForTags(req.force?.allowedAlignment),
        currentPlanetId: reqPlanets.length > 0 ? reqPlanets[0].id : baseState.currentPlanetId,
      };

      if ((job.rankTier || 1) <= 1) {
        const elig = checkJobEligibility(ch, job, catalog);
        assert.equal(
          elig.eligible,
          true,
          `[${era.id}] Tier 1 job ${job.id} unhireable at max stats: ${elig.reasons.join('; ')}`
        );
        const hired = applyForJob(ch, job.id, catalog);
        assert.equal(hired.success, true, `[${era.id}] applyForJob failed for ${job.id}: ${hired.message}`);
        assert.equal(hired.state.currentJobId, job.id);
        totalHires++;
      }

      const promoCandidate: CharacterState = withFixtureCurrentAppointment({
        ...ch,
        careerHistory: [],
        currentJobId: job.id,
        yearsInCurrentJob: 20,
        promotionMerit: 100,
      },catalog);
      const options = getPromotionOptions(promoCandidate, catalog);
      const actualIds = new Set(options.map(opt => opt.targetJob.id));
      const declaredIds = new Set([...(job.promotionPath.branchJobIds ?? []), ...(job.promotion_paths ?? []),
        ...(job.promotionPath.nextJobId ? [job.promotionPath.nextJobId] : [])]);
      for (const id of declaredIds) {
        const target = jobs.find(j => j.id === id);
        if (!target) continue;
        if (target.rankTier < job.rankTier || target.rankTier > job.rankTier + 1 || (target.rankTier >=15 && target.rankTier !== job.rankTier+1)) {
          assert.equal(actualIds.has(id), false, `[${era.id}] Invalid rank jump ${job.id} -> ${id}`);
          assert.equal(promoteCharacter(promoCandidate, catalog, id).success, false);
        } else if (target.rankTier === job.rankTier + 1) {
          assert.ok(actualIds.has(id), `[${era.id}] Adjacent promotion hidden ${job.id} -> ${id}`);
        }
      }
      const upwardOptions = options.filter(opt => opt.targetJob.rankTier > job.rankTier);
      let earnedProof = promoCandidate.apexPromotionProof;
      let earnedLedger=promoCandidate.annualApLedger;
      if (upwardOptions.length > 0) {
        let working: CharacterState = { ...promoCandidate, actionsRemaining: 15, highestRankTier: job.rankTier };
        const operations = getAvailableJobOperations(working, catalog);
        const targetTier=Math.max(...upwardOptions.map(opt=>opt.targetJob.rankTier));
        const requiredCount=targetTier>=18||targetTier>=11&&targetTier<15?3:targetTier>=6?2:1;
        const sustained=targetTier>=11&&targetTier<15;
        const substantial = operations.find(op => op.riskTier !== 'routine');
        if(targetTier>=6)assert.ok(substantial, `[${era.id}] No meaningful operation for ${job.id}`);
        const selections = (targetTier>=6?[substantial!, ...operations.filter(op => op.id !== substantial!.id)]:operations).slice(0, requiredCount);
        assert.equal(selections.length, requiredCount, `[${era.id}] Insufficient distinct operations for ${job.id}`);
        if(sustained)working={...working,currentYear:working.currentYear-1,yearsInCurrentJob:working.yearsInCurrentJob-1};
        for (const [index,op] of selections.entries()) {
          // Synthetic maximally qualified catalog fixture spans actual separate work years.
          if(sustained&&index===1)working={...working,currentYear:promoCandidate.currentYear,yearsInCurrentJob:promoCandidate.yearsInCurrentJob,actionsRemaining:15,annualApLedger:createEmptyAnnualApLedger()};
          // Reapply synthetic max qualifications after real work clamps stats.
          const result = executeJobOperation({ ...working, stats: promoCandidate.stats, forceLevel: promoCandidate.forceLevel }, op.id, catalog, () => 0);
          assert.ok(result.success && result.passed, `[${era.id}] Operation ${op.id}: ${result.message}`);
          working = result.state;
        }
        earnedProof = working.apexPromotionProof;
        earnedLedger=working.annualApLedger;
      }
      for (const opt of options) {
        const target = opt.targetJob;
        const tReq = target.requirements;
        const tNeedsForce = Boolean(tReq.force?.requiredSensitive || tReq.force_sensitivity);
        const tReqPlanets = getRequiredPlanetsForJob(target, catalog);
        const readyState: CharacterState = {
          ...promoCandidate,
          forceSensitive: tNeedsForce ? true : promoCandidate.forceSensitive,
          forceLevel: tNeedsForce ? 100 : promoCandidate.forceLevel,
          forceAlignment: tReq.force?.allowedAlignment
            ? alignmentValueForTags(tReq.force.allowedAlignment)
            : promoCandidate.forceAlignment,
          factionRep: { ...promoCandidate.factionRep, [target.faction]: 100 },
          currentPlanetId:
            tReqPlanets.length > 0 ? tReqPlanets[0].id : promoCandidate.currentPlanetId,
        };
        if (target.rankTier > job.rankTier) {
          const passive = checkPromotionEligibility(readyState, catalog, target.id);
          assert.equal(passive.eligible, false, `[${era.id}] Passive merit unlocked ${job.id} -> ${target.id}`);
          assert.ok(passive.reasons.some(reason => reason.includes(target.rankTier>=15?'Earn sovereign advancement':'Earn career advancement')));
          // Keep the original fully-qualified fixture intact: operations can clamp synthetic max stats.
          readyState.apexPromotionProof = earnedProof;
          readyState.annualApLedger=earnedLedger;
        }
        const pel = checkPromotionEligibility(readyState, catalog, target.id);
        assert.equal(
          pel.eligible,
          true,
          `[${era.id}] Promotion ${job.id} -> ${target.id} blocked at max stats: ${pel.reasons.join('; ')}`
        );
        const promoted = promoteCharacter(readyState, catalog, target.id);
        assert.equal(promoted.success, true, `[${era.id}] promoteCharacter failed ${job.id} -> ${target.id}`);
        assert.equal(promoted.state.currentJobId, target.id);
        totalPromos++;
      }
    }
  }

  assert.ok(totalHires >= 100, `Expected 100+ Tier 1 hires verified, got ${totalHires}`);
  assert.ok(totalPromos >= 1200, `Expected 1200+ promotion edges verified, got ${totalPromos}`);
});

test('New Jedi Order legacy stale branch cannot skip from Tier 11 to 15 or hide canonical Tier 12', () => {
  const catalog = buildCatalogForEra('new_jedi_order');
  const job = catalog.jobs.find(j => j.id === 'njo_jedi_reborn_council_master')!;
  const character = createCharacter(catalog, { name: 'Order Auditor', eraId: 'new_jedi_order', startingAge: 55, forceSensitive: true });
  const state: CharacterState = { ...character, currentJobId: job.id, yearsInCurrentJob: 20, promotionMerit: 100 };
  const target = 'new_jedi_order_jedi_mythic_whills_grand_master';
  const options = getPromotionOptions(state, catalog);
  assert.ok(options.some(opt => opt.targetJob.id === job.promotionPath.nextJobId && opt.targetJob.rankTier === 12));
  assert.ok(!options.some(opt => opt.targetJob.id === target));
  assert.equal(promoteCharacter(state, catalog, target).success, false);
});

test('All Galactic Era Transitions: faction/job validity, non-Force filtering, and child transition safety', () => {
  for (const tr of TRANSITIONS) {
    const toJobs = jobsForEra(tr.to_era);
    const mergedCatalog = buildCatalogForEra(tr.from_era, toJobs);
    const toActiveFactions = new Set(
      getActiveFactionsForEra(mergedCatalog, tr.to_era).map((f) => f.id)
    );

    for (const [facKey, rawOutcome] of Object.entries(tr.faction_outcomes)) {
      const startFaction = facKey === 'default' ? 'independent_civilian' : facKey;

      for (const forceSensitive of [false, true]) {
        const base = createCharacter(mergedCatalog, {
          name: 'Transition Tester',
          speciesId: 'human',
          eraId: tr.from_era,
          homeworld: PLANETS[0].name,
          forceSensitive,
        });
        const adultState: CharacterState = {
          ...base,
          age: 26,
          factionId: startFaction,
          currentYear: tr.trigger_year,
          pendingTransitionId: tr.id,
        };

        const filteredOutcome = getTransitionOutcomeForCharacter(tr, adultState, mergedCatalog);
        assert.ok(
          filteredOutcome.choices.length > 0,
          `[${tr.id}/${facKey}] Must always expose at least one choice`
        );

        if (!forceSensitive) {
          // When non-Force choices exist in the base faction outcome, Jedi/Force-only choices must be omitted
          const hasNonForceRaw = rawOutcome.choices.some((c) => c.new_faction_id !== 'jedi_order');
          if (hasNonForceRaw) {
            assert.ok(
              filteredOutcome.choices.every((c) => c.new_faction_id !== 'jedi_order'),
              `[${tr.id}/${facKey}] Non-Force character should not be offered jedi_order transition`
            );
          }
        }

        for (const ch of filteredOutcome.choices) {
          const res = resolveEraTransition(adultState, ch.id, mergedCatalog, () => 0.99);
          assert.equal(res.success, true, `[${tr.id}/${facKey}/${ch.id}] failed: ${res.message}`);
          assert.equal(res.state.eraId, tr.to_era);
          if (res.state.alive) {
            const memory=historicalCrossroadsReceipts(res.state,mergedCatalog).find(r=>r.transitionId===tr.id);
            assert.ok(memory,'Actual transition must record its factual personal source');
            assert.equal(memory.choiceId,ch.id);assert.equal(memory.choiceLabel,ch.label);
            assert.equal(memory.fromFactionId,startFaction);assert.equal(memory.toFactionId,res.state.factionId);
            assert.equal(memory.fromEraId,tr.from_era);assert.equal(memory.toEraId,tr.to_era);assert.equal(memory.year,tr.trigger_year);
            assert.ok(memory.sourceChronicleId);
          }
          assert.ok(
            toActiveFactions.has(res.state.factionId),
            `[${tr.id}/${facKey}/${ch.id}] Left inactive faction ${res.state.factionId}`
          );
          if (res.state.currentJobId) {
            assert.ok(
              toJobs.some((j) => j.id === res.state.currentJobId),
              `[${tr.id}/${facKey}/${ch.id}] Left job ${res.state.currentJobId} outside ${tr.to_era}`
            );
          }
        }
      }

      // Child safety check: Age 4 toddler must NEVER die from adult frontline death_chance or lethal battle wounds
      const childBase = createCharacter(mergedCatalog, {
        name: 'Youngling Dependent',
        speciesId: 'human',
        eraId: tr.from_era,
        homeworld: PLANETS[0].name,
        forceSensitive: true,
      });
      const childState: CharacterState = {
        ...childBase,
        age: 4,
        factionId: startFaction,
        currentYear: tr.trigger_year,
        pendingTransitionId: tr.id,
        stats: { ...childBase.stats, health: 40 },
      };
      for (const ch of rawOutcome.choices) {
        const blocked = resolveEraTransition(childState,ch.id,mergedCatalog,()=>0.0);
        assert.equal(blocked.success,false);
        assert.equal(blocked.state,childState);
      }
      const safeOutcome=getTransitionOutcomeForCharacter(tr,childState,mergedCatalog);
      assert.equal(safeOutcome.choices.length,1);
      for (const ch of safeOutcome.choices) {
        // Use rng = 0.0: guardian-led option never has a lethal adult roll.
        const res = resolveEraTransition(childState, ch.id, mergedCatalog, () => 0.0);
        assert.equal(res.success, true);
        assert.equal(
          res.state.alive,
          true,
          `[${tr.id}/${facKey}/${ch.id}] Age 4 child must survive transition safely even on worst RNG roll`
        );
        assert.ok(
          res.state.stats.health >= 25,
          `[${tr.id}/${facKey}/${ch.id}] Age 4 child health should remain >= 25 (got ${res.state.stats.health})`
        );
        assert.equal(
          res.state.currentJobId,
          null,
          `[${tr.id}/${facKey}/${ch.id}] Age 4 child must not receive an adult posting`
        );
      }
    }
  }
});

test('Procedural event cold-reload recovery prevents pendingEventId save soft-locks', () => {
  const catalog = buildCatalogForEra('clone_wars');
  const base = createCharacter(catalog, {
    name: 'Save Recovery Tester',
    speciesId: 'human',
    eraId: 'clone_wars',
    homeworld: PLANETS[0].name,
    forceSensitive: true,
  });

  const procEvent: EventData = {
    id: 'proc_high_tier_summit_cold_reload_test',
    title: 'Emergency High Command Summit',
    category: 'career',
    min_age: 18,
    weight: 10,
    prompt: 'A sudden crisis demands an executive ruling.',
    choices: [
      {
        id: 'stabilize_sector',
        label: 'Authorize Sector Stabilization',
        success_outcome: {
          text: 'Order holds across the Core.',
          stat_changes: { morale: 4 },
          credits_delta: 0,
          reputation_delta: {},
          death_chance: 0,
        },
      },
    ],
  };

  // Case 1: Save with persisted pendingProceduralEvent re-hydrates on cold load and resolves cleanly
  const savedWithPayload: CharacterState = {
    ...base,
    age: 35,
    pendingEventId: procEvent.id,
    pendingProceduralEvent: procEvent,
  };
  const restored = migrateCharacterState(JSON.parse(JSON.stringify(savedWithPayload)));
  assert.ok(restored, 'Migrated character should not be null');
  assert.equal(restored!.pendingEventId, procEvent.id);
  assert.ok(
    getEventById(catalog, restored!.pendingEventId, restored!),
    'Persisted procedural event must be re-registered on cold load'
  );
  const resolved = resolveEventChoice(restored!, 'stabilize_sector', catalog);
  assert.equal(resolved.success, true);
  assert.equal(resolved.state.pendingEventId, null);
  assert.equal(resolved.state.pendingProceduralEvent, null);

  // Case 2: Legacy save with an unresolvable proc_* ID clears pendingEventId instead of soft-locking
  const ghostId = 'proc_high_tier_unregistered_legacy_save_999';
  assert.equal(getRegisteredProceduralEvent(ghostId), undefined);
  const legacySaved: CharacterState = {
    ...base,
    age: 35,
    pendingEventId: ghostId,
    pendingProceduralEvent: null,
  };
  const recovered = migrateCharacterState(JSON.parse(JSON.stringify(legacySaved)));
  assert.ok(recovered);
  assert.equal(
    recovered!.pendingEventId,
    ghostId,
    'The migration boundary must not discard a decision before the era catalog loads'
  );
  const hydrated = recoverPendingDecisions(recovered!, catalog, recovered!.eraId);
  assert.equal(hydrated.state.pendingEventId, null, 'Unresolvable procedural event clears after era load');
  assert.ok(hydrated.message);
});

test('Auxiliary life systems enforce alive, prison, and age guards across Droids, Venues, Holocrons, Force Path, and Senate', () => {
  const catalog = buildCatalogForEra('clone_wars');
  const adult = createCharacter(catalog, {
    name: 'Master Vex',
    speciesId: 'human',
    eraId: 'clone_wars',
    homeworld: PLANETS[0].name,
    forceSensitive: true,
  });
  const imprisoned: CharacterState = incarcerateCharacter(
    {
      ...adult,
      age: 32,
      credits: 200000,
      actionsRemaining: 5,
      forceLevel: 70,
      factionId: 'galactic_republic',
      currentJobId: 'cw_rep_senator',
    },
    3,
    'Test Detention',
    catalog
  );

  // Imprisoned adult blocked across all auxiliary life systems
  assert.equal(buildOrPurchaseCustomDroid(imprisoned, 'astromech_r_series', 'R4').state.customDroids?.length ?? 0, 0);
  assert.equal(tameExoticCreature(imprisoned, 'loth_cat').state.tamedCreatures?.length ?? 0, 0);
  assert.equal(acquireVenueBusiness(imprisoned, 'spaceport_cantina', catalog).state.ownedVenues?.length ?? 0, 0);
  // A funded company cannot bypass prison/death locks merely because its reserve
  // is independent of the owner. Establish the company through the real job API.
  const hired=applyForJob({...adult,age:32,credits:200000,actionsRemaining:5,currentJobId:null,stats:{...adult.stats,intellect:95,charisma:95},factionId:'independent_civilian'},'cw_civ_business_owner',catalog);
  assert.ok(hired.success,hired.message);
  const cost=getVenuePurchaseOffer(hired.state,'spaceport_cantina',catalog).cost;
  const funded=transferBusinessCapital(hired.state,catalog,'contribute',cost);
  assert.ok(funded.success,funded.message);
  assert.ok(getVenuePurchaseOffer(funded.state,'spaceport_cantina',catalog).allowed);
  for(const blocked of [{...funded.state,prison:imprisoned.prison},{...funded.state,alive:false}]){
    const result=acquireVenueBusiness(blocked,'spaceport_cantina',catalog);
    assert.equal(result.state,blocked,'Blocked venue purchase leaves company treasury and household untouched');
  }
  assert.match(
    executeHolocronLegacyAction(imprisoned, 'record_personal_holocron', catalog).summary,
    /imprisoned/i
  );
  assert.equal(executeForcePathAction(imprisoned, 'attempt_jedi_trial', catalog).success, false);
  assert.equal(executeSenateLobbyAction(imprisoned, 'persuade_delegation', catalog).success, false);

  // Deceased adult blocked
  const deceased: CharacterState = { ...adult, age: 50, alive: false, credits: 200000 };
  assert.match(
    buildOrPurchaseCustomDroid(deceased, 'astromech_r_series', 'R4').summary,
    /deceased/i
  );
  assert.match(
    executeHolocronLegacyAction(deceased, 'record_personal_holocron', catalog).summary,
    /deceased/i
  );

  // Newborn infant blocked from Holocron recording / Force Ghost attunement
  const infant: CharacterState = { ...adult, age: 0, forceLevel: 60, actionsRemaining: 5 };
  assert.match(
    executeHolocronLegacyAction(infant, 'record_personal_holocron', catalog).summary,
    /Age 14\+/i
  );
  assert.match(
    executeHolocronLegacyAction(infant, 'attune_force_ghost', catalog).summary,
    /Age 14\+/i
  );
});

test('Live multi-decade playthrough simulation across all eras (Force & non-Force) runs cleanly with zero invariant violations', () => {
  for (let eraIdx = 0; eraIdx < BASE_CATALOG.eras.length; eraIdx++) {
    const era = BASE_CATALOG.eras[eraIdx];

    for (const forceSensitive of [true, false]) {
      const rng = makeSeededRng((eraIdx + 1) * 1009 + (forceSensitive ? 17 : 53));
      let catalog = buildCatalogForEra(era.id);
      const activeFactions = getActiveFactionsForEra(catalog, era.id);
      const startFac = forceSensitive
        ? (activeFactions.find(
            (f) => f.forcePolicy === 'encouraged' || f.forcePolicy === 'dark_preferred'
          ) ?? activeFactions[0])
        : (activeFactions.find((f) => f.id !== 'jedi_order' && f.id !== 'sith_empire') ??
            activeFactions[0]);

      let state: CharacterState = {
        ...createCharacter(catalog, {
          name: `Sim_${era.id}_${forceSensitive ? 'F' : 'NF'}`,
          speciesId: 'human',
          eraId: era.id,
          homeworld: PLANETS[0].name,
          forceSensitive,
        }),
        factionId: startFac.id,
      };

      for (let yr = 0; yr < 55 && state.alive; yr++) {
        catalog = buildCatalogForEra(state.eraId);

        // State invariants every year
        for (const [statKey, val] of Object.entries(state.stats)) {
          assert.ok(
            typeof val === 'number' && !Number.isNaN(val),
            `[${era.id}] NaN stat ${statKey} at age ${state.age}`
          );
        }
        assert.ok(!Number.isNaN(state.credits), `[${era.id}] NaN credits at age ${state.age}`);
        if (state.currentJobId) {
          assert.ok(
            jobsForEra(state.eraId).some((j) => j.id === state.currentJobId) ||
              Boolean(state.galacticState?.activeAlternateEra),
            `[${era.id}->${state.eraId}] Orphan currentJobId "${state.currentJobId}" at age ${state.age}`
          );
        }
        const curActiveFactions = new Set(
          getActiveFactionsForEra(catalog, state.eraId).map((f) => f.id)
        );
        assert.ok(
          curActiveFactions.has(state.factionId),
          `[${era.id}->${state.eraId}] Inactive factionId "${state.factionId}" at age ${state.age}`
        );

        // Resolve pending era transition
        if (state.pendingTransitionId) {
          const tr = TRANSITIONS.find((t) => t.id === state.pendingTransitionId);
          assert.ok(tr, `[${era.id}] Missing transition ${state.pendingTransitionId}`);
          const nextCatalog = buildCatalogForEra(tr.from_era, jobsForEra(tr.to_era));
          const outcome = getTransitionOutcomeForCharacter(tr, state, nextCatalog);
          const tres = resolveEraTransition(state, outcome.choices[0].id, nextCatalog, rng);
          assert.equal(tres.success, true, `[${era.id}] Transition resolution failed: ${tres.message}`);
          state = tres.state;
          catalog = buildCatalogForEra(state.eraId);
        }

        // Resolve pending career milestone
        if (state.pendingCareerMilestoneId) {
          const ms = MILESTONES.find((m) => m.id === state.pendingCareerMilestoneId);
          if (ms) {
            state = resolveCareerMilestone(state, ms.choices[0].id, catalog).state;
          }
        }

        // Resolve pending event (verifying both static & procedural events resolve via getEventById)
        if (state.pendingEventId) {
          const ev = getEventById(catalog, state.pendingEventId, state);
          assert.ok(
            ev,
            `[${era.id}] Pending event "${state.pendingEventId}" unresolvable in era "${state.eraId}"`
          );
          if (ev.choices.length > 0) {
            state = resolveEventChoice(state, ev.choices[0].id, catalog, rng).state;
          }
        }

        // Adult gameplay loop: hire -> execute duty op -> promote -> train Force power
        if (state.alive && state.age >= 18 && !state.prison) {
          if (!state.currentJobId && !state.retirement) {
            const t1Jobs = catalog.jobs.filter(
              (j) =>
                (j.rankTier || 1) === 1 &&
                (!j.requirements.force.requiredSensitive || state.forceSensitive)
            );
            for (const j of t1Jobs) {
              const hired = applyForJob(state, j.id, catalog);
              if (hired.success) {
                state = hired.state;
                break;
              }
            }
          }
          if (state.currentJobId) {
            const ops = getAvailableJobOperations(state, catalog);
            if (ops.length > 0 && state.actionsRemaining > 0) {
              state = executeJobOperation(state, ops[0].id, catalog, rng).state;
            }
            const readyPromo = getPromotionOptions(state, catalog).find((o) => o.eligible);
            if (readyPromo) {
              state = promoteCharacter(state, catalog, readyPromo.targetJob.id).state;
            }
          }
          if (state.age === 30 && state.forceSensitive && state.forceLevel >= 15) {
            const fp = FORCE_POWERS.find((p) => p.min_force_stat <= state.forceLevel);
            if (fp) {
              state = trainForcePower(state, fp.id, catalog).state;
            }
          }
        }

        state = ageUpYear(state, catalog, rng);
      }
    }
  }
});
