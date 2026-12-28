import { actionCostLabel } from '../engine/actionCostLabel';
import { DirectoryContext } from './wayfinding';
import { getBonusApStatus } from '../engine/actionPoints';
import { useContext, useState, type CSSProperties } from 'react';
import {
  Album,
  Coins,
  Compass,
  Check,
  HeartHandshake,
  Hourglass,
  Sparkles,
  Send,
  UserRound,
  ChevronRight,
  ArrowLeft,
  NotebookText,
  Radio,
  Sprout,
  Telescope,
  TrainFront,
  Utensils,
  Wrench,
  Zap,
} from 'lucide-react';
import type { CharacterState as Life } from '../engine/types';
import type { ExpansionCommitFn } from './ExpansionPanels';
import { contacts, mailLocked, type Contact } from '../engine/letters';
import {
  availableDreams,
  legendGuide,
  liveLegend,
  outlook,
  pitch,
  type LegendAction,
} from '../engine/legends';
import {
  stories,
  opportunities,
  callbackText,
  unusedFavors,
  epilogue,
  earned,
  success,
  temperaments,
  endings,
  dreams,
  type Chapter,
  type Dream,
} from '../engine/legendStories';
import './legends.css';

const marks = {
  table: Utensils,
  voice: Radio,
  route: TrainFront,
  forge: Wrench,
  map: Telescope,
  garden: Sprout,
  rescue: Compass,
  press: NotebookText,
};
function signature(s: Life, p: Contact, people: Contact[]) {
  const others = people.filter((v) => v.name === p.name && v.role === p.role);
  const age = s.relationships.find((r) => r.id === p.id)?.age;
  return (
    p.name +
    ' · ' +
    p.role +
    (others.length > 1 ? ' ' + (others.findIndex((v) => v.id === p.id) + 1) : '') +
    (age != null ? ' · ' + age : '')
  );
}
const palette = (key: Dream) => ({ '--ink': stories[key].color }) as CSSProperties;
function Perk({ s, dream }: { s: Life; dream: Dream }) {
  const has = earned(s, dream);
  return (
    <div className="lg39-perk">
      {has ? <Check size={17} /> : <Sparkles size={17} />}
      <div>
        <small>{has ? 'Family perk active' : 'Partnership reward'}</small>
        {stories[dream].perk}
      </div>
    </div>
  );
}

