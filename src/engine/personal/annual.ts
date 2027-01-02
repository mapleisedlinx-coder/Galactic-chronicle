import type { RngFn } from '../enginePrimitives';
import { clampInteger as clamp } from '../limits';
import type { ActiveIllnessRecord, CharacterState } from '../types';
import { CATALOG, appendChronicle, ensureDeepLifeState } from './profile';
import { syncDeepLifeMilestones } from './achievements';
import { getAnnualInsurancePremiumTotal } from './finances';

/** Annual tick wired into ageUpYear */
export function tickAnnualDeepLife(
  state: CharacterState,
  rng: RngFn = Math.random
): CharacterState {
  const dl = ensureDeepLifeState(state);
  let nextHealth = state.stats.health;
  let nextMorale = state.stats.morale;
  let nextCredits = state.credits;
  let nextStress = dl.stress;
  let traumaNote = dl.traumaNote;
  const logs: string[] = [];

  // 1. Annual insurance premiums. Coverage cannot silently stay active
  // after an unpaid renewal. The annual money receipt records only real debits.
  const premiumTotal = getAnnualInsurancePremiumTotal(state);
  let activeInsuranceIds=[...new Set(dl.activeInsuranceIds)];
  if (premiumTotal > 0 && nextCredits >= premiumTotal) {
    nextCredits -= premiumTotal;
  } else if(activeInsuranceIds.includes('medbay_life')){
    activeInsuranceIds=activeInsuranceIds.filter(id=>id!=='medbay_life');
    logs.push('Medical insurance lapsed: renewal premium was not paid. Treatment is no longer discounted; coverage may be purchased again when affordable.');
  }

  // 2. Active illnesses drain health/morale until treated (with natural immune recovery for non-terminal cases)
  const activeIllnesses: ActiveIllnessRecord[] = [];
  for (const item of dl.activeIllnesses) {
    const def = CATALOG.illnesses.find((d) => d.id === item.id);
    const nextYears = item.yearsActive + 1;
    const canSelfRecover =
      state.sandboxRules?.difficulty !== 'survival' &&
      ((item.severity !== 'severe' && nextYears >= 2 && rng() < 0.45) ||
        (state.age < 60 && nextYears >= 4 && rng() < 0.6));
    if (canSelfRecover) {
      logs.push(`Recovery: Your immune system cleared ${item.name} naturally.`);
      continue;
    }
    if (def) {
      const scaledPenalty = Math.max(2, Math.round(def.annualHealthPenalty * 0.55));
      nextHealth -= scaledPenalty;
      nextMorale -= Math.max(1, Math.round(def.annualMoralePenalty * 0.65));
    }
    activeIllnesses.push({ ...item, yearsActive: nextYears });
  }

  // 3. Organic plague / illness exposure (droids are immune; Kel Dor antiox lowers risk)
  const isDroid = state.speciesId === 'droid';
  const baseIllnessChance = isDroid
    ? 0
    : state.speciesId === 'kel_dor'
      ? 0.02
      : state.speciesId === 'zabrak'
        ? 0.024
        : state.age >= 60
          ? 0.065
          : 0.032;
  if (!isDroid && activeIllnesses.length < 2 && state.age >= 10 && rng() < baseIllnessChance) {
    const cyberCount = (state.loadout?.ownedItemIds ?? []).filter((id) => /cyber|implant|prosthetic/i.test(id)).length;
    const pool = CATALOG.illnesses.filter((ill) => {
      if (activeIllnesses.some((a) => a.id === ill.id)) return false;
      if (ill.id === 'cybernetic_rejection' && cyberCount === 0) return false;
      return true;
    });
    if (pool.length > 0) {
      const picked = pool[Math.floor(rng() * pool.length)];
      activeIllnesses.push({
        id: picked.id,
        name: picked.name,
        severity: picked.severity,
        contractedYear: state.currentYear,
        yearsActive: 0,
      });
      nextStress = clamp(nextStress + 8, 0, 100);
      logs.push(`Health Alert: Contracted ${picked.name}. ${picked.loreFlavor}`);
    }
  }

  // 4. Vices annual toll
  const nextVices: Record<string, { id: string; severity: number; lastIndulgedYear: number | null }> = {};
  for (const [id, rec] of Object.entries(dl.vices)) {
    if (rec.severity <= 0) continue;
    const def = CATALOG.vices.find((v) => v.id === id);
    if (rec.severity >= 35 && def) {
      nextHealth -= Math.ceil(def.healthRisk / 2);
      nextStress = clamp(nextStress + 4, 0, 100);
    }
    // Slight natural decay if not indulged recently
    const decayed = rec.lastIndulgedYear !== state.currentYear ? Math.max(0, rec.severity - 4) : rec.severity;
    if (decayed > 0) {
      nextVices[id] = { ...rec, severity: decayed };
    }
  }

  // 5. Mental stress from war, prison, heat, or dark side
  let stressDelta = -3; // natural baseline recovery
  if (state.prison) {
    stressDelta += 14;
    traumaNote = 'Incarceration & confinement pressure';
  }
  if (state.galactic_heat >= 45) {
    stressDelta += 8;
    traumaNote = 'Living under active galactic bounty pressure';
  }
  if (state.forceSensitive && state.forceAlignment <= -50) {
    stressDelta += 6;
  }
  if (state.activeInjury) {
    stressDelta += 6;
  }
  nextStress = clamp(nextStress + stressDelta, 0, 100);
  if (nextStress >= 80) {
    nextMorale -= 6;
    nextHealth -= 2;
    logs.push('Burnout Warning: Accumulated stress and trauma are weighing heavily on your morale—consider a sanctuary retreat or counseling.');
  }

  let nextChronicle = state.chronicle;
  for (const msg of logs) {
    nextChronicle = appendChronicle({ ...state, chronicle: nextChronicle }, 'life', msg);
  }

  const healthFloor =
    state.age < 60 && !state.prison && state.sandboxRules?.difficulty !== 'survival' ? 18 : 0;

  let updated: CharacterState = {
    ...state,
    credits: nextCredits,
    stats: {
      ...state.stats,
      health: clamp(nextHealth, healthFloor, 100),
      morale: clamp(nextMorale, 0, 100),
    },
    deepLife: {
      ...dl,
      activeInsuranceIds,
      activeIllnesses,
      vices: nextVices,
      stress: nextStress,
      traumaNote: nextStress <= 25 ? null : traumaNote,
    },
    chronicle: nextChronicle,
  };

  updated = syncDeepLifeMilestones(updated);
  return updated;
}
