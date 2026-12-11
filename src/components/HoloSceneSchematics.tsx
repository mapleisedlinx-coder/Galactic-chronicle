import React from 'react';

export type HoloSchematicKey =
  | 'senate_rotunda'
  | 'droid_workshop'
  | 'sabacc_lounge'
  | 'bounty_safehouse';

interface HoloSceneSchematicProps {
  schematic: HoloSchematicKey;
  className?: string;
}

/**
 * Lightweight holographic architectural schematics rendered as crisp inline SVGs.
 * Provides instant offline visual richness with zero network requests.
 */
export const HoloSceneSchematic: React.FC<HoloSceneSchematicProps> = ({
  schematic,
  className = 'w-full h-full',
}) => {
  if (schematic === 'senate_rotunda') {
    return (
      <svg
        viewBox="0 0 320 180"
        className={className}
        role="img"
        aria-label="Galactic Senate Rotunda holographic architectural blueprint"
      >
        <defs>
          <radialGradient id="senateGlow" cx="50%" cy="46%" r="55%">
            <stop offset="0%" stopColor="#E0A43E" stopOpacity="0.34" />
            <stop offset="55%" stopColor="#38BDF8" stopOpacity="0.12" />
            <stop offset="100%" stopColor="#090D14" stopOpacity="0.98" />
          </radialGradient>
        </defs>
        <rect width="320" height="180" fill="url(#senateGlow)" />
        {/* Architectural Rotunda Ribs */}
        <ellipse cx="160" cy="112" rx="132" ry="48" fill="none" stroke="#60A5FA" strokeOpacity="0.28" strokeWidth="1" />
        <ellipse cx="160" cy="96" rx="116" ry="40" fill="none" stroke="#E0A43E" strokeOpacity="0.45" strokeWidth="1.2" />
        <ellipse cx="160" cy="80" rx="98" ry="33" fill="none" stroke="#60A5FA" strokeOpacity="0.34" strokeWidth="1" />
        <ellipse cx="160" cy="64" rx="76" ry="25" fill="none" stroke="#E0A43E" strokeOpacity="0.4" strokeWidth="1" />
        <ellipse cx="160" cy="48" rx="52" ry="16" fill="none" stroke="#93C5FD" strokeOpacity="0.32" strokeWidth="1" strokeDasharray="4 3" />
        {/* Repulsor Pod Nodes */}
        {[46, 80, 118, 202, 240, 274].map((x, idx) => (
          <g key={x}>
            <rect
              x={x - 7}
              y={88 + (idx % 2) * 14}
              width="14"
              height="6"
              rx="3"
              fill="#111827"
              stroke="#E0A43E"
              strokeOpacity="0.72"
              strokeWidth="1"
            />
          </g>
        ))}
        {/* Central Chancellor Spire Podium */}
        <line x1="160" y1="168" x2="160" y2="74" stroke="#E0A43E" strokeWidth="3" strokeOpacity="0.78" />
        <ellipse cx="160" cy="74" rx="18" ry="6" fill="#172030" stroke="#FDE68A" strokeWidth="1.3" />
        <circle cx="160" cy="72" r="4" fill="#FDE68A" fillOpacity="0.85" />
        {/* Light Beams from Upper Dome */}
        <path d="M108 16 L142 92 M212 16 L178 92 M160 12 L160 66" stroke="#FDE68A" strokeOpacity="0.24" strokeWidth="1.2" />
      </svg>
    );
  }

  if (schematic === 'droid_workshop') {
    return (
      <svg
        viewBox="0 0 320 180"
        className={className}
        role="img"
        aria-label="Droidsmith and Cybernetics Workshop holographic schematic"
      >
        <defs>
          <radialGradient id="droidGlow" cx="52%" cy="48%" r="58%">
            <stop offset="0%" stopColor="#2DD4BF" stopOpacity="0.3" />
            <stop offset="60%" stopColor="#38BDF8" stopOpacity="0.1" />
            <stop offset="100%" stopColor="#090D14" stopOpacity="0.98" />
          </radialGradient>
        </defs>
        <rect width="320" height="180" fill="url(#droidGlow)" />
        {/* Blueprint Grid */}
        <path d="M24 30 H296 M24 60 H296 M24 90 H296 M24 120 H296 M24 150 H296" stroke="#38BDF8" strokeOpacity="0.1" strokeWidth="1" />
        <path d="M64 16 V164 M128 16 V164 M192 16 V164 M256 16 V164" stroke="#38BDF8" strokeOpacity="0.1" strokeWidth="1" />
        {/* Astromech Dome Schematic */}
        <path d="M84 114 A42 42 0 0 1 168 114 Z" fill="#0F1C2C" stroke="#56CCF2" strokeWidth="1.6" />
        <rect x="88" y="114" width="76" height="36" rx="4" fill="#0B131F" stroke="#56CCF2" strokeOpacity="0.65" strokeWidth="1.2" />
        <rect x="116" y="84" width="20" height="16" rx="3" fill="#082F49" stroke="#2DD4BF" strokeWidth="1.2" />
        <circle cx="126" cy="92" r="4.5" fill="#2DD4BF" />
        <circle cx="144" cy="96" r="2.5" fill="#F59E0B" />
        {/* Cybernetic Prosthetic Arm Blueprint */}
        <path d="M196 146 L214 102 L248 80 L268 62" fill="none" stroke="#E0A43E" strokeWidth="2.4" strokeLinecap="round" />
        <circle cx="214" cy="102" r="7" fill="#0F172A" stroke="#E0A43E" strokeWidth="1.5" />
        <circle cx="248" cy="80" r="5.5" fill="#0F172A" stroke="#56CCF2" strokeWidth="1.4" />
        {/* Servo Callout Lines */}
        <path d="M150 72 L182 48 H222" fill="none" stroke="#2DD4BF" strokeOpacity="0.65" strokeWidth="1" strokeDasharray="3 2" />
        <circle cx="224" cy="48" r="2.5" fill="#2DD4BF" />
      </svg>
    );
  }

  if (schematic === 'sabacc_lounge') {
    return (
      <svg
        viewBox="0 0 320 180"
        className={className}
        role="img"
        aria-label="High-Stakes Sabacc Lounge holographic table schematic"
      >
        <defs>
          <radialGradient id="sabaccGlow" cx="50%" cy="54%" r="58%">
            <stop offset="0%" stopColor="#F59E0B" stopOpacity="0.34" />
            <stop offset="55%" stopColor="#B45309" stopOpacity="0.12" />
            <stop offset="100%" stopColor="#090D14" stopOpacity="0.98" />
          </radialGradient>
        </defs>
        <rect width="320" height="180" fill="url(#sabaccGlow)" />
        {/* Octagonal Sabacc Holotable */}
        <polygon
          points="116,42 204,42 248,74 248,116 204,148 116,148 72,116 72,74"
          fill="#12161F"
          stroke="#E0A43E"
          strokeWidth="1.8"
        />
        <polygon
          points="126,56 194,56 226,80 226,110 194,134 126,134 94,110 94,80"
          fill="none"
          stroke="#56CCF2"
          strokeOpacity="0.5"
          strokeWidth="1.2"
          strokeDasharray="5 3"
        />
        {/* Sabacc Cards (Hexagonal Corellian Spike style) */}
        <polygon points="130,82 142,74 154,82 154,104 142,112 130,104" fill="#1E293B" stroke="#FDE68A" strokeWidth="1.2" />
        <polygon points="166,82 178,74 190,82 190,104 178,112 166,104" fill="#1E293B" stroke="#38BDF8" strokeWidth="1.2" />
        {/* Credit Ingot Stack */}
        <rect x="148" y="116" width="24" height="6" rx="1.5" fill="#E0A43E" fillOpacity="0.82" />
        <rect x="151" y="109" width="18" height="5" rx="1.5" fill="#FDE68A" fillOpacity="0.88" />
      </svg>
    );
  }

  return (
    <svg
      viewBox="0 0 320 180"
      className={className}
      role="img"
      aria-label="Outer Rim Bounty Safehouse and Armory holographic schematic"
    >
      <defs>
        <radialGradient id="bountyGlow" cx="50%" cy="50%" r="60%">
          <stop offset="0%" stopColor="#F43F5E" stopOpacity="0.28" />
          <stop offset="55%" stopColor="#F59E0B" stopOpacity="0.12" />
          <stop offset="100%" stopColor="#090D14" stopOpacity="0.98" />
        </radialGradient>
      </defs>
      <rect width="320" height="180" fill="url(#bountyGlow)" />
      {/* Armored Blast Door & Carbonite Bays */}
      <polygon points="48,154 72,34 248,34 272,154" fill="none" stroke="#94A3B8" strokeOpacity="0.35" strokeWidth="1.4" />
      <rect x="86" y="54" width="38" height="82" rx="3" fill="#0F172A" stroke="#38BDF8" strokeOpacity="0.6" strokeWidth="1.2" />
      <rect x="196" y="54" width="38" height="82" rx="3" fill="#0F172A" stroke="#38BDF8" strokeOpacity="0.6" strokeWidth="1.2" />
      {/* Central Mandalorian-style Reticle & Tracker Target */}
      <circle cx="160" cy="94" r="30" fill="none" stroke="#F43F5E" strokeOpacity="0.65" strokeWidth="1.4" strokeDasharray="6 4" />
      <circle cx="160" cy="94" r="14" fill="none" stroke="#F59E0B" strokeWidth="1.5" />
      <line x1="160" y1="54" x2="160" y2="74" stroke="#F43F5E" strokeWidth="1.3" />
      <line x1="160" y1="114" x2="160" y2="134" stroke="#F43F5E" strokeWidth="1.3" />
      <line x1="120" y1="94" x2="140" y2="94" stroke="#F43F5E" strokeWidth="1.3" />
      <line x1="180" y1="94" x2="200" y2="94" stroke="#F43F5E" strokeWidth="1.3" />
      <circle cx="160" cy="94" r="3.5" fill="#F59E0B" />
    </svg>
  );
};
