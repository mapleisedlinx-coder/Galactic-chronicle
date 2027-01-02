import { createContext, useContext, useEffect, useRef, useState } from 'react';
import { ArrowRight, Check, GitBranch, X } from 'lucide-react';
import { useGameState } from '../context/GameStateContext';
import { checkpoints, forkLife, histories, historyMode, locked, present, readTimeline, routeId,
  type Checkpoint, type HistoryMode, type Setup } from '../engine/butterfly';
import { formatGalacticYear as year } from '../engine/enginePrimitives';
import { migrateCharacterState } from '../engine/simulation/saveGame';
import { getActiveSaveSlotId, hydrateSaveSlotsFromIndexedDb, insertTimeline, loadRawStateFromSlot,
  SAVE_SLOT_IDS, type SaveSlotId } from '../engine/saveSlots';
import type { CharacterState as Life } from '../engine/types';
import { DIFFICULTY_OPTIONS } from '../engine/difficulty';


export const PlayTimeline = createContext<(slot: SaveSlotId) => void>(() => {});
type Route = { slot: SaveSlotId; life: Life };
const label = (slot: SaveSlotId) => 'Slot ' + slot.slice(-1);
const modeNames = Object.keys(histories) as HistoryMode[];

function readRoutes(): Route[] {
  return SAVE_SLOT_IDS.flatMap(slot => {
    const life = migrateCharacterState(loadRawStateFromSlot(slot), false);
    return life?.id && life.stats ? [{ slot, life: { ...life, timeline: readTimeline(life.timeline) } }] : [];
  });
}

function Comparison({ original, branch, active, play }: {
  original?: Route; branch: Route; active: SaveSlotId; play: (slot: SaveSlotId) => void;
}) {
  const { catalog } = useGameState();
  const t = branch.life.timeline!;
  const a = original?.life, b = branch.life;
  const world = (s: Life) => catalog.planets.find(v => v.id === s.currentPlanetId)?.name ?? s.currentPlanetId;
  const faction = (s: Life) => catalog.factions.find(v => v.id === s.factionId)?.shortName ?? s.factionId;
  const eraName = (s: Life) => catalog.eras.find(v => v.id === s.eraId)?.shortName ?? s.eraId;
  const jobTitle = (s: Life) => catalog.jobs.find(v => v.id === s.currentJobId)?.title ?? 'Unemployed';
  const livingHeirs = (s: Life) =>
    (s.relationships ?? []).filter(r => r.alive !== false && (r.isChild || /child|son|daughter|heir/i.test(r.role ?? ''))).length;
  const worldsVisited = (s: Life) => (s.expansionState?.visitedPlanetIds?.length ?? 1);
  const rows = [
    ['Era', eraName],
    ['Year', (s: Life) => year(s.currentYear)],
    ['Age', (s: Life) => s.age + (s.alive ? '' : ' · Died')],
    ['World', world],
    ['Worlds visited', worldsVisited],
    ['Allegiance', faction],
    ['Career', jobTitle],
    ['Credits', (s: Life) => s.credits.toLocaleString()],
    ['Morale', (s: Life) => s.stats.morale],
    ['Heat', (s: Life) => s.galactic_heat ?? 0],
    ['Living heirs', livingHeirs],
    ['House pact', (s: Life) => s.activeMarriagePact?.houseLabel ?? 'Independent'],
    ['Senate laws', (s: Life) => s.senateChamberState?.billsPassedCount ?? 0],
    ['Public trust', (s: Life) => s.affairs?.trust ?? 50],
    ['Sources', (s: Life) => s.affairs?.crew.length ?? 0],
    ['Council', (s: Life) => s.affairs?.seat?.remaining ? s.affairs.seat.name : '—'],
    ['Companies', (s: Life) => s.world?.firms.length ?? 0],
  ] as const;
  const people = a?.livingGalaxy5?.npcs.flatMap(person => {
    const other = b.livingGalaxy5?.npcs.find(v => v.id === person.id);
    if (!other || (other.alive === person.alive && other.trust === person.trust)) return [];
    return [{ name: person.name, left: person.alive ? person.trust : 'Died', right: other.alive ? other.trust : 'Died' }];
  }) ?? [];
  function card(route: Route | undefined, choice: string) {
    return <div className="bf-path">
      <small>{label(route?.slot ?? t.source)}{route?.slot === active ? ' · Playing' : ''}</small>
      <b>{route?.life.timeline?.name ?? 'Original'}</b>
      <small>{route && histories[historyMode(route.life)][0]}</small>
      <p>{choice}</p>
      {route && route.slot !== active && <button data-testid={'bf-play-' + route.slot}
        onClick={() => play(route.slot)}>Play <ArrowRight size={15} /></button>}
    </div>;
  }
  return <>
    <div className="bf-split">
      <small>{year(t.point.year)} · Age {t.point.age}</small>
      <h3>{t.point.title}</h3>
      <svg aria-hidden viewBox="0 0 200 25" fill="none" strokeWidth="1.5">
        <path stroke="#71dcd0" d="M100 4 C100 21 50 5 50 24"/>
        <path stroke="#bfadff" d="M100 4 C100 21 150 5 150 24"/>
        <circle cx="100" cy="4" r="3" fill="white"/>
      </svg>
    </div>
    <div className="bf-pair" data-testid="bf-pair">
      {card(original, t.point.choice)}
      {card(branch, t.answer ?? (t.point.kind === 'Present' ? 'New direction' : 'Choose again in play'))}
    </div>
    {!a ? <p>The source save is no longer in {label(t.source)}. Its recorded choice remains here.</p> :
      <table data-testid="bf-diff">
        <caption>Latest outcomes in each save</caption>
        <thead><tr><th>Measure</th><th>{label(t.source)}</th><th>{label(branch.slot)}</th></tr></thead>
        <tbody>
          {rows.map(([title, value]) => <tr key={title} className={value(a) !== value(b) ? 'bf-delta' : ''}>
            <th>{title}</th><td>{value(a)}</td><td>{value(b)}</td>
          </tr>)}
          {people.map(v => <tr key={v.name} className="bf-delta">
            <th>{v.name} · trust</th><td>{v.left}</td><td>{v.right}</td>
          </tr>)}
        </tbody>
      </table>}
  </>;
}

