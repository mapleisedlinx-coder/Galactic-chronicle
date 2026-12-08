import React, { useState } from 'react';

export const DatapadEmblem: React.FC<{ className?: string }> = ({ className = 'w-9 h-9' }) => (
  <svg
    viewBox="0 0 64 64"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    <defs>
      <radialGradient id="dpe-bg" cx="50%" cy="45%" r="58%">
        <stop offset="0%" stopColor="#14243B" />
        <stop offset="65%" stopColor="#09101B" />
        <stop offset="100%" stopColor="#05080E" />
      </radialGradient>
      <linearGradient id="dpe-gold" x1="50%" y1="0%" x2="50%" y2="100%">
        <stop offset="0%" stopColor="#FFF0BC" />
        <stop offset="45%" stopColor="#E6B24A" />
        <stop offset="100%" stopColor="#A9701A" />
      </linearGradient>
    </defs>

    {/* Beveled Durasteel Frame */}
    <rect x="2" y="2" width="60" height="60" rx="13" fill="url(#dpe-bg)" stroke="#33465D" strokeWidth="2" />
    <rect x="5" y="5" width="54" height="54" rx="10" fill="none" stroke="#E0A43E" strokeOpacity="0.45" strokeWidth="1" />

    {/* Etched Orbital Station Silhouette */}
    <g opacity="0.32">
      <circle cx="32" cy="30.5" r="19" fill="#0F1C2E" stroke="#536E8F" strokeWidth="1.1" />
      <line x1="13" y1="30.5" x2="51" y2="30.5" stroke="#6482A3" strokeWidth="1.2" />
      <circle cx="39.5" cy="23" r="5.2" fill="#08101C" stroke="#6482A3" strokeWidth="1" />
    </g>

    {/* Crossed Jedi Sapphire & Sith Crimson Lightsabers */}
    <line x1="19" y1="45" x2="49" y2="15" stroke="#38BDF8" strokeWidth="3.2" strokeLinecap="round" opacity="0.85" />
    <line x1="19" y1="45" x2="49" y2="15" stroke="#F0F9FF" strokeWidth="1.2" strokeLinecap="round" />
    <line x1="13.5" y1="50.5" x2="19.5" y2="44.5" stroke="#CBD5E1" strokeWidth="3.6" strokeLinecap="round" />

    <line x1="45" y1="45" x2="15" y2="15" stroke="#F43F5E" strokeWidth="3.2" strokeLinecap="round" opacity="0.85" />
    <line x1="45" y1="45" x2="15" y2="15" stroke="#FFF1F2" strokeWidth="1.2" strokeLinecap="round" />
    <line x1="50.5" y1="50.5" x2="44.5" y2="44.5" stroke="#CBD5E1" strokeWidth="3.6" strokeLinecap="round" />

    {/* Golden Galactic Starbird Crest */}
    <circle cx="32" cy="32" r="13.5" fill="#080E18" fillOpacity="0.78" stroke="#E0A43E" strokeWidth="1.4" />
    <path
      d="M32 13.5 L34.4 22.2 L39.6 18.6 L37.1 25.8 C42.4 24.3 46.8 21.1 49.3 16.4 C49.8 23.8 47.2 30.6 41.8 35 C45.2 34.8 47.6 33.5 49.4 31.6 C47.9 38.2 42.6 43.2 35.8 44.6 L32 51.2 L28.2 44.6 C21.4 43.2 16.1 38.2 14.6 31.6 C16.4 33.5 18.8 34.8 22.2 35 C16.8 30.6 14.2 23.8 14.7 16.4 C17.2 21.1 21.6 24.3 26.9 25.8 L24.4 18.6 L29.6 22.2 Z"
      fill="url(#dpe-gold)"
      stroke="#231607"
      strokeWidth="0.9"
      strokeLinejoin="round"
    />
    <path
      d="M32 21.5 L33.8 29.8 L39.2 32 L33.8 34.2 L32 42.5 L30.2 34.2 L24.8 32 L30.2 29.8 Z"
      fill="#09101B"
      stroke="#F7DC94"
      strokeWidth="0.9"
    />
    <circle cx="32" cy="32" r="2.2" fill="#FFF0BC" />
  </svg>
);

export const EraBackdropImage: React.FC<{
  src: string;
  alt: string;
  title: string;
  className?: string;
}> = ({ src, alt, title, className = 'h-32 w-full' }) => {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const failed = failedSrc === src;

  if (failed) {
    return (
      <div
        className={`${className} relative flex items-end overflow-hidden bg-gradient-to-br from-[#16202D] via-[#0F1620] to-[#0B0F14] p-4`}
      >
        <DatapadEmblem className="w-8 h-8 opacity-40 mr-3 shrink-0" />
        <span className="font-display text-lg font-bold tracking-wide text-[#CBD5E1]">{title}</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      loading="lazy"
      decoding="async"
      referrerPolicy="no-referrer"
      onError={() => setFailedSrc(src)}
      className={`${className} object-cover`}
    />
  );
};
