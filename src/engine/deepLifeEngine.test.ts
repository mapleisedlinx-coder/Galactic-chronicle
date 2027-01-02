import {fileGalacticBankruptcy} from './creditRestructure';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { BASE_CATALOG } from './catalog';
import {
  createCharacter,
  ageUpYear,
  takeLoan,
  resolveHomeworldPlanet,
  canCourtRelationship,
  interactWithRelationship,
  hostCulturalWedding,
  goOnPlanetaryDate,
  meetLocalNeighbor,
} from './engine';
import {
  attendRehabForVice,
  careForAgingParentOrSibling,
  divorceSpouse,
  ensureDeepLifeState,
  equipEpithet,
  evaluateLifetimeAchievements,
  evaluateScenarioProgress,
  evaluateUnlockedEpithets,
  getActiveLivingSpouse,
  getBodyModOrTattoo,
  getDeepLifeCatalog,
  getEffectiveLanguagesInfo,
  getSpeciesHeritageProfile,
  guideChildUpbringing,
  indulgeVice,
  performAdultActivity,
  performSpeciesHeritageAction,
  proposeWithVows,
  selectOrBuyWardrobeStyle,
  studyGalacticLanguage,
  takeMentalWellnessAction,
  tickAnnualDeepLife,
  toggleInsurancePlan,
  toggleMatureContentMode,
  treatActiveIllness,
  updateWillDirective,
} from './deepLifeEngine';
import type { CharacterState, EraData, GameCatalog, PlanetData } from './types';

function readJson<T>(relPath: string): T {
  const full = path.resolve(process.cwd(), relPath);
  return JSON.parse(fs.readFileSync(full, 'utf8')) as T;
}

const TEST_PLANETS = readJson<PlanetData[]>('public/data/planets.json');

async function loadFullEraCatalog(_eraId: string): Promise<GameCatalog> {
  return {
    ...BASE_CATALOG,
    planets: TEST_PLANETS,
  };
}

test('All expanded human and non-human birth homeworlds across all 15 eras resolve to real charted planets', async () => {
  const eras = readJson<EraData[]>('src/data/eras.json');
  const planets = TEST_PLANETS;
  const catalog = await loadFullEraCatalog('clone_wars');

  assert.ok(eras.length >= 15);
  assert.ok(planets.length >= 178);

  for (const era of eras) {
    const human = era.speciesPool.find((s) => s.id === 'human');
    assert.ok(human, `Human must exist in ${era.id}`);
    assert.ok(
      human.homeworlds.length >= 18,
      `Expected expanded human homeworlds (>= 18) in ${era.id}, found ${human.homeworlds.length}`
    );

    for (const sp of era.speciesPool) {
      assert.ok(sp.homeworlds.length >= 3, `${sp.id} in ${era.id} should have >= 3 homeworlds`);
      for (const hw of sp.homeworlds) {
        const resolved = resolveHomeworldPlanet(catalog, hw);
        assert.ok(resolved, `Homeworld "${hw}" for ${sp.id} in ${era.id} failed to resolve`);
      }
    }
  }

  // Droid & Clone availability checks
  const cw = eras.find((e) => e.id === 'clone_wars')!;
  assert.ok(cw.speciesPool.some((s) => s.id === 'droid'), 'Sentient Droid playable in Clone Wars');
  assert.ok(cw.speciesPool.some((s) => s.id === 'clone'), 'Clone Trooper playable in Clone Wars');
});

