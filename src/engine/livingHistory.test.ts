import {withFixtureCurrentAppointment,doCareerOperation,acknowledgeCareerCeremony} from '../testing/careerProofFixture';
import {historicalApexGate} from './governance/historicalAuthority';
import {historicalEventImpactTier} from './governance/historicalEventAuthority';
import {deferPromotionReminder} from './simulation/promotionOffer';
import {readApexProof} from './governance/apexProof';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { BASE_CATALOG } from './catalog';
import { getJobMinimumAge } from './ageAndRoleGates';
import {
  ageUpYear,
  checkEventChoiceAvailable,
  computeLoreMasterySummary,
  createCharacter,
  GALACTIC_CANON_IMPACT_MIN_TIER,
  GALACTIC_SECTOR_IMPACT_MIN_TIER,
  getAllEraClimates,
  getDecisionImpactScope,
  getEraAdjustedHeatDelta,
  getEraAdjustedLivingCost,
  getEraAdjustedTravelCost,
  getEraClimateProfile,
  getEventChoiceOutcomePreview,
  getTravelCost,
  migrateCharacterState,
  resolveEventChoice,
  resolveJobThemeProfile,
  studyLoreEntry,
  travelToPlanet,
} from './engine';
import { triggerCanonDivergence, getCanonFlashpointsForCharacter } from './canonDivergence';
import { getTierAuthorityProfile } from './proceduralLoreEngine';
import { buildEffectiveAtmosphere, DEFAULT_GRAPHICS_PREFS } from './graphicsPreferences';
import type { GalacticAtmosphere } from './visualAtmosphere';
import type { CharacterState, EventData, GameCatalog, JobData } from './types';

const SAMPLE_ATMOSPHERE: GalacticAtmosphere = {
  accentHex: '#4EA8DE',
  accentRgb: '78, 168, 222',
  secondaryHex: '#E0A43E',
  secondaryRgb: '224, 164, 62',
  accentLabel: 'Imperial Core',
  biomeName: 'Core Ecumenopolis',
  biomeGlowTop: 'rgba(78, 168, 222, 0.16)',
  biomeGlowBottom: 'rgba(224, 164, 62, 0.12)',
  portraitRingColor: '#4EA8DE',
  portraitGlowRgba: 'rgba(78, 168, 222, 0.32)',
};

function readJsonArray<T>(filePath: string, key: string): T[] {
  const parsed = JSON.parse(fs.readFileSync(filePath, 'utf8'));
  return Array.isArray(parsed) ? parsed : (parsed[key] ?? []);
}

function loadCatalogWithEra(eraId: string): GameCatalog {
  const jobsPath = path.join(process.cwd(), 'public', 'data', `jobs_${eraId}.json`);
  const eventsPath = path.join(process.cwd(), 'public', 'data', `events_${eraId}.json`);
  const planetsPath = path.join(process.cwd(), 'public', 'data', 'planets.json');
  const jobs = readJsonArray<JobData>(jobsPath, 'jobs');
  const events = readJsonArray<EventData>(eventsPath, 'events');
  const planets = readJsonArray<GameCatalog['planets'][number]>(planetsPath, 'planets');
  return {
    ...BASE_CATALOG,
    planets,
    jobs,
    events,
  };
}

test('All 15 Star Wars eras have era climate profiles and expanded historical event packs', () => {
  const eraIds = BASE_CATALOG.eras.map((e) => e.id);
  assert.equal(eraIds.length, 15, 'Expected all 15 eras in eras.json');

  const climates = getAllEraClimates();
  assert.ok(climates.length >= 15, 'Expected era climate profiles for all 15 eras');

  for (const eraId of eraIds) {
    const climate = getEraClimateProfile(eraId);
    assert.equal(climate.eraId, eraId, `Missing dedicated era climate for ${eraId}`);
    assert.ok(climate.activeConditionTitle.length > 0);
    assert.ok(climate.dailyLifeEffects.length >= 2);

    const eventsPath = path.join(process.cwd(), 'public', 'data', `events_${eraId}.json`);
    const events = readJsonArray<EventData>(eventsPath, 'events');
    assert.ok(Array.isArray(events), `events_${eraId}.json should contain an events array`);

    const ids = new Set<string>();
    for (const evt of events) {
      assert.ok(!ids.has(evt.id), `Duplicate event ID ${evt.id} in ${eraId}`);
      ids.add(evt.id);
    }

    if (eraId === 'reign_of_empire') {
      assert.ok(
        events.length >= 27,
        `Reign of the Empire should have at least 27 events (got ${events.length})`
      );
    } else {
      assert.ok(
        events.length >= 11,
        `Era ${eraId} should have at least 11 events (got ${events.length})`
      );
    }
  }
});

