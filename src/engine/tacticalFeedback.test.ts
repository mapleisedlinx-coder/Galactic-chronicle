import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { BASE_CATALOG } from './catalog';
import { createCharacter } from './engine';
import { makeSeededRng } from './testCatalog';
import type { PlanetData } from './types';
import {
  createDefaultNavigationPrefs,
  recordRecentPlanet,
  saveLastSubTab,
  shouldIgnoreTabSwipeTarget,
  toggleBookmarkedPlanet,
} from './navigation';
import {
  buildJobRequirementChecklist,
  computeCombatReadinessSummary,
  computeRelationshipMilestoneInfo,
  computeTopArbitrageRoutes,
  formatFeedbackWithDeltas,
  performFamilyCheckIn,
  summarizeStateDelta,
} from './tacticalFeedback';

function makeMockElement(matches: string[]): EventTarget {
  return {
    closest(selector: string) {
      const tokens = selector.split(',').map((s) => s.trim());
      return tokens.some((tok) => matches.includes(tok)) ? {} : null;
    },
  } as unknown as EventTarget;
}

describe('Navigation swipe guard & planet bookmarks', () => {
  it('ignores tab swipes on holomap SVG, data-no-swipe containers, tablists, and form controls', () => {
    assert.equal(shouldIgnoreTabSwipeTarget(makeMockElement(['svg'])), true);
    assert.equal(shouldIgnoreTabSwipeTarget(makeMockElement(['[data-no-swipe]'])), true);
    assert.equal(shouldIgnoreTabSwipeTarget(makeMockElement(['[role="tablist"]'])), true);
    assert.equal(shouldIgnoreTabSwipeTarget(makeMockElement(['[role="slider"]'])), true);
    assert.equal(shouldIgnoreTabSwipeTarget(makeMockElement(['input'])), true);
    assert.equal(shouldIgnoreTabSwipeTarget(makeMockElement(['.overflow-x-auto'])), true);
    assert.equal(shouldIgnoreTabSwipeTarget(makeMockElement(['p'])), false);
    assert.equal(shouldIgnoreTabSwipeTarget(null), false);

    // Decorative Lucide icons (<svg aria-hidden="true">) must not block horizontal tab swiping
    const decorativeIcon = {
      closest(selector: string) {
        if (selector.includes('svg')) {
          return {
            tagName: 'svg',
            getAttribute: (name: string) => (name === 'aria-hidden' ? 'true' : null),
            parentElement: { closest: () => null },
          };
        }
        return null;
      },
    } as unknown as EventTarget;
    assert.equal(shouldIgnoreTabSwipeTarget(decorativeIcon), false);
  });

  it('persists Path sub-tabs, dedupes/caps recent planets at 6, and toggles bookmarks up to 8', () => {
    let prefs = createDefaultNavigationPrefs();
    prefs = saveLastSubTab(prefs, 'path', 'fleet_covert');
    assert.equal(prefs.lastSubTabs.path, 'fleet_covert');

    const worlds = ['coruscant', 'tatooine', 'naboo', 'corellia', 'kashyyyk', 'hoth', 'endor'];
    for (const w of worlds) {
      prefs = recordRecentPlanet(prefs, w);
    }
    assert.equal(prefs.recentPlanetIds?.length, 6);
    assert.equal(prefs.recentPlanetIds?.[0], 'endor');

    prefs = recordRecentPlanet(prefs, 'naboo');
    assert.equal(prefs.recentPlanetIds?.[0], 'naboo');
    assert.equal(prefs.recentPlanetIds?.filter((id: string) => id === 'naboo').length, 1);

    prefs = toggleBookmarkedPlanet(prefs, 'coruscant');
    assert.deepEqual(prefs.bookmarkedPlanetIds, ['coruscant']);
    prefs = toggleBookmarkedPlanet(prefs, 'coruscant');
    assert.deepEqual(prefs.bookmarkedPlanetIds, []);
  });
});

