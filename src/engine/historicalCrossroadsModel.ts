import type {CharacterState as Life,GameCatalog} from './types';
import {archiveAndRecentChronicle} from './chronicle/milestoneArchive';
export type CrossroadsChoice='remember'|'talk'|'decline';
export type CrossroadsResponse={choice:CrossroadsChoice;year:number;age:number;ap:number;actorId?:string;actorKey?:string;actorName?:string;affinityDelta?:number;entryId:string};
export type HistoricalCrossroadsReceipt={owner:string;route:string;earnedRoute:string;transitionId:string;choiceId:string;title:string;choiceLabel:string;sourceChronicleId:string;sourceTitle:string;year:number;age:number;fromEraId:string;toEraId:string;fromFactionId:string;toFactionId:string;planetId?:string;fromJobId:string|null;toJobId:string|null;expiresYear:number;response?:CrossroadsResponse};
export type HistoricalCrossroadsBook={owner:string;route:string;version:1;records:HistoricalCrossroadsReceipt[]};
export type AncestorCrossroads={sourceOwner:string;sourceRoute:string;transitionId:string;title:string;year:number;age:number;fromEraId:string;toEraId:string;planetId?:string;choiceLabel:string;response?:CrossroadsChoice};
const word=(v:unknown,max=512):v is string=>typeof v==='string'&&v.length>0&&v.length<=max;
const integer=(v:unknown):v is number=>Number.isSafeInteger(v);
const route=(s:Life)=>s.timeline?.id??s.id;
const choice=(v:unknown):v is CrossroadsChoice=>v==='remember'||v==='talk'||v==='decline';
const nullableId=(v:unknown)=>v===null||word(v);
const bounded=16;
export const HISTORICAL_CROSSROADS_AP_KEY='historical-crossroads';
export function historicalCrossroadsReceipts(s:Life,c?:GameCatalog):HistoricalCrossroadsReceipt[]{
 const b=s.historicalCrossroads;if(!b||b.version!==1||b.owner!==s.id||b.route!==route(s)||!Array.isArray(b.records)||!b.records.length)return [];
 const chronicle=archiveAndRecentChronicle(s),seen=new Set<string>(),rows:HistoricalCrossroadsReceipt[]=[];
 for(const r of b.records.slice(0,bounded)){
  if(!r||r.owner!==s.id||r.route!==route(s)||!word(r.earnedRoute)||!word(r.transitionId)||seen.has(r.transitionId)||!s.triggeredTransitions.includes(r.transitionId)||!word(r.choiceId)||!word(r.title)||!word(r.choiceLabel)||!word(r.sourceChronicleId)||!word(r.sourceTitle)||!integer(r.year)||r.year>s.currentYear||!integer(r.age)||r.age<0||r.age>s.age||r.expiresYear!==r.year+1||!word(r.fromEraId)||!word(r.toEraId)||!word(r.fromFactionId)||!word(r.toFactionId)||r.planetId!==undefined&&!word(r.planetId)||!nullableId(r.fromJobId)||!nullableId(r.toJobId))continue;
  if(c&&!c.transitions.some(t=>t.id===r.transitionId&&t.to_era===r.toEraId))continue;
  const source=chronicle.filter(e=>e.year===r.year&&e.age===r.age&&e.title===r.sourceTitle&&['milestone','death'].includes(e.type));
  if(source.length!==1||source[0].id!==r.sourceChronicleId)continue;
  const p=r.response;
  if(p!==undefined&&(!p||!choice(p.choice)||!integer(p.year)||p.year<r.year||p.year>r.expiresYear||p.year>s.currentYear||!integer(p.age)||p.age<r.age||p.age>s.age||!integer(p.ap)||p.ap<0||p.ap>1||!word(p.entryId)||!chronicle.some(e=>e.id===p.entryId&&e.year===p.year&&e.age===p.age&&e.title==='Historical crossroads · '+r.title&&e.type==='milestone')||p.choice==='talk'&&(!word(p.actorId)||!word(p.actorKey)||!word(p.actorName)||!integer(p.affinityDelta)||p.affinityDelta<0||p.affinityDelta>3)||p.year===s.currentYear&&s.annualApLedger?.actionUsage?.[HISTORICAL_CROSSROADS_AP_KEY]!==1||p.choice!=='talk'&&(p.ap!==0||p.actorId!==undefined||p.actorKey!==undefined||p.actorName!==undefined||p.affinityDelta!==undefined)))continue;
  seen.add(r.transitionId);rows.push({owner:r.owner,route:r.route,earnedRoute:r.earnedRoute,transitionId:r.transitionId,choiceId:r.choiceId,title:r.title,choiceLabel:r.choiceLabel,sourceChronicleId:r.sourceChronicleId,sourceTitle:r.sourceTitle,year:r.year,age:r.age,fromEraId:r.fromEraId,toEraId:r.toEraId,fromFactionId:r.fromFactionId,toFactionId:r.toFactionId,planetId:r.planetId,fromJobId:r.fromJobId,toJobId:r.toJobId,expiresYear:r.expiresYear,...(p?{response:{choice:p.choice,year:p.year,age:p.age,ap:p.ap,entryId:p.entryId,...(p.choice==='talk'?{actorId:p.actorId,actorKey:p.actorKey,actorName:p.actorName,affinityDelta:p.affinityDelta}:{})}}:{})});
 }
 return rows;
}
export function readHistoricalCrossroads(s:Life):HistoricalCrossroadsBook|undefined{
 const records=historicalCrossroadsReceipts(s);return records.length?{owner:s.id,route:route(s),version:1,records}:undefined;
}
export function forkHistoricalCrossroads(before:Life,after:Life):HistoricalCrossroadsBook|undefined{
 if(before.id!==after.id)return;const book=readHistoricalCrossroads(before);return book?{...book,route:route(after),records:book.records.map(r=>({...r,route:route(after)}))}:undefined;
}
/** Ancestor summaries describe a real predecessor source, never an appointment or a live offer. */
export function latestAncestorCrossroads(s:Life):AncestorCrossroads|undefined{
 const r=historicalCrossroadsReceipts(s)[0];return r?{sourceOwner:r.owner,sourceRoute:r.earnedRoute,transitionId:r.transitionId,title:r.title,year:r.year,age:r.age,fromEraId:r.fromEraId,toEraId:r.toEraId,planetId:r.planetId,choiceLabel:r.choiceLabel,response:r.response?.choice}:undefined;
}
export function readAncestorCrossroads(raw:unknown,maxYear:number):AncestorCrossroads|undefined{
 const r=raw as AncestorCrossroads|undefined;if(!r||!word(r.sourceOwner)||!word(r.sourceRoute)||!word(r.transitionId)||!word(r.title)||!integer(r.year)||r.year>maxYear||!integer(r.age)||r.age<0||!word(r.fromEraId)||!word(r.toEraId)||r.planetId!==undefined&&!word(r.planetId)||!word(r.choiceLabel)||r.response!==undefined&&!choice(r.response))return;
 return {sourceOwner:r.sourceOwner,sourceRoute:r.sourceRoute,transitionId:r.transitionId,title:r.title,year:r.year,age:r.age,fromEraId:r.fromEraId,toEraId:r.toEraId,planetId:r.planetId,choiceLabel:r.choiceLabel,response:r.response};
}
