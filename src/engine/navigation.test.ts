import test from 'node:test';
import assert from 'node:assert/strict';
import { BASE_CATALOG } from './catalog';
import { buildCatalogForEra } from './testCatalog';
import { ADULT_AGE, ageUpYear, createCharacter, ensureGalacticTimelineState } from './engine';
import { buildGalaxyCommandDesk, deriveGalaxyHotspot } from './commandDesk';
import { lifePriorities } from './lifePriorities';
import { buildTodayPriorityDeck } from './todayDeck';
import { ensureLivingCompanionState, getAllLivingCompanions } from './livingCompanions';
import {
  PRIMARY_TAB_ORDER,
  buildBreadcrumbTrail,
  computeNextTurnDirective,
  computePrioritySuggestions,
  computeTabBadges,
  createDefaultNavigationPrefs,
  detectHorizontalSwipe,
  getAdjacentTab,
  getLifeStageProfile,
  getVisiblePrimaryTabs,
  migrateLegacyTabId,
  popNavFrame,
  pushNavFrame,
  saveLastSubTab,
  toggleSimpleMode,
  type NavFrame,
} from './navigation';

test('default navigation prefs initialize cleanly with empty sub-tab history', () => {
  const prefs = createDefaultNavigationPrefs();
  assert.equal(prefs.initialized, true);
  assert.deepEqual(prefs.lastSubTabs, {});
  assert.equal(prefs.showAllUnlocked, false);
});

test('migrateLegacyTabId maps legacy IDs to Life and Career and keeps Assets distinct', () => {
  assert.equal(migrateLegacyTabId('assets'), 'assets');
  assert.equal(migrateLegacyTabId('chronicle'), 'chronicle');
  assert.equal(migrateLegacyTabId('life'), 'self');
  assert.equal(migrateLegacyTabId('self'), 'self');
  assert.equal(migrateLegacyTabId('career'), 'path');
  assert.equal(migrateLegacyTabId('activities'), 'path');
  assert.equal(migrateLegacyTabId('path'), 'path');
  assert.equal(migrateLegacyTabId('factions'), 'galaxy');
  assert.equal(migrateLegacyTabId('galaxy'), 'galaxy');
  assert.equal(migrateLegacyTabId('unknown_tab'), 'chronicle');
  assert.equal(migrateLegacyTabId(null), 'chronicle');
});

test('saveLastSubTab persists per-tab sub-tab without mutating unrelated tabs and rejects unsafe keys', () => {
  let prefs = createDefaultNavigationPrefs();
  prefs = saveLastSubTab(prefs, 'chronicle', 'saga_crawl');
  prefs = saveLastSubTab(prefs, 'self', 'trade_market');
  assert.equal(prefs.lastSubTabs.chronicle, 'saga_crawl');
  assert.equal(prefs.lastSubTabs.assets, 'trade_market');
  assert.equal(prefs.lastSubTabs.self, undefined);
  assert.equal(prefs.lastSubTabs.path, undefined);

  // No-op if identical value or unsafe prototype key
  const same = saveLastSubTab(prefs, 'self', 'trade_market');
  assert.equal(same, prefs);
  const unsafe = saveLastSubTab(prefs, 'self', '__proto__');
  assert.equal(unsafe, prefs);
});

