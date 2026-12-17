import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';
import { BASE_CATALOG } from './catalog';
import { createCharacter } from './engine';
import { planet, resourceLabel, reward, sectorFor } from './farshore';
import { industries, office, products, tender } from './companies';
import { advanceMail, answer, contacts, keepsake, letter } from './letters';
import { commodityLabels, loads, quote } from './freight';
import { getCourse } from './afterlight';
import {
  FOCUS_MODE_STORAGE_KEY,
  getFocusMode,
  resetFocusModePref,
  setFocusMode,
  subscribeFocusMode,
  toggleFocusMode,
} from './focusModePrefs';

const FULL_CATALOG = {
  ...BASE_CATALOG,
  planets: JSON.parse(readFileSync('public/data/planets.json', 'utf8')),
};

function makeTestLife(eraId = 'clone_wars') {
  return createCharacter(FULL_CATALOG, {
    name: 'Cassian Vane',
    speciesId: 'human',
    eraId,
    homeworld: 'Coruscant',
    startingAge: 24,
  }, () => 0.5); // Use a household with living correspondents on every run.
}

describe('Pillar 1 — Star Wars JSON Lore Catalog for Extended Modules', () => {
  it('loads 7 unique Star Wars derelict vessels and Durasteel resource label in Farshore', () => {
    const life = makeTestLife('clone_wars');
    const sec = sectorFor(life);
    const ships = new Set(Array.from({ length: 7 }, (_, i) => planet(sec, i).story.ship));
    assert.equal(ships.size, 7);
    assert.equal(resourceLabel, 'Durasteel');
    const allShipNames = [...ships].join(' ');
    assert.match(allShipNames, /Venator|Corellian|Mandalorian|Kuat|Sullustan|Naboo|Mon Calamari/i);
  });

  it('loads era-specific Star Wars agency names and industries in Boardroom', () => {
    assert.ok(industries.length >= 6);
    assert.ok(products.some((p) => /bacta|hyperdrive|beskar|holocron|durasteel|kyber/i.test(p)));

    const cwLife = makeTestLife('clone_wars');
    const empLife = makeTestLife('reign_of_empire');
    const nrLife = makeTestLife('new_republic');
    const dummyCompany: Parameters<typeof office>[2] = {
      kind: 0,
      product: 0,
      staff: 8,
      sites: 1,
      crisis: false,
      lastProfit: 0,
    };
    const cwAgency = tender(cwLife, dummyCompany, office(cwLife, FULL_CATALOG, dummyCompany), 2).agency;
    const empAgency = tender(empLife, dummyCompany, office(empLife, FULL_CATALOG, dummyCompany), 2).agency;
    const nrAgency = tender(nrLife, dummyCompany, office(nrLife, FULL_CATALOG, dummyCompany), 2).agency;
    assert.notEqual(cwAgency, empAgency);
    assert.notEqual(empAgency, nrAgency);
    assert.match(cwAgency, /Republic|GAR/i);
    assert.match(empAgency, /Imperial/i);
    assert.match(nrAgency, /New Republic/i);
  });

  it('loads Star Wars commodity labels in Trade Winds and Star Wars keepsakes in Letters', () => {
    assert.deepEqual(loads, [
      'bacta_vials',
      'doonium_plates',
      'coaxium_hyperfuel',
      'aurodium_bullion',
    ]);
    assert.equal(commodityLabels.bacta_vials, 'Bacta Vials');
    assert.equal(commodityLabels.coaxium_hyperfuel, 'Coaxium Hyperfuel');

    const k0 = keepsake(0);
    assert.ok(k0.length > 5);
    const life = makeTestLife('clone_wars');
    const people = contacts(life);
    assert.ok(people.length > 0);
    const msg = letter(life, people[0]);
    assert.ok(msg.request.length > 15);
    assert.ok(msg.opening.length > 10);
  });

  it('loads Star Wars chapter stories in Afterlight', () => {
    const life = makeTestLife('galactic_civil_war');
    const course = getCourse(life);
    assert.ok(course.story.title.length > 3);
    assert.ok(course.story.location.length > 3);
    assert.ok(course.story.message.length > 15);
  });
});

