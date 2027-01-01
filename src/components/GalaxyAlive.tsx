import { activeInterwoven,interwovenRecords,interwovenTemplates,resolveInterwoven,setAutonomyPolicy } from '../engine/people/interwoven';
import { autonomyPolicies,autonomyPolicy,interwovenRoute } from '../engine/people/interwovenModel';
import { institutionPosts, unwrittenBook } from '../engine/unwritten';
import { useContext, useEffect, useMemo, useState } from 'react';
import { ArrowUpRight, Globe2, Heart, Users, Network, MessageCircle } from 'lucide-react';
import { circlePressure, contactAmbition, contactInvitations, documentedContactAffiliation, contactReplyOffer, replyToContact, type ContactReply } from '../engine/contactLives';
import { planetEconomy } from '../engine/regions';
import type { CharacterState, GameCatalog } from '../engine/types';
import type { ExpansionCommitFn } from './ExpansionPanels';
import { CharacterAvatar } from './CharacterAvatar';
import { contactPortrait } from '../engine/contactPortrait';
import { bondFor,identityFor,personTraits,valueNames,styleNames,goalNames,personBondLabel,confidenceText } from '../engine/people/personality';
import { circleSummary,connectionsFor,connectionNames,activeCircleNotices,circleResponseInfo,resolveCircleNotice,type CircleResponse } from '../engine/people/network';
import { conversationOptions,talkToPerson,goalProgress,personalConversationText } from '../engine/people/stories';
import { personalBoundaryFor } from '../engine/people/personality';
import { hasPendingMobility } from '../engine/lifeAvailability';
import { getLivedIdentity } from '../engine/livedIdentity';
import { affiliationContext } from '../engine/allegianceReview';
import { formatGalacticYear } from '../engine/enginePrimitives';
import {useGameState} from '../context/GameStateContext';
import { DirectoryContext } from './wayfinding';

