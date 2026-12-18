import { designFor } from '../engine/starlight';
import React, { useId, useMemo } from 'react';
import {
  deriveCharacterVisual,
  type AvatarStatusBadge,
  type CharacterVisualInput,
  type CharacterVisualProfile,
} from '../engine/characterVisual';

export interface CharacterAvatarProps extends CharacterVisualInput {
  eraId?: string;
  size?: 'sm' | 'md' | 'lg' | 'xl' | '2xl';
  className?: string;
  dataTestId?: string;
}

const SIZE_CLASSES: Record<NonNullable<CharacterAvatarProps['size']>, string> = {
  sm: 'w-9 h-9 rounded-lg',
  md: 'w-14 h-14 rounded-xl',
  lg: 'w-16 h-16 rounded-xl',
  xl: 'w-20 h-20 rounded-2xl',
  '2xl': 'w-36 h-36 sm:w-44 sm:h-44 rounded-2xl',
};

const BADGE_SIZE_CLASSES: Record<NonNullable<CharacterAvatarProps['size']>, string> = {
  sm: 'w-3.5 h-3.5',
  md: 'w-4 h-4',
  lg: 'w-5 h-5',
  xl: 'w-5 h-5',
  '2xl': 'w-7 h-7',
};

const BADGE_POSITION_CLASSES: Record<AvatarStatusBadge['position'], string> = {
  'top-right': '-top-1 -right-1',
  'bottom-right': '-bottom-1 -right-1',
  'bottom-left': '-bottom-1 -left-1',
  'top-left': '-top-1 -left-1',
};

const AvatarStatusBadgeIcon: React.FC<{ badge: AvatarStatusBadge }> = ({ badge }) => {
  switch (badge.kind) {
    case 'force_star':
      return (
        <svg viewBox="0 0 16 16" className="w-full h-full p-[1.5px]" aria-hidden="true">
          <path
            d="M8 1.3 L9.65 5.95 L14.5 8 L9.65 10.05 L8 14.7 L6.35 10.05 L1.5 8 L6.35 5.95 Z"
            fill={badge.accentColor}
          />
          <circle cx="8" cy="8" r="1.4" fill="#FFFFFF" opacity="0.92" />
        </svg>
      );
    case 'career_medal':
      return (
        <svg viewBox="0 0 16 16" className="w-full h-full p-[1.5px]" aria-hidden="true">
          <path d="M5 1.8 L7 1.8 L8 5.2 L6 5.2 Z" fill="#C9474C" />
          <path d="M9 1.8 L11 1.8 L10 5.2 L8 5.2 Z" fill="#38BDF8" />
          <circle cx="8" cy="9.7" r="4.1" fill={badge.accentColor} stroke="#785318" strokeWidth="0.9" />
          <path
            d="M8 7.2 L8.75 8.95 L10.6 9.1 L9.2 10.3 L9.6 12.1 L8 11.15 L6.4 12.1 L6.8 10.3 L5.4 9.1 L7.25 8.95 Z"
            fill="#0B0F14"
          />
        </svg>
      );
    case 'wanted_poster':
      return (
        <svg viewBox="0 0 16 16" className="w-full h-full p-[1.5px]" aria-hidden="true">
          <circle cx="8" cy="8" r="5.2" fill="none" stroke={badge.accentColor} strokeWidth="1.5" />
          <line x1="8" y1="1.3" x2="8" y2="4.4" stroke={badge.accentColor} strokeWidth="1.4" />
          <line x1="8" y1="11.6" x2="8" y2="14.7" stroke={badge.accentColor} strokeWidth="1.4" />
          <line x1="1.3" y1="8" x2="4.4" y2="8" stroke={badge.accentColor} strokeWidth="1.4" />
          <line x1="11.6" y1="8" x2="14.7" y2="8" stroke={badge.accentColor} strokeWidth="1.4" />
          <circle cx="8" cy="8" r="1.7" fill={badge.accentColor} />
        </svg>
      );
    case 'active_injury':
      return (
        <svg viewBox="0 0 16 16" className="w-full h-full p-[1.5px]" aria-hidden="true">
          <rect x="6.3" y="2.4" width="3.4" height="11.2" rx="0.8" fill={badge.accentColor} />
          <rect x="2.4" y="6.3" width="11.2" height="3.4" rx="0.8" fill={badge.accentColor} />
        </svg>
      );
    default:
      return null;
  }
};

/**
 * High-detail 128x128 brushed-beskar Mandalorian T-visor helmet renderer
 * with metallic specular gradients, chiaroscuro rim lights, rangefinder optic,
 * cheek mandibles, and armor pauldrons.
 */
