import React, { useState } from 'react';
import type { GalacticAtmosphere } from '../engine/visualAtmosphere';
import type { GraphicsVfxQuality } from '../engine/graphicsPreferences';
import { LightboxCueBadge, useOptionalLightbox } from './ImageLightbox';

interface AtmosphereBackdropProps {
  atmosphere: GalacticAtmosphere;
  starfieldEnabled?: boolean;
  vfxQuality?: GraphicsVfxQuality;
}

/**
 * Lightweight, GPU-composited deep-space starfield and planet-biome radial lighting.
 * Pure CSS transform/opacity animations only; disabled automatically under prefers-reduced-motion.
 */
export const AtmosphereBackdrop: React.FC<AtmosphereBackdropProps> = React.memo(
  ({ atmosphere, starfieldEnabled = true, vfxQuality = 'high' }) => {
    const showEraWash = vfxQuality !== 'performance' && Boolean(atmosphere.eraBannerImage);
    const showStars = starfieldEnabled && vfxQuality !== 'performance';
    const glowOpacity = vfxQuality === 'performance' ? 0.45 : vfxQuality === 'medium' ? 0.72 : 1;

    return (
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0 overflow-hidden select-none"
        style={{ contain: 'strict' }}
      >
        {/* Subtle Era Horizon Silhouette Wash */}
        {showEraWash && atmosphere.eraBannerImage && (
          <img
            src={atmosphere.eraBannerImage}
            alt=""
            decoding="async"
            loading="lazy"
            referrerPolicy="no-referrer"
            className="absolute inset-0 h-full w-full object-cover opacity-[0.07]"
          />
        )}

        {/* Planet Biome & Faction Radial Horizon Glow */}
        <div
          className="absolute inset-0"
          style={{
            opacity: glowOpacity,
            background: `radial-gradient(ellipse 80% 55% at 18% 0%, ${atmosphere.biomeGlowTop}, transparent 65%), radial-gradient(ellipse 70% 50% at 88% 100%, ${atmosphere.biomeGlowBottom}, transparent 68%), radial-gradient(ellipse 50% 40% at 50% 25%, rgba(${atmosphere.accentRgb}, 0.06), transparent 70%)`,
          }}
        />

        {/* Multi-Depth Starfield Layers (Compositor-Only) */}
        {showStars && (
          <>
            <div className="starfield-layer starfield-layer-far" />
            {vfxQuality === 'high' && <div className="starfield-layer starfield-layer-near" />}
          </>
        )}

        {/* Subtle Vignette for Focus & Legibility */}
        <div
          className="absolute inset-0"
          style={{
            background:
              'radial-gradient(ellipse 100% 100% at 50% 45%, transparent 45%, rgba(5, 8, 13, 0.72) 100%)',
          }}
        />
      </div>
    );
  }
);

interface CinematicHubBannerProps {
  imageSrc: string;
  imageAlt: string;
  kicker: string;
  title: string;
  meta?: React.ReactNode;
  accentHex?: string;
  zoomable?: boolean;
}

/**
 * Compact 16:9-framed atmospheric hub header with measured contrast scrim
 * and zero-broken-image CSS fallback.
 */
export const CinematicHubBanner: React.FC<CinematicHubBannerProps> = React.memo(
  ({ imageSrc, imageAlt, kicker, title, meta, accentHex, zoomable = true }) => {
    const [failedSrc, setFailedSrc] = useState<string | null>(null);
    const failed = failedSrc === imageSrc;
    const lightbox = useOptionalLightbox();

    const handleInspect = () => {
      if (!lightbox) return;
      lightbox.openLightbox(
        [
          {
            kind: 'image',
            src: imageSrc,
            alt: imageAlt,
            title,
            subtitle: kicker,
            accentHex,
          },
        ],
        0
      );
    };

    return (
      <div className="relative min-h-[7.75rem] sm:h-32 w-full overflow-hidden rounded-2xl border border-white/12 bg-[#0B111A] shadow-[0_8px_28px_rgba(0,0,0,0.48)]">
        {!failed ? (
          <img
            src={imageSrc}
            alt={imageAlt}
            loading="lazy"
            decoding="async"
            referrerPolicy="no-referrer"
            onError={() => setFailedSrc(imageSrc)}
            className="absolute inset-0 h-full w-full object-cover object-center opacity-95"
          />
        ) : (
          <div
            className="absolute inset-0 h-full w-full"
            style={{
              background:
                'linear-gradient(135deg, rgba(22,34,50,0.95) 0%, rgba(11,16,24,0.98) 60%, rgba(16,24,36,0.95) 100%)',
            }}
          />
        )}

        {/* Measured Bottom Contrast Scrim — preserves vivid upper artwork while guaranteeing >= 7:1 text legibility */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              'linear-gradient(180deg, rgba(7,11,17,0.06) 0%, rgba(7,11,17,0.34) 48%, rgba(7,11,17,0.90) 100%), linear-gradient(90deg, rgba(7,11,17,0.52) 0%, rgba(7,11,17,0.16) 55%, rgba(7,11,17,0.44) 100%)',
          }}
        />

        {/* Top Specular Edge Catch */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-px"
          style={{
            background: accentHex
              ? `linear-gradient(90deg, transparent, ${accentHex}85, transparent)`
              : 'linear-gradient(90deg, transparent, rgba(224,164,62,0.55), transparent)',
          }}
        />

        {zoomable && lightbox && (
          <button
            type="button"
            onClick={handleInspect}
            aria-label={`Enlarge scene: ${title}`}
            data-testid="hub-banner-inspect-btn"
            className="group absolute inset-0 z-10 cursor-zoom-in focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#E0A43E]"
          >
            <LightboxCueBadge position="top-right" />
          </button>
        )}

        <div className="relative z-20 pointer-events-none [&_button]:pointer-events-auto [&_a]:pointer-events-auto min-h-[7.75rem] sm:h-full flex flex-col justify-end gap-1 px-4 py-2.5 sm:flex-row sm:items-end sm:justify-between sm:gap-3 sm:px-5 sm:pb-3.5">
          <div className="min-w-0">
            <div
              className="font-mono-tabular text-[10px] sm:text-[11px] font-semibold tracking-wider uppercase truncate drop-shadow-[0_1px_2px_rgba(0,0,0,0.85)]"
              style={{ color: accentHex ?? 'var(--theme-accent, #E0A43E)' }}
            >
              {kicker}
            </div>
            <h2 className="font-display text-lg sm:text-2xl font-bold tracking-wide text-white leading-tight truncate drop-shadow-[0_2px_6px_rgba(0,0,0,0.85)]">
              {title}
            </h2>
          </div>
          {meta && (
            <div className="font-mono-tabular text-[10px] sm:text-xs text-[#E2EBF5] text-left sm:text-right sm:shrink-0 drop-shadow-[0_1px_3px_rgba(0,0,0,0.85)]">
              {meta}
            </div>
          )}
        </div>
      </div>
    );
  }
);
