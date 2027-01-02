import {withFixtureCurrentAppointment} from '../testing/careerProofFixture';
import {getMeritSpecialty} from './simulation/jobMeritProfiles';
import {doCareerOperation,withFixtureTenure,withFixtureCareerProof,withPreviouslyHeldJob,acknowledgeCareerCeremony} from '../testing/careerProofFixture';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { createLocalFileFetcher } from '../testing/catalogFetcher';
import { BASE_CATALOG, ERA_JOB_COUNTS, TOTAL_PLAYABLE_JOBS } from './catalog';
import {
  generateRandomCharacterSetup,
  generateRandomCitizenName,
  type CharacterCreatorSetup,
} from './characterRandomizer';
import type { GameCatalog } from './types';
import { deriveCharacterVisual } from './characterVisual';
import { newJobContentAudit } from '../testing/jobContentAudit';
import {
  ADOPTION_COST,
  adoptFoundling,
  ageUpYear,
  applyForJob,
  applyMinigameOutcome,
  applyScaledStatMods,
  attemptPrisonEscape,
  bondWithRelationship,
  proposeWithVows,
  calculateChildInheritance,
  canDefectToFaction,
  checkActivityEligibility,
  checkAssetEligibility,
  checkEventChoiceAvailable,
  checkGalacticActivityEligibility,
  checkJobEligibility,
  checkPromotionEligibility,
  checkRetirementEligibility,
  clampStartYearForEra,
  clearEraDataCaches,
  commitCrimeSidegig,
  continueAsChild,
  courtCompanion,
  createCharacter,
  DEFAULT_DATA_BASE_PATH,
  defectToFaction,
  endRetirement,
  evaluateStatCheck,
  evaluateTransitionJobEligibility,
  formatGalacticYear,
  getActiveFactionsForEra,
  getActivitiesUrl,
  getAnnualPensionTotal,
  getCharacterCareerTier,
  getAvailableActivitiesForCharacter,
  getPlayableChildren,
  haveChildWithPartner,
  getAvailableStarshipsForEra,
  getBestHyperdriveShip,
  getCareerMilestonesUrl,
  getEraEventsUrl,
  getEraJobsUrl,
  getForcePowersUrl,
  getJobArchetype,
  isBusinessOwnerJob,
  getMilestoneAnnualStipendTotal,
  getMinigamesForJob,
  getPlanetsUrl,
  getPoliticalApexJob,
  getPoliticalMenuSummary,
  getPromotionOptions,
  getQuickTravelSummary,
  getStarshipsUrl,
  getTransitionById,
  getTransitionOutcomeForFaction,
  getTransitionsUrl,
  getTravelCost,
  getVisibleActivitiesForCharacter,
  hydrateCatalogForEra,
  incarcerateCharacter,
  isPoliticalJob,
  isSenatorTierOrHigher,
  loadActivities,
  loadJobsForEra,
  MIN_DEFECTION_AGE,
  MIN_MARRIAGE_AGE,
  performActivity,
  performLifeActivity,
  performPoliticalAction,
  promoteCharacter,
  purchaseAsset,
  purchaseStarship,
  resolveCareerMilestone,
  retireFromCareer,
  resolveEraTransition,
  resolveTransitionContinuationJob,
  classifyCareerAuthorityTrack,
  assignSubordinateTask,
  ensureCommandHierarchyState,
  instigateGalacticConflict,
  issueSubordinateOrder,
  recruitSubordinate,
  toggleCommandPolicy,
  resolveEventChoice,
  selectWeightedEvent,
  servePrisonLabor,
  trainForcePower,
  travelToPlanet,
  treatWoundsMedbay,
  getAnnualEconomyBreakdown,
  getOriginTraits,
  getTurnAdvisorHint,
  MEDBAY_PATCH_COST,
  validateCatalog,
  adoptPet,
  bribePrisonGuard,
  buyMarketAsset,
  donateGalacticCharity,
  enrollEducation,
  evaluateLifeRibbons,
  fundEndgameProject,
  getCrimeRankLabel,
  getEducationSalaryMultiplier,
  getLegacyScore,
  getMarketPrice,
  hirePrisonLawyer,
  interactWithPet,
  interactWithRelationship,
  joinPrisonGang,
  launderCredits,
  prisonYardWorkout,
  publishHoloMemoirs,
  sellAsset,
  sellMarketAsset,
  startPrisonRiot,
  filterLoreEntries,
  getAllLoreEntries,
  getLoreForChronicleEntry,
  getLoreForEra,
  getLoreForEvent,
  getLoreForFaction,
  getLoreForPlanet,
  getLoreForSpecies,
  getRelevantLoreEntries,
  isLoreRelevantToCharacter,
} from './engine';

const fixedRng = (value: number) => () => value;

const FORCE_GAMES = new Set(['lightsaber_duel', 'force_telekinesis', 'kyber_resonance', 'holocron_alchemy']);
const CRIME_FACTIONS = new Set([
  'hutt_cartel',
  'bounty_hunters_guild',
  'crimson_dawn',
  'pyke_syndicate',
  'black_sun',
  'zann_consortium',
  'exchange',
]);

const CURATED_ERAS = new Set([
  'dawn_of_jedi', 'great_hyperspace_war', 'mandalorian_wars', 'jedi_civil_war',
  'new_sith_wars', 'late_republic', 'new_jedi_order', 'legacy_era',
]);

function checkEraJobs(catalog: GameCatalog, era: string, seen: Set<string>, dutyAudit: ReturnType<typeof newJobContentAudit>) {
  const categories = new Map<string, number>();
  const factions = new Map<string, number>();
  const owner = catalog.jobs.find(job => job.id.endsWith('_civ_business_owner'));
  assert.ok(owner, `Missing Tier 1 Solo Founder Business job in era ${era}`);
  assert.equal(isBusinessOwnerJob(owner.id), true);
  assert.equal(owner.title, 'Solo Founder (One-Person Shop)');
  assert.equal(owner.faction, 'independent_civilian');
  assert.equal(owner.rankTier, 1);
  assert.equal(owner.promotionPath.nextJobId, `${owner.id}_t2`);
  assert.equal(getJobArchetype(owner), 'artisan_merchant');
  const apexBiz = catalog.jobs.find(job => job.id.endsWith('_civ_business_owner_t20'));
  assert.ok(apexBiz, `Missing Tier 20 Megacorporation job in era ${era}`);
  assert.equal(isBusinessOwnerJob(apexBiz.id), true);
  assert.equal(apexBiz.rankTier, 20);
  assert.equal(apexBiz.promotionPath.nextJobId, null);

  for (const job of catalog.jobs) {
    assert.ok(!seen.has(job.id), `Duplicate job ID "${job.id}" across era files`);
    seen.add(job.id);
    factions.set(job.faction, (factions.get(job.faction) ?? 0) + 1);
    const category = getJobArchetype(job);
    categories.set(category, (categories.get(category) ?? 0) + 1);
    const games = getMinigamesForJob(job, catalog);
    assert.equal(games.length, job.rankTier <= 2 ? 3 : job.rankTier <= 5 ? 4 : job.rankTier <= 9 ? 5 : job.rankTier <= 13 ? 6 : 7, `Job ${job.id} must expose tier-appropriate duty minigames`);
    dutyAudit.check(job, catalog, era, category, games);

    const criminal = CRIME_FACTIONS.has(job.faction) || category === 'underworld_bounty';
    if (criminal) assert.notEqual(category, 'force_order', `Crime job ${job.id} classified as force_order`);
    if (criminal || category === 'military_combat') {
      for (const game of games) {
        assert.ok(!FORCE_GAMES.has(game.type), `Job ${job.id} cannot use Force minigame ${game.type}`);
      }
    }
  }

  for (const faction of getActiveFactionsForEra(catalog, era)) {
    assert.ok((factions.get(faction.id) ?? 0) >= 2, `Era ${era} faction ${faction.id} needs at least 2 jobs`);
  }
  const independent = factions.get('independent_civilian') ?? 0;
  const minimum = CURATED_ERAS.has(era) ? 3 : 32;
  assert.ok(independent >= minimum, `Era ${era} needs ${minimum} independent jobs, got ${independent}`);

  for (const category of [
    'politics_intel', 'civilian_tech', 'medical_science', 'artisan_merchant',
    'military_combat', 'pilot_navy', 'force_order', 'underworld_bounty',
  ]) {
    const count = categories.get(category) ?? 0;
    const required = category === 'politics_intel' && !CURATED_ERAS.has(era) ? 18 : 4;
    assert.ok(count >= required, `Era ${era} needs ${required} ${category} careers, got ${count}`);
  }
}

test('each era has valid careers, minigames, events, milestone triggers and transition targets', async () => {
  clearEraDataCaches();
  const fetcher = createLocalFileFetcher();
  const globalJobIds = new Set<string>();
  const jobsByEra = new Map<string, Set<string>>();
  const dutyAudit = newJobContentAudit();
  let totalJobs = 0;

  assert.equal(BASE_CATALOG.eras.length, 15);
  assert.equal(BASE_CATALOG.factions.length, 19);
  assert.equal(BASE_CATALOG.jobs.length, 0, 'BASE_CATALOG must not bundle giant jobs.json');
  assert.equal(BASE_CATALOG.events.length, 0, 'BASE_CATALOG must not bundle giant events.json');

  for (const era of BASE_CATALOG.eras) {
    const hydrated = await hydrateCatalogForEra(BASE_CATALOG, era.id, { fetcher });
    const errors = validateCatalog(hydrated);
    assert.deepEqual(errors, [], `Validation errors in era ${era.id}: ${errors.join('; ')}`);

    assert.equal(hydrated.jobs.length, ERA_JOB_COUNTS[era.id], `Era ${era.id} job count mismatch`);
    assert.ok(hydrated.events.length >= 6, `Era ${era.id} should have rich era-specific events`);
    if (era.id === 'clone_wars') {
      assert.equal(hydrated.events.length, 52, 'Clone Wars must have 52 expanded branching events');
    }

    totalJobs += hydrated.jobs.length;
    jobsByEra.set(era.id, new Set(hydrated.jobs.map((j) => j.id)));

    checkEraJobs(hydrated, era.id, globalJobIds, dutyAudit);
  }

  assert.equal(totalJobs, TOTAL_PLAYABLE_JOBS);
  assert.equal(totalJobs, 12652);
  dutyAudit.finish();

  // Shared milestone and transition registries reference jobs in other eras.
  const cwHydrated = await hydrateCatalogForEra(BASE_CATALOG, 'clone_wars', { fetcher });

  for (const ms of cwHydrated.careerMilestones) {
    for (const jid of ms.trigger_job_ids) {
      assert.ok(
        globalJobIds.has(jid),
        `Career milestone "${ms.id}" references nonexistent job ID "${jid}"`
      );
    }
  }

  const years = cwHydrated.transitions.map((t) => t.trigger_year).sort((a, b) => a - b);
  assert.deepEqual(years, [-3959, -22, -19, 0, 4, 34, 36]);

  for (const tr of cwHydrated.transitions) {
    const targetJobs = jobsByEra.get(tr.to_era);
    assert.ok(targetJobs, `Missing jobs for transition target era ${tr.to_era}`);
    for (const [facKey, outcome] of Object.entries(tr.faction_outcomes)) {
      assert.ok(outcome.choices.length >= 2, `Transition ${tr.id}:${facKey} needs >= 2 choices`);
      for (const ch of outcome.choices) {
        if (ch.new_job_id !== null) {
          assert.ok(
            targetJobs!.has(ch.new_job_id),
            `Transition ${tr.id} choice ${ch.id} references missing target job ${ch.new_job_id} in ${tr.to_era}`
          );
        }
      }
    }
  }
});

test('hydrateCatalogForEra fetches ONLY the requested era jobs & events plus shared registries and caches reads', async () => {
  clearEraDataCaches();
  const calls: string[] = [];
  const fetcher = createLocalFileFetcher(calls);

  const cw = await hydrateCatalogForEra(BASE_CATALOG, 'clone_wars', { fetcher });
  assert.equal(cw.jobs.length, ERA_JOB_COUNTS.clone_wars);
  assert.equal(cw.events.length, 52);
  assert.equal(cw.transitions.length, 7);
  assert.equal(cw.planets.length, 178);
  assert.equal(cw.starships.length, 46);
  assert.equal(cw.forcePowers.length, 24);
  assert.equal(cw.careerMilestones.length, 33);
  assert.equal(cw.activities.length, 56);
  assert.deepEqual(calls.sort(), [
    './data/activities.json',
    './data/career_milestones.json',
    './data/events_clone_wars.json',
    './data/force_powers.json',
    './data/jobs_clone_wars.json',
    './data/planets.json',
    './data/starships.json',
    './data/transitions.json',
  ]);

  // Cached hit makes 0 additional fetches
  await hydrateCatalogForEra(BASE_CATALOG, 'clone_wars', { fetcher });
  assert.equal(calls.length, 8);

  // Switching to Reign of the Empire fetches ONLY empire jobs & empire events (shared registries stay cached)
  const emp = await hydrateCatalogForEra(BASE_CATALOG, 'reign_of_empire', { fetcher });
  assert.equal(emp.jobs.length, ERA_JOB_COUNTS.reign_of_empire);
  assert.equal(calls.length, 10);
  assert.ok(calls.includes('./data/jobs_reign_of_empire.json'));
  assert.ok(calls.includes('./data/events_reign_of_empire.json'));

  // Direct loadJobsForEra cache hit
  const rebJobs = await loadJobsForEra('age_of_rebellion', { fetcher });
  assert.equal(rebJobs.length, ERA_JOB_COUNTS.age_of_rebellion);
});

test('Step 4C Age-Up Order of Operations: transitions.json fires FIRST, pauses turn, and shifts eras cleanly', async () => {
  clearEraDataCaches();
  const fetcher = createLocalFileFetcher();
  let catalog = await hydrateCatalogForEra(BASE_CATALOG, 'clone_wars', { fetcher });

  let jedi = createCharacter(
    catalog,
    {
      name: 'Kaelen Vey',
      eraId: 'clone_wars',
      speciesId: 'human',
      factionId: 'jedi_order',
      forceSensitive: true,
      startingAge: 16,
    },
    fixedRng(0.5)
  );
  // 22 BBY -> 21 BBY -> 20 BBY -> 19 BBY (Order 66!)
  jedi = ageUpYear(jedi, catalog, fixedRng(0.95));
  jedi = ageUpYear(jedi, catalog, fixedRng(0.95));
  jedi = ageUpYear(jedi, catalog, fixedRng(0.95));

  assert.equal(jedi.currentYear, -19);
  assert.equal(jedi.pendingTransitionId, 'trans_19_bby_order_66');
  assert.equal(jedi.pendingEventId, null, 'Random event must NOT fire on a transition turn');

  // Verify Order 66 offers Jedi-specific Inquisitor surrender choice
  const order66 = getTransitionById(catalog, jedi.pendingTransitionId)!;
  const jediOutcome = getTransitionOutcomeForFaction(order66, 'jedi_order');
  assert.equal(jediOutcome.choices.length, 3);

  // Hydrate target era (Reign of Empire) and resolve Order 66 -> Surrender to Inquisitorius
  catalog = await hydrateCatalogForEra(BASE_CATALOG, order66.to_era, { fetcher });
  const initialAlign = jedi.forceAlignment;
  const resolved = resolveEraTransition(jedi, 'o66_jedi_inquisitor', catalog, fixedRng(0.95));
  assert.equal(resolved.success, true);
  assert.equal(resolved.state.eraId, 'reign_of_empire');
  assert.equal(resolved.state.factionId, 'galactic_empire');
  assert.ok(resolved.state.currentJobId===null||((catalog.jobs.find(j=>j.id===resolved.state.currentJobId)?.rankTier??99)<=1),'An unassigned defector must not receive an unearned rank');
  assert.ok(resolved.state.forceAlignment < initialAlign, 'Surrendering to Vader must shift alignment Dark');
  assert.equal(resolved.state.pendingTransitionId, null);

  // Continue aging to 0 BBY (Yavin), 4 ABY (Endor), and 34 ABY (Hosnian)
  let state = resolved.state;
  while (state.currentYear < 0) {
    if (state.pendingCareerMilestoneId) state = { ...state, pendingCareerMilestoneId: null };
    state = ageUpYear(state, catalog, fixedRng(0.95));
  }
  assert.equal(state.pendingTransitionId, 'trans_0_bby_yavin');
  catalog = await hydrateCatalogForEra(BASE_CATALOG, 'age_of_rebellion', { fetcher });
  state = resolveEraTransition(state, 'yav_imp_defect', catalog, fixedRng(0.95)).state;
  assert.equal(state.eraId, 'age_of_rebellion');
  assert.equal(state.factionId, 'rebel_alliance');

  while (state.currentYear < 4) {
    if (state.pendingCareerMilestoneId) state = { ...state, pendingCareerMilestoneId: null };
    state = ageUpYear(state, catalog, fixedRng(0.95));
  }
  assert.equal(state.pendingTransitionId, 'trans_4_aby_endor');
  catalog = await hydrateCatalogForEra(BASE_CATALOG, 'new_republic', { fetcher });
  state = resolveEraTransition(state, 'end_reb_nr', catalog, fixedRng(0.95)).state;
  assert.equal(state.eraId, 'new_republic');
  assert.equal(state.factionId, 'new_republic');

  // Keep health topped up across 30 years so character reaches 34 ABY Hosnian Cataclysm
  while (state.currentYear < 34) {
    state.stats.health = 90;
    if (state.pendingCareerMilestoneId) state = { ...state, pendingCareerMilestoneId: null };
    state = ageUpYear(state, catalog, fixedRng(0.95));
  }
  assert.equal(state.pendingTransitionId, 'trans_34_aby_hosnian');
});

test('Step 4B branching event stat_check resolves success vs fail outcomes, death_chance, and jail_years', async () => {
  const fetcher = createLocalFileFetcher();
  const cwCatalog = await hydrateCatalogForEra(BASE_CATALOG, 'clone_wars', { fetcher });

  const fighter = createCharacter(
    cwCatalog,
    { name: 'Ordo', eraId: 'clone_wars', factionId: 'independent_civilian', startingAge: 20 },
    fixedRng(0.5)
  );
  fighter.pendingEventId = 'cw_ev_01_cantina_brawl';
  fighter.stats.combat = 65; // Passes Combat 42+ check

  const passRes = resolveEventChoice(fighter, 'brawl_fight', cwCatalog, fixedRng(0.95));
  assert.equal(passRes.success, true);
  assert.equal(passRes.checkPassed, true);
  assert.equal(passRes.state.credits, fighter.credits + 450);
  assert.equal(passRes.state.prison, null);

  // Now fail the same check -> triggers 1-year arrest in Republic Judiciary Central Detention Center!
  const weakling = { ...fighter, stats: { ...fighter.stats, combat: 15 }, pendingEventId: 'cw_ev_01_cantina_brawl' };
  const failRes = resolveEventChoice(weakling, 'brawl_fight', cwCatalog, fixedRng(0.95));
  assert.equal(failRes.success, true);
  assert.equal(failRes.checkPassed, false);
  assert.ok(failRes.state.prison !== null);
  assert.equal(failRes.state.prison?.facilityName, 'Republic Judiciary Central Detention Center');
});

