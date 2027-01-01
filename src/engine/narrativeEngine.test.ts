import test from 'node:test';
import assert from 'node:assert/strict';
import { BASE_CATALOG } from './catalog';
import { createCharacter,applyForJob,checkJobEligibility,quoteAllegianceChange,resolveAllegianceReview } from './engine';
import {buildCatalogForEra} from './testCatalog';
import { exportLifeStoryText } from './galacticExpansion';
import { composeLifeStory } from './narrativeEngine';
import { compileSagaHolocron } from './sagaChapters';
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

  // Chronological order preserved, comparing actions rather than headings.
  const narrative = story.chapters.flatMap(c => c.paragraphs).join(' ');
  assert.match(narrative, /commissioned at Anaxes Academy/);
  assert.match(narrative, /Siege of Geonosis/);
  assert.ok(narrative.toLowerCase().indexOf('rebuilt a crippled freighter motivator') < narrative.toLowerCase().indexOf('graduated near'));
  assert.ok(narrative.toLowerCase().indexOf('graduated near') < narrative.indexOf('Siege of Geonosis'));
  assert.ok(narrative.indexOf('Siege of Geonosis') < narrative.toLowerCase().indexOf('hoisted alliance banners'));

  // Zero raw markdown or placeholder leakage
  assert.ok(!story.text.includes('**'));
  assert.ok(!story.text.includes('##'));
  assert.ok(!/\{[a-zA-Z0-9_]+\}/.test(story.text));

  // Character detail pillars woven in
  assert.ok(story.text.includes('Plasma Blade Scar'));
  assert.ok(story.text.includes('Holding the Corellian Run'));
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
  assert.doesNotMatch(story.text, /Era Shift:/i);
  const notice = story.appendixSections.find(s => s.id === 'appendix_milestones')?.lines.find(l => l.includes('Perlemian Hyperlane Trade Windfall'));
  assert.match(notice ?? '', /25 BBY · Age 15.*20 BBY · Age 20.*Perlemian Hyperlane Trade Windfall \(era shift\)/);
});

test('composeLifeStory weaves Chronicle memories, scars, ripples, fleet armada, and structured appendix without second-person leaks', () => {
  const base = makeRichTestCharacter();
  const state: CharacterState = {
    ...base,
    fleetCommand: {
      hullId: 'mc80_liberty',
      hullName: 'MC80 Liberty Star Cruiser',
      callsign: 'Home One',
      category: 'capital_flagship',
      wingmenCount: 4,
      maxWingmen: 6,
      upgradeLevel: 3,
      readiness: 92,
      annualUpkeep: 4200,
      missionsCompleted: 7,
      eraCommissioned: 'age_of_rebellion',
      escortShips: [
        {
          id: 'esc_1',
          hullId: 'nebulon_b',
          name: 'Redemption',
          hullName: 'EF76 Nebulon-B Escort Frigate',
          shipClass: 'frigate',
          category: 'capital_flagship',
          power: 52,
          integrity: 94,
          annualUpkeep: 1800,
          acquiredVia: 'captured',
          eraAcquired: 'age_of_rebellion',
        },
      ],
      officers: [
        {
          id: 'off_1',
          templateId: 'admiral_tactician',
          name: 'Commander Valek Sorn',
          species: 'Mon Calamari',
          role: 'tactician',
          roleLabel: 'Fleet Tactician',
          traitName: 'Cool Under Broadsides',
          rank: 3,
          xp: 120,
          battlesFought: 6,
          hireCost: 3000,
          annualSalary: 900,
          combatPowerBonus: 8,
          tacticalEdgeBonus: 6,
          readinessRetentionPct: 10,
          repairDiscountPct: 5,
          captureChanceBonus: 8,
          patrolIncomePct: 5,
          upkeepDiscountPct: 5,
        },
      ],
      patrol: {
        directiveId: 'trade_guard',
        sectorName: 'Corellian Run',
      },
      battleStats: {
        sortiesWon: 7,
        majorBattlesWon: 3,
        shipsCaptured: 1,
      },
    },
    storyEngine: {
      ...(base.storyEngine!),
      pendingRipples: [
        {
          id: 'rip_1',
          originYear: -10,
          originTitle: 'Corellian Shipyard Breakout',
          triggerYear: 1,
          title: 'Bounty Syndicate Retaliation',
          narrative: 'A surviving shipyard foreman is hiring trackers to hunt you down.',
        },
      ],
    },
  };

  const story = composeLifeStory(state, BASE_CATALOG);

  assert.ok(story.chronicleStyleLabel.includes('Galactic Holocron Edition'));
  assert.ok(story.appendixSections.length >= 4);
  assert.ok(story.text.includes('CHRONICLE & ARCHIVE APPENDIX'));
  assert.ok(story.text.includes('Bounty Syndicate Retaliation'));
  assert.ok(story.text.includes('Home One'));
  assert.ok(story.text.includes('Redemption'));
  assert.ok(story.text.includes('Commander Valek Sorn'));
  assert.ok(story.text.includes('Captured Prize'));
  assert.ok(!/\byour\b/i.test(story.text), 'Expected zero second-person "your" leaks in full story + appendix');
  assert.ok(!/\byou\b/i.test(story.text), 'Expected zero second-person "you" leaks in full story + appendix');
  assert.equal(exportLifeStoryText(state, BASE_CATALOG), story.text);
});

