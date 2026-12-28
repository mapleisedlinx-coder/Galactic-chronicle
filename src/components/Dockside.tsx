import {useEffect,useMemo,useRef,useState} from 'react';
import { CalendarClock, ChevronRight, Anchor, Radio, Archive, Users, Wallet } from 'lucide-react';
import {formatGalacticYear as year} from '../engine/enginePrimitives';
import {RelayArt, RelayProgress} from './Relay';
import {workshopView, workshopAction} from '../engine/workshop';
import {planPort,portLock,portCost,plans,startPort,endings,rescueOptions,rescue,evacuation,retireMate,
  candidates,dockLock,answerErrand,responses,replyLock,yearAdvanceForecast,type Reminder,type Keepsake} from '../engine/dockside';
import {keepsakes,pinKeepsake} from '../engine/infiniteLives';
import {buildPreYearLedger} from '../engine/preYearLedger';
import type {CharacterState as Life, GameCatalog} from '../engine/types';
import type {ExpansionCommitFn} from './ExpansionPanels';
import {PreYearLedgerModal} from './PreYearLedgerModal';


type Props={s:Life;commit:ExpansionCommitFn};
function keys<T extends object>(obj:T) {return Object.keys(obj) as (keyof T)[];}
const signed=(n:number)=>n>0?'+'+n:String(n);
function perform({s,commit}:Props,next:Life) {
  if(next!==s) commit(next,next.chronicle[0].title,'confirm');
}

export function PromiseLetter(props:Props) {
  const {s}=props;
  const e=s.dock?.errand;
  if(!e)return null;
  return <section className="ck-card" data-testid="family-promise">
    <small>Unfinished promise · {year(e.year)}</small>
    <h3>{e.parent} left a note for {e.name}</h3>
    <p>{e.text}</p>
    {s.lifeLine?.grant&&<p>Your family grant is yours either way.</p>}
    {keys(responses).map(k=>{
      const a=responses[k],lock=replyLock(s,k);
      return <button disabled={!!lock} key={k} data-testid={'promise-'+k} onClick={()=>perform(props,answerErrand(s,k))}>
        {a.label}<span>{k==='honor'?'250 cr · 0 AP':k==='change'?(s.sandboxRules?.unlimitedActions?'0 AP · 0 cr':'1 AP · 0 cr'):'Free (0 AP, 0 cr)'} · {signed(a.bond)} affinity</span>
        {lock&&<span>{lock}</span>}
      </button>;
    })}
  </section>;
}

function WorkshopCard(props:Props) {
  const {s}=props;
  const view=workshopView(s);
  return <section className="ck-card" data-testid="workshop-card">
    <small>Second Shift · Repair workshop</small>
    <h3>{view.title}</h3>
    <p>{view.text}</p>
    <RelayProgress work={s.dock?.workshop}/>
    {view.choices.map(o=><button key={o.id} type="button" data-testid={'workshop-'+o.id}
      disabled={!!o.lock} onClick={()=>perform(props,workshopAction(s,o.id))}>
      {o.label}<span>{o.detail}</span>{o.lock&&<span>{o.lock}</span>}
    </button>)}
  </section>;
}

