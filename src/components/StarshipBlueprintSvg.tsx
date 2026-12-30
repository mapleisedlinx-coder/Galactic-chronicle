import { shipLoreVisual, shipVisualStatus, shipArtCandidates } from '../engine/shipLoreArt';
import React, { useId, useState } from 'react';
import { inventoryIllustration } from '../engine/inventoryArt';
import { EquipmentMerchandiseArt, hasEquipmentArtwork } from './EquipmentMerchandiseArt';
import shipStarfighterImg from '../assets/images/ship_hull_starfighter_1797620579901.jpg';
import shipFreighterImg from '../assets/images/ship_hull_freighter_1797620580029.jpg';
import shipCapitalImg from '../assets/images/ship_hull_capital_1797620580607.jpg';
import {
  resolveGearIconSpec,
  resolveShipBlueprintProfile,
  type GearIconKey,
  type ShipHullClassKey,
} from '../engine/visualCatalog';
import { LightboxCueBadge, useOptionalLightbox, type LightboxEntry } from './lightbox/context';

const SHIP_HULL_ART: Record<ShipHullClassKey, string> = {
  starfighter: shipStarfighterImg,
  interceptor: shipStarfighterImg,
  freighter: shipFreighterImg,
  gunship: shipFreighterImg,
  corvette: shipFreighterImg,
  repulsor: shipFreighterImg,
  yacht: shipCapitalImg,
  capital: shipCapitalImg,
};

interface StarshipBlueprintSvgProps {
  shipClass?: string | null;
  shipName?: string | null;
  shipId?:string|null;
  artMode?: 'cinematic' | 'technical';
  expandedInspection?: boolean;
  weaponCount?: number;
  shieldRating?: number;
  powerPreset?: string | null;
  compact?: boolean;
  className?: string;
  inspectable?: boolean;
  lightboxTitle?: string;
  lightboxSubtitle?: string;
  lightboxGallery?: LightboxEntry[];
  lightboxIndex?: number;
}

function renderShipHullGeometry(hullKey: ShipHullClassKey, stroke: string): React.ReactNode {
  switch (hullKey) {
    case 'starfighter':
      return (
        <g stroke={stroke} strokeWidth="1.7" fill={stroke} fillOpacity="0.11" strokeLinejoin="round">
          <path d="M58 72 L116 69 L224 76 L230 80 L224 84 L116 91 L58 88 Z" />
          <path d="M98 70 L78 32 L56 32 L72 70 Z" />
          <path d="M98 90 L78 128 L56 128 L72 90 Z" />
          <line x1="64" y1="32" x2="108" y2="32" strokeWidth="1.9" />
          <line x1="64" y1="128" x2="108" y2="128" strokeWidth="1.9" />
          <ellipse cx="136" cy="80" rx="18" ry="6.2" fill="#0B1624" strokeWidth="1.3" />
          <circle cx="107" cy="80" r="4.5" fill={stroke} fillOpacity="0.35" strokeWidth="1.2" />
        </g>
      );
    case 'interceptor':
      return (
        <g stroke={stroke} strokeWidth="1.7" fill={stroke} fillOpacity="0.11" strokeLinejoin="round">
          <path d="M74 68 L112 36 L204 42 L152 67 Z" />
          <path d="M74 92 L112 124 L204 118 L152 93 Z" />
          <path d="M64 70 L166 71 L194 80 L166 89 L64 90 Z" />
          <circle cx="118" cy="80" r="10.5" fill="#0A1422" strokeWidth="1.4" />
        </g>
      );
    case 'freighter':
      return (
        <g stroke={stroke} strokeWidth="1.7" fill={stroke} fillOpacity="0.11" strokeLinejoin="round">
          <path d="M132 34 A46 46 0 1 0 132 126 L160 120 L216 98 L216 86 L166 84 L166 76 L216 74 L216 62 L160 40 Z" />
          <path d="M148 112 L192 120 L198 112 L154 102 Z" />
          <circle cx="128" cy="80" r="14" fill="#0A1524" strokeDasharray="3 2" strokeWidth="1.2" />
        </g>
      );
    case 'gunship':
      return (
        <g stroke={stroke} strokeWidth="1.7" fill={stroke} fillOpacity="0.12" strokeLinejoin="round">
          <path d="M58 60 L118 46 L192 54 L220 72 L220 88 L192 106 L118 114 L58 100 Z" />
          <path d="M70 57 L54 34 L94 46 Z" />
          <path d="M70 103 L54 126 L94 114 Z" />
        </g>
      );
    case 'yacht':
      return (
        <g stroke={stroke} strokeWidth="1.7" fill={stroke} fillOpacity="0.11" strokeLinejoin="round">
          <path d="M54 80 C84 54 144 46 226 80 C144 114 84 106 54 80 Z" />
          <ellipse cx="150" cy="80" rx="28" ry="8" fill="#0B1624" strokeWidth="1.2" />
        </g>
      );
    case 'corvette':
      return (
        <g stroke={stroke} strokeWidth="1.7" fill={stroke} fillOpacity="0.11" strokeLinejoin="round">
          <path d="M46 58 L74 58 L84 68 L192 68 L200 56 L228 60 L232 80 L228 100 L200 104 L192 92 L84 92 L74 102 L46 102 Z" />
          <rect x="122" y="62" width="36" height="36" rx="4" fill="#0A1524" strokeWidth="1.3" />
        </g>
      );
    case 'capital':
      return (
        <g stroke={stroke} strokeWidth="1.7" fill={stroke} fillOpacity="0.12" strokeLinejoin="round">
          <path d="M44 42 L236 80 L44 118 L54 80 Z" />
          <path d="M62 56 L174 80 L62 104 Z" fill="#0A1524" strokeWidth="1.2" />
        </g>
      );
    case 'repulsor':
    default:
      return (
        <g stroke={stroke} strokeWidth="1.7" fill={stroke} fillOpacity="0.11" strokeLinejoin="round">
          <path d="M68 62 L188 64 C210 66 220 72 220 80 C220 88 210 94 188 96 L68 98 Z" />
          <rect x="114" y="68" width="46" height="24" rx="8" fill="#0A1524" strokeWidth="1.3" />
        </g>
      );
  }
}

