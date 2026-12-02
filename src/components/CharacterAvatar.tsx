import React, { useId, useMemo } from 'react';
import {
  type AvatarStatusBadge,
  deriveCharacterVisual,
  type CharacterVisualInput,
} from '../engine/characterVisual';

export type CharacterAvatarSize = 'sm' | 'md' | 'lg';

interface CharacterAvatarProps extends CharacterVisualInput {
  size?: CharacterAvatarSize;
  className?: string;
  dataTestId?: string;
}

const SIZE_CLASSES: Record<CharacterAvatarSize, string> = {
  sm: 'w-8 h-8 rounded-lg',
  md: 'w-11 h-11 rounded-xl',
  lg: 'w-14 h-14 rounded-xl',
};

const BADGE_SIZE_CLASSES: Record<CharacterAvatarSize, string> = {
  sm: 'w-3.5 h-3.5',
  md: 'w-4 h-4',
  lg: 'w-4.5 h-4.5',
};

const BADGE_POSITION_CLASSES: Record<AvatarStatusBadge['position'], string> = {
  'top-right': '-top-1 -right-1',
  'bottom-right': '-bottom-1 -right-1',
  'bottom-left': '-bottom-1 -left-1',
  'top-left': '-top-1 -left-1',
};

const StatusBadgeGlyph: React.FC<{ badge: AvatarStatusBadge }> = ({ badge }) => {
  if (badge.kind === 'force_star') {
    return (
      <svg viewBox="0 0 16 16" fill="none" className="w-2.5 h-2.5" aria-hidden="true">
        <path
          d="M8 1L9.75 6.25L15 8L9.75 9.75L8 15L6.25 9.75L1 8L6.25 6.25L8 1Z"
          fill={badge.accentColor}
        />
        <circle cx="8" cy="8" r="1.4" fill="#FFFFFF" />
      </svg>
    );
  }
  if (badge.kind === 'wanted_poster') {
    return (
      <svg viewBox="0 0 16 16" fill="none" className="w-2.5 h-2.5" aria-hidden="true">
        {/* Holo-Wanted Poster frame with bounty skull/target */}
        <rect
          x="2.5"
          y="1.5"
          width="11"
          height="13"
          rx="1.5"
          stroke={badge.accentColor}
          strokeWidth="1.4"
          fill="none"
        />
        <circle cx="8" cy="6.2" r="2.1" fill={badge.accentColor} />
        <line x1="4.8" y1="10.4" x2="11.2" y2="10.4" stroke={badge.accentColor} strokeWidth="1.3" strokeLinecap="round" />
        <line x1="5.5" y1="12.4" x2="10.5" y2="12.4" stroke={badge.accentColor} strokeWidth="1.2" strokeLinecap="round" />
      </svg>
    );
  }
  if (badge.kind === 'career_medal') {
    return (
      <svg viewBox="0 0 16 16" fill="none" className="w-2.5 h-2.5" aria-hidden="true">
        {/* Service Ribbon + Star Medal */}
        <path d="M5 1.8H11L9.6 6.2H6.4L5 1.8Z" fill="#38BDF8" />
        <circle cx="8" cy="10.2" r="3.8" fill={badge.accentColor} />
        <path
          d="M8 7.5L8.75 9.3L10.6 9.45L9.2 10.65L9.65 12.45L8 11.45L6.35 12.45L6.8 10.65L5.4 9.45L7.25 9.3L8 7.5Z"
          fill="#1F1608"
        />
      </svg>
    );
  }
  // active_injury
  return (
    <svg viewBox="0 0 16 16" fill="none" className="w-2.5 h-2.5" aria-hidden="true">
      <path d="M6.4 2.5H9.6V6.4H13.5V9.6H9.6V13.5H6.4V9.6H2.5V6.4H6.4V2.5Z" fill={badge.accentColor} />
    </svg>
  );
};

