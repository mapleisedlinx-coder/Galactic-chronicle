import React, { useRef, useState, useEffect, useLayoutEffect } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Diamond,
  Pause,
  Play,
  Radio,
  RotateCcw,
  Shield,
  Star,
  X,
} from 'lucide-react';
import {
  advanceFlight,
  bankFlight,
  flightBlocked,
  flightReward,
  getCourse,
  laneOf,
  lanes,
  newFlight,
  paints,
  result,
  unlockedPaint,
  type Course,
  type Flight,
  type FlightChoice,
  type FlightMode,
  type Paint,
} from '../engine/afterlight';
import { playDatapadTone } from '../engine/sound';
import { useCollapsiblePreference } from '../hooks/useCollapsiblePreference';
import type { CharacterState } from '../engine/types';
import type { ExpansionCommitFn } from './ExpansionPanels';
import { drawCover, renderFlight, sky } from './afterlightArt';
import './afterlight.css';

type Props = { state: CharacterState; commit: ExpansionCommitFn };
function Cover({ palette, paint }: { palette: number; paint: Paint }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    const el = ref.current!;
    const observer = new ResizeObserver(() => drawCover(el, palette, paint));
    observer.observe(el);
    return () => observer.disconnect();
  }, [palette, paint]);
  return <canvas className="al-art" aria-hidden="true" ref={ref} />;
}
const chapter = (c: Course) =>
  c.index < 4
    ? 'Chapter 0' + (c.index + 1) + ' / 04'
    : 'Rescue ' + String(c.index - 3).padStart(2, '0');

