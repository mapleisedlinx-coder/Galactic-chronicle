import assert from 'node:assert/strict';
import test from 'node:test';
import { BASE_CATALOG } from './catalog';
import {
  ageUpYear,
  applyTacticalShowdownOutcome,
  continueAsChild,
  createCharacter,
  createTacticalShowdownSession,
  executeFleetOperation,
  getAnnualSystems2To7Economy,
  startTacticalNavalBattle,
} from './engine';
import {
  adoptTransformationArc,
  applyFailForwardComplication,
  ensureChronicleSystems,
  getAllHolocronConcepts,
  getBlueOptionsForEvent,
  getFleetLogisticsReport,
  getHolocronConcept,
  getStarNpcsSummary,
  recordNemesisEncounter,
  resolveBlueOption,
  restoreFleetCombatReadiness,
  toggleFleetMothball,
} from './chronicleSystems';
import type { EventData } from './types';

function fixedRng(val: number): () => number {
  return () => val;
}

test('FTL Build-Reactive Blue Options & Fail-Forward complications connect inventory, morale, and heat', () => {
  const hero = createCharacter(
    BASE_CATALOG,
    {
      name: 'Din Djarin',
      eraId: 'new_republic',
      factionId: 'mandalorians',
      startingAge: 28,
      forceSensitive: true,
    },
    fixedRng(0.5)
  );
  const gearedHero = {
    ...hero,
    ownedStarshipIds: ['ship_razor_crest'],
    ownedAssetIds: ['astromech_droid_unit', 'mandalorian_beskar_plate'],
    learnedForcePowerIds: ['fp_mind_trick'],
  };

  const sampleEvent: EventData = {
    id: 'evt_test_blockade',
    title: 'Imperial Checkpoint Blockade',
    category: 'galactic',
    prompt: 'Customs frigates lock tractor beams onto your hull.',
    eras: ['new_republic'],
    weight: 10,
    choices: [{ id: 'c1', label: 'Bluff through', effects: {} }],
  };

  const blues = getBlueOptionsForEvent(gearedHero, sampleEvent, BASE_CATALOG);
  assert.ok(blues.length >= 1 && blues.length <= 2);

  const blueRes = resolveBlueOption(gearedHero, sampleEvent, blues[0], BASE_CATALOG);
  assert.ok(blueRes.state.credits > gearedHero.credits);
  assert.equal(blueRes.state.chronicleSystems!.blueOptionsUsedCount, 1);
  assert.ok(blues[0].moraleBonus > 0);

  // Fail-Forward complication awards +1 Intellect and +4 Galactic Heat instead of dead-ending
  const beforeHeat = gearedHero.galactic_heat ?? 0;
  const ff = applyFailForwardComplication(gearedHero, sampleEvent.title, 'intellect');
  assert.equal(ff.state.stats.intellect, Math.min(100, gearedHero.stats.intellect + 1));
  assert.equal(ff.state.galactic_heat, Math.min(100, beforeHeat + 4));
  assert.equal(ff.state.chronicleSystems!.failForwardCount, 1);
});