test('crime sidegigs, era-accurate incarceration (Narkina 5), prison labor, and jailbreak escape work cleanly', async () => {
  const fetcher = createLocalFileFetcher();
  const empCatalog = await hydrateCatalogForEra(BASE_CATALOG, 'reign_of_empire', { fetcher });

  let rogue = createCharacter(
    empCatalog,
    { name: 'Cassian', eraId: 'reign_of_empire', factionId: 'independent_civilian', startingAge: 22 },
    fixedRng(0.5)
  );
  rogue.stats.intellect = 70;
  rogue.credits = 2000;

  // Successful crime sidegig pays credits and increments criminal record
  const winCrime = commitCrimeSidegig(rogue, 'crime_droid_fencing', empCatalog, 20, fixedRng(0.1));
  assert.equal(winCrime.success, true);
  assert.ok(winCrime.state.credits > rogue.credits);
  assert.equal(winCrime.state.criminalRecord, 1);

  // Incarceration in Reign of the Empire puts character in Narkina 5 Imperial Factory Prison
  let prisoner = incarcerateCharacter(winCrime.state, 3, 'Unlicensed Kessel Spice Run', empCatalog);
  assert.equal(prisoner.prison?.facilityName, 'Narkina 5 Imperial Factory Prison');
  assert.equal(prisoner.prison?.yearsRemaining, 3);

  // Working prison shift trims 1 year
  const laborRes = servePrisonLabor(prisoner, empCatalog);
  assert.equal(laborRes.success, true);
  assert.equal(laborRes.state.prison?.yearsRemaining, 2);

  // Winning Slicer escape minigame breaks out of Narkina 5 cleanly
  const escapeRes = applyMinigameOutcome(
    laborRes.state,
    { mode: 'escape', id: 'escape_slice', title: 'Breakout', won: true, score: 95 },
    empCatalog,
    fixedRng(0.2)
  );
  assert.equal(escapeRes.success, true);
  assert.equal(escapeRes.state.prison, null);

  // Failed riot escape with lethal RNG causes premature death
  const inmate2 = incarcerateCharacter(rogue, 2, 'Coaxium Heist', empCatalog);
  const fatalRiot = attemptPrisonEscape(inmate2, 'riot', empCatalog, false, fixedRng(0.99));
  assert.equal(fatalRiot.success, false);
  // With rng 0.99 riot misses escape (> chance) and misses fatal (0.99 > 0.22), extending sentence +1 yr
  assert.equal(fatalRiot.state.prison?.yearsRemaining, 3);
});

test('fun minigames and job duty minigames award rewards cleanly', async () => {
  const fetcher = createLocalFileFetcher();
  const cwCatalog = await hydrateCatalogForEra(BASE_CATALOG, 'clone_wars', { fetcher });

  let pilot = createCharacter(
    cwCatalog,
    { name: 'Vex', eraId: 'clone_wars', factionId: 'galactic_republic', startingAge: 18 },
    fixedRng(0.5)
  );
  pilot.stats.combat = 60;
  pilot.stats.intellect = 60;
  pilot.stats.charisma = 60;
  pilot.factionRep.galactic_republic = 40;

  const hire = applyForJob(pilot, 'cw_rep_senate_aide', cwCatalog);
  assert.equal(hire.success, true);
  pilot = hire.state;

  const jobMgs = getMinigamesForJob(cwCatalog.jobs.find((j) => j.id === 'cw_rep_senate_aide')!, cwCatalog);
  assert.equal(jobMgs.length, 3);

  const jobMgRes = applyMinigameOutcome(
    pilot,
    { mode: 'job', id: jobMgs[0].id, title: jobMgs[0].title, won: true, score: 90 },
    cwCatalog
  );
  assert.equal(jobMgRes.success, true);
  assert.ok(jobMgRes.state.credits > pilot.credits);
  assert.equal(pilot.actionsRemaining, 4);
  assert.equal(jobMgRes.state.actionsRemaining, pilot.actionsRemaining - 1);

  const funMgRes = applyMinigameOutcome(
    jobMgRes.state,
    { mode: 'fun', id: 'fun_dejarik', title: 'Dejarik Holo-Chess Match', won: true, score: 99 },
    cwCatalog
  );
  assert.equal(funMgRes.success, true);
  assert.equal(funMgRes.state.credits, jobMgRes.state.credits + 200);
});

test('premature death can trigger during hazardous wartime age-up when fatal RNG hits', async () => {
  const fetcher = createLocalFileFetcher();
  const cwCatalog = await hydrateCatalogForEra(BASE_CATALOG, 'clone_wars', { fetcher });

  const citizen = createCharacter(
    cwCatalog,
    { name: 'Daro', eraId: 'clone_wars', factionId: 'independent_civilian', startingAge: 18 },
    fixedRng(0.5)
  );
  citizen.stats.health = 20; // Critical health elevates premature death risk
  const fatalYear = ageUpYear(citizen, cwCatalog, fixedRng(0.001));
  assert.equal(fatalYear.alive, false);
  assert.ok(fatalYear.causeOfDeath && fatalYear.causeOfDeath.length > 10);
  // The identical fatal roll in childhood now requires an actual emergency care decision.
  const ward=createCharacter(cwCatalog,{name:'Daro ward',eraId:'clone_wars',factionId:'independent_civilian',startingAge:10},fixedRng(0.5));
  ward.stats.health=20;
  const emergency=ageUpYear(ward,cwCatalog,fixedRng(0.001));
  assert.equal(emergency.alive,true);
  assert.equal(emergency.age,ward.age+1);
  assert.equal(emergency.guardianRescue?.kind,'annual-accident');
  assert.equal(emergency.pendingTurningPoint?.kind,'guardian_rescue');
  assert.equal(emergency.causeOfDeath,null);
});

test('strict age barriers, promotion ladder, species gating, and formatGalacticYear remain intact', async () => {
  assert.equal(formatGalacticYear(-3681), '3681 BBY');
  assert.equal(formatGalacticYear(0), '0 BBY');
  assert.equal(formatGalacticYear(34), '34 ABY');

  const fetcher = createLocalFileFetcher();
  const cwCatalog = await hydrateCatalogForEra(BASE_CATALOG, 'clone_wars', { fetcher });
  const infant = createCharacter(
    cwCatalog,
    { name: 'Jaro', eraId: 'clone_wars', speciesId: 'togruta', factionId: 'galactic_republic', startingAge: 0 },
    fixedRng(0.5)
  );
  infant.credits = 50000;

  assert.ok(getAvailableActivitiesForCharacter(infant, cwCatalog).some((a) => a.id === 'child_play_homestead'));
  assert.ok(getVisibleActivitiesForCharacter(infant, cwCatalog).some((a) => a.id === 'cantina_social'));
  assert.equal(
    checkActivityEligibility(infant, cwCatalog.life.activities.find((a) => a.id === 'cantina_social')!).eligible,
    false
  );
  assert.equal(
    checkAssetEligibility(infant, cwCatalog.life.assets.find((a) => a.id === 'yt_light_freighter')!).eligible,
    false
  );
  assert.equal(canDefectToFaction(infant, 'independent_civilian', cwCatalog).eligible, false);
  assert.equal(performLifeActivity(infant, 'cantina_social', cwCatalog, fixedRng(0.5)).success, false);
  assert.equal(purchaseAsset(infant, 'yt_light_freighter', cwCatalog).success, false);

  // Species check on Clone Trooper
  const cloneJob = cwCatalog.jobs.find((j) => j.id === 'cw_rep_clone_trooper')!;
  assert.equal(checkJobEligibility(infant, cloneJob, cwCatalog).eligible, false);

  // Marriage at 18+, promotion & defection
  const rebCatalog = await hydrateCatalogForEra(BASE_CATALOG, 'age_of_rebellion', { fetcher });
  let officer = createCharacter(
    rebCatalog,
    { name: 'Renn', eraId: 'age_of_rebellion', factionId: 'rebel_alliance', startingAge: MIN_MARRIAGE_AGE },
    fixedRng(0.5)
  );
  officer.stats.charisma = 55;
  officer.stats.intellect = 55;
  officer.stats.combat = 55;
  officer.factionRep.rebel_alliance = 40;
  officer.relationships.push({ id: 'p1', name: 'Maren', role: 'Partner', species: 'Human', affinity: 90 });
  const together=bondWithRelationship(officer,'p1');
  assert.ok(together.success);
  assert.equal(Boolean(together.state.relationships.find(r=>r.id==='p1')?.married),false,'Spending time never silently signs a marriage contract');
  const vows=proposeWithVows({...together.state, credits:10000},'p1',false);
  assert.ok(vows.ok,vows.message);
  assert.equal(vows.state.relationships.find(r=>r.id==='p1')?.married,true);

  officer = applyForJob(officer, 'gcw_reb_cell_courier', rebCatalog).state;
  officer=doCareerOperation(officer,rebCatalog);
  officer = ageUpYear(officer, rebCatalog, fixedRng(0.95));
  officer = ageUpYear(officer, rebCatalog, fixedRng(0.95));
  assert.equal(checkPromotionEligibility(officer, rebCatalog).eligible, false, '2 years should not suffice for Tier 2 promotion');
  officer = ageUpYear(officer, rebCatalog, fixedRng(0.95));
  assert.equal(checkPromotionEligibility(officer, rebCatalog).eligible, true);
  officer = promoteCharacter(officer, rebCatalog).state;
  assert.equal(officer.currentJobId, 'gcw_reb_xwing_pilot');
  assert.ok(MIN_DEFECTION_AGE === 14);
  const def = defectToFaction(officer, 'mandalorians', rebCatalog, fixedRng(0.95));
  assert.equal(def.success, true);
  assert.equal(def.state.factionId, 'mandalorians');
});

test('full canonical Star Wars military rank ladders: 14-tier Imperial Army & Navy + 12-tier GAR Clone Army', async () => {
  clearEraDataCaches();
  const fetcher = createLocalFileFetcher();
  const empCatalog = await hydrateCatalogForEra(BASE_CATALOG, 'reign_of_empire', { fetcher });

  // 1) Imperial Army 14-tier canonical progression + Spec-Ops branch
  let trooper = createCharacter(
    empCatalog,
    {
      name: 'TK-421',
      eraId: 'reign_of_empire',
      speciesId: 'human',
      factionId: 'galactic_empire',
      startingAge: 36,
    },
    fixedRng(0.5)
  );
  trooper.age = 38;
  trooper.stats.combat = 90;
  trooper.stats.intellect = 90;
  trooper.stats.charisma = 90;
  trooper.factionRep.galactic_empire = 95;

  const trooperHire = applyForJob(trooper, 'imp_stormtrooper', empCatalog);
  assert.equal(trooperHire.success, true, trooperHire.message);
  trooper = trooperHire.state;
  trooper.yearsInCurrentJob = 3;
  trooper.promotionMerit = 95;

  // Verify Spec-Ops branching right from Private -> Corporal OR Death Trooper
  const branches = getPromotionOptions(trooper, empCatalog);
  assert.equal(branches.length, 2, 'Stormtrooper Private must offer Corporal OR Death Trooper branch');
  assert.deepEqual(
    branches.map((b) => b.targetJob.id).sort(),
    ['imp_stormtrooper_br2_b2', 'imp_stormtrooper_cpl']
  );

  // Branch B works: Private (T1) -> Spec-Ops Candidate (T2) -> Death Trooper (T3)
  const asSpecOpsStep = promoteCharacter(withFixtureCareerProof(trooper,2,empCatalog), empCatalog, 'imp_stormtrooper_br2_b2');
  assert.equal(asSpecOpsStep.success, true);
  assert.equal(asSpecOpsStep.state.currentJobId, 'imp_stormtrooper_br2_b2');
  const asSpecOps = promoteCharacter(
    withFixtureCareerProof({ ...asSpecOpsStep.state, yearsInCurrentJob: 6, promotionMerit: 95 },3,empCatalog),
    empCatalog,
    'imp_death_trooper_specops'
  );
  assert.equal(asSpecOps.success, true);
  assert.equal(asSpecOps.state.currentJobId, 'imp_death_trooper_specops');

  // Branch A: Climb all 14 canonical Imperial Army ranks from Private to Grand General
  const imperialArmyLadder = [
    'imp_stormtrooper_cpl',
    'imp_stormtrooper_sgt',
    'imp_army_sgt_major',
    'imp_army_2nd_lt',
    'imp_army_1st_lt',
    'imp_army_captain',
    'imp_army_major',
    'imp_army_lt_col',
    'imp_army_colonel',
    'imp_army_brigadier',
    'imp_army_major_general',
    'imp_army_general',
    'imp_grand_general',
  ];
  let armyChar = trooper;
  for (const nextId of imperialArmyLadder) {
    armyChar=acknowledgeCareerCeremony(armyChar,empCatalog);
    armyChar.yearsInCurrentJob = 12;
    armyChar.promotionMerit = 95;
    const res = promoteCharacter(withFixtureCareerProof(armyChar,empCatalog.jobs.find(j=>j.id===nextId)!.rankTier,empCatalog), empCatalog, nextId);
    assert.equal(res.success, true, `Failed promoting to ${nextId}: ${res.message}`);
    assert.equal(res.state.currentJobId, nextId);
    armyChar = res.state;
  }
  assert.equal(empCatalog.jobs.find((j) => j.id === armyChar.currentJobId)?.rankTier, 14);

  // 2) Imperial Navy 14-tier canonical progression from Naval Cadet -> Grand Admiral
  let naval = createCharacter(
    empCatalog,
    {
      name: 'Eli Vanto',
      eraId: 'reign_of_empire',
      speciesId: 'human',
      factionId: 'galactic_empire',
      startingAge: 36,
    },
    fixedRng(0.5)
  );
  naval.age = 38;
  naval.stats.intellect = 92;
  naval.stats.charisma = 90;
  naval.stats.combat = 80;
  naval.factionRep.galactic_empire = 95;

  naval = applyForJob(naval, 'imp_navy_cadet', empCatalog).state;
  const imperialNavyLadder = [
    'imp_navy_midshipman',
    'imp_navy_ensign',
    'imp_navy_sub_lt',
    'imp_navy_lieutenant',
    'imp_navy_lt_cmdr',
    'imp_navy_commander',
    'imp_star_destroyer_cpt',
    'imp_navy_commodore',
    'imp_navy_rear_admiral',
    'imp_navy_vice_admiral',
    'imp_navy_admiral',
    'imp_navy_fleet_admiral',
    'imp_fleet_admiral',
  ];
  for (const nextId of imperialNavyLadder) {
    naval=acknowledgeCareerCeremony(naval,empCatalog);
    naval.yearsInCurrentJob = 12;
    naval.promotionMerit = 95;
    const res = promoteCharacter(withFixtureCareerProof(naval,empCatalog.jobs.find(j=>j.id===nextId)!.rankTier,empCatalog), empCatalog, nextId);
    assert.equal(res.success, true, `Failed naval promotion to ${nextId}: ${res.message}`);
    assert.equal(res.state.currentJobId, nextId);
    naval = res.state;
  }
  assert.equal(empCatalog.jobs.find((j) => j.id === naval.currentJobId)?.rankTier, 14);

  // 3) Clone Wars GAR 12-tier Clone Army chain: Private -> Marshal Commander
  const cwCatalog = await hydrateCatalogForEra(BASE_CATALOG, 'clone_wars', { fetcher });
  let clone = createCharacter(
    cwCatalog,
    {
      name: 'CC-2224 Cody',
      eraId: 'clone_wars',
      speciesId: 'clone',
      factionId: 'galactic_republic',
      startingAge: 12,
    },
    fixedRng(0.5)
  );
  clone.stats.combat = 90;
  clone.stats.intellect = 88;
  clone.stats.charisma = 85;
  clone.factionRep.galactic_republic = 95;
  assert.equal(clone.currentJobId,'cw_rep_clone_trooper');

  const garLadder = [
    'cw_rep_clone_corporal',
    'cw_rep_clone_sergeant',
    'cw_rep_clone_sgt_major',
    'cw_rep_clone_2nd_lt',
    'cw_rep_clone_lt',
    'cw_rep_clone_captain',
    'cw_rep_clone_major',
    'cw_rep_clone_bn_cmdr',
    'cw_rep_clone_reg_cmdr',
    'cw_rep_clone_sr_cmdr',
    'cw_rep_clone_commander',
  ];
  for (const nextId of garLadder) {
    clone=acknowledgeCareerCeremony(clone,cwCatalog);
    clone.yearsInCurrentJob = 12;
    clone.promotionMerit = 95;
    const res = promoteCharacter(withFixtureCareerProof(clone,cwCatalog.jobs.find(j=>j.id===nextId)!.rankTier,cwCatalog), cwCatalog, nextId);
    assert.equal(res.success, true, `Failed GAR promotion to ${nextId}: ${res.message}`);
    assert.equal(res.state.currentJobId, nextId);
    clone = res.state;
  }
  assert.equal(cwCatalog.jobs.find((j) => j.id === clone.currentJobId)?.rankTier, 12);
});

