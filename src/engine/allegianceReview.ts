import type {CharacterState as Life} from './types';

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
    (r.jobId!==null&&!id(r.jobId))||typeof r.closedJob!=='boolean'||typeof r.closedOffice!=='boolean'||!Number.isSafeInteger(r.releaseCredits)||r.releaseCredits<0||r.releaseCredits>100_000_000||
    (r.choice==='commission'?(!id(r.commissionJobId)||!s.careerHistory.some(h=>h.jobId===r.commissionJobId&&h.factionId===r.targetFactionId&&h.startYear===r.year)):r.commissionJobId!==undefined)||
    ((r.choice==='change'||r.choice==='reconcile'||r.choice==='commission')?r.fromFactionId===r.targetFactionId:r.closedJob||r.closedOffice||r.releaseCredits!==0))return;
  return {version:1,owner:r.owner,route:r.route,year:r.year,eraId:r.eraId,fromFactionId:r.fromFactionId,targetFactionId:r.targetFactionId,choice:r.choice,jobId:r.jobId,commissionJobId:r.commissionJobId,closedJob:r.closedJob,closedOffice:r.closedOffice,releaseCredits:r.releaseCredits};
}
export function forkAllegianceReview(before:Life,after:Life):AllegianceReviewRecord|undefined {
 const r=readAllegianceReview(before.allegianceReview,before);return r&&before.id===after.id?{...r,route:route(after)}:undefined;
}
