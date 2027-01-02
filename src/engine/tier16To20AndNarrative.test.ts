import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { BASE_CATALOG } from './catalog';
import {
  createCharacter,
  executeJobOperation,
  getAvailableJobOperations,
  getApexJobLadderForCharacter,
  getFactionSagaEpigraph,
  composeEraDispatchNarrative,
  composePromotionNarrative,
  composeApexAscensionSummary,
  composeCharacterChronicleSynopsis,
} from './engine';
import { composeLifeStory } from './narrativeEngine';
import {getRequiredPlanetsForJob} from './jobLocation';
import {buildCatalogForEra} from './testCatalog';
import {actualCareerStation,syncCareerNetwork} from './careerNetwork';
import type { CharacterState, GameCatalog, JobData } from './types';

const PUBLIC_DATA_DIR = path.resolve(process.cwd(), 'public/data');

function loadEraJobFiles(): Array<{ fileName: string; jobs: JobData[] }> {
  const entries = fs
    .readdirSync(PUBLIC_DATA_DIR)
    .filter((name) => /^jobs_.*\.json$/i.test(name))
    .sort();
  return entries.map((fileName) => {
    const raw = fs.readFileSync(path.join(PUBLIC_DATA_DIR, fileName), 'utf8');
    const parsed = JSON.parse(raw);
    const jobs: JobData[] = Array.isArray(parsed)
      ? parsed
      : Array.isArray(parsed.jobs)
        ? parsed.jobs
        : [];
    return { fileName, jobs };
  });
}

test('all 15 era job files contain complete, lore-authentic Tier 16–20 ladders with unbroken chains', () => {
  const eraFiles = loadEraJobFiles();
  assert.equal(eraFiles.length, 15, `Expected 15 era job files, found ${eraFiles.length}`);

  const nonForceFactions = new Set([
    'hutt_cartel',
    'bounty_hunters_guild',
    'independent_civilian',
    'chiss_ascendancy',
    'corporate_sector_authority',
    'rebel_alliance',
    'resistance',
  ]);
  const forbiddenJediRegex = /Ashla|Unifying Force|Cosmic Balance/i;
  const forbiddenImperialRegex = /Pacifier-General|Supreme Generalissimo|High Inquisitor/i;

  for (const { fileName, jobs } of eraFiles) {
    const byId = new Map(jobs.map((j) => [j.id, j]));
    const tier15Jobs = jobs.filter((j) => j.rankTier === 15);
    assert.ok(tier15Jobs.length > 0, `${fileName} must contain Tier 15 jobs`);

    for (const tier of [16, 17, 18, 19, 20]) {
      const count = jobs.filter((j) => j.rankTier === tier).length;
      assert.ok(count > 0, `${fileName} is missing Tier ${tier} jobs`);
    }

    // Verify every Tier 15 job chains cleanly through Tiers 16 -> 17 -> 18 -> 19 -> 20
    for (const t15 of tier15Jobs) {
      let cursor: JobData | undefined = t15;
      for (const expectedTier of [16, 17, 18, 19, 20]) {
        const nextId =
          cursor?.promotionPath?.nextJobId ??
          cursor?.promotion_path ??
          cursor?.promotion_paths?.[0];
        assert.ok(nextId, `${fileName}: ${cursor?.id} (Tier ${cursor?.rankTier}) missing nextJobId`);
        const nextJob = byId.get(nextId);
        assert.ok(nextJob, `${fileName}: broken link ${cursor?.id} -> ${nextId}`);
        assert.equal(
          nextJob.rankTier,
          expectedTier,
          `${fileName}: expected ${nextJob.id} to be Tier ${expectedTier}, got ${nextJob.rankTier}`
        );
        cursor = nextJob;
      }
    }

    // Verify lore authenticity on Tier 13–20 jobs
    for (const job of jobs.filter((j) => j.rankTier >= 13)) {
      if (nonForceFactions.has(job.faction)) {
        assert.ok(
          !forbiddenJediRegex.test(job.title),
          `${fileName}: non-Force faction ${job.faction} has Jedi title "${job.title}" (${job.id})`
        );
        assert.notEqual(
          job.requirements?.force_sensitivity,
          true,
          `${fileName}: non-Force faction ${job.faction} job ${job.id} should not require Force sensitivity`
        );
      }
      if (job.faction === 'rebel_alliance' || job.faction === 'resistance') {
        assert.ok(
          !forbiddenImperialRegex.test(job.title),
          `${fileName}: ${job.faction} has authoritarian Imperial title "${job.title}" (${job.id})`
        );
      }
    }
  }
});

