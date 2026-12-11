import React, { useEffect, useState } from 'react';
import { DatapadEmblem } from './DatapadEmblem';

interface SceneBackdropBannerProps {
  src: string;
  alt: string;
  title?: string;
  subtitle?: string;
  accentHex?: string;
  fallbackGradient?: string;
  heightClass?: string;
  className?: string;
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
  children,
}) => {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const failed = failedSrc === src;

  useEffect(() => {
    setFailedSrc(null);
  }, [src]);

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

      {/* Foreground Content */}
      <div className="relative flex h-full flex-col justify-end p-3.5 sm:p-4">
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
}

export const ActivitySceneThumb: React.FC<ActivitySceneThumbProps> = ({
  src,
  alt,
  accentHex = '#E0A43E',
  className = 'w-20 h-12 sm:w-24 sm:h-14',
}) => {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const failed = failedSrc === src;

  useEffect(() => {
    if (failedSrc && failedSrc !== src) {
      setFailedSrc(null);
    }
  }, [src, failedSrc]);

  return (
    <div
      className={`relative overflow-hidden rounded-lg border border-white/[0.12] bg-[#0B111B] shrink-0 ${className}`}
      style={{
        backgroundImage: `radial-gradient(circle at 70% 25%, ${accentHex}38, transparent 62%), linear-gradient(135deg, #131E30 0%, #090E17 100%)`,
      }}
    >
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
    </div>
  );
};

