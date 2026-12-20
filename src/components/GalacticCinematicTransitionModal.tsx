import { conditions, skies, type Cue } from '../engine/immersion';
import { landscape } from '../engine/reimagined';
import type { GameCatalog } from '../engine/types';
import { Weather, useSceneAudio } from './Weather';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowRight, RotateCcw, Sparkles } from 'lucide-react';
import {
  resolveCinematicPhaseDurationMs,
  resolveInitialCinematicPhase,
  resolveNextCinematicPhase,
  type CinematicBackdropKey,
  type CinematicThemeId,
  type CinematicTransitionPhase,
  type GalacticCinematicTransition,
} from '../engine/cinematicTransitions';
import { CINEMATIC_SCENES, resolvePlanetBiomeVisual } from '../engine/visualAtmosphere';
import { playDatapadTone } from '../engine/sound';
import { LOCAL_FACTION_CREST_ASSETS } from './factionCrestAssets';

interface GalacticCinematicTransitionModalProps {
  catalog?: GameCatalog;
  year?: number;
  transition: GalacticCinematicTransition;
  reduceMotion?: boolean;
  onComplete: () => void;
}

interface ThemePalette {
  primaryHex: string;
  secondaryHex: string;
  kickerClass: string;
  crestBorderClass: string;
  crestGlow: string;
  rayPrimary: string;
  raySecondary: string;
  rayWhite: string;
  coreGradient: string;
  transitBg: string;
  arrivalFlash: string;
  sunbeamA: string;
  sunbeamB: string;
  motePrimary: string;
  moteSecondary: string;
  stepActiveClass: string;
  stepDoneClass: string;
  ctaClass: string;
}

