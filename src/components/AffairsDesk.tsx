import { actionCostLabel } from '../engine/actionCostLabel';
import { useEffect, useRef, useState } from 'react';
import { Landmark, RadioTower, X } from 'lucide-react';
import { useGameState } from '../context/GameStateContext';
import { agents, desk, policies, type Move } from '../engine/shadows';
import { formatGalacticYear } from '../engine/enginePrimitives';
import type { CharacterState, GameCatalog } from '../engine/types';


type Props = { life: CharacterState; catalog: GameCatalog };
type Page = 'Shadows' | 'Ascendancy';

export function AffairsDesk({life, catalog}:Props) {
  const [page, open] = useState<Page>();
  const a = life.affairs;
  const alert = a?.witness !== undefined;
  const t = a?.seat;
  return <>
    <div className="sa-start">
      <button data-testid="shadows" data-wf-launch="shadows" onClick={() => open('Shadows')}>
        <RadioTower size={20} aria-hidden/><span>Shadows<small>{alert ? 'Source exposed' :
          a?.crew.length ? a.crew.length+(a.crew.length===1 ? ' source' : ' sources')+' · '+a.intel+(a.intel===1 ? ' lead' : ' leads') : 'Intel & bounties'}</small></span>
      </button>
      <button data-testid="ascendancy" data-wf-launch="ascendancy" onClick={() => open('Ascendancy')}>
        <Landmark size={20} aria-hidden/><span>Ascendancy<small>{!t ? 'Run for council' :
          t.remaining ? t.name+' · '+t.remaining+' yr' : 'Vote due'}</small></span>
      </button>
    </div>
    {page && <Brief life={life} catalog={catalog} page={page} open={open}/>}
  </>;
}

