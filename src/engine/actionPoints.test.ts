import {getTravelCost} from './simulation/travel';
import test from 'node:test';
import assert from 'node:assert/strict';
import { createLocalFileFetcher } from '../testing/catalogFetcher';
import {
  MAX_BONUS_AP_PER_YEAR,
  MAX_OVERTIME_AP_PER_YEAR,
  calculateYearlyApCapacity,
  canTakeFreeRoutine,
  createEmptyAnnualApLedger,
  ensureAnnualApLedger,
  getActionRepeatPreview,
  getAnnualApSummary,
  getDiminishingReturnsMultiplier,
  getOvertimeStatus,
  getRepeatedActionPreviews,
  grantBonusActionPoints,
  sanitizeApStateForLoad,
  scaleRewardByMultiplier,
  spendActionPoint,
  syncYearlyApCapacity,
  takeOvertimeActionPoint,
} from './actionPoints';
import { BASE_CATALOG } from './catalog';
import {
  ageUpYear,
  checkActivityEligibility,
  createCharacter,
  enjoyLocalPlanetaryMeal,
  hydrateCatalogForEra,
  initiateHyperspaceVoyage,
  resolveCurrentWorldArrivalChoice,
  performLifeActivity,
  trainForcePower,
} from './engine';
import { executeForcePathAction, executeSenateLobbyAction } from './forceAndSenate';
import { liveLegend } from './legends';
import { commitCrimeSidegig, prisonYardWorkout, servePrisonLabor } from './prisonAndCrime';
import { readSafeJson, writeSafeJson } from './safeStorage';
import { parseImportedSaveJson } from './saveSlots';
import { performFamilyCheckIn } from './tacticalFeedback';
import { buildTodayPriorityDeck } from './todayDeck';
import type { CharacterState, GameCatalog } from './types';

let cachedCatalog: GameCatalog | null = null;
async function getCatalog(): Promise<GameCatalog> {
  if (!cachedCatalog) {
    cachedCatalog = await hydrateCatalogForEra(BASE_CATALOG, 'reign_of_empire', {
      fetcher: createLocalFileFetcher(),
    });
  }
  return cachedCatalog;
}

function makeTestChar(catalog: GameCatalog, overrides: Partial<CharacterState> = {}): CharacterState {
  const base = createCharacter(
    catalog,
    {
      name: 'Kira Sol',
      eraId: 'reign_of_empire',
      speciesId: 'human',
      factionId: 'independent_civilian',
      startingAge: 24,
    },
    () => 0.4
  );
  return {
    ...base,
    age: 24,
    credits: 5000,
    stats: { ...base.stats, health: 90, morale: 85, intellect: 50, combat: 50, charisma: 50 },
    actionsRemaining: 4,
    maxActionsPerYear: 4,
    annualApLedger: createEmptyAnnualApLedger(),
    ...overrides,
  };
}

test('scales yearly AP capacity 3–7 base and adds +1/+2 Sovereign AP at Tier 15–20', async () => {
  const catalog = await getCatalog();
  assert.equal(calculateYearlyApCapacity({ age: 0, highestRankTier: 1, currentJobId: null }, catalog), 3);
  assert.equal(calculateYearlyApCapacity({ age: 11, highestRankTier: 1, currentJobId: null }, catalog), 3);
  assert.equal(calculateYearlyApCapacity({ age: 12, highestRankTier: 1, currentJobId: null }, catalog), 4);
  assert.equal(calculateYearlyApCapacity({ age: 17, highestRankTier: 1, currentJobId: null }, catalog), 4);
  assert.equal(calculateYearlyApCapacity({ age: 25, highestRankTier: 1, currentJobId: null }, catalog), 4);
  assert.equal(calculateYearlyApCapacity({ age: 25, highestRankTier: 2, currentJobId: null }, catalog), 4);
  assert.equal(calculateYearlyApCapacity({ age: 25, highestRankTier: 3, currentJobId: null }, catalog), 5);
  assert.equal(calculateYearlyApCapacity({ age: 25, highestRankTier: 4, currentJobId: null }, catalog), 5);
  assert.equal(calculateYearlyApCapacity({ age: 25, highestRankTier: 5, currentJobId: null }, catalog), 6);
  assert.equal(calculateYearlyApCapacity({ age: 25, highestRankTier: 7, currentJobId: null }, catalog), 6);
  assert.equal(calculateYearlyApCapacity({ age: 25, highestRankTier: 8, currentJobId: null }, catalog), 7);
  assert.equal(calculateYearlyApCapacity({ age: 40, highestRankTier: 14, currentJobId: null }, catalog), 7);
  assert.equal(calculateYearlyApCapacity({ age: 40, highestRankTier: 15, currentJobId: null }, catalog), 8);
  assert.equal(calculateYearlyApCapacity({ age: 40, highestRankTier: 18, currentJobId: null }, catalog), 9);
});

