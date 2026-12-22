import { LifeStory } from './LifeStory';
import { inStory } from '../engine/lifeFlow';
import { InfiniteLives } from './InfiniteLives';
import { Horizons } from './Horizons';
import { LifeScene } from './LifeScene';
import { orderPriorities } from '../engine/reimagined';
import {PortraitStudio} from './PortraitStudio';
import React, { useContext, useMemo, useState } from 'react';
import {
  Archive,
  ArrowUpRight,
  BookOpen,
  Briefcase,
  ChevronRight,
  Clock3,
  HeartPulse,
  Mail,
  Orbit,
  Radio,
  RadioTower,
  Scale,
  Rocket,
  Users,
  Wallet,
} from 'lucide-react';
import { DirectoryContext } from './wayfinding';
import type { ExpansionCommitFn } from './ExpansionPanels';
import { formatGalacticYear as date, getJobById, getPlayableChildren } from '../engine/engine';
import type { CharacterState as Life, GameCatalog } from '../engine/types';
import {
  childDream,
  home,
  invitations,
  lockReason,
  visitHome,
  workshopPay,
  supportFrom,
  takeSupport,
  type Invitation,
} from '../engine/homecoming';
import { lifePriorities } from '../engine/lifePriorities';
import { LifeChaptersCard } from './LifeChaptersCard';
import { Butterfly } from './Butterfly';
import { LivingGalaxy5Card } from './LivingGalaxy5Card';
import './lifeOverview.css';

const icons: Record<string, typeof Users> = {
  beacon: RadioTower,
  tribunal: Scale,
  ships: Rocket,
  bacta: HeartPulse,
  health: HeartPulse,
  letters: Mail,
  role: Briefcase,
  jobs: Briefcase,
  youth: BookOpen,
  recorder: Archive,
  debt: Wallet,
  winds: Orbit,
  'last-seat': Radio,
  log: BookOpen,
  dispatch: Radio,
  wars: Orbit,
  'living-galaxy': Orbit,
};
const signed = (n: number) => (n > 0 ? '+' : '') + n;
type Props = { state: Life; catalog: GameCatalog; commit: ExpansionCommitFn };

function effects(s: Life, v: Invitation, decision: 'first' | 'second') {
  const c = v[decision];
  return [
    c.free || s.sandboxRules?.unlimitedActions ? 'Free action' : '1 AP',
    c.price && '−' + c.price.toLocaleString() + ' cr',
    c.bond && signed(c.bond) + ' bond',
    signed(c.morale) + ' morale',
    c.calm && s.deepLife && '−' + c.calm + ' stress',
    c.standing && signed(c.standing) + ' standing',
    c.votes && s.world && signed(c.votes) + ' votes',
    v.skill && (decision === 'first' ? '+5 heir ' + v.skill : '+2 heir charisma'),
    v.kind === 'workshop' && decision === 'first' && '90–190 cr/year',
  ]
    .filter(Boolean)
    .join(' · ');
}