// The scene changes with the project. Windows come on as the story progresses.
function Vista({ dream, phase }: { dream: Dream; phase: number }) {
  const shore = dream === 'route' || dream === 'rescue';
  const Icon = marks[dream];
  const seed = dreams.indexOf(dream) + 1;
  return (
    <div className="lg39-vista">
      <svg aria-hidden viewBox="0 0 410 108" preserveAspectRatio="xMidYMid slice">
        <circle cx={302} cy="55" r="65" fill="currentColor" opacity=".12" />
        <circle cx={302} cy="55" r="50" fill="currentColor" opacity=".24" />
        <circle cx="302" cy="55" r="39" fill="currentColor" />
        <path d="M251 74Q225 72 309 46T343 39" fill="none" stroke="#fffa" strokeWidth="1.6" />
        {Array.from({ length: 43 }, (_, k) => (
          <circle
            key={k}
            cx={(k * 71 + seed * 3) % 400}
            cy={(k * k * 13 + 4 * seed) % 82}
            r={k % 4 ? 0.7 : 1.2}
            fill="#fff"
            opacity={k % 5 ? 0.7 : 0.45}
          />
        ))}
        <path
          d="M0 60L46 68 99 44 115 57 140 48 165 64 189 61 216 72 243 54 266 69 299 78 368 60 402 38 410 31V108H0Z"
          fill="#241f39"
          opacity=".72"
        />
        <g fill="#13182d">
          {Array.from({ length: 34 }, (_, k) => {
            const x = k * 13,
              h = 10 + (((k + 1) * seed * 17 + k * k * 11) % 48);
            if (k >= 18 && k < 27) return null;
            return (
              <g key={k}>
                <path d={`M${x} 100v-${h}l11 -4v${h + 4}Z`} />
                <rect x={x + 5} y={80 - h} width="1" height="23" />
                {Array.from({ length: phase + 2 }, (_, j) => (
                  <rect
                    key={j}
                    x={x + 3 + (j % 2) * 5}
                    y={100 - h + Math.floor(j / 2) * 6 + 3}
                    width="2.5"
                    height="2"
                    fill="currentColor"
                    opacity=".9"
                  />
                ))}
              </g>
            );
          })}
          {shore ? (
            <>
              <path d="M201 90H402V108H201Z" fill="#253043" />
              <path d="M206 95H318M282 102H347M222 106H270" stroke="currentColor" opacity=".65" />
              <path d="M248 76h23l4-8h21l7 8h19l-10 12h-50Z" />
              <path d="M278 71H294" stroke="currentColor" />
            </>
          ) : dream === 'garden' || dream === 'table' ? (
            <>
              <path
                d="M229 98a47 47 0 0 1 94 0"
                fill="#17203e"
                stroke="currentColor"
                strokeWidth="2"
              />
              <path
                d="M241 100Q247 51 276 51Q304 51 311 100M276 51V98M232 77H317"
                fill="none"
                stroke="currentColor"
                opacity=".7"
              />
              <path d="M262 98V81l-9 3 6-9-5 2 11-17 10 16-3-1 6 9-11-3v17Z" />
            </>
          ) : (
            <>
              <path d="M246 96h12l6-37h4l5 37h18v4h-45Z" />
              <path d="M237 35q3 49 54 27Z" />
              <path d="M266 59l10-22" stroke="#13182d" strokeWidth="3" />
              <circle cx="276" cy="37" r="3" fill="#fff" />
            </>
          )}
          <path d="M0 93L118 86 175 97 218 94 241 104 343 98 410 89V108H0Z" />
        </g>
      </svg>
      <div>
        <small>
          <Icon size={14} />
          {stories[dream].field} ·{' '}
          {phase === 0
            ? 'Proposal'
            : phase === 1
              ? 'In progress'
              : phase === 2
                ? 'Decision'
                : 'Epilogue'}
        </small>
        <h2>{stories[dream].title}</h2>
      </div>
    </div>
  );
}
function RecordView({
  s,
  c,
  inherited,
  act,
  people,
}: {
  s: Life;
  c: Chapter;
  inherited: boolean;
  act: (a: LegendAction) => void;
  people: Contact[];
}) {
  const d = stories[c.dream];
  const [copy, setCopy] = useState<'open' | 'copied'>();
  const canReturn = !inherited && c.ending === 'sold' && people.some((v) => v.id === c.id);
  const helper = c.ally ? c.ally + (c.allyRole ? ' (' + c.allyRole + ')' : '') : '';
  const story = `Galactic Chronicle · ${d.title}\nAt ${c.started}, ${c.owner} joined ${c.name} to ${d.goal.toLowerCase()}.\nAt ${c.ended} · ${endings[c.ending]}. ${epilogue(c)}${helper ? ' With help from ' + helper + '.' : ''}`;
  return (
    <article className="lg39-record" style={palette(c.dream)}>
      <small>
        {inherited ? c.owner + ' · ' : ''}Age {c.started}–{c.ended} · {endings[c.ending]}
      </small>
      {!inherited && c.ended === s.age ? <Vista dream={c.dream} phase={3} /> : <h3>{d.title}</h3>}
      <p>
        <strong>{c.name}</strong> · {c.role}
      </p>
      <p>
        {c.delegated ? 'You let them decide. ' : ''}
        {helper ? helper + ' came through for you. ' : ''}
        {epilogue(c)}
      </p>
      {c.echoed && c.ending !== 'repaired' && <p className="lg39-quote">{callbackText(c)}</p>}
      {success(c) && <Perk s={s} dream={c.dream} />}
      {canReturn && (
        <>
          <p>
            {c.ended >= s.age
              ? 'Come back next year to make amends.'
              : 'Repay your fee to restore the project and its family perk.'}
          </p>
          <button
            data-testid={'lg-repair-' + c.dream}
            className="lg39-option"
            disabled={
              mailLocked(s) ||
              s.age <= c.ended ||
              s.credits < 1200 ||
              (!s.sandboxRules?.unlimitedActions && !s.actionsRemaining)
            }
            onClick={() => act({ kind: 'repair', dream: c.dream })}
          >
            Make amends · 1,200 cr + 1 AP
          </button>
        </>
      )}
      <button
        className="lg39-link"
        data-testid={'lg-copy-' + (inherited ? 'old-' : '') + c.dream}
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(story);
            setCopy('copied');
          } catch {
            setCopy('open');
          }
        }}
      >
        <Send size={14} />
        {copy === 'copied' ? 'Story copied' : 'Copy my story'}
      </button>
      {copy === 'open' && (
        <textarea
          aria-label="Story to copy"
          readOnly
          onFocus={(e) => e.target.select()}
          value={story}
        />
      )}
    </article>
  );
}

