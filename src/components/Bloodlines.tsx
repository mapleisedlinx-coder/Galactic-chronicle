import { useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ChevronRight, Moon, Star, Sun, X } from 'lucide-react';
import {
  canDedicate, crests, decideHouse, dedicate, estatePay, familyName, grantPay, houseContacts,
  housePriority, requests, reviewHouse, wings, type HouseAction,
} from '../engine/bloodlines';
import { formatGalacticYear as date } from '../engine/engine';
import { home } from '../engine/homecoming';
import { mailLocked } from '../engine/letters';
import type { CharacterState } from '../engine/types';
import type { ExpansionCommitFn } from './ExpansionPanels';
import { HouseSkyline } from './HouseSkyline';


type Props = { state: CharacterState; commit: ExpansionCommitFn };
const marks = { Sun, Moon, Star };
const signed = (n: number) => (n > 0 ? '+' : '') + n.toLocaleString();
const phases = { promised: 'Promised', shared: 'Shared', estranged: 'Estranged', reconciled: 'Reconciled', contested: 'Contested' };

export function Bloodlines(props: Props) {
  const [open, show] = useState(false);
  const s = props.state;
  const h = s.bloodlines;
  const due = housePriority(s);
  return <>
    <button type="button" data-testid="bloodlines" data-wf-launch="bloodlines" className="bl-launch" onClick={() => show(true)}>
      <HouseSkyline house={h} />
      <span>
        <small>{h ? 'House ' + h.name : 'Family estate · 5.2'}</small>
        <strong>Bloodlines</strong>
        {due?.title ?? (h ? estatePay(s) + ' cr/year · ' + home(s).standing + ' standing' :
          s.age < 18 ? 'Plan your house · Opens at 18' : 'Make your first promise')}
      </span><ChevronRight size={20} />
    </button>
    {open && <HouseBook {...props} close={() => show(false)} />}
  </>;
}

