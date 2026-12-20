import React, { useEffect, useState } from 'react';
import type {
  AnimatedSceneProfile,
  SceneMotionPreset,
  SceneScrimTone,
  SceneVfxPreset,
} from '../engine/animatedEventScenes';
import { resolveAnimatedSceneImageUrl } from '../engine/visualAtmosphere';
import { LightboxCueBadge, useOptionalLightbox } from './ImageLightbox';

interface AnimatedEventSceneProps {
  profile: AnimatedSceneProfile;
  eraBannerFallback?: string;
  heightClass?: string;
  imageOpacityClass?: string;
  headerEffectClass?: string;
  accentLineClass?: string;
  className?: string;
  zoomable?: boolean;
  lightboxTitle?: string;
  lightboxSubtitle?: string;
  inspectCuePosition?: 'top-right' | 'bottom-right';
  environment?: React.ReactNode;
  children?: React.ReactNode;
}

const MOTION_CLASS: Record<SceneMotionPreset, string> = {
  'ken-burns-push': 'scene-kb-push',
  'ken-burns-pan-right': 'scene-kb-pan-right',
  'ken-burns-pan-left': 'scene-kb-pan-left',
  'ken-burns-rise': 'scene-kb-rise',
};

const SCRIM_GRADIENT: Record<SceneScrimTone, string> = {
  crimson:
    'linear-gradient(180deg, rgba(28,8,12,0.22) 0%, rgba(20,9,13,0.68) 54%, rgba(14,10,15,0.97) 100%)',
  gold:
    'linear-gradient(180deg, rgba(12,14,20,0.2) 0%, rgba(11,15,24,0.68) 54%, rgba(11,17,26,0.97) 100%)',
  emerald:
    'linear-gradient(180deg, rgba(8,18,16,0.22) 0%, rgba(10,17,22,0.68) 54%, rgba(11,17,26,0.97) 100%)',
  kyber:
    'linear-gradient(180deg, rgba(8,16,30,0.22) 0%, rgba(11,17,28,0.68) 54%, rgba(11,17,26,0.97) 100%)',
  obsidian:
    'linear-gradient(180deg, rgba(7,11,17,0.24) 0%, rgba(9,14,22,0.72) 56%, rgba(11,17,26,0.98) 100%)',
};

const WARFIRE_EMBERS = [
  { left: '10%', bottom: '8%', size: 3, delay: '0s', duration: '3.4s', color: '#FCA5A5' },
  { left: '24%', bottom: '12%', size: 2.5, delay: '0.9s', duration: '4.1s', color: '#FDBA74' },
  { left: '41%', bottom: '4%', size: 3.5, delay: '1.6s', duration: '3.6s', color: '#F87171' },
  { left: '58%', bottom: '10%', size: 2.5, delay: '0.4s', duration: '4.3s', color: '#FCD34D' },
  { left: '72%', bottom: '6%', size: 3, delay: '2.1s', duration: '3.5s', color: '#FB923C' },
  { left: '86%', bottom: '14%', size: 2.5, delay: '1.2s', duration: '3.9s', color: '#FCA5A5' },
];

const HYPERSPACE_STREAKS = [
  { top: '16%', left: '12%', width: '34%', delay: '0s', duration: '2.9s' },
  { top: '30%', left: '42%', width: '28%', delay: '1.1s', duration: '3.4s' },
  { top: '44%', left: '18%', width: '40%', delay: '0.55s', duration: '3.1s' },
  { top: '22%', left: '58%', width: '24%', delay: '1.85s', duration: '2.7s' },
];

const CEREMONY_MOTES = [
  { left: '16%', bottom: '14%', size: 3, delay: '0.2s', duration: '4.8s' },
  { left: '33%', bottom: '10%', size: 2.5, delay: '1.3s', duration: '5.2s' },
  { left: '50%', bottom: '16%', size: 3.5, delay: '0.7s', duration: '4.4s' },
  { left: '67%', bottom: '12%', size: 2.5, delay: '2.0s', duration: '5.0s' },
  { left: '82%', bottom: '18%', size: 3, delay: '1.1s', duration: '4.6s' },
];

