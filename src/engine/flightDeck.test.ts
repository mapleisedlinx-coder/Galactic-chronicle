import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import test from 'node:test';
import factions from '../data/factions.json';
import { colorsFor, deckLinks, deckTheme, liveries, stationFor, stations } from './flightDeck';
import { DEFAULT_GRAPHICS_PREFS, resolveActiveThemeTokens } from './graphicsPreferences';
import { getJobThemeById } from './jobTheme';
import { buildCatalogForEra } from './testCatalog';
import { routes } from './wayfinder';

const adult = { age: 25, prison: null, retirement: null };

test('every allegiance has a distinct accent and every station uses local art and directory routes', () => {
  assert.deepEqual(Object.keys(liveries).sort(), factions.map(f => f.id).sort());
  assert.equal(new Set(factions.map(f => colorsFor(f.id).light)).size, factions.length);
  const valid = new Set(routes.map(([id]) => id));
  const artPaths = Object.values(stations).map(s => s.art);
  assert.equal(new Set(artPaths).size, artPaths.length, 'Each station has its own picture');
  for (const {art, links} of Object.values(stations)) {
    assert.ok(existsSync('public/' + art), art);
    for (const id of links) assert.ok(valid.has(id), id);
  }
  for (const {route, base} of Object.values(liveries)) {
    assert.ok(valid.has(route), route);
    assert.ok(existsSync('public/' + base), base);
  }
  assert.equal(colorsFor('unknown'), liveries.independent_civilian);
});

test('all shipped job titles resolve to a station with art and destinations', () => {
  const catalogs = readdirSync('public/data').filter(file => /^jobs_.*\.json$/.test(file));
  assert.ok(catalogs.length >= 15);
  let total = 0;
  for (const file of catalogs) {
    for (const job of JSON.parse(readFileSync('public/data/' + file, 'utf8'))) {
      const station = stations[stationFor(adult, job)];
      assert.ok(station?.art && station.links.length, job.id);
      total++;
    }
  }
  assert.ok(total >= 9506);
});

test('a change of duty changes tools even under the same banner', () => {
  const c = buildCatalogForEra('age_of_rebellion');
  const get = (id: string) => c.jobs.find(j => j.id === id);
  assert.equal(stationFor(adult, get('gcw_reb_cell_courier')), 'courier');
  assert.equal(stationFor(adult, get('aor_reb_hoth_medic')), 'medical');
  assert.equal(stationFor(adult, get('gcw_imp_navy_cadet')), 'navy');
  const base = get('gcw_imp_navy_cadet')!;
  for (const [title, station] of [
    ['Venator Star Destroyer Captain', 'navy'], ['Interdictor Cruiser Bridge Officer', 'navy'],
    ['Runner (Bounty Ace)', 'hunter'], ['Syndicate Spice Runner', 'syndicate'],
    ['Naval Starfighter Wing Ensign Pilot', 'pilot'], ['Fleet Bacta Surgeon', 'medical'],
    ['Enforcer (Droidsmith Cyber-Tech)', 'engineer'], ['Initiate (Cipher Agent)', 'agent'],
  ]) assert.equal(stationFor(adult, {...base, title}), station, title);
  assert.equal(stationFor(adult), 'free');
  assert.equal(stationFor({...adult, age: 10}), 'young');
});

test('deck picks unlocked destinations and never launches a game action', () => {
  const links = ['local','atlas','frontlines','winds','people','log','codex'].map(k => ({id: 'jump-' + k}));
  assert.deepEqual(deckLinks(links, 'self', 'courier', 'rebel_alliance'), links.slice(0,3));
  const gated = [{...links[0], locked: 'Age 18+'}, {...links[1], actionId: 'travel'}, ...links.slice(2)];
  assert.deepEqual(deckLinks(gated, 'self', 'courier', 'rebel_alliance'), links.slice(2,5));
  assert.deepEqual(deckLinks([], 'self', 'free', ''), []);
});

test('classic and manual display choices still take precedence over the deck', () => {
  const theme = deckTheme(getJobThemeById('civilian_classic'), 'free', 'jedi_order');
  const prefs = { ...DEFAULT_GRAPHICS_PREFS };
  assert.equal(resolveActiveThemeTokens(prefs, null, theme).accentHex, liveries.jedi_order.light);
  const classic = { ...prefs, jobThemeEnabled: false };
  assert.deepEqual(resolveActiveThemeTokens(classic, null, theme), resolveActiveThemeTokens(classic));
  const manual = { ...prefs, colorScheme: 'imperial_slate' as const };
  assert.deepEqual(resolveActiveThemeTokens(manual, null, theme), resolveActiveThemeTokens(manual));
});
