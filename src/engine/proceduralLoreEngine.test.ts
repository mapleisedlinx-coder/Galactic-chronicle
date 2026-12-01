import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { BASE_CATALOG } from './catalog';
import {
  ageUpYear,
  applyMinigameOutcome,
  createCharacter,
  evaluateDivergenceEngine,
  executeGalacticDirective,
  getAnnualEconomyBreakdown,
  getAvailableDecreeDoctrines,
  getAvailableDivergenceScenarios,
  getEffectiveEraData,
  getEffectivePlanets,
  getEventById,
  getGalacticDirectivesForCharacter,
  getJobById,
  getJobsForEra,
  getPromotionOptions,
  getRelevantLoreEntries,
  getSovereigntySummaryForCharacter,
  getTierAuthorityProfile,
  getTransitionById,
  getTransitionOutcomeForCharacter,
  getTransitionOutcomeForFaction,
  hydrateCatalogForEra,
  promoteCharacter,
  resolveEraTransition,
} from './engine';
import type { GameCatalog } from './types';

function createLocalFileFetcher() {
  return async (url: string): Promise<unknown> => {
    const rel = url.replace(/^(?:\.\/|\/)+/, '');
    const fullPath = path.resolve(process.cwd(), 'public', rel);
    const raw = await fs.readFile(fullPath, 'utf-8');
    return JSON.parse(raw);
  };
}

async function loadFullEraCatalog(eraId: string): Promise<GameCatalog> {
  return hydrateCatalogForEra(BASE_CATALOG, eraId, { fetcher: createLocalFileFetcher() });
}

test('Tier Authority Profile scales galactic impact non-linearly from Tier 1 (5%) to Tier 10 (100%) across 12 directives', async () => {
  const catalog = await loadFullEraCatalog('clone_wars');

  // Unassigned citizen -> Tier 0 (0% impact)
  const unassigned = createCharacter(catalog, {
    name: 'Jace Sol',
    eraId: 'clone_wars',
    factionId: 'galactic_republic',
    startingAge: 22,
  });
  const tier0 = getTierAuthorityProfile(unassigned, catalog);
  assert.equal(tier0.rankTier, 0);
  assert.equal(tier0.impactPct, 0);

  // Tier 1 Clone Trooper -> 5% impact, only field_operation unlocked
  const tier1State = {
    ...unassigned,
    currentJobId: 'cw_rep_clone_trooper',
    highestRankTier: 1,
  };
  const tier1 = getTierAuthorityProfile(tier1State, catalog);
  assert.equal(tier1.rankTier, 1);
  assert.equal(tier1.impactPct, 5);

  const tier1Directives = getGalacticDirectivesForCharacter(tier1State, catalog);
  const unlockedTier1 = tier1Directives.filter((d) => d.unlocked);
  assert.equal(unlockedTier1.length, 1);
  assert.equal(unlockedTier1[0].id, 'field_operation');

  // Tier 5 Sector Governor-General -> 50% impact, unlocks 6 directives through sector mobilization & planetary annexation
  const tier5State = {
    ...unassigned,
    currentJobId: 'cw_rep_sector_governor',
    highestRankTier: 5,
  };
  const tier5 = getTierAuthorityProfile(tier5State, catalog);
  assert.equal(tier5.rankTier, 5);
  assert.equal(tier5.impactPct, 50);

  const tier5Directives = getGalacticDirectivesForCharacter(tier5State, catalog);
  const unlockedTier5Ids = tier5Directives.filter((d) => d.unlocked).map((d) => d.id);
  assert.deepEqual(unlockedTier5Ids, [
    'field_operation',
    'special_assignment',
    'planetary_charter',
    'establish_academy',
    'sector_mobilization',
    'annex_planet',
  ]);

  // Tier 10 Supreme Chancellor -> 100% impact, all 12 directives unlocked including Mega-Projects, Supreme Decrees & Timeline Divergence
  const chancellorState = {
    ...unassigned,
    currentJobId: 'cw_rep_supreme_chancellor',
    highestRankTier: 10,
  };
  const tier10 = getTierAuthorityProfile(chancellorState, catalog);
  assert.equal(tier10.rankTier, 10);
  assert.equal(tier10.impactPct, 100);
  assert.equal(tier10.trackCategory, 'political');

  const tier10Directives = getGalacticDirectivesForCharacter(chancellorState, catalog);
  assert.equal(tier10Directives.length, 12);
  assert.equal(tier10Directives.every((d) => d.unlocked), true);
});

