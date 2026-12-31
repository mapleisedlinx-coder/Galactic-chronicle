import type {CharacterState as Life,GameCatalog} from './types';
import {planetEconomy} from './regions';
import {regionalCausesAt,type RegionalCause} from './regionalCauses';
import {registeredResidenceId} from './settlements/model';

export type RegionalPerspective='station'|'residence'|'employer'|'business'|'institution'|'freight';
export type RegionalRecord={key:string;cause:RegionalCause;observedFrom:number;observedThrough:number;endedYear?:number;originOwner:string;originRoute:string;perspectives:RegionalPerspective[];lastSelectedYear?:number};
export type RegionalEffect={id:string;owner:string;route:string;year:number;causeId:string;planet:string;system:'household'|'company'|'employment'|'freight'|'settlement';sourceId:string;amount?:number;amountScope?:'whole-line'|'actual-transfer';outcome?:string};
export type RegionalLedger={version:1;owner:string;route:string;throughYear:number;records:RegionalRecord[];effects:RegionalEffect[]};
export const REGIONAL_RECORD_LIMIT=500,REGIONAL_EFFECT_LIMIT=240;
const route=(s:Life)=>s.timeline?.id??s.id;
const int=Number.isSafeInteger;
const text=(x:unknown,n=800):x is string=>typeof x==='string'&&x.length>0&&x.length<=n;
const types:RegionalPerspective[]=['station','residence','employer','business','institution','freight'];
const sources=['condition','pulse','crisis','siege','border','timeline','region'];
const kinds=['supply','civic','recovery'];
const systems=['household','company','employment','freight','settlement'];
const keyFor=(cause:RegionalCause)=>JSON.stringify([cause.id,cause.planet]);
const effectKey=(e:Omit<RegionalEffect,'id'>)=>JSON.stringify([e.system,e.owner,e.route,e.year,e.sourceId,e.causeId,e.planet,e.outcome??'']);
function validCause(c:RegionalCause,year:number){
 return c&&text(c.id)&&text(c.planet,100)&&text(c.era,100)&&text(c.label,180)&&kinds.includes(c.kind)&&sources.includes(c.source)&&
 (c.startedYear===undefined||int(c.startedYear)&&c.startedYear<=year)&&(c.endsYear===undefined||int(c.endsYear)&&(c.startedYear===undefined||c.endsYear>c.startedYear))&&
 [c.pay,c.cost,c.business,c.cargo].every(v=>Number.isFinite(v)&&Math.abs(v)<=100)&&int(c.severity)&&c.severity>=0&&c.severity<=100&&int(c.magnitude)&&c.magnitude>=0&&c.magnitude<=100&&
 typeof c.blockade==='boolean'&&(c.actorId===undefined||text(c.actorId,100))&&(c.region===undefined||text(c.region,100));
}
function blank(s:Life):RegionalLedger{return {version:1,owner:s.id,route:route(s),throughYear:s.currentYear-1,records:[],effects:[]};}
export function readRegionalLedger(raw:unknown,s:Life):RegionalLedger|undefined{
 if(!raw||typeof raw!=='object')return;
 const b=raw as RegionalLedger;if(b.version!==1||b.owner!==s.id||b.route!==route(s)||!int(b.throughYear)||b.throughYear>s.currentYear||!Array.isArray(b.records)||!Array.isArray(b.effects))return;
 const keys=new Set<string>(),records:RegionalRecord[]=[];
 for(const r of b.records.slice(0,REGIONAL_RECORD_LIMIT)){
  if(!r||!validCause(r.cause,s.currentYear)||r.key!==keyFor(r.cause)||keys.has(r.key)||!int(r.observedFrom)||!int(r.observedThrough)||r.observedFrom>r.observedThrough||r.observedThrough>b.throughYear||
    (r.endedYear!==undefined&&(!int(r.endedYear)||r.endedYear<r.observedFrom||r.endedYear>s.currentYear))||
    (r.lastSelectedYear!==undefined&&(!int(r.lastSelectedYear)||r.lastSelectedYear<r.observedFrom||r.lastSelectedYear>r.observedThrough))||
    !text(r.originOwner)||!text(r.originRoute)||!Array.isArray(r.perspectives)||r.perspectives.some(p=>!types.includes(p)))continue;
  keys.add(r.key);const cause=r.cause;records.push({key:r.key,cause:{id:cause.id,kind:cause.kind,source:cause.source,era:cause.era,planet:cause.planet,startedYear:cause.startedYear,endsYear:cause.endsYear,label:cause.label,severity:cause.severity,magnitude:cause.magnitude,region:cause.region,pay:cause.pay,cost:cause.cost,business:cause.business,cargo:cause.cargo,blockade:cause.blockade,actorId:cause.actorId},observedFrom:r.observedFrom,observedThrough:r.observedThrough,endedYear:r.endedYear,originOwner:r.originOwner,originRoute:r.originRoute,perspectives:[...new Set(r.perspectives)],lastSelectedYear:r.lastSelectedYear});if(records.length>=REGIONAL_RECORD_LIMIT)break;
 }
 const seen=new Set<string>(),effects:RegionalEffect[]=[];
 for(const e of b.effects.slice(0,REGIONAL_EFFECT_LIMIT)){
  if(!e||!text(e.id)||seen.has(e.id)||!text(e.owner)||!text(e.route)||!int(e.year)||e.year>b.throughYear||!text(e.causeId)||!text(e.planet,100)||!text(e.sourceId)||!systems.includes(e.system)||
    (e.amount!==undefined&&!Number.isFinite(e.amount))||(e.amountScope!==undefined&&!['whole-line','actual-transfer'].includes(e.amountScope))||(e.outcome!==undefined&&!text(e.outcome,180))||!keys.has(JSON.stringify([e.causeId,e.planet])))continue;
  const id=effectKey(e);if(seen.has(id))continue;seen.add(id);effects.push({id,owner:e.owner,route:e.route,year:e.year,causeId:e.causeId,planet:e.planet,system:e.system,sourceId:e.sourceId,amount:e.amount,amountScope:e.amountScope,outcome:e.outcome});if(effects.length>=REGIONAL_EFFECT_LIMIT)break;
 }
 return {version:1,owner:b.owner,route:b.route,throughYear:b.throughYear,records,effects};
}
export function regionalLedger(s:Life):RegionalLedger{
 return readRegionalLedger(s.regionalCauses,s)??blank(s);
}
function perspectives(s:Life,c:GameCatalog){
 const out=new Map<string,RegionalPerspective[]>();
 const add=(id:string|undefined,p:RegionalPerspective)=>{if(!id||!c.planets.some(x=>x.id===id))return;const a=out.get(id)??[];if(!a.includes(p))out.set(id,[...a,p]);};
 add(s.currentPlanetId,'station');add(registeredResidenceId(s),'residence');
 const e=s.careerNetwork?.owner===s.id?s.careerNetwork.active:undefined;
 if(e&&s.currentJobId)add(e.planetId,'employer');
 // Headquarters is the actual isHeadquarters branch record, never current visitor location.
 const branches=s.businessEmpire?.branches??[];
 for(const b of branches.filter(x=>x.isHeadquarters))add(b.planetId,'business');
 const m=s.winds?.manifest;
 if(m&&m.owner===s.id&&m.route===route(s)&&int(m.year)&&m.year<=s.currentYear){add(m.from,'freight');add(m.to,'freight');}
 for(const report of s.winds?.reports??[])if(report.owner===s.id&&report.route===route(s)&&report.year===s.currentYear)add(report.planetId,'freight');
 for(const receipt of s.world?.pulse?.interventionReceipts??[])if(receipt.owner===s.id&&receipt.route===route(s)&&receipt.year===s.currentYear)add(receipt.planet,'institution');
 for(const b of branches.filter(x=>!x.isHeadquarters))add(b.planetId,'business');
 for(const v of s.ownedVenues??[])add(v.planetId,'business');
 for(const w of Object.values(s.settlements?.owner===s.id?s.settlements.worlds:{}))if(w.project&&w.planet===s.currentPlanetId)add(w.planet,'institution');
 return out;
}
/** Record only observed authoritative episodes at the player's existing actual
 * exposure sites. A cause no longer chosen by the economic quote may still be
 * an active physical restriction. Do not infer missing history in old saves. */
