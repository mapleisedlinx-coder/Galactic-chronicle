import { designFor } from '../../engine/starlight';
import React from 'react';
import { type CharacterVisualProfile } from '../../engine/characterVisual';
import { MandalorianBeskarSvg, ServiceHelmetSvg } from './ArmoredPortrait';
import { WookieeSculptedSvg } from './SpeciesPortrait';

// A travel poster in miniature. The same face and uniform layers are used in
// the creator, the journal and the life summary so marks of age carry through.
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
  const hair = ['human_hair','clone_lineage','chiss_hair','mirialan_tattoos','miraluka_blindfold'].includes(profile.headFeature);
  const angular = !isChild && (hair || ['zabrak_horns','sith_tendrils'].includes(profile.headFeature));
  const jaw = profile.gender === 'male' ? 15 : 11;
  const face = `M38 50L40 35Q44 22 63 21Q84 21 89 36L90 50 86 68 ${64+jaw} 77 70 84H58L${64-jaw} 77 42 68Z`;
  const ink = '#151724';
  const rim = profile.forceAuraColor ?? profile.frameRingColor;
  const eyeY = headCy + 2;

  return (
    <svg
      viewBox="0 0 128 128"
      className="h-full w-full block"
      aria-hidden="true"
      shapeRendering="geometricPrecision"
    >
      <defs>
        <linearGradient id={`${uid}-bg`} x1="0" y1="0" x2=".2" y2="1">
          <stop stopColor={profile.backdropStart} />
          <stop offset="1" stopColor={profile.backdropEnd} />
        </linearGradient>
        <linearGradient id={`${uid}-skin`} x1="0" y1="0" x2="1" y2=".28">
          <stop stopColor={profile.skinPrimary} />
          <stop offset=".68" stopColor={profile.skinPrimary} />
          <stop offset=".69" stopColor={profile.skinShadow} />
        </linearGradient>

        {/* Dual cyan-to-amber chiaroscuro rim highlight */}
        <linearGradient id={`${uid}-chiaroscuro`} x1="0%" y1="15%" x2="100%" y2="85%">
          <stop offset="0%" stopColor="#67E8F9" stopOpacity="0.65" />
          <stop offset="48%" stopColor="#FFFFFF" stopOpacity="0.06" />
          <stop offset="100%" stopColor="#FBBF24" stopOpacity="0.62" />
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

      <rect width="128" height="128" fill={`url(#${uid}-bg)`} />
      <circle cx="65" cy="65" r="54" fill={rim} opacity=".72" />
      <circle cx="65" cy="65" r="57" fill="none" stroke={rim} />
      <g transform="rotate(-23 64 64)">
        <path d="M-20 60H148V70H-20ZM-20 74H148V78H-20Z" fill={ink} opacity=".7"/>
        <path d="M-20 49H148V52H-20ZM-20 55H148V56H-20Z" fill="#fff0cc" opacity=".68"/>
      </g>
      <path d="M8 19l2-8 2 8 6 2-6 1-2 9-2-9-6-1ZM111 81l1-6 1 6 5 1-5 1-1 6-1-6-5-1Z" fill="#fff2cd" />
      <path d="M0 128V90H7V81H13V95H19V86H34V128H96V80H102V91H111V99H120V84H128V128Z" fill={ink} opacity=".74"/>

      {profile.serviceHelmet ? (<ServiceHelmetSvg profile={profile} uid={uid}/>) : profile.wearsMandoHelmet ? (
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
              {[21, 27, 34, 41, 48, 80, 87, 94, 101, 107].map((tx, idx) => (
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

          <path d="M2 131L12 105 24 96 44 87 47 79H81L84 87 104 96 116 105 126 131Z"
            fill={`url(#${uid}-outfit)`} stroke={ink} strokeWidth="3" />
          <path d="M6 126L14 105 45 90 28 106 24 128ZM47 85L62 99 34 96Z" fill="#fff2db" opacity=".2"/>
          <path d="M13 105L41 92M115 105L87 92M43 90L47 106 60 114M85 90L81 106 68 114" fill="none" stroke={profile.outfitTrim} strokeWidth="3"/>
          <path d="M8 116L18 109 32 105 24 114ZM120 116L110 109 96 105 104 114Z" fill={rim} />
          <path d="M32 126L36 108M96 126L92 108" stroke={ink} strokeWidth="4"/>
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
          {(profile.attireStyle === 'imperial_uniform'||profile.attireStyle==='first_order_uniform'||profile.attireStyle==='chiss_uniform'||profile.attireStyle==='separatist_uniform'||profile.attireStyle==='sith_uniform') && (
            <g>
              <path d="M52 88 H76 L74 96 H54 Z" fill="#232B36" stroke="#94A3B8" strokeWidth="1" />
              <line x1="64" y1="96" x2="64" y2="128" stroke="#18202B" strokeWidth="2" />
              <rect x="75" y="102" width="16" height="9" rx="1.5" fill="#18202C" stroke="#94A3B8" strokeWidth="0.8" opacity={profile.attireStyle==='imperial_uniform'?1:0} />
              <rect x="77" y="104" width="3.5" height="5" fill="#EF4444" opacity={profile.attireStyle==='imperial_uniform'?1:0}/>
              <rect x="81.5" y="104" width="3.5" height="5" fill="#38BDF8" opacity={profile.attireStyle==='imperial_uniform'?1:0}/>
              <rect x="86" y="104" width="3.5" height="5" fill="#38BDF8" opacity={profile.attireStyle==='imperial_uniform'?1:0}/>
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

          {angular ?
            <path d={face} fill={`url(#${uid}-skin)`} stroke={ink} strokeWidth="2" /> :
            <ellipse cx="64" cy={headCy} rx={headRadiusX} ry={headRadiusY}
              fill={`url(#${uid}-skin)`} stroke={ink} strokeWidth="1.8"/>}
          {angular && <g>
            <path fill={ink} opacity=".32" d="M72 31L88 44 85 67 76 78 68 83 59 83 73 76 79 66 72 61 83 57 81 43ZM41 47L51 44 61 49 58 55 49 51 43 55ZM85 48L76 44 67 49 69 54 80 51Z"/>
            <path fill={profile.skinShadow} d="M42 61L56 66 50 73ZM64 50L70 64 63 66 58 64 64 62Z"/>
            <path stroke="#ffebc3" strokeWidth="2" fill="none" opacity=".83" d="M40 45L41 55 45 67 50 73M45 59L54 61M63 54L61 62"/>
            <path fill={ink} opacity=".38" d="M57 73L71 73 66 76H61Z"/>
          </g>}

          {/* Species-Specific Cranial Features & Markings */}
          {profile.headFeature === 'mon_calamari_dome' && (
            <g>
              <ellipse cx="64" cy="36" rx="23" ry="18" fill={`url(#${uid}-skin)`} />
              <ellipse cx="64" cy="36" rx="23" ry="18" fill={`url(#${uid}-chiaroscuro)`} opacity="0.65" />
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

          {hair && <g fill={isElder ? '#a9a8a2' : profile.hairColor} stroke={ink} strokeWidth="1.8" strokeLinejoin="round">
            {profile.gender === 'female' && <path d="M39 36Q23 64 30 94L39 89 35 105 50 91 40 65ZM87 34Q108 63 102 99L90 89 92 98 81 86 88 61Z" />}
            <path d={profile.ageStage === 'infant' ? 'M47 32Q57 19 73 23L72 18Q86 21 81 33L65 30 68 34Z' :
              profile.headFeature === 'clone_lineage' ? 'M39 53L36 36Q40 18 63 18T92 36L89 53 84 35 46 35Z' :
              [
                'M39 54L32 36 37 37 35 26 48 22 43 18 68 14 83 21 92 22 94 38 88 54 82 34 62 39 68 33 46 40Z',
                'M39 52Q23 31 42 23L39 16 48 19Q56 6 73 16 95 10 94 33L98 35 87 55 83 36 69 32 61 42 62 35 45 39Z',
                'M39 55L34 34 43 22 65 16 84 21 94 34 89 55 83 36 74 31 48 48 51 40 43 45Z',
                'M39 54L34 32 44 20 59 16 78 20 88 15 86 24 95 27 89 53 81 38 60 33 65 41 47 35Z',
              ][profile.variantIndex]}/>
            {profile.ageStage !== 'infant' && <path d="M39 33L47 25 62 22M45 32L58 26 72 25M77 26L86 30" fill="none" stroke="#ffe6b0" opacity=".38"/>}
          </g>}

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
              {!['rodian_antennae','nautolan_tresses'].includes(profile.headFeature) &&
                <path fill={ink} transform={isChild ? 'translate(0 2)' : undefined}
                  d={profile.gender === 'female' || isChild
                    ? 'M44 49L50 44 60 47 59 49 50 47ZM84 49L78 44 68 47 69 49 78 47Z'
                    : 'M44 49L49 45 60 48 59 51 50 49ZM84 49L79 45 68 48 69 51 78 49Z'}/>}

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
                  {[53,75].map(x => (
                    <g key={x} transform={`translate(${x} ${eyeY}) scale(${x < 64 ? 1 : -1} ${isChild ? 1.25 : 1})`}>
                      <path d="M-7 -1Q-3 -6 6 0Q0 5 -7 -1Z" fill={profile.headFeature === 'chiss_hair' ? '#db2526' : '#fff0db'} />
                      <circle cy="-.5" r="2.9" fill={profile.eyeColor} />
                      {profile.headFeature!=='chiss_hair'&&<circle cy="-.5" r="1.8" fill="#090e18" />}
                      <path d="M-8 -2Q-2 -6 6 0Q0 -2 -6 0Z" fill={ink} />
                      <circle cx="-1" cy="-1.3" r=".85" fill="#fffcfa"/>
                    </g>
                  ))}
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
                d={isChild ? 'M58 70 Q64 76 70 70' : 'M55 72L62 71 68 72 74 70'}
                fill="none"
                stroke="#41232b"
                strokeWidth="1.8"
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
          {profile.rankInsigniaBars > 0 && !profile.isIncarcerated && profile.attireStyle==='imperial_uniform' && (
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
