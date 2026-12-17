import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { BASE_CATALOG } from './catalog';
import {
  ageUpYear,
  canCourtRelationship,
  createCharacter,
  generateFamilyBackgroundSeed,
  getFamilyStructureLabel,
  hydrateCatalogForEra,
  interactWithRelationship,
  migrateCharacterState,
  rebuildFamilyPrologue,
} from './engine';
import type { FamilyBackgroundSeed } from './types';

function fixedRng(val: number): () => number {
  return () => val;
}

function createLocalFileFetcher() {
  return async (url: string): Promise<unknown> => {
    const cleanRel = url.replace(/^(?:\.\/|\/)+/, '');
    const filePath = path.resolve(process.cwd(), 'public', cleanRel);
    const data = await fs.readFile(filePath, 'utf-8');
    return JSON.parse(data);
  };
}

test('generateFamilyBackgroundSeed builds Origin-matched structures, careers, and prologue', () => {
  const aristocrat = generateFamilyBackgroundSeed(
    BASE_CATALOG,
    {
      characterName: 'Valen Vos',
      eraId: 'clone_wars',
      speciesId: 'human',
      homeworld: 'Coruscant',
      factionId: 'galactic_republic',
      originId: 'core_aristocrat',
      forcedStructure: 'two_parents',
    },
    fixedRng(0.15)
  );
  assert.equal(aristocrat.structure, 'two_parents');
  assert.equal(aristocrat.structureLabel, getFamilyStructureLabel('two_parents'));
  assert.equal(aristocrat.parents.length, 2);
  assert.ok(aristocrat.parents.every((p) => p.relationshipRole === 'Parent' && p.alive));
  assert.ok(aristocrat.parents[0].name.endsWith('Vos'));
  assert.ok(aristocrat.familyPrologue.includes('Coruscant'));
  assert.ok(aristocrat.familyPrologue.includes(aristocrat.parents[0].name));

  const foundling = generateFamilyBackgroundSeed(
    BASE_CATALOG,
    {
      characterName: 'Bryn Kryze',
      eraId: 'clone_wars',
      speciesId: 'human',
      homeworld: 'Mandalore',
      factionId: 'mandalorians',
      originId: 'mandalorian_foundling',
      forcedStructure: 'adoptive_guardians',
    },
    fixedRng(0.2)
  );
  assert.equal(foundling.structure, 'adoptive_guardians');
  assert.ok(foundling.parents.length >= 1);
  assert.ok(foundling.parents.every((p) => p.relationshipRole === 'Guardian' && p.alive));
  assert.ok(foundling.parents[0].roleLabel === 'Adoptive Parent');

  const singleParent = generateFamilyBackgroundSeed(
    BASE_CATALOG,
    {
      characterName: 'Kaelen Vey',
      eraId: 'age_of_rebellion',
      speciesId: 'twilek',
      homeworld: 'Ryloth',
      factionId: 'rebel_alliance',
      originId: 'outer_rim_scrapper',
      forcedStructure: 'single_parent',
    },
    fixedRng(0.25)
  );
  assert.equal(singleParent.structure, 'single_parent');
  assert.equal(singleParent.parents[0]?.alive, true);

  const orphan = generateFamilyBackgroundSeed(
    BASE_CATALOG,
    {
      characterName: 'Ryn Sol',
      eraId: 'reign_of_empire',
      speciesId: 'human',
      homeworld: 'Corellia',
      factionId: 'independent_civilian',
      originId: 'syndicate_urchin',
      forcedStructure: 'orphan',
    },
    fixedRng(0.4)
  );
  assert.equal(orphan.structure, 'orphan');
  assert.equal(orphan.parents.length, 2);
  assert.ok(orphan.parents.every((p) => !p.alive && Boolean(p.causeOfDeath)));
});

test('rebuildFamilyPrologue reflects custom edited parent names and occupations', () => {
  const prologue = rebuildFamilyPrologue(
    {
      structure: 'two_parents',
      parents: [
        {
          id: 'p1',
          name: 'Sora Tal',
          roleLabel: 'Mother',
          relationshipRole: 'Parent',
          speciesId: 'human',
          speciesName: 'Human',
          occupation: 'Imperial Holo-Cartographer',
          careerTier: 'elite',
          age: 29,
          alive: true,
          startingAffinity: 85,
          loreBio: 'Mapped Hyperlanes.',
        },
        {
          id: 'p2',
          name: 'Dax Tal',
          roleLabel: 'Father',
          relationshipRole: 'Parent',
          speciesId: 'human',
          speciesName: 'Human',
          occupation: 'Orbital Yard Foreman',
          careerTier: 'established',
          age: 31,
          alive: true,
          startingAffinity: 80,
          loreBio: 'Ran Kuat shifts.',
        },
      ],
    },
    {
      characterName: 'Mira Tal',
      homeworld: 'Kuat',
      eraName: 'Reign of the Empire',
      factionName: 'Galactic Empire',
      originName: 'Sector Academy Prodigy',
    }
  );

  assert.ok(prologue.includes('Sora Tal (Imperial Holo-Cartographer)'));
  assert.ok(prologue.includes('Dax Tal (Orbital Yard Foreman)'));
  assert.ok(prologue.includes('Kuat'));
});

