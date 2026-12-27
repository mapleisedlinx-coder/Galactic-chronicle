import React from 'react';
import { type CharacterVisualProfile } from '../../engine/characterVisual';

/**
 * High-detail 128x128 painterly chiaroscuro Wookiee warrior illustration
 * with layered fur tufts, overhanging brow ridge, deep-set amber eyes,
 * sculpted wet canine snout, and weathered leather metallic-cartridge bandolier.
 */
export const WookieeSculptedSvg: React.FC<{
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