test('Context-dependent Blue Options adapt messaging, source selection, morale, and bonuses to each event and build', () => {
  const baseHero = createCharacter(
    BASE_CATALOG,
    {
      name: 'Kanan Jarrus',
      eraId: 'age_of_rebellion',
      factionId: 'rebel_alliance',
      startingAge: 28,
      forceSensitive: true,
    },
    fixedRng(0.5)
  );

  const specialistHero = {
    ...baseHero,
    highestRankTier: 3,
    stats: { ...baseHero.stats, combat: 52, intellect: 52, charisma: 52, morale: 55 },
    forceLevel: 45,
    ownedStarshipIds: ['ship_vcx_ghost'],
    ownedAssetIds: ['astromech_chopper_unit', 'mandalorian_beskar_plate'],
    learnedForcePowerIds: ['fp_force_push', 'fp_mind_trick', 'fp_force_heal'],
    relationships: [
      ...baseHero.relationships,
      {
        id: 'rel_hera',
        name: 'Hera Syndulla',
        role: 'Partner',
        species: "Twi'lek",
        affinity: 90,
      },
    ],
  };

  const blockadeEvt: EventData = {
    id: 'evt_ctx_blockade',
    title: 'Imperial Frigate Blockade Ambush',
    category: 'galactic',
    prompt: 'Two Interdictor frigates lock tractor beams across the hyperspace lane.',
    eras: ['age_of_rebellion'],
    weight: 10,
    choices: [{ id: 'c1', label: 'Engage', effects: {} }],
  };

  const senateEvt: EventData = {
    id: 'evt_ctx_senate',
    title: 'Chandrila Coalition Senate Vote',
    category: 'faction',
    prompt: 'Wavering delegates debate emergency fleet funding in the Grand Rotunda.',
    eras: ['age_of_rebellion'],
    weight: 10,
    choices: [{ id: 'c1', label: 'Debate', effects: {} }],
  };

  const slicingEvt: EventData = {
    id: 'evt_ctx_slicing',
    title: 'Encrypted Relay Sabotage Terminal',
    category: 'career',
    prompt: 'Hostile malware locks down the sector navcomputer and comms array.',
    eras: ['age_of_rebellion'],
    weight: 10,
    choices: [{ id: 'c1', label: 'Override', effects: {} }],
  };

  const personalEvt: EventData = {
    id: 'evt_ctx_personal',
    title: 'Homeworld Clinic Relief & Family Gathering',
    category: 'personal',
    prompt: 'Neighbors and family on your homeworld need help calming a civic shortage.',
    eras: ['age_of_rebellion'],
    weight: 10,
    choices: [{ id: 'c1', label: 'Assist', effects: {} }],
  };

  const blockadeBlues = getBlueOptionsForEvent(specialistHero, blockadeEvt, BASE_CATALOG);
  const senateBlues = getBlueOptionsForEvent(specialistHero, senateEvt, BASE_CATALOG);
  const slicingBlues = getBlueOptionsForEvent(specialistHero, slicingEvt, BASE_CATALOG);
  const personalBlues = getBlueOptionsForEvent(specialistHero, personalEvt, BASE_CATALOG);

  assert.equal(blockadeBlues.length, 2);
  assert.equal(senateBlues.length, 2);
  assert.equal(slicingBlues.length, 2);
  assert.equal(personalBlues.length, 2);

  // Distinct context classifications
  assert.equal(blockadeBlues[0].context, 'combat_blockade');
  assert.equal(senateBlues[0].context, 'political_diplomacy');
  assert.equal(slicingBlues[0].context, 'tech_engineering');
  assert.equal(personalBlues[0].context, 'personal_civic');

  // Distinct labels, descriptions, and bonuses
  assert.notEqual(blockadeBlues[0].label, senateBlues[0].label);
  assert.notEqual(blockadeBlues[0].description, slicingBlues[0].description);
  assert.notEqual(senateBlues[0].description, personalBlues[0].description);

  const uniqueCredits = new Set([
    blockadeBlues[0].creditsBonus,
    senateBlues[0].creditsBonus,
    slicingBlues[0].creditsBonus,
    personalBlues[0].creditsBonus,
  ]);
  assert.ok(uniqueCredits.size >= 3, 'Expected context-dependent credit bonuses to vary across events');

  // Top choices reflect situational relevance
  assert.ok(
    slicingBlues.some((b) => b.sourceName.includes('Astromech') || b.badge.includes('Slicing')),
    'Tech crisis should surface Droid/Slicing capability'
  );
  assert.ok(
    personalBlues.some((b) => b.sourceName === 'Hera Syndulla'),
    'Personal/civic crisis should surface close Star Ally Hera Syndulla'
  );
  const senateForce = senateBlues.find((b) => b.id.startsWith('blue_force'));
  assert.ok(senateForce, 'Senate summit should surface Force Persuasion option');
  assert.equal(
    senateForce!.sourceName,
    'Mind Trick',
    'Diplomacy context should pick Mind Trick over Force Push'
  );

  // Stronger build investment (higher rank tier, stats, ship modules) increases payoffs
  const apexHero = {
    ...specialistHero,
    highestRankTier: 12,
    stats: { ...specialistHero.stats, combat: 92, intellect: 90, charisma: 88, morale: 90 },
    forceLevel: 90,
    starshipDeckModules: [
      'hidden_smuggling_hold' as const,
      'stealth_transponder_suite' as const,
      'automated_bacta_medbay' as const,
    ],
  };
  const apexBlockade = getBlueOptionsForEvent(apexHero, blockadeEvt, BASE_CATALOG);
  assert.ok(
    apexBlockade[0].creditsBonus > blockadeBlues[0].creditsBonus,
    `Expected apex build credits (${apexBlockade[0].creditsBonus}) > baseline (${blockadeBlues[0].creditsBonus})`
  );

  // Resolution logs contextual message and applies exact bonuses
  const resolved = resolveBlueOption(specialistHero, senateEvt, senateBlues[0], BASE_CATALOG);
  assert.equal(resolved.state.credits, specialistHero.credits + senateBlues[0].creditsBonus);
  assert.ok(
    resolved.outcomeMessage.includes(senateBlues[0].sourceName) &&
      resolved.outcomeMessage.includes(senateEvt.title),
    `Expected contextual outcome message, got: ${resolved.outcomeMessage}`
  );
});

