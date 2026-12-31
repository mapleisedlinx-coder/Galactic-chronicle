import {useState} from 'react';
import { LockKeyhole, BriefcaseBusiness, Building2, ChevronDown, History, Mail, Medal, Navigation, PackageOpen, Swords } from 'lucide-react';
import { formatGalacticYear } from '../engine/enginePrimitives';
import { answerDispatch, commissionLock, decisionLock, dispatchMemory, dispatchOffer, encounterLabel, latestPromotion,
  navigatorChoice, paths, signCommission, type Path } from '../engine/commandAndKin';
import type {CharacterState as Life, FactionData, GameCatalog, JobData} from '../engine/types';
import type {ExpansionCommitFn} from './ExpansionPanels';
import type {PathSubTab} from '../engine/subTabNavigation';
import {evaluateAllStrategicGates} from '../engine/progressiveGates';


type Props={s:Life;commit:ExpansionCommitFn};

export function FamilyCharts({s,commit}:Props) {
  if(!s.familyTrait) return null;
  const lock=decisionLock(s);
  return <section className="ck-card" data-testid="family-trait">
    <small><Navigation size={15}/> Family trait · Generation {s.generation}</small>
    <h3>{s.familyTrait==='declined'?'Your own route':'Navigator'}</h3>
    {s.familyTrait==='declined'?<p>You kept standard fares and the full standing gain at new ports.</p>:<>
      <p>Family charts cut base passage fares by 10%. You gain 25% less local standing on arrival, rounded down.</p>
      {s.familyTrait==='offered'?<>
        <p>Choose once for this life. Until then, fares and introductions stay unchanged.</p>
        <div className="ck-actions">{[true,false].map(accept=>
          <button type="button" key={String(accept)} disabled={!!lock} data-testid={accept?'trait-accept':'trait-decline'}
            onClick={()=>commit(navigatorChoice(s,accept),accept?'Navigator accepted':'Family charts returned','confirm')}>
            {accept?'Accept Navigator':'Decline'}</button>)}</div>
        {lock && <p>{lock}</p>}
      </>:<b>Active for this life</b>}
    </>}
  </section>;
}

export function Dispatches({s,c,commit,factions}:Props & {c:GameCatalog;factions:FactionData[]}) {
  const [pick,select]=useState(s.dispatches?.[0]?.faction??s.factionId);
  const faction=factions.find(f=>f.id===pick)??factions[0];
  if(!faction) return null;
  const v=dispatchOffer(s,faction);
  const cooling=v.last && s.currentYear-v.last.year<2;
  return <section className="ck-card" data-testid="faction-dispatch">
    <small><Mail size={16}/> Faction dispatches · 1 action</small>
    <select aria-label="Dispatch faction" value={faction.id} onChange={e=>select(e.target.value)}>
      {factions.map(f=><option key={f.id} value={f.id}>{f.name} ({s.factionRep[f.id]??f.startingRep})</option>)}
    </select>
    {v.last && <div className="ck-receipt" data-testid="dispatch-memory">
      <b>{formatGalacticYear(v.last.year)} · {v.last.answer==='favor'?'Favor remembered':'Betrayal remembered'} · {encounterLabel(v.last.encounter)}</b>
      <p>{dispatchMemory(v.last)}</p>
    </div>}
    <p className="ck-tabular">
      <span className="ck-band" data-kind={v.kind}>{encounterLabel(v.kind)}</span> · Standing {v.rep}
      {v.last && (v.last.answer==='favor'?' + 15 favor':' − 15 betrayal')}
      {s.commission==='intelligence'?' + 15 intel':''} · Offer score {v.score}
    </p>
    {!cooling && <>
      <h3>{v.title}</h3><p>{v.body}</p>
      {v.choices.map(a=><button type="button" key={a.id} data-testid={'dispatch-'+a.id} disabled={!!a.lock}
        onClick={()=>{
          const next=answerDispatch(s,c,faction.id,a.id);
          if(next!==s) commit(next,next.chronicle[0].body,'confirm');
        }}>
        {a.label} <span className="ck-tabular">{a.credits>0?'+':''}{a.credits} cr · {a.change>0?'+':''}{a.change} standing</span>
        {!v.lock && a.lock && <span>{a.lock}</span>}
      </button>)}
    </>}
    {v.lock && <b>{v.lock}</b>}
    <details><summary>How offers change</summary><p>At +60 you receive an Allied briefing. At +20 you get a Trusted assignment. At −20 you face a Hostile inspection, and at −60 an Embargoed warrant. Other scores bring courier work. Take one dispatch each year; each faction waits two years before writing again.</p></details>
  </section>;
}

