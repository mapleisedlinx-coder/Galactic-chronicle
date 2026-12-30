import type { CharacterVisualProfile } from '../../engine/characterVisual';
import { designFor } from '../../engine/starlight';

/** A real original cinematic helmet portrait. The covered face still retains
 * its player lineage; when exposed the shared avatar returns to that identity.
 * Only explicit forged Beskar colors tint the photographic metal, preserving
 * the shadowed visor and original fabric texture. */
export function CinematicHelmet({profile,eraId}:{profile:CharacterVisualProfile;eraId?:string}) {
  const helmet=profile.helmetPortrait;
  if(!helmet)return null;
  const era=designFor(eraId??'');
  return <div className="absolute inset-0 overflow-hidden bg-[#0B111A]" aria-hidden="true" data-testid="cinematic-helmet">
    <img src={'./art/job-portraits/'+helmet+'.webp'} alt="" draggable={false} decoding="async"
      className="absolute inset-0 h-full w-full object-cover pointer-events-none" data-helmet-art={helmet}/>
    {profile.helmetPlateTint&&<div className="absolute inset-0 pointer-events-none" data-helmet-plate-tint={profile.helmetPlateTint}
      style={{backgroundColor:profile.helmetPlateTint,mixBlendMode:'color',opacity:.68,
        maskImage:'radial-gradient(ellipse 42% 47% at 50% 42%, #000 66%, transparent 100%)'}}/>}
    {profile.helmetAccentTint&&<div className="absolute inset-0 pointer-events-none" data-helmet-accent-tint={profile.helmetAccentTint}
      style={{backgroundColor:profile.helmetAccentTint,mixBlendMode:'color',opacity:.74,
        maskImage:'linear-gradient(90deg, transparent 40%, #000 49%, #000 51%, transparent 60%), linear-gradient(0deg,#000 0%,transparent 23%)'}}/>}
    <svg viewBox="0 0 128 128" className="pointer-events-none absolute inset-0 w-full h-full" aria-hidden="true">
      <path d="M5 15 V5 H15 M123 113 V123 H113" fill="none" stroke={era.light} strokeWidth=".85" opacity=".52"/>
      {profile.rankInsigniaBars>0&&<g data-helmet-career-bars={profile.rankInsigniaBars}>
        <rect x="9" y="113" width={6+profile.rankInsigniaBars*4} height="7" rx="1.4" fill="#141B22" opacity=".82"/>
        {Array.from({length:profile.rankInsigniaBars},(_,i)=><rect key={i} x={12+i*4} y="115" width="2.5" height="3" rx=".2" fill={profile.outfitTrim}/>)}
      </g>}
    </svg>
  </div>;
}
