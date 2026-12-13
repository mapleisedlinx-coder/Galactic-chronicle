import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { BASE_CATALOG } from './catalog';
import {
  ageUpYear,
  applyScaledStatMods,
  checkPromotionEligibility,
  clearEraDataCaches,
  continueAsChild,
  createCharacter,
  getEffectiveStatProfile,
  getOriginTraits,
  getStatGrowthEfficiency,
  hydrateCatalogForEra,
  LEGACY_HEIRLOOMS,
  performActivity,
  rollStatGrowthProfile,
} from './engine';
import type { CharacterState, GameCatalog, StatGrowthProfile } from './types';

function makeSeededRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

function createLocalFileFetcher() {
  return async (url: string): Promise<unknown> => {
    const rel = url.replace(/^(?:\.\/|\/)+/, '');
    const fullPath = path.resolve(process.cwd(), 'public', rel);
    const raw = await fs.readFile(fullPath, 'utf-8');
    return JSON.parse(raw);
  };
}

async function loadTestCatalog(eraId = 'clone_wars'): Promise<GameCatalog> {
  clearEraDataCaches();
  return hydrateCatalogForEra(BASE_CATALOG, eraId, {
    fetcher: createLocalFileFetcher(),
  });
}

test('createCharacter generates varied individualized StatGrowthProfiles from start choices and RNG', async () => {
  const catalog = await loadTestCatalog();

  const seenArchetypes = new Set<string>();
  const intellectCaps = new Set<number>();
  const combatMults = new Set<number>();

  for (let seed = 1; seed <= 24; seed += 1) {
    const ch = createCharacter(
      catalog,
      {
        name: `Candidate ${seed}`,
        eraId: 'clone_wars',
        speciesId: seed % 2 === 0 ? 'twilek' : 'mandalorian_human',
        factionId: 'galactic_republic',
        originId: seed % 3 === 0 ? 'core_aristocrat' : 'outer_rim_scrapper',
        forceSensitive: seed % 4 === 0,
      },
      makeSeededRng(seed * 997)
    );

    assert.ok(ch.statProfile, 'Every created character should receive a statProfile');
    const profile = getEffectiveStatProfile(ch);
    seenArchetypes.add(profile.archetypeId);
    intellectCaps.add(profile.caps.intellect);
    combatMults.add(profile.growthMultipliers.combat);

    for (const key of ['intellect', 'combat', 'charisma', 'forceLevel'] as const) {
      assert.ok(profile.growthMultipliers[key] >= 0.25 && profile.growthMultipliers[key] <= 1.15);
      assert.ok(profile.caps[key] >= 62 && profile.caps[key] <= 100);
    }

    assert.ok(
      Math.max(profile.caps.intellect, profile.caps.combat, profile.caps.charisma) >= 82,
      'Every character should have at least one core stat ceiling >= 82'
    );

    const birthEntry = ch.chronicle.find((e) => e.id.startsWith('birth_'));
    assert.ok(
      birthEntry?.body.includes('Innate Aptitude:'),
      'Birth chronicle entry should record innate aptitude and caps'
    );
  }

  assert.ok(seenArchetypes.size >= 4, 'Multiple random archetypes should appear across different seeds');
  assert.ok(intellectCaps.size >= 5, 'Intellect caps should vary meaningfully across lives');
  assert.ok(combatMults.size >= 6, 'Combat growth multipliers should vary across lives');
});

test('Start factors (species, origin, Force nexus world, heirloom) meaningfully shift rolled StatGrowthProfile', async () => {
  const catalog = await loadTestCatalog();
  const originTraits = getOriginTraits();
  const allSpecies = catalog.eras.flatMap((e) => e.speciesPool);
  const speciesHuman = allSpecies.find((s) => s.id === 'human')!;
  const speciesChiss = allSpecies.find((s) => s.id === 'chiss') ?? allSpecies.find((s) => (s.statModifiers.intellect ?? 0) > 0)!;
  const originNoble = originTraits.find((o) => o.id === 'core_aristocrat')!;
  const originFoundling = originTraits.find((o) => o.id === 'mandalorian_foundling')!;
  const corePlanet = catalog.planets.find((p) => p.id === 'coruscant')!;
  const frontierPlanet = catalog.planets.find((p) => p.id === 'tatooine')!;
  const holocronHeirloom =
    LEGACY_HEIRLOOMS.find((h) => (h.statBonuses.intellect ?? 0) > 0) ?? null;

  const scholarProfile = rollStatGrowthProfile({
    species: speciesChiss,
    origin: originNoble,
    homePlanet: corePlanet,
    heirloom: holocronHeirloom,
    forceSensitive: true,
    rng: makeSeededRng(42),
  });

  const frontierProfile = rollStatGrowthProfile({
    species: speciesHuman,
    origin: originFoundling,
    homePlanet: frontierPlanet,
    heirloom: null,
    forceSensitive: false,
    rng: makeSeededRng(42),
  });

  assert.ok(
    scholarProfile.growthMultipliers.intellect > frontierProfile.growthMultipliers.intellect,
    'Scholarly start choices should yield faster intellect growth than frontier combat start choices'
  );
  assert.ok(
    scholarProfile.caps.intellect > frontierProfile.caps.intellect,
    'Scholarly start choices should yield a higher intellect cap'
  );
  assert.ok(
    frontierProfile.growthMultipliers.combat > scholarProfile.growthMultipliers.combat,
    'Mandalorian Foundling + Outer Rim start should yield faster combat growth'
  );
});

