import assert from 'node:assert/strict';
import test from 'node:test';
import {
  computeDynastyLegacySnapshot,
  getLifeChapterOverview,
  LIFE_CHAPTERS,
  performChapterRitual,
  resolveLifeChapter,
} from './lifeChapters';
import type { CharacterState, GameCatalog } from './types';

const mockCatalog = {
  eras: [
    {
      id: 'clone_wars',
      name: 'Clone Wars',
      shortName: 'Clone Wars',
      startYear: -22,
      endYear: -19,
      description: 'Republic and Separatist conflict.',
    },
  ],
  planets: [
    {
      id: 'naboo',
      name: 'Naboo',
      region: 'Mid Rim',
      controlling_faction: 'republic',
      available_services: ['cantina', 'medical_center'],
      crime_rate: 15,
      force_nexus: false,
      description: 'Pastoral lakes and marble plazas.',
    },
  ],
  factions: [],
  jobs: [],
  events: [],
  lore: [],
  starships: [],
  activities: [],
  species: [],
  forcePowers: [],
  careerMilestones: [],
  transitions: [],
} as unknown as GameCatalog;

function makeCharacter(overrides: Partial<CharacterState> = {}): CharacterState {
  return {
    id: 'test-char',
    name: 'Mira Solari',
    dynastyName: 'Solari',
    generation: 2,
    speciesId: 'human',
    speciesName: 'Human',
    eraId: 'clone_wars',
    factionId: 'republic',
    homeworldId: 'naboo',
    currentPlanetId: 'naboo',
    age: 26,
    currentYear: -21,
    alive: true,
    credits: 400,
    peakCredits: 400,
    actionsRemaining: 3,
    maxActionsPerYear: 3,
    stats: { health: 80, morale: 70, intellect: 40, combat: 30, charisma: 35 },
    statProgress: {},
    factionRep: { republic: 20 },
    relationships: [
      { id: 'r1', name: 'Doran Solari', role: 'Parent', affinity: 72, alive: true, age: 54 },
      { id: 'r2', name: 'Lira Solari', role: 'Child', affinity: 60, alive: true, age: 4 },
    ],
    ownedStarshipIds: ['n1'],
    heirloomId: 'h1',
    chronicle: [],
    realEstate: { properties: [{ id: 'p1', name: 'Lake Cottage', planetId: 'naboo', purchasePrice: 5000, annualUpkeep: 100, monthlyIncome: 0, condition: 90, purchasedYear: -25 }] },
    deepLife: { stress: 25, hobbyProgress: 0 } as unknown as CharacterState['deepLife'],
    homecoming: { standing: 24, album: [], threads: [], flights: 0, lastYear: -30 } as unknown as CharacterState['homecoming'],
    ...overrides,
  } as CharacterState;
}

test('resolveLifeChapter covers full age 0 to elder progression without gaps', () => {
  assert.equal(resolveLifeChapter(0).id, 'cradle');
  assert.equal(resolveLifeChapter(5).id, 'cradle');
  assert.equal(resolveLifeChapter(6).id, 'youngling');
  assert.equal(resolveLifeChapter(12).id, 'youngling');
  assert.equal(resolveLifeChapter(13).id, 'apprentice');
  assert.equal(resolveLifeChapter(17).id, 'apprentice');
  assert.equal(resolveLifeChapter(18).id, 'prime');
  assert.equal(resolveLifeChapter(39).id, 'prime');
  assert.equal(resolveLifeChapter(40).id, 'midlife');
  assert.equal(resolveLifeChapter(59).id, 'midlife');
  assert.equal(resolveLifeChapter(60).id, 'elder');
  assert.equal(resolveLifeChapter(118).id, 'elder');
  assert.equal(LIFE_CHAPTERS.length, 6);
});

test('getLifeChapterOverview computes progress and age-gates rituals cleanly', () => {
  const infant = getLifeChapterOverview(makeCharacter({ age: 2 }), mockCatalog);
  assert.equal(infant.chapter.id, 'cradle');
  assert.equal(infant.nextChapter?.id, 'youngling');
  assert.equal(infant.yearsToNextChapter, 4);
  assert.equal(infant.rituals.find((r) => r.id === 'reflect')?.available, true);
  assert.equal(infant.rituals.find((r) => r.id === 'mentor_kin')?.available, false);
  assert.equal(infant.rituals.find((r) => r.id === 'record_memoir')?.available, false);

  const elder = getLifeChapterOverview(makeCharacter({ age: 68 }), mockCatalog);
  assert.equal(elder.chapter.id, 'elder');
  assert.equal(elder.nextChapter, null);
  assert.equal(elder.progressPct, 100);
  assert.equal(elder.rituals.find((r) => r.id === 'record_memoir')?.title, 'Seal Dynasty Memoir');
});

test('performChapterRitual applies rewards, enforces once-per-year guard, and respects Sandbox Mode', () => {
  const base = makeCharacter({ age: 26, actionsRemaining: 2, credits: 200 });
  const meal = performChapterRitual(base, 'share_meal', mockCatalog);
  assert.equal(meal.success, true);
  assert.equal(meal.state.actionsRemaining, 1);
  assert.equal(meal.state.credits, 165);
  assert.ok(meal.state.stats.morale > base.stats.morale);
  assert.equal(meal.state.relationships[0].affinity, 78);
  assert.equal(meal.state.homecoming?.standing, 26);
  assert.ok((meal.state.deepLife?.stress ?? 99) < (base.deepLife?.stress ?? 0));

  // Second ritual in same year blocked
  const repeat = performChapterRitual(meal.state, 'reflect', mockCatalog);
  assert.equal(repeat.success, false);

  // Sandbox unlimitedActions works at 0 AP
  const sandbox = makeCharacter({
    age: 45,
    actionsRemaining: 0,
    sandboxRules: { unlimitedActions: true } as CharacterState['sandboxRules'],
  });
  const mentor = performChapterRitual(sandbox, 'mentor_kin', mockCatalog);
  assert.equal(mentor.success, true);
  assert.equal(mentor.state.relationships.find((r) => r.role === 'Child')?.affinity, 68);
  assert.equal(mentor.state.relationships.find((r) => r.role === 'Parent')?.affinity, 72);
});

test('computeDynastyLegacySnapshot reflects multi-generation holdings and family bonds', () => {
  const snap = computeDynastyLegacySnapshot(makeCharacter());
  assert.equal(snap.generation, 2);
  assert.equal(snap.dynastyName, 'Solari');
  assert.equal(snap.livingFamilyCount, 2);
  assert.equal(snap.strongBondCount, 1);
  assert.equal(snap.childrenCount, 1);
  assert.equal(snap.propertyCount, 1);
  assert.equal(snap.shipCount, 1);
  assert.ok(snap.standingScore >= 40 && snap.standingScore <= 100);
});