test('getLifeStageProfile adapts tabs and sub-tabs across childhood, teen, adult, prison, and override', () => {
  const catalog = BASE_CATALOG;
  const child = createCharacter(catalog, {
    name: 'Kaelen Young',
    eraId: 'clone_wars',
    startingAge: 3,
    forceSensitive: false,
  });

  const earlyProfile = getLifeStageProfile(child, false);
  assert.equal(earlyProfile.id, 'early_childhood');
  assert.equal(earlyProfile.isYouth, true);
  assert.equal(earlyProfile.tabLabels.path, 'Grow');
  assert.deepEqual(earlyProfile.visiblePathModes, ['ops']);
  assert.deepEqual(earlyProfile.visibleSelfSubTabs, ['family_daily', 'fame_legacy']);

  // Veteran override reveals all menus regardless of age
  const unlockedEarly = getLifeStageProfile(child, true);
  assert.equal(unlockedEarly.id, 'early_childhood');
  assert.ok(unlockedEarly.visiblePathModes.includes('career'));
  assert.ok(unlockedEarly.visibleSelfSubTabs.includes('trade_market'));

  // Youth (6-12) unlocks gear/force and career preview
  const youthProfile = getLifeStageProfile({ ...child, age: 9 }, false);
  assert.equal(youthProfile.id, 'youth');
  assert.equal(youthProfile.tabLabels.path, 'Youth');
  assert.ok(youthProfile.visibleSelfSubTabs.includes('gear_force_crime'));

  // Teen (13-16) unlocks career preview
  const teenProfile = getLifeStageProfile({ ...child, age: 15 }, false);
  assert.equal(teenProfile.id, 'teen');
  assert.ok(teenProfile.visiblePathModes.includes('career'));

  // Adult (17+) unlocks full galaxy
  const adultProfile = getLifeStageProfile({ ...child, age: 22 }, false);
  assert.equal(adultProfile.id, 'adult');
  assert.equal(adultProfile.isYouth, false);
  assert.equal(adultProfile.tabLabels.path, 'Career');
  assert.equal(adultProfile.tabLabels.galaxy, 'Galaxy');

  // Imprisoned flags incarceration and relabels Self tab to Cell
  const prisonProfile = getLifeStageProfile(
    {
      ...child,
      age: 22,
      prison: {
        facilityName: 'Narkina 5',
        rulingFactionId: 'galactic_empire',
        yearsRemaining: 3,
        totalSentence: 3,
        securityLevel: 5,
        crimeReason: 'Sedition',
        escapeAttempts: 0,
      },
    },
    false
  );
  assert.equal(prisonProfile.isIncarcerated, true);
  assert.equal(prisonProfile.tabLabels.self, 'Cell');
});

test('computeNextTurnDirective prioritizes prison, critical health, youth activities, and adult path', () => {
  const catalog = BASE_CATALOG;
  const kid = createCharacter(catalog, {
    name: 'Cassian Kid',
    eraId: 'galactic_civil_war',
    startingAge: 8,
    forceSensitive: false,
  });

  const kidDirective = computeNextTurnDirective(kid, catalog);
  assert.ok(kidDirective);
  assert.equal(kidDirective.actionKind, 'switch_tab');
  assert.equal(kidDirective.targetTab, 'path');
  assert.equal(kidDirective.targetSubTab, 'planet');

  const injuredAdult = createCharacter(catalog, {
    name: 'Bix Adult',
    eraId: 'galactic_civil_war',
    startingAge: 24,
    forceSensitive: false,
  });
  injuredAdult.stats.health = 20;
  const healthDirective = computeNextTurnDirective(injuredAdult, catalog);
  assert.ok(healthDirective);
  assert.equal(healthDirective.id, 'medical_alert');
  assert.equal(healthDirective.tone, 'red');

  const healthyUnemployed = createCharacter(catalog, {
    name: 'Luthen Free',
    eraId: 'galactic_civil_war',
    startingAge: 24,
    forceSensitive: false,
  });
  healthyUnemployed.currentJobId = null;
  const jobDirective = computeNextTurnDirective(healthyUnemployed, catalog);
  assert.ok(jobDirective);
  assert.equal(jobDirective.id, 'select_career');
  assert.equal(jobDirective.targetTab, 'path');
});