test('Species heritage actions and galactic languages apply cooldowns, bonuses, and droid auto-translation', async () => {
  const catalog = await loadFullEraCatalog('high_republic');
  let char = createCharacter(
    catalog,
    {
      name: 'Kaelen Ordo',
      eraId: 'high_republic',
      speciesId: 'wookiee',
      homeworld: 'Kashyyyk',
      factionId: 'galactic_republic',
      startingAge: 20,
    },
    () => 0.4
  );
  char = {
    ...char,
    credits: 5000,
    stats: { ...char.stats, intellect: 55 },
  };

  const heritage = getSpeciesHeritageProfile('wookiee');
  assert.equal(heritage.title, 'Code of the Life Debt');

  const act1 = performSpeciesHeritageAction(char, 'wookiee_life_debt');
  assert.equal(act1.ok, true);
  assert.equal(ensureDeepLifeState(act1.state).speciesActionsPerformed, 1);

  // Cooldown blocks immediate reuse in same year
  const act2 = performSpeciesHeritageAction(act1.state, 'wookiee_life_debt');
  assert.equal(act2.ok, false);

  // Learning Huttese grants trade/diplomacy bonus
  const langRes = studyGalacticLanguage(act1.state, 'huttese');
  assert.equal(langRes.ok, true);
  const langInfo = getEffectiveLanguagesInfo(langRes.state);
  assert.ok(langInfo.knownIds.includes('huttese'));
  assert.ok(langInfo.tradeDiscountPct >= 6);

  // Sentient droid automatically gets protocol translation
  const droidChar = createCharacter(
    catalog,
    {
      name: 'HK-99',
      eraId: 'clone_wars',
      speciesId: 'droid',
      homeworld: 'Corellia',
      factionId: 'independent_civilian',
      startingAge: 20,
    },
    () => 0.5
  );
  const droidLangs = getEffectiveLanguagesInfo(droidChar);
  assert.ok(droidLangs.protocolTranslatedIds.length >= 3);
});

test('Illnesses, vices, rehabilitation, mental stress, insurance, and bankruptcy work end-to-end', async () => {
  const catalog = await loadFullEraCatalog('reign_of_empire');
  let char = createCharacter(
    catalog,
    {
      name: 'Talia Voss',
      eraId: 'reign_of_empire',
      speciesId: 'human',
      homeworld: 'Tatooine',
      factionId: 'independent_civilian',
      startingAge: 24,
    },
    () => 0.5
  );
  char = {
    ...char,
    credits: 8000,
    deepLife: {
      ...ensureDeepLifeState(char),
      stress: 60,
      activeIllnesses: [
        {
          id: 'krytos_virus',
          name: 'Krytos Strain Infection',
          severity: 'severe',
          contractedYear: char.currentYear,
          yearsActive: 0,
        },
      ],
    },
  };

  // Enroll in med-bay insurance (reduces cure cost by 65%)
  const ins = toggleInsurancePlan(char, 'medbay_life');
  assert.equal(ins.ok, true);
  const creditsBeforeCure = ins.state.credits;
  const cured = treatActiveIllness(ins.state, 'krytos_virus');
  assert.equal(cured.ok, true);
  assert.equal(ensureDeepLifeState(cured.state).activeIllnesses.length, 0);
  assert.equal(ensureDeepLifeState(cured.state).curedIllnessCount, 1);
  // 1650 * 0.35 = 578 cr with insurance
  assert.equal(creditsBeforeCure - cured.state.credits, 578);

  // Indulge vice then attend rehab
  const ind = indulgeVice(cured.state, 'glitterstim_spice');
  assert.equal(ind.ok, true);
  assert.ok(ensureDeepLifeState(ind.state).vices.glitterstim_spice.severity >= 20);
  const reh = attendRehabForVice(ind.state, 'glitterstim_spice');
  assert.equal(reh.ok, true);
  assert.equal(ensureDeepLifeState(reh.state).vices.glitterstim_spice, undefined);
  assert.equal(ensureDeepLifeState(reh.state).rehabCompletedCount, 1);

  // Mental wellness lowers stress
  const well = takeMentalWellnessAction(
    { ...reh.state, deepLife: { ...ensureDeepLifeState(reh.state), stress: 65 } },
    'holo_therapy'
  );
  assert.equal(well.ok, true);
  assert.ok(ensureDeepLifeState(well.state).stress < 65);

  // Formal restructuring is an actual mature regulated note, not a
  // fabricated young balance or blanket discharge. Preserve other deep-life records.
  const loan=takeLoan({...well.state,credits:0},'igbc_citizen_loan');assert.ok(loan.success);
  let indebted=loan.state;
  for(let i=0;i<3;i++){indebted=ageUpYear(indebted,catalog,()=>.97);assert.equal(indebted.pendingEventId,null);assert.equal(indebted.pendingTransitionId,null);}
  indebted={...indebted,credits:200};
  const bk=fileGalacticBankruptcy(indebted,undefined,catalog);assert.equal(bk.ok,true,bk.message);
  assert.equal(bk.state.credits,200);assert.equal(bk.state.debtState?.activeLoans[0].principalRemaining,2500);
  assert.equal(ensureDeepLifeState(bk.state).bankruptciesFiled,1);

  // Droids are immune to organic plague contraction in annual tick
  const droid = createCharacter(
    catalog,
    {
      name: 'IG-44',
      eraId: 'reign_of_empire',
      speciesId: 'droid',
      homeworld: 'Corellia',
      factionId: 'independent_civilian',
      startingAge: 22,
    },
    () => 0.01
  );
  const tickedDroid = tickAnnualDeepLife(droid, () => 0.001);
  assert.equal(ensureDeepLifeState(tickedDroid).activeIllnesses.length, 0);
});

