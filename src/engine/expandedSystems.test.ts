import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { BASE_CATALOG } from './catalog';
import {
  HALL_OF_FAME_STORAGE_KEY,
  MAX_ACTIVE_RIVALS,
  MAX_ACTIVE_STORY_ARCS,
  STORY_ARCS_CATALOG,
  advanceStoryArcStage,
  ageUpYear,
  buildHallOfFameEntry,
  checkCrewRecruitEligibility,
  clearEraDataCaches,
  clearHallOfFame,
  createCharacter,
  dismissShipCrew,
  evaluateLifeRibbons,
  evaluateStatCheck,
  getAnnualEconomyBreakdown,
  getCrewPassiveBonuses,
  getLegacyScore,
  getMaxCrewCapacity,
  getUnlockedHeirlooms,
  hydrateCatalogForEra,
  loadHallOfFame,
  maybeSpawnAnnualRival,
  purchaseStarship,
  recruitShipCrew,
  resolveAnnualRivalPressure,
  resolveRivalEncounter,
  saveHallOfFameEntry,
  scanForRivalLead,
  startStoryArc,
  travelToPlanet,
  validateCatalog,
} from './engine';

function createLocalFileFetcher() {
  return async (url: string): Promise<unknown> => {
    const cleanRel = url.replace(/^(?:\.\/|\/)+/, '');
    const fullPath = path.resolve(process.cwd(), 'public', cleanRel);
    const content = await fs.readFile(fullPath, 'utf-8');
    return JSON.parse(content);
  };
}

function fixedRng(val: number): () => number {
  return () => val;
}

test('178 charted worlds have unique galactic coordinates, 15-era controllers, and pass catalog validation', async () => {
  clearEraDataCaches();
  const catalog = await hydrateCatalogForEra(BASE_CATALOG, 'clone_wars', {
    fetcher: createLocalFileFetcher(),
  });

  assert.equal(catalog.planets.length, 178);
  const validationErrors = validateCatalog(catalog);
  assert.deepEqual(validationErrors, []);

  const eraIds = catalog.eras.map((e) => e.id);
  assert.equal(eraIds.length, 15);

  const coordSet = new Set<string>();
  for (const planet of catalog.planets) {
    assert.equal(typeof planet.mapX, 'number', `${planet.id} missing mapX`);
    assert.equal(typeof planet.mapY, 'number', `${planet.id} missing mapY`);
    assert.ok((planet.mapX ?? -1) >= 40 && (planet.mapX ?? 9999) <= 960, `${planet.id} mapX out of bounds`);
    assert.ok((planet.mapY ?? -1) >= 40 && (planet.mapY ?? 9999) <= 520, `${planet.id} mapY out of bounds`);
    const key = `${planet.mapX}_${planet.mapY}`;
    assert.equal(coordSet.has(key), false, `Duplicate coordinates on ${planet.id}`);
    coordSet.add(key);

    for (const eraId of eraIds) {
      assert.ok(
        planet.controlling_faction_by_era?.[eraId],
        `${planet.id} missing controller for era ${eraId}`
      );
    }
  }

  // Player can travel to newly added worlds like Alderaan or Tython
  const hero = createCharacter(
    catalog,
    { name: 'Bastila', eraId: 'clone_wars', startingAge: 22, forceSensitive: true },
    fixedRng(0.5)
  );
  const wealthy = { ...hero, credits: 10000 };
  const travelRes = travelToPlanet(wealthy, 'utapau', catalog);
  assert.equal(travelRes.success, true);
  assert.equal(travelRes.state.currentPlanetId, 'utapau');
});