test('syncYearlyApCapacity grants delta AP on rank promotion increase', async () => {
  const catalog = await getCatalog();
  const s = makeTestChar(catalog, { highestRankTier: 3, maxActionsPerYear: 4, actionsRemaining: 2 });
  const synced = syncYearlyApCapacity(s, catalog, { refillOnIncrease: true });
  assert.equal(synced.maxActionsPerYear, 5);
  assert.equal(synced.actionsRemaining, 3);
});

test('enforces diminishing returns curve (100/65/35/15%) on repeated actions without softening negative costs', async () => {
  const catalog = await getCatalog();
  assert.equal(getDiminishingReturnsMultiplier(0), 1.0);
  assert.equal(getDiminishingReturnsMultiplier(1), 0.65);
  assert.equal(getDiminishingReturnsMultiplier(2), 0.35);
  assert.equal(getDiminishingReturnsMultiplier(3), 0.15);
  assert.equal(getDiminishingReturnsMultiplier(9), 0.15);

  // Overtime #2 multiplies by 0.75 (with 0.10 floor)
  assert.equal(getDiminishingReturnsMultiplier(0, true), 0.75);
  assert.equal(getDiminishingReturnsMultiplier(1, true), 0.49);

  // Positive gains scale, negative penalties remain untouched
  assert.equal(scaleRewardByMultiplier(10, 0.65), 7);
  assert.equal(scaleRewardByMultiplier(10, 0.35), 4);
  assert.equal(scaleRewardByMultiplier(10, 0.15), 2);
  assert.equal(scaleRewardByMultiplier(-12, 0.15), -12);
  assert.equal(scaleRewardByMultiplier(0, 0.15), 0);

  let s = makeTestChar(catalog, { actionsRemaining: 4 });
  const r1 = spendActionPoint(s, 'life:study', 1);
  assert.equal(r1.allowed, true);
  assert.equal(r1.multiplier, 1.0);
  s = r1.state;

  const preview2 = getActionRepeatPreview(s, 'life:study');
  assert.equal(preview2.pct, 65);
  assert.match(preview2.label ?? '', /Repeat 2\/yr/);

  const r2 = spendActionPoint(s, 'life:study', 1);
  assert.equal(r2.multiplier, 0.65);
  const r3 = spendActionPoint(r2.state, 'life:study', 1);
  assert.equal(r3.multiplier, 0.35);
  const r4 = spendActionPoint(r3.state, 'life:study', 1);
  assert.equal(r4.multiplier, 0.15);
});

test('enforces once-per-year caps on free check-in and local meal routines', async () => {
  const catalog = await getCatalog();
  const s = makeTestChar(catalog, {
    actionsRemaining: 0,
    relationships: [
      { id: 'r1', name: 'Mina', role: 'Parent', species: 'Human', affinity: 50, alive: true },
    ],
  });

  // Free check-in works at 0 AP once per year
  const ci1 = performFamilyCheckIn(s);
  assert.equal(ci1.success, true);
  assert.equal(ci1.state.actionsRemaining, 0);
  const ci2 = performFamilyCheckIn(ci1.state);
  assert.equal(ci2.success, false);

  // Free meal works at 0 AP once per year
  const meal1 = enjoyLocalPlanetaryMeal(ci1.state, catalog);
  assert.equal(meal1.success, true);
  assert.equal(meal1.state.actionsRemaining, 0);
  assert.equal(meal1.state.annualApLedger?.freeMealUsed, true);
  const meal2 = enjoyLocalPlanetaryMeal(meal1.state, catalog);
  assert.equal(meal2.success, false);
});

