import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import type { CharacterState, GameCatalog, PlanetData } from './types';
import {logArrival} from './travelLog';
import {
  WORLD_STANDING_TIERS,
  advanceWorldStoryChapter,
  assessWorldRegime,
  computeWorldChoiceChance,
  ensureWorldStoryState,
  formatWorldLandmarkProse,
  getActiveWorldStandingInfo,
  getActiveWorldStoryChapter,
  getCombinedWorldCostDiscounts,
  getHomeworldRootTrait,
  getPlanetTravelPreview,
  getStandingTierForScore,
  getWorldFootprintsSummary,
  inheritWorldStoryForHeir,
  recordWorldArrivalOnTravel,
  resolveCurrentWorldArrivalChoice,
  resolveWorldProfile,
  tickAnnualWorldStory,
} from './worldStoryEngine';

const planetsJsonPath = path.resolve(process.cwd(), 'public/data/planets.json');
const allPlanets = JSON.parse(fs.readFileSync(planetsJsonPath, 'utf-8')) as PlanetData[];

const mockCatalog = {
  eras: [],
  factions: [
    { id: 'galactic_republic', name: 'Galactic Republic', description: '', color: '#38bdf8' },
    { id: 'cis', name: 'Confederacy of Independent Systems', description: '', color: '#f97316' },
    { id: 'galactic_empire', name: 'Galactic Empire', description: '', color: '#ef4444' },
    { id: 'rebel_alliance', name: 'Rebel Alliance', description: '', color: '#f59e0b' },
    { id: 'hutt_cartel', name: 'Hutt Cartel', description: '', color: '#84cc16' },
  ],
  jobs: [],
  events: [],
  planets: allPlanets,
  assets: [],
  starships: [],
  milestones: [],
  transitions: [],
  activities: [],
  forcePowers: [],
} as unknown as GameCatalog;

function makeTestState(overrides: Partial<CharacterState> = {}): CharacterState {
  return {
    version: 1,
    id: 'test_char',
    name: 'Kaelen Voss',
    speciesId: 'human',
    speciesName: 'Human',
    homeworld: 'Coruscant',
    birthPlanetId: 'coruscant',
    currentPlanetId: 'coruscant',
    eraId: 'clone_wars',
    currentYear: -21,
    age: 24,
    lifespanMin: 75,
    lifespanMax: 95,
    alive: true,
    causeOfDeath: null,
    factionId: 'galactic_republic',
    factionRep: { galactic_republic: 25, cis: -45, hutt_cartel: 5 },
    stats: {
      health: 90,
      intellect: 62,
      combat: 54,
      charisma: 64,
      morale: 72,
    },
    credits: 3500,
    peakCredits: 3500,
    forceSensitive: true,
    forceLevel: 50,
    forceAlignment: 25,
    learnedForcePowerIds: [],
    currentJobId: null,
    yearsInCurrentJob: 0,
    careerHistory: [],
    ownedAssetIds: [],
    ownedStarshipIds: [],
    unlockedMilestoneIds: [],
    ownedUniqueGear: [],
    relationships: [],
    actionsRemaining: 4,
    maxActionsPerYear: 4,
    triggeredUniqueEvents: [],
    triggeredMilestones: [],
    triggeredTransitions: [],
    pendingTransitionId: null,
    pendingCareerMilestoneId: null,
    pendingEventId: null,
    prison: null,
    criminalRecord: 0,
    politicalCorruption: 0,
    politicalPromotionBoost: 0,
    galactic_heat: 10,
    activities_this_year: {},
    chronicle: [],
    ...overrides,
  };
}

