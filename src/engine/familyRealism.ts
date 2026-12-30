import type { CharacterState as Life, GameCatalog, RelationshipRecord } from './types';
import type { Story } from './lifeStories';
import { clamp, isChildRelationship } from './enginePrimitives';
import { makeChronicle, prependChronicle } from './chronicle/entries';
import { lifeDecisionBusy } from './lifeAvailability';
import { isLivingSpouseRelationship, isAdultCompanion } from './personal/relationships';
import { registeredResidenceId } from './settlements/model';
import { recordPersonInteraction } from './people/personality';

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
  const items=enabled(s)?s.relationships.filter(r=>child(r)&&r.custody&&s.relationships.some(p=>p.id===r.custody?.coParentId&&former(p))):[];
  return {children:items,amount:items.reduce((sum,r)=>sum+(custodyPlans[r.custody!.plan]?.support??0),0)};
}
function parentPlace(s:Life,c?:GameCatalog){
  const id=registeredResidenceId(s)??s.currentPlanetId;
  return {currentPlanetId:id,currentHomeworld:c?.planets.find(p=>p.id===id)?.name??(id===s.currentPlanetId?s.homeworld:undefined)};
}
export function setCustodyPlan(s:Life,childId:string,plan:CustodyPlan,c?:GameCatalog):Life{
  const kid=custodySupportQuote(s).children.find(r=>r.id===childId);
  const co=s.relationships.find(r=>r.id===kid?.custody?.coParentId);
  if(lifeDecisionBusy(s)||!kid||!co||!Object.hasOwn(custodyPlans,plan)||kid.custody!.reviewed&&kid.custody!.agreedYear===s.currentYear)return s;
  if(plan!=='primary'&&co.detained)return s;
  const place=plan==='other'?(co.currentPlanetId?{currentPlanetId:co.currentPlanetId,currentHomeworld:co.currentHomeworld}:{}):parentPlace(s,c);
  return log({...s,relationships:s.relationships.map(r=>r.id===kid.id?{...r,...place,custody:{coParentId:co.id,plan,agreedYear:s.currentYear,reviewed:true},affinity:clamp(r.affinity+(plan==='primary'?5:plan==='shared'?4:2),0,100)}:r)},'Custody agreement for '+kid.name,custodyPlans[plan].detail+'. Support ends when the child becomes an adult or the co-parent dies.');
}
export function tickFamilyRealism(before:Life,end:Life,c?:GameCatalog):Life {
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
      return {...r,custody:undefined,...(minor&&order.plan==='other'&&!end.prison?parentPlace(end,c):{})};
    }
    if(co.detained&&!end.prison&&order.plan!=='primary'){
      removedFromDetention.push(r.name);
      return {...r,...parentPlace(end,c),custody:{...order,plan:'primary' as const,agreedYear:end.currentYear,reviewed:false}};
    }
    if(!supported.has(r.id))return r;
    return {...r,affinity:clamp(r.affinity+(order.plan==='other'?1:order.plan==='primary'?3:2),0,100),
      ...(order.plan==='other'&&co.currentPlanetId&&!co.detained?{currentPlanetId:co.currentPlanetId,currentHomeworld:co.currentHomeworld}:{})};
  });
  let next:Life={...end,familyLastSettledYear:end.currentYear,relationships};
  if(resolved.length)next=log(next,'Custody agreement concluded',resolved.join(', ')+' no longer require a separate custody arrangement.');
  if(removedFromDetention.length)next=log(next,'Custody changed for safety',removedFromDetention.join(', ')+' now live with you because their co-parent is detained. New care costs apply next year.');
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
    out.push({id:'household-custody-'+kid.id,title:'Care arrangements for '+kid.name,text:'You and '+co.name+' need a stable home and support arrangement for '+kid.name+'.',priority:2,choices:Object.entries(custodyPlans).map(([id,p])=>({id,label:p.label,detail:p.detail,lock:id!=='primary'&&co.detained?'Co-parent is detained':undefined,run:()=>setCustodyPlan(s,kid.id,id as CustodyPlan,c)}))});
  }
  return out;
}
