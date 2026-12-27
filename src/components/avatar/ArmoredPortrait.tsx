import React from 'react';
import { type CharacterVisualProfile } from '../../engine/characterVisual';

/**
 * High-detail 128x128 brushed-beskar Mandalorian T-visor helmet renderer
 * with metallic specular gradients, chiaroscuro rim lights, rangefinder optic,
 * cheek mandibles, and armor pauldrons.
 */
export const MandalorianBeskarSvg: React.FC<{
  profile: CharacterVisualProfile;
  uid: string;
}> = ({ profile, uid }) => (
  <g>
    {/* Armored beskar pauldrons & flightsuit undershell */}
    <path
      d="M12 128 C15 96, 36 85, 64 85 C92 85, 113 96, 116 128 Z"
      fill={`url(#${uid}-outfit)`}
    />
    {/* Left & right sculpted shoulder beskar plates */}
    <path
      d="M15 128 C17 104, 30 95, 47 93 L42 128 Z"
      fill={`url(#${uid}-beskar-dark)`}
      stroke="#38BDF8"
      strokeWidth="1.2"
      strokeOpacity="0.45"
    />
    <path
      d="M113 128 C111 104, 98 95, 81 93 L86 128 Z"
      fill={`url(#${uid}-beskar-dark)`}
      stroke="#F59E0B"
      strokeWidth="1.2"
      strokeOpacity="0.42"
    />
    {/* Chest diamond & gorget */}
    <path d="M44 92 L64 102 L84 92 L88 128 L40 128 Z" fill="#151E2B" />
    <path
      d="M51 99 L64 106 L77 99 L73 119 L64 123 L55 119 Z"
      fill={`url(#${uid}-beskar)`}
      stroke={profile.outfitTrim}
      strokeWidth="1.2"
      strokeOpacity="0.72"
    />
    <polygon points="64,107 69,112 64,117 59,112" fill={profile.outfitTrim} opacity="0.92" />
    {/* Armored neck seal */}
    <path d="M51 82 L77 82 L80 96 L48 96 Z" fill="#111822" />
    <line x1="50" y1="87" x2="78" y2="87" stroke="#263447" strokeWidth="1.5" />
    <line x1="49" y1="92" x2="79" y2="92" stroke="#263447" strokeWidth="1.5" />

    {/* Rangefinder stalk & holographic targeting optic */}
    <rect x="94" y="20" width="3.8" height="32" rx="1.6" fill="#64748B" />
    <rect x="94.5" y="20" width="1.2" height="32" fill="#CBD5E1" opacity="0.6" />
    <rect x="85" y="16" width="16" height="7" rx="2" fill="#1E293B" stroke="#94A3B8" strokeWidth="1" />
    <rect x="87" y="18" width="5" height="3" rx="0.8" fill={profile.outfitTrim} />
    <circle cx="96" cy="19.5" r="1.2" fill="#38BDF8" />

    {/* Earcap comlink housings */}
    <rect x="27" y="45" width="7" height="20" rx="2.5" fill="#2A394B" stroke="#38BDF8" strokeWidth="0.9" strokeOpacity="0.55" />
    <rect x="94" y="45" width="7" height="20" rx="2.5" fill="#2A394B" stroke="#F59E0B" strokeWidth="0.9" strokeOpacity="0.55" />

    {/* Main Beskar Dome & Mandible Shell */}
    <path
      d="M32 54 C32 23, 96 23, 96 54 L94 78 C94 86, 80 92, 64 92 C48 92, 34 86, 34 78 Z"
      fill={`url(#${uid}-beskar)`}
      stroke={`url(#${uid}-chiaroscuro)`}
      strokeWidth="1.6"
    />

    {/* Subtle metallic dome highlight & battle scuffs */}
    <path
      d="M41 36 C50 28, 70 27, 83 33"
      fill="none"
      stroke="#F8FAFC"
      strokeWidth="2.4"
      strokeLinecap="round"
      opacity="0.45"
    />
    <path d="M47 41 L55 37" stroke="#E2E8F0" strokeWidth="1.1" strokeLinecap="round" opacity="0.45" />
    <path d="M78 40 L84 44" stroke="#0F172A" strokeWidth="1.1" strokeLinecap="round" opacity="0.4" />

    {/* Clan brow band & crest stripe */}
    <path
      d="M33 49 Q64 43 95 49 L95 54 Q64 48 33 54 Z"
      fill={profile.outfitTrim}
      opacity="0.88"
    />
    <rect x="61.5" y="26" width="5" height="20" rx="2" fill={profile.outfitTrim} opacity="0.68" />

    {/* Recessed angled cheek shadows */}
    <path d="M35 61 L55 66 L54 88 L37 79 Z" fill="#16212E" opacity="0.72" />
    <path d="M93 61 L73 66 L74 88 L91 79 Z" fill="#16212E" opacity="0.72" />

    {/* Iconic Obsidian T-Visor with subtle metallic gloss */}
    <path
      d="M39 54 H89 L86 63 H70 V89 H58 V63 H42 Z"
      fill="#05090E"
      stroke={profile.outfitTrim}
      strokeWidth="1.2"
      strokeOpacity="0.72"
    />
    <path d="M44 56.5 H66 L63 60.5 H45 Z" fill="#7DD3FC" opacity="0.25" />
    <path d="M60.5 64 V86" stroke="#38BDF8" strokeWidth="1.2" opacity="0.18" />
  </g>
);