const SceneVfxOverlay: React.FC<{ preset: SceneVfxPreset }> = ({ preset }) => {
  if (preset === 'warfire') {
    return (
      <div
        aria-hidden="true"
        data-vfx-layer="warfire"
        className="scene-vfx-layer pointer-events-none absolute inset-0 overflow-hidden"
      >
        <div
          className="scene-vfx-flak absolute inset-0"
          style={{
            background:
              'radial-gradient(ellipse at 78% 28%, rgba(248,113,113,0.34), transparent 52%), radial-gradient(ellipse at 22% 72%, rgba(251,146,60,0.28), transparent 50%)',
          }}
        />
        {WARFIRE_EMBERS.map((ember, i) => (
          <span
            key={i}
            className="scene-vfx-ember absolute rounded-full"
            style={{
              left: ember.left,
              bottom: ember.bottom,
              width: `${ember.size}px`,
              height: `${ember.size}px`,
              backgroundColor: ember.color,
              boxShadow: `0 0 8px ${ember.color}`,
              animationDelay: ember.delay,
              animationDuration: ember.duration,
            }}
          />
        ))}
        <div
          className="scene-vfx-scanline absolute inset-x-0 top-0 h-[18%]"
          style={{
            background:
              'linear-gradient(180deg, transparent, rgba(248,113,113,0.16) 50%, transparent)',
          }}
        />
      </div>
    );
  }

  if (preset === 'hyperspace') {
    return (
      <div
        aria-hidden="true"
        data-vfx-layer="hyperspace"
        className="scene-vfx-layer pointer-events-none absolute inset-0 overflow-hidden"
      >
        <div
          className="scene-vfx-flak absolute inset-0"
          style={{
            background:
              'radial-gradient(ellipse at 72% 18%, rgba(224,164,62,0.26), transparent 55%), radial-gradient(ellipse at 25% 24%, rgba(214,69,69,0.24), transparent 52%)',
          }}
        />
        {HYPERSPACE_STREAKS.map((streak, i) => (
          <span
            key={i}
            className="scene-vfx-starstreak absolute h-[1.5px] rounded-full"
            style={{
              top: streak.top,
              left: streak.left,
              width: streak.width,
              background:
                'linear-gradient(90deg, transparent, rgba(224,242,254,0.82) 55%, rgba(248,208,122,0.9), transparent)',
              animationDelay: streak.delay,
              animationDuration: streak.duration,
            }}
          />
        ))}
        <div
          className="scene-vfx-scanline absolute inset-x-0 top-0 h-[20%]"
          style={{
            background:
              'linear-gradient(180deg, transparent, rgba(248,208,122,0.14) 50%, transparent)',
          }}
        />
      </div>
    );
  }

  if (preset === 'ceremony') {
    return (
      <div
        aria-hidden="true"
        data-vfx-layer="ceremony"
        className="scene-vfx-layer pointer-events-none absolute inset-0 overflow-hidden"
      >
        <div
          className="scene-vfx-sunbeam absolute -top-6 left-[10%] h-[140%] w-[34%]"
          style={{
            background:
              'linear-gradient(90deg, transparent, rgba(248,208,122,0.24) 50%, transparent)',
          }}
        />
        <div
          className="scene-vfx-sunbeam absolute -top-6 left-[52%] h-[140%] w-[28%]"
          style={{
            background:
              'linear-gradient(90deg, transparent, rgba(255,244,214,0.18) 50%, transparent)',
            animationDelay: '2.2s',
          }}
        />
        {CEREMONY_MOTES.map((mote, i) => (
          <span
            key={i}
            className="scene-vfx-kyber-orb absolute rounded-full"
            style={{
              left: mote.left,
              bottom: mote.bottom,
              width: `${mote.size}px`,
              height: `${mote.size}px`,
              backgroundColor: '#FDE68A',
              boxShadow: '0 0 8px rgba(240,196,104,0.85)',
              animationDelay: mote.delay,
              animationDuration: mote.duration,
            }}
          />
        ))}
      </div>
    );
  }

  if (preset === 'kyber') {
    return (
      <div
        aria-hidden="true"
        data-vfx-layer="kyber"
        className="scene-vfx-layer pointer-events-none absolute inset-0 overflow-hidden"
      >
        <div
          className="scene-vfx-flak absolute inset-0"
          style={{
            background:
              'radial-gradient(circle at 54% 34%, rgba(56,189,248,0.28), rgba(168,85,247,0.12) 44%, transparent 70%)',
          }}
        />
        {CEREMONY_MOTES.map((mote, i) => (
          <span
            key={i}
            className="scene-vfx-kyber-orb absolute rounded-full"
            style={{
              left: mote.left,
              bottom: mote.bottom,
              width: `${mote.size}px`,
              height: `${mote.size}px`,
              backgroundColor: i % 2 === 0 ? '#7DD3FC' : '#DDD6FE',
              boxShadow:
                i % 2 === 0
                  ? '0 0 9px rgba(56,189,248,0.85)'
                  : '0 0 9px rgba(192,132,252,0.8)',
              animationDelay: mote.delay,
              animationDuration: mote.duration,
            }}
          />
        ))}
      </div>
    );
  }

  return (
    <div
      aria-hidden="true"
      data-vfx-layer="tactical"
      className="scene-vfx-layer pointer-events-none absolute inset-0 overflow-hidden"
    >
      <div
        className="scene-vfx-scanline absolute inset-x-0 top-0 h-[16%]"
        style={{
          background:
            'linear-gradient(180deg, transparent, rgba(224,164,62,0.14) 50%, transparent)',
        }}
      />
    </div>
  );
};

