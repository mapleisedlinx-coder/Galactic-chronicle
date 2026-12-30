import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createCharacter } from './engine';
import { continueAsChild } from './dynasty/succession';
import { buildCatalogForEra } from './testCatalog';
import {
  actOnInheritedTie,
  getPlanetAncestorLegacy,
  getSuccessionLegacyPreview,
  sanitizeDynastyLegacyState,
  visitAncestralLandmark,
} from './dynastyLegacy';

const catalog = buildCatalogForEra('clone_wars');

describe('multi-generational dynasty legacy engine', () => {
  it('propagates political allies, family rivalries, shaped worlds, and enriched portraits across Generations 1 -> 2 -> 3', () => {
    const gen1 = createCharacter(catalog, {
      name: 'Kaelen Voss',
      eraId: 'clone_wars',
      factionId: 'galactic_republic',
      speciesId: 'human',
      startingAge: 28,
      homeworld: 'Naboo',
      livingGalaxy: true,
    });

    const rivalFactionId =
      catalog.factions.find((f) => f.id !== 'galactic_republic')?.id ?? 'galactic_republic';

    // Give Gen 1 real impact: faction ally, hostile faction, living friend & rival, completed settlement clinic, business HQ, and an adult child
    const shapedGen1 = {
      ...gen1,
      credits: 45000,
      peakCredits: 95000,
      factionRep: {
        ...gen1.factionRep,
        galactic_republic: 74,
        [rivalFactionId]: -62,
      },
      settlements: {
        owner: gen1.id,
        year: gen1.currentYear,
        residence: { planet: 'naboo', since: gen1.currentYear - 10, years: 10, former: [] },
        worlds: {
          naboo: {
            planet: 'naboo',
            lastYear: gen1.currentYear,
            lastSeen: gen1.currentYear,
            visits: 1,
            metrics: { clinic: 82, school: 74, market: 70, housing: 68 },
            improvements: { clinic: 2, school: 1, market: 0, housing: 0 },
            controller: 'galactic_republic',
            history: [],
          },
        },
        reports: [],
      },
      businessEmpire: {
        companyName: 'Voss Orbital Freight',
        ticker: 'VOF',
        industryId: 'logistics' as const,
        foundedYear: gen1.currentYear - 5,
        peakTier: 6,
        staffCount: 120,
        branches: [
          { planetId: 'naboo', planetName: 'Naboo', openedYear: gen1.currentYear - 5, isHeadquarters: true },
          { planetId: 'coruscant', planetName: 'Coruscant', openedYear: gen1.currentYear - 2, isHeadquarters: false },
        ],
        isPublic: false,
        founderEquityPct: 100,
        valuationMultiplier: 1.2,
        sharePrice: 120,
        peakValuation: 420000,
        lifetimeDividends: 24000,
      },
      relationships: [
        ...gen1.relationships,
        {
          id: 'rel_ally_senator',
          name: 'Bail Ordo',
          role: 'Friend',
          occupation: 'Republic Envoy',
          species: 'Human',
          speciesId: 'human',
          affinity: 88,
          age: 34,
          alive: true,
          currentPlanetId: 'naboo',
          currentHomeworld: 'Naboo',
        },
        {
          id: 'rel_rival_broker',
          name: 'Vex Korran',
          role: 'Rival',
          occupation: 'Syndicate Broker',
          species: 'Rodian',
          speciesId: 'rodian',
          affinity: 12,
          age: 33,
          alive: true,
          currentPlanetId: 'coruscant',
          currentHomeworld: 'Coruscant',
        },
        {
          id: 'child_gen2',
          name: 'Mira Voss',
          role: 'Child',
          isChild: true,
          species: 'Human',
          speciesId: 'human',
          gender: 'female' as const,
          affinity: 90,
          age: 19,
          alive: true,
          birthPlanetId: 'naboo',
          birthHomeworld: 'Naboo',
          currentPlanetId: 'naboo',
          currentHomeworld: 'Naboo',
        },
      ],
    };

    const preview = getSuccessionLegacyPreview(shapedGen1, catalog);
    assert.ok(preview.politicalAllies.length >= 2, 'Gen 1 preview should surface faction + personal allies');
    assert.ok(preview.familyRivals.length >= 2, 'Gen 1 preview should surface hostile faction + personal rival');
    assert.ok(preview.shapedWorlds.some((w) => w.planetId === 'naboo'));
    assert.ok(preview.shapedWorlds.some((w) => w.planetId === 'coruscant'));

    // Transition to Generation 2
    const gen2Res = continueAsChild(shapedGen1, 'child_gen2', catalog, () => 0.5);
    assert.equal(gen2Res.success, true);
    const gen2 = gen2Res.state;
    assert.equal(gen2.generation, 2);
    assert.ok(gen2.dynastyLegacy, 'Gen 2 must receive dynastyLegacy ledger');
    assert.equal(gen2.dynastyLegacy.generations.length, 1);
    assert.equal(gen2.dynastyLegacy.generations[0].name, 'Kaelen Voss');

    // Gen 2 inherits living Family Ally and Family Rival into actual relationships
    assert.ok(gen2.relationships.some((r) => r.name === 'Bail Ordo' && r.role === 'Family Ally'));
    assert.ok(gen2.relationships.some((r) => r.name === 'Vex Korran' && r.role === 'Family Rival'));

    // Gen 2 inherits visible world marks on Naboo & Coruscant
    const nabooLegacy = getPlanetAncestorLegacy(gen2, catalog, 'naboo');
    assert.ok(nabooLegacy.inheritedMark, 'Naboo should show ancestral footprint for Gen 2');
    assert.ok(
      nabooLegacy.inheritedMark.landmarks.some((l) => l.label.includes('Community Clinic')),
      'Clinic built by Gen 1 should appear in Naboo landmarks',
    );
    assert.ok(
      nabooLegacy.inheritedMark.landmarks.some((l) => l.label.includes('Voss Orbital Freight')),
      'Company HQ built by Gen 1 should appear in Naboo landmarks',
    );
    assert.equal(nabooLegacy.canVisitLandmark, true);

    // Enriched DynastyTreeNodes retain portrait metadata for archived Gen 1 founder
    const founderNode = gen2.sagaExpansion?.dynastyTreeNodes.find((n) => n.name === 'Kaelen Voss');
    assert.ok(founderNode, 'Dynasty tree must include Gen 1 founder');
    assert.equal(founderNode?.speciesId, 'human');
    assert.ok((founderNode?.planetsShaped ?? []).includes('Naboo'));

    // Transition to Generation 3!
    const gen2WithChild = {
      ...gen2,
      age: 42,
      currentYear: gen2.currentYear + 23,
      relationships: [
        ...gen2.relationships,
        {
          id: 'child_gen3',
          name: 'Doran Voss',
          role: 'Child',
          isChild: true,
          species: 'Human',
          speciesId: 'human',
          gender: 'male' as const,
          affinity: 85,
          age: 20,
          alive: true,
          birthPlanetId: 'coruscant',
          birthHomeworld: 'Coruscant',
          currentPlanetId: 'coruscant',
          currentHomeworld: 'Coruscant',
        },
      ],
    };

    const gen3Res = continueAsChild(gen2WithChild, 'child_gen3', catalog, () => 0.5);
    assert.equal(gen3Res.success, true);
    const gen3 = gen3Res.state;
    assert.equal(gen3.generation, 3);
    assert.equal(gen3.dynastyLegacy?.generations.length, 2, 'Gen 3 archive should contain both Gen 1 and Gen 2');
    assert.ok(
      gen3.sagaExpansion?.dynastyTreeNodes.some((n) => n.generation === 1 && n.name === 'Kaelen Voss'),
    );
    assert.ok(
      gen3.sagaExpansion?.dynastyTreeNodes.some((n) => n.generation === 2 && n.name === 'Mira Voss'),
    );
    assert.ok(
      gen3.sagaExpansion?.dynastyTreeNodes.some((n) => n.generation === 3 && n.name === 'Doran Voss'),
    );
    assert.ok(gen3.dynastyLegacy?.worldMarks.naboo, 'Gen 1 Naboo landmarks remain intact for Gen 3');

    // Deduplication invariants across 3 generations:
    const treeNodes = gen3.sagaExpansion?.dynastyTreeNodes ?? [];
    assert.equal(
      treeNodes.filter((n) => n.name === 'Mira Voss').length,
      1,
      'Promoted Gen 2 heir should not appear twice as both Heir and Child',
    );
    assert.equal(
      treeNodes.filter((n) => n.name === 'Doran Voss').length,
      1,
      'Promoted Gen 3 heir should not appear twice as both Heir and Child',
    );
    const vexTies = (gen3.dynastyLegacy?.inheritedTies ?? []).filter((t) => t.name === 'Vex Korran');
    assert.equal(vexTies.length, 1, 'Multi-generation feud with Vex Korran should merge cleanly without duplicate cards');
    const nabooClinics = (gen3.dynastyLegacy?.worldMarks.naboo?.landmarks ?? []).filter((l) =>
      l.label.includes('Community Clinic'),
    );
    assert.equal(nabooClinics.length, 1, 'Same ancestral clinic landmark should not duplicate across generations');
  });

  it('allows Gen 2 to visit an ancestral landmark once per generation and invoke/settle inherited ties with rate limits', () => {
    const gen1 = createCharacter(catalog, {
      name: 'Lyra Solis',
      eraId: 'clone_wars',
      factionId: 'galactic_republic',
      speciesId: 'human',
      startingAge: 30,
      homeworld: 'Naboo',
    });

    const rivalFactionId =
      catalog.factions.find((f) => f.id !== 'galactic_republic')?.id ?? 'galactic_republic';
    const parent = {
      ...gen1,
      credits: 20000,
      factionRep: { ...gen1.factionRep, galactic_republic: 65, [rivalFactionId]: -55 },
      settlements: {
        owner: gen1.id,
        year: gen1.currentYear,
        residence: { planet: 'naboo', since: gen1.currentYear - 6, years: 6, former: [] },
        worlds: {
          naboo: {
            planet: 'naboo',
            lastYear: gen1.currentYear,
            lastSeen: gen1.currentYear,
            visits: 1,
            metrics: { clinic: 75, school: 75, market: 75, housing: 75 },
            improvements: { clinic: 1, school: 0, market: 0, housing: 0 },
            controller: 'galactic_republic',
            history: [],
          },
        },
        reports: [],
      },
      relationships: [
        ...gen1.relationships,
        {
          id: 'heir_solis',
          name: 'Cade Solis',
          role: 'Child',
          isChild: true,
          species: 'Human',
          speciesId: 'human',
          affinity: 88,
          age: 20,
          alive: true,
          birthPlanetId: 'naboo',
          birthHomeworld: 'Naboo',
          currentPlanetId: 'naboo',
          currentHomeworld: 'Naboo',
        },
      ],
    };

    const heir = continueAsChild(parent, 'heir_solis', catalog, () => 0.5).state;

    // 1. Visit ancestral landmark on Naboo (free, once per generation)
    const visit1 = visitAncestralLandmark(heir, catalog, 'naboo');
    assert.equal(visit1.success, true);
    const visit2 = visitAncestralLandmark(visit1.state, catalog, 'naboo');
    assert.equal(visit2.success, false, 'Cannot farm ancestral landmark twice in same generation');

    // 2. Invoke political ally tie (costs 1 AP, once per year)
    const allyTie = visit1.state.dynastyLegacy!.inheritedTies.find((t) => t.kind === 'political_ally');
    assert.ok(allyTie, 'Expected inherited political ally');
    const allyRes = actOnInheritedTie(visit1.state, catalog, allyTie.id, 'invoke_ally');
    assert.equal(allyRes.success, true);
    assert.equal(allyRes.state.actionsRemaining, visit1.state.actionsRemaining - 1);
    assert.equal(
      allyRes.state.dynastyLegacy!.inheritedTies.find((t) => t.id === allyTie.id)?.status,
      'honored',
    );

    // Rate-limited same year
    const rivalTie = allyRes.state.dynastyLegacy!.inheritedTies.find((t) => t.kind === 'family_rival');
    assert.ok(rivalTie, 'Expected inherited family rival');
    const blockedSameYear = actOnInheritedTie(allyRes.state, catalog, rivalTie.id, 'settle_feud');
    assert.equal(blockedSameYear.success, false);

    // Next year: settle the feud!
    const nextYearState = {
      ...allyRes.state,
      currentYear: allyRes.state.currentYear + 1,
      actionsRemaining: 3,
      credits: 10000,
    };
    const settleRes = actOnInheritedTie(nextYearState, catalog, rivalTie.id, 'settle_feud');
    assert.equal(settleRes.success, true);
    assert.equal(
      settleRes.state.dynastyLegacy!.inheritedTies.find((t) => t.id === rivalTie.id)?.status,
      'settled',
    );
    assert.ok(settleRes.state.credits < nextYearState.credits);
  });

  it('sanitizes dynastyLegacy state safely on save load and strips forbidden keys', () => {
    const clean = sanitizeDynastyLegacyState({
      dynastyName: 'Skywalker',
      generations: [
        {
          id: 'g1',
          generation: 1,
          name: 'Anakin Skywalker',
          speciesId: 'human',
          speciesName: 'Human',
          age: 45,
          eraId: 'clone_wars',
          eraName: 'Clone Wars',
          factionId: 'galactic_republic',
          factionName: 'Galactic Republic',
          homeworld: 'Tatooine',
          birthYear: -41,
          endYear: 4,
          alive: false,
          highestTitle: 'Jedi General',
          peakCredits: 12000,
          alignmentLabel: 'Grey Balance',
          notableDeed: 'Saved the sector',
          planetsShaped: ['Tatooine'],
          businessesFounded: [],
          alliesCount: 2,
          rivalsCount: 1,
        },
      ],
      inheritedTies: [],
      worldMarks: {
        tatooine: {
          planetId: 'tatooine',
          planetName: 'Tatooine',
          reputationDelta: 28,
          reputationLabel: 'Revered Benefactors',
          landmarks: [],
          lastUpdatedGeneration: 1,
          visitedByGenerations: [],
        },
        __proto__: {
          planetId: '__proto__',
          planetName: 'Bad',
          reputationDelta: 99,
          reputationLabel: 'Revered Benefactors',
          landmarks: [],
          lastUpdatedGeneration: 1,
          visitedByGenerations: [],
        },
      },
      lastDiplomacyYear: null,
    });

    assert.ok(clean);
    assert.equal(clean.dynastyName, 'Skywalker');
    assert.equal(clean.generations.length, 1);
    assert.ok(clean.worldMarks.tatooine);
    assert.equal(Object.prototype.hasOwnProperty.call(clean.worldMarks, '__proto__'), false);
  });
});