test('all 178 planets in planets.json resolve valid world profiles with 3 landmarks and 3 chapters', () => {
  assert.ok(allPlanets.length >= 170, `Expected full galaxy catalog, got ${allPlanets.length}`);
  for (const planet of allPlanets) {
    const profile = resolveWorldProfile(planet, 'Galactic Republic');
    assert.ok(profile.landmarks.length >= 3, `${planet.id} missing landmarks`);
    assert.ok(profile.sensoryFlavor.length > 10, `${planet.id} missing sensoryFlavor`);
    assert.ok(profile.homeworldTrait.name.length > 2, `${planet.id} missing homeworldTrait`);
    assert.equal(profile.chapters.length, 3, `${planet.id} must have 3 storyline chapters`);
    for (const ch of profile.chapters) {
      assert.ok(ch.choices.length >= 2, `${planet.id} chapter ${ch.chapter} needs choices`);
      assert.ok(!ch.prompt.includes('{planet}'), `${planet.id} chapter prompt left uninterpolated`);
      assert.ok(!ch.landmark.includes('{planet}'), `${planet.id} landmark left uninterpolated`);
    }
  }
});

test('iconic planets resolve bespoke landmarks and homeworld traits', () => {
  const coruscant = allPlanets.find((p) => p.id === 'coruscant');
  const tatooine = allPlanets.find((p) => p.id === 'tatooine');
  const mandalore = allPlanets.find((p) => p.id === 'mandalore');

  const corProfile = resolveWorldProfile(coruscant, 'Galactic Republic');
  const tatProfile = resolveWorldProfile(tatooine, 'Hutt Cartel');
  const manProfile = resolveWorldProfile(mandalore, 'Mandalorians');

  assert.equal(corProfile.homeworldTrait.name, 'Coreworld Savvy');
  assert.ok(corProfile.landmarks.includes('Senate Plaza'));
  assert.equal(tatProfile.homeworldTrait.name, 'Twin-Sun Grit');
  assert.ok(tatProfile.landmarks.includes('Mos Eisley Spaceport'));
  assert.equal(manProfile.homeworldTrait.name, 'Beskar Resolve');
});

test('standing tiers map scores smoothly from -100 to +100', () => {
  assert.equal(WORLD_STANDING_TIERS.length, 7);
  assert.equal(getStandingTierForScore(-100).id, 'pariah');
  assert.equal(getStandingTierForScore(-20).id, 'wary_stranger');
  assert.equal(getStandingTierForScore(0).id, 'outsider');
  assert.equal(getStandingTierForScore(20).id, 'known_face');
  assert.equal(getStandingTierForScore(55).id, 'local_fixture');
  assert.equal(getStandingTierForScore(75).id, 'pillar');
  assert.equal(getStandingTierForScore(95).id, 'legend');
});

test('ensureWorldStoryState hydrates homeworld trait and starting standing cleanly', () => {
  const state = makeTestState();
  const ws = ensureWorldStoryState(state, mockCatalog);
  assert.equal(ws.homeworldPlanetId, 'coruscant');
  assert.equal(ws.homeworldTraitName, 'Coreworld Savvy');
  assert.equal(ws.worldRecords.coruscant.standing, 20);
  const homeInfo = getHomeworldRootTrait({ ...state, worldStory: ws }, mockCatalog);
  assert.equal(homeInfo.isCurrentlyHome, true);
  assert.equal(homeInfo.trait.name, 'Coreworld Savvy');
});

test('assessWorldRegime detects allied, neutral, and hostile regimes with fare and checkpoint modifiers', () => {
  const republicState = makeTestState({
    factionId: 'galactic_republic',
    eraId: 'clone_wars',
    galacticState: {
      planetControlOverrides: {
        coruscant: 'galactic_republic',
        geonosis: 'cis',
        tatooine: 'hutt_cartel',
      },
    } as unknown as CharacterState['galacticState'],
  });

  const allied = assessWorldRegime(republicState, 'coruscant', mockCatalog);
  const hostile = assessWorldRegime(republicState, 'geonosis', mockCatalog);
  const neutral = assessWorldRegime(republicState, 'tatooine', mockCatalog);

  assert.equal(allied.frictionLevel, 'allied');
  assert.equal(allied.travelFareModifierPct, -15);
  assert.equal(hostile.frictionLevel, 'hostile');
  assert.equal(hostile.travelFareModifierPct, 30);
  assert.ok(hostile.checkpointRiskPct > allied.checkpointRiskPct);
  assert.equal(neutral.frictionLevel, 'neutral');
});

