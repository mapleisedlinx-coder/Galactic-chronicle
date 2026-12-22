import test from 'node:test';
import assert from 'node:assert/strict';
import { createCharacter } from './engine';
import { buildCatalogForEra } from './testCatalog';
import {
  buildCareerCommandDesk,
  buildChronicleCommandDesk,
  buildEmpireCommandDesk,
  buildGalaxyCommandDesk,
  deriveGalaxyHotspot,
} from './commandDesk';

const catalog = buildCatalogForEra('clone_wars');

function makeLife() {
  return createCharacter(
    catalog,
    {
      name: 'Cade Marek',
      speciesId: 'human',
      homeworld: 'Corellia',
      eraId: 'clone_wars',
      factionId: 'galactic_republic',
      startingAge: 24,
      startingYear: -22,
    },
    () => 0.5,
  );
}

test('Unified Command Desks produce coherent metrics and 1-tap actions across Career, Galaxy, Empire, and Chronicle', () => {
  const life = makeLife();

  const career = buildCareerCommandDesk(life, catalog, {
    promoEligible: true,
    hasActiveJob: true,
    hasMilitary: true,
    canForceDuel: true,
  });
  assert.equal(career.domain, 'career');
  assert.equal(career.metrics.length, 3);
  assert.equal(career.actions[0].id, 'career_promote');
  assert.ok(career.actions.some((a) => a.id === 'career_duel'));

  const hotspot = deriveGalaxyHotspot(life, catalog);
  assert.ok(hotspot.planetId.length > 0);
  const galaxy = buildGalaxyCommandDesk(life, catalog);
  assert.equal(galaxy.domain, 'galaxy');
  assert.ok(galaxy.actions[0].id.startsWith('galaxy_travel:'));

  const empire = buildEmpireCommandDesk(life, catalog);
  assert.equal(empire.domain, 'empire');
  assert.equal(empire.actions[0].id, 'empire_ledger');

  const chronicle = buildChronicleCommandDesk(life, catalog);
  assert.equal(chronicle.domain, 'chronicle');
  assert.equal(chronicle.actions[0].id, 'chronicle_testament');
});