test('computeTabBadges surfaces unread story, active campaigns, and prison cell badges', () => {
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
  assert.deepEqual(baseBadges.chronicle.reasons, ['Unread galactic event']);
  assert.equal(baseBadges.chronicle.summary, 'Unread galactic event');
  assert.deepEqual(baseBadges.chronicle.items[0], {
    text: 'Unread galactic event',
    targetTab: 'chronicle',
    targetSubTab: 'feed',
    scrollTargetId: 'chronicle-log',
    urgent: true,
  });
  assert.equal(baseBadges.path.count, computeTabBadges({ ...char, actionsRemaining: 0 }, catalog).path.count);
  const lowHpBadges = computeTabBadges({ ...char, stats: { ...char.stats, health: 74 } }, catalog);
  assert.equal(lowHpBadges.self.alert, true);
  assert.ok(lowHpBadges.self.reasons.includes('Low health (below 75)'));
  assert.ok(lowHpBadges.self.summary?.includes('Low health (below 75)'));
  assert.equal(lowHpBadges.self.items[0]?.targetSubTab, 'living');
  assert.equal(lowHpBadges.self.items[0]?.scrollTargetId, 'medbay-recovery-panel');

  // Imprisoned character shows Cell alert on Self tab and 0 open actions on Path tab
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
  const detention = computeNextTurnDirective(char, catalog);
  assert.equal(detention.targetSubTab, 'cell');
  assert.equal(prisonBadges.self.alert, true);
  assert.equal(prisonBadges.self.label, 'Cell');
  assert.equal(prisonBadges.self.summary, 'Incarcerated (2 yr left)');
  assert.equal(prisonBadges.self.items[0]?.targetSubTab, 'cell');
  assert.equal(prisonBadges.self.items[0]?.scrollTargetId, 'life-prison');

  // Companion quest-ready alerts surface cleanly on Self tab and unread galactic event alerts on Chronicle tab
  const baseCompanions = ensureLivingCompanionState(char);
  const realCompanionId = getAllLivingCompanions()[0]?.id ?? 'comp_test_1';
  const withCompanionQuest = {
    ...char,
    prison: null,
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
  const activeBadges = computeTabBadges(withCompanionQuest, catalog, 'galactic');
  assert.equal(activeBadges.chronicle.alert, true);
  assert.equal(activeBadges.chronicle.label, 'New');
  assert.equal(activeBadges.self.count, 1);
  assert.equal(activeBadges.self.summary, '1 companion quest ready');
  assert.equal(activeBadges.self.items[0]?.targetSubTab, 'family');
  assert.equal(activeBadges.self.items[0]?.scrollTargetId, 'life-living-companions');

  // Deceased character with living child shows Heir badge and reason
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
  assert.equal(deadBadges.self.label, 'Heir');
  assert.equal(deadBadges.self.summary, 'Living heir ready to continue dynasty');
  assert.equal(deadBadges.self.items[0]?.targetSubTab, 'family');
  assert.equal(deadBadges.self.items[0]?.scrollTargetId, 'life-social');
  assert.equal(deadBadges.path.count, 0);
  assert.equal(deadBadges.path.summary, null);
  assert.deepEqual(deadBadges.path.items, []);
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
    label: 'Commands',
  };

  stack = pushNavFrame(stack, f1);
  // Duplicate top frame is ignored
  stack = pushNavFrame(stack, { ...f1 });
  assert.equal(stack.length, 1);

  stack = pushNavFrame(stack, f2);
  assert.equal(stack.length, 2);

  const trail = buildBreadcrumbTrail(stack, 'Lightsaber Forge');
  assert.deepEqual(trail, ['Story', 'Commands', 'Lightsaber Forge']);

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

  assert.deepEqual(PRIMARY_TAB_ORDER, ['self','path','galaxy','assets','chronicle']);
  assert.equal(getAdjacentTab(PRIMARY_TAB_ORDER[0], 'prev'), null);
  assert.equal(getAdjacentTab('chronicle', 'next'), null);
  assert.equal(getAdjacentTab(PRIMARY_TAB_ORDER[0], 'next'), 'path');
  assert.equal(getAdjacentTab(PRIMARY_TAB_ORDER[3], 'next'), 'chronicle');
  assert.equal(getAdjacentTab(PRIMARY_TAB_ORDER[3], 'prev'), 'galaxy');
});