test('Expansion Part A: planets travel, starship hangar & hyperdrive discount, and Force powers passive bonuses work end-to-end', async () => {
  clearEraDataCaches();
  const fetcher = createLocalFileFetcher();
  const gcwCatalog = await hydrateCatalogForEra(BASE_CATALOG, 'age_of_rebellion', { fetcher });

  assert.equal(gcwCatalog.planets.length, 178);
  assert.equal(gcwCatalog.starships.length, 46);
  assert.equal(gcwCatalog.forcePowers.length, 24);
  assert.equal(gcwCatalog.forcePowers.filter((p) => p.alignment === 'light').length, 8);
  assert.equal(gcwCatalog.forcePowers.filter((p) => p.alignment === 'dark').length, 9);
  assert.equal(gcwCatalog.forcePowers.filter((p) => p.alignment === 'neutral').length, 7);

  let hero = createCharacter(
    gcwCatalog,
    {
      name: 'Corran',
      eraId: 'age_of_rebellion',
      factionId: 'rebel_alliance',
      forceSensitive: true,
      startingAge: 20,
    },
    fixedRng(0.5)
  );
  hero.credits = 60000;
  hero.forceLevel = 45;
  hero.stats.charisma = 40;
  hero.currentPlanetId = 'tatooine';

  // Commercial passage without hyperdrive uses Age of Rebellion era climate fare + hostile Imperial regime friction
  const commercialFare = getTravelCost(hero, 'coruscant', gcwCatalog);
  assert.ok(commercialFare >= 897, `Expected era+regime commercial fare >= 897, got ${commercialFare}`);
  const travelRes = travelToPlanet(hero, 'coruscant', gcwCatalog, fixedRng(0.99));
  assert.equal(travelRes.success, true);
  assert.equal(travelRes.state.currentPlanetId, 'coruscant');
  hero = travelRes.state;

  // Era starships enforce faction restriction (Rebel cannot buy TIE Interceptor, CAN buy T-65B X-Wing)
  const eraShips = getAvailableStarshipsForEra(gcwCatalog, 'age_of_rebellion');
  assert.ok(eraShips.some((s) => s.id === 'ship_t65b_xwing'));
  const tieFail = purchaseStarship(hero, 'ship_tie_interceptor', gcwCatalog);
  assert.equal(tieFail.success, false);
  const xwingBuy = purchaseStarship(hero, 'ship_t65b_xwing', gcwCatalog);
  assert.equal(xwingBuy.success, true);
  hero = xwingBuy.state;

  // Owning a hyperdrive starship cuts travel fare dramatically compared to commercial passage
  const shipFare = getTravelCost(hero, 'naboo', gcwCatalog);
  assert.ok(shipFare < Math.round(commercialFare * 0.4), `Expected hyperdrive fare (${shipFare}) << commercial (${commercialFare})`);

  // Train Jedi Mind Trick (+8 Charisma passive check bonus, +6 Light shift)
  const beforeAlign = hero.forceAlignment;
  const trainRes = trainForcePower(hero, 'fp_mind_trick', gcwCatalog, fixedRng(0.95));
  assert.equal(trainRes.success, true);
  hero = trainRes.state;
  assert.ok(hero.learnedForcePowerIds.includes('fp_mind_trick'));
  assert.ok(hero.forceAlignment > beforeAlign);

  // Verify passive Force power bonus lifts a Charisma 45+ check from failing (40) to passing (48)!
  const checkWithoutCatalog = evaluateStatCheck(hero, { stat: 'charisma', threshold: 45 });
  assert.equal(checkWithoutCatalog.passed, false);
  const checkWithPowers = evaluateStatCheck(hero, { stat: 'charisma', threshold: 45 }, gcwCatalog);
  assert.equal(checkWithPowers.passed, true);
  assert.equal(checkWithPowers.bonus, 8);
});

test('Career milestones unlock command ships, unique gear, and passive bonuses across all 4 paths', async () => {
  clearEraDataCaches();
  const fetcher = createLocalFileFetcher();

  const empCatalog = await hydrateCatalogForEra(BASE_CATALOG, 'reign_of_empire', { fetcher });
  assert.equal(empCatalog.careerMilestones.length, 33);
  assert.equal(empCatalog.careerMilestones.filter((m) => m.path === 'military').length, 9);
  assert.equal(empCatalog.careerMilestones.filter((m) => m.path === 'civilian').length, 9);
  assert.equal(empCatalog.careerMilestones.filter((m) => m.path === 'political').length, 7);
  assert.equal(empCatalog.careerMilestones.filter((m) => m.path === 'force').length, 8);

  // 1) Military Path: Promote Imperial Commander -> Star Destroyer Captain triggers flagship milestone
  let admiral = createCharacter(
    empCatalog,
    {
      name: 'Mitthrawnuruodo',
      eraId: 'reign_of_empire',
      speciesId: 'human',
      factionId: 'galactic_empire',
      startingAge: 26,
    },
    fixedRng(0.5)
  );
  admiral.stats.intellect = 82;
  admiral.stats.charisma = 75;
  admiral.stats.combat = 65;
  admiral.factionRep.galactic_empire = 85;
  admiral.highestRankTier = 7;
  admiral = applyForJob(withPreviouslyHeldJob(admiral,empCatalog.jobs.find(j=>j.id==='imp_navy_commander')!), 'imp_navy_commander', empCatalog).state;
  admiral.yearsInCurrentJob = 7;
  admiral.promotionMerit = 60;

  const promo = promoteCharacter(withFixtureCareerProof(admiral,8,empCatalog), empCatalog, 'imp_star_destroyer_cpt');
  assert.equal(promo.success, true, promo.message);
  assert.equal(promo.state.pendingCareerMilestoneId, 'ms_mil_imperial_star_destroyer');

  // Resolve ceremony -> unlocks personal Star Destroyer flagship + 14,000 cr + 4,200 cr/yr stipend + +10 combat check passive
  const creditsBefore = promo.state.credits;
  const claimed = resolveCareerMilestone(promo.state, 'isd_accept_full_honors', empCatalog);
  assert.equal(claimed.success, true);
  assert.equal(claimed.state.pendingCareerMilestoneId, null);
  assert.ok(claimed.state.unlockedMilestoneIds.includes('ms_mil_imperial_star_destroyer'));
  assert.equal(claimed.state.ownedUniqueGear.length, 1);
  assert.equal(claimed.state.credits, creditsBefore + 14000);
  assert.equal(getMilestoneAnnualStipendTotal(claimed.state,empCatalog), 4200);

  // Passive bonus (+10 Combat) applies to evaluateStatCheck
  const combatCheck = evaluateStatCheck(claimed.state, { stat: 'combat', threshold: 50 }, empCatalog);
  assert.equal(combatCheck.bonus, 10);
  assert.equal(combatCheck.passed, true);

  // 2) Political Path: Clone Wars Senator triggers Diplomatic Yacht milestone & auto-grants Nubian Royal Yacht
  const cwCatalog = await hydrateCatalogForEra(BASE_CATALOG, 'clone_wars', { fetcher });
  let senator = createCharacter(
    cwCatalog,
    {
      name: 'Bail Organa',
      eraId: 'clone_wars',
      speciesId: 'human',
      factionId: 'galactic_republic',
      startingAge: 28,
    },
    fixedRng(0.5)
  );
  senator.stats.charisma = 85;
  senator.stats.intellect = 80;
  senator.factionRep.galactic_republic = 85;
  senator.highestRankTier = 3;
  const senHire = applyForJob(withPreviouslyHeldJob(senator,cwCatalog.jobs.find(j=>j.id==='cw_rep_galactic_senator')!), 'cw_rep_galactic_senator', cwCatalog);
  assert.equal(senHire.success, true, senHire.message);
  assert.equal(senHire.state.pendingCareerMilestoneId, 'ms_pol_galactic_senate_yacht');
  const senClaim = resolveCareerMilestone(senHire.state, 'pol_senate_coalition', cwCatalog);
  assert.equal(senClaim.success, true);
  assert.ok(senClaim.state.ownedStarshipIds.includes('ship_naboo_jtype_yacht'));

  // 3) Civilian Path: Master Bounty Guild Contractor unlocks Firespray-31 automatically
  let hunter = createCharacter(
    cwCatalog,
    {
      name: 'Embo',
      eraId: 'clone_wars',
      factionId: 'bounty_hunters_guild',
      startingAge: 25,
    },
    fixedRng(0.5)
  );
  hunter.stats.combat = 85;
  hunter.stats.intellect = 65;
  hunter.stats.charisma = 55;
  hunter.factionRep.bounty_hunters_guild = 85;
  hunter.highestRankTier = 10;
  const bhHire = applyForJob(withPreviouslyHeldJob(hunter,cwCatalog.jobs.find(j=>j.id==='cw_bhg_master_contractor')!), 'cw_bhg_master_contractor', cwCatalog);
  assert.equal(bhHire.success, true, bhHire.message);
  assert.equal(bhHire.state.pendingCareerMilestoneId, 'ms_civ_bounty_guild_legend');
  const bhClaim = resolveCareerMilestone(bhHire.state, 'bhg_carbonite_bay', cwCatalog);
  assert.ok(bhClaim.state.ownedStarshipIds.includes('ship_firespray_31'));

  // 4) Force Path: Old Republic Sith Lord unlocks Fury-Class Sith Interceptor + Sith Holocron
  const orCatalog = await hydrateCatalogForEra(BASE_CATALOG, 'old_republic', { fetcher });
  let darth = createCharacter(
    orCatalog,
    {
      name: 'Darth Nox',
      eraId: 'old_republic',
      factionId: 'sith_empire',
      forceSensitive: true,
      startingAge: 26,
    },
    fixedRng(0.5)
  );
  darth.forceLevel = 90;
  darth.forceAlignment = -80;
  darth.stats.combat = 85;
  darth.stats.intellect = 85;
  darth.stats.charisma = 75;
  darth.factionRep.sith_empire = 90;
  darth.highestRankTier = 9;
  const sithHire = applyForJob(withPreviouslyHeldJob(darth,orCatalog.jobs.find(j=>j.id==='or_sith_lord')!), 'or_sith_lord', orCatalog);
  assert.equal(sithHire.success, true, sithHire.message);
  assert.equal(sithHire.state.pendingCareerMilestoneId, 'ms_force_sith_dark_council_citadel');
  const sithClaim = resolveCareerMilestone(sithHire.state, 'sith_embrace_wrath', orCatalog);
  assert.ok(sithClaim.state.ownedStarshipIds.includes('ship_fury_sith_interceptor'));
});

test('Quick-Travel Astrogation summary accurately distinguishes Home Base, commercial reachability, hyperdrive ships, and Unknown Regions locks', async () => {
  clearEraDataCaches();
  const fetcher = createLocalFileFetcher();
  const gcwCatalog = await hydrateCatalogForEra(BASE_CATALOG, 'age_of_rebellion', { fetcher });

  let pilot = createCharacter(
    gcwCatalog,
    {
      name: 'Wedge',
      eraId: 'age_of_rebellion',
      factionId: 'independent_civilian',
      startingAge: 22,
    },
    fixedRng(0.5)
  );
  pilot.currentPlanetId = 'corellia';
  pilot.credits = 2000;

  const unknownCount = gcwCatalog.planets.filter((p) =>
    p.region.toLowerCase().includes('unknown')
  ).length;
  const knownOtherCount = gcwCatalog.planets.length - 1 - unknownCount;
  assert.equal(unknownCount, 7);

  // 1) No starships: Corellia is Home Base, known-galaxy planets are commercial (650 cr), Unknown Regions are locked_ship
  const noShipSummary = getQuickTravelSummary(pilot, gcwCatalog);
  assert.equal(noShipSummary.homeBasePlanet?.id, 'corellia');
  assert.equal(noShipSummary.hasHyperdrive, false);
  assert.equal(noShipSummary.canReachUnknownRegions, false);
  assert.equal(noShipSummary.commercialCount, knownOtherCount);
  assert.equal(noShipSummary.shipDirectCount, 0);
  assert.equal(noShipSummary.lockedCount, unknownCount);
  assert.equal(noShipSummary.entries.find((e) => e.planet.id === 'corellia')?.status, 'home_base');
  assert.equal(noShipSummary.entries.find((e) => e.planet.id === 'coruscant')?.status, 'commercial');
  assert.equal(noShipSummary.entries.find((e) => e.planet.id === 'csilla')?.status, 'locked_ship');
  assert.equal(travelToPlanet(pilot, 'csilla', gcwCatalog).success, false);

  // 2) Sublight repulsorcraft only (X-34 Landspeeder): still no hyperdrive, era-adjusted commercial fares & Unknown Regions locked
  pilot.ownedStarshipIds = ['ship_x34_landspeeder'];
  assert.equal(getBestHyperdriveShip(pilot, gcwCatalog), null);
  const sublightSummary = getQuickTravelSummary(pilot, gcwCatalog);
  assert.equal(sublightSummary.hasHyperdrive, false);
  assert.equal(sublightSummary.lockedCount, unknownCount);
  assert.equal(sublightSummary.entries.find((e) => e.planet.id === 'naboo')?.fare, 897);

  // 3) Class 3.0 Hyperdrive (Z-95 Headhunter): unlocks personal jumps (207 cr era-adjusted) across Core/Rim, Unknown Regions stay ship-locked (> Class 1.8)
  pilot.ownedStarshipIds = ['ship_x34_landspeeder', 'ship_z95_headhunter'];
  const slowShipSummary = getQuickTravelSummary(pilot, gcwCatalog);
  assert.equal(slowShipSummary.bestHyperdriveShip?.id, 'ship_z95_headhunter');
  assert.equal(slowShipSummary.hasHyperdrive, true);
  assert.equal(slowShipSummary.canReachUnknownRegions, false);
  assert.equal(slowShipSummary.shipDirectCount, knownOtherCount);
  assert.equal(slowShipSummary.lockedCount, unknownCount);
  assert.equal(slowShipSummary.entries.find((e) => e.planet.id === 'naboo')?.status, 'ship_direct');
  assert.equal(slowShipSummary.entries.find((e) => e.planet.id === 'naboo')?.fare, 207);
  assert.equal(slowShipSummary.entries.find((e) => e.planet.id === 'csilla')?.status, 'locked_ship');
  assert.equal(travelToPlanet(pilot, 'csilla', gcwCatalog, fixedRng(0.99)).success, false);

  // 4) Class 0.5 Hyperdrive (YT-1300): bestHyperdriveShip upgrades to YT-1300, ALL non-home worlds including Unknown Regions become ship_direct @ 207 cr
  pilot.ownedStarshipIds = ['ship_z95_headhunter', 'ship_yt1300_freighter'];
  const fastShipSummary = getQuickTravelSummary(pilot, gcwCatalog);
  assert.equal(fastShipSummary.bestHyperdriveShip?.id, 'ship_yt1300_freighter');
  assert.equal(fastShipSummary.canReachUnknownRegions, true);
  assert.equal(fastShipSummary.shipDirectCount, gcwCatalog.planets.length - 1);
  assert.equal(fastShipSummary.lockedCount, 0);
  assert.equal(fastShipSummary.entries.find((e) => e.planet.id === 'csilla')?.status, 'ship_direct');
  assert.equal(fastShipSummary.entries.find((e) => e.planet.id === 'csilla')?.fare, 207);

  // Jumping to Csilla now succeeds and updates Home Base to Csilla
  const jumpRes = travelToPlanet(pilot, 'csilla', gcwCatalog, fixedRng(0.99));
  assert.equal(jumpRes.success, true);
  assert.equal(jumpRes.state.currentPlanetId, 'csilla');
  assert.equal(jumpRes.state.credits, 1793);
  const afterJumpSummary = getQuickTravelSummary(jumpRes.state, gcwCatalog);
  assert.equal(afterJumpSummary.homeBasePlanet?.id, 'csilla');
});