test('career_milestones.json includes Tier 16–20 Apex & Supremacy milestones', () => {
  const raw = fs.readFileSync(path.join(PUBLIC_DATA_DIR, 'career_milestones.json'), 'utf8');
  const parsed = JSON.parse(raw);
  const milestones: Array<{ id: string; min_rank_tier?: number; path?: string; eras?: string[] }> =
    Array.isArray(parsed) ? parsed : parsed.milestones ?? [];

  const expectedIds = [
    'ms_apex_t16_galactic_hegemon',
    'ms_apex_t18_dynastic_charter',
    'ms_apex_t18_cosmic_force_conclave',
    'ms_apex_t20_eternal_sovereign',
  ];

  for (const id of expectedIds) {
    const found = milestones.find((m) => m.id === id);
    assert.ok(found, `Missing Apex career milestone: ${id}`);
    assert.ok((found.min_rank_tier ?? 0) >= 16, `Milestone ${id} should require Tier >= 16`);
    assert.ok(
      Array.isArray(found.eras) && found.eras.length >= 15,
      `Milestone ${id} should span all 15 eras`
    );
  }
});

test('getApexJobLadderForCharacter resolves full Tier XVI–XX ladder for Tier 15, Tier 18, and unassigned states', () => {
  const eraFiles = loadEraJobFiles();
  const cloneWarsJobs = eraFiles.find((f) => f.fileName === 'jobs_clone_wars.json')!.jobs;
  const catalogWithEraJobs: GameCatalog = {
    ...BASE_CATALOG,
    planets:buildCatalogForEra('clone_wars').planets, // actual station catalog; BASE_CATALOG intentionally starts unhydrated
    jobs: [...BASE_CATALOG.jobs.filter((j) => !j.era.includes('clone_wars')), ...cloneWarsJobs],
  };

  const republicT15 = cloneWarsJobs.find(
    (j) => j.faction === 'galactic_republic' && j.rankTier === 15
  );
  assert.ok(republicT15, 'Expected a Galactic Republic Tier 15 job in jobs_clone_wars.json');

  const base = createCharacter(
    catalogWithEraJobs,
    {
      name: 'Valen Tarkin-Vane',
      eraId: 'clone_wars',
      speciesId: 'human',
      gender: 'male',
      homeworld: 'Coruscant',
      factionId: 'galactic_republic',
      forceSensitive: false,
    },
    () => 0.4
  );

  // Case 1: Qualified Tier 15 character ready to promote to Tier 16
  let readyT15: CharacterState = {
    ...base,
    age: 42,
    currentJobId: republicT15.id,
    yearsInCurrentJob: 12,
    highestRankTier: 15,
    stats: {
      ...base.stats,
      intellect: 99,
      combat: 99,
      charisma: 99,
      morale: 95,
      health: 95,
    },
    factionRep: {
      ...base.factionRep,
      galactic_republic: 100,
    },
    promotionMerit: 100,
  };

  // Controlled existing apex appointment; do not inject earned-work proof.
  readyT15=syncCareerNetwork({...readyT15,currentPlanetId:getRequiredPlanetsForJob(republicT15,catalogWithEraJobs)[0]?.id??readyT15.currentPlanetId,
    careerNetwork:undefined,careerHistory:[{jobId:republicT15.id,title:republicT15.title,factionId:republicT15.faction,rankTier:15,startYear:readyT15.currentYear-12,endYear:null,yearsServed:12}]},catalogWithEraJobs);
  assert.ok(actualCareerStation(readyT15,catalogWithEraJobs));
  assert.equal(getApexJobLadderForCharacter(readyT15,catalogWithEraJobs)[0].eligibleToPromote,false,'passive merit and tenure no longer suffice');
  readyT15={...readyT15,actionsRemaining:10};
  const available=getAvailableJobOperations(readyT15,catalogWithEraJobs);
  assert.ok(available.length>=2,'actual distinct paid operations');
  for(const op of available.slice(0,2)){
    const settled=executeJobOperation(readyT15,op.id,catalogWithEraJobs,()=>0);
    assert.ok(settled.success && settled.passed,op.id);readyT15=settled.state;
  }
  // Preserve this synthetic ladder fixture’s explicitly qualified stats after exercising real settlement.
  readyT15={...readyT15,stats:{...readyT15.stats,combat:99,intellect:99,charisma:99}};
  const ladderFromT15 = getApexJobLadderForCharacter(readyT15, catalogWithEraJobs);
  assert.equal(ladderFromT15.length, 5);
  assert.deepEqual(
    ladderFromT15.map((s) => s.tier),
    [16, 17, 18, 19, 20]
  );
  assert.deepEqual(
    ladderFromT15.map((s) => s.roman),
    ['XVI', 'XVII', 'XVIII', 'XIX', 'XX']
  );
  assert.equal(ladderFromT15[0].isDirectNext, true);
  assert.equal(
    ladderFromT15[0].eligibleToPromote,
    true,
    `Expected Tier 16 to be eligible, unmet: ${ladderFromT15[0].unmetReasons.join('; ')}`
  );
  assert.equal(ladderFromT15[0].status, 'next_eligible');
  assert.equal(ladderFromT15[0].echelonLabel, 'Echelon VI · Superweapon & Sector Hegemony');
  assert.equal(ladderFromT15[2].echelonLabel, 'Echelon VII · Eternal Cosmic Sovereignty');

  // Case 2: Character currently holding Tier 18 traces backward (16, 17 completed) & forward (19, 20)
  const tier18Job = ladderFromT15[2].job;
  const atTier18: CharacterState = {
    ...readyT15,
    currentJobId: tier18Job.id,
    highestRankTier: 18,
  };
  const ladderFromT18 = getApexJobLadderForCharacter(atTier18, catalogWithEraJobs);
  assert.equal(ladderFromT18.length, 5);
  assert.equal(ladderFromT18[0].status, 'completed');
  assert.equal(ladderFromT18[1].status, 'completed');
  assert.equal(ladderFromT18[2].status, 'current');
  assert.equal(ladderFromT18[3].isDirectNext, true);
  assert.equal(ladderFromT18[4].status, 'upcoming');

  // Case 3: Unassigned character still gets faction's primary Tier XVI–XX ladder preview
  const unassigned: CharacterState = {
    ...base,
    currentJobId: null,
  };
  const fallbackLadder = getApexJobLadderForCharacter(unassigned, catalogWithEraJobs);
  assert.equal(fallbackLadder.length, 5);
  assert.equal(fallbackLadder[0].job.faction, 'galactic_republic');
});

