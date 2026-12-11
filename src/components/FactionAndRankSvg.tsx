import React, { useId, useState } from 'react';
import {
  resolveFactionCrestSpec,
  resolveMedalRibbonSpec,
  resolveRankPlaqueSpec,
  type FactionCrestKey,
  type RankTileTone,
} from '../engine/visualCatalog';
import { LOCAL_FACTION_CREST_ASSETS } from './factionCrestAssets';

interface FactionCrestSvgProps {
  factionId?: string | null;
  factionName?: string | null;
  size?: number;
  framed?: boolean;
  className?: string;
}

function renderFactionCrestGeometry(
  crestKey: FactionCrestKey,
  accent: string,
  secondary: string
): React.ReactNode {
  switch (crestKey) {
    case 'galactic_republic': {
      const spokes = [0, 45, 90, 135, 180, 225, 270, 315];
      return (
        <g>
          <circle cx="32" cy="32" r="20" stroke={accent} strokeWidth="2.4" fill="none" />
          <circle cx="32" cy="32" r="7.5" fill={accent} fillOpacity="0.22" stroke={accent} strokeWidth="2" />
          {spokes.map((deg) => (
            <path
              key={deg}
              d="M30 13 L34 13 L33 24 L31 24 Z"
              fill={accent}
              transform={`rotate(${deg} 32 32)`}
            />
          ))}
          <circle cx="32" cy="32" r="3" fill={secondary} />
        </g>
      );
    }

    case 'galactic_empire': {
      const spokes = [0, 60, 120, 180, 240, 300];
      return (
        <g>
          <circle cx="32" cy="32" r="20.5" stroke={accent} strokeWidth="2.6" fill="none" />
          <circle cx="32" cy="32" r="14" stroke={accent} strokeWidth="1.2" strokeOpacity="0.6" fill="none" />
          <circle cx="32" cy="32" r="6.5" fill="#0B111B" stroke={accent} strokeWidth="2.2" />
          {spokes.map((deg) => (
            <g key={deg} transform={`rotate(${deg} 32 32)`}>
              <path d="M29 12.2 L35 12.2 L33.4 25 L30.6 25 Z" fill={accent} />
              <rect x="29.5" y="14.5" width="5" height="3.2" fill="#0B111B" />
            </g>
          ))}
          <circle cx="32" cy="32" r="2.2" fill={secondary} />
        </g>
      );
    }

    case 'jedi_order':
      return (
        <g>
          {/* Ascending Saber Pillar */}
          <path d="M32 9 L35.2 21 L33.5 52 L30.5 52 L28.8 21 Z" fill={accent} />
          <line x1="32" y1="12" x2="32" y2="49" stroke="#F0F9FF" strokeWidth="1.1" />
          {/* Three Tiered Wings */}
          <path
            d="M27 24 C19 23 13 18 11 13 C12 22 17 28 26 30 Z M27 32 C19 32 14 29 12 25 C14 33 19 37 27 38 Z M28 40 C22 40 18 38 16 35 C18 41 22 44 28 45 Z"
            fill={accent}
            fillOpacity="0.88"
          />
          <path
            d="M37 24 C45 23 51 18 53 13 C52 22 47 28 38 30 Z M37 32 C45 32 50 29 52 25 C50 33 45 37 37 38 Z M36 40 C42 40 46 38 48 35 C46 41 42 44 36 45 Z"
            fill={accent}
            fillOpacity="0.88"
          />
          <circle cx="32" cy="24" r="2.8" fill={secondary} />
        </g>
      );

    case 'sith_empire': {
      const rays = [0, 60, 120, 180, 240, 300];
      return (
        <g>
          <polygon
            points="32,10 51,21 51,43 32,54 13,43 13,21"
            fill={accent}
            fillOpacity="0.14"
            stroke={accent}
            strokeWidth="2"
          />
          {rays.map((deg) => (
            <path
              key={deg}
              d="M32 12 L35 23 L32 27 L29 23 Z"
              fill={accent}
              transform={`rotate(${deg} 32 32)`}
            />
          ))}
          <circle cx="32" cy="32" r="5.5" fill="#0B0E14" stroke={secondary} strokeWidth="1.8" />
          <circle cx="32" cy="32" r="2.1" fill={accent} />
        </g>
      );
    }

    case 'cis_separatists': {
      const petals = [0, 60, 120, 180, 240, 300];
      return (
        <g>
          <polygon
            points="32,10 51,21 51,43 32,54 13,43 13,21"
            fill="none"
            stroke={accent}
            strokeWidth="2.3"
          />
          {petals.map((deg) => (
            <path
              key={deg}
              d="M32 15 L36.5 23 L32 28 L27.5 23 Z"
              fill={accent}
              fillOpacity="0.85"
              transform={`rotate(${deg} 32 32)`}
            />
          ))}
          <polygon points="32,26 37,29 37,35 32,38 27,35 27,29" fill="#0B111B" stroke={secondary} strokeWidth="1.4" />
        </g>
      );
    }

    case 'rebel_alliance':
      return (
        <g>
          <path
            d="M32 11 L35.5 23 L40.5 19 L38 27.5 C43.5 26 47.5 22 50 17 C50.5 26 47.5 34 41.5 39 C44.5 39 47.2 37.5 49 35.5 C47.2 43 41.2 48.5 34.5 50 L32 54 L29.5 50 C22.8 48.5 16.8 43 15 35.5 C16.8 37.5 19.5 39 22.5 39 C16.5 34 13.5 26 14 17 C16.5 22 20.5 26 26 27.5 L23.5 19 L28.5 23 Z"
            fill={accent}
          />
          <path d="M32 24 L34.5 31 L39 33 L34.5 35 L32 42 L29.5 35 L25 33 L29.5 31 Z" fill="#0B111B" />
          <circle cx="32" cy="33" r="2.2" fill={secondary} />
        </g>
      );

    case 'new_republic': {
      const stars = [0, 45, 90, 135, 180, 225, 270, 315];
      return (
        <g>
          <circle cx="32" cy="32" r="21" stroke={accent} strokeWidth="1.5" strokeDasharray="4 3" fill="none" />
          {stars.map((deg) => (
            <circle
              key={deg}
              cx="32"
              cy="11"
              r="1.7"
              fill={secondary}
              transform={`rotate(${deg} 32 32)`}
            />
          ))}
          <path
            d="M32 16 L34.8 25 L39 22.2 L36.8 29 C41 27.8 44 25 45.8 21.5 C46 28 43.8 34.2 39 38 C36.5 40.5 34 42.5 32 46 C30 42.5 27.5 40.5 25 38 C20.2 34.2 18 28 18.2 21.5 C20 25 23 27.8 27.2 29 L25 22.2 L29.2 25 Z"
            fill={accent}
          />
        </g>
      );
    }

    case 'first_order': {
      const rays = Array.from({ length: 12 }, (_, idx) => idx * 30);
      return (
        <g>
          <polygon
            points="32,10 51,21 51,43 32,54 13,43 13,21"
            fill="#0A0D13"
            stroke={accent}
            strokeWidth="2.4"
          />
          {rays.map((deg) => (
            <line
              key={deg}
              x1="32"
              y1="14"
              x2="32"
              y2="25"
              stroke={deg % 60 === 0 ? accent : secondary}
              strokeWidth={deg % 60 === 0 ? '2.2' : '1.4'}
              transform={`rotate(${deg} 32 32)`}
            />
          ))}
          <polygon points="32,24 39,28 39,36 32,40 25,36 25,28" fill={accent} />
          <circle cx="32" cy="32" r="3" fill="#0A0D13" />
        </g>
      );
    }

    case 'resistance':
      return (
        <g>
          <circle cx="32" cy="32" r="20" stroke={accent} strokeWidth="1.6" strokeOpacity="0.6" fill="none" />
          <path
            d="M32 11 L36.5 25 L45 18 C46.5 27 43 37 36.5 43 L32 52 L27.5 43 C21 37 17.5 27 19 18 L27.5 25 Z"
            fill={accent}
          />
          <path d="M32 18 L34.2 30 L32 39 L29.8 30 Z" fill="#0B111B" />
          <circle cx="32" cy="29" r="2.2" fill={secondary} />
        </g>
      );

    case 'mandalorians':
      return (
        <g>
          {/* Mythosaur Skull */}
          <path
            d="M17 16 C18 11 24 11 26 16 L38 16 C40 11 46 11 47 16 C48 22 44 27 42 32 L40 46 L35 52 L34 39 L30 39 L29 52 L24 46 L22 32 C20 27 16 22 17 16 Z"
            fill={accent}
            fillOpacity="0.18"
            stroke={accent}
            strokeWidth="2.1"
            strokeLinejoin="round"
          />
          {/* T-Visor / Eye Slits & Tusks */}
          <path d="M22 25 L29 27 L28 31 L22 29 Z M42 25 L35 27 L36 31 L42 29 Z" fill={accent} />
          <path d="M32 28 L33.6 35 L32 37 L30.4 35 Z" fill={secondary} />
          <path d="M26 42 L26 53 M38 42 L38 53" stroke={accent} strokeWidth="2.2" strokeLinecap="round" />
        </g>
      );

    case 'hutt_cartel':
      return (
        <g>
          <path
            d="M16 18 C20 11 28 11 32 17 C36 11 44 11 48 18 C49 27 43 32 45 40 C46 47 39 52 32 52 C25 52 18 47 19 40 C21 32 15 27 16 18 Z"
            fill={accent}
            fillOpacity="0.16"
            stroke={accent}
            strokeWidth="2.2"
          />
          <path d="M22 24 Q32 31 42 24" stroke={secondary} strokeWidth="2.2" fill="none" strokeLinecap="round" />
          <path d="M24 38 Q32 44 40 38" stroke={accent} strokeWidth="2" fill="none" strokeLinecap="round" />
          <circle cx="26" cy="21" r="2.2" fill={accent} />
          <circle cx="38" cy="21" r="2.2" fill={accent} />
        </g>
      );

    case 'crimson_dawn':
      return (
        <g>
          <circle cx="32" cy="32" r="20" stroke={accent} strokeWidth="1.8" strokeOpacity="0.55" fill="none" />
          {/* Twin Curved Crimson Blades + Rising Sun */}
          <path d="M18 46 C20 31 24 20 32 11 C28 24 27 35 27 47 Z" fill={accent} />
          <path d="M46 46 C44 31 40 20 32 11 C36 24 37 35 37 47 Z" fill={accent} />
          <circle cx="32" cy="36" r="5" fill={secondary} />
          <circle cx="32" cy="36" r="2.2" fill="#0B0E14" />
        </g>
      );

    case 'pyke_syndicate':
      return (
        <g>
          <path
            d="M32 10 L47 21 L43 44 L32 53 L21 44 L17 21 Z"
            fill={accent}
            fillOpacity="0.16"
            stroke={accent}
            strokeWidth="2.2"
          />
          <polygon points="32,18 40,26 32,34 24,26" fill={accent} />
          <path d="M25 39 L32 44 L39 39" stroke={secondary} strokeWidth="2.2" fill="none" strokeLinecap="round" />
        </g>
      );

    case 'bounty_hunters_guild':
      return (
        <g>
          <circle cx="32" cy="32" r="18" stroke={accent} strokeWidth="2.1" fill="none" />
          <circle cx="32" cy="32" r="9" stroke={secondary} strokeWidth="1.5" strokeDasharray="3 2" fill="none" />
          <line x1="32" y1="8" x2="32" y2="20" stroke={accent} strokeWidth="2.4" strokeLinecap="round" />
          <line x1="32" y1="44" x2="32" y2="56" stroke={accent} strokeWidth="2.4" strokeLinecap="round" />
          <line x1="8" y1="32" x2="20" y2="32" stroke={accent} strokeWidth="2.4" strokeLinecap="round" />
          <line x1="44" y1="32" x2="56" y2="32" stroke={accent} strokeWidth="2.4" strokeLinecap="round" />
          <circle cx="32" cy="32" r="3.4" fill={accent} />
        </g>
      );

    case 'chiss_ascendancy':
      return (
        <g>
          <polygon
            points="32,10 51,45 13,45"
            fill={accent}
            fillOpacity="0.14"
            stroke={accent}
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <path d="M32 17 L37 33 L46 41 L32 37 L18 41 L27 33 Z" fill={accent} />
          <circle cx="32" cy="33" r="3" fill={secondary} />
        </g>
      );

    case 'black_sun': {
      const rays = [0, 40, 80, 120, 160, 200, 240, 280, 320];
      return (
        <g>
          {rays.map((deg) => (
            <path
              key={deg}
              d="M32 9 L35 21 L29 21 Z"
              fill={accent}
              transform={`rotate(${deg} 32 32)`}
            />
          ))}
          <circle cx="32" cy="32" r="11" fill="#090D14" stroke={secondary} strokeWidth="2.4" />
          <circle cx="32" cy="32" r="5" fill={secondary} fillOpacity="0.45" />
        </g>
      );
    }

    case 'corporate_sector_authority':
      return (
        <g>
          <rect
            x="16"
            y="16"
            width="32"
            height="32"
            transform="rotate(45 32 32)"
            fill={accent}
            fillOpacity="0.14"
            stroke={accent}
            strokeWidth="2.2"
          />
          <path d="M21 32 L32 21 L43 32 L32 43 Z" fill="none" stroke={secondary} strokeWidth="2" />
          <rect x="28" y="28" width="8" height="8" fill={accent} />
        </g>
      );

    case 'eternal_alliance':
      return (
        <g>
          <path
            d="M32 10 L48 18 L45 40 L32 54 L19 40 L16 18 Z"
            fill={accent}
            fillOpacity="0.16"
            stroke={accent}
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <path d="M32 16 L36 28 L44 31 L36 34 L32 46 L28 34 L20 31 L28 28 Z" fill={accent} />
          <circle cx="32" cy="31" r="3" fill={secondary} />
        </g>
      );

    case 'independent_civilian':
    default:
      return (
        <g>
          <circle cx="32" cy="32" r="19" stroke={accent} strokeWidth="1.8" strokeDasharray="5 3" fill="none" />
          <path d="M32 11 L35.5 28.5 L53 32 L35.5 35.5 L32 53 L28.5 35.5 L11 32 L28.5 28.5 Z" fill={accent} />
          <circle cx="32" cy="32" r="4" fill="#0B111B" stroke={secondary} strokeWidth="1.6" />
        </g>
      );
  }
}

