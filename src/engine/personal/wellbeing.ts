import { clampInteger as clamp } from '../limits';
import type { CharacterState } from '../types';
import { CATALOG, MIN_EPITHET_AGE, appendChronicle, ensureDeepLifeState } from './profile';
import { syncDeepLifeMilestones } from './achievements';
import {hasActiveMedicalInsurance} from './insuranceCoverage';

export function treatActiveIllness(
  state: CharacterState,
  illnessId: string
): { state: CharacterState; ok: boolean; message: string } {
  const dl = ensureDeepLifeState(state);
  const active = dl.activeIllnesses.find((i) => i.id === illnessId);
  const def = CATALOG.illnesses.find((i) => i.id === illnessId);
  if (!active || !def) {
    return { state, ok: false, message: 'No active condition matching that record.' };
  }

  const hasMedInsurance = hasActiveMedicalInsurance(state);
  const effectiveCost = hasMedInsurance ? Math.round(def.cureCost * 0.35) : def.cureCost;
  if (state.credits < effectiveCost) {
    return { state, ok: false, message: `Treatment requires ${effectiveCost.toLocaleString()} credits.` };
  }

  let updated: CharacterState = {
    ...state,
    credits: state.credits - effectiveCost,
    stats: {
      ...state.stats,
      health: clamp(state.stats.health + 10, 0, 100),
      morale: clamp(state.stats.morale + 6, 0, 100),
    },
    deepLife: {
      ...dl,
      activeIllnesses: dl.activeIllnesses.filter((i) => i.id !== illnessId),
      curedIllnessCount: dl.curedIllnessCount + 1,
      stress: clamp(dl.stress - 8, 0, 100),
    },
    chronicle: appendChronicle(
      state,
      'life',
      `Completed ${def.treatmentLabel} and fully recovered from ${def.name}${hasMedInsurance ? ' (covered by Med-Bay Insurance)' : ''}.`
    ),
  };
  updated = syncDeepLifeMilestones(updated);
  return { state: updated, ok: true, message: `Recovered from ${def.name} via ${def.treatmentLabel}.` };
}

export function indulgeVice(
  state: CharacterState,
  viceId: string
): { state: CharacterState; ok: boolean; message: string } {
  if (state.age < MIN_EPITHET_AGE) {
    return { state, ok: false, message: 'Cantina vices and adult indulgences unlock at Age 18.' };
  }
  const dl = ensureDeepLifeState(state);
  const vice = CATALOG.vices.find((v) => v.id === viceId);
  if (!vice) return { state, ok: false, message: 'Unknown habit.' };
  if (state.speciesId === 'droid' && (vice.id === 'glitterstim_spice' || vice.id === 'death_sticks' || vice.id === 'corellian_whiskey')) {
    return { state, ok: false, message: 'Sentient droids are biologically immune to organic consumables.' };
  }
  if (state.credits < vice.costPerUse) {
    return { state, ok: false, message: `Requires ${vice.costPerUse.toLocaleString()} credits.` };
  }

  const prev = dl.vices[vice.id] ?? { id: vice.id, severity: 0, lastIndulgedYear: null };
  const nextSeverity = clamp(prev.severity + 22, 0, 100);
  const updated: CharacterState = {
    ...state,
    credits: state.credits - vice.costPerUse,
    stats: {
      ...state.stats,
      health: clamp(state.stats.health - vice.healthRisk, 0, 100),
      morale: clamp(state.stats.morale + vice.moraleBoost, 0, 100),
    },
    deepLife: {
      ...dl,
      stress: clamp(dl.stress - vice.stressRelief, 0, 100),
      vices: {
        ...dl.vices,
        [vice.id]: {
          id: vice.id,
          severity: nextSeverity,
          lastIndulgedYear: state.currentYear,
        },
      },
    },
    chronicle: appendChronicle(
      state,
      'life',
      `Turned to ${vice.name} to take the edge off—momentary relief, though dependence crept to ${nextSeverity}%.`
    ),
  };
  return {
    state: updated,
    ok: true,
    message: `Used ${vice.name}: stress eased (-${vice.stressRelief}), habit severity now ${nextSeverity}%.`,
  };
}

export function attendRehabForVice(
  state: CharacterState,
  viceId: string
): { state: CharacterState; ok: boolean; message: string } {
  const dl = ensureDeepLifeState(state);
  const vice = CATALOG.vices.find((v) => v.id === viceId);
  const active = dl.vices[viceId];
  if (!vice || !active || active.severity <= 0) {
    return { state, ok: false, message: 'No active dependence to treat.' };
  }
  const hasMedInsurance = hasActiveMedicalInsurance(state);
  const effectiveCost = hasMedInsurance ? Math.round(vice.rehabCost * 0.5) : vice.rehabCost;
  if (state.credits < effectiveCost) {
    return { state, ok: false, message: `Rehabilitation requires ${effectiveCost.toLocaleString()} credits.` };
  }

  const nextVices = { ...dl.vices };
  delete nextVices[viceId];

  let updated: CharacterState = {
    ...state,
    credits: state.credits - effectiveCost,
    stats: {
      ...state.stats,
      health: clamp(state.stats.health + 8, 0, 100),
      morale: clamp(state.stats.morale + 10, 0, 100),
    },
    deepLife: {
      ...dl,
      vices: nextVices,
      rehabCompletedCount: dl.rehabCompletedCount + 1,
      stress: clamp(dl.stress - 16, 0, 100),
    },
    chronicle: appendChronicle(
      state,
      'life',
      `Completed ${vice.rehabLabel}, breaking free from ${vice.name}.`
    ),
  };
  updated = syncDeepLifeMilestones(updated);
  return { state: updated, ok: true, message: `Broke free from ${vice.name} via ${vice.rehabLabel}.` };
}

export function takeMentalWellnessAction(
  state: CharacterState,
  actionId: string
): { state: CharacterState; ok: boolean; message: string } {
  const dl = ensureDeepLifeState(state);
  const action = CATALOG.mentalWellnessActions.find((a) => a.id === actionId);
  if (!action) return { state, ok: false, message: 'Wellness option unavailable.' };
  if (dl.lastWellnessYear === state.currentYear) {
    return { state, ok: false, message: 'You already took a restorative wellness break this year.' };
  }
  if (state.credits < action.cost) {
    return { state, ok: false, message: `Requires ${action.cost.toLocaleString()} credits.` };
  }

  const nextStress = clamp(dl.stress + action.stressDelta, 0, 100);
  let updated: CharacterState = {
    ...state,
    credits: state.credits - action.cost,
    stats: {
      ...state.stats,
      morale: clamp(state.stats.morale + action.moraleDelta, 0, 100),
      health: clamp(state.stats.health + action.healthDelta, 0, 100),
    },
    deepLife: {
      ...dl,
      stress: nextStress,
      traumaNote: nextStress <= 25 ? null : dl.traumaNote,
      lastWellnessYear: state.currentYear,
    },
    chronicle: appendChronicle(
      state,
      'life',
      `${action.label}: stepped back from the galaxy's pace, lowering stress to ${nextStress}%.`
    ),
  };
  updated = syncDeepLifeMilestones(updated);
  return { state: updated, ok: true, message: `${action.label} lowered stress to ${nextStress}%.` };
}