export function Dockside(props:Props) {
  const {s}=props;
  const p=s.dock?.port??startPort(s);
  const r=s.dock?.rescue;
  const v=s.dock?.veteran;
  const retired=candidates(s);
  const {lock,extra,reserve,condition}=evacuation(s);
  const portReason=portLock(s);
  return <>
    <WorkshopCard {...props}/>
    <section className="ck-card" data-testid="quay">
      <small><Anchor size={16}/> Hearth Quay · Year {p.year} of 3</small>
      <h3>{p.ending?({community:'The workers own the port',company:'Corporate takeover',closed:'Port closed'})[p.ending]:
        s.dock?.port?'The quay is in your hands':'Take over a failing spaceport'}</h3>
      <div className="ck-port">{[[p.cash,'Port cr'],[p.traffic,'Arrivals'],[p.jobs,'Jobs']].map(([n,label])=>
        <div key={label}><b>{n}</b>{label}</div>)}</div>
      {p.report&&<p>{p.report}</p>}
      {p.ending?<><p>{endings[p.ending]}</p><b>Final fee · {p.ending==='closed'?0:p.ending==='company'?900:1800} cr</b></>:<>
        {!s.dock?.port&&<p>Pick your first order to start the lease. The port has its own treasury. Each arrival brings in 15 cr against 240 cr in yearly upkeep.</p>}
        <details><summary>Who keeps the docks?</summary>
          <p>Finish with at least 23 arrivals, 12 jobs, no exclusive contract and a solvent treasury for a community buyout worth 1,800 cr. Below 17 arrivals or in debt, the port closes. Otherwise the company pays you 900 cr and takes over. Skipping an order loses four arrivals and three jobs.</p>
        </details>
        {p.selected&&<b>{plans[p.selected].title} · {signed(-plans[p.selected].cost)} cr booked</b>}
        {portReason?<p>{portReason}</p>:keys(plans).map(k=>{
          const a=plans[k],cost=portCost(s,k);
          return <button key={k} data-testid={'port-'+k} disabled={p.cash<cost} onClick={()=>perform(props,planPort(s,k))}>
            {a.title} · {signed(-cost)} cr
            <span>Next year · {signed(a.traffic)} arrivals · {signed(a.jobs)} jobs{k==='deal'?' · Company rights':''}</span>
            {p.cash<cost&&<span>Insufficient port funds</span>}
          </button>;
        })}
      </>}
    </section>
    <section className="ck-card" data-testid="lantern">
      <small><Radio size={16}/> Lantern Station</small>
      {r?<><h3>Passenger manifest · {r.route==='both'?12:6} survivors</h3>
        <p>{rescueOptions[r.route].names}{r.ship?' · Reserve ship '+r.ship:''}</p>
        <p>{r.letter??'The last beacon went silent as your ship pulled away.'}</p></>:<>
        <h3>One transport. Six seats.</h3>
        <p>The ring is breaking apart. Six members of the Pell family wait at the lift. Six injured engineers are trapped across the bridge.</p>
        <p>Reserve · {condition||'No escort on station'}</p>
        {lock&&<b>{lock}</b>}
        {keys(rescueOptions).map(k=><button key={k} data-testid={'rescue-'+k} disabled={!!(k==='both'?extra:lock)}
          onClick={()=>perform(props,rescue(s,k))}>
          {rescueOptions[k].label}
          <span>{k==='both'?'12 seats · 800 cr · −35 integrity on '+(reserve?.name||'an escort'):'6 seats'} · {signed(rescueOptions[k].trust)} crew trust</span>
          {k==='both'&&extra&&!lock&&<span>{extra}</span>}
        </button>)}
      </>}
    </section>
    <section className="ck-card" data-testid="after-service">
      <small><Users size={16}/> After service</small>
      {s.dock?.letter&&<p className="ck-receipt">{s.dock.letter}</p>}
      {v?<><h3>{v.name} · {year(v.year)}</h3><p>{v.event}</p>
        <p>{v.scene??'The new officer has arrived. You left a forwarding address.'}</p></>:<>
          <p>Offer one veteran an honorable discharge. A recruit takes their place immediately. A ready squadmate needs at least one shared tour.</p>
          {retired.map(m=><button key={m.id} data-testid={'retire-'+m.id} disabled={!!dockLock(s)||s.age<16}
            onClick={()=>perform(props,retireMate(s,m.id))}>Retire {m.name}<span>{m.lastPost} · {m.tours} tours · {m.trust} trust</span></button>)}
        </>}
    </section>
  </>;
}

function ObjectArt({art}:{art:Keepsake['art']}) {
  if(art==='relay')return <RelayArt/>;
  return <svg width="74" height="60" viewBox="0 0 100 76" fill="none" aria-hidden="true">
    {art==='badge'?<g stroke="#ffe3a6" strokeWidth="2">
      <path d="M49 53 12 33 6 18 49 29 94 18 88 33Z" fill="#94683d"/>
      <path d="M15 27 47 41 85 27M22 36 47 49 77 36" />
      <path d="M50 14 68 26 63 53 50 64 37 53 32 26Z" fill="#203a53"/>
      <path d="M50 23 60 48 50 43 40 48Z" fill="#e6b068"/>
    </g>:art==='sketch'?<g transform="rotate(-8 50 38)">
      <path d="M15 9H83V66H15Z" fill="#f1d29c"/>
      <path d="M26 18h16m14 39h16M22 49Q43 28 56 43T78 30M34 44l8-22 16 22m-25-5 10 5 11-8" stroke="#633a32" strokeWidth="2"/>
      <circle cx="62" cy="24" r="7" stroke="#a64e37" strokeWidth="2"/>
    </g>:<g transform="rotate(8 50 38)">
      <path d="M5 17H95V33Q85 38 95 43V59H5V43Q15 38 5 33Z" fill="#a4dfda"/>
      <path d="M71 17V59" stroke="#255b65" strokeDasharray="3 3"/>
      <path d="M15 28H60M15 47H35M41 47H55M79 23V51M83 23V51" stroke="#215464" strokeWidth="3"/>
      <circle cx="52" cy="34" r="12" stroke="#a45e45" strokeWidth="3"/>
    </g>}
  </svg>;
}
export function TrophyWall({s,commit}:Props) {
  const pins=s.dock?.pins??[];
  const all=keepsakes(s);
  const [focus,select]=useState(pins[0]?.id);
  const item=all.find(v=>v.id===focus)??all[0];
  const pinned=pins.some(v=>v.id===item?.id);
  return <section className="ck-card">
    <small><Archive size={16}/> Trophy wall · {pins.length}/3 pinned</small>
    <div className="ck-wall">{[0,1,2].map(i=>{
      const p=pins[i];
      return p?<button key={i} data-testid={'trophy-'+i} aria-pressed={item?.id===p.id} onClick={()=>select(p.id)}
        aria-label={p.owner+' · '+p.caption}><ObjectArt art={p.art}/>{p.owner}</button>:<div key={i}>◇</div>;
    })}</div>
    {item?<><div className="ck-receipt" data-testid="trophy-story">
      <ObjectArt art={item.art}/><small>{{ticket:'Boarding pass',badge:'Flight badge',sketch:'Field sketch',relay:'Power relay'}[item.art]}</small>
      <b>{item.owner} · {year(item.year)}</b><p>{item.caption}</p></div>
      <button data-testid="pin-trophy" disabled={!pinned&&pins.length>=3} onClick={()=>commit(pinKeepsake(s,item.id),pinned?'Unpinned':'Pinned','confirm')}>
        {pinned?'Remove from wall':pins.length>=3?'Unpin another keepsake first':'Pin for future generations'}</button>
      <h3>Family collection</h3>
      <ul aria-label="Keepsake list">{all.map(v=><li key={v.id}><button aria-pressed={item.id===v.id}
        onClick={()=>select(v.id)}>{v.caption.split(' · ')[0]} · {v.owner} · {year(v.year)}</button></li>)}</ul>
    </>:<p>Complete a life goal to earn a keepsake. Pin up to three to carry their stories beyond twelve generations.</p>}
  </section>;
}

