import React from 'react';
import { type CharacterVisualProfile } from '../../engine/characterVisual';

/**
 * High-detail 128x128 brushed-beskar Mandalorian T-visor helmet renderer
 * with metallic specular gradients, chiaroscuro rim lights, rangefinder optic,
 * cheek mandibles, and armor pauldrons.
 */
export const MandalorianBeskarSvg: React.FC<{
  profile: CharacterVisualProfile;
  uid: string;
}> = ({ profile, uid }) => (
  <g>
    {/* Armored beskar pauldrons & flightsuit undershell */}
    <path
      d="M12 128 C15 96, 36 85, 64 85 C92 85, 113 96, 116 128 Z"
      fill={`url(#${uid}-outfit)`}
    />
    {/* Left & right sculpted shoulder beskar plates */}
    <path
      d="M15 128 C17 104, 30 95, 47 93 L42 128 Z"
      fill={`url(#${uid}-beskar-dark)`}
      stroke="#38BDF8"
      strokeWidth="1.2"
      strokeOpacity="0.45"
    />
    <path
      d="M113 128 C111 104, 98 95, 81 93 L86 128 Z"
      fill={`url(#${uid}-beskar-dark)`}
      stroke="#F59E0B"
      strokeWidth="1.2"
      strokeOpacity="0.42"
    />
    {/* Chest diamond & gorget */}
    <path d="M44 92 L64 102 L84 92 L88 128 L40 128 Z" fill="#151E2B" />
    <path
      d="M51 99 L64 106 L77 99 L73 119 L64 123 L55 119 Z"
      fill={`url(#${uid}-beskar)`}
      stroke={profile.outfitTrim}
      strokeWidth="1.2"
      strokeOpacity="0.72"
    />
    <polygon points="64,107 69,112 64,117 59,112" fill={profile.outfitTrim} opacity="0.92" />
    {/* Armored neck seal */}
    <path d="M51 82 L77 82 L80 96 L48 96 Z" fill="#111822" />
    <line x1="50" y1="87" x2="78" y2="87" stroke="#263447" strokeWidth="1.5" />
    <line x1="49" y1="92" x2="79" y2="92" stroke="#263447" strokeWidth="1.5" />

    {/* Rangefinder stalk & holographic targeting optic */}
    <rect x="94" y="20" width="3.8" height="32" rx="1.6" fill="#64748B" />
    <rect x="94.5" y="20" width="1.2" height="32" fill="#CBD5E1" opacity="0.6" />
    <rect x="85" y="16" width="16" height="7" rx="2" fill="#1E293B" stroke="#94A3B8" strokeWidth="1" />
    <rect x="87" y="18" width="5" height="3" rx="0.8" fill={profile.outfitTrim} />
    <circle cx="96" cy="19.5" r="1.2" fill="#38BDF8" />

    {/* Earcap comlink housings */}
    <rect x="27" y="45" width="7" height="20" rx="2.5" fill="#2A394B" stroke="#38BDF8" strokeWidth="0.9" strokeOpacity="0.55" />
    <rect x="94" y="45" width="7" height="20" rx="2.5" fill="#2A394B" stroke="#F59E0B" strokeWidth="0.9" strokeOpacity="0.55" />

    {/* Main Beskar Dome & Mandible Shell */}
    <path
      d="M32 54 C32 23, 96 23, 96 54 L94 78 C94 86, 80 92, 64 92 C48 92, 34 86, 34 78 Z"
      fill={`url(#${uid}-beskar)`}
      stroke={`url(#${uid}-chiaroscuro)`}
      strokeWidth="1.6"
    />

    {/* Subtle metallic dome highlight & battle scuffs */}
    <path
      d="M41 36 C50 28, 70 27, 83 33"
      fill="none"
      stroke="#F8FAFC"
      strokeWidth="2.4"
      strokeLinecap="round"
      opacity="0.45"
    />
    <path d="M47 41 L55 37" stroke="#E2E8F0" strokeWidth="1.1" strokeLinecap="round" opacity="0.45" />
    <path d="M78 40 L84 44" stroke="#0F172A" strokeWidth="1.1" strokeLinecap="round" opacity="0.4" />

    {/* Clan brow band & crest stripe */}
    <path
      d="M33 49 Q64 43 95 49 L95 54 Q64 48 33 54 Z"
      fill={profile.outfitTrim}
      opacity="0.88"
    />
    <rect x="61.5" y="26" width="5" height="20" rx="2" fill={profile.outfitTrim} opacity="0.68" />

    {/* Recessed angled cheek shadows */}
    <path d="M35 61 L55 66 L54 88 L37 79 Z" fill="#16212E" opacity="0.72" />
    <path d="M93 61 L73 66 L74 88 L91 79 Z" fill="#16212E" opacity="0.72" />

    {/* Iconic Obsidian T-Visor with subtle metallic gloss */}
    <path
      d="M39 54 H89 L86 63 H70 V89 H58 V63 H42 Z"
      fill="#05090E"
      stroke={profile.outfitTrim}
      strokeWidth="1.2"
      strokeOpacity="0.72"
    />
    <path d="M44 56.5 H66 L63 60.5 H45 Z" fill="#7DD3FC" opacity="0.25" />
    <path d="M60.5 64 V86" stroke="#38BDF8" strokeWidth="1.2" opacity="0.18" />
  </g>
);

