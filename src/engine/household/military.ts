import type { RngFn } from '../enginePrimitives';
import { clampRange as clamp } from '../limits';
import { bactaRecoveryNote } from '../bactaRecovery';
import { AGE_GATES } from '../ageAndRoleGates';
import type { CharacterState, MilitarySpecializationId } from '../types';
import { OVERHAUL_CATALOG, appendChronicle, ensureLivingOverhaulState } from './state';

// ============================================================================
// 4. MILITARY 2.0 (SPECIALIZATIONS, COMBAT THERAPY, AWOL / COURT-MARTIAL)
// ============================================================================

export function selectMilitarySpecialization(
  state: CharacterState,
  specId: MilitarySpecializationId
): { state: CharacterState; ok: boolean; message: string } {
  if (state.age < AGE_GATES.ADULT_ROUTINES) {
    return {
      state,
      ok: false,
      message: `Military specialization requires Age ${AGE_GATES.ADULT_ROUTINES}+.`,
    };
  }
  const spec = OVERHAUL_CATALOG.militarySpecializations.find((s) => s.id === specId);
  if (!spec) return { state, ok: false, message: 'Military specialization not found.' };
  const ovh = ensureLivingOverhaulState(state);
  const msg = `Designated Military Specialization: ${spec.name} (${spec.summary}).`;
  return {
    ok: true,
    message: msg,
    state: {
      ...state,
      livingOverhaul: {
        ...ovh,
        militarySpecializationId: spec.id,
      },
      chronicle: appendChronicle(state, `Military Specialization: ${spec.name}`, msg, 'career'),
    },
  };
}

export function performMilitaryLifeAction(
  state: CharacterState,
  actionId: 'combat_therapy' | 'go_awol',
  rng: RngFn = Math.random
): { state: CharacterState; ok: boolean; message: string } {
  if (state.age < AGE_GATES.ADULT_ROUTINES) {
    return {
      state,
      ok: false,
      message: `Military service actions require Age ${AGE_GATES.ADULT_ROUTINES}+.`,
    };
  }
  const ovh = ensureLivingOverhaulState(state);
  if (actionId === 'combat_therapy') {
    if (ovh.lastCombatTherapyYear === state.currentYear) {
      return { state, ok: false, message: 'Already completed Med-Bay Combat Trauma Therapy this year.' };
    }
    const cost = ovh.militarySpecializationId === 'combat_medic' ? 200 : 650;
    if (state.credits < cost) {
      return { state, ok: false, message: `Need ${cost} cr for Post-Deployment Bacta & Mind Therapy.` };
    }
    const msg = `Completed Post-Deployment Combat Therapy (+12 Morale, +8 Health).${bactaRecoveryNote(state)}`;
    return {
      ok: true,
      message: msg,
      state: {
        ...state,
        activeInjury: null,
        credits: state.credits - cost,
        stats: {
          ...state.stats,
          morale: clamp(state.stats.morale + 12, 0, 100),
          health: clamp(state.stats.health + 8, 0, 100),
        },
        livingOverhaul: {
          ...ovh,
          lastCombatTherapyYear: state.currentYear,
        },
        chronicle: appendChronicle(state, 'Post-Deployment Therapy', msg, 'life'),
      },
    };
  }

  // Go AWOL!
  if (!state.currentJobId) {
    return { state, ok: false, message: 'No active military post to desert.' };
  }
  const nextElectionState = state.electionState?.heldOffice
    ? { ...state.electionState, heldOffice: null }
    : state.electionState;
  const escaped = rng() < 0.58;
  if (escaped) {
    const msg = `Went AWOL from active service and vanished into the Outer Rim lanes! Discharged from post (+14 Morale, +15 Galactic Heat).`;
    return {
      ok: true,
      message: msg,
      state: {
        ...state,
        currentJobId: null,
        electionState: nextElectionState,
        stats: {
          ...state.stats,
          morale: clamp(state.stats.morale + 14, 0, 100),
        },
        galactic_heat: clamp((state.galactic_heat ?? 0) + 15, 0, 100),
        livingOverhaul: {
          ...ovh,
          awolCount: ovh.awolCount + 1,
          colleaguesJobId: null,
          colleagues: [],
        },
        chronicle: appendChronicle(state, 'Went AWOL — Escaped Patrols', msg, 'warning'),
      },
    };
  }

  const fine = Math.min(state.credits, 2500);
  const msg = `Military Police intercepted your AWOL attempt! Court-martialed, fined ${fine.toLocaleString()} cr, and stripped of command.`;
  return {
    ok: true,
    message: msg,
    state: {
      ...state,
      credits: state.credits - fine,
      currentJobId: null,
      electionState: nextElectionState,
      stats: {
        ...state.stats,
        morale: clamp(state.stats.morale - 14, 0, 100),
      },
      livingOverhaul: {
        ...ovh,
        awolCount: ovh.awolCount + 1,
        colleaguesJobId: null,
        colleagues: [],
      },
      chronicle: appendChronicle(state, 'Court-Martialed for Desertion', msg, 'warning'),
    },
  };
}
