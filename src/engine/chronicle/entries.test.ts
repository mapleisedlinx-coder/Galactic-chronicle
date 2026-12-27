import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { ChronicleEntry } from '../types';
import { CHRONICLE_LIMIT, prependChronicle, recentChronicle } from './entries';

function entry(index: number): ChronicleEntry {
  return { id: String(index), year: index, age: index, title: 'Entry', body: '', type: 'life' };
}

test('recording a Chronicle entry keeps the newest 120 entries without modifying the old save', () => {
  const history = Object.freeze(Array.from({ length: 120 }, (_, i) => entry(119 - i)));
  const latest = entry(120);
  const result = prependChronicle(latest, history);
  assert.equal(result.length, 120);
  assert.equal(result[0], latest);
  assert.equal(result[119], history[118]);
  assert.equal(history[119].id, '0');
});

test('a batch keeps award order, including when the batch alone fills the Chronicle', () => {
  const batch = [entry(2), entry(3)];
  const history = [entry(1), entry(0)];
  const result = prependChronicle(batch, history);
  assert.deepEqual(result.map(row => row.id), ['2','3','1','0']);
  const awards = Array.from({ length: CHRONICLE_LIMIT + 1 }, (_, i) => entry(i));
  assert.deepEqual(prependChronicle(awards, history), awards.slice(0, 120));
  assert.deepEqual(recentChronicle(awards), awards.slice(0, 120));
  assert.deepEqual(prependChronicle([], history), history);
});
