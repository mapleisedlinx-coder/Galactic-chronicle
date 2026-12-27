import React, { useId } from 'react';
import {
  resolveCommodityGlyphSpec,
  resolveCompanionPortraitSpec,
  resolvePetPortraitSpec,
  type CommodityGlyphKey,
  type CompanionPortraitKey,
  type PetPortraitKey,
} from '../engine/visualCatalog';
import { LightboxCueBadge, useOptionalLightbox, type LightboxEntry } from './lightbox/context';

interface CommodityGlyphSvgProps {
  commodityId?: string | null;
  name?: string | null;
  size?: number;
  className?: string;
}

function renderCommodityArtwork(
  key: CommodityGlyphKey,
  accent: string,
  secondary: string
): React.ReactNode {
  switch (key) {
    case 'coaxium_hyperfuel':
      return (
        <g>
          {/* Cryo-Containment Cylinder */}
          <rect x="16" y="10" width="16" height="28" rx="4" fill={accent} fillOpacity="0.16" stroke={accent} strokeWidth="2" />
          <rect x="19.5" y="15" width="9" height="18" rx="2" fill={accent} fillOpacity="0.65" />
          <line x1="14" y1="15" x2="34" y2="15" stroke={secondary} strokeWidth="1.8" />
          <line x1="14" y1="33" x2="34" y2="33" stroke={secondary} strokeWidth="1.8" />
          <circle cx="24" cy="24" r="2.6" fill="#F0F9FF" />
        </g>
      );

    case 'bacta_vials':
      return (
        <g>
          <rect x="15" y="11" width="18" height="26" rx="5" fill={accent} fillOpacity="0.18" stroke={accent} strokeWidth="2" />
          <path d="M24 18 V30 M18 24 H30" stroke="#F0FDFA" strokeWidth="2.6" strokeLinecap="round" />
          <circle cx="20" cy="15" r="1.4" fill={secondary} />
          <circle cx="29" cy="31" r="1.4" fill={secondary} />
        </g>
      );

    case 'tibanna_gas':
      return (
        <g>
          <circle cx="24" cy="25" r="12" fill={accent} fillOpacity="0.18" stroke={accent} strokeWidth="2" />
          <path d="M18 13 H30 M24 9 V13" stroke={secondary} strokeWidth="2.2" strokeLinecap="round" />
          <path d="M17 25 Q24 19 31 25 Q24 31 17 25 Z" fill={secondary} fillOpacity="0.55" />
        </g>
      );

    case 'beskar_ingots':
      return (
        <g>
          {/* Stacked Beskar Bars with Wavy Damascus Grain */}
          <rect x="10" y="14" width="28" height="9" rx="2" fill={accent} fillOpacity="0.22" stroke={accent} strokeWidth="1.8" />
          <rect x="12" y="25" width="24" height="9" rx="2" fill={accent} fillOpacity="0.3" stroke={secondary} strokeWidth="1.8" />
          <path d="M14 18.5 Q19 16 24 18.5 T34 18.5" stroke={secondary} strokeWidth="1.2" fill="none" />
          <path d="M16 29.5 Q21 27 26 29.5 T33 29.5" stroke="#F8FAFC" strokeWidth="1.1" fill="none" />
        </g>
      );

    case 'kyber_shards':
      return (
        <g>
          <polygon
            points="24,8 32,20 28,39 20,39 16,20"
            fill={accent}
            fillOpacity="0.28"
            stroke={accent}
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <polygon points="24,13 28,22 24,35 20,22" fill={secondary} fillOpacity="0.45" />
          <polygon points="33,19 39,25 36,37 31,37" fill={accent} fillOpacity="0.2" stroke={secondary} strokeWidth="1.4" />
        </g>
      );

    case 'ryll_spice':
      return (
        <g>
          <polygon
            points="24,10 38,18 38,32 24,40 10,32 10,18"
            fill={accent}
            fillOpacity="0.16"
            stroke={accent}
            strokeWidth="2"
          />
          <path d="M10 18 L24 26 L38 18 M24 26 V40" stroke={secondary} strokeWidth="1.5" />
          <circle cx="24" cy="18" r="2.8" fill={secondary} />
        </g>
      );

    case 'doonium_plates':
      return (
        <g>
          <path d="M11 16 L24 10 L37 16 V34 L24 40 L11 34 Z" fill={accent} fillOpacity="0.18" stroke={accent} strokeWidth="2" />
          <line x1="16" y1="20" x2="32" y2="20" stroke={secondary} strokeWidth="1.6" />
          <line x1="16" y1="26" x2="32" y2="26" stroke={secondary} strokeWidth="1.6" />
          <line x1="16" y1="32" x2="26" y2="32" stroke={secondary} strokeWidth="1.6" />
        </g>
      );

    case 'aurodium_bullion':
      return (
        <g>
          <polygon points="14,34 19,21 29,21 34,34" fill={accent} fillOpacity="0.34" stroke={accent} strokeWidth="2" />
          <polygon points="18,21 21,13 27,13 30,21" fill={secondary} fillOpacity="0.45" stroke="#FEF3C7" strokeWidth="1.4" />
          <line x1="21" y1="27" x2="27" y2="27" stroke="#FEF3C7" strokeWidth="1.5" />
        </g>
      );

    case 'generic_cargo':
    default:
      return (
        <g>
          <rect x="11" y="13" width="26" height="22" rx="3" fill={accent} fillOpacity="0.18" stroke={accent} strokeWidth="2" />
          <line x1="11" y1="24" x2="37" y2="24" stroke={secondary} strokeWidth="1.6" />
          <line x1="24" y1="13" x2="24" y2="35" stroke={secondary} strokeWidth="1.6" />
        </g>
      );
  }
}