const prompts={
  inquiry:['The board is in session','Follow a lead or file your statement.'],
  mail:['A letter needs an answer','Read it before the meeting passes.'],
  rest:['Make time for rest','Recover health with this year’s action.'],
  port:['The docks need orders','Avoid losing four arrivals and three jobs.'],
  promotion:['A promotion is available','Check the posting before your next review.'],
};
export function YearPreview({
  state,
  catalog,
  commit,
  items,
  choose,
}:{
  state?:Life;
  catalog?:GameCatalog;
  commit?:ExpansionCommitFn;
  items:Reminder[];
  choose:(id:Reminder|'cancel'|'advance')=>void;
}) {
  const ref=useRef<HTMLDialogElement>(null);
  const [ledgerOpen, setLedgerOpen] = useState(false);
  useEffect(()=>{
    const el=ref.current;
    if(!el) return;
    if(!ledgerOpen && !el.open) el.showModal();
    if(ledgerOpen && el.open) el.close();
    return ()=>{if(el.open) el.close();};
  },[ledgerOpen]);
  const forecast = state ? yearAdvanceForecast(state, items) : null;
  const ledger = useMemo(
    () => (state && catalog ? buildPreYearLedger(state, catalog) : null),
    [state, catalog],
  );
  const netLabel = ledger
    ? (ledger.projectedNet >= 0
      ? `+${ledger.projectedNet.toLocaleString()} cr`
      : `−${Math.abs(ledger.projectedNet).toLocaleString()} cr`)
    : null;

  if (ledgerOpen && state && catalog && commit) {
    return (
      <PreYearLedgerModal
        state={state}
        catalog={catalog}
        commit={commit}
        onClose={() => setLedgerOpen(false)}
        onAdvanceYear={() => choose('advance')}
      />
    );
  }

  return <dialog className="il-book" ref={ref} data-testid="year-preview" aria-label="Before you age up"
    onKeyDown={e=>e.stopPropagation()} onCancel={()=>choose('cancel')}>
    <div className="il-body"><section className="ck-card">
      <small><CalendarClock size={16}/> Before you age up</small>
      <h3>This year’s opportunities</h3>
      {forecast && (
        <p className="ck-stakes ck-tabular" data-testid="year-preview-summary">
          {forecast.summary}
        </p>
      )}
      {ledger && commit && (
        <button
          type="button"
          data-testid="review-open-ledger"
          onClick={() => setLedgerOpen(true)}
        >
          <Wallet size={15}/> Open Pre-Year Ledger &amp; Controls ({netLabel}) <ChevronRight size={14}/>
          <span>
            {ledger.spikeReason ?? `Income +${ledger.totalIncome.toLocaleString()} cr · Bills −${ledger.totalExpenses.toLocaleString()} cr · Mothball fleet or draw war bonds`}
          </span>
        </button>
      )}
      {items.map(k=>{
        const detail = forecast?.forecasts.find(f=>f.id===k);
        return <button key={k} data-testid={'review-'+k} onClick={()=>choose(k)}>
          {detail?.title ?? prompts[k][0]} <ChevronRight size={14}/>
          <span>{detail ? detail.stake : prompts[k][1]}</span>
        </button>;
      })}
      <button data-testid="review-advance" onClick={()=>choose('advance')}>Advance one year</button>
      <button data-testid="review-cancel" onClick={()=>choose('cancel')}>Stay this year · Don’t remind me again</button>
    </section></div>
  </dialog>;
}