test('High-aptitude characters gain measurably more than low-aptitude characters and respect personal ceilings', async () => {
  const catalog = await loadTestCatalog();
  const baseChar = createCharacter(
    catalog,
    {
      name: 'Training Subject',
      eraId: 'clone_wars',
      speciesId: 'human',
      factionId: 'galactic_republic',
      forceSensitive: true,
    },
    makeSeededRng(101)
  );

  const giftedProfile: StatGrowthProfile = {
    archetypeId: 'master_scholar',
    archetypeName: 'Archive Prodigy',
    archetypeSummary: 'Test gifted scholar',
    upbringingTrait: 'Archive Holodisk Upbringing',
    growthMultipliers: { intellect: 1.65, combat: 1.0, charisma: 1.0, forceLevel: 1.4 },
    caps: { intellect: 96, combat: 82, charisma: 82, forceLevel: 94 },
    factors: ['Test Gifted'],
  };

  const underdogProfile: StatGrowthProfile = {
    archetypeId: 'underdog_grinder',
    archetypeName: 'Stubborn Underdog',
    archetypeSummary: 'Test underdog',
    upbringingTrait: 'Moisture Farm Frontier Grit',
    growthMultipliers: { intellect: 0.55, combat: 0.7, charisma: 0.6, forceLevel: 0.5 },
    caps: { intellect: 68, combat: 82, charisma: 66, forceLevel: 64 },
    factors: ['Test Underdog'],
  };

  let gifted: CharacterState = {
    ...baseChar,
    age: 22,
    currentPlanetId: 'coruscant',
    credits: 50000,
    stats: { health: 90, morale: 80, intellect: 25, combat: 25, charisma: 25 },
    statProfile: giftedProfile,
    statProgress: {},
  };

  let underdog: CharacterState = {
    ...baseChar,
    age: 22,
    currentPlanetId: 'coruscant',
    credits: 50000,
    stats: { health: 90, morale: 80, intellect: 25, combat: 25, charisma: 25 },
    statProfile: underdogProfile,
    statProgress: {},
  };

  for (let i = 0; i < 6; i += 1) {
    const gRes = performActivity(
      { ...gifted, actionsRemaining: 3, activities_this_year: {}, annualStatGains: {} },
      'act_holonet_study',
      catalog,
      makeSeededRng(7)
    );
    const uRes = performActivity(
      { ...underdog, actionsRemaining: 3, activities_this_year: {}, annualStatGains: {} },
      'act_holonet_study',
      catalog,
      makeSeededRng(7)
    );
    gifted = gRes.state;
    underdog = uRes.state;
  }

  assert.ok(
    gifted.stats.intellect - underdog.stats.intellect >= 12,
    `Gifted character (${gifted.stats.intellect}) should significantly outpace underdog (${underdog.stats.intellect})`
  );

  for (let i = 0; i < 40; i += 1) {
    underdog = {
      ...underdog,
      ...applyScaledStatMods(
        { ...underdog, annualStatGains: {} },
        { intellect: 10, combat: 10, charisma: 10, forceLevel: 10 }
      ),
    };
  }
  assert.equal(underdog.stats.intellect, 68, 'Intellect must stop at personal ceiling 68');
  assert.equal(underdog.stats.charisma, 66, 'Charisma must stop at personal ceiling 66');
  assert.equal(underdog.forceLevel, 64, 'Force Level must stop at personal ceiling 64');
});

test('Diminishing returns, fractional progress carry-over, and negative stat drops work as designed', async () => {
  const catalog = await loadTestCatalog();
  const baseChar = createCharacter(
    catalog,
    {
      name: 'Fractional Learner',
      eraId: 'clone_wars',
      speciesId: 'human',
      factionId: 'galactic_republic',
      forceSensitive: false,
    },
    makeSeededRng(55)
  );

  const profile: StatGrowthProfile = {
    archetypeId: 'balanced_generalist',
    archetypeName: 'Steady Generalist',
    archetypeSummary: 'Baseline test profile',
    upbringingTrait: 'Spacer Crew',
    growthMultipliers: { intellect: 0.6, combat: 1.0, charisma: 1.0, forceLevel: 1.0 },
    caps: { intellect: 84, combat: 84, charisma: 84, forceLevel: 80 },
    factors: ['Test'],
  };

  let char: CharacterState = {
    ...baseChar,
    age: 24,
    stats: { health: 90, morale: 75, intellect: 20, combat: 20, charisma: 20 },
    statProfile: profile,
    statProgress: {},
  };

  const first = applyScaledStatMods(char, { intellect: 1 });
  assert.equal(first.stats.intellect, 20);
  assert.ok((first.statProgress.intellect ?? 0) >= 0.55);

  char = { ...char, stats: first.stats, statProgress: first.statProgress };
  const second = applyScaledStatMods(char, { intellect: 1 });
  assert.equal(second.stats.intellect, 21, 'Fractional XP should carry over across small increments');

  const nearCapChar: CharacterState = {
    ...char,
    stats: { ...char.stats, intellect: 78 },
  };
  const lowRatioEff = getStatGrowthEfficiency(char, 'intellect');
  const nearCapEff = getStatGrowthEfficiency(nearCapChar, 'intellect');
  assert.ok(
    nearCapEff.diminishingFactor < lowRatioEff.diminishingFactor * 0.5,
    'Diminishing returns should sharply taper gains near personal ceiling'
  );

  const injured = applyScaledStatMods(nearCapChar, { intellect: -5, health: -20 });
  assert.equal(injured.stats.intellect, 73);
  assert.equal(injured.stats.health, 70);
});