export function ButterflyTimelinesPane({
  life,
  inline = false,
  onBusyChange,
  onScrollTop,
}: {
  life: Life;
  inline?: boolean;
  onBusyChange?: (busy: boolean) => void;
  onScrollTop?: () => void;
}) {
  const { flushPendingSave, playingSlotId } = useGameState();
  const switchTo = useContext(PlayTimeline);
  async function play(slot: SaveSlotId) {
    if (!await flushPendingSave()) { report('Current progress is not saved. Export your life before switching slots.'); return; }
    const expected = routes.find(r => r.slot === slot);
    const saved = migrateCharacterState(loadRawStateFromSlot(slot), false);
    if (!expected || !saved || routeId(expected.life) !== routeId(saved)) {
      report('That slot changed. Reopen Timelines to refresh.');
      return;
    }
    switchTo(slot);
  }
  const [source] = useState(() => playingSlotId ?? getActiveSaveSlotId());
  const [points, setPoints] = useState<Checkpoint[]>([]);
  const [routes, setRoutes] = useState<Route[]>([]);
  const [pick, choose] = useState(0);
  const [setup, setSetup] = useState<Setup>({ history: historyMode(life) });
  const [name, rename] = useState('');
  const [notice, report] = useState('');
  const [busy, wait] = useState(true);
  const [compare, show] = useState(life.timeline != null);
  const [selected, select] = useState<SaveSlotId>(source);
  const pending = useRef(false);

  useEffect(() => {
    onBusyChange?.(busy);
  }, [busy, onBusyChange]);

  useEffect(() => {
    let alive = true;
    void (async () => {
      if (!await flushPendingSave()) { if (alive) { report('Current progress is not saved. Export your life before switching or branching.'); wait(false); } return; }
      await hydrateSaveSlotsFromIndexedDb(s => migrateCharacterState(s, false) !== null);
      const saved = await checkpoints(source, life).catch(() => {
        if (alive) report('Local checkpoints unavailable. You can still branch from the present.');
        return [];
      });
      if (!alive) return;
      setRoutes(readRoutes());
      const all = life.alive ? [...saved, present(life)] : saved;
      setPoints(all);
      if (all.length) setSetup({ history: historyMode(all[0].before) });
      wait(false);
    })().catch(() => { if (alive) { report('Could not safely read the save slots. Reopen Timelines to retry.'); wait(false); } });
    return () => { alive = false; };
  }, [flushPendingSave, life, source]);

  const free = SAVE_SLOT_IDS.find(id => id !== source && !routes.some(r => r.slot === id));
  const point = points[pick];
  const branches = routes.filter(r => r.life.timeline &&
    (r.slot === source || (r.life.timeline.source === source && r.life.timeline.parent === routeId(life))));
  const target = branches.find(r => r.slot === selected) ?? branches[0];
  const parent = routes.find(r => r.slot === target?.life.timeline?.source &&
    routeId(r.life) === target?.life.timeline?.parent);
  const title = name.trim() || histories[setup.history][0] + ' · ' + label(free ?? source);
  function tab(value: boolean) {
    show(value);
    onScrollTop?.();
  }
  async function create() {
    if (pending.current || !point || !free) return;
    pending.current = true;
    wait(true);
    try {
      if (!await flushPendingSave()) { report('Current progress is not saved. Export your life before branching.'); return; }
      const next = forkLife(life, source, point, title, setup, crypto.randomUUID());
      if (!next || !await insertTimeline(source, free, next)) {
        report('Could not reserve that slot. Check storage and reopen Timelines.');
        return;
      }
      setRoutes(readRoutes());
      select(free);
      report(label(free) + ' saved. ' + label(source) + ' is unchanged.');
      tab(true);
    } catch {
      report('Could not create a timeline. Check device storage and try again.');
    } finally {
      pending.current = false;
      wait(false);
    }
  }
  return <div className={inline ? 'bf-body bf-inline-pane' : 'bf-body'} data-testid={inline ? 'divergence-timelines-pane' : undefined}>
    <nav>
      <button type="button" aria-pressed={!compare} onClick={() => tab(false)} data-testid="bf-branch">Branch</button>
      <button type="button" aria-pressed={compare} onClick={() => tab(true)} data-testid="bf-compare">Compare · {branches.length}</button>
    </nav>
    {notice && <p role="status" className="bf-notice">{notice}</p>}
    {busy ? <p>Checking save slots…</p> : compare ? target ? <>
      {branches.length > 1 && <select aria-label="Choose a pair" value={target.slot}
        onChange={e => select(e.target.value as SaveSlotId)}>
        {branches.map(v => <option key={v.slot} value={v.slot}>{label(v.slot)} · {v.life.timeline?.name}</option>)}
      </select>}
      <Comparison original={parent} branch={target} active={source} play={play}/>
    </> : <p>Start a branch to compare the two lives here.</p> :
      locked(life) ? <p>Ironman and challenge lives have one timeline.</p> :
      !point ? <p>No recorded decisions for this life. Earlier choices cannot be reconstructed.</p> : <>
        <h3>Where would you go back?</h3>
        <p>Choose again from your last four recorded decisions, or start from today.</p>
        {points.map(({point: p}, i) => <button type="button" key={i} className="bf-point" data-testid={'bf-point-' + i}
          aria-pressed={pick === i} onClick={() => { choose(i); setSetup({history: historyMode(points[i].before)}); }}>
          <span><small>{p.kind} · {year(p.year)} · Age {p.age}</small>
            <b>{p.title}</b><small>{p.kind === 'Present' ? 'Keep your current progress' : 'You chose “' + p.choice + '”'}</small></span>
          {pick === i && <Check size={19} aria-hidden/>}
        </button>)}
        <h3>History in the new timeline</h3>
        <div className="bf-modes">
          {modeNames.map(history => <button type="button" key={history} data-testid={'bf-' + history}
            aria-pressed={setup.history === history} onClick={() => setSetup({history})}>{histories[history][0]}</button>)}
        </div>
        <p>{histories[setup.history][1]}</p>
        {setup.history === 'free' && <div className="bf-grid">
          <label>Grant<select data-testid="bf-grant" value={setup.credits ?? 0}
            onChange={e => setSetup({...setup, credits:Number(e.target.value)})}>
            <option value={0}>None</option><option value={10000}>+10,000 cr</option><option value={100000}>+100,000 cr</option>
          </select></label>
          <label>Skill · up to +20<select value={setup.talent ?? ''}
            onChange={e => setSetup({...setup, talent:e.target.value as Setup['talent']})}>
            <option value="">None</option><option value="intellect">Intellect</option>
            <option value="charisma">Charisma</option><option value="combat">Combat</option>
          </select></label>
          <label>Economy & risk<select value={setup.difficulty ?? point.before.sandboxRules?.difficulty ?? 'standard'}
            onChange={e => setSetup({...setup, difficulty:e.target.value as Setup['difficulty']})}>
            {DIFFICULTY_OPTIONS.map(option => <option key={option.id} value={option.id}>{option.label}</option>)}
          </select></label>
          <label>Instability<select value={setup.instability ?? point.before.sandboxRules?.instability ?? 1}
            onChange={e => setSetup({...setup, instability:Number(e.target.value)})}>
            <option value={0}>Stable</option><option value={1}>Normal</option><option value={3}>Volatile</option>
          </select></label>
        </div>}
        {free ? <>
          <label>Timeline name<input data-testid="bf-name" value={name} maxLength={36}
            onChange={e => rename(e.target.value)} placeholder={title}/></label>
          <button type="button" className="bf-create" data-testid="bf-create" onClick={create}>
            <GitBranch size={18}/> Create in {label(free)}
          </button>
          <small>{label(source)} stays active until you choose Play. No save will be replaced.</small>
        </> : <p>All five slots are full. Your saves are unchanged. Manage slots on the title screen.</p>}
      </>}
  </div>;
}

