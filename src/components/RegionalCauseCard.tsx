import { activeFreightManifest } from '../engine/freightManifest';
import { useContext } from 'react';
import { AlertTriangle, Globe2, TrendingUp } from 'lucide-react';
import { activeRegionalCause, regionalCausesAt, regionalEmergency } from '../engine/regionalCauses';
import { planetEconomy } from '../engine/regions';
import { regionalLedger, type RegionalEffect } from '../engine/regionalLedger';
import { actualCareerStation } from '../engine/careerNetwork';
import { worldIncomeSites } from '../engine/livingWorld';
import { registeredResidenceId } from '../engine/settlements/model';
import { formatGalacticYear } from '../engine/enginePrimitives';
import type { CharacterState,GameCatalog } from '../engine/types';
import { DirectoryContext } from './wayfinding';

const sourceLabels={condition:'Local world condition',pulse:'Regional market bulletin',crisis:'Documented galactic crisis',siege:'Active siege',border:'Recorded administration change',timeline:'Recorded timeline change',region:'Regional market conditions'} as const;
const kindLabels={supply:'Supply disruption',civic:'Civic transition or conflict',recovery:'Recovery and reconstruction'} as const;
const pct=(n:number)=>`${n>0?'+':''}${n.toLocaleString(undefined,{maximumFractionDigits:2})}%`;

/** Shared factual view from canonical causes. No effect is applied on render.
 * The selected economic cause and remaining physical restrictions can differ
 * after paid relief; an improvement never implies that a blockade ended. */
