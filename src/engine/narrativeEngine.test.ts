import test from 'node:test';
import assert from 'node:assert/strict';
import { BASE_CATALOG } from './catalog';
import { createCharacter } from './engine';
import { exportLifeStoryText } from './galacticExpansion';
import { composeLifeStory } from './narrativeEngine';
import type { CharacterState } from './types';

function makeRichTestCharacter(): CharacterState {
  const base = createCharacter(
    BASE_CATALOG,
    {
      name: 'Sora Ren',
      eraId: 'clone_wars',
      speciesId: 'human',
      gender: 'female',
      homeworld: 'Corellia',
      factionId: 'galactic_republic',
      forceSensitive: true,
      originId: 'academy_prodigy',
    },
    () => 0.42
  );

  return {
    ...base,
    age: 62,
    currentYear: -2,
    alive: false,
    causeOfDeath: 'a final stand defending escaping transports at Scarif',
    credits: 145000,
    peakCredits: 320000,
    generation: 2,
    dynastyName: 'Ren',
    forceLevel: 88,
    forceAlignment: 72,
    learnedForcePowerIds: BASE_CATALOG.forcePowers.slice(0, 2).map((p) => p.id),
    familyPrologue:
      'Born to Corellian shipwrights during the twilight of peace, Sora grew up listening to hyperdrive tests.',
    unlockedRibbonIds: BASE_CATALOG.life?.ribbons?.slice(0, 2).map((r) => r.id) ?? [],
    careerHistory: [
      {
        jobId: 'rep_ensign',
        title: 'Republic Naval Ensign',
        factionId: 'galactic_republic',
        rankTier: 2,
        startYear: -22,
        endYear: -19,
        yearsServed: 3,
      },
      {
        jobId: 'rebel_commander',
        title: 'Alliance Fleet Commander',
        factionId: 'rebel_alliance',
        rankTier: 12,
        startYear: -12,
        endYear: -2,
        yearsServed: 10,
      },
    ],
    relationships: [
      {
        id: 'rel_mom',
        name: 'Lyra Ren',
        role: 'Parent',
        relationTitle: 'Mother',
        species: 'Human',
        occupation: 'Corellian Shipwright',
        affinity: 90,
        alive: false,
        deceasedYear: -10,
      },
      {
        id: 'rel_spouse',
        name: 'Tavin Karr',
        role: 'Spouse',
        species: 'Twi-lek',
        married: true,
        affinity: 95,
        alive: true,
        age: 60,
      },
      {
        id: 'rel_child',
        name: 'Cade Ren',
        role: 'Child',
        isChild: true,
        species: 'Human',
        affinity: 88,
        alive: true,
        age: 26,
      },
      {
        id: 'rel_ally',
        name: 'Brenn Marek',
        role: 'Wingmate',
        species: 'Human',
        affinity: 84,
        alive: true,
        age: 55,
      },
    ],
    spouseCareer: {
      spouseName: 'Tavin Karr',
      occupation: 'Alliance Quartermaster',
      sector: 'Logistics',
      annualIncome: 6500,
    },
    rivals: [
      {
        id: 'riv_1',
        name: 'Moff Tarkus',
        title: 'Sector Moff',
        species: 'Human',
        factionId: 'galactic_empire',
        kind: 'career_rival',
        threatLevel: 85,
        bountyAmount: 25000,
        status: 'defeated',
        spawnYear: -18,
        lastEncounterYear: -6,
        reason: 'Blockade at Corellia',
      },
    ],
    storyEngine: {
      ...(base.storyEngine!),
      traits: ['honorable', 'defiant'],
      scars: [
        {
          id: 'scar_1',
          scarId: 'beskar_nick',
          name: 'Plasma Blade Scar',
          kind: 'physical_scar',
          acquiredYear: -20,
          acquiredAge: 44,
          planetName: 'Geonosis',
          originNote: 'Crossed sabers in the arena',
          statBonuses: { combat: 3 },
        },
      ],
      memories: [
        {
          id: 'mem_1',
          kind: 'triumph',
          title: 'Holding the Corellian Run',
          summary: 'Escorted thirty medical frigates past Separatist cruisers',
          year: -20,
          age: 44,
          planetId: 'corellia',
          planetName: 'Corellia',
          npcName: 'Brenn Marek',
          emotionalWeight: 9,
          callbackUsedCount: 0,
        },
      ],
      secrets: [
        {
          id: 'sec_1',
          templateId: 'fulcrum_cipher',
          title: 'Encrypted Fulcrum Passcodes',
          subjectName: 'Sora Ren',
          isPlayerSecret: true,
          severity: 'major',
          summary: 'Passed Imperial fleet timetables to Rebel cells.',
          discoveredYear: -12,
          exposed: false,
          exposureRisk: 30,
        },
      ],
    },
    galacticState: {
      ...(base.galacticState!),
      planetControlOverrides: {
        tatooine: 'rebel_alliance',
      },
    },
    militaryCombat: {
      battlesWon: 9,
      battlesLost: 1,
      battlesRetreated: 0,
      spaceWins: 6,
      groundWins: 3,
      currentStreak: 2,
      bestStreak: 5,
      medals: [
        {
          id: 'medal_bloodstripe',
          name: 'Corellian Bloodstripe',
          theater: 'space',
          description: 'Conspicuous valor under orbital fire.',
          awardedYear: -19,
          battleTitle: 'Defense of Corellia',
        },
      ],
      deploymentsUsedThisYear: 0,
      lastSurpriseYear: null,
      totalDamageDealt: 1200,
      totalDamageTaken: 450,
      totalCountersLanded: 12,
      totalRoundsFought: 45,
      criticalHitsLanded: 8,
      highestSingleHit: 180,
    },
    expansionState: {
      ...(base.expansionState!),
      factionsServed: ['galactic_republic', 'rebel_alliance'],
      factionsBetrayed: ['galactic_empire'],
      forgedArsenal: [
        {
          id: 'forge_1',
          category: 'lightsaber',
          customName: 'Dawnbreaker Saber',
          accentHex: '#38BDF8',
          combatBonus: 12,
          duelBonus: 16,
          intimidationBonus: 4,
          equipped: true,
          vaultedAsHeirloom: true,
          forgedEraId: 'clone_wars',
          forgedYear: -21,
          forgedByName: 'Sora Ren',
        },
      ],
      duelStats: {
        duelsFought: 4,
        duelsWon: 3,
        duelsLost: 1,
        masteredFormIds: ['form_iii'],
        criticalClashes: 5,
      },
      dynastyVault: {
        dynastyName: 'Ren',
        generationNumber: 2,
        vaultedItemIds: ['forge_1'],
        vaultedFlagshipId: null,
        ancestors: [
          {
            generation: 1,
            name: 'Vane Ren',
            eraName: 'Old Republic',
            yearsLived: '3680 BBY – 3610 BBY',
            careerTitle: 'Republic Warden',
            notableHeirloom: 'Dawnbreaker Saber',
            battlesWon: 4,
            duelsWon: 2,
            bountiesCompleted: 1,
            worldsFlipped: 0,
          },
        ],
      },
    },
    chronicle: [
      {
        id: 'c_death',
        year: -2,
        age: 62,
        type: 'death',
        title: 'Final Stand Over Scarif',
        body: 'Held the jump vector until the stolen schematics escaped.',
      },
      {
        id: 'c_rebel',
        year: -10,
        age: 54,
        type: 'faction',
        title: 'Liberated Corellian Shipyards',
        body: 'Hoisted **Alliance** banners above Coronet.',
      },
      {
        id: 'c_war',
        year: -20,
        age: 44,
        type: 'event',
        title: 'Siege of Geonosis',
        body: 'Survived orbital bombardment and rallied the 7th Wing.',
      },
      {
        id: 'c_early',
        year: -42,
        age: 22,
        type: 'career',
        title: 'Commissioned at Anaxes Academy',
        body: 'Graduated near the top of the tactical class.',
      },
      {
        id: 'c_youth',
        year: -52,
        age: 12,
        type: 'life',
        title: 'First Hyperdrive Repair',
        body: 'Rebuilt a crippled freighter motivator before curfew.',
      },
      {
        id: 'c_birth',
        year: -64,
        age: 0,
        type: 'milestone',
        title: 'Born on Corellia',
        body: 'Entered the galaxy.',
      },
    ],
  };
}