export const FactionCrestSvg: React.FC<FactionCrestSvgProps> = ({
  factionId,
  factionName,
  size = 32,
  framed = true,
  className = '',
}) => {
  const uid = useId().replace(/:/g, '');
  const spec = resolveFactionCrestSpec(factionId, factionName);
  const localAsset = LOCAL_FACTION_CREST_ASSETS[spec.crestKey];
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const useLocalImage = Boolean(localAsset?.src) && failedSrc !== localAsset?.src;

  if (useLocalImage && localAsset) {
    const isPhoto = localAsset.treatment === 'photo_cover';
    const isInvertMono = localAsset.treatment === 'invert_mono';
    const isDarkColorBoost = localAsset.treatment === 'dark_color_boost';
    const padPx = isPhoto ? 2 : Math.max(3, Math.round(size * 0.13));

    const containerBg = isDarkColorBoost
      ? `radial-gradient(circle at 50% 45%, rgba(241,245,249,0.22) 0%, rgba(16,24,38,0.94) 74%, #080C14 100%)`
      : `radial-gradient(circle at 50% 40%, ${spec.accentHex}30 0%, #0C1320 72%, #070B12 100%)`;

    const imgFilter = isInvertMono
      ? `brightness(0) invert(0.95) drop-shadow(0 0 3px ${spec.accentHex}88)`
      : isDarkColorBoost
        ? `brightness(1.25) contrast(1.12) drop-shadow(0 0 2px rgba(255,255,255,0.28))`
        : `drop-shadow(0 0 2px ${spec.accentHex}55)`;

    return (
      <span
        data-faction-crest={spec.crestKey}
        data-crest-source="bundled-image"
        style={{
          width: size,
          height: size,
          padding: framed ? padPx : 0,
          background: framed ? containerBg : 'transparent',
          borderColor: framed ? `${spec.accentHex}73` : 'transparent',
        }}
        className={`relative inline-flex items-center justify-center shrink-0 overflow-hidden select-none ${
          framed ? 'rounded-[22%] border' : ''
        } ${className}`}
      >
        <img
          src={localAsset.src}
          alt={`${factionName || spec.label} crest`}
          loading="eager"
          decoding="async"
          referrerPolicy="no-referrer"
          onError={() => setFailedSrc(localAsset.src)}
          style={{ filter: isPhoto ? undefined : imgFilter }}
          className={
            isPhoto
              ? 'w-full h-full object-cover rounded-[16%]'
              : 'w-full h-full object-contain'
          }
        />
      </span>
    );
  }

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label={`${factionName || spec.label} crest`}
      data-faction-crest={spec.crestKey}
      data-crest-source="svg-fallback"
      className={`shrink-0 ${className}`}
    >
      <defs>
        <radialGradient id={`fc-bg-${uid}`} cx="50%" cy="40%" r="60%">
          <stop offset="0%" stopColor={spec.accentHex} stopOpacity="0.22" />
          <stop offset="68%" stopColor="#0C1320" stopOpacity="0.96" />
          <stop offset="100%" stopColor="#070B12" stopOpacity="1" />
        </radialGradient>
      </defs>
      {framed && (
        <>
          <rect
            x="2.5"
            y="2.5"
            width="59"
            height="59"
            rx="12"
            fill={`url(#fc-bg-${uid})`}
            stroke={spec.accentHex}
            strokeOpacity="0.45"
            strokeWidth="1.5"
          />
          <path
            d="M10 6 L6 6 L6 10 M54 6 L58 6 L58 10 M10 58 L6 58 L6 54 M54 58 L58 58 L58 54"
            stroke={spec.accentHex}
            strokeOpacity="0.7"
            strokeWidth="1.3"
            strokeLinecap="round"
          />
        </>
      )}
      {renderFactionCrestGeometry(spec.crestKey, spec.accentHex, spec.secondaryHex)}
    </svg>
  );
};

