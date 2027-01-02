import {verifiedCareerStation} from '../careerStationCore';
import { difficultyPolicy } from '../difficulty';
import type { CharacterState,GameCatalog,JobData } from '../types';
import {canonicalProofSource} from './apexProofSource';
import {isScenarioCurrentJob} from '../sovereignScenario/model';
export type ApexProofKind = 'field' | 'duty' | 'directive';
/** Historical field name retained for backwards-compatible saves: this is now
 * the earned-work ledger for every current career appointment. */
export interface ApexProofEvidence {owner:string;route:string;jobId:string;startedYear:number;year:number;actionKey:string;usage:number;score?:number}
export interface ApexProofRecord { owner: string; jobId: string; startedYear: number; outcomes: { id: string; kind: ApexProofKind; year: number; substantial: boolean; evidence?:ApexProofEvidence }[] }
function appointmentStart(s: CharacterState): number {
  return [...s.careerHistory].reverse().find(r => r.jobId===s.currentJobId && r.endYear===null)?.startYear ?? s.currentYear - s.yearsInCurrentJob;
}
/** Proof is scoped to the active appointment, not passive merit or old achievements. */
export function readApexProof(s: CharacterState,catalog?:GameCatalog,job?:JobData): ApexProofRecord | undefined {
  const r=s.apexPromotionProof, startedYear=appointmentStart(s);
  if(!r || isScenarioCurrentJob(s) || r.owner!==s.id || !s.currentJobId || r.jobId!==s.currentJobId || r.startedYear!==startedYear || !Array.isArray(r.outcomes)) return;
  const actual=job??catalog?.jobs.find(j=>j.id===s.currentJobId)??s.galacticState?.activeAlternateEra?.proceduralJobs?.find(j=>j.id===s.currentJobId);
  if(catalog&&!actual)return;
  const seen=new Set<string>();
  const outcomes=r.outcomes.slice(0,16).filter(o=>{
    if(!o||typeof o.id!=='string'||!o.id.length||o.id.length>=512||!['field','duty','directive'].includes(o.kind)||!Number.isSafeInteger(o.year)||o.year<startedYear||o.year>s.currentYear||typeof o.substantial!=='boolean')return false;
    const source=canonicalProofSource(s,o.kind,o.id,actual,catalog);
    if(!source||source.substantial!==undefined&&source.substantial!==o.substantial)return false;
    const proof=o.evidence;
    if(proof){
      if(proof.owner!==s.id||proof.route!==(s.timeline?.id??s.id)||proof.jobId!==s.currentJobId||proof.startedYear!==startedYear||
       proof.year!==o.year||proof.actionKey!==source.actionKey||!Number.isSafeInteger(proof.usage)||proof.usage<1||proof.usage>1000||
       (o.kind==='duty'&&(!Number.isFinite(proof.score)||proof.score!<0||proof.score!>100||(proof.score!>=90)!==o.substantial)))return false;
      if(o.year===s.currentYear&&(s.annualApLedger?.actionUsage?.[source.actionKey]??0)<proof.usage)return false;
    }else if(o.year===s.currentYear&&(s.annualApLedger?.actionUsage?.[source.actionKey]??0)<1){
      // Legacy proof at the current year must still have a matching actual duty
      // in the annual action ledger. Older recognized records predate receipts.
      return false;
    }
    const key=JSON.stringify([o.id,o.year]);if(seen.has(key))return false;seen.add(key);return true;
  });
  return {owner:s.id,jobId:s.currentJobId,startedYear,outcomes};
}
/** Called only from authoritative successful duty, field or directive settlement.
 * Repeating the same task in the same year is never another receipt; later-year
 * service can demonstrate sustained work, but not a second distinct skill. */
export function recordApexOutcome(s: CharacterState, rank: number, kind: ApexProofKind, id: string, substantial: boolean,catalog?:GameCatalog,job?:JobData,score?:number): CharacterState {
  if(isScenarioCurrentJob(s)||rank<1 || rank>20 || !s.alive || s.age<4 || s.prison || s.retirement || !s.currentJobId) return s;
  const actual=job??catalog?.jobs.find(j=>j.id===s.currentJobId);
  if(rank>=14&&s.age>=18&&(!catalog||!actual||!verifiedCareerStation(s,catalog,actual)))return s;
  const source=canonicalProofSource(s,kind,id,actual,catalog),usage=source?s.annualApLedger?.actionUsage?.[source.actionKey]??0:0;
  if(!source||usage<1||source.substantial!==undefined&&source.substantial!==substantial||kind==='duty'&&(!Number.isFinite(score)||score!<0||score!>100||(score!>=90)!==substantial))return s;
  const evidence:ApexProofEvidence={owner:s.id,route:s.timeline?.id??s.id,jobId:s.currentJobId,startedYear:appointmentStart(s),year:s.currentYear,actionKey:source.actionKey,usage,...(score===undefined?{}:{score})};
  const r=readApexProof(s,catalog,actual) ?? {owner:s.id,jobId:s.currentJobId,startedYear:appointmentStart(s),outcomes:[]};
  const same=r.outcomes.find(o=>o.id===id&&o.year===s.currentYear);
  if(same){
    if(!substantial||same.substantial)return s;
    return {...s,apexPromotionProof:{...r,outcomes:r.outcomes.map(o=>o===same?{...o,substantial:true,evidence}:o)}};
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
  return {...s,apexPromotionProof:{...r,outcomes:[...outcomes,{kind,id,year:s.currentYear,substantial,evidence}]}};
}
export function getApexPromotionGate(s: CharacterState, targetTier:number,catalog?:GameCatalog,job?:JobData) {
  const outcomes=readApexProof(s,catalog,job)?.outcomes ?? [];
  const p=difficultyPolicy(s);
  const count=new Set(outcomes.map(o=>o.id)).size, required=p.demanding?3:targetTier>=18?3:2;
  const substantive=outcomes.some(o=>o.substantial);
  const years=new Set(outcomes.map(o=>o.year)).size,requiredYears=p.severe?3:p.demanding?2:1;
  return {count,required,substantive,years,requiredYears,met:count>=required && substantive && (!p.demanding||years>=requiredYears)};
}
/** Early ranks reward learning by doing; later ranks require breadth and sustained service.
 * This is in addition to existing job, age, stat, merit and standing prerequisites. */
export function getEarnedCareerPromotionGate(s:CharacterState,targetTier:number,catalog?:GameCatalog,job?:JobData) {
  const outcomes=readApexProof(s,catalog,job)?.outcomes??[];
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

/** A legitimate checkpoint fork carries only evidence already earned before that
 * decision. Its action receipts are rebound to the new route, not paid again. */
export function forkCareerProof(before:CharacterState,after:CharacterState):ApexProofRecord|undefined{
 const record=readApexProof(before);if(!record||before.id!==after.id||before.currentJobId!==after.currentJobId||before.currentYear!==after.currentYear)return;
 return {...record,outcomes:record.outcomes.map(o=>o.evidence?{...o,evidence:{...o.evidence,route:after.timeline?.id??after.id}}:o)};
}
