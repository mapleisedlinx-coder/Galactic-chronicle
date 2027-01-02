import {useState} from 'react';
import type {CharacterState,GameCatalog} from '../engine/types';
import {sovereignCouncilView,resolveSovereignCouncil} from '../engine/sovereignCouncil';
import {formatGalacticYear} from '../engine/enginePrimitives';
import {useGameState} from '../context/GameStateContext';
import type {ExpansionCommitFn} from './ExpansionPanels';
export function SovereignCouncilPanel({state:s,catalog:c,commit}:{state:CharacterState;catalog:GameCatalog;commit?:ExpansionCommitFn}){
 const view=sovereignCouncilView(s,c),[notice,setNotice]=useState(''),{latestStateRef}=useGameState();
 if(!view)return <p data-testid="sovereign-council-unavailable" className="rounded border border-[#D79A58]/40 p-3 text-xs text-[#F4D18C]">No verified current governing council. No adviser can be assumed available.</p>;
 return <section data-testid="sovereign-council" className="rounded-lg border border-[#41617A] bg-[#101B29] p-3 space-y-2 text-xs text-[#CBD5E1] min-w-0 break-words">
   <header><h3 className="text-sm font-bold text-white">Actual council · competing priorities</h3><p>{c.planets.find(p=>p.id===view.office.siteId)?.name??view.office.siteId} · current office · revision {view.revision}. Advice is not an automatic ruling or consent.</p></header>
   <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">{view.seats.map(q=><article key={q.role} data-testid={'sovereign-council-seat-'+q.role} className="rounded border border-white/15 p-2 space-y-1">
    <b className="text-white">{q.label}</b><p data-testid={'sovereign-council-name-'+q.role}>{q.person?.name??q.record?.name??'Vacant seat'}</p><p className={q.available?'text-[#6EE7B7]':'text-[#F4D18C]'}>{q.reason|| (q.available?'Available for current office':'Unavailable')}</p>
    {q.record&&<p>Appointed {formatGalacticYear(q.record.appointedYear)} · recorded member, not assumed allegiance.</p>}
    {q.available&&q.proposal&&<p data-testid={'sovereign-council-proposal-'+q.role} className="text-[#93D5FF]">{q.proposal}</p>}
   </article>)}</div>
   <details className="rounded border border-white/10 p-2"><summary className="min-h-[44px] flex items-center cursor-pointer font-semibold text-white">Council conversations and lawful changes</summary><div className="grid grid-cols-1 md:grid-cols-2 gap-2">
   {view.choices.map(q=><div key={q.id} className="min-w-0 p-2 border border-white/10 rounded"><b className="text-white">{q.label}</b><p>{q.detail} · {q.ap} AP</p>{q.reason&&<p className="text-[#F4D18C]">{q.reason}</p>}<button type="button" data-testid={'sovereign-council-choice-'+q.id} disabled={!!q.reason||!commit} onClick={()=>{const latest=latestStateRef.current;if(!latest||!commit){setNotice('The office changed. Review current council terms.');return;}const r=resolveSovereignCouncil(latest,c,q.ticket,q.id);setNotice(r.message);if(r.success)commit(r.state,r.message,'confirm');}} className="min-h-[44px] w-full px-2 py-1 mt-1 rounded border border-white/20 text-left text-[#93D5FF] font-semibold disabled:opacity-45">{q.reason?'Unavailable':'Choose'}</button></div>)}</div></details>
   {notice&&<p role="status" data-testid="sovereign-council-feedback">{notice}</p>}
 </section>;
}
