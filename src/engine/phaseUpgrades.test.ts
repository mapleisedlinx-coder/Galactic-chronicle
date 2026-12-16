import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { BASE_CATALOG } from './catalog';
import { createCharacter, hydrateCatalogForEra } from './engine';
import {
  HAPTICS_STORAGE_KEY,
  isHapticsEnabled,
  resetHapticsForTests,
  setHapticsEnabled,
  subscribeHaptics,
  triggerDatapadHaptic,
} from './haptics';
import {
  evaluateAllStrategicGates,
  evaluateStrategicGate,
} from './progressiveGates';
import {
  ensureNpcMemoryLedger,
  evaluateMultiDecadeCallbackEvent,
  getUnresolvedNpcMemories,
  recordNpcMemory,
  syncNpcMemoryFromEventResolution,
} from './npcMemory';
import {
  dateFromIsoWeekId,
  evaluateWeeklyGoalsForState,
  generateWeeklySeededChallenge,
  getIsoWeekDescriptor,
  getWeeklyChallengeByScenarioId,
  loadWeeklyChallengeRecords,
  saveWeeklyChallengeRecord,
} from './weeklyChallenge';
import {
  buildHoloEpitaphFromCharacter,
  buildHoloEpitaphFromHallEntry,
} from './holoEpitaphCard';
import {
  exportFullDynastyBundleJson,
  getActiveSaveSlotId,
  inspectDynastyBackupBundle,
  restoreFullDynastyBundle,
  saveCharacterToSlot,
  setActiveSaveSlotId,
} from './saveSlots';
import type { GameCatalog, HallOfFameEntry } from './types';

function createLocalFileFetcher() {
  return async (url: string): Promise<unknown> => {
    const rel = url.replace(/^(?:\.\/|\/)+/, '');
    const fullPath = path.resolve(process.cwd(), 'public', rel);
    const raw = await fs.readFile(fullPath, 'utf-8');
    return JSON.parse(raw);
  };
}

async function loadFullEraCatalog(eraId: string): Promise<GameCatalog> {
  return hydrateCatalogForEra(BASE_CATALOG, eraId, { fetcher: createLocalFileFetcher() });
}

function createMemoryStorage(): Storage {
  const store = new Map<string, string>();
  return {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(key: string) {
      return store.has(key) ? (store.get(key) ?? null) : null;
    },
    key(index: number) {
      return Array.from(store.keys())[index] ?? null;
    },
    removeItem(key: string) {
      store.delete(key);
    },
    setItem(key: string, value: string) {
      store.set(key, String(value));
    },
  };
}

function installBrowserStorageAndVibrateMock(): {
  storage: Storage;
  vibrateCalls: Array<number | number[]>;
  restore: () => void;
} {
  const storage = createMemoryStorage();
  const vibrateCalls: Array<number | number[]> = [];
  const prevWindowDescriptor = Object.getOwnPropertyDescriptor(globalThis, 'window');
  const prevNavDescriptor = Object.getOwnPropertyDescriptor(globalThis, 'navigator');

  Object.defineProperty(globalThis, 'window', {
    configurable: true,
    writable: true,
    value: {
      localStorage: storage,
    },
  });

  Object.defineProperty(globalThis, 'navigator', {
    configurable: true,
    writable: true,
    value: {
      vibrate: (pattern: number | number[]) => {
        vibrateCalls.push(pattern);
        return true;
      },
    },
  });

  return {
    storage,
    vibrateCalls,
    restore: () => {
      if (prevWindowDescriptor) {
        Object.defineProperty(globalThis, 'window', prevWindowDescriptor);
      } else {
        delete (globalThis as Record<string, unknown>).window;
      }
      if (prevNavDescriptor) {
        Object.defineProperty(globalThis, 'navigator', prevNavDescriptor);
      } else {
        delete (globalThis as Record<string, unknown>).navigator;
      }
    },
  };
}