test('makes first annual hyperspace voyage free (0 AP) and charges 1 AP for extra jumps', async () => {
  const catalog = await getCatalog();
  const destA = catalog.planets.find((p) => p.id !== catalog.planets[0].id)!;
  const destB = catalog.planets.find((p) => p.id !== destA.id && p.id !== catalog.planets[0].id)!;
  const start = makeTestChar(catalog, {
    currentPlanetId: catalog.planets[0].id,
    credits: 20000,
    actionsRemaining: 1,
    maxActionsPerYear: 4,
  });

  // First jump free (0 AP)
  const j1 = initiateHyperspaceVoyage(start, destA.id, getTravelCost(start,destA.id,catalog), 'safe_core', catalog, () => 0.99);
  assert.equal(j1.success, true);
  assert.equal(j1.state.actionsRemaining, 1);
  assert.equal(j1.state.annualApLedger?.freeTravelUsed, true);

  // Resolve the real, mandatory first-visit decision before attempting another jump.
  const pending1=j1.state.worldStory?.pendingArrival;
  assert.ok(pending1);
  const blocked=initiateHyperspaceVoyage(j1.state,destB.id,getTravelCost(j1.state,destB.id,catalog),'safe_core',catalog,()=>.99);
  assert.equal(blocked.success,false); assert.strictEqual(blocked.state,j1.state);
  const arrival1=resolveCurrentWorldArrivalChoice(j1.state,pending1.choices[0].id,catalog,()=>.99);
  assert.ok(arrival1.success,arrival1.message);
  assert.equal(arrival1.state.actionsRemaining,1);
  // Second jump costs 1 AP -> succeeds leaving 0 AP
  const j2 = initiateHyperspaceVoyage(arrival1.state, destB.id, getTravelCost(arrival1.state,destB.id,catalog), 'safe_core', catalog, () => 0.99);
  assert.equal(j2.success, true);
  assert.equal(j2.state.actionsRemaining, 0);

  // Third jump blocked when AP is 0
  const pending2=j2.state.worldStory?.pendingArrival;
  assert.ok(pending2);
  const arrival2=resolveCurrentWorldArrivalChoice(j2.state,pending2.choices[0].id,catalog,()=>.99);
  assert.ok(arrival2.success,arrival2.message);
  assert.equal(arrival2.state.actionsRemaining,0);
  const j3 = initiateHyperspaceVoyage(arrival2.state, destA.id, getTravelCost(arrival2.state,destA.id,catalog), 'safe_core', catalog, () => 0.99);
  assert.equal(j3.success, false);
  assert.match(j3.message, /1 AP/);
});