test('createCharacter seeds live Parent/Guardian cards, Chronicle opening lore, and preserves across migrateCharacterState', async () => {
  const fetcher = createLocalFileFetcher();
  const cwCatalog = await hydrateCatalogForEra(BASE_CATALOG, 'clone_wars', { fetcher });

  const customSeed: FamilyBackgroundSeed = {
    structure: 'two_parents',
    structureLabel: getFamilyStructureLabel('two_parents'),
    familyPrologue: 'Born on Naboo to Padmé Naberrie-Tal and Typho Tal under Republic skies.',
    parents: [
      {
        id: 'custom_mother',
        name: 'Lyra Tal',
        roleLabel: 'Mother',
        relationshipRole: 'Parent',
        speciesId: 'human',
        speciesName: 'Human',
        occupation: 'Royal Envoy',
        careerTier: 'elite',
        age: 28,
        alive: true,
        startingAffinity: 88,
        loreBio: 'Served the Naboo delegation in Theed.',
      },
      {
        id: 'custom_father',
        name: 'Joram Tal',
        roleLabel: 'Father',
        relationshipRole: 'Parent',
        speciesId: 'human',
        speciesName: 'Human',
        occupation: 'Starfighter Mechanic',
        careerTier: 'established',
        age: 30,
        alive: true,
        startingAffinity: 84,
        loreBio: 'Maintained N-1 starfighters at Theed Hangar.',
      },
    ],
  };

  const hero = createCharacter(
    cwCatalog,
    {
      name: 'Kael Tal',
      eraId: 'clone_wars',
      speciesId: 'human',
      homeworld: 'Naboo',
      factionId: 'galactic_republic',
      originId: 'core_aristocrat',
      startingAge: 0,
      familySeed: customSeed,
    },
    fixedRng(0.5)
  );

  assert.equal(hero.familyStructure, 'two_parents');
  assert.equal(hero.familyPrologue, customSeed.familyPrologue);
  assert.equal(hero.relationships.length, 2);
  assert.equal(hero.relationships[0].name, 'Lyra Tal');
  assert.equal(hero.relationships[0].occupation, 'Royal Envoy');
  assert.equal(hero.relationships[0].careerTier, 'elite');
  assert.equal(hero.relationships[0].alive, true);
  assert.ok(hero.chronicle.some((entry) => entry.body.includes(customSeed.familyPrologue)));

  const migrated = migrateCharacterState(hero);
  assert.ok(migrated);
  assert.equal(migrated.familyPrologue, customSeed.familyPrologue);
  assert.equal(migrated.familyStructure, 'two_parents');
});

test('interactWithRelationship handles seek_advice, tier-scaled support, breakup guard, and deceased protection', async () => {
  const fetcher = createLocalFileFetcher();
  const cwCatalog = await hydrateCatalogForEra(BASE_CATALOG, 'clone_wars', { fetcher });

  const seed = generateFamilyBackgroundSeed(
    cwCatalog,
    {
      characterName: 'Zane Marek',
      eraId: 'clone_wars',
      speciesId: 'human',
      homeworld: 'Coruscant',
      factionId: 'galactic_republic',
      originId: 'core_aristocrat',
      forcedStructure: 'single_parent',
    },
    fixedRng(0.1) // ensures mother + deceased father (rng 0.1 < 0.6)
  );

  let hero = createCharacter(
    cwCatalog,
    {
      name: 'Zane Marek',
      eraId: 'clone_wars',
      speciesId: 'human',
      homeworld: 'Coruscant',
      factionId: 'galactic_republic',
      originId: 'core_aristocrat',
      startingAge: 18,
      familySeed: seed,
    },
    fixedRng(0.5)
  );

  const livingParent = hero.relationships.find((r) => r.alive !== false)!;
  const deceasedParent = hero.relationships.find((r) => r.alive === false)!;

  assert.equal(canCourtRelationship(hero, deceasedParent), false);

  // Guardians cannot be courted either
  assert.equal(
    canCourtRelationship(hero, {
      ...livingParent,
      id: 'guard_test',
      role: 'Guardian',
    }),
    false
  );

  // Deceased parent cannot be interacted with
  const deadAttempt = interactWithRelationship(hero, deceasedParent.id, 'deep_talk');
  assert.equal(deadAttempt.success, false);

  // Breakup is blocked on living parents
  const breakupAttempt = interactWithRelationship(hero, livingParent.id, 'breakup');
  assert.equal(breakupAttempt.success, false);

  // Seek advice works once per year
  const beforeMorale = hero.stats.morale;
  const adviceRes = interactWithRelationship(hero, livingParent.id, 'seek_advice');
  assert.equal(adviceRes.success, true);
  assert.ok(adviceRes.state.stats.morale >= beforeMorale);
  assert.equal(
    adviceRes.state.relationships.find((r) => r.id === livingParent.id)?.lastAdvisedYear,
    hero.currentYear
  );
  assert.ok(adviceRes.state.chronicle[0].title.includes('Counsel from'));

  // Same-year duplicate seek_advice blocked
  const repeatAdvice = interactWithRelationship(adviceRes.state, livingParent.id, 'seek_advice');
  assert.equal(repeatAdvice.success, false);

  // Ask support succeeds with fixedRng(0.1) and grants credits
  const creditsBefore = repeatAdvice.state.credits;
  const supportRes = interactWithRelationship(
    repeatAdvice.state,
    livingParent.id,
    'ask_loan',
    fixedRng(0.1)
  );
  assert.equal(supportRes.success, true);
  assert.ok(supportRes.state.credits > creditsBefore);
});

