import type { CharacterVisualProfile } from '../../engine/characterVisual';
import type { CinematicPortrait } from '../../engine/portraitArt';
import { designFor } from '../../engine/starlight';

/**
 * The portrait atlas is a photographic concept-art contact sheet. Only the
 * chosen square is visible; all other squares remain clipped. Face identity
 * never rerolls as rank, age, faction, Force or wardrobe changes.
 *
 * Layered trim/evolution marks belong to the current character, rather than
 * being baked into the permanent lineage. They are deliberately subtle so
 * the lifelike skin and species anatomy remain the focal point.
 */
export function CinematicFace({
  profile, portrait, uid, age, eraId, scars=0,
}: {
  profile:CharacterVisualProfile; portrait:CinematicPortrait; uid:string;
  age:number; eraId?:string; scars?:number;
}) {
  const era=designFor(eraId??'');
  const child=profile.ageStage==='child'||profile.ageStage==='infant';
  const organic=profile.headFeature!=='droid_chassis';
  const canWearFabric=organic&&profile.headFeature!=='wookiee_fur';
  const masked=profile.headFeature==='miraluka_blindfold'||profile.headFeature==='kel_dor_mask';
  const humanoid=['human_hair','clone_lineage','chiss_hair','twilek_lekku','togruta_montrals','zabrak_horns','mirialan_tattoos','sith_tendrils'].includes(profile.headFeature);
  const baseY=child?63:66;
  const rankVisible=canWearFabric&&profile.rankInsigniaBars>0&&!profile.isIncarcerated&&profile.attireStyle==='imperial_uniform';
  return (
    <div className="absolute inset-0 overflow-hidden" data-testid="cinematic-face" aria-hidden="true">
      <div className="absolute inset-0 overflow-hidden" style={{transform:portrait.mirror?'scaleX(-1)':undefined}}>
        <img
          alt=""
          src={portrait.src}
          draggable={false}
          decoding="async"
          className="absolute block select-none pointer-events-none"
          style={{
            maxWidth:'none',width:`${portrait.columns*100}%`,height:'400%',
            left:`-${portrait.column*100}%`,top:`-${portrait.row*100}%`,
            filter:portrait.colorFilter,
          }}
        />
      </div>
      {profile.jobCostume && canWearFabric && !profile.isIncarcerated &&
        <img src={'./art/job-costumes/'+profile.jobCostume+'.webp'} alt="" draggable={false}
          data-portrait-costume-art={profile.jobCostume}
          className="pointer-events-none absolute bottom-0 left-0 w-full select-none"
          style={{height:'26%',objectFit:'fill',maskImage:'linear-gradient(to bottom, transparent 0%, rgba(0,0,0,.45) 22%, black 55%)'}} />}
      <svg viewBox="0 0 128 128" className="absolute inset-0 h-full w-full pointer-events-none" aria-hidden="true">
        <defs>
          <linearGradient id={uid+'-collar'} x1="0" y1="0" x2="0" y2="1">
            <stop stopColor={profile.outfitPrimary} stopOpacity="0"/>
            <stop offset=".48" stopColor={profile.outfitPrimary} stopOpacity=".76"/>
            <stop offset="1" stopColor={profile.outfitPrimary} stopOpacity=".97"/>
          </linearGradient>
          <linearGradient id={uid+'-metal'} x1="0" y1="0" x2="1" y2="1">
            <stop stopColor="#C5CBD0"/>
            <stop offset=".34" stopColor="#4C555C"/>
            <stop offset=".66" stopColor="#171E28"/>
            <stop offset="1" stopColor="#637480"/>
          </linearGradient>
          <radialGradient id={uid+'-vignette'}>
            <stop offset=".63" stopColor="#060A11" stopOpacity="0"/>
            <stop offset="1" stopColor="#060A11" stopOpacity=".34"/>
          </radialGradient>
          <radialGradient id={uid+'-corruption'}>
            <stop offset=".46" stopColor="#100510" stopOpacity="0"/>
            <stop offset=".82" stopColor="#5D122A" stopOpacity=".28"/>
            <stop offset="1" stopColor="#120A16" stopOpacity=".8"/>
          </radialGradient>
        </defs>
        {/* A softly graded actual collar reads in tiny avatars while leaving
            the face uncovered. The original baked fabric provides its texture. */}
        {canWearFabric&&!profile.jobCostume&&profile.attireStyle!=='civilian_jacket'&&profile.attireStyle!=='youth_tunic'&&
          <g>
            <rect x="0" y="100" width="128" height="28" fill={`url(#${uid}-collar)`}/>
            <path d="M0 125 L28 115 L42 123 M128 125 L100 115 L86 123" fill="none" stroke={profile.outfitTrim} strokeOpacity=".62" strokeWidth="2"/>
            {profile.attireStyle==='jedi_robe'||profile.attireStyle==='sith_cowl'?
              <path d="M0 112 L31 118 L40 128 H0 Z M128 112 L97 118 L88 128 H128 Z" fill={profile.outfitPrimary} opacity=".8"/>:
              <path d="M4 127 H40 M88 127 H124" stroke={profile.outfitTrim} strokeWidth="2" opacity=".68"/>}
          </g>}
        {canWearFabric&&profile.hasVigoMantle&&
          <g data-portrait-evolution="vigo-mantle">
            <path d="M0 111 L27 113 L45 128 H0 Z M128 111 L101 113 L83 128 H128 Z" fill="#291820" opacity=".88"/>
            <path d="M3 113 L28 116 L41 125 M125 113 L100 116 L87 125" fill="none" stroke="#C09955" strokeWidth="1.5"/>
          </g>}
        {rankVisible&&
          <g data-portrait-evolution={`rank-bars-${profile.rankInsigniaBars}`}>
            <rect x="13" y="116" width={6+profile.rankInsigniaBars*4} height="8" rx="1.2" fill="#23272B" stroke="#A4ADB4" strokeWidth=".65"/>
            {Array.from({length:profile.rankInsigniaBars},(_,i)=><rect key={i} x={16+4*i} y="118.3" width="2.6" height="3.4" rx=".2" fill={i%2?'#C8994E':'#6695C4'}/>)}
          </g>}
        {(profile.hasBattleScar&&organic&&!masked)&&
          <g data-portrait-evolution="battle-scar" opacity={child ? .48 : .75} fill="none" strokeLinecap="round">
            <path d={`M87 ${baseY-6} L82 ${baseY+1} L84 ${baseY+7}`} stroke="#56352F" strokeWidth="1.35"/>
            <path d={`M87.7 ${baseY-5.6} L82.7 ${baseY+1.5} L84.7 ${baseY+7.2}`} stroke="#F0B8A3" strokeOpacity=".58" strokeWidth=".7"/>
            {scars>1&&<path d={`M42 ${baseY} L48 ${baseY+5} L51 ${baseY+4}`} stroke="#B37766" strokeWidth=".9"/>}
          </g>}
        {profile.hasCyberneticOptic&&organic&&!masked&&humanoid&&
          <g data-portrait-evolution="cybernetic-optic">
            <path d="M34 48 L41 44 L53 47 L55 55 L50 62 L39 62 L34 57 Z" fill={`url(#${uid}-metal)`} stroke="#252D36" strokeWidth="1.2"/>
            <path d="M37 49 L43 47 L51 49" fill="none" stroke="#B6C2C9" strokeWidth=".75"/>
            <circle cx="46" cy="53.7" r="4.1" fill="#111D26" stroke="#8C9BA4" strokeWidth=".7"/>
            <circle cx="46" cy="53.7" r="2" fill="#67C1D3"/><circle cx="45.4" cy="53" r=".65" fill="#EDF5F8"/>
          </g>}
        {profile.hasCyberneticJaw&&organic&&!masked&&humanoid&&
          <g data-portrait-evolution="cybernetic-jaw">
            <path d="M83 82 L88 75 L91 76 L87 91 L78 99 L74 96 Z" fill={`url(#${uid}-metal)`} stroke="#20252E" strokeWidth=".8"/>
            <path d="M85 84 L82 91 M88 78 L85 87" stroke="#A6B3B8" strokeWidth=".9"/>
          </g>}
        {/* Elder portraits carry real painted wrinkles and silver hair; the
            subtle overlay on mature adults bridges the coarse age frames. */}
        {profile.hasAgeLines&&profile.ageStage==='adult'&&humanoid&&
          <g data-portrait-evolution="age-lines" stroke="#50372E" fill="none" strokeLinecap="round" strokeOpacity=".2" strokeWidth=".9">
            <path d="M45 40 Q64 37 80 40 M39 59 L35 60 M91 59 L95 60"/>
          </g>}
        {profile.darkSideCorruptionLevel>0&&organic&&
          <g data-portrait-evolution={`dark-corruption-${profile.darkSideCorruptionLevel}`}>
            <rect width="128" height="128" fill={`url(#${uid}-corruption)`} opacity={.28+.17*profile.darkSideCorruptionLevel}/>
            {profile.hasSithEyes&&humanoid&&!masked&&
              <g data-portrait-evolution="sith-eyes" fill="#F3AB49" opacity=".12" style={{mixBlendMode:'screen'}}>
                <ellipse cx="49" cy="51" rx="9" ry="3.6"/><ellipse cx="81" cy="51" rx="9" ry="3.6"/>
              </g>}
          </g>}
        <rect width="128" height="128" fill={`url(#${uid}-vignette)`}/>
        {profile.isIncarcerated&&
          <g stroke="#E9A16A" strokeWidth="1.4" opacity=".38">
            <path d="M11 0 V128 M117 0 V128"/><rect width="128" height="128" strokeWidth="2" fill="none"/>
          </g>}
        {/* The current era affects framing, not the face itself. */}
        <g fill="none" stroke={era.light} strokeWidth=".85" opacity=".52">
          <path d="M5 15 V5 H15 M123 113 V123 H113"/>
        </g>
        {age>=18&&profile.forceAuraColor&&<rect x="1" y="1" width="126" height="126" rx="5" fill="none" stroke={profile.forceAuraColor} strokeOpacity=".48" strokeWidth="1.4"/>}
      </svg>
    </div>
  );
}
