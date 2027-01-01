import type {CharacterState as Life,GameCatalog} from './types';
import {lifeDecisionBusy} from './lifeAvailability';
import {getJobById} from './catalogIndex';
import {registeredResidenceId} from './settlements/model';

/** Personal adult choice; authored historical/youth decisions retain their own age policy. */
export const PERSONAL_ALLEGIANCE_AGE=18;

export type AllegianceReviewChoice='remain'|'reconsider'|'change'|'reconcile';
export interface AllegianceReviewRecord {
  version:1;owner:string;route:string;year:number;eraId:string;fromFactionId:string;targetFactionId:string;
  choice:AllegianceReviewChoice|'commission';jobId:string|null;commissionJobId?:string;closedJob:boolean;closedOffice:boolean;releaseCredits:number;
}
const route=(s:Life)=>s.timeline?.id??s.id;
const id=(x:unknown):x is string=>typeof x==='string'&&/^[A-Za-z0-9_/-]{1,200}$/.test(x);
/** A single annual personal decision, not a source of rank or faction currency. */
export function readAllegianceReview(raw:unknown,s:Life):AllegianceReviewRecord|undefined {
  if(!raw||typeof raw!=='object')return;
  const r=raw as AllegianceReviewRecord;
  if(r.version!==1||r.owner!==s.id||r.route!==route(s)||!Number.isSafeInteger(r.year)||r.year>s.currentYear||r.year<s.currentYear-s.age||
    !id(r.eraId)||!id(r.fromFactionId)||!id(r.targetFactionId)||!['remain','reconsider','change','reconcile','commission'].includes(r.choice)||
    (r.jobId!==null&&!id(r.jobId))||typeof r.closedJob!=='boolean'||typeof r.closedOffice!=='boolean'||!Number.isFinite(r.releaseCredits)||r.releaseCredits<0||r.releaseCredits>100_000_000||
    (r.choice==='commission'?(!id(r.commissionJobId)||!s.careerHistory.some(h=>h.jobId===r.commissionJobId&&h.factionId===r.targetFactionId&&h.startYear===r.year)):r.commissionJobId!==undefined)||
    ((r.choice==='change'||r.choice==='reconcile'||r.choice==='commission')?r.fromFactionId===r.targetFactionId:r.closedJob||r.closedOffice||r.releaseCredits!==0))return;
  return {version:1,owner:r.owner,route:r.route,year:r.year,eraId:r.eraId,fromFactionId:r.fromFactionId,targetFactionId:r.targetFactionId,choice:r.choice,jobId:r.jobId,commissionJobId:r.commissionJobId,closedJob:r.closedJob,closedOffice:r.closedOffice,releaseCredits:r.releaseCredits};
}
export function forkAllegianceReview(before:Life,after:Life):AllegianceReviewRecord|undefined {
 const r=readAllegianceReview(before.allegianceReview,before);return r&&before.id===after.id?{...r,route:route(after)}:undefined;
}

/** Keep one actual change separately from the latest annual review. Quiet
 * reconsideration must not erase a genuinely documented former affiliation. */
export function readLastAllegianceChange(s:Life,raw:unknown=s.lastAllegianceChange):AllegianceReviewRecord|undefined {
 const latest=readAllegianceReview(s.allegianceReview,s);
 const stored=readAllegianceReview(raw,s);
 const changed=(r:AllegianceReviewRecord|undefined)=>r&&['change','reconcile','commission'].includes(r.choice)?r:undefined;
 const a=changed(latest),b=changed(stored);
 return a&&(!b||a.year>=b.year)?a:b;
}
export function recordAllegianceReview(before:Life,after:Life,record:AllegianceReviewRecord):Life {
 const changed=['change','reconcile','commission'].includes(record.choice);
 return {...after,allegianceReview:record,lastAllegianceChange:changed?record:readLastAllegianceChange(before)};
}
export function forkLastAllegianceChange(before:Life,after:Life):AllegianceReviewRecord|undefined {
 const r=readLastAllegianceChange(before);return r&&before.id===after.id?{...r,route:route(after)}:undefined;
}
export function personalAllegianceReviewLock(s:Life):string|undefined {
 if(!s.alive)return 'This life has ended.';
 if(s.prison)return 'Personal affiliation review is unavailable during detention.';
 if(s.age<PERSONAL_ALLEGIANCE_AGE)return 'Personal affiliation review is available at age 18+. Your upbringing does not determine your adult choices.';
 if(lifeDecisionBusy(s)||s.pendingProceduralEvent)return 'Resolve the urgent current decision first.';
 if(readAllegianceReview(s.allegianceReview,s)?.year===s.currentYear)return 'You already reviewed your allegiance this year.';
 return undefined;
}
/** A read-only projection of existing facts; membership is neither citizenship,
 * location, political authority, reputation, nor Force aptitude. */
export function affiliationContext(s:Life,c:GameCatalog) {
 const faction=(id:string|undefined)=>c.factions.find(f=>f.id===id)?.name;
 const planet=(id:string|undefined)=>c.planets.find(p=>p.id===id)?.name;
 const job=getJobById(c,s.currentJobId,s);
 const currentRow=s.careerHistory.find(r=>r.jobId===s.currentJobId&&r.endYear==null&&r.startYear<=s.currentYear);
 const obligation=s.serviceObligation;
 const documentedService=obligation&&c.jobs.some(j=>j.id===obligation.entryJobId&&j.faction===obligation.factionId)?obligation:undefined;
 const residence=s.settlements?.owner===s.id&&s.settlements.year<=s.currentYear?s.settlements.residence.planet:undefined;
 const lastChange=readLastAllegianceChange(s),recentReview=readAllegianceReview(s.allegianceReview,s);
 return {membershipId:s.factionId,membershipName:faction(s.factionId),unaligned:s.factionId==='independent_civilian',
  membershipActive:!!c.factions.find(f=>f.id===s.factionId&&f.eras.includes(s.eraId))&&!s.world?.collapsed.includes(s.factionId),
  localWorldName:planet(s.currentPlanetId),residenceWorldName:planet(residence),registeredResidence:!!registeredResidenceId(s),
  originWorldName:planet(s.birthPlanetId),appointmentTitle:currentRow&&job?.title===currentRow.title?job.title:undefined,
  retired:!!s.retirement,serviceStatus:documentedService?.status,serviceName:faction(documentedService?.factionId),
  forceSensitive:s.forceSensitive,standing:s.factionRep[s.factionId]??0,lastChange,recentReview,
  adultReviewAvailable:!personalAllegianceReviewLock(s),reviewLock:personalAllegianceReviewLock(s)};
}