const TILE_COLORS: Record<RankTileTone, { fill: string; highlight: string }> = {
  red: { fill: '#DC2626', highlight: '#FCA5A5' },
  blue: { fill: '#2563EB', highlight: '#93C5FD' },
  amber: { fill: '#D97706', highlight: '#FDE68A' },
  cyan: { fill: '#0891B2', highlight: '#67E8F9' },
  emerald: { fill: '#059669', highlight: '#6EE7B7' },
  silver: { fill: '#94A3B8', highlight: '#F1F5F9' },
};

interface RankInsigniaPlaqueSvgProps {
  rankTier?: number;
  factionId?: string | null;
  jobCategory?: string | null;
  department?: string | null;
  forceRequired?: boolean;
  compact?: boolean;
  className?: string;
}

export const RankInsigniaPlaqueSvg: React.FC<RankInsigniaPlaqueSvgProps> = ({
  rankTier = 1,
  factionId,
  jobCategory,
  department,
  forceRequired,
  compact = false,
  className = '',
}) => {
  const uid = useId().replace(/:/g, '');
  const spec = resolveRankPlaqueSpec({
    rankTier,
    factionId,
    jobCategory,
    department,
    forceRequired,
  });

  const cols = Math.max(...spec.rows.map((r) => r.length));
  const rowCount = spec.rows.length;
  const tileW = 14;
  const tileH = 11;
  const gapX = 3;
  const gapY = 3;
  const padX = 7;
  const padY = 6;
  const plaqueW = padX * 2 + cols * tileW + (cols - 1) * gapX;
  const plaqueH = padY * 2 + rowCount * tileH + (rowCount - 1) * gapY;
  const cylinderAreaW = spec.codeCylinders > 0 ? spec.codeCylinders * 11 + 8 : 0;
  const totalW = plaqueW + cylinderAreaW + 4;
  const totalH = Math.max(plaqueH + 4, 34);
  const plaqueY = (totalH - plaqueH) / 2;

  return (
    <svg
      width={compact ? Math.round(totalW * 0.85) : totalW}
      height={compact ? Math.round(totalH * 0.85) : totalH}
      viewBox={`0 0 ${totalW} ${totalH}`}
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label={`${spec.insigniaLabel} — Tier ${spec.tier}`}
      data-rank-plaque-tier={spec.tier}
      className={`shrink-0 ${className}`}
    >
      <defs>
        <linearGradient id={`rp-plate-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#3B4656" />
          <stop offset="48%" stopColor="#1F2733" />
          <stop offset="100%" stopColor="#121822" />
        </linearGradient>
      </defs>

      {/* Brushed Durasteel Plaque Backing */}
      <rect
        x="2"
        y={plaqueY}
        width={plaqueW}
        height={plaqueH}
        rx="3.5"
        fill={`url(#rp-plate-${uid})`}
        stroke={spec.borderHex}
        strokeOpacity="0.65"
        strokeWidth="1.2"
      />
      <rect
        x="3.5"
        y={plaqueY + 1.5}
        width={plaqueW - 3}
        height={plaqueH - 3}
        rx="2"
        fill="none"
        stroke="#F8FAFC"
        strokeOpacity="0.14"
        strokeWidth="0.7"
      />

      {/* Glowing Metallic Rank Tiles */}
      {spec.rows.map((row, rowIdx) =>
        row.map((tone, colIdx) => {
          const x = 2 + padX + colIdx * (tileW + gapX);
          const y = plaqueY + padY + rowIdx * (tileH + gapY);
          const color = TILE_COLORS[tone];
          return (
            <g key={`${rowIdx}-${colIdx}`}>
              <rect
                x={x}
                y={y}
                width={tileW}
                height={tileH}
                rx="1.6"
                fill={color.fill}
                stroke="#0B111B"
                strokeWidth="0.8"
              />
              <rect
                x={x + 1.5}
                y={y + 1.4}
                width={tileW - 3}
                height="2.4"
                rx="0.8"
                fill={color.highlight}
                fillOpacity="0.65"
              />
            </g>
          );
        })
      )}

      {/* Officer Code Cylinders (Senior / Flag Ranks) */}
      {Array.from({ length: spec.codeCylinders }).map((_, idx) => {
        const cx = 2 + plaqueW + 7 + idx * 11;
        return (
          <g key={idx}>
            <rect
              x={cx}
              y={5}
              width="6.5"
              height={totalH - 10}
              rx="2.2"
              fill="#CBD5E1"
              stroke="#334155"
              strokeWidth="0.9"
            />
            <rect x={cx + 1.2} y={7} width="4.1" height="4.5" rx="0.8" fill={spec.accentHex} />
            <line x1={cx + 1.4} y1={14} x2={cx + 5.1} y2={14} stroke="#1E293B" strokeWidth="1" />
          </g>
        );
      })}
    </svg>
  );
};

interface MedalRibbonSvgProps {
  idOrTitle: string;
  category?: string;
  size?: number;
  className?: string;
}

export const MedalRibbonSvg: React.FC<MedalRibbonSvgProps> = ({
  idOrTitle,
  category,
  size = 38,
  className = '',
}) => {
  const spec = resolveMedalRibbonSpec(idOrTitle, category);

  const renderMedallion = () => {
    switch (spec.shape) {
      case 'star':
        return (
          <polygon
            points="24,18 26.8,24.6 34,25.2 28.4,29.8 30.2,37 24,33.2 17.8,37 19.6,29.8 14,25.2 21.2,24.6"
            fill={spec.primaryHex}
            stroke={spec.accentHex}
            strokeWidth="1.2"
          />
        );
      case 'wings':
        return (
          <g>
            <path
              d="M24 21 L36 24 L31 30 L34 34 L24 31 L14 34 L17 30 L12 24 Z"
              fill={spec.primaryHex}
              stroke={spec.accentHex}
              strokeWidth="1.1"
            />
            <circle cx="24" cy="27.5" r="3" fill={spec.accentHex} />
          </g>
        );
      case 'shield':
        return (
          <g>
            <path
              d="M24 18 L34 22 L32 33 L24 39 L16 33 L14 22 Z"
              fill={spec.primaryHex}
              stroke={spec.accentHex}
              strokeWidth="1.3"
            />
            <path d="M24 22 L24 35 M18 27 L30 27" stroke="#0B111B" strokeWidth="1.6" />
          </g>
        );
      case 'laurel':
        return (
          <g>
            <circle cx="24" cy="28" r="9" fill={spec.primaryHex} stroke={spec.accentHex} strokeWidth="1.4" />
            <circle cx="24" cy="28" r="5.2" fill="none" stroke="#0B111B" strokeWidth="1.3" strokeDasharray="2.5 1.5" />
            <circle cx="24" cy="28" r="2.2" fill={spec.accentHex} />
          </g>
        );
      case 'chevron':
        return (
          <g>
            <polygon points="24,18 35,28 24,38 13,28" fill={spec.primaryHex} stroke={spec.accentHex} strokeWidth="1.3" />
            <path d="M19 29 L24 24 L29 29" stroke="#0B111B" strokeWidth="2.1" fill="none" strokeLinecap="round" />
          </g>
        );
      case 'hexagon':
      default:
        return (
          <g>
            <polygon
              points="24,18 33,23 33,33 24,38 15,33 15,23"
              fill={spec.primaryHex}
              stroke={spec.accentHex}
              strokeWidth="1.3"
            />
            <polygon points="24,23 28.5,25.5 28.5,30.5 24,33 19.5,30.5 19.5,25.5" fill="#0B111B" />
          </g>
        );
    }
  };

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 44"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label={`${idOrTitle} commendation medal`}
      className={`shrink-0 ${className}`}
    >
      {/* Service Ribbon Bar */}
      <rect x="7" y="4" width="34" height="10" rx="2" fill={spec.secondaryHex} stroke={spec.accentHex} strokeWidth="1" />
      <rect x="13" y="4.5" width="4" height="9" fill={spec.stripeHex} />
      <rect x="31" y="4.5" width="4" height="9" fill={spec.stripeHex} />
      <rect x="22" y="4.5" width="4" height="9" fill={spec.accentHex} fillOpacity="0.85" />
      {/* Clasp Link */}
      <rect x="21.5" y="14" width="5" height="4.5" rx="1" fill="#CBD5E1" />
      {/* Hanging Medallion */}
      {renderMedallion()}
    </svg>
  );
};
