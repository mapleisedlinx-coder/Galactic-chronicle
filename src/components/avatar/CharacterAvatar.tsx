import React from 'react';
import { useId, useMemo } from 'react';
import { deriveCharacterVisual, type AvatarStatusBadge, type CharacterVisualInput } from '../../engine/characterVisual';
import { CinematicHelmet } from './CinematicHelmet';
import { CinematicFace } from './CinematicFace';
import { selectCinematicPortrait } from '../../engine/portraitArt';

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
        visualInput.droidChassis,
        visualInput.factionId,
        visualInput.eraId,
        visualInput.currentYear,
        visualInput.age,
        visualInput.forceSensitive,
        visualInput.forceAlignment,
        visualInput.forceLevel,
        visualInput.currentJobId,
        visualInput.jobTitle,
        visualInput.job,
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

    const face = selectCinematicPortrait(profile,visualInput.age);
    const helmeted = Boolean(profile.helmetPortrait);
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
    const ariaLabel = `${visualInput.name || 'Citizen'} portrait (${profile.speciesId.replace(/_/g, ' ')}, ${profile.gender}, ${profile.ageStage}${profile.wearsMandoHelmet ? ', Mandalorian helmet' : profile.serviceHelmet ? ', service helmet' : ''}${badgeSummary ? `, ${badgeSummary}` : ''})`;

    return (
      <div
        role="img"
        aria-label={ariaLabel}
        data-testid={dataTestId}
        data-species={profile.speciesId} data-service-helmet={profile.serviceHelmet} data-helmet-art={profile.helmetPortrait}
        data-gender={profile.gender}
        data-attire={profile.attireStyle}
        data-job-costume={profile.headFeature!=='droid_chassis'&&profile.headFeature!=='wookiee_fur'?profile.jobCostume:undefined}
        data-evolution={evolutionFlags}
        data-corruption={profile.darkSideCorruptionLevel}
        data-rank-bars={profile.rankInsigniaBars}
        data-portrait-mode={helmeted?'helmet-webp':'cinematic-webp'}
        data-portrait-lineage={face.lineage}
        data-portrait-age={profile.ageStage}
        data-portrait-cell={face.row+':'+face.column}
        data-portrait-columns={face.columns}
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
          {helmeted ? <CinematicHelmet profile={profile} eraId={visualInput.eraId} /> :
            <CinematicFace profile={profile} portrait={face} uid={uid} age={visualInput.age} eraId={visualInput.eraId} scars={visualInput.battleScarsCount} />}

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
