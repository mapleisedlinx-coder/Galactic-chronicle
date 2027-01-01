import type { CharacterState, WillDirectiveId } from '../types';
import { CATALOG, MIN_EPITHET_AGE, appendChronicle, ensureDeepLifeState } from './profile';
import { syncDeepLifeMilestones } from './achievements';

export function toggleInsurancePlan(
  state: CharacterState,
  planId: 'medbay_life' | 'starship_hull' | 'property_siege'
): { state: CharacterState; ok: boolean; message: string } {
  const dl = ensureDeepLifeState(state);
  const plan = CATALOG.insurancePlans.find((p) => p.id === planId);
  if (!plan) return { state, ok: false, message: 'Insurance plan not found.' };

  const active = dl.activeInsuranceIds.includes(planId);
  if (active) {
    return {
      state: {
        ...state,
        deepLife: {
          ...dl,
          activeInsuranceIds: dl.activeInsuranceIds.filter((id) => id !== planId),
        },
      },
      ok: true,
      message: `Cancelled ${plan.name}.`,
    };
  }

  if (state.credits < plan.annualPremium) {
    return {
      state,
      ok: false,
      message: `Need ${plan.annualPremium.toLocaleString()} credits for initial ${plan.name} premium.`,
    };
  }

  let updated: CharacterState = {
    ...state,
    credits: state.credits - plan.annualPremium,
    deepLife: {
      ...dl,
      activeInsuranceIds: [...dl.activeInsuranceIds, planId],
    },
    chronicle: appendChronicle(
      state,
      'finance',
      `Enrolled in ${plan.name} (${plan.annualPremium.toLocaleString()} cr/yr). ${plan.coverageSummary}`
    ),
  };
  updated = syncDeepLifeMilestones(updated);
  return { state: updated, ok: true, message: `Active: ${plan.name}.` };
}

export function getAnnualInsurancePremiumTotal(state: CharacterState): number {
  const dl = ensureDeepLifeState(state);
  return dl.activeInsuranceIds.reduce((sum, id) => {
    const plan = CATALOG.insurancePlans.find((p) => p.id === id);
    return sum + (plan?.annualPremium ?? 0);
  }, 0);
}

export function updateWillDirective(
  state: CharacterState,
  directive: WillDirectiveId
): { state: CharacterState; ok: boolean; message: string } {
  if (state.age < MIN_EPITHET_AGE) {
    return { state, ok: false, message: 'Filing a formal Last Will & Testament requires Age 18+.' };
  }
  const dl = ensureDeepLifeState(state);
  const labelMap: Record<WillDirectiveId, string> = {
    primary_heir: 'Primary Heir (100% Estate)',
    equal_children: 'Equal Split Among Living Children',
    spouse_and_heirs: '50% Spouse / 50% Heirs',
    galactic_charity: 'Galactic Relief Endowment (Charity)',
  };
  const mappedPlan =
    directive === 'primary_heir'
      ? 'eldest_heir_vault'
      : directive === 'galactic_charity'
        ? 'charitable_relief'
        : 'balanced_family';
  const updated: CharacterState = {
    ...state,
    deepLife: {
      ...dl,
      willDirective: directive,
      willFiled: true,
    },
    everydayExpanded: state.everydayExpanded
      ? {
          ...state.everydayExpanded,
          estateWillPlan: mappedPlan,
        }
      : undefined,
    chronicle: appendChronicle(
      state,
      'finance',
      `Updated notarized Last Will & Testament directive: ${labelMap[directive]}.`
    ),
  };
  return {
    state: updated,
    ok: true,
    message: `Will updated: ${labelMap[directive]}.`,
  };
}