export const AnimatedEventScene: React.FC<AnimatedEventSceneProps> = ({
  profile,
  eraBannerFallback,
  heightClass = 'h-36 sm:h-44',
  imageOpacityClass = 'opacity-85',
  headerEffectClass = '',
  accentLineClass = '',
  className = '',
  zoomable = true,
  lightboxTitle,
  lightboxSubtitle,
  inspectCuePosition = 'top-right',
  environment,
  children,
}) => {
  const imageUrl = resolveAnimatedSceneImageUrl(profile.sceneKey, eraBannerFallback);
  const [imgFailed, setImgFailed] = useState(false);
  const lightbox = useOptionalLightbox();

  useEffect(() => {
    setImgFailed(false);
  }, [imageUrl]);

  const motionClass = profile.animated ? MOTION_CLASS[profile.motionPreset] : '';
  const scrimGradient = SCRIM_GRADIENT[profile.scrimTone] ?? SCRIM_GRADIENT.obsidian;
  const resolvedTitle = lightboxTitle ?? profile.altLabel;

  const handleInspect = () => {
    if (!lightbox) return;
    lightbox.openLightbox(
      [
        {
          kind: 'image',
          src: imageUrl,
          alt: profile.altLabel,
          title: resolvedTitle,
          subtitle: lightboxSubtitle,
          fallbackGradient: profile.fallbackGradient,
        },
      ],
      0
    );
  };

  return (
    <div
      data-testid="animated-event-scene"
      data-scene-key={profile.sceneKey}
      data-motion-preset={profile.motionPreset}
      data-vfx-preset={profile.vfxPreset}
      className={`relative ${heightClass} overflow-hidden ${headerEffectClass} ${className}`}
      style={{ background: profile.fallbackGradient }}
    >
      {/* Layer 1: Ken Burns Animated Illustration (with zero-broken-image fallback) */}
      {!imgFailed && (
        <img
          src={imageUrl}
          alt={profile.altLabel}
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className={`absolute inset-0 h-full w-full object-cover object-center ${motionClass} ${imageOpacityClass}`}
        />
      )}

      {/* Layer 2: Live Atmospheric VFX Particles / Rays / Streaks */}
      {profile.animated && <SceneVfxOverlay preset={profile.vfxPreset} />}

      {environment}
      {/* Layer 3: Measured WCAG AA Contrast Scrim */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{ background: scrimGradient }}
      />

      {/* Layer 4: Top Animated Accent Hairline */}
      {accentLineClass && (
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute inset-x-0 top-0 h-[2px] ${accentLineClass}`}
        />
      )}

      {/* Layer 4.5: Sibling Enlarge Trigger */}
      {zoomable && lightbox && (
        <button
          type="button"
          onClick={handleInspect}
          aria-label={`Enlarge scene: ${resolvedTitle}`}
          data-testid="event-scene-inspect-btn"
          className="group absolute inset-0 z-10 cursor-zoom-in focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#E0A43E]"
        >
          <LightboxCueBadge position={inspectCuePosition} />
        </button>
      )}

      {/* Layer 5: Foreground Typography / Controls */}
      <div className="relative z-20 pointer-events-none [&_button]:pointer-events-auto [&_a]:pointer-events-auto h-full">
        {children}
      </div>
    </div>
  );
};
