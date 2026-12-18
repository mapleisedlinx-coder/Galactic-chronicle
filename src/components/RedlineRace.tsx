import { useContext, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ChevronLeft, ChevronRight, Pause, X } from 'lucide-react';
import type { RaceProps } from './Redline';
import { DirectoryContext } from './wayfinding';
import {
  finishRedline,
  paidCircuit,
  RACING_CIRCUITS_CATALOG,
  registerRedline,
} from '../engine/galacticSystems2To7';
import {
  opponents,
  rivalTime,
  drive,
  gateAt,
  grid,
  guidance,
  HZ,
  position,
  tracks,
  tune,
  validGhost,
  type Ghost,
  type Run,
  type Track,
  type Tune,
} from '../engine/redline';
import { readSafeJson, writeSafeJson } from '../engine/safeStorage';
import { playDatapadTone } from '../engine/sound';
import { createScene } from './redlineScene';

const fmt = (n: number) => n.toLocaleString() + ' cr';
const time = (n: number) => n.toFixed(2) + ' s';
type Session = { year?: number; bike: Tune; ghost?: Ghost; assist: boolean };
type Result = { run: Run; record: boolean; career?: string; league?: string };

function Preview({ track, bike }: { track: Track; bike: Tune }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    const node = ref.current!;
    const scene = createScene(node, track, true);
    const still = { ...grid(), distance: gateAt(track, 0) - 64, tick: 120 };
    const render = () => {
      scene.resize();
      scene.draw(still, bike);
    };
    render();
    const observer = new ResizeObserver(render);
    observer.observe(node);
    return () => observer.disconnect();
  }, [bike, track]);
  return <canvas className="rl-preview" aria-hidden ref={ref} />;
}

