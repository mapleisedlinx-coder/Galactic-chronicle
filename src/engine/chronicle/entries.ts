import { makeUniqueChronicleId } from '../chronicleIds';
import type { CharacterState, ChronicleEntry } from '../types';

export function makeChronicle(
  state: CharacterState,
  prefix: string,
  type: ChronicleEntry['type'],
  title: string,
  body: string
): ChronicleEntry {
  return {
    id: makeUniqueChronicleId(prefix, state.currentYear, state.chronicle, state.age),
    year: state.currentYear,
    age: state.age,
    type,
    title,
    body,
  };
}

/** Newest first, including the order of simultaneous awards. Keep the input save immutable. */
export const CHRONICLE_LIMIT = 120;

export function recentChronicle(entries: readonly ChronicleEntry[]): ChronicleEntry[] {
  return entries.slice(0, CHRONICLE_LIMIT);
}

export function prependChronicle(
  latest: ChronicleEntry | ChronicleEntry[],
  history: readonly ChronicleEntry[],
): ChronicleEntry[] {
  const batch = Array.isArray(latest) ? latest : [latest];
  if (batch.length >= CHRONICLE_LIMIT) return recentChronicle(batch);
  return batch.concat(history.slice(0, CHRONICLE_LIMIT - batch.length));
}
