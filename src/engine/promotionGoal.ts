import type { CharacterState } from './model/character';
import type { CareerHistoryEntry } from './model/career';

/** An intention, not a source of authority or rewards. Older saves can re-pin. */
interface AppointmentRef { index:number; jobId:string; startYear:number; rankTier:number }
export interface PromotionGoal {
  version:1; owner:string; route:string; pinnedYear:number; historyLength:number;
  appointment?:AppointmentRef;
  completed?:{year:number;from:AppointmentRef;to:AppointmentRef};
}
const route=(s:CharacterState)=>s.timeline?.id??s.id;
const integer=(v:unknown):v is number=>typeof v==='number'&&Number.isSafeInteger(v);
function reference(h:CareerHistoryEntry,index:number):AppointmentRef {
  return {index,jobId:h.jobId,startYear:h.startYear,rankTier:h.rankTier};
}
function match(s:CharacterState,v:unknown):v is AppointmentRef {
  if(!v||typeof v!=='object')return false;
  const r=v as AppointmentRef;
  if(!integer(r.index)||r.index<0||!integer(r.startYear)||r.startYear>s.currentYear||!integer(r.rankTier)||r.rankTier<1||r.rankTier>20||typeof r.jobId!=='string')return false;
  const h=s.careerHistory[r.index];return !!h&&h.source!=='sovereign-scenario'&&h.jobId===r.jobId&&h.startYear===r.startYear&&h.rankTier===r.rankTier;
}
function same(a:AppointmentRef|undefined,b:AppointmentRef|undefined){return !!a&&!!b&&a.index===b.index&&a.jobId===b.jobId&&a.startYear===b.startYear&&a.rankTier===b.rankTier;}
export function currentPromotionAppointment(s:CharacterState):AppointmentRef|undefined {
  const open=s.careerHistory.flatMap((h,index)=>h.endYear==null?[reference(h,index)]:[]);
  const r=open[0];return open.length===1&&r.jobId===s.currentJobId&&match(s,r)?r:undefined;
}
export function startPromotionGoal(s:CharacterState):PromotionGoal {
  return {version:1,owner:s.id,route:route(s),pinnedYear:s.currentYear,historyLength:s.careerHistory.length,appointment:currentPromotionAppointment(s)};
}
/** Validates actual historical rows; never derives completion from merit, rank, or titles. */
export function readPromotionGoal(raw:unknown,s:CharacterState):PromotionGoal|undefined {
  if(s.pinnedTodayGoalId!=='earn_promotion'||!raw||typeof raw!=='object')return;
  const g=raw as PromotionGoal;
  if(g.version!==1||g.owner!==s.id||g.route!==route(s)||!integer(g.pinnedYear)||g.pinnedYear>s.currentYear||g.pinnedYear<s.currentYear-s.age||!integer(g.historyLength)||g.historyLength<0||g.historyLength>s.careerHistory.length)return;
  if(g.appointment!==undefined&&(!match(s,g.appointment)||g.appointment.startYear>g.pinnedYear||g.appointment.index>=g.historyLength))return;
  const value:PromotionGoal={version:1,owner:g.owner,route:g.route,pinnedYear:g.pinnedYear,historyLength:g.historyLength,appointment:g.appointment?reference(s.careerHistory[g.appointment.index],g.appointment.index):undefined};
  if(g.completed!==undefined){
    const r=g.completed;
    if(!r||!integer(r.year)||r.year<g.pinnedYear||r.year>s.currentYear||!match(s,r.from)||!match(s,r.to)||r.to.index!==r.from.index+1||r.to.index<g.historyLength||r.to.rankTier<r.from.rankTier||r.to.rankTier>r.from.rankTier+1||s.careerHistory[r.from.index].endYear!==r.year||s.careerHistory[r.to.index].startYear!==r.year||s.careerHistory[r.to.index].promoted!==true||(!g.appointment&&r.from.index<g.historyLength)||(g.appointment&&!same(g.appointment,r.from)))return;
    value.completed={year:r.year,from:reference(s.careerHistory[r.from.index],r.from.index),to:reference(s.careerHistory[r.to.index],r.to.index)};
  }
  return value;
}
export function goalAppointmentMatches(g:PromotionGoal,s:CharacterState):boolean {
  const current=currentPromotionAppointment(s);
  return g.appointment?same(g.appointment,current):!!current&&current.index>=g.historyLength;
}
/** Only invoked after actual canonical promotion commits a new career entry. */
export function settlePromotionGoal(before:CharacterState,after:CharacterState):PromotionGoal|undefined {
  if(before.pinnedTodayGoalId!=='earn_promotion'||before.id!==after.id||route(before)!==route(after))return;
  // Legacy pins have no stored anchor. Their next real promotion can establish
  // factual completion, but a prior rank or merit score can never do so.
  const g=readPromotionGoal(before.promotionGoal,before)??(before.promotionGoal===undefined?startPromotionGoal(before):undefined);
  if(!g||g.completed||!goalAppointmentMatches(g,before))return g;
  const from=currentPromotionAppointment(before),to=currentPromotionAppointment(after);
  if(!from||!to)return g;
  return readPromotionGoal({...g,completed:{year:after.currentYear,from,to}},after)??g;
}
export function forkPromotionGoal(before:CharacterState,after:CharacterState){
  const g=readPromotionGoal(before.promotionGoal,before);
  return g&&before.id===after.id?readPromotionGoal({...g,route:route(after)},after):undefined;
}
