import { useContext, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ChevronRight, Orbit, X, Users, Boxes, Wheat, Check, ArrowRight } from 'lucide-react';
import { Station, type HavenProps } from './Starhaven';
import {
  arrivals,
  bays,
  links,
  grants,
  partners,
  port,
  dockIncome,
  honors,
  layout,
  options,
  resolveArrival,
  restoreStation,
  stationLock,
  type Station as Save,
} from '../engine/starhaven';
import { readSafeJson, writeSafeJson } from '../engine/safeStorage';
import { playDatapadTone } from '../engine/sound';
import { DirectoryContext } from './wayfinding';

const practiceKey = 'starhaven.sim.1';
const bestKey = 'starhaven.best.1';
const fresh = (): Save => ({ turns: [], founder: 'Simulation' });
const sections = ['Dock', 'Convoy', 'Partners'] as const;
function loadBest() {
  const best = readSafeJson(bestKey, 0);
  return Number.isSafeInteger(best) && best > 0 && best <= 60 ? best : 0;
}
export default function StarhavenDock({
  state: s,
  commit,
  close,
  full,
  startCareer,
}: HavenProps & { close: () => void }) {
  const submitButton = useRef<HTMLButtonElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const directory = useContext(DirectoryContext);
  const [sim, setSim] = useState(
    () => restoreStation(readSafeJson<Save | undefined>(practiceKey, undefined)) ?? fresh(),
  );
  const [best, setBest] = useState(loadBest);
  const [stored, saveOk] = useState(true);
  const [welcome, start] = useState(!s);
  const [page, show] = useState<(typeof sections)[number]>('Dock');
  const [berth, setBerth] = useState<number>();
  const [build, setBuild] = useState(-1);
  const [choice, setChoice] = useState<number>();
  const [receipt, report] = useState(false);
  const [reset, ask] = useState(false);
  const save = s ? s.station : sim;
  const p = port(save, s ? grants(s) : 0);
  const index = p.records.length;
  const current = arrivals[index];
  const last = p.records.at(-1);
  const waiting = !!s && last?.turn.year === s.currentYear;
  const home = welcome || receipt || waiting || !current;
  const logview = page !== 'Dock';
  const canPlan = !home && !logview;
  const free = p.grid.indexOf(-1);
  const slot = canPlan ? (berth ?? free) : undefined;
  const responses = options(p, build, slot ?? 0);
  const selected = choice != null ? responses[choice] : undefined;
  const grid = canPlan && responses.length ? responses[0].grid : p.grid;
  const benefits = layout(grid);
  const picked = slot != null ? grid[slot] : -1;
  const lock = s && stationLock(s);
  const blocked = lock || !selected || selected.lock;
  const income = dockIncome(p);
  useLayoutEffect(() => {
    const el = dialog.current!;
    const old = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    el.showModal();
    return () => {
      el.close();
      document.body.style.overflow = old;
    };
  }, []);
  useLayoutEffect(() => {
    dialog.current!.scrollTop = 0;
    dialog.current!.focus();
  }, [page, home, welcome, index]);
  useLayoutEffect(() => {
    if (choice != null && canPlan) submitButton.current?.scrollIntoView({ block: 'nearest' });
  }, [choice, canPlan]);
  function clear() {
    setChoice(undefined);
    setBerth(undefined);
    setBuild(-1);
    ask(false);
  }
  function simulate(next: Save) {
    setSim(next);
    saveOk(writeSafeJson(practiceKey, next));
    if (next.turns.length === 6) {
      const n = port(next).rescued;
      if (n > best) {
        setBest(n);
        writeSafeJson(bestKey, n);
      }
    }
  }
  function submit() {
    if (choice == null || slot == null || blocked || !canPlan) return;
    const decision = { slot, bay: build, choice };
    if (s && commit) {
      const next = resolveArrival(s, decision);
      if (next === s) return;
      commit(next, '', index === 5 ? 'victory' : 'confirm');
    } else if (!s) {
      simulate({ ...sim, turns: [...sim.turns, { ...decision, grants: 0, year: index + 1 }] });
      playDatapadTone(index === 5 ? 'victory' : 'confirm');
    } else return;
    clear();
    report(true);
  }
  function place(i: number) {
    setBerth(i);
    setChoice(undefined);
    if (p.grid[i] >= 0) setBuild(-1);
  }
  function plan(i: number) {
    if (slot != null && p.grid[slot] >= 0) setBerth(free);
    setBuild(i);
    setChoice(undefined);
  }
  return createPortal(
    <dialog
      className={canPlan ? 'sh sh-planning' : 'sh'}
      ref={dialog}
      aria-label="Starhaven"
      data-testid="sh-dialog"
      data-no-swipe="true"
      onPointerDown={(e) => e.stopPropagation()}
      onTouchStart={(e) => e.stopPropagation()}
      onKeyDown={(e) => e.stopPropagation()}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
    >
      <header>
        <strong>
          <Orbit size={19} /> Starhaven
        </strong>
        <small>{s ? 'Station command' : welcome ? '4.8' : 'Simulation'}</small>
        <button aria-label="Close Starhaven" onClick={close}>
          <X size={18} />
        </button>
      </header>
      <div className="sh-body">
        <aside>
          <Station system={s?.currentPlanetId}
            grid={welcome && !index ? [3, 0, 1, 4, 5, 2] : grid}
            slot={slot}
            select={canPlan ? place : undefined}
          />
          {!welcome && (
            <div className="sh-strip">
              <span>
                <Users size={17} />
                {p.rescued}/60
              </span>
              <span>
                <Boxes size={17} />
                {p.alloy} alloy
              </span>
              <span>
                <Wheat size={17} />
                {p.food} food
              </span>
              <span>{income} cr/yr</span>
            </div>
          )}
          {!welcome && (
            <nav aria-label="Starhaven pages">
              {sections.map((tab) => (
                <button
                  key={tab}
                  onClick={() => {
                    show(tab);
                    ask(false);
                  }}
                  aria-pressed={page === tab}
                >
                  {tab}
                </button>
              ))}
            </nav>
          )}
        </aside>
        <section className="sh-content">
          {welcome ? (
            <>
              <small>Six arrivals · One solar storm</small>
              <h2>Shelter the convoy</h2>
              <p>
                Sixty people are looking for a safe port. Build a ring of six modules, link
                neighbors and decide how to help each ship.
              </p>
              <button data-testid="sh-sim" className="sh-primary" onClick={() => start(false)}>
                {index === 6
                  ? 'View simulation results'
                  : index
                    ? 'Resume simulation · ' + index + '/6'
                    : 'Free simulation'}{' '}
                <ArrowRight size={18} />
              </button>
              <p>
                Play all six arrivals now.{' '}
                {best ? 'Personal best · ' + best + '/60.' : 'Progress stays on this device.'}
              </p>
              <button
                data-testid="sh-career"
                disabled={full}
                onClick={() => {
                  close();
                  startCareer?.();
                }}
              >
                {full ? 'All save slots full' : 'Start station career'}
                <ChevronRight size={18} />
              </button>
              <p>
                {full
                  ? 'Play in an existing life under Chronicle → Adventures.'
                  : 'Start in an empty slot as Sera Tann, age 20. Welcome one ship per year and pass the station to your heir.'}
              </p>
            </>
          ) : page === 'Convoy' ? (
            <>
              <small>
                {s ? 'Founded by ' + (save?.founder ?? s.name) : 'Practice log'} · {index}/6
              </small>
              <h2>Flight schedule</h2>
              <p>Each ship carries ten people. Skipping a year keeps the same ship in line.</p>
              {arrivals.map((v, i) => {
                const r = p.records[i];
                return (
                  <article key={i} className="sh-ledger">
                    <div className="sh-line">
                      <b>
                        {i + 1} · {v.ship}
                      </b>
                      <span>{r ? r.saved + '/10' : bays[v.need].name}</span>
                    </div>
                    <p>{r ? r.action + ' · +' + r.pay + ' cr' : v.crew + ' · ' + v.action}</p>
                    {r?.saved === 10 && <p>{v.echo}</p>}
                  </article>
                );
              })}
              <p>
                Each resident pays 5 cr/year. Each active link adds 50 cr/year and the Bazaar adds
                100. Income carries over with the station.
              </p>
              {!s && <button onClick={() => ask(true)}>Reset simulation</button>}
            </>
          ) : page === 'Partners' ? (
            <>
              <small>Engineering</small>
              <h2>Link neighbors</h2>
              <p>
                Place each pair side by side, including across berths 6 and 1. Gold lines show
                connected pairs. Bonuses apply immediately and on later arrivals.
              </p>
              {[0, 2, 4].map((k, i) => (
                <div className="sh-line" key={k}>
                  <b>
                    {bays[k].name} + {bays[k + 1].name}
                  </b>
                  <span>
                    {layout(p.grid).pairs[i] ? '✓ ' : ''}
                    {links[i]}
                  </span>
                </div>
              ))}
              <small>Campaign supplies</small>
              <p>
                Complete these goals in the same life for a one-time delivery. The simulation uses
                base supplies only.
              </p>
              {partners.map((v, i) => {
                const link = directory.find((d) => d.id === 'jump-' + v.key && !d.locked);
                const earned = p.grants & (1 << i);
                return (
                  <button
                    key={i}
                    className="sh-link"
                    disabled={!s || !link || !!earned || !current}
                    onClick={() => {
                      close();
                      link?.action();
                    }}
                  >
                    <span>
                      {v.label}
                      <em>{v.goal}</em>
                    </span>
                    <b>{earned ? 'Received' : v.bonus}</b>
                  </button>
                );
              })}
            </>
          ) : home && last ? (
            <>
              <small>
                {current
                  ? 'Arrival ' + index + ' of 6 · ' + arrivals[index - 1].ship
                  : 'The storm has passed'}
              </small>
              <h2>{current ? last.saved + ' people sheltered' : honors(p.rescued)}</h2>
              <p data-testid="sh-receipt">
                {last.action} · {last.saved}/10 rescued · +{last.pay} cr
              </p>
              <blockquote>
                {!current
                  ? p.rescued === 60
                    ? 'The storm erases the stars for a night. Sixty lights stay on in the windows.'
                    : 'The shutters lift. The survivors paint the names of the missing on the outer ring.'
                  : last.saved === 10
                    ? arrivals[index - 1].echo
                    : 'The arrivals gather at the observation window. They leave a lamp on for those still out there.'}
              </blockquote>
              <strong>
                {p.rescued} residents · {income} cr/year
              </strong>
              {current ? (
                <>
                  <p>
                    Next · {current.ship} needs the {bays[current.need].name}.
                  </p>
                  {waiting ? (
                    <button className="sh-primary" onClick={close}>
                      Return to life · Age up to continue
                    </button>
                  ) : (
                    <button
                      className="sh-primary"
                      data-testid="sh-next"
                      onClick={() => report(false)}
                    >
                      Next arrival
                      <ArrowRight size={18} />
                    </button>
                  )}
                </>
              ) : (
                <>
                  <p>
                    {s
                      ? 'Your station continues to earn income. Your heir inherits the entire ring.'
                      : 'Best simulation · ' + best + '/60 sheltered'}
                  </p>
                  <button onClick={() => show('Convoy')}>Review the convoy</button>
                  {!s && (
                    <button className="sh-primary" onClick={() => ask(true)}>
                      Play again
                    </button>
                  )}
                </>
              )}
            </>
          ) : (
            <>
              <div className="sh-line">
                <small>
                  Arrival {index + 1}/6 · {current.crew}
                </small>
                <span>{current.ship}</span>
              </div>
              <p>{current.request}</p>
              <div className="sh-line">
                <b>1 · Fit a module</b>
                <button className="sh-skip" aria-pressed={build === -1} onClick={() => plan(-1)}>
                  Skip build
                </button>
              </div>
              <div className="sh-modules">
                {bays.map((m, i) => {
                  const mounted = p.grid.includes(i);
                  return (
                    <button
                      key={i}
                      data-testid={'sh-bay-' + i}
                      aria-pressed={build === i}
                      disabled={mounted || m.cost > p.alloy}
                      onClick={() => plan(i)}
                    >
                      <b style={{ color: m.color }}>
                        {m.name}
                        {mounted ? (
                          <Check size={12} />
                        ) : (
                          <span>
                            {m.cost}
                            <Boxes size={11} />
                          </span>
                        )}
                      </b>
                      <em>{m.perk}</em>
                    </button>
                  );
                })}
              </div>
              <p className="sh-note">
                {picked === -1
                  ? 'Pick a module, then tap a + to move it.'
                  : bays[picked].name +
                    ' · ' +
                    (benefits.pairs[picked >> 1]
                      ? 'Linked · ' + links[picked >> 1]
                      : 'Place beside ' +
                        bays[bays[picked].partner].name +
                        ' for ' +
                        links[picked >> 1])}
              </p>
              <div className="sh-line">
                <b>2 · Choose a response</b>
                {selected && !selected.lock && (
                  <span>+{(p.rescued + selected.saved) * 5 + benefits.income} cr/yr total</span>
                )}
              </div>
              <div className="sh-options">
                {responses.map((o, i) => (
                  <button
                    key={i}
                    data-testid={'sh-option-' + i}
                    aria-pressed={choice === i}
                    onClick={() => setChoice(i)}
                    disabled={!!o.lock}
                  >
                    <span>
                      {o.label}
                      <em>{o.lock || 'After · ' + o.alloy + ' alloy · ' + o.food + ' food'}</em>
                    </span>
                    <b>
                      <Users size={14} />
                      {o.saved}/10
                    </b>
                  </button>
                ))}
              </div>
              {lock && <p>{lock}</p>}
              <button
                ref={submitButton}
                className="sh-primary"
                disabled={!!blocked}
                onClick={submit}
                data-testid="sh-submit"
              >
                {selected ? 'Confirm · +' + selected.pay + ' cr' : 'Confirm docking'}
                {s && !s.sandboxRules?.unlimitedActions ? ' · 1 AP' : ''}
              </button>
              <p>Totals include 1 free alloy, production and costs.</p>
            </>
          )}
          {reset && (
            <div className="sh-ask">
              <p>Clear this simulation? Your personal best stays.</p>
              <button onClick={() => ask(false)}>Cancel</button>
              <button
                onClick={() => {
                  simulate(fresh());
                  report(false);
                  show('Dock');
                  clear();
                }}
              >
                Start over
              </button>
            </div>
          )}
          {!stored && (
            <p role="status">Device storage is unavailable. Keep this window open to continue.</p>
          )}
        </section>
      </div>
    </dialog>,
    document.body,
  );
}
