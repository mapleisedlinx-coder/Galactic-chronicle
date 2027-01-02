import { Legends } from './Legends';
import { getBonusApStatus, isOutOfActions } from '../engine/actionPoints';
import { earned, stories, dreams, unusedFavors } from '../engine/legendStories';
import { pitch, legendAlert } from '../engine/legends';
import { useEffect, useRef, useState } from 'react';
import {
  Mail,
  Sparkles,
  ChevronDown,
  ChevronRight,
  X,
  BookHeart,
  Heart,
  Clock,
  Star,
} from 'lucide-react';
import {
  answer,
  askForHelp,
  helpAvailable,
  contacts,
  due,
  keepsake,
  letter,
  mailLocked,
  recommended,
  tie,
  type Contact,
  type Reply,
} from '../engine/letters';
import { useCollapsiblePreference } from '../hooks/useCollapsiblePreference';
import type { CharacterState } from '../engine/types';
import type { ExpansionCommitFn } from './ExpansionPanels';
import './letters.css';

type Props = {
  state: CharacterState;
  commit: ExpansionCommitFn;
  reminder?: (skip: boolean) => void;
};
const labels = {
  support: 'A helping hand',
  pledge: 'Plans made',
  kept: 'Day together',
  note: 'Honest reply',
  missed: 'Missed meeting',
  cancel: 'Plans canceled',
  repair: 'Made amends',
  return: 'Three years later',
  farewell: 'Unsent letter',
};
function Postcard({ index }: { index: number }) {
  const palette = [
    ['#422754', '#ce6271', '#ffd790'],
    ['#192951', '#277e99', '#abebda'],
    ['#292050', '#7554af', '#fca9b2'],
    ['#213745', '#4e847d', '#fadb89'],
  ][index % 4];
  return (
    <svg
      className="lt-art"
      viewBox="0 0 360 105"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="letterSky" x2="0" y2="1">
          {palette.map((color, i) => (
            <stop key={i} offset={i / 2} stopColor={color} />
          ))}
        </linearGradient>
      </defs>
      <rect width={360} height={105} fill="url(#letterSky)" />
      <circle cx="267" cy="61" r="44" fill={palette[2]} opacity=".18" />
      <circle cx="267" cy="61" r="36" fill={palette[2]} />
      <path d="M233 72 Q152 97 272 62 T299 49" fill="none" stroke="#fff2ca" strokeWidth="2.5" />
      <circle cx="207" cy="34" r="7" fill="#fff3db" />
      {Array.from({ length: 42 }, (_, i) => (
        <circle
          key={i}
          cx={(i * 73 + index * 31) % 360}
          cy={(i * i * 19) % 71}
          fill="#fffae8"
          r={i % 3 === 0 ? 1 : 0.55}
        />
      ))}
      <path
        d="M0 73L46 54L90 78L124 61L151 80L210 68L266 89L314 56L360 82V105H0Z"
        fill="#3a294e"
        opacity=".54"
      />
      <path d="M0 80L63 72L164 94L222 84L276 98L360 68V108H0Z" fill="#111629" />
      {Array.from({ length: 36 }, (_, i) => {
        const y = 87 - ((i * 17 + index) % 28) * (Math.abs(i - 20) / 22);
        return (
          <g key={i}>
            <rect x={10 * i} y={y} width="9" height="42" fill="#111629" />
            <rect x={10 * i + 4} y={y + 3} width="2" height="3" fill={palette[2]} />
          </g>
        );
      })}
      <path fill="#111629" d="M55 92L57 48H52L47 40H59L61 8L63 40H75L70 48H65L67 92Z" />
      <path stroke="#ffe5b1" strokeWidth="2" d="M53 43H69" />
    </svg>
  );
}

