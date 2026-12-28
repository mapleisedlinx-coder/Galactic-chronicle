import test from 'node:test';
import assert from 'node:assert/strict';
import { BASE_CATALOG } from './catalog';
import { createCharacter } from './engine';
import {
  STORY_SUBTAB_ORDER,
  getCanonicalSubTabLabel,
  getUnlockedPathOperations,
  getVisibleGalaxySubTabs,
  getVisiblePathSubTabs,
  getVisibleSelfSubTabs,
  isGalaxySenateUnlocked,
  isPathOperationsUnlocked,
  resolveGalaxySubTab,
  resolvePathSubTab,
  resolveSelfSubTab,
  resolveStorySubTab,
} from './subTabNavigation';

function makeState(overrides: Partial<ReturnType<typeof createCharacter>> = {}) {
  const base = createCharacter(BASE_CATALOG, {
    name: 'Kaelen Vos',
    eraId: 'galactic_civil_war',
    speciesId: 'human',
    factionId: 'galactic_empire',
    homeworld: 'coruscant',
    gender: 'male',
  });
  return { ...base, ...overrides };
}

test('Story always exposes 2 archival segments and maps legacy archive/profile sub-tabs cleanly', () => {
  assert.deepEqual([...STORY_SUBTAB_ORDER], ['feed', 'archive']);
  assert.equal(resolveStorySubTab('feed'), 'feed');
  assert.equal(resolveStorySubTab('play'), 'play');
  assert.equal(resolveStorySubTab('dispatch'), 'dispatch');
  assert.equal(resolveStorySubTab('archive'), 'archive');
  assert.equal(resolveStorySubTab('lore_codex'), 'archive');
  assert.equal(resolveStorySubTab('saga_crawl'), 'archive');
  assert.equal(resolveStorySubTab('pulse'), 'archive');
  assert.equal(resolveStorySubTab(undefined), 'feed');
});

test('Self consolidates 9 legacy sub-tabs into 4 segments and locks to Wealth/Cell during detention', () => {
  const adult = makeState({ age: 24, prison: null });
  assert.deepEqual(getVisibleSelfSubTabs(adult), ['living', 'family', 'wealth', 'gear']);

  assert.equal(resolveSelfSubTab('daily', false), 'living');
  assert.equal(resolveSelfSubTab('health', false), 'living');
  assert.equal(resolveSelfSubTab('home', false), 'living');
  assert.equal(resolveSelfSubTab('family', false), 'family');
  assert.equal(resolveSelfSubTab('pets', false), 'family');
  assert.equal(resolveSelfSubTab('legacy', false), 'family');
  assert.equal(resolveSelfSubTab('shop', false), 'wealth');
  assert.equal(resolveSelfSubTab('crime', false), 'wealth');
  assert.equal(resolveSelfSubTab('trade_market', false), 'wealth');
  assert.equal(resolveSelfSubTab('ships', false), 'gear');
  assert.equal(resolveSelfSubTab('travel', false), 'gear');
  assert.equal(resolveSelfSubTab('gear', false), 'gear');

  const prisoner = makeState({
    age: 26,
    prison: {
      facilityName: 'Kessel Detention Block',
      rulingFactionId: 'galactic_empire',
      yearsRemaining: 3,
      totalSentence: 5,
      crimeReason: 'Smuggling',
      securityLevel: 4,
      escapeAttempts: 0,
    },
  });
  assert.deepEqual(getVisibleSelfSubTabs(prisoner), ['wealth']);
  assert.equal(resolveSelfSubTab('living', true), 'wealth');
  assert.equal(resolveSelfSubTab('gear', true), 'wealth');
});