test('Fleet Combat Readiness & Peacetime Mothballing cuts upkeep 85% with transparent mobilization', () => {
  let hero = createCharacter(
    BASE_CATALOG,
    { name: 'Thrawn', eraId: 'age_of_rebellion', factionId: 'galactic_empire', startingAge: 34 },
    fixedRng(0.5)
  );
  hero = {
    ...hero,
    credits: 50000,
    fleetCommand: {
      hullId: 'isd_chimaera',
      hullName: 'Imperial II Star Destroyer',
      callsign: 'Chimaera',
      category: 'capital_flagship',
      wingmenCount: 4,
      maxWingmen: 6,
      upgradeLevel: 2,
      readiness: 72,
      annualUpkeep: 8000,
      missionsCompleted: 3,
      eraCommissioned: 'age_of_rebellion',
    },
  };

  const before = getFleetLogisticsReport(hero);
  assert.equal(before.mothballed, false);
  assert.ok(before.baseAnnualUpkeep >= 8000);

  // Mothball slashes upkeep by 85%
  const moth = toggleFleetMothball(hero);
  assert.equal(moth.success, true);
  const during = getFleetLogisticsReport(moth.state);
  assert.equal(during.mothballed, true);
  assert.ok(during.effectiveAnnualUpkeep <= Math.round(during.baseAnnualUpkeep * 0.16));

  // Mobilizing charges clear fee and restores 100% CR
  const mob = toggleFleetMothball(moth.state);
  assert.equal(mob.success, true);
  assert.equal(mob.state.chronicleSystems!.fleetLogistics.mothballed, false);
  assert.equal(mob.state.chronicleSystems!.fleetLogistics.combatReadiness, 100);

  // Refitting degraded CR works cleanly
  const degraded = {
    ...mob.state,
    fleetCommand: { ...mob.state.fleetCommand!, readiness: 60 },
    chronicleSystems: {
      ...mob.state.chronicleSystems!,
      fleetLogistics: { ...mob.state.chronicleSystems!.fleetLogistics, combatReadiness: 60 },
    },
  };
  const refit = restoreFleetCombatReadiness(degraded);
  assert.equal(refit.success, true);
  assert.equal(refit.state.chronicleSystems!.fleetLogistics.combatReadiness, 100);
});

test('Nemesis Memory Ledger, Transformation Arcs, and Nested Holocron Concept Dictionary integrity', () => {
  let hero = createCharacter(
    BASE_CATALOG,
    { name: 'Cal Kestis', eraId: 'reign_of_empire', factionId: 'independent_civilian', startingAge: 23 },
    fixedRng(0.5)
  );
  hero = recordNemesisEncounter(hero, 'Ninth Sister', 'galactic_empire', 'scarred_by_saber');
  const stars = getStarNpcsSummary(hero);
  assert.ok(stars.some((s) => s.name === 'Ninth Sister' && s.kind === 'nemesis'));
  assert.ok(stars.length <= 6);

  const arcRes = adoptTransformationArc(hero, 'cybernetic_optic');
  assert.equal(arcRes.success, true);
  assert.equal(arcRes.state.chronicleSystems!.scarsAndTransformations.length, 1);

  // Every nested concept relatedTerm must resolve to a valid Holocron concept
  const concepts = getAllHolocronConcepts();
  assert.ok(concepts.length >= 5);
  for (const c of concepts) {
    for (const rel of c.relatedTerms) {
      assert.ok(getHolocronConcept(rel), `Concept ${c.id} links to missing concept ${rel}`);
    }
  }
});

