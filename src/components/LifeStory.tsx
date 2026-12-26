import { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Orbit, Sparkles } from 'lucide-react';
import { useGameState } from '../context/GameStateContext';
import { ambitions, progress } from '../engine/infiniteLives';
import { busy, freeTime, inStory } from '../engine/lifeFlow';
import { lifeStories, type Response, type Story } from '../engine/lifeStories';
import { playDatapadTone } from '../engine/sound';
import type { CharacterState as Life, GameCatalog } from '../engine/types';
import { RelayProgress } from './Relay';


// A story can change its choices in place, such as a campaign leading to a ballot.
// Hide only the step already answered, so a follow-up can appear in the same year.
const stepKey = (story: Story) => [story.id, ...story.choices.map(o => o.id)].join(':');

export function LifeStory({state:s,catalog:c}:{state:Life;catalog:GameCatalog}) {
  const { commitState }=useGameState();
  const auto=inStory(s);
  const stories=useMemo(()=>lifeStories(s,c),[s,c]);
  const plan=useMemo(()=>freeTime(s,c),[s,c]);
  const [selected,select]=useState('');
  const [receipt,report]=useState('');
  const [answered,mark]=useState<string[]>([]);
  const remaining=stories.filter(v=>!answered.includes(stepKey(v)));
  const available=remaining.slice(0,Math.max(3,remaining.filter(v=>v.priority===0).length));
  const current=available.find(v=>v.id===selected)??available[0];
  const index=available.indexOf(current);
  const {goal,reward,lastActivity}=s.lifeLine??{};
  const last=lastActivity?.year===s.currentYear-1?lastActivity:undefined;
  const news=s.chronicle.find(e=>e.year===s.currentYear &&
    /^(ground_|ties_|work_letter_|workplace_|workshop_|dock_|inquiry_|home_|horizons_|frontlines_|mail_|house_|affairs_|command_|lives_)/.test(e.id));
  if (s.sandboxRules?.challenge!=null) return null;
  function respond(o:Response) {
    if (o.lock) return;
    const next=o.run();
    if (next===s) { report('That opportunity has passed.'); return; }
    const log=next.chronicle.find(e=>!s.chronicle.some(old=>old.id===e.id));
    playDatapadTone('confirm');
    commitState(next,o.decision);
    report(log?.body??o.label);
    select('');
    mark(ids=>[...ids,stepKey(current)]);
  }
  const move=(by:number)=>{
    select(available[(index+by+available.length)%available.length].id);
    report('');
  };
  return <article className="story-page" aria-label="Your year" data-testid="life-story">
    <header>
      <span><Orbit size={16} aria-hidden/> Age {s.age} · Your year</span>
      <button type="button" role="switch" aria-checked={auto} aria-label="Automatic activities"
        data-testid="story-auto" onClick={()=>{
          commitState({...s,lifeLine:{...s.lifeLine,manual:auto}});
          report(''); select('');
        }}>Auto {auto?'on':'off'} <i aria-hidden/></button>
    </header>
    {!auto ? <p>You choose every activity. Turn on Auto to let your character use spare time when you advance a year.</p> : <>
      <div className="story-thread" aria-live="polite">
        {last && <div data-testid="story-memory">
          <small>Last year · {last.title}</small><p>{last.text}</p>
        </div>}
        {news && !receipt && <div data-testid="story-news"><small>{news.title}</small><p>{news.body}</p></div>}
        {receipt && <div data-testid="story-result"><small>Your choice</small><p>{receipt}</p></div>}
        <div className="story-plan" data-testid="story-plan">
          <Sparkles size={15} aria-hidden/>
          <span>{plan ? <><strong>On +1 Yr</strong> · {plan.title} · {plan.ap && !s.sandboxRules?.unlimitedActions?'1 spare AP':'Free'}</> :
            busy(s)?'Finish the current decision to resume your story.':
            'A quiet year. Advance when you’re ready.'}</span>
        </div>
      </div>
      {available.some(v=>v!==current && v.priority===0) && <p className="story-due">
        Also due this year · {available.filter(v=>v!==current && v.priority===0).map(v=>v.title).join(' · ')}
      </p>}
      {current && <section data-testid={'story-'+current.id} key={current.id} className="story-choice">
        <div className="story-counter">
          <span>{current.priority===0?'Before the year ends':'Your choice'}</span>
          {available.length>1 && <nav aria-label="Other moments">
            <button type="button" aria-label="Previous moment" onClick={()=>move(-1)}><ChevronLeft size={18}/></button>
            {index+1} / {available.length}
            <button type="button" data-testid="story-next" aria-label="Next moment" onClick={()=>move(1)}><ChevronRight size={18}/></button>
          </nav>}
        </div>
        <h3>{current.title}</h3><p>{current.text}</p>
        {current.id==='workshop' && <RelayProgress work={s.dock?.workshop}/>}
        {current.choices.map(o=><button type="button" key={o.id} className="story-answer"
          disabled={!!o.lock} data-testid={'answer-'+current.id+'-'+o.id} onClick={()=>respond(o)}>
          <b>{o.label}</b><span>{o.detail}</span>{o.lock && <em>{o.lock}</em>}
        </button>)}
      </section>}
      {goal && !reward && <footer>{ambitions[goal].name} · {Math.min(ambitions[goal].goal,progress(s,goal)).toLocaleString()} / {ambitions[goal].goal.toLocaleString()}</footer>}
    </>}
  </article>;
}