describe('Tactical feedback, readiness, arbitrage & family check-in', () => {
  const planets = JSON.parse(
    fs.readFileSync(path.join(process.cwd(), 'public/data/planets.json'), 'utf8')
  ) as PlanetData[];
  const catalog = { ...BASE_CATALOG, planets };
  const baseState = createCharacter(catalog, {
    name: 'Auren Vos',
    eraId: 'clone_wars',
    factionId: 'galactic_republic',
    startingAge: 22,
    forceSensitive: true,
  });

  it('computes structured job requirement checklists with exact numeric shortfalls', () => {
    const mockJob = {
      id: 'test_commander',
      title: 'Republic Tactical Commander',
      era: ['clone_wars'],
      faction: 'galactic_republic',
      rankTier: 3,
      rankLabel: 'Commander',
      salary: 25000,
      requirements: {
        minAge: 25,
        minFactionRep: 50,
        minStats: { intellect: 75, combat: 60 },
        force: { requiredSensitive: true, minForceLevel: 40 },
      },
      promotionPath: { nextJobId: null, yearsRequired: 3 },
      riskLevel: { level: 'moderate' as const, annualInjuryChance: 0.1, annualFatalityChance: 0.02, notes: '' },
      annualStatGrowth: {},
      description: 'Test job',
    };

    const lowState = {
      ...baseState,
      age: 22,
      forceLevel: 20,
      highestRankTier: 1,
      stats: { ...baseState.stats, intellect: 50, combat: 65 },
      factionRep: { ...baseState.factionRep, galactic_republic: 15 },
    };

    const checks = buildJobRequirementChecklist(lowState, mockJob, catalog);
    const tierCheck = checks.find((c) => c.id === 'tier');
    const ageCheck = checks.find((c) => c.id === 'age');
    const repCheck = checks.find((c) => c.id === 'rep');
    const intCheck = checks.find((c) => c.id === 'stat_intellect');
    const forceCheck = checks.find((c) => c.id === 'force_level');

    assert.equal(tierCheck?.met, false);
    assert.match(tierCheck?.gapText ?? '', /\+2 tier/);
    assert.equal(ageCheck?.met, false);
    assert.match(ageCheck?.gapText ?? '', /3 yr/);
    assert.equal(repCheck?.met, false);
    assert.match(repCheck?.gapText ?? '', /\+35 Rep/);
    assert.equal(intCheck?.met, false);
    assert.equal(forceCheck?.met, false);
  });

  it('flags active injury and computes combat readiness summary', () => {
    const injuredState = {
      ...baseState,
      stats: { ...baseState.stats, health: 42, combat: 68 },
      activeInjury: {
        id: 'inj_test',
        name: 'Blaster Shoulder Burn',
        severity: 'moderate' as const,
        description: 'Scorched shoulder from blaster fire.',
        healthPenalty: 12,
        combatPenalty: 6,
        sustainedYear: baseState.currentYear,
      },
    };
    const summary = computeCombatReadinessSummary(injuredState, catalog);
    assert.equal(summary.readinessTier, 'critical');
    assert.equal(summary.needsMedbay, true);
    assert.equal(summary.injuryName, 'Blaster Shoulder Burn');
    assert.ok(summary.effectiveCombat > 0);
  });

  it('finds positive-spread trade routes sorted by projected net trip margin', () => {
    // Use the ordinary creation path at a known lawful Core Worlds origin;
    // isolated or unfunded random starting worlds need not offer a profitable trip.
    const richTrader = {...createCharacter(catalog,{name:'Auren Vos',eraId:'clone_wars',factionId:'galactic_republic',startingAge:22,forceSensitive:true,speciesId:'human',homeworld:'Coruscant'},makeSeededRng(481216)),credits:25000};
    assert.equal(richTrader.currentPlanetId,'coruscant');
    const routes = computeTopArbitrageRoutes(richTrader, catalog, 3);
    assert.ok(routes.length > 0);
    assert.ok(routes.every(r=>r.canAffordJump&&r.projectedUnits>0&&r.projectedNet>0&&!r.lockReason));
    const isolated={...createCharacter(catalog,{name:'Isolated merchant',eraId:'clone_wars',factionId:'galactic_republic',startingAge:22,forceSensitive:true,speciesId:'chiss',homeworld:'Csilla'},makeSeededRng(481216)),credits:25000};
    assert.equal(isolated.currentPlanetId,'csilla');
    assert.deepEqual(computeTopArbitrageRoutes(isolated,catalog,3),[],'An actual isolated Unknown Regions origin without lawful range has no available trip, despite cash.');
    for (let i = 0; i < routes.length; i++) {
      assert.ok(routes[i].profitPerUnit >= 200);
      assert.notEqual(routes[i].sellPlanetId, richTrader.currentPlanetId);
      assert.equal(routes[i].projectedNet,routes[i].profitPerUnit*routes[i].projectedUnits-routes[i].fare);
      if (i > 0) {
        assert.ok(routes[i - 1].projectedNet >= routes[i].projectedNet);
      }
    }
  });

  it('computes relationship milestone progression accurately', () => {
    const warm = computeRelationshipMilestoneInfo({
      id: 'rel_1',
      name: 'Lyra',
      role: 'Friend',
      species: 'Human',
      affinity: 62,
      alive: true,
    });
    assert.equal(warm.stageLabel, 'Warm');
    assert.equal(warm.nextStageLabel, 'Close');
    assert.equal(warm.nextTarget, 75);
    assert.ok(warm.progressPct > 0 && warm.progressPct < 100);
  });

  it('summarizes non-redundant state deltas for action feedback', () => {
    const after = {
      ...baseState,
      credits: baseState.credits - 350,
      stats: { ...baseState.stats, combat: baseState.stats.combat + 4 },
      galactic_heat: baseState.galactic_heat + 6,
    };
    const chips = summarizeStateDelta(baseState, after, catalog);
    assert.ok(chips.some((c) => c.key === 'credits' && c.label === '-350 cr'));
    assert.ok(chips.some((c) => c.key === 'combat' && c.label === '+4 Combat'));
    assert.ok(chips.some((c) => c.key === 'heat' && c.label === '+6 Heat'));

    const enriched = formatFeedbackWithDeltas('Completed sparring drill.', baseState, after, catalog);
    assert.match(enriched, /\+4 Combat/);
    assert.match(enriched, /-350 cr/);
  });

  it('performs one-tap Family Check-In boosting all living contacts and morale', () => {
    const familyState = {
      ...baseState,
      actionsRemaining: 2,
      stats: { ...baseState.stats, morale: 60 },
      relationships: [
        { id: 'r1', name: 'Mina', role: 'Parent', species: 'Human', affinity: 50, alive: true },
        { id: 'r2', name: 'Dax', role: 'Sibling', species: 'Human', affinity: 40, alive: true },
        { id: 'r3', name: 'Jaro', role: 'Parent', species: 'Human', affinity: 80, alive: false },
      ],
    };

    const res = performFamilyCheckIn(familyState);
    assert.equal(res.success, true);
    assert.equal(res.state.actionsRemaining, 2); // Free annual routine (0 AP)
    assert.equal(res.state.annualApLedger?.freeCheckInUsed, true);
    assert.equal(res.state.stats.morale, 63);
    assert.equal(res.state.relationships[0].affinity, 54);
    assert.equal(res.state.relationships[1].affinity, 44);
    assert.equal(res.state.relationships[2].affinity, 80); // deceased unchanged

    const repeatBlocked = performFamilyCheckIn(res.state);
    assert.equal(repeatBlocked.success, false); // Strict 1/yr cap

    const freeAtZeroAp = performFamilyCheckIn({ ...familyState, actionsRemaining: 0 });
    assert.equal(freeAtZeroAp.success, true);
    assert.equal(freeAtZeroAp.state.actionsRemaining, 0);
  });
});