test('Path hides Operations until Tier 3+ or Sandbox Mode is active, keeping 3 early segments', () => {
  const earlyAdult = makeState({ age: 20, highestRankTier: 1, currentJobId: null });
  assert.equal(isPathOperationsUnlocked(earlyAdult, BASE_CATALOG, false), false);
  assert.deepEqual(getUnlockedPathOperations(earlyAdult, BASE_CATALOG, false), []);
  assert.deepEqual(getVisiblePathSubTabs(earlyAdult, BASE_CATALOG, false), [
    'duty',
    'company',
    'jobs',
    'missions',
  ]);
  assert.equal(resolvePathSubTab('company', false), 'company');
  assert.equal(resolvePathSubTab('business', false), 'company');

  assert.equal(resolvePathSubTab('syndicate', false), 'duty');
  assert.equal(resolvePathSubTab('fleet_covert', false), 'duty');
  assert.equal(resolvePathSubTab('sovereignty', false), 'duty');
  assert.equal(resolvePathSubTab('supremacy', false), 'duty');

  assert.equal(resolvePathSubTab('planet', false), 'missions');
  assert.equal(resolvePathSubTab('racing_guild', false), 'missions');
  assert.equal(resolvePathSubTab('force_stories', false), 'missions');
  assert.equal(resolvePathSubTab('unknown_regions', false), 'missions');

  assert.equal(isPathOperationsUnlocked(earlyAdult, BASE_CATALOG, true), true);
  assert.deepEqual(getVisiblePathSubTabs(earlyAdult, BASE_CATALOG, true), [
    'duty',
    'company',
    'jobs',
    'missions',
    'ops',
  ]);
  assert.equal(getUnlockedPathOperations(earlyAdult, BASE_CATALOG, true).length, 4);
  assert.equal(resolvePathSubTab('syndicate', true), 'ops');
  assert.equal(resolvePathSubTab('supremacy', true), 'ops');
});

test('Galaxy hides Senate until unlocked or Sandbox Mode is active, keeping News and Lore accessible', () => {
  const earlyAdult = makeState({ age: 20, highestRankTier: 1, currentJobId: null });
  assert.equal(isGalaxySenateUnlocked(earlyAdult, BASE_CATALOG, false), false);
  assert.deepEqual(getVisibleGalaxySubTabs(earlyAdult, BASE_CATALOG, false), [
    'holomap',
    'factions',
    'timeline',
    'news',
    'codex',
  ]);

  assert.equal(resolveGalaxySubTab('wars', false), 'factions');
  assert.equal(resolveGalaxySubTab('era_intel', false), 'timeline');
  assert.equal(resolveGalaxySubTab('senate', false), 'factions');
  assert.equal(resolveGalaxySubTab('galaxy_sieges', false), 'holomap');

  assert.equal(isGalaxySenateUnlocked(earlyAdult, BASE_CATALOG, true), true);
  assert.deepEqual(getVisibleGalaxySubTabs(earlyAdult, BASE_CATALOG, true), [
    'holomap',
    'factions',
    'timeline',
    'news',
    'codex',
    'senate',
  ]);
  assert.equal(resolveGalaxySubTab('senate', true), 'senate');
});

test('Canonical labels stay concise and human-readable', () => {
  assert.equal(getCanonicalSubTabLabel('self', 'living'), 'Living');
  assert.equal(getCanonicalSubTabLabel('self', 'family'), 'People');
  assert.equal(getCanonicalSubTabLabel('self', 'wealth'), 'Wealth');
  assert.equal(
    getCanonicalSubTabLabel('self', 'gear', { age: 24, prison: null, forceSensitive: true }),
    'Gear & Force'
  );
  assert.equal(getCanonicalSubTabLabel('path', 'company'), 'Company HQ');
  assert.equal(getCanonicalSubTabLabel('path', 'missions'), 'Missions');
  assert.equal(getCanonicalSubTabLabel('path', 'ops'), 'Operations');
  assert.equal(getCanonicalSubTabLabel('galaxy', 'holomap'), 'Map');
  assert.equal(getCanonicalSubTabLabel('chronicle', 'archive'), 'Story Maker');
});

test('relocated journal controls retain distinct, readable destinations and detention locks', () => {
  assert.equal(resolveSelfSubTab('year'), 'year');
  assert.equal(resolveSelfSubTab('adventures'), 'adventures');
  assert.equal(resolveSelfSubTab('adventures', true), 'wealth');
  assert.equal(resolveSelfSubTab('news', true), 'news');
  assert.equal(resolveSelfSubTab('codex', true), 'codex');
  assert.equal(resolveGalaxySubTab('dispatch'), 'news');
  assert.equal(resolveGalaxySubTab('lore_codex'), 'codex');
  assert.equal(getCanonicalSubTabLabel('chronicle', 'feed'), 'History');
  assert.equal(getCanonicalSubTabLabel('self', 'year'), 'Year plans');
  assert.equal(getCanonicalSubTabLabel('galaxy', 'codex'), 'Lore');
});
