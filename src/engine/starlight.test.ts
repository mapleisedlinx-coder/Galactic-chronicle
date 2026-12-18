import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { BASE_CATALOG } from './catalog';
import { createCharacter, migrateCharacterState } from './engine';
import { deriveCharacterVisual } from './characterVisual';
import {
  SHIP_ROOM_BLUEPRINTS,
  ensureShipInteriorState,
  upgradeShipRoom,
} from './shipInteriorEngine';
import {
  deckArt,
  designs,
  designFor,
  districtArt,
  eventStill,
  initialCamera,
  playerPortrait,
  projection,
  relief,
  visibleScars,
  worldArt,
} from './starlight';
import { getDeepLifeCatalog, selectOrBuyWardrobeStyle } from './deepLifeEngine';
import type { CharacterState } from './types';
function captain(): CharacterState {
  const life = createCharacter(
    BASE_CATALOG,
    {
      name: 'Vera Tann',
      eraId: 'age_of_rebellion',
      speciesId: 'human',
      homeworld: 'Ryloth',
      factionId: 'rebel_alliance',
      startingAge: 32,
    },
    () => 0.5,
  );
  return { ...life, credits: 40000, ownedStarshipIds: ['yt1300_freighter'], actionsRemaining: 3 };
}

test('Each era has a distinct instrument and portrait palette and local panorama', () => {
  const eras = BASE_CATALOG.eras;
  assert.deepEqual(Object.keys(designs).sort(), eras.map((e) => e.id).sort());
  assert.equal(new Set(eras.map((e) => designFor(e.id).light)).size, eras.length);
  for (const e of eras)
    assert.ok(existsSync('public/' + e.bannerImage) || existsSync(e.bannerImage), e.id);
  assert.equal(designFor('custom'), designs.old_republic);
});
test('All room, landmark, and opening illustrations are distinct offline files', () => {
  const files = [
    './art/starlight.webp',
    ...SHIP_ROOM_BLUEPRINTS.map((r) => deckArt(r.id)),
    ...Array.from({ length: 6 }, (_, i) => worldArt(i)),
  ];
  assert.equal(new Set(files).size, 13);
  for (const f of files) assert.equal(readFileSync('public/' + f).toString('ascii', 8, 12), 'WEBP');
});
test('Event art distinguishes the physical setting from incidental words', () => {
  assert.equal(eventStill('A captain’s quarters'), deckArt('quarters'));
  assert.equal(eventStill('Reactor failure'), deckArt('engineering'));
  assert.equal(eventStill('Our first Dejarik game'), deckArt('holotable'));
  assert.equal(eventStill('The ice shelf'), worldArt(5));
  assert.equal(eventStill('In the palace gardens'), worldArt(1));
  assert.equal(eventStill('An unremarkable airline in the cabinetwork trade'), undefined);
  assert.equal(districtArt('Ancient Force Vergence Ruins'), worldArt(4));
  assert.equal(districtArt('Orbital Shipyard Ring'), './art/hangar.webp');
});
test('The atlas keeps a centered target, depth, and a stable projection across saves', () => {
  const project = projection(initialCamera, 360, 300);
  const point = project(0, 0, 0);
  assert.equal(point.x, 180);
  assert.equal(point.y, 144);
  assert.ok(project(20, 100, 0).k > project(20, -100, 0).k);
  assert.notEqual(
    project(30, 20, 0).x,
    projection({ ...initialCamera, yaw: 1 }, 360, 300)(30, 20, 0).x,
  );
  assert.equal(relief('ryloth'), relief('ryloth'));
  assert.notEqual(relief('ryloth'), relief('naboo'));
  for (const p of BASE_CATALOG.planets) {
    const star = project((p.mapX ?? 521) - 521, (p.mapY ?? 274) - 274, relief(p.id));
    assert.ok(Object.values(star).every(Number.isFinite));
  }
});
test('Legacy ships default to warm lighting and preserve changes through upgrades and save migration', () => {
  const s = captain();
  const interior = ensureShipInteriorState(s);
  assert.equal(interior.cabinLight, 'amber');
  s.shipInterior = { ...interior, cabinLight: 'midnight', displayTrophy: 'obsolete' };
  const upgraded = upgradeShipRoom(s, 'cockpit');
  assert.ok(upgraded.success);
  const read = ensureShipInteriorState(
    migrateCharacterState(JSON.parse(JSON.stringify(upgraded.state)))!,
  );
  assert.equal(read.cabinLight, 'midnight');
  assert.equal(read.displayTrophy, undefined);
  assert.equal(read.roomTiers?.cockpit, 2);
});
test('Portrait previews preserve identity, scar dates, the wardrobe and credits', () => {
  const s = captain();
  const tailored = selectOrBuyWardrobeStyle(s, 'imperial_dress').state;
  assert.equal(tailored.credits, 38800);
  tailored.lastingScars = [
    {
      id: 'scar',
      sourceInjuryName: 'Burn',
      gritBonus: 1,
      acquiredYear: s.currentYear - 2,
      healedYear: s.currentYear - 1,
      locationLabel: 'Cheek',
    },
  ];
  const before = JSON.stringify(tailored);
  const youth = deriveCharacterVisual(playerPortrait(tailored, 8));
  const now = deriveCharacterVisual(playerPortrait(tailored));
  const later = deriveCharacterVisual(playerPortrait(tailored, 72));
  assert.equal(visibleScars(tailored, 28), 0);
  assert.equal(visibleScars(tailored, 31), 1);
  assert.equal(now.hasBattleScar, true);
  assert.equal(
    deriveCharacterVisual({ ...playerPortrait(tailored), showScarsOnPortrait: false })
      .hasBattleScar,
    false,
  );
  assert.equal(now.attireStyle, 'imperial_uniform');
  assert.equal(youth.attireStyle, 'youth_tunic');
  assert.equal(later.hasAgeLines, true);
  assert.equal(youth.variantIndex, later.variantIndex);
  assert.equal(JSON.stringify(tailored), before);
});