test('travel triggers arrival vignette on first visit, skips on routine repeat, and re-triggers on regime shift', () => {
  let state = makeTestState();
  state = { ...state, worldStory: ensureWorldStoryState(state, mockCatalog) };

  // First visit to Tatooine -> triggers arrival vignette
  const firstTrip = recordWorldArrivalOnTravel(state, 'tatooine', mockCatalog);
  assert.equal(firstTrip.triggeredVignette, true);
  assert.ok(firstTrip.worldStory.pendingArrival);
  assert.equal(firstTrip.worldStory.pendingArrival?.reason, 'first_visit');
  assert.equal(firstTrip.worldStory.pendingArrival?.planetId, 'tatooine');

  // Resolve arrival vignette
  state = { ...state, currentPlanetId: 'tatooine', worldStory: firstTrip.worldStory, expansionState:logArrival(state,'tatooine',mockCatalog) };
  const resolved = resolveCurrentWorldArrivalChoice(
    state,
    firstTrip.worldStory.pendingArrival!.choices[0].id,
    mockCatalog,
    () => 0.1
  );
  assert.equal(resolved.success, true);
  assert.equal(resolved.state.worldStory?.pendingArrival, null);
  assert.ok((resolved.state.worldStory?.worldRecords.tatooine.standing ?? 0) > 0);
  assert.ok(resolved.state.chronicle[0].title.includes('Tatooine'));

  // Routine repeat visit to Tatooine -> no modal spam
  const secondTrip = recordWorldArrivalOnTravel(resolved.state, 'tatooine', mockCatalog);
  assert.equal(secondTrip.triggeredVignette, false);
  assert.equal(secondTrip.worldStory.pendingArrival, null);
  assert.ok(secondTrip.returnProse.includes('Tatooine'));

  // Regime changes on Tatooine -> re-triggers arrival vignette with reason='regime_change'
  const flippedState: CharacterState = {
    ...resolved.state,
    worldStory: secondTrip.worldStory,
    galacticState: {
      planetControlOverrides: { tatooine: 'cis' },
    } as unknown as CharacterState['galacticState'],
  };
  const thirdTrip = recordWorldArrivalOnTravel(flippedState, 'tatooine', mockCatalog);
  assert.equal(thirdTrip.triggeredVignette, true);
  assert.equal(thirdTrip.worldStory.pendingArrival?.reason, 'regime_change');
});

test('local chapter and arrival outcomes preserve signed household balances', () => {
  const indebted = makeTestState({ credits: -741, peakCredits: 3500 });
  const chapter = getActiveWorldStoryChapter(indebted, mockCatalog).chapter!;
  for (const [id, earned] of [['cor_c1_decode',420], ['cor_c1_report',180]] as const) {
    const choice = chapter.choices.find(c => c.id === id)!;
    assert.equal(choice.costCredits ?? 0, 0);
    assert.equal(choice.creditsDelta, earned);
    const result = advanceWorldStoryChapter(indebted, id, mockCatalog, () => 0);
    assert.equal(result.success, true);
    assert.equal(result.state.credits, -741 + earned);
    const repeat = advanceWorldStoryChapter(result.state, id, mockCatalog, () => 0);
    assert.equal(repeat.success, false);
    assert.equal(repeat.state.credits, result.state.credits);
  }
  const trip = recordWorldArrivalOnTravel(makeTestState(), 'tatooine', mockCatalog);
  assert.equal(trip.triggeredVignette, true);
  const pending = trip.worldStory.pendingArrival!;
  const free = pending.choices.find(c => c.id === 'arrival_civic_register')!;
  assert.equal(free.costCredits ?? 0, 0);
  assert.equal(free.creditsDelta, 120);
  // Stress the arrival settlement after the actual vignette is generated.
  // An indebted life may have a legitimate outstanding arrival on reload.
  const arrival = {...indebted, currentPlanetId:'tatooine', worldStory:trip.worldStory, expansionState:logArrival(indebted,'tatooine',mockCatalog)};
  const result = resolveCurrentWorldArrivalChoice(arrival, free.id, mockCatalog, () => 0);
  assert.equal(result.success, true);
  assert.equal(result.state.credits, -621);
  assert.equal(result.state.worldStory?.pendingArrival, null);
  const repeat = resolveCurrentWorldArrivalChoice(result.state, free.id, mockCatalog, () => 0);
  assert.equal(repeat.success, false);
  assert.equal(repeat.state.credits, -621);
  const paid = pending.choices.find(c => (c.costCredits ?? 0)>0)!;
  const blocked = resolveCurrentWorldArrivalChoice(arrival, paid.id, mockCatalog, () => 0);
  assert.equal(blocked.success, false);
  assert.equal(blocked.state.credits, -741);
});