const pct=(n:number)=>`${n>=0?'+':''}${Math.round(n)}%`;
const money=(n:number)=>n.toLocaleString()+' cr';
export function GalaxyAlive({state:s,catalog:c,commit}:{state:CharacterState;catalog:GameCatalog;commit:ExpansionCommitFn}){
  const links=useContext(DirectoryContext);
  const {latestStateRef}=useGameState();
  const [filter,setFilter]=useState('');
  useEffect(()=>{const clear=()=>setFilter('');document.addEventListener('circle-find',clear);return ()=>document.removeEventListener('circle-find',clear);},[]);
  const [receipt,setReceipt]=useState('');
  const route=interwovenRoute(s);
  useEffect(()=>setReceipt(''),[s.id,route,s.currentYear]);
  const report=useMemo(()=>circlePressure(s,c),[s,c]);
  const belonging=useMemo(()=>affiliationContext(s,c),[s,c]);
  const lived=useMemo(()=>getLivedIdentity(s,c),[s,c]);
  const mobilityPending=hasPendingMobility(s);
  const contacts=useMemo(()=>[...s.relationships].sort((a,b)=>Number(!!b.autonomousLife?.invitation)-Number(!!a.autonomousLife?.invitation)||Number(b.alive!==false)-Number(a.alive!==false)||b.affinity-a.affinity),[s.relationships]);
  const invitations=contactInvitations(s);
  const social=useMemo(()=>circleSummary(s),[s]);
  const peopleNews=activeCircleNotices(s);
  const interwoven=activeInterwoven(s,c),policy=autonomyPolicy(s);
  const affected=report.affected.filter(r=>r.currentPlanetId===s.currentPlanetId);
  const link=(key:string)=>links.find(d=>d.id==='jump-'+key&&!d.locked);
  const respondToContact=(id:string,reply:ContactReply)=>{
    const latest=latestStateRef.current;
    if(latest!==s){setReceipt('That message changed. Review the current options.');return;}
    const next=replyToContact(latest,id,reply);
    if(next!==latest){const summary=next.chronicle[0]?.body??'Message answered.';setReceipt(summary);commit(next,summary,'confirm');}
  };
  const civicPosts=institutionPosts(s);
  const publicRecords=unwrittenBook(s).reports;
  if(!s.alive||s.prison||s.sandboxRules?.challenge!=null)return null;
  return <section className="lc-panel lc-body" id="galaxy-alive" data-testid="galaxy-alive" data-wf-section="A Galaxy Alive" aria-label="A Galaxy Alive">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <span className="lc-kicker"><Globe2 size={16}/> A Galaxy Alive · {report.planet}</span>
      <span className="text-xs text-[#94A3B8]">Authority: {report.controller}</span>
    </div>
    {invitations.length>0&&<div className="space-y-2 border-t border-[#344359] pt-2" data-testid="circle-inbox">
      <span className="lc-kicker"><Heart size={15}/> Messages from your circle · {invitations.length}</span>
      {invitations.slice(0,3).map(({person,invitation})=>{const support=invitation.kind==='crisis'&&s.age>=18?contactReplyOffer(s,invitation.id,'support'):undefined;return <article key={invitation.id} data-testid={'circle-message-'+person.id} className="rounded-lg border border-[#34546A] bg-[#101D2A] p-3 space-y-2">
        <h4 className="text-sm font-semibold">{invitation.title}</h4><p className="text-xs text-[#CBD5E1]">{invitation.text}</p>
        <div className="flex flex-wrap gap-2">
          <button type="button" className="lc-choice" data-testid={'circle-listen-'+person.id} onClick={()=>respondToContact(invitation.id,'listen')}>Listen · +4 bond</button>
          {support&&<button type="button" className="lc-choice" disabled={!!support.lock} onClick={()=>respondToContact(invitation.id,'support')} data-testid={'circle-support-'+person.id}>Send 150 cr · +8 bond{support.lock&&<small className="block text-[#F4D18C]">{support.lock}</small>}</button>}
          <button type="button" className="lc-choice" onClick={()=>respondToContact(invitation.id,'pass')}>Acknowledge</button>
        </div>
      </article>;})}
      {invitations.length>3&&<p className="text-xs">More messages are listed in Your year above.</p>}
    </div>}
    <div className="rounded-lg border border-[#344359] bg-[#101D2A] p-3 space-y-2" data-testid="interwoven-life">
      <h3 className="text-sm font-semibold">Interwoven Lives</h3>
      {interwoven?<article className="rounded-lg border border-[#34546A] p-3 space-y-2" data-testid="interwoven-invitation" data-actor={interwoven.record.contactId} data-mode={interwoven.record.mode}>
        <h4 className="text-sm font-semibold">{interwoven.title}</h4><p className="text-xs text-[#CBD5E1] break-words">{interwoven.text}</p>
        <div className="grid gap-2">{interwoven.choices.map(o=><button type="button" key={o.id} data-testid={'interwoven-choice-'+o.id} data-ap={o.ap} className="lc-choice min-h-[44px] text-left whitespace-normal" disabled={!!o.lock} onClick={()=>{const latest=latestStateRef.current;if(latest!==s){setReceipt('This invitation has changed. Review the current choices.');return;}const next=resolveInterwoven(latest,c,interwoven.record.id,o.id);if(next!==s){setReceipt(next.chronicle[0]?.body??o.label);commit(next,o.label,'confirm');}}}><b className="block">{o.label}</b><small>{o.lock??o.detail}</small></button>)}</div>
      </article>:<p className="text-xs text-[#9FB0C3]" data-testid="interwoven-quiet">No optional relationship invitation right now.</p>}
      <p className="text-xs text-[#CBD5E1]">Your circle has lives of its own. Choose your pace for future optional invitations and new social ties. Existing lives, families and memories are not rewritten.</p>
      <div role="group" aria-label="Social autonomy" className="grid grid-cols-3 gap-1">
        {autonomyPolicies.map(mode=><button type="button" className="lc-choice min-h-[44px] capitalize" key={mode} aria-pressed={policy===mode} data-testid={'interwoven-policy-'+mode} onClick={()=>{const latest=latestStateRef.current;if(latest!==s)return;const next=setAutonomyPolicy(latest,mode);if(next!==s){setReceipt('Future social pace: '+mode+'.');commit(next,'Social autonomy: '+mode,'confirm');}}}>{mode}</button>)}
      </div>
      <small className="text-[#9FB0C3]">{policy==='standard'?'Ordinary social activity and optional invitations.':policy==='gentle'?'Fewer optional messages, moves and new connections.':'No new relationship invitations; fewer optional social changes. Existing commitments remain.'}</small>
    </div>
    {receipt&&<p role="status" data-testid="circle-receipt" className="text-xs text-[#91E3C4]">{receipt}</p>}
    <div className="rounded-lg border border-[#344359] bg-[#101D2A] p-3 space-y-2" data-testid="people-network" aria-label="People of the Galaxy">
      <div className="flex items-center gap-2"><Network size={16}/><h3 className="text-sm font-semibold">People of the Galaxy</h3></div>
      <p className="text-xs text-[#CBD5E1]">People form bonds with one another, have ambitions, disagree and make their own choices. You can influence a conversation; you cannot decide someone else's life.</p>
      {peopleNews.map(({notice,edge,a,b})=><article className="rounded-lg border border-[#34546A] p-2 space-y-2" key={notice.id} data-testid="circle-network-notice">
        <strong className="text-sm block">{notice.title}</strong><p className="text-xs text-[#CBD5E1]">{notice.text}</p>
        <div className="grid gap-2 sm:grid-cols-2">
          {(['listen','mediate','support-a','support-b','pass'] as CircleResponse[]).map(id=>({id,...circleResponseInfo(s,notice,edge,a,b,id)})).filter(o=>o.valid).map(o=><button key={o.id} type="button" disabled={!!o.lock} className="lc-choice text-left whitespace-normal min-h-[44px]" onClick={()=>{const latest=latestStateRef.current;if(latest!==s){setReceipt('This decision has changed. Review the current choices.');return;}const next=resolveCircleNotice(latest,notice.id,o.id);if(next!==s){setReceipt(o.label);commit(next,o.label,'confirm');}}}>
            <b className="block">{o.label}</b><small>{o.lock??o.detail}</small>
          </button>)}
        </div>
      </article>)}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-1" data-testid="circle-network-summary">
        {([['Friendships',social.friendships],['Rivalries',social.rivals],['Mentorships',social.mentors],['Partners',social.partners]] as const).map(([name,count])=><div key={name} className="rounded-md border border-[#344359] p-2 text-xs"><b className="block">{count}</b><span className="text-[#9FB0C3]">{name}</span></div>)}
      </div>
      {social.history.length>0&&<details className="rounded border border-[#344359] p-2"><summary className="text-xs min-h-[44px] cursor-pointer flex items-center gap-2">Recent life events · {social.history.length}</summary><ul className="space-y-1 text-xs text-[#CBD5E1] list-disc pl-4">{social.history.map(h=><li key={h.id}>{formatGalacticYear(h.year)} · {h.text}</li>)}</ul></details>}
    </div>
    <section data-testid="people-belonging-summary" className="rounded-lg border border-[#344359] bg-[#101D2A] p-3 space-y-2 text-xs">
      <h3 className="text-sm font-semibold">Your place in the galaxy</h3>
      <p><strong>Current world:</strong> {lived.currentPlace?.name??'Not recorded'}{mobilityPending?' · Passage or landfall unresolved':''}</p>
      <p><strong>{lived.residence?.source==='recorded'?'Registered residence':'Starting home'}:</strong> {lived.residence?.name??'Not recorded'}{lived.awayFromResidence?' · Away from home':''}</p>
      {s.age>=18&&<p><strong>Personal affiliation:</strong> {belonging.unaligned?'Unaligned':belonging.membershipName??'Not recorded'}{!belonging.unaligned&&!belonging.membershipActive?' · Not an active membership':''}</p>}
      <details className="border-t border-white/10">
        <summary className="min-h-[44px] flex items-center cursor-pointer font-semibold">Identity and local context</summary>
        <p><strong>Birthplace:</strong> {lived.birthplace?.name??'Not recorded'}</p>
        <p><strong>Upbringing:</strong> {lived.upbringing.label}. {lived.upbringing.detail}</p>
        {lived.upbringing.guardian&&<p><strong>Current caregiver:</strong> {lived.upbringing.guardian.name} · {lived.upbringing.guardian.role}</p>}
        {lived.localCulture&&<p><strong>Local culture:</strong> {lived.localCulture.culture}. {lived.localCulture.custom}</p>}
        {lived.currentPlace&&<p><strong>Recorded local connections:</strong> {lived.community.localContacts} contacts · {lived.community.participations} participation records · {lived.community.contributions} contribution records</p>}
        {s.age>=18&&<><p><strong>Appointment:</strong> {belonging.appointmentTitle??(belonging.retired?'Retired':'None recorded')}</p><p><strong>Service:</strong> {belonging.serviceName??'No recorded obligation'}{belonging.serviceStatus?' · '+belonging.serviceStatus:''}</p><p>Personal affiliation is separate from residence, local authority, employment and Force potential.</p>{belonging.lastChange&&<p><strong>Last recorded affiliation change:</strong> {formatGalacticYear(belonging.lastChange.year)} · {c.factions.find(f=>f.id===belonging.lastChange?.fromFactionId)?.name??belonging.lastChange.fromFactionId} → {c.factions.find(f=>f.id===belonging.lastChange?.targetFactionId)?.name??belonging.lastChange.targetFactionId}</p>}</>}
      </details>
    </section>
    <details data-testid="people-market-details" className="rounded-lg border border-[#344359] p-2 space-y-2">
      <summary className="min-h-[44px] flex items-center cursor-pointer font-semibold text-sm">Local market and institutions</summary>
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
      {([['local-world','Local institutions'],['crises','See conflicts'],['board','Company HQ'],['residence','Household']] as const).flatMap(([key,title])=>{const dest=link(key);return dest?[<button type="button" key={key} className="min-h-[44px] rounded border border-[#344359] px-3 text-xs" onClick={dest.action}>{title} <ArrowUpRight className="inline" size={13}/></button>]:[];})}
    </div>
    {civicPosts.length>0&&<details className="rounded-lg border border-[#344359] p-2" data-testid="unwritten-institutions">
      <summary className="min-h-[44px] flex items-center cursor-pointer gap-2 text-sm font-semibold">People shaping their communities · {civicPosts.length}</summary>
      <p className="text-xs text-[#CBD5E1]">Contacts take real roles in local institutions. Their projects continue and affect the economy without your help.</p>
      <ul className="space-y-1 text-xs list-disc pl-4">{civicPosts.map(({post,person})=><li key={post.planet+'/'+post.kind}>{person.name} · {post.kind} coordinator · {c.planets.find(p=>p.id===post.planet)?.name??post.planet}</li>)}</ul>
      {publicRecords.length>0&&<p className="text-xs mt-2 text-[#9FB0C3]">{publicRecords[0].text}</p>}
    </details>}
    {affected.length>0&&<p className="text-xs text-[#F4D18C]">{affected.slice(0,4).map(r=>r.name).join(', ')}{affected.length>4?' and '+(affected.length-4)+' others':''} affected by local disruption.</p>}
    </details>
    <details id="galaxy-alive-people" data-testid="galaxy-alive-people" data-wf-section="Your circle" className="rounded-lg border border-[#344359] p-2">
      <summary className="min-h-[44px] flex items-center gap-2 text-sm font-semibold cursor-pointer"><Users size={17}/> Your circle · {contacts.length} people</summary>
      {contacts.length===0?<p className="text-xs text-[#94A3B8]">Meet people as you grow up; their own stories will appear here.</p>:
        <><label className="block text-xs text-[#9FB0C3] mb-2">Find someone
          <input aria-label="Find a contact" data-testid="circle-search" value={filter} onChange={e=>setFilter(e.target.value)} placeholder="Name, personality, ambition or career" className="block w-full min-h-[44px] rounded border border-[#344359] bg-[#0D1824] px-2 mt-1 text-white"/>
        </label>
        <div className="space-y-2">
          {contacts.map(r=>{
            const n=r.autonomousLife?.contactId===r.id?r.autonomousLife:undefined;const personality=identityFor(r),bond=bondFor(s,r);
            const traits=personTraits(r).slice(0,3);
            const related=connectionsFor(s,r).filter(({other})=>other&&contacts.some(x=>x.id===other.id));
            const known=confidenceText(s,r);
            const conversation=conversationOptions(s,r,c);
            const chapters=interwovenRecords(s,r);
            const jumpTo=(id:string)=>{setFilter('');requestAnimationFrame(()=>{const node=document.getElementById('circle-person-'+id) as HTMLDetailsElement|null;if(node){node.open=true;node.scrollIntoView({block:'nearest',behavior:'smooth'});node.querySelector('summary')?.focus();}});};
            const knownWorld=c.planets.find(p=>p.id===r.currentPlanetId);
            const name=knownWorld?.name??'Location not recorded';
            const affiliation=documentedContactAffiliation(s,c,r);
            const faction=c.factions.find(f=>f.id===affiliation)?.name??(affiliation==='independent_civilian'?'Unaligned':'Not recorded');
            const reported=n&&affiliation===undefined&&c.factions.find(f=>f.id===n.factionId)?.name;
            const boundary=personalBoundaryFor(s,r);
            const availability=r.alive===false?'Remembered, not available':r.detained?'Detained':!knownWorld?'Current location unconfirmed':mobilityPending?'Your passage or landfall is unresolved':knownWorld.id===s.currentPlanetId?'Same world':'On another world';
            const work=r.occupation??(r.age!==undefined&&r.age<16?'Growing up':'Occupation not recorded');
            const match=!filter.trim()||[r.name,r.role,work,name,faction,reported,contactAmbition(r),...traits,...personality.values.map(v=>valueNames[v]),goalNames[personality.goal]].join(' ').toLowerCase().includes(filter.toLowerCase());
            return <details key={r.id} id={'circle-person-'+r.id} hidden={!match} className="rounded border border-[#344359] bg-[#111C29] p-2">
              <summary className="min-h-[44px] flex flex-wrap items-center justify-between gap-2 text-sm cursor-pointer">
                <div className="flex items-center gap-2 min-w-0"><CharacterAvatar size="sm" {...contactPortrait(s,c,r)}/><div className="min-w-0"><strong className="block break-words">{r.name}</strong><small className="text-[#94A3B8]">{r.role} · {r.alive===false?'In memoriam':r.detained?'Detained':name} · {work}</small></div></div>
                <span className="text-xs">{r.affinity} bond · {personBondLabel(s,r)}</span>
              </summary>
              <div className="space-y-2 text-xs pt-2" data-testid={'person-profile-'+r.id}>
                <div className="flex items-center gap-3">
                  <CharacterAvatar size="lg" {...contactPortrait(s,c,r)}/>
                  <div className="min-w-0"><strong className="block text-sm">{r.name}</strong><p className="text-[#9FB0C3]">{r.species} · {r.age!=null?'Age '+r.age:'Age unknown'} · {r.role}</p><p className="text-[#CBD5E1]">{work}</p></div>
                </div>
                <section data-testid={'person-belonging-'+r.id} className="rounded border border-[#344359] p-2 space-y-1 break-words">
                  <p><strong>Current world:</strong> {name} · {availability}</p>
                  {(r.age??0)>=18&&(affiliation!==undefined||reported)&&<p><strong>{reported?'Reported affiliation (unverified)':r.alive===false?'Last documented affiliation':'Documented affiliation'}:</strong> {reported||faction}</p>}
                  {boundary&&<p data-testid={'person-boundary-'+r.id} className="text-[#F4D18C]"><strong>{boundary.source==='player'?'You requested space':r.name+' requested space'}</strong> · until {formatGalacticYear(boundary.untilYear)}</p>}
                </section>
                {r.alive!==false&&!r.detained&&<details className="rounded border border-[#344359] p-2">
                  <summary className="min-h-[44px] flex items-center gap-2 cursor-pointer"><MessageCircle size={15}/> {mobilityPending||!knownWorld?'Conversation options':knownWorld.id!==s.currentPlanetId?'Keep in touch by correspondence':'Spend time together'}</summary>
                  {conversation.some(o=>o.anchorId)&&<p className="text-[#D9E2ED] break-words" data-testid={'person-callback-'+r.id}>{personalConversationText(s,r,c)}</p>}
                  <div className="grid gap-1 mt-1">{conversation.map(o=><button key={o.id} type="button" disabled={!!o.lock} data-testid={'person-talk-'+r.id+'-'+o.id} className="lc-choice text-left min-h-[44px] whitespace-normal" onClick={()=>{const latest=latestStateRef.current;if(!latest||latest!==s){setReceipt('This conversation has changed. Choose again.');return;}const n=talkToPerson(latest,r.id,s.currentYear,o.id,o.anchorId,route,o.ticket,c);if(n!==latest){setReceipt(n.chronicle[0]?.body??o.label);commit(n,o.label,'confirm');}else setReceipt('This conversation is no longer available. Review the current choices.');}}><b className="block">{o.label}</b><small>{o.lock??o.detail}</small></button>)}</div>
                </details>}
                <div className="flex flex-wrap gap-1">
                  {traits.map(t=><span key={t} className="border border-[#39536A] rounded px-2 py-1">{t}</span>)}
                  {personality.values.map(v=><span key={v} className="border border-[#6B5940] text-[#F4D18C] rounded px-2 py-1">{valueNames[v]}</span>)}
                </div>
                <div className="grid grid-cols-2 gap-2" data-testid={'person-dynamics-'+r.id}>
                  <div><b>Trust · {bond.trust}/100</b><progress className="w-full h-2 block accent-[#79C9CB]" max={100} value={bond.trust}/></div>
                  <div><b>Grievance · {bond.grievance}/100</b><progress className="w-full h-2 block accent-[#E4A37B]" max={100} value={bond.grievance}/></div>
                </div>
                <p><b>Values connection through:</b> {styleNames[personality.style]}</p>
                <p><b>Personal ambition:</b> {goalNames[personality.goal]} · {goalProgress(s,r)}%</p>
                <progress className="w-full h-2 block accent-[#D9B978]" max={100} value={goalProgress(s,r)}/>
                {known&&<details className="border border-[#344359] rounded p-2"><summary className="min-h-[44px] flex items-center cursor-pointer">Shared with you in confidence</summary><p className="text-[#D9E2ED]">{known}</p></details>}
                {related.length>0&&<div className="space-y-1" data-testid={'person-connections-'+r.id}><b>Their connections</b>
                  {related.map(({edge,other})=>other&&<button key={edge.id} type="button" onClick={()=>jumpTo(other.id)} className="min-h-[44px] w-full flex justify-between items-center gap-2 text-left rounded border border-[#344359] px-2 py-1">
                    <span className="min-w-0"><b className="block break-words">{other.name}</b><small>{connectionNames[edge.kind]}{edge.closed?' · remembered':edge.commitment?' · '+edge.commitment:''}{edge.children?' · '+edge.children+' children':''}</small></span><span>{edge.affinity} bond ›</span>
                  </button>)}
                </div>}
                {!!bond.callbackClosures?.length&&<details className="rounded border border-[#344359] p-2" data-testid={'person-callback-archive-'+r.id}><summary className="min-h-[44px] cursor-pointer">Earlier opportunities · {bond.callbackClosures.length} archived</summary>{bond.callbackClosures.map(cl=>{const anchor=bond.anchors?.find(a=>a.id===cl.anchorId);return anchor?<div className="border-t border-[#344359] p-2 break-words" key={cl.anchorId}><b>{formatGalacticYear(anchor.year)} · {anchor.text}</b><p>{formatGalacticYear(cl.year)} · {cl.reason==='window-passed'?'Opportunity passed without a conversation.':cl.reason==='contact-unavailable'?'Contact became unavailable.':'Life ended before a response.'}</p></div>:null;})}</details>}
                {chapters.length>0&&<details className="rounded border border-[#344359] p-2" data-testid={'interwoven-history-'+r.id}>
                  <summary className="min-h-[44px] flex items-center cursor-pointer">Interwoven history · {chapters.length}</summary>
                  <ul className="space-y-2">{chapters.map(ch=><li className="break-words border-b border-[#344359] pb-2" key={ch.id} data-status={ch.status} data-record-id={ch.id}>
                    <b className="block">{formatGalacticYear(ch.year)} · {interwovenTemplates[ch.theme].title}</b>
                    <small>{ch.mode} · source {formatGalacticYear(ch.sourceYear)} · {ch.status}</small>
                    <p>{ch.fact}</p>
                    {ch.outcome&&<p>{ch.outcome} {ch.trustDelta!==undefined?'Trust '+(ch.trustDelta>=0?'+':'')+ch.trustDelta+' · grievance '+(ch.grievanceDelta!>=0?'+':'')+ch.grievanceDelta+'.':''}</p>}
                    {ch.callback&&<p>{ch.callback}</p>}
                  </li>)}</ul>
                </details>}
                {bond.memory.length>0&&<details className="rounded border border-[#344359] p-2"><summary className="min-h-[44px] flex items-center cursor-pointer">Your shared memories · {bond.memory.length}</summary><ul className="space-y-1 list-disc pl-4">{bond.memory.slice(0,6).map((m,i)=><li key={m.year+'-'+i}>{formatGalacticYear(m.year)} · {m.text}</li>)}</ul></details>}
              </div>
              {n&&<div className="text-xs space-y-2 pt-2">
                <details className="rounded border border-[#344359] p-2 space-y-2"><summary className="min-h-[44px] flex items-center cursor-pointer font-semibold">Their life and work</summary><p><b>Career direction:</b> {contactAmbition(r)}{(r.age??0)>=18&&affiliation!==undefined&&affiliation!=='independent_civilian'?' · loyalty '+n.loyalty+'/100':''}</p>
                <p><b>Annual income:</b> {money(n.lastIncome)} · <b>Savings:</b> {money(n.savings)}</p>
                {n.partner&&<p><b>Family:</b> {n.partner}{n.externalPartner?' · age '+n.externalPartner.age:''} · {n.children} {n.children===1?'child':'children'}</p>}
                {r.alive!==false&&knownWorld&&<p><b>At their current station:</b> {pct(planetEconomy(s,c,knownWorld.id).pay)} wages · {pct(planetEconomy(s,c,knownWorld.id).cost)} costs</p>}
                {n.history.length>0&&<ul className="space-y-1 list-disc pl-4">{n.history.slice(0,5).map((m,i)=><li key={m.year+'-'+i}>{m.year<0?Math.abs(m.year)+' BBY':m.year+' ABY'} · {m.text}</li>)}</ul>}</details>
              </div>}
            </details>;
          })}
        </div></>}
    </details>
  </section>;
}