function Visits({ state: s, commit }: Props) {
  const [selected, pick] = useState('');
  const h = home(s);
  const visits = useMemo(() => invitations(s), [s]);
  const current = visits.find((v) => v.key === selected) ?? visits[0];
  const visited = h.lastYear === s.currentYear;
  const lastVisit = h.album.find((m) => m.year === s.currentYear && m.visit);
  const focus = visited ? h.threads[0] : current;
  const art =
    focus?.kind === 'cradle'
      ? 'sunrise'
      : focus?.kind === 'recording' ? 'starlight/deck-0'
      : focus && ['secret', 'contest'].includes(focus.kind)
        ? 'pulse-seal'
        : focus?.kind === 'workshop'
          ? 'starlight/deck-2'
          : 'pulse-circle';
  const next = h.threads.filter((t) => !t.settled).sort((a, b) => a.due - b.due)[0];
  return (
    <section id="life-visits" className="lc-panel lc-visit" aria-label="Family visits">
      <div
        className="lc-art"
        style={{
          backgroundImage:
            'linear-gradient(0deg,#0c1623 1%,#0c162322 90%), url(./art/' + art + '.webp)',
        }}
      >
        <span>Family visits · {visited ? 'Complete' : 'Once a year'}</span>
        <h3>{visited ? lastVisit?.title : (current?.title ?? 'A quiet year')}</h3>
      </div>
      <div className="lc-body" aria-live="polite">
        {visited ? (
          <>
            <p data-testid="visit-result">{lastVisit?.text}</p>
            <small>Visit again next year. Your choices stay in the family archive.</small>
          </>
        ) : !current ? (
          <p>
            {s.age < 6
              ? 'Your next family visits open at age six. Explore your family or choose a daily activity.'
              : 'You have caught up with everyone. New friendships, a wedding or a child growing up can bring another invitation.'}
          </p>
        ) : (
          <>
            {visits.length > 1 && (
              <select
                data-testid="select-visit"
                aria-label="Choose a visit"
                value={current.key}
                onChange={(e) => pick(e.target.value)}
              >
                {visits.map((v) => (
                  <option key={v.key} value={v.key}>
                    {v.person?.name ?? 'Flight recorder'} · {v.title}
                  </option>
                ))}
              </select>
            )}
            <small>
              {current.person
                ? current.person.role + ' · ' + current.person.bond + ' bond'
                : current.kind === 'secret'
                  ? 'Sealed by ' + h.sealed
                  : current.kind === 'cradle'
                    ? 'First memory'
                    : 'A family heirloom'}{' '}
              · Returns in {current.years} years
            </small>
            <p>{current.prompt}</p>
            {(['first', 'second'] as const).map((id) => {
              const choice = current[id],
                reason = lockReason(s, choice);
              return (
                <button
                  className="lc-choice"
                  key={id}
                  data-testid={'visit-' + id}
                  disabled={!!reason}
                  onClick={() => {
                    const update = visitHome(s, current.key, id);
                    if (update !== s) {
                      pick('');
                      commit(update, choice.label + ' · Added to your family archive', 'confirm');
                    }
                  }}
                >
                  <b>{choice.label}</b>
                  <small>{effects(s, current, id)}</small>
                  {reason && <small className="lc-warn">{reason}</small>}
                </button>
              );
            })}
          </>
        )}
        {next && (
          <div className="lc-due">
            <Clock3 size={15} />
            Next follow-up · {next.name || 'Flight recorder'} · {date(next.due)}
          </div>
        )}
      </div>
    </section>
  );
}

function FamilyArchive({ state: s }: { state: Life }) {
  const h = home(s),
    children = getPlayableChildren(s);
  const dynasty = s.dynastyName || s.name.split(' ').at(-1);
  return (
    <section className="lc-panel lc-body" id="family-archive" aria-label="Family archive">
      <span className="lc-kicker">
        <Archive size={15} /> Family archive · Generation {s.generation ?? 1}
      </span>
      <h3>House {dynasty}</h3>
      <div className="lc-legacy">
        <div>
          <b>{h.standing}/100</b>
          <small>Standing</small>
        </div>
        <div>
          <b>{h.flights}</b>
          <small>Recordings</small>
        </div>
        <div>
          <b>{workshopPay(s)} cr</b>
          <small>Workshop / year</small>
        </div>
      </div>
      <small>
        Each 10 standing adds 10 cr to annual workshop pay. Partner with an adult child to open the
        workshop.
      </small>
      {h.sealed && (
        <p>
          Flight recorder sealed by {h.sealed}.{' '}
          {h.threads.some((t) => t.kind === 'recording')
            ? 'A future heir can open it.'
            : 'Open it in Family visits from age 6.'}
        </p>
      )}
      {h.dispute && (
        <p className="lc-warn">
          A sibling contests your share of the estate. Hear their claim in Family visits from age
          18.
        </p>
      )}
      {children.map((r) => {
        const dream = childDream(s, r);
        return (
          <div key={r.id} className="lc-child">
            <b>
              {r.name} · {r.age ?? 0}
            </b>
            <small>
              {dream.trait} · Wants to {dream.ambition}
            </small>
          </div>
        );
      })}
      {h.album.length > 0 && (
        <details open={h.album[0].year === s.currentYear}>
          <summary>Family memories ({h.album.length})</summary>
          <div className="lc-album">
            {h.album.map((m, i) => (
              <article key={i}>
                <small>
                  {date(m.year)} · {m.who}
                </small>
                <b>{m.title}</b>
                <p>{m.text}</p>
              </article>
            ))}
          </div>
        </details>
      )}
    </section>
  );
}

