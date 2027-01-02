import type { CharacterState, GameCatalog, JobData } from './types';
import { actualCareerStation,employerFor,type CareerDisruptionReceipt } from './careerNetwork';
import { canonicalCareerEmployer,canonicalCareerEmployerKey } from './careerStationCore';
import { getJobById } from './catalogIndex';
import { getRequiredPlanetsForJob } from './jobLocation';
import { readCareerDisruptions } from './careerDisruptionRecords';
import { planetEconomy } from './regions';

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


/** An abolished post is not available again this year. A later matched severe
 * local cause keeps only that exact role at that employer unavailable; actual
 * regional recovery or source expiry restores ordinary application eligibility. */
function exactRegionalLoss(s:CharacterState,c:GameCatalog,r:CareerDisruptionReceipt,job:JobData):boolean{
 const row=s.careerHistory[r.historyIndex];
 return !!row&&job.id===r.jobId&&job.era.includes(s.eraId)&&row.title===job.title&&row.factionId===job.faction&&row.rankTier===job.rankTier&&
  c.planets.some(p=>p.id===r.planetId)&&canonicalCareerEmployerKey(job,r.planetId).id===r.employerId&&r.severance===Math.round(job.salary*.15);
}
function regionalLossTerms(s:CharacterState,c:GameCatalog,r:CareerDisruptionReceipt){
 const pressure=planetEconomy(s,c,r.planetId),matched=pressure.cause?.id===r.causeId&&pressure.severity>=35&&pressure.pay<=-12&&pressure.business<=-15;
 const sameYear=s.currentYear===r.year;
 return {blocked:sameYear||matched, causeLabel:matched?pressure.label:undefined,lock:sameYear?
  'This appointment was abolished this year. Reapply in a later year if the local post has recovered.':
  matched?'This exact local post remains abolished while '+(pressure.label??'the documented disruption')+' severely affects employment. Other roles and institutions remain subject to their ordinary eligibility.':undefined};
}
function proposedStation(s:CharacterState,c:GameCatalog,job:JobData,continuing=false){
 const prior=continuing?actualCareerStation(s,c):undefined,required=getRequiredPlanetsForJob(job,c);
 const old=prior?.employer.planetId;
 return old&&(!required.length||required.some(p=>p.id===old))?old:s.currentPlanetId;
}
export function regionalReappointmentLock(s:CharacterState,c:GameCatalog,job:JobData,continuing=false):string|undefined{
 const records=readCareerDisruptions(s).filter(r=>r.jobId===job.id);if(!records.length)return;
 const site=proposedStation(s,c,job,continuing),target=canonicalCareerEmployerKey(job,site).id;
 for(const r of records.reverse()){
  if(r.employerId!==target||!exactRegionalLoss(s,c,r,job))continue;
  const lock=regionalLossTerms(s,c,r).lock;if(lock)return lock;
 }
}
export interface EmploymentRecoveryStatus {
 jobId:string;title:string;employerName:string;planetId:string;planetName:string;lostYear:number;severanceReceived:number;
 blocked:boolean;lock?:string;causeLabel?:string;message:string;
}
/** Read-only projection for a genuinely unfilled former appointment. No new
 * stipend, rank, work proof, remote job or replacement position is granted. */
export function employmentRecoveryStatus(s:CharacterState,c:GameCatalog):EmploymentRecoveryStatus|undefined{
 if(!s.alive||s.age<18||s.currentJobId||s.retirement)return;
 const r=readCareerDisruptions(s).find(x=>x.historyIndex===s.careerHistory.length-1);
 if(!r)return;
 const job=getJobById(c,r.jobId,s);
 if(!job||!exactRegionalLoss(s,c,r,job))return;
 const employer=canonicalCareerEmployer(s,c,job,r.planetId),planet=c.planets.find(p=>p.id===r.planetId)!;
 const terms=regionalLossTerms(s,c,r);
 return {jobId:job.id,title:job.title,employerName:employer.name,planetId:r.planetId,planetName:planet.name,lostYear:r.year,severanceReceived:r.severance,...terms,
  message:terms.lock??'The earlier closure no longer blocks this post. A new application still requires actual local eligibility; retraining and other available roles remain alternatives.'};
}
