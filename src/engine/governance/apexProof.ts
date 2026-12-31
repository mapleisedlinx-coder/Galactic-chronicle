import type { CharacterState } from '../types';
export type ApexProofKind = 'field' | 'duty' | 'directive';
export interface ApexProofRecord { owner: string; jobId: string; startedYear: number; outcomes: { id: string; kind: ApexProofKind; year: number; substantial: boolean }[] }
function appointmentStart(s: CharacterState): number {
  return [...s.careerHistory].reverse().find(r => r.jobId===s.currentJobId && r.endYear===null)?.startYear ?? s.currentYear - s.yearsInCurrentJob;
}
/** Proof is scoped to the active appointment, not passive merit or old achievements. */
export function readApexProof(s: CharacterState): ApexProofRecord | undefined {
  const r=s.apexPromotionProof, startedYear=appointmentStart(s);
  if(!r || r.owner!==s.id || !s.currentJobId || r.jobId!==s.currentJobId || r.startedYear!==startedYear || !Array.isArray(r.outcomes)) return;
  const seen=new Set<string>();
  const outcomes=r.outcomes.slice(0,16).filter(o=>o && typeof o.id==='string' && o.id.length>0 && o.id.length<512 && ['field','duty','directive'].includes(o.kind) && Number.isSafeInteger(o.year) && o.year>=startedYear && o.year<=s.currentYear && typeof o.substantial==='boolean' && !seen.has(o.id) && !!seen.add(o.id));
  return {owner:s.id,jobId:s.currentJobId,startedYear,outcomes};
}
/** Called only from authoritative successful duty or directive settlement. */
export function recordApexOutcome(s: CharacterState, rank: number, kind: ApexProofKind, id: string, substantial: boolean): CharacterState {
  if(rank<14 || rank>=20 || !s.alive || s.age<18 || s.prison || s.retirement || !s.currentJobId) return s;
  const r=readApexProof(s) ?? {owner:s.id,jobId:s.currentJobId,startedYear:appointmentStart(s),outcomes:[]};
  if(r.outcomes.some(o=>o.id===id)) return s;
  if(r.outcomes.length>=16 && (!substantial || r.outcomes.some(o=>o.substantial)))return s;
  return {...s,apexPromotionProof:{...r,outcomes:[...r.outcomes.slice(-15),{kind,id,year:s.currentYear,substantial}]}};
}
export function getApexPromotionGate(s: CharacterState, targetTier:number) {
  const outcomes=readApexProof(s)?.outcomes ?? [];
  const count=outcomes.length, required=targetTier>=18?3:2;
  const substantive=outcomes.some(o=>o.substantial);
  return {count,required,substantive,met:count>=required && substantive};
}
