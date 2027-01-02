import { earned } from '../engine/legendStories';
import { useEffect, useRef, useState } from 'react';
import {
  Orbit,
  X,
  ChevronDown,
  ChevronRight,
  Radio,
  Zap,
  Check,
  LockKeyhole,
  RotateCw,
  Users,
  Telescope,
} from 'lucide-react';
import type { CharacterState as Life } from '../engine/types';
import type { ExpansionCommitFn } from './ExpansionPanels';
import { useCollapsiblePreference } from '../hooks/useCollapsiblePreference';
import {
  welcome,
  alloyPrice,
  sectorFor,
  planet,
  production,
  forecast,
  perform,
  points,
  lanes,
  canReach,
  crewRank,
  price,
  crisis,
  surveyed,
  lockFarshore,
  powered,
  names,
  logCount,
  reward,
  resourceLabel,
  type Sector,
  type Base,
} from '../engine/farshore';
import { teams } from '../engine/farshoreStories';
import './farshore.css';

type Props = { state: Life; commit: ExpansionCommitFn };
type Act = (a: Parameters<typeof perform>[1]) => void;
const fmt = (n: number) => n.toLocaleString('en-US');
const benefit = ['+5 residents each year', '+75 cr each year', `+1 ${resourceLabel.toLowerCase()} each year`];
const tabs = ['Chart', 'Outposts', 'Crew'] as const;
type Tab = (typeof tabs)[number];
function Globe({ f, i }: { f: Sector; i: number }) {
  const { light, shade, biome } = planet(f, i);
  return (
    <span
      aria-hidden
      className={'fs-globe ' + (biome === 5 || biome === 1 ? 'ringed' : '')}
      style={{
        color: light,
        background: `radial-gradient(circle at 25% 22%,#fffc,transparent 22%),radial-gradient(circle at 30% 28%,${light},${shade} 53%,#070e20 79%)`,
      }}
    />
  );
}
export function Farshore(props: Props) {
  const [open, setOpen] = useState(false);
  const s = props.state,
    f = sectorFor(s),
    lock = lockFarshore(s);
  const i = f.incident ?? f.mission?.site ?? 0;
  return (
    <>
      <button
        data-testid="farshore" data-wf-launch="farshore"
        className="fs-launch"
        onClick={() => setOpen(true)}
        disabled={!!lock}
        aria-haspopup="dialog"
      >
        <Globe f={f} i={i} />
        <span>
          <small>
            {f.incident != null
              ? 'Council request'
              : f.mission
                ? 'Expedition in progress'
                : 'Explore & settle'}
          </small>
          <strong>Farshore</strong>
          <span>
            {lock ||
              (f.incident != null
                ? f.sites[i]?.base?.name + ' needs you'
                : f.mission
                  ? 'Resume ' + planet(f, i).story.ship
                  : surveyed(f)
                    ? surveyed(f) + '/7 worlds · ' + production(f).bases + ' outposts'
                    : 'Trace a lost signal across seven worlds')}
          </span>
        </span>
        <ChevronRight size={20} />
      </button>
      {open && <Console {...props} close={() => setOpen(false)} />}
    </>
  );
}

