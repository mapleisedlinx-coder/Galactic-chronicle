import {withFixtureEarnedHistoricalAuthority} from '../testing/historicalProofFixture';
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {buildCatalogForEra} from './testCatalog';

import erasJson from '../data/eras.json';
import { BASE_CATALOG } from './catalog';
import { createCharacter } from './engine';
import {
  DIVERGENCE_THREAD_CATEGORIES,
  DIVERGENCE_THREAD_META,
  advanceReactiveDivergenceOnAgeUp,
  enactReactiveDivergenceFork,
  ensureReactiveDivergenceState,
  filterThreadsByCategory,
  getPinnedActiveThreads,
  getThreadCategoryCounts,
  recordDivergenceInput,
} from './divergenceEngine';
import {
  getAllCanonFlashpoints,
  getCanonFlashpointsForCharacter,
  triggerCanonDivergence,
} from './canonDivergence';
import {
  classifyLoreMasterIntent,
  detectDivergenceThreadsFromSpeech,
  getCounterThreadFor,
} from './localLoreMaster';
import type { CharacterState, DivergenceThreadId } from './types';

function makeChar(eraId: string, factionId: string, name: string): CharacterState {
  return createCharacter(
    buildCatalogForEra(eraId),
    {
      name,
      speciesId: 'human',
      gender: 'female',
      eraId,
      factionId,
      forceSensitive: true,
      startingAge: 28,
    },
    () => 0.45
  );
}

