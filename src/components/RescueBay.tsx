import { isOutOfActions } from '../engine/actionPoints';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  BatteryCharging,
  Check,
  CircleHelp,
  Crosshair,
  Fuel,
  LifeBuoy,
  Lock,
  Orbit,
  Radio,
  RotateCcw,
  Undo2,
  Waypoints,
  X,
  Zap,
} from 'lucide-react';
import {
  available,
  benefit,
  blank,
  calls,
  flightBoard,
  missions,
  paidFor,
  recommended,
  rescue,
  rescued,
  sectors,
  total,
  unlocked,
  type Order,
  type Rescue,
} from '../engine/lastLight';
import {
  count,
  daily,
  dayKey,
  options,
  readDaily,
  replay,
  ships,
  solve,
  square,
  storm,
  TRACTOR,
  updateDaily,
  writeDaily,
  type Hull,
  type Board,
} from '../engine/rescueFlight';
import { playDatapadTone } from '../engine/sound';
import { Ship, Rock } from './RescueArt';
import { FactionCrestSvg } from './FactionAndRankSvg';
import type { RescueProps } from './LastLight';
import './rescue.css';

const numbers = ['I', 'II', 'III', '✦'];
const no = (n: number) => String(n + 1).padStart(2, '0');
function Hangar({
  game,
  r,
  index,
  select,
  hull,
  choose,
  send,
}: {
  game: RescueProps;
  r: Rescue;
  index: number;
  select: (n: number) => void;
  hull: Hull;
  choose: (n: Hull) => void;
  send: (o: Order) => void;
}) {
  const s = game.state,
    sector = Math.floor(index / 4),
    m = missions[index],
    cost = !paidFor(r, index) && !s.sandboxRules?.unlimitedActions;
  const faction = game.catalog.factions.find((f) => f.id === s.factionId);
  const era = game.catalog.eras.find((e) => e.id === s.eraId);
  const [page, setPage] = useState(sector);
  useEffect(() => {
    setPage(sector);
  }, [sector]);
  const complete = !!r.book[11];
  return (
    <>
      <div className="ll-splash">
        <small>
          {era?.shortName} · {s.homeworld}
        </small>
        <h2>Last Light</h2>
        <p>{calls[s.eraId] ?? 'A convoy is missing.'}</p>
      </div>
      <div className="ll-pad">
        <div className="ll-row">
          <span className="ll-crest">
            <FactionCrestSvg size={27} factionId={s.factionId} />{' '}
            {faction?.shortName ?? 'Independent'}
          </span>
          <b>
            {total(r)} / {unlocked(r, 12) ? 39 : 36} rescued
          </b>
        </div>
        {r.book[3] !== 0 && !r.ledger && (
          <div className="ll-choice">
            <small>Kessel · Choose once</small>
            <h3>The Hutt bargain</h3>
            <p>
              A Hutt offers credits for the docking codes in the prisoner ledger. The crew wants the
              names erased.
            </p>
            <button onClick={() => send({ kind: 'ledger', choice: 'wipe' })} data-testid="ll-wipe">
              Erase it · +6 morale · −6 heat{s.forceSensitive ? ' · +6 light' : ''}
            </button>
            <button onClick={() => send({ kind: 'ledger', choice: 'deal' })} data-testid="ll-deal">
              Sell codes · +600 cr · +12 heat{s.forceSensitive ? ' · +6 dark' : ''}
            </button>
          </div>
        )}
        {r.book[7] !== 0 && !r.refit && (
          <div className="ll-choice">
            <small>Mon Cala · Choose once</small>
            <h3>One berth left</h3>
            <p>The shipyards can refit your rescue squadron. How should they use the space?</p>
            <button onClick={() => send({ kind: 'refit', choice: 'tank' })} data-testid="ll-tank">
              Reserve cell · +1 fuel per flight
            </button>
            <button onClick={() => send({ kind: 'refit', choice: 'bacta' })} data-testid="ll-bacta">
              Bacta ward · +1 morale per new rescue
            </button>
          </div>
        )}
        {complete && !r.ending && (
          <div className="ll-choice">
            <small>Final transmission · Choose once</small>
            <h3>Who gets the safe route?</h3>
            <p>
              A pilot from {s.homeworld} asks you to broadcast the coordinates. Your faction wants
              to keep them secret.
            </p>
            <button
              onClick={() => send({ kind: 'decide', choice: 'fleet' })}
              data-testid="ll-fleet"
            >
              Assign escorts · +10 reputation
            </button>
            <button onClick={() => send({ kind: 'decide', choice: 'open' })} data-testid="ll-open">
              Tell the HoloNet · +12 morale
            </button>
          </div>
        )}
        {r.ending && (
          <p className="ll-wire">
            {r.ending === 'fleet'
              ? 'Faction escorts guard the route.'
              : 'The whole galaxy can hear the beacon.'}{' '}
            {r.book[12] === 7 ? 'Even the last ship made it home.' : ''}
          </p>
        )}
        <nav className="ll-pages" aria-label="Campaign chapters">
          {sectors.map((_, i) => (
            <button
              key={i}
              aria-label={i === 3 ? 'Secret chapter' : 'Chapter ' + (i + 1)}
              aria-pressed={i === page}
              data-testid={'ll-sector-' + i}
              onClick={() => {
                setPage(i);
                if (unlocked(r, i * 4)) select(i * 4);
                playDatapadTone('nav');
              }}
            >
              {numbers[i]}{' '}
              {i === 3 && !unlocked(r, 12) ? (
                <Lock size={13} />
              ) : (
                <span>
                  {rescued(r, i)}/{i === 3 ? 3 : 12}
                </span>
              )}
            </button>
          ))}
        </nav>
        <h3>{sectors[page][0]}</h3>
        <p className="ll-muted">
          {page < 3 && benefit(s, page)
            ? '✓ Active · ' + sectors[page][1].split(' · ')[1]
            : sectors[page][1]}
        </p>
        <div className="ll-ports">
          {missions.slice(page * 4, page * 4 + 4).map((v, j) => {
            const i = page * 4 + j,
              can = unlocked(r, i);
            return (
              <button
                key={i}
                data-testid={'ll-level-' + i}
                disabled={!can}
                aria-pressed={index === i}
                onClick={() => {
                  select(i);
                  playDatapadTone('nav');
                }}
              >
                <b>
                  {can ? no(i) : <Lock size={13} />} {can || i !== 12 ? v.world : 'Unknown'}
                </b>
                <span aria-label={count(r.book[i]) + ' of 3 rescued'}>
                  {[0, 1, 2].map((k) => (
                    <i key={k} data-lit={!!(r.book[i] & (1 << k))} />
                  ))}
                </span>
              </button>
            );
          })}
        </div>
        {page !== sector ? (
          <button className="ll-main" onClick={() => setPage(sector)}>
            Return to {m.world}
          </button>
        ) : (
          <>
            <div className="ll-brief">
              <small>
                Flight {no(index)} · {m.name}
              </small>
              <p>{m.story}</p>
              {r.book[index] === 7 && <p className="ll-good">{m.after}</p>}
              {r.records[index] > 0 && <span>Best full rescue · {r.records[index]} actions</span>}
            </div>
            <div className="ll-ships" aria-label="Pick a ship">
              {ships.map((ship, i) => (
                <button
                  key={ship.name}
                  aria-pressed={i === hull}
                  data-testid={'ll-hull-' + i}
                  disabled={!available(r, i as Hull)}
                  onClick={() => {
                    choose(i as Hull);
                    playDatapadTone('tap');
                  }}
                >
                  <Ship hull={i as Hull} />
                  <b>{ship.name}</b>
                  <span>
                    {available(r, i as Hull) ? ship.skill : 'After flight 0' + (i === 1 ? 1 : 4)}
                  </span>
                </button>
              ))}
            </div>
            <p className="ll-muted">
              {ships[hull].tip}{' '}
              {r.refit === 'tank'
                ? 'Reserve cell · +1 fuel'
                : r.refit === 'bacta'
                  ? 'Bacta ward · +1 morale per new rescue'
                  : ''}
            </p>
            <button
              data-testid="ll-launch"
              className="ll-main"
              disabled={cost && isOutOfActions(s)}
              onClick={() => send({ kind: 'launch', index, hull })}
            >
              {cost && isOutOfActions(s) ? (
                'Need 1 action next year'
              ) : (
                <>
                  Launch · {cost ? '1 AP for chapter' : 'Free'} <ArrowRight size={17} />
                </>
              )}
            </button>
            <p className="ll-foot">
              Pilot by remote. Each new rescue pays 40 cr. Retries are free.
            </p>
          </>
        )}
      </div>
    </>
  );
}

