import { Briefcase, CalendarClock } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useGameState } from '../../context/GameStateContext';
import { careerWorkView, resolveCareerWork } from '../../engine/careerWork';
import { formatGalacticYear } from '../../engine/enginePrimitives';
import type { CharacterState, GameCatalog } from '../../engine/types';
import type { ExpansionCommitFn } from '../ExpansionPanels';

const scheduleNames={full:'Full-time',reduced:'Reduced hours',paused:'Work break'} as const;
const statusNames={unreviewed:'Not reviewed',good:'Good standing',warning:'Warning',probation:'Probation',dismissed:'Separated from employment'} as const;

export function CareerWorkCard({ state, catalog, commit }: { state:CharacterState;catalog:GameCatalog;commit?:ExpansionCommitFn }) {
  const {latestStateRef}=useGameState();
  const work=careerWorkView(state,catalog);
  const [notice,setNotice]=useState('');
  useEffect(()=>setNotice(''),[state.id,state.currentYear,state.timeline?.id]);
  if(!work || !commit) return null;
  return (
    <section data-testid="career-work-card" className="rounded-xl border border-[#345267] bg-[#10202E] p-3 space-y-2.5 min-w-0" aria-label="Working life">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <span className="inline-flex items-center gap-1.5 text-[11px] uppercase font-bold tracking-wider text-[#93D5FF]"><Briefcase size={15} aria-hidden="true"/> Working life</span>
          <h3 className="text-sm font-bold text-white break-words">{work.jobTitle}</h3>
          <p className="text-xs text-[#CBD5E1]">{work.employerName}</p>
        </div>
        <div className="text-right text-xs text-[#CBD5E1]">
          <strong className="block text-[#93D5FF]" data-testid="career-work-schedule">{scheduleNames[work.schedule]}</strong>
          <span data-testid="career-work-pay-factor">{Math.round(work.payFactor*100)}% schedule pay factor</span>
        </div>
      </div>
      <p className="text-xs" data-testid="career-work-status"><span className="text-[#CBD5E1]">Standing: </span><strong className={work.status==='warning'||work.status==='probation'||work.status==='dismissed'?'text-[#F4D18C]':'text-[#95E3CF]'}>{statusNames[work.status]}</strong></p>
      {work.lastReview&&<details className="rounded-lg border border-white/15 bg-[#0C1824] px-3 py-1" data-testid="career-work-last-review">
        <summary className="min-h-[44px] flex items-center gap-2 cursor-pointer text-xs font-semibold text-[#CBD5E1]"><CalendarClock size={15} aria-hidden="true"/> Last review · {formatGalacticYear(work.lastReview.year)} · {statusNames[work.lastReview.status]}</summary>
        <dl className="grid grid-cols-2 gap-1.5 text-xs pb-2.5 text-[#CBD5E1]">
          <div><dt>Actual earned outcomes</dt><dd className="text-white font-bold">{work.lastReview.proofCount}</dd></div>
          <div><dt>Review result</dt><dd className="text-white font-bold">{work.lastReview.successful?'Met requirements':'Did not meet requirements'}</dd></div>
          <div><dt>Wages received</dt><dd className="text-white font-bold">{work.lastReview.paidSalary.toLocaleString()} cr</dd></div>
          <div><dt>Time returned</dt><dd className="text-white font-bold">{work.lastReview.bonusAp} AP</dd></div>
        </dl>
      </details>}
      {!!work.choices.length&&<div className="space-y-2">
        <div><h4 className="text-sm font-semibold text-white">{work.title}</h4><p className="text-xs leading-relaxed text-[#CBD5E1]">{work.text}</p></div>
        {work.choices.map(choice=><button key={choice.id} type="button" data-testid={`career-work-${choice.id}`} disabled={!!choice.lock}
          className="w-full min-h-[44px] rounded-lg border border-[#41617A] bg-[#122638] px-3 py-2 text-left text-xs text-white hover:border-[#93D5FF] disabled:opacity-60"
          onClick={()=>{const latest=latestStateRef.current;if(latest!==state){setNotice('Work terms changed. Review the current choices.');return;}const next=resolveCareerWork(latest,catalog,work.ticket,choice.id);if(next===latest){setNotice('This opportunity is no longer available.');return;}const entry=next.chronicle.find(e=>!state.chronicle.some(previous=>previous.id===e.id));const message=entry?.body??choice.label+' · '+choice.detail;setNotice(message);commit(next,message,'confirm');}}>
          <span className="block text-sm font-semibold">{choice.label}</span><span className={`block mt-0.5 leading-relaxed ${choice.lock?'text-[#F4D18C]':'text-[#CBD5E1]'}`}>{choice.lock||choice.detail}</span>
        </button>)}
      </div>}
      {notice&&<p role="status" data-testid="career-work-feedback" className="text-xs text-[#95E3CF] leading-relaxed">{notice}</p>}
    </section>
  );
}
