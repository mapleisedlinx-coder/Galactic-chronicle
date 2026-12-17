import type { CharacterState } from './types';

/** Only call on a completed treatment. Minor reactions reduce HP gain, not wound recovery. */
export function bactaRecoveryNote(state: CharacterState): string {
  return state.activeInjury ? ` Recovered from ${state.activeInjury.name}.` : '';
}

/**
 * Before 3.2.1, several treatments granted health without clearing activeInjury.
 * The chronicle is newest-first. Within a year we need the wound entry to
 * establish order, since the patient could have been hurt after the visit.
 * Never replay a payment, a stat increase, or an action on load.
 */
export function hasRecordedBactaRecovery(state: CharacterState): boolean {
  const wound = state.activeInjury;
  if (!wound || !state.alive) return false;
  let treatedThisYear = false;
  for (const entry of state.chronicle) {
    if (!entry || entry.year < wound.sustainedYear || entry.year > state.currentYear) continue;
    if (
      entry.year === wound.sustainedYear &&
      (entry.title === `Medical Alert: ${wound.name}` ||
        entry.body?.includes(`Sustained ${wound.name} — seek Bacta therapy.`))
    )
      return treatedThisYear;

    const treatment =
      entry.title === 'Emergency Med-Bay Bacta Patch' ||
      entry.title === 'Bacta Med-Bay Session' ||
      entry.title === 'Bacta Tank Mild Reaction' ||
      entry.title === 'Starship Deck Log: Bacta Med-Bay' ||
      entry.title === 'Post-Deployment Therapy' ||
      entry.title?.startsWith('Med-Bay / Bacta Tank — ');
    if (!treatment) continue;
    if (entry.year > wound.sustainedYear) return true;
    if (entry.year === wound.sustainedYear) treatedThisYear = true;
  }
  return false;
}