test('Low-tier directives have minimal impact (+1% hegemony) while high-tier directives annex worlds, enact permanent decrees, and diverge the timeline', async () => {
  const catalog = await loadFullEraCatalog('clone_wars');
  const baseChar = createCharacter(catalog, {
    name: 'Valen Tarkin',
    eraId: 'clone_wars',
    factionId: 'galactic_republic',
    startingAge: 32,
  });

  // Tier 1 Field Operation: minimal +1% hegemony shift
  const tier1Char = {
    ...baseChar,
    currentJobId: 'cw_rep_clone_trooper',
    highestRankTier: 1,
    credits: 50000,
  };
  const initialRepPower =
    tier1Char.galacticState?.factionPowerBalance.galactic_republic ?? 50;
  const fieldRes = executeGalacticDirective(tier1Char, 'field_operation', catalog, () => 0.1);
  assert.equal(fieldRes.success, true);
  const postFieldPower =
    fieldRes.state.galacticState?.factionPowerBalance.galactic_republic ?? 0;
  assert.equal(postFieldPower - initialRepPower, 1);

  // Tier 1 attempting Supreme Decree or Timeline Divergence is blocked
  const blockedDecree = executeGalacticDirective(tier1Char, 'supreme_decree', catalog, () => 0.1);
  assert.equal(blockedDecree.success, false);
  assert.equal(blockedDecree.outcome, 'blocked');

  // Tier 10 Supreme Chancellor executing high-tier directives
  const supremeChar = {
    ...baseChar,
    currentJobId: 'cw_rep_supreme_chancellor',
    highestRankTier: 10,
    credits: 250000,
    stats: {
      health: 95,
      morale: 95,
      intellect: 95,
      combat: 95,
      charisma: 95,
    },
  };

  // 1. Annex Planet flips a rival world's controlling_faction in effectivePlanets
  const annexRes = executeGalacticDirective(supremeChar, 'annex_planet', catalog, () => 0.1);
  assert.equal(annexRes.success, true);
  const overrides = annexRes.state.galacticState?.planetControlOverrides ?? {};
  assert.ok(Object.keys(overrides).length >= 1, 'Expected at least 1 planet controller flipped');
  const flippedPlanetId = Object.keys(overrides)[0];
  const effectivePlanets = getEffectivePlanets(annexRes.state, catalog);
  const flippedPlanet = effectivePlanets.find((p) => p.id === flippedPlanetId);
  assert.equal(flippedPlanet?.controlling_faction, 'galactic_republic');

  // 2. Supreme Decree enacts a permanent Galactic Decree that adds annual stipend to economy breakdown
  const decreeRes = executeGalacticDirective(
    { ...annexRes.state, actionsRemaining: 3 },
    'supreme_decree',
    catalog,
    () => 0.1
  );
  assert.equal(decreeRes.success, true);
  assert.equal(decreeRes.state.galacticState?.activeGalacticDecrees.length, 1);
  const enactedDecree = decreeRes.state.galacticState!.activeGalacticDecrees[0];
  assert.ok(enactedDecree.annualCreditModifier > 0);
  const econ = getAnnualEconomyBreakdown(decreeRes.state, catalog);
  assert.ok(econ.milestoneStipend >= enactedDecree.annualCreditModifier);

  // 3. Diverge Timeline launches a procedural Canon/Legends Alternate Era, suspends predetermined transitions, and spawns procedural jobs & lore
  const divergeRes = executeGalacticDirective(
    { ...decreeRes.state, actionsRemaining: 3 },
    'diverge_timeline',
    catalog,
    () => 0.1
  );
  assert.equal(divergeRes.success, true);
  assert.equal(divergeRes.state.galacticState?.timelineMode, 'divergent');
  assert.ok(divergeRes.state.galacticState?.activeAlternateEra);
  assert.equal(
    divergeRes.state.galacticState?.activeAlternateEra?.name,
    'The Ruusan Sovereign Republic'
  );

  // Effective era data now reflects the procedural Alternate Era
  const effectiveEra = getEffectiveEraData(divergeRes.state, catalog);
  assert.equal(effectiveEra?.name, 'The Ruusan Sovereign Republic');
  assert.ok((effectiveEra?.galacticMilestones.length ?? 0) >= 4);

  // Procedural Sovereign jobs and events are registered and queryable via 2-arg getJobById & getEventById
  const sovereignJobId = divergeRes.state.currentJobId;
  assert.ok(sovereignJobId);
  const sovereignJob = getJobById(catalog, sovereignJobId);
  assert.ok(sovereignJob, 'Expected procedural sovereign job to resolve via getJobById');
  assert.equal(sovereignJob?.rankTier, 15);
  assert.ok(
    sovereignJob?.rankLabel.startsWith('Tier XV'),
    `Expected Tier XV label, got ${sovereignJob?.rankLabel}`
  );
  assert.equal(divergeRes.state.highestRankTier, 15);

  const altJobs = divergeRes.state.galacticState?.activeAlternateEra?.proceduralJobs ?? [];
  assert.equal(altJobs[1]?.rankTier, 14);
  assert.equal(altJobs[2]?.rankTier, 13);

  const eraJobs = getJobsForEra(catalog, divergeRes.state.eraId);
  assert.ok(
    eraJobs.some((j) => j.id.startsWith('alt_')),
    'Expected procedural alternate-timeline jobs in getJobsForEra'
  );

  const procEvent = divergeRes.state.galacticState?.activeAlternateEra?.proceduralEvents[0];
  assert.ok(procEvent);
  assert.ok(getEventById(catalog, procEvent.id), 'Expected procedural event to resolve via getEventById');

  // Procedural lore entry is prioritized at the top of getRelevantLoreEntries
  const relevantLore = getRelevantLoreEntries(divergeRes.state, catalog);
  assert.ok(relevantLore.length > 0);
  assert.ok(relevantLore[0].id.startsWith('lore_alt_era_'));
});

