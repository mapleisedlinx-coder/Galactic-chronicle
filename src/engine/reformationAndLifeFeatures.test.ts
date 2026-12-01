import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { BASE_CATALOG } from './catalog';
import {
  advanceAlternateEraCrisis,
  ageUpYear,
  applyMedicalTreatment,
  buildHallOfFameEntry,
  continueAsChild,
  createCharacter,
  createInjuryForCharacter,
  deleteSaveSlot,
  executeFactionDiplomacy,
  executeGalacticDirective,
  executeMythicSovereignAction,
  exportCharacterSaveJson,
  getAnnualEconomyBreakdown,
  getAvailableDivergenceScenarios,
  getFactionDiplomacyOptions,
  getGalacticDirectivesForCharacter,
  getHousingTierById,
  getMythicSovereignActions,
  getPlanetCommodityQuotes,
  getSpouseCareerInfo,
  getTierAuthorityProfile,
  getTransitionById,
  getTransitionOutcomeForCharacter,
  getWarAndDiplomacyEconomyModifiers,
  getYouthTrackById,
  hydrateCatalogForEra,
  importGameStateFromJson,
  listSaveSlots,
  loadGameState,
  migrateCharacterState,
  resolveEraTransition,
  saveGameState,
  selectHousingTier,
  selectYouthTrack,
  setActiveSaveSlotId,
} from './engine';
import type { CharacterState, GameCatalog } from './types';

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

function installMockLocalStorage(): { restore: () => void; store: Map<string, string> } {
  const store = new Map<string, string>();
  const mockStorage = {
    getItem: (key: string) => (store.has(key) ? store.get(key)! : null),
    setItem: (key: string, val: string) => {
      store.set(key, String(val));
    },
    removeItem: (key: string) => {
      store.delete(key);
    },
    clear: () => {
      store.clear();
    },
  };
  const g = globalThis as unknown as { window?: { localStorage?: typeof mockStorage } };
  const prevWindow = g.window;
  g.window = { ...(prevWindow ?? {}), localStorage: mockStorage };
  return {
    store,
    restore: () => {
      if (prevWindow === undefined) {
        delete g.window;
      } else {
        g.window = prevWindow;
      }
    },
  };
}

test('Fix 1: metadata.json, index.html, and vite.config.ts all reflect 11 eras', async () => {
  const [metadataRaw, indexRaw, viteRaw] = await Promise.all([
    fs.readFile(path.resolve(process.cwd(), 'metadata.json'), 'utf-8'),
    fs.readFile(path.resolve(process.cwd(), 'index.html'), 'utf-8'),
    fs.readFile(path.resolve(process.cwd(), 'vite.config.ts'), 'utf-8'),
  ]);
  assert.match(metadataRaw, /11 (?:galactic|Star Wars) eras/i);
  assert.match(indexRaw, /11 (?:galactic|Star Wars) eras/i);
  assert.match(viteRaw, /11 (?:galactic|Star Wars) eras/i);
});

