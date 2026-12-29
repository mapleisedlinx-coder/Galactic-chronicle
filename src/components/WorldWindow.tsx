import { namedPlanetVisual } from '../engine/loreVisuals';
import { useState } from 'react';
import type { PlanetData, GameCatalog } from '../engine/types';
import { getPlanetLivingProfile } from '../engine/dailyLife';
import { resolvePlanetBiomeVisual } from '../engine/visualAtmosphere';
import { eventStill, worldArt } from '../engine/starlight';
import { SceneBackdropBanner } from './SceneBackdropBanner';

export function WorldWindow({ planet: p, catalog }: { planet: PlanetData; catalog: GameCatalog }) {
  const [index, setIndex] = useState(0);
  const local = getPlanetLivingProfile(p, catalog);
  const visual = resolvePlanetBiomeVisual(p.id, p.name, p.region);
  const landscape = visual.biomeKey;
  const city = namedPlanetVisual(p.id)?.art ?? (
    p.id === 'naboo'
      ? './art/theed.webp'
      : p.id === 'coruscant'
        ? './art/coruscant.webp'
        : p.id === 'tatooine'
          ? './art/mos-eisley.webp'
          : landscape === 'unknown'
            ? './art/orbit.webp'
            : visual.imageUrl);
  const district = { core: 0, forest: 1, desert: 2, ice: 5, volcanic: 3, unknown: 0 }[landscape];
  const place = local.dateSpot;
  const sight =
    eventStill(place.title + ' ' + place.description) ??
    (landscape === 'forest'
      ? worldArt(4)
      : landscape === 'core' && p.id !== 'coruscant'
        ? worldArt(1)
        : './art/hangar.webp');
  const views = [
    { tab: 'Vista', title: p.name, src: city, description: p.description },
    {
      tab: 'District',
      title: local.cantinaName,
      src: worldArt(district),
      description: local.streetSights[0] + ' Local cuisine includes ' + local.localDish.name + '.',
    },
    { tab: 'Landmark', title: place.title, src: sight, description: place.description },
  ];
  const view = views[index];
  return (
    <section data-testid="world-window" className="sl-world">
      <SceneBackdropBanner
        src={view.src}
        alt={view.title}
        title={view.title}
        subtitle={p.name+' · '+p.region+(index===0&&namedPlanetVisual(p.id)?' · Lore-inspired vista':' · Illustrative environment')}
        heightClass="h-40 sm:h-52"
        lightboxIndex={index}
        lightboxGallery={views.map((v) => ({
          kind: 'image',
          src: v.src,
          title: v.title,
          alt: v.title,
          subtitle: v.description,
        }))}
      />
      <div className="sl-controls" role="group" aria-label="Views of this world">
        {views.map((v, i) => (
          <button
            key={v.tab}
            data-testid={'world-' + i}
            aria-pressed={i === index}
            onClick={() => setIndex(i)}
          >
            {v.tab}
          </button>
        ))}
      </div>
      <p aria-live="polite">{view.description}</p>
    </section>
  );
}
