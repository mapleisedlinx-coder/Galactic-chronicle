import type { CharacterState, GameCatalog, JobData } from './types';
import { employerFor } from './careerNetwork';

export interface AuthorityDismissal { owner:string; employerId:string; jobId:string; minRank:number; untilYear:number }

/** Loss of an appointment bars immediate reappointment at the same institution,
 * not ordinary work, a new institution or the person's earned past rank. */
export function sanitizeAuthorityDismissals(raw:unknown,owner:string,year:number):AuthorityDismissal[] {
  if(!Array.isArray(raw))return [];
  return raw.filter((v):v is AuthorityDismissal=>Boolean(v&&v.owner===owner&&typeof v.employerId==='string'&&v.employerId.length<=250&&
    typeof v.jobId==='string'&&v.jobId.length<=200&&Number.isSafeInteger(v.minRank)&&v.minRank>=1&&v.minRank<=20&&
    Number.isSafeInteger(v.untilYear)&&v.untilYear>year&&v.untilYear<=year+3)).slice(-16);
}
export function noteAuthorityDismissal(before:CharacterState,after:CharacterState,c:GameCatalog,job:JobData):CharacterState {
  const employer=employerFor(before,c,job,true);
  const prior=sanitizeAuthorityDismissals(after.authorityDismissals,after.id,after.currentYear).filter(v=>v.employerId!==employer.id);
  return {...after,authorityDismissals:[...prior,{owner:after.id,employerId:employer.id,jobId:job.id,minRank:job.rankTier,untilYear:after.currentYear+3}].slice(-16)};
}
export function authorityReappointmentLock(s:CharacterState,c:GameCatalog,job:JobData,continuing=false):string {
  const records=sanitizeAuthorityDismissals(s.authorityDismissals,s.id,s.currentYear);
  if(!records.length)return '';
  const employer=employerFor(s,c,job,continuing);
  const record=records.find(r=>r.employerId===employer.id&&job.rankTier>=r.minRank);
  return record?'Reappointment at '+employer.name+' at Tier '+record.minRank+'+ opens in '+(record.untilYear-s.currentYear)+' years. Lower ranks or another institution are available.':'';
}