test('Fix 2 & Fix 4: migrateCharacterState upgrades legacy Tier 10 alternate-era sovereign saves to Tier 15 & >= 85,000 cr salary floor', async () => {
  const catalog = await loadFullEraCatalog('clone_wars');
  let state = createCharacter(catalog, {
    name: 'Chancellor Valorum II',
    eraId: 'clone_wars',
    speciesId: 'human',
    factionId: 'galactic_republic',
  });
  const highJob =
    catalog.jobs.find((j) => j.rankTier >= 10 && j.faction === 'galactic_republic') ??
    catalog.jobs.find((j) => j.rankTier >= 10)!;
  state = {
    ...state,
    age: 38,
    credits: 150000,
    currentJobId: highJob.id,
    highestRankTier: 10,
    stats: { ...state.stats, charisma: 90, intellect: 90, combat: 85 },
    factionRep: { ...state.factionRep, [state.factionId]: 95 },
  };
  const div = executeGalacticDirective(state, 'diverge_timeline', catalog, () => 0.1);
  assert.equal(div.success, true);
  assert.ok(div.state.galacticState?.activeAlternateEra);

  const legacyAlt = div.state.galacticState!.activeAlternateEra!;
  const legacyState: CharacterState = {
    ...div.state,
    highestRankTier: 10,
    careerHistory: [
      {
        jobId: legacyAlt.proceduralJobs[0].id,
        title: legacyAlt.proceduralJobs[0].title,
        factionId: state.factionId,
        rankTier: 10,
        startYear: state.currentYear,
        endYear: null,
        yearsServed: 2,
      },
    ],
    galacticState: {
      ...div.state.galacticState!,
      activeGalacticDecrees: div.state.galacticState!.activeGalacticDecrees.map((d) => ({
        ...d,
        enactedAtTier: 10,
      })),
      activeAlternateEra: {
        ...legacyAlt,
        proceduralJobs: legacyAlt.proceduralJobs.map((j) => ({
          ...j,
          rankTier: 10,
          salary: 48000,
        })),
      },
    },
  };

  const migrated = migrateCharacterState(legacyState);
  assert.ok(migrated, 'Migrated state is valid');
  const migratedJobs = migrated.galacticState!.activeAlternateEra!.proceduralJobs;
  assert.equal(migratedJobs[0].rankTier, 15, 'Sovereign procedural job upgraded to Tier 15');
  assert.ok(migratedJobs[0].salary >= 85000, `Sovereign salary floor enforced (${migratedJobs[0].salary})`);
  assert.equal(migratedJobs[1].rankTier, 14, 'Warmaster procedural job upgraded to Tier 14');
  assert.ok(migratedJobs[1].salary >= 64000, `Warmaster salary floor enforced (${migratedJobs[1].salary})`);
  assert.equal(migratedJobs[2].rankTier, 13, 'Archon procedural job upgraded to Tier 13');
  assert.ok(migratedJobs[2].salary >= 50000, `Archon salary floor enforced (${migratedJobs[2].salary})`);
  assert.equal(migrated.highestRankTier, 15, 'highestRankTier upgraded to 15');
  assert.equal(migrated.careerHistory[0].rankTier, 15, 'careerHistory Sovereign rankTier upgraded to 15');
});

test('Fix 3: Late Republic has bespoke div_lr_reformed_republic and custom Sovereign Override on trans_22_bby_geonosis', async () => {
  const catalog = await loadFullEraCatalog('late_republic');
  const chancellorJob = catalog.jobs.find(
    (j) => j.faction === 'galactic_republic' && j.rankTier >= 10
  )!;
  assert.ok(chancellorJob, 'Late Republic has Tier 10+ Galactic Republic job');

  let state = createCharacter(catalog, {
    name: 'Finis Organa',
    eraId: 'late_republic',
    speciesId: 'human',
    factionId: 'galactic_republic',
  });
  state = {
    ...state,
    age: 40,
    currentYear: -22,
    credits: 120000,
    currentJobId: chancellorJob.id,
    highestRankTier: chancellorJob.rankTier,
    pendingTransitionId: 'trans_22_bby_geonosis',
    stats: { ...state.stats, charisma: 92, intellect: 90, combat: 80 },
    factionRep: { ...state.factionRep, galactic_republic: 95 },
  };

  const scenarios = getAvailableDivergenceScenarios(state, catalog);
  assert.ok(
    scenarios.some((s) => s.id === 'div_lr_reformed_republic'),
    'div_lr_reformed_republic appears for Late Republic Republic leaders'
  );

  const geonosis = getTransitionById(catalog, 'trans_22_bby_geonosis');
  assert.ok(geonosis, 'trans_22_bby_geonosis exists in catalog');
  const outcome = getTransitionOutcomeForCharacter(geonosis, state, catalog);
  const overrideChoice = outcome.choices.find(
    (c) => c.id === 'high_tier_diverge_prevent_clone_wars' || c.isTimelineDivergence
  );
  assert.ok(overrideChoice, 'Tier 10 Late Republic leader gets Sovereign Override on Geonosis crisis');
  assert.match(overrideChoice.label, /avert the clone wars|reformed republic/i);

  const resolved = resolveEraTransition(state, overrideChoice.id, catalog);
  assert.equal(resolved.state.galacticState?.timelineMode, 'divergent');
  assert.match(resolved.state.galacticState?.activeAlternateEra?.name ?? '', /Reformed Constitutional Republic/i);
  const tierAfter = getTierAuthorityProfile(resolved.state, catalog).rankTier;
  assert.equal(tierAfter, 15, 'Averted Clone Wars Sovereign holds Tier 15');
});

