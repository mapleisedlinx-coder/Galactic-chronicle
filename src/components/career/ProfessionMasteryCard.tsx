import { actionCostLabel } from '../../engine/actionCostLabel';
import { Award } from 'lucide-react';
import type { CharacterState, GameCatalog } from '../../engine/types';
import { getProfessionMastery, resolveProfessionMastery } from '../../engine/professionMastery';
import type { ExpansionCommitFn } from '../ExpansionPanels';

export function ProfessionMasteryCard({state,catalog,commit}:{state:CharacterState;catalog:GameCatalog;commit:ExpansionCommitFn}) {
  const q=getProfessionMastery(state,catalog);
  if(!q)return null;
  return <section data-testid="profession-mastery-card" className="rounded-xl border border-[#B9965A]/40 bg-[#101A25] p-3 space-y-2" aria-label="Professional qualifications">
    <div className="flex items-center gap-2"><Award className="w-5 h-5 text-[#E0A43E] shrink-0" aria-hidden="true"/><h3 className="text-sm font-semibold text-[#F8FAFC]">{q.title}</h3></div>
    <p className="text-xs leading-relaxed text-[#C3CFDF]">{q.jobTitle}{q.employer?' · '+q.employer:''} · {q.scope}.</p>
    {q.grade!=='distinguished' && <p className="text-xs leading-relaxed text-[#E2D9C3]">{q.situation}</p>}
    {q.grade && <p role="status" className="text-xs font-semibold text-[#86E3B5]">{q.grade==='distinguished'?'Distinguished':'Certified'} · +{q.bonus}% base merit on field operations in this specialty and rank band. {q.youth?' Adult qualifications require separate evidence.':' Higher ranks require new evidence.'}</p>}
    {q.grade!=='distinguished' && <>
      <div className="h-1.5 bg-[#263449] rounded-full overflow-hidden" aria-hidden="true"><div style={{width:`${Math.min(100,q.proofCount/q.required*100)}%`}} className="h-full bg-[#D98A2B] rounded-full"/></div>
      <p className="text-xs text-[#C3CFDF]" data-testid="mastery-proof-count">{q.proofCount}/{q.required} distinct successful assignments · {q.fieldProofs.length} field · {q.dutyProofs.length} duty. Repeating the same type does not count.</p>
      {q.grade==='certified' && <p className="text-xs text-[#C3CFDF]">Work toward distinction with new evidence and experience; your existing certificate remains valid if a new review fails.</p>}
      {q.missing.length>0 && <p className="text-xs text-[#A8BFDB]">{q.missing.join(' · ')}</p>}
      <div className="grid gap-2 md:grid-cols-2">
      {q.cases.map(c=><button key={c.id} type="button" data-testid={'mastery-review-'+c.id} disabled={q.missing.length>0||!!c.lock} className="min-h-[44px] w-full rounded-lg border border-[#34475C] bg-[#182739] p-2.5 text-left disabled:opacity-55 hover:border-[#E0A43E] focus-visible:outline-2 focus-visible:outline-[#E0A43E]" onClick={()=>{const result=resolveProfessionMastery(state,catalog,q.jobId,q.year,c.id);if(result.success)commit(result.state,result.message,result.passed?'confirm':'alert');}}>
        <span className="block font-semibold text-xs text-[#F8FAFC]">{c.label}</span>
        <span className="block text-xs text-[#C3CFDF] mt-1">{c.task}</span>
        {c.lock&&<span data-testid="mastery-practical-away" className="block text-xs text-[#F4D18C] mt-1">{c.lock}</span>}
        <span className="block font-mono-tabular text-[11px] text-[#D5C192] mt-1">{actionCostLabel(state,1,0)} · {c.skillLabel} {c.check.current}/{c.threshold} · {c.check.passed?'Ready':'Not ready'}{c.assistedBy?' · +5 mentor readiness: '+c.assistedBy:''}</span>
        <span className="block text-xs text-[#86E3B5] mt-1">Pass: +{c.meritBonus}% matching field merit</span>
        <span className="block text-xs text-[#F0B0A7]">Fail: −{c.failMorale} morale{c.failRep?` · −${c.failRep} standing`:''}; retry next year.</span>
      </button>)}
      </div>
    </>}
  </section>;
}