function HouseBook({ state: s, commit, close }: Props & { close: () => void }) {
  const h = s.bloodlines;
  const modal = useRef<HTMLDialogElement>(null);
  const [wing, choose] = useState(() => housePriority(s)?.wing ??
    h?.grants.find(g => g.phase === 'promised')?.wing ??
    Math.max(0, wings.findIndex((_, i) => !h?.grants.some(g => g.wing === i))));
  const [page, view] = useState<'Estate' | 'Archive'>('Estate');
  const [crest, mark] = useState(h?.crest ?? crests[0]);
  const [name, rename] = useState(h?.name ?? familyName(s));
  const [person, pick] = useState('');
  const [line, write] = useState('');
  const [inscribing, inscribe] = useState(false);
  const [pending, preview] = useState<HouseAction>();
  const deed = h?.grants.find(g => g.wing === wing);
  const w = wings[wing];
  const people = houseContacts(s);
  const selected = deed ? people.find(c => c.id === deed.contact) :
    people.find(c => c.id === person) ?? people[0];
  const secret = h?.secret === wing;
  const actions: HouseAction[] = !deed ? [
    { kind: 'promise', wing, contact: selected?.id ?? '', crest, name },
  ] : secret ? [{kind:'reveal', wing}, {kind:'seal', wing}]
    : deed.phase === 'promised' ? [{kind:'keep', wing}, {kind:'sell', wing}]
    : deed.phase === 'estranged' ? [{kind:'repair', wing}, {kind:'defend', wing}]
    : deed.phase === 'contested' ? [{kind:'repair', wing}] : [{kind:'gather', wing}];
  const deal = pending && reviewHouse(s, pending);
  const Badge = marks[crest];
  const lockedYear = h?.lastYear === s.currentYear;
  const latest = h?.history[0];
  const confirm = useRef<HTMLButtonElement>(null);
  useLayoutEffect(() => {
    const el = modal.current!;
    const old = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    el.showModal();
    return () => { el.close(); document.body.style.overflow = old; };
  }, []);
  useLayoutEffect(() => {
    if (pending) confirm.current?.scrollIntoView({block: 'nearest'});
    else if (modal.current) modal.current.scrollTop = 0;
  }, [pending, page, wing, latest]);
  function apply(next: CharacterState) {
    preview(undefined);
    inscribe(false);
    if (next !== s) commit(next, next.bloodlines!.history[0].title, 'confirm');
  }
  const title = h ? 'House ' + h.name : 'Found your house';
  return createPortal(
    <dialog className="bl-book" aria-label="Bloodlines" ref={modal} data-testid="bloodlines-book"
      data-no-swipe="true" onKeyDown={e => e.stopPropagation()} onTouchStart={e => e.stopPropagation()}
      onPointerDown={e => e.stopPropagation()} onCancel={e => { e.preventDefault(); close(); }}>
      <header><Badge size={22}/><b>{title}</b><button onClick={close} aria-label="Close Bloodlines"><X size={20}/></button></header>
      <div className="bl-estate-sky">
        <HouseSkyline house={h} active={page === 'Estate' ? wing : undefined}/>
        <div>{date(s.currentYear)} · {s.credits.toLocaleString()} cr · {s.sandboxRules?.unlimitedActions ? '∞' : s.actionsRemaining} AP</div>
        <footer><span>{home(s).standing} standing</span><span data-testid="house-pay">{estatePay(s)} cr/year</span></footer>
      </div>
      <div className="bl-body">
        <nav>{(['Estate', 'Archive'] as const).map(label =>
          <button key={label} aria-pressed={page === label} onClick={() => { view(label); preview(undefined); inscribe(false); }}>{label}</button>
        )}</nav>
        {page === 'Archive' ? <>
          {h ? <>
            <h3>House {h.name}</h3>
            <p>Founded by {h.founder} in {date(h.founded)} · {h.crest} crest</p>
            {h.ancestors.length > 0 && <p>Past custodians · {h.ancestors.join(' · ')}</p>}
            {h.monument && <blockquote>“{h.monument.inscription}”<br/>{h.monument.author} · {date(h.monument.year)}</blockquote>}
            {h.grants.map(g => <article key={g.wing}>
              <b>{wings[g.wing].name} · {phases[g.phase]}</b>
              <p>{g.founder} and {g.patron} · {date(g.year)} · {grantPay(g)} cr/year</p>
              {g.evidence && <>
                <small>{g.evidence === 'published' ? 'Evidence made public' : 'Evidence concealed'}</small>
                <p>{wings[g.wing][g.evidence]}</p>
              </>}
            </article>)}
            <h3>House history</h3>
            {h.history.map((m,i) => <article key={i}>
              <small>{date(m.year)} · {m.author}</small><b>{m.title}</b><p>{m.body}</p>
            </article>)}
          </> : <p>Your first signature opens the archive. Heirs keep the estate, disputes and original deeds.</p>}
        </> : <>
          {latest && lockedYear && <article className="bl-receipt" role="status" data-testid="deed-receipt">
            <strong>{latest.title}</strong><p>{latest.body}</p>
            <small>Age up for the next house decision.</small>
          </article>}
          {!h && <div className="bl-founder">
            <label>House name<input maxLength={28} value={name} onChange={e=>{rename(e.target.value);preview(undefined);}} /></label>
            <div role="group" aria-label="Choose crest">{crests.map(c => {
              const Icon = marks[c];
              return <button key={c} title={c} aria-label={c} aria-pressed={crest===c}
                onClick={()=>{mark(c);preview(undefined);}}><Icon size={18}/></button>;
            })}</div>
          </div>}
          <nav className="bl-deeds">{wings.map((v,i) => {
            const g = h?.grants.find(g=>g.wing===i);
            return <button key={v.name} aria-pressed={wing===i} data-testid={'house-wing-'+i}
              onClick={()=>{choose(i);preview(undefined);inscribe(false);}}>
              {v.name}<small>{h?.secret===i?'Sealed deed':g ? phases[g.phase] : v.cost+' cr'}</small>
            </button>;
          })}</nav>
          <h3>{secret ? 'A sealed deed' : w.name}</h3>
          {!deed ? <>
            <p>Promise now. From next year, pay {w.cost.toLocaleString()} cr for {w.pay} cr/year or take a private offer and face a dispute.</p>
            {selected ? <>
              <label>Make a promise with
                <select value={selected.id} data-testid="deed-contact" onChange={e=>{pick(e.target.value);preview(undefined);}}>
                  {people.map(p=><option key={p.id} value={p.id}>{p.name} · {p.label} · {p.bond}</option>)}
                </select>
              </label>
              <blockquote>{requests[selected.tie]} {w.wish}</blockquote>
            </> : <p>You need a living friend or relative who can meet you.</p>}
            {!name.trim() && <small>Enter your house name to sign.</small>}
          </> : <>
            <small>{deed.founder} &amp; {deed.patron} · {date(deed.year)}</small>
            {!(lockedYear && latest?.title.startsWith(w.name)) && <blockquote>{secret ? w.secret : deed.phase === 'promised' ? w.wish :
              deed.phase === 'contested' ? 'Two families still claim the same land. Neither has withdrawn its appeal.' :
              deed.phase === 'estranged' ? w.sold : w.kept}</blockquote>}
            <p>{selected ? selected.name + ' · ' + selected.label + ' · ' + selected.bond +
              (selected.id.startsWith('lg5:') ? ' trust' : ' bond') : 'The original signer is unavailable. The estate can still honor the deed.'}</p>
            {deed.phase === 'estranged' && <p>Income frozen until you settle the claim.</p>}
            {deed.phase === 'contested' && <p>The dispute continues. Only half the income reaches you.</p>}
          </>}
          {actions.map(a => {
            const t = reviewHouse(s,a);
            return t && <button key={a.kind} data-testid={'deed-'+a.kind} className="bl-action"
              aria-pressed={pending?.kind===a.kind} disabled={!!t.lock}
              onClick={()=>{preview(a);inscribe(false);}}>
              <span>{t.title}</span><small>{t.credits ? signed(t.credits)+' cr · ' : ''}1 AP</small>
              {t.lock && !lockedYear && <small className="bl-wide">{t.lock}</small>}
            </button>;
          })}
          {deal && pending && <div className="bl-confirm" aria-live="polite">
            <p>{deal.body}</p>
            <small>{deal.contact && signed(deal.bond) + (deal.contact.id.startsWith('lg5:')?' trust · ':' bond · ')}
              {deal.morale ? signed(deal.morale) + ' morale · ' : ''}{signed(deal.standing)} standing · Estate {deal.income} cr/year</small>
            <button ref={confirm} data-testid="deed-confirm" disabled={!!deal.lock}
              onClick={()=>apply(decideHouse(s,pending))}>Confirm · 1 AP</button>
          </div>}
          {canDedicate(h) && !lockedYear && <>
            <h3>Raise a family monument</h3>
            <p>Three deeds at peace. Leave a permanent inscription and earn another 100 cr/year.</p>
            <label>Inscription<input maxLength={90} value={line} onChange={e=>{write(e.target.value); inscribe(false);}}/></label>
            {inscribing && <blockquote>“{line.trim()}”<br/>Future generations will see these words. The inscription cannot be changed.</blockquote>}
            <button className="bl-action" onClick={()=>{
              if (inscribing) apply(dedicate(s,line));
              else { preview(undefined); inscribe(true); }
            }}
              disabled={!line.trim() || mailLocked(s,18) || !!s.frontier?.pendingTransit || (!s.sandboxRules?.unlimitedActions && s.actionsRemaining < 1)}>
              {inscribing ? 'Confirm dedication · 1 AP' : 'Preview inscription'}
            </button>
          </>}
          {h?.monument ? <blockquote>“{h.monument.inscription}”</blockquote> :
            <p className="bl-note">Settle all three deeds peacefully to unlock a monument. Each house gets one decision per year. Unfinished deeds pass to your heir.</p>}
        </>}
      </div>
    </dialog>, document.body);
}
