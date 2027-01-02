import { actionCostLabel } from '../../engine/actionCostLabel';
import { useState } from 'react';
import { useGameState } from '../../context/GameStateContext';
import { Award } from 'lucide-react';
import type { CharacterState, GameCatalog } from '../../engine/types';
import { getProfessionMastery, resolveProfessionMastery } from '../../engine/professionMastery';
import type { ExpansionCommitFn } from '../ExpansionPanels';

export function ProfessionMasteryCard({state,catalog,commit}:{state:CharacterState;catalog:GameCatalog;commit:ExpansionCommitFn}) {
  const {latestStateRef}=useGameState();
  const [notice,setNotice]=useState<{owner:string;year:number;route:string;message:string}>();
  const route=state.timeline?.id??state.id;
  const q=getProfessionMastery(state,catalog);
  if(!q)return null;
  return <section data-testid="profession-mastery-card" className="rounded-xl border border-[#B9965A]/40 bg-[#101A25] p-3 space-y-2" aria-label="Professional qualifications">
    <div className="flex items-center gap-2"><Award className="w-5 h-5 text-[#E0A43E] shrink-0" aria-hidden="true"/><h3 className="text-sm font-semibold text-[#F8FAFC]">{q.title}</h3></div>
    <p className="text-xs leading-relaxed text-[#C3CFDF]">{q.jobTitle}{q.employer?' · '+q.employer:''} · {q.scope}.</p>
    {!q.appointmentConfirmed&&<p className="text-xs text-[#F4D18C]">{q.youth?'Only actual supervised training evidence counts for this review.':'The current appointment is not verified for practical evidence; historical categories alone do not qualify.'}</p>}
    {q.legacyUnverified>0&&<p data-testid="mastery-legacy-unverified" className="text-xs text-[#CBD5E1]">{q.legacyUnverified} earlier unverified evidence categories retained as history, not counted as earned proof for this review.</p>}
    {q.grade!=='distinguished' && <p className="text-xs leading-relaxed text-[#E2D9C3]">{q.situation}</p>}
    {q.grade && <p role="status" className="text-xs font-semibold text-[#86E3B5]">{q.grade==='distinguished'?'Distinguished':'Certified'} · +{q.bonus}% base merit on field operations in this specialty and rank band. {q.youth?' Adult qualifications require separate evidence.':' Higher ranks require new evidence.'}</p>}
    {q.grade!=='distinguished' && <>
      <div className="h-1.5 bg-[#263449] rounded-full overflow-hidden" aria-hidden="true"><div style={{width:`${Math.min(100,q.proofCount/q.required*100)}%`}} className="h-full bg-[#D98A2B] rounded-full"/></div>
      <p className="text-xs text-[#C3CFDF]" data-testid="mastery-proof-count">{q.proofCount}/{q.required} distinct successful assignments · {q.fieldProofs.length} field · {q.dutyProofs.length} duty. Repeating the same type does not count.</p>
      {q.grade==='certified' && <p className="text-xs text-[#C3CFDF]">Work toward distinction with new evidence and experience; your existing certificate remains valid if a new review fails.</p>}
      {q.missing.length>0 && <div data-testid="mastery-missing-evidence" className="text-xs text-[#F4D18C] rounded border border-[#B9965A]/40 p-2"><b>Still required</b><ul className="space-y-1 mt-1">{q.missing.map((m,i)=><li key={i} className="break-words">• {m}</li>)}</ul></div>}
      <div className="grid gap-2 md:grid-cols-2">
      {q.cases.map(c=><button key={c.id} type="button" data-testid={'mastery-review-'+c.id} disabled={q.missing.length>0||!!c.lock} className="min-h-[44px] w-full rounded-lg border border-[#34475C] bg-[#182739] p-2.5 text-left disabled:opacity-55 hover:border-[#E0A43E] focus-visible:outline-2 focus-visible:outline-[#E0A43E]" onClick={()=>{const latest=latestStateRef.current;if(latest!==state){setNotice({owner:state.id,year:state.currentYear,route,message:'Review conditions changed; inspect the current evidence.'});return;}const result=resolveProfessionMastery(latest,catalog,q.jobId,q.year,c.id,q.assessmentToken);setNotice({owner:state.id,year:state.currentYear,route,message:result.message});if(result.success)commit(result.state,result.message,result.passed?'confirm':'alert');}}>
        <span className="block font-semibold text-xs text-[#F8FAFC]">{c.label}</span>
        <span className="block text-xs text-[#C3CFDF] mt-1">{c.task}</span>
        {c.evidence&&<span className="block text-xs text-[#A9CBDB] mt-1 break-words">{c.evidence}</span>}
        {c.trainingGuidance&&<span data-testid={'mastery-training-guidance-'+c.id} className="block text-xs text-[#CBD5E1] mt-1 break-words">{c.trainingGuidance}</span>}
        {!!c.study.length&&<span className="block text-xs text-[#A9CBDB] mt-1">Currently eligible study options (review actual enrollment in Education):{c.study.map(p=><span key={p.programId} className="block break-words"> {p.name} · {p.years} years · {p.cost.toLocaleString()} cr</span>)}</span>}
        {c.lock&&<span data-testid="mastery-practical-away" className="block text-xs text-[#F4D18C] mt-1">{c.lock}</span>}
        <span className="block font-mono-tabular text-[11px] text-[#D5C192] mt-1">{actionCostLabel(state,1,0)} · {c.skillLabel} {c.check.current}/{c.threshold} · {c.check.passed?'Skill threshold met':'Skill threshold not met'}{c.assistedBy?' · +5 mentor readiness: '+c.assistedBy:''}</span>
        <span className="block text-xs mt-1 font-semibold text-[#CBD5E1]">{q.missing.length||c.lock?'Review blocked by current requirements':'Available to attempt · not a guaranteed qualification'}</span>
        <span className="block text-xs text-[#86E3B5] mt-1">Pass: +{c.meritBonus}% matching field merit</span>
        <span className="block text-xs text-[#F0B0A7]">Fail: −{c.failMorale} morale{c.failRep?` · −${c.failRep} standing`:''}; retry next year.</span>
      </button>)}
      </div>
    </>}
    {notice?.owner===state.id&&notice.year===state.currentYear&&notice.route===route&&<p role="status" data-testid="mastery-review-receipt" className="text-xs text-[#CBD5E1] break-words">{notice.message}</p>}
  </section>;
}
