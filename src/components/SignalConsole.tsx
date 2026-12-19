import {
  useContext,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
} from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowDownToLine,
  BatteryCharging,
  Bot,
  Box,
  Check,
  ChevronRight,
  CircleDot,
  Disc3,
  HeartPulse,
  Lock,
  RadioTower,
  Route,
  TriangleAlert,
  X,
  Zap,
} from 'lucide-react';
import {
  deploy,
  ending,
  epilogues,
  inspect,
  launchSignal,
  loaner,
  moveSignal,
  perk,
  reward,
  routeHome,
  settleSignal,
  signalLock,
  step,
  wrecks,
  type Choice,
  type Flight,
  type Report,
} from '../engine/ghostSignal';
import { flightBlocked } from '../engine/afterlight';
import { playDatapadTone } from '../engine/sound';
import { readSafeJson, writeSafeJson } from '../engine/safeStorage';
import type { SignalProps } from './GhostSignal';
import { DirectoryContext } from './wayfinding';

const sprites = {
  D: [ArrowDownToLine, 'Dock', '#5ef3eb'],
  '+': [HeartPulse, 'Pod', '#ff90c4'],
  F: [Disc3, 'Recorder', '#c3a6ff'],
  $: [Box, 'Cargo', '#ffca73'],
  R: [RadioTower, 'Relay', '#63d4ff'],
  '|': [Lock, 'Gate', '#98b5d7'],
  '~': [Zap, 'Arc', '#ff765e'],
  '*': [BatteryCharging, 'Cell', '#b4f994'],
  '.': [CircleDot, 'Passage', '#7f8ab0'],
  '#': [X, 'Wall', '#647999'],
} as const;
type Tile = keyof typeof sprites;
function icon(tile: Tile, size = 21) {
  const [Icon, , color] = sprites[tile];
  return <Icon size={size} color={color} aria-hidden />;
}
const haul = ({ saved, cargo }: { saved: number; cargo: number }) =>
  saved + (saved === 1 ? ' pod' : ' pods') + ' · ' + cargo + (cargo === 1 ? ' crate' : ' crates');
const format = (v: number) => v.toLocaleString() + ' cr';
const bestKey = (site: number) => 'ghost-signal.1.' + site;
function best(site: number) {
  const value = readSafeJson<number>(bestKey(site), 0);
  return Number.isSafeInteger(value) && value > 0 ? value : 0;
}

// Hand-built hulls share an orbit but have different spines, engines and deck profiles.
function WreckArt({ site }: { site: number }) {
  const w = wrecks[site];
  const hull = [
    'M76 75L125 45 172 48 205 67 312 79 330 94 264 108 161 110 117 132 74 117Z',
    'M63 60H186L205 74H306L326 94 301 113H212L183 131H65Z',
    'M74 54L116 34 176 49 184 73 255 66 306 42H327L303 85 263 95 304 110 326 147H301L251 120 178 114 146 138H84Z',
  ][site];
  return (
    <div className="gs-art">
      <svg viewBox="0 0 400 180" aria-hidden="true">
        <g transform={'rotate(' + [-13, 9, -9][site] + ' 200 92)'}>
          <path
            d={hull}
            transform="translate(-3 9)"
            fill="#070f24"
            stroke="#515d80"
            strokeWidth="2"
          />
          <path d={hull} fill="#535c81" stroke="#b1c1e1" strokeWidth="1.5" />
          {[0, 1, 2].map((i) => (
            <g key={i} transform={'translate(0 ' + i * 19 + ')'}>
              <path d="M47 64H119L146 69 123 79H47Z" fill="#18243e" stroke="#8094b1" />
              <path d="M55 66H115L128 69H55Z" fill="#879abc" />
              <path d="M47 67V77" stroke={w.color} strokeWidth="4" />
              <path d="M46 65L6 73 46 78Z" fill={w.color} opacity={i === 1 ? 0.48 : 0.12} />
            </g>
          ))}
          {site === 1 && (
            <g>
              <rect x="111" y="43" width="41" height="101" rx="8" fill="#c4d8e4" />
              <path stroke="#de7562" strokeWidth="8" d="M132 48V70M120 59H144" />
            </g>
          )}
          <path fill="#1f2a4a" stroke="#95a3bf" d="M96 79L196 70 241 80H289L301 92 269 106H119Z" />
          <path fill="#9baec9" d="M99 79L198 70 236 80 163 89Z" />
          <path d="M124 76L156 73 184 86 157 90Z" fill={w.color} />
          <path fill="#0b1733" d="M135 94H270L248 101H153Z" />
          {Array.from({ length: 15 }, (_, i) => (
            <path
              key={i}
              d={'M' + (151 + 7 * i) + ' 97h4'}
              stroke={i % 4 === 0 ? '#ffd58c' : w.color}
              opacity={i % 3 ? 0.98 : 0.38}
              strokeWidth="2"
            />
          ))}
          <path d="M203 73V35M212 71V53M215 102V132" stroke="#b2c3d5" strokeWidth="2" />
          <circle cx="203" cy="35" r="3" fill="#ff7754" />
          <circle className="gs-ping" cx="203" cy="35" r="15" fill="none" stroke={w.color} />
          <path d="M229 77l-12 12 12 3-17 17" stroke="#080d1f" strokeWidth="6" fill="none" />
          <path d="M228 77l-11 12 12 3-17 17" stroke="#fa895d" fill="none" />
        </g>
      </svg>
      <div>
        <small>
          {w.sector} · {w.kind}
        </small>
        <h2>{w.name}</h2>
      </div>
    </div>
  );
}

