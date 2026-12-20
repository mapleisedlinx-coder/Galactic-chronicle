import React, { useEffect, useState } from 'react';
import { DatapadEmblem } from './DatapadEmblem';
import { LightboxCueBadge, useOptionalLightbox, type LightboxEntry } from './ImageLightbox';

interface SceneBackdropBannerProps {
  src: string;
  alt: string;
  title?: string;
  subtitle?: string;
  accentHex?: string;
  fallbackGradient?: string;
  heightClass?: string;
  className?: string;
  zoomable?: boolean;
  lightboxTitle?: string;
  lightboxSubtitle?: string;
  lightboxGallery?: LightboxEntry[];
  lightboxIndex?: number;
  inspectCuePosition?: 'top-right' | 'bottom-right';
  environment?: React.ReactNode;
  children?: React.ReactNode;
}

export const SceneBackdropBanner: React.FC<SceneBackdropBannerProps> = ({
  src,
  alt,
  title,
  subtitle,
  accentHex = '#E0A43E',
  fallbackGradient = 'radial-gradient(circle at 70% 24%, rgba(86,204,242,0.28), transparent 56%), linear-gradient(135deg, #111C2D 0%, #0B111B 100%)',
  heightClass = 'h-32 sm:h-36',
  className = '',
  zoomable = true,
  lightboxTitle,
  lightboxSubtitle,
  lightboxGallery,
  lightboxIndex = 0,
  inspectCuePosition = 'top-right',
  environment,
  children,
}) => {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const failed = failedSrc === src;
  const lightbox = useOptionalLightbox();

  useEffect(() => {
    setFailedSrc(null);
  }, [src]);

  const resolvedTitle = lightboxTitle ?? title ?? alt;
  const resolvedSubtitle = lightboxSubtitle ?? subtitle;

  const handleInspect = () => {
    if (!lightbox) return;
    if (lightboxGallery && lightboxGallery.length > 0) {
      lightbox.openLightbox(lightboxGallery, lightboxIndex);
      return;
    }
    lightbox.openLightbox(
      [
        {
          kind: 'image',
          src,
          alt,
          title: resolvedTitle,
          subtitle: resolvedSubtitle,
          accentHex,
          fallbackGradient,
        },
      ],
      0
    );
  };

  return (
    <div
      className={`relative overflow-hidden rounded-xl border border-slate-700/60 ${heightClass} ${className}`}
      style={{ background: fallbackGradient }}
    >
      {!failed ? (
        <img
          src={src}
          alt={alt}
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          onError={() => setFailedSrc(src)}
          className="absolute inset-0 h-full w-full object-cover object-center opacity-85"
        />
      ) : (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 flex items-center justify-end pr-6 opacity-25"
        >
          <DatapadEmblem className="h-20 w-20" />
        </div>
      )}

      {environment}
      {/* Measured Dark Contrast Scrim */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'linear-gradient(180deg, rgba(7,11,17,0.18) 0%, rgba(9,14,22,0.62) 55%, rgba(9,13,20,0.94) 100%)',
        }}
      />

      {/* Top Subtle Tactical Accent Line */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-[2px]"
        style={{
          background: `linear-gradient(90deg, transparent, ${accentHex} 50%, transparent)`,
          opacity: 0.75,
        }}
      />

      {/* Sibling Enlarge Trigger (prevents nested <button> inside foreground children) */}
      {zoomable && lightbox && (
        <button
          type="button"
          onClick={handleInspect}
          aria-label={`Enlarge scene: ${resolvedTitle}`}
          data-testid="scene-banner-inspect-btn"
          className="group absolute inset-0 z-10 cursor-zoom-in focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#E0A43E]"
        >
          <LightboxCueBadge position={inspectCuePosition} />
        </button>
      )}

      {/* Foreground Content */}
      <div className="relative z-20 pointer-events-none [&_button]:pointer-events-auto [&_a]:pointer-events-auto flex h-full flex-col justify-end p-3.5 sm:p-4">
        {children ?? (
          <div>
            {subtitle && (
              <div className="font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-300">
                {subtitle}
              </div>
            )}
            {title && (
              <div className="font-display text-base sm:text-lg font-bold tracking-tight text-slate-100">
                {title}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

interface ActivitySceneThumbProps {
  src: string;
  alt: string;
  accentHex?: string;
  className?: string;
  zoomable?: boolean;
  lightboxTitle?: string;
  lightboxSubtitle?: string;
  lightboxGallery?: LightboxEntry[];
  lightboxIndex?: number;
}

export const ActivitySceneThumb: React.FC<ActivitySceneThumbProps> = ({
  src,
  alt,
  accentHex = '#E0A43E',
  className = 'w-20 h-12 sm:w-24 sm:h-14',
  zoomable = true,
  lightboxTitle,
  lightboxSubtitle,
  lightboxGallery,
  lightboxIndex = 0,
}) => {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const failed = failedSrc === src;
  const lightbox = useOptionalLightbox();

  useEffect(() => {
    if (failedSrc && failedSrc !== src) {
      setFailedSrc(null);
    }
  }, [src, failedSrc]);

  const resolvedTitle = lightboxTitle ?? alt;
  const canInspect = zoomable && Boolean(lightbox);

  const handleInspect = () => {
    if (!lightbox) return;
    if (lightboxGallery && lightboxGallery.length > 0) {
      lightbox.openLightbox(lightboxGallery, lightboxIndex);
      return;
    }
    lightbox.openLightbox(
      [
        {
          kind: 'image',
          src,
          alt,
          title: resolvedTitle,
          subtitle: lightboxSubtitle,
          accentHex,
        },
      ],
      0
    );
  };

  const visualContent = (
    <>
      {!failed ? (
        <img
          src={src}
          alt={alt}
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          onError={() => setFailedSrc(src)}
          className="h-full w-full object-cover object-center"
        />
      ) : (
        <div className="flex h-full w-full items-center justify-center opacity-70">
          <DatapadEmblem className="h-6 w-6" />
        </div>
      )}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#080C12]/65 via-transparent to-transparent"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-[1.5px]"
        style={{
          background: `linear-gradient(90deg, transparent, ${accentHex} 50%, transparent)`,
          opacity: 0.7,
        }}
      />
      {canInspect && <LightboxCueBadge position="top-right" size="sm" />}
    </>
  );

  if (canInspect) {
    return (
      <button
        type="button"
        onClick={handleInspect}
        aria-label={`Enlarge ${resolvedTitle}`}
        data-testid="activity-thumb-inspect-btn"
        className={`group relative overflow-hidden rounded-lg border border-white/[0.12] hover:border-[#E0A43E]/60 bg-[#0B111B] shrink-0 cursor-zoom-in transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E0A43E] ${className}`}
        style={{
          backgroundImage: `radial-gradient(circle at 70% 25%, ${accentHex}38, transparent 62%), linear-gradient(135deg, #131E30 0%, #090E17 100%)`,
        }}
      >
        {visualContent}
      </button>
    );
  }

  return (
    <div
      className={`relative overflow-hidden rounded-lg border border-white/[0.12] bg-[#0B111B] shrink-0 ${className}`}
      style={{
        backgroundImage: `radial-gradient(circle at 70% 25%, ${accentHex}38, transparent 62%), linear-gradient(135deg, #131E30 0%, #090E17 100%)`,
      }}
    >
      {visualContent}
    </div>
  );
};
