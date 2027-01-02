import type {CharacterState as Life} from './types';
import {sovereignScenarioRecord} from './sovereignScenario/model';
export type CouncilRole='advisor'|'comptroller';
export type CouncilSource={key:string;source:'scenario'|'earned';jobId:string;polity:string;siteId:string;startedYear:number;historyIndex:number};
export type CouncilMemberRecord={role:CouncilRole;id:string;identityKey:string;name:string;source:'authored'|'voluntary';appointedYear:number;appointedRevision:number;endedYear?:number;endedRevision?:number};
export type CouncilReview={year:number;revision:number;action:'hear'|'talk';actorIds:string[];proposals:string[];ap:number};
export type CouncilEpisode={office:CouncilSource;revision:number;members:CouncilMemberRecord[];reviews:CouncilReview[]};
export type SovereignCouncilBook={version:1;owner:string;route:string;episodes:CouncilEpisode[]};
export type CouncilApprovalMember={id:string;identityKey:string;appointmentYear:number;role:CouncilRole;affinity:number};
export type CouncilApprovalSource={officeKey:string;councilRevision:number;members:[CouncilApprovalMember,CouncilApprovalMember]};
export const councilRoute=(s:Life)=>s.timeline?.id??s.id;
export const councilOfficeKey=(x:Omit<CouncilSource,'key'>)=>JSON.stringify([x.source,x.jobId,x.polity,x.siteId,x.startedYear,x.historyIndex]);
const word=(v:unknown):v is string=>typeof v==='string'&&v.length>0&&v.length<=512;
const integer=(v:unknown):v is number=>Number.isSafeInteger(v);
const roles:CouncilRole[]=['advisor','comptroller'];
const role=(r:unknown):r is CouncilRole=>roles.includes(r as CouncilRole);
function officeValid(s:Life,o:CouncilSource):boolean{
 if(!o||!['scenario','earned'].includes(o.source)||!word(o.jobId)||!word(o.polity)||!word(o.siteId)||!integer(o.startedYear)||o.startedYear>s.currentYear||!integer(o.historyIndex)||o.historyIndex<0||o.key!==councilOfficeKey(o))return false;
 const h=s.careerHistory[o.historyIndex];if(!h||h.jobId!==o.jobId||h.factionId!==o.polity||h.startYear!==o.startedYear)return false;
 if(o.source==='scenario'){const r=sovereignScenarioRecord(s);return !!r&&h.source==='sovereign-scenario'&&r.jobId===o.jobId&&r.siteId===o.siteId&&r.factionId===o.polity&&r.startedYear===o.startedYear;}
 return h.source!=='sovereign-scenario';
}
export function readSovereignCouncil(s:Life):SovereignCouncilBook|undefined{
 const b=s.sovereignCouncil;if(!b||b.version!==1||b.owner!==s.id||b.route!==councilRoute(s)||!Array.isArray(b.episodes)||b.episodes.length>8)return;
 const episodes:CouncilEpisode[]=[],seen=new Set<string>();
 for(const e of b.episodes){
  if(!e||!officeValid(s,e.office)||seen.has(e.office.key)||!integer(e.revision)||e.revision<0||!Array.isArray(e.members)||e.members.length>40||!Array.isArray(e.reviews)||e.reviews.length>40)return;
  const members:CouncilMemberRecord[]=[];
  for(const m of e.members){
   if(!m||!role(m.role)||!word(m.id)||!word(m.identityKey)||!word(m.name)||m.id===s.id||!['authored','voluntary'].includes(m.source)||!integer(m.appointedYear)||m.appointedYear<e.office.startedYear||m.appointedYear>s.currentYear||!integer(m.appointedRevision)||m.appointedRevision<0||m.appointedRevision>e.revision||m.source==='authored'&&(e.office.source!=='scenario'||m.appointedRevision!==0||m.appointedYear!==e.office.startedYear||sovereignScenarioRecord(s)?.councilIds[roles.indexOf(m.role)]!==m.id)||m.source==='voluntary'&&m.appointedRevision===0)return;
   if((m.endedYear===undefined)!==(m.endedRevision===undefined)||m.endedYear!==undefined&&(!integer(m.endedYear)||m.endedYear<m.appointedYear||m.endedYear>s.currentYear||!integer(m.endedRevision)||m.endedRevision<=m.appointedRevision||m.endedRevision>e.revision))return;
   if(members.some(x=>(x.role===m.role||x.identityKey===m.identityKey||x.id===m.id)&&x.appointedRevision<(m.endedRevision??Infinity)&&m.appointedRevision<(x.endedRevision??Infinity)))return;
   members.push({...m});
  }
  const reviews:CouncilReview[]=[];
  for(const r of e.reviews){if(!r||!integer(r.year)||r.year<e.office.startedYear||r.year>s.currentYear||!integer(r.revision)||r.revision<0||r.revision>e.revision||!['hear','talk'].includes(r.action)||!Array.isArray(r.actorIds)||!r.actorIds.length||r.actorIds.length>2||!r.actorIds.every(word)||new Set(r.actorIds).size!==r.actorIds.length||!Array.isArray(r.proposals)||r.proposals.length!==r.actorIds.length||!r.proposals.every(word)||!integer(r.ap)||r.ap<0||r.ap>1)return;reviews.push({...r,actorIds:[...r.actorIds],proposals:[...r.proposals]});}
  seen.add(e.office.key);episodes.push({office:{...e.office},revision:e.revision,members,reviews});
 }
 return {version:1,owner:s.id,route:councilRoute(s),episodes};
}
export function sanitizeSovereignCouncil(s:Life):SovereignCouncilBook|undefined{
 return readSovereignCouncil(s)??(s.sovereignCouncil!==undefined?{version:1,owner:s.id,route:councilRoute(s),episodes:[]}:undefined);
}
export function forkSovereignCouncil(before:Life,after:Life):SovereignCouncilBook|undefined{
 if(before.id!==after.id)return;const b=sanitizeSovereignCouncil(before);return b?{...b,route:councilRoute(after)}:undefined;
}
export function councilMemberAt(e:CouncilEpisode,r:CouncilRole,revision=e.revision){return e.members.find(m=>m.role===r&&m.appointedRevision<=revision&&(m.endedRevision===undefined||revision<m.endedRevision));}
/** Historical compensation proof uses actual appointment membership intervals,
 * not current relationships, which may have moved, died or changed their role. */
