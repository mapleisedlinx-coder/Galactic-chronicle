import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { Camera, AudioLines, X } from 'lucide-react';
import { useGameState } from '../context/GameStateContext';
import { getSelectedAmbienceBiome, isPlanetAmbienceEnabled, setPlanetAmbienceEnabled, subscribeMusicState } from '../engine/music';
import { isSoundMuted, subscribeSoundMute } from '../engine/sound';
import { formatGalacticYear } from '../engine/enginePrimitives';
import { landscape, surroundings } from '../engine/reimagined';
import { conditions, cardKey, keepCard, lights, MAX_CARDS, skies, type Light, type Room } from '../engine/immersion';
import type { CharacterState as Life, GameCatalog } from '../engine/types';
import { Weather, useSceneAudio } from './Weather';

export function Lookout({life:s,catalog:c,initial,close}:{
  life:Life;catalog:GameCatalog;initial:Room;close:()=>void;
}) {
  const {commitState}=useGameState();
  const ref=useRef<HTMLDialogElement>(null);
  const [room,enter]=useState(initial);
  const [light,adjust]=useState<Light>(conditions(s.currentPlanetId,s.currentYear).light);
  const [saved,choose]=useState('');
  const ambient=useSyncExternalStore(subscribeMusicState,isPlanetAmbienceEnabled);
  const muted=useSyncExternalStore(subscribeSoundMute,isSoundMuted);
  const mode=useSyncExternalStore(subscribeMusicState,getSelectedAmbienceBiome);
  const {views}=surroundings(s,c);
  const view=views.find(v=>v.name===room) ?? views[0];
  const cards=s.postcards ?? [];
  const pick=cards.find(x=>cardKey(x)===saved);
  const current=pick ?? {planet:s.currentPlanetId,year:s.currentYear,room,label:view.label,light,
    sky:conditions(s.currentPlanetId,s.currentYear).sky};
  const planet=c.planets.find(p=>p.id===current.planet);
  const site=conditions(current.planet,current.year);
  const cue={stage:current.room,sky:current.sky,light:current.light};
  const exists=cards.some(v=>cardKey(v)===cardKey(current));
  useSceneAudio(cue,20);
  useEffect(()=>{
    const d=ref.current!;
    d.showModal();
    return ()=>d.close();
  },[]);
  return <dialog data-no-swipe="true" onTouchStart={e=>e.stopPropagation()} onKeyDown={e=>e.stopPropagation()}
    onPointerDown={e=>e.stopPropagation()} className="im-look" ref={ref} aria-label="Lookout" onCancel={close} data-testid="im-look">
    <header>
      <div><small>{pick?'Postcard':'Lookout'} · {formatGalacticYear(current.year)}</small>
        <h2>{planet?.name ?? current.planet}</h2></div>
      <button aria-label="Close Lookout" onClick={close} data-testid="im-close"><X size={20}/></button>
    </header>
    <div className="im-pane" data-room={current.room} data-testid="im-pane">
      <img src={landscape(planet)} alt=""/>
      <Weather cue={cue}/>
      {current.room!=='Surface' && <div className="im-glass" aria-hidden/>}
      <div className="im-caption">
        <small>{current.light} · {skies[current.sky][0]}</small>
        <strong>{current.room==='Surface' ? site.place : current.label}</strong>
      </div>
    </div>
    <div className="im-controls">
      <p>{current.room==='Surface' ? skies[current.sky][1] : current.room==='Home' ?
        'Beyond the window · '+site.place : 'Flight deck overlooking '+site.place}</p>
      {pick ? <button data-testid="im-live" onClick={()=>choose('')}>Back to the present</button> : <>
        <div className="im-row" role="group" aria-label="Viewpoint">
          {views.map(v=><button key={v.name} aria-pressed={v===view} data-testid={'im-'+v.name}
            onClick={()=>enter(v.name as Room)}>{v.name}</button>)}
        </div>
        <div className="im-row" role="group" aria-label="Preview lighting">
          {lights.map(l=><button key={l} aria-pressed={l===light} onClick={()=>adjust(l)} data-testid={'im-'+l}>{l}</button>)}
        </div>
      </>}
      <div className="im-row">
        <button onClick={()=>setPlanetAmbienceEnabled(!ambient)} data-testid="im-audio" aria-pressed={ambient} disabled={muted}>
          <AudioLines size={16}/> {muted?'Sound muted':ambient?mode==='auto'?'Ambience on':'Manual mix':'Ambience off'}
        </button>
        {pick ? <button onClick={()=>{
          commitState({...s,postcards:cards.filter(x=>cardKey(x)!==saved)});choose('');
        }} data-testid="im-remove">Remove postcard</button> :
          <button disabled={exists||cards.length>=MAX_CARDS} onClick={()=>commitState(keepCard(s,c,current))} data-testid="im-keep">
            <Camera size={16}/>{exists?'Saved':cards.length>=MAX_CARDS?'Album full':'Save view'}</button>}
      </div>
      <small>Postcards · {cards.length}/{MAX_CARDS} · Lighting previews cost no time</small>
      <div className="im-album">
        {cards.map((v,i)=><button key={cardKey(v)} aria-pressed={saved===cardKey(v)} data-testid={'im-card-'+i}
          onClick={()=>{choose(cardKey(v));ref.current?.scrollTo(0,0);}}>
          <img src={landscape(c.planets.find(p=>p.id===v.planet))} alt=""/>
          <span>{v.label}<small>{v.room!=='Surface' && (c.planets.find(p=>p.id===v.planet)?.name+' · ')}{formatGalacticYear(v.year)} · {v.light}</small></span>
        </button>)}
      </div>
    </div>
  </dialog>;
}
