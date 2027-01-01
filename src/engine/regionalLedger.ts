import {actualCareerStation} from './careerNetwork';
import {activeFreightManifest} from './freightManifest';
import type {CharacterState as Life,GameCatalog,EconomicExposure} from './types';
import {planetEconomy} from './regions';
import {regionalCausesAt,regionalRoutePressureFactsAt,type RegionalCause} from './regionalCauses';
import {worldIncomeSites} from './livingWorld';
import {registeredResidenceId} from './settlements/model';

export type RegionalPerspective='station'|'residence'|'employer'|'business'|'institution'|'freight';
export type RegionalRecord={key:string;cause:RegionalCause;observedFrom:number;observedThrough:number;endedYear?:number;originOwner:string;originRoute:string;perspectives:RegionalPerspective[];lastSelectedYear?:number};
type SiteRate = Pick<EconomicExposure, 'channel' | 'percent' | 'weight' | 'openingYear'>;
export type RegionalEffect={rate?:SiteRate;id:string;owner:string;route:string;year:number;causeId:string;planet:string;system:'household'|'company'|'employment'|'freight'|'settlement';sourceId:string;amount?:number;amountScope?:'whole-line'|'actual-transfer';outcome?:string};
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
// Keep only the rate and weight actually used by this receipt. A site
// percentage is not a cash loss and must never be applied to the total again.
function siteRate(raw: SiteRate | undefined, year: number): SiteRate | undefined {
  if (!raw || !['wage', 'business', 'cost'].includes(raw.channel) ||
      !int(raw.openingYear) || raw.openingYear < year - 1 || raw.openingYear > year ||
      !Number.isFinite(raw.percent) || raw.percent < -100 || raw.percent > 200 ||
      !Number.isFinite(raw.weight) || raw.weight <= 0 || raw.weight > 1) return;
  const { channel, percent, weight, openingYear } = raw;
  return { channel, percent, weight, openingYear };
}
function validOrigin(c:RegionalCause){
 if(c.originPlanet===undefined&&c.originCauseId===undefined)return true; // Existing receipts predate structured provenance.
 return c.source==='region'&&c.kind==='supply'&&!c.blockade&&text(c.originPlanet,100)&&c.originPlanet!==c.planet&&text(c.originCauseId)&&
   c.id==='route/'+c.era+'/'+c.originPlanet+'/'+c.originCauseId&&int(c.startedYear);
}
function validCause(c:RegionalCause,year:number){
 return c&&text(c.id)&&text(c.planet,100)&&text(c.era,100)&&text(c.label,180)&&kinds.includes(c.kind)&&sources.includes(c.source)&&
 (c.startedYear===undefined||int(c.startedYear)&&c.startedYear<=year)&&(c.endsYear===undefined||int(c.endsYear)&&(c.startedYear===undefined||c.endsYear>c.startedYear))&&
 [c.pay,c.cost,c.business,c.cargo].every(v=>Number.isFinite(v)&&Math.abs(v)<=100)&&int(c.severity)&&c.severity>=0&&c.severity<=100&&int(c.magnitude)&&c.magnitude>=0&&c.magnitude<=100&&
 typeof c.blockade==='boolean'&&validOrigin(c)&&(c.actorId===undefined||text(c.actorId,100))&&(c.region===undefined||text(c.region,100));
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
  keys.add(r.key);const cause=r.cause;records.push({key:r.key,cause:{id:cause.id,kind:cause.kind,source:cause.source,era:cause.era,planet:cause.planet,startedYear:cause.startedYear,endsYear:cause.endsYear,label:cause.label,severity:cause.severity,magnitude:cause.magnitude,region:cause.region,...(cause.originPlanet?{originPlanet:cause.originPlanet,originCauseId:cause.originCauseId}:{}),pay:cause.pay,cost:cause.cost,business:cause.business,cargo:cause.cargo,blockade:cause.blockade,actorId:cause.actorId},observedFrom:r.observedFrom,observedThrough:r.observedThrough,endedYear:r.endedYear,originOwner:r.originOwner,originRoute:r.originRoute,perspectives:[...new Set(r.perspectives)],lastSelectedYear:r.lastSelectedYear});if(records.length>=REGIONAL_RECORD_LIMIT)break;
 }
 const seen=new Set<string>(),effects:RegionalEffect[]=[];
 for(const e of b.effects.slice(0,REGIONAL_EFFECT_LIMIT)){
  if(!e||!text(e.id)||seen.has(e.id)||!text(e.owner)||!text(e.route)||!int(e.year)||e.year>b.throughYear||!text(e.causeId)||!text(e.planet,100)||!text(e.sourceId)||!systems.includes(e.system)||
    (e.amount!==undefined&&!Number.isFinite(e.amount))||(e.amountScope!==undefined&&!['whole-line','actual-transfer'].includes(e.amountScope))||(e.outcome!==undefined&&!text(e.outcome,180))||!keys.has(JSON.stringify([e.causeId,e.planet])))continue;
  const id=effectKey(e);if(seen.has(id))continue;seen.add(id);
  const rate=e.amountScope==='whole-line'?siteRate(e.rate,e.year):undefined;
  effects.push({id,...(rate?{rate}:{}),owner:e.owner,route:e.route,year:e.year,causeId:e.causeId,planet:e.planet,system:e.system,sourceId:e.sourceId,amount:e.amount,amountScope:e.amountScope,outcome:e.outcome});if(effects.length>=REGIONAL_EFFECT_LIMIT)break;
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
 if(s.currentJobId)add(actualCareerStation(s,c)?.employer.planetId,'employer');
 // Headquarters is the actual isHeadquarters branch record, never current visitor location.
 const branches=s.businessEmpire?.branches??[];
 for(const b of branches.filter(x=>x.isHeadquarters))add(b.planetId,'business');
 const m=activeFreightManifest(s,c);
 if(m){add(m.from,'freight');add(m.to,'freight');}
 for(const report of s.winds?.reports??[])if(report.owner===s.id&&report.route===route(s)&&report.year===s.currentYear)add(report.planetId,'freight');
 for(const receipt of s.world?.pulse?.interventionReceipts??[])if(receipt.owner===s.id&&receipt.route===route(s)&&receipt.year===s.currentYear)add(receipt.planet,'institution');
 // The mixed World Income line uses these actual active firm sites, not just BusinessEmpire branches.
 for(const site of worldIncomeSites(s))add(site.id,'business');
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
 const earlier=perspectives(before,c),later=perspectives(after,c);
 // Reserve space for new destinations before filling the bounded book with branches.
 const prioritySites = (sites: Map<string,RegionalPerspective[]>) =>
   [...sites].filter(([,roles])=>roles.some(role=>role!=='business')).map(([id])=>id);
 const ids=[...new Set([...prioritySites(earlier),...prioritySites(later),...earlier.keys(),...later.keys()])].slice(0,24);
 const selectedSites = new Set<string>();
 function observe(s:Life,planet:string,roles:RegionalPerspective[],existingOnly=false){
  const q=planetEconomy(s,c,planet),facts=regionalCausesAt(s,planet);
  // An ongoing upstream episode remains factual even when a stronger local
  // cause or already-priced inventory strain wins the economic selection.
  facts.push(...regionalRoutePressureFactsAt(s,c,planet));
  if(q.cause?.source==='region'&&!facts.some(f=>keyFor(f)===keyFor(q.cause!)))facts.push(q.cause);
  for(const cause of facts){
   const key=keyFor(cause),old=records.get(key),selected=q.cause?.id===cause.id;
   if(existingOnly&&!old)continue;
   if(selected&&roles.length)selectedSites.add(JSON.stringify([s.currentYear,s.eraId,planet,cause.id]));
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
 function record(effect: Omit<RegionalEffect, 'id'>) {
   if (!records.has(JSON.stringify([effect.causeId, effect.planet]))) return;
   const id = effectKey(effect);
   effects.set(id, { ...effect, id });
 }
 const loss = after.careerNetwork?.lastDisruption;
 if (loss && loss.owner === after.id && loss.route === route(after) &&
     loss.year === after.currentYear && Number.isFinite(loss.severance)) {
   record({owner:loss.owner, route:loss.route, year:loss.year, causeId:loss.causeId,
     planet:loss.planetId, system:'employment', sourceId:loss.jobId, amount:loss.severance,
     amountScope:'actual-transfer', outcome:loss.outcome});
 }

 // A matching record from an earlier year is insufficient. Link only a
 // selected source at the actual site, era and opening year of the receipt.
 function linkLine(system: 'household' | 'company', sourceId: string, amount: number, sites?: EconomicExposure[]) {
   if (!Number.isFinite(amount)) return;
   for (const site of sites ?? []) {
     const rate = siteRate(site, after.currentYear);
     if (!rate || !selectedSites.has(JSON.stringify([site.openingYear, site.eraId, site.planetId, site.sourceId]))) continue;
     record({owner:after.id, route:route(after), year:after.currentYear, system, sourceId,
       causeId:site.sourceId, planet:site.planetId, amount, rate, amountScope:'whole-line',
       outcome:system==='company'?'Settled company operating receipts (includes all factors)':'Settled household line (includes all factors)'});
   }
 }
 const receipt = after.lastBudget?.receipt;
 if (receipt?.ownerId === after.id && receipt.year === after.currentYear) {
   for (const line of receipt.lines) {
     if (line.year === receipt.year && line.owner === 'household') {
       linkLine('household', line.sourceId, line.amount, line.causes);
     }
   }
 }
 const treasury = after.businessEmpire?.treasury;
 const company = treasury?.lastAnnual;
 if (company && company.year === after.currentYear && company.charterId === treasury?.charterId &&
     company.charterId === (after.businessEmpire?.charterId ?? 'legacy-company:' + after.businessEmpire?.foundedYear)) {
   const operating = company.lines.find(line => line.source === 'operating-receipts');
   if (operating) linkLine('company', operating.source, operating.cashDelta, company.marketSites);
 }
 for (const r of after.winds?.reports ?? []) {
   if (r.year !== after.currentYear || r.owner !== after.id || r.route !== route(after) ||
       !r.causeId || !r.planetId || !r.shipmentId || !r.action) continue;
   record({owner:r.owner, route:r.route, year:r.year, causeId:r.causeId, planet:r.planetId,
     system:'freight', sourceId:r.shipmentId, amount:Number.isFinite(r.amount)?r.amount:undefined,
     amountScope:'actual-transfer', outcome:r.action});
 }
 for (const r of before.world?.pulse?.interventionReceipts ?? []) {
   if (r.year !== before.currentYear || r.owner !== before.id || r.route !== route(before) ||
       !Number.isFinite(r.amount) || r.amount >= 0) continue;
   record({owner:r.owner, route:r.route, year:r.year, causeId:r.causeId, planet:r.planet,
     system:'settlement', sourceId:'pulse-'+r.action, amount:r.amount, amountScope:'actual-transfer',
     outcome:r.action==='relief'?'Paid relief intervention':'Paid treaty sponsorship'});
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
