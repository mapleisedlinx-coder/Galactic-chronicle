import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { BASE_CATALOG } from './catalog';
import {
  createCharacter,
  getEffectiveEraData,
  hydrateCatalogForEra,
  travelToPlanet,
} from './engine';
import {
  buildDynastySuccessionTransition,
  buildEraShiftTransition,
  buildFactionDefectionTransition,
  buildJediTempleInductionTransition,
  buildPlanetTravelTransition,
  buildStarshipCommissionTransition,
  resolveCinematicPhaseDurationMs,
  resolveInitialCinematicPhase,
  resolveNextCinematicPhase,
} from './cinematicTransitions';

function createLocalFileFetcher() {
  return async (url: string): Promise<unknown> => {
    const cleanRel = url.replace(/^(?:\.\/|\/)+/, '');
    const filePath = path.resolve(process.cwd(), 'public', cleanRel);
    const data = await fs.readFile(filePath, 'utf-8');
    return JSON.parse(data);
  };
}

test('buildPlanetTravelTransition produces hyperspace voyage metadata for planetary travel', async () => {
  const catalog = await hydrateCatalogForEra(BASE_CATALOG, 'high_republic', {
    fetcher: createLocalFileFetcher(),
  });
  const prev = {
    ...createCharacter(catalog, {
      name: 'Kaelen Voss',
      eraId: 'high_republic',
      speciesId: 'human',
      forceSensitive: false,
    }),
    currentPlanetId: 'naboo',
    homeworld: 'Naboo',
    age: 20,
    credits: 2000,
  };
  const res = travelToPlanet(prev, 'tatooine', catalog);
  assert.equal(res.success, true);

  const transition = buildPlanetTravelTransition({
    prevState: prev,
    nextState: res.state,
    destinationPlanetId: 'tatooine',
    farePaid: prev.credits - res.state.credits,
    catalog,
    eraData: getEffectiveEraData(res.state, catalog),
  });

  assert.equal(transition.kind, 'planet_travel');
  assert.equal(transition.transitStyle, 'hyperspace');
  assert.equal(transition.routeFrom, 'Naboo');
  assert.equal(transition.routeTo, 'Tatooine');
  assert.equal(transition.arrivalTitle, 'Tatooine');
  assert.equal(transition.stats.length, 3);
});

test('buildEraShiftTransition adapts crimson vs gold theme and carries new era details', async () => {
  const catalog = await hydrateCatalogForEra(BASE_CATALOG, 'clone_wars', {
    fetcher: createLocalFileFetcher(),
  });
  const prev = createCharacter(catalog, {
    name: 'Rex Vane',
    eraId: 'clone_wars',
    speciesId: 'human',
    forceSensitive: false,
  });
  const transitionDef = catalog.transitions.find((t) => t.from_era === 'clone_wars');
  assert.ok(transitionDef, 'Expected Clone Wars era transition');
  const next = {
    ...prev,
    eraId: transitionDef.to_era,
    currentYear: -19,
    factionId: 'galactic_empire',
  };

  const transition = buildEraShiftTransition({
    prevState: prev,
    nextState: next,
    transitionDef,
    prevEra: catalog.eras.find((e) => e.id === 'clone_wars'),
    nextEra: catalog.eras.find((e) => e.id === transitionDef.to_era),
    catalog,
    summaryMessage: 'The Republic reorganizes into the First Galactic Empire.',
  });

  assert.equal(transition.kind, 'era_shift');
  assert.equal(transition.theme, 'crimson');
  assert.equal(transition.vesselVariant, 'capital');
  assert.match(transition.arrivalTitle, /Empire/i);
});

test('buildFactionDefectionTransition resolves faction crest, theme, and backdrop', async () => {
  const catalog = await hydrateCatalogForEra(BASE_CATALOG, 'age_of_rebellion', {
    fetcher: createLocalFileFetcher(),
  });
  const prev = createCharacter(catalog, {
    name: 'Mina Wren',
    eraId: 'age_of_rebellion',
    speciesId: 'human',
    factionId: 'galactic_empire',
    forceSensitive: false,
  });
  const next = {
    ...prev,
    factionId: 'rebel_alliance',
    factionRep: { ...prev.factionRep, rebel_alliance: 25 },
  };

  const transition = buildFactionDefectionTransition({
    prevState: prev,
    nextState: next,
    targetFactionId: 'rebel_alliance',
    catalog,
    summaryMessage: 'You defected to the Rebel Alliance.',
  });

  assert.equal(transition.kind, 'faction_defection');
  assert.equal(transition.theme, 'gold');
  assert.equal(transition.crestKey, 'rebel_alliance');
  assert.equal(transition.confirmLabel, 'Take Your Oath');
});

