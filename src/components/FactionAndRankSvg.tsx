import { factionLoreVisual } from '../engine/factionLoreArt';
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

function renderFactionCrestGeometry(_crestKey: FactionCrestKey, accent: string, secondary: string): React.ReactNode {
  return <g><circle cx="32" cy="32" r="18" stroke={accent} strokeWidth="2" fill="none"/>
    <path d="M32 11 36 27 53 32 36 37 32 53 27 37 11 32 27 27Z" fill={secondary}/></g>;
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
  const lore=factionLoreVisual(spec.crestKey);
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
          alt={`${factionName || spec.label} — ${lore?.label??'Game marker'}`} title={lore?.label} data-lore-status={lore?.status}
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
      aria-label={`${factionName || spec.label} — fallback game marker`}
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
