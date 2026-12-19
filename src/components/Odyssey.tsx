import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ArrowRight, Check, ChevronRight, Compass, Stamp, X } from 'lucide-react';
import {
  cardsFor,
  ending,
  fareDiscount,
  journeys,
  nextJourney,
  passport,
  postcardLock,
  voyageLock,
  writePostcard,
} from '../engine/odyssey';
import { formatGalacticYear, getQuickTravelSummary } from '../engine/engine';
import { computeRouteAdjustedFare, ensureFrontierState } from '../engine/frontier';
import { canTakeFreeRoutine } from '../engine/actionPoints';
import type { CharacterState, GameCatalog } from '../engine/types';
import type { ExpansionCommitFn } from './ExpansionPanels';
import { Panorama } from './Panorama';
import './odyssey.css';

type Props = {
  state: CharacterState;
  catalog: GameCatalog;
  commit: ExpansionCommitFn;
  travel: (id: string) => void;
};
export function Odyssey(props: Props) {
  const [open, show] = useState(false);
  const { state: s, catalog: c } = props;
  const story = nextJourney(s);
  const stop = story?.stops[cardsFor(s.odyssey, story).length];
  const destination = c.planets.find((p) => p.id === stop?.id);
  return (
    <>
      <button className="od-launch" data-testid="odyssey" type="button" onClick={() => show(true)}>
        <Panorama id={stop?.id ?? 'bespin'} />
        <span>
          <small>4.9 · Travel journal</small>
          <strong>Odyssey</strong>
          {destination
            ? (destination.id === s.currentPlanetId ? 'Explore ' : 'Next stop · ') +
              destination.name
            : 'All routes complete'}
          <br />
          {s.odyssey?.length ?? 0}/9 postcards
        </span>
        <ChevronRight />
      </button>
      {open && <Journal {...props} close={() => show(false)} />}
    </>
  );
}
function Journal({ state: s, catalog: c, commit, travel, close }: Props & { close: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [story, select] = useState(() => nextJourney(s) ?? journeys[0]);
  const [album, toggle] = useState(false);
  const [page, read] = useState(() => Math.min(2, cardsFor(s.odyssey, story).length));
  const [search, filter] = useState('');
  const [mode, changeMode] = useState('Visited');
  const [target, inspect] = useState(s.currentPlanetId);
  const visited = useMemo(() => new Set(passport(s, c).map((p) => p.id)), [s, c]);
  const summary = useMemo(() => getQuickTravelSummary(s, c), [s, c]);
  const locate = (id: string) => c.planets.find((p) => p.id === id);
  const cards = cardsFor(s.odyssey, story);
  const stop = story.stops[page];
  const record = cards[page];
  const finale = ending(story, cards);
  const here = s.currentPlanetId === stop.id;
  const lock = postcardLock(s);
  const discount = fareDiscount(s.odyssey);
  const matches = c.planets
    .filter(
      (p) =>
        (mode === 'All' || visited.has(p.id) === (mode === 'Visited')) &&
        (p.name + ' ' + p.region).toLowerCase().includes(search.toLowerCase().trim()),
    )
    .sort((a, b) => a.name.localeCompare(b.name));
  const planet = matches.find((p) => p.id === target) ?? matches[0];
  const ap = s.sandboxRules?.unlimitedActions ? '∞' : s.actionsRemaining;
  useLayoutEffect(() => {
    const el = ref.current!;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    el.showModal();
    return () => {
      el.close();
      document.body.style.overflow = overflow;
    };
  }, []);
  useLayoutEffect(() => {
    ref.current!.scrollTop = 0;
  }, [story, page, album, record]);
  function passage(id: string) {
    const e = summary.entries.find((e) => e.planet.id === id);
    if (!e || e.isHomeBase) return null;
    const fare = computeRouteAdjustedFare(e.fare, s, ensureFrontierState(s).selectedRouteId, c);
    const check = canTakeFreeRoutine(s, 'travel');
    const block =
      voyageLock(s) ??
      (!e.reachableByFleet
        ? e.lockReason
        : !check.allowed
          ? check.message
          : s.credits < fare
            ? 'Need ' + (fare - s.credits) + ' more credits.'
            : null);
    return (
      <div className="od-pass">
        <button
          className="od-next"
          disabled={!!block}
          data-testid="od-fly"
          onClick={() => {
            close();
            travel(id);
          }}
        >
          Fly to {e.planet.name} · {fare} cr · {check.costAp} AP <ArrowRight size={16} />
        </button>
        <small>{block ?? 'Normal travel rules apply. Reopen Odyssey after landing.'}</small>
      </div>
    );
  }
  function choose(i: 0 | 1) {
    const next = writePostcard(s, stop.id, i);
    if (next !== s)
      commit(next, 'Postcard added · ' + stop.title, cards.length === 2 ? 'victory' : 'confirm');
  }
  function switchStory(j: typeof story) {
    select(j);
    read(Math.min(2, cardsFor(s.odyssey, j).length));
    toggle(false);
  }
  const other = journeys.find((j) => j !== story && cardsFor(s.odyssey, j).length < 3);
  return createPortal(
    <dialog
      data-no-swipe="true"
      data-testid="od-book"
      className="od-book"
      aria-label="Odyssey travel journal"
      ref={ref}
      onPointerDown={(e) => e.stopPropagation()}
      onTouchStart={(e) => e.stopPropagation()}
      onKeyDown={(e) => e.stopPropagation()}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
    >
      <header>
        <Compass size={22} />
        <b>Odyssey</b>
        <button aria-label="Close journal" onClick={close}>
          <X size={19} />
        </button>
      </header>
      <div className="od-body">
        <div className="od-wallet">
          {locate(s.currentPlanetId)?.name} · {s.credits.toLocaleString()} cr · {ap} AP{' '}
          <span>{discount}% off fares</span>
        </div>
        <nav>
          <button aria-pressed={!album} onClick={() => toggle(false)}>
            Stories · {s.odyssey?.length ?? 0}/9
          </button>
          <button aria-pressed={album} onClick={() => toggle(true)}>
            Passport · {visited.size}/{c.planets.length}
          </button>
        </nav>
        {album ? (
          <section>
            <p>Stamps follow your own travels. Postcards and fare discounts stay in the family.</p>
            <input
              type="search"
              placeholder="Search a world or region"
              aria-label="Search a world or region"
              value={search}
              onChange={(e) => filter(e.target.value)}
            />
            <nav>
              {['Visited', 'Unseen', 'All'].map((v) => (
                <button key={v} aria-pressed={mode === v} onClick={() => changeMode(v)}>
                  {v}
                </button>
              ))}
            </nav>
            <div className="od-stamps">
              {matches.map((p) => (
                <button key={p.id} aria-pressed={planet?.id === p.id} onClick={() => inspect(p.id)}>
                  {visited.has(p.id) ? <Stamp size={15} /> : <Compass size={15} />}
                  {p.name}
                </button>
              ))}
              {!matches.length && <p>No matching worlds.</p>}
            </div>
            {planet && (
              <>
                <h3>
                  {planet.name} · {planet.region}
                </h3>
                <p>{planet.description}</p>
                {passage(planet.id)}
              </>
            )}
          </section>
        ) : (
          <>
            <nav>
              {journeys.map((j) => (
                <button key={j.title} aria-pressed={story === j} onClick={() => switchStory(j)}>
                  {j.title}
                  <small>{cardsFor(s.odyssey, j).length}/3</small>
                </button>
              ))}
            </nav>
            <div className="od-card">
              <Panorama id={stop.id} />
              <div>
                <small>
                  {locate(stop.id)?.region} · 0{page + 1} / 03
                </small>
                <strong>{locate(stop.id)?.name}</strong>
              </div>
              {record && (
                <span>
                  <Stamp size={23} />
                  Filed
                </span>
              )}
            </div>
            <nav>
              {story.stops.map((x, i) => (
                <button
                  key={x.id}
                  aria-pressed={i === page}
                  disabled={i > cards.length}
                  onClick={() => read(i)}
                >
                  {cards[i] && <Check size={13} />}
                  {locate(x.id)?.name}
                </button>
              ))}
            </nav>
            <section aria-live="polite">
              <h3>{stop.title}</h3>
              {record ? (
                <>
                  <small>
                    {record.author} · {formatGalacticYear(record.year)}
                  </small>
                  <p>
                    <b>{stop.choices[record.choice]}</b> · {stop.replies[record.choice]}
                  </p>
                  {page < 2 ? (
                    <button className="od-next" onClick={() => read(page + 1)}>
                      Next · {locate(story.stops[page + 1].id)?.name}
                      <ArrowRight size={16} />
                    </button>
                  ) : (
                    <>
                      <p className="od-end">
                        {finale}
                        <br />
                        +5% family fare discount
                      </p>
                      {other ? (
                        <button className="od-next" onClick={() => switchStory(other)}>
                          Continue · {other.title}
                          <ArrowRight size={16} />
                        </button>
                      ) : (
                        <b>All nine postcards collected</b>
                      )}
                    </>
                  )}
                </>
              ) : (
                <>
                  <p>
                    {page > 0 && stop.lead?.[cards[page - 1].choice]} {stop.scene}
                  </p>
                  {here ? (
                    <>
                      <small>{lock ?? 'Choose once · 1 AP · Your choices shape the ending'}</small>
                      {([0, 1] as const).map((i) => (
                        <button
                          className="od-option"
                          key={i}
                          data-testid={'od-choice-' + i}
                          disabled={!!lock}
                          onClick={() => choose(i)}
                        >
                          {stop.choices[i]}
                          <small>
                            {i
                              ? '1,100 cr'
                              : '450 cr · +' +
                                Math.max(0, Math.min(4, 100 - s.stats[story.stat])) +
                                ' ' +
                                story.stat}
                          </small>
                        </button>
                      ))}
                    </>
                  ) : (
                    passage(stop.id)
                  )}
                  <small className="od-tip">
                    Finish this route for 5% off travel. Each stop costs 1 AP after arrival.
                  </small>
                </>
              )}
            </section>
          </>
        )}
      </div>
    </dialog>,
    document.body,
  );
}