test('Divergent timeline suspends predetermined Order 66 era transition at 19 BBY while high-tier leaders in canonical timeline can diverge during Order 66', async () => {
  const catalog = await loadFullEraCatalog('clone_wars');
  const order66 = getTransitionById(catalog, 'trans_19_bby_order_66');
  assert.ok(order66, 'Expected Order 66 transition in transitions.json');

  // Base getTransitionOutcomeForFaction remains 3 canonical choices
  const baseFactionOutcome = getTransitionOutcomeForFaction(order66, 'galactic_republic');
  assert.equal(baseFactionOutcome.choices.length, 3);

  // Low-tier character at Order 66 only gets the 3 canonical choices
  const rookie = {
    ...createCharacter(catalog, {
      name: 'CT-4412',
      eraId: 'clone_wars',
      factionId: 'galactic_republic',
      startingAge: 21,
    }),
    currentYear: -19,
    currentJobId: 'cw_rep_clone_trooper',
    highestRankTier: 1,
    pendingTransitionId: order66.id,
  };
  const rookieOutcome = getTransitionOutcomeForCharacter(order66, rookie, catalog);
  assert.equal(rookieOutcome.choices.length, 3);

  // High-tier character (Supreme General / Fleet Admiral / Supreme Chancellor, Tier 6+) gets the 4th Sovereign Timeline Divergence choice
  const highGeneral = {
    ...rookie,
    name: 'General Kaelen Vey',
    currentJobId: 'cw_rep_supreme_chancellor',
    highestRankTier: 10,
  };
  const generalOutcome = getTransitionOutcomeForCharacter(order66, highGeneral, catalog);
  assert.equal(generalOutcome.choices.length, 4);
  const divChoice = generalOutcome.choices.find((c) => c.isTimelineDivergence);
  assert.ok(divChoice, 'Expected Sovereign Timeline Divergence choice for Tier 10 leader');

  // Resolving the divergence choice rewrites the timeline instead of forcing the canonical Galactic Empire transition
  const resolved = resolveEraTransition(highGeneral, divChoice.id, catalog, () => 0.1);
  assert.equal(resolved.success, true);
  assert.equal(resolved.state.pendingTransitionId, null);
  assert.equal(resolved.state.galacticState?.timelineMode, 'divergent');
  assert.ok(resolved.state.galacticState?.activeAlternateEra);
  assert.equal(resolved.state.highestRankTier, 15);
  assert.equal(resolved.state.galacticState?.activeAlternateEra?.proceduralJobs[0]?.rankTier, 15);

  // Aging up across -19 BBY while already in a divergent timeline does NOT trigger predetermined Order 66 transition
  const divergentAt20Bby = {
    ...resolved.state,
    currentYear: -20,
    pendingTransitionId: null,
    pendingEventId: null,
    pendingCareerMilestoneId: null,
    triggeredTransitions: [],
  };
  const agedTo19Bby = ageUpYear(divergentAt20Bby, catalog, () => 0.99);
  assert.equal(agedTo19Bby.currentYear, -19);
  assert.equal(
    agedTo19Bby.pendingTransitionId,
    null,
    'Predetermined transitions.json must not fire once timeline has diverged'
  );
});

