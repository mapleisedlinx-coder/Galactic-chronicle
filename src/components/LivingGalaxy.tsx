import { position } from '../engine/pulseModel';
import { localEconomy } from '../engine/regions';
import React, { useState, useRef, useEffect } from 'react';
import {
  ArrowRight,
  ChevronDown,
  Telescope,
  Users,
  Trophy,
  Briefcase,
  Landmark,
  Orbit,
  ScrollText,
  X,
  CalendarPlus,
} from 'lucide-react';
import { playDatapadTone } from '../engine/sound';
import { useCollapsiblePreference } from '../hooks/useCollapsiblePreference';
import type { CharacterState as Player, GameCatalog } from '../engine/types';
import { formatGalacticYear } from '../engine/engine';
import {
  activateWorld,
  careers,
  challengeCode,
  climates,
  emblems,
  goals,
  governments,
  ideologies,
  industries,
  profit,
  score,
  stages,
  traitNames,
  worldIncome,
  type Desk,
  type World,
} from '../engine/livingWorld';
import { exampleCharter, worldMenu, type Charter } from '../engine/worldActions';
import { specialists, fuelCost, reachable, type Survey } from '../engine/survey';
import { CharacterAvatar } from './CharacterAvatar';
import type { ExpansionCommitFn } from './ExpansionPanels';
import backdrop from '../assets/images/scene_frontier_homestead_meadow_1797101745251.jpg';
import './livingGalaxy.css';

const desks = [
  ['People', Users],
  ['Work', Briefcase],
  ['Council', Landmark],
  ['Frontier', Telescope],
  ['League', Trophy],
  ['Legacy', ScrollText],
] as const;
const credits = (n: number) => n.toLocaleString() + ' cr';

function CollapsibleWorldBox({
  sectionKey,
  title,
  className = '',
  children,
}: {
  sectionKey: string;
  title: React.ReactNode;
  className?: string;
  children: React.ReactNode;
}) {
  const [isOpen, toggleOpen] = useCollapsiblePreference(`world_box_${sectionKey}`, true);
  return (
    <section
      className={`world-box world-box-collapsible ${className}`.trim()}
      data-collapsed={isOpen ? 'false' : 'true'}
    >
      <button
        type="button"
        className="world-box-toggle"
        aria-expanded={isOpen}
        onClick={() => {
          playDatapadTone('nav');
          toggleOpen();
        }}
      >
        <h4>{title}</h4>
        <span className="world-box-chevron" aria-hidden="true">
          <ChevronDown size={15} className={isOpen ? 'world-chevron-open' : ''} />
        </span>
      </button>
      {isOpen && <div className="world-box-body">{children}</div>}
    </section>
  );
}

