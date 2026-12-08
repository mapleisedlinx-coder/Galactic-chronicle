import test from 'node:test';
import assert from 'node:assert/strict';
import { BASE_CATALOG } from './catalog';
import { createCharacter } from './engine';
import { ensureStoryEngineState } from './storyEngine';
import { ensureLivingCompanionState, getAllLivingCompanions } from './livingCompanions';
import {
  PRIMARY_TAB_ORDER,
  buildBreadcrumbTrail,
  computeTabBadges,
  createDefaultNavigationPrefs,
  detectHorizontalSwipe,
  getAdjacentTab,
  popNavFrame,
  pushNavFrame,
  recordRecentAction,
  saveLastSubTab,
  togglePinnedAction,
  type NavFrame,
} from './navigation';

test('default navigation prefs seed 4 pinned actions cleanly', () => {
  const prefs = createDefaultNavigationPrefs();
  assert.equal(prefs.initialized, true);
  assert.equal(prefs.pinnedActionIds.length, 4);
  assert.deepEqual(prefs.recentActionIds, []);
  assert.deepEqual(prefs.lastSubTabs, {});
});

test('togglePinnedAction pins, unpins, enforces max 8, and rejects unsafe keys', () => {
  let prefs = createDefaultNavigationPrefs();
  const initialCount = prefs.pinnedActionIds.length;

  // Unpin an existing item
  const unpinned = togglePinnedAction(prefs, 'lightsaber_forge');
  assert.equal(unpinned.pinnedActionIds.includes('lightsaber_forge'), false);
  assert.equal(unpinned.pinnedActionIds.length, initialCount - 1);

  // Pin it back
  const repinned = togglePinnedAction(unpinned, 'lightsaber_forge');
  assert.equal(repinned.pinnedActionIds[0], 'lightsaber_forge');

  // Enforce cap of 8
  prefs = repinned;
  for (let i = 1; i <= 10; i++) {
    prefs = togglePinnedAction(prefs, `custom_action_${i}`);
  }
  assert.equal(prefs.pinnedActionIds.length, 8);

  // Ignore unsafe prototype keys
  const unchanged = togglePinnedAction(prefs, '__proto__');
  assert.deepEqual(unchanged.pinnedActionIds, prefs.pinnedActionIds);
});

test('recordRecentAction deduplicates, prepends latest, and caps at 6', () => {
  let prefs = createDefaultNavigationPrefs();
  const actions = ['a1', 'a2', 'a3', 'a4', 'a5', 'a6', 'a7', 'a2'];
  for (const id of actions) {
    prefs = recordRecentAction(prefs, id);
  }
  assert.equal(prefs.recentActionIds.length, 6);
  assert.equal(prefs.recentActionIds[0], 'a2');
  assert.equal(prefs.recentActionIds.filter((id) => id === 'a2').length, 1);
  assert.equal(prefs.recentActionIds.includes('a1'), false);
});

test('saveLastSubTab persists per-tab sub-tab without mutating unrelated tabs', () => {
  let prefs = createDefaultNavigationPrefs();
  prefs = saveLastSubTab(prefs, 'chronicle', 'saga_crawl');
  prefs = saveLastSubTab(prefs, 'life', 'trade_market');
  assert.equal(prefs.lastSubTabs.chronicle, 'saga_crawl');
  assert.equal(prefs.lastSubTabs.life, 'trade_market');
  assert.equal(prefs.lastSubTabs.career, undefined);

  // No-op if identical value
  const same = saveLastSubTab(prefs, 'life', 'trade_market');
  assert.equal(same, prefs);
});