const MandalorianBeskarSvg: React.FC<{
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

/**
 * High-detail 128x128 painterly chiaroscuro Wookiee warrior illustration
 * with layered fur tufts, overhanging brow ridge, deep-set amber eyes,
 * sculpted wet canine snout, and weathered leather metallic-cartridge bandolier.
 */
const WookieeSculptedSvg: React.FC<{
  profile: CharacterVisualProfile;
  uid: string;
}> = ({ profile, uid }) => {
  const isChild = profile.ageStage === 'infant' || profile.ageStage === 'child';
  const isElder = profile.ageStage === 'elder';
  const baseDark = '#29160C';
  const midFur = isElder ? '#6B5242' : '#5E3821';
  const lightFur = isElder ? '#B5A89D' : '#965F3B';
  const highlightFur = isElder ? '#DED6CE' : '#BA7F52';

  return (
    <g>
      <defs>
        <radialGradient id={`${uid}-wk-mane`} cx="44%" cy="34%" r="68%">
          <stop offset="0%" stopColor={lightFur} />
          <stop offset="55%" stopColor={midFur} />
          <stop offset="100%" stopColor={baseDark} />
        </radialGradient>
        <radialGradient id={`${uid}-wk-muzzle`} cx="45%" cy="40%" r="60%">
          <stop offset="0%" stopColor={highlightFur} stopOpacity="0.92" />
          <stop offset="65%" stopColor={lightFur} stopOpacity="0.9" />
          <stop offset="100%" stopColor={baseDark} stopOpacity="0.95" />
        </radialGradient>
        <linearGradient id={`${uid}-wk-metal`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#E2E8F0" />
          <stop offset="50%" stopColor="#94A3B8" />
          <stop offset="100%" stopColor="#334155" />
        </linearGradient>
      </defs>

      {/* Broad muscular Wookiee shoulders & torso fur base */}
      <path
        d="M8 128 C12 94, 34 80, 64 80 C94 80, 116 94, 120 128 Z"
        fill={`url(#${uid}-wk-mane)`}
        stroke={`url(#${uid}-chiaroscuro)`}
        strokeWidth="1.5"
      />
      {/* Left cyan & right amber chiaroscuro shoulder fur locks */}
      <path
        d="M15 112 L22 98 L28 106 L34 92 M18 124 L26 112 L33 119"
        fill="none"
        stroke="#67E8F9"
        strokeWidth="1.6"
        strokeLinecap="round"
        opacity="0.34"
      />
      <path
        d="M113 112 L106 98 L100 106 L94 92 M110 124 L102 112 L95 119"
        fill="none"
        stroke="#FBBF24"
        strokeWidth="1.6"
        strokeLinecap="round"
        opacity="0.32"
      />
      {/* Textured chest fur tufts */}
      <path
        d="M42 96 L48 110 L56 100 L64 114 L72 101 L80 112 L86 96"
        fill="none"
        stroke={baseDark}
        strokeWidth="2.8"
        strokeLinecap="round"
        opacity="0.7"
      />
      <path
        d="M45 99 L50 110 M62 102 L65 114 M77 101 L82 111"
        fill="none"
        stroke={highlightFur}
        strokeWidth="1.5"
        strokeLinecap="round"
        opacity="0.55"
      />

      {/* Iconic Diagonal Weathered Leather Bandolier & Brushed Steel Cartridges */}
      <g>
        <path d="M24 85 L98 128" stroke="#180F0A" strokeWidth="14" opacity="0.65" />
        <path d="M24 84 L98 127" stroke="#362318" strokeWidth="11.5" />
        <path d="M24 84 L98 127" stroke="#6E4933" strokeWidth="1.4" strokeDasharray="3 3" opacity="0.7" />
        {/* Bandolier metal clasp buckle */}
        <circle cx="36" cy="91" r="4.8" fill="none" stroke={`url(#${uid}-wk-metal)`} strokeWidth="2.1" />
        {/* Brushed-steel ammunition capsules */}
        {[
          { x: 45, y: 94 },
          { x: 56, y: 101 },
          { x: 67, y: 108 },
          { x: 78, y: 115 },
          { x: 89, y: 122 },
        ].map((cap, idx) => (
          <g key={idx} transform={`rotate(30 ${cap.x + 3} ${cap.y + 3})`}>
            <rect
              x={cap.x}
              y={cap.y}
              width="6.5"
              height="8.5"
              rx="1.2"
              fill={`url(#${uid}-wk-metal)`}
              stroke="#1E293B"
              strokeWidth="0.8"
            />
            <line
              x1={cap.x + 1.5}
              y1={cap.y + 1.4}
              x2={cap.x + 1.5}
              y2={cap.y + 7}
              stroke="#FFFFFF"
              strokeWidth="0.8"
              opacity="0.55"
            />
          </g>
        ))}
      </g>

      {/* Outer Shaggy Cranial Mane Silhouette (no oval skin patch!) */}
      <path
        d={
          isChild
            ? 'M31 54 C30 22, 98 22, 97 54 L99 78 C95 88, 82 94, 64 95 C46 94, 33 88, 29 78 Z'
            : 'M28 52 C26 16, 102 16, 100 52 L103 76 L96 86 L87 96 L76 92 L64 102 L52 92 L41 96 L32 86 L25 76 Z'
        }
        fill={`url(#${uid}-wk-mane)`}
        stroke={`url(#${uid}-chiaroscuro)`}
        strokeWidth="1.4"
      />

      {/* Crown & Temple Layered Fur Brushstrokes */}
      <path
        d="M36 28 L44 19 L52 25 L64 16 L76 25 L84 19 L92 28"
        fill="none"
        stroke={highlightFur}
        strokeWidth="2.4"
        strokeLinecap="round"
        opacity="0.72"
      />
      <path
        d="M31 44 L23 54 L32 61 L25 72 L35 80 M97 44 L105 54 L96 61 L103 72 L93 80"
        fill="none"
        stroke={midFur}
        strokeWidth="3.2"
        strokeLinecap="round"
      />
      <path
        d="M33 47 L26 55 L34 62 M95 47 L102 55 L94 62"
        fill="none"
        stroke={highlightFur}
        strokeWidth="1.5"
        strokeLinecap="round"
        opacity="0.65"
      />

      {/* Sculpted Facial Cheek Fur & Swept Beard Locks */}
      <path
        d="M40 48 C37 64, 42 82, 54 90 L64 99 L74 90 C86 82, 91 64, 88 48 Z"
        fill={midFur}
        opacity="0.88"
      />
      {/* Highlight streaks across cheekbones & long beard strands */}
      <path
        d="M42 58 L38 72 L46 82 M86 58 L90 72 L82 82 M53 76 L56 91 M64 78 L64 98 M75 76 L72 91"
        fill="none"
        stroke={highlightFur}
        strokeWidth="1.9"
        strokeLinecap="round"
        opacity="0.68"
      />

      {/* Heavy Overhanging Brow Ridge Shadow + Textured Brow Locks */}
      <path
        d="M38 41 Q51 34 64 40 Q77 34 90 41 L88 49 Q76 44 64 48 Q52 44 40 49 Z"
        fill={baseDark}
      />
      <path
        d="M39 40 Q51 33 64 39 Q77 33 89 40"
        fill="none"
        stroke={highlightFur}
        strokeWidth="2.6"
        strokeLinecap="round"
        opacity="0.85"
      />

      {/* Deep-Set Orbital Eye Sockets & Expressive Wise Amber Eyes */}
      <ellipse cx="51" cy={isChild ? 51 : 49} rx="7.2" ry="5" fill="#120905" />
      <ellipse cx="77" cy={isChild ? 51 : 49} rx="7.2" ry="5" fill="#120905" />
      <ellipse cx="51.5" cy={isChild ? 51 : 49} rx="4.4" ry="3.3" fill="#2C1B10" />
      <ellipse cx="76.5" cy={isChild ? 51 : 49} rx="4.4" ry="3.3" fill="#2C1B10" />
      {/* Warm amber irises */}
      <circle cx="51.5" cy={isChild ? 51 : 49} r="2.9" fill="#D97706" />
      <circle cx="76.5" cy={isChild ? 51 : 49} r="2.9" fill="#D97706" />
      {/* Sharp obsidian pupils */}
      <circle cx="51.5" cy={isChild ? 51 : 49} r="1.4" fill="#080605" />
      <circle cx="76.5" cy={isChild ? 51 : 49} r="1.4" fill="#080605" />
      {/* Crisp life catchlights */}
      <circle cx="50.3" cy={(isChild ? 51 : 49) - 1} r="1" fill="#FFFFFF" opacity="0.95" />
      <circle cx="75.3" cy={(isChild ? 51 : 49) - 1} r="1" fill="#FFFFFF" opacity="0.95" />

      {/* Furred Nose Bridge & Warm Tawny Muzzle Pad */}
      <path
        d="M59 44 L56 60 L72 60 L69 44 Z"
        fill={lightFur}
        opacity="0.82"
      />
      <ellipse
        cx="64"
        cy="66"
        rx="13.5"
        ry="10.5"
        fill={`url(#${uid}-wk-muzzle)`}
        stroke={baseDark}
        strokeWidth="1.2"
      />
      {/* Mustache / muzzle whisker tufts */}
      <path
        d="M50 66 L42 74 M54 70 L47 80 M78 66 L86 74 M74 70 L81 80"
        fill="none"
        stroke={highlightFur}
        strokeWidth="1.7"
        strokeLinecap="round"
        opacity="0.78"
      />

      {/* Glossy Sculpted Wet Canine Nose */}
      <path
        d="M57 59 Q64 55.5 71 59 Q70 65.5 64 67 Q58 65.5 57 59 Z"
        fill="#150E0B"
        stroke="#080503"
        strokeWidth="0.9"
      />
      <ellipse cx="61.5" cy="59.4" rx="2" ry="0.9" fill="#CBD5E1" opacity="0.38" />
      <circle cx="60.8" cy="62.2" r="1.1" fill="#050302" />
      <circle cx="67.2" cy="62.2" r="1.1" fill="#050302" />

      {/* Expressive Mouth & Lower Chin Shadow */}
      <path
        d="M55.5 71.5 Q64 75 72.5 71.5"
        fill="none"
        stroke="#160C07"
        strokeWidth="2.3"
        strokeLinecap="round"
      />
      <path
        d="M59 75 Q64 77 69 75"
        fill="none"
        stroke={baseDark}
        strokeWidth="1.3"
        opacity="0.65"
        strokeLinecap="round"
      />
    </g>
  );
};

/**
 * Renders the 128x128 painterly chiaroscuro shaded SVG portrait for:
 * - Sculpted alien species (Wookiee, Lasat, Rodian, Mon Calamari, Kel Dor)
 * - Adult helmeted Mandalorians (via MandalorianBeskarSvg)
 * - Youth characters (infant / child)
 * - Resilient fallback if a painterly asset ever fails to load
 */
const HighDetailPortraitSvg: React.FC<{
  profile: CharacterVisualProfile;
  uid: string;
  eraId?: string;
  scars?: number;
  age: number;
}> = ({ profile, uid, eraId, scars=0, age }) => {
  const era = designFor(eraId ?? '');
  const isChild = profile.ageStage === 'infant' || profile.ageStage === 'child';
  const isElder = profile.ageStage === 'elder';
  const headRadiusX = isChild ? 23 : 26;
  const headRadiusY = isChild ? 25 : 30;
  const headCy = isChild ? 57 : 54;
  const angular = !isChild && ['human_hair','clone_lineage','chiss_hair','mirialan_tattoos','miraluka_blindfold'].includes(profile.headFeature);
  const jaw = profile.gender === 'male' ? 13 : 10;
  const face = 'M39 52 Q36 23 64 23 Q92 23 89 52 L86 68 Q85 75 '+(64+jaw)+' 81 Q64 88 '+(64-jaw)+' 81 Q43 75 42 68Z';
  const eyeY = headCy + 2;

  return (
    <svg
      viewBox="0 0 128 128"
      className="h-full w-full block"
      aria-hidden="true"
      shapeRendering="geometricPrecision"
    >
      <defs>
        {/* Atmospheric deep-space nebula backdrop */}
        <radialGradient id={`${uid}-bg`} cx="50%" cy="32%" r="76%">
          <stop offset="0%" stopColor={profile.forceAuraColor ?? '#283F5C'} stopOpacity="0.45" />
          <stop offset="52%" stopColor={profile.backdropStart} stopOpacity="1" />
          <stop offset="100%" stopColor="#06090F" stopOpacity="1" />
        </radialGradient>

        {/* Left cool cyan & right warm amber nebula clouds matching painterly assets */}
        <radialGradient id={`${uid}-nebula-cyan`} cx="15%" cy="38%" r="55%">
          <stop offset="0%" stopColor="#38BDF8" stopOpacity="0.22" />
          <stop offset="100%" stopColor="#38BDF8" stopOpacity="0" />
        </radialGradient>
        <radialGradient id={`${uid}-nebula-amber`} cx="88%" cy="62%" r="52%">
          <stop offset="0%" stopColor="#F59E0B" stopOpacity="0.18" />
          <stop offset="100%" stopColor="#F59E0B" stopOpacity="0" />
        </radialGradient>

        {/* Sculpted directional 3/4 skin shading */}
        <radialGradient id={`${uid}-skin`} cx="38%" cy="32%" r="68%">
          <stop offset="0%" stopColor={profile.skinPrimary} />
          <stop offset="22%" stopColor={profile.skinPrimary} />
          <stop offset="57%" stopColor={profile.skinPrimary} />
          <stop offset="100%" stopColor={profile.skinShadow} />
        </radialGradient>

        {/* Dual cyan-to-amber chiaroscuro rim highlight */}
        <linearGradient id={`${uid}-chiaroscuro`} x1="0%" y1="15%" x2="100%" y2="85%">
          <stop offset="0%" stopColor="#67E8F9" stopOpacity="0.65" />
          <stop offset="48%" stopColor="#FFFFFF" stopOpacity="0.06" />
          <stop offset="100%" stopColor="#FBBF24" stopOpacity="0.62" />
        </linearGradient>

        {/* Soft rim glow inside head silhouette */}
        <linearGradient id={`${uid}-rim`} x1="0%" y1="10%" x2="100%" y2="90%">
          <stop offset="0%" stopColor="#7DD3FC" stopOpacity="0.34" />
          <stop offset="35%" stopColor="#FFFFFF" stopOpacity="0" />
          <stop offset="72%" stopColor="#FFFFFF" stopOpacity="0" />
          <stop offset="100%" stopColor="#F59E0B" stopOpacity="0.28" />
        </linearGradient>

        {/* Attire shading */}
        <linearGradient id={`${uid}-outfit`} x1="15%" y1="0%" x2="85%" y2="100%">
          <stop offset="0%" stopColor={profile.outfitPrimary} />
          <stop offset="100%" stopColor="#090E16" />
        </linearGradient>

        {/* Metallic Beskar alloy gradient */}
        <linearGradient id={`${uid}-beskar`} x1="12%" y1="8%" x2="88%" y2="92%">
          <stop offset="0%" stopColor="#94A8BF" />
          <stop offset="32%" stopColor="#526982" />
          <stop offset="72%" stopColor="#2E3F53" />
          <stop offset="100%" stopColor="#1A2534" />
        </linearGradient>

        <linearGradient id={`${uid}-beskar-dark`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#485E76" />
          <stop offset="100%" stopColor="#1A2432" />
        </linearGradient>

        {/* Cinematic portrait vignette */}
        <radialGradient id={`${uid}-vig`} cx="50%" cy="46%" r="62%">
          <stop offset="56%" stopColor="#000000" stopOpacity="0" />
          <stop offset="100%" stopColor="#02050A" stopOpacity="0.66" />
        </radialGradient>
      </defs>

      {/* Atmospheric starfield & nebula backdrop */}
      <rect x="0" y="0" width="128" height="128" fill={`url(#${uid}-bg)`} />
      <rect x="0" y="0" width="128" height="128" fill={`url(#${uid}-nebula-cyan)`} />
      <rect x="0" y="0" width="128" height="128" fill={`url(#${uid}-nebula-amber)`} />
      <circle cx="19" cy="20" r="1.2" fill="#E2EEFF" opacity="0.62" />
      <circle cx="108" cy="17" r="1.3" fill="#FDE68A" opacity="0.58" />
      <circle cx="112" cy="45" r="0.9" fill="#BAE6FD" opacity="0.52" />
      <circle cx="14" cy="52" r="0.9" fill="#E2EEFF" opacity="0.45" />
      <circle cx="94" cy="27" r="0.8" fill="#FFFFFF" opacity="0.56" />
      <circle cx="27" cy="36" r="0.7" fill="#BAE6FD" opacity="0.48" />
      <circle cx="101" cy="72" r="0.8" fill="#FDE68A" opacity="0.4" />

      {/* Directional Force or faction rim halo behind head */}
      {profile.forceAuraColor && (
        <ellipse
          cx="64"
          cy="56"
          rx="42"
          ry="44"
          fill={profile.forceAuraColor}
          opacity="0.18"
        />
      )}

      {profile.wearsMandoHelmet ? (
        <MandalorianBeskarSvg profile={profile} uid={uid} />
      ) : profile.headFeature === 'wookiee_fur' ? (
        <WookieeSculptedSvg profile={profile} uid={uid} />
      ) : profile.headFeature === 'droid_chassis' ? (
        <g>
          {/* Articulated durasteel shoulders & collar struts */}
          <path d="M16 128 C20 96, 38 86, 64 86 C90 86, 108 96, 112 128 Z" fill={`url(#${uid}-outfit)`} />
          <path d="M44 90 L64 102 L84 90 L80 128 L48 128 Z" fill="#1E293B" stroke="#64748B" strokeWidth="1.2" />
          <rect x="55" y="76" width="18" height="16" rx="3" fill="#334155" stroke="#94A3B8" strokeWidth="1.1" />
          {/* Brushed durasteel cranium */}
          <path
            d="M38 56 C38 28, 90 28, 90 56 L86 78 C84 85, 76 89, 64 89 C52 89, 44 85, 42 78 Z"
            fill="#64748B"
            stroke="#CBD5E1"
            strokeWidth="1.3"
          />
          <path d="M44 35 Q64 29 84 35 L82 44 Q64 40 46 44 Z" fill="#94A3B8" opacity="0.65" />
          {/* Glowing photoreceptor visor */}
          <rect x="42" y="47" width="44" height="14" rx="5" fill="#0B1120" stroke="#38BDF8" strokeWidth="1.2" />
          <circle cx="54" cy="54" r="4.2" fill={profile.eyeColor} />
          <circle cx="74" cy="54" r="4.2" fill={profile.eyeColor} />
          <circle cx="53" cy="52.8" r="1.4" fill="#FFFFFF" opacity="0.9" />
          <circle cx="73" cy="52.8" r="1.4" fill="#FFFFFF" opacity="0.9" />
          {/* Vocoder speaker grille & antenna */}
          <rect x="52" y="69" width="24" height="11" rx="3" fill="#0F172A" stroke="#94A3B8" strokeWidth="1" />
          <line x1="56" y1="72" x2="72" y2="72" stroke="#38BDF8" strokeWidth="1.3" opacity="0.7" />
          <line x1="56" y1="76" x2="72" y2="76" stroke="#94A3B8" strokeWidth="1.2" />
          <line x1="88" y1="42" x2="96" y2="24" stroke="#94A3B8" strokeWidth="1.6" strokeLinecap="round" />
          <circle cx="96" cy="24" r="2.2" fill="#38BDF8" />
        </g>
      ) : (
        <g>
          {/* Back-layer species head appendages (behind shoulders/head) */}
          {profile.headFeature === 'twilek_lekku' && (
            <g>
              <path
                d="M40 44 C26 54, 24 84, 30 124 L48 124 C45 92, 46 68, 50 52 Z"
                fill={`url(#${uid}-skin)`}
                stroke={profile.skinShadow}
                strokeWidth="1.2"
              />
              <path
                d="M88 44 C102 54, 104 84, 98 124 L80 124 C83 92, 82 68, 78 52 Z"
                fill={`url(#${uid}-skin)`}
                stroke={profile.skinShadow}
                strokeWidth="1.2"
              />
              <path d="M29 74 L46 72" stroke={profile.outfitTrim} strokeWidth="2.2" opacity="0.65" />
              <path d="M99 74 L82 72" stroke={profile.outfitTrim} strokeWidth="2.2" opacity="0.65" />
            </g>
          )}

          {profile.headFeature === 'togruta_montrals' && (
            <g>
              <path
                d="M36 52 C32 22, 46 10, 56 26 L64 34 L72 26 C82 10, 96 22, 92 52 L96 124 L32 124 Z"
                fill={profile.accentFeatureColor}
              />
              <path d="M40 31 L54 35 L42 42 Z" fill={profile.hairColor} opacity="0.88" />
              <path d="M88 31 L74 35 L86 42 Z" fill={profile.hairColor} opacity="0.88" />
              <path d="M36 54 L47 58 L37 64 Z" fill={profile.hairColor} opacity="0.82" />
              <path d="M92 54 L81 58 L91 64 Z" fill={profile.hairColor} opacity="0.82" />
              <path d="M35 80 L47 84 L36 90 Z" fill={profile.hairColor} opacity="0.78" />
              <path d="M93 80 L81 84 L92 90 Z" fill={profile.hairColor} opacity="0.78" />
            </g>
          )}

          {profile.headFeature === 'nautolan_tresses' && (
            <g>
              {[28, 38, 48, 80, 90, 100].map((tx, idx) => (
                <path
                  key={tx}
                  d={`M${tx < 64 ? tx + 10 : tx - 10} 46 C${tx} 68, ${tx + (idx % 2 === 0 ? -4 : 4)} 96, ${tx} 126`}
                  fill="none"
                  stroke={idx % 2 === 0 ? profile.skinPrimary : profile.skinShadow}
                  strokeWidth="8.5"
                  strokeLinecap="round"
                />
              ))}
              <line x1="25" y1="84" x2="36" y2="86" stroke={profile.outfitTrim} strokeWidth="2.5" opacity="0.75" />
              <line x1="92" y1="86" x2="103" y2="84" stroke={profile.outfitTrim} strokeWidth="2.5" opacity="0.75" />
            </g>
          )}

          {profile.headFeature === 'lasat_ears' && (
            <g>
              {/* Broad flared ribbed Lasat bat-like ears with chiaroscuro edges */}
              <path
                d="M38 45 L10 31 L14 48 L20 63 L39 64 Z"
                fill={profile.skinShadow}
                stroke="#67E8F9"
                strokeWidth="1.2"
                strokeOpacity="0.65"
              />
              <path d="M34 49 L18 40 L23 55 Z" fill={profile.accentFeatureColor} opacity="0.45" />
              <path
                d="M90 45 L118 31 L114 48 L108 63 L89 64 Z"
                fill={profile.skinShadow}
                stroke="#FBBF24"
                strokeWidth="1.2"
                strokeOpacity="0.65"
              />
              <path d="M94 49 L110 40 L105 55 Z" fill={profile.accentFeatureColor} opacity="0.45" />
            </g>
          )}

          {profile.headFeature === 'bothan_ears' && (
            <g>
              <path d="M36 44 L16 32 L26 60 Z" fill={profile.skinShadow} />
              <path d="M92 44 L112 32 L102 60 Z" fill={profile.skinShadow} />
              <path d="M34 46 L21 38 L28 55 Z" fill={profile.accentFeatureColor} opacity="0.5" />
              <path d="M94 46 L107 38 L100 55 Z" fill={profile.accentFeatureColor} opacity="0.5" />
            </g>
          )}

          {profile.headFeature === 'rodian_antennae' && (
            <g>
              {/* Tactile Rodian head antennae with glowing amber-green bulbs */}
              <path d="M46 29 Q37 16 32 11" fill="none" stroke={profile.skinPrimary} strokeWidth="3.2" strokeLinecap="round" />
              <path d="M82 29 Q91 16 96 11" fill="none" stroke={profile.skinPrimary} strokeWidth="3.2" strokeLinecap="round" />
              <circle cx="32" cy="11" r="3.8" fill={profile.accentFeatureColor} stroke="#67E8F9" strokeWidth="0.9" strokeOpacity="0.7" />
              <circle cx="96" cy="11" r="3.8" fill={profile.accentFeatureColor} stroke="#FBBF24" strokeWidth="0.9" strokeOpacity="0.7" />
              {/* Serrated dorsal crest spines */}
              <path d="M58 24 L61 10 L64 17 L67 9 L70 24 Z" fill={profile.accentFeatureColor} stroke={profile.skinShadow} strokeWidth="0.9" />
            </g>
          )}

          {/* Sith cowl hood background */}
          {profile.attireStyle === 'sith_cowl' && (
            <path
              d="M22 60 C22 14, 106 14, 106 60 L114 128 L14 128 Z"
              fill="#151018"
              stroke={profile.outfitTrim}
              strokeWidth="1.2"
              strokeOpacity="0.45"
            />
          )}

          {/* Layered Shoulders & Galactic Attire */}
          <path
            d="M12 128 C16 97, 36 86, 64 86 C92 86, 112 97, 116 128 Z"
            fill={`url(#${uid}-outfit)`}
          />
          {/* Dual chiaroscuro shoulder rim highlight */}
          <path
            d="M17 128 C21 101, 39 89, 64 89 C89 89, 107 101, 111 128"
            fill="none"
            stroke={`url(#${uid}-chiaroscuro)`}
            strokeWidth="1.5"
            opacity="0.55"
          />

          {eraId && !isChild && <g data-livery={eraId}>
            {['','translate(128 0) scale(-1 1)'].map(t =>
              <g key={t} transform={t}>
                <path d={era.shape==='wing' ? 'M16 117 Q22 96 44 91 L37 105Z' :
                  era.shape==='fork' ? 'M18 111 L30 96 L44 91 L38 100 L41 105 L26 111Z' :
                  'M19 109 L30 96 L42 92 L36 107 L29 114Z'}
                  fill="#182737" stroke={era.metal} strokeWidth="1.2"/>
                {Array.from({length:era.weave},(_,i)=><path key={i} transform={'translate('+(-i*4)+' '+i*2+')'}
                  d="M38 96L34 102" stroke={era.light} strokeWidth="2" />)}
              </g>)}
          </g>}
          {/* Attire-specific authentic details */}
          {profile.attireStyle === 'jedi_robe' && (
            <g>
              <path d="M40 90 L64 126 L88 90" fill="#5A4533" opacity="0.85" />
              <path d="M42 88 L64 122 L86 88" fill="none" stroke={profile.outfitTrim} strokeWidth="4.5" />
              <path d="M52 94 L64 116 L76 94" fill="#D7C09E" opacity="0.35" />
            </g>
          )}
          {profile.attireStyle === 'sith_cowl' && (
            <g>
              <path d="M40 90 L64 124 L88 90" fill="none" stroke={profile.outfitTrim} strokeWidth="2.4" opacity="0.85" />
              <polygon points="64,104 71,112 64,120 57,112" fill={profile.outfitTrim} opacity="0.85" />
            </g>
          )}
          {profile.attireStyle === 'imperial_uniform' && (
            <g>
              <path d="M52 88 H76 L74 96 H54 Z" fill="#232B36" stroke="#94A3B8" strokeWidth="1" />
              <line x1="64" y1="96" x2="64" y2="128" stroke="#18202B" strokeWidth="2" />
              <rect x="75" y="102" width="16" height="9" rx="1.5" fill="#18202C" stroke="#94A3B8" strokeWidth="0.8" />
              <rect x="77" y="104" width="3.5" height="5" fill="#EF4444" />
              <rect x="81.5" y="104" width="3.5" height="5" fill="#38BDF8" />
              <rect x="86" y="104" width="3.5" height="5" fill="#38BDF8" />
            </g>
          )}
          {profile.attireStyle === 'republic_uniform' && (
            <g>
              <path d="M48 88 L64 106 L80 88" fill="none" stroke={profile.outfitTrim} strokeWidth="2.8" />
              <circle cx="64" cy="112" r="4" fill={profile.outfitTrim} opacity="0.9" />
            </g>
          )}
          {profile.attireStyle === 'rebel_flight' && (
            <g>
              <path d="M46 90 V128 M82 90 V128" stroke="#E5E7EB" strokeWidth="4.5" opacity="0.88" />
              <rect x="53" y="104" width="22" height="14" rx="2" fill="#E5E7EB" opacity="0.9" />
              <rect x="56" y="107" width="6" height="3.5" fill="#D97736" />
              <rect x="65" y="107" width="7" height="3.5" fill="#38BDF8" />
              <rect x="56" y="113" width="16" height="2" fill="#334155" />
            </g>
          )}
          {profile.attireStyle === 'mandalorian_armor' && (
            <g>
              <path d="M42 94 L64 104 L86 94 L82 124 L46 124 Z" fill="#2A3C4F" stroke={profile.outfitTrim} strokeWidth="1.5" />
              <polygon points="64,104 69,110 64,116 59,110" fill={profile.outfitTrim} />
            </g>
          )}
          {(profile.attireStyle === 'underworld_collar' || profile.attireStyle === 'civilian_jacket') && (
            <g>
              <path d="M44 90 L64 116 L84 90" fill="#131B26" />
              <path d="M44 90 L57 112 L52 115 L37 94 Z" fill={profile.outfitTrim} opacity="0.72" />
              <path d="M84 90 L71 112 L76 115 L91 94 Z" fill={profile.outfitTrim} opacity="0.72" />
            </g>
          )}

          {/* Sculpted Neck with Deep Under-Chin Shadow */}
          <rect x="55" y="74" width="18" height="20" rx="6" fill={profile.skinShadow} />
          {profile.headFeature === 'mon_calamari_dome' && (
            <g stroke="#7A3D26" strokeWidth="1.3" opacity="0.75">
              <path d="M56 79 Q64 82 72 79" fill="none" />
              <path d="M56 84 Q64 87 72 84" fill="none" />
            </g>
          )}
          <path d="M55 76 Q64 86 73 76 L73 84 Q64 90 55 84 Z" fill="#000000" opacity="0.28" />

          {/* Humanoid ears (for species without specialized side appendages) */}
          {(profile.headFeature === 'human_hair' ||
            profile.headFeature === 'clone_lineage' ||
            profile.headFeature === 'chiss_hair' ||
            profile.headFeature === 'mirialan_tattoos' ||
            profile.headFeature === 'miraluka_blindfold' ||
            profile.headFeature === 'zabrak_horns' ||
            profile.headFeature === 'sith_tendrils') && (
            <g>
              <ellipse cx={64 - headRadiusX} cy={headCy + 3} rx="4" ry="7" fill={profile.skinShadow} />
              <ellipse cx={64 + headRadiusX} cy={headCy + 3} rx="4" ry="7" fill={profile.skinShadow} />
            </g>
          )}

          {['skin','rim'].map(layer=> angular ?
            <path key={layer} d={face} fill={'url(#'+uid+'-'+layer+')'} /> :
            <ellipse key={layer} cx="64" cy={headCy} rx={headRadiusX} ry={headRadiusY} fill={'url(#'+uid+'-'+layer+')'}/>
          )}
          {angular && <g>
            <path fill="#182238" opacity=".18" d="M75 31Q94 40 86 66L81 76 69 83 61 84 75 77 80 65 77 62 82 59 84 47Z"/>
            <path fill="#492b26" opacity=".17" d="M41 50L48 46 60 50 62 56 54 51 44 55ZM87 50L80 46 68 50 66 56 74 51 84 55ZM42 64L52 67 48 73ZM86 64L76 67 80 73Z"/>
            <path stroke="#ffe9c5" strokeWidth="1.2" fill="none" opacity=".54" d="M41 52L44 65 47 72M45 61L52 62M63 54L61 62"/>
            <path fill="#653221" opacity=".28" d="M65 54L70 64 63 66 58 64 65 63Z"/>
            <path fill="#41282a" opacity=".24" d="M54 72Q64 67 74 72Q64 77 54 72Z"/>
          </g>}

          {/* Species-Specific Cranial Features & Markings */}
          {profile.headFeature === 'mon_calamari_dome' && (
            <g>
              <ellipse cx="64" cy="36" rx="23" ry="18" fill={`url(#${uid}-skin)`} />
              <ellipse cx="64" cy="36" rx="23" ry="18" fill={`url(#${uid}-rim)`} opacity="0.65" />
              {/* Organic coral mottling speckles */}
              <circle cx="51" cy="31" r="2.4" fill={profile.accentFeatureColor} opacity="0.58" />
              <circle cx="77" cy="32" r="2.6" fill={profile.accentFeatureColor} opacity="0.58" />
              <circle cx="64" cy="25" r="2" fill={profile.accentFeatureColor} opacity="0.48" />
              <circle cx="58" cy="38" r="1.4" fill={profile.skinShadow} opacity="0.45" />
              <circle cx="71" cy="40" r="1.5" fill={profile.skinShadow} opacity="0.45" />
              {/* Prominent lateral Mon Calamari eye stalks */}
              <path d="M40 50 Q31 48 31 54 Q31 61 42 59" fill={profile.skinPrimary} stroke={profile.skinShadow} strokeWidth="1.4" />
              <path d="M88 50 Q97 48 97 54 Q97 61 86 59" fill={profile.skinPrimary} stroke={profile.skinShadow} strokeWidth="1.4" />
              <circle cx="36" cy="54" r="9" fill={profile.skinPrimary} stroke="#67E8F9" strokeWidth="1.1" strokeOpacity="0.55" />
              <circle cx="92" cy="54" r="9" fill={profile.skinPrimary} stroke="#FBBF24" strokeWidth="1.1" strokeOpacity="0.55" />
              <circle cx="36" cy="54" r="5.3" fill={profile.eyeColor} />
              <circle cx="92" cy="54" r="5.3" fill={profile.eyeColor} />
              <ellipse cx="36" cy="54" rx="2.8" ry="1.8" fill="#0B0F14" />
              <ellipse cx="92" cy="54" rx="2.8" ry="1.8" fill="#0B0F14" />
              <circle cx="34.2" cy="51.8" r="1.4" fill="#FFFFFF" opacity="0.9" />
              <circle cx="90.2" cy="51.8" r="1.4" fill="#FFFFFF" opacity="0.9" />
              {/* Mon Calamari sculpted gill ridges & wise mouth */}
              <path d="M51 71 Q64 76 77 71" fill="none" stroke={profile.skinShadow} strokeWidth="2.4" strokeLinecap="round" />
            </g>
          )}

          {profile.headFeature === 'lasat_ears' && (
            <g>
              {/* Sculpted violet/indigo Lasat facial stripes */}
              <path d="M41 44 L51 47 M87 44 L77 47" stroke="#362A47" strokeWidth="2.2" strokeLinecap="round" opacity="0.7" />
              <path d="M42 63 L52 61 M86 63 L76 61" stroke="#362A47" strokeWidth="1.8" strokeLinecap="round" opacity="0.6" />
              <path d="M55 30 Q64 26 73 30" fill="none" stroke={profile.accentFeatureColor} strokeWidth="2" opacity="0.65" strokeLinecap="round" />
            </g>
          )}

          {profile.headFeature === 'rodian_antennae' && (
            <g>
              {/* Reptilian scale mottling */}
              <circle cx="49" cy="36" r="2.2" fill={profile.skinShadow} opacity="0.55" />
              <circle cx="79" cy="36" r="2.2" fill={profile.skinShadow} opacity="0.55" />
              <circle cx="64" cy="31" r="1.8" fill={profile.accentFeatureColor} opacity="0.45" />
              <circle cx="45" cy="67" r="1.7" fill={profile.skinShadow} opacity="0.45" />
              <circle cx="83" cy="67" r="1.7" fill={profile.skinShadow} opacity="0.45" />
            </g>
          )}

          {profile.headFeature === 'kel_dor_mask' && (
            <g>
              {/* Sculpted leathery Kel Dor cranial ridges & swept temple lobes */}
              <path d="M36 42 Q29 48 34 62" fill="none" stroke={profile.skinShadow} strokeWidth="4.2" strokeLinecap="round" />
              <path d="M92 42 Q99 48 94 62" fill="none" stroke={profile.skinShadow} strokeWidth="4.2" strokeLinecap="round" />
              <path d="M49 32 Q64 27 79 32" fill="none" stroke={profile.skinShadow} strokeWidth="2.1" strokeLinecap="round" opacity="0.72" />
              <path d="M53 37 Q64 33 75 37" fill="none" stroke={profile.skinShadow} strokeWidth="1.8" strokeLinecap="round" opacity="0.65" />
            </g>
          )}

          {profile.headFeature === 'zabrak_horns' && (
            <g>
              <path d="M44 33 L39 20 L49 29 Z" fill={profile.hairColor} stroke="#9E927C" strokeWidth="0.7" />
              <path d="M53 28 L52 15 L59 26 Z" fill={profile.hairColor} stroke="#9E927C" strokeWidth="0.7" />
              <path d="M62 26 L64 13 L67 26 Z" fill={profile.hairColor} stroke="#9E927C" strokeWidth="0.7" />
              <path d="M70 26 L76 15 L75 28 Z" fill={profile.hairColor} stroke="#9E927C" strokeWidth="0.7" />
              <path d="M79 29 L89 20 L84 33 Z" fill={profile.hairColor} stroke="#9E927C" strokeWidth="0.7" />
              <path
                d="M44 43 L54 48 L46 53 M84 43 L74 48 L82 53 M54 71 L64 76 L74 71"
                fill="none"
                stroke={profile.accentFeatureColor}
                strokeWidth="2.2"
                strokeLinecap="round"
                opacity="0.8"
              />
            </g>
          )}

          {profile.headFeature === 'mirialan_tattoos' && (
            <g fill={profile.accentFeatureColor} opacity="0.82">
              <polygon points="64,34 68,38 64,42 60,38" />
              <polygon points="48,63 52,66 48,69 44,66" />
              <polygon points="80,63 84,66 80,69 76,66" />
              <polygon points="64,73 67,76 64,79 61,76" />
            </g>
          )}

          {profile.headFeature === 'togruta_montrals' && (
            <g fill="#F8FAFC" opacity="0.85">
              <path d="M47 45 Q53 41 58 45 Q53 47 47 45 Z" />
              <path d="M70 45 Q75 41 81 45 Q75 47 70 45 Z" />
              <path d="M45 62 L51 64 L47 68 Z" />
              <path d="M83 62 L77 64 L81 68 Z" />
            </g>
          )}

          {profile.headFeature === 'sith_tendrils' && (
            <g>
              <path d="M45 45 L58 49 M83 45 L70 49" stroke={profile.accentFeatureColor} strokeWidth="2.8" strokeLinecap="round" />
              <path d="M47 67 C45 77, 48 84, 53 86" fill="none" stroke={profile.skinShadow} strokeWidth="4.2" strokeLinecap="round" />
              <path d="M81 67 C83 77, 80 84, 75 86" fill="none" stroke={profile.skinShadow} strokeWidth="4.2" strokeLinecap="round" />
            </g>
          )}

          {profile.headFeature === 'twilek_lekku' && (
            <g>
              <path
                d="M39 40 Q64 31 89 40 L88 45 Q64 37 40 45 Z"
                fill={profile.outfitTrim}
                opacity="0.86"
              />
              {profile.gender === 'female' && (
                <circle cx="64" cy="38" r="2.3" fill="#F8FAFC" opacity="0.85" />
              )}
              {profile.gender === 'non-binary' && (
                <polygon points="64,34 67,38 64,42 61,38" fill="#7DD3FC" opacity="0.85" />
              )}
            </g>
          )}

          {/* Sculpted Hair for Human / Clone / Chiss / Mirialan / Miraluka */}
          {(profile.headFeature === 'human_hair' ||
            profile.headFeature === 'clone_lineage' ||
            profile.headFeature === 'chiss_hair' ||
            profile.headFeature === 'mirialan_tattoos' ||
            profile.headFeature === 'miraluka_blindfold') && (
            <g>
              {profile.gender === 'female' ? (
                <>
                  {/* Longer flowing side locks & sculpted crown */}
                  <path
                    d="M35 48 C31 64, 32 82, 39 92 L43 85 C39 74, 39 60, 41 49 Z"
                    fill={profile.hairColor}
                  />
                  <path
                    d="M93 48 C97 64, 96 82, 89 92 L85 85 C89 74, 89 60, 87 49 Z"
                    fill={profile.hairColor}
                  />
                  <path
                    d={
                      profile.variantIndex % 2 === 0
                        ? 'M35 53 C34 21, 94 21, 93 53 C86 37, 74 33, 64 35 C52 33, 41 38, 35 53 Z'
                        : 'M35 55 C33 20, 95 20, 93 55 C86 38, 72 34, 58 37 C46 39, 40 44, 35 55 Z'
                    }
                    fill={profile.hairColor}
                  />
                </>
              ) : profile.gender === 'non-binary' ? (
                <>
                  {/* Asymmetrical swept crest & temple braid/undercut */}
                  <path
                    d="M36 52 C35 20, 94 19, 92 50 C85 35, 70 31, 55 37 C44 41, 39 45, 36 52 Z"
                    fill={profile.hairColor}
                  />
                  <path
                    d="M86 46 C91 58, 91 72, 87 84"
                    fill="none"
                    stroke={profile.hairColor}
                    strokeWidth="3.5"
                    strokeLinecap="round"
                  />
                </>
              ) : (
                <path
                  d={
                    profile.variantIndex % 2 === 0
                      ? 'M36 52 C35 24, 93 24, 92 52 C86 38, 76 34, 64 35 C52 34, 42 38, 36 52 Z'
                      : 'M36 55 C34 22, 94 22, 92 55 C87 40, 74 37, 60 39 C48 41, 41 44, 36 55 Z'
                  }
                  fill={profile.hairColor}
                />
              )}
              <path d={profile.variantIndex%2===0 ?
                'M39 53Q32 41 40 31L35 32Q41 21 53 21L51 17Q67 15 76 22Q94 23 90 51L86 48 81 35Q60 42 44 35L43 48Z' :
                'M39 53L34 40 37 41Q30 28 50 24L46 20 58 21Q74 12 85 25L88 23Q95 34 89 52L85 49 81 34Q69 29 52 40L56 35 44 41 42 50Z'}
                fill={profile.hairColor}/>
              <path d="M40 35Q49 22 68 25M49 33Q65 22 80 28M69 31Q85 24 88 41M45 30L51 26" fill="none" stroke="#fff1cb" opacity=".28"/>
              <path d="M37 43Q36 32 48 29M46 38Q58 28 74 31M63 24Q83 18 88 32" fill="none" stroke="#191826" strokeWidth="2" opacity=".22"/>
              <path
                d="M46 31 Q64 26 81 32"
                fill="none"
                stroke="#FFFFFF"
                strokeWidth="1.6"
                opacity="0.18"
                strokeLinecap="round"
              />
            </g>
          )}

          {/* Facial Anatomy: Eyes, Brows, Nose Bridge, Mouth / Respirator */}
          {profile.headFeature === 'miraluka_blindfold' ? (
            <g>
              <path
                d="M37 48 Q64 44 91 48 L91 61 Q64 57 37 61 Z"
                fill={profile.accentFeatureColor}
                stroke={profile.outfitTrim}
                strokeWidth="1.2"
              />
              <path d="M52 54 H76" stroke={profile.outfitTrim} strokeWidth="1.5" opacity="0.7" />
              <polygon points="64,50 68,54 64,58 60,54" fill="#7DD3FC" opacity="0.85" />
            </g>
          ) : profile.headFeature === 'kel_dor_mask' ? (
            <g>
              {/* Protective brushed-metal antiox goggles */}
              <rect x="39" y="45" width="21" height="14" rx="5.5" fill="#131B26" stroke="#64748B" strokeWidth="1.5" />
              <rect x="68" y="45" width="21" height="14" rx="5.5" fill="#131B26" stroke="#64748B" strokeWidth="1.5" />
              <rect x="42.5" y="48" width="14" height="8" rx="3.2" fill={profile.eyeColor} opacity="0.82" />
              <rect x="71.5" y="48" width="14" height="8" rx="3.2" fill={profile.eyeColor} opacity="0.82" />
              <line x1="45" y1="50" x2="54" y2="50" stroke="#FFFFFF" strokeWidth="1.2" opacity="0.55" />
              <line x1="74" y1="50" x2="83" y2="50" stroke="#FFFFFF" strokeWidth="1.2" opacity="0.55" />
              {/* Sculpted metallic antiox breath mask & side filter canisters */}
              <path d="M46 63 H82 L76 87 H52 Z" fill="#182230" stroke="#94A3B8" strokeWidth="1.3" />
              <circle cx="48" cy="74" r="3.4" fill="#334155" stroke="#94A3B8" strokeWidth="0.9" />
              <circle cx="80" cy="74" r="3.4" fill="#334155" stroke="#94A3B8" strokeWidth="0.9" />
              <line x1="56" y1="68" x2="56" y2="83" stroke="#64748B" strokeWidth="2.1" />
              <line x1="64" y1="67" x2="64" y2="84" stroke="#CBD5E1" strokeWidth="2.3" />
              <line x1="72" y1="68" x2="72" y2="83" stroke="#64748B" strokeWidth="2.1" />
            </g>
          ) : profile.headFeature === 'mon_calamari_dome' ? null : (
            <g>
              {/* Expressive sculpted eyebrows (gender-contoured) */}
              {profile.headFeature !== 'rodian_antennae' &&
                profile.headFeature !== 'nautolan_tresses' && (
                  <g
                    stroke={profile.hairColor}
                    strokeWidth={profile.gender === 'male' ? '2.7' : profile.gender === 'female' ? '2.0' : '2.3'}
                    strokeLinecap="round"
                    opacity="0.88"
                  >
                    <path
                      d={
                        profile.gender === 'female'
                          ? 'M46 47 Q53 43 59 46.5'
                          : 'M46 49 Q51 46 59 50'
                      }
                      fill="none"
                    />
                    <path
                      d={
                        profile.gender === 'female'
                          ? 'M69 46.5 Q75 43 82 47'
                          : 'M69 50 Q77 46 82 49'
                      }
                      fill="none"
                    />
                  </g>
                )}

              {/* Multi-layered eyes with sclera, iris, pupil, and bright catchlight */}
              {profile.headFeature === 'rodian_antennae' || profile.headFeature === 'nautolan_tresses' ? (
                <g>
                  <ellipse cx="52" cy={eyeY} rx="6.8" ry="7.6" fill="#05080D" stroke={profile.skinShadow} strokeWidth="1.2" />
                  <ellipse cx="76" cy={eyeY} rx="6.8" ry="7.6" fill="#05080D" stroke={profile.skinShadow} strokeWidth="1.2" />
                  <ellipse cx="50.2" cy={eyeY - 2.3} rx="2.2" ry="2.8" fill="#7DD3FC" opacity="0.62" />
                  <ellipse cx="74.2" cy={eyeY - 2.3} rx="2.2" ry="2.8" fill="#7DD3FC" opacity="0.62" />
                  <circle cx="54.2" cy={eyeY + 2} r="1.1" fill="#FFFFFF" opacity="0.45" />
                  <circle cx="78.2" cy={eyeY + 2} r="1.1" fill="#FFFFFF" opacity="0.45" />
                </g>
              ) : (
                <g>
                  <ellipse cx="53" cy={eyeY} rx="5.4" ry={angular ? 2.7 : 3.5} fill={profile.headFeature === 'chiss_hair' ? '#991B1B' : '#EEF4FA'} />
                  <ellipse cx="75" cy={eyeY} rx="5.4" ry={angular ? 2.7 : 3.5} fill={profile.headFeature === 'chiss_hair' ? '#991B1B' : '#EEF4FA'} />
                  <circle cx="53" cy={eyeY} r="3" fill={profile.eyeColor} />
                  <circle cx="75" cy={eyeY} r="3" fill={profile.eyeColor} />
                  <circle cx="53" cy={eyeY} r="1.4" fill="#080C12" />
                  <circle cx="75" cy={eyeY} r="1.4" fill="#080C12" />
                  <circle cx="51.6" cy={eyeY - 1.1} r="1.1" fill="#FFFFFF" opacity="0.92" />
                  <circle cx="73.6" cy={eyeY - 1.1} r="1.1" fill="#FFFFFF" opacity="0.92" />
                  <path d="M47.5 53 Q53 50 58.5 53" fill="none" stroke={profile.skinShadow} strokeWidth="1.2" opacity="0.85" />
                  <path d="M69.5 53 Q75 50 80.5 53" fill="none" stroke={profile.skinShadow} strokeWidth="1.2" opacity="0.85" />
                  {angular&&<path d="M47 55Q51 51 59 55M69 55Q77 51 81 55" fill="none" stroke="#271a1d" strokeWidth="1.05"/>}
                  {profile.gender === 'female' && (
                    <g stroke="#0F172A" strokeWidth="1.3" strokeLinecap="round" opacity="0.85">
                      <path d={`M47.2 ${eyeY - 0.8} L45.2 ${eyeY - 2.3}`} />
                      <path d={`M80.8 ${eyeY - 0.8} L82.8 ${eyeY - 2.3}`} />
                    </g>
                  )}
                </g>
              )}
            </g>
          )}

          {/* Sculpted Nose Bridge & Shadow */}
          {profile.headFeature !== 'kel_dor_mask' &&
            profile.headFeature !== 'rodian_antennae' &&
            profile.headFeature !== 'mon_calamari_dome' && (
              <path
                d="M64 53 L62 63 Q64 65 66 63"
                fill="none"
                stroke={profile.skinShadow}
                strokeWidth="1.8"
                strokeLinecap="round"
                opacity="0.72"
              />
            )}

          {/* Mouth / Rodian Snout / Wookiee Nose */}
          {profile.headFeature === 'rodian_antennae' ? (
            <g>
              <path d="M58 63 L56 71 Q64 76 72 71 L70 63" fill={profile.skinPrimary} stroke={profile.skinShadow} strokeWidth="1.2" />
              <ellipse cx="64" cy="71.5" rx="7.2" ry="4.8" fill={profile.skinShadow} stroke="#1B3A21" strokeWidth="1.2" />
              <ellipse cx="64" cy="71.5" rx="4" ry="2.2" fill="#0E1F12" opacity="0.8" />
            </g>
          ) : profile.headFeature !== 'kel_dor_mask' && profile.headFeature !== 'mon_calamari_dome' ? (
            <g>
              <path
                d={isChild ? 'M58 70 Q64 75 70 70' : 'M56 71 Q64 74 72 71'}
                fill="none"
                stroke={profile.skinShadow}
                strokeWidth="2.2"
                strokeLinecap="round"
              />
              <path
                d="M60 74.5 Q64 75.8 68 74.5"
                fill="none"
                stroke="#000000"
                strokeWidth="1.1"
                opacity="0.22"
                strokeLinecap="round"
              />
            </g>
          ) : null}

          {/* Elder & mature age distinction lines */}
          {(isElder || profile.hasAgeLines) && profile.headFeature !== 'kel_dor_mask' && (
            <g stroke={profile.skinShadow} strokeWidth="1.2" opacity="0.55" strokeLinecap="round" data-portrait-evolution="age-lines">
              <line x1="51" y1="39" x2="77" y2="39" />
              <line x1="54" y1="42" x2="74" y2="42" />
              <path d="M47 64 Q49 71 53 74" fill="none" />
              <path d="M81 64 Q79 71 75 74" fill="none" />
            </g>
          )}

          {/* Dark Side facial veins (corruption tiers 1-3) */}
          {profile.darkSideCorruptionLevel > 0 && profile.headFeature !== 'kel_dor_mask' && (
            <g data-portrait-evolution={`dark-corruption-${profile.darkSideCorruptionLevel}`} opacity={0.28 + profile.darkSideCorruptionLevel * 0.16}>
              <path d="M44 59 Q49 63 46 70" fill="none" stroke="#581C87" strokeWidth="1.1" strokeLinecap="round" />
              <path d="M84 59 Q79 63 82 70" fill="none" stroke="#581C87" strokeWidth="1.1" strokeLinecap="round" />
              {profile.darkSideCorruptionLevel >= 2 && (
                <>
                  <path d="M47 45 L51 49" stroke="#7F1D1D" strokeWidth="1.0" strokeLinecap="round" />
                  <path d="M81 45 L77 49" stroke="#7F1D1D" strokeWidth="1.0" strokeLinecap="round" />
                </>
              )}
              {profile.darkSideCorruptionLevel >= 3 && (
                <ellipse cx="64" cy={headCy} rx={headRadiusX} ry={headRadiusY} fill="#4C0519" opacity="0.22" />
              )}
            </g>
          )}

          {/* Mature silvered temple evolution */}
          {profile.hasSilveredTemples && (
            <g stroke="#CBD5E1" strokeWidth="1.6" strokeLinecap="round" opacity="0.58">
              <path d="M41 43 Q43 48 42 54" fill="none" />
              <path d="M87 43 Q85 48 86 54" fill="none" />
            </g>
          )}

          {/* Dark Side Sith golden-crimson iris corruption */}
          {profile.hasSithEyes && profile.headFeature !== 'kel_dor_mask' && profile.headFeature !== 'miraluka_blindfold' && (
            <g data-portrait-evolution="sith-eyes">
              <circle cx="54" cy="54" r="3.4" fill="#DC2626" opacity="0.45" />
              <circle cx="74" cy="54" r="3.4" fill="#DC2626" opacity="0.45" />
              <circle cx="54" cy="54" r="2.2" fill="#F59E0B" />
              <circle cx="74" cy="54" r="2.2" fill="#F59E0B" />
              <circle cx="54" cy="54" r="0.9" fill="#18080A" />
              <circle cx="74" cy="54" r="0.9" fill="#18080A" />
            </g>
          )}

          {age >= 32 && !profile.wearsMandoHelmet &&
            <g stroke="#432621" fill="none" strokeWidth=".8" opacity={Math.min(.52,(age-24)/100)}>
              <path d="M44 56l-4 -1m5 3 -4 1M84 56l4 -1m-5 3 4 1M52 42Q64 39 76 42"/>
              {age >= 45 && <path d="M50 39 Q64 36 78 39 M55 66Q51 68 51 73 M73 66 Q77 68 77 73"/>}
              {age >= 65 && <path d="M48 60q5 4 10 1 M80 60q-5 4 -10 1 M57 75q7 2 14 0"/>}
            </g>}
          {/* Authentic battle scar across cheek & brow */}
          {profile.hasBattleScar && profile.headFeature !== 'kel_dor_mask' && (
            <g data-portrait-evolution="battle-scar">
              {scars>1 && <path d="M45 63l8 5m-6 -5 -1 3m5 -1 -1 3" stroke="#983f39" opacity=".86" fill="none"/>}
              {scars>2 && <path d="M56 35l-5 12" stroke="#963d36" opacity=".72"/>}
              <path
                d="M71 45 L77 52 L75 64"
                fill="none"
                stroke="#8F3B42"
                strokeWidth="1.5"
                strokeLinecap="round"
                opacity="0.72"
              />
              <path
                d="M72 45 L78 52 L76 64"
                fill="none"
                stroke="#F1C2C6"
                strokeWidth="0.6"
                strokeLinecap="round"
                opacity="0.4"
              />
            </g>
          )}

          {/* Sleek cybernetic ocular visor implant */}
          {profile.hasCyberneticOptic && profile.headFeature !== 'kel_dor_mask' && (
            <g data-portrait-evolution="cybernetic-optic">
              <rect
                x="47"
                y="49.5"
                width="13.5"
                height="8.5"
                rx="2.6"
                fill="#1E293B"
                stroke="#38BDF8"
                strokeWidth="1.1"
                opacity="0.92"
              />
              <circle cx="54" cy="53.8" r="2.1" fill="#38BDF8" />
              <circle cx="54" cy="53.8" r="0.8" fill="#E0F2FE" />
              <line x1="41" y1="53.5" x2="47" y2="53.5" stroke="#64748B" strokeWidth="1.6" />
            </g>
          )}

          {/* Metallic cybernetic jaw prosthesis */}
          {profile.hasCyberneticJaw && profile.headFeature !== 'kel_dor_mask' && (
            <g data-portrait-evolution="cybernetic-jaw">
              <path
                d="M46 66 L52 81 L64 85 L76 81 L82 66 L76 74 L64 77 L52 74 Z"
                fill="#1E293B"
                stroke="#94A3B8"
                strokeWidth="1.1"
              />
              <line x1="57" y1="75" x2="57" y2="82" stroke="#38BDF8" strokeWidth="1.1" opacity="0.8" />
              <line x1="64" y1="76" x2="64" y2="84" stroke="#38BDF8" strokeWidth="1.1" opacity="0.8" />
              <line x1="71" y1="75" x2="71" y2="82" stroke="#38BDF8" strokeWidth="1.1" opacity="0.8" />
            </g>
          )}

          {/* Command rank insignia chest plaque */}
          {profile.rankInsigniaBars > 0 && !profile.isIncarcerated && (
            <g data-portrait-evolution={`rank-bars-${profile.rankInsigniaBars}`}>
              <rect
                x="44"
                y="108"
                width={6 + profile.rankInsigniaBars * 5}
                height="7.5"
                rx="1.5"
                fill="#0F172A"
                stroke="#94A3B8"
                strokeWidth="0.7"
                opacity="0.92"
              />
              {Array.from({ length: profile.rankInsigniaBars }).map((_, barIdx) => (
                <rect
                  key={barIdx}
                  x={46.5 + barIdx * 5}
                  y="110"
                  width="3.2"
                  height="3.5"
                  rx="0.5"
                  fill={barIdx % 2 === 0 ? '#38BDF8' : '#E0A43E'}
                />
              ))}
            </g>
          )}

          {/* Ornate Vigo / Shadow Vigo high-collar mantle & signet clasp */}
          {profile.hasVigoMantle && (
            <g data-portrait-evolution="vigo-mantle">
              <path
                d="M36 92 L50 84 L64 98 L78 84 L92 92 L84 114 L64 106 L44 114 Z"
                fill="#241219"
                stroke="#E0A43E"
                strokeWidth="1.2"
                opacity="0.92"
              />
              <polygon points="64,95 69,101 64,107 59,101" fill="#E07A3E" stroke="#FDE68A" strokeWidth="0.9" />
            </g>
          )}
        </g>
      )}

      {/* Cinematic vignette */}
      <rect x="0" y="0" width="128" height="128" fill={`url(#${uid}-vig)`} />

      {/* Detention energy-field bars when incarcerated */}
      {profile.isIncarcerated && (
        <g stroke="#FB923C" strokeWidth="2.4" opacity="0.52">
          <line x1="28" y1="0" x2="28" y2="128" />
          <line x1="52" y1="0" x2="52" y2="128" />
          <line x1="76" y1="0" x2="76" y2="128" />
          <line x1="100" y1="0" x2="100" y2="128" />
        </g>
      )}
    </svg>
  );
};

export const CharacterAvatar: React.FC<CharacterAvatarProps> = React.memo(
  ({ size = 'md', className = '', dataTestId, ...visualInput }) => {
    const uid = useId().replace(/:/g, '');

    const profile = useMemo(
      () => deriveCharacterVisual(visualInput),
      [
        visualInput.id,
        visualInput.name,
        visualInput.gender,
        visualInput.speciesId,
        visualInput.factionId,
        visualInput.age,
        visualInput.forceSensitive,
        visualInput.forceAlignment,
        visualInput.forceLevel,
        visualInput.currentJobId,
        visualInput.jobTitle,
        visualInput.alive,
        visualInput.incarcerated,
        visualInput.criminalRecord,
        visualInput.galacticHeat,
        visualInput.crimeNotoriety,
        visualInput.rankTier,
        visualInput.highestRankTier,
        visualInput.unlockedMilestoneCount,
        visualInput.unlockedRibbonCount,
        visualInput.hasActiveInjury,
        visualInput.battleScarsCount,
        visualInput.cyberneticCount,
        visualInput.beskarPlateHex,
        visualInput.beskarAccentHex,
        visualInput.showFaceInPreview,
        visualInput.showScarsOnPortrait,
        visualInput.wardrobeStyleId,
      ]
    );

    const badgeSummary = profile.statusBadges.map((b) => b.label).join('; ');
    const badgeKinds = profile.statusBadges.map((b) => b.kind).join(',');
    const evolutionFlags = [
      profile.hasSithEyes ? 'sith-eyes' : '',
      profile.hasVigoMantle ? 'vigo-mantle' : '',
      profile.hasBattleScar ? 'battle-scar' : '',
      profile.hasCyberneticOptic ? 'cybernetic' : '',
      profile.hasCyberneticJaw ? 'cybernetic-jaw' : '',
      profile.hasAgeLines ? 'age-lines' : '',
    ]
      .filter(Boolean)
      .join(',');
    const ariaLabel = `${visualInput.name || 'Citizen'} portrait (${profile.speciesId.replace(/_/g, ' ')}, ${profile.gender}, ${profile.ageStage}${profile.wearsMandoHelmet ? ', Mandalorian helmet' : ''}${badgeSummary ? `, ${badgeSummary}` : ''})`;

    return (
      <div
        role="img"
        aria-label={ariaLabel}
        data-testid={dataTestId}
        data-species={profile.speciesId}
        data-gender={profile.gender}
        data-attire={profile.attireStyle}
        data-evolution={evolutionFlags}
        data-corruption={profile.darkSideCorruptionLevel}
        data-rank-bars={profile.rankInsigniaBars}
        data-portrait-mode="svg128"
        data-status-badges={badgeKinds}
        className={`relative shrink-0 select-none ${SIZE_CLASSES[size]} ${className}`}
        style={{
          border: `1.5px solid ${profile.frameRingColor}`,
          boxShadow: profile.forceAuraColor
            ? `0 0 14px ${profile.forceAuraColor}44`
            : 'inset 0 1px 0 rgba(255,255,255,0.1)',
        }}
      >
        <div
          className={`relative h-full w-full overflow-hidden rounded-[inherit] bg-[#0B111A] ${
            profile.isDeceased ? 'grayscale opacity-75' : ''
          }`}
        >
          <HighDetailPortraitSvg profile={profile} uid={uid} age={visualInput.age} eraId={visualInput.eraId} scars={visualInput.battleScarsCount} />

          {/* Subtle corner holo-reticles for medium and larger frames */}
          {size !== 'sm' && (
            <div aria-hidden="true" className="pointer-events-none absolute inset-0">
              <span
                className="absolute top-1 left-1 w-2 h-2 border-t border-l opacity-55"
                style={{ borderColor: profile.frameRingColor }}
              />
              <span
                className="absolute bottom-1 right-1 w-2 h-2 border-b border-r opacity-55"
                style={{ borderColor: profile.frameRingColor }}
              />
            </div>
          )}
        </div>

        {/* Conditional character status badges */}
        {profile.statusBadges.map((badge) => (
          <span
            key={badge.kind}
            title={badge.label}
            aria-label={badge.label}
            data-testid={dataTestId ? `${dataTestId}-badge-${badge.kind}` : `avatar-badge-${badge.kind}`}
            data-badge-kind={badge.kind}
            className={`absolute ${BADGE_POSITION_CLASSES[badge.position]} ${BADGE_SIZE_CLASSES[size]} z-10 flex items-center justify-center rounded-full shadow-md pointer-events-auto`}
            style={{
              backgroundColor: badge.bgColor,
              border: `1.5px solid ${badge.borderColor}`,
              boxShadow: `0 0 8px ${badge.borderColor}66`,
            }}
          >
            <AvatarStatusBadgeIcon badge={badge} />
          </span>
        ))}
      </div>
    );
  }
);