test('Promotions require longer tier-scaled tenure and faction standing, can be fast-tracked with Duty Merit, and grant impactful Promotion Investiture rewards', async () => {
  const catalog = await loadFullEraCatalog('clone_wars');
  const baseOfficer = createCharacter(
    catalog,
    {
      name: 'Captain Aris Thorne',
      eraId: 'clone_wars',
      factionId: 'galactic_republic',
      startingAge: 26,
    },
    () => 0.85
  );

  // Tier 2 -> Tier 3 promotion (from cw_rep_junior_representative) requires 4 base years, 20+ Merit, and 65+ faction standing
  const tier2Rep = {
    ...baseOfficer,
    currentJobId: 'cw_rep_junior_representative',
    highestRankTier: 2,
    yearsInCurrentJob: 3,
    promotionMerit: 0,
    stats: {
      health: 75,
      morale: 75,
      intellect: 68,
      combat: 40,
      charisma: 72,
    },
    factionRep: {
      ...baseOfficer.factionRep,
      galactic_republic: 65,
    },
  };

  const branchesBeforeMerit = getPromotionOptions(tier2Rep, catalog);
  assert.ok(branchesBeforeMerit.length >= 1);
  const tier3Branch = branchesBeforeMerit[0];
  assert.equal(tier3Branch.targetJob.rankTier, 3);
  assert.equal(tier3Branch.baseYearsRequired, 4);
  assert.equal(tier3Branch.effectiveYearsRequired, 4);
  assert.equal(tier3Branch.requiredMerit, 20);
  assert.equal(tier3Branch.eligible, false, 'Should require 4 years and 20+ Merit without fast-track');
  assert.ok((tier3Branch.rewardPreview?.signingBonusCredits ?? 0) > 0);
  assert.ok(tier3Branch.rewardPreview?.investitureCommendationName);

  // Winning two job duty minigames awards 44+ Duty Merit, unlocking Fast-Track Field Commission (-1 yr at 40+ merit)
  const firstMinigameRes = applyMinigameOutcome(
    tier2Rep,
    {
      mode: 'job',
      id: 'job_senate_debate',
      title: 'Senate Committee Debate',
      score: 85,
      won: true,
    },
    catalog
  );
  assert.equal(firstMinigameRes.success, true);
  const afterMinigameRes = applyMinigameOutcome(
    firstMinigameRes.state,
    {
      mode: 'job',
      id: 'job_senate_debate',
      title: 'Senate Committee Debate',
      score: 85,
      won: true,
    },
    catalog
  );
  assert.equal(afterMinigameRes.success, true);
  const afterMinigame = afterMinigameRes.state;
  assert.ok((afterMinigame.promotionMerit ?? 0) >= 40);

  const branchesAfterMerit = getPromotionOptions(afterMinigame, catalog);
  const fastTrackedBranch = branchesAfterMerit[0];
  assert.ok(fastTrackedBranch);
  assert.equal(fastTrackedBranch.effectiveYearsRequired, 3);
  assert.equal(fastTrackedBranch.fastTrackActive, true);
  assert.equal(fastTrackedBranch.eligible, true);

  // Executing promotion grants Signing Bonus credits, +3..+5 command stats, faction hegemony boost, and Tier 3 Investiture Regalia
  const creditsBefore = afterMinigame.credits;
  const charismaBefore = afterMinigame.stats.charisma;
  const hegemonyBefore =
    afterMinigame.galacticState?.factionPowerBalance.galactic_republic ?? 50;

  const promoRes = promoteCharacter(
    afterMinigame,
    catalog,
    fastTrackedBranch.targetJob.id
  );
  assert.equal(promoRes.success, true);
  assert.ok(
    promoRes.state.credits > creditsBefore,
    'Promotion must award Signing Bonus credits'
  );
  assert.ok(
    promoRes.state.stats.charisma > charismaBefore,
    'Promotion must permanently increase command stats'
  );
  const hegemonyAfter =
    promoRes.state.galacticState?.factionPowerBalance.galactic_republic ?? 0;
  assert.ok(hegemonyAfter > hegemonyBefore, 'Promotion must boost faction galactic hegemony');
  assert.ok(
    (promoRes.state.ownedUniqueGear ?? []).some((g) =>
      g.itemId.startsWith('investiture_tier_3_')
    ),
    'Tier 3 promotion must confer procedural Rank Investiture Regalia'
  );
});