/** Original simplified costume silhouette studies: no weapons or functional
 * armor details. The selected role and era determine the helmet, not allegiance. */
export const ServiceHelmetSvg:React.FC<{profile:CharacterVisualProfile;uid:string}>=({profile,uid})=>{
  const style=profile.serviceHelmet, first=style==='first_order',clone=style==='clone_phase1'||style==='clone_phase2',phase1=style==='clone_phase1';
  return <g data-service-helmet-style={style}>
    <defs><linearGradient id={uid+'-service-shell'} x1="0" y1="0" x2="1" y2="1"><stop stopColor="#F7F8FA"/><stop offset=".55" stopColor="#D8DDE1"/><stop offset="1" stopColor="#7D8994"/></linearGradient></defs>
    <path d="M10 128L20 103 43 91H85L108 103 118 128Z" fill="#1C2731"/>
    <path d="M16 124L24 101 46 93 48 116 35 128Z M112 124L104 101 82 93 80 116 93 128Z" fill={'url(#'+uid+'-service-shell)'} stroke="#3A4652" strokeWidth="1.5"/>
    <path d="M48 95H80L86 126H42Z" fill={'url(#'+uid+'-service-shell)'} stroke="#3A4652" strokeWidth="1.5"/>
    <path d="M53 95H75L78 106H50Z" fill="#171D24"/>
    {phase1&&<path d="M59 19L64 6 69 19V33H59Z" fill="#E4E8EC" stroke="#697887"/>}
    <path d={first?"M34 53Q31 27 64 23Q97 27 94 53L91 78Q88 91 64 94Q40 91 37 78Z":clone?"M34 51C34 29 46 20 64 20C82 20 94 29 94 51L96 76 86 91 64 94 42 91 32 76Z":"M31 53C29 30 45 20 64 20C83 20 99 30 97 53L94 68 101 82 89 93 64 91 39 93 27 82 34 68Z"} fill={'url(#'+uid+'-service-shell)'} stroke="#647380" strokeWidth="1.4"/>
    {clone&&<path d="M61 20H67V44H61Z" fill={profile.outfitTrim}/>}
    {first?<><path d="M37 49Q64 43 91 49L90 58Q64 52 38 58Z" fill="#101820"/><path d="M43 65Q64 60 85 65L87 72Q64 66 41 72Z" fill="#56616A"/><path d="M44 78Q64 84 84 78L83 84Q64 90 45 84Z" fill="#121820"/></>:phase1?<><path d="M38 48H90L88 56H70V79H58V56H40Z" fill="#141D25"/><path d="M42 63L54 69 50 86 39 78ZM86 63L74 69 78 86 89 78Z" fill="#74808A"/></>:<><path d="M37 50Q47 44 61 49L59 58Q48 61 38 57ZM91 50Q81 44 67 49L69 58Q80 61 90 57Z" fill="#111A22"/><path d="M42 70L52 65 64 73 76 65 86 70 80 79H48Z" fill="#252E35"/><path d="M46 76L52 76M57 76H61M67 76H71M76 76H82" stroke="#AEB7BF" strokeWidth="1.6"/><path d="M35 65L46 76 39 85 31 80ZM93 65L82 76 89 85 97 80Z" fill="#74818B"/></>}
  </g>;
};