const THEME_PALETTES: Record<CinematicThemeId, ThemePalette> = {
  kyber: {
    primaryHex: '#7DD3FC',
    secondaryHex: '#F4D18C',
    kickerClass: 'text-[#7DD3FC]',
    crestBorderClass: 'border-[#7DD3FC]/40 shadow-[0_0_32px_rgba(86,204,242,0.28)]',
    crestGlow: 'radial-gradient(circle, rgba(125,211,252,0.38) 0%, rgba(244,209,140,0.16) 52%, transparent 74%)',
    rayPrimary: 'linear-gradient(90deg, transparent, rgba(86,204,242,0.95), #E0F2FE)',
    raySecondary: 'linear-gradient(90deg, transparent, rgba(244,209,140,0.92), #FFFFFF)',
    rayWhite: 'linear-gradient(90deg, transparent, rgba(226,238,255,0.85), #FFFFFF)',
    coreGradient: 'radial-gradient(circle, rgba(224,242,254,0.68) 0%, rgba(56,189,248,0.28) 42%, transparent 72%)',
    transitBg: 'radial-gradient(circle at 50% 44%, rgba(125,211,252,0.3) 0%, rgba(14,34,64,0.88) 38%, #040710 85%)',
    arrivalFlash: 'radial-gradient(circle at 50% 35%, rgba(224,242,254,0.52) 0%, rgba(244,209,140,0.2) 38%, transparent 72%)',
    sunbeamA: 'linear-gradient(90deg, transparent, rgba(244,209,140,0.2) 50%, transparent)',
    sunbeamB: 'linear-gradient(90deg, transparent, rgba(125,211,252,0.18) 50%, transparent)',
    motePrimary: '#FDE68A',
    moteSecondary: '#7DD3FC',
    stepActiveClass: 'bg-[#7DD3FC]',
    stepDoneClass: 'bg-[#E0A43E]/80',
    ctaClass: 'bg-[#E0A43E] text-[#090D12] shadow-[0_8px_28px_rgba(224,164,62,0.28)] hover:bg-[#EBBA61]',
  },
  gold: {
    primaryHex: '#F4D18C',
    secondaryHex: '#7DD3FC',
    kickerClass: 'text-[#F4D18C]',
    crestBorderClass: 'border-[#E0A43E]/45 shadow-[0_0_32px_rgba(224,164,62,0.28)]',
    crestGlow: 'radial-gradient(circle, rgba(244,209,140,0.36) 0%, rgba(224,164,62,0.16) 52%, transparent 74%)',
    rayPrimary: 'linear-gradient(90deg, transparent, rgba(244,209,140,0.95), #FFFBEB)',
    raySecondary: 'linear-gradient(90deg, transparent, rgba(125,211,252,0.85), #FFFFFF)',
    rayWhite: 'linear-gradient(90deg, transparent, rgba(254,243,199,0.85), #FFFFFF)',
    coreGradient: 'radial-gradient(circle, rgba(254,243,199,0.62) 0%, rgba(224,164,62,0.26) 44%, transparent 72%)',
    transitBg: 'radial-gradient(circle at 50% 44%, rgba(224,164,62,0.28) 0%, rgba(36,24,12,0.88) 40%, #050810 86%)',
    arrivalFlash: 'radial-gradient(circle at 50% 35%, rgba(254,243,199,0.5) 0%, rgba(224,164,62,0.22) 38%, transparent 72%)',
    sunbeamA: 'linear-gradient(90deg, transparent, rgba(244,209,140,0.24) 50%, transparent)',
    sunbeamB: 'linear-gradient(90deg, transparent, rgba(255,250,225,0.16) 50%, transparent)',
    motePrimary: '#FDE68A',
    moteSecondary: '#FDBA74',
    stepActiveClass: 'bg-[#F4D18C]',
    stepDoneClass: 'bg-[#7DD3FC]/80',
    ctaClass: 'bg-[#E0A43E] text-[#090D12] shadow-[0_8px_28px_rgba(224,164,62,0.28)] hover:bg-[#EBBA61]',
  },
  crimson: {
    primaryHex: '#F87171',
    secondaryHex: '#F4D18C',
    kickerClass: 'text-[#FCA5A5]',
    crestBorderClass: 'border-[#F87171]/45 shadow-[0_0_34px_rgba(239,68,68,0.3)]',
    crestGlow: 'radial-gradient(circle, rgba(248,113,113,0.38) 0%, rgba(224,164,62,0.14) 52%, transparent 74%)',
    rayPrimary: 'linear-gradient(90deg, transparent, rgba(248,113,113,0.95), #FEE2E2)',
    raySecondary: 'linear-gradient(90deg, transparent, rgba(251,146,60,0.9), #FEF3C7)',
    rayWhite: 'linear-gradient(90deg, transparent, rgba(254,202,202,0.82), #FFFFFF)',
    coreGradient: 'radial-gradient(circle, rgba(254,202,202,0.58) 0%, rgba(220,38,38,0.3) 44%, transparent 72%)',
    transitBg: 'radial-gradient(circle at 50% 44%, rgba(220,38,38,0.28) 0%, rgba(36,10,16,0.9) 42%, #07050A 86%)',
    arrivalFlash: 'radial-gradient(circle at 50% 35%, rgba(254,202,202,0.45) 0%, rgba(239,68,68,0.22) 38%, transparent 72%)',
    sunbeamA: 'linear-gradient(90deg, transparent, rgba(248,113,113,0.2) 50%, transparent)',
    sunbeamB: 'linear-gradient(90deg, transparent, rgba(251,146,60,0.16) 50%, transparent)',
    motePrimary: '#FCA5A5',
    moteSecondary: '#FDBA74',
    stepActiveClass: 'bg-[#F87171]',
    stepDoneClass: 'bg-[#E0A43E]/80',
    ctaClass: 'bg-[#E0A43E] text-[#090D12] shadow-[0_8px_28px_rgba(224,164,62,0.28)] hover:bg-[#EBBA61]',
  },
  emerald: {
    primaryHex: '#6EE7B7',
    secondaryHex: '#F4D18C',
    kickerClass: 'text-[#6EE7B7]',
    crestBorderClass: 'border-[#4EBA87]/45 shadow-[0_0_32px_rgba(78,186,135,0.26)]',
    crestGlow: 'radial-gradient(circle, rgba(110,231,183,0.34) 0%, rgba(224,164,62,0.14) 52%, transparent 74%)',
    rayPrimary: 'linear-gradient(90deg, transparent, rgba(110,231,183,0.92), #ECFDF5)',
    raySecondary: 'linear-gradient(90deg, transparent, rgba(244,209,140,0.9), #FFFFFF)',
    rayWhite: 'linear-gradient(90deg, transparent, rgba(209,250,229,0.82), #FFFFFF)',
    coreGradient: 'radial-gradient(circle, rgba(209,250,229,0.58) 0%, rgba(16,185,129,0.26) 44%, transparent 72%)',
    transitBg: 'radial-gradient(circle at 50% 44%, rgba(16,185,129,0.26) 0%, rgba(10,32,26,0.9) 42%, #05090C 86%)',
    arrivalFlash: 'radial-gradient(circle at 50% 35%, rgba(209,250,229,0.48) 0%, rgba(78,186,135,0.2) 38%, transparent 72%)',
    sunbeamA: 'linear-gradient(90deg, transparent, rgba(110,231,183,0.18) 50%, transparent)',
    sunbeamB: 'linear-gradient(90deg, transparent, rgba(244,209,140,0.16) 50%, transparent)',
    motePrimary: '#6EE7B7',
    moteSecondary: '#FDE68A',
    stepActiveClass: 'bg-[#6EE7B7]',
    stepDoneClass: 'bg-[#E0A43E]/80',
    ctaClass: 'bg-[#E0A43E] text-[#090D12] shadow-[0_8px_28px_rgba(224,164,62,0.28)] hover:bg-[#EBBA61]',
  },
  imperial: {
    primaryHex: '#94C5F8',
    secondaryHex: '#E85D68',
    kickerClass: 'text-[#94C5F8]',
    crestBorderClass: 'border-[#94C5F8]/45 shadow-[0_0_32px_rgba(148,197,248,0.24)]',
    crestGlow: 'radial-gradient(circle, rgba(148,197,248,0.34) 0%, rgba(232,93,104,0.16) 52%, transparent 74%)',
    rayPrimary: 'linear-gradient(90deg, transparent, rgba(148,197,248,0.95), #F0F9FF)',
    raySecondary: 'linear-gradient(90deg, transparent, rgba(232,93,104,0.88), #FFF1F2)',
    rayWhite: 'linear-gradient(90deg, transparent, rgba(226,232,240,0.88), #FFFFFF)',
    coreGradient: 'radial-gradient(circle, rgba(226,232,240,0.6) 0%, rgba(100,149,237,0.26) 44%, transparent 72%)',
    transitBg: 'radial-gradient(circle at 50% 44%, rgba(148,197,248,0.26) 0%, rgba(15,23,42,0.92) 42%, #04070D 86%)',
    arrivalFlash: 'radial-gradient(circle at 50% 35%, rgba(226,232,240,0.48) 0%, rgba(148,197,248,0.22) 38%, transparent 72%)',
    sunbeamA: 'linear-gradient(90deg, transparent, rgba(148,197,248,0.2) 50%, transparent)',
    sunbeamB: 'linear-gradient(90deg, transparent, rgba(232,93,104,0.14) 50%, transparent)',
    motePrimary: '#CBD5E1',
    moteSecondary: '#94C5F8',
    stepActiveClass: 'bg-[#94C5F8]',
    stepDoneClass: 'bg-[#E85D68]/80',
    ctaClass: 'bg-[#E0A43E] text-[#090D12] shadow-[0_8px_28px_rgba(224,164,62,0.28)] hover:bg-[#EBBA61]',
  },
  legacy: {
    primaryHex: '#FDE68A',
    secondaryHex: '#7DD3FC',
    kickerClass: 'text-[#FDE68A]',
    crestBorderClass: 'border-[#F4D18C]/45 shadow-[0_0_34px_rgba(244,209,140,0.3)]',
    crestGlow: 'radial-gradient(circle, rgba(253,230,138,0.38) 0%, rgba(125,211,252,0.16) 54%, transparent 74%)',
    rayPrimary: 'linear-gradient(90deg, transparent, rgba(253,230,138,0.95), #FFFFFF)',
    raySecondary: 'linear-gradient(90deg, transparent, rgba(125,211,252,0.88), #E0F2FE)',
    rayWhite: 'linear-gradient(90deg, transparent, rgba(255,251,235,0.88), #FFFFFF)',
    coreGradient: 'radial-gradient(circle, rgba(255,251,235,0.68) 0%, rgba(244,209,140,0.28) 44%, transparent 72%)',
    transitBg: 'radial-gradient(circle at 50% 44%, rgba(244,209,140,0.28) 0%, rgba(18,26,46,0.9) 42%, #050810 86%)',
    arrivalFlash: 'radial-gradient(circle at 50% 35%, rgba(255,251,235,0.52) 0%, rgba(244,209,140,0.22) 38%, transparent 72%)',
    sunbeamA: 'linear-gradient(90deg, transparent, rgba(253,230,138,0.22) 50%, transparent)',
    sunbeamB: 'linear-gradient(90deg, transparent, rgba(125,211,252,0.18) 50%, transparent)',
    motePrimary: '#FDE68A',
    moteSecondary: '#BAE6FD',
    stepActiveClass: 'bg-[#FDE68A]',
    stepDoneClass: 'bg-[#7DD3FC]/80',
    ctaClass: 'bg-[#E0A43E] text-[#090D12] shadow-[0_8px_28px_rgba(224,164,62,0.28)] hover:bg-[#EBBA61]',
  },
};