test('Haptics preference persistence, subscriber updates, and tactile vibration gating', () => {
  const env = installBrowserStorageAndVibrateMock();
  try {
    resetHapticsForTests(true);
    const seen: boolean[] = [];
    const unsub = subscribeHaptics((val) => seen.push(val));

    assert.equal(isHapticsEnabled(), true);
    assert.equal(triggerDatapadHaptic('confirm', { force: true }), true);
    assert.equal(env.vibrateCalls.length, 1);

    setHapticsEnabled(false);
    assert.equal(isHapticsEnabled(), false);
    assert.equal(env.storage.getItem(HAPTICS_STORAGE_KEY), '0');
    assert.equal(triggerDatapadHaptic('tap'), false);
    assert.equal(env.vibrateCalls.length, 1, 'Disabled haptics should not vibrate on normal tap');

    setHapticsEnabled(true);
    assert.equal(isHapticsEnabled(), true);
    assert.equal(env.storage.getItem(HAPTICS_STORAGE_KEY), '1');
    assert.ok(seen.includes(false) && seen.includes(true));
    assert.ok(env.vibrateCalls.length >= 2, 'Re-enabling haptics triggers confirmation pulse');

    unsub();
  } finally {
    resetHapticsForTests(true);
    env.restore();
  }
});

test('Progressive age & rank gates lock early-game strategic systems and honor Sandbox override', async () => {
  const catalog = await loadFullEraCatalog('clone_wars');
  const youth = createCharacter(
    catalog,
    {
      name: 'Padawan Ezra Rook',
      eraId: 'clone_wars',
      speciesId: 'human',
      factionId: 'galactic_republic',
      startingAge: 14,
    },
    () => 0.4
  );

  const lockedGates = evaluateAllStrategicGates(youth, catalog, false);
  assert.equal(lockedGates.fleet_covert.unlocked, false);
  assert.equal(lockedGates.syndicate.unlocked, false);
  assert.equal(lockedGates.sovereignty.unlocked, false);
  assert.equal(lockedGates.senate.unlocked, false);
  assert.equal(lockedGates.supremacy.unlocked, false);
  assert.equal(lockedGates.galactic_exchange.unlocked, false);

  const sandboxGates = evaluateAllStrategicGates(youth, catalog, true);
  for (const status of Object.values(sandboxGates)) {
    assert.equal(status.unlocked, true, `${status.id} must unlock under Sandbox override`);
    assert.equal(status.sandboxOverridden, true);
  }

  const seasonedOfficer = {
    ...youth,
    age: 26,
    credits: 12000,
    highestRankTier: 7,
    careerHistory: [
      {
        jobId: youth.currentJobId ?? 'rep_marshal',
        title: 'Republic Sector General',
        factionId: 'galactic_republic',
        rankTier: 7,
        startYear: youth.currentYear - 4,
        endYear: null,
        yearsServed: 4,
      },
    ],
    factionRep: {
      ...youth.factionRep,
      galactic_republic: 45,
    },
  };

  assert.equal(evaluateStrategicGate(seasonedOfficer, catalog, 'fleet_covert', false).unlocked, true);
  assert.equal(evaluateStrategicGate(seasonedOfficer, catalog, 'sovereignty', false).unlocked, true);
  assert.equal(evaluateStrategicGate(seasonedOfficer, catalog, 'senate', false).unlocked, true);
  assert.equal(evaluateStrategicGate(seasonedOfficer, catalog, 'supremacy', false).unlocked, true);
  assert.equal(evaluateStrategicGate(seasonedOfficer, catalog, 'galactic_exchange', false).unlocked, true);
  assert.equal(evaluateStrategicGate(seasonedOfficer, catalog, 'supremacy', true).sandboxOverridden, false);
});

test('Persistent NPC Memory ledger enforces <8yr lockout and fires & resolves multi-decade callbacks', async () => {
  const catalog = await loadFullEraCatalog('age_of_rebellion');
  const starter = createCharacter(
    catalog,
    {
      name: 'Kaelen Bridger',
      eraId: 'age_of_rebellion',
      speciesId: 'human',
      factionId: 'rebel_alliance',
      startingAge: 18,
    },
    () => 0.4
  );

  const recorded = recordNpcMemory(starter, {
    npcName: 'Vexis Tharn',
    role: 'Outer Rim Smuggler Captain',
    factionId: 'rebel_alliance',
    planetId: starter.currentPlanetId,
    kind: 'spared',
    intensity: 80,
    originAge: 18,
    originYear: starter.currentYear,
    summary: 'Spared Vexis Tharn during a hangar raid on Lothal.',
  });

  assert.equal(ensureNpcMemoryLedger(recorded).length, 1);
  assert.equal(getUnresolvedNpcMemories(recorded).length, 1);

  // < 8 years elapsed (age 24 -> 6 years elapsed) must stay locked
  const tooEarly = { ...recorded, age: 24, currentYear: recorded.currentYear + 6 };
  assert.equal(evaluateMultiDecadeCallbackEvent(tooEarly, catalog, () => 0.05), null);

  // 20 years later -> multi-decade callback triggers cleanly and resolves on completion
  const decadesLater = { ...recorded, age: 38, currentYear: recorded.currentYear + 20 };
  const callbackEvent = evaluateMultiDecadeCallbackEvent(decadesLater, catalog, () => 0.1);
  assert.ok(callbackEvent, 'Expected multi-decade callback event after 20 years');
  assert.ok(callbackEvent.id.startsWith('multi_decade_callback_'));
  assert.ok(callbackEvent.prompt.includes('Vexis Tharn'));
  assert.ok(callbackEvent.prompt.includes('20 years'));

  const resolved = syncNpcMemoryFromEventResolution(
    decadesLater,
    callbackEvent,
    callbackEvent.choices[0],
    true,
    catalog,
    () => 0.2
  );
  assert.equal(getUnresolvedNpcMemories(resolved).length, 0, 'Callback resolution marks NPC memory resolved');
  assert.equal(ensureNpcMemoryLedger(resolved)[0]?.lastEchoAge, 38);
});

