import type { CharacterState, WillDirectiveId } from '../types';
import { CATALOG, MIN_EPITHET_AGE, appendChronicle, ensureDeepLifeState } from './profile';
import { syncDeepLifeMilestones } from './achievements';
import { lifeDecisionBusy } from '../lifeAvailability';
import { creditMoney,creditRoute,MAX_CREDIT_CASH } from '../creditBook';

type InsuranceId='medbay_life'|'starship_hull'|'property_siege';
export interface InsurancePlanQuote {
  owner:string;route:string;year:number;planId:InsuranceId;active:boolean;action:'enroll'|'cancel';
  premium:number;openingCredits:number;closingCredits:number;eligible:boolean;reason:string|null;signature:string;
}
/** Only the medical plan has an actual claim consumer in the current engine.
 * Older unsupported policies retain their record for cancellation, not billing. */
function insuranceImplemented(id:InsuranceId){return id==='medbay_life';}
export function getInsurancePlanQuote(state:CharacterState,planId:InsuranceId):InsurancePlanQuote{
  const dl=ensureDeepLifeState(state),plan=CATALOG.insurancePlans.find(p=>p.id===planId);
  const active=dl.activeInsuranceIds.includes(planId),premium=active?0:plan?.annualPremium??0;
  const reason=!plan?'Insurance plan not found.':!state.alive?'Character is deceased.':
    lifeDecisionBusy(state)||state.pendingProceduralEvent?'Resolve the current mandatory decision before changing coverage.':
    state.age<MIN_EPITHET_AGE?'Insurance changes require Age 18+.':
    !Number.isFinite(state.credits)||Math.abs(state.credits)>MAX_CREDIT_CASH?'Invalid household balance.':
    !active&&!insuranceImplemented(planId)?'This coverage does not yet settle actual claims; no premium can be purchased.':
    !active&&state.credits<premium?`Need ${premium.toLocaleString()} credits for initial ${plan.name} premium.`:null;
  return {owner:state.id,route:creditRoute(state),year:state.currentYear,planId,active,action:active?'cancel':'enroll',premium,
    openingCredits:creditMoney(state.credits),closingCredits:creditMoney(state.credits-premium),eligible:!reason,reason,
    signature:JSON.stringify([state.credits,state.age,state.alive,!!state.prison,lifeDecisionBusy(state),!!state.pendingProceduralEvent,[...new Set(dl.activeInsuranceIds)].sort()])};
}


export function toggleInsurancePlan(
  state: CharacterState,
  planId: InsuranceId,
  expected?:InsurancePlanQuote
): { state: CharacterState; ok: boolean; message: string } {
  const q=getInsurancePlanQuote(state,planId),dl=ensureDeepLifeState(state),plan=CATALOG.insurancePlans.find(p=>p.id===planId);
  if(!q.eligible||!plan||expected&&JSON.stringify(expected)!==JSON.stringify(q))return {state,ok:false,message:q.reason??'Insurance terms changed. Review the current quote.'};
  const remaining=[...new Set(dl.activeInsuranceIds)].filter(id=>id!==planId);
  if(q.active)return {state:{...state,deepLife:{...dl,activeInsuranceIds:remaining}},ok:true,message:`Cancelled ${plan.name}. No refund or new charge.`};
  let updated:CharacterState={...state,credits:q.closingCredits,deepLife:{...dl,activeInsuranceIds:[...remaining,planId]},
    chronicle:appendChronicle(state,'finance',`Enrolled in ${plan.name} (${plan.annualPremium.toLocaleString()} cr/yr). ${plan.coverageSummary}`)};
  updated=syncDeepLifeMilestones(updated);
  return {state:updated,ok:true,message:`Active: ${plan.name}.`};
}

export function getAnnualInsurancePremiumTotal(state: CharacterState): number {
  if(!state.alive||state.age<MIN_EPITHET_AGE)return 0;
  const dl=ensureDeepLifeState(state);
  return [...new Set(dl.activeInsuranceIds)].filter(insuranceImplemented).reduce((sum,id)=>
    sum+(CATALOG.insurancePlans.find(p=>p.id===id)?.annualPremium??0),0);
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
