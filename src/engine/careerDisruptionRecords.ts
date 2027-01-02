import type {CharacterState as Life} from './types';
import type {CareerDisruptionReceipt,CareerNetwork} from './careerNetwork';

const text=(v:unknown):v is string=>typeof v==='string'&&v.length>0&&v.length<=250;
const year=(v:unknown,s:Life):v is number=>Number.isSafeInteger(v)&&Number(v)>=s.currentYear-s.age&&Number(v)<=s.currentYear;
function readReceipt(s:Life,raw:unknown):CareerDisruptionReceipt|undefined{
 if(!raw||typeof raw!=='object')return;
 const r=raw as CareerDisruptionReceipt;
 if(r.owner!==s.id||r.route!==(s.timeline?.id??s.id)||r.outcome!=='closed'||!text(r.jobId)||!text(r.employerId)||!text(r.planetId)||!text(r.causeId)||
   !year(r.year,s)||!year(r.startedYear,s)||r.startedYear>r.year||!Number.isSafeInteger(r.historyIndex)||r.historyIndex<0||
   !Number.isSafeInteger(r.severance)||r.severance<0)return;
 const row=s.careerHistory[r.historyIndex];
 if(!row||row.jobId!==r.jobId||row.startYear!==r.startedYear||row.endYear!==r.year||!r.employerId.startsWith(row.factionId+'/'+r.planetId+'/'))return;
 return {owner:r.owner,route:r.route,year:r.year,causeId:r.causeId,jobId:r.jobId,employerId:r.employerId,planetId:r.planetId,
   historyIndex:r.historyIndex,startedYear:r.startedYear,severance:r.severance,outcome:'closed'};
}
/** Save-compatible receipt identity. An exact duplicate is not a new closure;
 * conflicting claims for one historical appointment are excluded, not guessed. */
export function readCareerDisruptions(s:Life):CareerDisruptionReceipt[]{
 const n=s.careerNetwork;
 if(!n||n.owner!==s.id)return [];
 const records=new Map<number,CareerDisruptionReceipt>(),conflicts=new Set<number>();
 for(const raw of [...(Array.isArray(n.disruptions)?n.disruptions.slice(-8):[]),n.lastDisruption]){
  const r=readReceipt(s,raw);if(!r)continue;
  const prior=records.get(r.historyIndex);
  if(prior&&JSON.stringify(prior)!==JSON.stringify(r))conflicts.add(r.historyIndex);
  else records.set(r.historyIndex,r);
 }
 return [...records.values()].filter(r=>!conflicts.has(r.historyIndex)).sort((a,b)=>a.year-b.year||a.historyIndex-b.historyIndex).slice(-8);
}
export function restoreCareerDisruptions(s:Life):CareerNetwork|undefined{
 const n=s.careerNetwork;if(!n)return;
 if(n.lastDisruption===undefined&&n.disruptions===undefined)return n;
 const records=readCareerDisruptions(s);
 return {...n,lastDisruption:records.at(-1),disruptions:records.length?records:undefined};
}
export function recordCareerDisruption(s:Life,r:CareerDisruptionReceipt):Life{
 const n=s.careerNetwork;if(!n||n.owner!==s.id||!readReceipt(s,r))return s;
 const records=[...readCareerDisruptions(s).filter(x=>x.historyIndex!==r.historyIndex),r].slice(-8);
 return {...s,careerNetwork:{...n,lastDisruption:r,disruptions:records}};
}

/** A legitimate same-life checkpoint carries its already settled history,
 * but gives a new route its own receipt identity. No payout is replayed. */
export function forkCareerDisruptions(before:Life,after:Life):CareerNetwork|undefined{
 const n=after.careerNetwork;if(!n||n.owner!==after.id)return;
 if(n.lastDisruption===undefined&&n.disruptions===undefined)return n;
 const records=before.id===after.id?readCareerDisruptions(before).map(r=>({...r,route:after.timeline?.id??after.id})):[];
 return {...n,lastDisruption:records.at(-1),disruptions:records.length?records:undefined};
}