export function Specialty({s,commit,job}:Props & {job?:JobData}) {
  const lock=commissionLock(s,job);
  return <section className="ck-card" data-testid="officer-specialty">
    <small><Medal size={15}/> Officer specialty</small>
    {s.commission?<><h3>{paths[s.commission].name}</h3><p>{paths[s.commission].reward}</p></>:<>
      <p>{lock || 'First promotion earned. Choose one permanent specialty for this commission.'}</p>
      {(Object.keys(paths) as Path[]).map(id=><button key={id} type="button" disabled={!!lock} data-testid={'officer-'+id}
        onClick={()=>commit(signCommission(s,id,job),paths[id].name+' selected','promote')}>
        {paths[id].name}<span>{paths[id].reward}</span></button>)}
    </>}
  </section>;
}

export function CareerMenu({s,c,job,tile,select,ops,eligible,count,showAllUnlocked}:{
  s:Life;c:GameCatalog;job?:JobData;tile:PathSubTab;select:(id:PathSubTab)=>void;
  ops:boolean;showAllUnlocked:boolean;eligible:boolean;count:number;
}) {
  const [history,toggle]=useState(false);
  const recorded=latestPromotion(s),last=recorded?.source==='sovereign-scenario'?undefined:recorded;
  const gates=evaluateAllStrategicGates(s,c,showAllUnlocked);
  const locked=(['fleet_covert','syndicate','sovereignty','supremacy'] as const).filter(k=>!gates[k].unlocked);
  const title=job?.title??s.electionState?.heldOffice?.officeTitle??(s.retirement?'Retired':'Independent civilian');
  return <section className="ck-card ck-career" data-testid="career-menu">
    <small className="ck-tabular"><BriefcaseBusiness size={16}/> {job?'Tier '+job.rankTier+' · '+s.yearsInCurrentJob+' yr in role':'Career'}
      {eligible?' · Promotion ready':s.electionState?.activeCampaign?' · Campaign active':''}
      {s.commission?' · '+paths[s.commission].name:''}</small>
    <h3>{title}</h3>
    {last && (
      <p className="ck-tabular" data-testid="career-latest-promotion">
        Latest promotion · <b>{last.title}</b> · Tier {last.rankTier} · {formatGalacticYear(last.startYear)}
      </p>
    )}
    <nav aria-label="Career sections" className="sb-posts">
      <button type="button" data-testid="path-subtab-duty" aria-pressed={tile==='duty'}
        onClick={()=>select('duty')}><BriefcaseBusiness size={17}/>Current role</button>
      <button type="button" data-testid="path-subtab-company" aria-pressed={tile==='company'}
        onClick={()=>select('company')}><Building2 size={17}/>{s.businessEmpire ? (s.businessEmpire.isPublic ? `Company · $${s.businessEmpire.ticker}` : 'Company HQ') : 'Company HQ'}</button>
      <button type="button" data-testid="path-subtab-jobs" aria-pressed={tile==='jobs'}
        onClick={()=>select('jobs')}><Medal size={17}/>Jobs · {count}</button>
      <button type="button" data-testid="path-subtab-missions" aria-pressed={tile==='missions'}
        onClick={()=>select('missions')}><Swords size={17}/>Missions</button>
      <button type="button" data-testid="path-subtab-ops" aria-pressed={tile==='ops'} disabled={!ops}
        onClick={()=>select('ops')}>{ops ? <PackageOpen size={17}/> : <LockKeyhole size={17}/>}Operations</button>
    </nav>
    <button type="button" className="sb-service-history" data-testid="career-recent"
      aria-expanded={history} onClick={()=>toggle(!history)}>
      <History size={16}/>Career history <ChevronDown size={15}/></button>
    {history && <div className="ck-receipt" data-testid="career-recent-list">
      <small><History size={15}/> Latest promotion</small>
      <b>{last?last.title+' · Tier '+last.rankTier+' · '+formatGalacticYear(last.startYear):'No promotions recorded yet.'}</b>
      {s.commission && <p>{paths[s.commission].name} · {paths[s.commission].reward}</p>}
      <div className="ck-log">{s.careerHistory.slice().reverse().map((j,i)=>
        <p key={i} className="ck-tabular">{formatGalacticYear(j.startYear)} · {j.title} · T{j.rankTier}{j.source==='sovereign-scenario'?' · Scenario appointment':''}</p>)}</div>
    </div>}
    {locked.length>0 && <details><summary>Locked operations · View requirements</summary>
      {locked.map(k=>
        <p key={k}><b>{gates[k].title}</b> · {gates[k].requirementLabel}</p>)}
    </details>}
  </section>;
}