test('Era climates dynamically shift living costs, travel fares, policing heat, and Empire crackdown pressure', () => {
  const empireClimate = getEraClimateProfile('reign_of_empire');
  const highRepClimate = getEraClimateProfile('high_republic');

  assert.equal(empireClimate.forcePressure, 'hunted');
  assert.equal(highRepClimate.forcePressure, 'sanctuary');
  assert.ok(empireClimate.livingCostMultiplier > highRepClimate.livingCostMultiplier);
  assert.ok(empireClimate.policingHeatMultiplier > highRepClimate.policingHeatMultiplier);
  assert.ok(empireClimate.checkpointInspectionChance > highRepClimate.checkpointInspectionChance);

  assert.ok(
    getEraAdjustedLivingCost(2000, 'reign_of_empire') >
      getEraAdjustedLivingCost(2000, 'high_republic')
  );
  assert.ok(
    getEraAdjustedTravelCost(650, 'reign_of_empire') >
      getEraAdjustedTravelCost(650, 'high_republic')
  );

  // Hold birthplace discounts and allied status constant. Randomized homeworlds,
  // heat and faction standing can otherwise reverse the comparison at the border.
  function traveler(catalog: GameCatalog, name: string, eraId: string, factionId: string) {
    const state = createCharacter(catalog, {
      name, eraId, factionId, startingAge: 24, homeworld: 'Coruscant', speciesId: 'human',
    }, () => 0.5);
    return { ...state, currentPlanetId: 'coruscant', galactic_heat: 0, activeSieges: [],
      factionRep: { ...state.factionRep, [factionId]: 30 } };
  }
  const empireCatalog = loadCatalogWithEra('reign_of_empire');
  const imperialChar = traveler(empireCatalog, 'Cassian Ordo', 'reign_of_empire', 'galactic_empire');
  const hrCatalog = loadCatalogWithEra('high_republic');
  const hrChar = traveler(hrCatalog, 'Lina Sunrider', 'high_republic', 'galactic_republic');
  assert.ok(
    getEraAdjustedHeatDelta(10, imperialChar, empireCatalog) >
      getEraAdjustedHeatDelta(10, hrChar, hrCatalog)
  );
  assert.ok(
    getTravelCost(imperialChar, 'naboo', empireCatalog) >
      getTravelCost(hrChar, 'naboo', hrCatalog),
    'Empire era commercial transit should cost more than High Republic boom transit'
  );

  // Forced checkpoint inspection during Empire travel triggers chronicle log & inspection fee/heat
  const richImperial = { ...imperialChar, credits: 5000, currentPlanetId: 'coruscant' };
  const travelRes = travelToPlanet(richImperial, 'naboo', empireCatalog, () => 0.01);
  assert.equal(travelRes.success, true);
  assert.ok(
    /checkpoint|isb|inspection|tariff|surcharge|sweep/i.test(travelRes.message) ||
      travelRes.state.chronicle.some((c) => /checkpoint|isb|inspection|tariff|surcharge|sweep/i.test(c.title)),
    `Low RNG roll on travel should trigger an era starport checkpoint inspection (got: ${travelRes.message})`
  );
});