test('Fix 5: Self-reformation guard consolidates active alternate era instead of overwriting it', async () => {
  const catalog = await loadFullEraCatalog('late_republic');
  const chancellorJob = catalog.jobs.find(
    (j) => j.faction === 'galactic_republic' && j.rankTier >= 10
  )!;
  let state = createCharacter(catalog, {
    name: 'Sovereign Bail',
    eraId: 'late_republic',
    speciesId: 'human',
    factionId: 'galactic_republic',
  });
  state = {
    ...state,
    age: 42,
    credits: 250000,
    actionsRemaining: 6,
    currentJobId: chancellorJob.id,
    highestRankTier: chancellorJob.rankTier,
    stats: { ...state.stats, charisma: 92, intellect: 92, combat: 88 },
    factionRep: { ...state.factionRep, galactic_republic: 95 },
  };

  const first = executeGalacticDirective(
    state,
    'diverge_timeline',
    catalog,
    () => 0.1,
    { scenarioId: 'div_lr_reformed_republic' }
  );
  assert.equal(first.success, true);
  const firstAltId = first.state.galacticState!.activeAlternateEra!.id;
  const firstAltName = first.state.galacticState!.activeAlternateEra!.name;

  const directives = getGalacticDirectivesForCharacter(first.state, catalog);
  const divDir = directives.find((d) => d.id === 'diverge_timeline')!;
  assert.match(divDir.title, /Consolidate/i);

  const second = executeGalacticDirective(
    { ...first.state, actionsRemaining: 4 },
    'diverge_timeline',
    catalog,
    () => 0.1
  );
  assert.equal(second.success, true);
  assert.equal(second.state.galacticState!.activeAlternateEra!.id, firstAltId);
  assert.equal(second.state.galacticState!.activeAlternateEra!.name, firstAltName);
  assert.match(second.message, /consolidated/i);
});