export function recordRegionalCauses(before:Life,after:Life,c:GameCatalog):Life{
 if(!before.alive||before.id!==after.id||route(before)!==route(after)||after.currentYear!==before.currentYear+1||after.sandboxRules?.challenge!=null)return after;
 const b=regionalLedger(after);if(b.throughYear>=after.currentYear)return after;
 const records=new Map(b.records.map(r=>[r.key,r]));
 const earlier=perspectives(before,c),later=perspectives(after,c),ids=[...new Set([...earlier.keys(),...later.keys()])].slice(0,24);
 function observe(s:Life,planet:string,roles:RegionalPerspective[],existingOnly=false){
  const q=planetEconomy(s,c,planet),facts=regionalCausesAt(s,planet);if(q.cause?.source==='region')facts.push(q.cause);
  for(const cause of facts){
   const key=keyFor(cause),old=records.get(key),selected=q.cause?.id===cause.id;
   if(existingOnly&&!old)continue;
   records.set(key,{key,cause,observedFrom:old?.observedFrom??s.currentYear,observedThrough:s.currentYear,originOwner:old?.originOwner??s.id,originRoute:old?.originRoute??route(s),
    perspectives:[...new Set([...(old?.perspectives??[]),...roles])],lastSelectedYear:selected?s.currentYear:old?.lastSelectedYear});
  }
  return new Set(facts.map(keyFor));
 }
 for(const planet of ids){
  const pre=earlier.get(planet),post=later.get(planet);
  if(pre)observe(before,planet,pre);
  if(post||pre){
   const active=observe(after,planet,post??[],!post);
   for(const [key,r] of records)if(r.cause.planet===planet&&!active.has(key)&&r.endedYear===undefined&&r.observedThrough<=after.currentYear-1)
    records.set(key,{...r,endedYear:after.currentYear});
  }
 }
 const effects=new Map(b.effects.map(e=>[e.id,e]));
 // Collect actual recorded owner-specific outcomes only, never apply money here.
 const career=after.careerNetwork as typeof after.careerNetwork & {lastDisruption?:{owner:string;route:string;year:number;causeId:string;jobId:string;employerId:string;planetId:string;severance:number;outcome:string}}|undefined;
 const loss=career?.lastDisruption;
 if(loss&&loss.owner===after.id&&loss.route===route(after)&&loss.year===after.currentYear&&Number.isFinite(loss.severance)){
  const effect:RegionalEffect={id:JSON.stringify(['employment',loss.owner,loss.route,loss.year,loss.jobId,loss.causeId]),owner:loss.owner,route:loss.route,year:loss.year,causeId:loss.causeId,planet:loss.planetId,system:'employment',sourceId:loss.jobId,amount:loss.severance,amountScope:'actual-transfer',outcome:loss.outcome};
  if(records.has(JSON.stringify([effect.causeId,effect.planet])))effects.set(effectKey(effect),{...effect,id:effectKey(effect)});
 }
 // References to actual settled lines: the number is the entire owner line,
 // never the loss attributable to one cause in isolation. Many sites can
 // reference the same line; do not aggregate these references as money.
 const receipt=after.lastBudget?.receipt;
 if(receipt?.ownerId===after.id&&receipt.year===after.currentYear){
  for(const line of receipt.lines){
   const causes=line.causes;
   if(line.year!==after.currentYear||line.owner!=='household'||!Number.isFinite(line.amount))continue;
   for(const cause of causes??[]){
    if(!records.has(JSON.stringify([cause.sourceId,cause.planetId])))continue;
    const id=JSON.stringify(['household',after.id,route(after),after.currentYear,line.sourceId,cause.sourceId,cause.planetId,cause.channel]);
    const effect:RegionalEffect={id,owner:after.id,route:route(after),year:after.currentYear,causeId:cause.sourceId,planet:cause.planetId,system:'household',sourceId:line.sourceId,amount:line.amount,amountScope:'whole-line',outcome:'Settled household line (includes all factors)'};effects.set(effectKey(effect),{...effect,id:effectKey(effect)});
   }
  }
 }
 const company=after.businessEmpire?.treasury?.lastAnnual;
 if(company&&company.year===after.currentYear){
  const operating=company.lines.find(l=>l.source==='operating-receipts');
  for(const cause of company.marketSites??[]){
   if(!records.has(JSON.stringify([cause.sourceId,cause.planetId]))||!operating||!Number.isFinite(operating.cashDelta))continue;
   const id=JSON.stringify(['company',after.id,route(after),after.currentYear,company.charterId,operating.source,cause.sourceId,cause.planetId]);
   const effect:RegionalEffect={id,owner:after.id,route:route(after),year:after.currentYear,causeId:cause.sourceId,planet:cause.planetId,system:'company',sourceId:operating.source,amount:operating.cashDelta,amountScope:'whole-line',outcome:'Settled company operating receipts (includes all factors)'};effects.set(effectKey(effect),{...effect,id:effectKey(effect)});
  }
 }
 for(const r of after.winds?.reports??[]){
  if(r.year!==after.currentYear||r.owner!==after.id||r.route!==route(after)||!r.causeId||!r.planetId||!r.shipmentId||!r.action||!records.has(JSON.stringify([r.causeId,r.planetId])))continue;
  const id=JSON.stringify(['freight',r.owner,r.route,r.year,r.shipmentId,r.action,r.causeId]);
  const effect:RegionalEffect={id,owner:r.owner,route:r.route,year:r.year,causeId:r.causeId,planet:r.planetId,system:'freight',sourceId:r.shipmentId,amount:Number.isFinite(r.amount)?r.amount:undefined,amountScope:'actual-transfer',outcome:r.action};effects.set(effectKey(effect),{...effect,id:effectKey(effect)});
 }
 for(const r of before.world?.pulse?.interventionReceipts??[]){
  if(r.year!==before.currentYear||r.owner!==before.id||r.route!==route(before)||!Number.isFinite(r.amount)||r.amount>=0||!records.has(JSON.stringify([r.causeId,r.planet])))continue;
  const e:RegionalEffect={id:'pending',owner:r.owner,route:r.route,year:r.year,causeId:r.causeId,planet:r.planet,system:'settlement',sourceId:'pulse-'+r.action,amount:r.amount,amountScope:'actual-transfer',outcome:r.action==='relief'?'Paid relief intervention':'Paid treaty sponsorship'};
  effects.set(effectKey(e),{...e,id:effectKey(e)});
 }
 const rows=[...records.values()].sort((a,d)=>Number(a.endedYear!==undefined)-Number(d.endedYear!==undefined)||d.observedThrough-a.observedThrough||a.key.localeCompare(d.key)).slice(0,REGIONAL_RECORD_LIMIT);
 const retained=new Set(rows.map(r=>r.key));
 const effectRows=[...effects.values()].filter(e=>retained.has(JSON.stringify([e.causeId,e.planet]))).sort((a,d)=>d.year-a.year||a.id.localeCompare(d.id)).slice(0,REGIONAL_EFFECT_LIMIT);
 return {...after,regionalCauses:{...b,throughYear:after.currentYear,records:rows,effects:effectRows}};
}
export function forkRegionalLedger(before:Life,next:Life):RegionalLedger|undefined{
 const book=readRegionalLedger(before.regionalCauses,before);return book?{...book,owner:next.id,route:route(next),records:book.records.map(r=>({...r,cause:{...r.cause},perspectives:[...r.perspectives]})),effects:book.effects.map(e=>({...e}))}:undefined;
}
export function inheritRegionalLedger(parent:Life,heir:Life):Life{
 const b=readRegionalLedger(parent.regionalCauses,parent);if(!b)return heir;
 return {...heir,regionalCauses:{...b,owner:heir.id,route:route(heir),throughYear:Math.min(b.throughYear,heir.currentYear),records:b.records.filter(r=>r.observedThrough<=heir.currentYear),effects:b.effects.filter(e=>e.year<=heir.currentYear)}};
}