function RouteMap({ v, play }: { v: Survey; play: (id: string) => void }) {
  return (
    <CollapsibleWorldBox sectionKey="route_map" title={v.sector}>
      <p>
        {specialists[v.specialist]} · {v.fuel} supplies · {v.hull} hull · {credits(v.cargo)}
      </p>
      <div className="world-lanes">
        {v.map.map((line, i) =>
          line.map((site, j) =>
            i === v.path.length && reachable(v, j) ? (
              <button
                type="button"
                key={i * 3 + j}
                data-status="next"
                data-testid={'lane-' + j}
                onClick={() => play('move' + j)}
              >
                {site} · {fuelCost(site)}
              </button>
            ) : (
              <span key={i * 3 + j} data-status={v.path[i] === j ? 'visited' : 'idle'}>
                {site}
              </span>
            ),
          ),
        )}
      </div>
      <p aria-live="polite">{v.log}</p>
      {v.puzzle != null && <h4>{[1, 2, 3, 4].map((i) => i * v.puzzle!).join('  ·  ')} · ?</h4>}
      {v.puzzle == null && (
        <p>
          Tap a gold route to travel. The number shows supply cost. Storms cost hull. Caches restore
          supplies. Relays reveal clues. Reach the vault or return early to keep your cargo.
        </p>
      )}
    </CollapsibleWorldBox>
  );
}
export function CompareLives({ state: s }: { state: Player }) {
  const w = s.world;
  const [other, setOther] = useState('');
  if (!w) return null;
  const code = challengeCode(w),
    m = /^GC4-(\d{1,6})-(\d{1,9})$/.exec(other.trim().toUpperCase());
  const diff = m && Number(m[1]) === w.challenge ? (w.finalScore ?? score(s, w)) - Number(m[2]) : null;
  return (
    <div className="space-y-2 text-xs leading-relaxed text-slate-300">
      <p className="font-semibold text-sky-200">
        Generation {s.generation ?? 1} · {score(s, w).toLocaleString()} galaxy points
      </p>
      <p>
        {w.trips} surveys · {w.firms.length} companies · {w.league.titles} titles · {w.completed.length}
        /4 wishes
      </p>
      {w.ancestors.map((a, i) => (
        <p key={i}>
          {a.name} · age {a.age} · {credits(a.peak)} peak · {a.points} pts
        </p>
      ))}
      {code && (
        <>
          <p>
            {w.finalScore != null
              ? 'Final score · ' + w.finalScore
              : `Year ${s.currentYear - w.started}/10 · share this start`}
          </p>
          <code
            className="block rounded bg-black/30 p-3 text-sm text-sky-100 select-all"
            style={{ userSelect: 'all' }}
          >
            {code}
          </code>
          <p>
            Score for savings, surveys, titles, wishes, support, professional experience and rank. Share
            your result code to compare offline.
          </p>
          <input
            aria-label="Friend’s score code"
            className="min-h-11 w-full rounded bg-black/40 p-2"
            placeholder="Friend’s score code"
            value={other}
            onChange={(e) => setOther(e.target.value)}
          />
          {other && (
            <p>
              {diff == null
                ? 'Enter a result from the same challenge.'
                : diff === 0
                  ? 'Tied!'
                  : `You are ${Math.abs(diff)} points ${diff > 0 ? 'ahead' : 'behind'}.`}
            </p>
          )}
        </>
      )}
    </div>
  );
}
function Archive({ state: s, w }: { state: Player; w: World }) {
  return (
    <>
      <CollapsibleWorldBox sectionKey="legacy_compare" title="Dynasty Score & Comparison">
        <CompareLives state={s} />
      </CollapsibleWorldBox>
      <CollapsibleWorldBox sectionKey="legacy_wishes" title="Lifetime wishes · 500 cr each">
        {w.wishes.map((i) => (
          <p key={i} className={w.completed.includes(i) ? 'world-good' : ''}>
            {w.completed.includes(i) ? '✓' : '○'} {goals[i]}
          </p>
        ))}
      </CollapsibleWorldBox>
      <CollapsibleWorldBox sectionKey="legacy_museum" title={`Museum · ${w.finds.length}`}>
        <p>
          {w.finds.join(' · ') ||
            'Collect childhood keepsakes or return with relics from the frontier.'}
        </p>
        <p>{w.species.length ? 'First contact · ' + w.species.join(' · ') : ''}</p>
        <h4>Hidden honors</h4>
        <p>{w.badges.join(' · ') || 'Five secret portrait titles remain undiscovered.'}</p>
      </CollapsibleWorldBox>
      <CollapsibleWorldBox sectionKey="legacy_album" title="Family album">
        <div className="world-photos">
          {w.photos
            .slice()
            .reverse()
            .map((p, i) => (
              <div key={i}>
                <CharacterAvatar
                  name={p.name}
                  speciesId={p.species}
                  factionId={p.faction}
                  age={p.age}
                  size="lg"
                />
                <b>
                  {p.name} · {p.age}
                </b>
                <span>{p.label}</span>
                {i === 0 && w.badges.length > 0 && (
                  <span className="world-good">✦ {w.badges.at(-1)}</span>
                )}
              </div>
            ))}
        </div>
      </CollapsibleWorldBox>
    </>
  );
}
function CharterEditor({ value: v, set }: { value: Charter; set: (c: Charter) => void }) {
  return (
    <CollapsibleWorldBox sectionKey="council_charter" title="Faction charter">
      <label>
        Faction name
        <input
          aria-label="Faction name"
          maxLength={28}
          value={v.name}
          onChange={(e) => set({ ...v, name: e.target.value })}
        />
      </label>
      <div className="world-emblems">
        {emblems.map((e, i) => (
          <button
            type="button"
            key={e}
            aria-label={`Emblem ${i + 1}`}
            aria-pressed={v.emblem === i}
            onClick={() => set({ ...v, emblem: i })}
          >
            {e}
          </button>
        ))}
      </div>
      <label>
        Government
        <select
          value={v.government}
          onChange={(e) => set({ ...v, government: Number(e.target.value) })}
        >
          {governments.map((g, i) => (
            <option key={g} value={i}>
              {g}
            </option>
          ))}
        </select>
      </label>
      <p>
        {
          [
            'Elect a new leader if support falls below 25.',
            'An heir inherits the leadership.',
            'Founding directors stay in power.',
          ][v.government]
        }
      </p>
      <label>
        Ideology
        <select value={v.ideology} onChange={(e) => set({ ...v, ideology: Number(e.target.value) })}>
          {ideologies.map((g, i) => (
            <option key={g} value={i}>
              {g}
            </option>
          ))}
        </select>
      </label>
      <p>
        {
          [
            'Fund public services for support.',
            'Boost company revenue by 20%.',
            'Earn 30% more for returned survey cargo.',
          ][v.ideology]
        }
      </p>
    </CollapsibleWorldBox>
  );
}
interface Props {
  state: Player;
  catalog: GameCatalog;
  commit: ExpansionCommitFn;
  advance: () => void;
}
function Console({ state: s, catalog: c, commit, advance, close }: Props & { close: () => void }) {
  const w = s.world!;
  const [desk, choose] = useState<Desk | 'News'>(w.survey ? 'Frontier' : 'News');
  const [navOpen, toggleNavOpen] = useCollapsiblePreference('world_console_nav', true);
  const [charter, setCharter] = useState(exampleCharter);
  const dialog = useRef<HTMLDialogElement>(null);
  const inner = useRef<HTMLDivElement>(null);
  const [message, notify] = useState('');
  useEffect(() => {
    const el = dialog.current!;
    el.showModal();
    return () => el.close();
  }, []);
  const menu = desk === 'News' ? null : worldMenu(s, c, desk, charter);
  const groups = Array.from(new Set(menu?.options.map((a) => a.group)));
  const role = careers[w.role];
  const chamber = w.faction;
  const worldName = (id: string) => c.planets.find((p) => p.id === id)?.name ?? id;
  const delta = w.lastDelta;
  function perform(id: string) {
    if (!menu) return;
    const result = menu.perform(id);
    notify(result.message);
    if (result.success) commit(result.state, result.message, 'confirm');
    if (desk === 'Frontier' || id === 'found') inner.current?.scrollTo(0, 0);
  }
  function navigate(next: typeof desk) {
    choose(next);
    notify('');
    inner.current?.scrollTo(0, 0);
  }
  return (
    <dialog
      ref={dialog}
      className="world-dialog"
      aria-label="Living Galaxy"
      onCancel={close}
      onKeyDown={(e) => e.stopPropagation()}
    >
      <header>
        <div className="world-row">
          <button type="button" onClick={() => navigate('News')} className="world-home">
            <Orbit size={18} /> Living Galaxy
          </button>
          <button type="button" aria-label="Close Living Galaxy" onClick={close}>
            <X size={19} />
          </button>
        </div>
        <div className="world-row world-balance">
          <span>
            Age {s.age} · {formatGalacticYear(s.currentYear)}
          </span>
          <div className="world-row">
            <strong>
              {credits(s.credits)} · {s.actionsRemaining} AP
            </strong>
            <button
              type="button"
              className="world-nav-toggle"
              aria-expanded={navOpen}
              onClick={() => {
                playDatapadTone('nav');
                toggleNavOpen();
              }}
            >
              <span>{desk}</span>
              <ChevronDown size={14} className={navOpen ? 'world-chevron-open' : ''} />
            </button>
          </div>
        </div>
        {navOpen && (
          <nav>
            {desks.map(([key, Icon]) => (
              <button
                key={key}
                type="button"
                data-testid={'desk-' + key}
                aria-pressed={desk === key}
                onClick={() => navigate(key)}
              >
                <Icon size={14} />
                {key}
              </button>
            ))}
          </nav>
        )}
      </header>
      <div ref={inner} className="world-scroll">
        {desk === 'News' && (
          <>
            <div
              className="world-cover"
              style={{
                backgroundImage: `linear-gradient(0deg,#081321 3%,#08132125 98%),url(${backdrop})`,
              }}
            >
              <small>THE GALACTIC RECORD</small>
              <h3>{worldName(s.currentPlanetId)}</h3>
              <p>
                {climates[w.climate].name} · Market index {Math.round(climates[w.climate].price * 100)}
              </p>
            </div>
            {delta && (
              <CollapsibleWorldBox
                key={delta.year}
                sectionKey="news_delta"
                className="world-delta"
                title={`Year in review · ${formatGalacticYear(delta.year)}`}
              >
                <div className="world-row">
                  {[credits(delta.credits), delta.health + ' HP', delta.morale + ' morale'].map(
                    (v, i) => (
                      <strong key={i} className={v.startsWith('-') ? 'world-loss' : 'world-good'}>
                        {!v.startsWith('-') && parseInt(v) !== 0 ? '+' : ''}
                        {v}
                      </strong>
                    ),
                  )}
                </div>
              </CollapsibleWorldBox>
            )}
            <CollapsibleWorldBox sectionKey="news_front_page" title="Front page">
              {w.news.map((n, i) => (
                <div key={i} className="world-news">
                  <small>{formatGalacticYear(n.year)}</small>
                  <p>{n.text}</p>
                </div>
              ))}
            </CollapsibleWorldBox>
          </>
        )}
        {desk === 'People' && (
          <>
            <CollapsibleWorldBox sectionKey="people_personality" title="Personality">
              {traitNames.map((n, i) => (
                <div className="world-row" key={n}>
                  <span>
                    {n} · {w.traits[i]}
                  </span>
                  <meter max={10} value={w.traits[i]} />
                </div>
              ))}
              <p>
                Share to unlock apologies. Compete for political favors. Curiosity lets you decode
                clues.
              </p>
              {w.succession && (
                <p>
                  Chosen heir · {s.relationships.find((r) => r.id === w.succession)?.name}{' '}
                  {w.split ? '· contested' : ''}
                </p>
              )}
            </CollapsibleWorldBox>
          </>
        )}
        {desk === 'Work' && (
          <CollapsibleWorldBox
            sectionKey="work_holdings"
            title={
              role
                ? role[w.rank ? 2 + w.rank : 0] + ' · ' + w.practice + ' XP'
                : 'Vocations & holdings'
            }
          >
            <p className="text-xs text-[#94A3B8]">
              Company HQ, corporate charters, and House Politics are managed in Career → Company HQ.
            </p>
            <p>Rank up at 3 and 6 XP. A vocation pays alongside your regular job.</p>
            <p className="world-good">Projected net · {credits(worldIncome(s, w, localEconomy(s, c).business,c))} per year</p>
            {w.firms.map((f) => (
              <p key={f.kind}>
                {f.board?.name ?? industries[f.kind]} · {f.staff} staff · {f.sites} sites · product {f.product} ·{' '}
                {credits(profit(f, w, localEconomy(s, c).business, s,c))}
                {f.crisis ? ' · Strike' : ''}
              </p>
            ))}
            {Object.entries(w.land).map(([id, v]) => (
              <p key={id}>
                {worldName(id)} · {stages[v - 1]}
              </p>
            ))}
          </CollapsibleWorldBox>
        )}
        {desk === 'Council' && (
          <>
            <CollapsibleWorldBox
              sectionKey="council_assembly"
              title={`${w.office ? 'Assembly chair' : 'Assembly challenger'} · ${w.votes}% support`}
            >
              <meter value={w.votes} max={100} />
              <p>
                {w.coalition.length} allies · {w.scandal} pieces of evidence
              </p>
              <p>
                Build a coalition through friendships. Lose office below 35% support. Win the chair to
                charter a faction.
              </p>
              {w.collapsed.length > 0 && (
                <p>
                  Fallen governments ·{' '}
                  {w.collapsed.map((id) => c.factions.find((f) => f.id === id)?.name ?? id).join(', ')}
                </p>
              )}
            </CollapsibleWorldBox>
            {chamber ? (
              <CollapsibleWorldBox
                sectionKey="council_chamber"
                title={`${emblems[chamber.emblem]} ${chamber.name}`}
              >
                <p>
                  {governments[chamber.government]} · {ideologies[chamber.ideology]} · {chamber.leader}
                </p>
                <p>{chamber.worlds.map(worldName).join(', ') || 'No territory yet'}</p>
              </CollapsibleWorldBox>
            ) : (
              <CharterEditor value={charter} set={setCharter} />
            )}
          </>
        )}
        {desk === 'Frontier' && (
          <>
            {w.survey ? (
              <RouteMap v={w.survey} play={perform} />
            ) : (
              <CollapsibleWorldBox sectionKey="frontier_courier" title="The missing courier">
                <p>
                  Pick a specialist for a seven-stop voyage or let the crew decide. An automatic survey
                  uses the standard expedition rewards.
                </p>
              </CollapsibleWorldBox>
            )}
            <CollapsibleWorldBox
              sectionKey="frontier_signal"
              title={w.solved ? 'Case closed' : `Signal mystery · ${w.clues.length}/3 clues`}
            >
              {w.clues.map((clue) => (
                <p key={clue}>{clue}</p>
              ))}
              {!w.clues.length && <p>Investigate relay stations to trace the missing crew.</p>}
            </CollapsibleWorldBox>
          </>
        )}
        {desk === 'League' && (
          <CollapsibleWorldBox
            sectionKey="league_standings"
            title={`Galactic Cup · Round ${w.league.round + 1}/4`}
          >
            <p>
              {w.league.titles} titles ·{' '}
              {['Independent', 'Portside Motors', 'Helix Racing'][w.league.sponsor]}
            </p>
            {w.league.points
              .map((points, i) => ({
                points,
                name: [s.name, w.people[0].name, 'Jun Riva', 'Sol Pyre'][i],
              }))
              .sort((a, b) => b.points - a.points)
              .map(({ points, name }, i) => (
                <div className="world-row" key={i}>
                  <span>
                    {i + 1} · {name}
                  </span>
                  <b>{points} pts</b>
                </div>
              ))}
            <p>
              10 points for first, 6 for a podium, 2 for entering. Finish four races in the outright
              lead for 8,000 cr.
            </p>
            <p className="world-good">{w.league.last}</p>
          </CollapsibleWorldBox>
        )}
        {desk === 'Legacy' && <Archive state={s} w={w} />}
        {groups.map((group) => {
          const person = desk === 'People' ? w.people.find((p) => p.name === group) : undefined;
          return (
            <CollapsibleWorldBox key={group} sectionKey={`group_${desk}_${group}`} title={group}>
              {person && (
                <>
                  <p>
                    {person.age} · {position(person)} · {person.ambition} · {(person.savings ?? 0).toLocaleString()} cr
                  </p>
                  <p>
                    Bond {person.bond} · Grudge {person.grudge}
                    {person.partner ? ' · Married to ' + person.partner : ''} {person.house}
                  </p>
                </>
              )}
              {menu?.options
                .filter((a) => a.group === group)
                .map((a) => (
                  <button
                    key={a.id}
                    data-testid={'world-' + a.id}
                    type="button"
                    disabled={!!a.locked}
                    onClick={() => perform(a.id)}
                    className="world-option"
                  >
                    <span>
                      <b>{a.label}</b>
                      <small>{a.hint}</small>
                    </span>
                    <strong>
                      {a.locked ||
                        [a.ap ? a.ap + ' AP' : '', a.cost ? credits(a.cost) : '']
                          .filter(Boolean)
                          .join(' · ') ||
                        'Select'}
                    </strong>
                  </button>
                ))}
            </CollapsibleWorldBox>
          );
        })}
      </div>
      <footer>
        {message && <p role="status">{message}</p>}
        <div className="world-row">
          <button type="button" onClick={() => navigate('News')}>
            Newspaper
          </button>
          <button
            data-testid="world-age"
            type="button"
            onClick={() => {
              advance();
              navigate('News');
            }}
          >
            <CalendarPlus size={16} />
            One more year
          </button>
        </div>
      </footer>
    </dialog>
  );
}