test('expanded engine.js Narrative Engine functions generate Star Wars saga prose for dispatches, Tier 16–20 promotions, and supremacy reigns', () => {
  // Epigraphs across factions and Force fallback
  const jediEpigraph = getFactionSagaEpigraph('jedi_order', 80);
  const sithEpigraph = getFactionSagaEpigraph('sith_empire', -80);
  const pykeEpigraph = getFactionSagaEpigraph('pyke_syndicate', 0);
  const fallbackDark = getFactionSagaEpigraph(null, -60);
  assert.ok(jediEpigraph.includes('Force'));
  assert.ok(sithEpigraph.includes('passion'));
  assert.ok(!/\byour\b|\byou\b/i.test(pykeEpigraph));
  assert.equal(fallbackDark, sithEpigraph);

  // Era / Faction dispatch narrative
  const dispatchProse = composeEraDispatchNarrative(
    {
      title: 'Kuat Orbital Mobilization',
      description: 'Dreadnought slips run three shifts to reinforce the Coreward front',
      factionMatched: true,
      creditsDelta: 15000,
      promotionFastTrack: true,
      riskLevelDelta: 2,
    },
    { name: 'Orson Kryze', factionId: 'galactic_empire', eraId: 'age_of_rebellion' },
    { factionName: 'Galactic Empire', eraName: 'Age of Rebellion' }
  );
  assert.ok(dispatchProse.includes('Kuat Orbital Mobilization'));
  assert.ok(dispatchProse.includes('15,000 credits'));
  assert.ok(dispatchProse.includes('fast-track'));
  assert.ok(dispatchProse.includes('elevated operational danger'));

  // Tier-scaled promotion prose (Tier 16, 18, 20)
  const promoState = { name: 'Orson Kryze', factionId: 'galactic_empire' };
  const t16Prose = composePromotionNarrative(
    { title: 'Grand Moff Supreme', rankTier: 15 },
    { title: 'Dreadnought Hegemon', rankTier: 16, salary: 420000, faction: 'galactic_empire' },
    promoState,
    { factionName: 'Galactic Empire' }
  );
  const t18Prose = composePromotionNarrative(
    { title: 'Sector Overlord', rankTier: 17 },
    { title: 'Imperial Regent-Dynast', rankTier: 18, salary: 850000, faction: 'galactic_empire' },
    promoState,
    { factionName: 'Galactic Empire' }
  );
  const t20Prose = composePromotionNarrative(
    { title: 'Galactic Autocrat', rankTier: 19 },
    { title: 'Eternal Sovereign of the Galaxy', rankTier: 20, salary: 2500000, faction: 'galactic_empire' },
    promoState,
    { factionName: 'Galactic Empire' }
  );
  assert.ok(t16Prose.includes('Echelon VI Supremacy') && t16Prose.includes('Tier XVI'));
  assert.ok(t18Prose.includes('Echelon VII Dynastic Regency') && t18Prose.includes('Tier XVIII'));
  assert.ok(t20Prose.includes('Tier XX') && t20Prose.includes('absolute zenith of galactic power'));

  // Apex Ascension Summary & Standalone Chronicle Synopsis
  const base = createCharacter(
    BASE_CATALOG,
    {
      name: 'Aurelia Sol',
      eraId: 'new_jedi_order',
      speciesId: 'human',
      gender: 'female',
      homeworld: 'Chandrila',
      factionId: 'new_republic',
      forceSensitive: true,
    },
    () => 0.35
  );

  const supremeState: CharacterState = {
    ...base,
    age: 58,
    currentYear: 30,
    highestRankTier: 20,
    dynasticSuccessionLaw: 'meritocratic_council',
    mythicActionsUsedThisYear: ['transcendent_eternal_pax'],
    activeTempEvent: {
      eventId: 'evt_vong_counter',
      title: 'Coruscant Reclamation Accord',
      description: 'Allied fleets coordinate a unified counter-offensive',
      eraId: 'new_jedi_order',
      factionId: 'new_republic',
      factionMatched: true,
      appliedYear: 30,
      yearsRemaining: 1,
      durationYears: 1,
      creditsDelta: 25000,
      promotionMeritDelta: 15,
      riskLevelDelta: 1,
      appliedStatDeltas: {},
      tempSalaryDeltaPct: 10,
    },
    commandState: {
      subordinates: [
        {
          id: 'sub_1',
          name: 'Admiral Traest Kre’fey',
          title: 'Fleet Deputy',
          species: 'Bothan',
          track: 'military',
          skill: 90,
          loyalty: 92,
          standingTask: 'duty_merit',
          recruitedYear: 26,
        },
      ],
      activePolicyIds: ['research_fleet_subsidy', 'free_trade_tariffs'],
      conflictsInstigated: 1,
      delegatedOpsCompleted: 6,
    },
    galacticState: {
      ...(base.galacticState!),
      activeGalacticDecrees: [
        {
          id: 'decree_concord',
          title: 'Concord of Free Systems',
          kind: 'doctrine',
          loreReference: 'New Republic Defense Charter',
          enactedYear: 28,
          enactedByTitle: 'Eternal Sovereign',
          factionId: 'new_republic',
          rankTier: 18,
          impactPct: 15,
          summary: 'United Rim and Core fleets under a shared defense treaty.',
          annualCreditModifier: 12000,
          statBonus: {},
        },
      ],
      planetControlOverrides: {
        coruscant: 'new_republic',
        mon_cala: 'new_republic',
      },
    },
    chronicle: [
      {
        id: 'c_f2',
        year: 29,
        age: 57,
        type: 'event',
        title: 'Faction Dispatch: Fleet Mobilization',
        body: 'Allied shipyards tripled cruiser output.',
      },
      {
        id: 'c_f1',
        year: 27,
        age: 55,
        type: 'event',
        title: 'Faction Dispatch: Fleet Mobilization',
        body: 'Allied shipyards tripled cruiser output.',
      },
      {
        id: 'c_war',
        year: 26,
        age: 54,
        type: 'faction',
        title: 'Defense of Mon Calamari',
        body: 'Repelled the Yuuzhan Vong spearhead above the orbital yards.',
      },
    ],
  };

  const apexSummary = composeApexAscensionSummary(supremeState, BASE_CATALOG);
  assert.ok(apexSummary.includes('Echelon VII Eternal Hegemony'));
  assert.ok(apexSummary.includes('Admiral Traest Kre’fey'));
  assert.ok(apexSummary.includes('Concord of Free Systems'));
  assert.ok(apexSummary.includes('meritocratic council'));
  assert.ok(apexSummary.includes('Mythic Sovereign Prerogative'));

  const synopsis = composeCharacterChronicleSynopsis(supremeState, BASE_CATALOG);
  assert.ok(synopsis.epigraph.length > 10);
  assert.ok(synopsis.headline.includes('Tier XX'));
  assert.ok(synopsis.body.includes('Coruscant Reclamation Accord'));
  assert.ok(synopsis.apexSummary.includes('Echelon VII Eternal Hegemony'));

  // Full narrativeEngine.ts composeLifeStory integration
  const story = composeLifeStory(supremeState, BASE_CATALOG);
  assert.ok(story.text.includes('To rebuild a shattered galaxy'));
  assert.ok(story.text.includes('Yuuzhan Vong'));
  assert.ok(story.text.includes('Echelon VII Eternal Hegemony'));
  assert.ok(story.text.includes('Tier XX Eternal Cosmic Sovereignty'));
  assert.ok(!story.text.includes('Faction Dispatch:'));
  const dupMatches = story.text.match(/Fleet Mobilization/g) ?? [];
  assert.equal(dupMatches.length, 1);
});