test('composeLifeStory structures saga into prologue, life-phase/war chapters, and epilogue', () => {
  const state = makeRichTestCharacter();
  const story = composeLifeStory(state, BASE_CATALOG);

  assert.ok(story.chapterCount >= 4, `Expected >=4 chapters, got ${story.chapterCount}`);
  assert.ok(story.chapters.some((c) => c.title === 'Shadows of Youth'));
  assert.ok(story.chapters.some((c) => c.title === 'Setting Out Into the Stars'));
  assert.ok(story.chapters.some((c) => c.title.includes('Clone Wars')));
  assert.ok(story.chapters.some((c) => c.title === 'Reckoning & Twilight'));

  // Feminine third-person pronouns respected
  assert.ok(/\bher\b/i.test(story.prologue));
  assert.ok(/\bshe\b/i.test(story.prologue));

  // Chronological order preserved
  assert.ok(
    story.text.indexOf('First Hyperdrive Repair') <
      story.text.indexOf('Commissioned at Anaxes Academy')
  );
  assert.ok(
    story.text.indexOf('Commissioned at Anaxes Academy') < story.text.indexOf('Siege of Geonosis')
  );
  assert.ok(
    story.text.indexOf('Siege of Geonosis') < story.text.indexOf('Liberated Corellian Shipyards')
  );

  // Zero raw markdown or placeholder leakage
  assert.ok(!story.text.includes('**'));
  assert.ok(!story.text.includes('##'));
  assert.ok(!/\{[a-zA-Z0-9_]+\}/.test(story.text));

  // All 4 character detail pillars woven in
  assert.ok(story.text.includes('unbendingly honorable'));
  assert.ok(story.text.includes('Plasma Blade Scar'));
  assert.ok(story.text.includes('Holding the Corellian Run'));
  assert.ok(story.text.includes('Encrypted Fulcrum Passcodes'));
  assert.ok(story.text.includes('Tavin Karr'));
  assert.ok(story.text.includes('Cade Ren'));
  assert.ok(story.text.includes('Moff Tarkus'));
  assert.ok(story.text.includes('Alliance Fleet Commander'));
  assert.ok(story.text.includes('Tatooine (brought under'));
  assert.ok(story.text.includes('Dawnbreaker Saber'));
  assert.ok(story.text.includes('Vane Ren'));

  // exportLifeStoryText matches composeLifeStory verbatim
  assert.equal(exportLifeStoryText(state, BASE_CATALOG), story.text);
});