test('kids under ADULT_AGE do not receive siege, conquest, or crisis notifications while adults do', () => {
  const catalog = buildCatalogForEra('clone_wars');
  const planet = catalog.planets[0];
  assert.ok(planet, 'Hydrated clone_wars catalog should include planets');
  const base = createCharacter(
    catalog,
    {
      name: 'Lyra Young',
      eraId: 'clone_wars',
      factionId: 'galactic_republic',
      startingAge: 0,
    },
    () => 0.4
  );

  const siegeFixture = {
    id: 'siege_test_kid_gate',
    planetId: planet.id,
    planetName: planet.name,
    attackerFactionId: 'cis',
    defenderFactionId: 'galactic_republic',
    startedYear: base.currentYear,
    yearsActive: 1,
    intensity: 2 as const,
    warfrontProgress: 50,
    blockadeActive: true,
    playerParticipatedThisYear: false,
  };

  const crisisFixture = {
    id: 'crisis_test_kid_gate',
    templateId: 'hyperlane_blockade' as const,
    title: 'Corellian Run Stand-off',
    summary: 'Rival fleets contest the trade lane.',
    category: 'blockade' as const,
    eraId: base.eraId,
    startedYear: base.currentYear,
    yearsElapsed: 0,
    totalYears: 3,
    challengerFactionId: 'cis',
    defenderFactionId: 'galactic_republic',
    worldsAtStake: [{ planetId: planet.id, planetName: planet.name }],
    escalation: 45,
    playerStanceTakenThisYear: null,
    playerInterventionCount: 0,
  };

  const withConflict = {
    ...base,
    activeSieges: [siegeFixture],
    galacticState: {
      ...ensureGalacticTimelineState(base, catalog),
      activeCrises: [crisisFixture],
      crisisHistory: [],
      lastCrisisYear: base.currentYear,
    },
  };

  for (const childAge of [0, 10, 13, 15]) {
    const child = { ...withConflict, age: childAge };
    const badges = computeTabBadges(child, catalog, null);
    assert.equal(badges.galaxy.alert, false, `Age ${childAge} galaxy badge should not be urgent`);
    assert.equal(
      badges.galaxy.items.some((item) => /siege|conquest/i.test(item.text)),
      false,
      `Age ${childAge} galaxy badge items should not mention sieges or conquests`
    );

    const suggestions = computePrioritySuggestions(child, catalog);
    assert.equal(
      suggestions.some((s) => s.id === 'active_galactic_siege'),
      false,
      `Age ${childAge} should not get active_galactic_siege priority suggestion`
    );

    const priorities = lifePriorities(child, catalog);
    assert.equal(
      priorities.some((p) => p.key === 'wars'),
      false,
      `Age ${childAge} should not get Siege in progress life priority`
    );

    const hotspot = deriveGalaxyHotspot(child, catalog);
    assert.doesNotMatch(hotspot.headline, /Active Siege/i);

    const desk = buildGalaxyCommandDesk(child, catalog);
    assert.equal(desk.metrics[1]?.label, 'Sector status');
    assert.equal(desk.metrics[1]?.tone, 'neutral');

    const deck = buildTodayPriorityDeck(child, catalog, 12);
    assert.equal(
      deck.cards.some((card) => card.tierLabel === 'Galactic Crisis'),
      false,
      `Age ${childAge} should not receive a Galactic Crisis intervene card`
    );
  }

  // Advancing years during childhood must not emit "Galactic Crisis Erupts" chronicle entries
  const childForYear = {
    ...base,
    age: 8,
    pendingEventId: null,
    pendingTransitionId: null,
    pendingCareerMilestoneId: null,
  };
  const aged = ageUpYear(childForYear, catalog, () => 0.01);
  assert.equal(
    aged.chronicle.some((entry) => /Galactic Crisis Erupts/i.test(entry.title)),
    false,
    'Kids should not receive Galactic Crisis Erupts chronicle entries on age up'
  );

  // At ADULT_AGE (16), siege alerts and hotspots surface normally
  const adult = { ...withConflict, age: ADULT_AGE };
  const adultBadges = computeTabBadges(adult, catalog, null);
  assert.equal(adultBadges.galaxy.alert, true);
  assert.ok(adultBadges.galaxy.items.some((item) => /1 active siege/i.test(item.text)));

  const adultSuggestions = computePrioritySuggestions(adult, catalog);
  assert.ok(adultSuggestions.some((s) => s.id === 'active_galactic_siege'));

  const adultPriorities = lifePriorities(adult, catalog);
  assert.ok(adultPriorities.some((p) => p.key === 'wars'));

  const adultHotspot = deriveGalaxyHotspot(adult, catalog);
  assert.match(adultHotspot.headline, /Active Siege/i);

  const adultDesk = buildGalaxyCommandDesk(adult, catalog);
  assert.equal(adultDesk.metrics[1]?.label, 'Active sieges');
  assert.equal(adultDesk.metrics[1]?.tone, 'negative');

  const adultDeck = buildTodayPriorityDeck(adult, catalog, 12);
  assert.ok(adultDeck.cards.some((card) => card.tierLabel === 'Galactic Crisis'));
});