test('enforces overtime crunch limit (max 2/yr), escalating HP/Morale costs, #2 penalty, and safety blocks', async () => {
  const catalog = await getCatalog();
  let s = makeTestChar(catalog, { actionsRemaining: 1, stats: { health: 90, morale: 80, intellect: 50, combat: 50, charisma: 50 } });
  // Cannot take overtime while AP > 0
  assert.equal(getOvertimeStatus(s).canTake, false);

  s = { ...s, actionsRemaining: 0 };
  const ot1 = takeOvertimeActionPoint(s);
  assert.equal(ot1.success, true);
  assert.equal(ot1.step, 1);
  assert.equal(ot1.state.actionsRemaining, 1);
  assert.equal(ot1.state.stats.health, 78);
  assert.equal(ot1.state.stats.morale, 70);
  assert.equal(ot1.state.annualApLedger?.overtimeUsed, 1);
  assert.equal(ot1.state.annualApLedger?.overtimeActiveAction, false);

  // Spend OT #1 AP -> then take OT #2
  const spent1 = spendActionPoint(ot1.state, 'life:study', 1).state;
  const ot2 = takeOvertimeActionPoint(spent1);
  assert.equal(ot2.success, true);
  assert.equal(ot2.step, 2);
  assert.equal(ot2.state.actionsRemaining, 1);
  assert.equal(ot2.state.stats.health, 58);
  assert.equal(ot2.state.stats.morale, 52);
  assert.equal(ot2.state.annualApLedger?.overtimeUsed, MAX_OVERTIME_AP_PER_YEAR);
  assert.equal(ot2.state.annualApLedger?.overtimeActiveAction, true);

  // OT #2 applies 0.75x strain penalty to the next action, then clears
  const afterOt2Spend = spendActionPoint(ot2.state, 'life:fresh', 1);
  assert.equal(afterOt2Spend.overtimePenaltyApplied, true);
  assert.equal(afterOt2Spend.multiplier, 0.75);
  assert.equal(afterOt2Spend.state.annualApLedger?.overtimeActiveAction, false);

  // OT #3 blocked by annual ceiling
  const ot3 = takeOvertimeActionPoint(afterOt2Spend.state);
  assert.equal(ot3.success, false);
  assert.match(ot3.message, /limit reached/i);

  // Blocked by low health, low morale, and incarceration
  const lowHp = makeTestChar(catalog, { actionsRemaining: 0, stats: { health: 20, morale: 80, intellect: 50, combat: 50, charisma: 50 } });
  assert.equal(takeOvertimeActionPoint(lowHp).success, false);

  const lowMorale = makeTestChar(catalog, { actionsRemaining: 0, stats: { health: 80, morale: 10, intellect: 50, combat: 50, charisma: 50 } });
  assert.equal(takeOvertimeActionPoint(lowMorale).success, false);

  const jailed = makeTestChar(catalog, {
    actionsRemaining: 0,
    prison: {
      facilityName: 'Republic Detention Block',
      rulingFactionId: 'galactic_republic',
      yearsRemaining: 2,
      totalSentence: 2,
      securityLevel: 3,
      crimeReason: 'Test',
      escapeAttempts: 0,
    },
  });
  assert.equal(takeOvertimeActionPoint(jailed).success, false);
});

test('enforces hard cap of 2 bonus AP refills per year across all non-overtime sources', async () => {
  const catalog = await getCatalog();
  const s = makeTestChar(catalog, { actionsRemaining: 0 });
  const g1 = grantBonusActionPoints(s, 1, 'Favor A');
  assert.equal(g1.granted, 1);
  assert.equal(g1.blocked, 0);
  assert.equal(g1.state.actionsRemaining, 1);

  const g2 = grantBonusActionPoints(g1.state, 3, 'Event B');
  assert.equal(g2.granted, 1);
  assert.equal(g2.blocked, 2);
  assert.equal(g2.state.actionsRemaining, 2);
  assert.equal(g2.state.annualApLedger?.bonusApGranted, MAX_BONUS_AP_PER_YEAR);

  const g3 = grantBonusActionPoints(g2.state, 1, 'Favor C');
  assert.equal(g3.granted, 0);
  assert.equal(g3.blocked, 1);
  assert.equal(g3.state.actionsRemaining, 2);
});

test('resets annualApLedger and recalculates capacity on ageUp; preserves legacy save compatibility', async () => {
  const catalog = await getCatalog();
  const legacySave = makeTestChar(catalog, {
    age: 11,
    maxActionsPerYear: 3,
    actionsRemaining: 0,
    dailyLife: { lastMealYear: 1000 } as unknown as CharacterState['dailyLife'],
  });
  delete legacySave.annualApLedger;
  legacySave.currentYear = 1000;

  const normalized = ensureAnnualApLedger(legacySave);
  assert.equal(normalized.freeMealUsed, true);
  assert.equal(normalized.overtimeUsed, 0);
  assert.equal(normalized.bonusApGranted, 0);

  // Aging from 11 -> 12 scales capacity 3 -> 4 and resets ledger
  const dirty = makeTestChar(catalog, {
    age: 11,
    maxActionsPerYear: 3,
    actionsRemaining: 0,
    annualApLedger: {
      freeCheckInUsed: true,
      freeMealUsed: true,
      freeTravelUsed: true,
      overtimeUsed: 2,
      overtimeActiveAction: true,
      bonusApGranted: 2,
      actionUsage: { 'life:study': 3 },
    },
  });
  const aged = ageUpYear(dirty, catalog, () => 0.5);
  assert.equal(aged.maxActionsPerYear, 4);
  assert.equal(aged.actionsRemaining, 4);
  assert.equal(aged.annualApLedger?.freeCheckInUsed, false);
  assert.equal(aged.annualApLedger?.freeTravelUsed, false);
  assert.equal(aged.annualApLedger?.overtimeUsed, 0);
  assert.equal(aged.annualApLedger?.bonusApGranted, 0);
  assert.deepEqual(aged.annualApLedger?.actionUsage, {});

  const summary = getAnnualApSummary(aged, catalog);
  assert.equal(summary.capacity, 4);
  assert.equal(summary.freeCheckInRemaining, 1);
  assert.equal(summary.freeMealRemaining, 1);
  assert.equal(summary.freeTravelRemaining, 1);
});