function Conversation({
  state: s,
  p,
  send,
}: {
  state: CharacterState;
  p: Contact;
  send: (r: Reply) => void;
}) {
  const { title, request, action, opening, t, last, index } = letter(s, p);
  const m = s.mail,
    waiting = due(s),
    now = waiting?.id === p.id,
    locked = mailLocked(s);
  const done = m?.lastAge === s.age;
  const isOfficer = p.officer !== undefined;
  const isSpouse = s.relationships.some((r) => r.id === p.id && r.married);
  const cost = s.sandboxRules?.unlimitedActions ? 'Unlimited AP' : '1 AP';
  const button = (r: Reply, label: string, hint: string, primary = false) => (
    <button
      data-testid={'lt-' + r}
      className={primary ? 'lt-main' : 'lt-secondary'}
      disabled={
        locked ||
        (!s.sandboxRules?.unlimitedActions &&
          (r === 'kept' || r === 'repair') &&
          isOutOfActions(s))
      }
      onClick={() => send(r)}
    >
      <span>
        {label}
        <small>{hint}</small>
      </span>
      <ChevronRight size={17} />
    </button>
  );
  return (
    <>
      <div className="lt-profile">
        <div>
          <strong>{p.name}</strong>
          <small>
            {p.role} ·{' '}
            {t.hurt
              ? 'Hurt'
              : t.kept >= 2
                ? 'Confidant'
                : t.kept
                  ? 'Close'
                  : p.bond >= 70
                    ? 'Close'
                    : 'In touch'}
          </small>
        </div>
        <span>
          <Heart size={15} />
          {isOfficer ? 'Trust ' + p.bond + '/3' : 'Bond ' + p.bond}
        </span>
      </div>
      {last && (
        <div className="lt-echo">
          <small>
            {labels[last.kind]} · Age {last.age}
          </small>
          {last.text}
        </div>
      )}
      {done || (!now && m?.promise) ? (
        <p className="lt-tip">
          {m?.promise
            ? `Plans with ${m.promise.name} · age ${m.promise.age + 1}`
            : 'You’ve replied for this year. New letters arrive next year.'}
        </p>
      ) : (
        <>
          <article className="lt-post">
            <Postcard index={index} />
            <div>
              <h3>{t.hurt ? 'Can we talk?' : title}</h3>
              <p>
                “
                {now
                  ? `I’m here. Can you still make it?`
                  : t.hurt
                    ? opening
                    : opening + ' ' + request}
                ”
              </p>
              <i>— {p.name.split(' ')[0]}</i>
            </div>
          </article>
          {locked ? (
            <p>Finish your pending decision first.</p>
          ) : now ? (
            <>
              {button(
                'kept',
                action,
                cost +
                  ' · ' +
                  (isOfficer
                    ? 'Trust +' + Math.min(1, 3 - p.bond)
                    : 'Bond +' + Math.min(isSpouse ? 15 : 12, 100 - p.bond)) +
                  (isSpouse ? ' (Spouse harmony)' : '') +
                  ' · Keepsake' +
                  (earned(s, 'table') ? ' · Kitchen bonus' : ''),
                true,
              )}
              {button(
                'cancel',
                'Tell them you cannot make it',
                isOfficer ? 'Free · Keep their trust' : 'Free · Bond −' + Math.min(3, p.bond),
              )}
              <p className="lt-tip">
                Advancing a year without answering will hurt your relationship. Autopilot waits for
                you.
              </p>
            </>
          ) : t.hurt ? (
            <>
              {button('repair', 'Apologize in person', cost + ' · Begin rebuilding trust', true)}
              <p className="lt-tip">You can write to somebody else while you wait.</p>
            </>
          ) : (
            <>
              {button(
                'pledge',
                'Promise to meet next year',
                s.sandboxRules?.unlimitedActions
                  ? 'Free now · Meet next year'
                  : 'Free now · Save 1 AP next year',
                true,
              )}
              {button(
                'note',
                'Send a kind note instead',
                'Free · ' +
                  (isOfficer ? '' : '+' + Math.min(2, 100 - p.bond) + ' bond · ') +
                  '+' +
                  Math.min(earned(s, 'voice') ? 5 : 2, 100 - s.stats.morale) +
                  ' morale',
              )}
              <p className="lt-tip">One reply each year. Unanswered invitations cost nothing.</p>
            </>
          )}
          {!locked &&
            (now || t.hurt) &&
            !s.sandboxRules?.unlimitedActions &&
            s.actionsRemaining < 1 && <p>No actions left this year.</p>}
        </>
      )}
    </>
  );
}
export function Letters({ state: s, commit, reminder }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [id, choose] = useState('');
  const [album, showAlbum] = useState(false);
  const [legends, showLegends] = useState(() => !!reminder && !due(s) && !!legendAlert(s));
  const [open, setOpen] = useState(!!reminder);
  const [memoriesOpen, toggleMemoriesOpen] = useCollapsiblePreference(
    'letters_memories_list',
    true,
  );
  const [heirloomsOpen, toggleHeirloomsOpen] = useCollapsiblePreference(
    'letters_heirlooms_list',
    true,
  );
  const close = () => {
    setOpen(false);
    reminder?.(false);
  };
  const people = contacts(s);
  const active = recommended(s, people);
  const p = people.find((v) => v.id === id) ?? active;
  const waiting = due(s),
    m = s.mail;
  const recent = m?.history[0];
  const tag = waiting
    ? 'Promise due'
    : recent?.age === s.age
      ? labels[recent.kind]
      : active && tie(s, active.id).hurt
        ? 'Make amends'
        : 'Letters from home';
  useEffect(() => {
    if (!open) return;
    const el = dialog.current;
    el?.showModal();
    return () => el?.close();
  }, [open]);
  const lettersAvailable = !!(people.length || m?.history.length || m?.album.length);
  const story = s.legends?.active;
  const latest = s.legends?.history[0];
  const hasLegends = !!(people.length || story || latest || s.legends?.inherited.length);
  const needsAnswer = !!story && s.age > story.started;
  const highlight = story ? people.find((v) => v.id === story.id) : active;
  const last = latest?.ended === s.age || s.legends?.history.length === dreams.length;
  const favorDue =
    !s.actionsRemaining &&
    !s.sandboxRules?.unlimitedActions &&
    !getBonusApStatus(s).capped &&
    unusedFavors(s).length > 0;
  const label =
    story?.goalAge != null
      ? needsAnswer
        ? 'New ending ready'
        : 'Goal met · Age ' + (story.started + 1)
      : story
        ? (needsAnswer ? 'Decision · ' : 'Age ' + (story.started + 1) + ' · ') + story.name
        : favorDue
          ? 'Recover 1 AP'
          : last
            ? 'View legacy'
            : highlight
              ? stories[pitch(s, highlight)].title
              : 'Family legacy';
  const switchView = (tab: 'letters' | 'album' | 'legends') => {
    showLegends(tab === 'legends');
    showAlbum(tab === 'album');
    dialog.current?.scrollTo(0, 0);
  };
  if (!s.alive || s.prison || s.age < 6 || (!lettersAvailable && !hasLegends)) return null;
  const focus = (v: string) => {
    choose(v);
    showAlbum(false);
    dialog.current?.scrollTo(0, 0);
  };
  const submit = (r: Reply) => {
    if (!p) return;
    const next = answer(s, p.id, r);
    if (next === s) return;
    commit(next, labels[r] + ' · ' + p.name, r === 'kept' ? 'victory' : 'confirm');
    dialog.current?.scrollTo(0, 0);
  };
  return (
    <>
      {!reminder && (
        <div className={'lg39-pair' + (hasLegends && lettersAvailable ? ' both' : '')}>
          {lettersAvailable && (
            <button
              className="lt-banner"
              data-testid="letters" data-wf-launch="letters"
              data-due={!!waiting}
              onClick={() => {
                choose(active?.id ?? '');
                switchView(active ? 'letters' : 'album');
                setOpen(true);
              }}
            >
              <Mail size={22} />
              <span>
                <b>{tag}</b>
                <small>{active ? active.name + ' · ' + active.role : 'Family album'}</small>
              </span>
              {waiting ? <Clock size={18} /> : <ChevronRight size={18} />}
            </button>
          )}
          {hasLegends && (
            <button
              type="button"
              data-testid="legends" data-wf-launch="legends"
              className="lt-banner lg39-launch"
              data-due={needsAnswer || favorDue}
              aria-haspopup="dialog"
              onClick={() => {
                choose(highlight?.id ?? '');
                switchView('legends');
                setOpen(true);
              }}
            >
              <Sparkles size={20} />
              <span>
                <b>Living Legends</b>
                <small>{label}</small>
              </span>
              <ChevronRight size={17} />
            </button>
          )}
        </div>
      )}
      {open && (
        <dialog
          className={legends ? 'lt-dialog lg39-dialog' : 'lt-dialog'}
          ref={dialog}
          aria-label={legends ? 'Living Legends' : 'Letters from home'}
          data-testid="lt-room"
          onKeyDown={(e) => e.stopPropagation()}
          onCancel={close}
        >
          <header>
            <b>
              {legends ? (
                <>
                  <Sparkles size={18} /> Living Legends
                </>
              ) : (
                <>
                  <Mail size={18} /> Letters from home
                </>
              )}
            </b>
            <button
              aria-label={legends ? 'Close Living Legends' : 'Close letters'}
              data-testid="lt-close"
              onClick={close}
            >
              <X size={19} />
            </button>
          </header>
          <nav>
            <button
              disabled={!p}
              aria-pressed={!album && !legends}
              onClick={() => switchView('letters')}
            >
              Letters · {people.length}
            </button>
            {hasLegends && (
              <button
                data-testid="lt-legends"
                aria-pressed={legends}
                onClick={() => switchView('legends')}
              >
                Legends{needsAnswer ? ' •' : ''}
              </button>
            )}
            <button data-testid="lt-album" aria-pressed={album} onClick={() => switchView('album')}>
              <BookHeart size={16} /> Album
            </button>
          </nav>
          <div className="lt-body">
            {legends ? (
              <>
                <Legends
                  s={s}
                  close={close}
                  initial={p?.id ?? ''}
                  commit={commit}
                  top={() => dialog.current?.scrollTo(0, 0)}
                  write={(id) => {
                    choose(id);
                    switchView('letters');
                  }}
                />
                {reminder && needsAnswer && !mailLocked(s) && (
                  <button
                    className="lt-secondary"
                    data-testid="lg-skip"
                    onClick={() => reminder(true)}
                  >
                    <span>
                      Advance without deciding
                      <small>
                        Your project partner will decide for you
                        {waiting ? ' · You will also miss your meeting in Letters.' : '.'}
                      </small>
                    </span>
                  </button>
                )}
              </>
            ) : album ? (
              <>
                <button
                  type="button"
                  className="dp-subcollapse"
                  data-testid="lt-memories-collapse"
                  aria-expanded={memoriesOpen}
                  onClick={toggleMemoriesOpen}
                >
                  <span>Shared memories · {m?.history.length ?? 0}</span>
                  <ChevronDown
                    size={16}
                    className={memoriesOpen ? 'dp-rot' : ''}
                    aria-hidden="true"
                  />
                </button>
                {memoriesOpen && (
                  <>
                    {!m?.history.length && !m?.album.length && (
                      <p>
                        Reply to a letter to start your album. Keep a promise to save a keepsake for
                        your heirs.
                      </p>
                    )}
                    {m?.history.map((h, i) => (
                      <div key={i} className="lt-echo">
                        <small>
                          {h.name} · {h.role} · Age {h.age} · {labels[h.kind]}
                        </small>
                        {h.kind === 'kept' && (
                          <b>
                            <Star size={14} />
                            {keepsake(h.story)}
                          </b>
                        )}
                        {h.text}
                      </div>
                    ))}
                  </>
                )}
                {!!m?.album.length && (
                  <>
                    <button
                      type="button"
                      className="dp-subcollapse"
                      data-testid="lt-heirlooms-collapse"
                      aria-expanded={heirloomsOpen}
                      onClick={toggleHeirloomsOpen}
                    >
                      <span>Passed down · {m.album.length}</span>
                      <ChevronDown
                        size={16}
                        className={heirloomsOpen ? 'dp-rot' : ''}
                        aria-hidden="true"
                      />
                    </button>
                    {heirloomsOpen &&
                      m.album.map((a, i) => (
                        <div className="lt-echo" key={i}>
                          <small>
                            {a.owner} · {a.name}
                          </small>
                          <b>
                            <Star size={14} />
                            {a.item}
                          </b>
                          {a.text}
                        </div>
                      ))}
                  </>
                )}
              </>
            ) : (
              p && (
                <>
                  <select
                    aria-label="Choose a correspondent"
                    data-testid="lt-person"
                    value={p.id}
                    onChange={(e) => focus(e.target.value)}
                  >
                    {people.map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.name} · {v.role}
                        {v.id === waiting?.id ? ' • Due' : tie(s, v.id).hurt ? ' • Hurt' : ''}
                      </option>
                    ))}
                  </select>
                  {waiting && p.id !== waiting.id && (
                    <button className="lt-secondary" onClick={() => focus(waiting.id)}>
                      Return to plans with {waiting.name}
                    </button>
                  )}
                  {helpAvailable(s, p.id) && (
                    <button
                      data-testid="lt-help"
                      className="lt-secondary"
                      onClick={() => {
                        const next = askForHelp(s, p.id);
                        if (next !== s)
                          commit(next, p.name + ' covered your errands · +1 AP', 'confirm');
                      }}
                    >
                      <span>
                        Ask for help<small>Recover 1 AP · Once every five years</small>
                      </span>
                    </button>
                  )}
                  <Conversation state={s} p={p} send={submit} />
                  {reminder && waiting && p.id === waiting.id && !mailLocked(s) && (
                    <button
                      className="lt-secondary"
                      data-testid="lt-skip"
                      onClick={() => reminder(true)}
                    >
                      <span>
                        Advance without answering
                        <small>
                          Miss the meeting and lose trust
                          {needsAnswer ? ' · Your project partner will also decide for you.' : ''}
                        </small>
                      </span>
                    </button>
                  )}
                  {!s.sandboxRules?.unlimitedActions && (
                    <p className="lt-tip">
                      {tie(s, p.id).kept < 2
                        ? 'Keep two promises to become confidants. A confidant can cover errands when you run out of actions.'
                        : tie(s, p.id).hurt
                          ? 'Rebuild trust to ask for help.'
                          : `Confidants can recover 1 AP when you run out. ${m?.lastHelp != null && s.age - m.lastHelp < 5 ? 'Available again at age ' + (m.lastHelp + 5) + '.' : 'Once every five years.'}`}
                    </p>
                  )}
                </>
              )
            )}
          </div>
        </dialog>
      )}
    </>
  );
}