type Props = {
  s: Life;
  commit: ExpansionCommitFn;
  initial: string;
  close: () => void;
  write: (id: string) => void;
  top: () => void;
};
export function Legends({ s, commit, initial, write, top, close }: Props) {
  const l = s.legends,
    a = l?.active,
    people = contacts(s),
    recent = l?.history[0];
  const routes = useContext(DirectoryContext);
  const [selection, choose] = useState(initial);
  const [preferred, setPreferred] = useState<Dream>();
  const options = availableDreams(s);
  const favors = unusedFavors(s);
  const bonusApStatus = getBonusApStatus(s);
  const [helperId, setHelper] = useState('');
  const [archive, setArchive] = useState(
    !a && (recent?.ended === s.age || l?.history.length === dreams.length || !people.length),
  );
  const [message, tell] = useState('');
  const lead = people.find((v) => v.id === (a?.id ?? selection)) ?? (!a ? people[0] : undefined);
  const unlocked = dreams.filter((k) => earned(s, k)).length;
  const free = !!s.sandboxRules?.unlimitedActions,
    has = free || s.actionsRemaining > 0,
    locked = mailLocked(s);
  function act(action: LegendAction) {
    const next = liveLegend(s, action);
    if (next === s) {
      tell('Check the requirements for this choice.');
      return;
    }
    const msg = next.chronicle[0].title;
    tell(msg);
    commit(next, msg, 'confirm');
    if (action.kind === 'repair' || action.kind === 'resolve') setArchive(true);
    top();
  }
  const view = (archive: boolean) => {
    setArchive(archive);
    tell('');
    top();
  };
  const dream =
    a?.dream ?? (preferred && options.includes(preferred) ? preferred : lead && pitch(s, lead));
  const ready = a && a.started < s.age;
  function option(
    id: string,
    title: string,
    detail: string,
    action: LegendAction,
    disabled = false,
  ) {
    return (
      <button
        key={id}
        className="lg39-option"
        data-testid={'lg-' + id}
        onClick={() => act(action)}
        disabled={locked || disabled}
      >
        <span>
          <strong>{title}</strong>
          <span>{detail}</span>
        </span>
        <ChevronRight size={17} />
      </button>
    );
  }
  function project(p: Contact, key: Dream) {
    const d = stories[key],
      m = outlook(s, p),
      guide = a && legendGuide(s, a, p);
    const goal = opportunities[key];
    const destination = routes.find((r) => r.id === 'jump-' + goal.route);
    const routeLock =
      goal.route === 'letters'
        ? undefined
        : key === 'route' && s.age < 18
          ? 'Age 18+'
          : key === 'press' && s.age < 17
            ? 'Age 17+'
            : destination?.locked;
    const suggested = !a ? pitch(s, p) : undefined;
    const ally = guide?.allies.find((v) => v.id === helperId) ?? guide?.allies[0];
    const prior = l?.history.find((c) => c.id === p.id && c.ending === 'sold');
    const resident = s.farshore?.sites.find((v) => v?.base)?.base;
    const mood = m.trust ? 'Trusted' : p.group === 3 ? 'Rival' : 'Building trust';
    return (
      <div className="lg39-project" style={palette(key)}>
        {!a && (
          <>
            <select
              aria-label="Choose a person"
              data-testid="lg-person"
              value={p.id}
              onChange={(e) => {
                choose(e.target.value);
                setPreferred(undefined);
              }}
            >
              {people.map((v) => (
                <option key={v.id} value={v.id}>
                  {signature(s, v, people)}
                </option>
              ))}
            </select>
            {options.length > 1 && (
              <select
                data-testid="lg-project"
                aria-label="Choose a project"
                value={key}
                onChange={(e) => setPreferred(e.target.value as Dream)}
              >
                {options.map((k) => (
                  <option key={k} value={k}>
                    {stories[k].title}
                    {suggested === k ? ' · Suggested' : earned(s, k) ? ' · Inherited' : ''}
                  </option>
                ))}
              </select>
            )}
          </>
        )}
        <Vista dream={key} phase={a ? (ready ? 2 : 1) : 0} />
        <div className="lg39-name">
          <div className="lg39-badge" aria-hidden>
            {p.name
              .split(' ')
              .slice(0, 2)
              .map((n) => n[0])
              .join('')}
          </div>
          <div>
            <h3>{p.name}</h3>
            <span>
              {p.role} · {temperaments[a?.temper ?? m.trait]} · {mood}
            </span>
          </div>
        </div>
        {m.memory && <p className="lg39-quote">“{m.memory}”</p>}
        {m.ambition && <p>Long-term goal · {m.ambition}</p>}
        {key === 'garden' && resident && <small>Frontier connection · {resident.name}</small>}
        <p className="lg39-story">{ready ? d.setback : '“' + d.pitch + '”'}</p>
        {locked && <p>Resolve the current decision before replying.</p>}
        {a?.goalAge != null ? (
          <div className="lg39-goal done" role="status">
            <small>
              <Check size={14} />
              Goal met at age {a.goalAge}
            </small>
            <strong>{goal.choice}</strong>
            {!ready && <span>This ending opens at age {a.started + 1}.</span>}
          </div>
        ) : (
          <div className="lg39-goal">
            <small>
              <Compass size={15} />
              Optional ending{routeLock ? ' · ' + routeLock : ''}
            </small>
            <strong>{goal.choice}</strong>
            <span>
              {ready && key === 'table'
                ? 'Keep a promise due this year in Letters.'
                : a
                  ? goal.objective
                  : 'After starting, ' + goal.objective[0].toLowerCase() + goal.objective.slice(1)}
            </span>
            {!a && <span>Earn a favor to recover 1 AP later.</span>}
            {a && !routeLock && (goal.route === 'letters' || destination) && (
              <button
                type="button"
                className="lg39-go"
                data-testid="lg-go"
                disabled={locked}
                onClick={() => {
                  if (goal.route === 'letters') write(s.mail?.promise?.id ?? p.id);
                  else if (destination) {
                    close();
                    destination.action();
                  }
                }}
              >
                {goal.route === 'letters' ? 'Open Letters' : 'Go to ' + destination?.label}
                <ChevronRight size={16} />
              </button>
            )}
          </div>
        )}
        {!a ? (
          <>
            {option(
              'work',
              d.start,
              '1 AP now · No cost next year',
              { kind: 'start', id: p.id, dream: key, opening: 'work' },
              !has,
            )}
            {option(
              'listen',
              'Hear them out',
              'Free (0 AP, 0 cr) · Decide next year. Backing them then costs 1 AP.',
              { kind: 'start', id: p.id, dream: key, opening: 'listen' },
            )}
            {s.age >= 16 &&
              option(
                'sponsor',
                'Bring in a sponsor',
                '+300 cr now · Buying back the rights will cost 600 cr.',
                { kind: 'start', id: p.id, dream: key, opening: 'sponsor' },
              )}
            <p className="lg39-muted">
              Choose one person this year. Their story continues when you age up.
            </p>
          </>
        ) : !ready ? (
          <div className="lg39-wait">
            <Hourglass size={18} />
            <span>
              Return at age {a.started + 1}
              <span>
                {a.opening === 'work'
                  ? 'You did the work together. No further cost.'
                  : a.opening === 'sponsor'
                    ? 'You took 300 cr. Set aside 600 cr to buy back the rights.'
                    : 'You agreed to listen. Save 1 AP to help next year.'}
              </span>
            </span>
          </div>
        ) : (
          guide && (
            <>
              {a.goalAge != null &&
                option(
                  'community',
                  goal.choice,
                  'Free (0 AP, 0 cr) · Family perk and a favor worth 1 AP. ' +
                    (p.officer != null
                      ? 'Officer trust stays the same.'
                      : 'Bond +' + Math.min(4, 100 - p.bond) + '.'),
                  { kind: 'resolve', decision: 'community' },
                )}
              {option(
                'protect',
                d.stand,
                actionCostLabel(s,guide.ap,guide.cost) +
                  ' · Family perk and ' +
                  (p.officer != null ? 'up to 1 trust' : 'up to 10 bond'),
                { kind: 'resolve', decision: 'protect' },
                !!((guide.cost && s.credits < guide.cost) || (guide.ap && !has)),
              )}
              {ally && (guide.cost || guide.ap) ? (
                <div className="lg39-favor">
                  {guide.allies.length > 1 && (
                    <label>
                      Choose a trusted ally
                      <select
                        data-testid="lg-ally-person"
                        value={ally.id}
                        onChange={(e) => setHelper(e.target.value)}
                      >
                        {guide.allies.map((v) => (
                          <option key={v.id} value={v.id}>
                            {signature(s, v, people)} · {v.officer != null ? 'Trust ' : 'Bond '}
                            {v.bond}
                          </option>
                        ))}
                      </select>
                    </label>
                  )}
                  {option(
                    'ally',
                    'Ask ' + ally.name + ' for help',
                    ally.role +
                      ' · Become partners for ' +
                      (ally.officer != null
                        ? '1 officer trust'
                        : Math.min(5, ally.bond) + ' bond') +
                      ' with your ally',
                    { kind: 'resolve', decision: 'ally', allyId: ally.id },
                  )}
                </div>
              ) : null}
              {s.age >= 16 &&
                option(
                  'sell',
                  d.sell,
                  '+1,200 cr · Betray their trust and face a backlash next year',
                  { kind: 'resolve', decision: 'sell' },
                )}
              {option(
                'delegate',
                'Let ' + p.name + ' decide',
                guide.vote
                  ? 'They will choose you as a partner. Free (0 AP, 0 cr).'
                  : 'They will go their own way. No new perk.',
                { kind: 'resolve', decision: 'delegate' },
              )}
              <p className="lg39-muted">{guide.reason} You can check Letters before you decide.</p>
            </>
          )
        )}
        <Perk s={s} dream={key} />
        {prior && (
          <button className="lg39-link" onClick={() => view(true)}>
            <HeartHandshake size={16} />
            Make amends in your legacy
          </button>
        )}
        <button className="lg39-link" data-testid="lg-write" onClick={() => write(p.id)}>
          <UserRound size={15} />
          Letters with {p.name}
        </button>
      </div>
    );
  }
  return (
    <div className="lg39">
      <div className="lg39-bar">
        <span>
          <Coins size={15} />
          {s.credits.toLocaleString('en-US')} cr
        </span>
        <span>
          <Zap size={14} />
          {free ? '∞' : s.actionsRemaining} AP
        </span>
        <button className="lg39-link" data-testid="lg-archive" onClick={() => view(!archive)}>
          {archive ? (
            <>
              <ArrowLeft size={15} />
              Story
            </>
          ) : (
            <>
              <Album size={15} /> Legacy {unlocked}/{dreams.length}
            </>
          )}
        </button>
      </div>
      {message && (
        <div role="status" className="lg39-status">
          {message}
        </div>
      )}
      {!!favors.length && !free && (
        <div className="lg39-favors">
          <span>
            <b>
              {favors.length === 1 ? 'One favor available' : favors.length + ' favors available'}
            </b>
            <br />
            {has
              ? 'Use a favor at 0 AP.'
              : bonusApStatus.capped
                ? `Annual bonus AP cap reached (${bonusApStatus.used}/${bonusApStatus.cap})`
                : stories[favors[0].dream].title}
          </span>
          {!has && (
            <button
              type="button"
              className="lg39-go"
              data-testid="lg-favor"
              disabled={locked || bonusApStatus.capped}
              onClick={() => act({ kind: 'favor', dream: favors[0].dream })}
            >
              {bonusApStatus.capped
                ? `Cap ${bonusApStatus.used}/${bonusApStatus.cap}`
                : 'Recover 1 AP'}
            </button>
          )}
        </div>
      )}
      {archive ? (
        <>
          <h2>
            Family legacy · {unlocked}/{dreams.length}
          </h2>
          <p className="lg39-muted">
            Successful partnerships pass their perks to your heir. Duplicate perks don’t stack.
          </p>
          {!l?.history.length && !l?.inherited.length && (
            <p>Help someone bring a project to life to leave a family record.</p>
          )}
          {l?.history.map((c) => (
            <RecordView key={c.dream} s={s} c={c} inherited={false} people={people} act={act} />
          ))}
          {!!l?.inherited.length && <h3>Passed down</h3>}
          {l?.inherited.map((c) => (
            <RecordView key={'old-' + c.dream} s={s} c={c} inherited people={people} act={act} />
          ))}
          <details>
            <summary>All eight family perks</summary>
            {dreams.map((k) => (
              <div key={k} style={palette(k)}>
                <h3>{stories[k].title}</h3>
                <Perk s={s} dream={k} />
              </div>
            ))}
          </details>
        </>
      ) : !a && l?.history.length === dreams.length ? (
        <p>All eight stories are complete. Your heir can forge new partnerships.</p>
      ) : !a && recent && recent.ended >= s.age ? (
        <p>Your next story opens at age {s.age + 1}. Find the outcome in your legacy.</p>
      ) : lead && dream ? (
        project(lead, dream)
      ) : (
        <p>
          {a
            ? 'You have lost contact. Your story will close next year.'
            : 'Meet more people to unlock a project.'}
        </p>
      )}
    </div>
  );
}
