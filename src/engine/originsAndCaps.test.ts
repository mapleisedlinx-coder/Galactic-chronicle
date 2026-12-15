import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { BASE_CATALOG } from './catalog';
import {
  ageUpYear,
  clearEraDataCaches,
  createCharacter,
  getActiveFactionsForEra,
  getOriginCategories,
  getOriginTraitById,
  getOriginTraits,
  hydrateCatalogForEra,
  migrateCharacterState,
  performActivity,
  resolveOriginActiveRepDeltas,
  resolveOriginEraFlavor,
} from './engine';
import {
  ATTRIBUTE_HARD_MAX,
  applyAttributeModPatch,
  applyScaledStatMods,
  enforceAttributeHardCaps,
  getEffectiveAttributeCap,
  getStatGrowthEfficiency,
} from './statGrowth';
import { generateFamilyBackgroundSeed } from './familyLore';
import { generateRandomCharacterSetup } from './characterRandomizer';
import { buyLoadoutItem, equipLoadoutItem } from './sandboxFeatures';
import {
  HIGHER_EDUCATION_ACADEMIES,
  NEIGHBORHOOD_DISTRICTS,
  enrollHigherEducation,
  moveNeighborhoodDistrict,
} from './everydayExpanded';
import {
  SAGA_EXPANSION_CATALOG,
  forgeLivingHeirloom,
} from './sagaExpansionEngine';
import type { CharacterOriginId, CharacterState, GameCatalog } from './types';

function createLocalFileFetcher() {
  return async (url: string): Promise<unknown> => {
    const rel = url.replace(/^(?:\.\/|\/)+/, '');
    const fullPath = path.resolve(process.cwd(), 'public', rel);
    const raw = await fs.readFile(fullPath, 'utf-8');
    return JSON.parse(raw);
  };
}

let cachedCatalog: GameCatalog | null = null;
async function loadTestCatalog(eraId = 'clone_wars'): Promise<GameCatalog> {
  if (!cachedCatalog) {
    clearEraDataCaches();
    cachedCatalog = await hydrateCatalogForEra(BASE_CATALOG, eraId, {
      fetcher: createLocalFileFetcher(),
    });
  }
  return cachedCatalog;
}

function makeSeededRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (1664525 * state + 1013904223) >>> 0;
    return state / 0x100000000;
  };
}

test('all 18 origins across 6 categories load with full 15-era flavor and family templates', async () => {
  const catalog = await loadTestCatalog();
  const categories = getOriginCategories();
  const origins = getOriginTraits();

  assert.equal(categories.length, 6, 'Expected 6 origin categories');
  assert.equal(origins.length, 18, 'Expected 18 playable origin backgrounds');

  const categoryIds = new Set(categories.map((c) => c.id));
  const classicOriginIds: CharacterOriginId[] = [
    'core_aristocrat',
    'outer_rim_scrapper',
    'academy_prodigy',
    'mandalorian_foundling',
    'temple_pilgrim',
    'syndicate_urchin',
  ];

  for (const id of classicOriginIds) {
    assert.ok(
      origins.some((o) => o.id === id),
      `Classic origin ${id} must be preserved for save compatibility`
    );
  }

  for (const origin of origins) {
    assert.ok(categoryIds.has(origin.category), `Origin ${origin.id} has valid category`);
    assert.ok(origin.name.length > 0 && origin.summary.length > 0);
    assert.ok((origin.startingTraits?.length ?? 0) >= 1, `Origin ${origin.id} defines starting traits`);
    assert.ok(
      origin.parentOccupations.length >= 3,
      `Origin ${origin.id} defines parent occupation templates`
    );
    assert.ok(
      origin.defaultEraFlavor.length >= 20,
      `Origin ${origin.id} defines defaultEraFlavor`
    );

    const resolvedFlavors = new Set<string>();
    for (const era of catalog.eras) {
      const flavor = resolveOriginEraFlavor(origin, era.id);
      assert.ok(
        flavor.length >= 25,
        `Origin ${origin.id} should resolve substantial flavor for era ${era.id}`
      );
      resolvedFlavors.add(flavor);
    }
    assert.ok(
      resolvedFlavors.size >= 10,
      `Origin ${origin.id} should adapt flavor distinctly across the 15 eras (got ${resolvedFlavors.size})`
    );
  }
});