test('Starship Crew Roster scales berths per ship, applies passive stat checks & annual income, and unlocks Crew Captain ribbon', async () => {
  clearEraDataCaches();
  const catalog = await hydrateCatalogForEra(BASE_CATALOG, 'age_of_rebellion', {
    fetcher: createLocalFileFetcher(),
  });

  let spacer = createCharacter(
    catalog,
    { name: 'Hera', eraId: 'age_of_rebellion', startingAge: 24, forceSensitive: true },
    fixedRng(0.5)
  );
  spacer = { ...spacer, credits: 250000, highestRankTier: 4 };

  // Without a starship, capacity is 0
  assert.equal(getMaxCrewCapacity(spacer), 0);
  const blockedRecruit = recruitShipCrew(spacer, 'crew_astromech');
  assert.equal(blockedRecruit.success, false);

  // Buy first starship -> capacity becomes 3
  const shipRes = purchaseStarship(spacer, catalog.starships[0].id, catalog);
  assert.equal(shipRes.success, true);
  spacer = shipRes.state;
  assert.equal(getMaxCrewCapacity(spacer), 3);

  // Recruit 3 crew specialists
  const r1 = recruitShipCrew(spacer, 'crew_astromech');
  assert.equal(r1.success, true);
  spacer = r1.state;

  const r2 = recruitShipCrew(spacer, 'crew_gunner');
  assert.equal(r2.success, true);
  spacer = r2.state;

  const r3 = recruitShipCrew(spacer, 'crew_quartermaster');
  assert.equal(r3.success, true);
  spacer = r3.state;

  assert.equal((spacer.shipCrew ?? []).length, 3);

  // 4th specialist blocked while at 3/3 berths
  const elig4 = checkCrewRecruitEligibility(spacer, {
    id: 'crew_slicer',
    name: 'Zero-Bit',
    role: 'HoloNet Slicer',
    species: 'Chadra-Fan',
    hireCost: 4200,
    annualUpkeep: 360,
    bonusType: 'heat_reduction',
    bonusValue: 8,
    summary: '',
    description: '',
  });
  assert.equal(elig4.eligible, false);

  // Passive bonus applies to evaluateStatCheck & getAnnualEconomyBreakdown
  const passives = getCrewPassiveBonuses(spacer);
  assert.equal(passives.intellectChecks, 5);
  assert.equal(passives.combatChecks, 7);
  assert.equal(passives.annualCargoIncome, 650 + 2200);

  const baseCombat = spacer.stats.combat;
  const check = evaluateStatCheck(spacer, { stat: 'combat', threshold: baseCombat + 5 }, catalog);
  assert.equal(check.current, baseCombat + 7);
  assert.equal(check.passed, true);

  const econ = getAnnualEconomyBreakdown(spacer, catalog);
  assert.equal(econ.crewIncome, 650 + 2200);

  // Ribbon evaluation unlocks Flagship Captain (rib_crew_captain)
  const ribbonEval = evaluateLifeRibbons(spacer, catalog);
  assert.ok(ribbonEval.unlockedRibbonIds.includes('rib_crew_captain'));

  // Dismiss 1 crew frees a berth
  const dismissed = dismissShipCrew(spacer, 'crew_gunner');
  assert.equal(dismissed.success, true);
  assert.equal((dismissed.state.shipCrew ?? []).length, 2);
});

test('Persistent Rivals spawn, exert annual pressure, and resolve via confront/outmaneuver/bribe/flip', async () => {
  clearEraDataCaches();
  const catalog = await hydrateCatalogForEra(BASE_CATALOG, 'age_of_rebellion', {
    fetcher: createLocalFileFetcher(),
  });

  let outlaw = createCharacter(
    catalog,
    { name: 'Dengar', eraId: 'age_of_rebellion', startingAge: 25 },
    fixedRng(0.5)
  );
  outlaw = {
    ...outlaw,
    galactic_heat: 65,
    credits: 80000,
    stats: { ...outlaw.stats, combat: 88, intellect: 88, charisma: 88 },
  };

  // Spawn via maybeSpawnAnnualRival with low rng roll
  const spawn = maybeSpawnAnnualRival(outlaw, catalog, fixedRng(0.1));
  assert.ok(spawn.newRival);
  assert.ok(spawn.logEntry);

  // Scan manually up to MAX_ACTIVE_RIVALS
  let cur = { ...outlaw, actionsRemaining: 10 };
  for (let i = 0; i < MAX_ACTIVE_RIVALS; i++) {
    const scan = scanForRivalLead(cur, catalog, fixedRng(0.2 + i * 0.1));
    assert.equal(scan.success, true);
    cur = scan.state;
  }
  const overScan = scanForRivalLead(cur, catalog, fixedRng(0.5));
  assert.equal(overScan.success, false);

  // Resolve 3 rivals using different methods (confront, bribe, flip)
  cur = { ...cur, actionsRemaining: 10 };
  const [rConfront, rBribe, rFlip] = cur.rivals ?? [];
  const resConfront = resolveRivalEncounter(cur, rConfront.id, 'confront', fixedRng(0.05));
  assert.equal(resConfront.success, true);
  assert.equal(resConfront.won, true);
  cur = resConfront.state;

  const resBribe = resolveRivalEncounter(cur, rBribe.id, 'bribe', fixedRng(0.5));
  assert.equal(resBribe.success, true);
  assert.equal((resBribe.state.rivals ?? []).find((r) => r.id === rBribe.id)?.status, 'bought_off');
  cur = resBribe.state;

  const resFlip = resolveRivalEncounter(cur, rFlip.id, 'flip', fixedRng(0.05));
  assert.equal(resFlip.success, true);
  assert.equal(resFlip.won, true);
  assert.equal((resFlip.state.rivals ?? []).find((r) => r.id === rFlip.id)?.status, 'allied');
  assert.ok(resFlip.state.relationships.some((rel) => rel.name === rFlip.name));
  cur = resFlip.state;

  // Resolve one more via outmaneuver -> 3 defeated/allied unlocks rib_rival_bane!
  const scan4 = scanForRivalLead(cur, catalog, fixedRng(0.3));
  assert.equal(scan4.success, true);
  const resOutmaneuver = resolveRivalEncounter(
    scan4.state,
    (scan4.state.rivals ?? [])[0].id,
    'outmaneuver',
    fixedRng(0.05)
  );
  assert.equal(resOutmaneuver.won, true);
  const ribbonEval = evaluateLifeRibbons(resOutmaneuver.state, catalog);
  assert.ok(ribbonEval.unlockedRibbonIds.includes('rib_rival_bane'));

  // Annual pressure triggers when ignored after 1+ years
  const activeState = {
    ...scan4.state,
    currentYear: scan4.state.currentYear + 2,
  };
  const pressure = resolveAnnualRivalPressure(activeState.rivals ?? [], activeState, fixedRng(0.1));
  assert.ok(pressure.logEntries.length > 0);
});