export function historicalCouncilApprovalValid(s:Life,proof:{officeKey?:string;councilRevision?:number;members?:Array<{id:string;identityKey?:string;appointmentYear?:number;role?:CouncilRole}>}|undefined,year:number):boolean{
 const p=proof;if(!p||!Array.isArray(p.members)||p.members.length!==2||!p.members.every(m=>m&&word(m.id))||p.members[0].id===p.members[1].id)return false;
 if(p.officeKey===undefined&&p.councilRevision===undefined&&p.members.every(m=>m.identityKey===undefined&&m.appointmentYear===undefined&&m.role===undefined)){
  const r=sovereignScenarioRecord(s);return !!r&&year>=r.startedYear&&(r.endedYear===undefined||year<=r.endedYear)&&p.members.every((m,i)=>m.id===r.councilIds[i]);
 }
 if(!word(p.officeKey)||!integer(p.councilRevision))return false;
 const e=readSovereignCouncil(s)?.episodes.find(e=>e.office.key===p.officeKey);if(!e||p.councilRevision<0||p.councilRevision>e.revision||year<e.office.startedYear||year>s.currentYear)return false;
 return p.members.every((m,i)=>{const a=councilMemberAt(e,roles[i],p.councilRevision);return !!a&&m.role===roles[i]&&m.id===a.id&&m.identityKey===a.identityKey&&m.appointmentYear===a.appointedYear&&a.appointedYear<=year&&(a.endedYear===undefined||year<=a.endedYear);});
}
