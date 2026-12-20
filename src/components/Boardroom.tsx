import React, { useEffect, useRef, useState } from 'react';
import { Building2, ChevronDown, ChevronRight, X, TriangleAlert } from 'lucide-react';
import { activateWorld, climates, industries } from '../engine/livingWorld';
import {
  boardAlert,
  exposedFirm,
  branchNet,
  directors,
  office,
  products,
  statement,
  tender,
  urgent,
} from '../engine/companies';
import { cash } from '../engine/boardActions';
import { worldMenu } from '../engine/worldActions';
import { liveMarkets, localEconomy } from '../engine/regions';
import { formatGalacticYear } from '../engine/engine';
import { useCollapsiblePreference } from '../hooks/useCollapsiblePreference';
import type { CharacterState, GameCatalog } from '../engine/types';
import type { ExpansionCommitFn } from './ExpansionPanels';
import { Investments, Property, Results, Supply } from './Tycoon';
import { supplyRisk } from '../engine/tycoon';
import './boardroom.css';

type Props = { state: CharacterState; catalog: GameCatalog; commit: ExpansionCommitFn };
const tabs = ['Office', 'Supply', 'Sites', 'Team', 'Bids', 'Books'];
const signed = (n: number) => (n > 0 ? '+' : '') + cash(n || 0);
const confirmIds = ['sell', 'rebuild', 'liquidate', 'share', 'partners', 'merge', 'dismiss', 'build-', 'source', 'unload'];

function Skyline() {
  return (
    <svg
      aria-hidden="true"
      className="br-city"
      viewBox="0 0 200 90"
      preserveAspectRatio="xMaxYMax slice"
    >
      <circle fill="#efd196" cx="158" cy="38" r="24" />
      <path d="M95 64 Q160 13 204 32" stroke="#ffe2a9" strokeWidth=".7" fill="none" />
      {Array.from({ length: 25 }, (_, i) => {
        const h = 20 + ((i * 17) % 28) + (i % 7 === 0 ? 22 : 0),
          x = i * 8,
          y = 90 - h;
        return (
          <g key={i} transform={`translate(${x},${y})`}>
            <path fill={i % 2 ? '#1a3146' : '#0e2134'} d={`M0 ${h}V4L7 0V${h}Z`} />
            <path d="M4 3V-5" stroke="#254658" strokeWidth=".9" />
            <path
              d={`M3 6v${h - 9}`}
              stroke={i % 3 ? '#77ccc5' : '#eac07e'}
              opacity=".7"
              strokeWidth="2"
              strokeDasharray="1.4 3.5"
            />
          </g>
        );
      })}
    </svg>
  );
}