describe('Pillar 2 — Cross-System Synergies', () => {
  it('applies Fleet Ace perk bonuses to Trade Winds freight quotes while keeping zero-perk baseline intact', () => {
    const baseLife = {
      ...makeTestLife('clone_wars'),
      currentPlanetId: 'coruscant',
      credits: 100000,
      actionsRemaining: 3,
      ownedStarshipIds: ['yt_1300_freighter'],
      combatProgression: {
        aceXp: 0,
        salvageParts: 0,
        unlockedPerkIds: [] as string[],
        equippedPerkIds: [] as string[],
        salvageRefits: {
          hullReinforceLevel: 0,
          shieldCapacitorLevel: 0,
          targetingComputerLevel: 0,
        },
        battlesWon: 0,
        hardpointsDestroyedTotal: 0,
        bountiesCapturedAlive: 0,
      },
    };

    const dest = 'tatooine';
    const baseQuote = quote(baseLife, FULL_CATALOG, dest, 'bacta_vials')!;
    assert.ok(baseQuote, 'Expected valid freight quote');
    assert.equal(baseQuote.hasShip, true);
    assert.equal(baseQuote.acePerkCount, 0);
    assert.equal(baseQuote.aceBonusPct, 0);

    const aceLife = {
      ...baseLife,
      combatProgression: {
        ...baseLife.combatProgression,
        unlockedPerkIds: ['ace_evasive_maneuvers', 'ace_target_lock'],
        equippedPerkIds: ['ace_evasive_maneuvers', 'ace_target_lock'],
      },
    };
    const aceQuote = quote(aceLife, FULL_CATALOG, dest, 'bacta_vials')!;
    assert.equal(aceQuote.acePerkCount, 2);
    assert.equal(aceQuote.aceBonusPct, 16);
    assert.ok(aceQuote.fee <= baseQuote.fee, 'Ace perks should reduce or cap freight fee');
    assert.ok(aceQuote.fixed > baseQuote.fixed, 'Ace perks should boost fixed payout');
    assert.ok(aceQuote.open > baseQuote.open, 'Ace perks should boost open payout');
    assert.ok(aceQuote.relief > baseQuote.relief, 'Ace perks should boost relief stipend');
  });

  it('grants Fleet Ace salvage bonus credits in Farshore expeditions', () => {
    const life = makeTestLife('clone_wars');
    const sec = sectorFor(life);
    const mission: Parameters<typeof reward>[1] = {
      site: 0,
      crew: 0,
      tiles: [0, 0, 0, 0, 0, 0, 0, 0, 0],
      logs: 7,
    };
    const baseReward = reward(sec, mission, 1, true, 0);
    const aceReward = reward(sec, mission, 1, true, 2);
    assert.equal(baseReward.aceBonus, 0);
    assert.equal(aceReward.aceBonus, 300);
    assert.equal(aceReward.credits, baseReward.credits + 300);
  });

  it('awards extra Spouse Harmony affinity (+15 vs +12) when keeping a Letters promise with a married spouse', () => {
    const life = makeTestLife('clone_wars');
    life.actionsRemaining = 3;
    life.relationships = [
      {
        id: 'spouse_test_1',
        name: 'Lyra Ordo',
        role: 'Spouse',
        affinity: 60,
        alive: true,
        married: true,
        species: 'Human',
        age: 25,
      },
      {
        id: 'friend_test_1',
        name: 'Dax Corran',
        role: 'Friend',
        affinity: 60,
        alive: true,
        married: false,
        species: 'Human',
        age: 26,
      },
    ];

    const withSpousePromise = answer(life, 'spouse_test_1', 'pledge');
    const spouseNextYear = advanceMail({
      ...withSpousePromise,
      age: withSpousePromise.age + 1,
      currentYear: withSpousePromise.currentYear + 1,
      actionsRemaining: 3,
    });
    const afterSpouseKept = answer(spouseNextYear, 'spouse_test_1', 'kept');
    const spouseRel = afterSpouseKept.relationships.find((r) => r.id === 'spouse_test_1')!;

    const withFriendPromise = answer(life, 'friend_test_1', 'pledge');
    const friendNextYear = advanceMail({
      ...withFriendPromise,
      age: withFriendPromise.age + 1,
      currentYear: withFriendPromise.currentYear + 1,
      actionsRemaining: 3,
    });
    const afterFriendKept = answer(friendNextYear, 'friend_test_1', 'kept');
    const friendRel = afterFriendKept.relationships.find((r) => r.id === 'friend_test_1')!;

    assert.equal(spouseRel.affinity, 75);
    assert.equal(friendRel.affinity, 72);
    assert.equal(spouseRel.affinity - friendRel.affinity, 3);
  });
});

describe('Pillar 4 — Focus Mode Preference Persistence', () => {
  it('defaults to false, toggles cleanly, notifies subscribers, and persists via localStorage', () => {
    const store = new Map<string, string>();
    const prevWindow = (globalThis as { window?: unknown }).window;
    (globalThis as { window?: unknown }).window = {
      localStorage: {
        getItem: (k: string) => (store.has(k) ? store.get(k)! : null),
        setItem: (k: string, v: string) => {
          store.set(k, v);
        },
        removeItem: (k: string) => {
          store.delete(k);
        },
      },
    };

    try {
      resetFocusModePref();
      assert.equal(getFocusMode(), false);

      let notifications = 0;
      const unsub = subscribeFocusMode(() => {
        notifications += 1;
      });

      setFocusMode(true);
      assert.equal(getFocusMode(), true);
      assert.equal(store.get(FOCUS_MODE_STORAGE_KEY), '1');
      assert.equal(notifications, 1);

      toggleFocusMode();
      assert.equal(getFocusMode(), false);
      assert.equal(store.get(FOCUS_MODE_STORAGE_KEY), '0');
      assert.equal(notifications, 2);

      unsub();
      setFocusMode(true);
      assert.equal(notifications, 2);
      resetFocusModePref();
    } finally {
      (globalThis as { window?: unknown }).window = prevWindow;
    }
  });
});