export const CommodityGlyphSvg: React.FC<CommodityGlyphSvgProps> = ({
  commodityId,
  name,
  size = 38,
  className = '',
}) => {
  const spec = resolveCommodityGlyphSpec(commodityId);
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label={`${name || commodityId || 'Galactic commodity'} emblem`}
      data-commodity-glyph={spec.key}
      className={`shrink-0 ${className}`}
    >
      <rect
        x="2"
        y="2"
        width="44"
        height="44"
        rx="10"
        fill="#0B1320"
        stroke={spec.accentHex}
        strokeOpacity="0.4"
        strokeWidth="1.4"
      />
      {renderCommodityArtwork(spec.key, spec.accentHex, spec.secondaryHex)}
    </svg>
  );
};

interface CompanionPortraitSvgProps {
  id?: string | null;
  name?: string | null;
  role?: string | null;
  species?: string | null;
  size?: number;
  className?: string;
  inspectable?: boolean;
  lightboxTitle?: string;
  lightboxSubtitle?: string;
  lightboxGallery?: LightboxEntry[];
  lightboxIndex?: number;
}

function renderCompanionBust(
  key: CompanionPortraitKey,
  accent: string,
  secondary: string
): React.ReactNode {
  switch (key) {
    case 'astromech':
      return (
        <g>
          {/* Astromech Dome & Chassis */}
          <path d="M18 33 A14 14 0 0 1 46 33 Z" fill={accent} fillOpacity="0.22" stroke={accent} strokeWidth="2" />
          <rect x="18" y="33" width="28" height="19" rx="3" fill={accent} fillOpacity="0.14" stroke={accent} strokeWidth="1.8" />
          <rect x="27" y="21" width="10" height="7" rx="1.8" fill="#09111C" stroke={secondary} strokeWidth="1.4" />
          <circle cx="32" cy="24.5" r="2.3" fill={accent} />
          <circle cx="39" cy="27" r="2" fill={secondary} />
          <rect x="24" y="38" width="16" height="3.5" rx="1" fill={accent} fillOpacity="0.55" />
          <rect x="24" y="44" width="16" height="3" rx="1" fill={secondary} fillOpacity="0.45" />
        </g>
      );

    case 'assassin_droid':
      return (
        <g>
          {/* Angular HK-Series Head & Broad Shoulders */}
          <path d="M14 52 L19 40 H45 L50 52" fill={accent} fillOpacity="0.18" stroke={accent} strokeWidth="1.9" />
          <path
            d="M22 18 L32 13 L42 18 L40 35 L32 40 L24 35 Z"
            fill="#140D12"
            stroke={accent}
            strokeWidth="2"
            strokeLinejoin="round"
          />
          {/* Glowing Photoreceptor Eyes */}
          <path d="M25 24 L30 26 L25 27 Z M39 24 L34 26 L39 27 Z" fill={secondary} />
          <line x1="28" y1="33" x2="36" y2="33" stroke={accent} strokeWidth="1.8" />
        </g>
      );

    case 'clone_trooper':
      return (
        <g>
          {/* Armored Pauldrons & Phase-II Helmet */}
          <path d="M13 52 L19 41 H45 L51 52" fill={accent} fillOpacity="0.18" stroke={accent} strokeWidth="2" />
          <path
            d="M20 26 C20 15 44 15 44 26 L43 38 L32 43 L21 38 Z"
            fill="#101826"
            stroke="#E2E8F0"
            strokeWidth="2"
          />
          {/* T-Visor */}
          <path d="M23 26 H41 V29.5 H34 V38 H30 V29.5 H23 Z" fill={accent} />
          <line x1="32" y1="15" x2="32" y2="22" stroke={accent} strokeWidth="2.4" />
        </g>
      );

    case 'twilek_slicer':
      return (
        <g>
          {/* Lekku Head-Tails & Slicer Visor */}
          <path
            d="M22 22 C16 26 14 40 16 52 H22 C21 43 22 36 24 34 M42 22 C48 26 50 40 48 52 H42 C43 43 42 36 40 34"
            fill={accent}
            fillOpacity="0.22"
            stroke={accent}
            strokeWidth="1.8"
          />
          <ellipse cx="32" cy="26" rx="10" ry="12" fill="#0D1922" stroke={accent} strokeWidth="1.9" />
          {/* Cybernetic Slicer Eyepiece */}
          <rect x="22" y="22" width="20" height="5.5" rx="2.5" fill={secondary} fillOpacity="0.55" stroke={secondary} strokeWidth="1.3" />
          <circle cx="37" cy="24.7" r="1.5" fill="#F8FAFC" />
          <path d="M20 52 L24 41 H40 L44 52" fill={accent} fillOpacity="0.16" stroke={accent} strokeWidth="1.7" />
        </g>
      );

    case 'mandalorian_armorer':
      return (
        <g>
          {/* Fur Mantle & Horned Beskar Helm */}
          <path d="M12 52 L19 40 H45 L52 52" fill={accent} fillOpacity="0.2" stroke={accent} strokeWidth="2" />
          <path d="M21 18 L18 11 L25 16 M43 18 L46 11 L39 16" stroke={accent} strokeWidth="2" strokeLinejoin="round" />
          <path
            d="M20 26 C20 15 44 15 44 26 L43 39 L32 43 L21 39 Z"
            fill="#1B1610"
            stroke={accent}
            strokeWidth="2"
          />
          <path d="M23 26 H41 L39 29.5 H34 V38.5 H30 V29.5 H25 Z" fill={secondary} />
        </g>
      );

    case 'force_exile':
      return (
        <g>
          {/* Hooded Robe Silhouette & Luminous Eyes */}
          <path
            d="M14 52 L19 36 C19 18 24 12 32 12 C40 12 45 18 45 36 L50 52 Z"
            fill={accent}
            fillOpacity="0.16"
            stroke={accent}
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <ellipse cx="32" cy="27" rx="8.5" ry="10.5" fill="#09121E" stroke={secondary} strokeWidth="1.3" />
          <circle cx="28.5" cy="26" r="1.6" fill={accent} />
          <circle cx="35.5" cy="26" r="1.6" fill={accent} />
          <path d="M29 31.5 Q32 33.5 35 31.5" stroke={secondary} strokeWidth="1.3" fill="none" />
        </g>
      );

    case 'protocol_droid':
      return (
        <g>
          <path d="M16 52 L21 41 H43 L48 52" fill={accent} fillOpacity="0.18" stroke={accent} strokeWidth="1.9" />
          <ellipse cx="32" cy="26" rx="10" ry="13" fill="#1C1910" stroke={accent} strokeWidth="2" />
          <circle cx="27.5" cy="24" r="2.6" fill={accent} />
          <circle cx="36.5" cy="24" r="2.6" fill={accent} />
          <rect x="28" y="32" width="8" height="2.4" rx="1" fill={secondary} />
        </g>
      );

    case 'officer':
      return (
        <g>
          <path d="M15 52 L21 40 H43 L49 52" fill={accent} fillOpacity="0.18" stroke={accent} strokeWidth="1.9" />
          {/* Officer Kepi Cap */}
          <path d="M21 20 L32 14 L43 20 L41 24 H23 Z" fill={accent} fillOpacity="0.45" stroke={accent} strokeWidth="1.6" />
          <ellipse cx="32" cy="29" rx="9" ry="9.5" fill="#0E1726" stroke={secondary} strokeWidth="1.6" />
          <rect x="22" y="43" width="8" height="4" rx="1" fill={secondary} />
        </g>
      );

    case 'smuggler':
    default:
      return (
        <g>
          {/* Jacket Collar & Headset */}
          <path d="M14 52 L20 39 H44 L50 52" fill={accent} fillOpacity="0.18" stroke={accent} strokeWidth="1.9" />
          <path d="M23 39 L32 46 L41 39" stroke={secondary} strokeWidth="1.8" fill="none" />
          <ellipse cx="32" cy="26" rx="9.5" ry="11" fill="#101824" stroke={accent} strokeWidth="1.9" />
          <path d="M22 24 C22 14 42 14 42 24" stroke={secondary} strokeWidth="2.2" fill="none" />
          <circle cx="28.5" cy="26" r="1.6" fill={accent} />
          <circle cx="35.5" cy="26" r="1.6" fill={accent} />
        </g>
      );
  }
}