test('3-chapter planetary storyline progresses once per year and records notable memories', () => {
  let state = makeTestState();
  state = { ...state, worldStory: ensureWorldStoryState(state, mockCatalog) };

  // Chapter 1
  const ch1Status = getActiveWorldStoryChapter(state, mockCatalog);
  assert.equal(ch1Status.chapterNumber, 1);
  assert.equal(ch1Status.canAdvanceThisYear, true);
  const res1 = advanceWorldStoryChapter(state, ch1Status.chapter!.choices[0].id, mockCatalog, () => 0.1);
  assert.equal(res1.success, true);
  assert.equal(res1.completedStoryline, false);
  state = res1.state;

  // Same year cannot advance Chapter 2 immediately
  const blocked = getActiveWorldStoryChapter(state, mockCatalog);
  assert.equal(blocked.chapterNumber, 2);
  assert.equal(blocked.canAdvanceThisYear, false);

  // Next year -> Chapter 2
  state = { ...state, currentYear: state.currentYear + 1, age: state.age + 1 };
  const ch2Status = getActiveWorldStoryChapter(state, mockCatalog);
  assert.equal(ch2Status.canAdvanceThisYear, true);
  const res2 = advanceWorldStoryChapter(state, ch2Status.chapter!.choices[0].id, mockCatalog, () => 0.1);
  assert.equal(res2.success, true);
  state = res2.state;

  // Next year -> Chapter 3 finale
  state = { ...state, currentYear: state.currentYear + 1, age: state.age + 1 };
  const ch3Status = getActiveWorldStoryChapter(state, mockCatalog);
  assert.equal(ch3Status.chapterNumber, 3);
  const res3 = advanceWorldStoryChapter(state, ch3Status.chapter!.choices[0].id, mockCatalog, () => 0.1);
  assert.equal(res3.success, true);
  assert.equal(res3.completedStoryline, true);
  state = res3.state;

  const finalRec = state.worldStory!.worldRecords.coruscant;
  assert.equal(finalRec.storyCompleted, true);
  assert.equal(finalRec.notableMemories.length, 3);
  assert.ok(finalRec.standing >= 70, `Expected high standing after 3-chapter arc, got ${finalRec.standing}`);
});

test('tickAnnualWorldStory increments residency years, applies standing morale, and detects regime shifts', () => {
  let state = makeTestState({
    galacticState: {
      planetControlOverrides: { coruscant: 'galactic_republic' },
    } as unknown as CharacterState['galacticState'],
  });
  state = { ...state, worldStory: ensureWorldStoryState(state, mockCatalog) };
  const startYears = state.worldStory!.worldRecords.coruscant.yearsLived;

  // Normal year tick
  const tick1 = tickAnnualWorldStory(state, mockCatalog);
  assert.equal(tick1.regimeShifted, false);
  assert.equal(tick1.state.worldStory!.worldRecords.coruscant.yearsLived, startYears + 1);

  // Regime flips while living on planet
  const flipped: CharacterState = {
    ...tick1.state,
    currentYear: tick1.state.currentYear + 1,
    galacticState: {
      planetControlOverrides: { coruscant: 'cis' },
    } as unknown as CharacterState['galacticState'],
  };
  const tick2 = tickAnnualWorldStory(flipped, mockCatalog);
  assert.equal(tick2.regimeShifted, true);
  assert.ok(tick2.regimeShiftSummary?.includes('Confederacy of Independent Systems'));
  assert.equal(tick2.state.worldStory!.lastRegimeAlertYear, flipped.currentYear);
  assert.equal(tick2.state.chronicle[0].title, 'Regime Shift on Coruscant');
});