export function RegionalCauseCard({state:s,catalog:c,planetId,compact=false,pid='regional-cause'}:{state:CharacterState;catalog:GameCatalog;planetId:string;compact?:boolean;pid?:string}){
 const directory=useContext(DirectoryContext);
 const quote=planetEconomy(s,c,planetId),cause=quote.cause??activeRegionalCause(s,planetId),restrictions=regionalCausesAt(s,planetId).filter(x=>x.blockade);
 if(!cause&&!restrictions.length)return null;
 const p=c.planets.find(x=>x.id===planetId);
 const title=p?.name??planetId;
 const station=actualCareerStation(s,c);
 const workHere=station?.employer.planetId===planetId;
 const companyHere=s.businessEmpire?.branches.some(b=>b.planetId===planetId);
 const legacyFirmHere=worldIncomeSites(s).some(b=>b.id===planetId);
 const currentHere=s.currentPlanetId===planetId;
 const homeHere=registeredResidenceId(s)===planetId;
 const activeRoute=activeFreightManifest(s,c);
 const routeHere=activeRoute?.from===planetId||activeRoute?.to===planetId;
 const critical=regionalEmergency(s,planetId);
 const selected=cause??restrictions[0];
 const source=selected?.actorId?c.factions.find(x=>x.id===selected.actorId):undefined;
 const allowedLinks=compact?[]:[
  ...((currentHere||homeHere)?[['residence','Review household income and housing']]:[]),
  ...(currentHere?[['atlas','Review legal travel routes']]:[]),
  ...(workHere?[['role','Review your actual posting'],['jobs','Compare eligible work']]:[]),
  ...(companyHere?[['board','Review company reserve and contracts']]:[]),
  ...(legacyFirmHere?[['world','Review Living Galaxy companies']]:[]),
  ...(routeHere?[['winds','Check actual shipment']]:[])
 ].flatMap(([key,label])=>{const d=directory.find(x=>x.id==='jump-'+key&&!x.locked);return d?[{key,label,action:d.action}]:[];});
 return <section data-testid={pid} data-source-id={cause?.id??selected.id} data-planet-id={planetId} data-origin-planet-id={selected.originPlanet} data-shock-kind={selected.kind} className={`rounded-lg border p-3 space-y-2 min-w-0 text-xs ${critical?'border-[#D79A58]/65 bg-[#2A1E13]':'border-[#41617A] bg-[#10202E]'}`} aria-label={'Regional conditions in '+title}>
   <div className="flex gap-2 items-start min-w-0">
    {critical?<AlertTriangle size={19} className="shrink-0 text-[#F4D18C]" aria-hidden="true"/>:selected.kind==='recovery'?<TrendingUp size={19} className="shrink-0 text-[#95E3CF]" aria-hidden="true"/>:<Globe2 size={19} className="shrink-0 text-[#93D5FF]" aria-hidden="true"/>}
    <div className="min-w-0"><span className="block text-[#CBD5E1]">{kindLabels[selected.kind]} · {title}</span><h3 className="text-sm font-bold text-white break-words">{selected.label}</h3>
      <p>{sourceLabels[selected.source]}{source?' · '+source.shortName:''} · {selected.originPlanet&&selected.startedYear!==undefined?'Regional effect began '+formatGalacticYear(selected.startedYear):selected.source==='region'?'Market report for '+formatGalacticYear(selected.startedYear??s.currentYear):selected.startedYear!==undefined?'Observed episode began '+formatGalacticYear(selected.startedYear):'Start date not recorded'}{selected.endsYear!==undefined?' · Scheduled until '+formatGalacticYear(selected.endsYear):''}</p>
    </div>
   </div>
   {selected.originPlanet&&<p className="text-[#93D5FF]">Source freight hub: <strong>{c.planets.find(p=>p.id===selected.originPlanet)?.name??selected.originPlanet}</strong>. This is a regional economic effect, not an additional payment or a local route closure.</p>}
   {selected.source==='region' && !restrictions.length && <p className="text-[#93D5FF]">Regional supply changes are included in local prices. No local blockade is recorded here.</p>}
   {selected.kind==='recovery'?<p className="text-[#95E3CF]">Recorded improvement in local conditions. This is not a direct household payout.</p>:<p className="text-[#F4D18C]">Recorded pressure score: <strong>{selected.severity}/100</strong>. Your actual consequences depend on where you live, work or operate.</p>}
   {restrictions.length>0&&<p role="status" data-testid={pid+'-blockade'} className="rounded-md border border-[#D79A58]/45 p-2 text-[#F4D18C]"><strong>Physical route restriction remains:</strong> {restrictions.map(x=>x.label).join(' · ')}. Improved finances or relief alone do not open blocked routes.</p>}
   {!compact&&cause&&<details className="rounded border border-white/10 p-2 bg-black/15">
    <summary className="min-h-[44px] flex items-center cursor-pointer font-semibold text-[#D9E4EE]">Current market factors and affected activities</summary>
    <p className="text-[#CBD5E1] mb-2">Current local quote includes baseline, the selected cause and local development. It is not a separate transaction or already settled loss.</p>
    <dl className="grid grid-cols-2 gap-2 text-[#CBD5E1]">
      <div>Local wages<dd className="text-white font-bold">{pct(quote.pay)}</dd></div>
      <div>Local living-cost factor<dd className="text-white font-bold">{pct(quote.cost)}</dd></div>
      <div>Local business factor<dd className="text-white font-bold">{pct(quote.business)}</dd></div>
      <div>Local cargo factor<dd className="text-white font-bold">{pct(quote.cargo)}</dd></div>
    </dl>
    {homeHere&&<p className="mt-2">Your registered household residence is here; the household forecast uses the actual residence and current station.</p>}
    {workHere&&<p className="mt-2">Your actual {station?.job.title} appointment is based here.</p>}
    {companyHere&&<p className="mt-1">A real company branch is located here; view Company HQ for reserve and operating receipts.</p>}
    {legacyFirmHere&&<p className="mt-1">An active Living Galaxy company site is located here; its actual mixed World Income entry belongs to the household receipt.</p>}
    {routeHere&&<p className="mt-1">A booked freight shipment includes this world. Its existing freight quote or receipt determines the actual cash outcome.</p>}
   </details>}
   {!compact&&allowedLinks.length>0&&<div className="space-y-1"><p className="font-semibold text-white">Legal responses · optional</p><div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">{allowedLinks.map(x=><button key={x.key} type="button" data-testid={pid+'-jump-'+x.key} onClick={x.action} className="min-h-[46px] rounded-lg border border-white/15 text-[#93D5FF] text-left font-semibold px-3 py-2 bg-[#0B1722]">{x.label}</button>)}</div><p className="text-[#CBD5E1]">You can also continue your ordinary life. These links review actual available actions; reading this report does not settle fees, wages or rewards.</p></div>}
 </section>;
}

const lineNames: Record<string, string> = {
  salary: 'Pay', 'living-cost': 'Living expenses', 'operating-receipts': 'Company revenue',
  'business-dividend': 'Dividend', 'world-income': 'Business and property income',
};
const channelNames = { wage: 'Local wages', cost: 'Living costs', business: 'Business activity' };

function ReceiptDetail({effect}: {effect: RegionalEffect}) {
  const { rate, amount, amountScope, sourceId, outcome } = effect;
  const credits = amount === undefined ? '' : amount.toLocaleString(undefined, {
    maximumFractionDigits: 2, signDisplay: 'exceptZero',
  }) + ' cr';
  if (amountScope !== 'whole-line') {
    return <span>{outcome ?? 'Recorded effect'}{credits && ' · ' + credits}</span>;
  }
  return <>
    <span className="block">{lineNames[sourceId] ?? 'Settlement'} · Full line {credits}</span>
    {rate && <span className="block text-[#93D5FF]" data-rate-channel={rate.channel}>
      {channelNames[rate.channel]} {pct(rate.percent)} · Site weight {(rate.weight * 100).toLocaleString(undefined,{maximumFractionDigits:2})}%
    </span>}
  </>;
}

const roleNames={station:'Current location',residence:'Registered household',employer:'Employer station',business:'Owned business site',institution:'Local institution',freight:'Actual freight route'} as const;
export function RegionalCauseArchive({state:s,catalog:c,planetId,excludePlanetId,pid='regional-ledger'}:{state:CharacterState;catalog:GameCatalog;planetId?:string;excludePlanetId?:string;pid?:string}){
 const book=regionalLedger(s),records=book.records.filter(r=>(!planetId||r.cause.planet===planetId)&&r.cause.planet!==excludePlanetId).slice(0,10);
 if(!records.length)return null;
 const place=(id:string)=>c.planets.find(p=>p.id===id)?.name??id;
 return <details data-testid={pid} className="rounded-lg border border-[#41617A] bg-[#0D1722] p-3 text-xs text-[#CBD5E1] space-y-2">
   <summary className="min-h-[46px] flex items-center cursor-pointer font-bold text-white">{excludePlanetId?'Other connected worlds':'Recorded regional causes and receipts'} ({records.length})</summary>
   <p>Each full line shows the total settled across all sites. The site rate includes other local factors. The same payment can appear under several places.</p>
   <div className="space-y-2">
    {records.map(r=>{const receipts=book.effects.filter(e=>e.causeId===r.cause.id&&e.planet===r.cause.planet).slice(0,6);return <article key={r.key} data-testid={pid+'-record'} data-source-id={r.cause.id} data-planet-id={r.cause.planet} data-origin-planet-id={r.cause.originPlanet} className="rounded-md border border-white/10 p-2 break-words">
      <h4 className="font-bold text-white">{r.cause.label} · {place(r.cause.planet)}</h4>
      <p>{sourceLabels[r.cause.source]} · observed {formatGalacticYear(r.observedFrom)} through {formatGalacticYear(r.observedThrough)}{r.endedYear!==undefined?' · No longer observed from '+formatGalacticYear(r.endedYear):''}</p>
      {r.cause.originPlanet&&<p className="text-[#93D5FF]">Source freight hub: {place(r.cause.originPlanet)}{r.lastSelectedYear!==undefined?' · Last selected in '+formatGalacticYear(r.lastSelectedYear):' · Observed but not selected in the local quote'}</p>}
      {!!r.perspectives.length&&<p className="text-[#93D5FF]">Observed through {r.perspectives.map(x=>roleNames[x]).join(', ')}</p>}
      {(r.originOwner!==s.id||r.originRoute!==(s.timeline?.id??s.id))&&<p>Inherited or earlier timeline observation; not a current personal award.</p>}
      {receipts.length>0&&<ul className="mt-2 divide-y divide-white/10">{receipts.map(e=><li key={e.id} data-testid={pid+'-effect'} data-source-id={e.sourceId} data-effect-id={e.id} className="py-1.5">
        <strong className="block text-white">{e.system==='employment'?'Employment receipt':e.system[0].toUpperCase()+e.system.slice(1)+' receipt'} · {formatGalacticYear(e.year)}</strong>
        <ReceiptDetail effect={e}/>
        {(e.owner!==s.id||e.route!==(s.timeline?.id??s.id))&&<span className="block text-[#9FB0C3]">Earlier owner/timeline receipt</span>}
      </li>)}</ul>}
      {!receipts.length&&<p className="text-[#9FB0C3]">No matching monetary or employment receipt recorded for this observation.</p>}
    </article>})}
   </div>
 </details>;
}