test('origin creation applies active-era starting faction rep deltas, family lore, and era-adapted chronicle', async () => {
  const catalog = await loadTestCatalog();
  const chissOrigin = getOriginTraitById('chiss_syndic_cadet');
  const cloneWarsEra = catalog.eras.find((e) => e.id === 'clone_wars') ?? catalog.eras[0];
  const activeFactions = getActiveFactionsForEra(catalog, cloneWarsEra.id);
  const activeIds = new Set(activeFactions.map((f) => f.id));

  const resolvedDeltas = resolveOriginActiveRepDeltas(chissOrigin, activeFactions);
  for (const entry of resolvedDeltas) {
    assert.ok(activeIds.has(entry.factionId), 'Active rep deltas must only include era-active factions');
  }

  const char = createCharacter(
    catalog,
    {
      name: 'Mitth\'raw\'kora',
      eraId: cloneWarsEra.id,
      speciesId: cloneWarsEra.speciesPool[0].id,
      homeworld: cloneWarsEra.speciesPool[0].homeworlds[0],
      factionId: cloneWarsEra.defaultFactionId,
      originId: 'chiss_syndic_cadet',
      startingAge: 18,
    },
    makeSeededRng(42)
  );

  assert.equal(char.originId, 'chiss_syndic_cadet');
  const birthEntry = char.chronicle.find((e) => e.id.startsWith('birth_'));
  assert.ok(
    birthEntry?.body.includes(resolveOriginEraFlavor(chissOrigin, cloneWarsEra.id)),
    'Birth chronicle should include the era-adapted origin flavor text'
  );
  for (const rep of Object.values(char.factionRep)) {
    assert.ok(rep >= -100 && rep <= 100, `Faction rep ${rep} stayed within [-100, 100]`);
  }

  // Test family lore generation for every single one of the 18 origins
  for (const origin of getOriginTraits()) {
    const seed = generateFamilyBackgroundSeed(
      catalog,
      {
        characterName: 'Talen Voss',
        eraId: cloneWarsEra.id,
        speciesId: cloneWarsEra.speciesPool[0].id,
        homeworld: cloneWarsEra.speciesPool[0].homeworlds[0],
        factionId: cloneWarsEra.defaultFactionId,
        originId: origin.id,
        startingAge: 18,
      },
      makeSeededRng(100 + origin.id.length)
    );
    assert.ok(seed.familyPrologue.length > 30, `Family prologue generated for ${origin.id}`);
    assert.ok(seed.structureLabel.length > 3, `Family structure label generated for ${origin.id}`);
  }
});

test('character randomizer selects across the expanded 18-origin roster', async () => {
  const catalog = await loadTestCatalog();
  const rng = makeSeededRng(9001);
  const seen = new Set<CharacterOriginId>();
  for (let i = 0; i < 120; i++) {
    const setup = generateRandomCharacterSetup(catalog, undefined, rng);
    seen.add(setup.originId);
  }
  assert.ok(seen.size >= 14, `Expected randomizer to cover expanded origin roster (saw ${seen.size}/18)`);
});

