import { useContext, useEffect, useMemo, useState } from 'react';
import { ArrowUpRight, Globe2, Heart, Users } from 'lucide-react';
import { circlePressure, contactAmbition, contactInvitations, contactReplyLocked, replyToContact } from '../engine/contactLives';
import { planetEconomy } from '../engine/regions';
import type { CharacterState, GameCatalog } from '../engine/types';
import type { ExpansionCommitFn } from './ExpansionPanels';
import { DirectoryContext } from './wayfinding';

const pct=(n:number)=>`${n>=0?'+':''}${Math.round(n)}%`;
const money=(n:number)=>n.toLocaleString()+' cr';
export function GalaxyAlive({state:s,catalog:c,commit}:{state:CharacterState;catalog:GameCatalog;commit:ExpansionCommitFn}){
  const links=useContext(DirectoryContext);
  const [filter,setFilter]=useState('');
  useEffect(()=>{const clear=()=>setFilter('');document.addEventListener('circle-find',clear);return ()=>document.removeEventListener('circle-find',clear);},[]);
  const [receipt,setReceipt]=useState('');
  const report=useMemo(()=>circlePressure(s,c),[s,c]);
  const contacts=useMemo(()=>s.relationships.filter(r=>r.alive!==false||r.autonomousLife).sort((a,b)=>Number(!!b.autonomousLife?.invitation)-Number(!!a.autonomousLife?.invitation)||Number(b.alive!==false)-Number(a.alive!==false)||b.affinity-a.affinity),[s.relationships]);
  const invitations=contactInvitations(s);
  const affected=s.relationships.filter(r=>r.alive!==false&&r.autonomousLife?.pressure);
  const link=(key:string)=>links.find(d=>d.id==='jump-'+key&&!d.locked);
  const canReply=!contactReplyLocked(s);
  if(!s.alive||s.prison||s.sandboxRules?.challenge!=null)return null;
  return <section className="lc-panel lc-body" id="galaxy-alive" data-testid="galaxy-alive" data-wf-section="A Galaxy Alive" aria-label="A Galaxy Alive">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <span className="lc-kicker"><Globe2 size={16}/> A Galaxy Alive · {report.planet}</span>
      <span className="text-xs text-[#94A3B8]">Authority: {report.controller}</span>
    </div>
    <h3>{report.location.label??(report.location.business<=-12?'Economic slowdown':report.location.business>=12?'Local industry expanding':'Life on '+report.planet)}</h3>
    <p className="text-xs text-[#CBD5E1]">The same local conditions shape work, household expenses, your companies and the lives of people you know. These are current-market changes to the next annual budget.</p>
    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2" data-testid="galaxy-alive-market">
      {[
        ['Job wages',pct(report.location.pay)],['Living costs',pct(report.location.cost)],
        [`Business revenue${report.branches?' · '+report.branches+' local':''}`,pct(report.location.business)],
        ['Contacts here',String(report.contacts.length)]
      ].map(([title,value])=><div key={title} className="rounded-md border border-[#344359] bg-[#111C29] p-2 min-w-0">
        <small className="block text-[#9FB0C3]">{title}</small><strong>{value}</strong>
      </div>)}
    </div>
    <div className="flex flex-wrap gap-2">
      {([['crises','See conflicts'],['board','Company HQ'],['residence','Household']] as const).flatMap(([key,title])=>{const dest=link(key);return dest?[<button type="button" key={key} className="min-h-[44px] rounded border border-[#344359] px-3 text-xs" onClick={dest.action}>{title} <ArrowUpRight className="inline" size={13}/></button>]:[];})}
    </div>
    {affected.length>0&&<p className="text-xs text-[#F4D18C]">{affected.slice(0,4).map(r=>r.name).join(', ')}{affected.length>4?' and '+(affected.length-4)+' others':''} affected by local disruption.</p>}
    {invitations.length>0&&<div className="space-y-2 border-t border-[#344359] pt-2" data-testid="circle-inbox">
      <span className="lc-kicker"><Heart size={15}/> Messages from your circle · {invitations.length}</span>
      {invitations.slice(0,3).map(({person,invitation})=><article key={invitation.id} data-testid={'circle-message-'+person.id} className="rounded-lg border border-[#34546A] bg-[#101D2A] p-3 space-y-2">
        <h4 className="text-sm font-semibold">{invitation.title}</h4><p className="text-xs text-[#CBD5E1]">{invitation.text}</p>
        {!canReply&&<p className="text-xs text-[#F4D18C]">Finish your active decision to reply.</p>}
        <div className="flex flex-wrap gap-2">
          <button type="button" className="lc-choice" disabled={!canReply} data-testid={'circle-listen-'+person.id} onClick={()=>{const next=replyToContact(s,invitation.id,'listen');if(next!==s){setReceipt('You listened to '+person.name+'.');commit(next,'Caught up with '+person.name,'confirm');}}}>Listen · +4 bond</button>
          {invitation.kind==='crisis'&&s.age>=18&&<button type="button" className="lc-choice" disabled={!canReply||s.credits<150} onClick={()=>{const next=replyToContact(s,invitation.id,'support');if(next!==s){setReceipt('Sent help to '+person.name+'.');commit(next,'Sent 150 cr to '+person.name,'confirm');}}}>Send 150 cr · +8 bond</button>}
          <button type="button" className="lc-choice" disabled={!canReply} onClick={()=>{const next=replyToContact(s,invitation.id,'pass');if(next!==s){setReceipt('Acknowledged '+person.name+'’s message.');commit(next,'Acknowledged the message','confirm');}}}>Acknowledge</button>
        </div>
      </article>)}
      {invitations.length>3&&<p className="text-xs">More messages are listed in Your year above.</p>}
    </div>}
    {receipt&&<p role="status" data-testid="circle-receipt" className="text-xs text-[#91E3C4]">{receipt}</p>}
    <details id="galaxy-alive-people" data-testid="galaxy-alive-people" data-wf-section="Your circle" className="rounded-lg border border-[#344359] p-2">
      <summary className="min-h-[44px] flex items-center gap-2 text-sm font-semibold cursor-pointer"><Users size={17}/> Your circle · {contacts.length} people</summary>
      {contacts.length===0?<p className="text-xs text-[#94A3B8]">Meet people as you grow up; their own stories will appear here.</p>:
        <><label className="block text-xs text-[#9FB0C3] mb-2">Find someone
          <input aria-label="Find a contact" data-testid="circle-search" value={filter} onChange={e=>setFilter(e.target.value)} placeholder="Name, role or career" className="block w-full min-h-[44px] rounded border border-[#344359] bg-[#0D1824] px-2 mt-1 text-white"/>
        </label>
        <div className="space-y-2">
          {contacts.map(r=>{
            const n=r.autonomousLife;
            const name=c.planets.find(p=>p.id===r.currentPlanetId)?.name??r.currentHomeworld??report.planet;
            const faction=c.factions.find(f=>f.id===n?.factionId)?.name??'Independent';
            const work=r.occupation??(r.age!==undefined&&r.age<16?'Growing up':'Finding their way');
            const match=!filter.trim()||[r.name,r.role,work,name,faction,contactAmbition(r)].join(' ').toLowerCase().includes(filter.toLowerCase());
            return <details key={r.id} id={'circle-person-'+r.id} hidden={!match} className="rounded border border-[#344359] bg-[#111C29] p-2">
              <summary className="min-h-[44px] flex flex-wrap items-center justify-between gap-2 text-sm cursor-pointer">
                <div className="min-w-0"><strong className="block">{r.name}</strong><small className="text-[#94A3B8]">{r.role} · {r.alive===false?'In memoriam':r.detained?'Detained':name} · {work}</small></div>
                <span className="text-xs">{r.affinity} bond</span>
              </summary>
              {n&&<div className="text-xs space-y-2 pt-2">
                <p><b>Ambition:</b> {contactAmbition(r)} · <b>Allegiance:</b> {faction} ({n.loyalty}/100)</p>
                <p><b>Annual income:</b> {money(n.lastIncome)} · <b>Savings:</b> {money(n.savings)}</p>
                {n.partner&&<p><b>Family:</b> {n.partner} · {n.children} {n.children===1?'child':'children'}</p>}
                {r.alive!==false&&r.currentPlanetId&&<p><b>At their home:</b> {pct(planetEconomy(s,c,r.currentPlanetId).pay)} wages · {pct(planetEconomy(s,c,r.currentPlanetId).cost)} costs</p>}
                {n.history.length>0&&<ul className="space-y-1 list-disc pl-4">{n.history.slice(0,5).map((m,i)=><li key={m.year+'-'+i}>{m.year<0?Math.abs(m.year)+' BBY':m.year+' ABY'} · {m.text}</li>)}</ul>}
              </div>}
            </details>;
          })}
        </div></>}
    </details>
  </section>;
}