function Board({
  flight: f,
  move,
  recall,
  practice,
}: {
  flight: Flight;
  move: (n: number) => void;
  recall: () => void;
  practice: boolean;
}) {
  const a = inspect(f),
    home = routeHome(f);
  const [hint, trace] = useState(false);
  const [confirm, ask] = useState(false);
  useEffect(() => {
    const arrows: Record<string, number> = {
      ArrowLeft: -1,
      ArrowRight: 1,
      ArrowUp: -6,
      ArrowDown: 6,
      KeyW: -6,
      KeyS: 6,
      KeyA: -1,
      KeyD: 1,
    };
    function handle(e: KeyboardEvent) {
      if (!(e.code in arrows) || e.altKey || e.ctrlKey || e.metaKey || confirm) return;
      e.preventDefault();
      if (!e.repeat) move(a.pos + arrows[e.code]);
    }
    window.addEventListener('keydown', handle, true);
    return () => window.removeEventListener('keydown', handle, true);
  }, [a.pos, move, confirm]);
  const objective = a.stranded
    ? 'Out of reach'
    : a.record
      ? 'Return to the dock'
      : !a.ready
        ? 'Activate the relay'
        : 'Find the recorder';
  const target = a.record ? 'D' : a.ready ? 'F' : 'R';
  const previous = f.path.slice(0, -1);
  const tile = a.ship.tiles[a.pos];
  const event = previous.includes(a.pos)
    ? ''
    : (
        {
          '+': 'Pod secured',
          $: 'Cargo secured',
          '*': 'Cell +4 power',
          '~': 'Arc discharged',
          R: 'Gates open',
          F: 'Recording found',
        } as Record<string, string>
      )[tile];
  return (
    <section className="gs-console" data-testid="gs-board">
      <div className="gs-readout">
        <strong>{a.ship.name}</strong>
        <span>
          {f.pilot} · {practice ? 'Drill' : 'Campaign'}
        </span>
      </div>
      <div className="gs-meters">
        <b className={a.power < home.cost ? 'gs-danger' : ''}>
          {icon('*')}
          {a.power} power
        </b>
        <b>
          {icon('+')}
          {a.saved}/{a.ship.tiles.split('+').length - 1}
        </b>
        <b>
          {icon('$')}
          {a.cargo}/{a.ship.tiles.split('$').length - 1}
        </b>
        <b>
          {icon('F')}
          {Number(a.record)}/1
        </b>
      </div>
      <div className="gs-deck">
        <div className="gs-grid">
          {[...a.ship.tiles].map((raw, i) => {
            const locked = !a.ready && (raw === '|' || raw === 'F');
            const taken = a.seen.has(i) && raw !== 'D';
            const tile = (taken || (raw === '|' && a.ready) ? '.' : raw) as Tile;
            const active = i === a.pos,
              can = a.moves.includes(i);
            const x = i % 6,
              y = Math.floor(i / 6);
            return raw === '#' ? (
              <div className="gs-wall" key={i} />
            ) : (
              <button
                type="button"
                key={i}
                data-testid={'gs-tile-' + i}
                style={{ '--tile': sprites[tile][2] } as CSSProperties}
                className={[
                  'gs-room',
                  active ? 'gs-current' : '',
                  taken ? 'gs-seen' : '',
                  hint && home.path.includes(i) ? 'gs-route' : '',
                  tile === target ? 'gs-target' : '',
                ].join(' ')}
                disabled={!can || confirm}
                onClick={() => move(i)}
                aria-label={
                  String.fromCharCode(65 + x) +
                  (y + 1) +
                  ' ' +
                  (active ? 'Droid' : sprites[tile][1]) +
                  (locked ? ' locked' : can ? ' · ' + a.cost(i) + ' power' : '')
                }
              >
                {active ? (
                  <Bot size={30} />
                ) : tile !== '.' ? (
                  icon(tile, 25)
                ) : taken ? (
                  <i />
                ) : (
                  <span className="gs-rivet" />
                )}
                {locked && raw === 'F' && <Lock size={12} className="gs-lock" />}
              </button>
            );
          })}
          <svg className="gs-trace" viewBox="0 0 600 600" aria-hidden="true">
            <polyline
              points={(hint ? [a.pos, ...home.path] : f.path)
                .map((n) => 50 + (n % 6) * 100 + ',' + (50 + Math.floor(n / 6) * 100))
                .join(' ')}
              fill="none"
              stroke={hint ? '#83fff1' : '#90b2e8'}
              strokeWidth={hint ? 5 : 3}
              strokeDasharray="7 9"
              opacity={hint ? 0.9 : 0.45}
            />
          </svg>
        </div>
      </div>
      <div className="gs-instruments">
        <div aria-live="polite">
          <strong className="gs-objective">
            {a.stranded ? <TriangleAlert /> : icon(target, 24)} {objective}
          </strong>
          <p>
            {a.stranded
              ? practice
                ? 'Restart the drill to try another route.'
                : 'Recall your droid and retry next year. The haul stays aboard.'
              : (event ? event + ' · ' : '') + 'Tap a lit neighbor to move.'}
          </p>
        </div>
        <div className="gs-readout">
          <button
            title="Estimated cost excludes unused battery pickups"
            aria-pressed={hint}
            onClick={() => trace(!hint)}
          >
            <Route size={16} />
            {hint ? 'Hide route' : 'Trace home'}
          </button>
          <span className={a.power < home.cost ? 'gs-danger' : ''}>
            {a.power < home.cost ? 'Low · ' : ''}Dock · {home.cost} power
          </span>
        </div>
        <p>
          Move one room at a time for 1 power. Arcs and cells work once. Bring the recorder back to
          the dock.
        </p>
        <div className="gs-key">
          {(
            [
              'D',
              'F',
              '+',
              '$',
              '*',
              '~',
              ...(a.ship.tiles.includes('R') ? ['R', '|'] : []),
            ] as Tile[]
          ).map((t) => (
            <span key={t}>
              {icon(t, 18)}
              {t === '~' ? 'Arc −' + f.arc : t === '*' ? 'Cell +4' : sprites[t][1]}
            </span>
          ))}
        </div>
        {confirm ? (
          <div className="gs-confirm">
            <p>
              {practice
                ? 'Restart this drill?'
                : 'Leave the haul behind? Your droid returns safely. Retry next year.'}
            </p>
            <div className="gs-row">
              <button onClick={() => ask(false)}>Cancel</button>
              <button onClick={recall} data-testid="gs-confirm">
                Confirm recall
              </button>
            </div>
          </div>
        ) : (
          <button className="gs-recall" onClick={() => ask(true)}>
            {practice ? 'Restart drill' : 'Recall droid'}
          </button>
        )}
        {!practice && <small>Saved after every move</small>}
      </div>
    </section>
  );
}

