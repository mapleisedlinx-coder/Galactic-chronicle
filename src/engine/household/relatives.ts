import type { RngFn } from '../enginePrimitives';
import { clampRange as clamp } from '../limits';
import type { CharacterState, OwnedPetRecord, RelationshipRecord } from '../types';
import { OVERHAUL_CATALOG, appendChronicle, ensureLivingOverhaulState } from './state';
import {lifeDecisionBusy} from '../lifeAvailability';
import {knownPropertyPlanet} from '../propertyIntegrity';
import {identityFor,personalBoundaryFor} from '../people/personality';
import {historyFor,isParent} from '../sharedLife';
import {activePredecessorDetention} from '../dynasty/predecessorDetention';

// ============================================================================
// 1. FAMILY & LIVING NPC AUTONOMY (SPEND TIME ALL, IN-LAWS, ACADEMIES, CRISES)
// ============================================================================

export function familyGatheringQuote(state:CharacterState){
 const ids=new Map<string,number>(),keys=new Map<string,number>();
 for(const r of state.relationships){const key=identityFor(r).key;ids.set(r.id,(ids.get(r.id)??0)+1);keys.set(key,(keys.get(key)??0)+1);}
 const contacts=state.relationships.filter(r=>r.alive!==false&&!r.detained&&r.currentPlanetId===state.currentPlanetId&&knownPropertyPlanet(state.currentPlanetId)&&ids.get(r.id)===1&&keys.get(identityFor(r).key)===1&&!historyFor(state,r).estranged&&!personalBoundaryFor(state,r));
 const alreadySpent=ensureLivingOverhaulState(state).lastSpendTimeAllYear===state.currentYear;
 const lock=lifeDecisionBusy(state)||state.pendingProceduralEvent||state.sandboxRules?.challenge!=null?'Finish the current decision or travel first.':alreadySpent?'Already held a family and friends gathering this year.':!contacts.length?'No available local contacts to gather with.':state.age<6&&!contacts.some(r=>isParent(r)&&(r.age??0)>=18)?'An actual local caregiver must arrange this childhood gathering.':'';
 return {contacts,alreadySpent,lock};
}
export function spendTimeWithAllRelatives(
 state:CharacterState
):{state:CharacterState;ok:boolean;message:string}{
 const q=familyGatheringQuote(state);if(q.lock)return {state,ok:false,message:q.lock};
 const living=q.contacts,ovh=ensureLivingOverhaulState(state);
 const nextRels=state.relationships.map(r=>living.includes(r)?{...r,affinity:clamp(r.affinity+8,0,100)}:r);
  const moraleGain = Math.min(12, 4 + living.length);
  const message = `Spent quality time with ${living.length} available local relatives and friends (+8 affinity each, +${moraleGain} Morale).`;

  return {
    ok: true,
    message,
    state: {
      ...state,
      relationships: nextRels,
      stats: {
        ...state.stats,
        morale: clamp(state.stats.morale + moraleGain, 0, 100),
      },
      livingOverhaul: {
        ...ovh,
        lastSpendTimeAllYear: state.currentYear,
      },
      chronicle: appendChronicle(state, 'Family & Circle Gathering', message, 'life'),
    },
  };
}

export function enrollChildInAcademy(
  state: CharacterState,
  childId: string,
  academyId: string
): { state: CharacterState; ok: boolean; message: string } {
  const child = state.relationships.find((r) => r.id === childId && r.isChild && r.alive !== false);
  if (!child) return { state, ok: false, message: 'Living child not found.' };
  const academy = OVERHAUL_CATALOG.childAcademies.find((a) => a.id === academyId);
  if (!academy) return { state, ok: false, message: 'Academy program not found.' };

  const childAge = child.age ?? 0;
  if (childAge < academy.minAge || childAge > academy.maxAge) {
    return {
      state,
      ok: false,
      message: `${child.name} must be age ${academy.minAge}–${academy.maxAge} to enroll in ${academy.name}.`,
    };
  }
  if (academy.requiresForceSensitive && !child.forceSensitive && !state.forceSensitive) {
    return {
      state,
      ok: false,
      message: `${academy.name} requires Force sensitivity.`,
    };
  }
  if (state.credits < academy.annualCost) {
    return {
      state,
      ok: false,
      message: `Need ${academy.annualCost.toLocaleString()} cr tuition for ${academy.name}.`,
    };
  }

  const nextRels = state.relationships.map((r) => {
    if (r.id !== childId) return r;
    const prevBonuses = r.mentorStatBonuses ?? {};
    return {
      ...r,
      academyId: academy.id,
      affinity: clamp(r.affinity + 6, 0, 100),
      mentorStatBonuses: {
        intellect: (prevBonuses.intellect ?? 0) + (academy.statBonuses.intellect ?? 0),
        combat: (prevBonuses.combat ?? 0) + (academy.statBonuses.combat ?? 0),
        charisma: (prevBonuses.charisma ?? 0) + (academy.statBonuses.charisma ?? 0),
        forceLevel: (prevBonuses.forceLevel ?? 0) + (academy.statBonuses.forceLevel ?? 0),
      },
    };
  });

  const message = `Enrolled ${child.name} in ${academy.name} (${academy.perkLabel}) for ${academy.annualCost.toLocaleString()} cr.`;
  return {
    ok: true,
    message,
    state: {
      ...state,
      credits: state.credits - academy.annualCost,
      relationships: nextRels,
      chronicle: appendChronicle(state, `Child Enrolled: ${academy.name}`, message, 'life'),
    },
  };
}

