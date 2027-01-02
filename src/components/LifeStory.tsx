import {historicalCrossroadsView} from '../engine/historicalCrossroads';
import {formatGalacticYear} from '../engine/enginePrimitives';
import { actionCostLabel } from '../engine/actionCostLabel';
import { chapterArt } from '../engine/starlanes';
import { HubLocation } from './TabActionGrid';
import { useOptionalLightbox } from './ImageLightbox';
import { useContext, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Maximize2, Orbit, Sparkles } from 'lucide-react';
import { useGameState } from '../context/GameStateContext';
import { ambitions, progress } from '../engine/infiniteLives';
import { busy, freeTime, inStory } from '../engine/lifeFlow';
import type { Response } from '../engine/lifeStories';
import {
  canAdvanceQuietYear, featuredYearMoments, stepKey, yearAgenda, summarizeYearAgenda, yearSessionKey,
  yearMomentCategories, yearMomentCategory, yearMomentDue, yearMomentReady, yearMomentPayoff,
} from '../engine/yearAgenda';
import { playDatapadTone } from '../engine/sound';
import type { CharacterState as Life, GameCatalog } from '../engine/types';
import type { ExpansionCommitFn } from './ExpansionPanels';
import { RelayProgress } from './Relay';
import { PersonalMail } from './PersonalMail';
import { WorkMail } from './WorkMail';
import { EverydayChoices } from './EverydayChoices';
import { StoryDirectorArchive } from './StoryDirectorArchive';
import { TurningPoints } from './TurningPoints';
import './yearTimeline.css';