test('Weekly Seeded Challenges are deterministic per UTC ISO week and track completion records', async () => {
  const env = installBrowserStorageAndVibrateMock();
  try {
    const catalog = await loadFullEraCatalog('clone_wars');
    const week1Day1 = new Date('2026-07-06T09:00:00Z');
    const week1Day5 = new Date('2026-07-10T18:30:00Z');
    const week2Day1 = new Date('2026-07-13T09:00:00Z');

    const desc1 = getIsoWeekDescriptor(week1Day1);
    assert.match(desc1.weekId, /^\d{4}-W\d{2}$/);

    const c1a = generateWeeklySeededChallenge(catalog, week1Day1);
    const c1b = generateWeeklySeededChallenge(catalog, week1Day5);
    const c2 = generateWeeklySeededChallenge(catalog, week2Day1);

    assert.equal(c1a.seedCode, `GC-${c1a.weekId}`);
    assert.equal(c1a.seedCode, c1b.seedCode);
    assert.equal(c1a.title, c1b.title);
    assert.equal(c1a.eraId, c1b.eraId);
    assert.notEqual(c1a.seedCode, c2.seedCode);

    const parsedDate = dateFromIsoWeekId(c1a.scenarioDef.id);
    assert.ok(parsedDate instanceof Date);
    const roundtrip = getWeeklyChallengeByScenarioId(c1a.scenarioDef.id, catalog);
    assert.equal(roundtrip?.seedCode, c1a.seedCode);
    assert.equal(roundtrip?.goals.length, 3);

    const hero = createCharacter(
      catalog,
      {
        name: 'Weekly Hero',
        eraId: c1a.eraId,
        speciesId: c1a.speciesId,
        factionId: c1a.factionId,
        startingAge: 35,
      },
      () => 0.5
    );
    const maxedHero = {
      ...hero,
      credits: 250_000,
      peakCredits: 250_000,
      highestRankTier: 12,
    };
    const progress = evaluateWeeklyGoalsForState(maxedHero, c1a, 950);
    assert.equal(progress.completed, true);
    assert.equal(progress.completedGoalIds.length, 3);

    saveWeeklyChallengeRecord({
      weekId: c1a.weekId,
      title: c1a.title,
      completedGoals: progress.completedGoalIds.length,
      totalGoals: c1a.goals.length,
      completed: progress.completed,
      bestLegacyScore: 950,
      characterName: maxedHero.name,
      updatedAt: new Date().toISOString(),
    });
    const records = loadWeeklyChallengeRecords();
    assert.equal(records[c1a.weekId]?.completed, true);
    assert.equal(records[c1a.weekId]?.bestLegacyScore, 950);
  } finally {
    env.restore();
  }
});

