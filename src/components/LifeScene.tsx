import { useContext, useState } from 'react';
import { ArrowUpRight, ChevronRight, Medal, Orbit, Sparkles, UsersRound, History } from 'lucide-react';
import { CharacterAvatar } from './CharacterAvatar';
import { DirectoryContext, revealGalaxyChapter } from './wayfinding';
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
};

export function LifeScene({ state: s, catalog, title, focus }: Props) {
  const links = useContext(DirectoryContext);
  const action = (key: string) => links.find(d => d.id === 'jump-' + key && !d.locked)?.action;
  const [selected, select] = useState('Surface');
  const { views, local, place, region } = surroundings(s, catalog);
  const view = views.find(v => v.name === selected) ?? views[0];
  const openView = action(view.route);
  const medals = s.militaryCombat?.medals ?? [];
  const crew = s.livingGalaxy5?.npcs.filter(n => n.alive) ?? [];
  const last = s.livingGalaxy5?.decisions[0];
  const isLocal = view.name === 'Surface';
  const scene = isLocal ? local?.kind : undefined;
  const main = focus && action(focus.key);
  return (
    <section className="ri-life" aria-label="Life at a glance">
      <div className="ri-scene" data-condition={scene} data-testid="life-scene">
        <img key={view.art} src={view.art} alt="" className="ri-backdrop" />
        <div className="ri-weather" aria-hidden="true" />
        <div className="ri-vistas" role="group" aria-label="Change view">
          {views.map(v => (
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
        </button>
        <div className="ri-identity">
          <button type="button" className="ri-portrait" aria-label="Open portrait studio"
            disabled={!action('studio')} onClick={action('studio')} data-testid="scene-portrait">
            <CharacterAvatar {...playerPortrait(s)} jobTitle={title} size="lg" />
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
          <button type="button" onClick={() => revealGalaxyChapter('now')} data-testid="scene-world">
            <Orbit size={17} aria-hidden />
            <span>{s.livingGalaxy5?.activeBeat ? 'Decision' : 'Local news'}<small>{local?.label ?? place}</small></span>
          </button>
          <button type="button" onClick={() => revealGalaxyChapter('people')} data-testid="scene-people">
            <UsersRound size={17} aria-hidden />
            <span>People<small>{crew.length ? crew[0].name : 'View cast'}</small></span>
          </button>
          <button type="button" onClick={() => revealGalaxyChapter('why')} data-testid="scene-why">
            <History size={17} aria-hidden />
            <span>History<small>{last ? 'Decisions' : 'World shifts'}</small></span>
          </button>
        </div>
      </div>
    </section>
  );
}