test('Expanded Procedural Lore Engine supports selectable Decree Doctrines, Target Planet Annexation, Superprojects, Sabotage, and Alternate Timeline Blueprints', async () => {
  const catalog = await loadFullEraCatalog('clone_wars');
  const chancellor = {
    ...createCharacter(catalog, {
      name: 'Chancellor Sera Valorum',
      eraId: 'clone_wars',
      factionId: 'galactic_republic',
      startingAge: 44,
    }),
    currentJobId: 'cw_rep_supreme_chancellor',
    highestRankTier: 10,
    credits: 450000,
    actionsRemaining: 3,
    stats: {
      health: 95,
      morale: 95,
      intellect: 95,
      combat: 90,
      charisma: 95,
    },
  };

  // 1. Verify selectable Decree Doctrines and Divergence Scenarios
  const doctrines = getAvailableDecreeDoctrines(chancellor, catalog);
  assert.equal(doctrines.length, 4);
  const scenarios = getAvailableDivergenceScenarios(chancellor, catalog);
  assert.ok(scenarios.length >= 4);

  // 2. Selectable target planet annexation flips the specific chosen planet
  const effectiveBefore = getEffectivePlanets(chancellor, catalog);
  const targetPlanet = effectiveBefore.find(
    (p) => p.controlling_faction !== 'galactic_republic'
  );
  assert.ok(targetPlanet);
  const annexSpecific = executeGalacticDirective(
    chancellor,
    'annex_planet',
    catalog,
    () => 0.1,
    { targetPlanetId: targetPlanet.id }
  );
  assert.equal(annexSpecific.success, true);
  assert.equal(
    annexSpecific.state.galacticState?.planetControlOverrides[targetPlanet.id],
    'galactic_republic'
  );

  // 3. Selectable Supreme Decree Doctrine enacts the chosen doctrine
  const chosenDoctrine = doctrines[1]; // Commerce doctrine
  const decreeSpecific = executeGalacticDirective(
    { ...annexSpecific.state, actionsRemaining: 3 },
    'supreme_decree',
    catalog,
    () => 0.1,
    { doctrineId: chosenDoctrine.id }
  );
  assert.equal(decreeSpecific.success, true);
  const latestDecree = decreeSpecific.state.galacticState?.activeGalacticDecrees[0];
  assert.ok(latestDecree);
  assert.ok(latestDecree.title.includes(chosenDoctrine.title));

  // 4. Black-Ops Deep Sabotage slashes rival faction hegemony
  const rivalId =
    Object.keys(decreeSpecific.state.galacticState?.factionPowerBalance ?? {}).find(
      (fid) => fid !== 'galactic_republic'
    ) ?? 'separatist_alliance';
  const rivalBefore =
    decreeSpecific.state.galacticState?.factionPowerBalance[rivalId] ?? 45;
  const sabotageRes = executeGalacticDirective(
    { ...decreeSpecific.state, actionsRemaining: 3 },
    'black_ops_sabotage',
    catalog,
    () => 0.1
  );
  assert.equal(sabotageRes.success, true);
  const rivalAfter =
    sabotageRes.state.galacticState?.factionPowerBalance[rivalId] ?? 45;
  assert.ok(rivalAfter < rivalBefore, 'Black-ops sabotage must reduce rival faction hegemony');

  // 5. Commission Sovereign Mega-Project unlocks a permanent command asset and decree stipend
  const megaRes = executeGalacticDirective(
    { ...sabotageRes.state, actionsRemaining: 3, credits: 500000 },
    'commission_superproject',
    catalog,
    () => 0.1
  );
  assert.equal(megaRes.success, true);
  assert.ok(
    (megaRes.state.ownedUniqueGear ?? []).some((g) => g.itemId.startsWith('superproject_')),
    'Superproject directive must confer a permanent sovereign command asset'
  );

  // 6. Selectable procedural Divergence Scenario launches the chosen custom blueprint
  const customScenario = scenarios.find((s) => s.id.startsWith('proc_scen_imperium_'));
  assert.ok(customScenario);
  const divergeCustom = executeGalacticDirective(
    { ...megaRes.state, actionsRemaining: 3, credits: 500000 },
    'diverge_timeline',
    catalog,
    () => 0.1,
    { scenarioId: customScenario.id }
  );
  assert.equal(divergeCustom.success, true);
  assert.equal(
    divergeCustom.state.galacticState?.activeAlternateEra?.name,
    customScenario.name
  );
});