function Office({ state: s, catalog: c, commit, close }: Props & { close: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const w = s.world!;
  const first = w.firms.find(urgent) ?? exposedFirm(s) ?? w.firms[0];
  const [kind, select] = useState(first?.kind ?? -1);
  const [tab, go] = useState('Office');
  const [port, choose] = useState('');
  const [price, bid] = useState(1500);
  const [term, duration] = useState<1 | 3>(1);
  const [name, rename] = useState('');
  const [msg, note] = useState('');
  const [confirm, ask] = useState('');
  const [summaryOpen, toggleSummaryOpen] = useCollapsiblePreference('boardroom_summary_card', true);
  const [historyOpen, toggleHistoryOpen] = useCollapsiblePreference('boardroom_books_history', true);
  const familyHeirs = s.relationships.filter((r) => r.alive !== false && (r.isChild || r.married));
  const f = w.firms.find((v) => v.kind === kind);
  const b = f && office(s, c, f);
  const climate = climates[w.climate];
  const books = f && statement(f, w, climate.demand, localEconomy(s, c).business, s);
  const deal = f && b && tender(s, f, b, term);
  const hubs = liveMarkets(s, c).regions.filter(
    (r) => r.name !== b?.hq.region && !b?.branches.some((p) => p.region === r.name),
  );
  const selected = hubs.find((r) => r.port === port) ?? hubs[0];
  const menu = worldMenu(s, c, 'Work', undefined, {
    name,
    kind,
    term,
    price,
    port: selected?.port ?? '',
  });
  const chief = directors[b?.chief ?? -1];
  const problem = f && urgent(f);
  const risk = b && supplyRisk(s, w, b.hq).reason;
  const available = menu.options.filter((a) => a.group === 'Start a business');
  useEffect(() => {
    const d = ref.current!;
    d.showModal();
    return () => d.close();
  }, []);
  useEffect(() => {
    ref.current?.scrollTo(0, 0);
    ask('');
  }, [kind, tab]);
  function change(next: number) {
    select(next);
    rename('');
    choose('');
    bid(1500);
    duration(1);
    go('Office');
    note('');
    ask('');
  }
  function execute(id: string) {
    if (confirm !== id && confirmIds.some((x) => id.startsWith(x))) {
      ask(id);
      return;
    }
    const result = menu.perform(id);
    ask('');
    if (result.success) {
      if (id.startsWith('firm')) change(Number(id.slice(4)));
      if (id === 'sell' || id === 'liquidate') change(result.state.world!.firms[0]?.kind ?? -1);
      commit(result.state, result.message, 'confirm');
    }
    note(result.message);
  }
  function action(id: string) {
    const a = menu.options.find((v) => v.id === id);
    if (!a) return null;
    const cost = [
      a.ap && !s.sandboxRules?.unlimitedActions ? a.ap + ' AP' : '',
      a.cost ? cash(a.cost) : '',
    ]
      .filter(Boolean)
      .join(' · ');
    return (
      <div key={id} className="br-choice">
        <button disabled={!!a.locked} data-testid={'br-' + id} onClick={() => execute(id)}>
          <span>
            <b>{a.label}</b>
            {a.hint && <small>{a.hint}</small>}
          </span>
          <span>
            {confirm === id ? 'Confirm' : cost || 'Free'}
            {a.locked && <small>{a.locked}</small>}
          </span>
        </button>
        {confirm === id && <button onClick={() => ask('')}>Cancel</button>}
      </div>
    );
  }
  return (
    <dialog
      ref={ref}
      data-testid="br-room"
      aria-label="Boardroom"
      className="br-room"
      onKeyDown={(e) => e.stopPropagation()}
      onCancel={close}
    >
      <header>
        <div>
          <strong>Tycoon · Boardroom</strong>
          <small>
            {cash(s.credits)} · {s.sandboxRules?.unlimitedActions ? 'Unlimited' : s.actionsRemaining} AP
            · Age {s.age}
          </small>
        </div>
        <button aria-label="Close Boardroom" data-testid="br-close" onClick={close}>
          <X size={20} />
        </button>
      </header>
      <div className="br-page">
        {w.firms.length > 0 && (
          <select
            aria-label="Select company"
            data-testid="br-company"
            value={kind}
            onChange={(e) => change(Number(e.target.value))}
          >
            {w.firms.map((v) => (
              <option key={v.kind} value={v.kind}>
                {v.board?.name ?? industries[v.kind]}
                {urgent(v) ? ' · ' + urgent(v) : ''}
              </option>
            ))}
            {available.length > 0 && <option value="-1">＋ Start a company</option>}
          </select>
        )}
        {msg && (
          <p role="status" className="br-result">
            {msg}
          </p>
        )}
        {f && b && books && deal ? (
          <>
            {tab === 'Office' ? <>
            <button
              type="button"
              className="dp-subcollapse"
              data-testid="br-summary-collapse"
              aria-expanded={summaryOpen}
              onClick={toggleSummaryOpen}
            >
              <span>{b.name} · Projected {signed(books.net)}/yr</span>
              <ChevronDown size={16} className={summaryOpen ? 'dp-rot' : ''} aria-hidden="true" />
            </button>
            {summaryOpen && (
              <>
                <div className="br-sky">
                  <Skyline />
                  <div>
                    <small>
                      {b.hq.name} · {climate.name}
                    </small>
                    <strong style={{ color: books.net < 0 ? '#ffab93' : '#7ee8c8' }}>
                      {signed(books.net)}
                    </strong>
                    <small>Projected annual cash flow</small>
                  </div>
                </div>
                <div className="br-stats">
                  {[
                    f.staff + ' staff',
                    f.sites === 1 ? '1 site' : f.sites + ' sites',
                    b.branches.length === 1 ? '1 branch' : b.branches.length + ' branches',
                    'Gen ' + b.generation,
                  ].map((x) => (
                    <span key={x}>{x}</span>
                  ))}
                </div>
              </>
            )}
            </> : <div className="br-flex br-forecast">
              <small>Annual cash flow</small>
              <b data-testid="br-forecast">{signed(books.net)}</b>
            </div>}
            {problem && (
              <section className="br-alert">
                <h3>{problem}</h3>
                <p>
                  {b.offer
                    ? b.offer.name +
                      ' is trying to take control. Investments are frozen until you decide.'
                    : b.losses >= 2
                      ? 'Two consecutive losses. Trading and payroll are suspended until you choose a rescue plan or close.'
                      : 'Workers have stopped production. Advance a year without settling to take a loss' +
                        (b.contract?.penalty
                          ? ' and pay a ' + cash(b.contract.penalty) + ' penalty.'
                          : '.')}
                </p>
                {[
                  'settle' + kind,
                  'partners',
                  'rescue',
                  'rebuild',
                  'liquidate',
                  'defend',
                  'share',
                  'sell',
                ].map(action)}
              </section>
            )}
            <nav>
              {tabs.map((t) => (
                <button
                  key={t}
                  onClick={() => {
                    go(t);
                    note('');
                  }}
                  aria-pressed={tab === t}
                  data-testid={'br-' + t}
                >
                  {t}
                </button>
              ))}
            </nav>
            {tab === 'Supply' && (
              <Supply key={kind} s={s} b={b} f={f} action={action} books={books} />
            )}
            {tab === 'Office' && (
              <>
                <button className="br-flex br-shortcut" onClick={() => go('Supply')}>
                  <span><b>{risk || 'Supply desk'}</b><small>
                    {books.yard.disruption ? 'At risk · ' + cash(books.yard.disruption) + ' this year'
                      : b.yard?.dispatch ? 'Shipment scheduled · ' + cash(books.yard.freight)
                      : b.yard?.lots.length ? b.yard.lots.length + ' in reserve' : 'Order stock or transfer cargo'}
                  </small></span>
                  <ChevronRight size={18} />
                </button>
                <h3>{industries[kind]}</h3>
                <p>
                  Founded by {b.founder} · {b.hq.region}.{' '}
                  {b.cooperative ? 'Employees share 15% of profits and veto hostile bids.' : ''}
                </p>
                {!problem && (
                  <>
                    <input
                      data-testid="br-name"
                      aria-label="Company name"
                      maxLength={36}
                      placeholder={b.name}
                      value={name}
                      onChange={(e) => rename(e.target.value)}
                    />
                    {action('rename')}
                    <h3>Production</h3>
                    <p>
                      {f.product ? products[kind] + ' Mk ' + f.product : 'Standard service'} · Pick one
                      investment per year across hiring, product development, acquisitions, construction and
                      subsidiaries.
                    </p>
                    {action('hire' + kind)}
                    {action('design' + kind)}
                    {action('merge' + kind)}
                    {f.product === 4 && f.sites === 4 && f.staff === 8 && (
                      <small>Production fully developed</small>
                    )}
                  </>
                )}
                <h3>Succession</h3>
                <p>
                  {b.trust
                    ? 'Protected by a family trust.'
                    : 'Your heir inherits the business. A contested will can cost the family its newest company.'}{' '}
                  {familyHeirs.length > 0
                    ? `Family beneficiaries on file: ${familyHeirs.map((r) => r.name).slice(0, 3).join(', ')}.`
                    : 'No spouse or children on file yet.'}
                </p>
                {action('trust')}
              </>
            )}
            {tab === 'Team' && (
              <>
                <h3>{f.staff} of 8 employees</h3>
                <p>
                  {chief
                    ? chief.name + ' · ' + chief.job + ' · ' + chief.benefit
                    : 'Choose one executive. Hiring an executive is separate from the yearly investment.'}
                </p>
                {action('hire' + kind)}
                {[0, 1, 2].map((i) => action('chief' + i))}
                {action('dismiss')}
              </>
            )}
            {tab === 'Bids' && (
              <>
                <small>Government orders · {b.wins} fulfilled</small>
                {b.contract ? (
                  <>
                    <h3>{b.contract.task}</h3>
                    <p>
                      {cash(b.contract.price)} per year · {b.contract.remaining}{' '}
                      {b.contract.remaining === 1 ? 'delivery' : 'deliveries'} left. A strike at year
                      end cancels the order.{' '}
                      {b.contract.penalty ? 'Penalty · ' + cash(b.contract.penalty) : 'Penalty waived.'}
                    </p>
                  </>
                ) : (
                  !problem && (
                    <>
                      <h3>{deal.task}</h3>
                      <p>
                        {deal.agency} · Short orders pay a premium. More staff, better products and past
                        deliveries raise your bargaining power.
                      </p>
                      <div className="br-term">
                        {([1, 3] as const).map((n) => (
                          <button
                            key={n}
                            data-testid={'br-term' + n}
                            onClick={() => duration(n)}
                            aria-pressed={term === n}
                          >
                            {n} year{n === 1 ? '' : 's'}
                          </button>
                        ))}
                      </div>
                      <label>
                        Your price · {cash(price)} per year
                        <input
                          type="range"
                          aria-label="Price per year"
                          min={800}
                          max={3600}
                          step={100}
                          value={price}
                          onChange={(e) => bid(+e.target.value)}
                        />
                      </label>
                      {price > deal.limit ? (
                        <button
                          className="br-counter"
                          data-testid="br-counter"
                          onClick={() => bid(deal.limit)}
                        >
                          Match counteroffer · {cash(deal.limit)}/yr
                        </button>
                      ) : (
                        <>
                          <p>
                            Accepted · {cash(price * term)} total. A missed delivery cancels the order.{' '}
                            {price <= deal.waivedAt
                              ? 'Penalty waived.'
                              : 'Penalty · ' + cash(price / 2) + '.'}
                            {deal.waivedAt >= 800 &&
                              price > deal.waivedAt &&
                              ' Bid ' + cash(deal.waivedAt) + ' or less to waive the penalty.'}
                          </p>
                          {action('sign')}
                        </>
                      )}
                    </>
                  )
                )}
              </>
            )}
            {tab === 'Sites' && (
              <>
                <h3>{b.hq.name} headquarters</h3>
                <p>
                  {f.sites} production {f.sites === 1 ? 'site' : 'sites'} ·{' '}
                  {b.acquired.length
                    ? 'Acquired ' + b.acquired.join(', ')
                    : 'Buy competitors in Office to expand production.'}
                </p>
                <Property b={b} action={action} />
                <h3>Personal land</h3>
                <p>Build on your current world. Land stays with you when you sell a company.</p>
                {action('land') ?? <small>City fully developed</small>}
                <h3>Subsidiaries · {b.branches.length}/3</h3>
                {b.branches.map((p) => (
                  <div className="br-line" key={p.id}>
                    <span>{p.name}</span>
                    <b>{signed(branchNet(s, p, climate.demand))}/yr</b>
                  </div>
                ))}
                {selected && !problem && b.branches.length < 3 && (
                  <>
                    <p>
                      One branch per outside region. Trade Winds deliveries improve local docks and
                      lower opening costs.
                    </p>
                    <select
                      data-testid="br-port"
                      aria-label="Branch location"
                      value={selected.port}
                      onChange={(e) => choose(e.target.value)}
                    >
                      {hubs.map((r) => (
                        <option key={r.port} value={r.port}>
                          {r.name} · Docks {r.docks}/4
                        </option>
                      ))}
                    </select>
                    {action('branch')}
                  </>
                )}
              </>
            )}
            {tab === 'Books' && (
              <>
                <h3>Next annual statement</h3>
                {Object.entries({
                  Sales: books.sales,
                  Payroll: -books.payroll,
                  'Branch net': books.subsidiaries,
                  Government: books.government,
                  'Crate receipts': books.yard.freight,
                  'Worker rent': books.yard.rent,
                  'Supply disruption': -books.yard.disruption,
                  'Employee share': -books.sharing,
                  'Net cash flow': books.net,
                }).map(([key, n]) => (
                  <div className="br-line" key={key}>
                    <span>{key}</span>
                    <b>{signed(n)}</b>
                  </div>
                ))}
                <p>
                  Crates and investments are paid up front and never deducted twice. Two losing years in a row
                  suspend trading.
                </p>
                <Investments s={s} c={c} commit={commit} />
                <Results board={b} />
                <button
                  type="button"
                  className="dp-subcollapse"
                  data-testid="br-history-collapse"
                  aria-expanded={historyOpen}
                  onClick={toggleHistoryOpen}
                >
                  <span>Previous results · {b.history.length}</span>
                  <ChevronDown size={16} className={historyOpen ? 'dp-rot' : ''} aria-hidden="true" />
                </button>
                {historyOpen && (
                  <>
                    {!b.history.length && <p>Advance one year to close your first accounts.</p>}
                    {b.history.map((h) => (
                      <div key={h.year}>
                        <div className="br-line">
                          <span>{formatGalacticYear(h.year)}</span>
                          <b>{signed(h.net)}</b>
                        </div>
                        <p>{h.message}</p>
                      </div>
                    ))}
                  </>
                )}
              </>
            )}
          </>
        ) : (
          <>
            <div className="br-sky">
              <Skyline />
              <div>
                <small>
                  {c.planets.find((p) => p.id === s.currentPlanetId)?.name ?? s.homeworld} · Founders
                </small>
                <strong>Start a company</strong>
              </div>
            </div>
            <p>
              Found a company at age 18. Choose your industry. Each company starts with one employee at your current location.
              Invest once per year and collect profits when you age up.
            </p>
            <Investments s={s} c={c} commit={commit} />
            {available.map((a) => action(a.id))}
          </>
        )}
      </div>
    </dialog>
  );
}

export function Boardroom({ state: s, catalog, commit }: Props) {
  const [open, set] = useState(false);
  if (!s.alive || s.prison) return null;
  const exposed = exposedFirm(s)?.board;
  const alert = boardAlert(s) ?? (exposed ? 'Supply shortage at ' + exposed.hq.name : undefined);
  const firms = s.world?.firms.length ?? 0;
  return (
    <>
      <button
        disabled={
          !!(
            s.frontier?.pendingTransit ||
            s.pendingPromotionOffer ||
            s.pendingEventId ||
            s.pendingCareerMilestoneId ||
            s.pendingTransitionId ||
            s.electionState?.pendingResolution ||
            s.worldStory?.pendingArrival
          )
        }
        className="br-launch"
        data-testid="boardroom"
        onClick={() => {
          if (!s.world) commit(activateWorld(s), 'Living Galaxy enabled.', 'confirm');
          set(true);
        }}
      >
        {alert ? <TriangleAlert size={22} /> : <Building2 size={22} />}
        <span>
          <b>Tycoon · Boardroom</b>
          <small>
            {alert ??
              (!s.world
                ? 'Enable Living Galaxy to manage companies'
                : firms
                  ? firms + ' owned · Manage your companies'
                  : 'Start a company from age 18')}
          </small>
        </span>
        <ChevronRight size={18} />
      </button>
      {open && s.world && (
        <Office state={s} catalog={catalog} commit={commit} close={() => set(false)} />
      )}
    </>
  );
}
