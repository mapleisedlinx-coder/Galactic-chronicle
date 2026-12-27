import { Images } from 'lucide-react';
import { useOptionalLightbox, type LightboxImageEntry } from '../ImageLightbox';
import { colorsFor, stations } from '../../engine/flightDeck';
import { factionArt, momentArt, moments, type Moment } from '../../engine/starlanes';
import type { GameCatalog } from '../../engine/types';

export function ArtGallery({catalog}: {catalog: GameCatalog}) {
  const viewer = useOptionalLightbox();
  if (!viewer) return null;
  const plate = (title:string, src:string, subtitle:string, accentHex?:string): LightboxImageEntry =>
    ({kind:'image', title, src, alt:title, subtitle, accentHex});
  const collections = [
    { id:'factions', label:'Factions', entries: catalog.factions.map(f =>
      plate(f.name, factionArt(f.id), 'Factions', colorsFor(f.id).light)) },
    { id:'stations', label:'Stations', entries: Object.values(stations).map(s =>
      plate(s.label, s.art, 'Stations')) },
    { id:'moments', label:'Life scenes', entries: (Object.keys(moments) as Moment[]).map(key =>
      plate(moments[key], momentArt(key), 'Life scenes')) },
  ];
  return <section aria-label="Art gallery" className="sl-gallery">
    <h2 className="fd-heading" tabIndex={-1} id="gallery">Art gallery</h2>
    <div>
      {collections.map(({id,label,entries}) => entries.length > 0 &&
        <button type="button" key={id} data-testid={'gallery-' + id}
          onClick={() => viewer.openLightbox(entries)}>
          <img loading="lazy" src={entries[0].src} alt=""/>
          <span><Images size={16} aria-hidden/>{label}</span>
          <b>{entries.length}</b>
        </button>)}
    </div>
  </section>;
}