export default function RedlineRace({
  state,
  commit,
  full,
  startCareer,
  close,
}: RaceProps & { close: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const garage = useContext(DirectoryContext).find((d) => d.id === 'jump-garage' && !d.locked);
  const paid = state && paidCircuit(state);
  const [track, select] = useState(paid ?? tracks[0]);
  const [session, setSession] = useState<Session>();
  const [result, setResult] = useState<Result>();
  const [assist, setAssist] = useState(() => readSafeJson('redline.assist', true) === true);
  const [showGhost, setShowGhost] = useState(true);
  const racer = state && state.age >= 16 ? state.racingState?.ownedRacer : undefined;
  const bike = useMemo(() => tune(racer), [racer]);
  const circuit = RACING_CIRCUITS_CATALOG.find((c) => c.id === track.id)!;
  const entry = useMemo(() => state && registerRedline(state, track.id), [state, track]);
  const key =
    'redline.v1.' +
    track.id +
    '.' +
    (racer ? 'garage' : 'loan') +
    '.' +
    Object.values(bike).join('.');
  const best = useMemo(() => {
    const saved = readSafeJson<Ghost | null>(key, null);
    return validGhost(saved, track) ? saved : undefined;
  }, [key, track, result]);
  const pb = state?.racingState?.bestTimes?.[track.id];
  useLayoutEffect(() => {
    const node = dialog.current!;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    node.showModal();
    return () => {
      node.close();
      document.body.style.overflow = overflow;
    };
  }, []);
  useLayoutEffect(() => {
    dialog.current!.scrollTop = 0;
    dialog.current!.focus();
  }, [session, result]);
  function begin(live: boolean) {
    if (live) {
      if (!entry?.success || !commit || !state) return;
      if (entry.state !== state) commit(entry.state, '', 'confirm');
    }
    playDatapadTone('hyperspace');
    setSession({
      year: live ? state?.currentYear : undefined,
      bike,
      ghost: showGhost ? best : undefined,
      assist,
    });
    setResult(undefined);
  }
  function finish(run: Run) {
    const seconds = run.tick / HZ;
    const record =
      (!best || seconds < best.time) && writeSafeJson(key, { time: seconds, samples: run.samples });
    const report: Result = { run, record };
    if (session?.year != null && state && commit) {
      const settled = finishRedline(state, track.id, session.year, run);
      if (settled.success) {
        const net = settled.state.credits - state.credits - circuit.entryFee;
        report.career =
          (net >= 0 ? '+' : '') +
          fmt(net) +
          ' after entry' +
          (position(track, run) === 1 ? ' · ' + circuit.trophyName : '');
        report.league = settled.state.world?.league.last;
        commit(settled.state, '');
      } else report.career = settled.message;
    }
    playDatapadTone(position(track, run) === 1 ? 'victory' : 'confirm');
    setSession(undefined);
    setResult(report);
  }
  return createPortal(
    <dialog
      ref={dialog}
      className="rl"
      aria-label="Redline racing"
      data-no-swipe="true"
      data-testid="redline-dialog"
      onTouchStart={(e) => e.stopPropagation()}
      onPointerDown={(e) => e.stopPropagation()}
      onKeyDown={(e) => e.stopPropagation()}
      onCancel={(e) => {
        e.preventDefault();
        if (!session) close();
      }}
    >
      {session ? (
        <Cockpit {...session} track={track} finish={finish} back={() => setSession(undefined)} />
      ) : (
        <>
          <header>
            <b>REDLINE</b>
            <small>{result ? 'Classification' : 'Select circuit'}</small>
            <button aria-label="Close racing" onClick={close}>
              <X size={20} />
            </button>
          </header>
          <Preview track={track} bike={bike} />
          {result ? (
            <section className="rl-menu" data-testid="rl-result">
              <small>
                {result.career ? 'League race' : 'Practice'} · {track.name}
              </small>
              <h2>
                {
                  [
                    'Victory',
                    'Second place',
                    'Third place',
                    'Fourth place',
                    'Fifth place',
                    'Sixth place',
                  ][position(track, result.run) - 1]
                }{' '}
                · {time(result.run.tick / HZ)}
              </h2>
              <p>
                {result.run.hits}/{track.gates.length} gates · {result.run.bumps} rail hits ·{' '}
                {assist ? 'Assisted' : 'Manual'}
              </p>
              <ol className="rl-board">
                {[
                  ...opponents.map((name, i) => ({ name, seconds: rivalTime(track, i) })),
                  { name: 'You', seconds: result.run.tick / HZ },
                ]
                  .sort((a, b) => a.seconds - b.seconds || (a.name === 'You' ? -1 : 1))
                  .map(({ name, seconds }, i) => (
                    <li key={name} className={name === 'You' ? 'rl-you' : ''}>
                      <span>
                        {i + 1} · {name}
                      </span>
                      <span>{time(seconds)}</span>
                    </li>
                  ))}
              </ol>
              {result.record ? (
                <strong>New local best · Gold ghost saved</strong>
              ) : (
                best && <p>Local best · {time(best.time)}</p>
              )}
              {result.career && <strong>{result.career}</strong>}
              {result.league && <p>{result.league}</p>}
              <div className="rl-actions">
                <button onClick={() => setResult(undefined)}>Change circuit</button>
                <button className="rl-go" onClick={() => begin(false)}>
                  Practice again
                </button>
              </div>
              <button onClick={close}>Return to {state ? 'career' : 'title'}</button>
            </section>
          ) : (
            <section className="rl-menu">
              <div className="rl-courses">
                {tracks.map((t) => (
                  <button key={t.id} aria-pressed={track === t} onClick={() => select(t)}>
                    <small>
                      {t.planet}
                      {paid === t ? ' · Paid' : ''}
                    </small>
                    {t.name}
                  </button>
                ))}
              </div>
              <div className="rl-line">
                <strong>
                  {(track.length / 1000).toFixed(2)} km · {track.gates.length} gates
                </strong>
                <span>Beat {time(track.pace)}</span>
              </div>
              <p>
                {racer?.name ?? 'Loaner swoop'} · {Math.round(bike.top * 3.6)} km/h · +
                {bike.recharge}% per gate{Number.isFinite(pb) ? ' · Career best ' + time(pb!) : ''}
              </p>
              <p>
                Auto throttle. Steer through green gates to recharge. Boost on straights and brake
                to reduce drift.
              </p>
              <div className="rl-line">
                <label>
                  <input
                    type="checkbox"
                    checked={assist}
                    onChange={(e) => {
                      setAssist(e.target.checked);
                      writeSafeJson('redline.assist', e.target.checked);
                    }}
                  />
                  Steering assist
                </label>
                {best && (
                  <label>
                    <input
                      type="checkbox"
                      checked={showGhost}
                      onChange={(e) => setShowGhost(e.target.checked)}
                    />
                    Gold ghost · {time(best.time)}
                  </label>
                )}
              </div>
              {state ? (
                <>
                  <div className="rl-line">
                    <strong>League · {fmt(state.credits)}</strong>
                    {garage && (
                      <button
                        onClick={() => {
                          close();
                          garage.action();
                        }}
                      >
                        Garage ↗
                      </button>
                    )}
                  </div>
                  {state.world && (
                    <p>
                      Round {state.world.league.round + 1}/4 · {state.world.league.points[0]} points
                      · {state.world.league.titles} titles
                    </p>
                  )}
                  <p>
                    {paid && paid !== track
                      ? 'Entry reserved on ' + paid.name + '.'
                      : !entry?.success
                        ? entry?.message
                        : 'Win ' +
                          fmt(circuit.firstPrize) +
                          ' · Podium ' +
                          fmt(circuit.podiumPrize) +
                          ' · One entry per year'}
                  </p>
                </>
              ) : (
                <p>
                  {full
                    ? 'All saves full. Free practice is available.'
                    : 'Rookie career starts in an empty save with a swoop and 6,000 cr.'}
                </p>
              )}
              <div className="rl-actions">
                <button
                  data-testid="rl-practice"
                  className={state ? '' : 'rl-go'}
                  onClick={() => begin(false)}
                >
                  Free practice
                </button>
                {state ? (
                  <button
                    data-testid="rl-live"
                    className="rl-go"
                    disabled={!entry?.success}
                    onClick={() => begin(true)}
                  >
                    {paid === track
                      ? 'Rejoin race'
                      : 'Enter · ' +
                        fmt(circuit.entryFee) +
                        (state.sandboxRules?.unlimitedActions ? '' : ' + 1 AP')}
                  </button>
                ) : (
                  <button
                    data-testid="rl-career"
                    disabled={full}
                    onClick={() => {
                      close();
                      startCareer?.();
                    }}
                  >
                    Start rookie career
                  </button>
                )}
              </div>
            </section>
          )}
        </>
      )}
    </dialog>,
    document.body,
  );
}

const controls = {
  left: ['ArrowLeft', 'KeyA'],
  right: ['ArrowRight', 'KeyD'],
  brake: ['ArrowDown', 'KeyS'],
  boost: ['Space', 'ArrowUp', 'KeyW'],
};
type Control = keyof typeof controls;
const commands = Object.keys(controls) as Control[];
function Cockpit({
  track,
  bike,
  ghost,
  year,
  assist,
  back,
  finish,
}: Session & { track: Track; back: () => void; finish: (s: Run) => void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const keys = useRef(new Set<string>());
  const state = useRef(grid());
  const start = useRef(2 * HZ);
  const [paused, pause] = useState(false);
  const [hud, refresh] = useState({ ...state.current, count: 2 });
  const callback = useRef(finish);
  useLayoutEffect(() => {
    callback.current = finish;
  }, [finish]);
  useEffect(() => {
    const held = keys.current;
    const clear = () => {
      held.clear();
      pause(true);
    };
    function key(e: KeyboardEvent) {
      if (e.altKey || e.metaKey || e.ctrlKey) return;
      if (['Escape', 'KeyP'].includes(e.code)) {
        e.preventDefault();
        if (!e.repeat && e.type === 'keydown') {
          held.clear();
          pause((p) => !p);
        }
      } else if (!paused && commands.some((k) => controls[k].includes(e.code))) {
        e.preventDefault();
        if (e.type === 'keydown') held.add(e.code);
        else held.delete(e.code);
      }
    }
    window.addEventListener('keydown', key, true);
    window.addEventListener('keyup', key, true);
    window.addEventListener('blur', clear);
    document.addEventListener('visibilitychange', clear);
    const scene = createScene(
      canvas.current!,
      track,
      matchMedia('(prefers-reduced-motion: reduce)').matches ||
        document.documentElement.dataset.reduceMotion === 'true',
    );
    const s = state.current;
    const redraw = () => {
      scene.resize();
      scene.draw(s, bike, ghost);
    };
    const observer = new ResizeObserver(redraw);
    observer.observe(canvas.current!);
    let last = performance.now(),
      frames = 0,
      id = 0;
    const down = (key: Control) => held.has(key) || controls[key].some((c) => held.has(c));
    function loop(now: number) {
      frames += Math.max(0, Math.min(0.18, (now - last) / 1000)) * HZ;
      last = now;
      const tick = s.tick;
      const count = Math.ceil(start.current / HZ);
      while (frames >= 1) {
        frames--;
        if (start.current > 0) {
          if (--start.current % HZ === 0) playDatapadTone(start.current ? 'tap' : 'confirm');
          continue;
        }
        const steer = Number(down('right')) - Number(down('left'));
        const gates = s.passed;
        drive(s, track, bike, {
          steer: steer || (assist ? guidance(s, track) : 0),
          boost: down('boost'),
          brake: down('brake'),
        });
        if (s.passed !== gates) playDatapadTone(s.flash > 0 ? 'nav' : 'hazard');
        if (s.distance >= track.length) {
          callback.current(s);
          return;
        }
      }
      if (
        Math.floor(tick / 5) !== Math.floor(s.tick / 5) ||
        count !== Math.ceil(start.current / HZ)
      )
        refresh({ ...s, count: Math.ceil(start.current / HZ) });
      scene.draw(s, bike, ghost);
      id = requestAnimationFrame(loop);
    }
    if (!paused) id = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(id);
      observer.disconnect();
      held.clear();
      window.removeEventListener('keydown', key, true);
      window.removeEventListener('keyup', key, true);
      window.removeEventListener('blur', clear);
      document.removeEventListener('visibilitychange', clear);
    };
  }, [paused, assist, bike, track, ghost]);
  const offset = track.gates[hud.passed] - hud.x;
  return (
    <div className="rl-run" data-testid="rl-run">
      <header>
        <b>P{position(track, hud)}/6</b>
        <small>
          {track.name} · {year == null ? 'Practice' : 'League'}
        </small>
        <strong>{time(hud.tick / HZ)}</strong>
        <button disabled={paused} aria-label="Pause race" onClick={() => pause(true)}>
          <Pause size={19} />
        </button>
      </header>
      <div className="rl-bar">
        <i style={{ width: (hud.distance / track.length) * 100 + '%' }} />
      </div>
      <div className="rl-road">
        <canvas ref={canvas} aria-label="Race track" />
        <div className="rl-guide">
          {hud.count
            ? 'Ready'
            : hud.impact
              ? 'Rail hit'
              : hud.flash > 0
                ? 'Gate +' + bike.recharge + '%'
                : hud.flash < 0
                  ? 'Gate missed'
                  : hud.passed === track.gates.length
                    ? 'Finish'
                    : (offset < -0.29 ? '◀ Left' : offset > 0.29 ? 'Right ▶' : 'Aligned') +
                      ' · ' +
                      Math.ceil(gateAt(track, hud.passed) - hud.distance) +
                      ' m'}
        </div>
        {!!hud.count && <b className="rl-count">{hud.count}</b>}
        <div className="rl-speed">
          <b>{Math.round(hud.speed * 3.6)} km/h</b>
          <span>
            {hud.hits}/{track.gates.length} gates
          </span>
          <strong>Boost {Math.ceil(hud.charge)}%</strong>
        </div>
      </div>
      <div className="rl-bar rl-power">
        <i style={{ width: hud.charge + '%' }} />
      </div>
      <div className="rl-controls">
        {commands.map((cmd, i) => (
          <button
            key={cmd}
            data-testid={'rl-' + cmd}
            aria-label={cmd}
            disabled={paused}
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              keys.current.add(cmd);
            }}
            onLostPointerCapture={() => keys.current.delete(cmd)}
            onPointerUp={() => keys.current.delete(cmd)}
            onPointerCancel={() => keys.current.delete(cmd)}
            onContextMenu={(e) => e.preventDefault()}
          >
            {[<ChevronLeft />, <ChevronRight />, 'Brake', 'Boost'][i]}
            <small>{['A', 'D', 'S', 'Space'][i]}</small>
          </button>
        ))}
      </div>
      {paused && (
        <div className="rl-pause">
          <h2>Race paused</h2>
          <p>
            {year == null ? 'Practice is free.' : 'Your paid entry can restart until you age up.'}
          </p>
          <button className="rl-go" onClick={() => pause(false)}>
            Resume
          </button>
          <button onClick={back}>Return to grid</button>
        </div>
      )}
    </div>
  );
}