test('Feature 1 & 2: Tier XIII–XV Mythic Sovereign Powers and 3-Stage Alternate-Era Crisis Campaign', async () => {
  const catalog = await loadFullEraCatalog('age_of_rebellion');
  const apexJob =
    catalog.jobs.find((j) => j.rankTier >= 10 && j.faction === 'galactic_empire') ??
    catalog.jobs.find((j) => j.rankTier >= 10)!;
  let state = createCharacter(catalog, {
    name: 'Empress Mara',
    eraId: 'age_of_rebellion',
    speciesId: 'human',
    factionId: apexJob.faction,
  });
  state = {
    ...state,
    age: 40,
    credits: 300000,
    actionsRemaining: 10,
    currentJobId: apexJob.id,
    highestRankTier: apexJob.rankTier,
    forceSensitive: true,
    forceLevel: 90,
    stats: { ...state.stats, charisma: 95, intellect: 95, combat: 95 },
    factionRep: { ...state.factionRep, [apexJob.faction]: 95 },
    relationships: [
      ...state.relationships,
      {
        id: 'rel_child_ben',
        name: 'Ben',
        role: 'Child',
        species: 'Human',
        affinity: 80,
        isChild: true,
        age: 16,
        birthYear: state.currentYear - 16,
        speciesId: 'human',
        forceSensitive: true,
      },
    ],
    activeSieges: [
      {
        id: 'siege_test_1',
        planetId: 'corellia',
        planetName: 'Corellia',
        attackerFactionId: 'rebel_alliance',
        defenderFactionId: apexJob.faction,
        warfrontProgress: 60,
        intensity: 80,
        blockadeActive: true,
        startedYear: state.currentYear,
        yearsActive: 1,
      },
    ],
  };

  const div = executeGalacticDirective(state, 'diverge_timeline', catalog, () => 0.1);
  assert.equal(div.success, true);
  let s = { ...div.state, actionsRemaining: 10 };
  assert.equal(getTierAuthorityProfile(s, catalog).rankTier, 15);

  const mythicOpts = getMythicSovereignActions(s, catalog);
  assert.equal(mythicOpts.length, 3);
  assert.ok(mythicOpts.every((m) => m.unlocked));

  const concord = executeMythicSovereignAction(s, 'multi_system_concord', catalog, () => 0.1);
  assert.equal(concord.success, true);
  s = concord.state;

  const heirInv = executeMythicSovereignAction(s, 'dynastic_heir_investiture', catalog, () => 0.1);
  assert.equal(heirInv.success, true);
  assert.equal(heirInv.state.heirAppointedTier, 5);
  s = heirInv.state;

  const armada = executeMythicSovereignAction(s, 'galactic_armada_mobilization', catalog, () => 0.1);
  assert.equal(armada.success, true);
  assert.equal(armada.state.activeSieges?.length ?? 0, 0, 'Active sieges cleared by Tier XV mobilization');
  assert.ok(
    armada.state.ownedUniqueGear.some((g) => g.milestoneId === 'mythic_tier_15_mobilization'),
    'Mythic Sovereign Armada Signet granted'
  );
  s = armada.state;

  const st1 = advanceAlternateEraCrisis(s, 'covert', catalog, () => 0.1);
  assert.equal(st1.success, true);
  assert.equal(st1.state.galacticState?.activeAlternateEra?.crisisCampaign?.stage, 1);

  const st2 = advanceAlternateEraCrisis(st1.state, 'diplomatic', catalog, () => 0.1);
  assert.equal(st2.success, true);
  assert.equal(st2.state.galacticState?.activeAlternateEra?.crisisCampaign?.stage, 2);

  const st3 = advanceAlternateEraCrisis(st2.state, 'military', catalog, () => 0.1);
  assert.equal(st3.success, true);
  const campaign = st3.state.galacticState?.activeAlternateEra?.crisisCampaign;
  assert.equal(campaign?.stage, 3);
  assert.equal(campaign?.status, 'resolved');
  assert.ok(campaign?.rewardTitle?.includes('Conqueror of'));
  assert.ok(
    st3.state.ownedUniqueGear.some((g) => g.itemName === campaign?.rewardAssetName),
    'Sovereign Flagship added to ownedUniqueGear'
  );

  const hof = buildHallOfFameEntry(st3.state, catalog, 5000);
  assert.equal(hof.highestRankTier, 15);
  assert.ok(hof.highestJobTitle.includes('Conqueror of'));

  const heirRes = continueAsChild(st3.state, 'rel_child_ben', catalog, () => 0.5);
  assert.equal(heirRes.success, true);
  assert.ok((heirRes.state.highestRankTier ?? 0) >= 5, 'Heir inherits Tier V head-start from Dynastic Investiture');
});

