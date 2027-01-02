import { LocalWorld } from './LocalWorld';
import { settlementView, settlementBook } from '../engine/settlements';
import { actionCostLabel } from '../engine/actionCostLabel';
import { conditions, skies } from '../engine/immersion';
import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { ArrowUpRight, ChevronRight, Compass, Footprints, Landmark, MapPin, Notebook, Search, X } from 'lucide-react';
import { formatGalacticYear as date, getQuickTravelSummary, getAnnualEconomyBreakdown } from '../engine/engine';
import type {VoyageTicket} from '../engine/frontier/hyperspace';
import { quoteCurrentVoyage, getRecentVoyageReceipt } from '../engine/simulation/voyageQuote';
import { regionalPassengerRestriction } from '../engine/simulation/travel';
import { getLivedIdentity } from '../engine/livedIdentity';
import { getHyperlaneRoutes } from '../engine/frontier/state';
import { EmploymentLocation, ResidenceForecast } from './HomeMobilityContext';
import { album, fieldRank, horizonPriority, landmark, underBlockade } from '../engine/horizonAtlas';
import { explore, fieldGuide, type FieldAction } from '../engine/horizons';
import { landscape } from '../engine/reimagined';
import type { CharacterState, GameCatalog, PlanetData } from '../engine/types';
import type { ExpansionCommitFn } from './ExpansionPanels';


type Props = {state:CharacterState;catalog:GameCatalog;commit:ExpansionCommitFn;travel:(id:string,ticket?:VoyageTicket)=>void};
const signed=(v:number)=>(v>0?'+':'')+v.toLocaleString();
const icons={meet:Landmark,work:MapPin,survey:Footprints,public:Landmark,sold:MapPin};
const filters=['All','Return','Uncharted','Collected','Residence','Projects'] as const;

export function Horizons(props:Props) {
  const {state:s,catalog:c}=props;
  const here=c.planets.find(p=>p.id===s.currentPlanetId);
  const dialog=useRef<HTMLDialogElement>(null);
  const [opened,setOpen]=useState(false);
  if(!here || !landmark(here.id)) return null;
  const due=horizonPriority(s);
  return <>
    <button className="hz-open" type="button" data-testid="horizons" data-wf-launch="horizons" onClick={()=>{
      setOpen(true);
      dialog.current?.showModal();
    }}>
      <Compass size={27}/><span><b>Horizons</b><small>{due?.title ?? 'Explore '+landmark(here.id)!.place}</small></span>
      <span>{album(s.horizons).size}/{c.planets.length}</span><ChevronRight size={18}/>
    </button>
    <dialog className="hz-panel" data-testid="hz-panel" ref={dialog} aria-label="Horizons" data-no-swipe="true"
      onClose={()=>setOpen(false)} onKeyDown={e=>e.stopPropagation()} onTouchStart={e=>e.stopPropagation()} onPointerDown={e=>e.stopPropagation()}>
      <header><Compass size={21}/> Horizons<button aria-label="Close Horizons" onClick={()=>dialog.current?.close()}><X size={20}/></button></header>
      {opened && <FieldBook key={here.id} {...props} here={here} close={()=>dialog.current?.close()}/>}
    </dialog>
  </>;
}