test('Multi-year Story Arcs enforce active limit, advance 3 stages, boost legacy score, and unlock Story Weaver ribbon', async () => {
  clearEraDataCaches();
  const catalog = await hydrateCatalogForEra(BASE_CATALOG, 'clone_wars', {
    fetcher: createLocalFileFetcher(),
  });

  let hero = createCharacter(
    catalog,
    { name: 'Ahsoka', eraId: 'clone_wars', startingAge: 24, forceSensitive: true },
    fixedRng(0.5)
  );
  hero = {
    ...hero,
    credits: 60000,
    forceLevel: 85,
    ownedStarshipIds: [catalog.starships[0].id],
    stats: { ...hero.stats, intellect: 85, combat: 85, charisma: 85 },
  };

  // Start 2 arcs (max active)
  const s1 = startStoryArc(hero, 'arc_lost_holocron');
  assert.equal(s1.success, true);
  const s2 = startStoryArc(s1.state, 'arc_senate_tribunal');
  assert.equal(s2.success, true);
  assert.equal((s2.state.activeStoryArcs ?? []).length, MAX_ACTIVE_STORY_ARCS);

  // 3rd concurrent arc blocked
  const s3 = startStoryArc(s2.state, 'arc_rogue_moff');
  assert.equal(s3.success, false);

  let cur = s2.state;
  const legacyBefore = getLegacyScore(cur, catalog);

  // Advance arc_lost_holocron across 3 stages (skill + cautious + skill)
  const st1 = advanceStoryArcStage(cur, 'arc_lost_holocron', 'skill', fixedRng(0.05));
  assert.equal(st1.success, true);
  assert.equal(st1.completed, false);
  cur = st1.state;

  const st2 = advanceStoryArcStage(cur, 'arc_lost_holocron', 'cautious', fixedRng(0.5));
  assert.equal(st2.success, true);
  assert.equal(st2.completed, false);
  cur = st2.state;

  const st3 = advanceStoryArcStage(cur, 'arc_lost_holocron', 'skill', fixedRng(0.05));
  assert.equal(st3.success, true);
  assert.equal(st3.completed, true);
  cur = st3.state;

  assert.ok((cur.completedStoryArcIds ?? []).includes('arc_lost_holocron'));
  assert.equal((cur.activeStoryArcs ?? []).some((a) => a.arcId === 'arc_lost_holocron'), false);
  assert.ok(getLegacyScore(cur, catalog) >= legacyBefore + 180);

  // Complete a 2nd arc to earn Story Weaver ribbon (2+ completed arcs)
  cur = { ...cur, actionsRemaining: 10 };
  for (let i = 0; i < 3; i++) {
    const step = advanceStoryArcStage(cur, 'arc_senate_tribunal', 'cautious');
    assert.equal(step.success, true);
    cur = step.state;
  }
  assert.equal((cur.completedStoryArcIds ?? []).length, 2);
  const ribbonEval = evaluateLifeRibbons(cur, catalog);
  assert.ok(ribbonEval.unlockedRibbonIds.includes('rib_story_weaver'));
  assert.equal(STORY_ARCS_CATALOG.length, 6);
});