test('DivergenceEngine function checks high-tier stat thresholds and allows forcing predetermined historical branches', async () => {
  const catalog = await loadFullEraCatalog('clone_wars');
  const order66 = getTransitionById(catalog, 'trans_19_bby_order_66');
  assert.ok(order66);

  // Low-tier character fails DivergenceEngine evaluation
  const rookie = {
    ...createCharacter(catalog, {
      name: 'Rookie Clone',
      eraId: 'clone_wars',
      factionId: 'galactic_republic',
      startingAge: 20,
    }),
    currentJobId: 'cw_rep_clone_trooper',
    highestRankTier: 1,
  };
  const rookieEval = evaluateDivergenceEngine(rookie, order66, catalog);
  assert.equal(rookieEval.isEligibleForDivergence, false);
  assert.ok(rookieEval.reasons.length > 0);

  // High-tier Supreme Chancellor meeting stats successfully evaluates and permits forcing the divergent branch
  const chancellor = {
    ...createCharacter(catalog, {
      name: 'Supreme Chancellor Valorum',
      eraId: 'clone_wars',
      factionId: 'galactic_republic',
      startingAge: 50,
    }),
    currentJobId: 'cw_rep_supreme_chancellor',
    highestRankTier: 10,
    stats: { health: 95, morale: 95, intellect: 90, combat: 85, charisma: 95 },
    factionRep: { galactic_republic: 80 },
  };
  const chancellorEval = evaluateDivergenceEngine(chancellor, order66, catalog);
  assert.equal(chancellorEval.isEligibleForDivergence, true);
  assert.equal(chancellorEval.effectiveAuthorityTier, 10);
  assert.equal(chancellorEval.forcedBranchAvailable, true);
  assert.ok(chancellorEval.divergenceChoices.length > 0);
  assert.ok(chancellorEval.divergenceChoices[0].isTimelineDivergence);
});