test('computeTabBadges surfaces unread story, actions, and prison cell badges', () => {
  const catalog = BASE_CATALOG;
  let char = createCharacter(catalog, {
    name: 'Navigation Test Jedi',
    eraId: 'clone_wars',
    startingAge: 22,
    forceSensitive: true,
  });

  const baseBadges = computeTabBadges(char, catalog, 'galactic');
  assert.equal(baseBadges.chronicle.alert, true);
  assert.equal(baseBadges.chronicle.label, 'New');
  assert.ok(baseBadges.activities.count >= char.actionsRemaining);

  // Imprisoned character shows Cell alert on Life tab and 0 open actions
  char = {
    ...char,
    prison: {
      facilityName: 'Republic Judiciary Central Detention Center',
      rulingFactionId: 'galactic_republic',
      yearsRemaining: 2,
      totalSentence: 2,
      securityLevel: 4,
      crimeReason: 'Smuggling',
      escapeAttempts: 0,
    },
  };
  const prisonBadges = computeTabBadges(char, catalog, null);
  assert.equal(prisonBadges.life.alert, true);
  assert.equal(prisonBadges.life.label, 'Cell');

  // Urgent clock and companion quest-ready alerts surface cleanly
  const baseStoryEngine = ensureStoryEngineState(char);
  const baseCompanions = ensureLivingCompanionState(char);
  const realCompanionId = getAllLivingCompanions()[0]?.id ?? 'comp_test_1';
  const withClockAndCompanion = {
    ...char,
    prison: null,
    storyEngine: {
      ...baseStoryEngine,
      clocks: [
        {
          id: 'clock_urgent_1',
          templateId: 'inquisitor_sweep',
          title: 'Inquisitor Sweep',
          kind: 'threat' as const,
          segments: 3,
          maxSegments: 4,
          tickPerYear: 1,
          actionLabel: 'Evade Sweep',
          summary: 'Imperial sweep closing in',
          completionSummary: 'Ambushed in orbit',
          defuseSummary: 'Evaded the patrol grid',
          startedYear: char.currentYear,
          status: 'active' as const,
        },
      ],
    },
    livingCompanions: {
      ...baseCompanions,
      roster: [
        {
          companionId: realCompanionId,
          recruitedYear: char.currentYear - 1,
          loyalty: 45,
          stageOneCompleted: false,
          stageTwoCompleted: false,
          bloodOathActive: false,
        },
      ],
      featuredCompanionId: realCompanionId,
    },
  };
  const urgentBadges = computeTabBadges(withClockAndCompanion, catalog, null);
  assert.equal(urgentBadges.chronicle.alert, true);
  assert.equal(urgentBadges.chronicle.count, 1);
  assert.equal(urgentBadges.life.count, 1);

  // Deceased character with living child shows Heir badge
  const deadWithHeir = {
    ...char,
    alive: false,
    prison: null,
    relationships: [
      ...(char.relationships ?? []),
      {
        id: 'child_1',
        name: 'Talia Vey',
        role: 'Child',
        species: char.speciesName,
        affinity: 85,
        isChild: true,
        age: 18,
        gender: 'female' as const,
        speciesId: char.speciesId,
        forceSensitive: true,
        alive: true,
      },
    ],
  };
  const deadBadges = computeTabBadges(deadWithHeir, catalog, null);
  assert.equal(deadBadges.life.label, 'Heir');
  assert.equal(deadBadges.activities.count, 0);
});

test('navigation frame stack pushes, deduplicates, pops, and builds breadcrumb trails', () => {
  let stack: NavFrame[] = [];
  const f1: NavFrame = {
    kind: 'tab',
    tab: 'chronicle',
    subTab: 'feed',
    scrollY: 420,
    label: 'Story',
  };
  const f2: NavFrame = {
    kind: 'hub',
    category: 'all',
    label: 'All Actions',
  };

  stack = pushNavFrame(stack, f1);
  // Duplicate top frame is ignored
  stack = pushNavFrame(stack, { ...f1 });
  assert.equal(stack.length, 1);

  stack = pushNavFrame(stack, f2);
  assert.equal(stack.length, 2);

  const trail = buildBreadcrumbTrail(stack, 'Lightsaber Forge');
  assert.deepEqual(trail, ['Story', 'All Actions', 'Lightsaber Forge']);

  const firstPop = popNavFrame(stack);
  assert.equal(firstPop.popped?.kind, 'hub');
  assert.equal(firstPop.nextStack.length, 1);

  const secondPop = popNavFrame(firstPop.nextStack);
  assert.equal(secondPop.popped?.kind, 'tab');
  if (secondPop.popped?.kind === 'tab') {
    assert.equal(secondPop.popped.scrollY, 420);
  }
  assert.equal(secondPop.nextStack.length, 0);
});

test('detectHorizontalSwipe and getAdjacentTab enforce distance, vertical dominance, and bounds', () => {
  // Valid left swipe -> next tab
  assert.equal(detectHorizontalSwipe(-90, 12, 240), 'next');
  // Valid right swipe -> prev tab
  assert.equal(detectHorizontalSwipe(85, -18, 220), 'prev');
  // Too short
  assert.equal(detectHorizontalSwipe(-40, 5, 200), null);
  // Vertical scroll dominance
  assert.equal(detectHorizontalSwipe(-75, 70, 200), null);
  // Too slow
  assert.equal(detectHorizontalSwipe(-120, 0, 900), null);

  assert.equal(getAdjacentTab(PRIMARY_TAB_ORDER[0], 'prev'), null);
  assert.equal(getAdjacentTab(PRIMARY_TAB_ORDER[0], 'next'), 'career');
  assert.equal(getAdjacentTab(PRIMARY_TAB_ORDER[4], 'next'), null);
  assert.equal(getAdjacentTab(PRIMARY_TAB_ORDER[4], 'prev'), 'factions');
});
