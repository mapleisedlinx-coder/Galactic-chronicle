import type { CharacterState as Life, RelationshipRecord as Person } from '../types';

export interface DecisionAnchor {
  id: string; year: number; age: number; kind: 'school'|'support'|'conflict'|'repair';
  text: string;
  /** Optional recorded source, present only for newly linked actual emergency care. */
  sourceId?:string;
}
const kinds = ['school','support','conflict','repair'] as const;
const kindFor = (action:string): DecisionAnchor['kind']|undefined =>
  ['school_project'].includes(action) ? 'school' :
  ['gift','support','encourage','practical','mentor_child','confidence'].includes(action) ? 'support' :
  ['argue','betray','back_other','breakup','breach'].includes(action) ? 'conflict' :
  ['apologize','repair','forgive'].includes(action) ? 'repair' : undefined;

export function anchorDecision(s: Life,r: Person,action:string,text:string,old:readonly DecisionAnchor[] = []):DecisionAnchor[] {
  const kind=kindFor(action);
  // Record actual consequential actions, not every small talk or routine
  // affinity change. Preserve earlier turning points through decades.
  if(!kind||s.age<6||!text.trim()||old.some(a=>a.kind===kind&&s.currentYear-a.year<3)) return [...old];
  const a:DecisionAnchor={id:r.id+'/'+kind+'/'+s.currentYear,year:s.currentYear,age:s.age,kind,text:text.slice(0,300)};
  const sorted=[...old,a].sort((a,b)=>a.year-b.year||a.id.localeCompare(b.id));
  return sorted.length<=12?sorted:[...sorted.slice(0,4),...sorted.slice(-8)];
}

export function readDecisionAnchors(raw:unknown,year:number):DecisionAnchor[] {
  if(!Array.isArray(raw))return [];
  const seen=new Set<string>();
  return raw.slice(0,24).filter((a):a is DecisionAnchor=>a&&typeof a.id==='string'&&a.id.length<=350&&!seen.has(a.id)&&seen.add(a.id)&&
    Number.isSafeInteger(a.year)&&a.year<=year&&Number.isSafeInteger(a.age)&&a.age>=6&&a.age<=1000&&
    kinds.includes(a.kind)&&typeof a.text==='string'&&a.text.length<=300&&(a.sourceId===undefined||typeof a.sourceId==='string'&&a.sourceId.length>0&&a.sourceId.length<=1800)).slice(0,12).map(a=>({id:a.id,year:a.year,age:a.age,kind:a.kind,text:a.text,...(a.sourceId?{sourceId:a.sourceId}:{})}));
}

/** Player-owned receipt for a real later response, not an invented origin event. */
export interface RelationshipCallbackReceipt {
  anchorId:string;
  year:number;
  choice:'listen'|'encourage'|'repair'|'boundary';
}
export function readRelationshipCallbackReceipts(raw:unknown,year:number):RelationshipCallbackReceipt[] {
  if(!Array.isArray(raw))return [];
  const seen=new Set<string>();
  return raw.slice(0,48).filter((r):r is RelationshipCallbackReceipt=>r&&typeof r.anchorId==='string'&&r.anchorId.length<=350&&
    Number.isSafeInteger(r.year)&&r.year<=year&&['listen','encourage','repair','boundary'].includes(r.choice)&&!seen.has(r.anchorId)&&Boolean(seen.add(r.anchorId))).slice(0,24).map(r=>({anchorId:r.anchorId,year:r.year,choice:r.choice}));
}

/** Non-interaction closure preserves the actual source without claiming a later dialogue. */
export interface RelationshipCallbackClosure {anchorId:string;year:number;reason:'window-passed'|'contact-unavailable'|'life-ended'}
export function readRelationshipCallbackClosures(raw:unknown,year:number,anchors:readonly DecisionAnchor[]):RelationshipCallbackClosure[]{
 if(!Array.isArray(raw))return [];
 const seen=new Set<string>();
 return raw.slice(0,48).flatMap((v):RelationshipCallbackClosure[]=>{
  const a=anchors.find(x=>x.id===v?.anchorId);
  if(!a||seen.has(a.id)||!Number.isSafeInteger(v.year)||v.year>year||v.year<a.year+2||!['window-passed','contact-unavailable','life-ended'].includes(v.reason)||v.reason==='window-passed'&&v.year<=a.year+4)return [];
  seen.add(a.id);return [{anchorId:a.id,year:v.year,reason:v.reason}];
 }).slice(0,24);
}