export default function SignalConsole({
  state: s,
  commit,
  close,
  full,
  startCareer,
}: SignalProps & { close: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const workshop = useContext(DirectoryContext).find((d) => d.id === 'jump-workshop' && !d.locked);
  const reports = s?.signal?.reports ?? [];
  const [selected, select] = useState(Math.min(2, reports.length));
  const [unit, setUnit] = useState(
    () => s?.customDroids?.find((d) => d.lastTaskYear !== s.currentYear)?.id ?? '',
  );
  const [drill, setDrill] = useState<Flight>();
  const [result, setResult] = useState<Report>();
  const [record, setRecord] = useState(false);
  const active = s?.signal?.flight ?? drill;
  const site = active?.site ?? result?.site ?? selected;
  const ship = wrecks[site];
  const history = reports[site];
  const droid = s?.customDroids?.find((d) => d.id === unit);
  const lock = s ? signalLock(s) : undefined;
  const done = active && inspect(active).complete;
  const blocked = s && flightBlocked(s);
  const finale = ending(reports);
  const mode = blocked ? 'blocked' : active ? (done ? 'tape' : 'board') : result ? 'score' : 'menu';
  useLayoutEffect(() => {
    const el = ref.current!,
      before = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    el.showModal();
    return () => {
      el.close();
      document.body.style.overflow = before;
    };
  }, []);
  useLayoutEffect(() => {
    ref.current!.scrollTop = 0;
    ref.current!.focus();
  }, [mode]);
  function launch() {
    if (s && commit) {
      const next = launchSignal(s, unit || undefined);
      if (next !== s) commit(next, '', 'hyperspace');
    } else if (!s) {
      playDatapadTone('hyperspace');
      setResult(undefined);
      setDrill(deploy(site));
    }
  }
  function recall() {
    if (s && commit) commit(settleSignal(s, 'recall'), '', 'nav');
    else launch();
  }
  function move(n: number) {
    if (!active) return;
    const next = step(active, n);
    if (next === active) return;
    const tile = ship.tiles[n];
    const tone = active.path.includes(n)
      ? 'tap'
      : tile === '~'
        ? 'hazard'
        : tile === '.'
          ? 'tap'
          : 'confirm';
    if (s && commit) commit(moveSignal(s, n), '', tone);
    else {
      playDatapadTone(tone);
      setDrill(next);
    }
  }
  function finish(choice: Choice) {
    if (!active || !done) return;
    const report = reward(active, choice);
    if (s && commit) {
      const next = settleSignal(s, choice);
      if (next === s) return;
      commit(next, '', 'victory');
    } else {
      setRecord(report.score > best(site) && writeSafeJson(bestKey(site), report.score));
      setDrill(undefined);
      playDatapadTone('victory');
    }
    setResult(report);
  }
  return createPortal(
    <dialog
      className="gs"
      ref={ref}
      data-testid="gs-dialog"
      data-no-swipe="true"
      aria-label="Ghost Signal"
      style={
        {
          '--beam': ship.color,
          '--gs-art': 'url(' + new URL('./art/orbit.webp', document.baseURI).href + ')',
        } as CSSProperties
      }
      onPointerDown={(e) => e.stopPropagation()}
      onTouchStart={(e) => e.stopPropagation()}
      onKeyDown={(e) => e.stopPropagation()}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
    >
      <header>
        <span>
          <RadioTower size={18} /> Ghost Signal
        </span>
        <small>{s ? 'Campaign' : 'Practice'}</small>
        <button onClick={close} aria-label="Close Ghost Signal">
          <X size={19} />
        </button>
      </header>
      {blocked ? (
        <section className="gs-stack">
          <p>Resolve your pending decision or leave detention to continue.</p>
          <button onClick={close}>Return to life</button>
        </section>
      ) : active && !done ? (
        <Board flight={active} move={move} recall={recall} practice={!s} />
      ) : (
        <>
          <WreckArt site={site} />
          <section className="gs-stack">
            {active ? (
              <>
                <small>Recovered transmission · 0{site + 1}</small>
                <blockquote>{ship.tape}</blockquote>
                <p>
                  {haul(inspect(active))} · {inspect(active).power} power left
                </p>
                {s ? (
                  ship.choices.map((label, i) => (
                    <button
                      key={i}
                      data-testid={'gs-choice-' + i}
                      className={i === 0 ? 'gs-go' : ''}
                      onClick={() => finish(i as Choice)}
                    >
                      {label}
                      <span>
                        {format(reward(active, i as Choice).credits)}
                        {i === 0 ? ' + morale' : ''}
                      </span>
                    </button>
                  ))
                ) : (
                  <button className="gs-go" data-testid="gs-score" onClick={() => finish(0)}>
                    Score drill
                  </button>
                )}
              </>
            ) : result ? (
              <div className="gs-stack gs-report" data-testid="gs-result">
                <small>
                  <Check size={18} />{' '}
                  {s ? 'Flight recorded' : record ? 'New local best' : 'Drill complete'}
                </small>
                <h2>
                  {s ? (finale ?? 'Back at the dock') : result.score.toLocaleString() + ' points'}
                </h2>
                <strong>
                  {haul(result)} · {result.power} power left
                </strong>
                {s ? (
                  <>
                    <p>{ship.consequences[result.choice]}</p>
                    <strong>
                      +{format(result.credits)}
                      {result.choice === 0 ? ' · Morale boost' : ''}
                    </strong>
                    {result.marked && (
                      <strong>{result.pilot} earned a rescue mark · +75 cr/year</strong>
                    )}
                    {finale && <blockquote>{epilogues[finale]}</blockquote>}
                    <p>
                      {finale
                        ? reports.reduce((v, r) => v + r.saved, 0) +
                          ' of 8 pods rescued across the convoy.'
                        : 'Age up to follow the next transmission.'}
                    </p>
                  </>
                ) : (
                  <p>
                    1,000 for the recording · 500 per pod · 250 per crate · 25 per spare power.
                    Practice does not affect saves.
                  </p>
                )}
                <button
                  className="gs-go"
                  onClick={() => {
                    select(s ? Math.min(2, reports.length) : site);
                    setResult(undefined);
                  }}
                >
                  {s ? 'View convoy log' : 'Choose a wreck'}
                </button>
                <button onClick={s ? close : launch}>{s ? 'Return to life' : 'Retry drill'}</button>
              </div>
            ) : (
              <>
                <div className="gs-tabs">
                  {wrecks.map((w, i) => (
                    <button
                      key={i}
                      aria-pressed={site === i}
                      data-testid={'gs-ship-' + i}
                      disabled={!!s && i > reports.length}
                      onClick={() => select(i)}
                    >
                      <small>
                        {reports[i] ? (
                          <Check size={13} />
                        ) : s && i > reports.length ? (
                          <Lock size={12} />
                        ) : null}{' '}
                        0{i + 1}
                      </small>
                      {w.name}
                    </button>
                  ))}
                </div>
                {finale && (
                  <strong>
                    {finale} · {reports.reduce((v, r) => v + r.saved, 0)}/8 pods
                  </strong>
                )}
                {history ? (
                  <>
                    <small>Convoy log · {history.pilot}</small>
                    <blockquote>{ship.tape}</blockquote>
                    <p>{ship.consequences[history.choice]}</p>
                    {finale && site === 2 && <p>{epilogues[finale]}</p>}
                    <strong>
                      {haul(history)} · {format(history.credits)}
                    </strong>
                    <button onClick={close}>Return to life</button>
                  </>
                ) : (
                  <>
                    <p>{ship.call}</p>
                    <div className="gs-readout">
                      <strong>
                        {deploy(site, droid).power} power · {ship.tiles.split('+').length - 1} pods
                      </strong>
                      <span>
                        {s ? 'Base ' + format(900 + 400 * site) : 'Best ' + (best(site) || '—')}
                      </span>
                    </div>
                    {s ? (
                      <>
                        <div className="gs-readout">
                          <small>Choose droid</small>
                          {workshop && (
                            <button
                              onClick={() => {
                                close();
                                workshop.action();
                              }}
                            >
                              Workshop <ChevronRight size={15} />
                            </button>
                          )}
                        </div>
                        <div className="gs-units">
                          <button aria-pressed={!unit} onClick={() => setUnit('')}>
                            <Bot size={18} />
                            {loaner}
                            <span>Free loaner</span>
                          </button>
                          {s.customDroids?.map((d) => (
                            <button
                              key={d.id}
                              disabled={d.lastTaskYear === s.currentYear}
                              aria-pressed={unit === d.id}
                              onClick={() => setUnit(d.id)}
                            >
                              <Bot size={18} />
                              {d.designation}
                              <span>
                                {d.lastTaskYear === s.currentYear ? 'Already assigned' : perk(d)}
                              </span>
                            </button>
                          ))}
                        </div>
                        <small>
                          {format(deploy(site, droid).rescue)} per pod ·{' '}
                          {format(deploy(site, droid).cargo)} per crate
                        </small>
                        <p>
                          {lock ??
                            (droid
                              ? 'One flight per year. Uses the droid’s annual task. Return with a pod and the recorder to earn +75 cr/year.'
                              : 'One flight per year. Pip leaves workshop assignments available. Closing saves your position.')}
                        </p>
                        <button
                          data-testid="gs-live"
                          className="gs-go"
                          disabled={!!lock || (!!droid && droid.lastTaskYear === s.currentYear)}
                          onClick={launch}
                        >
                          Launch {droid?.designation ?? loaner}
                          {s.sandboxRules?.unlimitedActions ? '' : ' · 1 AP'}
                        </button>
                      </>
                    ) : (
                      <>
                        <p>
                          Pick up the purple recorder and return to the cyan dock. Rescue pods and
                          collect cargo along the way.
                        </p>
                        <button className="gs-go" data-testid="gs-play" onClick={launch}>
                          Practice with {loaner} <ChevronRight size={18} />
                        </button>
                        <button
                          disabled={full}
                          onClick={() => {
                            close();
                            startCareer?.();
                          }}
                          data-testid="gs-career"
                        >
                          {full ? 'All saves full' : 'Start salvage career'}
                        </button>
                        <small>
                          {full
                            ? 'Practice stays available'
                            : 'Empty slot · Vega Orin with Mote · 2,200 cr'}
                        </small>
                      </>
                    )}
                  </>
                )}
              </>
            )}
          </section>
        </>
      )}
    </dialog>,
    document.body,
  );
}