function Cockpit({
  course: c,
  mode,
  paint,
  finish,
  leave,
}: {
  course: Course;
  mode: FlightMode;
  paint: Paint;
  finish: (f: Flight) => void;
  leave: () => void;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const flight = useRef(newFlight(c));
  const [paused, pause] = useState(false);
  const [hud, show] = useState({ ...flight.current });
  const [lane, setLane] = useState(1);
  const done = useRef(finish);
  done.current = finish;
  function steer(i: number) {
    if (paused || flight.current.done) return;
    const n = Math.min(2, Math.max(0, i));
    flight.current.target = lanes[n];
    setLane(n);
  }
  useEffect(() => {
    function keyboard(e: KeyboardEvent) {
      const dir = ['a', 'ArrowLeft'].includes(e.key) ? -1 : ['d', 'ArrowRight'].includes(e.key) ? 1 : 0;
      if (e.key === 'Tab' || e.key === 'Enter') return;
      if (dir) {
        e.preventDefault();
        steer(laneOf(flight.current.target) + dir);
      }
      if (['1', '2', '3'].includes(e.key)) {
        steer(Number(e.key) - 1);
      }
      if ((e.key === ' ' || e.key === 'Escape' || e.key === 'p') && !e.repeat) {
        e.preventDefault();
        pause((v) => !v);
      }
      e.stopPropagation();
    }
    function hide() {
      if (document.hidden) pause(true);
    }
    function blur() {
      pause(true);
    }
    const dialog = canvas.current?.closest('dialog');
    dialog?.addEventListener('cancel', blur);
    window.addEventListener('keydown', keyboard, true);
    document.addEventListener('visibilitychange', hide);
    window.addEventListener('blur', blur);
    return () => {
      dialog?.removeEventListener('cancel', blur);
      window.removeEventListener('keydown', keyboard, true);
      document.removeEventListener('visibilitychange', hide);
      window.removeEventListener('blur', blur);
    };
  }, [paused]);
  useLayoutEffect(() => {
    const el = canvas.current!,
      ctx = el.getContext('2d')!,
      f = flight.current;
    const bg = document.createElement('canvas'),
      g = bg.getContext('2d')!;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let w = 0,
      h = 0,
      raf = 0,
      last = 0,
      shown = 0;
    function size() {
      const b = el.getBoundingClientRect();
      if (!b.width || !b.height) return;
      if (w === b.width && h === b.height) return;
      w = b.width;
      h = b.height;
      const d = Math.min(2, window.devicePixelRatio || 1);
      el.width = bg.width = Math.round(w * d);
      el.height = bg.height = Math.round(h * d);
      ctx.setTransform(d, 0, 0, d, 0, 0);
      g.setTransform(d, 0, 0, d, 0, 0);
      sky(g, w, h, c.palette, false);
      renderFlight(ctx, bg, w, h, c, f, paint, reduced);
    }
    const observer = new ResizeObserver(size);
    observer.observe(el);
    size();
    function frame(now: number) {
      const delta = last ? Math.min((now - last) / 1000, 0.12) : 0;
      last = now;
      const before = f.passed;
      advanceFlight(c, f, delta, mode);
      if (before !== f.passed) {
        if (f.time - f.pickup < 0.13) playDatapadTone('heal');
        else if (f.chain > 0) playDatapadTone(f.chain % 5 === 0 ? 'credits' : 'nav');
        else if (f.time - f.hit < 0.13) playDatapadTone('hit');
      }
      if (before !== f.passed || now - shown > 190) {
        shown = now;
        show({ ...f });
      }
      renderFlight(ctx, bg, w, h, c, f, paint, reduced);
      if (f.done) {
        done.current({ ...f });
        return;
      }
      raf = requestAnimationFrame(frame);
    }
    if (!paused) raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      observer.disconnect();
    };
  }, [paused, c, mode, paint]);
  const reading =
    hud.time - hud.pickup < 0.7
      ? 'Pilot saved · +275'
      : hud.time - hud.hit < 0.6
        ? 'Shield hit'
        : hud.time - hud.pulse < 0.65 && hud.chain % 5 === 0
          ? 'Shield recharge'
          : hud.chain >= 2
            ? hud.chain + ' chain'
            : mode === 'guide'
              ? 'Slow flight'
              : 'Manual flight';
  return (
    <div className="al-cockpit" data-testid="al-cockpit">
      <div className="al-instruments">
        <div>
          <small>Signals</small>
          <b>{hud.caught >= c.required ? hud.caught + ' ✓' : hud.caught + ' / ' + c.required}</b>
        </div>
        <div>
          <small>Points</small>
          <b>{hud.score.toLocaleString()}</b>
        </div>
        <div>
          <small>Shields</small>
          <b>
            <Shield size={15} />
            {hud.shields}
          </b>
        </div>
        <button
          disabled={paused}
          aria-label="Pause flight"
          data-testid="al-pause"
          onClick={() => pause(true)}
        >
          <Pause size={18} />
        </button>
      </div>
      <div className="al-timeline">
        <div style={{ width: (100 * hud.time) / c.duration + '%' }} />
      </div>
      <div className="al-air">
        <canvas
          data-testid="al-flight"
          aria-label="Steer with a tap or drag, arrow keys, or keys 1 to 3. Collect the diamonds and avoid red debris."
          ref={canvas}
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId);
            steer(
              laneOf(
                (e.clientX - e.currentTarget.getBoundingClientRect().left) /
                  e.currentTarget.clientWidth,
              ),
            );
          }}
          onPointerMove={(e) => {
            if (e.currentTarget.hasPointerCapture(e.pointerId))
              steer(
                laneOf(
                  (e.clientX - e.currentTarget.getBoundingClientRect().left) /
                    e.currentTarget.clientWidth,
                ),
              );
          }}
        />
        <div className="al-flight-caption">
          <b>{reading}</b>
          <span>{Math.ceil((c.duration - hud.time) / (mode === 'guide' ? 0.68 : 1))}s</span>
        </div>
        {hud.time < 2.7 && <div className="al-tip">Tap a lane or drag to steer</div>}
      </div>
      <nav aria-label="Flight lanes">
        {['Left', 'Center', 'Right'].map((label, i) => (
          <button
            key={label}
            data-testid={'al-lane-' + i}
            disabled={paused}
            aria-pressed={lane === i}
            onPointerDown={() => steer(i)}
            onClick={() => steer(i)}
          >
            {i === 0 ? <ChevronLeft size={16} /> : i === 1 ? <Diamond size={13} /> : null}
            {label}
            {i === 2 && <ChevronRight size={16} />}
          </button>
        ))}
      </nav>
      {paused && (
        <div className="al-paused">
          <section>
            <div className="al-label">Flight paused</div>
            <h2>{c.story.title}</h2>
            <p>Catch {c.required} signals. Dodge the red rocks. A chain of five repairs one shield.</p>
            <button className="al-primary" data-testid="al-resume" onClick={() => pause(false)}>
              <Play size={16} />
              Resume
            </button>
            <button className="al-alt" onClick={leave}>
              Return to briefing
            </button>
          </section>
        </div>
      )}
    </div>
  );
}

