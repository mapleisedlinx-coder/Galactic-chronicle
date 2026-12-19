import { useId, useLayoutEffect, useRef, useState } from 'react';
import { createPortal, flushSync } from 'react-dom';
import { ChevronRight, Shield, X } from 'lucide-react';
import { act, allowance, briefing, frontPriority, missing, operations, orders, personnel } from '../engine/frontlines';
import { formatGalacticYear as date } from '../engine/engine';
import { recruitReplacementSquadmate } from '../engine/militaryCombat';
import type { CharacterState, GameCatalog, MilitaryDeploymentOption, MilitaryTheater } from '../engine/types';
import type { ExpansionCommitFn } from './ExpansionPanels';
import './frontlines.css';

type Props = { state: CharacterState; catalog: GameCatalog; commit: ExpansionCommitFn;
  deploy: (d: MilitaryDeploymentOption)=>void };
type Wing = 'sol'|'orin'|'renn';

function Meridian({ stage, ground }: {stage:number;ground?:boolean}) {
  const id=useId();
  return <svg className="fl-map" viewBox="0 0 480 142" aria-hidden="true">
    <defs>
      <radialGradient id={id} cx=".34" cy=".42" r=".59">
        <stop stopColor="#152d3b"/><stop offset=".85" stopColor="#215065"/>
        <stop offset=".983" stopColor="#4baaa8"/><stop offset="1" stopColor="#aefff5"/>
      </radialGradient>
      <pattern id={id+'grid'} width="24" height="24" patternUnits="userSpaceOnUse">
        <path d="M24 0H0V24" fill="none" stroke="#bce6ec" opacity=".16"/>
      </pattern>
    </defs>
    <rect width="480" height="142" fill="#091520"/>
    <circle cx="372" cy={ground?310:196} r={ground?292:184} fill={'url(#'+id+')'}/>
    {ground ? <path fill="#102937" d="M0 85l42-21 52 15 60-21 46 27 61-39 59 17 37-6 56 29 67-43v99H0Z"/> :
      <g fill="#a2dee7">{Array.from({length:57},(_,i)=><circle key={i} cx={(i*113)%479} cy={i*i*13%141} r={i%6?0.7:1.4}/>)}</g>}
    <rect width="480" height="142" fill={'url(#'+id+'grid)'}/>
    <path d="M-10 127L91 82 243 48 390 85 490 36" fill="none" stroke="#fbd18f" strokeDasharray="5 6" strokeWidth="2"/>
    {[[91,82],[243,48],[390,85]].map(([x,y],i)=><g key={i} transform={'translate('+x+' '+y+')'}
      stroke={i<stage?'#75ffcc':i===stage?'#ffbf74':'#b6d3df'} fill="#0c1d2c">
      <circle r="26" opacity=".55"/><circle r="18" strokeWidth="2"/>
      {i<stage?<path d="M-8 0l6 6L8-6" strokeWidth="3" fill="none"/>:
        <text y="5" textAnchor="middle" stroke="none" fill="white" fontSize="14">0{i+1}</text>}
      {i===stage && <path d="M-34 0h12M22 0h12M0-34v12M0 22v12" strokeWidth="2"/>}
    </g>)}
    <g fill="#ffe1a5" transform={ground?'translate(122 84)':'translate(142 21) rotate(-15)'}>
      {ground?<path d="M0 0h15v-6h10v6h14l6 8H-3ZM22-5l19-4v2L22-3Z"/>:
      <path d="M0 0l40 12L0 24l7-10h15v-4H7ZM-24 0l16 5-16 5 4-5ZM-24 16l16 5-16 5 4-5Z"/>}
    </g>
  </svg>;
}

export function Frontlines(props:Props) {
  const [open,set]=useState(false);
  const s=props.state;
  const f=s.frontlines;
  return <>
    <button className="fl-open" type="button" data-testid="frontlines" onClick={()=>set(true)}>
      <Meridian stage={f?.stage??0}/>
      <span><small>Operation Meridian</small><strong>Frontlines</strong>
        {frontPriority(s)?.title ?? (f ? f.place+' · '+f.stage+'/3 secured' : 'Choose a squadmate and deploy')}
      </span><ChevronRight/>
    </button>
    {open && <Command {...props} close={()=>set(false)}/>}
  </>;
}

