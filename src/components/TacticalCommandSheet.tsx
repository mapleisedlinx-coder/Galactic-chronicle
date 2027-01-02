import { HubLocation } from './TabActionGrid';
import { deckLinks, stations } from '../engine/flightDeck';
import { momentArt, factionArt } from '../engine/starlanes';
import { useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  BriefcaseBusiness,
  ChevronLeft,
  ChevronRight,
  Compass,
  Heart,
  Landmark,
  ListTree,
  Lock,
  Orbit,
  Pin,
  Search,
  Settings2,
  Swords,
  X,
} from 'lucide-react';
import { GAME_ACTION_CATALOG, type GameActionId } from './ActionLauncherGrid';
import { destinationCanVisit, destinationMatchesAvailability, destinationReadiness, destinationStatusLabel, type QuickJumpDestination as Link } from './DatapadQuickJumpModal';
import { searchEntries, type Shortcuts } from '../engine/wayfinder';
import { SheetGrabHandle, useSheetSwipeDismiss } from './UnifiedSheetModal';
import { focusPanel, rememberWayfinderOrigin } from './wayfinding';
import {
  applyGraphicsPrefsToDocument,
  loadGraphicsPrefs,
  saveGraphicsPrefs,
} from '../engine/graphicsPreferences';

const groups = [
  ['Life', 'Health, home, family', Heart, '#91e3c4'],
  ['People', 'Search your contacts', Heart, '#EAB4D4'],
  ['Work', 'Jobs, military, ranks', BriefcaseBusiness, '#ffcc86'],
  ['Travel', 'Ships, exploration', Compass, '#94cfff'],
  ['Money', 'Items, trade, business', Landmark, '#a4e1ae'],
  ['Conflict', 'Combat, crime', Swords, '#ffa595'],
  ['Galaxy', 'Map, factions', Orbit, '#93d9ef'],
  ['Story', 'Adventures, history', BookOpen, '#cdbbff'],
  ['Settings', 'Saves, updates', Settings2, '#b8c8da'],
] as const;
const categoryArt = {
  Life: momentArt('home'), People:momentArt('home'), Work: momentArt('promotion'), Travel: momentArt('ships'),
  Money: momentArt('credits'), Conflict: momentArt('battle'), Galaxy: momentArt('map'),
  Story: momentArt('archive'), Settings: momentArt('gear'),
} satisfies Record<(typeof groups)[number][0], string>;

export function shortcutLinks(ids: string[], links: Link[]) {
  return ids.map((id) => links.find((d) => d.id === id)).filter((v): v is Link => !!v);
}