test('sandbox unlimitedActions bypasses spend, repeat penalties, free-routine locks, and caps', async () => {
  const catalog = await getCatalog();
  const s = makeTestChar(catalog, {
    actionsRemaining: 0,
    sandboxRules: { unlimitedActions: true },
    annualApLedger: {
      freeCheckInUsed: true,
      freeMealUsed: true,
      freeTravelUsed: true,
      overtimeUsed: 0,
      overtimeActiveAction: false,
      bonusApGranted: 0,
      actionUsage: { 'life:study': 5 },
    },
  });
  assert.equal(canTakeFreeRoutine(s, 'check_in').allowed, true);
  assert.equal(canTakeFreeRoutine(s, 'travel').costAp, 0);
  const spend = spendActionPoint(s, 'life:study', 1);
  assert.equal(spend.allowed, true);
  assert.equal(spend.multiplier, 1);
  assert.equal(spend.spentCost, 0);
  assert.equal(getOvertimeStatus(s).canTake, false);
});

test('performLifeActivity applies diminishing returns when repeated in the same year', async () => {
  const catalog = await getCatalog();
  const s = makeTestChar(catalog, { age: 24, credits: 5000, actionsRemaining: 4 });
  const repeatable = catalog.life.activities.find(
    (a) => (a.effects.intellect ?? 0) >= 1 && checkActivityEligibility(s, a).eligible
  );
  assert.ok(repeatable, 'Expected at least one eligible repeatable activity');
  const first = performLifeActivity(s, repeatable.id, catalog, () => 0.99);
  assert.equal(first.success, true, first.message);
  const second = performLifeActivity(first.state, repeatable.id, catalog, () => 0.99);
  assert.equal(second.success, true, second.message);
  assert.match(second.message, /65% gain/);
});

test('stacked legends community favor and bonus grants share the hard 2/yr cap', async () => {
  const catalog = await getCatalog();
  const base = makeTestChar(catalog, {
    actionsRemaining: 0,
    maxActionsPerYear: 4,
    legends: {
      history: [
        {
          id: 'rel_1',
          name: 'Mina',
          role: 'Sibling',
          dream: 'garden',
          opening: 'work',
          ending: 'community',
          started: 20,
          ended: 21,
          temper: 'steady',
          favorUsed: false,
        },
        {
          id: 'rel_2',
          name: 'Taro',
          role: 'Friend',
          dream: 'table',
          opening: 'work',
          ending: 'community',
          started: 22,
          ended: 23,
          temper: 'steady',
          favorUsed: false,
        },
      ],
      inherited: [],
    } as unknown as CharacterState['legends'],
  });

  // First grant from a non-legend source takes slot 1/2
  const g1 = grantBonusActionPoints(base, 1, 'Letter favor');
  assert.equal(g1.granted, 1);
  assert.equal(g1.state.annualApLedger?.bonusApGranted, 1);

  // Spend back down to 0 AP and redeem first legend community favor (slot 2/2)
  const atZero = { ...g1.state, actionsRemaining: 0 };
  const afterFavor1 = liveLegend(atZero, { kind: 'favor', dream: 'garden' });
  assert.notEqual(afterFavor1, atZero);
  assert.equal(afterFavor1.actionsRemaining, 1);
  assert.equal(afterFavor1.annualApLedger?.bonusApGranted, MAX_BONUS_AP_PER_YEAR);

  // Spend back down to 0 AP and attempt second legend community favor -> blocked at 2/2 cap
  const atZeroAgain = { ...afterFavor1, actionsRemaining: 0 };
  const afterFavor2 = liveLegend(atZeroAgain, { kind: 'favor', dream: 'table' });
  assert.equal(afterFavor2, atZeroAgain);
  assert.equal(afterFavor2.actionsRemaining, 0);
  assert.equal(afterFavor2.annualApLedger?.bonusApGranted, MAX_BONUS_AP_PER_YEAR);
});

