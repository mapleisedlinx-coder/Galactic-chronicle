import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createLocalFileFetcher } from '../testing/catalogFetcher';
import { BASE_CATALOG } from './catalog';
import { SMUGGLING_CORRIDORS } from './atlasPresentation';
import { projectPlanetsTo3D } from './holomap3dUtils';
import { CORE_CENTER_X, CORE_CENTER_Y } from './galaxyMapViewport';
import {
  createCharacter,
  getQuickTravelSummary,
  hydrateCatalogForEra,
} from './engine';
import {
  buildBufferedTerritoryPath,
  computeGalacticCartographySnapshot,
  GALACTIC_CARTOGRAPHY,
  gridCoordToSvgPoint,
  svgPointToGridCoord,
} from './galaxyTerritories';
import type { CharacterState, GameCatalog, SectorSiegeRecord } from './types';

async function loadFullEraCatalog(eraId: string): Promise<GameCatalog> {
  return hydrateCatalogForEra(BASE_CATALOG, eraId, { fetcher: createLocalFileFetcher() });
}

describe('Official Star Wars Galaxy Map & Dynamic Faction Territories', () => {
  it('shares all eight real smuggling route endpoints and horizontal coordinates across 2D and 3D', async () => {
    const catalog = await loadFullEraCatalog('clone_wars');
    const ids=new Set(catalog.planets.map(p=>p.id));
    assert.equal(SMUGGLING_CORRIDORS.length,8);
    assert.equal(new Set(SMUGGLING_CORRIDORS.map(r=>r.id)).size,8);
    for(const route of SMUGGLING_CORRIDORS){assert.ok(ids.has(route.from),route.from);assert.ok(ids.has(route.to),route.to);}
    const entries=catalog.planets.map(planet=>({planet,controllerId:'republic',controllerName:'Republic',status:'commercial',isHomeBase:false,reachableByFleet:false,canJumpNow:true,fare:100,actionCost:1,travelModeLabel:'Commercial',lockReason:null} as const));
    const projected=projectPlanetsTo3D(entries,new Set(),'coruscant');
    assert.equal(projected.length,178);
    for(let i=0;i<projected.length;i++){
      assert.equal(projected[i].x,((entries[i].planet.mapX??CORE_CENTER_X)-CORE_CENTER_X)*.024);
      assert.equal(projected[i].z,((entries[i].planet.mapY??CORE_CENTER_Y)-CORE_CENTER_Y)*.024);
    }
  });
  it('validates canonical A-U x 1-20 grid coordinates on all 178 planets with unique in-bounds map positions', async () => {
    const catalog = await loadFullEraCatalog('clone_wars');
    assert.equal(catalog.planets.length, 178);

    const seenCoords = new Set<string>();
    for (const p of catalog.planets) {
      assert.ok(p.gridCoord && /^[A-U]-([1-9]|1[0-9]|20)$/.test(p.gridCoord), `Invalid gridCoord for ${p.id}: ${p.gridCoord}`);
      assert.ok(typeof p.mapX === 'number' && p.mapX >= 40 && p.mapX <= 960, `Out of bounds mapX for ${p.id}`);
      assert.ok(typeof p.mapY === 'number' && p.mapY >= 40 && p.mapY <= 520, `Out of bounds mapY for ${p.id}`);
      const key = `${p.mapX},${p.mapY}`;
      assert.ok(!seenCoords.has(key), `Duplicate coordinates on ${p.id}: ${key}`);
      seenCoords.add(key);
    }

    // Spot-check iconic canon locations: Coruscant in L-9 Core, Tatooine in R-16 SE, Nar Shaddaa in S-12 Hutt Space, Csilla in F-8 West
    const coruscant = catalog.planets.find((p) => p.id === 'coruscant')!;
    const tatooine = catalog.planets.find((p) => p.id === 'tatooine')!;
    const narShaddaa = catalog.planets.find((p) => p.id === 'nar_shaddaa')!;
    const csilla = catalog.planets.find((p) => p.id === 'csilla')!;
    const cantoBight = catalog.planets.find((p) => p.id === 'canto_bight')!;

    assert.equal(coruscant.gridCoord, 'L-9');
    assert.equal(tatooine.gridCoord, 'R-16');
    assert.equal(narShaddaa.gridCoord, 'S-12');
    assert.equal(csilla.gridCoord, 'F-8');
    assert.equal(cantoBight.gridCoord, 'S-3');

    // Relative Star Wars geography invariants: Csilla west of Coruscant; Hutt Space & Corporate Sector east of Coruscant; Tatooine southeast
    assert.ok(csilla.mapX! < coruscant.mapX!);
    assert.ok(narShaddaa.mapX! > coruscant.mapX!);
    assert.ok(cantoBight.mapX! > coruscant.mapX! && cantoBight.mapY! < coruscant.mapY!);
    assert.ok(tatooine.mapX! > coruscant.mapX! && tatooine.mapY! > coruscant.mapY!);

    // Grid roundtrip check
    const pt = gridCoordToSvgPoint('L-9');
    assert.equal(svgPointToGridCoord(pt.x, pt.y), 'L-9');
  });

  it('generates Hutt Space, Corporate Sector, Chiss Ascendancy, Mandalorian Space, and dynamic government territories + front lines', async () => {
    const cwCatalog = await loadFullEraCatalog('clone_wars');
    const cwChar = createCharacter(
      cwCatalog,
      { name: 'Admiral Voss', speciesId: 'human', eraId: 'clone_wars', factionId: 'galactic_republic', startingAge: 28 },
      () => 0.4
    );
    const cwSummary = getQuickTravelSummary(cwChar, cwCatalog);
    const cwSnap = computeGalacticCartographySnapshot(cwChar, cwCatalog, cwSummary.entries);

    // Must render Hutt Space, Corporate Sector, Mandalorian Space, Chiss Ascendancy, Republic & CIS
    const names = new Set(cwSnap.territories.map((t) => t.name));
    assert.ok(names.has('Hutt Space'), 'Expected Hutt Space enclave');
    assert.ok(names.has('Corporate Sector'), 'Expected Corporate Sector enclave');
    assert.ok(names.has('Mandalorian Space'), 'Expected Mandalorian Space enclave');
    assert.ok(names.has('Chiss Ascendancy'), 'Expected Chiss Ascendancy enclave');
    assert.ok(names.has('Galactic Republic'), 'Expected Galactic Republic territory');
    assert.ok(names.has('Confederacy of Independent Systems'), 'Expected CIS Separatists territory');

    // Must detect Clone Wars contested front lines
    assert.ok(cwSnap.frontLines.length > 0, 'Expected active Republic vs CIS front lines');
    assert.ok(cwSnap.territories.every((t) => t.pathD.startsWith('M ') && t.pathD.endsWith('Z')));

    // Verify 5 named canon super-hyperlanes exist
    assert.equal(GALACTIC_CARTOGRAPHY.namedHyperlanes.length, 5);
  });

  it('shifts territories and front lines live across era changes, planetary sieges, and planet control overrides', async () => {
    const gcwCatalog = await loadFullEraCatalog('age_of_rebellion');
    const gcwChar = createCharacter(
      gcwCatalog,
      { name: 'General Antilles', speciesId: 'human', eraId: 'age_of_rebellion', factionId: 'rebel_alliance', startingAge: 30 },
      () => 0.4
    );

    const baseSummary = getQuickTravelSummary(gcwChar, gcwCatalog);
    const baseSnap = computeGalacticCartographySnapshot(gcwChar, gcwCatalog, baseSummary.entries);
    const baseGovNames = new Set(baseSnap.territories.map((t) => t.name));
    assert.ok(baseGovNames.has('Galactic Empire'));
    assert.ok(baseGovNames.has('Rebel Alliance'));

    // Add a live Orbital Siege + Annexation override on Corellia
    const siege: SectorSiegeRecord = {
      id: 'siege_corellia_test',
      planetId: 'corellia',
      planetName: 'Corellia',
      attackerFactionId: 'rebel_alliance',
      defenderFactionId: 'galactic_empire',
      warfrontProgress: 62,
      intensity: 4,
      blockadeActive: true,
      startedYear: gcwChar.currentYear,
      yearsActive: 1,
    };

    const shiftedState: CharacterState = {
      ...gcwChar,
      activeSieges: [siege],
      galacticState: {
        ...gcwChar.galacticState!,
        planetControlOverrides: {
          ...gcwChar.galacticState?.planetControlOverrides,
          kuat: 'rebel_alliance',
        },
      },
    };

    const shiftedSummary = getQuickTravelSummary(shiftedState, gcwCatalog);
    const shiftedSnap = computeGalacticCartographySnapshot(shiftedState, gcwCatalog, shiftedSummary.entries);

    assert.ok(
      shiftedSnap.frontLines.some((f) => f.intensity === 'siege' && f.planetAId === 'corellia'),
      'Active siege should spawn a siege front line on Corellia'
    );
    assert.ok(shiftedSnap.frontLinePlanetIds.has('corellia'));
    assert.equal(shiftedSnap.flippedWorldsCount, 1);
    assert.ok(
      shiftedSnap.territories.some(
        (t) => t.factionId === 'rebel_alliance' && t.planetIds.includes('kuat') && t.isExpandedByOverride
      ),
      'Annexing Kuat should dynamically expand Rebel Alliance territory polygon'
    );

    // Buffered polygon helper sanity check for 1, 2, and 3+ points
    assert.ok(buildBufferedTerritoryPath([{ x: 200, y: 200 }], 30).pathD.includes('Q '));
    assert.ok(buildBufferedTerritoryPath([{ x: 200, y: 200 }, { x: 260, y: 240 }], 24).pathD.includes('Q '));
    assert.ok(
      buildBufferedTerritoryPath(
        [{ x: 200, y: 200 }, { x: 280, y: 210 }, { x: 240, y: 290 }],
        24
      ).pathD.includes('Q ')
    );
  });
});
