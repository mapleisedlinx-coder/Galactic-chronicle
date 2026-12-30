import type { CharacterState as Life } from '../types';
import type { InstitutionKind } from '../settlements/model';
import type { DecisionAnchor } from '../people/decisionAnchors';

export type EchoKind=DecisionAnchor['kind']|'saga';
export type EchoChoice='renew'|'boundary'|'archive';
export type LivingEcho={
  id:string;personId:string;personName:string;kind:EchoKind;source:string;originYear:number;originAge:number;
  dueYear:number;chapter:0|1|2;owner:string;lastChoice?:EchoChoice;lastYear?:number;result?:string;
  inheritedFrom?:string;closed?:boolean;
};
export type Steward={planet:string;kind:InstitutionKind;personId:string;name:string;since:number;until:number;lastProjectYear?:number};
export type InstitutionRecord={year:number;planet:string;kind:InstitutionKind;text:string};
export type UnwrittenBook={owner:string;lastYear:number;echoes:LivingEcho[];stewards:Steward[];reports:InstitutionRecord[];recordedIds?:string[];lastResponseYear?:number};
const kinds=['school','support','conflict','repair','saga'];
const institutions=['clinic','school','market','housing'];
const choices=['renew','boundary','archive'];
const validYear=(v:unknown):v is number=>Number.isSafeInteger(v)&&Math.abs(v as number)<1000000;
const str=(v:unknown,n:number):v is string=>typeof v==='string'&&v.length>0&&v.length<=n;
export const blankUnwritten=(s:Life):UnwrittenBook=>({owner:s.id,lastYear:s.currentYear-1,echoes:[],stewards:[],reports:[]});
export const unwrittenBook=(s:Life):UnwrittenBook=>s.unwrittenPaths?.owner===s.id?s.unwrittenPaths:blankUnwritten(s);
export function readUnwrittenBook(raw:UnwrittenBook|undefined,owner:string,year:number):UnwrittenBook|undefined{
  if(!raw||raw.owner!==owner||!validYear(raw.lastYear)||raw.lastYear>year)return;
  const seen=new Set<string>();
  const echoes=Array.isArray(raw.echoes)?raw.echoes.filter(e=>e&&e.owner===owner&&str(e.id,500)&&!seen.has(e.id)&&seen.add(e.id)&&str(e.personId,350)&&str(e.personName,160)&&kinds.includes(e.kind)&&str(e.source,650)&&validYear(e.originYear)&&e.originYear<=year&&Number.isInteger(e.originAge)&&e.originAge>=6&&e.originAge<=1000&&validYear(e.dueYear)&&e.dueYear>=e.originYear&&e.dueYear<=year+100&&[0,1,2].includes(e.chapter)&&(!e.lastChoice||choices.includes(e.lastChoice))&&(!e.lastYear||validYear(e.lastYear)&&e.lastYear<=year)).slice(0,32).map(e=>({...e,inheritedFrom:str(e.inheritedFrom,160)?e.inheritedFrom:undefined,result:str(e.result,600)?e.result:undefined,closed:e.closed===true||e.chapter===2})):[];
  const posted=new Set<string>(),appointed=new Set<string>();
  const stewards=Array.isArray(raw.stewards)?raw.stewards.filter(r=>r&&str(r.planet,100)&&institutions.includes(r.kind)&&str(r.personId,350)&&str(r.name,160)&&validYear(r.since)&&r.since<=year&&validYear(r.until)&&r.until>=r.since&&r.until<=year+4&&!posted.has(r.planet+'/'+r.kind)&&!appointed.has(r.personId)&&posted.add(r.planet+'/'+r.kind)&&appointed.add(r.personId)).slice(0,32).map(r=>({...r,lastProjectYear:validYear(r.lastProjectYear)&&r.lastProjectYear<=year?r.lastProjectYear:undefined})):[];
  const reports=Array.isArray(raw.reports)?raw.reports.filter(r=>r&&validYear(r.year)&&r.year<=year&&str(r.planet,100)&&institutions.includes(r.kind)&&str(r.text,400)).slice(0,24):[];
  return {owner,lastYear:raw.lastYear,echoes,stewards,reports,recordedIds:Array.isArray(raw.recordedIds)?[...new Set(raw.recordedIds.filter(x=>str(x,500)))].slice(-512):undefined,lastResponseYear:validYear(raw.lastResponseYear)&&raw.lastResponseYear<=year?raw.lastResponseYear:undefined};
}
