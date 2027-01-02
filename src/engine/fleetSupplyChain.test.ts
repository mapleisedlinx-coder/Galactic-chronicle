import test from 'node:test';
import assert from 'node:assert/strict';
import { createLocalFileFetcher } from '../testing/catalogFetcher';
import { BASE_CATALOG } from './catalog';
import { createCharacter, ensureGalacticTimelineState, hydrateCatalogForEra } from './engine';
import { ensureGalacticExpansionState } from './travelLog';
import {
  buildFleetSupplyChainMatrix,
  filterRegionalReadiness,
  filterSupplyChainRoutes,
} from './fleetSupplyChain';
import { toggleFleetMothball } from './chronicleSystems';
import { setFleetPatrolDirective } from './fleetExpansion';
import type { CharacterState } from './types';

test('buildFleetSupplyChainMatrix computes all 5 canon convoy routes, active trade standings, and 9 regional escort readiness rows', async () => {
  const catalog = await hydrateCatalogForEra(BASE_CATALOG, 'clone_wars', {
    fetcher: createLocalFileFetcher(),
  });
  const base = createCharacter(catalog, {
    eraId: 'clone_wars',
    name: 'Admiral Tarkin-Test',
    speciesId: 'human',
    startingAge: 28,
    factionId: 'galactic_republic',
    forceSensitive: false,
  });

  const baseTimeline = ensureGalacticTimelineState(base, catalog);
  const baseExpansion = ensureGalacticExpansionState(base);

  const armedState: CharacterState = {
    ...base,
    credits: 85000,
    peakCredits: 85000,
    factionRep: {
      ...base.factionRep,
      galactic_republic: 65,
      cis_separatists: -55,
      hutt_cartel: 10,
    },
    galacticState: {
      ...baseTimeline,
      diplomaticPacts: {
        ...(baseTimeline.diplomaticPacts ?? {}),
        cis_separatists: 'war',
        hutt_cartel: 'trade_pact',
      },
    },
    fleetCommand: {
      hullId: 'venator_star_destroyer',
      hullName: 'Venator-class Star Destroyer',
      callsign: 'RESILIENT',
      category: 'capital_flagship',
      wingmenCount: 4,
      maxWingmen: 8,
      upgradeLevel: 2,
      readiness: 92,
      annualUpkeep: 4200,
      missionsCompleted: 3,
      eraCommissioned: 'clone_wars',
      escortShips: [
        {
          id: 'esc_1',
          hullId: 'acclamator_assault',
          name: 'Vanguard',
          hullName: 'Acclamator-class Assault Ship',
          shipClass: 'frigate',
          category: 'capital_flagship',
          power: 45,
          integrity: 100,
          annualUpkeep: 1800,
          acquiredVia: 'requisitioned',
          eraAcquired: 'clone_wars',
        },
        {
          id: 'esc_2',
          hullId: 'consular_charger',
          name: 'Lance',
          hullName: 'Consular-class Cruiser',
          shipClass: 'corvette',
          category: 'capital_flagship',
          power: 30,
          integrity: 100,
          annualUpkeep: 1100,
          acquiredVia: 'requisitioned',
          eraAcquired: 'clone_wars',
        },
      ],
      patrol: {
        directiveId: 'trade_guard',
        sectorName: 'Corellian Run',
      },
      officers: [],
    },
    expansionState: {
      ...baseExpansion,
      convoyHistory: [
        {
          id: 'c_1',
          hyperlaneId: 'corellian_run',
          hyperlaneName: 'Corellian Run',
          stopsVisited: ['Coruscant', 'Corellia', 'Tatooine'],
          profitCredits: 4200,
          survivedAmbush: true,
          year: base.currentYear,
        },
      ],
    },
  };

  const matrix = buildFleetSupplyChainMatrix(armedState, catalog);

  assert.equal(matrix.routes.length, 5);
  assert.ok(matrix.standings.length >= 3);
  assert.equal(matrix.regions.length, 9);

  // Corellian Run reflects real patrol coverage and convoy history
  const corellian = matrix.routes.find((r) => r.id === 'corellian_run');
  assert.ok(corellian);
  assert.equal(corellian.patrolCovered, true);
  assert.equal(corellian.completedRuns, 1);
  assert.equal(corellian.totalNetProfit, 4200);
  assert.equal(corellian.originName, 'Coruscant');
  assert.equal(corellian.terminusName, 'Ryloth');

  // Raw unsupported diplomacy labels cannot fabricate a blockade or trade corridor. Actual standing still shapes neutral customs.
  const cisStanding = matrix.standings.find((s) => s.factionId === 'cis_separatists');
  assert.ok(cisStanding);
  assert.equal(cisStanding.posture, 'neutral');
  assert.equal(cisStanding.corridorStatus, 'High Tariff');
  assert.ok(cisStanding.tariffDeltaPct < 0);

  const huttStanding = matrix.standings.find((s) => s.factionId === 'hutt_cartel');
  assert.ok(huttStanding);
  assert.equal(huttStanding.posture, 'neutral');
  assert.equal(huttStanding.corridorStatus, 'Standard Customs');
  assert.ok(huttStanding.tariffDeltaPct > 0);
  const unsigned=buildFleetSupplyChainMatrix({...armedState,galacticState:{...armedState.galacticState!,diplomaticPacts:{}}},catalog);
  assert.deepEqual(matrix.standings,unsigned.standings);assert.deepEqual(matrix.routes,unsigned.routes);assert.deepEqual(matrix.regions,unsigned.regions);

  // Summary totals match live fleet and convoy records
  assert.equal(matrix.summary.hasFlagship, true);
  assert.equal(matrix.summary.activeWarships, 3);
  assert.equal(matrix.summary.activeSquadrons, 4);
  assert.equal(matrix.summary.totalConvoyRuns, 1);
  assert.equal(matrix.summary.lifetimeConvoyProfit, 4200);

  // Deploying patrol to Outer Rim increases Outer Rim escort readiness
  const beforeOuterRim = matrix.regions.find((r) => r.region === 'Outer Rim')!;
  const deployed = setFleetPatrolDirective(armedState, 'anti_piracy_sweep', 'Outer Rim');
  assert.equal(deployed.success, true);
  const afterDeployMatrix = buildFleetSupplyChainMatrix(deployed.state, catalog);
  const afterOuterRim = afterDeployMatrix.regions.find((r) => r.region === 'Outer Rim')!;
  assert.equal(afterOuterRim.fleetPatrollingHere, true);
  assert.ok(afterOuterRim.readinessScore > beforeOuterRim.readinessScore);

  // Mothballing fleet drops regional escort readiness to Mothballed and locks patrol deployment
  const mothballedRes = toggleFleetMothball(deployed.state);
  assert.equal(mothballedRes.success, true);
  const mothballedMatrix = buildFleetSupplyChainMatrix(mothballedRes.state, catalog);
  assert.equal(mothballedMatrix.summary.mothballed, true);
  const mothballedOuterRim = mothballedMatrix.regions.find((r) => r.region === 'Outer Rim')!;
  assert.equal(mothballedOuterRim.readinessBand, 'Mothballed');
  assert.equal(mothballedOuterRim.canDeployPatrol, false);
  assert.ok(mothballedOuterRim.readinessScore < afterOuterRim.readinessScore);

  // Pure filters work deterministically
  assert.equal(filterSupplyChainRoutes(matrix.routes, 'hydian', 'all').length, 1);
  assert.equal(filterRegionalReadiness(matrix.regions, 'core worlds', 'all').length, 1);
});

