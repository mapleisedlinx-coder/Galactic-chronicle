import test from 'node:test';
import assert from 'node:assert/strict';
import { createLocalFileFetcher } from '../testing/catalogFetcher';
import { BASE_CATALOG } from './catalog';
import {
  buildCodexAtlasSnapshot,
  matchesCodexAtlasFilter,
  searchCodexAtlasRecords,
} from './codexAtlas';
import {
  createCharacter,
  hydrateCatalogForEra,
  travelToPlanet,
  resolveCurrentWorldArrivalChoice,
} from './engine';
import { ensureGalacticExpansionState } from './galacticExpansion';
import { ensureSagaExpansionState } from './sagaExpansionEngine';
import type { GameCatalog } from './types';

async function loadCatalogFor(eraId: string): Promise<GameCatalog> {
  return hydrateCatalogForEra(BASE_CATALOG, eraId, { fetcher: createLocalFileFetcher() });
}

test('codexAtlas maps all 178 worlds with 100% Lore Codex dossier links', async () => {
  const catalog = await loadCatalogFor('clone_wars');
  const char = createCharacter(catalog, {
    name: 'Kaelen Vane',
    speciesId: 'human',
    gender: 'male',
    eraId: 'clone_wars',
    factionId: 'galactic_republic',
    originId: 'academy_prodigy',
    homeworld: 'coruscant',
  });

  const atlas = buildCodexAtlasSnapshot(char, catalog);
  assert.equal(atlas.totalPlanets, 178);
  assert.equal(atlas.records.length, 178);

  const withoutLore = atlas.records.filter((r) => !r.loreEntry);
  assert.equal(
    withoutLore.length,
    0,
    `Expected every planet to link to a Lore Codex entry; missing: ${withoutLore
      .map((r) => r.planet.id)
      .join(', ')}`
  );

  assert.equal(atlas.visitedCount, 1);
  assert.equal(atlas.travelWaypoints.length, 1);
  assert.equal(atlas.travelWaypoints[0].planetId, 'coruscant');
  assert.equal(atlas.travelLegs.length, 0);
});

test('travelToPlanet updates chronological travelHistory, waypoints, and legs on the Codex Atlas', async () => {
  const catalog = await loadCatalogFor('clone_wars');
  const base = createCharacter(catalog, {
    name: 'Lyra Ordo',
    speciesId: 'human',
    gender: 'female',
    eraId: 'clone_wars',
    factionId: 'galactic_republic',
    originId: 'academy_prodigy',
    homeworld: 'coruscant',
  });
  const ready = {
    ...base,
    age: 22,
    credits: 25000,
    ownedStarshipIds: ['delta7_aethersprite'],
  };

  const hop1 = travelToPlanet(ready, 'naboo', catalog);
  assert.equal(hop1.success, true);
  assert.ok(hop1.state.expansionState?.visitedPlanetIds.includes('naboo'));
  assert.ok((hop1.state.expansionState?.travelHistory?.length ?? 0) >= 2);

  const arrival=hop1.state.worldStory?.pendingArrival;
  assert.ok(arrival,'first visit to Naboo has a real arrival decision');
  const blocked=travelToPlanet(hop1.state,'tatooine',catalog);
  assert.equal(blocked.success,false);
  assert.strictEqual(blocked.state,hop1.state);
  const resolved=resolveCurrentWorldArrivalChoice(hop1.state,arrival.choices[0].id,catalog,()=>.99);
  assert.ok(resolved.success,resolved.message);
  const hop2 = travelToPlanet(resolved.state, 'tatooine', catalog);
  assert.equal(hop2.success, true);

  const atlas = buildCodexAtlasSnapshot(hop2.state, catalog);
  assert.equal(atlas.visitedCount, 3);
  assert.equal(atlas.regionsVisitedCount, 3); // Core Worlds, Mid Rim, Outer Rim
  assert.deepEqual(
    atlas.travelWaypoints.map((w) => w.planetId),
    ['coruscant', 'naboo', 'tatooine']
  );
  assert.equal(atlas.travelLegs.length, 2);
  assert.equal(atlas.travelLegs[0].fromPlanetId, 'coruscant');
  assert.equal(atlas.travelLegs[0].toPlanetId, 'naboo');
  assert.equal(atlas.travelLegs[1].fromPlanetId, 'naboo');
  assert.equal(atlas.travelLegs[1].toPlanetId, 'tatooine');
  assert.ok(atlas.travelLegs[0].pathD.startsWith('M '));

  const tatooineRec = atlas.recordByPlanetId.get('tatooine');
  assert.ok(tatooineRec);
  assert.equal(tatooineRec.isHomeBase, true);
  assert.equal(tatooineRec.visited, true);
  assert.equal(tatooineRec.visitCount, 1);

  const coruscantRec = atlas.recordByPlanetId.get('coruscant');
  assert.ok(coruscantRec);
  assert.equal(coruscantRec.isBirthworld, true);
  assert.equal(coruscantRec.isHomeBase, false);
});