test('Lore Mastery: studying Codex entries unlocks perks, boosts event checks, and unlocks Lore-gated choices', () => {
  const catalog = loadCatalogWithEra('reign_of_empire');
  let char = createCharacter(catalog, {
    name: 'Jora Kestis',
    eraId: 'reign_of_empire',
    factionId: 'galactic_empire',
    startingAge: 25,
  });

  const eraEntries = (catalog.lore ?? []).filter(
    (l) => l.category === 'eras' || l.category === 'battles_legends'
  );
  assert.ok(eraEntries.length >= 3, 'Expected at least 3 era/battle lore entries');

  for (let i = 0; i < 3; i++) {
    const res = studyLoreEntry(char, eraEntries[i].id, catalog);
    assert.equal(res.success, true);
    char = res.state;
  }

  // Studying the same entry twice does not duplicate
  const dup = studyLoreEntry(char, eraEntries[0].id, catalog);
  assert.equal(dup.success, false);

  const summary = computeLoreMasterySummary(char, catalog);
  assert.equal(summary.studiedCount, 3);
  assert.equal(
    summary.unlockedPerks.some((p) => p.id === 'perk_archival_strategist'),
    true,
    'Studying 3 era/battle lore entries should unlock Archival Strategist perk'
  );
  assert.equal(summary.historicalCheckBonus, 4);

  // Event choice with lore_insight_category and minLoreStudied reflects bonus & unlocks
  const customEvent: EventData = {
    id: 'test_lore_flashpoint',
    title: 'Imperial Archives Flashpoint',
    category: 'galactic',
    prompt: 'An Imperial tribunal demands historical precedent.',
    eras: ['reign_of_empire'],
    minAge: 18,
    maxAge: 80,
    weight: 10,
    choices: [
      {
        id: 'cite_charter',
        label: 'Cite Imperial Charter Precedent',
        requirements: { minLoreStudied: 3 },
        lore_insight_category: 'eras',
        lore_insight_label: 'Archival Precedent',
        stat_check: { stat: 'intellect', threshold: 60 },
        success_outcome: {
          text: 'Your archival recall turns the hearing in your favor.',
          stat_changes: { intellect: 2 },
          credits_delta: 500,
          reputation_delta: {},
          death_chance: 0,
        },
        fail_outcome: {
          text: 'The tribunal dismisses your citation.',
          stat_changes: { morale: -3 },
          credits_delta: 0,
          reputation_delta: {},
          death_chance: 0,
        },
      },
    ],
  };

  const gatedBefore = checkEventChoiceAvailable(
    { ...char, loreMastery: { studiedLoreIds: [], livedHistoricalEventIds: [] } },
    customEvent.choices[0],
    catalog
  );
  assert.equal(gatedBefore.eligible, false);

  const gatedAfter = checkEventChoiceAvailable(char, customEvent.choices[0], catalog);
  assert.equal(gatedAfter.eligible, true);

  const preview = getEventChoiceOutcomePreview(char, customEvent.choices[0], catalog, customEvent);
  assert.ok(preview.loreBonusLabel, 'Expected preview to display active Lore bonus');
});

test('Personal Decision Ripples: event choices schedule multi-year fallout that persists and resolves on ageUpYear', () => {
  const catalog = loadCatalogWithEra('reign_of_empire');
  const hiddenPathEvent = catalog.events.find((e) => e.id === 're_hist_hidden_path_refugee');
  assert.ok(hiddenPathEvent, 'Expected Hidden Path Refugee flashpoint event in reign_of_empire');

  let char = createCharacter(catalog, {
    name: 'Maren Drell',
    eraId: 'reign_of_empire',
    factionId: 'galactic_empire',
    startingAge: 26,
  });
  char = {
    ...char,
    pendingEventId: hiddenPathEvent.id,
    stats: { ...char.stats, charisma: 95, intellect: 95, combat: 95 },
  };

  const resolved = resolveEventChoice(char, hiddenPathEvent.choices[0].id, catalog, () => 0.1);
  assert.equal(resolved.success, true);
  assert.ok(
    (resolved.state.decisionRipples?.length ?? 0) >= 1,
    'Resolving an event choice with personal_ripple should schedule a delayed consequence'
  );
  const scheduled = resolved.state.decisionRipples![0];
  const memory = resolved.state.turningPoints?.stories.find(t => t.source === 'event');
  assert.ok(memory?.cause.includes(hiddenPathEvent.choices[0].label));
  assert.equal(memory?.subject,scheduled.followUpHeadline);
  assert.equal(scheduled.status, 'pending');
  assert.ok(scheduled.triggerYear > resolved.state.currentYear);

  // Sanitization/migration preserves ripples & loreMastery
  const migrated = migrateCharacterState(resolved.state);
  assert.ok(migrated, 'Expected migrated save state to be non-null');
  assert.equal(migrated.decisionRipples?.length, resolved.state.decisionRipples?.length);

  // Advance years until triggerYear is reached
  let cursor = migrated;
  const yearsToAdvance = Math.max(1, scheduled.triggerYear - cursor.currentYear + 1);
  for (let i = 0; i < yearsToAdvance; i++) {
    cursor = {
      ...cursor,
      pendingEventId: null,
      pendingTransitionId: null,
      pendingCareerMilestoneId: null,
    };
    cursor = ageUpYear(cursor, catalog, () => 0.99);
  }

  const afterRipple = (cursor.decisionRipples ?? []).find((r) => r.id === scheduled.id);
  assert.ok(afterRipple, 'Expected ripple record to remain in history');
  assert.equal(
    afterRipple.status,
    'resolved',
    'Delayed decision ripple should resolve when its trigger year arrives'
  );
});