test('sanitizeApStateForLoad and parseImportedSaveJson clamp tampered AP fields strictly', async () => {
  const catalog = await getCatalog();
  const base = makeTestChar(catalog, { age: 24, highestRankTier: 1 });
  const derived = calculateYearlyApCapacity(base, catalog); // 4
  const expectedCeiling = derived + MAX_BONUS_AP_PER_YEAR + MAX_OVERTIME_AP_PER_YEAR; // 8

  // High inflated values + negative ledger counters
  const tamperedHigh = {
    ...base,
    maxActionsPerYear: 99,
    actionsRemaining: 9999,
    annualApLedger: {
      freeCheckInUsed: false,
      freeMealUsed: false,
      freeTravelUsed: false,
      overtimeUsed: -5,
      overtimeActiveAction: false,
      bonusApGranted: 50,
      actionUsage: { 'life:study': -3, 'life:bad': Number.NaN },
    },
  };
  const clampedHigh = sanitizeApStateForLoad(tamperedHigh, catalog);
  assert.equal(clampedHigh.maxActionsPerYear, derived);
  assert.equal(clampedHigh.actionsRemaining, expectedCeiling);
  assert.equal(clampedHigh.annualApLedger?.overtimeUsed, 0);
  assert.equal(clampedHigh.annualApLedger?.bonusApGranted, MAX_BONUS_AP_PER_YEAR);
  assert.equal(clampedHigh.annualApLedger?.actionUsage['life:study'] ?? 0, 0);

  // Negative & NaN AP values
  assert.equal(
    sanitizeApStateForLoad({ ...base, actionsRemaining: -10 }, catalog).actionsRemaining,
    0
  );
  assert.equal(
    sanitizeApStateForLoad({ ...base, actionsRemaining: Number.NaN }, catalog).actionsRemaining,
    derived
  );

  // End-to-end JSON import clamp check
  const imported = parseImportedSaveJson(JSON.stringify({ format: 'galactic-chronicle-save', state: tamperedHigh }));
  assert.equal(imported.success, true);
  assert.ok(imported.state);
  assert.equal(imported.state.maxActionsPerYear, derived);
  assert.equal(imported.state.actionsRemaining, expectedCeiling);
  assert.equal(imported.state.annualApLedger?.bonusApGranted, MAX_BONUS_AP_PER_YEAR);
});

test('safeStorage recovers from corrupt JSON, strips prototype keys, and tolerates missing/throwing storage', () => {
  const prevWindow = (globalThis as { window?: unknown }).window;
  try {
    // Missing window
    delete (globalThis as { window?: unknown }).window;
    assert.deepEqual(readSafeJson('k', { ok: true }), { ok: true });
    assert.equal(writeSafeJson('k', { ok: false }), false);

    // Corrupt JSON + prototype pollution attempt
    const map = new Map<string, string>([
      ['corrupt', '{bad json'],
      ['polluted', '{"ok":true,"__proto__":{"pwned":1},"constructor":{"x":1}}'],
    ]);
    (globalThis as { window?: unknown }).window = {
      localStorage: {
        getItem: (k: string) => map.get(k) ?? null,
        setItem: (k: string, v: string) => {
          map.set(k, v);
        },
      },
    };
    assert.deepEqual(readSafeJson('corrupt', { safe: 1 }), { safe: 1 });
    const clean = readSafeJson<Record<string, unknown>>('polluted', {});
    assert.equal(clean.ok, true);
    assert.equal(Object.prototype.hasOwnProperty.call(clean, '__proto__'), false);
    assert.equal(({} as Record<string, unknown>).pwned, undefined);
    assert.equal(writeSafeJson('saved', { a: 42 }), true);
    assert.deepEqual(readSafeJson('saved', { a: 0 }), { a: 42 });

    // Throwing storage (quota exceeded / blocked)
    (globalThis as { window?: unknown }).window = {
      localStorage: {
        getItem: () => {
          throw new Error('Blocked');
        },
        setItem: () => {
          throw new Error('QuotaExceededError');
        },
      },
    };
    assert.deepEqual(readSafeJson('any', { fallback: true }), { fallback: true });
    assert.equal(writeSafeJson('any', { v: 1 }), false);
  } finally {
    if (prevWindow === undefined) {
      delete (globalThis as { window?: unknown }).window;
    } else {
      (globalThis as { window?: unknown }).window = prevWindow;
    }
  }
});

