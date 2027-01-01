import test from 'node:test';
import assert from 'node:assert/strict';
import { readShortcuts, routes, searchEntries, updateShortcuts, type Shortcuts } from './wayfinder';

const entries = routes.map(([id, category, label, , , hint]) => ({
  id,
  category,
  label,
  hint,
  keywords: id,
}));

test('each directory destination has a distinct persistent id and can be found by its name', () => {
  assert.equal(new Set(entries.map((e) => e.id)).size, entries.length);
  for (const entry of entries) assert.equal(searchEntries(entries, entry.label)[0].id, entry.id);
});

test('free activities shortcut does not promise free adult deep talk', () => {
  const entry = searchEntries(entries, 'Free activities')[0];
  assert.equal(entry.id, 'free-activities');
  assert.match(entry.hint, /Free basic chat/);
  assert.match(entry.hint, /Adult deep talk may cost 1 AP/);
});
test('search matches multiple terms, punctuation and accents across fields', () => {
  assert.equal(searchEntries(entries, ' BÁCTA med-bay ')[0].id, 'bacta');
  assert.equal(searchEntries(entries, 'jobs military')[0].id, 'jobs');
  assert.equal(searchEntries(entries, 'contracts money')[0].id, 'board');
  assert.deepEqual(searchEntries(entries, 'missingfeature'), []);
});

test('prefer exact titles, rank equally relevant unlocked features first and preserve input order', () => {
  const match = { ...entries[0], label: 'Travel' };
  const locked = { ...match, locked: 'Age 16+' };
  const list = [{ ...match, label: 'Fast travel' }, locked, match];
  assert.deepEqual(searchEntries(list, 'travel'), [match, locked, list[0]]);
  assert.equal(list[0].label, 'Fast travel');
});

test('shortcuts are bounded, deduplicated and stay usable without browser storage', () => {
  let state: Shortcuts = { pinned: [], recent: [] };
  for (const { id } of entries.slice(0, 10)) {
    state = updateShortcuts(state, id, true);
    state = updateShortcuts(state, id, false);
  }
  assert.deepEqual(
    state.pinned,
    entries.slice(0, 8).map((e) => e.id),
  );
  assert.deepEqual(
    state.recent,
    entries
      .slice(4, 10)
      .map((e) => e.id)
      .reverse(),
  );
  const next = updateShortcuts(updateShortcuts(state, entries[0].id, true), entries[8].id, false);
  assert.equal(next.pinned.length, 7);
  assert(!next.pinned.includes(entries[0].id));
  assert.equal(next.recent[0], entries[8].id);
  assert.equal(new Set(next.recent).size, 6);
  assert.equal(state.pinned.length, 8);
});

test('recover from malformed or obsolete shortcut data', () => {
  const original = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  let raw = '{';
  try {
    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      value: { getItem: () => raw },
    });
    assert.deepEqual(readShortcuts(), { pinned: [], recent: [] });
    raw = JSON.stringify({ pinned: ['a', null, 'a', 42, 'b'], recent: 42 });
    assert.deepEqual(readShortcuts(), { pinned: ['a', 'b'], recent: [] });
  } finally {
    if (original) Object.defineProperty(globalThis, 'localStorage', original);
    else Reflect.deleteProperty(globalThis, 'localStorage');
  }
});

import { oneEditAway } from './wayfinder';
test('typing errors do not hide real features or override exact results',()=>{
  assert.ok(oneEditAway('bacta','batca'));
  assert.ok(oneEditAway('shipyard','shipyad'));
  assert.ok(!oneEditAway('ab','xyz'));
  assert.equal(searchEntries(entries,'shipyad')[0]?.id,'ships');
  assert.equal(searchEntries(entries,'bactaa')[0]?.id,'bacta');
  assert.deepEqual(searchEntries(entries,'zzzzzzzzz'),[]);
  assert.equal(searchEntries(entries,'bacta')[0]?.id,'bacta');
});