test('Deep romance (prenup + divorce), child upbringing, aging parent care, wardrobe, epithets, scenarios, and sandbox rules', async () => {
  const catalog = await loadFullEraCatalog('age_of_rebellion');
  let char = createCharacter(
    catalog,
    {
      name: 'Bram Sol',
      eraId: 'age_of_rebellion',
      speciesId: 'human',
      homeworld: 'Tatooine',
      factionId: 'hutt_cartel',
      scenarioId: 'scenario_tatooine_kingpin',
      sandboxRules: { ironman: true, noAgeLimit: true, startingCreditsOverride: 60000 },
    },
    () => 0.5
  );

  assert.equal(char.sandboxRules?.ironman, true);
  assert.equal(char.sandboxRules?.noAgeLimit, true);
  assert.equal(char.activeScenario?.scenarioId, 'scenario_tatooine_kingpin');
  assert.ok(char.credits >= 60000);

  // Add partner, child, and parent for family depth checks
  char = {
    ...char,
    stats: { ...char.stats, intellect: 60, combat: 80 },
    relationships: [
      { id: 'rel_partner', name: 'Sora Vane', role: 'Partner', species: 'Human', affinity: 75, alive: true },
      { id: 'rel_child', name: 'Jaro Sol', role: 'Child', species: 'Human', affinity: 60, alive: true, isChild: true, age: 10 },
      { id: 'rel_parent', name: 'Maren Sol', role: 'Mother', species: 'Human', affinity: 65, alive: true, age: 62, currentPlanetId: char.currentPlanetId },
    ],
  };

  // Propose with prenup then divorce (prenup caps settlement at 10%)
  const wed = proposeWithVows(char, 'rel_partner', true);
  assert.equal(wed.ok, true);
  assert.equal(ensureDeepLifeState(wed.state).prenupSigned, true);
  const beforeDivorce = wed.state.credits;
  const div = divorceSpouse(wed.state, 'rel_partner');
  assert.equal(div.ok, true);
  assert.equal(beforeDivorce - div.state.credits, Math.round(beforeDivorce * 0.1));

  // Guide child & care for aging parent
  const guided = guideChildUpbringing(div.state, 'rel_child', 'academy');
  assert.equal(guided.ok, true);
  assert.equal(ensureDeepLifeState(guided.state).childFocusById.rel_child?.personalityTrait, 'Scholarly Prodigy');

  const cared = careForAgingParentOrSibling(guided.state, 'rel_parent', 'care_parent');
  assert.equal(cared.ok, true);
  assert.equal(ensureDeepLifeState(cared.state).parentCareCount, 1);

  // Wardrobe & Epithet
  const ward = selectOrBuyWardrobeStyle(cared.state, 'corellian_smuggler');
  assert.equal(ward.ok, true);
  assert.equal(ensureDeepLifeState(ward.state).equippedWardrobeId, 'corellian_smuggler');

  const unlockedEpithets = evaluateUnlockedEpithets(ward.state);
  assert.ok(unlockedEpithets.includes('epithet_ironclad_duelist'));
  const eq = equipEpithet(ward.state, 'epithet_ironclad_duelist');
  assert.equal(eq.ok, true);
  assert.equal(ensureDeepLifeState(eq.state).equippedEpithetId, 'epithet_ironclad_duelist');

  // Scenario progress updates when Huttese is learned
  const learnedHutt = studyGalacticLanguage(eq.state, 'huttese');
  assert.equal(learnedHutt.ok, true);
  const progress = evaluateScenarioProgress(learnedHutt.state);
  assert.ok(progress?.completedGoalIds.includes('learn_huttese'));
  assert.ok(progress?.completedGoalIds.includes('amass_50k'));

  // Lifetime achievements unlock cleanly
  const ach = evaluateLifetimeAchievements(learnedHutt.state, {});
  assert.ok(ach.newlyUnlockedIds.includes('ach_bespoke_style'));
  assert.ok(ach.newlyUnlockedIds.includes('ach_titled_legend'));
  assert.ok(ach.newlyUnlockedIds.includes('ach_guided_heir'));

  // Sandbox noAgeLimit prevents old-age death at age 130
  const immortal = ageUpYear(
    { ...learnedHutt.state, age: 130, stats: { ...learnedHutt.state.stats, health: 90 } },
    catalog,
    () => 0.99
  );
  assert.equal(immortal.alive, true);
  assert.equal(getDeepLifeCatalog().scenarios.length, 6);
});