export const CompanionPortraitSvg: React.FC<CompanionPortraitSvgProps> = ({
  id,
  name,
  role,
  species,
  size = 48,
  className = '',
  inspectable = true,
  lightboxTitle,
  lightboxSubtitle,
  lightboxGallery,
  lightboxIndex = 0,
}) => {
  const uid = useId().replace(/:/g, '');
  const spec = resolveCompanionPortraitSpec({ id, name, role, species });
  const lightbox = useOptionalLightbox();
  const canInspect = inspectable && Boolean(lightbox);
  const resolvedTitle = lightboxTitle ?? name ?? spec.archetypeTag;
  const resolvedSubtitle =
    lightboxSubtitle ??
    [role, species].filter(Boolean).join(' · ') ??
    spec.archetypeTag;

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
          svgVariant: 'companion',
          id,
          name,
          role,
          species,
          title: resolvedTitle,
          subtitle: resolvedSubtitle || undefined,
          accentHex: spec.accentHex,
        },
      ],
      0
    );
  };

  const svgNode = (
    <svg
      width={canInspect ? undefined : size}
      height={canInspect ? undefined : size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label={`${name || spec.archetypeTag} holographic portrait`}
      data-companion-portrait={spec.key}
      className={canInspect ? 'w-full h-full block' : `shrink-0 ${className}`}
    >
      <defs>
        <radialGradient id={`cp-bg-${uid}`} cx="50%" cy="35%" r="65%">
          <stop offset="0%" stopColor={spec.accentHex} stopOpacity="0.24" />
          <stop offset="70%" stopColor="#0B1320" stopOpacity="0.96" />
          <stop offset="100%" stopColor="#070C14" stopOpacity="1" />
        </radialGradient>
      </defs>
      <rect
        x="2"
        y="2"
        width="60"
        height="60"
        rx="12"
        fill={`url(#cp-bg-${uid})`}
        stroke={spec.accentHex}
        strokeOpacity="0.45"
        strokeWidth="1.5"
      />
      {/* Subtle Hologram Scanlines */}
      <line x1="6" y1="16" x2="58" y2="16" stroke={spec.accentHex} strokeOpacity="0.09" />
      <line x1="6" y1="32" x2="58" y2="32" stroke={spec.accentHex} strokeOpacity="0.09" />
      <line x1="6" y1="48" x2="58" y2="48" stroke={spec.accentHex} strokeOpacity="0.09" />
      {renderCompanionBust(spec.key, spec.accentHex, spec.secondaryHex)}
    </svg>
  );

  if (canInspect) {
    return (
      <button
        type="button"
        onClick={handleInspect}
        aria-label={`Enlarge companion portrait: ${resolvedTitle}`}
        data-testid="companion-portrait-inspect-btn"
        style={{ width: size, height: size }}
        className={`group relative shrink-0 rounded-xl cursor-zoom-in focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E0A43E] ${className}`}
      >
        {svgNode}
        <LightboxCueBadge position="bottom-right" size="sm" />
      </button>
    );
  }

  return svgNode;
};

