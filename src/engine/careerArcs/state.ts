import type { CharacterState } from '../types';
import type { CareerArcBook,CareerArcOrigin,CareerArcReceipt,CareerArcRecord } from './model';
import { careerArcDefinitionsById } from './definitions';
import { masterySpecialties } from '../professionMasteryCases';

export const MAX_ACTIVE_CAREER_ARCS=2;
export const MAX_CAREER_ARCS=22;
const isRecord=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v);
const text=(v:unknown,max=500):v is string=>typeof v==='string'&&v.length>0&&v.length<=max;
const year=(v:unknown,now:number):v is number=>typeof v==='number'&&Number.isSafeInteger(v)&&v<=now;
const age=(v:unknown,now:number):v is number=>year(v,now)&&v>=0;
const small=(v:unknown,lo:number,hi:number):v is number=>typeof v==='number'&&Number.isSafeInteger(v)&&v>=lo&&v<=hi;
const id=(v:unknown):v is string=>text(v,240)&&/^[a-zA-Z0-9._:/%+-]+$/.test(v);
const specialtyNames=new Set<string>(masterySpecialties);
const outcomes=new Set(['success','failure','declined','recovered','recorded']);
function readOrigin(raw:unknown,now:number,maxAge:number,profession:string):CareerArcOrigin|undefined {
  if(!isRecord(raw)||!year(raw.year,now)||!age(raw.age,maxAge)||raw.age<18||
    !id(raw.jobId)||!text(raw.jobTitle)||!id(raw.jobFaction)||!id(raw.employerId)||!text(raw.employerName)||
    !year(raw.assignedYear,raw.year)||raw.profession!==profession||(typeof raw.specialty!=='string'||!specialtyNames.has(raw.specialty))||
    !small(raw.band,0,4)||!id(raw.era)||!id(raw.faction)||!id(raw.planet)||!text(raw.timeline,800)||
    !small(raw.historyIndex,-1,100000))return;
  const person=raw.personId===undefined ? {} :
    id(raw.personId)&&text(raw.personName)&&text(raw.personRole)&&(raw.personIdentityKey===undefined||text(raw.personIdentityKey,800))?{personId:raw.personId,personName:raw.personName,personRole:raw.personRole,...(raw.personIdentityKey?{personIdentityKey:raw.personIdentityKey}:{})}:undefined;
  if(!person)return;
  return {year:raw.year,age:raw.age,jobId:raw.jobId,jobTitle:raw.jobTitle,jobFaction:raw.jobFaction,
    employerId:raw.employerId,employerName:raw.employerName,assignedYear:raw.assignedYear,
    profession:raw.profession,specialty:raw.specialty,band:raw.band,era:raw.era,faction:raw.faction,planet:raw.planet,
    timeline:raw.timeline,historyIndex:raw.historyIndex,...person} as CareerArcOrigin;
}
function readArc(raw:unknown,now:number,maxAge:number,offer:boolean):CareerArcRecord|undefined {
  if(!isRecord(raw)||!id(raw.defId)||raw.id!==raw.defId||!Array.isArray(raw.receipts))return;
  const def=careerArcDefinitionsById.get(raw.defId);if(!def)return;
  const origin=readOrigin(raw.origin,now,maxAge,def.profession);if(!origin)return;
  if(!year(raw.dueYear,now+5)||raw.dueYear<origin.year)return;
  if(offer?raw.receipts.length!==0:raw.receipts.length<1||raw.receipts.length>3)return;
  const receipts:CareerArcReceipt[]=[];
  for(const [i,r] of raw.receipts.entries()){
    if(!isRecord(r)||!year(r.year,now)||r.year<origin.year||!age(r.age,maxAge)||r.age<origin.age||
      (i>0&&(r.year<=receipts[i-1].year||r.age<receipts[i-1].age))||!text(r.choice,100)||(typeof r.outcome!=='string'||!outcomes.has(r.outcome))||
      !text(r.summary,1800)||!small(r.ap,0,1)||!small(r.merit,-6,6)||!small(r.affinity,-3,8)||!small(r.morale,-4,0)||
      (r.personId!==undefined&&r.personId!==origin.personId))return;
    if(i===0&&r.choice!=='decline'&&!def.approaches.some(a=>a.id===r.choice))return;
    if(i===1&&!['repair','followup','archive'].includes(r.choice))return;
    if(i===2&&!['preserve','private'].includes(r.choice))return;
    if((r.choice==='decline')!==(r.outcome==='declined'))return;
    if(i===0&&r.choice!=='decline'&&!['success','failure'].includes(r.outcome))return;
    if(i===1&&r.choice==='repair'&&(receipts[0].outcome!=='failure'||!['recovered','failure'].includes(r.outcome)))return;
    if(i===1&&r.choice==='followup'&&(receipts[0].outcome!=='success'||!['success','recorded'].includes(r.outcome)))return;
    if((r.choice==='archive'||i===2)&&r.outcome!=='recorded')return;
    if((r.choice==='decline'||r.choice==='archive'||i===2||def.approaches.some(a=>a.id===r.choice&&a.mode==='evidence'))&&(r.ap!==0||r.merit!==0||r.affinity!==0||r.morale!==0||r.personId!==undefined))return;
    if(r.choice==='decline'&&raw.receipts.length!==1)return;
    receipts.push({year:r.year,age:r.age,choice:r.choice,outcome:r.outcome,summary:r.summary,
      ap:r.ap,merit:r.merit,affinity:r.affinity,morale:r.morale,personId:r.personId} as CareerArcReceipt);
  }
  const expectedClosed=receipts[0]?.choice==='decline'?'declined':receipts.length===3?'completed':undefined;
  if(raw.closedReason!==expectedClosed&&raw.closedReason!==undefined)return;
  if(offer&&raw.dueYear!==origin.year)return;
  if(receipts.length&&raw.dueYear<receipts.at(-1)!.year)return;
  return {id:raw.defId,defId:raw.defId,origin,dueYear:raw.dueYear,receipts,closedReason:expectedClosed};
}
export function readCareerArcs(raw:unknown,owner:string,now:number,maxAge:number):CareerArcBook|undefined {
  if(!isRecord(raw)||raw.owner!==owner||raw.version!==1||!Array.isArray(raw.arcs))return;
  const arcs:CareerArcRecord[]=[];const seen=new Set<string>();
  for(const candidate of raw.arcs.slice(0,MAX_CAREER_ARCS)){
    const a=readArc(candidate,now,maxAge,false);
    if(!a||seen.has(a.id)||(!a.closedReason&&arcs.filter(v=>!v.closedReason).length>=MAX_ACTIVE_CAREER_ARCS))continue;
    seen.add(a.id);arcs.push(a);
  }
  const offer=readArc(raw.offer,now,maxAge,true);
  const validOffer=offer&&offer.origin.year===now&&!seen.has(offer.id)&&arcs.filter(v=>!v.closedReason).length<MAX_ACTIVE_CAREER_ARCS?offer:undefined;
  const inherited=isRecord(raw.inherited)&&id(raw.inherited.id)&&text(raw.inherited.title)&&text(raw.inherited.parent)&&
    text(raw.inherited.summary,1800)&&text(raw.inherited.careerLabel)&&year(raw.inherited.year,now)
    ? {id:raw.inherited.id,title:raw.inherited.title,parent:raw.inherited.parent,summary:raw.inherited.summary,careerLabel:raw.inherited.careerLabel,year:raw.inherited.year,resolved:raw.inherited.resolved===true}:undefined;
  const latestDecision=Math.max(-Infinity,...arcs.flatMap(a=>a.receipts.map(r=>r.year)));
  const rawDecision=year(raw.lastDecisionYear,now)?raw.lastDecisionYear:-Infinity;
  const lastDecision=Math.max(latestDecision,rawDecision);
  return {owner,version:1,arcs,offer:validOffer,inherited,
    lastOfferYear:year(raw.lastOfferYear,now)?raw.lastOfferYear:validOffer?.origin.year,
    lastDecisionYear:Number.isFinite(lastDecision)?lastDecision:undefined};
}
export function careerArcBook(s:CharacterState):CareerArcBook {
  return readCareerArcs(s.careerArcs,s.id,s.currentYear,s.age)??{owner:s.id,version:1,arcs:[]};
}