test('All 6 curated scenarios resolve exact era, species, faction, origin, and charted homeworld without fallbacks', async () => {
  const { ALL_ORIGIN_IDS } = await import('./origins');
  const scenarios = getDeepLifeCatalog().scenarios;
  assert.equal(scenarios.length, 6);

  for (const sc of scenarios) {
    assert.ok(
      ALL_ORIGIN_IDS.includes(sc.originId as (typeof ALL_ORIGIN_IDS)[number]),
      `Scenario ${sc.id} has invalid originId: ${sc.originId}`
    );
    const eraCatalog = await loadFullEraCatalog(sc.eraId);
    const launched = createCharacter(
      eraCatalog,
      {
        name: `Test ${sc.id}`,
        eraId: sc.eraId,
        startingYear: sc.startingYear,
        speciesId: sc.speciesId,
        homeworld: sc.homeworld,
        factionId: sc.factionId,
        originId: sc.originId as (typeof ALL_ORIGIN_IDS)[number],
        startingAge: sc.startingAge,
        forceSensitive: sc.forceSensitive,
        scenarioId: sc.id,
      },
      () => 0.5
    );
    assert.equal(launched.eraId, sc.eraId, `Scenario ${sc.id} era mismatch`);
    assert.equal(launched.speciesId, sc.speciesId, `Scenario ${sc.id} species mismatch`);
    assert.equal(launched.factionId, sc.factionId, `Scenario ${sc.id} faction mismatch`);
    assert.equal(launched.originId, sc.originId, `Scenario ${sc.id} origin mismatch`);
    assert.equal(launched.homeworld, sc.homeworld, `Scenario ${sc.id} homeworld mismatch`);
    assert.equal(launched.activeScenario?.scenarioId, sc.id, `Scenario ${sc.id} activeScenario mismatch`);
  }
});

test('Children under Age 18 cannot unlock, retain, or equip public titles/epithets', async () => {
  const catalog = await loadFullEraCatalog('clone_wars');
  let child = createCharacter(
    catalog,
    {
      name: 'Mira Sol',
      eraId: 'clone_wars',
      speciesId: 'droid',
      homeworld: 'Corellia',
      factionId: 'independent_civilian',
      startingAge: 8,
      sandboxRules: { startingCreditsOverride: 150000 },
    },
    () => 0.5
  );
  child = {
    ...child,
    generation: 2,
    stats: { ...child.stats, combat: 90, intellect: 90, charisma: 90 },
    deepLife: {
      ...ensureDeepLifeState(child),
      unlockedEpithetIds: ['epithet_ironclad_duelist'],
      equippedEpithetId: 'epithet_ironclad_duelist',
    },
  };

  // Children cannot unlock or retain any titles
  assert.deepEqual(evaluateUnlockedEpithets(child), []);
  assert.equal(ensureDeepLifeState(child).equippedEpithetId, null);
  assert.deepEqual(ensureDeepLifeState(child).unlockedEpithetIds, []);

  // Attempting to equip a title as a child fails cleanly
  const attempt = equipEpithet(child, 'epithet_ironclad_duelist');
  assert.equal(attempt.ok, false);
  assert.equal(ensureDeepLifeState(attempt.state).equippedEpithetId, null);

  // Once the character reaches Age 18, eligible titles unlock and can be equipped
  const adult = { ...child, age: 18 };
  const adultUnlocked = evaluateUnlockedEpithets(adult);
  assert.ok(adultUnlocked.includes('epithet_ironclad_duelist'));
  const adultEquip = equipEpithet(adult, 'epithet_ironclad_duelist');
  assert.equal(adultEquip.ok, true);
  assert.equal(ensureDeepLifeState(adultEquip.state).equippedEpithetId, 'epithet_ironclad_duelist');
});