test('Holo-Epitaph card metadata builders map live characters and Hall of Fame entries cleanly', async () => {
  const catalog = await loadFullEraCatalog('new_republic');
  const char = createCharacter(
    catalog,
    {
      name: 'Corran Antilles',
      eraId: 'new_republic',
      speciesId: 'human',
      factionId: 'new_republic',
      forceSensitive: true,
      startingAge: 32,
    },
    () => 0.5
  );
  const decorated = {
    ...char,
    credits: 44_000,
    peakCredits: 88_000,
    forceAlignment: 65,
    relationships: [
      ...char.relationships,
      {
        id: 'heir_1',
        name: 'Valin Antilles',
        role: 'Child',
        species: 'Human',
        affinity: 90,
        isChild: true,
        age: 8,
      },
    ],
  };

  const liveCard = buildHoloEpitaphFromCharacter(decorated, catalog);
  assert.equal(liveCard.characterName, 'Corran Antilles');
  assert.equal(liveCard.heirCount, 1);
  assert.equal(liveCard.peakCredits, 88_000);
  assert.equal(liveCard.accentHex, '#34D399');
  assert.ok(liveCard.forceLabel.includes('Force'));

  const hofEntry: HallOfFameEntry = {
    id: 'hof_test_1',
    name: 'Darth Malgus',
    speciesName: 'Human',
    eraId: 'old_republic',
    eraName: 'Old Republic Era',
    dynastyName: 'House Malgus',
    generation: 3,
    highestJobTitle: 'Dark Councilor',
    highestRankTier: 14,
    factionName: 'Sith Empire',
    ageReached: 68,
    finalYear: -3620,
    peakCredits: 900_000,
    legacyScore: 2450,
    ribbonsCount: 7,
    completedArcsCount: 4,
    divergenceCount: 2,
    outcome: 'ascended',
    recordedAt: new Date().toISOString(),
  };

  const hallCard = buildHoloEpitaphFromHallEntry(hofEntry);
  assert.equal(hallCard.characterName, 'Darth Malgus');
  assert.equal(hallCard.rankTier, 14);
  assert.equal(hallCard.legacyScore, 2450);
  assert.equal(hallCard.accentHex, '#F87171');
  assert.equal(hallCard.outcomeLabel, 'ASCENDED GALACTIC LEGEND');
});

test('Full Dynasty Backup exports, inspects, rejects corrupt JSON, and restores all slots and records', async () => {
  const env = installBrowserStorageAndVibrateMock();
  try {
    const catalog = await loadFullEraCatalog('clone_wars');
    const c1 = createCharacter(
      catalog,
      {
        name: 'Aayla Secura',
        eraId: 'clone_wars',
        speciesId: 'twilek',
        factionId: 'jedi_order',
        startingAge: 24,
      },
      () => 0.4
    );
    const c2 = createCharacter(
      catalog,
      {
        name: 'Cad Vane',
        eraId: 'clone_wars',
        speciesId: 'duros',
        factionId: 'hutt_cartel',
        startingAge: 29,
      },
      () => 0.6
    );

    saveCharacterToSlot(c1, 'slot_1');
    saveCharacterToSlot(c2, 'slot_3');
    setActiveSaveSlotId('slot_3');

    env.storage.setItem(
      'sw_life_sim_hall_of_fame_v1',
      JSON.stringify([{ id: 'hof_1', name: 'Master Kenobi', ageReached: 57 }])
    );
    env.storage.setItem(
      'galactic_chronicle_achievements_v1',
      JSON.stringify({ first_flight: '2026-01-01T00:00:00Z' })
    );
    env.storage.setItem(
      'gc_weekly_challenge_records_v1',
      JSON.stringify({ '2026-W28': { weekId: '2026-W28', completed: true } })
    );
    env.storage.setItem(HAPTICS_STORAGE_KEY, '0');

    const bundleJson = exportFullDynastyBundleJson();
    const inspection = inspectDynastyBackupBundle(bundleJson);
    assert.equal(inspection.valid, true);
    assert.equal(inspection.format, 'dynasty_bundle');
    assert.equal(inspection.slotPreviews.length, 2);
    assert.equal(inspection.hallOfFameCount, 1);
    assert.equal(inspection.achievementsCount, 1);
    assert.equal(inspection.weeklyRecordsCount, 1);
    assert.equal(inspection.includesPreferences, true);

    const invalidInspect = inspectDynastyBackupBundle('{ not-valid-json');
    assert.equal(invalidInspect.valid, false);
    assert.equal(invalidInspect.format, 'invalid');

    env.storage.clear();
    assert.equal(env.storage.length, 0);

    const restored = restoreFullDynastyBundle(bundleJson, 'slot_1');
    assert.equal(restored.success, true);
    assert.equal(restored.importedCount, 2);
    assert.equal(restored.hallOfFameCount, 1);
    assert.equal(restored.achievementsCount, 1);
    assert.equal(restored.weeklyRecordsCount, 1);
    assert.equal(restored.restoredPreferences, true);
    assert.equal(getActiveSaveSlotId(), 'slot_3');
    assert.equal(restored.primaryState?.name, 'Cad Vane');
    assert.equal(env.storage.getItem(HAPTICS_STORAGE_KEY), '0');
  } finally {
    env.restore();
  }
});
