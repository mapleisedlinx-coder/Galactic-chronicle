import React, { useId } from 'react';
import {
  resolveGearIconSpec,
  resolveShipBlueprintProfile,
  type GearIconKey,
  type ShipHullClassKey,
} from '../engine/visualCatalog';
import { LightboxCueBadge, useOptionalLightbox, type LightboxEntry } from './ImageLightbox';

interface StarshipBlueprintSvgProps {
  shipClass?: string | null;
  shipName?: string | null;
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
          {/* Fuselage Nose */}
          <path d="M58 72 L116 69 L224 76 L230 80 L224 84 L116 91 L58 88 Z" />
          {/* S-Foil Wings */}
          <path d="M98 70 L78 32 L56 32 L72 70 Z" />
          <path d="M98 90 L78 128 L56 128 L72 90 Z" />
          {/* Wingtip Laser Barrels */}
          <line x1="64" y1="32" x2="108" y2="32" strokeWidth="1.9" />
          <line x1="64" y1="128" x2="108" y2="128" strokeWidth="1.9" />
          {/* Cockpit & Astromech Socket */}
          <ellipse cx="136" cy="80" rx="18" ry="6.2" fill="#0B1624" strokeWidth="1.3" />
          <circle cx="107" cy="80" r="4.5" fill={stroke} fillOpacity="0.35" strokeWidth="1.2" />
        </g>
      );

    case 'interceptor':
      return (
        <g stroke={stroke} strokeWidth="1.7" fill={stroke} fillOpacity="0.11" strokeLinejoin="round">
          {/* Sleek Dagger Wings */}
          <path d="M74 68 L112 36 L204 42 L152 67 Z" />
          <path d="M74 92 L112 124 L204 118 L152 93 Z" />
          {/* Central Pod & Twin Struts */}
          <path d="M64 70 L166 71 L194 80 L166 89 L64 90 Z" />
          <circle cx="118" cy="80" r="10.5" fill="#0A1422" strokeWidth="1.4" />
          <line x1="118" y1="69.5" x2="118" y2="90.5" strokeOpacity="0.55" strokeWidth="1" />
          <line x1="107.5" y1="80" x2="128.5" y2="80" strokeOpacity="0.55" strokeWidth="1" />
        </g>
      );

    case 'freighter':
      return (
        <g stroke={stroke} strokeWidth="1.7" fill={stroke} fillOpacity="0.11" strokeLinejoin="round">
          {/* Saucer Core + Forward Mandibles */}
          <path d="M132 34 A46 46 0 1 0 132 126 L160 120 L216 98 L216 86 L166 84 L166 76 L216 74 L216 62 L160 40 Z" />
          {/* Starboard Cockpit Corridor */}
          <path d="M148 112 L192 120 L198 112 L154 102 Z" />
          <circle cx="195" cy="116" r="5" fill="#0B1624" strokeWidth="1.3" />
          {/* Dorsal Turret Ring & Sensor Dish */}
          <circle cx="128" cy="80" r="14" fill="#0A1524" strokeDasharray="3 2" strokeWidth="1.2" />
          <circle cx="128" cy="80" r="5" fill={stroke} fillOpacity="0.3" />
          <ellipse cx="152" cy="54" rx="7" ry="4.5" fill="none" strokeWidth="1.2" />
        </g>
      );

    case 'gunship':
      return (
        <g stroke={stroke} strokeWidth="1.7" fill={stroke} fillOpacity="0.12" strokeLinejoin="round">
          {/* Heavy Armored Hull */}
          <path d="M58 60 L118 46 L192 54 L220 72 L220 88 L192 106 L118 114 L58 100 Z" />
          {/* Twin Stabilizer Fins */}
          <path d="M70 57 L54 34 L94 46 Z" />
          <path d="M70 103 L54 126 L94 114 Z" />
          {/* Armored Cockpit & Twin Nacelles */}
          <path d="M146 66 L194 72 L194 88 L146 94 Z" fill="#0A1524" strokeWidth="1.3" />
          <rect x="64" y="48" width="38" height="12" rx="3" fill={stroke} fillOpacity="0.2" />
          <rect x="64" y="100" width="38" height="12" rx="3" fill={stroke} fillOpacity="0.2" />
        </g>
      );

    case 'yacht':
      return (
        <g stroke={stroke} strokeWidth="1.7" fill={stroke} fillOpacity="0.11" strokeLinejoin="round">
          {/* Sweeping Nubian Crescent Wing */}
          <path d="M54 80 C84 54 144 46 226 80 C144 114 84 106 54 80 Z" />
          <path d="M72 64 C104 42 132 34 156 38 C132 48 112 58 96 68 Z" />
          <path d="M72 96 C104 118 132 126 156 122 C132 112 112 102 96 92 Z" />
          <ellipse cx="150" cy="80" rx="28" ry="8" fill="#0B1624" strokeWidth="1.2" />
        </g>
      );

    case 'corvette':
      return (
        <g stroke={stroke} strokeWidth="1.7" fill={stroke} fillOpacity="0.11" strokeLinejoin="round">
          {/* Blockade Runner Spine & Hammerhead Bow */}
          <path d="M46 58 L74 58 L84 68 L192 68 L200 56 L228 60 L232 80 L228 100 L200 104 L192 92 L84 92 L74 102 L46 102 Z" />
          {/* Escape Pod Bays & Bridge */}
          <rect x="122" y="62" width="36" height="36" rx="4" fill="#0A1524" strokeWidth="1.3" />
          <line x1="90" y1="80" x2="196" y2="80" strokeOpacity="0.45" strokeDasharray="4 3" strokeWidth="1.1" />
        </g>
      );

    case 'capital':
      return (
        <g stroke={stroke} strokeWidth="1.7" fill={stroke} fillOpacity="0.12" strokeLinejoin="round">
          {/* Wedge Capital Cruiser Hull */}
          <path d="M44 42 L236 80 L44 118 L54 80 Z" />
          {/* Stepped Superstructure Deck */}
          <path d="M62 56 L174 80 L62 104 Z" fill="#0A1524" strokeWidth="1.2" />
          {/* Command Bridge Tower */}
          <rect x="66" y="69" width="22" height="22" rx="2" fill={stroke} fillOpacity="0.25" />
          <circle cx="72" cy="73" r="2.8" fill={stroke} fillOpacity="0.7" />
          <circle cx="72" cy="87" r="2.8" fill={stroke} fillOpacity="0.7" />
          {/* Hangar Trench Line */}
          <line x1="92" y1="80" x2="220" y2="80" strokeOpacity="0.55" strokeWidth="1.1" />
        </g>
      );

    case 'repulsor':
    default:
      return (
        <g stroke={stroke} strokeWidth="1.7" fill={stroke} fillOpacity="0.11" strokeLinejoin="round">
          <path d="M68 62 L188 64 C210 66 220 72 220 80 C220 88 210 94 188 96 L68 98 Z" />
          <rect x="114" y="68" width="46" height="24" rx="8" fill="#0A1524" strokeWidth="1.3" />
          <rect x="60" y="54" width="30" height="10" rx="4" />
          <rect x="60" y="96" width="30" height="10" rx="4" />
        </g>
      );
  }
}