function Command({state:s,catalog:c,deploy,commit,close}:Props & {close:()=>void}) {
  const b=briefing(s,c);
  const {f,active,roster}=b;
  const op=operations[f.stage];
  const [theater,setTheater]=useState<MilitaryTheater>(b.branch==='army'?'ground':'space');
  const [wing,select]=useState<Wing>(()=>(roster.find(missing)??roster.find(v=>v.status==='ready')??roster[0]).id as Wing);
  const [tab,view]=useState<'Orders'|'Squad'|'Record'>(()=>roster.some(missing)?'Squad':s.retirement || !op ? 'Record':f.stress>=2?'Squad':'Orders');
  const dialog=useRef<HTMLDialogElement>(null);
  const [pick,choose]=useState('hold');
  const plans=orders(s,c,theater,wing);
  const plan=plans.find(v=>v.order===pick);
  const member=roster.find(v=>v.id===wing)!;
  const ground=theater==='ground';
  const duties=personnel(s,c,wing);
  useLayoutEffect(()=>{
    const el=dialog.current!;
    const overflow=document.body.style.overflow;
    document.body.style.overflow='hidden';
    el.showModal();
    return ()=>{el.close();document.body.style.overflow=overflow;};
  },[]);
  useLayoutEffect(()=>{dialog.current!.scrollTop=0;},[tab,f.reports[0]]);
  function update(next:CharacterState) {
    if(next!==s) commit(next,next.chronicle[0].title,'confirm');
  }
  return createPortal(<dialog ref={dialog} className="fl-panel" aria-label="Frontlines" data-testid="front-panel"
    data-no-swipe="true" onCancel={e=>{e.preventDefault();close();}} onKeyDown={e=>e.stopPropagation()}
    onPointerDown={e=>e.stopPropagation()} onTouchStart={e=>e.stopPropagation()}>
    <header><Shield size={18}/>Frontlines<button aria-label="Close Frontlines" onClick={close}><X size={20}/></button></header>
    <div className="fl-chart"><Meridian stage={f.stage} ground={ground}/>
      <strong>{f.place}</strong><small>{f.stage}/3 secured · {f.saved} evacuated</small>
    </div>
    <div className="fl-main">
      <div className="fl-balance"><b>{b.role} · {b.command?'Joint command':b.qualified?'Qualified':'Field training'}</b>
        <span>{s.credits.toLocaleString()} cr · {s.sandboxRules?.unlimitedActions?'∞':s.actionsRemaining} AP</span></div>
      <div className="fl-bars">{([['Fuel',f.fuel,6],['Kits',f.kits,6],['Intel',f.intel,3],['Stress',f.stress,3]] as const).map(([label,n,total])=>
        <div key={label}>{label} {n}/{total}<div>{Array.from({length:total},(_,i)=><i key={i} className={i<n?'lit':''}/>)}</div></div>)}</div>
      <nav>{(['Orders','Squad','Record'] as const).map(t=>
        <button key={t} data-testid={'front-'+t} aria-pressed={tab===t} onClick={()=>view(t)}>{t}</button>)}</nav>
      {tab!=='Record' && <label>Assigned officer
        <select data-testid="front-officer" value={wing} onChange={e=>select(e.target.value as Wing)}>
          {roster.map(v=><option key={v.id} value={v.id}>{v.name} · {v.role} · {v.status}</option>)}
        </select></label>}
      {tab==='Orders' && (active && op && plan ? <>
        <h3>{op.name}</h3><p>{op.story}</p>
        <nav>{(['ground','space'] as const).map(t=><button key={t} data-testid={'front-'+t}
          aria-pressed={t===theater} onClick={()=>{setTheater(t);choose('hold');}}>{t==='ground'?'Ground':'Orbit'}</button>)}</nav>
        <b>{op[theater]}</b>
        <div className="fl-options">{plans.map(p=><button key={p.order} aria-pressed={p.order===pick}
          data-testid={'front-order-'+p.order} onClick={()=>choose(p.order)}>
          {p.label}<small>{p.fuel} fuel · {p.kits} kits · {p.seats} seats</small>
          {p.held && <em>{p.held}</em>}</button>)}</div>
        <div className="fl-note">
          <b>+{plan.attack} attack · +{plan.defense}% defense</b>
          <p>{plan.order==='hold'?'Victory earns 4 extra merit and 1 intel.':'Victory evacuates '+plan.seats+' passengers.'}
            {plan.intel && (f.intel?' Spend 1 intel to reveal the first order and add 3 attack.':' Staffed holo-table reveals the first order and adds 3 attack.')}
            {plan.fleetCover && ' Fleet cover adds 4 attack for 10 readiness.'}
            {b.engineer && plan.order==='escort' && ' Your engineer conceals the convoy (+5 defense).'}</p>
          Retreat costs up to {plan.retreat} cr. The objective stays open. Protect the squad to bring {member.name} home.
        </div>
        <button className="fl-go" data-testid="front-launch" disabled={!!plan.held}
          onClick={event=>{
            // Release the browser's modal layer before the lazy combat screen mounts.
            event.stopPropagation();
            dialog.current?.close();
            flushSync(close);
            deploy(plan.deployment);
          }}>{plan.held || 'Deploy with '+member.name+' · 1 AP'}</button>
        <small>Two deployments per year across all missions. Annual delivery adds 2 fuel and 2 kits.</small>
      </>:<p>{op?'Return to military service to deploy.':'Operation complete. Open Record to review your citation.'}</p>)}
      {tab==='Squad' && <>
        <h3>{member.name}</h3><p>{member.species} · {member.tours} tours · {member.specialtyTrait}</p>
        <b>{member.trust} trust · {member.morale} morale</b>
        <p>{member.lastPost && 'Last posting · '+member.lastPost}</p>
        {member.status==='wounded' && <p>Recovering until {date(member.readyYear)}.</p>}
        {member.status==='kia' && active && !b.lock && <button className="fl-go" onClick={()=>update(recruitReplacementSquadmate(s,wing))}>Recruit replacement</button>}
        {f.reports[0] && <article role="status">{f.reports[0].body}</article>}
        <p>At 80 morale an officer adds 2 attack. Repeated losses risk desertion or defection. Stress at 2 suspends joint command.</p>
        <p>{b.academy?'Academy credentials accepted. ':s.beacon?.qualified?'Beacon exam accepted. ':''}Joint command requires qualification, 50 trust and two victories or rank tier 5.</p>
      </>}
      {tab==='Record' && <>
        <h3>{f.citation || 'Service record'}</h3>
        <p>{f.sorties} deployments · {f.saved} evacuated · {f.stage} victories</p>
        {f.citation && <b>Campaign pension supplement · {allowance(s)} cr/year</b>}
        {s.retirement && <p>Annual pension · {s.retirement.annualPension.toLocaleString()} cr</p>}
        {f.reunion && <article>{f.reunion}</article>}
        {b.mc.kiaMemorials?.map((m,i)=><article key={i}>In memory of {m.name} · {m.locationName} · {date(m.year)}</article>)}
      </>}
      {duties.filter(d=>tab==='Record'?['ceremony','reunion'].includes(d.kind):tab==='Squad'&&!['ceremony','reunion'].includes(d.kind)).map(d=>
        <button key={d.kind} data-testid={'front-'+d.kind} className="fl-duty" disabled={!!d.lock} onClick={()=>update(act(s,c,wing,d.kind))}>
          {d.title} · 1 AP<small>{d.detail}</small>{d.lock && <em>{d.lock}</em>}
        </button>)}
      {tab==='Record' && (f.reports.length?f.reports.map((r,i)=><article key={i}><small>{date(r.year)}</small><b>{r.title}</b><p>{r.body}</p></article>):
        <p>Your first exercise or deployment opens the campaign log.</p>)}
    </div>
  </dialog>,document.body);
}