test('universal hard cap prevents any attribute from exceeding personal cap or 100 across growth, unequip, migration, and subsystems', async () => {
  const catalog = await loadTestCatalog();
  const base = createCharacter(
    catalog,
    {
      name: 'Kaelen Hardcap',
      eraId: catalog.eras[0].id,
      speciesId: catalog.eras[0].speciesPool[0].id,
      homeworld: catalog.eras[0].speciesPool[0].homeworlds[0],
      factionId: catalog.eras[0].defaultFactionId,
      originId: 'academy_prodigy',
      startingAge: 18,
      forceSensitive: true,
    },
    makeSeededRng(77)
  );

  // Force explicit personal caps below 100 to verify hard-cap clamping
  const cappedState: CharacterState = {
    ...base,
    age: 24,
    credits: 250000,
    actionsRemaining: 10,
    statProfile: {
      ...base.statProfile!,
      caps: {
        intellect: 78,
        combat: 74,
        charisma: 80,
        forceLevel: 82,
      },
      growthMultipliers: {
        intellect: 1.15,
        combat: 1.15,
        charisma: 1.15,
        forceLevel: 1.15,
      },
    },
    stats: {
      ...base.stats,
      intellect: 76,
      combat: 72,
      charisma: 78,
    },
    forceLevel: 80,
  };

  // 1. Massive stat injection via applyScaledStatMods must stop strictly at personal cap
  const scaled = applyScaledStatMods(cappedState, {
    intellect: 40,
    combat: 40,
    charisma: 40,
    forceLevel: 40,
    health: 50,
    morale: 50,
  });
  const intCap = getEffectiveAttributeCap(cappedState, 'intellect');
  const cmbCap = getEffectiveAttributeCap(cappedState, 'combat');
  const chrCap = getEffectiveAttributeCap(cappedState, 'charisma');
  const frcCap = getEffectiveAttributeCap(cappedState, 'forceLevel');

  assert.ok(scaled.stats.intellect <= intCap && scaled.stats.intellect <= ATTRIBUTE_HARD_MAX);
  assert.ok(scaled.stats.combat <= cmbCap && scaled.stats.combat <= ATTRIBUTE_HARD_MAX);
  assert.ok(scaled.stats.charisma <= chrCap && scaled.stats.charisma <= ATTRIBUTE_HARD_MAX);
  assert.ok(scaled.forceLevel <= frcCap && scaled.forceLevel <= ATTRIBUTE_HARD_MAX);
  assert.equal(scaled.statProgress.intellect, 0, 'Fractional progress clears at hard cap');

  // 2. Corrupted/overflowing save state is clamped immediately on enforceAttributeHardCaps & migrateCharacterState
  const overflowed: CharacterState = {
    ...cappedState,
    stats: {
      health: 145,
      morale: 132,
      intellect: 112,
      combat: 99,
      charisma: 105,
    },
    forceLevel: 108,
  };
  const clamped = enforceAttributeHardCaps(overflowed);
  assert.equal(clamped.stats.health, 100);
  assert.equal(clamped.stats.morale, 100);
  assert.equal(clamped.stats.intellect, intCap);
  assert.equal(clamped.stats.combat, cmbCap);
  assert.equal(clamped.stats.charisma, chrCap);
  assert.equal(clamped.forceLevel, frcCap);

  const migrated = migrateCharacterState(overflowed);
  assert.ok(migrated, 'Migrated save state must be non-null');
  assert.ok(migrated.stats.intellect <= getEffectiveAttributeCap(migrated, 'intellect'));
  assert.ok(migrated.stats.combat <= getEffectiveAttributeCap(migrated, 'combat'));
  assert.ok(migrated.stats.charisma <= getEffectiveAttributeCap(migrated, 'charisma'));
  assert.ok(migrated.forceLevel <= getEffectiveAttributeCap(migrated, 'forceLevel'));

  // 3. Equipping cap-raising cybernetic then unequipping re-clamps stat immediately
  const bought = buyLoadoutItem(cappedState, 'cyber_synth_chassis');
  assert.equal(bought.success, true, 'Should buy and equip cyber_synth_chassis');
  const equipped = bought.state;
  const raisedCap = getEffectiveAttributeCap(equipped, 'combat');
  assert.ok(raisedCap > cmbCap, 'Full Durasteel Cyber-Chassis raises effective combat cap');
  const pushedToRaisedCap: CharacterState = {
    ...equipped,
    stats: { ...equipped.stats, combat: raisedCap },
  };
  const unequipped = equipLoadoutItem(pushedToRaisedCap, 'cyber_implant', null).state;
  assert.equal(
    unequipped.stats.combat,
    cmbCap,
    'Unequipping cap-boosting cybernetic must immediately clamp combat back to base cap'
  );

  // 4. Secondary subsystems respect hard caps via applyAttributeModPatch / applyScaledStatMods
  const nearCap: CharacterState = {
    ...cappedState,
    stats: { ...cappedState.stats, intellect: intCap, combat: cmbCap, charisma: chrCap },
    forceLevel: frcCap,
  };
  const hoodRes = moveNeighborhoodDistrict(nearCap, NEIGHBORHOOD_DISTRICTS[0].id);
  assert.ok(hoodRes.success);
  assert.ok(hoodRes.state.stats.charisma <= chrCap);

  const eduRes = enrollHigherEducation(nearCap, HIGHER_EDUCATION_ACADEMIES[0].id);
  assert.ok(eduRes.success);
  assert.ok(eduRes.state.stats.intellect <= intCap);

  const heirloomRes = forgeLivingHeirloom(
    nearCap,
    SAGA_EXPANSION_CATALOG.livingHeirloomBlueprints[0].id,
    'Test Beskar Blade'
  );
  assert.ok(heirloomRes.success);
  assert.ok(heirloomRes.state.stats.combat <= cmbCap);

  // 5. applyAttributeModPatch helper clamps cleanly even on high positive deltas
  const patch = applyAttributeModPatch(nearCap, { intellect: 25, combat: 25, charisma: 25, forceLevel: 25 });
  assert.equal(patch.stats.intellect, intCap);
  assert.equal(patch.stats.combat, cmbCap);
  assert.equal(patch.stats.charisma, chrCap);
  assert.equal(patch.forceLevel, frcCap);
});