export const StarshipBlueprintSvg: React.FC<StarshipBlueprintSvgProps> = ({
  shipClass,
  shipName,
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
  const profile = resolveShipBlueprintProfile(shipClass, shipName);
  const preset = (powerPreset ?? 'balanced').toLowerCase();
  const lightbox = useOptionalLightbox();

  const shieldBoost = preset.includes('shield') ? 1.25 : preset.includes('weapon') ? 0.78 : 1;
  const weaponBoost = preset.includes('weapon') ? 1.28 : 1;
  const engineBoost = preset.includes('engine') ? 1.3 : 1;

  const shieldOpacity = Math.min(0.88, Math.max(0.22, (shieldRating / 110) * shieldBoost));
  const activeHardpoints = Math.min(profile.hardpoints.length, Math.max(1, weaponCount));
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

  const svgNode = (
    <svg
      viewBox="0 0 280 160"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label={`${shipName || shipClass || 'Starship'} ${profile.label}`}
      data-ship-blueprint={profile.hullKey}
      className={`w-full ${compact ? 'h-20' : 'h-36 sm:h-44'} select-none ${canInspect ? '' : className}`}
    >
      <defs>
        <pattern id={`grid-${uid}`} width="16" height="16" patternUnits="userSpaceOnUse">
          <path d="M 16 0 L 0 0 0 16" fill="none" stroke={profile.accentHex} strokeOpacity="0.11" strokeWidth="0.7" />
        </pattern>
        <radialGradient id={`holo-glow-${uid}`} cx="50%" cy="50%" r="55%">
          <stop offset="0%" stopColor={profile.accentHex} stopOpacity="0.22" />
          <stop offset="70%" stopColor="#0A1320" stopOpacity="0.06" />
          <stop offset="100%" stopColor="#060B12" stopOpacity="0" />
        </radialGradient>
      </defs>

      {/* Holographic Grid Canvas */}
      <rect x="1" y="1" width="278" height="158" rx="10" fill="#070E18" stroke={profile.accentHex} strokeOpacity="0.26" />
      <rect x="2" y="2" width="276" height="156" rx="9" fill={`url(#grid-${uid})`} />
      <rect x="2" y="2" width="276" height="156" rx="9" fill={`url(#holo-glow-${uid})`} />

      {/* Centerline Crosshair */}
      <line x1="16" y1="80" x2="264" y2="80" stroke={profile.accentHex} strokeOpacity="0.18" strokeDasharray="4 4" />
      <line x1="140" y1="14" x2="140" y2="146" stroke={profile.accentHex} strokeOpacity="0.14" strokeDasharray="3 4" />

      {/* Corner Telemetry Brackets */}
      {!compact && (
        <path
          d="M12 22 L12 12 L22 12 M258 12 L268 12 L268 22 M12 138 L12 148 L22 148 M258 148 L268 148 L268 138"
          stroke={profile.accentHex}
          strokeOpacity="0.65"
          strokeWidth="1.4"
          strokeLinecap="round"
        />
      )}

      {/* Concentric Deflector Shield Arcs */}
      <ellipse
        cx="140"
        cy="80"
        rx={profile.shieldRx}
        ry={profile.shieldRy}
        stroke="#56CCF2"
        strokeOpacity={shieldOpacity}
        strokeWidth={preset.includes('shield') ? '2.2' : '1.4'}
        strokeDasharray="10 6"
        className="transition-opacity duration-200"
      />
      {shieldRating >= 60 && (
        <ellipse
          cx="140"
          cy="80"
          rx={profile.shieldRx - 7}
          ry={profile.shieldRy - 5}
          stroke="#7DD3FC"
          strokeOpacity={shieldOpacity * 0.55}
          strokeWidth="0.9"
          strokeDasharray="4 5"
        />
      )}

      {/* Sublight Engine Ion Exhaust Plumes */}
      {profile.engineNodes.map((node, i) => (
        <g key={i}>
          <ellipse
            cx={node.x - 10 * engineBoost}
            cy={node.y}
            rx={11 * engineBoost}
            ry={3.8}
            fill="#56CCF2"
            fillOpacity={preset.includes('engine') ? '0.45' : '0.26'}
          />
          <circle cx={node.x} cy={node.y} r="3" fill="#BAE6FD" />
        </g>
      ))}

      {/* Vessel Hull Blueprint Vector */}
      {renderShipHullGeometry(profile.hullKey, profile.accentHex)}

      {/* Weapon Bay Hardpoint Callouts */}
      {profile.hardpoints.map((hp, idx) => {
        const armed = idx < activeHardpoints || weaponCount > 0;
        const radius = armed ? 4.2 * Math.min(1.2, weaponBoost) : 2.8;
        return (
          <g key={hp.label}>
            {armed && (
              <circle
                cx={hp.x}
                cy={hp.y}
                r={radius + 3.5}
                stroke={preset.includes('weapon') ? '#F43F5E' : '#F59E0B'}
                strokeOpacity="0.55"
                strokeWidth="1"
              />
            )}
            <circle
              cx={hp.x}
              cy={hp.y}
              r={radius}
              fill={armed ? (preset.includes('weapon') ? '#F43F5E' : '#F59E0B') : '#475569'}
            />
          </g>
        );
      })}

      {/* Minimal HUD Footer Readout */}
      {!compact && (
        <g fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace" fontSize="8.5" fill={profile.accentHex} fillOpacity="0.82">
          <text x="18" y="24">{profile.hullKey.toUpperCase()} CLASS</text>
          <text x="262" y="24" textAnchor="end">
            SHD {Math.round(shieldRating)}% · WPN {weaponCount}
          </text>
          <text x="18" y="144" fillOpacity="0.65">
            PWR: {preset.toUpperCase()}
          </text>
        </g>
      )}
    </svg>
  );

  if (canInspect) {
    return (
      <button
        type="button"
        onClick={handleInspect}
        aria-label={`Enlarge starship blueprint: ${resolvedTitle}`}
        data-testid="starship-blueprint-inspect-btn"
        className={`group relative block w-full overflow-hidden rounded-xl cursor-zoom-in text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E0A43E] ${className}`}
      >
        {svgNode}
        <LightboxCueBadge position={compact ? 'top-right' : 'bottom-right'} size={compact ? 'sm' : 'md'} />
      </button>
    );
  }

  return svgNode;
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
            d="M24 9 L38 14 V25 C38 33 32 38 24 41 C16 38 10 33 10 25 V14 Z"
            fill={accent}
            fillOpacity="0.18"
            stroke={accent}
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <circle cx="24" cy="24" r="6" stroke={secondary} strokeWidth="1.6" strokeDasharray="3 2" fill="none" />
          <circle cx="24" cy="24" r="2.2" fill={secondary} />
        </g>
      );

    case 'lightsaber':
      return (
        <g strokeLinecap="round">
          <line x1="20" y1="28" x2="39" y2="9" stroke={accent} strokeWidth="4.4" strokeOpacity="0.65" />
          <line x1="20" y1="28" x2="39" y2="9" stroke="#F0F9FF" strokeWidth="1.8" />
          <line x1="10" y1="38" x2="21" y2="27" stroke="#CBD5E1" strokeWidth="4.2" />
          <line x1="14" y1="34" x2="17" y2="31" stroke={secondary} strokeWidth="2.5" />
        </g>
      );

    case 'blaster':
      return (
        <g stroke={accent} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round">
          <path d="M9 21 H34 V26 H23 L19 36 H13 L16 26 H9 Z" fill={accent} fillOpacity="0.18" />
          <line x1="34" y1="23.5" x2="41" y2="23.5" stroke={secondary} strokeWidth="2.4" />
          <rect x="17" y="16" width="11" height="4" rx="1" fill={secondary} fillOpacity="0.35" />
        </g>
      );

    case 'armor':
      return (
        <g>
          <path
            d="M15 11 L24 14 L33 11 L39 18 L35 23 L35 38 H13 V23 L9 18 Z"
            fill={accent}
            fillOpacity="0.18"
            stroke={accent}
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <path d="M18 22 H30 M24 22 V35" stroke={secondary} strokeWidth="1.8" />
        </g>
      );

    case 'cybernetic':
      return (
        <g stroke={accent} strokeWidth="1.9" strokeLinecap="round">
          <rect x="14" y="14" width="20" height="20" rx="4" fill={accent} fillOpacity="0.16" />
          <circle cx="24" cy="24" r="4.5" fill={secondary} fillOpacity="0.35" />
          <path d="M24 8 V14 M24 34 V40 M8 24 H14 M34 24 H40 M13 13 L16 16 M32 32 L35 35" />
        </g>
      );

    case 'relic':
      return (
        <g>
          {/* Holocron Cube/Pyramid */}
          <polygon
            points="24,8 39,34 9,34"
            fill={accent}
            fillOpacity="0.18"
            stroke={accent}
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <polygon points="24,16 31,29 17,29" fill="none" stroke={secondary} strokeWidth="1.4" />
          <circle cx="24" cy="25" r="2.6" fill={secondary} />
        </g>
      );

    case 'estate':
      return (
        <g stroke={accent} strokeWidth="1.9" strokeLinejoin="round">
          <path d="M10 38 V21 L24 11 L38 21 V38 Z" fill={accent} fillOpacity="0.16" />
          <rect x="20" y="27" width="8" height="11" fill={secondary} fillOpacity="0.35" />
          <line x1="16" y1="21" x2="32" y2="21" stroke={secondary} strokeWidth="1.4" />
        </g>
      );

    case 'droid':
      return (
        <g stroke={accent} strokeWidth="1.9">
          <path d="M14 23 A10 10 0 0 1 34 23 Z" fill={accent} fillOpacity="0.22" />
          <rect x="14" y="23" width="20" height="14" rx="2" fill={accent} fillOpacity="0.12" />
          <circle cx="24" cy="18" r="2.6" fill={secondary} />
          <line x1="18" y1="29" x2="30" y2="29" stroke={secondary} strokeWidth="1.5" />
        </g>
      );

    case 'vehicle':
      return (
        <g stroke={accent} strokeWidth="1.9" strokeLinejoin="round">
          <path d="M9 28 L17 19 H32 L40 28 H9 Z" fill={accent} fillOpacity="0.18" />
          <line x1="12" y1="33" x2="36" y2="33" stroke={secondary} strokeWidth="2.2" strokeLinecap="round" />
        </g>
      );

    case 'gear':
    default:
      return (
        <g stroke={accent} strokeWidth="1.9">
          <rect x="11" y="14" width="26" height="22" rx="4" fill={accent} fillOpacity="0.15" />
          <path d="M18 14 V11 H30 V14" fill="none" />
          <line x1="11" y1="24" x2="37" y2="24" stroke={secondary} strokeWidth="1.5" />
          <rect x="21" y="21" width="6" height="6" rx="1" fill={secondary} />
        </g>
      );
  }
}

export const ShipModuleAndGearSvg: React.FC<ShipModuleAndGearSvgProps> = ({
  id,
  name,
  category,
  slot,
  size = 30,
  className = '',
}) => {
  const spec = resolveGearIconSpec({ id, name, category, slot });
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label={`${name || category || spec.key} schematic icon`}
      data-gear-icon={spec.key}
      className={`shrink-0 ${className}`}
    >
      <rect
        x="2"
        y="2"
        width="44"
        height="44"
        rx="10"
        fill="#0A121E"
        stroke={spec.accentHex}
        strokeOpacity="0.38"
        strokeWidth="1.4"
      />
      {renderGearGlyph(spec.key, spec.accentHex, spec.secondaryHex)}
    </svg>
  );
};