test('18+ Adult nightlife, secret affairs, high-stakes wagering, tattoos, Last Will, and strict Age 18+ gates', async () => {
  const catalog = await loadFullEraCatalog('age_of_rebellion');
  const minor = createCharacter(
    catalog,
    {
      name: 'Kira Sol',
      eraId: 'age_of_rebellion',
      speciesId: 'human',
      homeworld: 'Corellia',
      factionId: 'independent_civilian',
      startingAge: 15,
      sandboxRules: { startingCreditsOverride: 10000 },
    },
    () => 0.5
  );

  // Strict 18+ gates block minors from adult nightlife, vices, tattoos, and wills
  assert.equal(performAdultActivity(minor, 'cantina_fling', () => 0.5).ok, false);
  assert.equal(indulgeVice(minor, 'corellian_whiskey').ok, false);
  assert.equal(getBodyModOrTattoo(minor, 'ink_mythosaur').ok, false);
  assert.equal(updateWillDirective(minor, 'equal_children').ok, false);

  // At Age 18+, adult systems unlock cleanly
  let adult: CharacterState = {
    ...minor,
    age: 22,
    relationships: [
      { id: 'rel_sp', name: 'Dax Vane', role: 'Spouse', married: true, species: 'Human', affinity: 80, alive: true },
    ],
  };

  // High-stakes Canto Bight VIP win path
  const winRun = performAdultActivity(adult, 'canto_bight_vip', () => 0.1);
  assert.equal(winRun.ok, true);
  assert.ok(winRun.state.credits > adult.credits);
  assert.equal(ensureDeepLifeState(winRun.state).adultNightsCount, 1);

  // Secret affair scandal caught by spouse (next year)
  const nextYearAdult: CharacterState = { ...winRun.state, currentYear: winRun.state.currentYear + 1 };
  const affair = performAdultActivity(nextYearAdult, 'secret_affair', () => 0.1);
  assert.equal(affair.ok, true);
  assert.equal(ensureDeepLifeState(affair.state).scandalsSurvived, 1);
  const spouseAfter = affair.state.relationships.find((r) => r.id === 'rel_sp');
  assert.ok((spouseAfter?.affinity ?? 80) < 60);

  // Permanent tattoo & cyber mod
  const inked = getBodyModOrTattoo(affair.state, 'ink_mythosaur');
  assert.equal(inked.ok, true);
  assert.ok(ensureDeepLifeState(inked.state).ownedBodyModIds.includes('ink_mythosaur'));
  assert.equal(getBodyModOrTattoo(inked.state, 'ink_mythosaur').ok, false);

  // Last Will & Testament
  const willed = updateWillDirective(inked.state, 'spouse_and_heirs');
  assert.equal(willed.ok, true);
  assert.equal(ensureDeepLifeState(willed.state).willDirective, 'spouse_and_heirs');

  // Toggle mature mode off pauses nightlife cleanly
  const paused = toggleMatureContentMode(willed.state);
  assert.equal(ensureDeepLifeState(paused).matureContentEnabled, false);
  assert.equal(
    performAdultActivity({ ...paused, currentYear: paused.currentYear + 1 }, 'cantina_fling').ok,
    false
  );
});