test('Political career ladders work end-to-end', async () => {
  clearEraDataCaches();
  const fetcher = createLocalFileFetcher();

  // 2) Full 10-tier Clone Wars Republic Senate & Supreme Chancellery climb
  const cwCatalog = await hydrateCatalogForEra(BASE_CATALOG, 'clone_wars', { fetcher });
  let polChar = createCharacter(
    cwCatalog,
    { name: 'Padme', eraId: 'clone_wars', factionId: 'galactic_republic', startingAge: 42 },
    fixedRng(0.5)
  );
  polChar.age = 42;
  polChar.stats.intellect = 95;
  polChar.stats.charisma = 95;
  if (polChar.statProfile) {
    polChar.statProfile = {
      ...polChar.statProfile,
      caps: { ...polChar.statProfile.caps, intellect: 100, combat: 100, charisma: 100, forceLevel: 100 },
    };
  }
  polChar.factionRep.galactic_republic = 98;

  const cwHire = applyForJob(polChar, 'cw_rep_senate_page', cwCatalog);
  assert.equal(cwHire.success, true, cwHire.message);
  polChar = cwHire.state;

  const cwSenateLadder = [
    'cw_rep_senate_aide',
    'cw_rep_junior_representative',
    'cw_rep_galactic_senator',
    'cw_rep_war_committee_chair',
    'cw_rep_sector_governor',
    'cw_rep_minister_state',
    'cw_rep_loyalist_leader',
    'cw_rep_vice_chair',
    'cw_rep_chancellor_chief_of_staff',
    'cw_rep_chancellor_chief_of_staff_b10',
    'cw_rep_chancellor_chief_of_staff_b11',
    'cw_rep_supreme_chancellor',
  ];
  for (const nextId of cwSenateLadder) {
    const jobObj = cwCatalog.jobs.find((j) => j.id === nextId)!;
    assert.equal(getJobArchetype(jobObj), 'politics_intel', `Expected ${nextId} to classify as politics_intel`);
    polChar.yearsInCurrentJob = 12;
    polChar.promotionMerit = 95;
    polChar.pendingCareerMilestoneId = null;
    const res = promoteCharacter(withFixtureCareerProof(polChar,cwCatalog.jobs.find(j=>j.id===nextId)!.rankTier,cwCatalog), cwCatalog, nextId);
    assert.equal(res.success, true, `Failed promoting to ${nextId}: ${res.message}`);
    assert.equal(res.state.currentJobId, nextId);
    polChar = res.state;
  }
  assert.equal(cwCatalog.jobs.find((j) => j.id === polChar.currentJobId)?.rankTier, 12);

  // 3) Full 10-tier Reign of the Empire Imperial Political Stack (Bureaucracy -> Grand Vizier)
  const empCatalog = await hydrateCatalogForEra(BASE_CATALOG, 'reign_of_empire', { fetcher });
  let impPol = createCharacter(
    empCatalog,
    { name: 'Mas Amedda', eraId: 'reign_of_empire', factionId: 'galactic_empire', startingAge: 44 },
    fixedRng(0.5)
  );
  impPol.age = 44;
  impPol.stats.intellect = 95;
  impPol.stats.charisma = 95;
  if (impPol.statProfile) {
    impPol.statProfile = {
      ...impPol.statProfile,
      caps: { ...impPol.statProfile.caps, intellect: 100, combat: 100, charisma: 100, forceLevel: 100 },
    };
  }
  impPol.factionRep.galactic_empire = 98;
  impPol = applyForJob(impPol, 're_imp_pol_clerk', empCatalog).state;

  const impPolLadder = [
    're_imp_pol_senate_aide',
    're_imp_pol_compnor_liaison',
    're_imp_pol_imperial_senator',
    're_imp_pol_subsector_prefect',
    're_imp_pol_minister_commerce',
    're_imp_pol_regional_moff',
    're_imp_pol_grand_moff',
    're_imp_pol_grand_moff_b9',
    're_imp_pol_grand_moff_b10',
    're_imp_pol_ruling_councilor',
    're_imp_pol_grand_vizier',
  ];
  for (const nextId of impPolLadder) {
    impPol.yearsInCurrentJob = 12;
    impPol.promotionMerit = 95;
    impPol.pendingCareerMilestoneId = null;
    const res = promoteCharacter(withFixtureCareerProof(impPol,empCatalog.jobs.find(j=>j.id===nextId)!.rankTier,empCatalog), empCatalog, nextId);
    assert.equal(res.success, true, `Failed Imperial political promotion to ${nextId}: ${res.message}`);
    impPol = res.state;
  }
  assert.equal(impPol.currentJobId, 're_imp_pol_grand_vizier');

  // 4) Independent Civilian Engineering track (Moisture Farmer -> Sovereign Starship Design Magnate) + Milestone trigger
  const gcwCatalog = await hydrateCatalogForEra(BASE_CATALOG, 'age_of_rebellion', { fetcher });
  let spacer = createCharacter(
    gcwCatalog,
    { name: 'Lando', eraId: 'age_of_rebellion', factionId: 'independent_civilian', startingAge: 36 },
    fixedRng(0.5)
  );
  spacer.age = 36;
  spacer.stats.intellect = 90;
  spacer.stats.charisma = 90;
  if (spacer.statProfile) {
    spacer.statProfile = {
      ...spacer.statProfile,
      caps: { ...spacer.statProfile.caps, intellect: 100, combat: 100, charisma: 100, forceLevel: 100 },
    };
  }
  spacer.factionRep.independent_civilian = 88;
  spacer = applyForJob(spacer, 'gcw_ind_moisture_farmer', gcwCatalog).state;

  const indEngLadder = [
    'gcw_ind_droid_repair_tech',
    'gcw_ind_droid_repair_tech_b3',
    'gcw_ind_droid_architect',
    'gcw_ind_droid_architect_b5',
    'gcw_ind_drydock_chief',
    'gcw_ind_drydock_chief_b7',
    'gcw_ind_shipyard_director',
    'gcw_ind_shipyard_director_b9',
    'gcw_ind_shipyard_magnate',
  ];
  for (const nextId of indEngLadder) {
    spacer.yearsInCurrentJob = 12;
    spacer.promotionMerit = 95;
    spacer.pendingCareerMilestoneId = null;
    const res = promoteCharacter(withFixtureCareerProof(spacer,gcwCatalog.jobs.find(j=>j.id===nextId)!.rankTier,gcwCatalog), gcwCatalog, nextId);
    assert.equal(res.success, true, `Failed Independent promotion to ${nextId}: ${res.message}`);
    spacer = res.state;
  }
  assert.equal(spacer.currentJobId, 'gcw_ind_shipyard_magnate');
  assert.equal(spacer.pendingCareerMilestoneId, 'ms_civ_corellian_trade_baron');

  // 5) Independent Local Politics track (District Civic Clerk -> High Chair of Sovereign Neutral Coalition)
  let mayor = createCharacter(
    gcwCatalog,
    { name: 'Satine', eraId: 'age_of_rebellion', factionId: 'independent_civilian', startingAge: 38 },
    fixedRng(0.5)
  );
  mayor.age = 38;
  mayor.stats.intellect = 92;
  mayor.stats.charisma = 92;
  if (mayor.statProfile) {
    mayor.statProfile = {
      ...mayor.statProfile,
      caps: { ...mayor.statProfile.caps, intellect: 100, combat: 100, charisma: 100, forceLevel: 100 },
    };
  }
  mayor.factionRep.independent_civilian = 90;
  mayor = applyForJob(mayor, 'gcw_ind_pol_civic_clerk', gcwCatalog).state;

  const indPolLadder = [
    'gcw_ind_pol_municipal_councilor',
    'gcw_ind_pol_municipal_councilor_b3',
    'gcw_ind_pol_planetary_mayor',
    'gcw_ind_pol_planetary_mayor_b5',
    'gcw_ind_pol_prime_minister',
    'gcw_ind_pol_prime_minister_b7',
    'gcw_ind_pol_summit_envoy',
    'gcw_ind_pol_summit_envoy_b9',
    'gcw_ind_pol_coalition_chair',
  ];
  for (const nextId of indPolLadder) {
    mayor.yearsInCurrentJob = 12;
    mayor.promotionMerit = 95;
    mayor.pendingCareerMilestoneId = null;
    const res = promoteCharacter(withFixtureCareerProof(mayor,gcwCatalog.jobs.find(j=>j.id===nextId)!.rankTier,gcwCatalog), gcwCatalog, nextId);
    assert.equal(res.success, true, `Failed Independent Politics promotion to ${nextId}: ${res.message}`);
    mayor = res.state;
  }
  assert.equal(mayor.currentJobId, 'gcw_ind_pol_coalition_chair');
  assert.equal(mayor.pendingCareerMilestoneId, 'ms_pol_planetary_magistrate_seal');
});

test('Politics action menu: Campaign/Lobby, Corporate Bribes, Draft Legislation, Corruption Scandals, and Senator+ Vote of No Confidence', async () => {
  clearEraDataCaches();
  const fetcher = createLocalFileFetcher();
  const cwCatalog = await hydrateCatalogForEra(BASE_CATALOG, 'clone_wars', { fetcher });

  // 1) Non-political jobs do NOT unlock the Politics menu
  const cloneJob = cwCatalog.jobs.find((j) => j.id === 'cw_rep_clone_trooper');
  const droidJob = cwCatalog.jobs.find((j) => j.id === 'cw_ind_droid_repair_tech');
  const aideJob = cwCatalog.jobs.find((j) => j.id === 'cw_rep_senate_aide');
  const senatorJob = cwCatalog.jobs.find((j) => j.id === 'cw_rep_galactic_senator');
  const chancellorJob = cwCatalog.jobs.find((j) => j.id === 'cw_rep_supreme_chancellor');

  const chancellorApexJob = cwCatalog.jobs.find((j) => j.id === 'cw_rep_supreme_chancellor_t14');
  assert.equal(isPoliticalJob(cloneJob), false);
  assert.equal(isPoliticalJob(droidJob), false);
  assert.equal(isPoliticalJob(aideJob), true);
  assert.equal(isPoliticalJob(senatorJob), true);
  assert.equal(isPoliticalJob(chancellorJob), true);
  assert.equal(isPoliticalJob(chancellorApexJob), true);

  assert.equal(getPoliticalApexJob(aideJob, cwCatalog)?.id, 'cw_rep_supreme_chancellor_t14');
  assert.equal(isSenatorTierOrHigher(aideJob, cwCatalog), false);
  assert.equal(isSenatorTierOrHigher(senatorJob, cwCatalog), true);
  assert.equal(isSenatorTierOrHigher(chancellorApexJob, cwCatalog), false); // already at apex

  // 2) Junior political role (Senate Aide): Campaign/Lobby, Bribe, Draft Legislation work; Vote of No Confidence is locked
  let politician = createCharacter(
    cwCatalog,
    { name: 'Mon Mothma', eraId: 'clone_wars', factionId: 'galactic_republic', startingAge: 24 },
    fixedRng(0.5)
  );
  politician.age = 24;
  politician.credits = 6000;
  politician.stats.intellect = 75;
  politician.stats.charisma = 70;
  politician.factionRep.galactic_republic = 35;
  politician = applyForJob(politician, 'cw_rep_senate_aide', cwCatalog).state;

  const aideMenu = getPoliticalMenuSummary(politician, cwCatalog);
  assert.equal(aideMenu.isPoliticalRole, true);
  assert.equal(aideMenu.canCallVoteOfNoConfidence, false);
  assert.equal(aideMenu.apexJob?.id, 'cw_rep_supreme_chancellor_t14');

  // Blocked Vote of No Confidence at Tier 1/2
  const blockedVote = performPoliticalAction(politician, 'vote_no_confidence', cwCatalog, fixedRng(0.01));
  assert.equal(blockedVote.outcome, 'blocked');
  assert.equal(blockedVote.success, false);

  // Campaign / Lobby: spends credits, raises Rep + Promotion Leverage (+15%), boosts charisma
  const repBefore = politician.factionRep.galactic_republic;
  const creditsBefore = politician.credits;
  const camp1 = performPoliticalAction(politician, 'campaign_lobby', cwCatalog, fixedRng(0.5));
  assert.equal(camp1.success, true);
  assert.equal(camp1.state.credits, creditsBefore - aideMenu.campaignCost);
  assert.ok(camp1.state.factionRep.galactic_republic > repBefore);
  assert.equal(camp1.state.politicalPromotionBoost, 15);
  assert.equal(politician.actionsRemaining, 4);
  assert.equal(camp1.state.actionsRemaining, politician.actionsRemaining - 1);

  // Verify Promotion Leverage actually reduces tenure requirement on promotion checks
  let boostedPol = { ...camp1.state, politicalPromotionBoost: 40, yearsInCurrentJob: 0 };
  const promoCheckWithBoost = checkPromotionEligibility(boostedPol, cwCatalog);
  assert.equal(promoCheckWithBoost.eligible, false);
  assert.ok(promoCheckWithBoost.reasons.some(r=>r.includes('Earn career advancement')));
  boostedPol={...boostedPol,currentYear:boostedPol.currentYear+1,yearsInCurrentJob:1};
  const earnedBoost=checkPromotionEligibility(boostedPol,cwCatalog);
  assert.equal(earnedBoost.eligible,true,earnedBoost.reasons.join(', '));

  // Draft Legislation: Intellect check passes (75 >= threshold) -> major rep gain & lowers corruption
  const legPass = performPoliticalAction(
    { ...camp1.state, politicalCorruption: 10 },
    'draft_legislation',
    cwCatalog,
    fixedRng(0.5)
  );
  assert.equal(legPass.outcome, 'success');
  assert.ok(legPass.state.factionRep.galactic_republic >= camp1.state.factionRep.galactic_republic + 14);
  assert.equal(legPass.state.politicalCorruption, 6);

  // Draft Legislation: Intellect check fails when Intellect is low
  const legFail = performPoliticalAction(
    { ...camp1.state, stats: { ...camp1.state.stats, intellect: 25 } },
    'draft_legislation',
    cwCatalog,
    fixedRng(0.5)
  );
  assert.equal(legFail.outcome, 'fail');
  assert.equal(
    legFail.state.factionRep.galactic_republic,
    camp1.state.factionRep.galactic_republic - 5
  );

  // Accept Corporate Bribe: big credit payout + corruption/scandal risk rise
  const bribe1 = performPoliticalAction(camp1.state, 'accept_bribe', cwCatalog, fixedRng(0.5));
  assert.equal(bribe1.success, true);
  assert.equal(bribe1.state.credits, camp1.state.credits + aideMenu.bribePayout);
  assert.ok(bribe1.state.politicalCorruption >= 22);

  // High corruption triggers Ethics Indictment & Prison during ageUpYear when scandal roll hits
  const corruptPol = {
    ...bribe1.state,
    politicalCorruption: 80,
    currentYear: -21, // non-transition year
    pendingEventId: null,
    pendingTransitionId: null,
    pendingCareerMilestoneId: null,
  };
  const audited = ageUpYear(corruptPol, cwCatalog, fixedRng(0.05));
  assert.ok(audited.prison !== null, 'High corruption scandal should indict and incarcerate politician');
  assert.equal(audited.currentJobId, null, 'Indicted politician should be expelled from office');

  // 3) Galactic Senator tier: unlocks high-risk Call Vote of No Confidence -> early appointment to the highest non-sovereign office
  let senator = createCharacter(
    cwCatalog,
    { name: 'Palpatine', eraId: 'clone_wars', factionId: 'galactic_republic', startingAge: 38 },
    fixedRng(0.5)
  );
  senator.age = 38;
  senator.stats.charisma = 85;
  senator.stats.intellect = 85;
  senator.factionRep.galactic_republic = 80;
  senator.highestRankTier = 3;
  senator = applyForJob(withPreviouslyHeldJob(senator,cwCatalog.jobs.find(j=>j.id==='cw_rep_galactic_senator')!), 'cw_rep_galactic_senator', cwCatalog).state;
  senator.pendingCareerMilestoneId = null; // clear Senator yacht milestone so actions are unblocked
  senator.politicalPromotionBoost = 30;

  assert.equal(getPoliticalMenuSummary(senator,cwCatalog).canCallVoteOfNoConfidence,false);
  senator={...senator,currentYear:senator.currentYear+1,yearsInCurrentJob:1};
  senator=doCareerOperation(senator,cwCatalog);
  senator=doCareerOperation(senator,cwCatalog,'tactical');
  senator={...senator,actionsRemaining:4};
  const senMenu = getPoliticalMenuSummary(senator, cwCatalog);
  assert.equal(senMenu.canCallVoteOfNoConfidence, true);
  assert.equal(senMenu.apexJob?.id, 'cw_rep_supreme_chancellor_t14');
  assert.ok(senMenu.voteSuccessChance >= 8 && senMenu.voteSuccessChance <= 78);

  // Winning Vote of No Confidence appoints the highest non-sovereign office, never Tier 15.
  const voncWin = performPoliticalAction(senator, 'vote_no_confidence', cwCatalog, fixedRng(0.01));
  assert.equal(voncWin.outcome, 'success');
  assert.equal(voncWin.state.currentJobId, 'cw_rep_supreme_chancellor_t14');
  assert.equal(voncWin.state.politicalPromotionBoost, 0);
  // Once at the highest chamber-vote office, an additional vote cannot raise the rank
  const apexMenu = getPoliticalMenuSummary(voncWin.state, cwCatalog);
  assert.equal(apexMenu.isAtApex, true);
  assert.equal(apexMenu.canCallVoteOfNoConfidence, false);

  // Losing Vote of No Confidence causes severe rep loss & expulsion when failure roll hits
  let callSeq = 0;
  const failAndExpelRng = () => {
    callSeq += 1;
    // 1st roll: vote_no_confidence roll (0.99 -> fails), 2nd roll: expulsion roll (0.10 -> expelled)
    return callSeq === 1 ? 0.99 : 0.1;
  };
  const voncFail = performPoliticalAction(senator, 'vote_no_confidence', cwCatalog, failAndExpelRng);
  assert.equal(voncFail.outcome, 'fail');
  assert.equal(voncFail.state.currentJobId, null, 'Expelled Senator should lose seat');
  assert.equal(
    voncFail.state.factionRep.galactic_republic,
    senator.factionRep.galactic_republic - 24
  );
  assert.equal(voncFail.state.politicalPromotionBoost, 0);
});