function Chart({ f, index, select }: { f: Sector; index: number; select: (i: number) => void }) {
  return (
    <div className="fs-space">
      <svg aria-hidden viewBox="0 0 100 100" preserveAspectRatio="none">
        {lanes.map(([a, b]) => (
          <line
            key={a + '-' + b}
            x1={points[a][0]}
            x2={points[b][0]}
            y1={points[a][1]}
            y2={points[b][1]}
            vectorEffect="non-scaling-stroke"
            strokeWidth="1.5"
            strokeDasharray={f.sites[a] && f.sites[b] ? '' : '4 5'}
            stroke={canReach(f, a) && canReach(f, b) ? '#5bd5c5' : '#405576'}
          />
        ))}
      </svg>
      {points.map(([x, y], i) => {
        const v = f.sites[i],
          w = planet(f, i),
          locked = !canReach(f, i);
        return (
          <button
            key={i}
            data-testid={'fs-world-' + i}
            aria-pressed={i === index}
            className={'fs-node ' + (locked ? 'fs-dim' : '')}
            onClick={() => select(i)}
            style={{ left: x + '%', top: y + '%' }}
            aria-label={
              w.name + ' · ' + (locked ? 'Locked' : (v?.base?.kind ?? (v ? 'Surveyed' : 'Available')))
            }
          >
            <Globe f={f} i={i} />
            <span>
              {locked ? <LockKeyhole size={10} /> : v ? <Check size={11} /> : null}
              {w.name}
            </span>
          </button>
        );
      })}
    </div>
  );
}
type Context = { s: Life; f: Sector; act: Act };
function Wreck({ s, f, act }: Context) {
  const m = f.mission!,
    { story, name } = planet(f, m.site),
    live = powered(m.tiles),
    n = logCount(m.logs);

  const done = n === 3;
  return (
    <section>
      <small>
        {name} · {teams[m.crew].name}
      </small>
      <h2>{story.ship}</h2>
      <p>{story.question}</p>
      {!done && (
        <>
          <p className="fs-bright">
            Tap tiles to rotate. Connect the bolt on the left to any two ports on the right. Recovered
            logs stay unlocked.
          </p>
          <div className="fs-circuit">
            <Zap className="fs-bolt" size={21} />
            {m.tiles.map((mask, i) => (
              <button
                key={i}
                style={{ gridColumn: (i % 3) + 2, gridRow: Math.floor(i / 3) + 1 }}
                data-testid={'fs-tile-' + i}
                className={live.has(i) ? 'lit' : ''}
                aria-label={`Rotate row ${Math.floor(i / 3) + 1}, column ${(i % 3) + 1}, ${live.has(i) ? 'powered' : 'unpowered'}, ${['up', 'right', 'down', 'left'].filter((_, k) => mask & (1 << k)).join(', ')}`}
                onClick={() => act({ do: 'turn', tile: i })}
              >
                <svg viewBox="0 0 60 60" aria-hidden>
                  {[1, 2, 4, 8].map((bit, k) =>
                    mask & bit ? (
                      <path
                        key={k}
                        transform={`rotate(${k * 90} 30 30)`}
                        d="M30 30 V0"
                        stroke="currentColor"
                        strokeWidth="6"
                      />
                    ) : null,
                  )}
                  <circle cx="30" cy="30" r="7" fill="#101d32" stroke="currentColor" strokeWidth="4" />
                </svg>
              </button>
            ))}
            {names.map((name, i) => (
              <span
                key={name}
                className={m.logs & (1 << i) ? 'lit' : ''}
                style={{ gridRow: i + 1, gridColumn: 5 }}
              >
                {i + 1}
              </span>
            ))}
          </div>
          <div className="fs-row">
            <b role="status">{n}/3 logs</b>
            <button className="fs-btn" data-testid="fs-assist" onClick={() => act({ do: 'assist' })}>
              <RotateCw size={15} /> Align one tile
            </button>
          </div>
        </>
      )}
      {done && (
        <p className="fs-bright" role="status">
          All logs recovered · +350 cr and +1 alloy included
        </p>
      )}
      <p>
        {done
          ? 'Choose how this mystery ends.'
          : 'Recover two logs to choose an ending, or all three for a bonus.'}{' '}
        Your choice also shapes this world’s future outpost.
      </p>
      {story.tracks.map(([text, title], k) => {
        if (!(m.logs & (1 << k)))
          return (
            <div key={k} className="fs-line">
              {k + 1} · {names[k]} offline
            </div>
          );
        const r = reward(
          f,
          m,
          k,
          !!s.ownedStarshipIds.length,
          (s.combatProgression?.equippedPerkIds ?? []).length,
          s,
        );
        return (
          <div className="fs-line" key={k}>
            <small>
              {k + 1} · {names[k]}
            </small>
            <p>{text}</p>
            {n >= 2 && (
              <button
                className="fs-option"
                data-testid={'fs-end-' + k}
                onClick={() => act({ do: 'resolve', choice: k })}
              >
                <b>{title} →</b>
                <span>
                  +{fmt(r.credits)} cr{r.aceBonus ? ` (incl. +${r.aceBonus} Ace)` : ''} · +{r.alloy}{' '}
                  {resourceLabel.toLowerCase()} · +{r.morale} morale
                </span>
                <span>Outpost · {benefit[k]}</span>
              </button>
            )}
          </div>
        );
      })}
    </section>
  );
}

