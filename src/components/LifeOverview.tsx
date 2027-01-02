import {SovereignScenarioPanel} from './SovereignScenarioPanel';
import { actionCostLabel } from '../engine/actionCostLabel';
import { StorySagaCard } from './StorySagaCard';
import { LifePathCard } from './LifePathCard';
import { LifeStory } from './LifeStory';
import { PersonalAmbitionOverview } from './PersonalAmbitionOverview';
import { GalaxyAlive } from './GalaxyAlive';
import { LocalWorld } from './LocalWorld';
import { LifeScene } from './LifeScene';
import { orderPriorities } from '../engine/reimagined';
import { Suspense, lazy, useContext, useEffect, useMemo, useState } from 'react';
import {
  Archive,
  ArrowUpRight,
  BookOpen,
  Clock3,
  Compass,
  Crown,
  Flame,
  Globe2,
  HeartPulse,
  LayoutGrid,
  MessageSquare,
  Sparkles,
} from 'lucide-react';
import { getSuccessionLegacyPreview } from '../engine/dynastyLegacy';
import {
  getPlayModeVisibility,
  loadLifePlayMode,
  saveLifePlayMode,
  subscribeLifePlayMode,
  type LifePlayMode,
} from '../engine/storyFocusMode';
import { getFeaturedDramaContact } from '../engine/characterDrama';
import { contactPortrait } from '../engine/contactPortrait';
import { playDatapadTone } from '../engine/sound';
import { CharacterAvatar } from './CharacterAvatar';
import { ReplayProgressCard } from './ReplayProgressCard';
import { ScenarioTrackerBanner } from './ScenarioTrackerBanner';
import { DirectoryContext } from './wayfinding';
import {
  buildOverviewWorkspaceLenses,
  resolveValidOverviewLens,
  type OverviewLensId,
} from '../engine/lifeWorkspace';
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
import {NavigationSnapshotContext} from './navigationSnapshotContext';
import { lifePriorities } from '../engine/lifePriorities';
import { LifeDailyHub } from './LifeDailyHub';
import { FormativeDigest } from './life/FormativeDigest';
import './lifeOverview.css';

const InfiniteLives = lazy(() => import('./InfiniteLives').then((m) => ({ default: m.InfiniteLives })));
const Horizons = lazy(() => import('./Horizons').then((m) => ({ default: m.Horizons })));
const LifeChaptersCard = lazy(() => import('./LifeChaptersCard').then((m) => ({ default: m.LifeChaptersCard })));
const Butterfly = lazy(() => import('./Butterfly').then((m) => ({ default: m.Butterfly })));
const LivingGalaxy5Card = lazy(() => import('./LivingGalaxy5Card').then((m) => ({ default: m.LivingGalaxy5Card })));
const CharacterDramaModal = lazy(() =>
  import('./CharacterDramaModal').then((m) => ({ default: m.CharacterDramaModal }))
);

type DrawerCategory = 'all' | 'world' | 'family' | 'timelines';
const signed = (n: number) => (n > 0 ? '+' : '') + n;
type Props = {
  state: Life;
  catalog: GameCatalog;
  commit: ExpansionCommitFn;
  simpleMode?: boolean;
  onRunRoutineAndAdvance?: () => void;
  onAgeUp?: () => void;
  onMedbayTreat?: () => void;
  onSwitchPrimaryTab?: (tab: 'self' | 'path' | 'galaxy' | 'assets' | 'chronicle', subTab?: string) => void;
};