test('Feature 3 & 4: Active Faction Diplomacy & War-Driven Galactic Economy', async () => {
  const catalog = await loadFullEraCatalog('age_of_rebellion');
  const apexJob =
    catalog.jobs.find((j) => j.rankTier >= 8 && j.faction === 'rebel_alliance') ??
    catalog.jobs.find((j) => j.rankTier >= 8)!;
  let state = createCharacter(catalog, {
    name: 'Mon Organa',
    eraId: 'age_of_rebellion',
    speciesId: 'human',
    factionId: apexJob.faction,
  });
  state = {
    ...state,
    age: 35,
    credits: 100000,
    actionsRemaining: 6,
    currentJobId: apexJob.id,
    highestRankTier: apexJob.rankTier,
    stats: { ...state.stats, charisma: 85, intellect: 80, combat: 75 },
  };

  const targetFaction = catalog.factions.find((f) => f.id !== state.factionId && f.id !== 'independent')!;
  const opts = getFactionDiplomacyOptions(state, targetFaction.id, catalog);
  assert.ok(opts.length >= 3);

  const pact = executeFactionDiplomacy(state, targetFaction.id, 'trade_pact', catalog, () => 0.1);
  assert.equal(pact.success, true);
  assert.equal(pact.state.galacticState?.diplomaticPacts?.[targetFaction.id], 'trade_pact');
  const modsPeace = getWarAndDiplomacyEconomyModifiers(pact.state);
  assert.equal(modsPeace.activeTradePacts, 1);
  assert.ok(modsPeace.commerceStockMultiplier > 1);
  assert.ok(modsPeace.legalCargoMultiplier > 1);

  const quotesPeace = getPlanetCommodityQuotes(pact.state, pact.state.currentPlanetId, catalog);
  const spicePeace = quotesPeace.find((q) => q.commodityId === 'spice_ryll')!;

  const war = executeFactionDiplomacy(
    { ...pact.state, actionsRemaining: 6 },
    targetFaction.id,
    'declare_war',
    catalog,
    () => 0.1
  );
  assert.equal(war.success, true);
  assert.equal(war.state.galacticState?.diplomaticPacts?.[targetFaction.id], 'war');
  const modsWar = getWarAndDiplomacyEconomyModifiers(war.state);
  assert.equal(modsWar.activeWars, 1);
  assert.ok(modsWar.defenseStockMultiplier > 1);
  assert.ok(modsWar.contrabandPriceMultiplier > 1);

  const quotesWar = getPlanetCommodityQuotes(war.state, war.state.currentPlanetId, catalog);
  const spiceWar = quotesWar.find((q) => q.commodityId === 'spice_ryll')!;
  assert.ok(
    spiceWar.price > spicePeace.price,
    `Wartime contraband price (${spiceWar.price}) > peacetime (${spicePeace.price})`
  );

  const cease = executeFactionDiplomacy(
    { ...war.state, actionsRemaining: 6 },
    targetFaction.id,
    'ceasefire',
    catalog,
    () => 0.1
  );
  assert.equal(cease.success, true);
  assert.equal(cease.state.galacticState?.diplomaticPacts?.[targetFaction.id], 'ceasefire');
});

