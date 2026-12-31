import { afterInteraction, isParent } from '../sharedLife';
import { clampRange as clamp } from '../limits';
import { makeUniqueChronicleId } from '../chronicleIds';
import { canTakeFreeRoutine, markFreeRoutineUsed } from '../actionPoints';
import type { CharacterState, ChronicleEntry } from '../types';

export function performFamilyCheckIn(
  state: CharacterState
): { state: CharacterState; success: boolean; message: string } {
  if (!state.alive) {
    return { state, success: false, message: 'Character is no longer living.' };
  }
  if (state.prison) {
    return { state, success: false, message: 'Family holo-gatherings are unavailable while incarcerated.' };
  }
  const freeCheck = canTakeFreeRoutine(state, 'check_in');
  if (!freeCheck.allowed) {
    return {
      state,
      success: false,
      message: freeCheck.message ?? 'Quick check-in already used this year.',
    };
  }

  const livingIndices: number[] = [];
  state.relationships.forEach((rel, idx) => {
    if (rel.alive !== false) livingIndices.push(idx);
  });

  if (livingIndices.length === 0) {
    return { state, success: false, message: 'No living family or close contacts to check in with.' };
  }

  const sender = state.relationships.find(r => r.alive !== false && !r.detained && isParent(r))
    ?? state.relationships.find(r => r.alive !== false && !r.detained);
  const updatedRelationships = state.relationships.map((rel) =>
    rel.alive === false
      ? rel
      : afterInteraction(state, { ...rel, affinity: clamp(rel.affinity + 4, 0, 100) },
          rel === sender ? 'checkIn' : 'gather', state.age < 3 ? 'Your caregivers arranged family time.' : 'You caught up on a family call.')
  );

  const nextMorale = clamp(state.stats.morale + 3, 0, 100);
  const count = livingIndices.length;
  const entry: ChronicleEntry = {
    id: makeUniqueChronicleId('chron_family_checkin', state.currentYear, state.chronicle),
    year: state.currentYear,
    age: state.age,
    type: 'life',
    title: state.age < 3 ? 'Caregiver & Family Time' : 'Family Holo-Check-In',
    body: `${state.age < 3 ? "Your caregivers arranged family time with" : "Spent quality time checking in across the HoloNet and local quarters with"} ${count} loved ${
      count === 1 ? 'one' : 'ones'
    }, raising all living bonds by +4 affinity and lifting Morale (Free Annual Routine · 0 AP).`,
  };

  const nextState = markFreeRoutineUsed(
    {
      ...state,
      relationships: updatedRelationships,
      stats: {
        ...state.stats,
        morale: nextMorale,
      },
      chronicle: [...state.chronicle, entry],
    },
    'check_in'
  );

  return {
    state: nextState,
    success: true,
    message: `Free check-in with ${count} ${count === 1 ? 'contact' : 'contacts'} · 0 AP · +4 Affinity each · +3 Morale.`,
  };
}