interface Props {
  destinations: Link[];
  shortcuts: Shortcuts;
  onPin: (id: string) => void;
  onVisit: (link: Link) => void;
  showAllUnlocked: boolean;
  onToggleShowAllUnlocked: () => void;
  onClose: () => void;
}
export function TacticalCommandSheet({
  destinations,
  shortcuts,
  onPin,
  onVisit,
  showAllUnlocked,
  onToggleShowAllUnlocked,
  onClose,
}: Props) {
  const modal = useRef<HTMLDialogElement>(null),
    windowCard = useRef<HTMLDivElement>(null),
    body = useRef<HTMLDivElement>(null),
    input = useRef<HTMLInputElement>(null);
  const navigated=useRef(false);
  const trigger=useRef<HTMLElement|null>(null);
  useSheetSwipeDismiss({
    cardRef: windowCard,
    scrollRef: body,
    enabled: true,
    onDismiss: onClose,
  });
  const [availability,setAvailability]=useState<'all'|'ready'|'review'|'locked'>('all');
  const [query, setQuery] = useState(''),
    [group, filter] = useState(''),
    [oledEnabled, setOledEnabled] = useState<boolean>(() => Boolean(loadGraphicsPrefs().oled));

  function handleToggleOled() {
    const nextOled = !oledEnabled;
    const current = loadGraphicsPrefs();
    const updated = saveGraphicsPrefs({
      ...current,
      oled: nextOled,
    });
    applyGraphicsPrefsToDocument(updated);
    setOledEnabled(Boolean(updated.oled));
  }
  const [page] = useState(() =>
    Array.from(document.querySelectorAll<HTMLElement>('main [data-wf-section]')).filter(
      (el) => el.getClientRects().length && !el.closest('dialog,[role=dialog]'),
    ),
  );
  const pins = shortcutLinks(shortcuts.pinned, destinations);
  const { station, factionId } = useContext(HubLocation);
  const suggestions = station ? deckLinks(destinations, 'self', station, factionId ?? '', 6)
    .filter(d => !pins.includes(d)).slice(0, 3) : [];
  const atLimit = shortcuts.pinned.length >= 8;
  const recent = shortcutLinks(shortcuts.recent, destinations).filter((d) => !pins.includes(d));
  const searching = !!query.trim();
  const [limit, setLimit] = useState(12);
  const pool=useMemo(()=>destinations.filter(d=>destinationMatchesAvailability(d,availability)),[destinations,availability]);
  const results=useMemo(()=>searching?searchEntries(pool,query):pool.filter(d=>d.category===group).sort((a,b)=>Number(!destinationCanVisit(a))-Number(!destinationCanVisit(b))||a.label.localeCompare(b.label)),[pool,query,group,searching]);
  function go(d:Link){if(!destinationCanVisit(d))return;rememberWayfinderOrigin(trigger.current);navigated.current=true;onVisit(d);}

  useEffect(() => {
    const dialog = modal.current!;
    trigger.current=document.activeElement instanceof HTMLElement?document.activeElement:null;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    dialog.showModal();
    if (innerWidth >= 768) input.current?.focus();
    return () => {
      dialog.close();
      document.body.style.overflow = prev;
      if(!navigated.current&&trigger.current?.isConnected)requestAnimationFrame(()=>trigger.current?.focus({preventScroll:true}));
    };
  }, []);
  useEffect(() => {
    setLimit(12);
    body.current?.scrollTo(0, 0);
  }, [group, query, availability]);
  function back() {
    if (searching) setQuery('');
    else if (group) filter('');
    else onClose();
  }
  function row(d: Link) {
    const meta = d.actionId ? GAME_ACTION_CATALOG[d.actionId as GameActionId] : undefined;
    const category = groups.find(([g]) => g === d.category);
    const Icon = meta?.icon ?? category?.[2] ?? Compass;
    const pinned = pins.includes(d);
    return (
      <div key={d.id} className="wf-result">
        <button
          data-testid={meta?.drawerTestId ?? 'quick-jump-item-' + d.id}
          data-readiness={destinationReadiness(d).status}
          disabled={!destinationCanVisit(d)}
          onClick={() => go(d)}
        >
          <span style={{ color: category?.[3] }}>
            {!destinationCanVisit(d) ? <Lock size={17} /> : <Icon className="w-[18px] h-[18px]" />}
          </span>
          <span>
            <strong>{d.label}</strong>
            <small>{destinationStatusLabel(d)}{(destinationReadiness(d).reason??d.hint)?' · '+(destinationReadiness(d).reason??d.hint):''}</small>
          </span>
        </button>
        <button
          data-testid={'pin-' + d.id}
          aria-label={(pinned ? 'Unpin ' : 'Pin ') + d.label}
          aria-pressed={pinned}
          disabled={!pinned && atLimit}
          onClick={() => onPin(d.id)}
        >
          <Pin size={17} fill={pinned ? 'currentColor' : 'none'} />
        </button>
      </div>
    );
  }
  return (
    <dialog
      ref={modal}
      data-testid="tactical-command-sheet"
      className="wf-finder"
      aria-label="Find a feature"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      onCancel={(e) => {
        e.preventDefault();
        back();
      }}
      onKeyDown={(e) => e.stopPropagation()}
    >
      <div ref={windowCard} className="wf-window">
        <SheetGrabHandle onDismiss={onClose} />
        <header>
          <div>
            {(group || searching) && (
              <button aria-label="Go back" onClick={back}>
                <ChevronLeft />
              </button>
            )}
            <h2>{searching ? 'Search' : group || 'Find a feature'}</h2>
            <button aria-label="Close finder" data-testid="finder-close" onClick={onClose} autoFocus>
              <X size={20} />
            </button>
          </div>
          <label className="wf-search">
            <Search size={18} />
            <input
              type="search"
              ref={input}
              data-testid="command-sheet-search"
              placeholder="Find features, items or people…"
              aria-label="Search all features"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (
                  e.key === 'Enter' &&
                  !e.nativeEvent.isComposing &&
                  searching &&
                  results[0] && destinationCanVisit(results[0])
                ) {
                  e.preventDefault();
                  go(results[0]);
                }
              }}
            />
          </label>
        </header>
        <div className="wf-scroll" ref={body}>
          {atLimit && <p>Eight pins saved. Unpin a shortcut to add another.</p>}
          {searching || group ? (
            <>
              <div className="flex flex-wrap gap-1 px-1" role="group" aria-label="Filter by availability">
                {([['all','All'],['ready','Ready'],['review','Review'],['locked','Unavailable']] as const).map(([value,text])=><button key={value} type="button" aria-pressed={availability===value} data-testid={'finder-availability-'+value} onClick={()=>setAvailability(value)} className={`min-h-[44px] rounded-md px-3 text-xs border ${availability===value?'border-[#D98A2B] text-white':'border-[#344359] text-[#A4B6C7]'}`}>{text}</button>)}
              </div>
              <h3 role="status" aria-live="polite">
                {results.length} {results.length === 1 ? 'result' : 'results'}
              </h3>
              {results.slice(0,limit).map(row)}
              {results.length > limit && (
                <button className="wf-wide" onClick={() => setLimit(limit + 12)}>
                  More matches <ChevronRight size={16} />
                </button>
              )}
              {!results.length && (
                <>
                  <p>No matches. Try a shorter name, check spelling or browse by category.</p>
                  <button
                    className="wf-wide"
                    onClick={() => {
                      filter('');
                      setQuery('');
                      setAvailability('all');
                    }}
                  >
                    Browse features
                    <ChevronRight size={16} />
                  </button>
                </>
              )}
            </>
          ) : (
            <>
              {page.length > 0 && (
                <details className="wf-here">
                  <summary>
                    <ListTree size={18} />
                    On this page <small>{page.length} sections</small>
                  </summary>
                  {page.map((el, i) => (
                    <button
                      key={i}
                      onClick={() => {
                        navigated.current=true;
                        onClose();
                        requestAnimationFrame(() => focusPanel(el));
                      }}
                    >
                      {el.dataset.wfSection}
                      <ChevronRight size={16} />
                    </button>
                  ))}
                </details>
              )}
              {!!pins.length && (
                <>
                  <h3>Pinned · {pins.length}/8</h3>
                  <div className="wf-favorites">{pins.map(row)}</div>
                </>
              )}
              {station && suggestions.length > 0 && (
                <nav className="sb-suggestions" data-testid="finder-station" aria-label={stations[station].label}>
                  <h3>{stations[station].label}</h3>
                  <div>{suggestions.map(d =>
                    <button key={d.id} data-readiness={destinationReadiness(d).status} type="button" disabled={!destinationCanVisit(d)} onClick={() => go(d)}>{d.label} · {destinationStatusLabel(d)}</button>
                  )}</div>
                </nav>
              )}
              <h3>Browse by category</h3>
              <div className="wf-groups">
                {groups.map(([g, h, Icon, color]) => (
                  <button key={g} data-testid={'finder-' + g} onClick={() => filter(g)}>
                    <img alt="" src={g === 'Work' && station ? stations[station].art : g === 'Galaxy' && station ? factionArt(factionId) : categoryArt[g]} />
                    <Icon size={19} style={{ color }} />
                    <span>
                      <strong>{g}</strong>
                      <small>{h}</small>
                    </span>
                  </button>
                ))}
              </div>
              {recent.length > 0 ? (
                <>
                  <h3>Recently opened</h3>
                  {recent.map(row)}
                </>
              ) : (
                <>
                  <h3>Start here</h3>
                  {shortcutLinks(
                    [
                      'jump-jobs',
                      'jump-bacta',
                      'jump-legends',
                      'jump-board',
                      'jump-winds',
                      'jump-letters',
                      'jump-auto',
                    ],
                    destinations,
                  )
                    .filter((d) => destinationReadiness(d).status==='ready' && !pins.includes(d) && !suggestions.includes(d))
                    .slice(0, 4)
                    .map(row)}
                </>
              )}
              <p>Tap the pin beside a feature to keep it on your dashboard.</p>
              <button
                className="wf-wide"
                aria-pressed={oledEnabled}
                data-testid="toggle-oled-mode-btn"
                onClick={handleToggleOled}
              >
                True Black OLED Mode <b>{oledEnabled ? 'On' : 'Off'}</b>
              </button>
              <button
                className="wf-wide"
                aria-pressed={showAllUnlocked}
                data-testid="toggle-upcoming-systems-btn"
                onClick={onToggleShowAllUnlocked}
              >
                Show all systems <b>{showAllUnlocked ? 'On' : 'Off'}</b>
              </button>
            </>
          )}
        </div>
      </div>
    </dialog>
  );
}
