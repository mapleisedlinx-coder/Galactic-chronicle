import { chapterArt } from '../engine/starlanes';
import { HubLocation } from './TabActionGrid';
import { useOptionalLightbox } from './ImageLightbox';
import { useContext, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Maximize2, Orbit, Sparkles } from 'lucide-react';
import { useGameState } from '../context/GameStateContext';
import { ambitions, progress } from '../engine/infiniteLives';
import { busy, freeTime, inStory } from '../engine/lifeFlow';
import type { Response } from '../engine/lifeStories';
import { stepKey, yearAgenda } from '../engine/yearAgenda';
import { playDatapadTone } from '../engine/sound';
import type { CharacterState as Life, GameCatalog } from '../engine/types';
import type { ExpansionCommitFn } from './ExpansionPanels';
import { RelayProgress } from './Relay';
import { PersonalMail } from './PersonalMail';
import { WorkMail } from './WorkMail';
import { EverydayChoices } from './EverydayChoices';
import { TurningPoints } from './TurningPoints';
import './yearTimeline.css';

export function LifeStory({ state:s, catalog:c, commit }: { state:Life; catalog:GameCatalog; commit:ExpansionCommitFn }) {
  const { commitState } = useGameState();
  const auto = inStory(s);
  const [selected, select] = useState('');
  const [receipt, report] = useState('');
  const [reading, read] = useState('');
  const [answered, mark] = useState<string[]>([]);
  const agenda = useMemo(() => yearAgenda(s,c,answered), [s,c,answered]);
  const plan = useMemo(() => freeTime(s,c), [s,c]);
  const current = agenda.find(v => v.id === selected) ?? agenda[0];
  const index = agenda.indexOf(current);
  const story = current?.story;
  const { station } = useContext(HubLocation);
  const viewer = useOptionalLightbox();
  const art = story && chapterArt(story.id, s.factionId, station,s.eraId);
  const {goal,reward,lastActivity} = s.lifeLine ?? {};
  const last = lastActivity?.year === s.currentYear-1 ? lastActivity : undefined;
  const log = s.chronicle.filter(e => e.age === s.age && e.year === s.currentYear);
  if (s.sandboxRules?.challenge != null || !s.alive) return null;

  function respond(o: Response) {
    if (o.lock || !story) return;
    const next = o.run();
    if (next === s) { report('That opportunity has passed.'); return; }
    const entry = next.chronicle.find(e => !s.chronicle.some(old => old.id === e.id));
    playDatapadTone('confirm');
    commitState(next,o.decision);
    report(entry?.body ?? o.label);
    select('');
    mark(ids => [...ids,stepKey(story)]);
  }
  function choose(id: string) {
    select(id);
    report('');
  }
  function move(by: number) {
    choose(agenda[(index + by + agenda.length) % agenda.length].id);
  }
  // Keep a result visible after the answered item leaves the queue.
  const focus = reading || current?.id;
  function mailReceipt(open: boolean) {
    read(open ? focus : '');
    choose(focus);
  }

  return <article className="story-page year-feed" id="current-year" tabIndex={-1} aria-label="Your year" data-testid="life-story">
    <header>
      <span><Orbit size={16} aria-hidden/> Chapter {s.age} · Your year</span>
      <button type="button" role="switch" aria-checked={auto} aria-label="Automatic activities"
        data-testid="story-auto" onClick={() => commitState({...s,lifeLine:{...s.lifeLine,manual:auto}})}>
        Auto {auto?'on':'off'} <i aria-hidden/>
      </button>
    </header>
    {agenda.length > 1 && !reading && <div className="sb-chapters" aria-hidden="true">
      {agenda.map((item,i) => <i key={item.id} data-read={i < index} data-active={item.id === current?.id} />)}
    </div>}
    <div className="story-thread" aria-live="polite">
      {last && <div data-testid="story-memory">
        <small>Last year · {last.title}</small><p>{last.text}</p>
      </div>}
      {receipt && <div data-testid="story-result"><small>Your choice</small><p>{receipt}</p></div>}
    </div>
    <div className="year-track">
      {current && !reading && <nav className="year-picker" aria-label="Moments this year">
        {agenda.length > 1 ? <>
          <button type="button" aria-label="Previous moment" onClick={() => move(-1)}><ChevronLeft size={18}/></button>
          <select aria-label="Jump to a moment" value={current.id} data-testid="year-picker"
            onChange={e => choose(e.target.value)}>
            {agenda.map((m,i) => <option key={m.id} value={m.id}>
              {i+1}/{agenda.length} · {m.label} · {m.title}
            </option>)}
          </select>
          <button type="button" data-testid="story-next" aria-label="Next moment" onClick={() => move(1)}>
            <ChevronRight size={18}/>
          </button>
        </> : <strong>{current.label}</strong>}
      </nav>}
      {focus === 'personal' && <PersonalMail state={s} catalog={c} commit={commit} onReceipt={mailReceipt}/>}
      {focus === 'work' && <WorkMail state={s} catalog={c} commit={commit} onReceipt={mailReceipt}/>}
      {!reading && story && <section data-testid={'story-'+story.id} key={story.id} className="story-choice">
        {story.cause && <div className="turn-origin" data-testid="turn-origin">{story.cause}</div>}
        <div className="sl-story-heading" data-illustrated={!!art}>
          {art && <img src={art} className="sl-banner" alt="" data-testid="moment-art"/>}
          <h3 tabIndex={-1} id="year-story-title">{story.title}</h3>
          {art && viewer && <button type="button" aria-label="Enlarge scene" data-testid="inspect-moment"
            onClick={()=>viewer.openLightbox([{kind:'image',src:art,title:story.title,alt:story.title}])}>
            <Maximize2 size={16} aria-hidden/>
          </button>}
        </div>
        <p>{story.text}</p>
        {story.id==='workshop' && <RelayProgress work={s.dock?.workshop}/>}
        {story.choices.map(o => <button type="button" key={o.id} className="story-answer"
          disabled={!!o.lock} data-testid={'answer-'+story.id+'-'+o.id} onClick={() => respond(o)}>
          <b>{o.label}</b><span>{o.detail}</span>{o.lock && <em>{o.lock}</em>}
        </button>)}
      </section>}
      {!reading && agenda.some(m => m !== current && m.story?.priority === 0) && <p className="story-due">
        Also due this year · {agenda.filter(m => m !== current && m.story?.priority === 0).map(m => m.title).join(' · ')}
      </p>}
      {!reading && agenda.some(m=>m!==current&&m.story && /^(saga|contact|school|profession|household)-/.test(m.story.id)) && <div className="year-waiting" aria-label="New encounters">
        {agenda.filter(m=>m!==current&&m.story && /^(saga|contact|school|profession|household)-/.test(m.story.id)).sort((a,b)=>Number(a.story!.id.startsWith('contact-'))-Number(b.story!.id.startsWith('contact-'))).slice(0,6).map(m=><button type="button" key={m.id} data-testid={'open-'+m.story!.id} onClick={()=>choose(m.id)}>{m.label} · {m.title} ›</button>)}
      </div>}
      {!reading && agenda.some(m => m !== current && !m.story) && <div className="year-waiting">
        {agenda.filter(m => m !== current && !m.story).map(m => <button type="button" key={m.id}
          data-testid={'open-' + m.id} onClick={() => choose(m.id)}>{m.label} · {m.title} ›</button>)}
      </div>}
      <EverydayChoices state={s} catalog={c} commit={commit} onAction={() => report('')}/>
      <div className="story-plan" data-testid="story-plan">
        <Sparkles size={15} aria-hidden/>
        <span>{busy(s) ? 'Finish the current decision to resume your story.' :
          !auto ? 'Auto is off. You decide how to use your spare time.' :
          plan ? <><strong>On +1 Yr</strong> · {plan.title} · {plan.ap && !s.sandboxRules?.unlimitedActions?'1 spare AP':'Free'}</> :
          'A quiet year. Advance when you’re ready.'}</span>
      </div>
    </div>
    <TurningPoints state={s} commit={commitState} available={agenda.map(m => m.story?.id ?? '')}
      open={id => {
        read('');
        choose('story/' + id);
        requestAnimationFrame(() => {
          const title = document.getElementById('year-story-title');
          title?.focus({ preventScroll: true });
          title?.closest('.story-choice')?.scrollIntoView({ block: 'center' });
        });
      }}/>
    {!!log.length && <details className="year-log" data-testid="year-log">
      <summary>In your Chronicle this year · {log.length}</summary>
      {log.map((e,i) => <div key={e.id + i}><strong>{e.title}</strong><p>{e.body}</p></div>)}
    </details>}
    {goal && !reward && <footer>{ambitions[goal].name} · {Math.min(ambitions[goal].goal,progress(s,goal)).toLocaleString()} / {ambitions[goal].goal.toLocaleString()}</footer>}
  </article>;
}