test('composeLifeStory generates Star Wars Opening Crawl, chapter epigraphs, scene keys, Markdown book edition, and eliminates repetitive boilerplate', () => {
  const state = makeRichTestCharacter();
  const story = composeLifeStory(state, BASE_CATALOG);

  // Star Wars Opening Crawl
  assert.ok(story.openingCrawl.startsWith('A long time ago in a galaxy far, far away'));
  assert.ok(story.openingCrawl.includes('Sora Ren'));
  assert.ok(story.text.includes('A long time ago in a galaxy far, far away'));

  // Every chapter includes an epigraph, location cue, and cinematic sceneKey
  for (const ch of story.chapters) {
    assert.ok(ch.epigraph && ch.epigraph.length > 15, `Chapter ${ch.romanNumeral} should include an epigraph`);
    assert.ok(ch.sceneKey && ch.sceneKey.length > 0, `Chapter ${ch.romanNumeral} should resolve a sceneKey`);
  }

  // Eliminates formulaic "marked a turning point:" spam
  assert.ok(!story.text.includes('marked a turning point:'), 'Novelization should not repeat mechanical turning-point boilerplate');

  // Richly formatted Markdown book edition
  assert.ok(story.markdownText.startsWith('# '));
  assert.ok(story.markdownText.includes('## Chapter I'));
  assert.ok(story.markdownText.includes('> '));
  assert.ok(!/\byou\b/i.test(story.markdownText), 'Expected zero second-person "you" leaks in Markdown export');
  assert.ok(!/\byour\b/i.test(story.markdownText), 'Expected zero second-person "your" leaks in Markdown export');
});

test('composeLifeStory generates novel cover title/subtitle, strips parenthetical RPG telemetry from chapters, and formats scene breaks cleanly', () => {
  const base = makeRichTestCharacter();
  const state: CharacterState = {
    ...base,
    fleetCommand: {
      hullId: 'mc80_liberty',
      hullName: 'MC80 Liberty Star Cruiser',
      callsign: 'Home One',
      category: 'capital_flagship',
      wingmenCount: 4,
      maxWingmen: 6,
      upgradeLevel: 3,
      readiness: 92,
      annualUpkeep: 4200,
      missionsCompleted: 7,
      eraCommissioned: 'age_of_rebellion',
      escortShips: [],
      officers: [],
      patrol: {
        directiveId: 'trade_guard',
        sectorName: 'Corellian Run',
      },
      battleStats: {
        sortiesWon: 7,
        majorBattlesWon: 3,
        shipsCaptured: 1,
      },
    },
  };

  const story = composeLifeStory(state, BASE_CATALOG);

  assert.ok(story.novelTitle && story.novelTitle.length > 6, 'Expected a populated novelTitle');
  assert.ok(story.novelSubtitle && story.novelSubtitle.length > 10, 'Expected a populated novelSubtitle');
  assert.ok(!/undefined/i.test(story.novelTitle));
  assert.ok(story.markdownText.startsWith(`# ${story.novelTitle}`));
  assert.ok(story.text.includes(story.novelTitle));

  const literaryBody = [
    story.prologue,
    ...story.chapters.flatMap((c) => c.paragraphs),
    story.epilogue,
  ].join('\n\n');

  // Literary prose must never read like raw RPG stat dumps
  assert.ok(!/\((?:Tier\s+[IVX0-9]+|Rank\s+\d+|\d+\/100|Weight\s+\d+\/10|Mark\s+\d+)\)/i.test(literaryBody));
  assert.ok(!/\bin liquid reserve\b/i.test(literaryBody));
  assert.ok(!story.chapters[0]?.paragraphs.some((p) => p.includes('Entered the galaxy.')));

  // Multi-paragraph supplemented chapters should weave clean scene breaks
  assert.ok(
    story.chapters.some((c) => c.paragraphs.includes('* * *')),
    'Expected ornamental * * * scene breaks inside supplemented chapters'
  );

  // Word counts remain positive and consistent after filtering scene break tokens
  for (const ch of story.chapters) {
    assert.ok(ch.wordCount > 20, `Expected non-trivial prose wordCount for chapter ${ch.romanNumeral}`);
  }
});