test('Strict Very-High-Tier Galactic Impact Gate: real lower grades, Tier 14 sector impact and earned Tier 15+ canon authority', () => {
  const catalog = loadCatalogWithEra('clone_wars');
  const base = createCharacter(catalog, {
    name:'Tarin Vex',eraId:'clone_wars',factionId:'galactic_republic',homeworld:'Coruscant',speciesId:'human',startingAge:28,startingYear:-22,
    forceSensitive:true,sandboxRules:{difficulty:'standard',instability:0},
  },()=>.5);
  function actual(rank:number):CharacterState{
    const job=catalog.jobs.find(j=>j.rankTier===rank&&j.faction===base.factionId&&
      !j.requirements.originId&&(!j.requirements.species?.length||j.requirements.species.includes(base.speciesId))&&!j.requirements.force.requiredSensitive);
    assert.ok(job,'controlled authored grade '+rank);
    return withFixtureCurrentAppointment({...base,age:Math.max(40,getJobMinimumAge(job)),currentJobId:job.id,highestRankTier:rank,
      credits:2000000,yearsInCurrentJob:0,actionsRemaining:12,maxActionsPerYear:12,
      factionRep:{...base.factionRep,galactic_republic:100},stats:{health:100,morale:100,intellect:100,combat:100,charisma:100}},catalog);
  }
  assert.equal(getTierAuthorityProfile(base,catalog).impactPct,0);
  for(let rank=1;rank<=13;rank++){
    // A few old era catalogs contain no ordinary Republic job at every grade.
    // The central policy is exact across the complete tier range.
    assert.equal(getDecisionImpactScope(rank).canAffectGalaxy,false);
    if(catalog.jobs.some(j=>j.rankTier===rank&&j.faction===base.factionId&&!j.requirements.originId&&(!j.requirements.species?.length||j.requirements.species.includes(base.speciesId))&&!j.requirements.force.requiredSensitive)){
      const s=actual(rank);assert.equal(getTierAuthorityProfile(s,catalog).impactPct,0,'real grade '+rank);
    }
  }
  const tier5Char=actual(5),tier12Char=actual(12),sector=actual(GALACTIC_SECTOR_IMPACT_MIN_TIER);
  assert.equal(GALACTIC_SECTOR_IMPACT_MIN_TIER,14);assert.equal(GALACTIC_CANON_IMPACT_MIN_TIER,15);
  assert.equal(getTierAuthorityProfile(tier12Char,catalog).impactPct,0);
  assert.equal(getTierAuthorityProfile(sector,catalog).impactPct,25);
  assert.equal(getDecisionImpactScope(14).canAffectGalaxy,true);assert.equal(getDecisionImpactScope(14).canRewriteCanon,false);
  for(const s of [tier12Char,sector]){
    const blocked=triggerCanonDivergence(s,catalog,'stop_order_66');
    assert.equal(blocked.success,false);assert.equal(blocked.state,s);
  }
  const apexJob=catalog.jobs.find(j=>j.id==='cw_rep_supreme_chancellor_t15')!;
  assert.ok(apexJob);
  const apex=withFixtureCurrentAppointment({...sector,currentJobId:apexJob.id,highestRankTier:15,age:40,yearsInCurrentJob:0},catalog);
  assert.match(historicalApexGate(apex,catalog).lock??'',/Earn current-grade/);
  assert.equal(triggerCanonDivergence(apex,catalog,'stop_order_66').state,apex);
  const work=(s:CharacterState)=>doCareerOperation(doCareerOperation(doCareerOperation(s,catalog,'routine'),catalog,'tactical'),catalog,'high_stakes');
  const first=work(apex),annual=deferPromotionReminder(acknowledgeCareerCeremony(ageUpYear(first,catalog,()=>.97),catalog));
  assert.equal(annual.currentYear,apex.currentYear+1);assert.equal(annual.yearsInCurrentJob,1);assert.ok(annual.alive);
  assert.ok(historicalApexGate(annual,catalog).lock);
  const earned=work(annual),gate=historicalApexGate(earned,catalog);
  assert.equal(gate.lock,undefined);assert.equal(gate.years,2);assert.ok(gate.substantial);
  assert.ok(readApexProof(earned,catalog,apexJob)?.outcomes.every(o=>!!o.evidence));
  const order66=getCanonFlashpointsForCharacter(earned,catalog).find(f=>f.def.id==='stop_order_66');
  assert.ok(order66?.eligible,order66?.unmetReasons.join('; '));
  const allowed=triggerCanonDivergence(earned,catalog,'stop_order_66');
  assert.ok(allowed.success,allowed.message);assert.equal(allowed.state.credits,earned.credits-order66.def.costCredits);
  assert.equal(allowed.state.actionsRemaining,earned.actionsRemaining-1);
  assert.equal(triggerCanonDivergence(allowed.state,catalog,'stop_order_66').state,allowed.state);

  // Personal rewards survive; genuine scoped sector effects and earned territory have distinct authority.
  const galacticEvent: EventData = {
    id: 'test_galactic_event',
    title: 'Sector Warfront Decision',
    category: 'galactic',
    prompt: 'Command a sector offensive.',
    eras: ['clone_wars'],
    minAge: 18,
    maxAge: 80,
    weight: 10,
    choices: [
      {
        id: 'push_front',
        label: 'Commit Sector Reserve',
        success_outcome: {
          text: 'Orders are transmitted across the sector.',
          stat_changes: {},
          credits_delta: 150,
          reputation_delta: {},
          death_chance: 0,
          stability_delta: -12,
          rival_power_shift: 8,
          rival_seize_planets:1,
        },
        fail_outcome: {
          text: 'Orders stall.',
          stat_changes: {},
          credits_delta: 0,
          reputation_delta: {},
          death_chance: 0,
        },
      },
    ],
  };
  const customCatalog: GameCatalog = { ...catalog, events: [...catalog.events, galacticEvent] };

  const outcome=(s:CharacterState)=>resolveEventChoice({...s,pendingEventId:galacticEvent.id},'push_front',customCatalog,()=>.99);
  const raw={...sector,careerHistory:[],careerNetwork:undefined};
  const foreignPlanet=catalog.planets.find(p=>p.controlling_faction_by_era?.clone_wars==='cis_separatists')!;
  assert.ok(foreignPlanet);
  const unrelated={...sector,currentPlanetId:foreignPlanet.id};
  for(const s of [tier5Char,tier12Char,raw,unrelated]){
    const result=outcome(s);
    assert.ok(result.success);assert.equal(result.state.credits,s.credits+150,'personal gains remain');
    assert.equal(result.state.galacticState?.galacticStability,s.galacticState?.galacticStability);
    assert.deepEqual(result.state.galacticState?.factionPowerBalance,s.galacticState?.factionPowerBalance);
    assert.deepEqual(result.state.galacticState?.planetControlOverrides,s.galacticState?.planetControlOverrides);
    assert.equal(getEventChoiceOutcomePreview(s,galacticEvent.choices[0],customCatalog,galacticEvent).impactScopeLabel,getDecisionImpactScope(historicalEventImpactTier(s,customCatalog)).label);
  }
  const lawful=outcome(sector);
  assert.ok(lawful.success);assert.equal(lawful.state.credits,sector.credits+150);
  assert.equal(lawful.state.galacticState?.galacticStability,sector.galacticState!.galacticStability-12);
  assert.notDeepEqual(lawful.state.galacticState?.factionPowerBalance,sector.galacticState?.factionPowerBalance);
  assert.deepEqual(lawful.state.galacticState?.planetControlOverrides,sector.galacticState?.planetControlOverrides,'Tier 14 cannot transfer territory');
  assert.equal(getEventChoiceOutcomePreview(sector,galacticEvent.choices[0],customCatalog,galacticEvent).impactScopeLabel,getDecisionImpactScope(14).label);
  const passive=outcome(apex);assert.deepEqual(passive.state.galacticState?.planetControlOverrides,apex.galacticState?.planetControlOverrides);
  const major=outcome(earned);assert.ok(major.success);assert.equal(major.state.credits,earned.credits+150);
  const newOverrides=Object.entries(major.state.galacticState?.planetControlOverrides??{}).filter(([id,f])=>earned.galacticState?.planetControlOverrides[id]!==f);
  assert.equal(newOverrides.length,1);
  assert.equal(newOverrides[0][0],earned.currentPlanetId,'Only the actual local scoped world can be affected first');
  assert.equal(getEventChoiceOutcomePreview(earned,galacticEvent.choices[0],customCatalog,galacticEvent).impactScopeLabel,getDecisionImpactScope(15).label);
});

