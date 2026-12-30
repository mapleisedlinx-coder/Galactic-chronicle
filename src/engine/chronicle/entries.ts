import { makeUniqueChronicleId } from '../chronicleIds';
import type { CharacterState, ChronicleEntry } from '../types';
import { rememberTruncatedMilestones } from './milestoneArchive';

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
  return rememberTruncatedMilestones(entries.slice(0, CHRONICLE_LIMIT),[entries],entries.slice(CHRONICLE_LIMIT));
}

export function prependChronicle(
  latest: ChronicleEntry | ChronicleEntry[],
  history: readonly ChronicleEntry[],
): ChronicleEntry[] {
  const batch = Array.isArray(latest) ? latest : [latest];
  if (batch.length >= CHRONICLE_LIMIT) {
    return rememberTruncatedMilestones(batch.slice(0,CHRONICLE_LIMIT),[batch,history],
      [...batch.slice(CHRONICLE_LIMIT),...history]);
  }
  const remaining = CHRONICLE_LIMIT - batch.length;
  return rememberTruncatedMilestones(batch.concat(history.slice(0,remaining)),[batch,history],history.slice(remaining));
}
