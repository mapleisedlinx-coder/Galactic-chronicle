import { custodyAfterDivorce, divorceSettlementQuote } from '../familyRealism';
import { romanceReady } from '../people/personality';
import { afterInteraction, remember } from '../sharedLife';
import { clampInteger as clamp } from '../limits';
import type { CharacterState, ChildUpbringingRecord } from '../types';
import { generateInLawsForSpouse } from '../livingGalaxyOverhaul';
import { MIN_EPITHET_AGE, appendChronicle, ensureDeepLifeState } from './profile';
import { syncDeepLifeMilestones } from './achievements';
import {
  isLivingSpouseRelationship,
  isAdultCompanion,
  isKinIneligibleForRomance,
  getActiveLivingSpouse, physicalMeetingLock,
} from './relationships';

/** Deep Romance & Family Actions */
export function proposeWithVows(
  state: CharacterState,
  partnerId: string,
  withPrenup: boolean
): { state: CharacterState; ok: boolean; message: string } {
  if (state.age < MIN_EPITHET_AGE) {
    return { state, ok: false, message: 'Marriage proposals and prenuptial contracts require Age 18+.' };
  }
  if (!state.alive || state.prison) {
    return { state, ok: false, message: 'Cannot propose marriage right now.' };
  }
  const dl = ensureDeepLifeState(state);
  const partner = state.relationships.find((r) => r.id === partnerId && r.alive !== false);
  if (!partner) return { state, ok: false, message: 'Partner not found.' };
  if (!isAdultCompanion(partner)) {
    return { state, ok: false, message: 'Select an available adult companion.' };
  }
  if (isKinIneligibleForRomance(partner)) {
    return { state, ok: false, message: 'Cannot propose marriage to immediate family or in-laws.' };
  }
  const meetingLock = physicalMeetingLock(state,partner);
  if (meetingLock) return {state,ok:false,message:meetingLock};
  if (!romanceReady(state,partner)) return {state,ok:false,message:partner.name+' is not available for a proposal.'};
  if (isLivingSpouseRelationship(partner)) {
    return { state, ok: false, message: `You are already married to ${partner.name}.` };
  }
  const existingPartner=state.relationships.find(r=>r.id!==partner.id&&r.alive!==false&&r.role==='Partner');
  if(existingPartner)return {state,ok:false,message:'Resolve your existing relationship with '+existingPartner.name+' before proposing.'};
  const existingSpouse = getActiveLivingSpouse(state);
  if (existingSpouse && existingSpouse.id !== partnerId) {
    return {
      state,
      ok: false,
      message: `You are already married to ${existingSpouse.name}. File for divorce first before proposing again.`,
    };
  }
  if (partner.affinity < 55) {
    return { state, ok: false, message: `Build affinity with ${partner.name} to 55+ before proposing.` };
  }
  const ringCost = withPrenup ? 650 : 400;
  if (state.credits < ringCost) {
    return { state, ok: false, message: `Requires ${ringCost.toLocaleString()} credits for ceremonial band & registry.` };
  }

  const nextRels = state.relationships.map((r) =>
    r.id === partnerId
      ? afterInteraction(state, {
          ...r,
          role: 'Spouse',
          married: true,
          alive: true,
          affinity: clamp(r.affinity + (withPrenup ? 6 : 12), 0, 100),
        }, 'wedding', 'You exchanged vows.')
      : r
  );
  const weddedSpouse = nextRels.find((r) => r.id === partnerId);
  if (weddedSpouse) {
    const inLaws = generateInLawsForSpouse({ ...state, relationships: nextRels }, weddedSpouse);
    if (inLaws.length > 0) {
      nextRels.push(...inLaws);
    }
  }

  let updated: CharacterState = {
    ...state,
    credits: state.credits - ringCost,
    spouseCareer: null,
    familyFinance: undefined,
    stats: {
      ...state.stats,
      morale: clamp(state.stats.morale + 10, 0, 100),
    },
    relationships: nextRels,
    deepLife: {
      ...dl,
      prenupSigned: withPrenup,
      stress: clamp(dl.stress - 10, 0, 100),
    },
    chronicle: appendChronicle(
      state,
      'family',
      `Proposed and wed ${partner.name}${withPrenup ? ' with a registered Galactic Asset Prenuptial Agreement' : ' in an open-hearted vows ceremony'}.`
    ),
  };
  updated = syncDeepLifeMilestones(updated);
  return {
    state: updated,
    ok: true,
    message: `Married ${partner.name}${withPrenup ? ' (Prenup registered)' : ''}!`,
  };
}