test('Activities Expansion: 15 activities across 4 categories, planet service locks, yearly caps, gambling, heat/rivalry clearing, and ageUp reset', async () => {
  clearEraDataCaches();
  const fetcher = createLocalFileFetcher();
  const cwCatalog = await hydrateCatalogForEra(BASE_CATALOG, 'clone_wars', { fetcher });

  // 1) Verify all 56 expanded activities load cleanly across all 4 required categories
  const directActivities = await loadActivities({ fetcher });
  assert.equal(directActivities.length, 56);
  assert.equal(cwCatalog.activities.length, 56);
  assert.equal(cwCatalog.activities.filter((a) => a.category === 'mind_body').length, 15);
  assert.equal(cwCatalog.activities.filter((a) => a.category === 'cantina_gambling').length, 14);
  assert.equal(cwCatalog.activities.filter((a) => a.category === 'underworld_heat').length, 14);
  assert.equal(cwCatalog.activities.filter((a) => a.category === 'social_status').length, 13);
  assert.equal(
    new Set(cwCatalog.activities.map((a) => a.id)).size,
    cwCatalog.activities.length,
    'Every planetary local activity ID must be unique'
  );
  assert.equal(
    new Set(cwCatalog.life.activities.map((a) => a.id)).size,
    cwCatalog.life.activities.length,
    'Every daily life activity ID must be unique'
  );
  assert.deepEqual(validateCatalog(cwCatalog), []);

  let citizen = createCharacter(
    cwCatalog,
    {
      name: 'Bram Solis',
      eraId: 'clone_wars',
      factionId: 'galactic_republic',
      forceSensitive: true,
      startingAge: 22,
    },
    fixedRng(0.5)
  );
  citizen.credits = 15000;
  citizen.stats.health = 62;
  citizen.stats.intellect = 65;
  citizen.stats.charisma = 60;
  citizen.stats.combat = 50;
  citizen.stats.morale = 60;
  citizen.forceLevel = 35;
  citizen.galactic_heat = 65;
  citizen.factionRep.hutt_cartel = -25; // minor rivalry
  citizen.factionRep.cis_separatists = -70; // major blood feud (should NOT be cleared)

  // 2) Planet service gating: Naboo has medical_bay & senate_hall, NOT black_market or cantina
  citizen.currentPlanetId = 'naboo';
  const cyberOnNaboo = checkGalacticActivityEligibility(
    citizen,
    cwCatalog.activities.find((a) => a.id === 'act_install_cybernetics')!,
    cwCatalog
  );
  assert.equal(cyberOnNaboo.eligible, false);
  assert.equal(cyberOnNaboo.missingService, 'black_market');

  const sabaccOnNaboo = performActivity(citizen, 'act_sabacc_pazaak', cwCatalog, fixedRng(0.2));
  assert.equal(sabaccOnNaboo.outcome, 'blocked');
  assert.equal(sabaccOnNaboo.success, false);

  // Move to Coruscant (has medical_bay, cantina, senate_hall, black_market)
  citizen.currentPlanetId = 'coruscant';

  // 3) Mind & Body: HoloNet Study boosts Intellect (scaled by aptitude & diminishing returns) and locks at max_per_year = 1
  const study1 = performActivity(citizen, 'act_holonet_study', cwCatalog, fixedRng(0.5));
  assert.equal(study1.success, true);
  assert.equal(study1.outcome, 'success');
  const expectedStudy = applyScaledStatMods(citizen, { intellect: 7 });
  assert.equal(study1.state.stats.intellect, expectedStudy.stats.intellect);
  assert.ok(study1.state.stats.intellect > citizen.stats.intellect);
  assert.equal(study1.state.activities_this_year.act_holonet_study, 1);

  const study2SameYear = performActivity(study1.state, 'act_holonet_study', cwCatalog, fixedRng(0.5));
  assert.equal(study2SameYear.outcome, 'blocked');
  assert.equal(study2SameYear.success, false);

  // Meditation on Coruscant (a Force Nexus!) boosts Force stat (+7 base +3 nexus = +10 scaled) & morale
  const medRes = performActivity(study1.state, 'act_force_meditation', cwCatalog, fixedRng(0.5));
  assert.equal(medRes.success, true);
  const expectedMed = applyScaledStatMods(study1.state, { forceLevel: 10, morale: 4 });
  assert.equal(medRes.state.forceLevel, expectedMed.forceLevel);
  assert.ok(medRes.state.forceLevel > study1.state.forceLevel);
  assert.ok(medRes.state.stats.morale > study1.state.stats.morale);

  // 4) Cantina & Gambling: Sabacc win payout vs risk/brawl
  const sabaccWin = performActivity(medRes.state, 'act_sabacc_pazaak', cwCatalog, fixedRng(0.05));
  assert.equal(sabaccWin.outcome, 'win');
  assert.equal(sabaccWin.success, true);
  assert.ok(sabaccWin.state.credits > medRes.state.credits, 'Winning Sabacc should increase net credits');
  assert.equal(sabaccWin.state.activities_this_year.act_sabacc_pazaak, 1);

  // Sabacc loss + cantina brawl risk trigger (roll 1 = 0.01 triggers risk check, roll 2 = 0.99 loses table -> brawl)
  let sabaccStep = 0;
  const brawlRng = () => {
    sabaccStep += 1;
    return sabaccStep === 1 ? 0.01 : 0.99;
  };
  const sabaccBrawl = performActivity(sabaccWin.state, 'act_sabacc_pazaak', cwCatalog, brawlRng);
  assert.equal(sabaccBrawl.outcome, 'risk');
  assert.ok(sabaccBrawl.state.stats.health < sabaccWin.state.stats.health, 'Cantina brawl should injure health');
  assert.equal(sabaccBrawl.state.activities_this_year.act_sabacc_pazaak, 2);

  // 3rd Sabacc in same year is blocked (max_per_year = 2)
  const sabaccCap = performActivity(sabaccBrawl.state, 'act_sabacc_pazaak', cwCatalog, fixedRng(0.1));
  assert.equal(sabaccCap.outcome, 'blocked');

  // 5) Underworld & Heat: Scrub Transponder drops galactic_heat
  const scrubRes = performActivity(sabaccBrawl.state, 'act_scrub_transponder', cwCatalog, fixedRng(0.95));
  assert.equal(scrubRes.success, true);
  assert.equal(scrubRes.state.galactic_heat, Math.max(0, sabaccBrawl.state.galactic_heat - 28));

  // Install Cybernetics on Coruscant (black_market): permanent +10 combat / +6 intellect (scaled by aptitude) on clean install
  const cyberRes = performActivity(scrubRes.state, 'act_install_cybernetics', cwCatalog, fixedRng(0.95));
  assert.equal(cyberRes.success, true);
  const expectedCyber = applyScaledStatMods(scrubRes.state, { combat: 10, intellect: 6 });
  assert.equal(cyberRes.state.stats.combat, expectedCyber.stats.combat);
  assert.equal(cyberRes.state.stats.intellect, expectedCyber.stats.intellect);
  assert.ok(cyberRes.state.stats.combat > scrubRes.state.stats.combat);
  assert.ok(cyberRes.state.stats.intellect > scrubRes.state.stats.intellect);

  // Forge Identity Papers: clears minor rivalry (hutt_cartel -25 -> 0), drops heat, leaves major feud (-70) intact
  const forgeClean = performActivity(
    { ...cyberRes.state, galactic_heat: 50 },
    'act_forge_identity',
    cwCatalog,
    fixedRng(0.95)
  );
  assert.equal(forgeClean.success, true);
  assert.equal(forgeClean.state.galactic_heat, 5);
  assert.equal(forgeClean.state.factionRep.hutt_cartel, 0, 'Minor rivalry (-25) should be cleared to 0');
  assert.equal(forgeClean.state.factionRep.cis_separatists, -70, 'Major hostility (-70) should not be auto-cleared');

  // Forge Identity Papers sting risk: arrests player into era detention center!
  const forgeSting = performActivity(
    { ...cyberRes.state, galactic_heat: 50 },
    'act_forge_identity',
    cwCatalog,
    fixedRng(0.01)
  );
  assert.equal(forgeSting.outcome, 'risk');
  assert.ok(forgeSting.state.prison !== null, 'Identity forgery sting should incarcerate character');

  // 6) Social & Status: Volunteer for Refugee Aid boosts Light Side alignment & current faction rep
  const aidRes = performActivity(forgeClean.state, 'act_refugee_aid', cwCatalog, fixedRng(0.5));
  assert.equal(aidRes.success, true);
  assert.equal(aidRes.state.forceAlignment, forgeClean.state.forceAlignment + 12);
  assert.ok(aidRes.state.factionRep.galactic_republic > forgeClean.state.factionRep.galactic_republic);

  // 7) ageUpYear() resets activities_this_year to {} so completed activities unlock again next year
  const nextYearState = ageUpYear(
    {
      ...aidRes.state,
      currentYear: -21, // non-transition year
      pendingEventId: null,
      pendingTransitionId: null,
      pendingCareerMilestoneId: null,
    },
    cwCatalog,
    fixedRng(0.95)
  );
  assert.deepEqual(nextYearState.activities_this_year, {});
  const studyNextYear = performActivity(nextYearState, 'act_holonet_study', cwCatalog, fixedRng(0.5));
  assert.equal(studyNextYear.success, true, 'HoloNet Study must unlock again after ageUpYear()');
  assert.equal(studyNextYear.state.activities_this_year.act_holonet_study, 1);

  // 8) Newly added local activities: botanical stroll, swoop time-trial (combat wager), shell-manifest launder (generic rivalry clear), and Sith crucible (Dark Side note)
  const stroll = performActivity(studyNextYear.state, 'act_civic_botanical_stroll', cwCatalog, fixedRng(0.5));
  assert.equal(stroll.success, true);
  assert.ok(stroll.state.stats.morale >= studyNextYear.state.stats.morale);

  const launderCitizen = {
    ...stroll.state,
    currentPlanetId: 'corellia',
    credits: 10000,
    galactic_heat: 40,
    factionRep: { ...stroll.state.factionRep, black_sun: -20 },
  };
  const launderRes = performActivity(launderCitizen, 'act_trade_manifest_launder', cwCatalog, fixedRng(0.95));
  assert.equal(launderRes.success, true);
  assert.equal(launderRes.state.galactic_heat, 16);
  assert.equal(launderRes.state.factionRep.black_sun, 0, 'Generic clear_minor_rivalries should clear minor rivalry');

  const sithTarget = {
    ...launderRes.state,
    currentPlanetId: 'korriban',
    forceSensitive: true,
    forceAlignment: 0,
  };
  const crucibleRes = performActivity(sithTarget, 'act_sith_crucible_trial', cwCatalog, fixedRng(0.95));
  assert.equal(crucibleRes.success, true);
  assert.ok(crucibleRes.state.forceAlignment < 0, 'Dark Crucible should shift alignment toward Dark Side');
  assert.match(crucibleRes.message, /Dark Side \+12/);

  const lifeMarket = performLifeActivity(
    { ...sithTarget, actionsRemaining: 3, credits: 500 },
    'local_street_food_market',
    cwCatalog,
    fixedRng(0.5)
  );
  assert.equal(lifeMarket.success, true);
});