interface PetCreaturePortraitSvgProps {
  id?: string | null;
  name?: string | null;
  species?: string | null;
  size?: number;
  className?: string;
  inspectable?: boolean;
  lightboxTitle?: string;
  lightboxSubtitle?: string;
  lightboxGallery?: LightboxEntry[];
  lightboxIndex?: number;
}

function renderPetArtwork(key: PetPortraitKey, accent: string, secondary: string): React.ReactNode {
  switch (key) {
    case 'feline':
      return (
        <g>
          {/* Loth-Cat Ears & Whiskered Face */}
          <path d="M18 24 L15 11 L26 18 H38 L49 11 L46 24 C49 34 43 46 32 48 C21 46 15 34 18 24 Z" fill={accent} fillOpacity="0.2" stroke={accent} strokeWidth="2" strokeLinejoin="round" />
          <circle cx="25.5" cy="29" r="2.6" fill={secondary} />
          <circle cx="38.5" cy="29" r="2.6" fill={secondary} />
          <polygon points="32,33 35,36 29,36" fill={accent} />
          <path d="M13 33 H20 M14 37 H21 M44 33 H51 M43 37 H50" stroke={accent} strokeOpacity="0.7" strokeWidth="1.4" strokeLinecap="round" />
        </g>
      );

    case 'avian':
      return (
        <g>
          {/* Convor / Porg Owl Silhouette */}
          <ellipse cx="32" cy="34" rx="14" ry="15" fill={accent} fillOpacity="0.18" stroke={accent} strokeWidth="2" />
          <path d="M17 27 C12 31 12 39 19 42 M47 27 C52 31 52 39 45 42" stroke={secondary} strokeWidth="2" fill="none" strokeLinecap="round" />
          <circle cx="26" cy="28" r="3.4" fill="#0A1320" stroke={secondary} strokeWidth="1.5" />
          <circle cx="38" cy="28" r="3.4" fill="#0A1320" stroke={secondary} strokeWidth="1.5" />
          <circle cx="26" cy="28" r="1.4" fill="#F8FAFC" />
          <circle cx="38" cy="28" r="1.4" fill="#F8FAFC" />
          <polygon points="32,31 35,35 29,35" fill={secondary} />
        </g>
      );

    case 'droid':
      return (
        <g>
          {/* BD-Unit Bipedal Companion Droid */}
          <rect x="17" y="16" width="30" height="16" rx="5" fill={accent} fillOpacity="0.22" stroke={accent} strokeWidth="2" />
          <circle cx="26" cy="24" r="4.5" fill="#09111C" stroke={secondary} strokeWidth="1.6" />
          <circle cx="26" cy="24" r="2" fill={accent} />
          <circle cx="39" cy="24" r="2.4" fill={secondary} />
          <line x1="25" y1="32" x2="22" y2="48" stroke={accent} strokeWidth="2.4" strokeLinecap="round" />
          <line x1="39" y1="32" x2="42" y2="48" stroke={accent} strokeWidth="2.4" strokeLinecap="round" />
          <line x1="42" y1="16" x2="45" y2="10" stroke={secondary} strokeWidth="1.8" strokeLinecap="round" />
        </g>
      );

    case 'reptavian':
    case 'reptilian':
      return (
        <g>
          {/* Crested Reptilian / Varactyl */}
          <path d="M18 46 C18 28 24 18 35 17 C44 17 49 23 47 30 L38 33 L42 46 Z" fill={accent} fillOpacity="0.2" stroke={accent} strokeWidth="2" strokeLinejoin="round" />
          <path d="M26 17 L21 10 L30 15 L31 9 L36 16" stroke={secondary} strokeWidth="1.8" fill="none" strokeLinecap="round" />
          <circle cx="38" cy="24" r="2.3" fill={secondary} />
        </g>
      );

    case 'burrower':
      return (
        <g>
          {/* Vulptex Crystal Fox */}
          <path d="M17 26 L16 12 L27 19 H37 L48 12 L47 26 L32 47 Z" fill={accent} fillOpacity="0.2" stroke={accent} strokeWidth="2" strokeLinejoin="round" />
          <path d="M24 27 L32 39 L40 27" stroke={secondary} strokeWidth="1.4" fill="none" />
          <circle cx="26" cy="27" r="2" fill="#F8FAFC" />
          <circle cx="38" cy="27" r="2" fill="#F8FAFC" />
        </g>
      );

    case 'mammal':
    default:
      return (
        <g>
          <circle cx="32" cy="33" r="15" fill={accent} fillOpacity="0.18" stroke={accent} strokeWidth="2" />
          <circle cx="20" cy="19" r="5" fill={accent} fillOpacity="0.22" stroke={accent} strokeWidth="1.8" />
          <circle cx="44" cy="19" r="5" fill={accent} fillOpacity="0.22" stroke={accent} strokeWidth="1.8" />
          <circle cx="26.5" cy="31" r="2.2" fill={secondary} />
          <circle cx="37.5" cy="31" r="2.2" fill={secondary} />
          <ellipse cx="32" cy="36.5" rx="3.5" ry="2.2" fill={accent} />
        </g>
      );
  }
}