test('compileSagaHolocron uses atmospheric literary prose without tier telemetry boilerplate', () => {
  const state = makeRichTestCharacter();
  const holocron = compileSagaHolocron(state, BASE_CATALOG);

  assert.equal(holocron.openingCrawlParagraphs.length, 3);
  const allCrawlAndProse = [
    ...holocron.openingCrawlParagraphs,
    ...holocron.chapters.map((c) => c.prose),
  ].join(' ');

  assert.ok(!/Rising to Tier\s+\d+/i.test(allCrawlAndProse));
  assert.ok(!/\(Tier\s+\d+\)/i.test(allCrawlAndProse));
  assert.ok(!/navigated sector politics/i.test(allCrawlAndProse));
  assert.ok(allCrawlAndProse.includes(state.name));
});

test('novelization anchors the calendar in chapters instead of repeating it for every beat', () => {
  const base = makeRichTestCharacter();
  const state: CharacterState = {
    ...base,
    age: 44,
    currentYear: 12,
    alive: true,
    causeOfDeath: null,
    chronicle: [
      { id: 'new_5', year: 12, age: 44, type: 'event', title: 'A Long-Awaited Letter', body: 'In 12 ABY, you opened a sealed letter recalling the promise made in 4 ABY.' },
      { id: 'new_4', year: 6, age: 38, type: 'life', title: 'A Quiet Return', body: 'Returned home with your friend in 6 ABY.' },
      { id: 'new_3', year: 5, age: 37, type: 'career', title: 'A New Post (5 ABY)', body: 'At age 37 in 5 ABY, you accepted a new posting.' },
      { id: 'new_2', year: 4, age: 36, type: 'event', title: 'First Promise', body: 'In 4 ABY, you signed the agreement.' },
      { id: 'new_1', year: 4, age: 36, type: 'life', title: 'Shared Supper', body: 'You ate with a school friend.' },
    ],
  };
  const story = composeLifeStory(state, BASE_CATALOG);
  const scenes = story.chapters.flatMap(c => c.paragraphs).join('\n\n');
  // Only historically relevant callbacks retain an absolute year in narrative.
  assert.match(scenes, /the promise made in 4 ABY/);
  assert.doesNotMatch(scenes, /in 12 ABY|in 6 ABY|5 ABY|In 4 ABY,|at age 37/i);
  assert.equal((scenes.match(/4 ABY/g) ?? []).length, 1);
  assert.match(scenes, /Several years later/);
  assert.doesNotMatch(scenes, /months later|same season|age 44|\. ,/i);
  const flow = scenes.toLowerCase();
  assert.ok(flow.indexOf('ate with a school friend') < flow.indexOf('signed the agreement'));
  assert.ok(flow.indexOf('signed the agreement') < flow.indexOf('accepted a new posting'));
  assert.ok(flow.indexOf('accepted a new posting') < flow.indexOf('returned home with her friend'));
  assert.ok(flow.indexOf('returned home with her friend') < flow.indexOf('opened a sealed letter'));
  assert.match(scenes, /She ate with a school friend\. She signed the agreement\./);
  assert.doesNotMatch(scenes, /\b(?:Shared Supper|First Promise|A New Post|A Quiet Return|A Long-Awaited Letter|the story turned to|among the memories was)\b/i);
  const index = story.appendixSections.find(s => s.id === 'appendix_milestones')?.lines ?? [];
  for (const entry of state.chronicle) {
    assert.ok(index.some(line => line.includes(entry.title)), `Missing archived title ${entry.title}`);
  }
  assert.ok(story.chapters.every(c => !c.locationCue?.includes(c.spanLabel)));
  assert.ok(story.appendixSections.find(s => s.id === 'appendix_milestones')?.lines.some(l => l.includes('[5 ABY · Age 37]')));
  assert.ok(story.appendixSections.find(s => s.id === 'appendix_careers')?.lines.some(l => l.includes('22 BBY – 19 BBY')));
  assert.ok(story.markdownText.includes(scenes.split('\n\n').find(s => s.includes('opened a sealed letter'))!));
  assert.equal(exportLifeStoryText(state, BASE_CATALOG), story.text);
  assert.equal(state.chronicle[2].title, 'A New Post (5 ABY)', 'Do not rewrite the actual record');
});

