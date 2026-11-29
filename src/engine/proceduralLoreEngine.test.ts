import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { BASE_CATALOG } from './catalog';
import {
  ageUpYear,
  createCharacter,
  executeGalacticDirective,
  getAnnualEconomyBreakdown,
  getEffectiveEraData,
  getEffectivePlanets,
  getEventById,
  getGalacticDirectivesForCharacter,
  getJobById,
  getJobsForEra,
  getRelevantLoreEntries,
  getTierAuthorityProfile,
  getTransitionById,
  getTransitionOutcomeForCharacter,
  getTransitionOutcomeForFaction,
  hydrateCatalogForEra,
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

test('Tier Authority Profile scales galactic impact non-linearly from Tier 1 (5%) to Tier 10 (100%)', async () => {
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

  // Tier 5 Sector Governor-General -> 50% impact, unlocks planetary charters, sector mobilization & planetary annexation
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
    'planetary_charter',
    'sector_mobilization',
    'annex_planet',
  ]);

  // Tier 10 Supreme Chancellor -> 100% impact, all 8 directives unlocked including Supreme Decrees & Timeline Divergence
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
  assert.equal(tier10Directives.length, 8);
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
  assert.equal(sovereignJob?.rankTier, 10);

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