test('Marriage tab and Friends list stay synchronized across undefined alive flags, prenups, cultural weddings, kin guards, and divorce', async () => {
  const catalog = await loadFullEraCatalog('age_of_rebellion');
  let char = createCharacter(
    catalog,
    {
      name: 'Corran Hale',
      eraId: 'age_of_rebellion',
      speciesId: 'human',
      homeworld: 'Corellia',
      factionId: 'independent_civilian',
      startingAge: 22,
      sandboxRules: { startingCreditsOverride: 25000 },
    },
    () => 0.5
  );

  // Meet a local neighbor (whose RelationshipRecord has alive: undefined by default)
  const met = meetLocalNeighbor(char, catalog, () => 0.25);
  assert.equal(met.success, true);
  const neighbor = met.state.relationships[met.state.relationships.length - 1];
  assert.ok(neighbor);

  // Add a second adult friend (with alive explicitly omitted), plus kin (sibling & in-law)
  char = {
    ...met.state,
    relationships: [
      ...met.state.relationships.map((r) =>
        r.id === neighbor.id ? { ...r, affinity: 80 } : r
      ),
      { id: 'rel_friend_2', name: 'Rina Tahl', role: 'Friend', species: 'Human', affinity: 85 },
      { id: 'rel_sibling', name: 'Daro Hale', role: 'Sibling', species: 'Human', affinity: 90 },
      { id: 'rel_parent', name: 'Lira Hale', role: 'Mother', species: 'Human', affinity: 90 },
    ],
  };

  // Kin cannot be courted, dated, proposed to, or culturally wed
  assert.equal(
    canCourtRelationship(char, char.relationships.find((r) => r.id === 'rel_sibling')!),
    false
  );
  assert.equal(goOnPlanetaryDate(char, 'rel_sibling', catalog).success, false);
  assert.equal(proposeWithVows(char, 'rel_sibling', true).ok, false);
  assert.equal(hostCulturalWedding(char, 'rel_sibling', 'cantina_banquet', catalog).success, false);
  assert.equal(proposeWithVows(char, 'rel_parent', false).ok, false);

  // Proposing with prenup works even when neighbor.alive was undefined
  const proposed = proposeWithVows(char, neighbor.id, true);
  assert.equal(proposed.ok, true);
  assert.equal(ensureDeepLifeState(proposed.state).prenupSigned, true);
  const activeSpouse = getActiveLivingSpouse(proposed.state);
  assert.equal(activeSpouse?.id, neighbor.id);
  assert.equal(activeSpouse?.married, true);
  assert.equal(activeSpouse?.role, 'Spouse');

  // Cannot marry a second living friend via either Marriage tab or Friends list cultural wedding
  const secondProp = proposeWithVows(proposed.state, 'rel_friend_2', false);
  assert.equal(secondProp.ok, false);
  const secondWed = hostCulturalWedding(proposed.state, 'rel_friend_2', 'cantina_banquet', catalog);
  assert.equal(secondWed.success, false);

  // Vow renewal via Friends list cultural wedding succeeds on existing spouse
  const renewal = hostCulturalWedding(proposed.state, neighbor.id, 'intimate_rite', catalog);
  assert.equal(renewal.success, true);
  assert.equal(getActiveLivingSpouse(renewal.state)?.id, neighbor.id);
  assert.equal(renewal.state.dailyLife?.weddingHistory.length, 1);

  // Divorcing via Friends list breakup action routes through formal divorceSpouse (10% prenup settlement)
  const creditsBeforeDiv = renewal.state.credits;
  const divorced = interactWithRelationship(renewal.state, neighbor.id, 'breakup');
  assert.equal(divorced.success, true);
  assert.equal(getActiveLivingSpouse(divorced.state), null);
  assert.equal(ensureDeepLifeState(divorced.state).prenupSigned, false);
  assert.equal(ensureDeepLifeState(divorced.state).divorceCount, 1);
  assert.equal(creditsBeforeDiv - divorced.state.credits, Math.round(creditsBeforeDiv * 0.1));
  const former = divorced.state.relationships.find((r) => r.id === neighbor.id);
  assert.equal(former?.role, 'Former Spouse');
  assert.equal(former?.married, false);

  // After divorce, marrying the second friend via Cultural Wedding (Friends list) syncs with Marriage tab
  const wedSecond = hostCulturalWedding(divorced.state, 'rel_friend_2', 'cantina_banquet', catalog);
  assert.equal(wedSecond.success, true);
  assert.equal(getActiveLivingSpouse(wedSecond.state)?.id, 'rel_friend_2');
  assert.equal(ensureDeepLifeState(wedSecond.state).prenupSigned, false);

  // Formal divorce from Marriage tab works cleanly on cultural-wedding spouse (35% joint settlement)
  const beforeJointDiv = wedSecond.state.credits;
  const jointDiv = divorceSpouse(wedSecond.state, 'rel_friend_2');
  assert.equal(jointDiv.ok, true);
  assert.equal(getActiveLivingSpouse(jointDiv.state), null);
  assert.equal(beforeJointDiv - jointDiv.state.credits, Math.round(beforeJointDiv * 0.35));
});