test('attribute progression uses slower 4-tier diminishing returns and annual single-stat training fatigue', async () => {
  const catalog = await loadTestCatalog();
  const base = createCharacter(
    catalog,
    {
      name: 'Lyra Pacing',
      eraId: catalog.eras[0].id,
      speciesId: catalog.eras[0].speciesPool[0].id,
      homeworld: catalog.eras[0].speciesPool[0].homeworlds[0],
      factionId: catalog.eras[0].defaultFactionId,
      originId: 'frontier_homesteader',
      startingAge: 18,
    },
    makeSeededRng(321)
  );

  // Adult starting baseline is lowered so attributes have a true multi-decade climb
  assert.ok(base.stats.intellect <= 42, `Starting intellect ${base.stats.intellect} leaves room for long-term growth`);
  assert.ok(base.stats.combat <= 42, `Starting combat ${base.stats.combat} leaves room for long-term growth`);
  assert.ok(base.stats.charisma <= 42, `Starting charisma ${base.stats.charisma} leaves room for long-term growth`);

  const controlled: CharacterState = {
    ...base,
    statProfile: {
      ...base.statProfile!,
      caps: { intellect: 90, combat: 90, charisma: 90, forceLevel: 90 },
      growthMultipliers: { intellect: 1.0, combat: 1.0, charisma: 1.0, forceLevel: 1.0 },
    },
    stats: { ...base.stats, intellect: 25 },
    statProgress: {},
    annualStatGains: {},
  };

  // Verify 4-tier diminishing returns decrease monotonically across 25 -> 50 -> 70 -> 85
  const effLow = getStatGrowthEfficiency({ ...controlled, stats: { ...controlled.stats, intellect: 25 } }, 'intellect');
  const effMid = getStatGrowthEfficiency({ ...controlled, stats: { ...controlled.stats, intellect: 50 } }, 'intellect');
  const effHigh = getStatGrowthEfficiency({ ...controlled, stats: { ...controlled.stats, intellect: 70 } }, 'intellect');
  const effPeak = getStatGrowthEfficiency({ ...controlled, stats: { ...controlled.stats, intellect: 85 } }, 'intellect');

  assert.ok(effLow.multiplier > effMid.multiplier);
  assert.ok(effMid.multiplier > effHigh.multiplier);
  assert.ok(effHigh.multiplier > effPeak.multiplier);
  assert.ok(effPeak.multiplier <= 0.2, `Near-cap efficiency (${effPeak.multiplier}) should require sustained multi-year mastery`);

  // Verify annual single-stat training fatigue throttles repeated same-year training
  const effFresh = getStatGrowthEfficiency(controlled, 'intellect');
  const effAfter2 = getStatGrowthEfficiency(
    { ...controlled, annualStatGains: { intellect: 2 } },
    'intellect'
  );
  const effAfter4 = getStatGrowthEfficiency(
    { ...controlled, annualStatGains: { intellect: 4 } },
    'intellect'
  );
  assert.equal(effFresh.fatigueFactor, 1);
  assert.equal(effAfter2.fatigueFactor, 0.55);
  assert.equal(effAfter4.fatigueFactor, 0.3);
  assert.ok(effFresh.multiplier > effAfter2.multiplier && effAfter2.multiplier > effAfter4.multiplier);

  // Simulate 5 straight years of spamming 'act_holonet_study' — character should make real progress but NOT max out in 5 years
  let sim: CharacterState = { ...controlled, credits: 50000 };
  const startInt = sim.stats.intellect;
  const rng = makeSeededRng(555);
  for (let yr = 0; yr < 5; yr++) {
    while (sim.actionsRemaining > 0 && sim.alive) {
      const res = performActivity(sim, 'act_holonet_study', catalog, rng);
      if (res.state === sim) break;
      sim = res.state;
    }
    assert.ok((sim.annualStatGains?.intellect ?? 0) >= 0);
    // Clear any pending event so ageUpYear advances cleanly in deterministic simulation
    sim = ageUpYear(
      { ...sim, pendingEventId: null, pendingTransitionId: null, pendingCareerMilestoneId: null },
      catalog,
      rng
    );
    assert.deepEqual(sim.annualStatGains, {}, 'Annual single-stat training fatigue resets each new year');
  }
  const gainedOver5Years = sim.stats.intellect - startInt;
  assert.ok(gainedOver5Years >= 3, `Expected steady progress over 5 years (gained +${gainedOver5Years})`);
  assert.ok(
    sim.stats.intellect < 70,
    `5 years of study should not rush near max cap (ended at ${sim.stats.intellect}/90)`
  );
});