test('codexAtlas detects canon flips, active sieges, conquests, spy moles, and faction balance tallies', async () => {
  const catalog = await loadCatalogFor('age_of_rebellion');
  const base = createCharacter(catalog, {
    name: 'Varek Marek',
    speciesId: 'human',
    gender: 'male',
    eraId: 'age_of_rebellion',
    factionId: 'rebel_alliance',
    originId: 'outer_rim_scrapper',
    homeworld: 'yavin_4',
  });

  const modified = {
    ...base,
    age: 26,
    galacticState: {
      ...(base.galacticState!),
      planetControlOverrides: {
        ...(base.galacticState?.planetControlOverrides ?? {}),
        coruscant: 'rebel_alliance',
        tatooine: 'rebel_alliance',
      },
    },
    activeSieges: [
      {
        id: 'siege_lothal_test',
        planetId: 'lothal',
        planetName: 'Lothal',
        attackerFactionId: 'rebel_alliance',
        defenderFactionId: 'galactic_empire',
        warfrontProgress: 64,
        startedYear: base.currentYear,
        intensity: 82,
        blockadeActive: true,
        yearsActive: 1,
      },
    ],
    sagaExpansion: {
      ...ensureSagaExpansionState(base, catalog),
      conqueredPlanetIds: ['coruscant'],
    },
    expansionState: {
      ...ensureGalacticExpansionState(base, catalog),
      visitedPlanetIds: ['yavin_4', 'lothal'],
      proxyEspionage: {
        covertIntel: 20,
        plantedMoles: ['byss'],
        coupsExecuted: 0,
        bribedEnclaves: [],
      },
    },
  };

  const atlas = buildCodexAtlasSnapshot(modified, catalog);
  const coruscantRec = atlas.recordByPlanetId.get('coruscant')!;
  assert.equal(coruscantRec.controllerId, 'rebel_alliance');
  assert.equal(coruscantRec.eraDefaultControllerId, 'galactic_empire');
  assert.equal(coruscantRec.isFlippedFromCanon, true);
  assert.equal(coruscantRec.isConqueredByPlayer, true);
  assert.equal(coruscantRec.controlStatusKind, 'player_annexed');

  const lothalRec = atlas.recordByPlanetId.get('lothal')!;
  assert.equal(lothalRec.isActiveSiege, true);
  assert.equal(lothalRec.siegeProgressPct, 64);
  assert.equal(lothalRec.controlStatusKind, 'besieged');
  assert.equal(lothalRec.visited, true);

  const byssRec = atlas.recordByPlanetId.get('byss')!;
  assert.equal(byssRec.hasSpyMole, true);

  assert.ok(atlas.flippedCount >= 2);
  assert.equal(atlas.activeSiegesCount, 1);
  assert.equal(atlas.conqueredCount, 1);
  assert.equal(atlas.molesCount, 1);

  const rebelTally = atlas.factionTallies.find((t) => t.factionId === 'rebel_alliance');
  assert.ok(rebelTally);
  assert.ok(rebelTally.deltaFromCanon >= 2);

  // Filters & search
  const flippedList = atlas.records.filter((r) => matchesCodexAtlasFilter(r, 'flipped'));
  assert.ok(flippedList.some((r) => r.planet.id === 'coruscant'));

  const visitedList = atlas.records.filter((r) => matchesCodexAtlasFilter(r, 'visited'));
  assert.equal(visitedList.length, 2);

  const searchHits = searchCodexAtlasRecords(atlas.records, 'Peridea');
  assert.ok(searchHits.some((r) => r.planet.id === 'peridea'));
});
