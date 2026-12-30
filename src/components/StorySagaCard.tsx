import { unwrittenBook, unwrittenStories } from '../engine/unwritten';
import { formatGalacticYear } from '../engine/enginePrimitives';
import { useState, useEffect } from 'react';
import { BookOpen, GitBranch, History, Star } from 'lucide-react';
import type { CharacterState as Life, GameCatalog } from '../engine/types';
import { sagaStories, book, careerJourneys, sourceNames, chooseSagaBequest } from '../engine/lifeSaga';
import type { ExpansionCommitFn } from './ExpansionPanels';
import type { Profession } from '../engine/lifeSaga/catalog';

export function StorySagaCard({state:s,catalog:c,commit}:{state:Life;catalog:GameCatalog;commit:ExpansionCommitFn}){
  const [expanded, setExpanded]=useState(false);
  const [receipt,setReceipt]=useState('');
  useEffect(()=>{const open=()=>setExpanded(true);document.addEventListener('story-saga-find',open);return()=>document.removeEventListener('story-saga-find',open);},[]);
  if(!s.alive||s.age<6||s.prison||s.sandboxRules?.challenge!=null)return null;
  const b=book(s),moments=sagaStories(s,c);
  const echoes=s.age>=18?unwrittenBook(s).echoes:unwrittenBook(s).echoes.filter(e=>e.kind==='school'&&!e.inheritedFrom);
  const echoReady=unwrittenStories(s,c);
  const careers=Object.entries(b.careers);
  const bequests=b.bequests??[];
  const select=(id:string)=>{const next=chooseSagaBequest(s,id);if(next!==s)commit(next,'Family archive selection updated','confirm');};
  return <section className="lc-panel lc-body" id="story-saga" tabIndex={-1} data-testid="story-saga" data-wf-section="Your own story" aria-label="Your own Star Wars story">
    <span className="lc-kicker"><BookOpen size={15}/> Your Own Star Wars Story</span>
    <h3>Your ongoing story</h3>
    <div className="grid grid-cols-3 gap-2 text-xs" aria-label="Story summary">
      {[[moments.length+echoReady.length,'Open moments'],[b.threads.length+careers.length+echoes.filter(e=>!e.inheritedFrom).length,'Life stories'],[b.inheritance.length+echoes.filter(e=>e.inheritedFrom).length,'Inherited chapters']].map(([count,label])=><div key={label} className="rounded-md border border-[#344359] bg-[#111C29] p-2 min-w-0"><b className="block text-lg">{count}</b>{label}</div>)}
    </div>
    {b.aspiration&&<p className="text-xs">Childhood dream: {careerJourneys[b.aspiration].credential} · readiness bonus in matching roles.</p>}
    <p className="text-xs text-[#CBD5E1]">Your choices, setbacks and relationships stay with you across years and generations. A missed opportunity may return; some losses cannot be undone.</p>
    {moments.length>0&&<div className="space-y-2" data-testid="saga-open-moments">
      {moments.slice(0,6).map(story=><details key={story.id} className="rounded border border-[#344359] bg-[#111C29] p-2" data-testid={'saga-moment-'+story.id}>
        <summary className="min-h-[44px] flex items-center gap-2 text-sm cursor-pointer"><GitBranch className="shrink-0" size={16}/><b>{story.title}</b></summary>
        <p className="text-xs text-[#CBD5E1]">{story.text}</p>
        <div className="grid gap-1 mt-2">{story.choices.map(o=><button key={o.id} type="button" className="lc-choice min-h-[44px] whitespace-normal text-left" disabled={!!o.lock}
          data-testid={'saga-choice-'+story.id+'-'+o.id} onClick={()=>{const next=o.run();if(next!==s){setReceipt(next.chronicle[0]?.body??o.label);commit(next,o.label,'confirm');}}}>
          <b className="block">{o.label}</b><span className="block text-xs">{o.lock||o.detail}</span>
        </button>)}</div>
      </details>)}
      {moments.length>6&&<p className="text-xs">Other available chapters are in Your year above.</p>}
    </div>}
    {receipt&&<p role="status" data-testid="saga-receipt" className="text-xs text-[#91E3C4]">{receipt}</p>}
    <details open={expanded} onToggle={e=>setExpanded(e.currentTarget.open)} className="rounded-lg border border-[#344359] p-3" data-testid="saga-archive">
      <summary className="min-h-[44px] flex items-center gap-2 cursor-pointer text-sm font-semibold"><History size={16}/> Story archive · choose up to 3 family bequests</summary>
      {!careers.length&&!b.threads.length&&!b.inheritance.length&&!echoes.length&&<p className="text-xs">Your first choices will fill this archive.</p>}
      {careers.map(([p,j])=>{if(!j)return null;const d=careerJourneys[p as Profession];return <article key={p} className="border-t border-[#344359] mt-2 pt-2 text-xs space-y-1">
        <h4 className="font-semibold">{j.jobTitle} · {d.credential}</h4>
        <p>{j.credential?'Credential active in this profession · 3% salary bonus':j.scar?'Failed review · permanent record':'Career in progress'}</p>
        {j.scar&&<p className="text-[#F4D18C]">Original failure: {j.scar}</p>}
        <ol className="space-y-1 pl-4 list-decimal">{j.chapters.map(x=><li key={x.stage}><b>Age {x.age} · {x.stage}</b> · {x.text}</li>)}</ol>
        {s.age>=18&&<button className="lc-choice" type="button" aria-pressed={bequests.includes('career/'+p)} onClick={()=>select('career/'+p)}><Star size={14} className="inline mr-1"/>{bequests.includes('career/'+p)?'Selected for inheritance':'Prioritize family bequest'}</button>}
      </article>;})}
      {b.threads.map(t=><article key={t.id} className="border-t border-[#344359] mt-2 pt-2 text-xs space-y-1">
        <h4 className="font-semibold">{sourceNames[t.source]} · {t.title}</h4><p>{t.contact?.name} · {t.closed?'Concluded':t.dueYear>s.currentYear?'Next chapter in '+(t.dueYear-s.currentYear)+' years':s.age<t.minAge?'Returns from age '+t.minAge:'Available now'}</p>
        <ol className="space-y-1 pl-4 list-decimal">{t.chapters.map((x,i)=><li key={i}><b>Age {x.age}</b> · {x.text}</li>)}</ol>
        {s.age>=18&&<button type="button" className="lc-choice" aria-pressed={bequests.includes(t.id)} onClick={()=>select(t.id)}><Star size={14} className="inline mr-1"/>{bequests.includes(t.id)?'Selected for inheritance':'Prioritize family bequest'}</button>}
      </article>)}
      {echoes.length>0&&<div className="border-t border-[#344359] mt-2 pt-2 space-y-2" data-testid="unwritten-archive">
        <h4 className="font-semibold text-sm">Living consequences</h4><p className="text-xs text-[#CBD5E1]">Exact people and the choices you made remain in the record. When a chapter is due, find it in Your year.</p>
        {echoes.map(e=><article key={e.id} className="rounded border border-[#344359] p-2 text-xs space-y-1">
          <b>{e.personName} · {e.inheritedFrom?'Inherited from '+e.inheritedFrom:formatGalacticYear(e.originYear)}</b><p>{e.source}</p>
          {e.result&&<p>{e.result}</p>}<p className="text-[#9FBCCF]">{e.closed?'Concluded':s.age<18?'Returns in adulthood':e.dueYear>s.currentYear?'Returns in '+(e.dueYear-s.currentYear)+' years':echoReady.some(x=>x.id.includes(e.id))?'Available in Your year':'Awaiting another year'}</p>
        </article>)}
      </div>}
      {b.inheritance.map(t=><article key={t.id} className="border-t border-[#344359] mt-2 pt-2 text-xs"><h4 className="font-semibold">Inherited from {t.parent} · {t.title}</h4><p>{t.outcome}</p><p>{t.resolved?'Your choice: '+t.resolved:'A new choice awaits'}</p></article>)}
    </details>
  </section>;
}
