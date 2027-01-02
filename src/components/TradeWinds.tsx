import { activeFreightManifest } from '../engine/freightManifest';
import { useEffect, useRef, useState } from 'react';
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
import { commodityLabels, credits, signed, quote, dispatch, loads, names } from '../engine/freight';
import { getWarAndDiplomacyEconomyModifiers } from '../engine/economyModifiers';
import { formatGalacticYear } from '../engine/engine';
import { regionalCausesAt } from '../engine/regionalCauses';
import { regionalLedger } from '../engine/regionalLedger';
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
function Port({ state: s, catalog: c, commit, close }: Props & { close: () => void }) {
  const modal = useRef<HTMLDialogElement>(null);
  const w = liveMarkets(s, c),
    m = activeFreightManifest(s,c);
  const planet = (id: string) => c.planets.find((p) => p.id === id);
  const local = w.regions.find((r) => r.name === planet(s.currentPlanetId)?.region) ?? w.regions[0];
  const [tab, setTab] = useState(m ? 'Freight' : 'Map');
  const [atlasOpen, toggleAtlasOpen] = useCollapsiblePreference('trade_winds_atlas', true);
  const [reportsOpen, toggleReportsOpen] = useCollapsiblePreference('trade_winds_reports', true);
  const [id, setId] = useState(m?.to ?? local.port);
  const [item, setItem] = useState(m?.item ?? loads[1]);
  const [mode, setMode] = useState<FreightMode>('fixed');
  const active = w.regions.find((r) => r.port === id) ?? local;
  const others = w.regions.filter((r) => r !== local).sort((a, b) => a.supply - b.supply);
  const dest = active === local ? others[0] : active;
  const q = dest && quote(s, c, dest.port, item);
  const a = adjustment(active);
  const econ = getWarAndDiplomacyEconomyModifiers(s);
  const current = planet(s.currentPlanetId)?.name ?? s.homeworld;
  const heldCause=m?.heldCauseId&&([m.from,m.to].flatMap(id=>regionalCausesAt(s,id)).find(x=>x.id===m.heldCauseId)?.label??regionalLedger(s).records.find(x=>x.cause.id===m.heldCauseId)?.cause.label??'Recorded regional restriction');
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
              <PackageCheck color="#65ebc2" size={34} />
              <small>{m.heldCauseId?'Held at route restriction':'In transit'} · {names[m.mode]}</small>
              <h3>
                {planet(m.from)?.name} → {planet(m.to)?.name}
              </h3>
              <p>{productLabel(m.item)} · One crate</p>
              <p>
                {m.mode === 'open'
                  ? 'Sale price set on arrival. Today’s estimate may change.'
                  : m.mode==='relief'?'Relief cargo is a donated shipment, not commercial earnings.':'Recorded contract payment on delivery: ' + credits(m.quote) + '.'}{' '}
                {m.mode !== 'relief' ? 'Cost basis including freight ' + credits(m.cost) + '.' : ''}
              </p>
              {m.heldCauseId?<p data-testid="freight-regional-hold" data-source-id={m.heldCauseId} className="rounded-lg border border-[#D79A58]/55 text-[#F4D18C] p-2 text-xs"><strong>{heldCause}</strong>{m.heldSinceYear!==undefined?' · Held since '+formatGalacticYear(m.heldSinceYear):''}. The paid shipment remains in transit. A restricted route delays actual delivery; no second dispatch fee is charged. Review the route and continue normally until passage is lawful.</p>:<p>Check delivery after the next year. A real receipt appears only when the shipment settles; restrictions can delay passage.</p>}
              <button className="tw-primary" onClick={close}>
                Return to game
              </button>
            </>
          ) : q ? (
            <>
              <small>
                From {current} · {credits(s.credits)} available
              </small>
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
                      ? 'Fixed delivery net · +11 supply'
                      : k === 'open'
                        ? 'Estimated net · Can lose money · +11 supply'
                        : 'Guild-funded cargo and transport (0 cr) · +23 supply · +6 morale'}
                  </span>
                </button>
              ))}
              <p className="tw-note">
                {risk
                  ? 'The market at delivery sets the payout. Your delivery can lower prices; regional restrictions can delay settlement.'
                  : `Pays ${credits(q[mode])} on completed delivery. Route restrictions can delay settlement.`}{' '}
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
  if (props.crisisId && !open) return null;
  return (
    <>
      <button className="tw-banner" data-testid="trade-winds" data-wf-launch="trade-winds" onClick={() => setOpen(true)}>
        <ChartNoAxesCombined size={24} />
        <div>
          <b>Trade Winds</b>
          <span>
            {activeFreightManifest(s,c)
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
