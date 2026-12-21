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

export interface SystemActionResult {
  state: CharacterState;
  success: boolean;
  message: string;
}
