import { useContext, useState } from 'react';
import { BookOpen, Briefcase, Home } from 'lucide-react';
import { familyBudgetQuote, householdPlans, lifePathStories, professionFor, professions, schoolFocuses } from '../engine/lifePath';
import { getJobById } from '../engine/catalogIndex';
import { getSpouseHouseholdIncome } from '../engine/everydayLife';
import { annualPropertyQuote } from '../engine/realEstateHousehold';
import type { CharacterState, GameCatalog } from '../engine/types';
import type { ExpansionCommitFn } from './ExpansionPanels';
import { DirectoryContext } from './wayfinding';

export function LifePathCard({state:s,catalog:c,commit}:{state:CharacterState;catalog:GameCatalog;commit:ExpansionCommitFn}){
  const routes=useContext(DirectoryContext), [receipt,setReceipt]=useState('');
  if(!s.alive||s.prison||s.sandboxRules?.challenge!=null||s.age<6)return null;
  const p=s.lifePath, job=getJobById(c,s.currentJobId), q=familyBudgetQuote(s), property=annualPropertyQuote(s);
  const stories=lifePathStories(s,c);
  const jump=(key:string)=>routes.find(d=>d.id==='jump-'+key&&!d.locked);
  const tabs=[
    {id:'school',icon:BookOpen,label:'School & education',description:p?.focus?schoolFocuses[p.focus].label+(p.graduation?' · '+(p.benefitUsed?'Recommendation used':p.graduation==='scholarship'?'Scholarship ready':'Reference ready'):''):s.age<16?'Discover your interests.':'Education and qualifications',show:s.age<=17||!!p?.focus,route:'school'},
    {id:'profession',icon:Briefcase,label:'Career journey',description:job?professions[professionFor(job)].label+' · '+job.title:'Choose a profession to begin your own work story.',show:s.age>=16,route:'jobs'},
    {id:'household',icon:Home,label:'Family & home',description:q.children.length?q.children.length+' dependent '+(q.children.length===1?'child':'children')+' · '+(q.plan?householdPlans[q.plan].label:'Choose a household plan'):'Home, relationships and the next generation',show:s.age>=18,route:'residence'},
  ];
  return <section id="life-path" data-testid="life-path" tabIndex={-1} data-wf-section="Life journey" className="lc-panel lc-body" aria-label="Life journey">
    <span className="lc-kicker">Life Beyond the Stars</span>
    <h3>Life journey</h3><p className="text-xs text-[#CBD5E1]">Your education, work and home are one continuing story. Choose a moment here or in Your year.</p>
    <div className="grid gap-2 sm:grid-cols-2">
      {tabs.filter(t=>t.show).map(t=><details key={t.id} open={stories.some(x=>x.id.startsWith(t.id+'-'))||undefined} className="min-w-0 rounded border border-[#344359] p-3 bg-[#111C29]" data-testid={'journey-'+t.id}>
        <summary className="min-h-[44px] cursor-pointer"><t.icon size={17} className="inline mr-2"/><b>{t.label}</b><span className="block text-xs text-[#CBD5E1]">{t.description}</span></summary>
        {t.id==='school'&&p?.inherited&&<p className="text-xs">Inspired by {p.inherited.parent} · {p.inherited.sessions} mentorship sessions</p>}
        {t.id==='profession'&&p?.cases?.length&&<div className="text-xs space-y-1 mt-2">{p.cases.slice(-3).reverse().map(x=><p key={x.year}>{x.job} · {professions[x.profession].title} · {x.closed?'Recorded':'Follow-up next year'}</p>)}</div>}
        {t.id==='household'&&<div className="space-y-1 text-xs mt-2">
          <div>Dependent budget: <b>{q.amount.toLocaleString()} cr/year</b></div>
          <div>Additional custody care/support: <b>{q.support.toLocaleString()} cr/year</b>{q.custodyOverlap>0?' · ' + q.custodyOverlap.toLocaleString()+' cr already covered by dependent budget':''}</div>
          <div>Total family allocation: <b>{(q.amount+q.support).toLocaleString()} cr/year</b></div>
          <div>Spouse contribution: <b>{getSpouseHouseholdIncome(s,c).toLocaleString()} cr/year</b></div>
          {property&&<div>Property net: <b>{property.net.toLocaleString()} cr/year</b>{property.localHome?' · replaces standard housing rent':''}</div>}
          {q.children.map(r=><div key={r.id}>{r.name} · age {r.age??'—'}{r.custody?' · '+r.custody.plan+' custody':''}{r.lifePathFocus?' · '+schoolFocuses[r.lifePathFocus].label:''}</div>)}
        </div>}
        {stories.filter(x=>x.id.startsWith(t.id+'-')).map(x=><article className="mt-3 border-t border-[#344359] pt-2" key={x.id}>
          <h4 className="text-sm font-semibold">{x.title}</h4><p className="text-xs">{x.text}</p>
          <div className="grid gap-1 mt-2">{x.choices.map(o=><button className="lc-choice text-left min-h-[44px] whitespace-normal" key={o.id} type="button" disabled={!!o.lock} data-testid={'journey-'+x.id+'-'+o.id} onClick={()=>{const next=o.run();if(next!==s){setReceipt(next.chronicle[0]?.body??o.label);commit(next,o.label,'confirm');}}}>
            <b className="block">{o.label}</b><span className="block text-xs">{o.lock||o.detail}</span></button>)}</div>
        </article>)}
        {jump(t.route)&&<button type="button" className="lc-choice mt-2" onClick={jump(t.route)!.action}>Open {t.label} ›</button>}
      </details>)}
    </div>
    {receipt&&<p role="status" data-testid="journey-receipt" className="text-xs text-[#91E3C4]">{receipt}</p>}
  </section>;
}