type StoryProps={state:Life;catalog:GameCatalog;commit:ExpansionCommitFn;onAgeUp?:()=>void};
// Receipts, selected moment and answered keys belong to one year and one life.
// Reset when the player advances or changes character, never only on unmount.
export function LifeStory(props:StoryProps) {
  return <YearStory key={yearSessionKey(props.state)} {...props}/>;
}
function YearStory({ state:s, catalog:c, commit, onAgeUp }: StoryProps) {
  const { commitState, latestStateRef } = useGameState();
  const auto = inStory(s);
  const [selected, select] = useState('');
  const [receipt, report] = useState('');
  const [reading, read] = useState('');
  const [answered, mark] = useState<string[]>([]);
  const agenda = useMemo(() => yearAgenda(s,c,answered), [s,c,answered]);
  const crossroads=useMemo(()=>historicalCrossroadsView(s,c),[s,c]);
  const historicalMoment=crossroads&&agenda.find(m=>m.story?.id==='historical-crossroads-'+crossroads.record.transitionId);
  const featured = useMemo(() => featuredYearMoments(agenda), [agenda]);
  const quietAdvance = useMemo(() => canAdvanceQuietYear(s,c,agenda), [s,c,agenda]);
  const plan = useMemo(() => freeTime(s,c), [s,c]);
  const summary=useMemo(()=>summarizeYearAgenda(agenda),[agenda]);
  const momentKey=(m:typeof agenda[number])=>m.story?stepKey(m.story):m.id;
  const current = agenda.find(v => momentKey(v) === selected) ?? featured[0] ?? agenda[0];
  const index = agenda.indexOf(current);
  const story = current?.story;
  const { station } = useContext(HubLocation);
  const viewer = useOptionalLightbox();
  const art = story && chapterArt(story.id, s.factionId, station,s.eraId,story.locationId);
  const {goal,reward,lastActivity} = s.lifeLine ?? {};
  const last = lastActivity?.year === s.currentYear-1 ? lastActivity : undefined;
  const log = s.chronicle.filter(e => e.age === s.age && e.year === s.currentYear);
  if (s.sandboxRules?.challenge != null || !s.alive) return null;

  function respond(o: Response) {
    if (o.lock || !story) return;
    const latest = latestStateRef.current ?? s;
    if (latest !== s) { report('That opportunity has changed. Please choose again.'); return; }
    const next = o.run(latest);
    if (next === s) { report('That opportunity has passed.'); return; }
    const entry = next.chronicle.find(e => !s.chronicle.some(old => old.id === e.id));
    playDatapadTone('confirm');
    commitState(next,o.decision);
    report(entry?.body ?? o.label);
    select('');
    mark(ids => [...ids,stepKey(story)]);
  }
  function choose(id: string) {
    const moment=agenda.find(m=>m.id===id);
    select(moment?momentKey(moment):'');
    report('');
  }
  function jump(id:string) {
    read('');choose(id);
    requestAnimationFrame(()=>{
      const target=document.getElementById('year-moment-focus');
      target?.focus({preventScroll:true});
      target?.scrollIntoView({block:'nearest'});
    });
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
      <div className="year-agenda-summary" data-testid="year-agenda-summary" role="status" aria-live="polite">
        <span><strong>{summary.total}</strong> {summary.total===1?'moment':'moments'} · {summary.available} ready</span>
        {summary.due>0&&<span className="year-due-count"><strong>{summary.due}</strong> time-sensitive</span>}
        <span><strong>{Math.max(0,s.actionsRemaining)}</strong> AP left</span>
        {!reading&&agenda.length>1&&<button type="button" data-testid="browse-year-moments" onClick={()=>{const list=document.getElementById('year-agenda-list') as HTMLDetailsElement|null;if(list){list.open=true;list.querySelector('summary')?.focus({preventScroll:true});list.scrollIntoView({block:'start'});}}}>Browse moments ›</button>}
      </div>
      {!reading&&crossroads&&historicalMoment&&<section data-testid="historical-crossroads-spotlight" className="rounded-lg border border-[#8A6525] p-3 space-y-2 text-xs text-[#CBD5E1]">
        <strong className="block text-sm text-[#F4D18C]">{crossroads.title}</strong><p>Actual historical transition · your personal response is optional, through {formatGalacticYear(crossroads.record.expiresYear)}. No new title or political control.</p>
        <button type="button" data-testid="review-historical-crossroads" className="min-h-[44px] w-full rounded border border-[#8A6525] px-3 text-left text-[#F4D18C] font-semibold" onClick={()=>jump(historicalMoment.id)}>Read the actual personal choices</button>
      </section>}
      {!reading && featured.length > 0 && <section className="year-spotlight" aria-label="Featured year moments" data-testid="year-spotlight">
        <div className="year-spotlight-heading">
          <strong>{featured.some(yearMomentDue) ? 'Before the year ends' : 'Your next moments'}</strong>
          <small>{featured.length} {featured.length === 1 ? 'moment' : 'moments'} to explore.{agenda.length > featured.length ? ' The rest are in your agenda.' : ''}</small>
        </div>
        <ul>
          {featured.map(moment => {
            const category = yearMomentCategory(moment);
            const due = yearMomentDue(moment);
            const payoff = yearMomentPayoff(moment);
            const isCurrent = current?.id === moment.id;
            return <li key={moment.id}>
              <button type="button" className="year-featured-moment" data-testid={'featured-moment-'+moment.id}
                data-category={category} data-due={due} data-payoff={!!payoff} aria-current={isCurrent?'true':undefined}
                onClick={() => jump(moment.id)}>
                <span>
                  <small>{due ? 'Time-sensitive · ' : payoff ? 'Returning chapter · ' : ''}{yearMomentCategories[category]}</small>
                  <strong>{moment.title}</strong>
                </span>
                <ChevronRight size={18} aria-hidden/>
              </button>
            </li>;
          })}
        </ul>
      </section>}
      {!reading && quietAdvance && onAgeUp && <div className="year-quiet-advance">
        <button type="button" data-testid="year-advance-quiet" aria-describedby="year-advance-detail" onClick={onAgeUp}>
          <span>Advance to age {s.age + 1} · +1 Yr</span><ChevronRight size={18} aria-hidden/>
        </button>
        <small id="year-advance-detail">Advance normally; optional moments may be left unanswered.{auto && plan ? ' Auto: '+plan.title+' · '+actionCostLabel(s,plan.ap,0)+'.' : ''}</small>
      </div>}
      <div id="year-moment-focus" tabIndex={-1} className="year-moment-focus" aria-label="Current moment"/>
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
      {!reading && story && <section data-testid={'story-'+story.id} key={stepKey(story)} className="story-choice">
        {story.cause && <div className="turn-origin" data-testid="turn-origin">{story.cause}</div>}
        {current && yearMomentPayoff(current) && !yearMomentDue(current) && <p data-testid="story-payoff-caption" className="turn-origin">Returning from a real earlier choice. This is optional; read or defer it at your own pace.</p>}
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
        {current&&!yearMomentDue(current)&&agenda.length>1&&<button type="button" className="story-answer" data-testid="story-read-later" onClick={()=>move(1)}><b>Read another moment</b><span>Leave this open in your agenda. No action or resources spent.</span></button>}
      </section>}
      {!reading && agenda.length>1 && <details id="year-agenda-list" className="year-agenda-list" data-testid="year-agenda-list">
        <summary>All moments this year <span>{agenda.length}</span></summary>
        <div className="year-agenda-rows">
          {agenda.map(m=>{
            const isCurrent=m.id===current?.id;
            const ready=yearMomentReady(m);
            return <button type="button" key={m.id} aria-current={isCurrent?'true':undefined}
              data-testid={m.story?'open-'+m.story.id:'open-'+m.id} onClick={()=>jump(m.id)}>
              <span><strong>{m.title}</strong><small>{m.label}{!ready?' · Locked':yearMomentDue(m)?' · Time-sensitive':yearMomentPayoff(m)?' · Returning chapter':''}</small></span>
              <span aria-hidden="true">{isCurrent?'Viewing':'›'}</span>
            </button>;
          })}
        </div>
      </details>}
      {!reading&&!summary.available&&<div className="year-caught-up" data-testid="year-caught-up">
        <strong>{busy(s)?'Decision waiting':'No available moments left.'}</strong><p>{busy(s)?'Finish the current decision to see other moments.':"Use any remaining actions, or advance when you're ready."}</p>
      </div>}
      <EverydayChoices state={s} catalog={c} commit={commit} onAction={() => report('')}/>
      <div className="story-plan" data-testid="story-plan">
        <Sparkles size={15} aria-hidden/>
        <span>{busy(s) ? 'Finish the current decision to resume your story.' :
          !auto ? 'Auto is off. You decide how to use your spare time.' :
          plan ? <><strong>On +1 Yr</strong> · {plan.title} · {actionCostLabel(s,plan.ap,0)}</> :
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
    <StoryDirectorArchive state={s} available={agenda.map(m=>m.story?.id??'')} onOpen={id=>{if(agenda.some(m=>m.story?.id===id))jump('story/'+id);}}/>
    {!!log.length && <details className="year-log" data-testid="year-log">
      <summary>In your Chronicle this year · {log.length}</summary>
      {log.map((e,i) => <div key={e.id + i}><strong>{e.title}</strong><p>{e.body}</p></div>)}
    </details>}
    {goal && !reward && <footer>{ambitions[goal].name} · {Math.min(ambitions[goal].goal,progress(s,goal)).toLocaleString()} / {ambitions[goal].goal.toLocaleString()}</footer>}
  </article>;
}