test('Fleet Mothballing prevents double upkeep, slashes economy upkeep by 85%, and blocks sorties/battles', () => {
  let hero = createCharacter(
    BASE_CATALOG,
    { name: 'Wedge Antilles', eraId: 'age_of_rebellion', factionId: 'rebel_alliance', startingAge: 28 },
    fixedRng(0.5)
  );
  hero = {
    ...hero,
    credits: 100000,
    fleetCommand: {
      hullId: 'mc80_liberty',
      hullName: 'MC80 Liberty Cruiser',
      callsign: 'Home One',
      category: 'capital_flagship',
      wingmenCount: 4,
      maxWingmen: 6,
      upgradeLevel: 1,
      readiness: 90,
      annualUpkeep: 8000,
      missionsCompleted: 1,
      eraCommissioned: 'age_of_rebellion',
      patrol: { directiveId: 'trade_guard', sectorName: 'Corellian Run' },
    },
  };

  const activeEcon = getAnnualSystems2To7Economy(hero);
  const activeReport = getFleetLogisticsReport(hero);
  assert.equal(activeEcon.fleetUpkeep, activeReport.baseAnnualUpkeep);
  assert.ok(activeEcon.fleetPatrolIncome > 0);

  // Mothball cuts economy upkeep by 85% and stops patrol income
  const mothRes = toggleFleetMothball(hero);
  assert.equal(mothRes.success, true);
  const mothState = mothRes.state;
  const mothEcon = getAnnualSystems2To7Economy(mothState);
  assert.equal(mothEcon.fleetUpkeep, Math.round(activeEcon.fleetUpkeep * 0.15));
  assert.equal(mothEcon.fleetPatrolIncome, 0);

  // Mothballed fleet cannot run sorties or tactical naval battles
  assert.equal(executeFleetOperation(mothState, 'sector_patrol', fixedRng(0.5)).success, false);
  assert.equal(startTacticalNavalBattle(mothState, 'pirate_armada_clash', BASE_CATALOG, fixedRng(0.5)).success, false);

  // Aging up while mothballed does NOT double-charge upkeep via tickChronicleSystemsOnAgeUp
  const agedActive = ageUpYear(hero, BASE_CATALOG, fixedRng(0.95));
  const agedMoth = ageUpYear(mothState, BASE_CATALOG, fixedRng(0.95));
  assert.ok(
    agedMoth.credits > agedActive.credits,
    `Expected mothballed fleet to save credits during ageUpYear (${agedMoth.credits} vs ${agedActive.credits})`
  );
});

test('Showdown outcomes record Nemeses, force_echo_mark requires Force sensitivity, and continueAsChild resets chronicle state', () => {
  const nonForce = createCharacter(
    BASE_CATALOG,
    { name: 'Han Solo', eraId: 'age_of_rebellion', factionId: 'rebel_alliance', startingAge: 29, forceSensitive: false },
    fixedRng(0.5)
  );
  // Non-Force character cannot claim Kyber Resonance Scar
  const denied = adoptTransformationArc(nonForce, 'force_echo_mark');
  assert.equal(denied.success, false);

  // Non-Force character cannot fight a lightsaber duel showdown
  const blockedDuel = {
    ...createTacticalShowdownSession(nonForce, 'duel'),
    finished: true,
    won: true,
    playerMomentum: 82,
  };
  const deniedDuel = applyTacticalShowdownOutcome(nonForce, blockedDuel);
  assert.equal(deniedDuel.meritDelta, 0);
  assert.equal(deniedDuel.creditsDelta, 0);

  // Tactical blockade showdown populates Nemesis Memory Ledger for non-Force pilots
  const showdown = createTacticalShowdownSession(nonForce, 'blockade');
  const finishedShowdown = { ...showdown, finished: true, won: true, playerMomentum: 82 };
  const afterShowdown = applyTacticalShowdownOutcome(nonForce, finishedShowdown).state;
  assert.ok(
    (afterShowdown.chronicleSystems?.nemesisLedger?.length ?? 0) >= 1,
    'Completed showdown should record opponent in Nemesis Memory Ledger'
  );

  // Dynasty succession resets scars, nemesis ledger, and drydock cleanly
  let parent = adoptTransformationArc(afterShowdown, 'command_scar').state;
  parent = {
    ...parent,
    relationships: [
      ...parent.relationships,
      {
        id: 'child_heir_chronicle',
        name: 'Ben Solo',
        role: 'Child',
        species: 'Human',
        speciesId: 'human',
        affinity: 85,
        age: 18,
        forceSensitive: true,
      },
    ],
  };
  const heirRes = continueAsChild(parent, 'child_heir_chronicle', BASE_CATALOG, fixedRng(0.5));
  assert.equal(heirRes.success, true);
  assert.equal(heirRes.state.chronicleSystems?.scarsAndTransformations.length, 0);
  assert.equal(heirRes.state.chronicleSystems?.nemesisLedger.length, 0);
  assert.equal(heirRes.state.chronicleSystems?.fleetLogistics.mothballed, false);

  // Force-sensitive heir CAN claim Kyber Resonance Scar once age >= 16
  const allowedForce = adoptTransformationArc(heirRes.state, 'force_echo_mark');
  assert.equal(allowedForce.success, true);

  // ensureChronicleSystems repairs missing/legacy state cleanly
  const repaired = ensureChronicleSystems({ ...nonForce, chronicleSystems: undefined }, BASE_CATALOG);
  assert.equal(repaired.fleetLogistics.combatReadiness, 100);
});
