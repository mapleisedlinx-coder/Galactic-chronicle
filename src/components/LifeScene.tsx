import { Aperture } from 'lucide-react';
import { conditions, skies, type Room } from '../engine/immersion';
import { Lookout } from './Lookout';
import { Weather, useSceneAudio } from './Weather';
import { useContext, useId, useLayoutEffect, useRef, useState } from 'react';
import { ArrowUpRight, ChevronRight, Medal, Orbit, Sparkles, UsersRound, History } from 'lucide-react';
import { CharacterAvatar } from './CharacterAvatar';
import { DirectoryContext, revealGalaxyChapter } from './wayfinding';
import { stationFor, stations } from '../engine/flightDeck';
import { getJobById } from '../engine/engine';
import { playerPortrait } from '../engine/starlight';
import { formatGalacticYear } from '../engine/engine';
import { surroundings } from '../engine/reimagined';
import type { Priority } from '../engine/lifePriorities';
import type { CharacterState, GameCatalog } from '../engine/types';

type Props = {
  state: CharacterState;
  catalog: GameCatalog;
  title: string;
  focus?: Priority;
  children?: React.ReactNode;
};

export function LifeScene({ state: s, catalog, title, focus, children }: Props) {
  const links = useContext(DirectoryContext);
  const action = (key: string) => links.find(d => d.id === 'jump-' + key && !d.locked)?.action;
  const reportId = useId();
  const [report, showReport] = useState(false);
  const bulletin = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    if (report) bulletin.current?.scrollIntoView({ block: 'center' });
  }, [report]);
  const [selected, select] = useState('Surface');
  const { views, local, place, region } = surroundings(s, catalog);
  const role = links.find(item => item.id === 'jump-role' && !item.locked);
  const places = s.currentJobId && role && !s.prison
    ? [...views, {name: 'Duty', label: title, route: 'role', art: stations[stationFor(s, getJobById(catalog, s.currentJobId))].art}] : views;
  const view = places.find(v => v.name === selected) ?? views[0];
  const [open, toggle] = useState(false);
  const {sky,light} = conditions(s.currentPlanetId,s.currentYear);
  const duty = view.name === 'Duty';
  const cue={stage:(duty ? 'Ship' : view.name) as Room,sky,light};
  useSceneAudio(cue,10,view.name!=='Surface');
  const openView = action(view.route);
  const medals = s.militaryCombat?.medals ?? [];
  const crew = s.livingGalaxy5?.npcs.filter(n => n.alive) ?? [];
  const decisions = s.livingGalaxy5?.decisions.length ?? 0;
  const change = (factor = 1) => {
    const pct = Math.round((factor - 1) * 100);
    return pct === 0 ? 'Normal' : (pct > 0 ? '+' : '') + pct + '%';
  };
  const isLocal = view.name === 'Surface';
  const scene = isLocal ? local?.kind : undefined;
  const main = focus && action(focus.key);
  return (
    <section className={children ? "ri-life story-home" : "ri-life"} aria-label="Life at a glance">
      <div className="ri-scene" data-condition={scene} data-testid="life-scene">
        <img key={view.art} src={view.art} alt="" className="ri-backdrop" />
        <div className="ri-weather" aria-hidden="true">
          {duty ? null : isLocal ? <Weather cue={cue}/> :
            <div className="im-window" data-room={cue.stage}>
              <img src={views[0].art} alt=""/><Weather cue={cue}/>
            </div>}
        </div>
        <div className="ri-vistas" role="group" aria-label="Change view">
          <button type="button" aria-label="Open Lookout and postcards" data-testid="lookout" data-wf-launch="lookout" onClick={()=>toggle(true)}>
            <Aperture size={18}/>
          </button>
          {places.map(v => (
            <button key={v.name} type="button" aria-pressed={v === view}
              data-testid={'scene-' + v.name.toLowerCase()} onClick={() => select(v.name)}>
              {v.name}
            </button>
          ))}
        </div>
        <button className="ri-location" disabled={!openView} onClick={openView} type="button"
          data-testid="scene-location">
          <small>{isLocal ? region ?? 'Current location' : place}</small>
          <strong>{view.label} {openView && <ArrowUpRight aria-hidden size={18} />}</strong>
          <span className="im-forecast" data-testid="im-now">{duty ? 'View assignment' : light + ' · ' + skies[sky][0]}</span>
        </button>
        <div className="ri-identity">
          <button type="button" className="ri-portrait" aria-label="Open portrait studio"
            disabled={!action('studio')} onClick={action('studio')} data-testid="scene-portrait">
            <CharacterAvatar {...playerPortrait(s,s.age,getJobById(catalog,s.currentJobId))} size="lg" />
          </button>
          <div>
            <small>{formatGalacticYear(s.currentYear)} · Age {s.age} · {s.speciesName}</small>
            <h2>{s.name}</h2>
            <button type="button" onClick={action('pulse')} disabled={!action('pulse')}
              className="ri-role" aria-label={'View profile for ' + s.name}>
              {title} <ChevronRight size={14} aria-hidden />
            </button>
            {medals.length > 0 && <span className="ri-medal"><Medal size={14} /> {medals[medals.length - 1].name}</span>}
          </div>
        </div>
      </div>
      {open && <Lookout life={s} catalog={catalog} initial={cue.stage} close={()=>toggle(false)}/>}
      {children}
      <div className="ri-brief">
        {focus && main && (
          <button type="button" className="ri-lead" data-testid={'priority-' + focus.key}
            onClick={main} data-urgent={!!focus.urgent}>
            <span>
              <small><Sparkles size={13} aria-hidden />{focus.urgent ? 'Needs attention' : 'Up next'}</small>
              <strong>{focus.title}</strong>
              <span>{focus.detail}</span>
            </span>
            <ChevronRight size={22} aria-hidden />
          </button>
        )}
        <div className="ri-links">
          <button type="button" onClick={() => showReport(!report)} data-testid="scene-world"
            aria-expanded={report} aria-controls={reportId}>
            <Orbit size={17} aria-hidden />
            <span>Local report<small>{local?.severity === 'high' ? 'Alert' : place}</small></span>
          </button>
          <button type="button" onClick={() => revealGalaxyChapter('people')} data-testid="scene-people">
            <UsersRound size={17} aria-hidden />
            <span>People<small>{crew.length ? crew.length + ' alive' : 'View cast'}</small></span>
          </button>
          <button type="button" onClick={() => revealGalaxyChapter('why')} data-testid="scene-why">
            <History size={17} aria-hidden />
            <span>History<small>{decisions ? decisions + (decisions === 1 ? ' choice' : ' choices') : 'World shifts'}</small></span>
          </button>
        </div>
        <section ref={bulletin} hidden={!report} id={reportId} className="ri-report" data-testid="local-report"
          aria-label={'Local report for ' + place}>
          <small>{place} · {local?.label ?? 'Local conditions'}</small>
          <h3>{local?.headline ?? 'No active local disruption'}</h3>
          <dl>
            <div><dt>Prices</dt><dd>{change(local?.priceMultiplier)}</dd></div>
            <div><dt>Wages</dt><dd>{change(local?.salaryMultiplier)}</dd></div>
            <div><dt>Travel risk</dt><dd>{local ? local.travelRisk + '/100' : 'No alert'}</dd></div>
          </dl>
          {local && <p>{local.summary}</p>}
          {action('horizons') && <button type="button" onClick={action('horizons')}>Explore {place} <ArrowUpRight size={14} /></button>}
          {action('dispatch') && <button type="button" onClick={action('dispatch')}>HoloNet news <ArrowUpRight size={14} /></button>}
        </section>
      </div>
    </section>
  );
}
