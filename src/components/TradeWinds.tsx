import React, { useEffect, useRef, useState } from 'react';
import { ArrowRight, ChartNoAxesCombined, ChevronDown, ChevronRight, PackageCheck, X } from 'lucide-react';
import type { CharacterState as Life, GameCatalog } from '../engine/types';
import {
  adjustment,
  liveMarkets,
  marketLabel,
  percent,
  type Region,
  type FreightMode,
} from '../engine/regions';
import { choices, callback, followUpBactaDossier, letter, type Choice } from '../engine/bacta';
import { commodityLabels, findBacta, sendBacta,  credits, signed, quote, dispatch, loads, names } from '../engine/freight';
import { getWarAndDiplomacyEconomyModifiers } from '../engine/economyModifiers';
import { formatGalacticYear } from '../engine/engine';
import { useCollapsiblePreference } from '../hooks/useCollapsiblePreference';
import type { ExpansionCommitFn } from './ExpansionPanels';
import './winds.css';

type Props = { state: Life; catalog: GameCatalog; commit: ExpansionCommitFn; crisisId?:string };
const positions: Record<string, [number, number]> = {
  'Unknown Regions': [18, 15],
  'Deep Core': [48, 14],
  'Inner Rim': [82, 15],
  Colonies: [17, 45],
  'Core Worlds': [50, 47],
  'Expansion Region': [83, 45],
  'Mid Rim': [19, 76],
  'Outer Rim': [51, 74],
  'Wild Space': [83, 76],
};
const pos = (r: Region) => positions[r.name] ?? [50, 50];
const color = (v: number) => (v < 44 ? '#ff977b' : v > 60 ? '#58e0bc' : '#87c8ff');
const productLabel = (id: string) => commodityLabels[id] ?? id;
function Chart({ r }: { r: Region }) {
  const x = (i: number) => 5 + 210 * (i / Math.max(1, r.history.length - 1));
  return (
    <div className="tw-chart">
      <span>Supply · {r.history.length} yr</span>
      <strong style={{ color: color(r.supply) }}>{r.supply}/100</strong>
      <svg
        viewBox="0 0 220 55"
        role="img"
        aria-label={'Supply, oldest to newest ' + r.history.join(', ')}
      >
        <path d="M4 28 H216" stroke="#466075" strokeDasharray="3 5" />
        <polyline
          fill="none"
          stroke={color(r.supply)}
          strokeWidth={2}
          points={r.history.map((v, i) => x(i) + ',' + (52 - v * 0.48)).join(' ')}
        />
        {r.history.map((v, i) => (
          <circle key={i} cx={x(i)} cy={52 - v * 0.48} r={3} fill={color(v)} />
        ))}
      </svg>
    </div>
  );
}
function Atlas({
  regions,
  active,
  local,
  choose,
}: {
  regions: Region[];
  active: Region;
  local: Region;
  choose: (r: Region) => void;
}) {
  const [x, y] = pos(local),
    [dx, dy] = pos(active);
  return (
    <div className="tw-atlas" role="group" aria-label="Regional supply map">
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        {Array.from({ length: 166 }, (_, i) => (
          <circle
            key={i}
            cx={((i * 713) % 991) / 10}
            cy={(((i + 21) * i * 17) % 997) / 10}
            r={i % 5 ? 0.16 : 0.28}
            fill="#aacbf6"
            opacity={i % 3 ? 0.42 : 0.75}
          />
        ))}
        {[18, 33, 46].map((v) => (
          <circle key={v} cx="50" cy="48" r={v} fill="none" stroke="#84c7fa28" strokeWidth=".28" />
        ))}
        {regions.map((r) => (
          <path
            key={r.port}
            d={`M50 47 L${pos(r)[0]} ${pos(r)[1]}`}
            stroke="#527997"
            strokeWidth=".25"
          />
        ))}
        {active !== local && (
          <path
            d={`M${x} ${y} Q${(x + dx) / 2 - 7} ${(y + dy) / 2 - 9} ${dx} ${dy}`}
            fill="none"
            className="tw-line"
            stroke="#ffda86"
            strokeWidth=".85"
            strokeDasharray="2.1 1.3"
          />
        )}
      </svg>
      {regions.map((r) => (
        <button
          key={r.port}
          data-testid={'tw-region-' + r.port}
          aria-pressed={active === r}
          onClick={() => choose(r)}
          style={{ left: pos(r)[0] + '%', top: pos(r)[1] + '%', color: color(r.supply) }}
        >
          <i />
          <span>{r.name}</span>
          <small>
            {local === r ? 'Here · ' : ''}
            {r.supply}
          </small>
        </button>
      ))}
    </div>
  );
}
function Port({ state: s, catalog: c, commit, close, crisisId }: Props & { close: () => void }) {
  const modal = useRef<HTMLDialogElement>(null);
  const w = liveMarkets(s, c),
    m = w.manifest;
  const planet = (id: string) => c.planets.find((p) => p.id === id);
  const local = w.regions.find((r) => r.name === planet(s.currentPlanetId)?.region) ?? w.regions[0];
  const offer = findBacta(s,c,crisisId);
  const [tab, setTab] = useState(m || offer ? 'Freight' : 'Map');
  const [decision, choose] = useState<Choice>();
  const [ordinary, switchToNormal] = useState(false);
  const [atlasOpen, toggleAtlasOpen] = useCollapsiblePreference('trade_winds_atlas', true);
  const [reportsOpen, toggleReportsOpen] = useCollapsiblePreference('trade_winds_reports', true);
  const [id, setId] = useState(m?.to ?? offer?.q.dest.id ?? local.port);
  const [item, setItem] = useState(m?.item ?? (offer?'bacta_vials':loads[1]));
  const [mode, setMode] = useState<FreightMode>(offer?'relief':'fixed');
  const active = w.regions.find((r) => r.port === id) ?? local;
  const others = w.regions.filter((r) => r !== local).sort((a, b) => a.supply - b.supply);
  const dest = active === local ? others[0] : active;
  const q = dest && quote(s, c, dest.port, item);
  const a = adjustment(active);
  const econ = getWarAndDiplomacyEconomyModifiers(s);
  const current = planet(s.currentPlanetId)?.name ?? s.homeworld;
  const aid = mode === 'relief',
    risk = mode === 'open';
  const due = q && !aid ? q.paidNow : 0;
  const reason =
    q?.blocked || (due > 0 && due > s.credits ? 'Need ' + credits(due - s.credits) + ' more' : '');
  useEffect(() => {
    const el = modal.current!;
    el.showModal();
    return () => el.close();
  }, []);
  useEffect(() => {
    modal.current?.scrollTo(0, 0);
  }, [tab, m]);
  function decide(choice:Choice|'decline') {
    if(!offer) return;
    const next=sendBacta(s,c,offer,choice);
    if(next===s) return;
    choose(undefined);
    if(choice==='decline') close();
    commit(next,choice==='decline'?'Request declined · Ordinary freight is still available.':'Relief en route to '+offer.clinic.name,'confirm');
  }
  function send() {
    if (!q) return;
    const next = dispatch(s, c, q.dest.id, item, mode);
    if (next === s) return;
    commit(next, 'Freight dispatched · ' + q.dest.name, 'confirm');
  }
  return (
    <dialog
      ref={modal}
      aria-label="Trade Winds"
      className="tw-modal"
      data-testid="tw-room"
      onCancel={close}
      onKeyDown={(e) => e.stopPropagation()}
    >
      <header>
        <div>
          <small>
            {formatGalacticYear(s.currentYear)} · {current}
          </small>
          <h2>Trade Winds</h2>
        </div>
        <button aria-label="Close Trade Winds" data-testid="tw-close" onClick={close}>
          <X size={20} />
        </button>
      </header>
      <nav>
        {['Map', 'Freight', 'Ledger'].map((t) => (
          <button key={t} data-testid={'tw-' + t} aria-pressed={tab === t} onClick={() => setTab(t)}>
            {t}
          </button>
        ))}
      </nav>
      {tab === 'Map' ? (
        <>
          <div className="dp-subcollapse-wrap">
            <button
              type="button"
              className="dp-subcollapse"
              data-testid="tw-atlas-collapse"
              aria-expanded={atlasOpen}
              onClick={toggleAtlasOpen}
            >
              <span>Regional Supply Atlas · {active.name} ({active.supply}/100)</span>
              <ChevronDown size={16} className={atlasOpen ? 'dp-rot' : ''} aria-hidden="true" />
            </button>
          </div>
          {atlasOpen && (
            <Atlas regions={w.regions} local={local} active={active} choose={(r) => setId(r.port)} />
          )}
          <div className="tw-body">
            <div className="tw-key">
              <span>Supply</span>
              <b style={{ color: color(10) }}>Low</b>
              <b style={{ color: color(50) }}>Balanced</b>
              <b style={{ color: color(80) }}>High</b>
            </div>
            <div>
              <small>
                {active.name} · {marketLabel(active.supply)}
              </small>
              <h3>
                {planet(active.port)?.name} · {active.event}
              </h3>
              <p>{active.details}</p>
            </div>
            <div className="tw-metrics">
              {[
                ['Cargo', a.cargo],
                ['Job pay', a.pay],
                ['Living costs', a.cost],
                ['Business', a.business],
              ].map(([label, n]) => (
                <div key={label}>
                  <span>{label}</span>
                  <b>{percent(Number(n))}</b>
                </div>
              ))}
            </div>
            <p className="tw-note">
              Regional effects before other bonuses. Jobs {active.jobs}/100 · Docks {active.docks}/4
            </p>
            {dest && (
              <button
                className="tw-primary"
                data-testid="tw-plan"
                onClick={() => {
                  setId(dest.port);
                  setTab('Freight');
                }}
              >
                {m ? 'View shipment' : 'Plan freight to ' + planet(dest.port)?.name}
                <ArrowRight size={16} />
              </button>
            )}
            <Chart r={active} />
            <p>{w.lane}</p>
            <p className="tw-note">
              {econ.activeWars} wars · {econ.activeSieges} sieges · {econ.activeTradePacts} trade pacts
              and alliances
            </p>
          </div>
        </>
      ) : tab === 'Freight' ? (
        <div className="tw-body">
          {m ? (
            <>
              {m.bacta && <section className="bl-scene" data-testid="bl-shipped">
                <img src="./art/bacta.webp" alt="" />
                <small>The Bacta Line · {planet(m.bacta.clinic)?.name}</small>
                <h3>{choices[m.bacta.choice]}</h3>
                <p>Clinic delivery via {planet(m.to)?.name} · Net {signed(m.quote-m.cost)}</p>
              </section>}
              <PackageCheck color="#65ebc2" size={34} />
              <small>In transit · {names[m.mode]}</small>
              <h3>
                {planet(m.from)?.name} → {planet(m.to)?.name}
              </h3>
              <p>{productLabel(m.item)} · One crate</p>
              <p>
                {m.mode === 'open'
                  ? 'Sale price set on arrival. Today’s estimate may change.'
                  : 'Guaranteed payment of ' + credits(m.quote) + '.'}{' '}
                {m.mode !== 'relief' ? 'Cost basis including freight ' + credits(m.cost) + '.' : ''}
              </p>
              <p>Advance one year to collect. The receipt will appear in your ledger.</p>
              <button className="tw-primary" onClick={close}>
                Return to game
              </button>
            </>
          ) : offer && !ordinary ? (
            <section className="bl-scene" data-testid="bl-offer">
              <img src="./art/bacta.webp" alt="Dockworkers unload glowing bacta canisters under a blockade."/>
              <small>Emergency relief · {offer.clinic.name}</small>
              <h2>The Bacta Line</h2>
              <p>“The clinic has one tank left. Customs will let the medicine through if we give them the dockworkers’ names.”</p>
              <p className="bl-voice">Nera Venn · Port medic</p>
              <div className="bl-route">
                <strong>{current} → {offer.q.dest.name} → {offer.clinic.name} clinic</strong>
                <span>{s.sandboxRules?.unlimitedActions?'Unlimited AP':'1 AP'} · {formatGalacticYear(s.currentYear+1)} · +{credits(offer.reliefPayout)}</span>
                <span>Guild cargo · +23 supply · +6 morale</span>
              </div>
              {offer.tieAssist && (
                <p className="bl-assist" data-testid="bl-tie-assist">{offer.tieAssist.summary}</p>
              )}
              <p>{callback(s.lastLight?.ledger)}</p>
              {(Object.keys(choices) as Choice[]).map(key=>
                <button key={key} className="bl-choice" data-testid={'bl-'+key} aria-pressed={decision===key}
                  disabled={!!offer.locked[key]} onClick={()=>choose(key)}>
                  <b>{choices[key]}</b>
                  <span>{key==='sign' ? 'Free · '+(c.factions.find(f=>f.id===offer.issuer)?.shortName ?? offer.issuer)+' gets the names. +4 reputation. Nera stops sharing sources.'
                    :key==='scrub' ? credits(offer.fee)+' · Protect the crew. Nera will cover one customs penalty.'
                    :`+${offer.heatCost} heat · Publish redacted proof. Uses this year’s intervention. Moves escalation up to 6 points toward 50 if still active.`}</span>
                  {offer.locked[key] && <strong>{offer.locked[key]}</strong>}
                </button>)}
              <button className="tw-primary" data-testid="bl-confirm" disabled={!decision || !!offer.locked[decision]}
                onClick={()=>decision && decide(decision)}>{decision ? 'Dispatch · Net '+signed(offer.reliefPayout-(decision==='scrub'?offer.fee:0)) : 'Choose a manifest'}</button>
              <div className="bl-links">
                <button onClick={()=>switchToNormal(true)}>Ordinary freight</button>
                <button data-testid="bl-decline" onClick={()=>decide('decline')}>Decline · No penalty</button>
              </div>
            </section>
          ) : q ? (
            <>
              <small>
                From {current} · {credits(s.credits)} available
              </small>
              {offer && <button className="bl-choice" onClick={()=>switchToNormal(false)}>Return to The Bacta Line</button>}
              <select
                aria-label="Destination"
                data-testid="tw-dest"
                value={dest.port}
                onChange={(e) => setId(e.target.value)}
              >
                {others.map((r) => (
                  <option key={r.port} value={r.port}>
                    {planet(r.port)?.name} · {r.name} · {r.supply}/100
                  </option>
                ))}
              </select>
              <div className="tw-loads">
                {loads.map((v, i) => (
                  <button
                    data-testid={'tw-load-' + i}
                    key={v}
                    onClick={() => setItem(v)}
                    aria-pressed={item === v}
                  >
                    {productLabel(v)}
                  </button>
                ))}
              </div>
              {(q.hasShip || q.acePerkCount > 0 || q.ferrySavings>0) && (
                <p className="tw-note" data-testid="tw-synergy-note">
                  {[
                    q.ferrySavings ? 'Family ferry · saved '+credits(q.ferrySavings) : '',
                    q.hasShip ? 'Personal starship: −30% docking fee' : '',
                    q.acePerkCount > 0
                      ? `Fleet Ace perks (${q.acePerkCount}): −${Math.min(20, q.acePerkCount * 10)}% fee · +${q.aceBonusPct}% payout`
                      : '',
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </p>
              )}
              <div className="tw-sheet">
                <b>{q.here.def.name}</b>
                <p>
                  {aid
                    ? 'The guild supplies one crate at no cost.'
                    : q.held
                      ? 'Use one owned crate · Cost basis ' + credits(q.here.avgCostBasis)
                      : 'Buy one crate here · ' + credits(q.here.unitPrice)}
                </p>
                <p>
                  {aid ? (
                    'Your cargo stays in your hold.'
                  ) : (
                    <>
                      Freight {credits(q.fee)} · Today’s price there {credits(q.open)}
                    </>
                  )}
                </p>
              </div>
              {(['fixed', 'open', 'relief'] as const).map((k) => (
                <button
                  className="tw-choice"
                  key={k}
                  aria-pressed={mode === k}
                  data-testid={'tw-mode-' + k}
                  onClick={() => setMode(k)}
                >
                  <strong>{names[k]}</strong>
                  <b>
                    {k === 'relief'
                      ? signed(q.relief)
                      : (k === 'open' ? '≈ ' : '') + signed(q[k] - q.cost)}
                  </b>
                  <span>
                    {k === 'fixed'
                      ? 'Guaranteed net · +11 supply'
                      : k === 'open'
                        ? 'Estimated net · Can lose money · +11 supply'
                        : 'Free guild cargo and transport · +23 supply · +6 morale'}
                  </span>
                </button>
              ))}
              <p className="tw-note">
                {risk
                  ? 'Next year’s market sets the payout. Your delivery can lower prices.'
                  : `Pays ${credits(q[mode])} next year.`}{' '}
                Deliveries upgrade docks up to level 4 and lower future fees.
              </p>
              <button className="tw-primary" data-testid="tw-send" disabled={!!reason} onClick={send}>
                {reason ||
                  `Send · ${s.sandboxRules?.unlimitedActions ? 'Unlimited AP' : '1 AP'} · ${credits(due)}${!aid && q.held ? ' + 1 crate' : ''}`}
              </button>
              <p className="tw-note">One shipment per year. Your character stays at {current}.</p>
            </>
          ) : (
            <p>No interregional routes available here.</p>
          )}
        </div>
      ) : (
        <div className="tw-body">
          {!!w.archive?.length && <div data-testid="bl-archive"><small>Relief dossier · The Bacta Line</small>
            {w.archive.map(v=>{
              const clinicReady = !v.inherited && (v.visited || s.currentPlanetId === v.clinic);
              return <details key={v.id} className="bl-route">
                <summary>{planet(v.clinic)?.name ?? v.clinic} · {formatGalacticYear(v.year)} · {v.author}</summary>
                <span>
                  {v.inherited ? 'Inherited ledger' : 'Personal convoy'}
                  {v.tieAssistName ? ` · Backed by ${v.tieAssistName}` : ''}
                </span>
                <b>{choices[v.choice]}</b>
                <p>{v.visited || v.inherited ? letter(v) : 'Visit '+planet(v.clinic)?.name+' for Nera’s letter.'}</p>
                {clinicReady && (
                  v.followUp === 'invited_nera' ? (
                    <span className="bl-followup-note">Nera Venn joined your Close Ties circle.</span>
                  ) : v.followUp === 'endowed_clinic' ? (
                    <span className="bl-followup-note">Clinic ward endowed by your house.</span>
                  ) : (
                    <div className="bl-followup">
                      {v.choice !== 'sign' && (
                        <button
                          type="button"
                          className="bl-choice"
                          data-testid="bl-invite-nera"
                          onClick={() => {
                            const res = followUpBactaDossier(s, c, v.id, 'invite_nera');
                            if (res.success) commit(res.state, res.message, 'confirm');
                          }}
                        >
                          <b>Invite Nera Venn to Close Ties</b>
                          <span>Free · Adds Nera Venn as a living Friend (74 bond)</span>
                        </button>
                      )}
                      <button
                        type="button"
                        className="bl-choice"
                        data-testid="bl-endow-clinic"
                        disabled={s.credits < 350}
                        onClick={() => {
                          const res = followUpBactaDossier(s, c, v.id, 'endow_clinic');
                          if (res.success) commit(res.state, res.message, 'confirm');
                        }}
                      >
                        <b>Endow {planet(v.clinic)?.name ?? v.clinic} clinic · 350 cr</b>
                        <span>+8 morale · +6 faction standing</span>
                      </button>
                    </div>
                  )
                )}
              </details>;
            })}
          </div>}
          <small>Lifetime freight net</small>
          <h2>{signed(w.net)}</h2>
          <p>Deliveries completed · {w.completed}</p>
          <button
            type="button"
            className="dp-subcollapse"
            data-testid="tw-reports-collapse"
            aria-expanded={reportsOpen}
            onClick={toggleReportsOpen}
          >
            <span>Delivery Receipts · {w.reports.length}</span>
            <ChevronDown size={16} className={reportsOpen ? 'dp-rot' : ''} aria-hidden="true" />
          </button>
          {reportsOpen && (
            <>
              {!w.reports.length && <p>Completed shipments appear here after you advance a year.</p>}
              {w.reports.map((r) => (
                <div className="tw-sheet" key={r.year}>
                  <small>{formatGalacticYear(r.year)}</small>
                  <b>{r.title}</b>
                  <p>{r.text}</p>
                </div>
              ))}
            </>
          )}
        </div>
      )}
    </dialog>
  );
}
export function TradeWinds(props: Props) {
  const { state: s, catalog: c } = props;
  const [open, setOpen] = useState(false);
  if (!s.alive || !c.planets.length) return null;
  const w = liveMarkets(s, c);
  const r =
    w.regions.find((v) => v.name === c.planets.find((p) => p.id === s.currentPlanetId)?.region) ??
    w.regions[0];
  if (!r) return null;
  const last = w.reports[0];
  const offer = findBacta(s,c,props.crisisId);
  if(props.crisisId && !offer && !open) return null;
  return (
    <>
      <button className={'tw-banner'+(offer?' bl-banner':'')} data-testid={props.crisisId?'bl-war':'trade-winds'} onClick={() => setOpen(true)}>
        <ChartNoAxesCombined size={24} />
        <div>
          <b>{offer ? "The Bacta Line" : "Trade Winds"}</b>
          <span>
            {offer ? offer.clinic.name+" · Respond to the blockade" : w.manifest
              ? 'Shipment in transit'
              : last?.year === s.currentYear
                ? last.title + ' · View receipt'
                : r.name + ' · ' + r.event}
          </span>
        </div>
        <ChevronRight size={17} />
      </button>
      {open && <Port {...props} close={() => setOpen(false)} />}
    </>
  );
}
