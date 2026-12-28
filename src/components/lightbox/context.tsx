import React from 'react';
import { createContext, useContext } from 'react';
import { Maximize2 } from 'lucide-react';

export interface LightboxImageEntry {
  kind: 'image';
  src: string;
  alt: string;
  title: string;
  subtitle?: string;
  accentHex?: string;
  fallbackGradient?: string;
}

export type LightboxSvgEntry =
  | {
      kind: 'svg';
      svgVariant: 'starship';
      shipClass?: string | null;
      shipId?: string | null;
      shipName?: string | null;
      weaponCount?: number;
      shieldRating?: number;
      powerPreset?: string | null;
      title: string;
      subtitle?: string;
      accentHex?: string;
    }
  | {
      kind: 'svg';
      svgVariant: 'companion';
      id?: string | null;
      name?: string | null;
      role?: string | null;
      species?: string | null;
      title: string;
      subtitle?: string;
      accentHex?: string;
    }
  | {
      kind: 'svg';
      svgVariant: 'creature';
      id?: string | null;
      name?: string | null;
      species?: string | null;
      title: string;
      subtitle?: string;
      accentHex?: string;
    };

export type LightboxEntry = LightboxImageEntry | LightboxSvgEntry;

export interface LightboxContextValue {
  openLightbox: (items: LightboxEntry[], initialIndex?: number) => void;
  closeLightbox: () => void;
  isOpen: boolean;
}

export const LightboxContext = createContext<LightboxContextValue | null>(null);

export function useLightbox(): LightboxContextValue {
  const ctx = useContext(LightboxContext);
  if (!ctx) {
    throw new Error('useLightbox must be used inside a LightboxProvider');
  }
  return ctx;
}

export function useOptionalLightbox(): LightboxContextValue | null {
  return useContext(LightboxContext);
}

interface LightboxCueBadgeProps {
  position?: 'top-right' | 'bottom-right';
  size?: 'sm' | 'md';
}

export const LightboxCueBadge: React.FC<LightboxCueBadgeProps> = ({
  position = 'top-right',
  size = 'md',
}) => {
  const posClass = position === 'bottom-right' ? 'bottom-2 right-2' : 'top-2 right-2';
  const sizeClass = size === 'sm' ? 'h-6 w-6 rounded-md' : 'h-7 w-7 rounded-lg';
  const iconClass = size === 'sm' ? 'h-3 w-3' : 'h-3.5 w-3.5';

  return (
    <span
      aria-hidden="true"
      className={`pointer-events-none absolute ${posClass} z-10 flex ${sizeClass} items-center justify-center border border-white/20 bg-[#070B11]/75 text-white/85 backdrop-blur-sm transition-transform duration-150 group-hover:scale-105 group-hover:border-[#E0A43E]/70 group-hover:text-[#F4D18C]`}
    >
      <Maximize2 className={iconClass} />
    </span>
  );
};