export function divorceSpouse(
  state: CharacterState,
  spouseId: string
): { state: CharacterState; ok: boolean; message: string } {
  if (state.age < MIN_EPITHET_AGE) return { state, ok: false, message: 'Divorce proceedings require Age 18+.' };
  if (!state.alive || state.prison) return { state, ok: false, message: 'Unavailable right now.' };
  const dl = ensureDeepLifeState(state);
  const spouse = state.relationships.find(
    (r) => r.id === spouseId && isLivingSpouseRelationship(r)
  );
  if (!spouse) return { state, ok: false, message: 'No active spouse found.' };

  const settlement = divorceSettlementQuote(state);
  const nextRels = state.relationships.map((r) =>
    r.id === spouseId
      ? afterInteraction(state, { ...r, role: 'Former Spouse', married: false, alive: true,
          affinity: clamp(r.affinity - 45, 5, 100) }, 'breakup', 'You finalised your divorce.')
      : r
  );

  let updated: CharacterState = {
    ...state,
    credits: state.credits - settlement,
    spouseCareer: null,
    familyFinance: undefined,
    dailyLife: state.dailyLife?.roommateRelationshipId===spouseId?{...state.dailyLife,roommateRelationshipId:null}:state.dailyLife,
    stats: {
      ...state.stats,
      morale: clamp(state.stats.morale - 12, 0, 100),
    },
    relationships: custodyAfterDivorce(state,nextRels,spouseId),
    deepLife: {
      ...dl,
      prenupSigned: false,
      divorceCount: dl.divorceCount + 1,
      stress: clamp(dl.stress + 18, 0, 100),
      traumaNote: `Divorce proceedings with ${spouse.name}`,
    },
    chronicle: appendChronicle(
      state,
      'family',
      `Finalized separation and divorce from ${spouse.name} (${dl.prenupSigned ? 'prenup limited' : 'court set'} settlement at ${settlement.toLocaleString()} cr).`
    ),
  };
  updated = syncDeepLifeMilestones(updated);
  return {
    state: updated,
    ok: true,
    message: `Divorced ${spouse.name}. Settlement: ${settlement.toLocaleString()} cr. ${updated.relationships.some(r=>r.custody?.coParentId===spouseId)? "Shared custody begins; review arrangements in Life journey.":""}`,
  };
}

const CHILD_TRAIT_BY_FOCUS: Record<ChildUpbringingRecord['focus'], { trait: string; cost: number; log: string }> = {
  academy: {
    trait: 'Scholarly Prodigy',
    cost: 420,
    log: 'enrolled them in Core-grade astrogation and history seminars',
  },
  trade: {
    trait: 'Resourceful Spacer',
    cost: 220,
    log: 'taught them engine diagnostics, bartering, and starport street-smarts',
  },
  force_watch: {
    trait: 'Quietly Attuned',
    cost: 150,
    log: 'guided mindful breathing and quiet Force-sensitivity assessments',
  },
  compassion: {
    trait: 'Warm Diplomat',
    cost: 120,
    log: 'spent evenings listening to their dreams and modeling steady empathy',
  },
  martial: {
    trait: 'Resolute Defender',
    cost: 260,
    log: 'trained self-defense discipline and calm composure under pressure',
  },
};