export const PetCreaturePortraitSvg: React.FC<PetCreaturePortraitSvgProps> = ({
  id,
  name,
  species,
  size = 44,
  className = '',
  inspectable = true,
  lightboxTitle,
  lightboxSubtitle,
  lightboxGallery,
  lightboxIndex = 0,
}) => {
  const spec = resolvePetPortraitSpec({ id, name, species });
  const lightbox = useOptionalLightbox();
  const canInspect = inspectable && Boolean(lightbox);
  const resolvedTitle = lightboxTitle ?? name ?? species ?? 'Companion Creature';
  const resolvedSubtitle = lightboxSubtitle ?? species ?? undefined;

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
          svgVariant: 'creature',
          id,
          name,
          species,
          title: resolvedTitle,
          subtitle: resolvedSubtitle,
          accentHex: spec.accentHex,
        },
      ],
      0
    );
  };

  const svgNode = (
    <svg
      width={canInspect ? undefined : size}
      height={canInspect ? undefined : size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label={`${name || species || 'Creature'} portrait`}
      data-pet-portrait={spec.key}
      className={canInspect ? 'w-full h-full block' : `shrink-0 ${className}`}
    >
      <rect
        x="2"
        y="2"
        width="60"
        height="60"
        rx="12"
        fill="#0B1320"
        stroke={spec.accentHex}
        strokeOpacity="0.42"
        strokeWidth="1.5"
      />
      {renderPetArtwork(spec.key, spec.accentHex, spec.secondaryHex)}
    </svg>
  );

  if (canInspect) {
    return (
      <button
        type="button"
        onClick={handleInspect}
        aria-label={`Enlarge creature portrait: ${resolvedTitle}`}
        data-testid="creature-portrait-inspect-btn"
        style={{ width: size, height: size }}
        className={`group relative shrink-0 rounded-xl cursor-zoom-in focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E0A43E] ${className}`}
      >
        {svgNode}
        <LightboxCueBadge position="bottom-right" size="sm" />
      </button>
    );
  }

  return svgNode;
};