function FieldBook({state:s,catalog:c,here,travel,commit,close}:Props & {here:PlanetData;close:()=>void}) {
  const [tab,view]=useState<'Explore'|'Atlas'|'Journal'|'Local world'>('Explore');
  const [picked,pick]=useState<FieldAction>();
  const root=useRef<HTMLDivElement>(null);
  const g=useMemo(()=>fieldGuide(s,c)!,[s,c]);
  const lastVoyage=useMemo(()=>getRecentVoyageReceipt(s,c),[s,c]);
  const {site,town,page,options,blockade}=g;
  const last=s.horizons?.log[0];
  const rank=fieldRank(s.horizons);
  const count=album(s.horizons).size;
  useLayoutEffect(()=>{
    const el=root.current?.closest('dialog');
    if(el) el.scrollTop=0;
  },[tab,last]);
  useLayoutEffect(()=>{
    if(picked) root.current?.querySelector('.hz-confirm')?.scrollIntoView({block:'nearest'});
  },[picked]);
  return <div ref={root}>
    <div className="hz-photo">
      <img src={landscape(here)} alt=""/>
      <div><small>{here.region} · {here.gridCoord}</small><h2>{here.name}</h2></div>
      <strong>{date(s.currentYear)}</strong>
    </div>
    <div className="hz-body">
      <div className="hz-money"><span>{rank.title} · {count}/{c.planets.length}</span>
        <span>{s.credits.toLocaleString()} cr · {s.sandboxRules?.unlimitedActions?'∞':s.actionsRemaining} AP</span></div>
      <nav>{(['Explore','Local world','Atlas','Journal'] as const).map(t=><button key={t} data-testid={'hz-'+t}
        aria-pressed={t===tab} onClick={()=>{view(t);pick(undefined);}}>{t}</button>)}</nav>
      {tab==='Explore' && <>
        {last?.year===s.currentYear && last.planet===here.id && <article role="status" className="hz-receipt" data-testid="hz-receipt">
          <b>{last.title}</b><p>{last.body}</p></article>}
        <small>{site.zone} · {g.standing} standing</small>
        <h3>{site.place}</h3>
        {blockade && <p className="hz-warning">Blockade · Relief pay +35% · Legal cargo price multiplier +18%</p>}
        {g.festival && <p className="hz-good">{g.festival} · Join the celebration · {actionCostLabel(s, 1, 0)}</p>}
        <p>{page.found!=null?site.clue:town.streetSight}</p>
        {page.found!=null && <div className="hz-find" data-testid="hz-find">
          <Notebook/><div><b>{site.find}</b><small>Found {date(page.found)} · {page.choice==='public'?'Community exhibit':page.choice==='sold'?'Private collection':page.found<s.currentYear?'Decision ready':'Return next year'}</small></div>
        </div>}
        {page.choice && <p>{page.choice==='public'?site.ending+' Rent relief and a 20% shift bonus apply here.':'The collector left a replica. The original is in a private vault.'}</p>}
        <details><summary>Local conditions · {blockade?'Blockade':g.shift??town.weather}</summary>
          <p>{g.government} · {town.curfewLabel} · Crime {here.crime_rate}%</p>
          <p>{town.weather} · Risk of {site.hazard}</p>
          <p>{town.housingName} · {town.effectiveAnnualRent.toLocaleString()} cr/year after discounts</p>
          <p>{town.localCustoms}</p>
        </details>
        {options.map(o=>{
          const id=o.ticket.action;
          const Icon=icons[id];
          return <div key={id}>
            <button className="hz-choice" data-testid={'hz-'+id} disabled={!!o.lock} aria-pressed={picked===id}
              onClick={()=>pick(id===picked?undefined:id)}>
              <Icon size={19}/><span><b>{o.title}</b><small>{o.lock || (id==='survey'?g.chance+'% success · Risk of '+site.hazard:
                [o.credits?signed(o.credits)+' cr':'',o.morale?signed(o.morale)+' morale':'',signed(o.standing)+' standing'].filter(Boolean).join(' · '))}</small>{!o.lock && <small>{actionCostLabel(s, 1, Math.max(0, -o.credits))}</small>}</span>
              {!o.lock && <ChevronRight size={17}/>}
            </button>
            {picked===id && <div className="hz-confirm">
              <p>{o.story}</p>
              {id==='survey' && <p>Success earns up to 5 morale and 3 standing.{g.chance<100?' Meet the neighbors first for a guaranteed find.':''}</p>}
              <button data-testid="hz-confirm" className="hz-go" disabled={!!o.lock} onClick={()=>{
                const next=explore(s,c,o.ticket);
                pick(undefined);
                if(next!==s) commit(next,next.horizons!.log[0].title,'confirm');
              }}>Confirm · {actionCostLabel(s, 1, Math.max(0, -o.credits))}</button>
            </div>}
          </div>;
        })}
      </>}
      {tab==='Local world' && <LocalWorld state={s} catalog={c} commit={commit} travel={(id,ticket)=>{close();travel(id,ticket);}} embedded/>}
      {(tab==='Atlas'||tab==='Journal')&&lastVoyage&&<details data-testid="hz-recent-voyage" data-status={lastVoyage.status} data-origin={lastVoyage.origin} data-destination={lastVoyage.destination} data-fare={lastVoyage.fare} data-ap={lastVoyage.ap} className="rounded-lg border border-white/15 p-2 text-xs space-y-1 break-words">
        <summary className="min-h-[44px] flex items-center cursor-pointer font-semibold">Last recorded passage · {lastVoyage.status}{lastVoyage.route!==(s.timeline?.id??s.id)?' · Earlier route':''}</summary>
        <p>{lastVoyage.originName} → {lastVoyage.destinationName} · {date(lastVoyage.year)}</p>
        <p>{getHyperlaneRoutes(c).find(r=>r.id===lastVoyage.hyperlane)?.name??lastVoyage.hyperlane} · {lastVoyage.fare.toLocaleString()} cr fare · {lastVoyage.ap} AP</p>
        <p>Initial passage fare · signed cash change: {signed(lastVoyage.creditsDelta)} cr. {lastVoyage.status==='landed'?'Actual arrival recorded.':'Passage cancelled; no refund is inferred.'}</p>
      </details>}
      {tab==='Atlas' && <Atlas s={s} c={c} go={(id,ticket)=>{if(id===here.id) view('Explore');else {close();travel(id,ticket);}}}/>}
      {tab==='Journal' && <>
        <small>Family collection · {count} of {c.planets.length} finds</small>
        <h3>{rank.title}</h3>
        <p>Discoveries across {rank.count} of 12 landscapes. Heirs keep the collection and its perks.</p>
        {[[3,`Local guide fees waived · ${actionCostLabel(s, 1, 0)}`],[6,'+15 points to solo scouting chances, capped at 95%'],[12,'+10% shift pay everywhere']].map(([n,label])=>
          <div key={n} className={rank.count>=Number(n)?'hz-good':'hz-tier'}>{rank.count>=Number(n)?'✓ ':''}{n} landscapes · {label}</div>)}
        <h3>Field notes</h3>
        {s.horizons?.log.length?s.horizons.log.map((r,i)=><article key={i}><small>{date(r.year)}</small><b>{r.title}</b><p>{r.body}</p></article>):
          <p>Meet your first guide or scout a site. Use the Atlas to browse discoveries and return trips.</p>}
      </>}
    </div>
  </div>;
}

