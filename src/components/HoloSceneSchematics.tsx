import React, { useState } from 'react';
import senateRotundaImg from '../assets/images/scene_senate_rotunda_chamber_1797101743147.jpg';
import orbitalShipyardsImg from '../assets/images/scene_orbital_shipyards_1797013679246.webp';
import cantinaBazaarImg from '../assets/images/scene_cantina_bazaar_1797007229897.webp';
import underworldSafehouseImg from '../assets/images/scene_event_underworld_1796242961225.jpg';

export type HoloSchematicKey =
  | 'senate_rotunda'
  | 'droid_workshop'
  | 'sabacc_lounge'
  | 'bounty_safehouse';

interface HoloSceneSchematicProps {
  schematic: HoloSchematicKey;
  className?: string;
}

const SCENE_ART_MAP: Record<
  HoloSchematicKey,
  { src: string; alt: string; accent: string }
> = {
  senate_rotunda: {
    src: senateRotundaImg,
    alt: 'Galactic Senate Rotunda chamber illuminated by suspended repulsor pods',
    accent: 'from-[#E2A138]/25 via-transparent to-[#07090D]/80',
  },
  droid_workshop: {
    src: orbitalShipyardsImg,
    alt: 'Orbital droidsmith and engineering shipyard gantries over a glowing bay',
    accent: 'from-[#5EC2F2]/25 via-transparent to-[#07090D]/80',
  },
  sabacc_lounge: {
    src: cantinaBazaarImg,
    alt: 'Dimly lit galactic cantina lounge and bustling bazaar alcoves',
    accent: 'from-[#E2A138]/28 via-transparent to-[#07090D]/80',
  },
  bounty_safehouse: {
    src: underworldSafehouseImg,
    alt: 'Shadowed Outer Rim underworld safehouse and bounty armory corridor',
    accent: 'from-[#DC4C4C]/25 via-transparent to-[#07090D]/80',
  },
};

/**
 * High-fidelity local Star Wars scene artwork replacing inline SVG placeholder boxes,
 * with a styled CSS gradient fallback if an asset fails to decode.
 */
export const HoloSceneSchematic: React.FC<HoloSceneSchematicProps> = ({
  schematic,
  className = 'w-full h-full',
}) => {
  const [failed, setFailed] = useState(false);
  const entry = SCENE_ART_MAP[schematic] ?? SCENE_ART_MAP.bounty_safehouse;

  return (
    <div
      className={`relative overflow-hidden bg-[var(--dp-surface-alt,#0B0F16)] ${className}`}
      data-scene-art={schematic}
    >
      {!failed ? (
        <img
          src={entry.src}
          alt={entry.alt}
          referrerPolicy="no-referrer"
          loading="lazy"
          onError={() => setFailed(true)}
          className="h-full w-full object-cover object-center transition-transform duration-300"
        />
      ) : (
        <div
          aria-hidden="true"
          className={`h-full w-full bg-gradient-to-br ${entry.accent}`}
        />
      )}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/65 via-black/15 to-transparent"
      />
    </div>
  );
};