export function FamilySupport({ state: s, commit }: Pick<Props, 'state' | 'commit'>) {
  const offer = supportFrom(s);
  return (
    <section className="lc-panel lc-body" id="family-support">
      <span className="lc-kicker">
        <HeartPulse size={16} />
        Family support
      </span>
      {offer ? (
        <button
          className="lc-choice"
          data-testid="take-support"
          onClick={() => {
            const next = takeSupport(s, offer.p.id);
            if (next !== s)
              commit(next, 'You spent a quiet day with ' + offer.p.name + '.', 'confirm');
          }}
        >
          <b>Take a day off with {offer.p.name}</b>
          <small>
            Free · Uses this year’s wellness break · −15 stress · +8 morale ·{' '}
            {s.activeInjury ? 'Injury still needs treatment' : '+6 health'}
          </small>
        </button>
      ) : (
        <small>
          {s.deepLife?.lastWellnessYear === s.currentYear
            ? 'You have already taken a wellness break this year.'
            : 'Spend an action on a family visit. After the follow-up, a friend or relative with 70+ bond can help you recover once when you need it.'}
        </small>
      )}
    </section>
  );
}

export function AssetSummary({ state: s }: { state: Life }) {
  const links = useContext(DirectoryContext);
  const board = links.find((v) => v.id === 'jump-board' && !v.locked);
  return (
    <section className="lc-panel lc-assets">
      <div>
        <strong>{s.credits.toLocaleString()} cr</strong>
        <small>
          {s.realEstate?.properties.length ?? 0} properties · {s.ownedStarshipIds.length} ships
          {s.homecoming?.workshop && ' · Workshop +' + workshopPay(s) + ' cr/year'}
        </small>
      </div>
      {board && (
        <button onClick={board.action}>
          Companies <ArrowUpRight size={15} />
        </button>
      )}
    </section>
  );
}

export function LifeOverview(props: Props & { travel:(id:string)=>void }) {
  const { state: s, catalog: c } = props;
  const destinations = useContext(DirectoryContext);
  const links = useMemo(
    () => new Map(destinations.filter((d) => !d.locked).map((d) => [d.id, d.action])),
    [destinations],
  );
  const [focus, ...priorities] = orderPriorities(
    s, lifePriorities(s, c, key => links.has('jump-' + key)),
  );
  const title =
    getJobById(c, s.currentJobId)?.title ??
    (s.age < 6
      ? 'Early childhood'
      : s.age < 18
        ? 'Student'
        : s.retirement
          ? 'Retired'
          : 'Civilian');
  return (
    <div className="lc" data-testid="life-overview">
      <LifeScene key={s.id} state={s} catalog={c} title={title} focus={focus}>
        {!s.prison && <LifeStory key={s.id+':'+s.currentYear} state={s} catalog={c} />}
      </LifeScene>
      <details className="life-tools" data-life-tools="" key={String(inStory(s))} open={!inStory(s) || !!s.prison}>
        <summary data-testid="life-tools">Activities, goals and records</summary>
        <div className="lc">
      {!s.prison && <Horizons key={'horizons-'+s.id} {...props} />}
      <InfiniteLives key={s.id} state={s} commit={props.commit}/>
      <Butterfly life={s}/>
      <section className="lc-panel ri-agenda">
        <PortraitStudio key={s.id} state={s} commit={props.commit} title={title}/>
        <button
          className="lc-vitals"
          onClick={links.get('jump-health')}
          aria-label="Open health and wellness"
        >
          {(
            [
              ['Health', s.stats.health],
              ['Morale', s.stats.morale],
              ['Stress', s.deepLife?.stress ?? 0],
            ] as const
          ).map(([label, value]) => (
            <div key={label}>
              <small>
                {label} <b>{value}</b>
              </small>
              <div>
                <i
                  style={{
                    width: value + '%',
                    background: (label === 'Stress' ? value >= 65 : value < 40)
                      ? '#ff9379'
                      : undefined,
                  }}
                />
              </div>
            </div>
          ))}
        </button>
        <div className="lc-list">
          <span className="lc-kicker">
            This year{' '}
            <em>
              {s.sandboxRules?.unlimitedActions ? 'Unlimited AP' : s.actionsRemaining + ' AP left'}
            </em>
          </span>
          {priorities.map((v) => {
            const Icon = icons[v.key] ?? Users;
            return (
              <button
                key={v.key}
                data-testid={'priority-' + v.key}
                onClick={links.get('jump-' + v.key)}
                className={v.urgent ? 'lc-warn' : ''}
              >
                <Icon size={18} />
                <div>
                  <b>{v.title}</b>
                  <small>{v.detail}</small>
                </div>
                <ChevronRight size={15} />
              </button>
            );
          })}
        </div>
      </section>
      <div className="ri-galaxy min-w-0">
        <LivingGalaxy5Card state={s} catalog={c} onCommitState={props.commit} />
      </div>
      <Visits {...props} />
      <LifeChaptersCard state={s} catalog={c} commit={props.commit} />
      <FamilyArchive state={s} />
        </div>
      </details>
    </div>
  );
}