test('All Supreme and Track-Apex jobs across all 10 eras are Tier 10-15 and have whole (12/12) access to Tier-Scaled Command & Sovereignty Directives', async () => {
  const allEras = BASE_CATALOG.eras.map((e) => e.id);
  let totalSupremeTested = 0;

  for (const eraId of allEras) {
    const catalog = await loadFullEraCatalog(eraId);
    const byId = new Map(catalog.jobs.map((j) => [j.id, j]));

    // Every terminal / track-apex job in this era must be Tier 10 to Tier 15
    const terminalJobs = catalog.jobs.filter((j) => {
      const nextIds = [
        ...(j.promotionPath.branchJobIds ?? []),
        ...(j.promotion_paths ?? []),
        ...(j.promotionPath.nextJobId ? [j.promotionPath.nextJobId] : []),
      ].filter((id) => byId.has(id));
      return nextIds.length === 0;
    });

    assert.ok(terminalJobs.length > 0, `Expected terminal supreme jobs in era ${eraId}`);

    for (const supJob of terminalJobs) {
      assert.ok(
        supJob.rankTier >= 10 && supJob.rankTier <= 15,
        `Supreme job ${supJob.id} (${supJob.title}) in ${eraId} should be Tier 10-15, got Tier ${supJob.rankTier}`
      );

      const charState = {
        ...createCharacter(catalog, {
          name: 'Sovereign Leader',
          eraId,
          factionId: supJob.faction,
          startingAge: 38,
          forceSensitive: Boolean(supJob.requirements.force.requiredSensitive),
        }),
        currentJobId: supJob.id,
        highestRankTier: supJob.rankTier,
        credits: 250000,
      };

      const profile = getTierAuthorityProfile(charState, catalog);
      assert.equal(
        profile.isTrackApex,
        true,
        `Expected ${supJob.id} to be recognized as Track Apex / Supreme`
      );
      assert.ok(
        profile.effectiveAuthorityTier >= 10,
        `Expected ${supJob.id} effectiveAuthorityTier >= 10, got ${profile.effectiveAuthorityTier}`
      );
      assert.equal(
        profile.impactPct,
        100,
        `Expected ${supJob.id} to have 100% Galactic Impact, got ${profile.impactPct}%`
      );

      const directives = getGalacticDirectivesForCharacter(charState, catalog);
      assert.equal(directives.length, 12);
      const unlockedCount = directives.filter((d) => d.unlocked).length;
      assert.equal(
        unlockedCount,
        12,
        `Expected Supreme job ${supJob.id} (${supJob.title}) to unlock all 12/12 directives, got ${unlockedCount}/12`
      );
      totalSupremeTested += 1;
    }
  }

  // Spot-check specific Chancellors & Governors mentioned by user
  const njoCatalog = await loadFullEraCatalog('new_jedi_order');
  const freeWorldsChancellor = njoCatalog.jobs.find((j) => j.id === 'njo_nr_coalition_chancellor');
  assert.equal(freeWorldsChancellor?.rankTier, 12);

  const mwCatalog = await loadFullEraCatalog('mandalorian_wars');
  const freeSectorGovernor = mwCatalog.jobs.find((j) => j.id === 'mw_civ_neutral_governor');
  assert.equal(freeSectorGovernor?.rankTier, 10);

  const dojCatalog = await loadFullEraCatalog('dawn_of_jedi');
  const firstChancellor = dojCatalog.jobs.find((j) => j.id === 'doj_rep_first_chancellor');
  assert.equal(firstChancellor?.rankTier, 12);

  assert.ok(totalSupremeTested >= 100, `Tested ${totalSupremeTested} supreme jobs across 10 eras`);
});

