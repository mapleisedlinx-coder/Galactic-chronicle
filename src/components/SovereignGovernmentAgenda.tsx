import {useState} from 'react';
import type {CharacterState,GameCatalog} from '../engine/types';
import {getYearlySovereignAgenda,resolveYearlySovereignAgenda} from '../engine/engine';
import {formatGalacticYear} from '../engine/enginePrimitives';
import {useGameState} from '../context/GameStateContext';
import type {ExpansionCommitFn} from './ExpansionPanels';

export function SovereignGovernmentAgenda({state:s,catalog:c,snapshot,commit}:{state:CharacterState;catalog:GameCatalog;snapshot?:ReturnType<typeof getYearlySovereignAgenda>;commit?:ExpansionCommitFn}){
 const agenda=snapshot??getYearlySovereignAgenda(s,c),{latestStateRef}=useGameState(),[notice,setNotice]=useState('');
 const place=agenda.siteId&&c.planets.find(p=>p.id===agenda.siteId)?.name;
 const pending=agenda.unlocked&&!agenda.resolvedThisYear&&!!agenda.agenda;
 return <section data-testid="yearly-sovereign-agenda-card" aria-label="Current government agenda" className={'rounded-xl border p-3 sm:p-4 space-y-3 text-xs text-[#CBD5E1] min-w-0 break-words '+(pending&&agenda.agenda?.isEmergency?'border-[#E05252]/65 bg-[#191015]':pending?'border-[#E0A43E]/55 bg-[#121721]':'border-[#243245] bg-[#0D131D]')}>
  <header className="space-y-1"><div className="text-[#F4D18C] font-semibold">Government docket · {formatGalacticYear(s.currentYear)}{place?' · '+place:''}</div>
   <div className="flex flex-wrap gap-x-3 gap-y-1"><span>Legitimacy / stability: <b className="text-white">{agenda.stabilityScore}% · {agenda.stabilityBand.label}</b></span>{agenda.publicBalance!==undefined&&<span>Public balance: <b className="text-[#93D5FF]">{agenda.publicBalance.toLocaleString()} cr</b></span>}</div>
   <p>{agenda.stabilityBand.summary}</p>
  </header>
  {!agenda.unlocked?<p data-testid="sovereign-agenda-lock" className="rounded border border-[#D79A58]/40 p-2 text-[#F4D18C]">{agenda.unlockReason??'No current verified governing authority.'}</p>:
  agenda.resolvedThisYear?<div data-testid="yearly-sovereign-agenda-resolved" className="space-y-1"><b className="text-[#6EE7B7]">Actual ruling recorded · {formatGalacticYear(s.currentYear)}</b><p>{agenda.resolvedOutcomeSummary}</p><p>Next docket opens next year; you can continue personal life.</p></div>:
  agenda.agenda?<><div><p className={agenda.agenda.isEmergency?'text-[#FCA5A5] font-semibold':'text-[#F4D18C]'}>{agenda.agenda.isEmergency?'Urgent public decision':'Optional government decision'} · one ruling this year</p><h3 className="text-base font-bold text-white">{agenda.agenda.title}</h3><p>{agenda.agenda.briefing}</p><p>Decision window: {formatGalacticYear(agenda.deadlineYear??s.currentYear)}. Public expenses are not household expenses.</p></div>
  <div className="grid grid-cols-1 md:grid-cols-2 gap-2">{agenda.agenda.choices.map(q=><article key={q.id} data-testid={'sovereign-agenda-choice-'+q.id} data-public-delta={q.creditDelta} data-ap={q.actionCost} className="p-3 border border-white/15 rounded-lg bg-[#0B1018] space-y-2 min-w-0"><div><p className="text-[#F4D18C]">{q.stance}</p><b className="text-white">{q.label}</b><p>{q.detail}</p><p className="text-[#93D5FF]">Public {q.creditDelta.toLocaleString()} cr · {q.actionCost} AP</p><p>{q.previewParts.join(' · ')}</p></div>{q.lockReason&&<p className="text-[#FCA5A5]">{q.lockReason}</p>}
   <button type="button" data-testid={'enact-sovereign-agenda-'+q.id} disabled={!q.affordable||!!q.lockReason||!commit} onClick={()=>{const latest=latestStateRef.current;if(!latest||!commit){setNotice('Office changed. Review the current docket.');return;}const res=resolveYearlySovereignAgenda(latest,c,q.id,q.signature);setNotice(res.message);if(res.success)commit(res.state,res.message,res.stabilityDelta>=0?'victory':'alert');}} className="w-full min-h-[44px] rounded border border-[#E0A43E]/40 bg-[#2A2113] px-3 py-2 text-[#FFE9BE] font-semibold disabled:opacity-45">{q.affordable&&!q.lockReason?'Enact Ruling':'Unavailable'}</button></article>)}</div></>:<p>There is no current government docket.</p>}
  {agenda.recentHistory.length>0&&<details className="rounded border border-white/15 p-2"><summary className="min-h-[44px] flex items-center cursor-pointer font-semibold text-white">Recorded previous rulings</summary>{agenda.recentHistory.slice(0,8).map(item=><p key={item.year+':'+item.agendaId} className="pt-2">{formatGalacticYear(item.year)} · {item.agendaTitle}: {item.choiceLabel} · Stability {item.stabilityDelta>0?'+':''}{item.stabilityDelta}. {item.outcomeSummary}</p>)}</details>}
  {notice&&<p role="status" data-testid="sovereign-agenda-feedback">{notice}</p>}
 </section>
}