test('Hall of Fame archives runs cleanly, unlocks Heirlooms, and createCharacter applies equipped Heirloom perks', async () => {
  clearEraDataCaches();
  const catalog = await hydrateCatalogForEra(BASE_CATALOG, 'clone_wars', {
    fetcher: createLocalFileFetcher(),
  });

  // Polyfill browser window.localStorage in Node for pure unit test verification
  const store = new Map<string, string>();
  const prevWindow = (globalThis as { window?: unknown }).window;
  (globalThis as { window: unknown }).window = {
    localStorage: {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => {
        store.set(k, v);
      },
      removeItem: (k: string) => {
        store.delete(k);
      },
    },
  };

  try {
    assert.deepEqual(loadHallOfFame(), []);
    assert.equal(getUnlockedHeirlooms([]).filter((h) => h.unlocked).length, 0);

    let legend = createCharacter(
      catalog,
      { name: 'Mace Windu', eraId: 'clone_wars', startingAge: 42, forceSensitive: true },
      fixedRng(0.5)
    );
    legend = {
      ...legend,
      peakCredits: 95000,
      highestRankTier: 8,
      completedStoryArcIds: ['arc_lost_holocron'],
    };

    const entry = buildHallOfFameEntry(legend, catalog, 2600, 'ascended');
    const saved = saveHallOfFameEntry(entry);
    assert.equal(saved.length, 1);
    assert.ok(store.get(HALL_OF_FAME_STORAGE_KEY));
    assert.equal(loadHallOfFame().length, 1);

    // All 10 heirlooms should unlock for a 2600 legacy / 95k credits / Tier 8 / completed arc run
    const unlocked = getUnlockedHeirlooms(saved).filter((h) => h.unlocked);
    assert.equal(unlocked.length, 10);

    // Starting a new character with heirloom_grand_sovereign grants bonus credits, stats, rep & merit
    const baseChar = createCharacter(
      catalog,
      { name: 'Padawan Two', eraId: 'clone_wars', originId: 'core_aristocrat' },
      fixedRng(0.5)
    );
    const heirloomChar = createCharacter(
      catalog,
      {
        name: 'Padawan Two',
        eraId: 'clone_wars',
        originId: 'core_aristocrat',
        heirloomId: 'heirloom_grand_sovereign',
      },
      fixedRng(0.5)
    );

    assert.equal(heirloomChar.heirloomId, 'heirloom_grand_sovereign');
    assert.equal(heirloomChar.credits, baseChar.credits + 15000);
    assert.equal(heirloomChar.promotionMerit, (baseChar.promotionMerit ?? 0) + 8);
    assert.equal(heirloomChar.stats.combat, Math.min(100, baseChar.stats.combat + 6));

    assert.deepEqual(clearHallOfFame(), []);
    assert.deepEqual(loadHallOfFame(), []);
  } finally {
    if (prevWindow === undefined) {
      delete (globalThis as { window?: unknown }).window;
    } else {
      (globalThis as { window: unknown }).window = prevWindow;
    }
  }
});

test('ageUpYear integrates Starship Crew annual cargo income and rival pressure safely', async () => {
  clearEraDataCaches();
  const catalog = await hydrateCatalogForEra(BASE_CATALOG, 'clone_wars', {
    fetcher: createLocalFileFetcher(),
  });

  let captain = createCharacter(
    catalog,
    { name: 'Rex', eraId: 'clone_wars', startingAge: 25 },
    fixedRng(0.5)
  );
  captain = { ...captain, credits: 120000 };
  captain = purchaseStarship(captain, catalog.starships[0].id, catalog).state;
  captain = recruitShipCrew(captain, 'crew_quartermaster').state;

  const afterYear = ageUpYear(captain, catalog, fixedRng(0.95));
  assert.equal(afterYear.age, 26);
  assert.equal(afterYear.alive, true);
});