function effects(s: Life, v: Invitation, decision: 'first' | 'second') {
  const c = v[decision];
  return [
    actionCostLabel(s,c.free ? 0 : 1,c.price ?? 0),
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
            Free · 0 cr · 0 AP · Uses this year’s wellness break · −15 stress · +8 morale ·{' '}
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

function DynastyLegacyOverviewCard({
  state: s,
  catalog: c,
  onOpenTree,
}: {
  state: Life;
  catalog: GameCatalog;
  onOpenTree?: () => void;
}) {
  const preview = useMemo(() => getSuccessionLegacyPreview(s, c), [s, c]);
  const legacy = s.dynastyLegacy;
  const gen = s.generation ?? 1;
  const isMultiGen = gen > 1 || (legacy?.generations.length ?? 0) > 0;
  const activeAllies = isMultiGen
    ? (legacy?.inheritedTies ?? []).filter((t) => t.kind === 'political_ally' && t.status === 'active')
    : preview.politicalAllies;
  const activeRivals = isMultiGen
    ? (legacy?.inheritedTies ?? []).filter(
        (t) => t.kind === 'family_rival' && (t.status === 'active' || t.status === 'escalated'),
      )
    : preview.familyRivals;
  const shapedWorlds = isMultiGen
    ? Object.values(legacy?.worldMarks ?? {})
    : preview.shapedWorlds;

  return (
    <section
      data-testid="dynasty-legacy-card"
      className="rounded-xl border border-white/[0.11] bg-[#0F1724] p-3.5 space-y-2 text-xs"
      aria-label="Dynasty and bloodline legacy"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="inline-flex items-center gap-1.5 text-sm font-bold text-white">
            <Crown className="w-4 h-4 text-[#E0A43E] shrink-0" aria-hidden="true" />
            <span>
              House {preview.dynastyName} · Generation {gen}
            </span>
          </div>
          <div className="font-mono-tabular text-[11px] text-[#94A3B8]">
            <span>{activeAllies.length} political {activeAllies.length === 1 ? 'ally' : 'allies'}</span>
            <span aria-hidden="true"> · </span>
            <span>{activeRivals.length} family {activeRivals.length === 1 ? 'rivalry' : 'rivalries'}</span>
            <span aria-hidden="true"> · </span>
            <span>{shapedWorlds.length} shaped {shapedWorlds.length === 1 ? 'world' : 'worlds'}</span>
          </div>
        </div>
        {onOpenTree && (
          <button
            type="button"
            data-testid="open-dynasty-tree-btn"
            onClick={onOpenTree}
            className="min-h-[40px] px-3 rounded-lg bg-[#D98A2B] text-[#090B0E] text-xs font-bold hover:bg-[#EBBA61] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <span>Open Dynasty Tree</span>
            <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        )}
      </div>

      {isMultiGen ? (
        <p className="text-[#CBD5E1] leading-relaxed">
          {shapedWorlds[0]
            ? `${shapedWorlds[0].planetName} remembers your bloodline (${shapedWorlds[0].reputationLabel}). `
            : ''}
          {activeRivals[0]
            ? `Active family rivalry: ${activeRivals[0].name} (from ${activeRivals[0].originAncestorName}, Gen ${activeRivals[0].originGeneration}). `
            : ''}
          {activeAllies[0]
            ? `Political ally ready to back you: ${activeAllies[0].name}.`
            : 'Open the Dynasty Tree to trace every ancestor, resolve rivalries, and visit worlds your bloodline shaped.'}
        </p>
      ) : (
        <p className="text-[#94A3B8] leading-relaxed">
          {shapedWorlds.length > 0 || activeAllies.length > 0 || activeRivals.length > 0
            ? `Your alliances, rivalries, and world projects on ${shapedWorlds.slice(0, 2).map((w) => w.planetName).join(' & ') || s.homeworld} will carry directly into Generation 2.`
            : 'Shape local worlds, earn political allies, or spark rivalries — Generation 2 and 3 will inherit the world you leave behind.'}
        </p>
      )}
    </section>
  );
}

const LENS_ICONS: Record<OverviewLensId, typeof Flame> = {
  daily: Flame,
  world: Globe2,
  story: BookOpen,
  archives: Compass,
};

export function LifeOverview(props: Props & { travel:(id:string)=>void }) {
  const { state: s, catalog: c } = props;
  const [drawerCategory, setDrawerCategory] = useState<DrawerCategory>('all');
  const [requestedLens, setRequestedLens] = useState<OverviewLensId>('daily');
  const [playMode, setPlayMode] = useState<LifePlayMode>(() => loadLifePlayMode());
  const [dramaContactId, setDramaContactId] = useState<string | null>(null);

  useEffect(() => {
    return subscribeLifePlayMode(setPlayMode);
  }, []);

  useEffect(() => {
    setRequestedLens('daily');
    setDrawerCategory('all');
    setDramaContactId(null);
  }, [s.id]);

  useEffect(() => {
    const onSelectLens = (event: Event) => {
      const detail = (event as CustomEvent<{ lens?: OverviewLensId; category?: DrawerCategory }>).detail;
      if (detail?.lens) {
        setRequestedLens(detail.lens);
      }
      if (detail?.category) {
        setDrawerCategory(detail.category);
      }
    };
    const onOpenDrama = (event: Event) => {
      const detail = (event as CustomEvent<{ contactId?: string }>).detail;
      if (detail?.contactId) {
        setDramaContactId(detail.contactId);
      }
    };
    document.addEventListener('overview-select-lens', onSelectLens);
    document.addEventListener('open-character-drama', onOpenDrama);
    return () => {
      document.removeEventListener('overview-select-lens', onSelectLens);
      document.removeEventListener('open-character-drama', onOpenDrama);
    };
  }, []);

  const visibility = useMemo(() => getPlayModeVisibility(playMode), [playMode]);
  const featuredDramaContact = useMemo(() => getFeaturedDramaContact(s), [s]);
  const lenses = useMemo(() => buildOverviewWorkspaceLenses(s, c), [s, c]);
  const visibleLenses = useMemo(() => lenses.filter((l) => l.visible), [lenses]);
  const activeLens = useMemo(
    () => resolveValidOverviewLens(requestedLens, lenses),
    [requestedLens, lenses],
  );

  const destinations = useContext(DirectoryContext);
  const links = useMemo(
    () => new Map(destinations.filter((d) => !d.locked).map((d) => [d.id, d.action])),
    [destinations],
  );
  const snapshot=useContext(NavigationSnapshotContext);
  const routeAvailable=(key:string)=>links.has('jump-'+key);
  const [focus, ...priorities] = orderPriorities(s,
    snapshot?.life===s&&snapshot.catalog===c?snapshot.lifePriorities(routeAvailable):lifePriorities(s,c,routeAvailable));
  const title =
    getJobById(c, s.currentJobId)?.title ??
    (s.age < 6
      ? 'Early childhood'
      : s.age < 18
        ? 'Student'
        : s.retirement
          ? 'Retired'
          : 'Civilian');
  const showWorld = drawerCategory === 'all' || drawerCategory === 'world';
  const showFamily = drawerCategory === 'all' || drawerCategory === 'family';
  const showTimelines = drawerCategory === 'all' || drawerCategory === 'timelines';

  const handleSwitchPlayMode = (nextMode: LifePlayMode) => {
    playDatapadTone('nav');
    saveLifePlayMode(nextMode);
    setPlayMode(nextMode);
  };

  return (
    <div
      className="lc"
      data-testid="life-overview"
      data-active-lens={activeLens}
      data-play-mode={playMode}
    >
      <LifeScene key={s.id} state={s} catalog={c} title={title} focus={focus}>
        {!s.prison && <LifeStory commit={props.commit} key={s.id+':'+s.currentYear} state={s} catalog={c} onAgeUp={props.onAgeUp} />}
      </LifeScene>
      <FormativeDigest state={s} catalog={c} onOpenDetails={links.get('jump-youth')} />
      {!s.prison && s.alive && s.sandboxRules?.challenge==null && <PersonalAmbitionOverview state={s} catalog={c} />}

      {/* Play Mode Segmented Control: Story Focus vs Full Datapad */}
      <div
        data-testid="play-mode-toggle"
        className="col-span-full flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/[0.1] bg-[#0B121D] px-3 py-2"
        style={{ gridColumn: '1 / -1' }}
      >
        <div className="min-w-0 text-xs text-[#94A3B8]">
          <span className="font-semibold text-[#E2EAF4]">
            {playMode === 'story' ? 'Story Focus' : 'Full Datapad'}
          </span>
          <span aria-hidden="true"> · </span>
          <span>
            {playMode === 'story'
              ? 'Clean stage centered on scenes, milestones, and one-tap cadence'
              : 'All 4 workspace lenses, ledgers, and deep systems unlocked'}
          </span>
        </div>
        <div
          className="inline-flex items-center rounded-lg border border-white/[0.1] bg-[#070C14] p-0.5 shrink-0"
          role="group"
          aria-label="Play layout mode"
        >
          <button
            type="button"
            data-testid="play-mode-story"
            aria-pressed={playMode === 'story'}
            onClick={() => handleSwitchPlayMode('story')}
            className={`min-h-[38px] px-3 rounded-md text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap ${
              playMode === 'story'
                ? 'bg-[#D98A2B] text-[#090B0E]'
                : 'text-[#A3B2C5] hover:text-white'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>Story Focus</span>
          </button>
          <button
            type="button"
            data-testid="play-mode-full"
            aria-pressed={playMode === 'full'}
            onClick={() => handleSwitchPlayMode('full')}
            className={`min-h-[38px] px-3 rounded-md text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap ${
              playMode === 'full'
                ? 'bg-[#D98A2B] text-[#090B0E]'
                : 'text-[#A3B2C5] hover:text-white'
            }`}
          >
            <LayoutGrid className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>Full Datapad</span>
          </button>
        </div>
      </div>

      {/* Active Curated Scenario Tracker */}
      {s.activeScenario && <ScenarioTrackerBanner state={s} />}
      <ReplayProgressCard state={s} commit={props.commit}/>
      {s.sovereignScenario&&<SovereignScenarioPanel state={s} catalog={c} commit={props.commit} archiveOnly/>}

      {/* Contextual Portrait-to-Portrait Character Drama Callout */}
      {featuredDramaContact && !s.prison && (
        <section
          data-testid="character-drama-callout"
          aria-label="Face-to-face character scene"
          className="col-span-full flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/[0.12] bg-[#0E1725] px-3.5 py-2.5"
          style={{ gridColumn: '1 / -1' }}
        >
          <div className="flex items-center gap-3 min-w-0 flex-1">
            <CharacterAvatar size="sm" {...contactPortrait(s, c, featuredDramaContact)} />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-x-2 text-[11px] font-mono-tabular text-[#E2A138]">
                <span className="inline-flex items-center gap-1">
                  <MessageSquare className="w-3 h-3" aria-hidden="true" />
                  CHARACTER SCENE
                </span>
                <span aria-hidden="true">·</span>
                <span className="text-[#94A3B8]">Free · 0 AP · 2 Beats</span>
              </div>
              <div className="text-sm font-bold text-white truncate">
                {featuredDramaContact.name}{' '}
                <span className="font-normal text-xs text-[#94A3B8]">
                  · {featuredDramaContact.role} · {featuredDramaContact.affinity}/100 bond
                </span>
              </div>
            </div>
          </div>
          <button
            type="button"
            data-testid="open-character-drama-btn"
            onClick={() => {
              playDatapadTone('confirm');
              setDramaContactId(featuredDramaContact.id);
            }}
            className="min-h-[44px] px-4 rounded-lg bg-[#D98A2B] hover:bg-[#EBBA61] text-[#090B0E] text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
          >
            <MessageSquare className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Start Scene</span>
          </button>
        </section>
      )}

      {/* Unified Overview Workspace Switcher (shown in Full Datapad mode) */}
      {visibility.showLensBar && (
      <nav
        role="tablist"
        aria-label="My Life workspace lenses"
        data-testid="overview-lens-bar"
        className="col-span-full overview-lenses"
        style={{ gridColumn: '1 / -1' }}
      >
        {visibleLenses.map((lens, idx) => {
          const selected = lens.id === activeLens;
          const Icon = LENS_ICONS[lens.id];
          return (
            <button
              key={lens.id}
              type="button"
              role="tab"
              aria-selected={selected}
              data-testid={`overview-lens-${lens.id}`}
              data-attention={lens.attention ? 'true' : 'false'}
              onClick={() => setRequestedLens(lens.id)}
              onKeyDown={(e) => {
                if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft' && e.key !== 'Home' && e.key !== 'End') return;
                e.preventDefault();
                const nextIdx =
                  e.key === 'Home'
                    ? 0
                    : e.key === 'End'
                      ? visibleLenses.length - 1
                      : (idx + (e.key === 'ArrowRight' ? 1 : -1) + visibleLenses.length) % visibleLenses.length;
                const nextLens = visibleLenses[nextIdx];
                if (nextLens) {
                  setRequestedLens(nextLens.id);
                  e.currentTarget.parentElement
                    ?.querySelector<HTMLButtonElement>(`[data-testid="overview-lens-${nextLens.id}"]`)
                    ?.focus();
                }
              }}
              className={`min-h-[44px] rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors ${
                selected
                  ? 'bg-[#D98A2B] text-[#090B0E]'
                  : 'text-[#B4C3D4] hover:text-white hover:bg-white/[0.06]'
              }`}
            >
              <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span className="overview-lens-label">{lens.label}</span>
              {lens.badge && (
                <span
                  className={`font-mono-tabular text-[11px] font-bold shrink-0 ${
                    selected
                      ? 'text-[#090B0E]/80'
                      : lens.attention
                        ? 'text-[#F5B942]'
                        : 'text-[#8FA0B5]'
                  }`}
                >
                  {lens.badge}
                </span>
              )}
            </button>
          );
        })}
      </nav>
      )}

      {(playMode === 'story' || activeLens === 'daily') && (
        <LifeDailyHub
          state={s}
          catalog={c}
          title={title}
          priorities={priorities}
          links={links}
          commit={props.commit}
          onRunRoutineAndAdvance={props.onRunRoutineAndAdvance}
          onAgeUp={props.onAgeUp}
          onMedbayTreat={props.onMedbayTreat}
          onSwitchPrimaryTab={props.onSwitchPrimaryTab}
          storyFocusMode={playMode === 'story'}
          onSwitchToFullDatapad={() => handleSwitchPlayMode('full')}
        />
      )}

      {playMode === 'full' && activeLens === 'world' && (
        <div
          role="tabpanel"
          aria-label="World and Circle"
          data-testid="overview-panel-world"
          className="col-span-full space-y-3 min-w-0"
          style={{ gridColumn: '1 / -1' }}
        >
          <GalaxyAlive state={s} catalog={c} commit={props.commit} />
          <LocalWorld state={s} catalog={c} commit={props.commit} travel={props.travel} />
        </div>
      )}

      {playMode === 'full' && activeLens === 'story' && (
        <div
          role="tabpanel"
          aria-label="Story and Path"
          data-testid="overview-panel-story"
          className="col-span-full space-y-3 min-w-0"
          style={{ gridColumn: '1 / -1' }}
        >
          <DynastyLegacyOverviewCard
            state={s}
            catalog={c}
            onOpenTree={links.get('jump-album')}
          />
          <StorySagaCard state={s} catalog={c} commit={props.commit} />
          <LifePathCard state={s} catalog={c} commit={props.commit} />
        </div>
      )}

      {playMode === 'full' && activeLens === 'archives' && (
        <section
          role="tabpanel"
          aria-label="Archives and Systems"
          className="col-span-full uh-drawer rounded-xl border border-white/[0.1] bg-[#0C121B]"
          data-life-tools=""
          data-testid="subsystem-drawer"
          style={{ gridColumn: '1 / -1' }}
        >
          <div className="uh-drawer-body">
            <div className="uh-drawer-filters" role="group" aria-label="Filter subsystems">
              {(
                [
                  ['all', 'All systems'],
                  ['world', 'Stories & World'],
                  ['family', 'Family & Legacy'],
                  ['timelines', 'Timelines & Atlas'],
                ] as const
              ).map(([cat, label]) => (
                <button
                  key={cat}
                  type="button"
                  data-testid={`drawer-filter-${cat}`}
                  aria-pressed={drawerCategory === cat}
                  onClick={() => setDrawerCategory(cat)}
                >
                  {label}
                </button>
              ))}
            </div>
            <Suspense
              fallback={
                <div className="p-4 text-xs font-mono-tabular text-[#94A3B8]">
                  Loading stories &amp; records...
                </div>
              }
            >
              <div className="lc">
                {showTimelines && !s.prison && <Horizons key={'horizons-'+s.id} {...props} />}
                {showFamily && <InfiniteLives key={s.id} state={s} commit={props.commit} />}
                {showTimelines && <Butterfly life={s} />}
                {showWorld && (
                  <div className="ri-galaxy min-w-0">
                    <LivingGalaxy5Card state={s} catalog={c} onCommitState={props.commit} />
                  </div>
                )}
                {showFamily && <Visits {...props} />}
                {showWorld && <LifeChaptersCard state={s} catalog={c} commit={props.commit} />}
                {showFamily && <FamilyArchive state={s} />}
              </div>
            </Suspense>
          </div>
        </section>
      )}

      {dramaContactId && (
        <Suspense fallback={null}>
          <CharacterDramaModal
            open={Boolean(dramaContactId)}
            state={s}
            catalog={c}
            contactId={dramaContactId}
            onCommit={(nextState, toastMsg) => props.commit(nextState, toastMsg, 'confirm')}
            onClose={() => setDramaContactId(null)}
          />
        </Suspense>
      )}
    </div>
  );
}