function Atlas({s,c,go}:{s:CharacterState;c:GameCatalog;go:(id:string,ticket?:VoyageTicket)=>void}) {
  const [query,search]=useState('');
  const [filter,show]=useState<typeof filters[number]>('All');
  const [limit,more]=useState(12);
  const [target,select]=useState('');
  const collection=album(s.horizons);
  const settlements=settlementBook(s,c);
  const lived=useMemo(()=>getLivedIdentity(s,c),[s,c]);
  const annual=useMemo(()=>target&&s.age>=18&&s.alive&&!s.prison?getAnnualEconomyBreakdown(s,c,true).receipt:undefined,[s,c,target]);
  const h=s.horizons?.pages;
  const entries=useMemo(()=>getQuickTravelSummary(s,c).entries,[s,c]);
  const ready=(id:string)=>{const p=h?.[id];return p?.found!=null && !p.choice && p.found<s.currentYear;};
  const matches=entries.filter(({planet:p})=>{
    const site=landmark(p.id);
    return site && (filter==='All'||(filter==='Return'?ready(p.id):filter==='Collected'?collection.has(p.id):filter==='Residence'?lived.residence?.id===p.id:filter==='Projects'?!!settlements.worlds[p.id]?.project:!collection.has(p.id))) &&
      [p.name,p.region,site.zone,site.place,collection.has(p.id)?site.find:''].join(' ').toLowerCase().includes(query.trim().toLowerCase());
  }).sort((a,b)=>Number(ready(b.planet.id))-Number(ready(a.planet.id))||a.planet.name.localeCompare(b.planet.name));
  function reset(){more(12);select('');}
  return <>
    <label className="hz-search"><Search size={18}/><input type="search" placeholder="World, region or landmark" aria-label="Search destinations"
      data-testid="hz-search" value={query} onChange={e=>{search(e.target.value);reset();}}/></label>
    <nav className="hz-filters">{filters.map(x=><button key={x} aria-pressed={x===filter} onClick={()=>{show(x);reset();}}>{x}</button>)}</nav>
    <small>{matches.length} destinations · Return trips first</small>
    {matches.slice(0,limit).map(e=>{
      const p=e.planet;
      const a=landmark(p.id)!;
      const local=target===p.id?settlementView(s,c,p.id):undefined;
      const page=h?.[p.id];
      const outlook=conditions(p.id,s.currentYear);
      const voyage=e.isHomeBase?null:quoteCurrentVoyage(s,p.id,c,e.fare);
      const fare=voyage?.fare??0, restriction=e.isHomeBase?undefined:regionalPassengerRestriction(s,p.id);
      const lock=e.isHomeBase?'':voyage?.allowed&&voyage.ticket?'':voyage?.reason??'Passage terms unavailable.';
      const alternatives: {id:string;name:string;fare:number;ap:number}[]=[];
      if(target===p.id&&lock){
        for(const entry of entries){if(entry.isHomeBase||entry.planet.id===p.id||!landmark(entry.planet.id))continue;const alternative=quoteCurrentVoyage(s,entry.planet.id,c,entry.fare);if(alternative.allowed){alternatives.push({id:entry.planet.id,name:entry.planet.name,fare:alternative.fare,ap:alternative.apCost});if(alternatives.length>=3)break;}}
      }
      return <div key={p.id}>
        <button data-testid={'hz-dest-'+p.id} className="hz-choice" aria-expanded={target===p.id} onClick={()=>select(target===p.id?'':p.id)}>
          <img src={landscape(p)} alt="" loading="lazy"/><span><b>{p.name}{e.isHomeBase?' · Here':''}</b>
            <small>{a.place}{lived.residence?.id===p.id?(lived.residence.source==='recorded'?' · Residence':' · Starting home'):''}{settlements.worlds[p.id]?.project?' · Local project':''}</small><small className="hz-good">{ready(p.id)?'Return decision':page?.choice==='public'?'Community exhibit':page?.choice==='sold'?'Sold':page?.found!=null?'Found this year':collection.has(p.id)?'Family discovery':''}</small>
          </span><ChevronRight size={16}/>
        </button>
        {target===p.id && <div className="hz-confirm"><small>{p.region} · {a.zone} · {e.controllerName}</small>
          <p data-testid="im-destination">{outlook.light} · {skies[outlook.sky][0]} · {skies[outlook.sky][1]}</p>
          <p>{a.job} · Risk of {a.hazard}</p>
          <section data-testid="hz-destination-mobility" className="rounded-lg border border-[#36556A] p-3 text-xs space-y-2 break-words">
            <h4 className="font-bold">Visit or relocate?</h4>
            <p><strong>Passenger passage:</strong> {e.isHomeBase?'Already here':(voyage?.journey.originName??lived.currentPlace?.name??'Current station')+' → '+(voyage?.journey.destinationName??p.name)}</p>
            {!e.isHomeBase&&<p><strong>Current route quote:</strong> {voyage&&(voyage.allowed||fare>0)?actionCostLabel(s,voyage.apCost,fare):'Passage not currently quotable'} · {getHyperlaneRoutes(c).find(r=>r.id===voyage?.journey.routeId)?.name??'Route unavailable'}</p>}
            <p><strong>{lived.residence?.source==='recorded'?'Registered residence':'Starting home'}:</strong> {voyage?.journey.residenceName??lived.residence?.name??'Not recorded'} · remains unchanged by passenger travel.</p>
            {!e.isHomeBase&&<p>Travel is for this passenger only. Any household member's move requires separate consent, transport and registration after actual arrival.</p>}
            {local?.choices.find(o=>o.ticket.action==='settle')&&(()=>{const quote=local.choices.find(o=>o.ticket.action==='settle')!;return <div data-testid="hz-registration-estimate" className="space-y-1"><strong>Separate address registration</strong><p>{e.isHomeBase?'Review the current terms in Local world.':'Current estimate only; not a bookable move. Requote after actual arrival.'} {actionCostLabel(s,quote.ap,quote.credits)} for your own address. {quote.lock&&quote.lock}</p></div>})()}
            {!local?.choices.some(o=>o.ticket.action==='settle')&&<p>No change of address is currently quoted for this destination. Review Local world after arrival.</p>}
            <EmploymentLocation state={s} catalog={c} destinationId={p.id} scope="hz-destination"/>
            {annual&&<ResidenceForecast receipt={annual} scope="hz-destination"/>}
          </section>
          {local&&<details data-testid="hz-destination-settlement" className="rounded border border-white/15 p-2 text-xs space-y-1"><summary className="min-h-[44px] flex items-center cursor-pointer font-semibold">{lived.residence?.id===p.id?(lived.residence.source==='recorded'?'Your registered residence':'Your starting home'):local.book.worlds[p.id]?'Tracked settlement':'Estimated local profile (not yet visited)'}</summary><p>{local.institutions.map(i=>i.label+' '+i.score+'/100').join(' · ')}</p>{local.record.project&&<p>Community project · {local.record.project.progress}/100</p>}<p>Travel only changes your current station; establish residence from Local world after arrival.</p></details>}
          {collection.has(p.id) && <p>{a.find}{page?.choice==='public'?' · '+a.ending:''}</p>}
          {underBlockade(s,p.id) && <p className="hz-warning">Blockade in effect</p>}
          {restriction&&<p data-testid="hz-regional-passage" data-source-id={restriction.causeId} className="hz-warning">{restriction.label} · +{restriction.surchargePct}% regional passenger surcharge included in the displayed fare, not a second charge.</p>}
          {lock&&<section data-testid="hz-lawful-alternatives" className="rounded-lg border border-white/20 p-2 space-y-2"><strong>Lawful alternatives</strong><p>{lock}. Nothing is booked or charged unless a current passage quote is separately confirmed.</p>{alternatives.length?<div className="space-y-1">{alternatives.map(a=><button key={a.id} type="button" data-testid={'hz-alternative-'+a.id} onClick={()=>{show('All');search(a.name);more(12);select(a.id);}} className="w-full min-h-[46px] rounded border border-white/15 text-left px-3 py-2"><b>{a.name}</b><small className="block">Review legal passage · {actionCostLabel(s,a.ap,a.fare)}</small></button>)}</div>:<p>No currently eligible alternative in this atlas. Stay here, resolve the current decision, or wait for legal passage.</p>}<button data-testid="hz-cancel-destination" type="button" onClick={()=>select('')} className="min-h-[46px] rounded border border-white/15 p-2">Cancel · remain here</button></section>}
          <button data-testid="hz-travel" className="hz-go" disabled={!!lock} onClick={()=>go(p.id,voyage?.ticket)}>
            {e.isHomeBase?'Explore here':lock || <>Travel · {fare.toLocaleString()} cr · {voyage?.apCost??0} AP <ArrowUpRight size={16}/></>}
          </button>
        </div>}
      </div>;
    })}
    {matches.length>limit && <button className="hz-go" onClick={()=>more(limit+12)}>Show more</button>}
    {!matches.length && <p>{filter==='Return'?'Discover something, then come back in a later year.':'No matches. Try a world or region.'}</p>}
  </>;
}