function Colony({ s, f, act, i, ap }: { i: number; ap: boolean } & Context) {
  const site = f.sites[i]!,
    base = site.base;
  const [name, rename] = useState('');
  const w = planet(f, i);
  const options: Base[] = base ? [base.kind] : ['Colony', 'Station'];
  const current = forecast(f, i);
  return (
    <section className="fs-box">
      {base ? (
        <>
          <small>
            {base.kind} · Tier {base.tier}/3
          </small>
          <h3>{base.name}</h3>
          <p>
            {base.residents} residents · +{current.credits} cr · +{current.alloy} alloy / yr
          </p>
        </>
      ) : (
        <>
          <h3>Found an outpost</h3>
          <p>
            Colonies earn more credits. Stations produce alloy. Connect different kinds along a route
            for +95 cr per year at each end.
          </p>
          <input
            maxLength={24}
            aria-label="Outpost name"
            value={name}
            data-testid="fs-name"
            placeholder="Outpost name (optional)"
            onChange={(e) => rename(e.target.value)}
          />
        </>
      )}
      {f.incident === i ? (
        <p>Production paused. Open Outposts to help.</p>
      ) : base?.tier === 3 ? (
        <p>Fully upgraded</p>
      ) : (
        options.map((kind) => {
          const cost = price(site, kind);
          const next = forecast(
            f,
            i,
            base
              ? { ...base, tier: base.tier + 1, residents: base.residents + 20 }
              : { name, kind, tier: 1, residents: kind === 'Colony' ? 40 : 12, improvements: 0 },
          );
          return (
            <button
              key={kind}
              data-testid={'fs-' + kind}
              className="fs-option"
              disabled={!ap || s.credits < cost.credits || f.alloy < cost.alloy}
              onClick={() =>
                act(base ? { do: 'upgrade', site: i } : { do: 'build', site: i, kind, name })
              }
            >
              <b>
                {base ? 'Upgrade to tier ' + (base.tier + 1) : kind} · {fmt(cost.credits)} cr +{' '}
                {cost.alloy} alloy
              </b>
              <span>
                1 AP · Produces {next.credits} cr + {next.alloy} alloy / yr
              </span>
              <span>
                {base
                  ? 'Adds 20 residents'
                  : name.trim() || (kind === 'Colony' ? w.name + ' Haven' : w.name + ' Orbital')}{' '}
                · +{next.growth} people / yr
              </span>
            </button>
          );
        })
      )}
      {base?.tier !== 3 && <p>Low on alloy? Buy more under Outposts.</p>}
      {!ap && base?.tier !== 3 && <p>Age up to refresh action points.</p>}
    </section>
  );
}