interface StarRaySpec {
  angle: number;
  width: number;
  height: number;
  dist: number;
  dur: string;
  delay: string;
  opacity: number;
  tone: 'primary' | 'secondary' | 'white';
}

const HYPERSPACE_RAYS: StarRaySpec[] = Array.from({ length: 36 }, (_, index) => {
  const angle = Math.round((index * 360) / 36 + (index % 3) * 2.5);
  const width = 52 + (index % 5) * 20;
  const height = index % 4 === 0 ? 3 : 1.75;
  const dist = 250 + (index % 4) * 75;
  const durNum = 0.78 + (index % 5) * 0.13;
  const dur = `${durNum.toFixed(2)}s`;
  // Negative stagger delays ensure the 360° star-tunnel is streaking immediately at millisecond 0 of Act 2
  const delay = `-${((index * 0.11) % durNum).toFixed(2)}s`;
  const opacity = index % 3 === 0 ? 0.98 : 0.78;
  const tone: StarRaySpec['tone'] =
    index % 7 === 0 ? 'secondary' : index % 2 === 0 ? 'primary' : 'white';
  return { angle, width, height, dist, dur, delay, opacity, tone };
});

const WARP_RING_DELAYS = ['-0.75s', '-0.38s', '0s'];

const SKYLANE_STREAMS = [
  { top: '18%', width: '46%', dur: '1.35s', delay: '-0.95s', tone: 'secondary' as const },
  { top: '29%', width: '38%', dur: '1.12s', delay: '-0.32s', tone: 'primary' as const },
  { top: '41%', width: '54%', dur: '1.48s', delay: '-0.68s', tone: 'white' as const },
  { top: '53%', width: '40%', dur: '1.2s', delay: '-0.18s', tone: 'secondary' as const },
  { top: '65%', width: '50%', dur: '1.42s', delay: '-0.84s', tone: 'primary' as const },
  { top: '76%', width: '36%', dur: '1.18s', delay: '-0.46s', tone: 'secondary' as const },
];

const AMBIENT_MOTES = [
  { left: '12%', bottom: '18%', size: 3.5, dur: '4.6s', delay: '0.1s', drift: '12px', primary: true },
  { left: '24%', bottom: '12%', size: 2.5, dur: '5.2s', delay: '1.1s', drift: '-10px', primary: false },
  { left: '38%', bottom: '20%', size: 4, dur: '4.2s', delay: '0.5s', drift: '8px', primary: true },
  { left: '52%', bottom: '14%', size: 3, dur: '4.9s', delay: '1.6s', drift: '-12px', primary: false },
  { left: '66%', bottom: '22%', size: 3.5, dur: '4.4s', delay: '0.8s', drift: '14px', primary: true },
  { left: '79%', bottom: '16%', size: 2.5, dur: '5.0s', delay: '1.9s', drift: '-8px', primary: false },
  { left: '89%', bottom: '19%', size: 3, dur: '4.7s', delay: '0.4s', drift: '9px', primary: true },
];