test('getSovereigntySummaryForCharacter computes visual Sovereignty Echelon (0-V) and specific command actions unlocked by rank tier', async () => {
  const catalog = await loadFullEraCatalog('clone_wars');
  const baseChar = createCharacter(catalog, {
    name: 'Kaelen Ordo',
    eraId: 'clone_wars',
    factionId: 'galactic_republic',
    startingAge: 28,
  });

  // Unassigned -> Sovereignty Level 0, 0/12 actions
  const lvl0 = getSovereigntySummaryForCharacter(baseChar, catalog);
  assert.equal(lvl0.sovereigntyLevel, 0);
  assert.equal(lvl0.sovereigntyRoman, '0');
  assert.equal(lvl0.unlockedCount, 0);
  assert.equal(lvl0.totalDirectives, 12);
  assert.equal(lvl0.nextUnlockTier, 1);

  // Tier 1 Clone Trooper -> Sovereignty Level 1 (Echelon I), 1/12 actions
  const lvl1 = getSovereigntySummaryForCharacter(
    { ...baseChar, currentJobId: 'cw_rep_clone_trooper', highestRankTier: 1 },
    catalog
  );
  assert.equal(lvl1.sovereigntyLevel, 1);
  assert.equal(lvl1.sovereigntyRoman, 'I');
  assert.equal(lvl1.unlockedCount, 1);
  assert.equal(lvl1.echelons[0].status, 'active');
  assert.equal(lvl1.echelons[1].status, 'locked');

  // Tier 5 Sector Governor-General -> Sovereignty Level 3 (Echelon III), 6/12 actions
  const lvl3 = getSovereigntySummaryForCharacter(
    { ...baseChar, currentJobId: 'cw_rep_sector_governor', highestRankTier: 5 },
    catalog
  );
  assert.equal(lvl3.sovereigntyLevel, 3);
  assert.equal(lvl3.sovereigntyRoman, 'III');
  assert.equal(lvl3.unlockedCount, 6);
  assert.equal(lvl3.echelons[0].status, 'unlocked');
  assert.equal(lvl3.echelons[1].status, 'unlocked');
  assert.equal(lvl3.echelons[2].status, 'active');
  assert.equal(lvl3.echelons[3].status, 'locked');

  // Supreme Chancellor -> Sovereignty Level 5 (Echelon V), isSupreme: true, 12/12 actions
  const lvl5 = getSovereigntySummaryForCharacter(
    { ...baseChar, currentJobId: 'cw_rep_supreme_chancellor', highestRankTier: 10 },
    catalog
  );
  assert.equal(lvl5.sovereigntyLevel, 5);
  assert.equal(lvl5.sovereigntyRoman, 'V');
  assert.equal(lvl5.isSupreme, true);
  assert.equal(lvl5.unlockedCount, 12);
  assert.equal(lvl5.nextUnlockTier, null);
  assert.equal(lvl5.echelons[4].status, 'active');
  assert.equal(lvl5.tierActions.every((a) => a.unlocked), true);
});