test('Android WebView / APK export audit: relative ./ paths across engine fetch URLs, era banners, and index.html viewport', async () => {
  assert.equal(DEFAULT_DATA_BASE_PATH, './data');

  const urls = [
    getEraJobsUrl('clone_wars'),
    getEraEventsUrl('clone_wars'),
    getTransitionsUrl(),
    getPlanetsUrl(),
    getStarshipsUrl(),
    getForcePowersUrl(),
    getCareerMilestonesUrl(),
    getActivitiesUrl(),
  ];
  for (const url of urls) {
    assert.ok(url.startsWith('./data/'), `Expected relative ./data/ URL, got "${url}"`);
  }

  for (const era of BASE_CATALOG.eras) {
    assert.ok(
      era.bannerImage.startsWith('./src/assets/images/'),
      `Era ${era.id} bannerImage must be relative (./...), got "${era.bannerImage}"`
    );
  }

  const indexHtml = await fs.readFile(path.resolve(process.cwd(), 'index.html'), 'utf-8');
  assert.match(indexHtml, /viewport-fit=cover/);
  assert.match(indexHtml, /maximum-scale=1\.0/);
  assert.match(indexHtml, /user-scalable=no/);
  assert.equal(/(?:href|src)="\/[^/]/.test(indexHtml), false, 'index.html must not contain root-relative href="/..." or src="/..." paths');
});

test('Character Creator randomizer produces lore-valid era, species, active faction, name, and Force mode', () => {
  let seed = 0.13;
  const steppingRng = () => {
    seed = (seed + 0.27) % 1;
    return seed;
  };

  let prev: CharacterCreatorSetup = {
    eraId: BASE_CATALOG.eras[0].id,
    startingYear: BASE_CATALOG.eras[0].startYear,
    name: 'Kaelen Vey',
    gender: 'male',
    speciesId: BASE_CATALOG.eras[0].speciesPool[0].id,
    factionId: BASE_CATALOG.eras[0].defaultFactionId,
    forceMode: 'random',
    originId: 'core_aristocrat',
  };

  const seenEras = new Set<string>();
  const seenForceModes = new Set<string>();

  for (let i = 0; i < 12; i++) {
    const next = generateRandomCharacterSetup(BASE_CATALOG, prev, steppingRng);
    const era = BASE_CATALOG.eras.find((e) => e.id === next.eraId);
    assert.ok(era, `Expected valid era id, got "${next.eraId}"`);
    assert.notEqual(next.eraId, prev.eraId, 'Randomizer should switch to a different era when multiple eras exist');
    assert.notEqual(next.name, prev.name, 'Randomizer should generate a fresh name');
    assert.ok(next.name.includes(' '), 'Generated name should contain first and last name');
    assert.ok(
      era.speciesPool.some((s) => s.id === next.speciesId),
      `Species "${next.speciesId}" must belong to era "${era.id}"`
    );
    const activeFactions = getActiveFactionsForEra(BASE_CATALOG, era.id);
    assert.ok(
      activeFactions.some((f) => f.id === next.factionId),
      `Faction "${next.factionId}" must be active in era "${era.id}"`
    );
    assert.ok(['random', 'yes', 'no'].includes(next.forceMode));

    seenEras.add(next.eraId);
    seenForceModes.add(next.forceMode);
    prev = next;
  }

  assert.ok(seenEras.size >= 3, 'Repeated randomizer rolls should span multiple eras');
  assert.ok(seenForceModes.size >= 2, 'Repeated randomizer rolls should vary Force sensitivity mode');

  const freshName = generateRandomCitizenName('Kaelen Vey', () => 0.42);
  assert.notEqual(freshName, 'Kaelen Vey');
});

test('Play as Your Child dynasty mechanic: courtship, birth, foundling adoption, annual child aging, posthumous inheritance & live torch pass', async () => {
  clearEraDataCaches();
  const cwCatalog = await hydrateCatalogForEra(BASE_CATALOG, 'clone_wars', {
    fetcher: createLocalFileFetcher(),
  });

  // Start adult character with a companion and credits + a starship
  let parent = createCharacter(
    cwCatalog,
    {
      name: 'Kaelen Vey',
      eraId: 'clone_wars',
      speciesId: 'human',
      factionId: 'galactic_republic',
      forceSensitive: true,
      startingAge: 26,
    },
    fixedRng(0.4)
  );
  parent = {
    ...parent,
    credits: 30000,
    peakCredits: 30000,
    ownedStarshipIds: ['yt_1300_freighter'],
    ownedAssetIds: ['spaceport_bunk', 'lower_level_apt'],
    relationships: [
      {
        id: 'rel_sera',
        name: 'Sera Nall',
        role: 'Clinic Medic',
        species: 'Mirialan',
        affinity: 72,
      },
    ],
  };

  // 1) Court organic companion -> Partner
  const courtRes = courtCompanion(parent, 'rel_sera');
  assert.equal(courtRes.success, true);
  assert.equal(courtRes.state.relationships[0].role, 'Partner');

  // 2) Have biological child with Partner -> newborn age 0 sharing dynasty surname "Vey"
  const birthRes = haveChildWithPartner(courtRes.state, 'rel_sera', cwCatalog, 'Jaina', fixedRng(0.2));
  assert.equal(birthRes.success, true);
  assert.ok(birthRes.child);
  assert.equal(birthRes.child.name, 'Jaina Vey');
  assert.equal(birthRes.child.age, 0);
  assert.equal(birthRes.child.isChild, true);
  assert.equal(birthRes.child.forceSensitive, true, 'With rng 0.2 and Force-sensitive parent, child should be Force-sensitive');

  // 3) Adopt a foundling -> deducts ADOPTION_COST and adds second playable child
  const adoptRes = adoptFoundling(birthRes.state, cwCatalog, 'Orin', fixedRng(0.5));
  assert.equal(adoptRes.success, true);
  assert.ok(adoptRes.child);
  assert.equal(adoptRes.child.name, 'Orin Vey');
  assert.equal(adoptRes.child.role, 'Adopted Child');
  assert.equal(adoptRes.state.credits, birthRes.state.credits - ADOPTION_COST);
  assert.equal(getPlayableChildren(adoptRes.state).length, 2);

  // 4) Age up 1 year -> both children age by +1 automatically
  const agedParent = ageUpYear(
    {
      ...adoptRes.state,
      currentYear: -21, // non-transition year
    },
    cwCatalog,
    fixedRng(0.95)
  );
  const childrenAfterAge = getPlayableChildren(agedParent);
  const jainaAfterAge = childrenAfterAge.find((c) => c.name === 'Jaina Vey');
  const orinAfterAge = childrenAfterAge.find((c) => c.name === 'Orin Vey');
  assert.ok(jainaAfterAge && orinAfterAge);
  assert.equal(jainaAfterAge.age, 1, 'Newborn child must age from 0 to 1 after ageUpYear()');
  assert.equal(orinAfterAge.age, (adoptRes.child.age ?? 0) + 1, 'Adopted child must age by +1 after ageUpYear()');

  // 5) Posthumous continuation (parent dies): estate splits equally across 2 children, starship & assets transfer, sibling linked
  const deceasedParent = {
    ...agedParent,
    alive: false,
    credits: 20000,
    causeOfDeath: 'Fell defending the Outer Rim',
  };
  const preview = calculateChildInheritance(deceasedParent, true);
  assert.equal(preview.creditsShare, 10000);
  assert.deepEqual(preview.starshipIds, ['yt_1300_freighter']);

  const heirRes = continueAsChild(deceasedParent, jainaAfterAge.id, cwCatalog, fixedRng(0.4));
  assert.equal(heirRes.success, true);
  assert.equal(heirRes.state.alive, true);
  assert.equal(heirRes.state.name, 'Jaina Vey');
  assert.equal(heirRes.state.age, 1);
  assert.equal(heirRes.state.eraId, deceasedParent.eraId);
  assert.equal(heirRes.state.currentYear, deceasedParent.currentYear);
  assert.equal(heirRes.state.generation, 2);
  assert.equal(heirRes.state.dynastyName, 'Vey');
  assert.equal(heirRes.state.credits, 10000);
  assert.deepEqual(heirRes.state.ownedStarshipIds, ['yt_1300_freighter']);
  assert.ok(heirRes.state.ownedAssetIds.includes('lower_level_apt'));
  assert.equal(heirRes.state.parentSummary?.name, 'Kaelen Vey');
  assert.ok(
    heirRes.state.relationships.some((r) => r.role === 'Sibling' && r.name === 'Orin Vey'),
    'Other child should become a Sibling on the heir'
  );
  assert.ok(
    heirRes.state.relationships.some((r) => r.role === 'Parent' && r.name === 'Sera Nall'),
    'Surviving co-parent should appear as a Parent on the heir'
  );

  // 6) Passing the torch while alive: former character becomes a living Parent, 50% family endowment split
  const liveSwitch = continueAsChild(
    { ...agedParent, alive: true, credits: 20000 },
    orinAfterAge.id,
    cwCatalog,
    fixedRng(0.4)
  );
  assert.equal(liveSwitch.success, true);
  assert.equal(liveSwitch.state.name, 'Orin Vey');
  assert.equal(liveSwitch.state.generation, 2);
  assert.equal(liveSwitch.state.credits, 5000, '50% of 20,000 split across 2 children = 5,000 cr endowment');
  assert.equal(liveSwitch.state.ownedStarshipIds.length, 0, 'Live switch leaves parent starships with living parent');
  assert.ok(
    liveSwitch.state.relationships.some((r) => r.role === 'Parent' && r.name === 'Kaelen Vey'),
    'Living parent must appear in child relationships when passing the torch while alive'
  );
});

test('Special events & Galactic Era Transitions: children cannot start age-inappropriate jobs, adult prison sentences, or adult romance roles', async () => {
  clearEraDataCaches();
  const fetcher = createLocalFileFetcher();
  const cwCatalog = await hydrateCatalogForEra(BASE_CATALOG, 'clone_wars', { fetcher });
  const empireCatalog = await hydrateCatalogForEra(BASE_CATALOG, 'reign_of_empire', { fetcher });
  const rebellionCatalog = await hydrateCatalogForEra(BASE_CATALOG, 'age_of_rebellion', { fetcher });

  // 1) Age-3 Republic child hits Order 66 (19 BBY) and picks o66_rep_empire (imp_stormtrooper, minAge 16)
  let repToddler = createCharacter(
    cwCatalog,
    {
      name: 'Milo Wren',
      eraId: 'clone_wars',
      speciesId: 'human',
      factionId: 'galactic_republic',
      startingAge: 0,
    },
    fixedRng(0.5)
  );
  // Advance 3 years from 22 BBY -> 19 BBY (Age 3)
  repToddler = ageUpYear(repToddler, cwCatalog, fixedRng(0.95));
  repToddler = ageUpYear(repToddler, cwCatalog, fixedRng(0.95));
  repToddler = ageUpYear(repToddler, cwCatalog, fixedRng(0.95));
  assert.equal(repToddler.age, 3);
  assert.equal(repToddler.currentYear, -19);
  assert.equal(repToddler.pendingTransitionId, 'trans_19_bby_order_66');

  const toddlerJobCheck = evaluateTransitionJobEligibility(
    repToddler,
    'imp_stormtrooper',
    cwCatalog,
    empireCatalog.jobs
  );
  assert.equal(toddlerJobCheck.eligible, false);
  assert.equal(toddlerJobCheck.minAge, 16);
  assert.match(toddlerJobCheck.reason ?? '', /Requires Age 16\+/);

  const blockedToddler = resolveEraTransition(repToddler, 'o66_rep_empire', empireCatalog, fixedRng(0.95));
  assert.equal(blockedToddler.success, false);
  assert.equal(blockedToddler.state, repToddler);
  const toddlerTrans = resolveEraTransition(
    repToddler,
    'guardian_follow_trans_19_bby_order_66',
    empireCatalog,
    fixedRng(0.95)
  );
  assert.equal(toddlerTrans.success, true);
  assert.equal(toddlerTrans.state.eraId, 'reign_of_empire');
  assert.equal(toddlerTrans.state.factionId, 'independent_civilian');
  assert.equal(toddlerTrans.state.currentJobId, null, 'Age 3 child must NOT be assigned imp_stormtrooper');
  assert.equal(toddlerTrans.state.careerHistory.length, 0, 'Age 3 child must NOT gain an adult careerHistory entry');
  assert.match(toddlerTrans.message, /guardian/i);

  // 2) Age-3 Force-sensitive Jedi youngling hits Order 66 and picks o66_jedi_inquisitor (minAge 16)
  const jediYoungling = {
    ...repToddler,
    factionId: 'jedi_order',
    forceSensitive: true,
    forceLevel: 25,
  };
  const younglingTrans = resolveEraTransition(
    jediYoungling,
    'guardian_follow_trans_19_bby_order_66',
    empireCatalog,
    fixedRng(0.95)
  );
  assert.equal(younglingTrans.success, true);
  assert.equal(younglingTrans.state.currentJobId, null, 'Age 3 Jedi youngling must NOT become an Inquisitor Acolyte');
  assert.equal(younglingTrans.state.careerHistory.length, 0);

  // 3) Age-10 Imperial child hits Battle of Yavin (0 BBY) and picks yav_imp_loyal (gcw_imp_tie_interceptor_pilot, minAge 18)
  const imperialChild = {
    ...createCharacter(
      empireCatalog,
      { name: 'Renn Tarkin', eraId: 'reign_of_empire', speciesId: 'human', factionId: 'galactic_empire', startingAge: 10 },
      fixedRng(0.5)
    ),
    age: 10,
    currentYear: 0,
    pendingTransitionId: 'trans_0_bby_yavin',
  };
  const yavinChildTrans = resolveEraTransition(
    imperialChild,
    'guardian_follow_trans_0_bby_yavin',
    rebellionCatalog,
    fixedRng(0.95)
  );
  assert.equal(yavinChildTrans.success, true);
  assert.equal(yavinChildTrans.state.eraId, 'age_of_rebellion');
  assert.equal(yavinChildTrans.state.currentJobId, null, 'Age 10 child must NOT become a TIE Interceptor Pilot');
  assert.equal(yavinChildTrans.state.careerHistory.length, 0);

  // 4) Human Adult (Age 19) hitting Order 66 DOES get assigned imp_stormtrooper normally
  const repAdult = {
    ...repToddler,
    age: 19,
  };
  const adultTrans = resolveEraTransition(
    repAdult,
    'o66_rep_empire',
    empireCatalog,
    fixedRng(0.95)
  );
  assert.equal(adultTrans.success, true);
  assert.equal(adultTrans.state.currentJobId, 'imp_stormtrooper');
  assert.equal(adultTrans.state.careerHistory.length, 1);

  // 4b) Non-human adult hitting Order 66 cannot be assigned human-only imp_stormtrooper
  const nonHumanCheck = evaluateTransitionJobEligibility(
    { ...repAdult, speciesId: 'twilek' },
    'imp_stormtrooper',
    empireCatalog
  );
  assert.equal(nonHumanCheck.eligible, false);
  assert.match(nonHumanCheck.reason ?? '', /Restricted to Human species/i);

  // 5) Non-Force-sensitive adult hitting Battle of Geonosis cannot be assigned cw_jedi_padawan
  const nonForceCheck = evaluateTransitionJobEligibility(
    { ...repAdult, forceSensitive: false },
    'cw_jedi_padawan',
    cwCatalog,
    cwCatalog.jobs
  );
  assert.equal(nonForceCheck.eligible, false);
  assert.match(nonForceCheck.reason ?? '', /Force Sensitivity/i);

  // 6) Special Event choice minAge gate: 13-year-old at cw_ev_04_republic_checkpoint cannot flash forged diplomatic codes (minAge 16)
  const checkpointEvent = cwCatalog.events.find((e) => e.id === 'cw_ev_04_republic_checkpoint');
  assert.ok(checkpointEvent, 'Expected cw_ev_04_republic_checkpoint in Clone Wars events');
  const bluffChoice = checkpointEvent.choices.find((c) => c.id === 'chk_bluff')!;
  const teenChar = {
    ...createCharacter(
      cwCatalog,
      { name: 'Zara Vos', eraId: 'clone_wars', factionId: 'independent_civilian', startingAge: 13 },
      fixedRng(0.5)
    ),
    age: 13,
    pendingEventId: checkpointEvent.id,
  };
  const bluffCheck = checkEventChoiceAvailable(teenChar, bluffChoice);
  assert.equal(bluffCheck.eligible, false);
  assert.match(bluffCheck.reasons.join(' '), /Requires Age 18\+/);

  const blockedChoiceRes = resolveEventChoice(teenChar, 'chk_bluff', cwCatalog, fixedRng(0.5));
  assert.equal(blockedChoiceRes.success, false, 'Engine must refuse resolving age-locked choice for minor');

  // 7) Minor hitting a branching event with jail_years gets a youth curfew warning, never adult prison
  const minorJailCatalog = {
    ...cwCatalog,
    events: [
      {
        id: 'test_minor_jail_event',
        title: 'Test Patrol Encounter',
        category: 'galactic' as const,
        min_age: 10,
        weight: 10,
        prompt: 'Patrol sweeps the square.',
        choices: [
          {
            id: 'test_bolt',
            label: 'Sprint away',
            stat_check: { stat: 'combat' as const, threshold: 99 },
            success_outcome: {
              text: 'Escaped.',
              stat_changes: {},
              credits_delta: 0,
              reputation_delta: {},
              death_chance: 0,
            },
            fail_outcome: {
              text: 'Caught by patrol.',
              stat_changes: { morale: -4 },
              credits_delta: 0,
              reputation_delta: {},
              death_chance: 0,
              jail_years: 2,
            },
          },
        ],
      },
    ],
  };
  const minorJailRes = resolveEventChoice(
    { ...teenChar, age: 12, pendingEventId: 'test_minor_jail_event' },
    'test_bolt',
    minorJailCatalog,
    fixedRng(0.95)
  );
  assert.equal(minorJailRes.success, true);
  assert.equal(minorJailRes.state.prison, null, 'Minor must NOT be incarcerated in adult prison');
  assert.equal(minorJailRes.state.chronicle[0]?.title, 'Sector Youth Curfew Warning');

  // 8) Minor cannot be assigned an adult romantic Partner in legacy event effects
  const minorRomanceCatalog = {
    ...cwCatalog,
    events: [
      {
        id: 'test_minor_romance',
        title: 'Test Promenade',
        category: 'personal' as const,
        minAge: 10,
        weight: 10,
        prompt: 'Promenade encounter.',
        choices: [
          {
            id: 'rom_choice',
            label: 'Begin romance',
            outcomeText: 'Met someone.',
            effects: {
              addRelationship: {
                name: 'Lyra Vane',
                role: 'Partner',
                species: 'Human',
                affinity: 70,
              },
            },
          },
        ],
      },
    ],
  };
  const romChoiceCheck = checkEventChoiceAvailable(
    { ...teenChar, age: 14 },
    minorRomanceCatalog.events[0].choices[0]
  );
  assert.equal(romChoiceCheck.eligible, false, 'Minor under 18 must be blocked from adult Partner choice');

  // 9) selectWeightedEvent never selects adult career or underworld events for unemployed minors
  const childForEvents = {
    ...teenChar,
    age: 14,
    currentJobId: null,
    pendingEventId: null,
  };
  const filteredPoolCatalog = {
    ...cwCatalog,
    events: [
      {
        id: 'adult_career_leak',
        title: 'Unemployed Career Leak',
        category: 'career' as const,
        min_age: 10,
        weight: 100,
        prompt: 'Adult job crisis.',
        choices: [
          { id: 'c1', label: 'Handle it', outcomeText: 'Done', effects: {} },
        ],
      },
      {
        id: 'adult_underworld_leak',
        title: 'Cartel Hit Contract',
        category: 'underworld' as const,
        min_age: 10,
        weight: 100,
        prompt: 'Underworld job.',
        choices: [
          { id: 'c1', label: 'Handle it', outcomeText: 'Done', effects: {} },
        ],
      },
    ],
  };
  const pickedForMinor = selectWeightedEvent(childForEvents, filteredPoolCatalog, fixedRng(0.5));
  assert.equal(pickedForMinor, null, 'Unemployed minor must not roll adult career or underworld events');
});

test('custom startingYear, 3 new eras, Exegol transition, randomizer year, and character visual derivation work end-to-end', async () => {
  clearEraDataCaches();
  const fetcher = createLocalFileFetcher();

  // 1) clampStartYearForEra clamps safely within era bounds
  const cwEra = BASE_CATALOG.eras.find((e) => e.id === 'clone_wars')!;
  assert.equal(clampStartYearForEra(cwEra, undefined), -22);
  assert.equal(clampStartYearForEra(cwEra, -99), -22);
  assert.equal(clampStartYearForEra(cwEra, 10), -19);
  assert.equal(clampStartYearForEra(cwEra, -21), -21);

  // 2) Creating a character in Clone Wars at 21 BBY sets currentYear = -21, marks -22 milestone as passed,
  //    and still triggers Order 66 at -19 after 2 years
  const cwCatalog = await hydrateCatalogForEra(BASE_CATALOG, 'clone_wars', { fetcher });
  let cwChar = createCharacter(
    cwCatalog,
    {
      name: 'Varek Dorn',
      eraId: 'clone_wars',
      startingYear: -21,
      speciesId: 'human',
      factionId: 'galactic_republic',
      forceSensitive: false,
      startingAge: 20,
    },
    fixedRng(0.6)
  );
  assert.equal(cwChar.currentYear, -21);
  assert.ok(cwChar.triggeredMilestones.includes('clone_wars:-22'));
  assert.ok(cwChar.triggeredTransitions.includes('trans_22_bby_geonosis'));
  assert.ok(!cwChar.triggeredTransitions.includes('trans_19_bby_order_66'));

  cwChar = ageUpYear(cwChar, cwCatalog, fixedRng(0.95)); // -20 BBY
  cwChar = { ...cwChar, pendingEventId: null };
  cwChar = ageUpYear(cwChar, cwCatalog, fixedRng(0.95)); // -19 BBY -> Order 66 triggers!
  assert.equal(cwChar.currentYear, -19);
  assert.equal(cwChar.pendingTransitionId, 'trans_19_bby_order_66');

  // 3) All 3 new eras hydrate cleanly and support character creation + aging
  for (const newEraId of ['dawn_of_jedi', 'mandalorian_wars', 'new_jedi_order']) {
    const eraCatalog = await hydrateCatalogForEra(BASE_CATALOG, newEraId, { fetcher });
    const eraDef = eraCatalog.eras.find((e) => e.id === newEraId)!;
    const midYear = Math.round((eraDef.startYear + eraDef.endYear) / 2);
    const char = createCharacter(
      eraCatalog,
      {
        name: 'Talia Sol',
        eraId: newEraId,
        startingYear: midYear,
        factionId: eraDef.defaultFactionId,
        forceSensitive: true,
        startingAge: 18,
      },
      fixedRng(0.7)
    );
    assert.equal(char.eraId, newEraId);
    assert.equal(char.currentYear, midYear);
    const aged = ageUpYear(char, eraCatalog, fixedRng(0.95));
    assert.equal(aged.currentYear, midYear + 1);
  }

  // 4) Rise of First Order transitions into New Jedi Order at 36 ABY (Battle of Exegol)
  const foCatalog = await hydrateCatalogForEra(BASE_CATALOG, 'rise_of_first_order', { fetcher });
  let foChar = createCharacter(
    foCatalog,
    {
      name: 'Nadia Kryze',
      eraId: 'rise_of_first_order',
      startingYear: 35,
      factionId: 'resistance',
      forceSensitive: false,
      startingAge: 22,
    },
    fixedRng(0.8)
  );
  assert.equal(foChar.currentYear, 35);
  foChar = ageUpYear(foChar, foCatalog, fixedRng(0.95));
  assert.equal(foChar.currentYear, 36);
  assert.equal(foChar.pendingTransitionId, 'trans_36_aby_exegol');

  // 5) Character randomizer produces a startingYear inside the chosen era's bounds
  const setup = generateRandomCharacterSetup(BASE_CATALOG, { eraId: 'clone_wars' }, fixedRng(0.42));
  const chosenEra = BASE_CATALOG.eras.find((e) => e.id === setup.eraId)!;
  assert.ok(
    setup.startingYear >= Math.min(chosenEra.startYear, chosenEra.endYear) &&
      setup.startingYear <= Math.max(chosenEra.startYear, chosenEra.endYear),
    `Random startingYear ${setup.startingYear} must fall inside ${chosenEra.id} bounds`
  );

  // 6) deriveCharacterVisual produces deterministic, species- and attire-specific profiles
  const twilekJediA = deriveCharacterVisual({
    name: 'Aayla Secura',
    speciesId: 'twilek',
    factionId: 'jedi_order',
    age: 26,
    forceSensitive: true,
    forceAlignment: 60,
  });
  const twilekJediB = deriveCharacterVisual({
    name: 'Aayla Secura',
    speciesId: 'twilek',
    factionId: 'jedi_order',
    age: 26,
    forceSensitive: true,
    forceAlignment: 60,
  });
  assert.deepEqual(twilekJediA, twilekJediB, 'Portrait visual derivation must be deterministic');
  assert.equal(twilekJediA.headFeature, 'twilek_lekku');
  assert.equal(twilekJediA.attireStyle, 'jedi_robe');
  assert.equal(twilekJediA.forceAuraColor, '#4EA8DE');

  const adultMando = deriveCharacterVisual({
    name: 'Din Ordo',
    speciesId: 'human',
    factionId: 'mandalorians',
    age: 28,
  });
  assert.equal(adultMando.attireStyle, 'mandalorian_armor');
  assert.equal(adultMando.wearsMandoHelmet, true);

  const previewMando = deriveCharacterVisual({
    name: 'Din Ordo',
    speciesId: 'chiss',
    factionId: 'mandalorians',
    age: 28,
    showFaceInPreview: true,
  });
  assert.equal(previewMando.headFeature, 'chiss_hair');
  assert.equal(previewMando.wearsMandoHelmet, false, 'Creator preview must keep species face visible');
});


test('Job applications are restricted to current tier or lower; higher tiers require promotion', async () => {
  clearEraDataCaches();
  const fetcher = createLocalFileFetcher();
  const cwCatalog = await hydrateCatalogForEra(BASE_CATALOG, 'clone_wars', { fetcher });

  let char = createCharacter(
    cwCatalog,
    {
      name: 'Kaelen Voss',
      eraId: 'clone_wars',
      speciesId: 'human',
      factionId: 'galactic_republic',
      startingAge: 24,
    },
    fixedRng(0.5)
  );
  char.stats.intellect = 90;
  char.stats.combat = 90;
  char.stats.charisma = 90;
  char.factionRep.galactic_republic = 90;

  assert.equal(getCharacterCareerTier(char, cwCatalog), 1);

  // Cannot apply directly to a Tier 3 role while at Tier 1
  const blockedHigher = applyForJob(char, 'cw_rep_galactic_senator', cwCatalog);
  assert.equal(blockedHigher.success, false);
  assert.match(blockedHigher.message, /promotion/i);

  // Can apply to a Tier 1 role
  const tier1Hire = applyForJob(char, 'cw_rep_senate_aide', cwCatalog);
  assert.equal(tier1Hire.success, true, tier1Hire.message);
  char = tier1Hire.state;
  assert.equal(getCharacterCareerTier(char, cwCatalog), 1);

  // Promote from Tier 1 (Senate Aide) -> Tier 2 (Junior Representative)
  char=doCareerOperation(withFixtureTenure(char,4),cwCatalog);
  const promoRes = promoteCharacter(char, cwCatalog);
  assert.equal(promoRes.success, true, promoRes.message);
  char = promoRes.state;
  assert.ok(getCharacterCareerTier(char, cwCatalog) >= 2);

  // Now eligible to apply laterally to another Tier 2 or Tier 1 job, but still blocked from Tier 3+
  const tier3Job = cwCatalog.jobs.find(
    (j) => j.era.includes('clone_wars') && j.faction === 'galactic_republic' && j.rankTier === 3
  );
  if (tier3Job && getCharacterCareerTier(char, cwCatalog) < 3) {
    const stillBlocked = checkJobEligibility(char, tier3Job, cwCatalog);
    assert.equal(stillBlocked.eligible, false);
    assert.ok(stillBlocked.reasons.some((r) => /promotion/i.test(r)));
  }

  const tier1Lateral = applyForJob(char, 'cw_rep_senate_page', cwCatalog);
  assert.equal(tier1Lateral.success, true, tier1Lateral.message);
});

test('Retirement requires age 60+ or 25+ years service, pays annual pension, and ends cleanly on return to duty', async () => {
  clearEraDataCaches();
  const fetcher = createLocalFileFetcher();
  const cwCatalog = await hydrateCatalogForEra(BASE_CATALOG, 'clone_wars', { fetcher });

  let vet = createCharacter(
    cwCatalog,
    {
      name: 'Orson Vance',
      eraId: 'clone_wars',
      speciesId: 'human',
      factionId: 'galactic_republic',
      startingAge: 25,
    },
    fixedRng(0.5)
  );
  vet.stats.intellect = 80;
  vet.stats.charisma = 80;
  vet.factionRep.galactic_republic = 60;
  vet = applyForJob(vet, 'cw_rep_senate_aide', cwCatalog).state;

  // Too young & too few years served
  const earlyCheck = checkRetirementEligibility(vet, cwCatalog);
  assert.equal(earlyCheck.eligible, false);

  // Still ineligible at Age 55 with 10 years served
  vet.age = 55;
  vet.yearsInCurrentJob = 10;
  vet.careerHistory[vet.careerHistory.length - 1].yearsServed = 10;
  assert.equal(checkRetirementEligibility(vet, cwCatalog).eligible, false);

  // Eligible with 25+ years served even under Age 60
  vet.careerHistory[vet.careerHistory.length - 1].yearsServed = 25;
  assert.equal(checkRetirementEligibility(vet, cwCatalog).eligible, true);

  // Eligible at Age 60+
  vet.age = 60;
  vet.yearsInCurrentJob = 10;
  vet.careerHistory[vet.careerHistory.length - 1].yearsServed = 10;
  const readyCheck = checkRetirementEligibility(vet, cwCatalog);
  assert.equal(readyCheck.eligible, true, readyCheck.reasons.join(', '));
  assert.ok(readyCheck.estimatedAnnualPension > 0);

  const creditsBefore = vet.credits;
  const retired = retireFromCareer(vet, cwCatalog);
  assert.equal(retired.success, true, retired.message);
  assert.equal(retired.state.currentJobId, null);
  assert.ok(retired.state.retirement !== null);
  assert.equal(getAnnualPensionTotal(retired.state), retired.annualPension);
  assert.equal(retired.state.credits, creditsBefore + retired.retirementBonus);

  // Annual pension is paid during ageUpYear
  const preAgeCredits = retired.state.credits;
  const aged = ageUpYear(
    { ...retired.state, currentYear: -21, pendingEventId: null, pendingTransitionId: null, pendingCareerMilestoneId: null },
    cwCatalog,
    fixedRng(0.99)
  );
  assert.ok(aged.credits > preAgeCredits - 2000, 'Pension should offset living costs and contribute income');

  // Returning to active duty clears retirement & stops pension
  const unretired = endRetirement(aged);
  assert.equal(unretired.retirement, null);
  assert.equal(getAnnualPensionTotal(unretired), 0);
});

test('v2.0 Expanded systems: Academies, Pets, Galactic Exchange, Resale, Notoriety, Prison, Endgame Projects & Ribbons', async () => {
  clearEraDataCaches();
  const fetcher = createLocalFileFetcher();
  const cwCatalog = await hydrateCatalogForEra(BASE_CATALOG, 'clone_wars', { fetcher });

  let char = createCharacter(
    cwCatalog,
    {
      name: 'Vesper Antilles',
      eraId: 'clone_wars',
      speciesId: 'human',
      factionId: 'galactic_republic',
      forceSensitive: true,
      startingAge: 26,
      startingYear: -22,
    },
    fixedRng(0.5)
  );
  char.credits = 500000;
  char.highestRankTier = 5;

  // 1. Academy Enrollment & Graduation
  const firstEdu = cwCatalog.life.educationPrograms![0];
  const enrolled = enrollEducation(char, firstEdu.id, cwCatalog);
  assert.equal(enrolled.success, true, enrolled.message);
  char = enrolled.state;
  assert.equal(char.activeEducation?.programId, firstEdu.id);
  for (let i = 0; i < firstEdu.years; i++) {
    const before = char;
    // Advance the real calendar alongside age. Resetting currentYear every turn
    // fabricated completed years that a canonical tuition receipt must reject.
    char = ageUpYear(
      { ...char, pendingEventId: null, pendingTransitionId: null, pendingCareerMilestoneId: null },
      cwCatalog,
      fixedRng(0.99)
    );
    assert.equal(char.currentYear, before.currentYear + 1);
    assert.equal(char.age, before.age + 1);
    if (i < firstEdu.years - 1) assert.equal(char.activeEducation?.yearsRemaining, firstEdu.years - i - 1);
  }
  assert.equal(char.activeEducation, null);
  assert.ok((char.completedEducationIds ?? []).includes(firstEdu.id));
  assert.ok(getEducationSalaryMultiplier(char, cwCatalog) > 1);

  // 2. Pets Adoption & Interaction
  const firstPet = cwCatalog.life.pets![0];
  const petRes = adoptPet(char, firstPet.id, cwCatalog, 'BD-Scout');
  assert.equal(petRes.success, true, petRes.message);
  char = petRes.state;
  assert.equal((char.ownedPets ?? []).length, 1);
  const playRes = interactWithPet(char, char.ownedPets![0].id, 'train');
  assert.equal(playRes.success, true);
  char = playRes.state;

  // 3. Galactic Exchange Buy & Sell
  const securities = cwCatalog.life.galacticMarket!;
  assert.ok(securities.length >= 3);
  for (let i = 0; i < 3; i++) {
    const buy = buyMarketAsset(char, securities[i].id, 2, cwCatalog);
    assert.equal(buy.success, true, buy.message);
    char = buy.state;
  }
  assert.ok((char.unlockedRibbonIds ?? []).includes('rib_market_shark'));
  const sellStock = sellMarketAsset(char, securities[0].id, 1, cwCatalog);
  assert.equal(sellStock.success, true);
  char = sellStock.state;
  assert.ok(getMarketPrice(char, securities[0]) > 0);

  // 4. Asset Purchase & Resale
  const nonStarter = cwCatalog.life.assets.find((a) => a.price > 0 && a.price <= 50000)!;
  char.ownedAssetIds = [...char.ownedAssetIds, nonStarter.id];
  const sold = sellAsset(char, nonStarter.id, cwCatalog);
  assert.equal(sold.success, true);
  assert.equal(sold.salePrice, Math.round(nonStarter.price * 0.72));
  char = sold.state;
  assert.ok(!char.ownedAssetIds.includes(nonStarter.id));

  // 5. Relationship Deep Interactions & Charity/Memoirs
  char.relationships = [
    { id: 'rel_1', name: 'Talia Kryze', role: 'Partner', species: 'Human', affinity: 60 },
  ];
  const giftRes = interactWithRelationship(char, 'rel_1', 'gift');
  assert.equal(giftRes.success, true);
  char = giftRes.state;
  assert.equal(char.relationships[0].affinity, 76);

  char.age = 38;
  const memoirs = publishHoloMemoirs(char);
  assert.equal(memoirs.success, true);
  char = memoirs.state;
  const charity = donateGalacticCharity(char, 10000);
  assert.equal(charity.success, true);
  char = charity.state;

  // 6. Endgame Megastructure & Legacy Score
  const proj = cwCatalog.life.endgameProjects!.find((p) => p.minRankTier <= 5 && !p.requiresForceSensitive)!;
  const endRes = fundEndgameProject(char, proj.id, cwCatalog);
  assert.equal(endRes.success, true, endRes.message);
  char = endRes.state;
  assert.ok((char.ownedEndgameProjectIds ?? []).includes(proj.id));
  assert.ok(getLegacyScore(char, cwCatalog) > 0);

  // 7. Crime Notoriety, Laundering & Prison Actions
  assert.equal(getCrimeRankLabel(95), 'Galactic Kingpin');
  char.stats.charisma = 90;
  char.stats.combat = 90;
  char.stats.intellect = 90;
  const crime = cwCatalog.crimes[0];
  const crimeWin = commitCrimeSidegig(char, crime.id, cwCatalog, 20, fixedRng(0.1));
  assert.equal(crimeWin.success, true);
  char = crimeWin.state;
  assert.ok((char.crimeNotoriety ?? 0) > 0);
  const laundered = launderCredits(char, fixedRng(0.1));
  assert.equal(laundered.success, true);
  char = laundered.state;

  char.prison = {
    facilityName: 'Republic Judiciary Detention',
    rulingFactionId: 'galactic_republic',
    yearsRemaining: 4,
    totalSentence: 4,
    securityLevel: 50,
    crimeReason: 'Test',
    escapeAttempts: 0,
  };
  char.actionsRemaining = 3;
  const gangRes = joinPrisonGang(char, 'Black Sun');
  assert.equal(gangRes.success, true);
  const riotRes = startPrisonRiot(gangRes.state, fixedRng(0.05));
  assert.equal(riotRes.success, true);
  assert.equal(riotRes.state.prison, null);

  // Verify Ribbons evaluate cleanly
  const ribs = evaluateLifeRibbons(riotRes.state, cwCatalog);
  assert.ok(ribs.unlockedRibbonIds.length >= 2);
  void bribePrisonGuard;
  void hirePrisonLawyer;
  void prisonYardWorkout;
});

test('Galactic Codex lore covers all eras, core factions/planets, and filters cleanly by character context and search query', async () => {
  clearEraDataCaches();
  const fetcher = createLocalFileFetcher();
  const cwCatalog = await hydrateCatalogForEra(BASE_CATALOG, 'clone_wars', { fetcher });

  const allLore = getAllLoreEntries(cwCatalog);
  assert.ok(allLore.length >= 120, `Expected at least 120 lore entries, got ${allLore.length}`);

  // Unique IDs and all 8 lore categories populated
  const loreIds = new Set(allLore.map((entry) => entry.id));
  assert.equal(loreIds.size, allLore.length, 'All lore entry IDs must be unique');
  const expectedCategories = [
    'eras',
    'battles_legends',
    'factions',
    'worlds',
    'force_traditions',
    'species_tech',
    'galactic_society',
    'underworld',
  ] as const;
  for (const cat of expectedCategories) {
    const count = allLore.filter((entry) => entry.category === cat).length;
    assert.ok(count >= 4, `Expected at least 4 entries in category ${cat}, got ${count}`);
  }

  // Every era has an era overview + at least 1 battles_legends entry
  for (const era of cwCatalog.eras) {
    const eraLore = getLoreForEra(era.id, cwCatalog);
    assert.ok(eraLore.length >= 2, `Expected >= 2 lore entries for era ${era.id}, got ${eraLore.length}`);
    assert.ok(
      eraLore.some((e) => e.category === 'eras'),
      `Missing eras overview entry for ${era.id}`
    );
    assert.ok(
      eraLore.some((e) => e.category === 'battles_legends'),
      `Missing battles_legends entry for ${era.id}`
    );
  }

  // 100% planetary coverage: all 178 charted worlds across 9 canonical regions have a dedicated 'worlds' dossier sorted first
  assert.equal(cwCatalog.planets.length, 178, 'Expected 178 charted worlds');
  const regionsSeen = new Set(cwCatalog.planets.map((p) => p.region));
  for (const reg of ['Deep Core', 'Core Worlds', 'Colonies', 'Inner Rim', 'Expansion Region', 'Mid Rim', 'Outer Rim', 'Wild Space', 'Unknown Regions']) {
    assert.ok(regionsSeen.has(reg), `Expected region coverage for ${reg}`);
  }
  for (const planet of cwCatalog.planets) {
    const pLore = getLoreForPlanet(planet.id, cwCatalog);
    assert.ok(pLore.length >= 1, `Missing planetary lore for ${planet.id}`);
    assert.equal(
      pLore[0].category,
      'worlds',
      `Expected dedicated worlds dossier first for ${planet.id}, got ${pLore[0].category} (${pLore[0].id})`
    );
  }

  // All factions have lore coverage
  for (const faction of cwCatalog.factions) {
    const fLore = getLoreForFaction(faction.id, cwCatalog);
    assert.ok(fLore.length >= 1, `Missing lore entry for faction ${faction.id}`);
  }

  // All 15 playable species across eras have dedicated species lore
  const playableSpecies = new Set<string>();
  for (const era of cwCatalog.eras) {
    for (const sp of era.speciesPool) {
      playableSpecies.add(sp.id);
    }
  }
  assert.ok(playableSpecies.size >= 15, `Expected at least 15 playable species, got ${playableSpecies.size}`);
  for (const sp of playableSpecies) {
    const spLore = getLoreForSpecies(sp, cwCatalog);
    assert.ok(spLore.length >= 1, `Missing species lore for ${sp}`);
  }

  // Character relevance scoring prioritizes matching era/faction/planet/species + Force & underworld triggers
  const jedi = createCharacter(
    cwCatalog,
    {
      name: 'Obi-Wan',
      eraId: 'clone_wars',
      speciesId: 'human',
      factionId: 'jedi_order',
      forceSensitive: true,
      startingAge: 28,
    },
    fixedRng(0.5)
  );
  jedi.currentPlanetId = 'coruscant';
  const relevant = getRelevantLoreEntries(jedi, cwCatalog);
  assert.ok(relevant.length >= 6);
  assert.ok(isLoreRelevantToCharacter(relevant[0], jedi));
  assert.ok(
    relevant.some((e) => e.category === 'force_traditions'),
    'Force-sensitive character should receive Force tradition lore'
  );
  assert.ok(
    relevant.some((e) => e.category === 'battles_legends'),
    'Character should receive era-relevant battles & legends lore'
  );

  // Contextual Event lore resolver matches Force and Underworld events accurately
  const forceEventLore = getLoreForEvent(
    {
      id: 'test_force_event',
      title: 'Sith Holocron Whispers on Korriban',
      category: 'force',
      weight: 10,
      prompt: 'An ancient Sith holocron pulses beneath the Valley of the Dark Lords.',
      choices: [],
    },
    jedi,
    cwCatalog
  );
  assert.ok(forceEventLore, 'Expected contextual lore for Force event');
  assert.ok(
    forceEventLore.category === 'force_traditions' || (forceEventLore.planetIds ?? []).includes('korriban'),
    `Unexpected Force event lore match: ${forceEventLore.id}`
  );

  const underworldEventLore = getLoreForEvent(
    {
      id: 'test_underworld_event',
      title: 'Pyke Spice Shipment Through Kessel',
      category: 'underworld',
      weight: 10,
      prompt: 'A Pyke Syndicate courier offers double pay to run coaxium and spice past patrols.',
      choices: [],
    },
    jedi,
    cwCatalog
  );
  assert.ok(underworldEventLore, 'Expected contextual lore for Pyke/Kessel event');
  assert.ok(
    underworldEventLore.category === 'underworld' || (underworldEventLore.planetIds ?? []).includes('kessel'),
    `Unexpected underworld event lore match: ${underworldEventLore.id}`
  );

  // Contextual Chronicle lore resolver matches specific archive topics and ignores generic filler
  const chronicleHit = getLoreForChronicleEntry(
    {
      id: 'chron_mustafar',
      year: -19,
      age: 29,
      title: 'Duel on Mustafar',
      body: 'Ash storms engulfed the lava refineries of Mustafar as a Sith Lord ignited a crimson blade.',
      type: 'milestone',
    },
    jedi,
    cwCatalog
  );
  assert.ok(chronicleHit, 'Expected contextual lore match for Mustafar chronicle entry');
  assert.ok(
    (chronicleHit.planetIds ?? []).includes('mustafar') || chronicleHit.id.includes('mustafar'),
    `Expected Mustafar lore match, got ${chronicleHit.id}`
  );

  const genericMiss = getLoreForChronicleEntry(
    {
      id: 'chron_generic',
      year: -20,
      age: 28,
      title: 'Quiet Afternoon',
      body: 'You rested indoors and organized personal notes.',
      type: 'life',
    },
    jedi,
    cwCatalog
  );
  assert.equal(genericMiss, null, 'Mundane generic chronicle entry should not force an irrelevant archive match');

  // Category & search query filtering across new and existing categories
  const hyperdriveHits = filterLoreEntries(cwCatalog, {
    category: 'galactic_society',
    query: 'hyperdrive',
    state: jedi,
  });
  assert.ok(hyperdriveHits.length >= 1, 'Expected hyperdrive search hit under galactic_society');
  const beskarHits = filterLoreEntries(cwCatalog, {
    category: 'species_tech',
    query: 'beskar',
    state: jedi,
  });
  assert.ok(beskarHits.length >= 1, 'Expected beskar search hit under species_tech');
  const excludedHits = filterLoreEntries(cwCatalog, {
    category: 'underworld',
    query: 'hyperdrive',
    state: jedi,
  });
  assert.equal(excludedHits.length, 0, 'Category filter must exclude non-matching categories');
});

test('Expanded life-sim mechanics: 18 Character Origins, Minigame Mastery stats, Annual Economy Breakdown, Turn Advisor, Med-Bay & 29 minigame types', async () => {
  clearEraDataCaches();
  const fetcher = createLocalFileFetcher();
  const cwCatalog = await hydrateCatalogForEra(BASE_CATALOG, 'clone_wars', { fetcher });

  // 1. Validate 25 fun minigames & 29 distinct minigame types across catalog
  assert.equal(cwCatalog.minigames.funMinigames.length, 25);
  const allMinigameTypes = new Set<string>();
  for (const fg of cwCatalog.minigames.funMinigames) {
    allMinigameTypes.add(fg.type);
  }
  for (const arch of Object.values(cwCatalog.minigames.jobArchetypes)) {
    assert.equal(arch.length, 7);
    for (const jmg of arch) {
      allMinigameTypes.add(jmg.type);
    }
  }
  assert.equal(allMinigameTypes.size, 29, `Expected 29 distinct minigame types, got ${allMinigameTypes.size}`);
  assert.ok(allMinigameTypes.has('cantina_pazaak'));
  assert.ok(allMinigameTypes.has('quickdraw_duel'));
  assert.ok(allMinigameTypes.has('turret_defense'));
  assert.ok(allMinigameTypes.has('beskar_forging'));
  assert.ok(allMinigameTypes.has('tactical_skirmish'));
  assert.ok(allMinigameTypes.has('laser_vault_heist'));
  assert.ok(allMinigameTypes.has('trade_arbitrage'));
  assert.ok(allMinigameTypes.has('kyber_resonance'));
  assert.ok(allMinigameTypes.has('tractor_escape'));
  assert.ok(allMinigameTypes.has('astromech_circuit'));
  assert.ok(allMinigameTypes.has('bounty_tracking'));
  assert.ok(allMinigameTypes.has('shield_frequency_defense'));
  assert.ok(allMinigameTypes.has('holocron_alchemy'));
  assert.ok(allMinigameTypes.has('trench_torpedo_run'));
  assert.ok(allMinigameTypes.has('hyperwave_intercept'));
  assert.ok(allMinigameTypes.has('imperial_code_cylinder'));
  assert.ok(allMinigameTypes.has('carbonite_calibration'));

  // 2. Origin traits & character creator setup randomization
  const origins = getOriginTraits();
  assert.equal(origins.length, 18);
  const foundling = createCharacter(
    cwCatalog,
    {
      name: 'Din Grogu',
      eraId: 'clone_wars',
      speciesId: 'human',
      factionId: 'mandalorians',
      originId: 'mandalorian_foundling',
      startingAge: 20,
    },
    fixedRng(0.5)
  );
  assert.equal(foundling.originId, 'mandalorian_foundling');
  assert.equal(foundling.originName, 'Clan Foundling');
  assert.ok(foundling.credits > 1000, 'Origin starting credits must be added');
  assert.equal(foundling.minigameStats?.played, 0);

  const randomSetup = generateRandomCharacterSetup(cwCatalog, { originId: 'core_aristocrat' }, fixedRng(0.5));
  assert.ok(origins.some((o) => o.id === randomSetup.originId));

  // 3. Minigame Mastery (score >= 90) records masteries & grants +2 bonus stats without mutating base rewardCredits
  const pazaak = cwCatalog.minigames.funMinigames.find((m) => m.id === 'fun_cantina_pazaak')!;
  assert.ok(pazaak);
  const creditsBefore = foundling.credits;
  const masteryRes = applyMinigameOutcome(
    foundling,
    { mode: 'fun', id: pazaak.id, title: pazaak.name, won: true, score: 95 },
    cwCatalog
  );
  assert.equal(masteryRes.success, true);
  assert.equal(masteryRes.state.credits, creditsBefore + pazaak.rewardCredits - pazaak.cost);
  assert.equal(masteryRes.state.minigameStats?.played, 1);
  assert.equal(masteryRes.state.minigameStats?.won, 1);
  assert.equal(masteryRes.state.minigameStats?.masteries, 1);
  assert.equal(masteryRes.state.minigameStats?.bestScoreByType?.cantina_pazaak, 95);

  // 4. Annual Economy Breakdown matches ageUpYear math cleanly
  const breakdown = getAnnualEconomyBreakdown(masteryRes.state, cwCatalog);
  assert.equal(typeof breakdown.net, 'number');
  assert.ok(breakdown.livingCost > 0);

  // 5. Turn Advisor prioritizes Critical Trauma over unassigned job
  const injured = {
    ...masteryRes.state,
    stats: { ...masteryRes.state.stats, health: 32 },
  };
  const criticalHint = getTurnAdvisorHint(injured, cwCatalog);
  assert.ok(criticalHint);
  assert.equal(criticalHint?.tone, 'red');

  // 6. Emergency Med-Bay recovery restores +24 HP for MEDBAY_PATCH_COST
  const medRes = treatWoundsMedbay(injured, cwCatalog);
  assert.equal(medRes.success, true);
  assert.equal(medRes.state.stats.health, 56);
  assert.equal(medRes.state.credits, injured.credits - MEDBAY_PATCH_COST);
  assert.equal(medRes.state.actionsRemaining, injured.actionsRemaining - 1);
});

test('Crime side gigs never assign Force minigames', () => {
  for (const crime of BASE_CATALOG.crimes) {
    assert.equal(
      FORCE_GAMES.has(crime.minigameType),
      false,
      `Crime sidegig ${crime.id} (${crime.name}) must not assign Force minigame ${crime.minigameType}`
    );
  }
});

test('Active Career Operations, harder Duty Merit/Tenure gates, expanded Life catalog (80 assets, 28 crimes, 18 pets, 16 stocks, 20 endgame, 31 ribbons), and O(1) WeakMap lookups', async () => {
  clearEraDataCaches();
  const fetcher = createLocalFileFetcher();
  const cwCatalog = await hydrateCatalogForEra(BASE_CATALOG, 'clone_wars', { fetcher });
  const {
    getAvailableJobOperations,
    executeJobOperation,
    getCareerStandingLabel,
    evaluateLifeRibbons,
    getJobsForEra,
    getJobById,
  } = await import('./engine');

  // 1. Expanded Life & Crime catalog counts
  assert.equal(cwCatalog.life.assets.length, 130);
  assert.equal(cwCatalog.crimes.length, 28);
  assert.equal(cwCatalog.life.pets?.length, 18);
  assert.equal(cwCatalog.life.galacticMarket?.length, 16);
  assert.equal(cwCatalog.life.endgameProjects?.length, 32);
  assert.equal(cwCatalog.life.ribbons?.length, 55);

  // 2. Promotion blocks when Duty Merit or Tenure is insufficient for Tier 3
  let officer = createCharacter(
    cwCatalog,
    { name: 'Tarkin', eraId: 'clone_wars', factionId: 'galactic_republic', startingAge: 32 },
    fixedRng(0.5)
  );
  officer.stats.intellect = 88;
  officer.stats.charisma = 88;
  if (officer.statProfile) {
    officer.statProfile = {
      ...officer.statProfile,
      caps: { ...officer.statProfile.caps, intellect: 100, combat: 100, charisma: 100, forceLevel: 100 },
    };
  }
  officer.factionRep.galactic_republic = 90;
  officer.highestRankTier = 2;
  const applyRes = applyForJob(withPreviouslyHeldJob(officer,cwCatalog.jobs.find(j=>j.id==='cw_rep_junior_representative')!), 'cw_rep_junior_representative', cwCatalog);
  assert.equal(applyRes.success, true, applyRes.message);
  officer = applyRes.state;
  officer=withFixtureTenure(officer,6);
  officer.promotionMerit = 0;

  const blockedNoMerit = checkPromotionEligibility(officer, cwCatalog);
  assert.equal(blockedNoMerit.eligible, false, 'Tier 3 must block with 0 Duty Merit');
  assert.ok(blockedNoMerit.reasons.some((r) => r.includes('Duty Merit')));

  // 3. Active Job Operations grant credits, merit, rep, and stats
  const ops = getAvailableJobOperations(officer, cwCatalog);
  assert.equal(ops.length, 3);
  assert.deepEqual(ops.map((o) => o.riskTier), ['routine', 'tactical', 'high_stakes']);
  const creditsBefore = officer.credits;
  const opRes = executeJobOperation(officer, ops[2].id, cwCatalog, fixedRng(0.1));
  assert.equal(opRes.success, true);
  assert.equal(opRes.passed, true);
  assert.ok(opRes.state.credits > creditsBefore);
  assert.ok((opRes.state.promotionMerit ?? 0) >= 36);
  assert.equal(opRes.state.actionsRemaining, officer.actionsRemaining - 1);

  const standing = getCareerStandingLabel(opRes.state.promotionMerit ?? 0, opRes.state.yearsInCurrentJob);
  assert.ok(standing.label.length > 0);

  // Now officer has 36 Merit (>= 20 required) & 6 yrs served -> Tier 3 promotion succeeds
  const afterOpPromo = checkPromotionEligibility(opRes.state, cwCatalog);
  assert.equal(afterOpPromo.eligible, true, afterOpPromo.reasons.join(', '));

  // 4. Expanded Ribbons unlock on billionaire wealth, collector count, mythic tier, and mega architect
  const legendState = {
    ...opRes.state,
    peakCredits: 2000000,
    highestRankTier: 12,
    ownedAssetIds: cwCatalog.life.assets.slice(0, 12).map((a) => a.id),
    ownedEndgameProjectIds: cwCatalog.life.endgameProjects!.slice(0, 5).map((p) => p.id),
  };
  const ribbonRes = evaluateLifeRibbons(legendState, cwCatalog);
  assert.ok(ribbonRes.unlockedRibbonIds.includes('rib_galactic_billionaire'));
  assert.ok(ribbonRes.unlockedRibbonIds.includes('rib_grand_collector'));
  assert.ok(ribbonRes.unlockedRibbonIds.includes('rib_mythic_ascendant'));
  assert.ok(ribbonRes.unlockedRibbonIds.includes('rib_mega_architect'));

  // 5. WeakMap catalog index invalidates cleanly if catalog.jobs array changes
  const testCatalog = { ...cwCatalog, jobs: [...cwCatalog.jobs] };
  assert.equal(getJobsForEra(testCatalog, 'clone_wars').length, ERA_JOB_COUNTS.clone_wars);
  testCatalog.jobs.push({
    ...cwCatalog.jobs[0],
    id: 'cw_test_synthetic_job',
    title: 'Synthetic Validator',
  });
  assert.equal(getJobsForEra(testCatalog, 'clone_wars').length, ERA_JOB_COUNTS.clone_wars + 1);
  assert.equal(getJobById(testCatalog, 'cw_test_synthetic_job')?.title, 'Synthetic Validator');
});

test('Late Republic era spans 49 BBY to 22 BBY (30-18 years before 19 BBY), hydrates careers & events, and transitions cleanly into Clone Wars', async () => {
  clearEraDataCaches();
  const fetcher = createLocalFileFetcher();
  const lrCatalog = await hydrateCatalogForEra(BASE_CATALOG, 'late_republic', { fetcher });

  const lrEra = lrCatalog.eras.find((e) => e.id === 'late_republic');
  assert.ok(lrEra, 'Expected late_republic era in catalog');
  assert.equal(lrEra.name, 'The Late Republic');
  assert.equal(lrEra.startYear, -49, 'Should start 30 years before 19 BBY (49 BBY)');
  assert.equal(lrEra.endYear, -22, 'Should span through 37 BBY (18 years before 19 BBY) up to 22 BBY');
  assert.equal(lrEra.nextEraId, 'clone_wars');
  assert.equal(lrCatalog.jobs.length, ERA_JOB_COUNTS.late_republic);
  assert.equal(lrCatalog.events.length, 29);

  // Starting at default 49 BBY (30 years before 19 BBY)
  const char49 = createCharacter(lrCatalog, {
    name: 'Valen Korr',
    eraId: 'late_republic',
    factionId: 'galactic_republic',
    startingAge: 18,
  });
  assert.equal(char49.currentYear, -49);
  assert.equal(char49.eraId, 'late_republic');

  // Starting at 37 BBY (18 years before 19 BBY)
  const char37 = createCharacter(lrCatalog, {
    name: 'Sera Vane',
    eraId: 'late_republic',
    factionId: 'jedi_order',
    startingAge: 18,
    startingYear: -37,
    forceSensitive: true,
  });
  assert.equal(char37.currentYear, -37);
  assert.equal(char37.eraId, 'late_republic');

  // Aging from 23 BBY (-23) to 22 BBY (-22) triggers Battle of Geonosis transition into Clone Wars
  const preGeonosis = {
    ...char49,
    currentYear: -23,
    pendingEventId: null,
    pendingTransitionId: null,
    pendingCareerMilestoneId: null,
    triggeredTransitions: [],
  };
  const atGeonosis = ageUpYear(preGeonosis, lrCatalog, fixedRng(0.95));
  assert.equal(atGeonosis.currentYear, -22);
  assert.equal(atGeonosis.pendingTransitionId, 'trans_22_bby_geonosis');
});

test('Era Transition Continuity: Republic Officer & Senator preserve rank tier, specialty track, tenure, and promotion merit when transitioning to the Galactic Empire', async () => {
  clearEraDataCaches();
  const fetcher = createLocalFileFetcher();
  const cwCatalog = await hydrateCatalogForEra(BASE_CATALOG, 'clone_wars', { fetcher });
  const empCatalog = await hydrateCatalogForEra(BASE_CATALOG, 'reign_of_empire', { fetcher });

  // Find a Tier 7 Republic military officer and Tier 7 Republic political official in clone_wars
  const repMilTier7 = cwCatalog.jobs.find(
    (j) =>
      j.faction === 'galactic_republic' &&
      j.rankTier === 7 &&
      classifyCareerAuthorityTrack(j).trackCategory === 'military'
  );
  assert.ok(repMilTier7, 'Expected a Tier 7 Republic military job in clone_wars');

  let officer = createCharacter(
    cwCatalog,
    {
      name: 'Cassian Vane',
      eraId: 'clone_wars',
      speciesId: 'human',
      factionId: 'galactic_republic',
      startingAge: 34,
    },
    fixedRng(0.5)
  );
  officer = {
    ...officer,
    currentYear: -19,
    currentJobId: repMilTier7.id,
    highestRankTier: 7,
    yearsInCurrentJob: 6,
    promotionMerit: 72,
    pendingTransitionId: 'trans_19_bby_order_66',
    careerHistory: [
      {
        jobId: repMilTier7.id,
        title: repMilTier7.title,
        factionId: 'galactic_republic',
        rankTier: 7,
        startYear: -25,
        endYear: null,
        yearsServed: 6,
      },
    ],
  };

  // Preview via resolveTransitionContinuationJob
  const preview = resolveTransitionContinuationJob(
    officer,
    'imp_stormtrooper',
    'galactic_empire',
    empCatalog,
    empCatalog.jobs,
    'reign_of_empire'
  );
  assert.equal(preview.eligible, true);
  assert.ok(preview.job, 'Expected a matched destination Imperial job');
  assert.equal(preview.job.faction, 'galactic_empire');
  assert.equal(preview.job.rankTier, 7, 'Must keep Tier 7 rank in the Empire');
  assert.equal(
    classifyCareerAuthorityTrack(preview.job).trackCategory,
    'military',
    'Must stay in the military specialty track'
  );
  assert.equal(preview.preservedTenureYears, 6);
  assert.equal(preview.preservedPromotionMerit, 72);

  // Execute transition (Republic -> Empire via o66_rep_empire)
  const resolved = resolveEraTransition(officer, 'o66_rep_empire', empCatalog, fixedRng(0.95));
  assert.equal(resolved.success, true);
  assert.equal(resolved.state.eraId, 'reign_of_empire');
  assert.equal(resolved.state.factionId, 'galactic_empire');
  assert.equal(resolved.state.currentJobId, preview.job.id);
  assert.equal(resolved.state.yearsInCurrentJob, 6, 'Must retain 6 years of accumulated tenure');
  assert.equal(resolved.state.promotionMerit, 72, 'Must retain 72 promotion merit');
  assert.equal(resolved.state.highestRankTier, 7);
  const newActiveCareer = resolved.state.careerHistory.find((e) => e.endYear === null);
  assert.ok(newActiveCareer);
  assert.equal(newActiveCareer.rankTier, 7);
  assert.equal(newActiveCareer.yearsServed, 6);

  // A fabricated title is not historical rank, even if imported with a plausible-looking career row.
  const syntheticTier14Officer = {
    ...officer,
    currentJobId: 'synthetic_tier14_mil',
    yearsInCurrentJob: 9,
    promotionMerit: 85,
    careerHistory: [
      {
        jobId: 'synthetic_tier14_mil',
        title: 'Grand Marshal Commander',
        factionId: 'galactic_republic',
        rankTier: 14,
        startYear: -28,
        endYear: null,
        yearsServed: 9,
      },
    ],
  };
  const fallbackRes = resolveTransitionContinuationJob(
    syntheticTier14Officer,
    'imp_stormtrooper',
    'galactic_empire',
    empCatalog,
    empCatalog.jobs,
    'reign_of_empire'
  );
  assert.equal(fallbackRes.eligible, true);
  assert.ok(fallbackRes.job);
  assert.equal(fallbackRes.job.faction, 'galactic_empire');
  assert.equal(classifyCareerAuthorityTrack(fallbackRes.job).trackCategory, 'military');
  assert.equal(fallbackRes.job.rankTier,1,'Unverified title cannot grant a higher grade');
  assert.equal(fallbackRes.preservedTenureYears,0);
  assert.equal(fallbackRes.preservedPromotionMerit,0);
  // Preserve genuine nearest-tier continuity with a real authored Tier 14
  // specialty and a controlled destination catalog capped at Tier 10.
  const realHigh=cwCatalog.jobs.find(j=>j.faction===repMilTier7.faction&&j.rankTier===14&&
    getJobArchetype(j)===getJobArchetype(repMilTier7)&&
    getMeritSpecialty(j,getJobArchetype(j))===getMeritSpecialty(repMilTier7,getJobArchetype(repMilTier7))&&
    (!j.requirements.species?.length||j.requirements.species.includes(officer.speciesId))&&!j.requirements.originId&&!j.requirements.force.requiredSensitive);
  assert.ok(realHigh,'Expected authored high-grade military specialty');
  const realOfficer={...officer,age:40,currentJobId:realHigh.id,yearsInCurrentJob:9,promotionMerit:85,careerHistory:[{
    jobId:realHigh.id,title:realHigh.title,factionId:realHigh.faction,rankTier:realHigh.rankTier,startYear:-28,endYear:null,yearsServed:9,
  }]};
  const bounded=empCatalog.jobs.filter(j=>j.rankTier<=10);
  const genuine=resolveTransitionContinuationJob(realOfficer,'imp_stormtrooper','galactic_empire',empCatalog,bounded,'reign_of_empire');
  assert.ok(genuine.eligible&&genuine.job);
  assert.ok(genuine.job.rankTier>=9&&genuine.job.rankTier<=10,JSON.stringify({source:realHigh.id,currentPlanet:realOfficer.currentPlanetId,age:realOfficer.age,plan:genuine.job.id,rank:genuine.job.rankTier,previousRank:genuine.previousRankTier,previousTrack:genuine.previousTrack,tenure:genuine.preservedTenureYears}));
  assert.equal(genuine.preservedTenureYears,9);assert.equal(genuine.preservedPromotionMerit,85);
});

test('Subordinate Delegation (Tier 3+), Policy Charters (Tier 6+), and Conflict Instigation (Tier 6+) work end-to-end', async () => {
  clearEraDataCaches();
  const fetcher = createLocalFileFetcher();
  const empCatalog = await hydrateCatalogForEra(BASE_CATALOG, 'reign_of_empire', { fetcher });

  const tier7Job = empCatalog.jobs.find(
    (j) => j.faction === 'galactic_empire' && j.rankTier === 7
  )!;
  assert.ok(tier7Job);

  let commander = createCharacter(
    empCatalog,
    {
      name: 'Moff Tarken Vos',
      eraId: 'reign_of_empire',
      speciesId: 'human',
      factionId: 'galactic_empire',
      startingAge: 36,
    },
    fixedRng(0.4)
  );
  commander = withFixtureCurrentAppointment({
    ...commander,
    currentJobId: tier7Job.id,
    highestRankTier: 7,
    credits: 10000,
    actionsRemaining: 3,
    promotionMerit: 20,
  },empCatalog);

  const falseTitle={...commander,careerHistory:[]};
  assert.equal(recruitSubordinate(falseTitle,empCatalog,'duty_merit',fixedRng(0.3)).state,falseTitle);

  // 1. Recruit a subordinate
  const recRes = recruitSubordinate(commander, empCatalog, 'duty_merit', fixedRng(0.3));
  assert.equal(recRes.success, true);
  commander = recRes.state;
  const cmdState1 = ensureCommandHierarchyState(commander);
  assert.equal(cmdState1.subordinates.length, 1);
  const subId = cmdState1.subordinates[0]!.id;

  // 2. Reassign standing delegation task
  const taskRes = assignSubordinateTask(commander, subId, 'logistics_revenue');
  assert.equal(taskRes.success, true);
  commander = taskRes.state;
  assert.equal(ensureCommandHierarchyState(commander).subordinates[0]!.standingTask, 'logistics_revenue');

  // 3. Issue direct order: Delegate Field Op
  const opRes = issueSubordinateOrder(commander, subId, 'delegate_field_op', empCatalog, fixedRng(0.2));
  assert.equal(opRes.success, true);
  assert.ok(opRes.state.credits > commander.credits, 'Delegated field op should award credits');
  assert.ok(
    (opRes.state.promotionMerit ?? 0) > (commander.promotionMerit ?? 0),
    'Delegated field op should award merit'
  );
  commander = opRes.state;

  // 4. Enact a High-Level Command Policy (Tier 6+)
  const polRes = toggleCommandPolicy(commander, 'martial_law_garrison', empCatalog);
  assert.equal(polRes.success, true);
  commander = polRes.state;
  assert.ok(
    ensureCommandHierarchyState(commander).activePolicyIds.includes('martial_law_garrison')
  );

  // 5. Instigate a Sector Conflict (Tier 6+) and verify an active siege is spawned on the target world
  commander = { ...commander, actionsRemaining: 3 };
  const conflictRes = instigateGalacticConflict(
    commander,
    'provoke_border_siege',
    'lothal',
    empCatalog,
    fixedRng(0.25)
  );
  assert.equal(conflictRes.success, true);
  commander = conflictRes.state;
  assert.equal(ensureCommandHierarchyState(commander).conflictsInstigated, 1);
  assert.ok(
    (commander.activeSieges ?? []).some((s) => s.planetId === 'lothal'),
    'Instigating a conflict must spawn or escalate a live sector siege on the target planet'
  );

  // 6. Age up 1 year and verify annual subordinate delegation + policy charter tick runs cleanly
  const beforeCredits = commander.credits;
  const aged = ageUpYear(commander, empCatalog, fixedRng(0.95));
  assert.ok(
    aged.credits > beforeCredits,
    'Annual tick must award salary plus delegated revenue from subordinate and active policy'
  );
});

