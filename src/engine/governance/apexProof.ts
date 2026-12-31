import { difficultyPolicy } from '../difficulty';
import type { CharacterState } from '../types';
export type ApexProofKind = 'field' | 'duty' | 'directive';
/** Historical field name retained for backwards-compatible saves: this is now
 * the earned-work ledger for every current career appointment. */
export interface ApexProofRecord { owner: string; jobId: string; startedYear: number; outcomes: { id: string; kind: ApexProofKind; year: number; substantial: boolean }[] }
function appointmentStart(s: CharacterState): number {
  return [...s.careerHistory].reverse().find(r => r.jobId===s.currentJobId && r.endYear===null)?.startYear ?? s.currentYear - s.yearsInCurrentJob;
}
/** Proof is scoped to the active appointment, not passive merit or old achievements. */
export function readApexProof(s: CharacterState): ApexProofRecord | undefined {
  const r=s.apexPromotionProof, startedYear=appointmentStart(s);
  if(!r || r.owner!==s.id || !s.currentJobId || r.jobId!==s.currentJobId || r.startedYear!==startedYear || !Array.isArray(r.outcomes)) return;
  const seen=new Set<string>();
  const outcomes=r.outcomes.slice(0,16).filter(o=>{
    if(!o||typeof o.id!=='string'||!o.id.length||o.id.length>=512||!['field','duty','directive'].includes(o.kind)||!Number.isSafeInteger(o.year)||o.year<startedYear||o.year>s.currentYear||typeof o.substantial!=='boolean')return false;
    const key=JSON.stringify([o.id,o.year]);if(seen.has(key))return false;seen.add(key);return true;
  });
  return {owner:s.id,jobId:s.currentJobId,startedYear,outcomes};
}
/** Called only from authoritative successful duty, field or directive settlement.
 * Repeating the same task in the same year is never another receipt; later-year
 * service can demonstrate sustained work, but not a second distinct skill. */
export function recordApexOutcome(s: CharacterState, rank: number, kind: ApexProofKind, id: string, substantial: boolean): CharacterState {
  if(rank<1 || rank>=20 || !s.alive || s.age<4 || s.prison || s.retirement || !s.currentJobId) return s;
  const r=readApexProof(s) ?? {owner:s.id,jobId:s.currentJobId,startedYear:appointmentStart(s),outcomes:[]};
  const same=r.outcomes.find(o=>o.id===id&&o.year===s.currentYear);
  if(same){
    if(!substantial||same.substantial)return s;
    return {...s,apexPromotionProof:{...r,outcomes:r.outcomes.map(o=>o===same?{...o,substantial:true}:o)}};
  }
  let outcomes=[...r.outcomes];
  // Preserve unique proof and a second service year. Repetitive years cannot
  // evict evidence the player already earned.
  const uniqueIds=new Set(outcomes.map(o=>o.id)),years=new Set(outcomes.map(o=>o.year));
  if(uniqueIds.has(id)&&years.size>=2&&years.has(s.currentYear)&&(!substantial||outcomes.some(o=>o.id===id&&o.substantial)))return s;
  if(outcomes.length>=16){
    const duplicate=outcomes.findIndex((o,index)=>outcomes.some((other,j)=>j!==index&&other.id===o.id&&(!o.substantial||other.substantial))&&outcomes.some((other,j)=>j!==index&&other.year===o.year));
    if(duplicate>=0)outcomes.splice(duplicate,1);
    else if(!uniqueIds.has(id)||!years.has(s.currentYear)||substantial&&!outcomes.some(o=>o.substantial))outcomes=outcomes.slice(1);
    else return s;
  }
  return {...s,apexPromotionProof:{...r,outcomes:[...outcomes,{kind,id,year:s.currentYear,substantial}]}};
}
export function getApexPromotionGate(s: CharacterState, targetTier:number) {
  const outcomes=readApexProof(s)?.outcomes ?? [];
  const p=difficultyPolicy(s);
  const count=new Set(outcomes.map(o=>o.id)).size, required=p.demanding?3:targetTier>=18?3:2;
  const substantive=outcomes.some(o=>o.substantial);
  const years=new Set(outcomes.map(o=>o.year)).size,requiredYears=p.severe?3:p.demanding?2:1;
  return {count,required,substantive,years,requiredYears,met:count>=required && substantive && (!p.demanding||years>=requiredYears)};
}
/** Early ranks reward learning by doing; later ranks require breadth and sustained service.
 * This is in addition to existing job, age, stat, merit and standing prerequisites. */
export function getEarnedCareerPromotionGate(s:CharacterState,targetTier:number) {
  const outcomes=readApexProof(s)?.outcomes??[];
  const count=new Set(outcomes.map(o=>o.id)).size;
  const years=new Set(outcomes.map(o=>o.year)).size;
  const p=difficultyPolicy(s);
  const required=p.demanding?(targetTier>=6?3:2):targetTier>=11?3:targetTier>=6?2:1;
  const requiredYears=p.severe?(targetTier>=11?3:2):p.demanding?(targetTier>=6?2:1):targetTier>=11?2:1;
  const requiresSubstantial=targetTier>=6;
  const substantive=outcomes.some(o=>o.substantial);
  const completedYear=s.yearsInCurrentJob>=1&&s.currentYear>appointmentStart(s);
  return {count,required,years,requiredYears,substantive,requiresSubstantial,completedYear,
    met:count>=required&&years>=requiredYears&&(!requiresSubstantial||substantive)&&completedYear};
}