function Flight({
  board: b,
  hull: h,
  path,
  move,
  undo,
  restart,
  leave,
  dock,
  index,
  prior,
  challenge,
}: {
  board: Board;
  hull: Hull;
  path: number[];
  move: (i: number) => void;
  undo: () => void;
  restart: () => void;
  leave: () => void;
  dock?: () => void;
  index?: number;
  prior: number;
  challenge?: { day: string; par: number; best: number; streak: number };
}) {
  const [tip, setTip] = useState(''),
    [target, mark] = useState<number>(),
    [ask, confirm] = useState(false),
    [help, show] = useState(false);
  const m = index === undefined ? undefined : missions[index];
  const history = replay(b, h, path)!;
  const p = history.at(-1)!,
    prev = history.at(-2);
  const legal = options(b, h, p),
    end = p.pos === b.exit,
    won = p.mask === 7;
  const who = m?.people ?? ['Vera · courier', 'Hedo · navigator', 'Ral · mechanic'];
  const fresh = who.filter((_, i) => p.mask & ~(prev?.mask ?? 0) & (1 << i));
  const entered = path.at(-1);
  const heading =
    entered == null || entered === TRACTOR || !prev
      ? 0
      : entered === prev.pos + 1 || entered === prev.pos + 2
        ? 90
        : entered === prev.pos - 1 || entered === prev.pos - 2
          ? -90
          : entered > prev.pos
            ? 180
            : 0;
  const clear = () => {
    mark(undefined);
    setTip('');
    confirm(false);
  };
  const go = (t: number) => {
    if (!legal.has(t)) return;
    clear();
    move(t);
  };
  const hint = () => {
    const full = solve(b, h, p),
      next = full ?? solve(b, h, p, 0);
    if (!next) {
      mark(undefined);
      setTip('No route home from here. Undo a move or restart.');
      return;
    }
    const to = next[0];
    mark(to);
    setTip(
      (full ? 'All three can make it. ' : 'For a partial rescue, ') +
        (to === TRACTOR ? 'use Tractor.' : 'go to ' + square(to) + '.'),
    );
  };
  const banner =
    !legal.size && !end
      ? 'No moves left. Undo or restart for free.'
      : fresh.length
        ? 'Aboard · ' + fresh.map((n) => n.split(' · ')[0]).join(' & ')
        : prev && !prev.tank && p.tank
          ? 'Fuel cell collected · +3'
          : entered !== undefined && b.cells[entered] === '@'
            ? 'Hyperspace link · emerged at ' + square(p.pos)
            : won
              ? 'Everyone aboard. Fly to the green beacon.'
              : 'Tap a lit square. Collect orange pods, then reach the green beacon.';
  useEffect(() => {
    const keys = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (ask) {
        if (e.key === 'Escape') {
          e.preventDefault();
          e.stopPropagation();
          confirm(false);
        }
        return;
      }
      const delta: Record<string, number> = {
        ArrowUp: -5,
        ArrowLeft: -1,
        ArrowRight: 1,
        ArrowDown: 5,
      };
      if (e.key in delta) {
        e.preventDefault();
        e.stopPropagation();
        const to = p.pos + delta[e.key] * (e.shiftKey ? 2 : 1);
        if (to >= 0 && to < TRACTOR) go(to);
        return;
      }
      const k = e.key.toLowerCase();
      if ((k === 'z' || e.key === 'Backspace') && path.length > 0) {
        e.preventDefault();
        e.stopPropagation();
        clear();
        undo();
      } else if ((k === 't' || e.key === ' ') && legal.has(TRACTOR)) {
        e.preventDefault();
        e.stopPropagation();
        go(TRACTOR);
      } else if (k === 'r' && path.length > 0) {
        e.preventDefault();
        e.stopPropagation();
        clear();
        restart();
      } else if (k === 'h' && !end) {
        e.preventDefault();
        e.stopPropagation();
        hint();
      }
    };
    window.addEventListener('keydown', keys, true);
    return () => window.removeEventListener('keydown', keys, true);
  });
  return (
    <div className="ll-pad ll-fly">
      <div className="ll-row">
        <div>
          <small>
            {m ? 'Flight ' + no(index!) + ' · ' + m.world : 'Daily · ' + challenge!.day + ' UTC'}
          </small>
          <h3>{m?.name ?? 'Outer Rim patrol'}</h3>
        </div>
        <button
          aria-label="Flight instructions"
          aria-expanded={help}
          onClick={() => show(!help)}
          data-testid="ll-help"
        >
          <CircleHelp size={19} />
        </button>
      </div>
      {help && (
        <div className="ll-guide">
          <p>
            Tap a neighbor or use the arrow keys. Each move costs 1 fuel. Orange pods board
            automatically. Asteroids block travel.
          </p>
          <p>
            Green cells give +3 fuel once. Violet spirals are linked. A red bolt costs 2 extra fuel.
            The small number on a violet bolt counts moves until the next surge.
          </p>
          <p>
            {ships[h].tip}
            {h === 1 ? ' Tap a dashed square or hold Shift with an arrow.' : ''}
          </p>
          <p>
            {challenge
              ? 'Get all three to the beacon. The score counts every move and ability on your final route. Daily records stay on this device.'
              : 'Bring one or more pods to the beacon to advance. Each new name earns 40 cr once. Return for missed pods on later flights.'}
          </p>
          <button onClick={() => show(false)}>Got it</button>
        </div>
      )}
      <div className="ll-hud">
        <b>
          <Fuel size={15} />
          {p.fuel} fuel
        </b>
        <b>
          <LifeBuoy size={16} />
          {count(p.mask)} / 3
        </b>
        <b>{challenge ? path.length + ' • par ' + challenge.par : path.length + ' moves'}</b>
      </div>
      <div
        className="ll-space"
        data-testid="ll-space"
        data-arrived={end}
        aria-label="Rescue sector"
      >
        <div className="ll-jump" aria-hidden="true">
          {Array.from({ length: 24 }, (_, i) => (
            <i
              key={i}
              style={{
                transform: 'rotate(' + i * 137 + 'deg) translateY(-' + (42 + (i % 4) * 18) + '%)',
              }}
            />
          ))}
        </div>
        <svg className="ll-track" viewBox="0 0 100 100" aria-hidden="true">
          {history.slice(1).map((to, i) => {
            if (path[i] === TRACTOR) return null;
            const from = history[i].pos,
              t = path[i];
            return (
              <line
                key={i}
                x1={(from % 5) * 20 + 10}
                y1={Math.floor(from / 5) * 20 + 10}
                x2={(t % 5) * 20 + 10}
                y2={Math.floor(t / 5) * 20 + 10}
                stroke="#90e8ff"
                opacity=".62"
                strokeWidth=".65"
                strokeDasharray="1 1.4"
              />
            );
          })}
        </svg>
        {Array.from(b.cells, (c, i) => {
          const pod = b.pods.indexOf(i),
            aboard = pod >= 0 && !!(p.mask & (1 << pod)),
            rush = storm(c, p.moves);
          const cloud = ['0', '1', '2'].includes(c);
          const leap = legal.get(i)?.used && !p.used;
          const label =
            c === '#'
              ? 'Asteroid'
              : c === 'p'
                ? who[pod] + (aboard ? ' aboard' : ' distress pod')
                : c === 'E'
                  ? 'Beacon'
                  : c === '@'
                    ? 'Hyperlink'
                    : c === '+' && !p.tank
                      ? 'Refuel'
                      : cloud
                        ? rush
                          ? 'Ion surge, costs 3'
                          : 'Ion cloud'
                        : 'Open space';
          return (
            <button
              key={i}
              data-testid={'ll-cell-' + i}
              data-tip={target === i}
              className={leap ? 'leap' : ''}
              aria-label={
                square(i) + ' ' + label + (i === p.pos ? ' current position' : leap ? ' vault' : '')
              }
              disabled={!legal.has(i)}
              onClick={() => go(i)}
            >
              {c === '#' ? (
                <Rock />
              ) : c === 'p' && !aboard ? (
                <span className="ll-pod">
                  <LifeBuoy />
                  {!!(prior & (1 << pod)) && <Check size={12} />}
                </span>
              ) : c === 'E' ? (
                <span className="ll-exit">
                  <Crosshair />
                  <em>EXIT</em>
                </span>
              ) : c === '+' && !p.tank ? (
                <BatteryCharging className="ll-good" />
              ) : c === '@' ? (
                <Orbit className="ll-gate" />
              ) : cloud ? (
                <span className={rush ? 'll-red' : 'll-gate'}>
                  <Zap />
                  <em>{rush ? '+2' : (Number(c) - (p.moves % 3) + 3) % 3}</em>
                </span>
              ) : aboard ? (
                <Check className="ll-done" />
              ) : (
                <i />
              )}
            </button>
          );
        })}
        {fresh.length > 0 && (
          <i
            className="ll-pickup"
            key={path.length}
            aria-hidden="true"
            style={{ left: (p.pos % 5) * 20 + '%', top: Math.floor(p.pos / 5) * 20 + '%' }}
          />
        )}
        <div
          className="ll-pilot"
          style={{
            transform: 'translate(' + (p.pos % 5) * 100 + '%,' + Math.floor(p.pos / 5) * 100 + '%)',
          }}
        >
          <div style={{ transform: 'rotate(' + heading + 'deg)' }}>
            <Ship hull={h} />
          </div>
        </div>
      </div>
      <div className="ll-names">
        {who.map((n, i) => (
          <span key={i} data-on={!!(p.mask & (1 << i))}>
            {p.mask & (1 << i) ? '✓ ' : prior & (1 << i) ? '☆ ' : ''}
            {n.split(' · ')[0]}
          </span>
        ))}
      </div>
      {!end && (
        <p className="ll-wire" role="status">
          {tip || banner}
        </p>
      )}
      {end ? (
        <div className="ll-choice" role="status">
          <h3>{won ? 'All hands safe' : count(p.mask) + ' of 3 aboard'}</h3>
          {challenge ? (
            <p>
              {won
                ? 'Best full rescue · ' +
                  challenge.best +
                  ' actions · ' +
                  challenge.streak +
                  ' day streak'
                : 'Get all three in one flight to record a win.'}
            </p>
          ) : (
            <p>
              {(prior | p.mask) === 7
                ? m!.after
                : 'Undelivered pods stay on the chart for another flight.'}
            </p>
          )}
          {dock ? (
            <button data-testid="ll-dock" className="ll-main" onClick={dock}>
              Dock · +{40 * count(p.mask & ~prior)} cr
            </button>
          ) : (
            <button data-testid="ll-finish" className="ll-main" onClick={leave}>
              Return to title
            </button>
          )}
        </div>
      ) : (
        <>
          {h === 2 && (
            <button
              className="ll-beam"
              data-testid="ll-tractor"
              data-tip={target === TRACTOR}
              disabled={!legal.has(TRACTOR)}
              onClick={() => go(TRACTOR)}
            >
              {p.used ? 'Tractor used' : 'Tractor · Pull adjacent pods'}
            </button>
          )}
          {h === 1 && !p.used && !challenge && (
            <p className="ll-foot">Vault once by tapping a dashed square.</p>
          )}
          <div className="ll-key">
            <span>
              <LifeBuoy size={14} />
              Pod
            </span>
            <span>
              <Crosshair size={14} />
              Exit
            </span>
            {b.cells.includes('+') && (
              <span>
                <BatteryCharging size={15} />
                +3
              </span>
            )}
            {b.cells.includes('@') && (
              <span>
                <Orbit size={14} />
                Link
              </span>
            )}
            {/[012]/.test(b.cells) && (
              <span>
                <Zap size={13} />
                Surge
              </span>
            )}
          </div>
        </>
      )}
      <div className="ll-tools">
        <button
          disabled={!path.length}
          onClick={() => {
            clear();
            undo();
          }}
          data-testid="ll-undo"
        >
          <Undo2 size={15} /> Undo
        </button>
        <button
          disabled={!path.length}
          onClick={() => {
            clear();
            restart();
          }}
          data-testid="ll-reset"
        >
          <RotateCcw size={15} /> Retry
        </button>
        <button disabled={end} onClick={hint} data-testid="ll-hint">
          <Waypoints size={15} /> Hint
        </button>
      </div>
      {ask ? (
        <div className="ll-tools">
          <button onClick={() => confirm(false)}>Keep flying</button>
          <button onClick={leave} data-testid="ll-drop">
            Discard route
          </button>
        </div>
      ) : (
        !challenge && (
          <button
            className="ll-back"
            onClick={() => (path.length ? confirm(true) : leave())}
            data-testid="ll-back"
          >
            Return to hangar
          </button>
        )
      )}
      {challenge && (
        <p className="ll-foot">
          {ships[h].name} · {ships[h].tip}{' '}
          {challenge.best
            ? 'Best today · ' + challenge.best + ' actions'
            : 'Full rescue wins the daily flight.'}
        </p>
      )}
    </div>
  );
}