function Console({ state: s, commit, close }: Props & { close: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null),
    body = useRef<HTMLDivElement>(null);
  const f = sectorFor(s),
    m = f.mission,
    totals = production(f),
    count = surveyed(f),
    pending = f.incident;
  const [tab, setTab] = useState<Tab>(pending != null ? 'Outposts' : 'Chart');
  const [chartOpen, toggleChartOpen] = useCollapsiblePreference('farshore_chart_map', true);
  const [index, select] = useState(
    m?.site ?? pending ?? f.sites.findIndex((v, i) => !v && canReach(f, i)),
  );
  const [crew, pick] = useState(0),
    [notice, tell] = useState('');
  const i = index < 0 ? 6 : index,
    site = f.sites[i],
    w = planet(f, i);
  const ap = !!s.sandboxRules?.unlimitedActions || s.actionsRemaining > 0;
  useEffect(() => {
    const el = dialog.current!;
    el.showModal();
    return () => el.close();
  }, []);
  useEffect(() => {
    body.current?.scrollTo(0, 0);
  }, [tab, i, m?.site]);
  const act: Act = (a) => {
    const next = perform(s, a);
    if (next === s) {
      tell(lockFarshore(s) || 'Check your action points, credits and alloy.');
      return;
    }
    const tile = a.do === 'turn' || a.do === 'assist';
    const message = tile ? '' : next.farshore!.message;
    commit(next, message, tile ? 'tap' : 'confirm');
    if (tile) return;
    tell(
      a.do === 'resolve'
        ? '+ ' + fmt(next.credits - s.credits) + ' cr · +' + (next.farshore!.alloy - f.alloy) + ' alloy'
        : message,
    );
    body.current?.scrollTo(0, 0);
  };
  function go(t: Tab) {
    setTab(t);
    tell('');
  }
  function visit(j: number) {
    select(j);
    go('Chart');
  }
  const ctx = { s, f, act };
  return (
    <dialog
      ref={dialog}
      className="fs-panel"
      aria-label="Farshore"
      onCancel={close}
      onKeyDown={(e) => e.stopPropagation()}
    >
      <header>
        <div className="fs-row">
          <div>
            <div className="fs-title">
              <Orbit size={20} /> Farshore <small>{count}/7</small>
            </div>
            <div className="fs-funds">
              {fmt(s.credits)} cr · {f.alloy} {resourceLabel.toLowerCase()} ·{' '}
              {s.sandboxRules?.unlimitedActions ? '∞' : s.actionsRemaining} AP
            </div>
          </div>
          <button data-testid="fs-close" aria-label="Close Farshore" onClick={close}>
            <X />
          </button>
        </div>
        <nav aria-label="Farshore views">
          {tabs.map((t) => (
            <button key={t} data-testid={'fs-' + t} aria-pressed={tab === t} onClick={() => go(t)}>
              {t === 'Chart' ? (
                <Telescope size={16} />
              ) : t === 'Crew' ? (
                <Users size={16} />
              ) : (
                <Orbit size={16} />
              )}
              {t}
              {t === 'Outposts' && pending != null ? ' •' : ''}
            </button>
          ))}
        </nav>
      </header>
      <div className="fs-body" ref={body}>
        {notice && (
          <div role="status" className="fs-notice">
            {notice}
          </div>
        )}
        {tab === 'Chart' &&
          (m ? (
            <Wreck {...ctx} />
          ) : (
            <>
              <button
                type="button"
                className="dp-subcollapse"
                data-testid="fs-chart-collapse"
                aria-expanded={chartOpen}
                onClick={toggleChartOpen}
              >
                <span>Sector Star Chart · {count}/7 surveyed</span>
                <ChevronDown size={16} className={chartOpen ? 'dp-rot' : ''} aria-hidden="true" />
              </button>
              {chartOpen && <Chart f={f} index={i} select={visit} />}
              <small>
                {w.type} · {w.moons} {w.moons === 1 ? 'moon' : 'moons'} · Ore {w.richness}/4
              </small>
              <div className="fs-row">
                <h2>{w.name}</h2>
                <b>
                  {site?.base?.kind ??
                    (site ? 'Surveyed' : canReach(f, i) ? 'Signal found' : 'Out of range')}
                </b>
              </div>
              <p>{w.detail}</p>
              {site ? (
                <>
                  <div className="fs-line">
                    <small>
                      {w.story.ship} · {teams[site.crew].name}
                    </small>
                    <h3>{w.story.tracks[site.choice][1]}</h3>
                    <p>{w.story.tracks[site.choice][2]}</p>
                    <p className="fs-bright">{benefit[site.choice]} at this outpost</p>
                    <details key={i}>
                      <summary>Recovered logs · {logCount(site.logs)}/3</summary>
                      {w.story.tracks.map(([text], k) =>
                        site.logs & (1 << k) ? (
                          <p key={k}>
                            <b>{names[k]}</b> · {text}
                          </p>
                        ) : null,
                      )}
                    </details>
                  </div>
                  {i === 6 && (
                    <div className="fs-notice">
                      Sector complete · Every outpost earns 100 extra credits per year.
                    </div>
                  )}
                  <Colony key={i} i={i} ap={ap} {...ctx} />
                  {count < 7 && (
                    <button
                      className="fs-btn fs-main"
                      onClick={() => visit(f.sites.findIndex((v, j) => !v && canReach(f, j)))}
                    >
                      Next signal <ChevronRight size={16} />
                    </button>
                  )}
                </>
              ) : canReach(f, i) ? (
                <>
                  <div className="fs-line">
                    <small>
                      <Radio size={14} /> {w.story.ship} · Derelict
                    </small>
                    <p>{w.story.question}</p>
                  </div>
                  <div className="fs-row">
                    <h3>Choose your specialist</h3>
                  </div>
                  <div className="fs-pick">
                    {teams.map((v, k) => (
                      <button
                        key={k}
                        data-testid={'fs-pick-' + k}
                        aria-pressed={crew === k}
                        onClick={() => pick(k)}
                      >
                        {v.name}
                        <span>{v.role}</span>
                      </button>
                    ))}
                  </div>
                  <p>
                    {teams[crew].perk}{' '}
                    {crewRank(f, crew) > 0 ? '+' + crewRank(f, crew) * 100 + ' cr crew bonus.' : ''}
                  </p>
                  <button
                    className="fs-btn fs-main"
                    data-testid="fs-board"
                    disabled={!ap}
                    onClick={() => act({ do: 'board', site: i, crew })}
                  >
                    {ap ? 'Board ' + w.story.ship + ' · 1 AP' : 'Age up to refresh AP'}
                  </button>
                  <p>
                    {earned(s,'map')&&'Family chart · +300 cr · '}
                    {earned(s,'forge')&&'Workshop · +1 durasteel · '}
                    {s.ownedStarshipIds.length
                      ? `Personal starship · +1 ${resourceLabel.toLowerCase()} on recovery`
                      : 'Guild shuttle · No starship required'}
                    {(s.combatProgression?.equippedPerkIds ?? []).length > 0
                      ? ` · Fleet Ace perks: +${Math.min(3, (s.combatProgression?.equippedPerkIds ?? []).length) * 150} cr salvage bonus`
                      : ''}
                  </p>
                </>
              ) : (
                <div className="fs-box">
                  <h3>Route locked</h3>
                  <p>
                    {i === 6
                      ? 'Survey all six outer worlds to reach the final signal.'
                      : 'Solve a mystery on a connected world to unlock this route.'}
                  </p>
                </div>
              )}
            </>
          ))}
        {tab === 'Outposts' && (
          <>
            <small>
              {totals.bases} outposts · {fmt(totals.residents)} residents
            </small>
            <h2>
              +{fmt(totals.credits)} cr · +{totals.alloy} alloy
            </h2>
            <p>Next year’s production · {fmt(f.income)} cr earned so far</p>
            {pending != null && (
              <section className="fs-box">
                <small>{f.sites[pending]!.base!.name} · Production paused</small>
                <h3>{crisis(f)[0]}</h3>
                <p>{crisis(f)[1]}</p>
                <button
                  className="fs-option"
                  disabled={f.alloy < 2 || f.sites[pending]!.base!.improvements >= 5}
                  onClick={() => act({ do: 'respond', invest: true })}
                >
                  <b>{crisis(f)[2]}</b>
                  <span>
                    {f.sites[pending]!.base!.improvements >= 5
                      ? 'Fully improved'
                      : '2 alloy · +60 cr every year'}
                  </span>
                </button>
                <button
                  className="fs-option"
                  data-testid="fs-free"
                  onClick={() => act({ do: 'respond', invest: false })}
                >
                  <b>{crisis(f)[3]}</b>
                  <span>Free · +{welcome(s)} residents</span>
                </button>
              </section>
            )}
            {m && (
              <button className="fs-btn fs-main" onClick={() => visit(m.site)}>
                Finish {planet(f, m.site).story.ship} to visit outposts
              </button>
            )}
            {count === 0 && !m && (
              <button className="fs-btn fs-main" onClick={() => visit(0)}>
                Survey your first world
              </button>
            )}
            {f.sites.map((v, j) => {
              if (!v) return null;
              const b = v.base,
                y = forecast(f, j);
              return (
                <button key={j} className="fs-option" disabled={!!m} onClick={() => visit(j)}>
                  <b>{b?.name ?? planet(f, j).name} →</b>
                  <span>
                    {b
                      ? b.kind + ' · Tier ' + b.tier + ' · ' + b.residents + ' residents'
                      : 'Open site · Establish an outpost'}
                  </span>
                  {b && (
                    <span>
                      {pending === j
                        ? 'Awaiting decision'
                        : y.credits + ' cr + ' + y.alloy + ' alloy / yr'}
                    </span>
                  )}
                </button>
              );
            })}
            {count > 0 && (
              <button
                className="fs-btn"
                data-testid="fs-buy"
                disabled={f.alloy >= 999 || s.credits < alloyPrice}
                onClick={() => act({ do: 'buyAlloy' })}
              >
                Buy 1 alloy · {alloyPrice} cr
              </button>
            )}
            <p>
              Every three operating years one community asks for help. Production there pauses until you
              reply. Your heir inherits the chart, alloy and outposts.
            </p>
          </>
        )}
        {tab === 'Crew' && (
          <>
            <small>Expedition journal</small>
            <h2>Your crew</h2>
            <p>
              Each mission adds 100 cr to that specialist’s future rewards. The first three unlock
              journal entries.
            </p>
            {teams.map((v, k) => {
              const rank = crewRank(f, k);
              return (
                <section className="fs-box" key={k}>
                  <small>
                    {v.role} · {rank} {rank === 1 ? 'survey' : 'surveys'}
                  </small>
                  <h3>{v.name}</h3>
                  <p>{v.perk}</p>
                  <p className="fs-bright">“{v.story[Math.min(rank, 3)]}”</p>
                  {rank > 0 && (
                    <details>
                      <summary>Earlier entries & decisions</summary>
                      {v.story.slice(0, Math.min(rank, 3)).map((t) => (
                        <p key={t}>“{t}”</p>
                      ))}
                      {f.sites.map((rec, j) =>
                        rec?.crew === k ? (
                          <p key={j}>
                            {planet(f, j).name} · {planet(f, j).story.tracks[rec.choice][1]}
                          </p>
                        ) : null,
                      )}
                    </details>
                  )}
                </section>
              );
            })}
          </>
        )}
      </div>
    </dialog>
  );
}