test('buildFleetSupplyChainMatrix handles characters without a fleet and active sieges gracefully', async () => {
  const catalog = await hydrateCatalogForEra(BASE_CATALOG, 'age_of_rebellion', {
    fetcher: createLocalFileFetcher(),
  });
  const civilian = createCharacter(catalog, {
    eraId: 'age_of_rebellion',
    name: 'Wedge Civilian',
    speciesId: 'human',
    startingAge: 22,
    factionId: 'rebel_alliance',
    forceSensitive: false,
  });

  const besieged: CharacterState = {
    ...civilian,
    activeSieges: [
      {
        id: 'siege_tatooine',
        planetId: 'tatooine',
        planetName: 'Tatooine',
        attackerFactionId: 'galactic_empire',
        defenderFactionId: 'rebel_alliance',
        warfrontProgress: 60,
        intensity: 3,
        blockadeActive: true,
        startedYear: civilian.currentYear,
        yearsActive: 1,
      },
    ],
  };

  const matrix = buildFleetSupplyChainMatrix(besieged, catalog);
  assert.equal(matrix.summary.hasFlagship, false);
  assert.equal(matrix.summary.readinessLabel, 'No Fleet');
  assert.equal(matrix.summary.canManageFleet, false);

  const corellian = matrix.routes.find((r) => r.id === 'corellian_run')!;
  assert.equal(corellian.siegesOnRoute, 1);

  const outerRim = matrix.regions.find((r) => r.region === 'Outer Rim')!;
  assert.equal(outerRim.activeSieges, 1);
  assert.equal(outerRim.canDeployPatrol, false);
});
