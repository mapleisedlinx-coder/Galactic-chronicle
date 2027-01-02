import type {CharacterState as Life} from '../types';
import type {WorkAppointment} from './model';
import {careerArcTimeline} from '../careerArcs/context';
import {readApexProof} from '../governance/apexProof';
import {readSettlementBook} from '../settlements/model';
export type CareerProjectKind='clinical'|'research'|'technical'|'commerce'|'community'|'service';
export type ProjectEvidenceKind='field'|'duty'|'freight'|'community';
export type ProjectEvidence={kind:ProjectEvidenceKind;sourceId:string;year:number;title:string;cost?:number;gross?:number;margin?:number};
export type CareerProjectRecord={
 kind:CareerProjectKind;appointment:WorkAppointment;jobTitle:string;jobFaction:string;rankTier:number;specialty:string;employerName:string;
 openedYear:number;first?:ProjectEvidence;review?:{year:number;ap:number;source:ProjectEvidence};closedYear?:number;
};
export type CareerProjectBook={version:1;owner:string;projects:CareerProjectRecord[]};
const kinds:CareerProjectKind[]=['clinical','research','technical','commerce','community','service'];
const text=(v:unknown,max=1000):v is string=>typeof v==='string'&&v.length>0&&v.length<=max;
const int=(v:unknown,min:number,max:number):v is number=>Number.isSafeInteger(v)&&Number(v)>=min&&Number(v)<=max;
const y=(v:unknown,s:Life,min=s.currentYear-s.age)=>int(v,min,s.currentYear);
function evidence(raw:ProjectEvidence|undefined,s:Life,min:number):ProjectEvidence|undefined{
 if(!raw||!['field','duty','freight','community'].includes(raw.kind)||!text(raw.sourceId)||!text(raw.title,500)||!y(raw.year,s,min))return;
 const freight=raw.kind==='freight';
 if(freight&&(!int(raw.cost,0,100_000_000)||!int(raw.gross,0,100_000_000)||raw.margin!==raw.gross-raw.cost))return;
 if(!freight&&(raw.cost!==undefined||raw.gross!==undefined||raw.margin!==undefined))return;
 return {kind:raw.kind,sourceId:raw.sourceId,year:raw.year,title:raw.title,...(freight?{cost:raw.cost,gross:raw.gross,margin:raw.margin}:{})};
}
function validSource(r:ProjectEvidence,p:CareerProjectRecord,s:Life,current:boolean):boolean{
 if(r.kind==='field'||r.kind==='duty'){
  const prefix=p.appointment.jobId+(r.kind==='field'?'__op_':'__duty_')+p.specialty+'_';
  if(!r.sourceId.startsWith(prefix)||!r.sourceId.slice(prefix.length))return false;
  if(r.kind==='field'&&!['routine','tactical','high_stakes'].includes(r.sourceId.slice(prefix.length)))return false;
  // A newly documented current-year role source must still exist in the
  // actual earned-work ledger. Older snapshots remain factual accounts.
  return !current||r.year!==s.currentYear||!!readApexProof(s)?.outcomes.some(o=>o.id===r.sourceId&&o.kind===r.kind&&o.year===r.year);
 }
 if(r.kind==='community'){
  let id:unknown;try{id=JSON.parse(r.sourceId);}catch{return false;}
  if(!Array.isArray(id)||id.length!==5||id[0]!==p.appointment.planetId||!['clinic','school','market','housing'].includes(id[1])||!int(id[2],s.currentYear-s.age,r.year)||id[3]!==r.year||!['volunteer','fund','staff','coordinate'].includes(id[4]))return false;
  if(!current||r.year!==s.currentYear)return true;
  const b=readSettlementBook(s.settlements);
  return b?.owner===s.id&&!!b.projectReceipts?.some(v=>v.owner===s.id&&v.planet===id[0]&&v.kind===id[1]&&v.started===id[2]&&v.year===id[3]&&v.action===id[4]&&v.progressAfter>v.progressBefore&&
    (v.ap>0||v.apWaived===true||v.personalCredits>0)&&(!v.employerId||v.employerId===p.appointment.employerId&&v.jobId===p.appointment.jobId));
 }
 if(!r.sourceId.startsWith('freight/'))return false;
 // Preserve a real historical pre-fork paid delivery as memory; the actual
 // current-year report must match its source, signed margin and owner.
 return !current||r.year!==s.currentYear||!!s.winds?.reports.some(v=>v.owner===s.id&&v.action==='delivered'&&v.shipmentId===r.sourceId&&v.year===r.year&&v.amount===r.gross&&
  v.delivery?.from===p.appointment.planetId&&v.delivery.cost===r.cost&&v.delivery.gross===r.gross&&v.delivery.margin===r.margin);
}
const key=(r:CareerProjectRecord)=>JSON.stringify(r.appointment);
export function readCareerProjects(raw:unknown,s:Life):CareerProjectBook|undefined{
 if(!raw||typeof raw!=='object')return;
 const b=raw as CareerProjectBook;
 if(b.version!==1||b.owner!==s.id||!Array.isArray(b.projects))return;
 const projects:CareerProjectRecord[]=[],seen=new Set<string>();
 for(const p of b.projects.slice(0,12)){
  const a=p?.appointment;
  if(!p||!a||!kinds.includes(p.kind)||!text(p.jobTitle)||!text(p.jobFaction)||!text(p.specialty,100)||!text(p.employerName)||!int(p.rankTier,1,5)||
    !text(a.jobId)||!text(a.employerId)||!text(a.planetId)||!text(a.route)||!int(a.historyIndex,0,s.careerHistory.length-1)||
    !y(a.startYear,s)||!y(a.assignedYear,s)||!y(p.openedYear,s,Math.max(a.startYear,a.assignedYear)))continue;
  const h=s.careerHistory[a.historyIndex];
  if(h.jobId!==a.jobId||h.title!==p.jobTitle||h.rankTier!==p.rankTier||h.factionId!==p.jobFaction||h.startYear!==a.startYear||
    h.endYear!=null&&p.openedYear>h.endYear)continue;
  const current=h.endYear==null&&s.currentJobId===a.jobId;
  const first=evidence(p.first,s,p.openedYear);
  if(p.first&&!first||first&&!validSource(first,p,s,current)||first&&p.kind==='community'&&first.kind!=='community'||first&&p.kind!=='community'&&!['field','duty'].includes(first.kind))continue;
  let review:CareerProjectRecord['review'];
  if(p.review){
   const source=evidence(p.review.source,s,(first?.year??s.currentYear)+1);
   if(!first||!source||!validSource(source,p,s,current)||p.review.year!==source.year||!y(p.review.year,s,source.year)||!int(p.review.ap,0,1)||source.sourceId===first.sourceId||
     h.endYear!=null&&p.review.year>h.endYear||
     (p.kind==='commerce'?source.kind!=='freight':!['field','duty'].includes(source.kind)))continue;
   review={year:p.review.year,ap:p.review.ap,source};
  }
  if(p.closedYear!==undefined&&(!y(p.closedYear,s,p.openedYear)||review||first&&p.closedYear<first.year))continue;
  const r:CareerProjectRecord={kind:p.kind,appointment:{jobId:a.jobId,employerId:a.employerId,historyIndex:a.historyIndex,startYear:a.startYear,assignedYear:a.assignedYear,route:a.route,planetId:a.planetId},jobTitle:p.jobTitle,jobFaction:p.jobFaction,rankTier:p.rankTier,specialty:p.specialty,employerName:p.employerName,openedYear:p.openedYear,first,review,closedYear:p.closedYear};
  if(seen.has(key(r)))continue;seen.add(key(r));projects.push(r);
 }
 return {version:1,owner:s.id,projects};
}
export const careerProjectBook=(s:Life)=>readCareerProjects(s.careerProject,s)??{version:1 as const,owner:s.id,projects:[]};
export function forkCareerProjects(before:Life,after:Life):CareerProjectBook|undefined{
 const b=readCareerProjects(before.careerProject,before);
 if(!b||before.id!==after.id||before.currentYear!==after.currentYear)return;
 const old=careerArcTimeline(before),next=careerArcTimeline(after);
 return {...b,projects:b.projects.map(p=>p.appointment.route===old?{...p,appointment:{...p.appointment,route:next}}:p)};
}
