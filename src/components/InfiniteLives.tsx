import { LanternInquiry } from './LanternInquiry';
import {Dockside,PromiseLetter,TrophyWall} from './Dockside';
import { FamilyCharts } from './CommandAndKin';
import React, { useEffect, useRef, useState } from 'react';
import { Aperture, Check, ChevronRight, HeartHandshake, Infinity as Loop, Landmark, Medal, Orbit, Telescope, X } from 'lucide-react';
import { formatGalacticYear, getPlayableChildren } from '../engine/enginePrimitives';
import { hasActionPoints } from '../engine/actionPoints';
import { acceptGrant, ambitions, canAct, chapter, chooseGoal, GRANT, NOW, progress, ready, settle,
  takeRest, type Ambition } from '../engine/infiniteLives';
import type { CharacterState as Life } from '../engine/types';
import type { ExpansionCommitFn } from './ExpansionPanels';
import './infiniteLives.css';

const icons = { skies:Aperture, ties:HeartHandshake, career:Orbit, service:Medal, field:Telescope, fortune:Landmark };
const goals = Object.keys(ambitions) as Ambition[];
const cash = (value:number) => value.toLocaleString('en-US')+' cr';

export function FamilyTrail({s}:{s:Life}) {
  const { history=[],goal,reward }=s.lifeLine ?? {};
  return <section className="il-trail" aria-label="Family history">
    <small>Family history · {history.length+1} recorded</small>
    {[{ name:s.name, generation:s.generation??1, year:s.currentYear, age:s.age, title:chapter(s), goal, reward },
      ...history].map((v,i)=><article key={i}>
        <b>{v.generation}</b>
        <div><strong>{v.name}</strong> · {formatGalacticYear(v.year)} · Age {v.age}
          <p>{v.title}{v.reward==='heir'?' · Funded an heir':v.reward==='now'?' · Took the award':
            v.goal?' · Pursued '+ambitions[v.goal].name:''}</p>
          {v.promise&&<p>{v.promise}</p>}
        </div>
      </article>)}
  </section>;
}