function FlightRoom({ state: s, commit, close }: { close: () => void } & Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [course, setCourse] = useState(() => getCourse(s));
  const [paint, tint] = useState<Paint>(s.afterlight?.paint ?? 'Pearl');
  const [mode, select] = useState<FlightMode>('pilot');
  const [logOpen, toggleLog] = useCollapsiblePreference('afterlight_flight_log', true);
  const [stage, go] = useState<'brief' | 'play' | 'result' | 'saved'>('brief');
  const [flight, setFlight] = useState<Flight>();
  const [reward, paid] = useState(0);
  const [newPaint, setNewPaint] = useState<Paint[]>([]);
  const locked = useRef(false);
  const log = s.afterlight,
    story = course.story;
  useEffect(() => {
    const el = dialog.current!;
    el.showModal();
    return () => el.close();
  }, []);
  useLayoutEffect(() => {
    dialog.current?.scrollTo(0, 0);
  }, [stage, course]);
  function finish(f: Flight) {
    setFlight(f);
    go('result');
    playDatapadTone(result(course, f, mode).success ? 'victory' : 'hazard');
  }
  function launch() {
    if (mode === 'crew') {
      const f = newFlight(course);
      advanceFlight(course, f, course.duration, 'crew');
      finish(f);
    } else {
      playDatapadTone('hyperspace');
      go('play');
    }
  }
  function bank(choice: FlightChoice) {
    if (!flight || locked.current) return;
    const next = bankFlight(s, course, flight, mode, choice, paint);
    if (next === s) return;
    locked.current = true;
    setNewPaint(unlockedPaint(next.afterlight).filter((v) => !unlockedPaint(s.afterlight).includes(v)));
    paid(next.credits - s.credits);
    commit(next, 'Afterlight · Flight logged', 'confirm');
    go('saved');
  }
  function replay(index: number) {
    setCourse(getCourse(s, index));
    select('pilot');
    setFlight(undefined);
    go('brief');
  }
  const outcome = flight && result(course, flight, mode);
  const availability = unlockedPaint(log);
  const modes: FlightMode[] = course.practice ? ['pilot', 'guide'] : ['pilot', 'guide', 'crew'];
  return (
    <dialog
      aria-label="Afterlight"
      ref={dialog}
      className="al-dialog"
      data-testid="al-room"
      onKeyDown={(e) => e.stopPropagation()}
      onCancel={(e) => {
        if (stage === 'play') e.preventDefault();
        else close();
      }}
    >
      {stage === 'play' ? (
        <Cockpit course={course} paint={paint} mode={mode} finish={finish} leave={() => go('brief')} />
      ) : (
        <>
          <div className="al-cover">
            <Cover palette={course.palette} paint={paint} />
            <header>
              <b>
                <Radio size={16} /> AFTERLIGHT
              </b>
              <button aria-label="Close Afterlight" onClick={close}>
                <X size={20} />
              </button>
            </header>
            <div>
              <div className="al-label">
                {course.practice ? 'Practice · ' : ''}
                {chapter(course)}
              </div>
              <h2>{story.title}</h2>
              <p>{story.location}</p>
            </div>
          </div>
          <div className="al-body">
            {stage === 'brief' && (
              <>
                {course.practice && (
                  <div className="al-notice">
                    Flight logged. A new {log?.ending ? 'contract' : 'chapter'} opens next year. Replays
                    are free and keep your original choices.
                  </div>
                )}
                <div className="al-call">
                  <div className="al-label">
                    <Radio size={14} />
                    {course.speaker} · flight deck
                  </div>
                  <p>{story.message}</p>
                  {s.age < 6 && (
                    <small className="al-detail">Your family plots the course with you.</small>
                  )}
                </div>
                <div className="al-stats">
                  <div>
                    <Diamond size={16} /> {course.required} signals
                  </div>
                  <div>
                    <Shield size={16} />
                    {course.shields} shields
                  </div>
                  <div>
                    {mode === 'crew'
                      ? 'Instant'
                      : '~' + Math.ceil(course.duration / (mode === 'guide' ? 0.68 : 1)) + ' sec'}
                  </div>
                </div>
                <div className="al-choice" role="group" aria-label="Flight mode">
                  {modes.map((m, i) => (
                    <button
                      key={m}
                      aria-pressed={m === mode}
                      data-testid={'al-mode-' + m}
                      onClick={() => select(m)}
                    >
                      {['Pilot', 'Slow', 'Crew'][i]}
                    </button>
                  ))}
                </div>
                <p className="al-detail">
                  {mode === 'crew'
                    ? 'Let the crew fly. Keep the story and decisions, skip the skill bonus and medals.'
                    : 'Catch diamonds and avoid red rocks. A pink pod saves a pilot and repairs a shield, but breaks your chain. Retry for free.'}
                </p>
                <button className="al-primary" data-testid="al-start" onClick={launch}>
                  {mode === 'crew'
                    ? 'Dispatch crew'
                    : course.practice
                      ? 'Practice flight'
                      : 'Launch flight'}
                  <ArrowRight size={18} />
                </button>
                <div className="al-micro">
                  {course.practice
                    ? 'No rewards in practice'
                    : s.age < 6
                      ? 'Family story · no credit payout'
                      : 'No AP cost · one paid flight per year'}
                </div>
                {log && (
                  <div className="dp-subcollapse-wrap">
                    <button
                      type="button"
                      className="dp-subcollapse"
                      data-testid="al-log-collapse"
                      aria-expanded={logOpen}
                      onClick={() => {
                        playDatapadTone('nav');
                        toggleLog();
                      }}
                    >
                      <span>Flight log ({log.flights} flights)</span>
                      <ChevronDown size={15} className={logOpen ? 'dp-rot' : ''} />
                    </button>
                    {logOpen && (
                      <div className="al-log">
                        <p>
                          Flights {log.flights} · {log.best.toLocaleString()} best · {log.streak} longest
                          chain · {log.gold} gold · Pilots saved {log.rescues}
                        </p>
                        {log.ending && <b>✦ {log.ending}</b>}
                        <p>{log.last}</p>
                        <p>
                          {log.rescues < 5
                            ? log.rescues + '/5 pod rescues for Guardian of the Drift.'
                            : '✦ Guardian of the Drift'}{' '}
                          Gold requires 90% of pickups and full shields at the finish.
                        </p>
                        <div className="al-label">Hull paint</div>
                        <div className="al-choice">
                          {paints.map((v, i) => (
                            <button
                              key={v}
                              disabled={!availability.includes(v)}
                              onClick={() => tint(v)}
                              aria-pressed={paint === v}
                            >
                              {availability.includes(v) ? v : ['', '1 gold', 'Finale', '3 gold'][i]}
                            </button>
                          ))}
                        </div>
                        {course.practice && (
                          <div className="al-replays">
                            {Array.from({ length: Math.min(4, log.flights) }, (_, i) => (
                              <button key={i} onClick={() => replay(i)}>
                                <RotateCcw size={13} />
                                Ch {i + 1}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </>
            )}
            {stage === 'result' && outcome && flight && (
              <>
                <div className="al-label">
                  {outcome.gold && <Star size={15} />}
                  {outcome.grade}
                  {mode !== 'crew' && ' · ' + outcome.points.toLocaleString() + ' pts'}
                </div>
                {mode !== 'crew' && (
                  <p className="al-detail">
                    {flight.caught}/{course.rows.length} signals · {flight.longest} longest chain ·{' '}
                    Shields {flight.shields} · Pilots saved {flight.rescued}
                  </p>
                )}
                {outcome.success && !course.practice ? (
                  <>
                    <p className="al-story">{story.discovery}</p>
                    <div className="al-label">Your call</div>
                    {([0, 1] as const).map((i) => {
                      const pay = flightReward(s, course, flight, mode, i);
                      return (
                        <button
                          key={i}
                          className="al-decision"
                          data-testid={'al-choose-' + i}
                          onClick={() => bank(i)}
                        >
                          <span>
                            <b>{story.options[i]}</b>
                            <small>{story.perks[i]}</small>
                            <small>
                              {pay > 0 ? pay.toLocaleString() + ' cr · ' : ''}+{i === 0 ? 6 : 2} morale
                              {s.world ? (i === 0 ? ' · +3 support · Compassion' : ' · Ambition') : ''}
                            </small>
                          </span>
                          <ChevronRight size={18} />
                        </button>
                      );
                    })}
                    {mode !== 'crew' && (
                      <button className="al-alt" onClick={launch}>
                        <RotateCcw size={15} />
                        Try for a higher score
                      </button>
                    )}
                  </>
                ) : (
                  <>
                    <h2>
                      {outcome.success
                        ? 'Practice complete'
                        : flight.shields === 0
                          ? 'Shields depleted'
                          : 'Signal out of range'}
                    </h2>
                    <p className="al-story">
                      {outcome.success
                        ? 'Ready for another run?'
                        : 'Your crew made it back safely. Try Slow mode for more steering time. You haven’t spent an action or any credits.'}
                    </p>
                    <button className="al-primary" data-testid="al-retry" onClick={launch}>
                      <RotateCcw size={17} />
                      Fly again
                    </button>
                    <button className="al-alt" onClick={() => go('brief')}>
                      <ArrowLeft size={14} />
                      Flight settings
                    </button>
                  </>
                )}
              </>
            )}
            {stage === 'saved' && log && (
              <>
                <div className="al-label">Saved · {chapter(course)}</div>
                <h2>{course.index === 3 ? log.ending : 'Transmission received'}</h2>
                <p className="al-story">{log.last}</p>
                {course.index === 3 && (
                  <p className="al-detail">
                    {s.world ? 'Nursery radio added to your family museum. ' : ''}Your flight line opens
                    for new calls next year.
                  </p>
                )}
                <div className="al-stats">
                  {reward > 0 && <div>+{reward.toLocaleString()} cr</div>}
                  <div>{outcome?.grade}</div>
                  <div>{log.flights} logged</div>
                </div>
                {newPaint.length > 0 && (
                  <p className="al-notice">New paint unlocked · {newPaint.join(' / ')}</p>
                )}
                <p className="al-detail">
                  {course.index < 3
                    ? 'Next year · ' + getCourse({ ...s, currentYear: s.currentYear + 1 }).story.title
                    : 'New rescue calls arrive each year.'}
                </p>
                <button className="al-primary" data-testid="al-return" onClick={close}>
                  Return to Story
                  <ArrowRight size={17} />
                </button>
                <button className="al-alt" onClick={() => replay(course.index)}>
                  <RotateCcw size={15} />
                  Practice this route
                </button>
              </>
            )}
          </div>
        </>
      )}
    </dialog>
  );
}

export function Afterlight({ state, commit }: Props) {
  const [open, setOpen] = useState(false);
  if (flightBlocked(state)) return null;
  const c = getCourse(state);
  return (
    <>
      <button
        type="button"
        data-testid="afterlight"
        className="al-banner"
        onClick={() => {
          playDatapadTone('nav');
          setOpen(true);
        }}
      >
        <Cover palette={c.palette} paint={state.afterlight?.paint ?? 'Pearl'} />
        <span>
          <small className="al-label">
            <Radio size={13} />
            {c.practice ? 'Flight log' : chapter(c)}
          </small>
          <strong>Afterlight</strong>
          <small>{c.practice ? 'Practice · New flight next year' : c.story.title}</small>
        </span>
        <i>
          <Play size={17} fill="currentColor" />
        </i>
      </button>
      {open && <FlightRoom state={state} commit={commit} close={() => setOpen(false)} />}
    </>
  );
}
