import assert from 'node:assert/strict';
import { afterEach, describe, it } from 'node:test';
import { createLocalFileFetcher } from '../testing/catalogFetcher';
import { BASE_CATALOG } from './catalog';
import {
  ageUpYear,
  clearEraDataCaches,
  continueAsChild,
  createCharacter,
  ensureGalacticCrisesState,
  hydrateCatalogForEra,
  interveneInGalacticCrisis,
  stepAnnualGalacticCrises,
} from './engine';

afterEach(() => {
  clearEraDataCaches();
});

describe('galacticCrises (multi-year border-shifting galactic crises)', () => {
  it('erupts multi-year crises, escalates annually, and reshapes planetary control overrides upon annexation', async () => {
    const catalog = await hydrateCatalogForEra(BASE_CATALOG, 'clone_wars', {
      fetcher: createLocalFileFetcher(),
    });
    let hero = createCharacter(catalog, {
      name: 'Kaelen Bridger',
      eraId: 'clone_wars',
      speciesId: 'human',
      factionId: 'galactic_republic',
      startingAge: 20,
    });

    // Step 1: initial annual crisis tick spawns a crisis targeting defender worlds
    const tick1 = stepAnnualGalacticCrises(
      hero,
      catalog,
      hero.currentYear + 1,
      hero.age + 1,
      () => 0.1
    );
    const { activeCrises } = ensureGalacticCrisesState(tick1.galacticState);
    assert.ok(activeCrises.length >= 1, 'Expected at least 1 galactic crisis to erupt');

    const spawned = activeCrises[0];
    assert.ok(spawned.totalYears >= 2 && spawned.totalYears <= 4);
    assert.ok(spawned.worldsAtStake.length >= 1);

    // Push escalation high so multi-year culmination triggers challenger annexation
    const boostedCrisis = {
      ...spawned,
      yearsElapsed: spawned.totalYears - 1,
      escalation: 86,
    };
    hero = {
      ...hero,
      galacticState: {
        ...tick1.galacticState,
        activeCrises: [boostedCrisis],
      },
    };

    const tickResolve = stepAnnualGalacticCrises(
      hero,
      catalog,
      hero.currentYear + 2,
      hero.age + 2,
      () => 0.8
    );

    assert.ok(tickResolve.reshapedCount >= 1, 'Expected border worlds to flip upon annexation');
    const resolvedState = ensureGalacticCrisesState(tickResolve.galacticState);
    assert.ok(resolvedState.crisisHistory.length >= 1);
    const summary = resolvedState.crisisHistory[0];
    assert.equal(summary.outcomeType, 'annexed');
    for (const w of boostedCrisis.worldsAtStake) {
      assert.equal(
        tickResolve.galacticState.planetControlOverrides[w.planetId],
        boostedCrisis.challengerFactionId
      );
    }
  });

  it('supports all 4 player intervention stances, enforces once-per-year cap, and respects Canon Lock history=fixed', async () => {
    const catalog = await hydrateCatalogForEra(BASE_CATALOG, 'age_of_rebellion', {
      fetcher: createLocalFileFetcher(),
    });
    let hero = createCharacter(catalog, {
      name: 'Sora Antilles',
      eraId: 'age_of_rebellion',
      speciesId: 'human',
      factionId: 'rebel_alliance',
      startingAge: 24,
    });
    hero = { ...hero, credits: 8000, actionsRemaining: 4 };

    const tick = stepAnnualGalacticCrises(hero, catalog, hero.currentYear + 1, hero.age + 1, () => 0.3);
    const prior = hero;
    hero = { ...hero, currentYear:hero.currentYear+1, age:hero.age+1, galacticState: tick.galacticState };
    const crisis = ensureGalacticCrisesState(hero.galacticState).activeCrises[0];
    assert.ok(crisis);

    assert.equal(interveneInGalacticCrisis({...prior,galacticState:tick.galacticState},crisis.id,'reinforce_defender',catalog).success,false,'Future crisis cannot be intervened in');
    // 1. Bolster Defense lowers escalation and spends 650 cr + 1 AP
    const defRes = interveneInGalacticCrisis(hero, crisis.id, 'reinforce_defender', catalog, () => 0.2);
    assert.equal(defRes.success, true);
    assert.equal(defRes.state.actionsRemaining, 3);
    assert.equal(defRes.state.credits, 8000 - 650);
    const afterDef = ensureGalacticCrisesState(defRes.state.galacticState).activeCrises.find(
      (c) => c.id === crisis.id
    );
    if (afterDef) {
      assert.ok(afterDef.escalation < crisis.escalation);
      // Enforces 1 intervention per crisis per year
      const dupRes = interveneInGalacticCrisis(defRes.state, crisis.id, 'back_challenger', catalog);
      assert.equal(dupRes.success, false);
    }

    // 2. Challenger is an alternative real decision on the original active year.
    const challenger = interveneInGalacticCrisis(hero,crisis.id,'back_challenger',catalog,()=>.2);
    assert.equal(challenger.success,true);
    assert.equal(challenger.state.credits,hero.credits-650);
    assert.equal(challenger.state.actionsRemaining,hero.actionsRemaining-1);
    assert.ok(ensureGalacticCrisesState(challenger.state.galacticState).activeCrises.find(c=>c.id===crisis.id)!.escalation>crisis.escalation);

    // 3. Run War Cargo grants credits & heat without failing
    const profiteerSeed = {
      ...hero,
      galacticState: {
        ...hero.galacticState!,
        activeCrises: [{ ...crisis, playerStanceTakenThisYear: null }],
      },
    };
    const profRes = interveneInGalacticCrisis(profiteerSeed, crisis.id, 'exploit_profiteering', catalog, () => 0.5);
    assert.equal(profRes.success, true);
    assert.ok(profRes.state.credits > profiteerSeed.credits);
    assert.ok((profRes.state.galactic_heat ?? 0) >= 5);

    // 4. Broker Truce can immediately close crisis near equilibrium
    const truceSeed = {
      ...hero,
      stats: { ...hero.stats, charisma: 82 },
      galacticState: {
        ...hero.galacticState!,
        activeCrises: [{ ...crisis, yearsElapsed: 1, escalation: 54, playerStanceTakenThisYear: null }],
      },
    };
    const truceRes = interveneInGalacticCrisis(truceSeed, crisis.id, 'broker_ceasefire', catalog, () => 0.1);
    assert.equal(truceRes.success, true);
    const remaining = ensureGalacticCrisesState(truceRes.state.galacticState).activeCrises.find(
      (c) => c.id === crisis.id
    );
    assert.equal(remaining, undefined, 'Truce near equilibrium resolves the crisis');
    assert.equal(ensureGalacticCrisesState(truceRes.state.galacticState).crisisHistory[0]?.outcomeType, 'ceasefire');

    // Canon Lock sandbox fixed history prevents spawning/mutating borders
    const fixedHero = {
      ...hero,
      sandboxRules: { ...hero.sandboxRules, history: 'fixed' as const },
      galacticState: {
        ...hero.galacticState!,
        activeCrises: [],
        planetControlOverrides: {},
      },
    };
    const fixedTick = stepAnnualGalacticCrises(fixedHero, catalog, fixedHero.currentYear + 1, fixedHero.age + 1, () => 0.2);
    assert.equal(ensureGalacticCrisesState(fixedTick.galacticState).activeCrises.length, 0);
    assert.deepEqual(fixedTick.galacticState.planetControlOverrides, {});
  });

  it('persists reshaped planetControlOverrides and active crises across ageUpYear and continueAsChild', async () => {
    const catalog = await hydrateCatalogForEra(BASE_CATALOG, 'clone_wars', {
      fetcher: createLocalFileFetcher(),
    });
    let parent = createCharacter(catalog, {
      name: 'Bail Vos',
      eraId: 'clone_wars',
      speciesId: 'human',
      factionId: 'galactic_republic',
      startingAge: 28,
    });

    parent = ageUpYear(parent, catalog, () => 0.25);
    const crisesAfterAge = ensureGalacticCrisesState(parent.galacticState);
    assert.ok(crisesAfterAge.activeCrises.length >= 1, 'ageUpYear steps multi-year galactic crises');

    const withOverrideAndChild = {
      ...parent,
      relationships: [
        ...parent.relationships,
        {
          id: 'rel_heir_crisis_1',
          name: 'Kira Vos',
          role: 'Daughter',
          species: 'Human',
          affinity: 90,
          age: 18,
          isChild: true,
        },
      ],
      galacticState: {
        ...parent.galacticState!,
        planetControlOverrides: {
          ...parent.galacticState!.planetControlOverrides,
          tatooine: 'cis',
        },
      },
    };

    const heirRes = continueAsChild(withOverrideAndChild, 'rel_heir_crisis_1', catalog, () => 0.5);
    assert.equal(heirRes.success, true);
    assert.equal(heirRes.state.galacticState?.planetControlOverrides?.tatooine, 'cis');
    assert.equal(
      ensureGalacticCrisesState(heirRes.state.galacticState).activeCrises.length,
      crisesAfterAge.activeCrises.length
    );
  });
});