test('Feature 5: Everyday Life (Housing Tiers, Youth Tracks, Spouse Career Income, Med-Bay Bacta vs Cybernetic)', async () => {
  const catalog = await loadFullEraCatalog('late_republic');
  let child = createCharacter(catalog, {
    name: 'Ahsoka-Style Youth',
    eraId: 'late_republic',
    speciesId: 'togruta',
    factionId: 'independent',
  });
  child = { ...child, age: 10, credits: 25000 };

  const yRes = selectYouthTrack(child, 'core_university');
  assert.equal(yRes.success, true);
  assert.equal(getYouthTrackById(yRes.state.youthTrackId)?.id, 'core_university');

  const intellectBefore = yRes.state.stats.intellect;
  const aged = ageUpYear(yRes.state, catalog, () => 0.5);
  assert.ok(
    aged.stats.intellect >= intellectBefore + 3,
    'Youth Preparatory Academy grants annual Intellect growth on ageUpYear'
  );

  let adult: CharacterState = {
    ...aged,
    age: 26,
    credits: 80000,
    actionsRemaining: 4,
    stats: { ...aged.stats, health: 60 },
    relationships: [
      ...aged.relationships,
      {
        id: 'rel_spouse_1',
        name: 'Talia Vos',
        role: 'Spouse',
        species: 'Human',
        affinity: 88,
        married: true,
      },
    ],
  };

  const spouseInfo = getSpouseCareerInfo(adult);
  assert.ok(spouseInfo && spouseInfo.annualIncome > 0, 'Spouse generates realistic household income');
  const econSingle = getAnnualEconomyBreakdown({ ...adult, relationships: [] }, catalog);
  const econMarried = getAnnualEconomyBreakdown(adult, catalog);
  assert.ok(
    econMarried.net > econSingle.net,
    `Married annual net (${econMarried.net}) exceeds single (${econSingle.net}) via spouse shared income`
  );

  const hRes = selectHousingTier(adult, 'core_spire');
  assert.equal(hRes.success, true);
  assert.equal(getHousingTierById(hRes.state.housingTierId).id, 'core_spire');
  adult = hRes.state;
  const econAfterHouse = getAnnualEconomyBreakdown(adult, catalog);
  assert.ok(
    econAfterHouse.assetUpkeep > econMarried.assetUpkeep,
    `Core Spire housing raises annual housing/asset upkeep (${econAfterHouse.assetUpkeep} > ${econMarried.assetUpkeep})`
  );

  const injury = createInjuryForCharacter(adult, () => 0.2);
  adult = { ...adult, activeInjury: injury };
  const cyberRes = applyMedicalTreatment(adult, 'cybernetic_prosthetic');
  assert.equal(cyberRes.success, true);
  assert.equal(cyberRes.state.activeInjury, null, 'Injury cleared after Cybernetic treatment');
  assert.ok(cyberRes.state.stats.combat > adult.stats.combat, 'Cybernetic prosthetic boosts Combat');
  assert.ok(cyberRes.state.stats.intellect > adult.stats.intellect, 'Cybernetic prosthetic boosts Intellect');

  const bactaState: CharacterState = {
    ...adult,
    activeInjury: injury,
    credits: 50000,
    stats: { ...adult.stats, health: 55 },
  };
  const bactaRes = applyMedicalTreatment(bactaState, 'bacta_therapy');
  assert.equal(bactaRes.success, true);
  assert.equal(bactaRes.state.activeInjury, null);
  assert.ok(bactaRes.state.stats.health > bactaState.stats.health, 'Bacta tank restores health');
});

test('Feature 6: 5-Slot Save Profiles & JSON Backup/Restore with legacy compatibility', async () => {
  const mock = installMockLocalStorage();
  try {
    const catalog = await loadFullEraCatalog('clone_wars');
    const c1 = createCharacter(catalog, {
      name: 'Slot One Hero',
      eraId: 'clone_wars',
      speciesId: 'human',
      factionId: 'galactic_republic',
    });
    const c2 = createCharacter(catalog, {
      name: 'Slot Two Smuggler',
      eraId: 'clone_wars',
      speciesId: 'twilek',
      factionId: 'independent',
    });

    setActiveSaveSlotId('slot_1');
    saveGameState(c1, 'slot_1');
    setActiveSaveSlotId('slot_2');
    saveGameState(c2, 'slot_2');

    const slots = listSaveSlots(catalog);
    assert.equal(slots.length, 5);
    assert.equal(slots[0].characterName, 'Slot One Hero');
    assert.equal(slots[1].characterName, 'Slot Two Smuggler');
    assert.equal(slots[2].isEmpty, true);

    const loaded1 = loadGameState('slot_1');
    assert.equal(loaded1?.name, 'Slot One Hero');

    const jsonText = exportCharacterSaveJson(c1);
    const imported = importGameStateFromJson(jsonText, 'slot_3');
    assert.equal(imported.success, true);
    assert.equal(imported.state?.name, 'Slot One Hero');
    assert.equal(loadGameState('slot_3')?.name, 'Slot One Hero');

    deleteSaveSlot('slot_2');
    assert.equal(loadGameState('slot_2'), null);
    assert.equal(loadGameState('slot_1')?.name, 'Slot One Hero');
  } finally {
    mock.restore();
  }
});
