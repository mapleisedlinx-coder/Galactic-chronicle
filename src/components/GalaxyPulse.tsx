import { actionCostLabel } from '../engine/actionCostLabel';
import { useState, useRef, useEffect } from 'react';
import { ChevronDown, ChevronRight, X, Radio, Users, Orbit } from 'lucide-react';
import { useCollapsiblePreference } from '../hooks/useCollapsiblePreference';
import type { ExpansionCommitFn } from './ExpansionPanels';
import { formatGalacticYear as date } from '../engine/engine';
import { percent } from '../engine/regions';
import { position, shifts, ladders, localShift } from '../engine/pulseModel';
import {
  act,
  careerFavor,
  options,
  pactName,
  pairKey,
  profilesFor,
  worldName,
} from '../engine/galaxyPulse';
import type { CharacterState as Life, GameCatalog } from '../engine/types';
import './galaxyPulse.css';

type Props = { state: Life; catalog: GameCatalog; commit: ExpansionCommitFn };
const pages = ['People', 'Worlds', 'Wire'] as const;
const icons = [Users, Orbit, Radio];
type Page = (typeof pages)[number];
export function GalaxyPulse({ state: s, catalog: c, commit }: Props) {
  const [open, toggle] = useState(false);
  const [navOpen, toggleNavOpen] = useCollapsiblePreference('menu_galaxy_pulse_nav', true);
  const [page, pick] = useState<Page>('People');
  const [confirm, select] = useState('');
  const [message, reply] = useState('');
  const dialog = useRef<HTMLDialogElement>(null);
  const inner = useRef<HTMLDivElement>(null);
  const w = s.world!,
    p = w.pulse;
  const shift = localShift(s);
  const place = (id: string) => worldName(c, id);
  const caption = shift
    ? shift + ' on ' + place(s.currentPlanetId)
    : (p?.reports[0]?.headline ?? 'People, planets and treaties');
  function switchTo(next: Page) {
    pick(next);
    select('');
    reply('');
    inner.current?.scrollTo(0, 0);
  }
  useEffect(() => {
    if (!open) return;
    const el = dialog.current!;
    el.showModal();
    return () => el.close();
  }, [open]);
  const actions = open ? options(s, c) : [];
  const controls = (group: string) =>
    actions
      .filter((v) => v.group === group)
      .map((v) => {
        const selected = confirm === v.id;
        return (
          <div key={v.id} className="gp-move">
            <button
              type="button"
              disabled={!!v.lock}
              data-testid={'gp-' + v.id}
              onClick={() => {
                reply('');
                select(selected ? '' : v.id);
              }}
              aria-expanded={selected}
            >
              <strong>{v.label}</strong>
              <span>{v.detail}</span>
              {v.lock ? <em>{v.lock}</em> : <ChevronRight size={17} />}
            </button>
            {selected && (
              <div className="gp-confirm">
                <button onClick={() => select('')}>Cancel</button>
                <button
                  disabled={!!v.lock}
                  data-testid="gp-confirm"
                  onClick={() => {
                    const next = act(s, c, v.id);
                    if (next === s) return;
                    commit(next, '', 'confirm');
                    select('');
                    reply(
                      next.chronicle[0].title +
                        ' · ' +
                        (s.credits !== next.credits
                          ? (next.credits - s.credits > 0 ? '+' : '') +
                            (next.credits - s.credits) +
                            ' cr · '
                          : '') +
                        (s.sandboxRules?.unlimitedActions ? '0 AP spent' : '1 AP spent'),
                    );
                    inner.current?.scrollTo(0, 0);
                  }}
                >
                  Confirm · {actionCostLabel(s,1,v.cost)}
                </button>
              </div>
            )}
          </div>
        );
      });
  const favorHint = (v: (typeof w.people)[number]) => {
    const perk = careerFavor(s, v);
    if (v.favorYear != null) return 'Favor used · ' + date(v.favorYear);
    if (perk?.lock) return perk.label + ' · ' + perk.lock;
    return '';
  };
  const local = s.currentPlanetId;
  const ports = [...(p?.ports ?? [])]
    .filter((v) => localShift(s, v.id))
    .sort((a, b) => Number(b.id === local) - Number(a.id === local));
  return (
    <>
      <button
        type="button"
        className="gp-open"
        data-testid="galaxy-pulse" data-wf-launch="galaxy-pulse"
        onClick={() => {
          switchTo(shift ? 'Worlds' : 'People');
          toggle(true);
        }}
      >
        <img
          src={'./art/' + (shift ? 'orbit' : 'pulse-circle') + '.webp'}
          alt=""
        />
        <span>
          <b>A Living Galaxy</b>
          <small>{caption}</small>
        </span>
        <ChevronRight size={19} />
      </button>
      {open && (
        <dialog
          ref={dialog}
          aria-label="A Living Galaxy"
          className="gp"
          data-testid="gp-dialog"
          onKeyDown={(e) => e.stopPropagation()}
          onCancel={() => toggle(false)}
        >
          <header>
            <div>
              <small>
                {date(s.currentYear)} · {s.credits.toLocaleString()} cr ·{' '}
                {s.sandboxRules?.unlimitedActions ? '∞' : s.actionsRemaining} AP
              </small>
              <h2>A Living Galaxy</h2>
            </div>
            <button aria-label="Close" data-testid="gp-close" onClick={() => toggle(false)}>
              <X size={22} />
            </button>
          </header>
          <div className="px-3 pt-2" data-collapsed={navOpen ? 'false' : 'true'}>
            <button
              type="button"
              aria-expanded={navOpen}
              onClick={toggleNavOpen}
              className="w-full min-h-[40px] px-2.5 rounded-md border border-white/[0.1] bg-[#0B0F16] flex items-center justify-between gap-2 text-xs font-semibold text-[#E2E8F0] hover:bg-white/[0.04]"
            >
              <span>Galaxy Views · {page}</span>
              <ChevronDown
                size={15}
                className={`transition-transform duration-150 ${navOpen ? 'rotate-180' : 'rotate-0'}`}
                aria-hidden="true"
              />
            </button>
          </div>
          {navOpen && (
            <nav aria-label="Galaxy views">
              {pages.map((tab, i) => {
                const Icon = icons[i];
                return (
                  <button
                    type="button"
                    key={tab}
                    data-testid={'gp-' + tab}
                    aria-pressed={page === tab}
                    onClick={() => switchTo(tab)}
                  >
                    <Icon size={16} />
                    {tab}
                  </button>
                );
              })}
            </nav>
          )}
          <div ref={inner} className="gp-body">
            {message && (
              <div className="gp-receipt" data-testid="gp-receipt" role="status">
                {message}
              </div>
            )}
            {page !== 'Wire' && (
              <img
                className="gp-art"
                alt={
                  page === 'Worlds'
                    ? 'A planet from orbit'
                    : 'Friends share a table in a cantina'
                }
                src={
                  './art/' +
                  (page === 'Worlds' ? 'orbit' : 'pulse-circle') +
                  '.webp'
                }
              />
            )}
            {page === 'People' && (
              <>
                <small>Personal connections</small>
                <h3>Your circle</h3>
                <p>
                  {p?.helped === s.currentYear
                    ? 'You’ve already called on your circle this year.'
                    : 'Support one friend per year. With 65 bond, an adult can move up a rank. Friends can share 300 cr at 65 bond and under 40 grudge.'}
                </p>
                {w.people.map((v) => (
                  <article key={v.id}>
                    <small>
                      {position(v)} · {place(v.port ?? w.home)}
                    </small>
                    <h4>
                      {v.name} · {v.age}
                      {!v.alive ? ' · Deceased' : ''}
                    </h4>
                    <p>
                      {v.ambition}
                      {v.partner && ' · Married to ' + v.partner}
                    </p>
                    <div className="gp-track">
                      <span style={{ width: v.bond + '%' }} />
                    </div>
                    <p>
                      Rank {v.rank} · Bond {v.bond} · Grudge {v.grudge} ·{' '}
                      {(v.savings ?? 0).toLocaleString()} cr
                    </p>
                    {controls(v.id)}
                    {favorHint(v) && <p className="gp-hint">{favorHint(v)}</p>}
                  </article>
                ))}
                {p && Object.keys(p.profiles).length > 0 && (
                  <details>
                    <summary>Family and contacts</summary>
                    {profilesFor(s).map((r) => {
                      const data = p.profiles['rel:' + r.id];
                      if (!data) return null;
                      return (
                        <article key={r.id}>
                          <small>
                            {r.role} · Bond {r.affinity}
                          </small>
                          <h4>{r.name}</h4>
                          <p>
                            {r.occupation ?? data.career} · {data.savings.toLocaleString()} cr
                          </p>
                          <p>Aiming for {ladders[data.career][5]}</p>
                        </article>
                      );
                    })}
                  </details>
                )}
              </>
            )}
            {page === 'Worlds' && (
              <>
                <small>Local markets · {place(local)}</small>
                <h3>Worlds in motion</h3>
                <p>
                  {!p
                    ? 'Advance a year to receive the first reports.'
                    : s.sandboxRules?.instability === 0
                      ? 'Instability is off. Local conditions are stable.'
                      : !shift
                        ? 'No special conditions at your port.'
                        : 'Changes apply alongside regional prices.'}
                </p>
                {ports.map((v) => {
                  const d = shifts[v.kind];
                  return (
                    <article key={v.id}>
                      <small>
                        {v.id === local ? 'You are here · ' : ''}
                        {v.until - s.currentYear} yr remaining
                      </small>
                      <h4>
                        {place(v.id)} · {v.kind}
                      </h4>
                      <p>{d.text}</p>
                      <div className="gp-deltas">
                        <span>Wages {percent(d.pay)}</span>
                        <span>Living {percent(d.cost)}</span>
                        <span>Cargo {percent(d.cargo)}</span>
                        <span>Business {percent(d.business)}</span>
                      </div>
                      {controls('port/' + v.id)}
                    </article>
                  );
                })}
                <h3>Diplomacy</h3>
                {s.sandboxRules?.history === 'fixed' ? (
                  <p>Canon Lock is active. Factions will respect established borders.</p>
                ) : !p?.pacts.length ? (
                  <p>No active negotiations.</p>
                ) : (
                  p.pacts.map((v) => (
                    <article key={pairKey(v.a, v.b)}>
                      <small>
                        {v.broken ? 'Betrayal · ' : ''}
                        {v.stance} · {place(v.port)}
                      </small>
                      <h4>{pactName(c, v)}</h4>
                      <p>
                        {v.stance === 'War'
                          ? 'Intervene in Galaxy → Wars.'
                          : 'Review in ' + (v.until - s.currentYear) + ' yr.'}
                      </p>
                      {controls(pairKey(v.a, v.b))}
                    </article>
                  ))
                )}
              </>
            )}
            {page === 'Wire' && (
              <>
                <small>HoloNet · Local wire</small>
                <h3>In the headlines</h3>
                <p>
                  Stories from your circle and the worlds around you. Each year’s selection appears in
                  HoloNet when you age up.
                </p>
                {!p?.reports.length && <p>Take an action or advance a year for your first report.</p>}
                {p?.reports.map((v) => (
                  <article key={v.id}>
                    <small>
                      {date(v.year)} · {v.planetName}
                    </small>
                    <h4>{v.headline}</h4>
                    <p>{v.summary}</p>
                  </article>
                ))}
              </>
            )}
          </div>
        </dialog>
      )}
    </>
  );
}
