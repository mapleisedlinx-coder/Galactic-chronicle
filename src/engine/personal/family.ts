import { custodyAfterDivorce, divorceSettlementQuote } from '../familyRealism';
import { romanceReady,identityFor,bondFor,personalBoundaryFor,repairNeedsSpace,rememberPersonalBoundary,recordPersonInteraction } from '../people/personality';
import { lifeDecisionBusy } from '../lifeAvailability';
import { hasActionPoints,spendActionPoint } from '../actionPoints';
import { knownPropertyPlanet } from '../propertyIntegrity';
import { afterInteraction, remember,historyFor } from '../sharedLife';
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

export function divorceRecoveryQuote(state:CharacterState,spouseId:string){
 const spouse=state.relationships.find(r=>r.id===spouseId&&isLivingSpouseRelationship(r));
 const cost=divorceSettlementQuote(state);
 const lock=state.age<MIN_EPITHET_AGE?'Divorce proceedings require Age 18+.':lifeDecisionBusy(state)||state.pendingProceduralEvent?'Resolve the current decision first.':!spouse||state.relationships.filter(r=>r.id===spouse.id||identityFor(r).key===identityFor(spouse).key).length!==1?'No unique active spouse found.':undefined;
 return {cost,lock,signature:lock||!spouse?'':JSON.stringify([state.id,state.timeline?.id??state.id,state.currentYear,state.credits,spouse.id,identityFor(spouse).key,spouse.affinity,state.deepLife?.prenupSigned])};
}
export function divorceSpouse(state:CharacterState,spouseId:string,expectedSignature?:string):{state:CharacterState;ok:boolean;message:string}{
 const q=divorceRecoveryQuote(state,spouseId);
 if(q.lock||expectedSignature!==undefined&&expectedSignature!==q.signature)return {state,ok:false,message:q.lock??'This divorce settlement quote changed.'};
 const spouse=state.relationships.find(r=>r.id===spouseId&&isLivingSpouseRelationship(r))!;
 const dl=ensureDeepLifeState(state),settlement=q.cost;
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

export type FamilyRecoveryMode='care_parent'|'reconcile_sibling'|'check_parent'|'listen_sibling';
const familyRecoveryAP='family-recovery';
export function familyRecoveryQuote(state:CharacterState,relativeId:string,mode:FamilyRecoveryMode){
 const paid=mode==='care_parent'||mode==='reconcile_sibling',parent=mode==='care_parent'||mode==='check_parent';
 const cost=paid?(parent?350:120):0;
 const fail=(lock:string)=>({lock,cost,ap:1,signature:'',description:lock,refused:false});
 if(!['care_parent','reconcile_sibling','check_parent','listen_sibling'].includes(mode)||state.age<18||state.sandboxRules?.challenge!=null||lifeDecisionBusy(state)||state.pendingProceduralEvent)return fail('Resolve current decisions; adult family care only.');
 const rel=state.relationships.find(r=>r.id===relativeId);
 if(!rel||rel.id===state.id||rel.alive===false||rel.detained||(rel.age??0)<18||state.relationships.filter(r=>r.id===rel.id||identityFor(r).key===identityFor(rel).key).length!==1)return fail('One available adult relative must be confirmed.');
 if(!(parent?/^(parent|mother|father|guardian)$/i:/^(sibling|brother|sister)$/i).test(rel.role))return fail('Choose the actual relative for this type of support.');
 if(!state.currentPlanetId||!knownPropertyPlanet(state.currentPlanetId)||rel.currentPlanetId!==state.currentPlanetId)return fail('Meet on the same known world first.');
 const dl=ensureDeepLifeState(state),bond=bondFor(state,rel);
 if(dl.lastFamilyActionYear===state.currentYear||state.annualApLedger?.actionUsage?.[familyRecoveryAP])return fail('Your major family support action is already recorded this year.');
 if(personalBoundaryFor(state,rel))return fail('Respect their requested personal space.');
 const refused=repairNeedsSpace(state,rel)||rel.affinity<25||bond.trust<30;
 const ap=refused?0:1,charge=refused?0:cost;
 const signature=JSON.stringify([state.id,state.timeline?.id??state.id,state.currentYear,state.age,state.currentPlanetId,relativeId,identityFor(rel).key,rel.role,rel.affinity,bond.trust,bond.grievance,historyFor(state,rel).estranged,mode,state.credits,state.actionsRemaining]);
 const description=refused?'They are not ready for a visit or repair. Respect their request for space; no money or AP is spent.':parent?paid?'Arrange a willing parent’s checkup and spend time together. A little support, not an instant cure.':'Spend time listening to your parent without buying care.':paid?'Offer a small practical gesture and talk about the strain. Forgiveness is not guaranteed.':'Listen to your sibling without gifts or promises; rebuild trust gradually.';
 return {lock:ap&&!hasActionPoints(state)?'Needs 1 AP':charge>0&&state.credits<charge?'Needs '+charge+' cr':undefined,cost:charge,ap,signature,description,refused};
}
export function careForAgingParentOrSibling(state:CharacterState,relativeId:string,mode:FamilyRecoveryMode,expectedSignature?:string):{state:CharacterState;ok:boolean;message:string}{
 const q=familyRecoveryQuote(state,relativeId,mode);
 if(q.lock||expectedSignature!==undefined&&expectedSignature!==q.signature)return {state,ok:false,message:q.lock??'This family support offer has changed.'};
 const rel=state.relationships.find(r=>r.id===relativeId)!,dl=ensureDeepLifeState(state);
 const ap=spendActionPoint(state,familyRecoveryAP,q.ap);
 if(!ap.allowed)return {state,ok:false,message:ap.message};
 const parent=mode==='care_parent'||mode==='check_parent',paid=q.cost>0;
 const text=q.refused?rel.name+' asked for space. You respected their decision without spending credits or AP.':parent?(paid?'Arranged a checkup with '+rel.name+'’s agreement and spent time together.':'Listened to '+rel.name+' and offered time together without paying for care.'):(paid?'Made a small practical gesture and discussed the strain with '+rel.name+'.':'Listened to '+rel.name+' without pressuring them to forgive.')+' Repair takes time.';
 const next=state.relationships.map(r=>r!==rel?r:q.refused?rememberPersonalBoundary(state,r,'contact',text):remember(state,recordPersonInteraction(state,{...r,affinity:clamp(r.affinity+(paid?5:3),0,100)},parent?'support':'repair',text),text));
 const result={...ap.state,credits:state.credits-q.cost,relationships:next,
 stats:{...state.stats,morale:clamp(state.stats.morale+(q.refused?0:paid?3:2),0,100)},
 deepLife:{...dl,lastFamilyActionYear:state.currentYear,stress:clamp(dl.stress-(q.refused?0:paid?4:2),0,100),parentCareCount:dl.parentCareCount+Number(parent&&paid),siblingReconcileCount:dl.siblingReconcileCount+Number(!parent&&!q.refused)},chronicle:appendChronicle(state,'family',text)};
 return {state:syncDeepLifeMilestones(result),ok:true,message:text};
}