test('advanceYear ages living parents, keeps deceased ages frozen, and grants keepsake inheritance on natural passing', async () => {
  const fetcher = createLocalFileFetcher();
  const cwCatalog = await hydrateCatalogForEra(BASE_CATALOG, 'clone_wars', { fetcher });

  const humanSpan =
    cwCatalog.eras
      .find((e) => e.id === 'clone_wars')!
      .speciesPool.find((s) => s.id === 'human')!.lifespanMax ?? 90;

  const customSeed: FamilyBackgroundSeed = {
    structure: 'two_parents',
    structureLabel: getFamilyStructureLabel('two_parents'),
    familyPrologue: 'Raised on Corellia.',
    parents: [
      {
        id: 'elder_parent',
        name: 'Talia Fenn',
        roleLabel: 'Mother',
        relationshipRole: 'Parent',
        speciesId: 'human',
        speciesName: 'Human',
        occupation: 'Corellian Shipwright',
        careerTier: 'elite',
        age: humanSpan + 8, // exceeds parentSpeciesSpan + 8 so oldAgePassChance === 1
        alive: true,
        startingAffinity: 80,
        loreBio: 'Built Corellian freighters for decades.',
      },
      {
        id: 'younger_parent',
        name: 'Bram Fenn',
        roleLabel: 'Guardian',
        relationshipRole: 'Guardian',
        speciesId: 'human',
        speciesName: 'Human',
        occupation: 'Dockyard Quartermaster',
        careerTier: 'modest',
        age: 46,
        alive: true,
        startingAffinity: 78,
        loreBio: 'Kept the Corellian yards supplied.',
      },
      {
        id: 'deceased_parent',
        name: 'Corran Fenn',
        roleLabel: 'Father',
        relationshipRole: 'Parent',
        speciesId: 'human',
        speciesName: 'Human',
        occupation: 'Freighter Navigator',
        careerTier: 'established',
        age: 42,
        alive: false,
        startingAffinity: 75,
        causeOfDeath: 'Lost during an Outer Rim hyperlane raid',
        loreBio: 'Lost years ago on the Hydian Way.',
      },
    ],
  };

  const hero = createCharacter(
    cwCatalog,
    {
      name: 'Nia Fenn',
      eraId: 'clone_wars',
      speciesId: 'human',
      homeworld: 'Corellia',
      factionId: 'independent_civilian',
      originId: 'outer_rim_scrapper',
      startingAge: 24,
      familySeed: customSeed,
    },
    fixedRng(0.5)
  );

  // Compare the same market, annual costs and parent passing in both runs.
  // A cash buffer prevents the zero-credit floor from hiding the difference.
  const funded = { ...hero, credits: 10000 };
  const withoutKeepsake = ageUpYear({
    ...funded,
    relationships: funded.relationships.map(r => r.id === 'elder_parent' ? { ...r, affinity: 0 } : r),
  }, cwCatalog, fixedRng(0.5));
  const nextYear = ageUpYear(funded, cwCatalog, fixedRng(0.5));

  const deceasedAfter = nextYear.relationships.find((r) => r.id === 'deceased_parent')!;
  assert.equal(deceasedAfter.age, 42);
  assert.equal(deceasedAfter.alive, false);

  const youngerAfter = nextYear.relationships.find((r) => r.id === 'younger_parent')!;
  assert.equal(youngerAfter.age, 47);
  assert.equal(youngerAfter.alive, true);

  const elderAfter = nextYear.relationships.find((r) => r.id === 'elder_parent')!;
  assert.equal(elderAfter.alive, false);
  assert.equal(elderAfter.deceasedYear, nextYear.currentYear);
  assert.equal(nextYear.credits - withoutKeepsake.credits, 1400);
  assert.ok(
    nextYear.chronicle.some((entry) => entry.title.includes('Talia Fenn Passed Away') && entry.body.includes('1,400 credits'))
  );
});