export function resolveNpcLifeCrisis(
  state: CharacterState,
  relId: string,
  action: 'visit' | 'bail' | 'intervention' | 'rehab'
): { state: CharacterState; ok: boolean; message: string } {
  const rel = state.relationships.find((r) => r.id === relId && r.alive !== false);
  if (!rel) return { state, ok: false, message: 'Relative not found.' };

  if (action === 'visit') {
    if (!rel.detained) return { state, ok: false, message: `${rel.name} is not detained.` };
    const nextRels = state.relationships.map((r) =>
      r.id === relId ? { ...r, affinity: clamp(r.affinity + 12, 0, 100) } : r
    );
    const msg = `Visited ${rel.name} at the sector detention block (+12 affinity).`;
    return {
      ok: true,
      message: msg,
      state: {
        ...state,
        relationships: nextRels,
        chronicle: appendChronicle(state, `Detention Visit: ${rel.name}`, msg, 'life'),
      },
    };
  }

  if (action === 'bail') {
    if(activePredecessorDetention(rel,state))return {state,ok:false,message:'The predecessor must complete the recorded sentence; no bail entitlement is documented.'};
    if (!rel.detained) return { state, ok: false, message: `${rel.name} is not detained.` };
    const cost = rel.bailCost ?? 1500;
    if (state.credits < cost) {
      return { state, ok: false, message: `Need ${cost.toLocaleString()} cr to post bail for ${rel.name}.` };
    }
    const nextRels = state.relationships.map((r) =>
      r.id === relId
        ? { ...r, detained: false, detentionReason: undefined, bailCost: undefined, affinity: clamp(r.affinity + 20, 0, 100) }
        : r
    );
    const msg = `Posted ${cost.toLocaleString()} cr bail to free ${rel.name} from detention (+20 affinity).`;
    return {
      ok: true,
      message: msg,
      state: {
        ...state,
        credits: state.credits - cost,
        relationships: nextRels,
        stats: { ...state.stats, morale: clamp(state.stats.morale + 5, 0, 100) },
        chronicle: appendChronicle(state, `Bailed Out ${rel.name}`, msg, 'life'),
      },
    };
  }

  if (action === 'intervention') {
    if (!rel.addiction) return { state, ok: false, message: `${rel.name} is not struggling with an addiction.` };
    const success = (state.stats.charisma ?? 50) + rel.affinity >= 95;
    const nextRels = state.relationships.map((r) =>
      r.id === relId
        ? {
            ...r,
            addiction: success ? null : r.addiction,
            affinity: clamp(r.affinity + (success ? 10 : -5), 0, 100),
          }
        : r
    );
    const msg = success
      ? `Held a heartfelt intervention for ${rel.name} — they overcame ${rel.addiction}!`
      : `Confronted ${rel.name} about ${rel.addiction}, but they refused help (-5 affinity). Med-Rehab may be required.`;
    return {
      ok: true,
      message: msg,
      state: {
        ...state,
        relationships: nextRels,
        chronicle: appendChronicle(state, `Intervention: ${rel.name}`, msg, 'life'),
      },
    };
  }

  // Med-Rehab
  if (!rel.addiction) return { state, ok: false, message: `${rel.name} does not need Med-Rehab.` };
  const rehabCost = 2200;
  if (state.credits < rehabCost) {
    return { state, ok: false, message: `Need ${rehabCost.toLocaleString()} cr for Core Med-Rehab.` };
  }
  const nextRels = state.relationships.map((r) =>
    r.id === relId ? { ...r, addiction: null, affinity: clamp(r.affinity + 18, 0, 100) } : r
  );
  const msg = `Funded Core Med-Rehab (${rehabCost.toLocaleString()} cr) for ${rel.name}, curing their ${rel.addiction} (+18 affinity).`;
  return {
    ok: true,
    message: msg,
    state: {
      ...state,
      credits: state.credits - rehabCost,
      relationships: nextRels,
      stats: { ...state.stats, morale: clamp(state.stats.morale + 6, 0, 100) },
      chronicle: appendChronicle(state, `Med-Rehab Recovery: ${rel.name}`, msg, 'life'),
    },
  };
}