test('continueAsChild inherits generational echo and produces fresh child StatGrowthProfile', async () => {
  const catalog = await loadTestCatalog();
  const parent = createCharacter(
    catalog,
    {
      name: 'Jaro Sunstrider',
      eraId: 'clone_wars',
      speciesId: 'human',
      factionId: 'galactic_republic',
      originId: 'core_aristocrat',
      forceSensitive: true,
    },
    makeSeededRng(777)
  );

  let agedParent = parent;
  for (let i = 0; i < 6; i += 1) {
    agedParent = ageUpYear(agedParent, catalog, makeSeededRng(778 + i));
  }
  const deadParent: CharacterState = {
    ...agedParent,
    alive: false,
    relationships: [
      {
        id: 'rel_child_1',
        name: 'Mira Sunstrider',
        role: 'Child',
        species: 'Human',
        speciesId: 'human',
        affinity: 88,
        isChild: true,
        age: 19,
      },
    ],
  };

  const heirRes = continueAsChild(deadParent, 'rel_child_1', catalog, makeSeededRng(888));
  assert.equal(heirRes.success, true);
  assert.ok(heirRes.state.statProfile, 'Heir must have a rolled StatGrowthProfile');
  assert.ok(
    heirRes.state.statProfile!.factors.some((f) => f.includes('Dynasty Echo')),
    'Heir profile factors should record Dynasty Echo inheritance'
  );
  assert.ok(
    heirRes.state.chronicle[0]?.body.includes('Innate Aptitude:'),
    'Heir opening chronicle entry should list Innate Aptitude'
  );
});

test('Crew passive bonuses still allow promotion checks when base personal stat cap is modest', async () => {
  const catalog = await loadTestCatalog();
  const ch = createCharacter(
    catalog,
    {
      name: 'Commandant Rex',
      eraId: 'clone_wars',
      speciesId: 'human',
      factionId: 'galactic_republic',
      forceSensitive: false,
    },
    makeSeededRng(333)
  );

  const repJobs = catalog.jobs.filter((j) => j.faction === 'galactic_republic');
  const tier1 = repJobs.find((j) => j.rankTier === 1) ?? repJobs[0];
  const tier2 = repJobs.find((j) => j.rankTier === tier1.rankTier + 1) ?? repJobs[1];
  assert.ok(tier2, 'Need a tier 2 Republic job for promotion check');

  const reqIntellect = tier2.promotionPath.minPerformanceStats?.intellect ?? 40;
  // Set raw intellect slightly below requirement, capped near there, and rely on crew intellect bonus
  const baseIntellect = Math.max(10, reqIntellect - 4);

  const cappedWithSupport: CharacterState = {
    ...ch,
    age: 26,
    currentJobId: tier1.id,
    yearsInCurrentJob: 5,
    promotionMerit: 100,
    factionRep: { ...ch.factionRep, galactic_republic: 90 },
    completedEducationIds: tier2.requirements.education
      ? [tier2.requirements.education]
      : ch.completedEducationIds,
    stats: {
      health: 95,
      morale: 85,
      intellect: baseIntellect,
      combat: 90,
      charisma: 90,
    },
    statProfile: {
      ...ch.statProfile!,
      caps: { intellect: baseIntellect, combat: 92, charisma: 92, forceLevel: 70 },
    },
    shipCrew: [
      {
        id: 'crew_inst_1',
        name: 'Aide Vex',
        role: 'Tactical Analyst',
        species: 'Chiss',
        hiredYear: ch.currentYear,
        annualUpkeep: 500,
        bonusType: 'intellect_check',
        bonusValue: 8,
        summary: '+8 Intellect check bonus',
      },
    ],
  };

  const check = checkPromotionEligibility(cappedWithSupport, catalog);
  assert.equal(
    check.eligible,
    true,
    `Expected promotion eligibility with crew bonus, got: ${check.reasons.join('; ') || 'unknown'}`
  );
});