test('trainForcePower and commitCrimeSidegig route through spendActionPoint and respect diminishing returns & overtime penalty', async () => {
  const catalog = await getCatalog();
  const forcePower = catalog.forcePowers[0];
  assert.ok(forcePower, 'Expected at least one Force power in catalog');
  const forceChar = makeTestChar(catalog, {
    forceSensitive: true,
    forceLevel: Math.max(40, forcePower.min_force_stat),
    forceAlignment: forcePower.alignment === 'dark' ? -80 : forcePower.alignment === 'light' ? 80 : 0,
    actionsRemaining: 1,
    annualApLedger: {
      ...createEmptyAnnualApLedger(),
      overtimeUsed: 2,
      overtimeActiveAction: true,
    },
  });
  const fpRes = trainForcePower(forceChar, forcePower.id, catalog, () => 0.99);
  assert.equal(fpRes.success, true, fpRes.message);
  assert.equal(fpRes.state.actionsRemaining, 0);
  assert.equal(fpRes.state.annualApLedger?.overtimeActiveAction, false);
  assert.equal(fpRes.state.annualApLedger?.actionUsage['force:train_power'], 1);
  assert.match(fpRes.message, /75% gain/);

  // commitCrimeSidegig applies diminishing returns on repeat payout without reducing heat
  const crime = catalog.crimes[0];
  assert.ok(crime, 'Expected at least one crime in catalog');
  const criminal = makeTestChar(catalog, {
    age: 24,
    actionsRemaining: 3,
    credits: 1000,
    galactic_heat: 0,
    stats: { health: 90, morale: 85, intellect: 95, combat: 95, charisma: 95 },
  });
  const c1 = commitCrimeSidegig(criminal, crime.id, catalog, 50, () => 0.1);
  assert.equal(c1.success, true, c1.message);
  const gain1 = c1.state.credits - criminal.credits;
  const heat1 = c1.state.galactic_heat ?? 0;

  const c2 = commitCrimeSidegig(c1.state, crime.id, catalog, 50, () => 0.1);
  assert.equal(c2.success, true, c2.message);
  const gain2 = c2.state.credits - c1.state.credits;
  const heat2 = (c2.state.galactic_heat ?? 0) - heat1;
  assert.ok(gain2 < gain1, `Expected repeat payout (${gain2}) < first (${gain1})`);
  assert.equal(heat2, heat1, 'Negative heat consequence must not be softened by repeat multiplier');
  assert.match(c2.message, /65% gain/);
});

test('getRepeatedActionPreviews formats and sorts active repeat counts and reflects overtime #2 strain', async () => {
  const catalog = await getCatalog();
  const s = makeTestChar(catalog, {
    annualApLedger: {
      ...createEmptyAnnualApLedger(),
      overtimeUsed: 2,
      overtimeActiveAction: true,
      actionUsage: {
        'life:holonet_study': 2,
        'crime:spice_run': 1,
        'force:walk_hidden_path': 3,
      },
    },
  });
  const previews = getRepeatedActionPreviews(s, 3);
  assert.equal(previews.length, 3);
  assert.equal(previews[0].label, 'Force: Walk Hidden Path');
  assert.equal(previews[0].uses, 3);
  assert.equal(previews[0].nextMultiplierPct, 11); // 0.15 * 0.75 rounded
  assert.equal(previews[1].label, 'Life: Holonet Study');
  assert.equal(previews[1].nextMultiplierPct, 26); // 0.35 * 0.75 rounded
  assert.equal(previews[2].label, 'Crime: Spice Run');
  assert.equal(previews[2].nextMultiplierPct, 49); // 0.65 * 0.75 rounded
});