function Studio({ life, close }: { life: Life; close: () => void }) {
  const { playingSlotId } = useGameState();
  const [source] = useState(() => playingSlotId ?? getActiveSaveSlotId());
  const [busy, setBusy] = useState(true);
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = dialog.current!;
    d.showModal();
    return () => { d.close(); };
  }, []);
  return <dialog ref={dialog} className="bf-dialog" data-testid="bf-dialog" aria-label="Butterfly Effect"
    onCancel={e => { e.preventDefault(); if (!busy) close(); }} onKeyDown={e => e.stopPropagation()}>
    <header>
      <div><small>{label(source)} · {life.name}</small><h2>Butterfly Effect</h2></div>
      <button aria-label="Close timelines" disabled={busy} onClick={close} data-testid="bf-close"><X size={19}/></button>
    </header>
    <ButterflyTimelinesPane
      life={life}
      onBusyChange={setBusy}
      onScrollTop={() => dialog.current?.scrollTo(0, 0)}
    />
  </dialog>;
}

export function Butterfly({ life }: { life: Life }) {
  const [open, toggle] = useState(false);
  return <>
    <button className="bf-launch" data-testid="butterfly" data-wf-launch="butterfly" onClick={() => toggle(true)}>
      <GitBranch size={20} /><span><b>Timelines</b>
        <small>{life.timeline?.name ?? 'Butterfly Effect'} · {histories[historyMode(life)][0]}</small></span>
      <ArrowRight size={17}/>
    </button>
    {open && <Studio life={life} close={() => toggle(false)}/>}
  </>;
}