test('buildStarshipCommissionTransition and buildDynastySuccessionTransition build complete showcases', async () => {
  const catalog = await hydrateCatalogForEra(BASE_CATALOG, 'high_republic', {
    fetcher: createLocalFileFetcher(),
  });
  const state = createCharacter(catalog, {
    name: 'Sera Lin',
    eraId: 'high_republic',
    speciesId: 'human',
    forceSensitive: true,
  });
  const ship = catalog.starships[0];
  assert.ok(ship, 'Expected at least one starship in catalog');

  const shipTransition = buildStarshipCommissionTransition({
    state: { ...state, ownedStarshipIds: [ship.id] },
    ship,
    catalog,
  });
  assert.equal(shipTransition.kind, 'starship_commission');
  assert.equal(shipTransition.arrivalTitle, ship.name);
  assert.equal(shipTransition.vesselVariant, 'starship');

  const heirState = {
    ...state,
    name: 'Tarin Lin',
    generation: 2,
    age: 0,
    credits: 5000,
  };
  const heirTransition = buildDynastySuccessionTransition({
    prevState: state,
    heirState,
    catalog,
    eraData: getEffectiveEraData(heirState, catalog),
  });
  assert.equal(heirTransition.kind, 'dynasty_succession');
  assert.equal(heirTransition.theme, 'legacy');
  assert.equal(heirTransition.arrivalTitle, 'Tarin Lin');
  assert.equal(heirTransition.confirmLabel, 'Begin Generation 2');
});

test('buildJediTempleInductionTransition switches between off-world hyperspace and Coruscant skylanes', async () => {
  const catalog = await hydrateCatalogForEra(BASE_CATALOG, 'high_republic', {
    fetcher: createLocalFileFetcher(),
  });
  const base = createCharacter(catalog, {
    name: 'Ayla Solis',
    eraId: 'high_republic',
    speciesId: 'human',
    forceSensitive: true,
  });
  const offworldPrev = { ...base, currentPlanetId: 'naboo', homeworld: 'Naboo' };
  const coruscantPrev = { ...base, currentPlanetId: 'coruscant', homeworld: 'Coruscant' };
  const joinedNext = {
    ...base,
    age: 4,
    currentPlanetId: 'coruscant',
    factionId: 'jedi_order',
    currentJobId: 'hr_jedi_youngling',
    forceLevel: 15,
  };

  const offworldT = buildJediTempleInductionTransition({
    prevState: offworldPrev,
    nextState: joinedNext,
    catalog,
    eraData: getEffectiveEraData(joinedNext, catalog),
  });
  assert.equal(offworldT.transitStyle, 'hyperspace');
  assert.equal(offworldT.testId, 'jedi-temple-transition');
  assert.equal(offworldT.routeFrom, 'Naboo');

  const localT = buildJediTempleInductionTransition({
    prevState: coruscantPrev,
    nextState: joinedNext,
    catalog,
    eraData: getEffectiveEraData(joinedNext, catalog),
  });
  assert.equal(localT.transitStyle, 'skylanes');
  assert.equal(localT.routeFrom, 'Home Precinct');
});

test('3-act cinematic transitions always start on Act 1 (departure) and step through Act 2 to Act 3', () => {
  assert.equal(resolveInitialCinematicPhase(), 'departure');
  assert.equal(resolveNextCinematicPhase('departure'), 'hyperspace');
  assert.equal(resolveNextCinematicPhase('hyperspace'), 'arrival');
  assert.equal(resolveNextCinematicPhase('arrival'), null);

  const sample = { departureMs: 1550, transitMs: 1750 };
  assert.equal(resolveCinematicPhaseDurationMs(sample, 'departure', false), 1550);
  assert.equal(resolveCinematicPhaseDurationMs(sample, 'hyperspace', false), 1750);
  assert.equal(resolveCinematicPhaseDurationMs(sample, 'arrival', false), null);

  // Even under Reduce Motion, Acts 1 and 2 must still play with calm pacing instead of skipping to Act 3
  const reducedDep = resolveCinematicPhaseDurationMs(sample, 'departure', true);
  const reducedHyp = resolveCinematicPhaseDurationMs(sample, 'hyperspace', true);
  assert.ok(reducedDep !== null && reducedDep >= 950 && reducedDep <= 1250);
  assert.ok(reducedHyp !== null && reducedHyp >= 950 && reducedHyp <= 1250);
  assert.equal(resolveCinematicPhaseDurationMs(sample, 'arrival', true), null);
});