test('composeLifeStory handles brand-new non-binary character gracefully without empty chapters', () => {
  const starter = createCharacter(
    BASE_CATALOG,
    {
      name: 'Kael Vex',
      eraId: 'age_of_rebellion',
      speciesId: 'human',
      gender: 'non-binary',
      homeworld: 'Tatooine',
      factionId: 'rebel_alliance',
      forceSensitive: false,
    },
    () => 0.25
  );

  const story = composeLifeStory(starter, BASE_CATALOG);
  assert.equal(story.chapterCount, 1);
  assert.equal(story.chapters[0]?.title, 'The Opening Horizon');
  assert.ok(/\bthey\b/i.test(story.prologue));
  assert.ok(story.wordCount > 60);
  assert.ok(!story.text.includes('undefined'));
});

test('composeLifeStory strips mechanical bracket tags, deduplicates Era Shift blurbs, and converts second-person text to third-person', () => {
  const base = createCharacter(
    BASE_CATALOG,
    {
      name: 'Bryn Vance',
      eraId: 'clone_wars',
      speciesId: 'human',
      gender: 'male',
      homeworld: 'Naboo',
      factionId: 'galactic_republic',
      forceSensitive: false,
    },
    () => 0.5
  );

  const state: CharacterState = {
    ...base,
    age: 20,
    currentYear: -20,
    chronicle: [
      {
        id: 'c_dup2',
        year: -20,
        age: 20,
        type: 'event',
        title: 'Era Shift: Perlemian Hyperlane Trade Windfall',
        body: 'Clear astrogation beacons spark booming payrolls. [+5 Morale, +14% Job Salary (1 yr temp)].',
      },
      {
        id: 'c_ev2',
        year: -22,
        age: 18,
        type: 'event',
        title: 'Scraped Speeder Fender',
        body: '[Charisma 38+ — Failed] Your supervisor fines you 280 credits after you lose the appeal.',
      },
      {
        id: 'c_dup1',
        year: -25,
        age: 15,
        type: 'event',
        title: 'Era Shift: Perlemian Hyperlane Trade Windfall',
        body: 'Clear astrogation beacons spark booming payrolls. [+5 Morale, +14% Job Salary (1 yr temp)].',
      },
    ],
  };

  const story = composeLifeStory(state, BASE_CATALOG);
  assert.ok(!story.text.includes('[+5 Morale'));
  assert.ok(!story.text.includes('[Charisma 38+'));
  assert.ok(!/\byour\b/i.test(story.text));
  assert.ok(!/\byou\b/i.test(story.text));
  assert.ok(story.text.includes('his supervisor') || story.text.includes('His supervisor'));
  // Repeated Era Shift dispatch should appear at most once
  const matches = story.text.match(/Perlemian Hyperlane Trade Windfall/g) ?? [];
  assert.equal(matches.length, 1);
});