function resolveBackdropUrl(
  key: CinematicBackdropKey,
  transition: GalacticCinematicTransition
): { imageUrl: string; fallbackGradient: string } {
  if (key === 'planet_origin') {
    const v = resolvePlanetBiomeVisual(transition.originPlanetId, transition.originPlanetName);
    return { imageUrl: v.imageUrl, fallbackGradient: v.fallbackGradient };
  }
  if (key === 'planet_destination') {
    const v = resolvePlanetBiomeVisual(
      transition.destinationPlanetId,
      transition.destinationPlanetName
    );
    return { imageUrl: v.imageUrl, fallbackGradient: v.fallbackGradient };
  }
  switch (key) {
    case 'jedi_temple':
      return {
        imageUrl: CINEMATIC_SCENES.eventForce,
        fallbackGradient: 'radial-gradient(ellipse at 50% 24%, rgba(86,204,242,0.22), #050810 80%)',
      };
    case 'sith_citadel':
      return {
        imageUrl: CINEMATIC_SCENES.sithCitadel,
        fallbackGradient: 'radial-gradient(ellipse at 50% 28%, rgba(240,82,82,0.26), #050810 80%)',
      };
    case 'coruscant_spires':
      return {
        imageUrl: CINEMATIC_SCENES.biomeCore,
        fallbackGradient: 'radial-gradient(ellipse at 50% 32%, rgba(224,164,62,0.22), #050810 80%)',
      };
    case 'biome_core':
      return {
        imageUrl: CINEMATIC_SCENES.biomeCore,
        fallbackGradient: 'radial-gradient(ellipse at 50% 32%, rgba(96,165,250,0.22), #050810 80%)',
      };
    case 'frontier_homestead':
      return {
        imageUrl: CINEMATIC_SCENES.frontierHomestead,
        fallbackGradient: 'radial-gradient(ellipse at 50% 30%, rgba(224,164,62,0.22), #050810 80%)',
      };
    case 'unknown_nebula':
      return {
        imageUrl: CINEMATIC_SCENES.unknownNebula,
        fallbackGradient: 'radial-gradient(ellipse at 50% 30%, rgba(139,156,248,0.24), #050810 80%)',
      };
    case 'war_fleet':
      return {
        imageUrl: CINEMATIC_SCENES.warFleetClash,
        fallbackGradient: 'radial-gradient(ellipse at 50% 30%, rgba(239,68,68,0.22), #050810 80%)',
      };
    case 'fleet_bridge':
      return {
        imageUrl: CINEMATIC_SCENES.fleetCommandBridge,
        fallbackGradient: 'radial-gradient(ellipse at 50% 30%, rgba(148,197,248,0.2), #050810 80%)',
      };
    case 'orbital_shipyards':
      return {
        imageUrl: CINEMATIC_SCENES.orbitalShipyards,
        fallbackGradient: 'radial-gradient(ellipse at 50% 30%, rgba(86,204,242,0.22), #050810 80%)',
      };
    case 'life_hangar':
      return {
        imageUrl: CINEMATIC_SCENES.lifeHangar,
        fallbackGradient: 'radial-gradient(ellipse at 50% 30%, rgba(224,164,62,0.2), #050810 80%)',
      };
    case 'senate_chamber':
      return {
        imageUrl: CINEMATIC_SCENES.senateRotunda,
        fallbackGradient: 'radial-gradient(ellipse at 50% 30%, rgba(96,165,250,0.22), #050810 80%)',
      };
    case 'cantina_bazaar':
      return {
        imageUrl: CINEMATIC_SCENES.cantinaBazaar,
        fallbackGradient: 'radial-gradient(ellipse at 50% 30%, rgba(78,186,135,0.22), #050810 80%)',
      };
    case 'underworld':
      return {
        imageUrl: CINEMATIC_SCENES.eventUnderworld,
        fallbackGradient: 'radial-gradient(ellipse at 50% 30%, rgba(240,113,113,0.22), #050810 80%)',
      };
    case 'era_dawn':
    default:
      return {
        imageUrl: CINEMATIC_SCENES.eraTransitionDawn,
        fallbackGradient: 'radial-gradient(ellipse at 50% 30%, rgba(224,164,62,0.22), #050810 80%)',
      };
  }
}

const VesselSilhouette: React.FC<{
  variant: GalacticCinematicTransition['vesselVariant'];
  primaryHex: string;
  secondaryHex: string;
  phase: CinematicTransitionPhase;
}> = ({ variant, primaryHex, secondaryHex, phase }) => {
  const animClass =
    phase === 'departure'
      ? 'jedi-shuttle-liftoff'
      : phase === 'hyperspace'
        ? 'jedi-vessel-hyperspace'
        : '';
  if (variant === 'capital') {
    return (
      <svg
        viewBox="0 0 140 80"
        aria-hidden="true"
        className={`relative z-10 h-20 w-32 drop-shadow-[0_0_16px_rgba(244,209,140,0.45)] ${animClass}`}
      >
        <defs>
          <linearGradient id="capHullGrad" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#64748B" />
            <stop offset="60%" stopColor="#E2E8F0" />
            <stop offset="100%" stopColor={secondaryHex} />
          </linearGradient>
          <linearGradient id="capIonGrad" x1="100%" y1="50%" x2="0%" y2="50%">
            <stop offset="0%" stopColor={primaryHex} stopOpacity="0.95" />
            <stop offset="100%" stopColor={primaryHex} stopOpacity="0" />
          </linearGradient>
        </defs>
        <polygon points="34,30 4,26 4,54 34,50" fill="url(#capIonGrad)" />
        <polygon points="28,22 128,40 28,58 38,40" fill="url(#capHullGrad)" />
        <polygon points="44,31 74,36 74,44 44,49" fill="#94A3B8" opacity="0.85" />
        <rect x="46" y="36" width="12" height="8" rx="1" fill={primaryHex} />
      </svg>
    );
  }

  if (variant === 'starship') {
    return (
      <svg
        viewBox="0 0 130 80"
        aria-hidden="true"
        className={`relative z-10 h-20 w-32 drop-shadow-[0_0_16px_rgba(86,204,242,0.5)] ${animClass}`}
      >
        <defs>
          <linearGradient id="shipHullGrad" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#94A3B8" />
            <stop offset="55%" stopColor="#F1F5F9" />
            <stop offset="100%" stopColor={secondaryHex} />
          </linearGradient>
          <linearGradient id="shipIonGrad" x1="100%" y1="50%" x2="0%" y2="50%">
            <stop offset="0%" stopColor={primaryHex} stopOpacity="0.95" />
            <stop offset="100%" stopColor={primaryHex} stopOpacity="0" />
          </linearGradient>
        </defs>
        <polygon points="42,32 4,28 4,37 42,37" fill="url(#shipIonGrad)" />
        <polygon points="42,43 4,43 4,52 42,48" fill="url(#shipIonGrad)" />
        <polygon points="50,32 34,12 72,26" fill="#CBD5E1" opacity="0.92" />
        <polygon points="50,48 34,68 72,54" fill="#94A3B8" opacity="0.88" />
        <polygon points="36,33 88,28 118,40 88,52 36,47" fill="url(#shipHullGrad)" />
        <polygon points="84,34 102,40 84,46" fill={primaryHex} />
      </svg>
    );
  }

  if (variant === 'starbird') {
    return (
      <svg
        viewBox="0 0 100 100"
        aria-hidden="true"
        className={`relative z-10 h-20 w-20 drop-shadow-[0_0_18px_rgba(253,230,138,0.55)] ${animClass}`}
      >
        <path
          d="M50 10 L58 38 L86 50 L58 62 L50 90 L42 62 L14 50 L42 38 Z"
          fill={primaryHex}
          opacity="0.92"
        />
        <circle cx="50" cy="50" r="10" fill="#FFFFFF" />
      </svg>
    );
  }

  return (
    <svg
      viewBox="0 0 120 80"
      aria-hidden="true"
      className={`relative z-10 h-20 w-28 drop-shadow-[0_0_16px_rgba(86,204,242,0.55)] ${animClass}`}
    >
      <defs>
        <linearGradient id="shuttleHullGrad" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#94A3B8" />
          <stop offset="55%" stopColor="#F1F5F9" />
          <stop offset="100%" stopColor={secondaryHex} />
        </linearGradient>
        <linearGradient id="shuttleIonGrad" x1="100%" y1="50%" x2="0%" y2="50%">
          <stop offset="0%" stopColor={primaryHex} stopOpacity="0.95" />
          <stop offset="100%" stopColor={primaryHex} stopOpacity="0" />
        </linearGradient>
      </defs>
      <polygon points="44,36 4,32 4,48 44,44" fill="url(#shuttleIonGrad)" />
      <polygon points="56,34 42,10 68,28" fill="#CBD5E1" opacity="0.9" />
      <polygon points="56,46 42,70 68,52" fill="#94A3B8" opacity="0.85" />
      <polygon points="40,34 84,30 112,40 84,50 40,46" fill="url(#shuttleHullGrad)" />
      <polygon points="82,35 98,40 82,45" fill={primaryHex} />
    </svg>
  );
};

