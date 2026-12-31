import type {CharacterState} from '../types';
import {careerArcTimeline} from '../careerArcs/context';

export type WorkSchedule='full'|'reduced'|'paused';
export type WorkReviewStatus='unreviewed'|'good'|'warning'|'probation'|'dismissed';
export interface WorkAppointment {jobId:string;employerId:string;historyIndex:number;startYear:number;assignedYear:number;route:string;planetId:string}
export interface WorkReview {year:number;successful:boolean;proofCount:number;status:WorkReviewStatus;paidSalary:number;bonusAp:number}
export interface CareerWorkBook {
  owner:string;version:1;appointment:WorkAppointment;schedule:WorkSchedule;changedYear?:number;
  lastSceneYear?:number;reviews:WorkReview[];separation?:'voluntary'|'dismissed';
}
const statuses=new Set<string>(['unreviewed','good','warning','probation','dismissed']);
const year=(v:unknown,min:number,max:number):v is number=>typeof v==='number'&&Number.isSafeInteger(v)&&v>=min&&v<=max;
const text=(v:unknown):v is string=>typeof v==='string'&&v.length>0&&v.length<=1000;
/** Imports can preserve only a receipt with a real, route-owned history row. No payslip is reconstructed. */
export function readCareerWork(raw:unknown,s:CharacterState):CareerWorkBook|undefined {
  if(!raw||typeof raw!=='object')return;
  const b=raw as CareerWorkBook, a=b.appointment;
  if(b.version!==1||b.owner!==s.id||!a||!text(a.jobId)||!text(a.employerId)||!text(a.planetId)||a.route!==careerArcTimeline(s)||
    !year(a.historyIndex,0,s.careerHistory.length-1)||!year(a.startYear,s.currentYear-s.age,s.currentYear)||!year(a.assignedYear,s.currentYear-s.age,s.currentYear)||
    !['full','reduced','paused'].includes(b.schedule)||!Array.isArray(b.reviews))return;
  const history=s.careerHistory[a.historyIndex];
  if(history.jobId!==a.jobId||history.startYear!==a.startYear)return;
  if(b.separation!==undefined&&!['voluntary','dismissed'].includes(b.separation))return;
  if(b.separation&&(b.schedule!=='paused'||history.endYear==null||b.changedYear!==history.endYear)||!b.separation&&(history.endYear!=null||b.schedule==='paused'))return;
  const reviews:WorkReview[]=[];
  for(const r of b.reviews.slice(-12)){
    if(!r||!year(r.year,a.startYear+1,s.currentYear)||reviews.some(x=>x.year===r.year)||
      !statuses.has(r.status)||r.status==='unreviewed'||typeof r.successful!=='boolean'||!year(r.proofCount,0,32)||
      r.successful!==(r.proofCount>0)||r.successful!==(r.status==='good')||!year(r.paidSalary,0,Number.MAX_SAFE_INTEGER)||!year(r.bonusAp,0,1))continue;
    reviews.push({year:r.year,successful:r.successful,proofCount:r.proofCount,status:r.status,paidSalary:r.paidSalary,bonusAp:r.bonusAp});
  }
  reviews.sort((a,b)=>a.year-b.year);
  if(b.separation==='dismissed'&&(reviews.at(-1)?.status!=='dismissed'||reviews.at(-1)?.year!==history.endYear))return;
  return {version:1,owner:s.id,appointment:{jobId:a.jobId,employerId:a.employerId,historyIndex:a.historyIndex,startYear:a.startYear,assignedYear:a.assignedYear,route:a.route,planetId:a.planetId},schedule:b.schedule,reviews,separation:b.separation,
    changedYear:year(b.changedYear,a.startYear,s.currentYear)?b.changedYear:undefined,
    lastSceneYear:year(b.lastSceneYear,a.startYear,s.currentYear)?b.lastSceneYear:undefined};
}
export const careerWorkBook=(s:CharacterState)=>readCareerWork(s.careerWork,s);
export const sameWorkAppointment=(a:WorkAppointment,b:WorkAppointment)=>a.jobId===b.jobId&&a.employerId===b.employerId&&
  a.historyIndex===b.historyIndex&&a.startYear===b.startYear&&a.assignedYear===b.assignedYear&&a.route===b.route&&a.planetId===b.planetId;
export function careerWorkDismissalLock(s:CharacterState,jobId:string):string|undefined {
  const b=careerWorkBook(s);
  if(b?.separation==='voluntary'&&b.appointment.jobId===jobId&&b.changedYear===s.currentYear)return 'A career break must last through the current year before reapplying to this appointment.';
  if(b?.separation==='dismissed'&&b.appointment.jobId===jobId&&(b.reviews.at(-1)?.year??-Infinity)>=s.currentYear-1)
    return 'This position is under a documented performance separation review. Reapply after the next complete year.';
}