export const StarshipBlueprintSvg: React.FC<StarshipBlueprintSvgProps> = ({
  shipClass,
  shipName,
  shipId,
  artMode = 'cinematic',
  expandedInspection = false,
  weaponCount = 0,
  shieldRating = 45,
  powerPreset = 'balanced',
  compact = false,
  className = '',
  inspectable = true,
  lightboxTitle,
  lightboxSubtitle,
  lightboxGallery,
  lightboxIndex = 0,
}) => {
  const uid = useId().replace(/:/g, '');
  const [failedSrcs, setFailedSrcs] = useState<ReadonlySet<string>>(() => new Set());
  const profile = resolveShipBlueprintProfile(shipClass, shipName);
  const preset = (powerPreset ?? 'balanced').toLowerCase();
  const lightbox = useOptionalLightbox();
  const model=shipLoreVisual(shipName,shipId);
  const renderSrc = artMode === 'cinematic' ? model?.render : undefined;
  const candidates = model ? shipArtCandidates(model,artMode) : [SHIP_HULL_ART[profile.hullKey] ?? shipFreighterImg];
  const hullArtSrc = candidates.find(src=>!failedSrcs.has(src));
  const artStatus=model && hullArtSrc ? (renderSrc && hullArtSrc===renderSrc ? 'Cinematic artistic interpretation · '+shipVisualStatus(model.status) : shipVisualStatus(model.status)):'Class reference illustration; exact model art unavailable';

  const shieldBoost = preset.includes('shield') ? 1.25 : preset.includes('weapon') ? 0.78 : 1;
  const shieldOpacity = Math.min(0.88, Math.max(0.22, (shieldRating / 110) * shieldBoost));
  const resolvedTitle = lightboxTitle ?? shipName ?? shipClass ?? profile.label;
  const resolvedSubtitle =
    lightboxSubtitle ?? `${profile.label} · SHD ${Math.round(shieldRating)}% · WPN ${weaponCount}`;

  const handleInspect = () => {
    if (!lightbox) return;
    if (lightboxGallery && lightboxGallery.length > 0) {
      lightbox.openLightbox(lightboxGallery, lightboxIndex);
      return;
    }
    lightbox.openLightbox(
      [
        {
          kind: 'svg',
          svgVariant: 'starship',
          shipClass,
          shipId,
          shipName,
          weaponCount,
          shieldRating,
          powerPreset,
          title: resolvedTitle,
          subtitle: resolvedSubtitle,
          accentHex: profile.accentHex,
        },
      ],
      0
    );
  };

  const canInspect = inspectable && Boolean(lightbox);

  const fallbackSvg = (
    <svg
      viewBox="0 0 280 160"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label={`${shipName || shipClass || 'Starship'} ${profile.label}`}
      className="h-full w-full"
    >
      <defs>
        <radialGradient id={`holo-glow-${uid}`} cx="50%" cy="50%" r="55%">
          <stop offset="0%" stopColor={profile.accentHex} stopOpacity="0.22" />
          <stop offset="100%" stopColor="#07090D" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width="280" height="160" fill="#0B0F16" />
      <rect width="280" height="160" fill={`url(#holo-glow-${uid})`} />
      <ellipse
        cx="140"
        cy="80"
        rx={profile.shieldRx}
        ry={profile.shieldRy}
        stroke="#5EC2F2"
        strokeOpacity={shieldOpacity}
        strokeWidth="1.4"
        strokeDasharray="10 6"
      />
      {renderShipHullGeometry(profile.hullKey, profile.accentHex)}
    </svg>
  );

  const artNode = (
    <div
      data-ship-blueprint={profile.hullKey} data-ship-model={model?.id} data-ship-art-mode={!model || !hullArtSrc ? 'fallback' : renderSrc && hullArtSrc===renderSrc ? 'cinematic' : 'technical'} data-lore-status={model?.status??'generic'} title={artStatus}
      className={`relative w-full ${
        compact ? 'h-28 sm:h-24' : expandedInspection ? 'aspect-[3/2] h-auto min-h-[140px]' : 'h-36 sm:h-44'
      } overflow-hidden rounded-xl border border-[var(--dp-border,rgba(203,218,236,0.13))] bg-[var(--dp-surface-alt,#0B0F16)] select-none ${
        canInspect ? '' : className
      }`}
    >
      {hullArtSrc ? (
        <img
          src={hullArtSrc}
          alt={`${shipName || shipClass || 'Starship'} — ${artStatus}`}
          referrerPolicy="no-referrer"
          loading="lazy"
          onError={() => setFailedSrcs(prev => new Set(prev).add(hullArtSrc))}
          className="h-full w-full object-contain object-center transition-transform duration-300 group-hover:scale-[1.03]"
        />
      ) : (
        fallbackSvg
      )}

      {/* Subtle measured contrast scrim & tactical telemetry overlay */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-black/35"
      />
      {!compact && (
        <div className="pointer-events-none absolute inset-x-3 top-2.5 flex items-center justify-between font-mono-tabular text-[10px] tracking-wide text-[#F4F7FB]/90">
          <span className="text-[var(--dp-accent,#E2A138)] font-semibold capitalize">
            {model && hullArtSrc?'MODEL · '+(model.status==='concept'?'CONCEPT':model.status==='legends'?'LEGENDS':'REFERENCE'):profile.hullKey+' class'}
          </span>
          <span>
            SHD {Math.round(shieldRating)}% · WPN {weaponCount}
          </span>
        </div>
      )}
      {!compact && (
        <div className="pointer-events-none absolute inset-x-3 bottom-2 flex items-center justify-between font-mono-tabular text-[10px] text-[#D7E2EE]/85">
          <span className="truncate pr-2">{resolvedTitle}</span>
          <span className="shrink-0 capitalize text-[var(--dp-secondary,#5EC2F2)]">
            {preset}
          </span>
        </div>
      )}
    </div>
  );

  if (canInspect) {
    return (
      <button
        type="button"
        onClick={handleInspect}
        aria-label={`Enlarge starship artwork: ${resolvedTitle}`}
        data-testid="starship-blueprint-inspect-btn"
        className={`group relative block w-full overflow-hidden rounded-xl cursor-zoom-in text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--dp-accent,#E2A138)] ${className}`}
      >
        {artNode}
        <LightboxCueBadge position={compact ? 'top-right' : 'bottom-right'} size={compact ? 'sm' : 'md'} />
      </button>
    );
  }

  return artNode;
};

interface ShipModuleAndGearSvgProps {
  id?: string | null;
  name?: string | null;
  category?: string | null;
  slot?: string | null;
  size?: number;
  className?: string;
}

function renderGearGlyph(key: GearIconKey, accent: string, secondary: string): React.ReactNode {
  switch (key) {
    case 'weapon_bay':
      return (
        <g stroke={accent} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <rect x="10" y="21" width="16" height="10" rx="2" fill={accent} fillOpacity="0.2" />
          <line x1="26" y1="23" x2="40" y2="23" />
          <line x1="26" y1="29" x2="40" y2="29" />
          <circle cx="16" cy="26" r="2" fill={secondary} stroke="none" />
          <path d="M36 16 L42 16 M39 13 L39 19" stroke={secondary} strokeWidth="1.6" />
        </g>
      );

    case 'shield_bay':
      return (
        <g>
          <path
            d="M24 9 L36 14 V24 C36 32 30 37 24 40 C18 37 12 32 12 24 V14 Z"
            fill={accent}
            fillOpacity="0.2"
            stroke={accent}
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <circle cx="24" cy="23" r="4.5" fill={secondary} fillOpacity="0.85" />
        </g>
      );

    case 'blaster':
      return (
        <g stroke={accent} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M11 22 H36 L39 20 V26 L36 25 H22 L19 34 H13 L15 25 H11 Z" fill={accent} fillOpacity="0.2" />
          <line x1="27" y1="18" x2="33" y2="18" stroke={secondary} strokeWidth="1.6" />
        </g>
      );

    case 'lightsaber':
      return (
        <g strokeLinecap="round">
          <line x1="16" y1="36" x2="34" y2="14" stroke={secondary} strokeWidth="3.2" />
          <line x1="13" y1="39" x2="20" y2="31" stroke={accent} strokeWidth="5" />
          <circle cx="19" cy="32" r="1.6" fill="#F8FAFC" />
        </g>
      );

    case 'armor':
      return (
        <g>
          <path
            d="M14 13 H34 L36 24 L24 38 L12 24 Z"
            fill={accent}
            fillOpacity="0.22"
            stroke={accent}
            strokeWidth="2"
          />
          <path d="M15 21 H33 M24 21 V33" stroke={secondary} strokeWidth="2.4" strokeLinecap="round" />
        </g>
      );

    case 'cybernetic':
      return (
        <g stroke={accent} strokeWidth="2" strokeLinecap="round">
          <path d="M14 35 L20 23 L30 17 L36 13" fill="none" />
          <circle cx="20" cy="23" r="4" fill="#0B0F16" />
          <circle cx="30" cy="17" r="3" fill={secondary} stroke="none" />
        </g>
      );

    case 'relic':
      return (
        <g>
          <polygon
            points="24,10 37,24 24,38 11,24"
            fill={accent}
            fillOpacity="0.2"
            stroke={accent}
            strokeWidth="2"
          />
          <circle cx="24" cy="24" r="5" fill={secondary} fillOpacity="0.82" />
        </g>
      );

    case 'estate':
      return (
        <g>
          <polygon points="10,24 24,12 38,24" fill={accent} fillOpacity="0.2" stroke={accent} strokeWidth="2" strokeLinejoin="round" />
          <rect x="14" y="24" width="20" height="14" rx="2" fill={accent} fillOpacity="0.14" stroke={accent} strokeWidth="2" />
          <rect x="21" y="29" width="6" height="9" fill={secondary} fillOpacity="0.7" />
        </g>
      );

    case 'vehicle':
      return (
        <g stroke={accent} strokeWidth="2" strokeLinejoin="round">
          <path d="M10 28 L16 18 H32 L38 28 Z" fill={accent} fillOpacity="0.18" />
          <line x1="8" y1="32" x2="40" y2="32" stroke={secondary} strokeWidth="1.8" strokeLinecap="round" />
        </g>
      );

    case 'droid':
      return (
        <g>
          <path d="M14 26 A10 10 0 0 1 34 26 Z" fill={accent} fillOpacity="0.2" stroke={accent} strokeWidth="2" />
          <rect x="14" y="26" width="20" height="10" rx="2" fill={accent} fillOpacity="0.12" stroke={accent} strokeWidth="2" />
          <circle cx="24" cy="20" r="2.8" fill={secondary} />
        </g>
      );

    case 'gear':
    default:
      return (
        <g>
          <circle cx="24" cy="24" r="11" fill={accent} fillOpacity="0.18" stroke={accent} strokeWidth="2" />
          <circle cx="24" cy="24" r="4" fill={secondary} />
          <path d="M24 9 V13 M24 35 V39 M9 24 H13 M35 24 H39" stroke={secondary} strokeWidth="1.8" strokeLinecap="round" />
        </g>
      );
  }
}

export const ShipModuleAndGearSvg: React.FC<ShipModuleAndGearSvgProps> = ({
  id,
  name,
  category,
  slot,
  size = 36,
  className = '',
}) => {
  const spec = resolveGearIconSpec({ id, name, category, slot });
  const exact = id ? inventoryIllustration(id) : undefined;
  const [failedArt, setFailedArt] = useState<string | null>(null);
  // Only reuse inventory artwork for an exact catalog ID. A missing picture
  // falls back to original display artwork or the safe category glyph.
  if (exact && failedArt !== exact.art) {
    return <img src={exact.art} width={size} height={size} loading="lazy" decoding="async"
      alt={(name || id || 'Equipment') + ' illustration'} data-gear-icon={spec.key} data-equipment-art-id={id}
      className={'shrink-0 rounded-lg object-cover '+className}
      onError={() => setFailedArt(exact.art)} />;
  }
  if (id && hasEquipmentArtwork(id)) return <EquipmentMerchandiseArt id={id} name={name||id}
    size={size} className={className} gearIcon={spec.key}/>;
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label={`${name || id || 'Equipment'} icon`}
      data-gear-icon={spec.key}
      className={`shrink-0 ${className}`}
    >
      <rect
        x="2"
        y="2"
        width="44"
        height="44"
        rx="10"
        fill="#0B0F16"
        stroke={spec.accentHex}
        strokeOpacity="0.4"
        strokeWidth="1.4"
      />
      {renderGearGlyph(spec.key, spec.accentHex, spec.secondaryHex)}
    </svg>
  );
};