test('simpleMode defaults to true and toggleSimpleMode flips cleanly without mutating input', () => {
  const initial = createDefaultNavigationPrefs();
  assert.equal(initial.simpleMode, true);

  const full = toggleSimpleMode(initial);
  assert.equal(full.simpleMode, false);
  assert.equal(initial.simpleMode, true);

  const backToSimple = toggleSimpleMode(full);
  assert.equal(backToSimple.simpleMode, true);
});

test('getVisiblePrimaryTabs progressively hides advanced tabs by age/prison and respects showAllUnlocked', () => {
  const catalog = BASE_CATALOG;
  const base = createCharacter(catalog, {
    name: 'Mina Youngling',
    eraId: 'clone_wars',
    startingAge: 3,
    forceSensitive: false,
  });

  // Early childhood (0-5): only My Life, Grow, Chronicle
  assert.deepEqual(getVisiblePrimaryTabs(base, false), ['self', 'path', 'chronicle']);
  assert.deepEqual(getLifeStageProfile(base, false).visiblePrimaryTabs, [
    'self',
    'path',
    'chronicle',
  ]);

  // Youth (6-12): Assets unlocks, Galaxy stays auto-hidden
  const youth = { ...base, age: 10 };
  assert.deepEqual(getVisiblePrimaryTabs(youth, false), ['self', 'path', 'assets', 'chronicle']);

  // Teen (13+) and Adult: all 5 tabs visible
  assert.deepEqual(getVisiblePrimaryTabs({ ...base, age: 15 }, false), PRIMARY_TAB_ORDER);
  assert.deepEqual(getVisiblePrimaryTabs({ ...base, age: 25 }, false), PRIMARY_TAB_ORDER);

  // Override unlocks all 5 tabs at any age
  assert.deepEqual(getVisiblePrimaryTabs(base, true), PRIMARY_TAB_ORDER);

  // Prison lockdown focuses solely on Cell and Chronicle
  const jailed = {
    ...base,
    age: 25,
    prison: {
      facilityName: 'Narkina 5',
      rulingFactionId: 'galactic_empire',
      yearsRemaining: 2,
      totalSentence: 2,
      securityLevel: 4,
      crimeReason: 'Contraband',
      escapeAttempts: 0,
    },
  };
  assert.deepEqual(getVisiblePrimaryTabs(jailed, false), ['self', 'chronicle']);
  assert.deepEqual(getVisiblePrimaryTabs(jailed, true), PRIMARY_TAB_ORDER);
});

test('getAdjacentTab skips auto-hidden tabs when given visibleTabs', () => {
  const toddlerTabs = ['self', 'path', 'chronicle'] as const;
  assert.equal(getAdjacentTab('path', 'next', [...toddlerTabs]), 'chronicle');
  assert.equal(getAdjacentTab('chronicle', 'prev', [...toddlerTabs]), 'path');
  assert.equal(getAdjacentTab('chronicle', 'next', [...toddlerTabs]), null);
  assert.equal(getAdjacentTab('self', 'prev', [...toddlerTabs]), null);
});