export const GalacticCinematicTransitionModal: React.FC<
  GalacticCinematicTransitionModalProps
> = ({ transition, catalog, year=0, reduceMotion = false, onComplete }) => {
  const palette = THEME_PALETTES[transition.theme] ?? THEME_PALETTES.kyber;

  const [phase, setPhase] = useState<CinematicTransitionPhase>(() =>
    resolveInitialCinematicPhase()
  );
  const travel=transition.kind==='planet_travel';
  const from=travel && catalog?.planets.find(p=>p.id===transition.originPlanetId);
  const to=travel && catalog?.planets.find(p=>p.id===transition.destinationPlanetId);
  const landing=conditions(transition.destinationPlanetId ?? '',year);
  const skyHere=phase==='departure' ? conditions(transition.originPlanetId ?? '',year) : landing;
  const ceremony=transition.kind==='starship_commission' || transition.kind==='dynasty_succession' || transition.kind==='jedi_temple';
  const cue:Cue=phase==='hyperspace' ? {stage:'Travel',sky:'stars',light:'Night'} :
    {stage:ceremony ? 'Ceremony' : 'Surface',sky:skyHere.sky,light:ceremony ? 'Day' : skyHere.light};
  useSceneAudio(cue,30,travel||ceremony);
  const [replayNonce, setReplayNonce] = useState(0);
  const [depImgFailed, setDepImgFailed] = useState(false);
  const [arrImgFailed, setArrImgFailed] = useState(false);
  const [crestImgFailed, setCrestImgFailed] = useState(false);

  // Reset phase & image fallbacks cleanly when a new transition triggers
  useEffect(() => {
    setDepImgFailed(false);
    setArrImgFailed(false);
    setCrestImgFailed(false);
    setPhase(resolveInitialCinematicPhase());
  }, [transition.id]);

  const departureVisual = useMemo(
    () => resolveBackdropUrl(transition.departureBackdrop, transition),
    [transition]
  );

  const arrivalVisual = useMemo(() => {
    const resolved = resolveBackdropUrl(transition.arrivalBackdrop, transition);
    if (transition.customArrivalImageUrl) {
      return {
        imageUrl: transition.customArrivalImageUrl,
        fallbackGradient: resolved.fallbackGradient,
      };
    }
    return resolved;
  }, [transition]);

  const crestAsset = transition.crestKey
    ? LOCAL_FACTION_CREST_ASSETS[transition.crestKey]
    : undefined;

  const currentPhaseDurationMs = resolveCinematicPhaseDurationMs(
    transition,
    phase,
    reduceMotion
  );

  useEffect(() => {
    if (phase === 'departure') {
      playDatapadTone(transition.tones.departure);
    } else if (phase === 'hyperspace') {
      playDatapadTone(transition.tones.hyperspace);
    } else if (phase === 'arrival') {
      playDatapadTone(transition.tones.arrival);
    }

    const nextPhase = resolveNextCinematicPhase(phase);
    if (!nextPhase || currentPhaseDurationMs === null) {
      return;
    }

    const timer = window.setTimeout(() => {
      setPhase(nextPhase);
    }, currentPhaseDurationMs);
    return () => window.clearTimeout(timer);
  }, [
    phase,
    replayNonce,
    currentPhaseDurationMs,
    transition.id,
    transition.tones.departure,
    transition.tones.hyperspace,
    transition.tones.arrival,
  ]);

  const handleJumpToPhase = useCallback((nextPhase: CinematicTransitionPhase) => {
    playDatapadTone('nav');
    setReplayNonce((n) => n + 1);
    setPhase(nextPhase);
  }, []);

  const handleReplay = useCallback(() => {
    setReplayNonce((n) => n + 1);
    setPhase('departure');
  }, []);

  const handleFinish = useCallback(() => {
    playDatapadTone('confirm');
    onComplete();
  }, [onComplete]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        handleFinish();
        return;
      }
      if (e.key === 'Enter' && phase === 'arrival') {
        const tag = (document.activeElement as HTMLElement | null)?.tagName;
        if (tag !== 'BUTTON') {
          e.preventDefault();
          handleFinish();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [phase, handleFinish]);

  const stageLabel = transition.stageLabels[phase];
  const rootTestId = transition.testId ?? 'galactic-cinematic-transition';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="jedi-temple-transition-title"
      data-testid={rootTestId}
      data-transition-kind={transition.kind}
      data-transition-theme={transition.theme}
      data-phase={phase}
      className="jedi-transition-backdrop fixed inset-0 z-[80] flex flex-col justify-between overflow-hidden bg-[#050810] text-[#ECEFF4] select-none"
    >
      {/* LAYER 1: PHASE-DRIVEN VISUAL STAGE */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        {/* Act 1 Backdrop: Departure */}
        <div
          className={`absolute inset-0 transition-opacity duration-300 ${
            phase === 'departure' ? 'opacity-100' : 'opacity-0'
          }`}
          style={{ background: departureVisual.fallbackGradient }}
        >
          {!depImgFailed && (
            <img
              key={`departure-art-${transition.id}-${replayNonce}-${phase === 'departure' ? 'on' : 'off'}`}
              src={from ? landscape(from) : departureVisual.imageUrl}
              alt=""
              referrerPolicy="no-referrer"
              onError={() => setDepImgFailed(true)}
              className={`h-full w-full object-cover object-center ${
                phase === 'departure' ? 'jedi-departure-kb' : 'opacity-0'
              }`}
            />
          )}
          {travel && phase==='departure' && <Weather cue={cue}/>}
          {phase === 'departure' && (
            <div
              key={`dep-flash-${transition.id}-${replayNonce}`}
              className="jedi-phase-flash absolute inset-0"
              style={{ background: palette.arrivalFlash }}
            />
          )}
          <div
            className="absolute inset-0"
            style={{
              background:
                'radial-gradient(ellipse at 50% 34%, rgba(86,204,242,0.18), transparent 58%), linear-gradient(180deg, rgba(5,8,16,0.52) 0%, rgba(5,8,16,0.68) 55%, rgba(5,8,16,0.95) 100%)',
            }}
          />
        </div>

        {/* Act 2 Backdrop: Radial Hyperspace OR Coruscant Sky-Lanes */}
        <div
          className={`absolute inset-0 transition-opacity duration-300 ${
            phase === 'hyperspace' ? 'opacity-100' : 'opacity-0'
          }`}
          style={{
            background:
              transition.transitStyle === 'skylanes'
                ? 'radial-gradient(ellipse at 50% 42%, rgba(224,164,62,0.22) 0%, rgba(16,32,56,0.88) 48%, #050810 100%)'
                : palette.transitBg,
          }}
        >
          {phase === 'hyperspace' && transition.transitStyle === 'hyperspace' && (
            <>
              <div
                key={`hyp-flash-${transition.id}-${replayNonce}`}
                className="jedi-phase-flash absolute inset-0"
                style={{ background: palette.arrivalFlash }}
              />
              <div
                className="jedi-hyperspace-core absolute left-1/2 top-[44%] h-60 w-60 -translate-x-1/2 -translate-y-1/2 rounded-full"
                style={{ background: palette.coreGradient }}
              />
              {WARP_RING_DELAYS.map((ringDelay, idx) => (
                <span
                  key={idx}
                  className="jedi-warp-ring absolute left-1/2 top-[44%] h-40 w-40 rounded-full border"
                  style={
                    {
                      borderColor: `${palette.primaryHex}55`,
                      '--ring-delay': ringDelay,
                    } as React.CSSProperties
                  }
                />
              ))}
              <div className="absolute left-1/2 top-[44%] h-0 w-0">
                {HYPERSPACE_RAYS.map((ray, idx) => {
                  const gradient =
                    ray.tone === 'secondary'
                      ? palette.raySecondary
                      : ray.tone === 'primary'
                        ? palette.rayPrimary
                        : palette.rayWhite;
                  return (
                    <span
                      key={idx}
                      className="jedi-hyperspace-ray absolute left-0 top-0 rounded-full"
                      style={
                        {
                          width: `${ray.width}px`,
                          height: `${ray.height}px`,
                          background: gradient,
                          '--ray-angle': `${ray.angle}deg`,
                          '--ray-dist': `${ray.dist}px`,
                          '--ray-dur': ray.dur,
                          '--ray-delay': ray.delay,
                          '--ray-opacity': ray.opacity,
                        } as React.CSSProperties
                      }
                    />
                  );
                })}
              </div>
            </>
          )}

          {phase === 'hyperspace' && transition.transitStyle === 'skylanes' && (
            <>
              <div
                key={`sky-flash-${transition.id}-${replayNonce}`}
                className="jedi-phase-flash absolute inset-0"
                style={{ background: palette.arrivalFlash }}
              />
              <img
                key={`sky-bg-${transition.id}-${replayNonce}`}
                src={CINEMATIC_SCENES.careerCharterSpire}
                alt=""
                referrerPolicy="no-referrer"
                className="jedi-skylane-kb h-full w-full object-cover object-center"
              />
              <div
                className="absolute inset-0"
                style={{
                  background:
                    'linear-gradient(180deg, rgba(5,8,16,0.56) 0%, rgba(10,18,32,0.7) 55%, rgba(5,8,16,0.94) 100%)',
                }}
              />
              {SKYLANE_STREAMS.map((stream, idx) => (
                <span
                  key={idx}
                  className="jedi-skylane-stream absolute left-0 h-[2.5px] rounded-full"
                  style={
                    {
                      top: stream.top,
                      width: stream.width,
                      background:
                        stream.tone === 'secondary'
                          ? palette.raySecondary
                          : stream.tone === 'primary'
                            ? palette.rayPrimary
                            : palette.rayWhite,
                      '--stream-dur': stream.dur,
                      '--stream-delay': stream.delay,
                    } as React.CSSProperties
                  }
                />
              ))}
            </>
          )}
        </div>

        {/* Act 3 Backdrop: Destination / Milestone Arrival */}
        <div
          className={`absolute inset-0 transition-opacity duration-500 ${
            phase === 'arrival' ? 'opacity-100' : 'opacity-0'
          }`}
          style={{ background: arrivalVisual.fallbackGradient }}
        >
          {!arrImgFailed && (
            <img
              key={`arrival-art-${transition.id}-${replayNonce}-${phase === 'arrival' ? 'on' : 'off'}`}
              src={to ? landscape(to) : arrivalVisual.imageUrl}
              alt={`${transition.arrivalTitle} arrival scene`}
              referrerPolicy="no-referrer"
              onError={() => setArrImgFailed(true)}
              className={`h-full w-full object-cover object-center ${
                phase === 'arrival' ? 'jedi-temple-kb-arrive' : 'opacity-0'
              }`}
            />
          )}

          {(travel||ceremony) && phase==='arrival' && <Weather cue={cue}/>}
          {phase === 'arrival' && (
            <>
              <div
                className="jedi-temple-flash absolute inset-0"
                style={{ background: palette.arrivalFlash }}
              />
              <div
                className="scene-vfx-sunbeam absolute -top-12 left-[14%] h-[135%] w-[32%]"
                style={{ background: palette.sunbeamA }}
              />
              <div
                className="scene-vfx-sunbeam absolute -top-12 left-[54%] h-[135%] w-[26%]"
                style={{ background: palette.sunbeamB, animationDelay: '1.8s' }}
              />
              {AMBIENT_MOTES.map((mote, idx) => (
                <span
                  key={idx}
                  className="jedi-temple-mote absolute rounded-full"
                  style={
                    {
                      left: mote.left,
                      bottom: mote.bottom,
                      width: `${mote.size}px`,
                      height: `${mote.size}px`,
                      backgroundColor: mote.primary ? palette.motePrimary : palette.moteSecondary,
                      boxShadow: `0 0 10px ${
                        mote.primary ? palette.motePrimary : palette.moteSecondary
                      }`,
                      '--mote-dur': mote.dur,
                      '--mote-delay': mote.delay,
                      '--mote-drift': mote.drift,
                    } as React.CSSProperties
                  }
                />
              ))}
            </>
          )}

          {/* Measured WCAG AA contrast scrim */}
          <div
            className="absolute inset-0"
            style={{
              background:
                'linear-gradient(180deg, rgba(5,8,16,0.56) 0%, rgba(6,11,20,0.52) 36%, rgba(5,9,17,0.92) 76%, rgba(5,8,16,0.98) 100%)',
            }}
          />
        </div>
      </div>

      {/* LAYER 2: TOP BAR (Hard Reach — Subtle Context & Immediate Skip / Replay) */}
      <div className="relative z-20 mx-auto flex w-full max-w-4xl items-center justify-between gap-3 px-4 pt-[max(1rem,var(--safe-top,0px))] pb-2 sm:px-6">
        <div className="min-w-0 font-mono-tabular text-[11px] sm:text-xs font-medium text-[#CBD5E1] truncate">
          {stageLabel}
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {phase === 'arrival' && (
            <button
              type="button"
              data-testid="jedi-transition-replay-btn"
              onClick={handleReplay}
              className="min-h-[44px] px-3 inline-flex items-center justify-center gap-1.5 rounded-lg border border-white/15 bg-black/40 text-xs font-medium text-[#CBD5E1] hover:border-white/30 hover:text-white transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Replay</span>
            </button>
          )}
          {phase !== 'arrival' && (
            <button
              type="button"
              data-testid="jedi-transition-skip-btn"
              onClick={handleFinish}
              className="min-h-[44px] px-4 inline-flex items-center justify-center rounded-lg border border-white/15 bg-black/45 text-xs font-semibold text-[#E2E8F0] hover:border-white/40 hover:text-white transition-colors"
            >
              Skip
            </button>
          )}
        </div>
      </div>

      {/* LAYER 3: CENTER CINEMATIC FOCAL STAGE */}
      <div className="relative z-20 mx-auto flex w-full max-w-2xl flex-1 flex-col items-center justify-center px-5 py-4 text-center">
        {phase !== 'arrival' ? (
          <div key={`transit-${phase}-${replayNonce}`} className="w-full max-w-lg space-y-6">
            {/* Animated Vessel + Orbital Ring */}
            <div className="relative mx-auto flex h-36 w-full max-w-sm items-center justify-center">
              <div
                aria-hidden="true"
                className="jedi-orbital-ring absolute h-32 w-32 rounded-full border border-dashed border-white/25"
                style={{ borderColor: `${palette.primaryHex}55` }}
              />
              <div
                aria-hidden="true"
                className="jedi-engine-glow absolute h-24 w-24 rounded-full"
                style={{ background: palette.crestGlow }}
              />
              <VesselSilhouette
                variant={transition.vesselVariant}
                primaryHex={palette.primaryHex}
                secondaryHex={palette.secondaryHex}
                phase={phase}
              />
            </div>

            {/* Route Display */}
            <div
              className="jedi-stage-rise mx-auto flex max-w-sm items-center justify-between gap-3 font-mono-tabular text-xs"
              style={{ '--stage-delay': '40ms' } as React.CSSProperties}
            >
              <span className="truncate font-semibold text-[#CBD5E1]">
                {transition.routeFrom}
              </span>
              <div className="relative h-[2.5px] flex-1 overflow-hidden rounded-full bg-white/15">
                <span
                  className="jedi-route-pulse absolute inset-y-0 left-0 w-1/2 rounded-full"
                  style={{
                    background: `linear-gradient(90deg, transparent, ${palette.primaryHex}, ${palette.secondaryHex}, transparent)`,
                  }}
                />
              </div>
              <span
                className="truncate font-semibold"
                style={{ color: palette.primaryHex }}
              >
                {transition.routeTo}
              </span>
            </div>

            {/* Phase Narrative Headline */}
            <div
              className="jedi-stage-rise space-y-2"
              style={{ '--stage-delay': '90ms' } as React.CSSProperties}
            >
              <h1
                id="jedi-temple-transition-title"
                className="font-display text-3xl sm:text-5xl font-bold tracking-wide text-white leading-tight"
              >
                {phase === 'departure' ? transition.departureTitle : transition.transitTitle}
              </h1>
              <p className="mx-auto max-w-md text-sm text-[#CBD5E1] leading-relaxed">
                {phase === 'departure' ? transition.departureSubtitle : transition.transitSubtitle}
              </p>
            </div>
          </div>
        ) : (
          /* ACT 3: ARRIVAL SHOWCASE */
          <div
            key={`arrival-${transition.id}-${replayNonce}`}
            className="w-full max-w-xl space-y-5 flex flex-col items-center"
          >
            {/* Faction / Era Crest */}
            <div className="jedi-crest-emerge relative flex items-center justify-center">
              <div
                aria-hidden="true"
                className="absolute h-24 w-24 rounded-full"
                style={{ background: palette.crestGlow }}
              />
              <div
                className={`relative flex h-20 w-20 items-center justify-center rounded-2xl border bg-[#0B1422]/85 p-3 ${palette.crestBorderClass}`}
              >
                {crestAsset && !crestImgFailed ? (
                  <img
                    src={crestAsset.src}
                    alt={`${transition.arrivalTitle} emblem`}
                    onError={() => setCrestImgFailed(true)}
                    className={`h-full w-full object-contain ${
                      crestAsset.treatment === 'invert_mono'
                        ? 'invert brightness-125'
                        : 'brightness-125'
                    }`}
                  />
                ) : (
                  <Sparkles
                    className="h-9 w-9"
                    style={{ color: palette.primaryHex }}
                    aria-hidden="true"
                  />
                )}
              </div>
            </div>

            {/* Heading & Narrative */}
            <div className="jedi-card-rise space-y-2">
              <div className={`font-mono-tabular text-xs font-semibold ${palette.kickerClass}`}>
                {travel ? <span data-testid="im-arrival">{landing.place} · {landing.light} · {skies[landing.sky][0]}</span> : transition.arrivalKicker}
              </div>
              <h1
                id="jedi-temple-transition-title"
                className="font-display text-3xl sm:text-5xl font-bold tracking-wide text-white leading-tight"
              >
                {transition.arrivalTitle}
              </h1>
              <p className="mx-auto max-w-lg text-sm text-[#CBD5E1] leading-relaxed">
                {transition.arrivalSubtitle}
              </p>
            </div>

            {/* Clean Hairline Summary Grid */}
            {transition.stats.length > 0 && (
              <div className="jedi-card-rise w-full grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-left">
                {transition.stats.slice(0, 3).map((stat) => (
                  <div
                    key={stat.label}
                    className="rounded-xl border border-white/12 bg-[#0B121E]/85 px-3.5 py-2.5"
                  >
                    <div className="font-mono-tabular text-[11px] text-[#94A3B8]">
                      {stat.label}
                    </div>
                    <div
                      className="mt-0.5 text-sm font-semibold truncate"
                      style={{
                        color:
                          stat.accent === 'primary'
                            ? palette.primaryHex
                            : stat.accent === 'secondary'
                              ? palette.secondaryHex
                              : '#FFFFFF',
                      }}
                    >
                      {stat.value}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Unboxed Metadata Line */}
            <div className="jedi-card-rise font-mono-tabular text-[11px] sm:text-xs text-[#94A3B8]">
              {transition.footerMeta}
            </div>
          </div>
        )}
      </div>

      {/* LAYER 4: NATURAL THUMB ZONE (Bottom Controls & Phase Scrubber) */}
      <div className="relative z-20 mx-auto w-full max-w-xl px-4 pb-[max(1.25rem,var(--safe-bottom,0px))] pt-2 space-y-3">
        {phase === 'arrival' ? (
          <button
            type="button"
            data-testid="jedi-transition-enter-btn"
            onClick={handleFinish}
            className={`w-full min-h-[50px] inline-flex items-center justify-center gap-2 rounded-xl px-6 py-3 text-sm sm:text-base font-bold active:scale-[0.99] transition-all ${palette.ctaClass}`}
          >
            <span>{transition.confirmLabel}</span>
            <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
          </button>
        ) : (
          <div className="flex items-center justify-center">
            <button
              type="button"
              data-testid="jedi-transition-advance-btn"
              onClick={() => handleJumpToPhase('arrival')}
              className="min-h-[44px] px-5 inline-flex items-center justify-center gap-2 rounded-xl border border-white/20 bg-[#0B1626]/80 text-xs sm:text-sm font-semibold text-[#E0F2FE] hover:border-white/40 hover:bg-[#102036] transition-colors"
            >
              <span>{transition.advanceLabel}</span>
              <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
            </button>
          </div>
        )}

        {/* 3-Act Interactive Progress Bar */}
        <div
          role="group"
          aria-label="Journey stages"
          className="grid grid-cols-3 gap-2"
        >
          {(
            [
              { id: 'departure', label: transition.stepLabels.departure },
              { id: 'hyperspace', label: transition.stepLabels.hyperspace },
              { id: 'arrival', label: transition.stepLabels.arrival },
            ] as const
          ).map((step, index) => {
            const phaseIdx = phase === 'departure' ? 0 : phase === 'hyperspace' ? 1 : 2;
            const isCurrent = phase === step.id;
            const isDone = index < phaseIdx;
            return (
              <button
                key={step.id}
                type="button"
                data-testid={`jedi-transition-step-${step.id}`}
                onClick={() => handleJumpToPhase(step.id)}
                className="min-h-[44px] flex flex-col items-center justify-center gap-1.5 rounded-lg px-2 py-1 text-center transition-colors hover:bg-white/[0.05]"
              >
                <span className="relative h-1.5 w-full overflow-hidden rounded-full bg-white/15">
                  {isCurrent && currentPhaseDurationMs !== null ? (
                    <span
                      key={`fill-${step.id}-${transition.id}-${replayNonce}`}
                      className={`jedi-step-fill block h-full w-full rounded-full ${palette.stepActiveClass}`}
                      style={
                        {
                          '--step-dur': `${currentPhaseDurationMs}ms`,
                        } as React.CSSProperties
                      }
                    />
                  ) : (
                    <span
                      className={`block h-full w-full rounded-full transition-colors duration-300 ${
                        isCurrent
                          ? palette.stepActiveClass
                          : isDone
                            ? palette.stepDoneClass
                            : 'bg-transparent'
                      }`}
                    />
                  )}
                </span>
                <span
                  className={`font-mono-tabular text-[11px] font-medium truncate max-w-full ${
                    isCurrent ? 'text-white' : isDone ? 'text-[#CBD5E1]' : 'text-[#64748B]'
                  }`}
                >
                  {step.label}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
