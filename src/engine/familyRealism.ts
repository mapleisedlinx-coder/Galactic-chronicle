import type { CharacterState as Life, GameCatalog, RelationshipRecord } from './types';
import type { Story } from './lifeStories';
import { clamp, isChildRelationship } from './enginePrimitives';
import { makeChronicle, prependChronicle } from './chronicle/entries';
import { lifeDecisionBusy } from './lifeAvailability';
import { isLivingSpouseRelationship, isAdultCompanion } from './personal/relationships';
import { documentedHouseholdHome } from './propertyIntegrity';
import { quoteHouseholdPassage } from './simulation/passengerQuote';
import { historyFor } from './sharedLife';
import { recordPersonInteraction,identityFor,bondFor,personalBoundaryFor } from './people/personality';

export type CustodyPlan = 'primary' | 'shared' | 'other';
export type FinancePlan = 'pooled' | 'shared_expenses' | 'separate';
export type FamilyFinance = { spouseId:string; plan:FinancePlan; agreedYear:number };
export type ChildCustody = { coParentId:string; plan:CustodyPlan; agreedYear:number; reviewed?:boolean };
export const financePlans: Record<FinancePlan,{label:string; fraction:number; detail:string}> = {
  pooled:{label:'Pool household income',fraction:1,detail:'100% of spouse earnings join household funds'},
  shared_expenses:{label:'Split household expenses',fraction:.65,detail:'65% of spouse earnings join household funds; spouse keeps the rest'},
  separate:{label:'Keep finances separate',fraction:.25,detail:'25% of spouse earnings join household funds; spouse keeps the rest'},
};
export const custodyPlans:Record<CustodyPlan,{label:string; support:number; detail:string}> = {
  primary:{label:'Child lives primarily with you',support:480,detail:'480 cr/year in basic care; co-parent stays in contact; closer family bond'},
  shared:{label:'Share care and school holidays',support:180,detail:'You share care and contribute 180 cr/year'},
  other:{label:'Child lives primarily with co-parent',support:360,detail:'You pay 360 cr/year and keep in touch'},
};
const enabled=(s:Life)=>s.alive&&!s.prison&&s.age>=18&&s.sandboxRules?.challenge==null;
const unique=(s:Life,r:RelationshipRecord)=>s.relationships.filter(p=>p.id===r.id).length===1&&s.relationships.filter(p=>identityFor(p).key===identityFor(r).key).length===1;
const child=(r:RelationshipRecord)=>r.alive!==false&&isChildRelationship(r)&&(r.age??18)<18;
const former=(r:RelationshipRecord)=>!r.married&&['Former Spouse','Former Partner','Ex-Spouse'].includes(r.role)&&r.alive!==false;
function log(s:Life,title:string,body:string):Life{
  return {...s,chronicle:prependChronicle(makeChronicle(s,'family_realism','life',title,body),s.chronicle)};
}
export function divorceSettlementQuote(s:Life):number {
  return Math.round(Math.max(0,s.credits)*(s.deepLife?.prenupSigned?0.1:0.35));
}
export function financeQuote(s:Life): {spouse:RelationshipRecord;plan:FinancePlan;fraction:number}|undefined {
  const spouse=s.relationships.find(r=>isLivingSpouseRelationship(r)&&isAdultCompanion(r));
  if(!spouse)return;
  const p=s.familyFinance?.spouseId===spouse.id?s.familyFinance.plan:'pooled';
  const plan=Object.hasOwn(financePlans,p)?p:'pooled';
  return {spouse,plan,fraction:financePlans[plan].fraction};
}
export function setFamilyFinance(s:Life,plan:FinancePlan):Life{
  const q=financeQuote(s);
  if(!enabled(s)||lifeDecisionBusy(s)||!q||!Object.hasOwn(financePlans,plan)||s.familyFinance?.spouseId===q.spouse.id&&s.familyFinance.agreedYear===s.currentYear)return s;
  if(q.spouse.affinity<40)return s;
  return log({...s,relationships:s.relationships.map(r=>r.id===q.spouse.id?recordPersonInteraction(s,r,'support','You and '+r.name+' agreed on '+financePlans[plan].label.toLowerCase()+'.'):r),familyFinance:{spouseId:q.spouse.id,plan,agreedYear:s.currentYear}},'Household agreement with '+q.spouse.name,financePlans[plan].detail+'. This agreement remains until reviewed together.');
}
export function readFamilyFinance(raw:unknown,year:number):FamilyFinance|undefined {
  const f=raw as FamilyFinance|undefined;
  if(f&&typeof f.spouseId==='string'&&Object.hasOwn(financePlans,f.plan)&&Number.isSafeInteger(f.agreedYear)&&f.agreedYear<=year)return f;
}
export function readChildCustody(raw:unknown,year:number):ChildCustody|undefined{
  const r=raw as ChildCustody|undefined;
  if(r&&typeof r.coParentId==='string'&&Object.hasOwn(custodyPlans,r.plan)&&Number.isSafeInteger(r.agreedYear)&&r.agreedYear<=year)return {...r,reviewed:!!r.reviewed};
}
export function custodyAfterDivorce(before:Life,rels:RelationshipRecord[],spouseId:string,linkedOnly=false):RelationshipRecord[]{
  // An old unlinked minor is not automatically someone else's child once a
  // previous co-parent has been recorded. Newly born/adopted children have IDs.
  return rels.map(r=>child(r)&&((!linkedOnly&&r.coParentId===undefined)||r.coParentId===spouseId)&&!r.custody
    ? {...r,coParentId:spouseId,custody:{coParentId:spouseId,plan:'shared',agreedYear:before.currentYear,reviewed:false}}:r);
}
export function custodySupportQuote(s:Life){
  const items=enabled(s)?s.relationships.filter(r=>child(r)&&unique(s,r)&&r.custody&&s.relationships.some(p=>p.id===r.custody?.coParentId&&former(p)&&unique(s,p))):[];
  return {children:items,amount:items.reduce((sum,r)=>sum+(custodyPlans[r.custody!.plan]?.support??0),0)};
}
export function custodyPlanQuote(s:Life,childId:string,plan:CustodyPlan,c?:GameCatalog){
 const fail=(reason:string)=>({eligible:false,reason,cost:0,place:undefined as {currentPlanetId:string;currentHomeworld?:string}|undefined,signature:''});
 const kid=custodySupportQuote(s).children.find(r=>r.id===childId),co=s.relationships.find(r=>r.id===kid?.custody?.coParentId);
 if(lifeDecisionBusy(s)||s.pendingProceduralEvent||!kid||!co||!Object.hasOwn(custodyPlans,plan)||kid.custody!.reviewed&&kid.custody!.agreedYear===s.currentYear)return fail('Care arrangements are not available right now.');
 if(!unique(s,kid)||!unique(s,co)||kid.detained||(co.age??0)<18||kid.coParentId&&kid.coParentId!==co.id)return fail('Actual available child and co-parent are not confirmed.');
 if(plan!=='primary'&&co.detained)return fail('Co-parent is detained.');
 if(!co.detained&&(historyFor(s,co).estranged||personalBoundaryFor(s,co)||co.affinity<25||bondFor(s,co).trust<30))return fail('The co-parent is not ready to agree to this change.');
 const target=plan==='other'?co.currentPlanetId:documentedHouseholdHome(s);
 const source=kid.currentPlanetId;
 if(!target||!source)return fail('Both actual child and receiving home worlds must be confirmed.');
 if(source===target)return {eligible:true,reason:'',cost:0,place:undefined as {currentPlanetId:string;currentHomeworld?:string}|undefined,signature:JSON.stringify([s.id,s.timeline?.id??s.id,s.currentYear,s.credits,kid.id,identityFor(kid).key,source,target,co.id,identityFor(co).key,co.affinity,co.detained,kid.custody,plan])};
 if(!c||!c.planets.some(p=>p.id===source)||!c.planets.some(p=>p.id===target))return fail('A current commercial passage quote requires both known worlds.');
 if(plan!=='other'&&s.currentPlanetId!==target)return fail('Return to your registered home before receiving the child.');
 const q=quoteHouseholdPassage(s,c,source,target);
 if(q.lock)return fail(q.lock);
 if(!Number.isFinite(s.credits)||s.credits<q.fare)return fail('Need '+q.fare+' cr for escorted custody passage.');
 return {eligible:true,reason:'',cost:q.fare,place:{currentPlanetId:target,currentHomeworld:c.planets.find(p=>p.id===target)?.name},signature:JSON.stringify([s.id,s.timeline?.id??s.id,s.currentYear,s.credits,kid.id,identityFor(kid).key,source,target,co.id,identityFor(co).key,co.affinity,co.detained,kid.custody,plan,q])};
}
export function setCustodyPlan(s:Life,childId:string,plan:CustodyPlan,c?:GameCatalog,expectedSignature?:string):Life{
 const q=custodyPlanQuote(s,childId,plan,c);
 if(!q.eligible||expectedSignature!==undefined&&expectedSignature!==q.signature)return s;
 const kid=custodySupportQuote(s).children.find(r=>r.id===childId)!,co=s.relationships.find(r=>r.id===kid.custody?.coParentId)!;
 return log({...s,credits:s.credits-q.cost,relationships:s.relationships.map(r=>r===kid?{...r,...q.place,custody:{coParentId:co.id,plan,agreedYear:s.currentYear,reviewed:true},affinity:clamp(r.affinity+(plan==='primary'?5:plan==='shared'?4:2),0,100)}:r)},'Custody agreement for '+kid.name,custodyPlans[plan].detail+'. '+(q.cost?'Escorted commercial passage paid '+q.cost+' cr. ':'No physical relocation. ')+'Support ends when the child becomes an adult or the co-parent dies.');
}
export function tickFamilyRealism(before:Life,end:Life,_c?:GameCatalog):Life {
  if(end.currentYear<=before.currentYear||!end.alive||end.familyLastSettledYear===end.currentYear)return end;
  const supported=new Set(end.prison?[]:custodySupportQuote(before).children.map(r=>r.id));
  const resolved:string[]=[], removedFromDetention:string[]=[];
  const relationships=end.relationships.map(r=>{
    const order=r.custody;
    if(!order)return r;
    const co=end.relationships.find(p=>p.id===order.coParentId);
    const minor=child(r);
    if(!minor||!co||!former(co)){
      // Never move an adult or move a minor into a detained player's cell.
      // Keep a placement marker for an imprisoned surviving parent until release.
      if(minor&&end.prison&&order.plan==='other')return r;
      resolved.push(r.name);
      return {...r,custody:undefined};
    }
    if(co.detained&&!end.prison&&order.plan!=='primary'){
      removedFromDetention.push(r.name);
      return {...r,custody:{...order,plan:'primary' as const,agreedYear:end.currentYear,reviewed:false}};
    }
    if(!supported.has(r.id))return r;
    return {...r,affinity:clamp(r.affinity+(order.plan==='other'?1:order.plan==='primary'?3:2),0,100)};
  });
  let next:Life={...end,familyLastSettledYear:end.currentYear,relationships};
  if(resolved.length)next=log(next,'Custody agreement concluded',resolved.join(', ')+' no longer require a separate custody arrangement. Their physical location has not changed.');
  if(removedFromDetention.length)next=log(next,'Custody changed for safety',removedFromDetention.join(', ')+' now have primary care assigned to you because their co-parent is detained. Actual commercial passage is still required if they live on another world; new care costs apply next year.');
  return next;
}
export function familyRealismStories(s:Life,c:GameCatalog):Story[]{
  if(!enabled(s)||lifeDecisionBusy(s))return [];
  const out:Story[]=[];
  const finance=financeQuote(s);
  if(finance&&finance.spouse.affinity>=40&&(!s.familyFinance||s.familyFinance.spouseId!==finance.spouse.id||s.currentYear-s.familyFinance.agreedYear>=3)&&s.familyFinance?.agreedYear!==s.currentYear){
    out.push({id:'household-finance',title:'A budget with '+finance.spouse.name,text:'Your spouse has their own career and needs. Decide how much of their pay is available for shared expenses.',priority:3,choices:Object.entries(financePlans).map(([id,p])=>({id,label:p.label,detail:p.detail,run:()=>setFamilyFinance(s,id as FinancePlan)}))});
  }
  for(const kid of custodySupportQuote(s).children.filter(r=>!r.custody!.reviewed||s.currentYear-r.custody!.agreedYear>=3)) {
    const co=s.relationships.find(r=>r.id===kid.custody!.coParentId)!;
    out.push({id:'household-custody-'+kid.id,title:'Care arrangements for '+kid.name,text:'You and '+co.name+' need a stable home and support arrangement for '+kid.name+'.',priority:2,choices:Object.entries(custodyPlans).map(([id,p])=>{const q=custodyPlanQuote(s,kid.id,id as CustodyPlan,c);return {id,label:p.label,detail:p.detail+(q.cost?' · '+q.cost+' cr escorted passage':''),lock:q.reason||undefined,run:(latest=s)=>latest.id===s.id&&latest.timeline?.id===s.timeline?.id&&latest.currentYear===s.currentYear&&custodyPlanQuote(latest,kid.id,id as CustodyPlan,c).signature===q.signature?setCustodyPlan(latest,kid.id,id as CustodyPlan,c,q.signature):latest};})});
  }
  return out;
}