test('inheritWorldStoryForHeir grants heir own birth trait and scales parental world standing', () => {
  const parent = makeTestState({
    name: 'Jaina Voss',
    worldStory: {
      homeworldPlanetId: 'coruscant',
      homeworldName: 'Coruscant',
      homeworldTraitId: 'root_coruscant',
      homeworldTraitName: 'Coreworld Savvy',
      worldRecords: {
        coruscant: {
          planetId: 'coruscant',
          planetName: 'Coruscant',
          standing: 84,
          yearsLived: 25,
          visits: 3,
          lastSeenControllerId: 'galactic_republic',
          storyChapter: 3,
          storyCompleted: true,
          notableMemories: ['saved the plaza'],
          firstVisitYear: -45,
          lastVisitYear: -10,
        },
        naboo: {
          planetId: 'naboo',
          planetName: 'Naboo',
          standing: 60,
          yearsLived: 6,
          visits: 2,
          lastSeenControllerId: 'galactic_republic',
          storyChapter: 2,
          storyCompleted: false,
          notableMemories: [],
          firstVisitYear: -20,
          lastVisitYear: -14,
        },
      },
      pendingArrival: null,
      lastStoryStepYear: -12,
      lastRegimeAlertYear: null,
    },
  });

  const child = makeTestState({
    name: 'Milo Voss',
    homeworld: 'Naboo',
    birthPlanetId: 'naboo',
    currentPlanetId: 'naboo',
    age: 18,
    worldStory: undefined,
  });

  const inherited = inheritWorldStoryForHeir(parent, child, mockCatalog);
  assert.equal(inherited.homeworldPlanetId, 'naboo');
  assert.equal(inherited.homeworldTraitName, 'Theed Grace');
  assert.ok(inherited.worldRecords.coruscant.standing >= 30);
  assert.equal(inherited.worldRecords.coruscant.visits, 0); // Heir still gets their own first arrival!
  assert.ok(inherited.worldRecords.naboo.standing >= 30);
});

test('discounts, travel preview, footprints, and landmark prose helpers return coherent data', () => {
  let state = makeTestState();
  state = { ...state, worldStory: ensureWorldStoryState(state, mockCatalog) };
  const discounts = getCombinedWorldCostDiscounts(state, 'coruscant', mockCatalog);
  assert.ok(discounts.rentDiscountPct >= 6);
  assert.ok(discounts.mealDiscountPct >= 10);

  const info = getActiveWorldStandingInfo(state, 'coruscant', mockCatalog);
  assert.equal(info.tier.id, 'known_face');
  assert.ok(info.progressPct >= 0 && info.progressPct <= 100);

  const preview = getPlanetTravelPreview(state, 'tatooine', mockCatalog);
  assert.equal(preview.visited, false);
  assert.equal(preview.willTriggerArrival, true);
  assert.equal(preview.storyBadgeLabel, 'Unexplored Storyline');

  const footprints = getWorldFootprintsSummary(state, mockCatalog);
  assert.equal(footprints.length, 1);
  assert.equal(footprints[0].planetId, 'coruscant');

  const prose = formatWorldLandmarkProse(state, mockCatalog, 'birth');
  assert.ok(prose.includes('Senate Plaza'));
  assert.ok(prose.includes('Coreworld Savvy'));

  const odds = computeWorldChoiceChance(state, { stat: 'charisma', difficulty: 50 });
  assert.ok(odds >= 15 && odds <= 95);
});
