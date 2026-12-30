import type { CharacterState as Life, RelationshipRecord as Person } from '../types';

export interface DecisionAnchor {
  id: string; year: number; age: number; kind: 'school'|'support'|'conflict'|'repair';
  text: string;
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
  return raw.filter((a):a is DecisionAnchor=>a&&typeof a.id==='string'&&a.id.length<=350&&!seen.has(a.id)&&seen.add(a.id)&&
    Number.isSafeInteger(a.year)&&a.year<=year&&Number.isSafeInteger(a.age)&&a.age>=6&&a.age<=1000&&
    kinds.includes(a.kind)&&typeof a.text==='string'&&a.text.length<=300).slice(0,12);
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
  return raw.filter((r):r is RelationshipCallbackReceipt=>r&&typeof r.anchorId==='string'&&r.anchorId.length<=350&&
    Number.isSafeInteger(r.year)&&r.year<=year&&['listen','encourage','repair','boundary'].includes(r.choice)&&!seen.has(r.anchorId)&&Boolean(seen.add(r.anchorId))).slice(0,24);
}