test('Job-Reactive Datapad UI Themes resolve per career track and respect Menu Classic override', () => {
  const empCatalog = loadCatalogWithEra('reign_of_empire');
  const base = createCharacter(empCatalog, {
    name: 'Orson Kren',
    eraId: 'reign_of_empire',
    factionId: 'galactic_empire',
    startingAge: 28,
    forceSensitive: true,
  });

  // Civilian (no job) -> civilian_classic
  const civilianTheme = resolveJobThemeProfile({ ...base, currentJobId: null }, empCatalog);
  assert.equal(civilianTheme.id, 'civilian_classic');

  // Imperial Officer / ISB / Stormtrooper -> imperial_command
  const impJob = empCatalog.jobs.find(
    (j) =>
      j.faction === 'galactic_empire' &&
      /imperial|stormtrooper|moff|isb|officer/i.test(j.title)
  );
  assert.ok(impJob, 'Expected Imperial job in reign_of_empire');
  const impTheme = resolveJobThemeProfile({ ...base, currentJobId: impJob.id }, empCatalog);
  assert.equal(impTheme.id, 'imperial_command');

  // Inquisitor / Dark Side Force job -> sith_holocron
  const inqJob = empCatalog.jobs.find((j) => /inquisitor|sith/i.test(j.title));
  if (inqJob) {
    const darkTheme = resolveJobThemeProfile(
      { ...base, currentJobId: inqJob.id, forceAlignment: -60 },
      empCatalog
    );
    assert.equal(darkTheme.id, 'sith_holocron');
  }

  // Clone Wars Jedi -> jedi_sanctuary
  const cwCatalog = loadCatalogWithEra('clone_wars');
  const jediJob = cwCatalog.jobs.find((j) => j.faction === 'jedi_order');
  assert.ok(jediJob);
  const jediTheme = resolveJobThemeProfile(
    {
      ...base,
      eraId: 'clone_wars',
      factionId: 'jedi_order',
      currentJobId: jediJob.id,
      forceAlignment: 65,
    },
    cwCatalog
  );
  assert.equal(jediTheme.id, 'jedi_sanctuary');

  // GraphicsPreferences override: Auto (jobThemeEnabled: true) applies job accent; Classic (false) preserves planet/scheme accent
  const autoAtmo = buildEffectiveAtmosphere(
    SAMPLE_ATMOSPHERE,
    { ...DEFAULT_GRAPHICS_PREFS, jobThemeEnabled: true },
    impTheme
  );
  const classicAtmo = buildEffectiveAtmosphere(
    SAMPLE_ATMOSPHERE,
    { ...DEFAULT_GRAPHICS_PREFS, jobThemeEnabled: false },
    impTheme
  );
  assert.equal(autoAtmo.accentHex, impTheme.accentHex);
  assert.equal(classicAtmo.accentHex, SAMPLE_ATMOSPHERE.accentHex);
});
