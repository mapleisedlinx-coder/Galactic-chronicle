import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import test from 'node:test';
import factions from '../data/factions.json';
import { stations } from './flightDeck';
import { chapterArt, factionArt, momentArt, moments, viewArt, type Moment } from './starlanes';

test('each gallery entry has its own local illustration', () => {
  const paths = [
    ...factions.map(f => factionArt(f.id)),
    ...Object.values(stations).map(s => s.art),
    ...(Object.keys(moments) as Moment[]).map(momentArt),
  ];
  assert.equal(new Set(paths).size, paths.length);
  for (const path of paths) assert.ok(existsSync('public/' + path), path);
});

test('dispatches follow allegiance while work follows the current station', () => {
  const faction = 'rebel_alliance';
  assert.equal(chapterArt('dispatch', faction, 'medical'), factionArt(faction));
  assert.equal(chapterArt('shift', faction, 'medical'), stations.medical.art);
  assert.equal(chapterArt('vocation', faction, 'courier'), stations.courier.art);
  assert.equal(chapterArt('shift'), stations.work.art);
  for (const id of ['../test', 'constructor', undefined]) {
    assert.equal(factionArt(id), factionArt('independent_civilian'));
  }
});

test('life scenes use the subject of the decision or section, with no misleading default', () => {
  assert.equal(viewArt('family'), momentArt('family'));
  assert.equal(chapterArt('veteran'), momentArt('memories'));
  assert.equal(chapterArt('turn-3'), momentArt('memories'));
  assert.equal(chapterArt('workshop'), momentArt('learning'));
  assert.equal(chapterArt('world',undefined,undefined,undefined,'coruscant'),'./art/coruscant.webp');
  assert.equal(chapterArt('world',undefined,undefined,undefined,'hoth'),'./art/planets/hoth.webp');
  assert.equal(chapterArt('world',undefined,undefined,undefined,'unknown'),momentArt('news'));
  assert.equal(viewArt('unlisted'), undefined);
  assert.equal(chapterArt('__proto__'), undefined);
});