test('prison, Force path, and Senate lobby actions route through spendActionPoint without burning AP on failed credit checks', async () => {
  const catalog = await getCatalog();
  const prisoner = makeTestChar(catalog, {
    age: 26,
    actionsRemaining: 3,
    stats: { health: 80, morale: 60, intellect: 40, combat: 40, charisma: 40 },
    prison: {
      facilityName: 'Wobani Labor Camp',
      rulingFactionId: 'galactic_empire',
      yearsRemaining: 5,
      totalSentence: 5,
      securityLevel: 60,
      crimeReason: 'Smuggling',
      escapeAttempts: 0,
    },
  });

  const w1 = prisonYardWorkout(prisoner);
  assert.equal(w1.success, true);
  assert.equal(w1.state.actionsRemaining, 2);
  const w2 = prisonYardWorkout(w1.state);
  assert.equal(w2.success, true);
  assert.match(w2.message, /65% gain/);
  assert.equal(w2.state.annualApLedger?.actionUsage['prison:yard_workout'], 2);

  const l1 = servePrisonLabor(w2.state, catalog);
  assert.equal(l1.success, true);
  assert.equal(l1.state.actionsRemaining, 0);
  assert.equal(l1.state.annualApLedger?.actionUsage['prison:labor'], 1);

  // Force path respects spendActionPoint
  const jedi = makeTestChar(catalog, {
    age: 28,
    forceSensitive: true,
    forceLevel: 50,
    actionsRemaining: 2,
    credits: 1000,
    forcePathState: {
      inquisitorScrutiny: 60,
      concealedSignature: false,
      hiddenPathSavedCount: 0,
      inquisitorsDefeated: 0,
      completedJediTrialIds: [],
      jediOrderTitle: 'Jedi Knight',
      sithRuleRole: null,
      sithMasterName: null,
      secretApprenticeName: null,
    } as unknown as CharacterState['forcePathState'],
  });
  const fp = executeForcePathAction(jedi, 'walk_hidden_path', catalog, () => 0.5);
  assert.equal(fp.success, true, fp.message);
  assert.equal(fp.state.actionsRemaining, 1);
  assert.equal(fp.state.annualApLedger?.actionUsage['force:walk_hidden_path'], 1);

  // Senate bribe_bloc must NOT spend AP when credits are insufficient
  const senatorJob = catalog.jobs.find((j) =>
    j.title.toLowerCase().includes('senator') || j.title.toLowerCase().includes('delegate')
  );
  if (senatorJob) {
    const poorSenator = makeTestChar(catalog, {
      age: 34,
      credits: 100,
      actionsRemaining: 2,
      currentJobId: senatorJob.id,
      highestRankTier: Math.max(5, senatorJob.rankTier),
    });
    const blocked = executeSenateLobbyAction(poorSenator, 'bribe_bloc', catalog, () => 0.5);
    assert.equal(blocked.success, false);
    assert.equal(blocked.state.actionsRemaining, 2);
  }
});

test('TodayPriorityDeck uses singular "1 tie" and plural "2 ties" grammar', async () => {
  const catalog = await getCatalog();
  const oneRel = makeTestChar(catalog, {
    age: 8,
    relationships: [
      { id: 'r1', name: 'Mina', role: 'Parent', species: 'Human', affinity: 60, alive: true },
    ],
  });
  const deck1 = buildTodayPriorityDeck(oneRel, catalog);
  const famCard1 = deck1.cards.find((c) => c.id === 'today_youth_family');
  assert.ok(famCard1);
  assert.equal(famCard1.meta, '1 tie');

  const twoRel = {
    ...oneRel,
    relationships: [
      ...oneRel.relationships,
      { id: 'r2', name: 'Taro', role: 'Sibling', species: 'Human', affinity: 55, alive: true },
    ],
  };
  const deck2 = buildTodayPriorityDeck(twoRel, catalog);
  const famCard2 = deck2.cards.find((c) => c.id === 'today_youth_family');
  assert.ok(famCard2);
  assert.equal(famCard2.meta, '2 ties');
});