export const CharacterAvatar: React.FC<CharacterAvatarProps> = ({
  name,
  speciesId,
  factionId,
  age,
  forceSensitive,
  forceAlignment,
  forceLevel,
  currentJobId,
  jobTitle,
  alive = true,
  incarcerated = false,
  criminalRecord,
  galacticHeat,
  crimeNotoriety,
  highestRankTier,
  unlockedMilestoneCount,
  unlockedRibbonCount,
  hasActiveInjury,
  showFaceInPreview = false,
  size = 'md',
  className = '',
  dataTestId,
}) => {
  const uid = useId().replace(/:/g, '');
  const profile = useMemo(
    () =>
      deriveCharacterVisual({
        name,
        speciesId,
        factionId,
        age,
        forceSensitive,
        forceAlignment,
        forceLevel,
        currentJobId,
        jobTitle,
        alive,
        incarcerated,
        criminalRecord,
        galacticHeat,
        crimeNotoriety,
        highestRankTier,
        unlockedMilestoneCount,
        unlockedRibbonCount,
        hasActiveInjury,
        showFaceInPreview,
      }),
    [
      name,
      speciesId,
      factionId,
      age,
      forceSensitive,
      forceAlignment,
      forceLevel,
      currentJobId,
      jobTitle,
      alive,
      incarcerated,
      criminalRecord,
      galacticHeat,
      crimeNotoriety,
      highestRankTier,
      unlockedMilestoneCount,
      unlockedRibbonCount,
      hasActiveInjury,
      showFaceInPreview,
    ]
  );

  const statusSummary =
    profile.statusBadges.length > 0
      ? ` — Active status: ${profile.statusBadges.map((b) => b.label).join(', ')}`
      : '';
  const label = `${name || 'Character'} portrait (${speciesId.replace(/_/g, ' ')})${statusSummary}`;
  const isChild = !showFaceInPreview && (profile.ageStage === 'infant' || profile.ageStage === 'child');
  const headRadiusX = isChild ? 12.2 : 11.2;
  const headRadiusY = isChild ? 12.6 : 13.4;
  const headCenterY = isChild ? 27.5 : 26;

  return (
    <div
      role="img"
      aria-label={label}
      data-testid={dataTestId}
      data-species={profile.speciesId}
      data-attire={profile.attireStyle}
      data-status-badges={profile.statusBadges.map((b) => b.kind).join(',')}
      className={`relative shrink-0 bg-[#0E1520] ring-1 ring-inset ${SIZE_CLASSES[size]} ${
        profile.isDeceased ? 'grayscale opacity-75' : ''
      } ${className}`}
      style={{
        boxShadow: `inset 0 0 0 1.5px ${profile.frameRingColor}80`,
      }}
    >
      <svg
        viewBox="0 0 64 64"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="w-full h-full block rounded-[inherit] overflow-hidden"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={`bg_${uid}`} x1="0" y1="0" x2="64" y2="64" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor={profile.backdropStart} />
            <stop offset="100%" stopColor={profile.backdropEnd} />
          </linearGradient>
          <radialGradient id={`aura_${uid}`} cx="50%" cy="42%" r="52%">
            <stop offset="0%" stopColor={profile.forceAuraColor ?? profile.frameRingColor} stopOpacity="0.28" />
            <stop offset="100%" stopColor={profile.forceAuraColor ?? profile.frameRingColor} stopOpacity="0" />
          </radialGradient>
        </defs>

        {/* Backdrop & subtle Force/faction ambient halo */}
        <rect width="64" height="64" fill={`url(#bg_${uid})`} />
        <rect width="64" height="64" fill={`url(#aura_${uid})`} />

        {/* Subtle technical corner reticles */}
        <path d="M5 10V5H10" stroke={profile.frameRingColor} strokeOpacity="0.45" strokeWidth="1.2" />
        <path d="M59 10V5H54" stroke={profile.frameRingColor} strokeOpacity="0.45" strokeWidth="1.2" />

        {/* Back layer of head features (lekku, tresses, hood, montrals) */}
        {!profile.wearsMandoHelmet && profile.headFeature === 'twilek_lekku' && (
          <g>
            <path
              d="M21 24C16 30 15 41 17 52C19 52 22 50 23 45C24 38 24 30 24 25Z"
              fill={profile.skinShadow}
            />
            <path
              d="M43 24C48 30 49 41 47 52C45 52 42 50 41 45C40 38 40 30 40 25Z"
              fill={profile.skinShadow}
            />
          </g>
        )}

        {!profile.wearsMandoHelmet && profile.headFeature === 'togruta_montrals' && (
          <g>
            <path
              d="M21 24L18 11C21 10 25 13 28 18L36 18C39 13 43 10 46 11L43 24L47 48L39 45L32 42L25 45L17 48Z"
              fill={profile.accentFeatureColor}
            />
            <path d="M20 16L25 18M44 16L39 18M19 36L24 38M45 36L40 38" stroke={profile.hairColor} strokeWidth="2.4" strokeLinecap="round" />
          </g>
        )}

        {!profile.wearsMandoHelmet && profile.headFeature === 'nautolan_tresses' && (
          <g fill={profile.skinShadow}>
            <path d="M21 22C15 26 14 37 16 46C18 46 21 43 22 36Z" />
            <path d="M43 22C49 26 50 37 48 46C46 46 43 43 42 36Z" />
            <path d="M25 14C20 18 19 25 21 31L26 24Z" />
            <path d="M39 14C44 18 45 25 43 31L38 24Z" />
          </g>
        )}

        {!profile.wearsMandoHelmet && profile.attireStyle === 'sith_cowl' && (
          <path
            d="M16 44C15 24 21 11 32 10C43 11 49 24 48 44Z"
            fill="#161117"
            stroke={profile.outfitTrim}
            strokeOpacity="0.55"
            strokeWidth="1.2"
          />
        )}

        {/* Shoulders & Faction Attire */}
        <path
          d="M11 64C12 49 20 43 32 43C44 43 52 49 53 64Z"
          fill={profile.outfitPrimary}
        />

        {/* Attire details */}
        {profile.attireStyle === 'jedi_robe' && (
          <g>
            <path d="M23 44L32 57L41 44" stroke={profile.outfitTrim} strokeWidth="3.2" strokeLinejoin="round" />
            <path d="M27 44L32 52L37 44" fill="#EFE4CE" fillOpacity="0.88" />
          </g>
        )}

        {profile.attireStyle === 'sith_cowl' && (
          <path d="M22 44L32 58L42 44" stroke={profile.outfitTrim} strokeWidth="2.2" strokeLinejoin="round" />
        )}

        {profile.attireStyle === 'imperial_uniform' && (
          <g>
            <path d="M26 44L38 44L36 64H28Z" fill="#2A3440" />
            <rect x="37" y="51" width="3" height="2.4" rx="0.4" fill="#3B82F6" />
            <rect x="41" y="51" width="3" height="2.4" rx="0.4" fill="#EF4444" />
          </g>
        )}

        {profile.attireStyle === 'mandalorian_armor' && (
          <g>
            <path d="M16 53C21 48 26 47 32 47C38 47 43 48 48 53L46 61H18Z" fill="#4B637A" stroke={profile.outfitTrim} strokeWidth="1.3" />
            <polygon points="32,51 35,55 32,58 29,55" fill={profile.outfitTrim} />
          </g>
        )}

        {profile.attireStyle === 'rebel_flight' && (
          <g>
            <path d="M23 45L26 64M41 45L38 64" stroke="#E5E7EB" strokeWidth="2.6" />
            <rect x="28" y="51" width="8" height="6" rx="1" fill="#1E293B" stroke="#CBD5E1" strokeWidth="1" />
          </g>
        )}

        {(profile.attireStyle === 'republic_uniform' ||
          profile.attireStyle === 'underworld_collar' ||
          profile.attireStyle === 'civilian_jacket' ||
          profile.attireStyle === 'youth_tunic') && (
          <path
            d="M24 44L32 54L40 44"
            stroke={profile.outfitTrim}
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        )}

        {/* Neck */}
        <rect x="28" y="36" width="8" height="9" rx="3" fill={profile.skinShadow} />

        {/* Mandalorian Full Beskar Helmet (Adult Mandalorians in-game) */}
        {profile.wearsMandoHelmet ? (
          <g>
            {/* Rangefinder stalk */}
            <path d="M45 24V12H48" stroke="#CBD5E1" strokeWidth="1.8" strokeLinecap="round" />
            <rect x="46.5" y="10.5" width="3.5" height="2.4" rx="0.6" fill={profile.outfitTrim} />
            {/* Helmet dome */}
            <path
              d="M20 26C20 16 25 12 32 12C39 12 44 16 44 26V35C44 39 39 42 32 42C25 42 20 39 20 35Z"
              fill="#64748B"
              stroke="#94A3B8"
              strokeWidth="1.1"
            />
            {/* Cheek shading */}
            <path d="M21 28L28 31V40L21 36Z" fill="#475569" />
            <path d="M43 28L36 31V40L43 36Z" fill="#475569" />
            {/* Iconic T-Visor */}
            <path
              d="M22.5 23.5H41.5V27.5H34.2V39.5H29.8V27.5H22.5Z"
              fill="#0B0F14"
            />
            {/* Visor brow accent */}
            <path d="M22.5 22.2H41.5" stroke={profile.outfitTrim} strokeWidth="1.6" strokeLinecap="round" />
          </g>
        ) : (
          <g>
            {/* Side ears / species ears */}
            {(profile.headFeature === 'lasat_ears' || profile.headFeature === 'bothan_ears') && (
              <g fill={profile.skinShadow}>
                <polygon points="21,23 13,17 18,30" />
                <polygon points="43,23 51,17 46,30" />
              </g>
            )}

            {/* Rodian antennae */}
            {profile.headFeature === 'rodian_antennae' && (
              <g stroke={profile.accentFeatureColor} strokeWidth="1.8" strokeLinecap="round">
                <line x1="27" y1="15" x2="23" y2="9" />
                <line x1="37" y1="15" x2="41" y2="9" />
                <circle cx="23" cy="8.5" r="1.6" fill={profile.accentFeatureColor} stroke="none" />
                <circle cx="41" cy="8.5" r="1.6" fill={profile.accentFeatureColor} stroke="none" />
              </g>
            )}

            {/* Head Base */}
            <ellipse
              cx="32"
              cy={headCenterY}
              rx={headRadiusX}
              ry={headRadiusY}
              fill={profile.skinPrimary}
            />

            {/* Subtle jaw shading */}
            <path
              d={`M${32 - headRadiusX + 1.5} ${headCenterY + 3}C${32 - headRadiusX + 3} ${headCenterY + headRadiusY + 1} ${32 + headRadiusX - 3} ${headCenterY + headRadiusY + 1} ${32 + headRadiusX - 1.5} ${headCenterY + 3}C${32 + headRadiusX - 3.5} ${headCenterY + headRadiusY - 2.5} ${32 - headRadiusX + 3.5} ${headCenterY + headRadiusY - 2.5} ${32 - headRadiusX + 1.5} ${headCenterY + 3}Z`}
              fill={profile.skinShadow}
              fillOpacity="0.45"
            />

            {/* Hair / Crown Features */}
            {(profile.headFeature === 'human_hair' ||
              profile.headFeature === 'chiss_hair' ||
              profile.headFeature === 'mirialan_tattoos' ||
              profile.headFeature === 'miraluka_blindfold') && (
              <path
                d={
                  profile.variantIndex % 2 === 0
                    ? 'M20.5 24C20.5 15 25.5 11.5 32 11.5C38.5 11.5 43.5 15 43.5 24C41 19.5 36.5 17.5 32 17.5C27.5 17.5 23 19.5 20.5 24Z'
                    : 'M20.5 25C20 15.5 25 11.5 32.5 11.5C39.5 11.5 44 16 43.5 24C40 19 35 19.5 28 18.5C24.5 18 22 21 20.5 25Z'
                }
                fill={profile.hairColor}
              />
            )}

            {profile.headFeature === 'zabrak_horns' && (
              <g fill={profile.hairColor}>
                <polygon points="24,16 22,10 27,14" />
                <polygon points="29,14 28,8.5 31.5,13" />
                <polygon points="35,14 36,8.5 32.5,13" />
                <polygon points="40,16 42,10 37,14" />
                {/* Facial markings */}
                <path
                  d="M25 22L28 24M39 22L36 24M29 33L32 35L35 33"
                  stroke={profile.accentFeatureColor}
                  strokeWidth="1.4"
                  strokeLinecap="round"
                />
              </g>
            )}

            {profile.headFeature === 'wookiee_fur' && (
              <g>
                <path
                  d="M19 25C19 14 24 10.5 32 10.5C40 10.5 45 14 45 25C46 31 44 37 40 40C37 42 27 42 24 40C20 37 18 31 19 25Z"
                  fill={profile.skinPrimary}
                />
                <path d="M24 31C26 34 38 34 40 31" stroke={profile.hairColor} strokeWidth="2.5" strokeLinecap="round" />
                <ellipse cx="32" cy="29.5" rx="2.4" ry="1.6" fill="#1F1612" />
                {/* Bandolier strap across chest */}
                <path d="M18 46L44 63" stroke="#334155" strokeWidth="4" />
                <path d="M22 48.5L25 50.5M29 53L32 55M36 57.5L39 59.5" stroke="#CBD5E1" strokeWidth="2.4" />
              </g>
            )}

            {profile.headFeature === 'sith_tendrils' && (
              <g fill={profile.skinShadow}>
                <path d="M23 31C22 35 23 38 25 39C26 37 26 34 25 31Z" />
                <path d="M41 31C42 35 41 38 39 39C38 37 38 34 39 31Z" />
              </g>
            )}

            {profile.headFeature === 'mirialan_tattoos' && (
              <g fill={profile.accentFeatureColor}>
                <polygon points="32,33.5 33.8,35.5 32,37.5 30.2,35.5" />
                <polygon points="25.5,29.5 26.8,30.8 25.5,32.1 24.2,30.8" />
                <polygon points="38.5,29.5 39.8,30.8 38.5,32.1 37.2,30.8" />
              </g>
            )}

            {profile.headFeature === 'togruta_montrals' && (
              <g fill={profile.accentFeatureColor} fillOpacity="0.9">
                <ellipse cx="27.5" cy="22.5" rx="2.2" ry="1.2" />
                <ellipse cx="36.5" cy="22.5" rx="2.2" ry="1.2" />
                <path d="M25 30.5L28 32L25.5 33.5Z" />
                <path d="M39 30.5L36 32L38.5 33.5Z" />
              </g>
            )}

            {/* Eyes / Blindfold / Kel Dor Mask */}
            {profile.headFeature === 'miraluka_blindfold' ? (
              <g>
                <rect x="20.5" y="23.2" width="23" height="5.2" rx="2" fill={profile.accentFeatureColor} />
                <path d="M21 25.8H43" stroke={profile.outfitTrim} strokeWidth="1" strokeOpacity="0.7" />
              </g>
            ) : profile.headFeature === 'kel_dor_mask' ? (
              <g>
                {/* Protective goggles */}
                <circle cx="27" cy="25" r="3.4" fill="#0F172A" stroke="#64748B" strokeWidth="1.2" />
                <circle cx="37" cy="25" r="3.4" fill="#0F172A" stroke="#64748B" strokeWidth="1.2" />
                <circle cx="27" cy="25" r="1.2" fill={profile.eyeColor} />
                <circle cx="37" cy="25" r="1.2" fill={profile.eyeColor} />
                {/* Antiox breather mask */}
                <path d="M26 29.5H38L36 38.5H28Z" fill="#1E293B" stroke="#64748B" strokeWidth="1.1" />
                <line x1="29" y1="33" x2="35" y2="33" stroke="#94A3B8" strokeWidth="1.1" />
                <line x1="29.5" y1="35.8" x2="34.5" y2="35.8" stroke="#94A3B8" strokeWidth="1.1" />
              </g>
            ) : profile.headFeature === 'rodian_antennae' || profile.headFeature === 'nautolan_tresses' ? (
              <g>
                {/* Large dark alien eyes with crisp specular glint */}
                <ellipse cx="27.2" cy={headCenterY - 0.3} rx="3.1" ry="3.4" fill={profile.eyeColor} />
                <ellipse cx="36.8" cy={headCenterY - 0.3} rx="3.1" ry="3.4" fill={profile.eyeColor} />
                <circle cx="26.2" cy={headCenterY - 1.4} r="0.9" fill="#E2E8F0" fillOpacity="0.85" />
                <circle cx="35.8" cy={headCenterY - 1.4} r="0.9" fill="#E2E8F0" fillOpacity="0.85" />
              </g>
            ) : profile.headFeature === 'mon_calamari_dome' ? (
              <g>
                <circle cx="23.2" cy={headCenterY - 1} r="2.8" fill={profile.eyeColor} stroke={profile.skinShadow} strokeWidth="1" />
                <circle cx="40.8" cy={headCenterY - 1} r="2.8" fill={profile.eyeColor} stroke={profile.skinShadow} strokeWidth="1" />
                <circle cx="23.2" cy={headCenterY - 1} r="1.1" fill="#0F172A" />
                <circle cx="40.8" cy={headCenterY - 1} r="1.1" fill="#0F172A" />
              </g>
            ) : (
              <g>
                {/* Standard / Chiss / Sith / Lasat / Bothan eyes */}
                <circle cx="27.6" cy={headCenterY - 0.5} r={isChild ? 1.9 : 1.7} fill={profile.eyeColor} />
                <circle cx="36.4" cy={headCenterY - 0.5} r={isChild ? 1.9 : 1.7} fill={profile.eyeColor} />
                {profile.headFeature === 'chiss_hair' && (
                  <>
                    <circle cx="27.6" cy={headCenterY - 0.5} r="2.6" fill="#EF4444" fillOpacity="0.28" />
                    <circle cx="36.4" cy={headCenterY - 0.5} r="2.6" fill="#EF4444" fillOpacity="0.28" />
                  </>
                )}
              </g>
            )}

            {/* Mouth (skipped for Kel Dor breather & Wookiee snout) */}
            {profile.headFeature !== 'kel_dor_mask' && profile.headFeature !== 'wookiee_fur' && (
              <path
                d={
                  isChild
                    ? `M29.2 ${headCenterY + 5.6}Q32 ${headCenterY + 7.4} 34.8 ${headCenterY + 5.6}`
                    : `M29.2 ${headCenterY + 6.2}Q32 ${headCenterY + 7.1} 34.8 ${headCenterY + 6.2}`
                }
                stroke={profile.skinShadow}
                strokeWidth="1.4"
                strokeLinecap="round"
              />
            )}
          </g>
        )}

        {/* Incarceration subtle edge bars */}
        {profile.isIncarcerated && (
          <g stroke="#D97736" strokeOpacity="0.45" strokeWidth="1.6">
            <line x1="9" y1="4" x2="9" y2="60" />
            <line x1="55" y1="4" x2="55" y2="60" />
          </g>
        )}
      </svg>

      {/* Conditional Visual Status Badges (Force Star, Wanted Poster, Career Medal, Active Injury) */}
      {profile.statusBadges.map((badge) => (
        <span
          key={badge.kind}
          title={badge.label}
          aria-label={badge.label}
          data-testid={dataTestId ? `${dataTestId}-badge-${badge.kind}` : `avatar-badge-${badge.kind}`}
          className={`absolute ${BADGE_POSITION_CLASSES[badge.position]} ${BADGE_SIZE_CLASSES[size]} rounded-full flex items-center justify-center shadow-sm z-10 pointer-events-auto`}
          style={{
            backgroundColor: badge.bgColor,
            border: `1px solid ${badge.borderColor}`,
          }}
        >
          <StatusBadgeGlyph badge={badge} />
        </span>
      ))}
    </div>
  );
};