test('a chronological chapter never moves a later event before an earlier era-transition beat', () => {
  const base = makeRichTestCharacter();
  const state: CharacterState = {
    ...base, age: 26, currentYear: -19, alive: true, causeOfDeath: null,
    chronicle: [
      { id: 'after', year: -20, age: 25, type: 'career', title: 'Training Completed', body: 'Completed the course.' },
      { id: 'transition', year: -21, age: 24, type: 'event', title: 'Era Transition Remembered', body: 'Witnessed the change.' },
      { id: 'before', year: -22, age: 23, type: 'career', title: 'Training Began', body: 'Began the course.' },
    ],
  };
  const story = composeLifeStory(state, BASE_CATALOG);
  const prose = story.chapters.flatMap(ch => ch.paragraphs).join(' ');
  const flow = prose.toLowerCase();
  assert.ok(flow.indexOf('began the course') < flow.indexOf('witnessed the change'));
  assert.ok(flow.indexOf('witnessed the change') < flow.indexOf('completed the course'));
  assert.equal(new Set(story.chapters.map(ch => ch.id)).size, story.chapters.length);
});


test('ordinary former affiliation is not an oath or career; actual civilian appointment remains independent in the exported story',()=>{
 const c=buildCatalogForEra('clone_wars');
 const created=createCharacter(c,{name:'Mira Sol',eraId:'clone_wars',speciesId:'human',factionId:'galactic_republic',homeworld:'Coruscant',startingAge:28,sandboxRules:{instability:0}},()=>.5);
 const base={...created,credits:30000,stats:{health:90,morale:90,intellect:85,charisma:85,combat:85},factionRep:{...created.factionRep,galactic_republic:90},relationships:[]};
 const job=c.jobs.find(j=>j.faction==='galactic_republic'&&j.rankTier===1&&j.civilianInstitution&&checkJobEligibility(base,j,c).eligible);
 assert.ok(job);
 const employed=applyForJob(base,job.id,c);assert.ok(employed.success,employed.message);
 const remain=resolveAllegianceReview(employed.state,c,quoteAllegianceChange(employed.state,'galactic_republic',c).ticket,'remain');assert.ok(remain.success,remain.message);
 const quiet=composeLifeStory(remain.state,c).text;
 assert.doesNotMatch(quiet,/recorded former affiliations included|Oaths meant nothing/);
 const later={...remain.state,age:remain.state.age+1,currentYear:remain.state.currentYear+1};
 const leave=resolveAllegianceReview(later,c,quoteAllegianceChange(later,'independent_civilian',c).ticket,'change',()=>.99);assert.ok(leave.success,leave.message);
 assert.equal(leave.state.currentJobId,job.id);
 const story=composeLifeStory(leave.state,c).text;
 assert.match(story,/recorded former affiliations included Galactic Republic/i);
 assert.doesNotMatch(story,/Oaths meant nothing|Having broken cleanly|Mira Sol served the Galactic Republic as/i);
 assert.ok(story.toLowerCase().includes(job.title.toLowerCase()));
});