export function guideChildUpbringing(
  state: CharacterState,
  childId: string,
  focus: ChildUpbringingRecord['focus']
): { state: CharacterState; ok: boolean; message: string } {
  const dl = ensureDeepLifeState(state);
  const child = state.relationships.find(
    (r) => r.id === childId && r.alive !== false && (r.isChild || /child|son|daughter|heir/i.test(r.role))
  );
  if (!child) return { state, ok: false, message: 'Living child not found.' };

  const prev = dl.childFocusById[childId];
  if (prev && prev.lastGuidedYear === state.currentYear) {
    return { state, ok: false, message: `Already guided ${child.name}'s upbringing this year.` };
  }

  const spec = CHILD_TRAIT_BY_FOCUS[focus];
  if (state.credits < spec.cost) {
    return { state, ok: false, message: `Requires ${spec.cost.toLocaleString()} credits.` };
  }

  const nextRecord: ChildUpbringingRecord = {
    childId,
    focus,
    personalityTrait: spec.trait,
    lastGuidedYear: state.currentYear,
    sessionsCount: (prev?.sessionsCount ?? 0) + 1,
  };

  let updated: CharacterState = {
    ...state,
    credits: state.credits - spec.cost,
    stats: {
      ...state.stats,
      morale: clamp(state.stats.morale + 5, 0, 100),
      charisma: clamp(state.stats.charisma + 1, 0, 100),
    },
    relationships: state.relationships.map((r) =>
      r.id === childId ? remember(state, { ...r, affinity: clamp(r.affinity + 10, 0, 100) },
        `You helped ${child.name} develop the ${spec.trait} trait.`) : r
    ),
    deepLife: {
      ...dl,
      stress: clamp(dl.stress - 5, 0, 100),
      childFocusById: {
        ...dl.childFocusById,
        [childId]: nextRecord,
      },
    },
    chronicle: appendChronicle(
      state,
      'family',
      `Guided ${child.name}: ${spec.log}. They are growing into a ${spec.trait}.`
    ),
  };
  updated = syncDeepLifeMilestones(updated);
  return {
    state: updated,
    ok: true,
    message: `${child.name} is shaping into a ${spec.trait} (+10 closeness).`,
  };
}

export function careForAgingParentOrSibling(
  state: CharacterState,
  relativeId: string,
  mode: 'care_parent' | 'reconcile_sibling'
): { state: CharacterState; ok: boolean; message: string } {
  const dl = ensureDeepLifeState(state);
  const rel = state.relationships.find((r) => r.id === relativeId && r.alive !== false);
  if (!rel) return { state, ok: false, message: 'Family member not found.' };
  if (dl.lastFamilyActionYear === state.currentYear) {
    return { state, ok: false, message: 'You already dedicated a major family visit this year.' };
  }
  const cost = mode === 'care_parent' ? 350 : 120;
  if (state.credits < cost) {
    return { state, ok: false, message: `Requires ${cost.toLocaleString()} credits.` };
  }

  const text =
    mode === 'care_parent'
      ? `Arranged private med-droid checkups and spent unhurried evenings caring for ${rel.name} (${rel.role}).`
      : `Sat down with ${rel.name} (${rel.role}) to settle old rivalries and strengthen your family bond.`;

  let updated: CharacterState = {
    ...state,
    credits: state.credits - cost,
    stats: {
      ...state.stats,
      morale: clamp(state.stats.morale + 7, 0, 100),
      charisma: clamp(state.stats.charisma + 2, 0, 100),
    },
    relationships: state.relationships.map((r) =>
      r.id === relativeId ? remember(state, { ...r, affinity: clamp(r.affinity + 14, 0, 100) }, text) : r
    ),
    deepLife: {
      ...dl,
      stress: clamp(dl.stress - 8, 0, 100),
      parentCareCount: dl.parentCareCount + (mode === 'care_parent' ? 1 : 0),
      siblingReconcileCount: dl.siblingReconcileCount + (mode === 'reconcile_sibling' ? 1 : 0),
      lastFamilyActionYear: state.currentYear,
    },
    chronicle: appendChronicle(state, 'family', text),
  };
  updated = syncDeepLifeMilestones(updated);
  return { state: updated, ok: true, message: text };
}