function Brief({life, catalog, page, open}: Props & {page:Page; open:(page?:Page)=>void}) {
  const {commitState} = useGameState();
  const ref = useRef<HTMLDialogElement>(null);
  const scroll = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el=ref.current!;
    el.showModal();
    return () => el.close();
  },[]);
  const {a, here, region, need, target, crime, poll, tally, moves, act, gate} = desk(life,catalog);
  const seat=a.seat;
  const shadow=page==='Shadows';
  const witness=a.witness === undefined ? undefined : agents[a.witness];
  function run(m: Move) {
    const r=act(m.id);
    if (!r) return;
    commitState(r.state,r.choice);
    scroll.current?.scrollTo(0,0);
  }
  function actions(...keys:string[]) {
    return moves.filter(m => keys.includes(m.id)).map(m =>
      <button key={m.id} className="sa-action" data-testid={'sa-'+m.id} onClick={() => run(m)} disabled={!!m.lock}>
        <strong>{m.title}<small>{actionCostLabel(life,m.ap,m.cost)}</small></strong>
        {m.hint}{m.lock && <em>{m.lock}</em>}
      </button>);
  }
  return <dialog className="sa-room" data-testid="sa-room" aria-label={page} ref={ref}
    onCancel={() => open()} data-side={page}>
    <header>
      <div><b>{here?.name ?? life.homeworld} · {formatGalacticYear(life.currentYear)}</b>
        <small>{life.credits.toLocaleString()} cr · {life.sandboxRules?.unlimitedActions ? '∞' : life.actionsRemaining} AP · {a.intel} {a.intel===1 ? 'lead' : 'leads'} · {life.galactic_heat} heat</small></div>
      <button aria-label="Close" data-testid="sa-close" onClick={() => open()}><X size={20}/></button>
    </header>
    <div className="sa-tabs">{(['Shadows','Ascendancy'] as const).map(tab =>
      <button key={tab} aria-pressed={page===tab} data-testid={'sa-'+tab}
        onClick={() => { open(tab); scroll.current?.scrollTo(0,0); }}>{tab}{tab==='Shadows' && witness ? ' !' : ''}</button>)}
    </div>
    <div ref={scroll} className="sa-body" data-testid="sa-body">
      {gate && <p className="sa-warning">{gate}</p>}
      {a.last && <p role="status" data-testid="sa-last">{a.last}</p>}
      {shadow ? <>
        <section className="sa-banner">
          <small>NETWORK · {a.hunts} captured · {a.sales} alibis sold</small>
          <h2>{witness ? 'Warrant for '+witness.name : a.crew.length ? 'The listening post' : 'Build your network'}</h2>
          <div className="sa-crew">{agents.map((v,i) => <span key={i} data-hired={a.crew.includes(i)}>
            <b>{v.name}</b><small>{a.lost.includes(i) ? 'Gone' : i===a.witness ? 'Exposed' :
              a.crew.includes(i) ? v.role : 'Available'}</small></span>)}</div>
          <div className="sa-line"><span>Exposure {a.exposure}/2</span><span>Trust {a.trust}/100</span></div>
          <progress aria-label="Exposure" value={a.exposure} max={2}/>
        </section>
        {witness ? <>
          <p className="sa-warning">“They read my name over the port radio. Are you still there?”</p>
          <p>Decide this year. Silence costs {witness.name}, all leads and 10 trust. Heat rises by 10.</p>
          {actions('rescue','testify','betray')}
        </> : <>
          {a.crew.length > 0 && <>
            <h3>Warrant · {target}</h3><p>{crime}</p>
            <p>At two exposure your source is named. Run one intelligence operation and settle one warrant per year.</p>
            {actions('trace','watch','quiet','hunt','fence')}
            {a.used.includes('job') && <p>Next warrant opens next year.</p>}
          </>}
          {a.crew.length+a.lost.length<3 && <><h3>Recruitment</h3>
            <p>Intercept a ledger, then spend a lead on a bounty, campaign or treaty.</p>
            {actions('hire0','hire1','hire2')}</>}
          {a.lost.length===3 && <p>Every source is gone. Your network has closed permanently.</p>}
        </>}
      </> : <>
        <section className="sa-banner">
          <small>PLANETARY COUNCIL · {seat?.name ?? here?.name}</small>
          <h2>{!seat ? 'Stand for election' : seat.remaining ? seat.remaining+(seat.remaining===1 ? ' year' : ' years')+' in office' : 'You vs '+seat.rival}</h2>
          <div className="sa-line"><b>Public trust {a.trust}</b><b>{seat?.remaining ? seat.budget+' budget' :
            seat ? poll+'% of votes' : 'Three-year term'}</b></div>
          <progress aria-label={seat && !seat.remaining ? 'Vote share' : 'Public trust'}
            value={seat && !seat.remaining ? poll : a.trust} max={100}/>
          {region && <small>{region.name} · {region.supply} supply · {region.jobs} jobs</small>}
        </section>
        {seat && <p>Pledge · {policies[seat.pledge].label} {seat.kept ? '✓ Kept' : '· Due by term end'}</p>}
        {!seat ? <>
          {a.verdict && <p>{a.verdict}</p>}
          {a.used.includes('vote') ? <p>Filing reopens next year.</p> : <>
            <h3>Choose your pledge</h3>
            <p>Win over 50% this year. Keep your promise for +9 trust or lose 18 when your term ends. This seat is separate from your career.</p>
            {actions('promise-clinic','promise-docks','promise-audit')}
          </>}
        </> : !seat.remaining ? <>
          <p>Local priority · {policies[need].label}</p><p>{tally}</p>
          {!seat.tactic && <h3>Pick one campaign move</h3>}
          {actions('debate','files','buy')}
          <h3>Election day</h3><p>Count before year end or concede.</p>{actions('vote')}
        </> : <>
          <h3>{seat.order ? 'Funded · '+policies[seat.order].label : 'Annual budget'}</h3>
          <p>+2 budget each year. {seat.order ? 'Read the results next year on HoloNet.' :
            'Fund one policy for +3 trust. Skip the vote and lose 8.'}</p>
          {actions('order-clinic','order-docks','order-audit')}
          <h3>Treaty · {seat.partner.name}</h3>
          {seat.deal ? <p>{seat.deal==='freight' ? 'Relief corridor · +6 supply' :
            'Apprenticeships · +6 jobs'} every year until term end.</p> :
            <><p>{seat.offer ? 'They want matching funds for the '+(seat.offer==='freight' ? 'corridor.' : 'exchange.') :
              'Choose an offer. Negotiate their price before benefits begin.'}</p>
            {actions('talk-freight','talk-training','match','counter','walk')}</>}
        </>}
      </>}
    </div>
  </dialog>;
}