export function LivingGalaxy(props: Props) {
  const [open, setOpen] = useState(false);
  const s = props.state;
  const blocked = Boolean(
    !s.alive ||
    s.prison ||
    s.pendingEventId ||
    s.pendingTransitionId ||
    s.pendingCareerMilestoneId ||
    s.electionState?.pendingResolution ||
    s.worldStory?.pendingArrival ||
    s.pendingPromotionOffer,
  );
  useEffect(() => {
    if (blocked) setOpen(false);
  }, [blocked]);
  return (
    <>
      <button
        type="button"
        data-testid="living-galaxy" data-wf-launch={s.world?'living-galaxy':undefined}
        disabled={blocked}
        className="world-launch"
        onClick={() => {
          if (!s.world)
            props.commit(activateWorld(s), 'Living Galaxy enabled for this life.', 'confirm');
          setOpen(true);
        }}
      >
        <Orbit size={23} />
        <span>
          <b>{s.world ? 'Living Galaxy' : 'Enable Living Galaxy'}</b>
          <small>
            {s.world?.survey
              ? 'Resume frontier survey'
              : (s.world?.news[0]?.text ??
                'Add evolving markets, friends and new careers to this save')}
          </small>
        </span>
        <ArrowRight size={16} />
      </button>
      {open && !blocked && s.world && <Console {...props} close={() => setOpen(false)} />}
    </>
  );
}