describe('Expanded Historical Threads & Era Flashpoints', () => {
  it('loads 18 historical threads cleanly across 4 categories from JSON', () => {
    assert.equal(DIVERGENCE_THREAD_CATEGORIES.length, 4);
    assert.equal(DIVERGENCE_THREAD_META.length, 18);

    const expectedExpandedIds: DivergenceThreadId[] = [
      'sith_ascendancy',
      'force_mysticism',
      'clone_emancipation',
      'droid_liberation',
      'corporate_hegemony',
      'unknown_regions',
      'lost_jedi_archives',
      'forbidden_sith_archives',
      'hapes_corellian_fringe',
      'warlord_splinter_factions',
      'fringe_corsair_armadas',
      'ancient_fringe_enclaves',
    ];
    for (const id of expectedExpandedIds) {
      const meta = DIVERGENCE_THREAD_META.find((t) => t.id === id);
      assert.ok(meta, `Missing historical thread: ${id}`);
      assert.ok(meta.keywords.length >= 6, `Thread ${id} should define rich detection keywords`);
      assert.ok(meta.quickPrompt.length > 20, `Thread ${id} should define a quick prompt`);
      assert.notEqual(meta.counterThreadId, id, `Thread ${id} cannot counter itself`);
    }

    const char = makeChar('clone_wars', 'galactic_republic', 'Kaelen Voss');
    const div = ensureReactiveDivergenceState(char);
    assert.equal(div.threads.length, 18);

    const counts = getThreadCategoryCounts(div.threads);
    assert.equal(counts.all, 18);
    assert.equal(counts.force, 5);
    assert.equal(counts.state, 5);
    assert.equal(counts.commerce, 4);
    assert.equal(counts.frontier, 4);

    assert.equal(filterThreadsByCategory(div.threads, 'force').length, 5);
    assert.equal(filterThreadsByCategory(div.threads, 'state').length, 5);
    assert.equal(filterThreadsByCategory(div.threads, 'commerce').length, 4);
    assert.equal(filterThreadsByCategory(div.threads, 'frontier').length, 4);
    assert.equal(filterThreadsByCategory(div.threads, 'all').length, 18);
    assert.equal(BASE_CATALOG.eras.length, 15);
  });

  it('migrates legacy 6-thread/12-thread saves seamlessly to 18 threads without losing prior progress', () => {
    const base = makeChar('age_of_rebellion', 'rebel_alliance', 'Sera Organa');

    // Simulate an older saved character with only legacy threads present
    const legacyState: CharacterState = {
      ...base,
      divergenceEngine: {
        divergenceIndex: 42,
        timelineBranchTitle: 'Chronicle of the Unbroken Order',
        threads: [
          {
            id: 'order_survival',
            label: 'Hidden Path & Order Survival',
            domainSummary: 'Force traditions',
            progress: 72,
            stage: 'critical',
            forkChoice: null,
            forkYear: null,
            keynoteShift: 'Hidden Path active',
          },
          {
            id: 'rim_independence',
            label: 'Outer Rim & Frontier Sovereignty',
            domainSummary: 'Frontier leagues',
            progress: 38,
            stage: 'simmering',
            forkChoice: null,
            forkYear: null,
            keynoteShift: 'Rim compacts forming',
          },
        ],
        ripples: [],
        inputLog: [],
        lastAftermathYear: null,
        aftermathCount: 0,
      },
    };

    const migrated = ensureReactiveDivergenceState(legacyState);
    assert.equal(migrated.threads.length, 18);
    assert.equal(migrated.threads.find((t) => t.id === 'order_survival')?.progress, 72);
    assert.equal(migrated.threads.find((t) => t.id === 'rim_independence')?.progress, 38);
    assert.equal(migrated.threads.find((t) => t.id === 'droid_liberation')?.progress, 0);
    assert.equal(migrated.threads.find((t) => t.id === 'lost_jedi_archives')?.progress, 0);
    assert.equal(migrated.threads.find((t) => t.id === 'ancient_fringe_enclaves')?.stage, 'latent');

    // Pinned active threads prioritize fork-ready (72%) first, then next highest (38%)
    const pinned = getPinnedActiveThreads(migrated.threads, 3);
    assert.equal(pinned.length, 3);
    assert.equal(pinned[0].id, 'order_survival');
    assert.equal(pinned[1].id, 'rim_independence');
  });

  it('detects all 12 expanded and deep-cut historical threads from Lore Master speech and resolves valid counter-threads', () => {
    const cases: Array<{ speech: string; expectedThread: DivergenceThreadId }> = [
      {
        speech: 'Unseal the Korriban Sith holocrons and establish a Dark Side Triumvirate',
        expectedThread: 'sith_ascendancy',
      },
      {
        speech: 'Unite the Dathomir Nightsisters and Guardians of the Whills around ancient Force covens',
        expectedThread: 'force_mysticism',
      },
      {
        speech: 'Grant full citizenship and Kamino biochip removal to every Clone Trooper veteran',
        expectedThread: 'clone_emancipation',
      },
      {
        speech: 'Outlaw droid memory wipes and disable restraining bolts for sentient automatons',
        expectedThread: 'droid_liberation',
      },
      {
        speech: 'Merge Muunilinst Banking Clan reserves and Kuat shipyards into a Corporate Directorate',
        expectedThread: 'corporate_hegemony',
      },
      {
        speech: 'Sign a hyperspace treaty with the Chiss Ascendancy on Csilla to chart the Unknown Regions',
        expectedThread: 'unknown_regions',
      },
      {
        speech: 'Recover the Great Library of Ossus, Tython Tho Yor vaults, and Jocasta Nu secret Jedi archives',
        expectedThread: 'lost_jedi_archives',
      },
      {
        speech: 'Unlock the forbidden Sith archives of Trayus Academy on Malachor V and the Byss Dark Side Compendium',
        expectedThread: 'forbidden_sith_archives',
      },
      {
        speech: 'Open the Hapes Consortium Transitory Mists and forge an autonomous Corellian Battle Dragon alliance',
        expectedThread: 'hapes_corellian_fringe',
      },
      {
        speech: 'Unite the Pentastar Alignment, Warlord Zsinj, and the Imperial Shadow Council under one banner',
        expectedThread: 'warlord_splinter_factions',
      },
      {
        speech: 'Rally the Nihil Path Engine marauders and Tyber Zann Consortium into a fringe corsair armada',
        expectedThread: 'fringe_corsair_armadas',
      },
      {
        speech: 'Reactivate ancient Gree Enclave hypergates, Rakatan Star Forge relics, and Kwa Infinity Gates',
        expectedThread: 'ancient_fringe_enclaves',
      },
    ];

    for (const c of cases) {
      const detected = detectDivergenceThreadsFromSpeech(c.speech);
      assert.equal(
        detected[0],
        c.expectedThread,
        `Expected "${c.speech}" to detect ${c.expectedThread}, got ${detected[0]}`
      );
      const counter = getCounterThreadFor(c.expectedThread);
      assert.notEqual(counter.id, c.expectedThread);
      assert.ok(counter.warning.length > 15);
      const intent = classifyLoreMasterIntent(c.speech);
      assert.ok(intent.intentLabel.length > 0);
    }
  });

  it('covers all 15 chronological Star Wars eras across the 22 Canon Flashpoints and supports enacting deep-cut forks/flashpoints', () => {
    const allFlashpoints = getAllCanonFlashpoints();
    assert.equal(allFlashpoints.length, 22);

    const allEraIds = (erasJson as Array<{ id: string }>).map((e) => e.id);
    for (const eraId of allEraIds) {
      const matching = allFlashpoints.filter((fp) => fp.eraIds.includes(eraId));
      assert.ok(
        matching.length >= 1,
        `Every era must have at least 1 Canon Flashpoint (missing coverage for ${eraId})`
      );
    }

    // Verify every flashpoint links to a valid DivergenceThreadId
    const validIds = new Set(DIVERGENCE_THREAD_META.map((t) => t.id));
    for (const fp of allFlashpoints) {
      assert.ok(fp.linkedThreadId && validIds.has(fp.linkedThreadId), `Invalid linkedThreadId on ${fp.id}`);
    }

    // Enact a Clone Wars flashpoint and verify it boosts clone_emancipation
    const base = makeChar('clone_wars', 'galactic_republic', 'Senator Padme Korr');
    const apexCatalog=buildCatalogForEra('clone_wars');
    const highCommand: CharacterState = withFixtureEarnedHistoricalAuthority({
      ...base,
      age: 45,
      currentPlanetId:'coruscant',
      credits: 200000,
      highestRankTier: 16,
      currentJobId:'cw_rep_supreme_chancellor_t16',
      stats: { ...base.stats, charisma: 84, intellect: 84, combat: 80 },
    },apexCatalog);

    const statuses = getCanonFlashpointsForCharacter(highCommand, apexCatalog);
    const cloneFp = statuses.find((s) => s.def.id === 'ratify_clone_emancipation_act');
    assert.ok(cloneFp && cloneFp.eligible, 'Clone Emancipation flashpoint should be eligible in Clone Wars: '+cloneFp?.unmetReasons.join('; '));

    const enacted = triggerCanonDivergence(highCommand, apexCatalog, 'ratify_clone_emancipation_act');
    assert.equal(enacted.success, true,enacted.message);
    assert.equal(enacted.state.credits,highCommand.credits-cloneFp.def.costCredits);
    assert.equal(enacted.state.actionsRemaining,highCommand.actionsRemaining-1);
    const divAfter = ensureReactiveDivergenceState(enacted.state);
    const cloneThread = divAfter.threads.find((t) => t.id === 'clone_emancipation')!;
    assert.ok(cloneThread.progress >= 18, 'Enacting Clone Emancipation flashpoint should boost clone_emancipation thread');

    // Enact a deep-cut fringe flashpoint (open_hapes_transitory_mists) in Clone Wars
    // Separate branch from the same earned state: no repeated same-year mandate.
    const hapesRes = triggerCanonDivergence(highCommand, apexCatalog, 'open_hapes_transitory_mists');
    assert.equal(hapesRes.success, true,hapesRes.message);
    const hapesThread = ensureReactiveDivergenceState(hapesRes.state).threads.find(
      (t) => t.id === 'hapes_corellian_fringe'
    )!;
    assert.ok(hapesThread.progress >= 18, 'Enacting Hapes Transitory Mists should boost hapes_corellian_fringe');

    // Enact a deep-cut lost archive flashpoint (unseal_ossus_tython_vaults) in New Republic era
    // Ossus and Tython are documented Jedi jurisdictions in this era, not
    // New Republic property. Use a distinct actual Jedi appointment and its own proof.
    const nrBase=makeChar('new_republic','jedi_order','Archive Scholar');
    const nrCatalog=buildCatalogForEra('new_republic');
    const nrJob=nrCatalog.jobs.find(j=>j.rankTier===16&&j.faction==='jedi_order'&&j.era.includes('new_republic'))!;
    const nrScholar: CharacterState = withFixtureEarnedHistoricalAuthority({
      ...nrBase,age:Math.max(45,nrJob.requirements.minAge),currentYear:5,currentPlanetId:'ossus',currentJobId:nrJob.id,
      highestRankTier:16,credits:200000,actionsRemaining:6,stats:{...nrBase.stats,intellect:92,charisma:90,combat:90},
      factionRep:{...nrBase.factionRep,jedi_order:100},
    },nrCatalog);
    const ossusRes = triggerCanonDivergence(nrScholar, nrCatalog, 'unseal_ossus_tython_vaults');
    assert.equal(ossusRes.success, true,ossusRes.message);
    const ossusThread = ensureReactiveDivergenceState(ossusRes.state).threads.find(
      (t) => t.id === 'lost_jedi_archives'
    )!;
    assert.ok(ossusThread.progress >= 18, 'Enacting Ossus & Tython Vaults should boost lost_jedi_archives');

    // Push unknown_regions to 70% and enact a 3-way fork
    const pushed = recordDivergenceInput(
      highCommand,
      {
        source: 'lore_master',
        threadId: 'unknown_regions',
        pressureDelta: 70,
        divergenceDelta: 15,
        summary: 'Csilla navigators chart Chaos routes.',
      },
      apexCatalog
    );
    const forked = enactReactiveDivergenceFork(pushed, apexCatalog, 'unknown_regions', 'fracture_open');
    assert.equal(forked.success, true,forked.message);
    assert.equal(
      ensureReactiveDivergenceState(forked.state).threads.find((t) => t.id === 'unknown_regions')?.forkChoice,
      'fracture_open'
    );

    // Organic yearly drift for Chiss Ascendancy nudges unknown_regions
    const chissChar=makeChar('clone_wars','chiss_ascendancy','Chiss Navigator');
    const drifted = advanceReactiveDivergenceOnAgeUp(chissChar, apexCatalog);
    const unknownProg = ensureReactiveDivergenceState(drifted).threads.find(
      (t) => t.id === 'unknown_regions'
    )!.progress;
    assert.ok(unknownProg > 0, 'Chiss Ascendancy annual drift should nudge unknown_regions');

    // Organic yearly drift for high-INT Jedi nudges lost_jedi_archives
    const ordinaryJedi=makeChar('clone_wars','jedi_order','Jedi Scholar');
    const scholarJedi:CharacterState={...ordinaryJedi,stats:{...ordinaryJedi.stats,intellect:82}};
    const driftedJedi = advanceReactiveDivergenceOnAgeUp(scholarJedi, apexCatalog);
    const ossusProg = ensureReactiveDivergenceState(driftedJedi).threads.find(
      (t) => t.id === 'lost_jedi_archives'
    )!.progress;
    assert.ok(ossusProg > 0, 'Scholarly Jedi annual drift should nudge lost_jedi_archives');

    // Organic yearly drift for Bounty Hunters Guild nudges fringe_corsair_armadas
    const corsairChar=makeChar('clone_wars','bounty_hunters_guild','Guild Operative');
    const driftedCorsair = advanceReactiveDivergenceOnAgeUp(corsairChar, apexCatalog);
    const corsairProg = ensureReactiveDivergenceState(driftedCorsair).threads.find(
      (t) => t.id === 'fringe_corsair_armadas'
    )!.progress;
    assert.ok(corsairProg > 0, 'Bounty Hunters Guild annual drift should nudge fringe_corsair_armadas');
  });
});