export function generateInLawsForSpouse(
  state: CharacterState,
  spouse: RelationshipRecord,
  rng: RngFn = Math.random
): RelationshipRecord[] {
  const existingInLaws = state.relationships.some((r) => r.isInLaw);
  if (existingInLaws) return [];
  const parts = spouse.name.trim().split(/\s+/);
  const surname = parts.length > 1 ? parts[parts.length - 1] : spouse.name;
  const firsts = OVERHAUL_CATALOG.colleagueFirstNames;
  const motherFirst = firsts[Math.floor(rng() * firsts.length)] ?? 'Lyra';
  const career =
    OVERHAUL_CATALOG.npcAutonomousCareers[
      Math.floor(rng() * OVERHAUL_CATALOG.npcAutonomousCareers.length)
    ] ?? 'Sector Merchant';

  return [
    {
      id: `inlaw_${Date.now().toString(36)}_${Math.floor(rng() * 999)}`,
      name: `${motherFirst} ${surname}`,
      role: 'In-Law',
      relationTitle: 'Parent-in-Law',
      species: spouse.species,
      speciesId: spouse.speciesId,
      affinity: Math.round(42 + rng() * 36),
      age: Math.max(40, (spouse.age ?? state.age) + 24),
      occupation: career,
      alive: true,
      isInLaw: true,
      loreBio: `${spouse.name}'s parent, a proud ${career} keeping a sharp eye on your marriage.`,
    },
  ];
}

// ============================================================================
// 2. CREATURE / PET BREEDING
// ============================================================================

export function breedOwnedPets(
  state: CharacterState,
  petAId: string,
  petBId: string,
  customName?: string
): { state: CharacterState; ok: boolean; message: string; offspring?: OwnedPetRecord } {
  const ovh = ensureLivingOverhaulState(state);
  if (ovh.lastPetBredYear === state.currentYear) {
    return { state, ok: false, message: 'You already bred companions once this year.' };
  }
  const pets = state.ownedPets ?? [];
  const petA = pets.find((p) => p.id === petAId);
  const petB = pets.find((p) => p.id === petBId);
  if (!petA || !petB || petA.id === petB.id) {
    return { state, ok: false, message: 'Select two distinct owned creatures to breed.' };
  }
  if (pets.length >= 6) {
    return { state, ok: false, message: 'Menagerie full (max 6 creatures).' };
  }

  const offspringName =
    customName && customName.trim().length > 0
      ? customName.trim().slice(0, 28)
      : `${petA.name.slice(0, 4)}${petB.name.slice(-4)} Jr.`;
  const offspring: OwnedPetRecord = {
    id: `pet_offspring_${Date.now().toString(36)}`,
    templateId: petA.templateId,
    name: offspringName,
    species: petA.species === petB.species ? petA.species : `${petA.species}-${petB.species} Hybrid`,
    age: 0,
    maxLifespan: Math.max(petA.maxLifespan, petB.maxLifespan) + 2,
    happiness: 85,
    health: 100,
    annualUpkeep: Math.max(120, Math.round((petA.annualUpkeep + petB.annualUpkeep) * 0.45)),
    moraleBonus: Math.max(petA.moraleBonus, petB.moraleBonus) + 1,
    combatBonus: Math.max(petA.combatBonus ?? 0, petB.combatBonus ?? 0),
  };

  const msg = `${petA.name} and ${petB.name} welcomed a newborn ${offspring.species} named ${offspring.name}!`;
  return {
    ok: true,
    message: msg,
    offspring,
    state: {
      ...state,
      ownedPets: [...pets, offspring],
      stats: { ...state.stats, morale: clamp(state.stats.morale + 7, 0, 100) },
      livingOverhaul: {
        ...ovh,
        lastPetBredYear: state.currentYear,
      },
      chronicle: appendChronicle(state, `Newborn Companion: ${offspring.name}`, msg, 'life'),
    },
  };
}
