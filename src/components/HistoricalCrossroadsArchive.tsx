import type {CharacterState,GameCatalog} from '../engine/types';
import {historicalCrossroadsReceipts,readAncestorCrossroads} from '../engine/historicalCrossroadsModel';
import {readEraPrologueHistory} from '../engine/eraPrologues';
import {formatGalacticYear} from '../engine/enginePrimitives';
import {getJobById} from '../engine/catalogIndex';
const cr=(n:number)=>n.toLocaleString(undefined,{maximumFractionDigits:2})+' cr';
/** A source-linked past record has no button to re-enact or inherit authority. */
export function HistoricalCrossroadsArchive({state:s,catalog:c}:{state:CharacterState;catalog:GameCatalog}){
 const real=historicalCrossroadsReceipts(s,c),personal=readEraPrologueHistory(s),ancestors=(s.lifeLine?.history??[]).flatMap(g=>{const r=readAncestorCrossroads(g.crossroads,g.year);return r?[{r,name:g.name}]:[];});
 if(!real.length&&!personal.length&&!ancestors.length)return null;
 const era=(id:string)=>c.eras.find(e=>e.id===id)?.name??id,place=(id?:string)=>id?c.planets.find(p=>p.id===id)?.name??id:'Location unverified',faction=(id:string)=>c.factions.find(f=>f.id===id)?.name??id;
 const job=(id:string|null)=>id?getJobById(c,id,s)?.title??'Recorded appointment ('+id+')':'No documented appointment';
 return <details data-testid="historical-crossroads-archive" className="rounded-xl border border-[#4B6580] bg-[#101A27] p-3 space-y-2 text-xs text-[#CBD5E1] break-words min-w-0">
  <summary className="min-h-[44px] flex items-center cursor-pointer font-semibold text-white">Historical crossroads · actual sources</summary>
  <p>Actual choices and their personal consequences. Earlier timeline and ancestral records are historical context, not current authority or redeemable rewards.</p>
  {real.map(r=><article key={r.transitionId} data-testid="historical-transition-receipt" data-source={r.sourceChronicleId} data-year={r.year} className="rounded border border-white/10 p-2 space-y-1">
    <h3 className="font-bold text-white">{r.title} · {formatGalacticYear(r.year)} · Age {r.age}</h3><p>{r.earnedRoute===r.route?'This life’s historical transition':'Earlier route, retained in this timeline'} · {place(r.planetId)}</p>
    <p>{era(r.fromEraId)} → {era(r.toEraId)}. {faction(r.fromFactionId)} → {faction(r.toFactionId)}.</p><p>Choice: {r.choiceLabel}</p><p>Appointment: {job(r.fromJobId)} → {job(r.toJobId)}.</p><p>Origin: {r.sourceTitle} · {formatGalacticYear(r.year)}</p>
    {r.response?<p data-testid="historical-adaptation-receipt">Personal response: {r.response.choice==='remember'?'Kept a private account':r.response.choice==='decline'?'Continued everyday life':'Talked with '+r.response.actorName} · {formatGalacticYear(r.response.year)} · {r.response.ap} AP · 0 cr{r.response.affinityDelta!==undefined?' · +'+r.response.affinityDelta+' affinity':''}.</p>:<p>Optional personal response closes after {formatGalacticYear(r.expiresYear)}; no extra payment or rank follows merely from the historical transition.</p>}
  </article>)}
  {personal.map(({record:r,source:q})=><article key={r.prologueId} data-testid="historical-prologue-receipt" data-source={q.entryId} data-year={q.year} className="rounded border border-white/10 p-2 space-y-1">
    <h3 className="font-bold text-white">{r.title} · {formatGalacticYear(q.year)}</h3><p>{q.earnedRoute===q.route?'Personal experience on this route':'Earlier route, retained personal experience'} · {place(q.planetId)}</p><p>{r.choiceLabel} · {cr(q.cost)} · {q.ap} AP · Signed cash {cr(q.openingCredits)} → {cr(q.closingCredits)}.</p><p>{q.disposition==='declined'?'Declined, no carryover.':q.settledYear!==undefined?'Reflection settled '+formatGalacticYear(q.settledYear)+': +'+q.settledMorale+' morale, no money or authority.':r.carryoverApplied?'Reflection closed without a new effect.':'Personal reflection expected in '+formatGalacticYear(r.carryoverYear)+'.'}</p>
  </article>)}
  {ancestors.map(({r,name})=><article key={r.sourceOwner+'/'+r.transitionId} data-testid="ancestral-crossroads-record" className="rounded border border-white/10 p-2"><b>{name} · Ancestor record</b><p>{r.title} · {formatGalacticYear(r.year)} · {place(r.planetId)}</p><p>{era(r.fromEraId)} → {era(r.toEraId)} · {r.choiceLabel}. Not your current appointment or authority.</p></article>)}
 </details>;
}