export function Ledger({s,commit,close,initial='Goals'}:{s:Life;commit:ExpansionCommitFn;close:()=>void;initial?:'Goals'|'Dockside'|'Rest'|'Inquiry'}) {
  const [tab,select]=useState<string>(initial==='Rest'?'Goals':initial);
  const ref=useRef<HTMLDialogElement>(null);
  useEffect(()=>{
    const d=ref.current!;
    d.showModal();
    if(initial==='Rest')d.querySelector('[data-testid="annual-rest"]')?.scrollIntoView({block:'center'});
    return ()=>d.close();
  },[]);
  const {goal,reward,grant,history,restYear}=s.lifeLine??{};
  const allowed=canAct(s);
  const done=goal && ready(s,goal);
  const children=getPlayableChildren(s);
  const apply=(next:Life,message:string)=>{
    if(next!==s) commit(next,message,next.credits>s.credits?'credits':'confirm');
  };
  return <dialog ref={ref} data-no-swipe="true" data-testid="il-book" aria-label="Infinite Lives"
    onCancel={close} onPointerDown={e=>e.stopPropagation()} onTouchStart={e=>e.stopPropagation()}
    onKeyDown={e=>e.stopPropagation()} className="il-book">
    <header><div><small>Generation {s.generation??1} · {formatGalacticYear(s.currentYear)}</small>
      <h2>Infinite Lives</h2></div>
      <button type="button" onClick={close} data-testid="il-close" aria-label="Close Infinite Lives"><X size={20}/></button>
    </header>
    <div className="il-body">
      <nav className="ck-actions il-sections" aria-label="Infinite Lives sections">
        {['Goals','Dockside','Inquiry','Trophies'].map(k=><button type="button" data-testid={'il-'+k}
          key={k} aria-pressed={tab===k} className="text-xs" onClick={()=>select(k)}>{k}</button>)}
      </nav>
      {tab==='Inquiry'?<LanternInquiry s={s} commit={commit}/>:tab==='Dockside'?<Dockside s={s} commit={commit}/>:tab==='Trophies'?<TrophyWall s={s} commit={commit}/>:<>
      {!allowed && <p>{s.sandboxRules?.challenge!=null?'Awards and rest are disabled in challenges.':
        s.prison?'Resume your goals after release.':'Finish the pending decision to continue.'}</p>}
      <PromiseLetter s={s} commit={commit}/>
      <FamilyCharts s={s} commit={commit}/>
      {grant && <section className="il-notice"><strong>A letter from {history?.[0]?.name}</strong>
        <p>“Take your own route.” Your family set aside a grant for this life.</p>
        <button disabled={!allowed} onClick={()=>apply(acceptGrant(s),'Family grant received')}>Collect {cash(GRANT)}</button>
      </section>}
      {s.stats.health<30 && <section data-testid="annual-rest" className="il-notice"><strong>Health {s.stats.health} · Higher risk</strong>
        <p>Rest once a year. An injury still needs treatment in the Med-Bay.</p>
        <button disabled={!allowed || restYear===s.currentYear || !hasActionPoints(s)}
          onClick={()=>apply(takeRest(s),'Time to recover')}>
          {restYear===s.currentYear?'Already rested this year':'Rest to '+Math.max(32,s.stats.health+12)+' health · 1 AP'}
        </button>
      </section>}
      <section className="il-focus" aria-live="polite" data-testid="il-focus">
        <small>{reward?'Life goal fulfilled':done?'Choose your award':goal?'Current goal':'One award per life'}</small>
        <h3>{goal?ambitions[goal].name:'What will you leave behind?'}</h3>
        <p>{goal && (done||reward)?ambitions[goal].ending:goal?ambitions[goal].task:
          'Choose a goal. Your progress already counts. You can switch until you take an award.'}</p>
        {reward?<strong>{reward==='now'?cash(NOW)+' received':cash(GRANT)+' reserved for your next heir'}</strong>:
          done && <>
            <p>{children.length?'Your next playable heir can collect the grant.':'No living child yet. The grant needs a successor to be collected.'} Your choice is final.</p>
            <div className="il-awards">
              <button disabled={!allowed} data-testid="il-now" onClick={()=>apply(settle(s,'now'),'Award received')}>Take {cash(NOW)}</button>
              <button disabled={!allowed} data-testid="il-heir" onClick={()=>apply(settle(s,'heir'),'Heir grant funded')}>Leave {cash(GRANT)}</button>
            </div>
          </>}
      </section>
      {!reward && <>
        <div className="il-options" role="group" aria-label="Life goals">
          {goals.map(id=>{
            const Icon=icons[id], a=ambitions[id];
            const value=Math.min(a.goal,progress(s,id));
            return <button key={id} disabled={!allowed} type="button" aria-pressed={goal===id}
              data-testid={'il-'+id} onClick={()=>{
                apply(chooseGoal(s,id),a.name+' selected');
                ref.current?.querySelector('.il-focus')?.scrollIntoView({block:'nearest'});
              }}>
              <span><Icon size={18}/>{a.name}{value===a.goal && <Check size={15}/>}</span>
              <p>{a.task}</p>
              <div><progress aria-label={a.name} value={value} max={a.goal}/>
                {value.toLocaleString()} / {a.goal.toLocaleString()}</div>
            </button>;
          })}
        </div>
        <p>Take {cash(NOW)} or leave {cash(GRANT)} to your next heir. Only one goal pays out.</p>
      </>}
      <FamilyTrail s={s}/>
      </>}
    </div>
  </dialog>;
}

export function InfiniteLives({state:s,commit}:{state:Life;commit:ExpansionCommitFn}) {
  const [open,toggle]=useState(false);
  const {goal,grant,reward}=s.lifeLine??{};
  const file = s.dock?.inquiry;
  const cue=s.dock?.familyFile && !s.dock.familyFile.reply ? 'A family file' :
    file && file.ruled == null ? (file.filing ? 'Ruling next year' : 'Lantern Inquiry') :
    s.dock?.errand?'An unfinished promise':s.dock?.port&&!s.dock.port.ending?'Dockside · Year '+s.dock.port.year:s.familyTrait==='offered'?'Family trait available':grant?'Collect your family grant':s.stats.health<30?'Low health · Recovery':
    reward?'Family history':goal?ambitions[goal].name+(ready(s,goal)?' · Claim':''):'Choose a life goal';
  return <>
    <button data-testid="lives" className="il-launch" aria-haspopup="dialog" onClick={()=>toggle(true)}>
      <Loop size={24}/><strong>Infinite Lives</strong><span>{cue}</span><ChevronRight size={16}/>
    </button>
    {open && <Ledger s={s} commit={commit} close={()=>toggle(false)}/>}
  </>;
}
