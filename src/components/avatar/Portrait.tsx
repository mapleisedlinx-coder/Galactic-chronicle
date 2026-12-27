import { designFor } from '../../engine/starlight';
import React from 'react';
import { type CharacterVisualProfile } from '../../engine/characterVisual';
import { MandalorianBeskarSvg } from './ArmoredPortrait';
import { WookieeSculptedSvg } from './SpeciesPortrait';

/**
 * Renders the 128x128 painterly chiaroscuro shaded SVG portrait for:
 * - Sculpted alien species (Wookiee, Lasat, Rodian, Mon Calamari, Kel Dor)
 * - Adult helmeted Mandalorians (via MandalorianBeskarSvg)
 * - Youth characters (infant / child)
 * - Resilient fallback if a painterly asset ever fails to load
 */
export const HighDetailPortraitSvg: React.FC<{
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