function DailyFlight({ close }: { close: () => void }) {
  const [day] = useState(() => dayKey());
  const { board, hull, par } = useMemo(() => daily(day), [day]);
  const [log, setLog] = useState(() => readDaily(day, board, hull));
  const [saved, setSaved] = useState(true);
  const run = (path: number[]) => {
    const history = replay(board, hull, path);
    if (!history) return;
    const p = history.at(-1)!;
    const next = updateDaily(log, path, p, board);
    setSaved(writeDaily(next));
    setLog(next);
    playDatapadTone(
      p.pos === board.exit && p.mask === 7
        ? 'victory'
        : p.mask !== (history.at(-2)?.mask ?? 0)
          ? 'confirm'
          : 'tap',
    );
  };
  return (
    <>
      {!saved && (
        <p className="ll-wire">
          Playing without storage. Reopen after midnight UTC for the next flight.
        </p>
      )}
      <Flight
        board={board}
        hull={hull}
        path={log.path}
        move={(i) => run([...log.path, i])}
        prior={0}
        undo={() => run(log.path.slice(0, -1))}
        restart={() => run([])}
        leave={close}
        challenge={{ ...log, par }}
      />
    </>
  );
}
function Campaign({ game }: { game: RescueProps }) {
  const r = game.state.lastLight ?? blank(),
    a = r.active;
  const [index, select] = useState(() => recommended(r)),
    [hull, choose] = useState<Hull>(a?.hull ?? 0);
  const [report, setReport] = useState('');
  function send(o: Order) {
    const next = rescue(game.state, o);
    if (next === game.state) return;
    let msg = '';
    const n = next.lastLight!;
    if (o.kind === 'dock' && a) {
      const i = a.index,
        sec = Math.floor(i / 4);
      const perks =
        sec < 3 && benefit(next, sec) && !benefit(game.state, sec)
          ? ' · ' + sectors[sec][1].split(' · ')[1]
          : '';
      const gainedIntellect =
        n.book[i] === 7 && r.book[i] !== 7 && game.state.stats.intellect < 100
          ? ' · +1 intellect'
          : '';
      msg =
        missions[i].world +
        ' · ' +
        count(n.book[i]) +
        '/3 home · +' +
        (total(n) - total(r)) * 40 +
        ' cr' +
        gainedIntellect +
        perks;
      if (!r.book[0] && n.book[0]) msg += ' · Kite unlocked';
      if (!r.book[3] && n.book[3]) msg += ' · Moth unlocked';
      if (total(n) === 36 && total(r) < 36) msg += ' · Hidden signal found';
      select(recommended(n));
    }
    if (o.kind === 'refit' || o.kind === 'ledger' || o.kind === 'decide')
      msg = next.chronicle[0].body;
    setReport(msg);
    const flight = n.active;
    const history =
      flight && o.kind === 'fly'
        ? replay(flightBoard(n, flight.index), flight.hull, flight.path)
        : null;
    const pickup = history && history.at(-1)?.mask !== history.at(-2)?.mask;
    game.commit(
      next,
      msg,
      o.kind === 'dock' || o.kind === 'decide'
        ? 'victory'
        : o.kind === 'launch'
          ? 'hyperspace'
          : pickup
            ? 'confirm'
            : 'tap',
    );
  }
  return a ? (
    <Flight
      board={flightBoard(r, a.index)}
      hull={a.hull}
      path={a.path}
      index={a.index}
      prior={r.book[a.index]}
      move={(to) => send({ kind: 'fly', to })}
      undo={() => send({ kind: 'undo' })}
      restart={() => send({ kind: 'reset' })}
      leave={() => send({ kind: 'leave' })}
      dock={() => send({ kind: 'dock' })}
    />
  ) : (
    <>
      {report && (
        <p role="status" className="ll-report">
          {report}
        </p>
      )}
      <Hangar
        game={game}
        r={r}
        index={index}
        select={select}
        hull={hull}
        choose={choose}
        send={send}
      />
    </>
  );
}
export default function RescueBay({ game, close }: { game?: RescueProps; close: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = dialog.current!;
    d.showModal();
    return () => d.close();
  }, []);
  const active = !!game?.state.lastLight?.active;
  useEffect(() => {
    dialog.current?.querySelector('.ll-body')?.scrollTo(0, 0);
  }, [active]);
  return (
    <dialog
      ref={dialog}
      className="ll-bay"
      aria-label="Last Light"
      data-testid="ll-bay"
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onKeyDown={(e) => {
        if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key))
          e.stopPropagation();
      }}
      onTouchStart={(e) => e.stopPropagation()}
    >
      <header>
        <span>
          <Radio size={16} /> {game ? 'Last Light' : 'Daily flight'}
        </span>
        <button aria-label="Close Last Light" onClick={close} data-testid="ll-close">
          {active ? 'Resume later' : ''}
          <X size={19} />
        </button>
      </header>
      <div className="ll-body">
        {game ? <Campaign game={game} /> : <DailyFlight close={close} />}
      </div>
    </dialog>
  );
}
