import { useId } from 'react';

// Stable per system. Four orbital station silhouettes across four atmospheric palettes.
const skies=[
  ['#071129','#193558','#90eaff','#3869a3'],
  ['#110d27','#412852','#ffc599','#ad596f'],
  ['#031524','#114450','#92f3cf','#298e92'],
  ['#0a102e','#323568','#e0d5ff','#8269ba'],
];
const PROFILES = ['wheel', 'spire', 'drydock', 'relay'] as const;
export type OrbitalStationProfile = typeof PROFILES[number];

export function OrbitalSky({system,banner=false}:{system:string;banner?:boolean}) {
  let seed=0;
  for(const letter of system) seed=(Math.imul(seed,31)+letter.charCodeAt(0))>>>0;
  const [dark,mid,light,land]=skies[(seed>>>2)%skies.length];
  const uid=useId().replace(/:/g,'');
  const ref=(id:string)=>'url(#'+uid+id+')';
  const profile: OrbitalStationProfile = PROFILES[seed % PROFILES.length];
  const stationY = banner ? 156 : 114;
  const stationTilt = profile === 'wheel' ? -19 : profile === 'spire' ? 12 : profile === 'drydock' ? -6 : 9;

  return <svg viewBox="0 0 660 342" preserveAspectRatio="xMaxYMid slice" aria-hidden="true"
    data-profile={profile} data-testid="orbital-sky">
    <defs>
      <linearGradient id={uid+'sky'} x1="0" y1="0" x2="1" y2="1">
        <stop stopColor={dark}/><stop offset=".68" stopColor={mid}/><stop offset="1" stopColor={land}/>
      </linearGradient>
      <linearGradient id={uid+'limb'} x1=".48" x2=".55" y2=".24">
        <stop stopColor={light}/><stop offset=".12" stopColor={land}/><stop offset=".52" stopColor={mid}/><stop offset="1" stopColor={dark}/>
      </linearGradient>
      <radialGradient id={uid+'haze'}>
        <stop stopColor={light} stopOpacity=".74"/><stop offset=".55" stopColor={land} stopOpacity=".24"/><stop offset="1" stopColor={light} stopOpacity="0"/>
      </radialGradient>
      <radialGradient id={uid+'core'}>
        <stop stopColor="#fff7df" stopOpacity=".9"/><stop offset="1" stopColor={light} stopOpacity="0"/>
      </radialGradient>
    </defs>
    <rect width="660" height="342" fill={ref('sky')}/>
    {Array.from({length:120},(_,i)=><circle key={i} cx={(i*211+seed)%660} cy={(i*i*13+seed)%309}
      fill="#fffcf3" r={i%11===0?1.25:i%5===0?.85:.52} opacity={.26+(i%5)*.14}/>)}
    {/* Distant nebula dust band */}
    <ellipse cx="460" cy="88" rx="220" ry="44" transform="rotate(-14 460 88)" fill={ref('haze')} opacity=".4"/>
    {/* Planet limb and atmospheric corona */}
    <circle cx="528" cy="211" r="185" fill={ref('haze')}/>
    <circle cx="527" cy="722" r="512" fill={ref('limb')} stroke={light} strokeWidth="2.5"/>
    <circle cx="527" cy="722" r="502" fill="none" stroke={dark} strokeOpacity=".35" strokeWidth="14"/>
    {/* Traffic lanes & orbital rings */}
    <path d="M93 340Q316 170 670 217" stroke={light} opacity=".5" fill="none"/>
    <path d="M-10 32Q360 268 676 107" stroke={light} strokeDasharray="2 7" opacity=".6" fill="none"/>
    <circle cx={435 + (seed % 70)} cy={138 + (seed % 40)} r="2.2" fill={ref('core')}/>
    <g data-testid="orbital-station" transform={`translate(548 ${stationY}) rotate(${stationTilt})`} fill="#071124">
      {profile==='wheel' && <g>
        <ellipse rx="88" ry="40" fill="none" stroke={light} strokeWidth="12" opacity=".9"/>
        <ellipse cy="4" rx="88" ry="40" fill="none" stroke="#08132a" strokeWidth="16"/>
        <ellipse cy="5" rx="88" ry="40" fill="none" stroke={light} strokeWidth="2.5" strokeDasharray="5 8"/>
        <path d="M-86 -4H86V6H-86ZM-5 -40H5V44H-5ZM-52 32L48 -36L54 -30L-46 38Z"/>
        <path d="M-14 9L-9 -38H-3V-74H1V-36H9L16 10L6 28H-8Z" stroke={light} strokeWidth="1.2"/>
        <rect x="-22" y="-17" width="44" height="14" rx="3" stroke={light} strokeWidth=".8"/>
        <path d="M-16 -12H16" stroke="#ffdf9b" strokeDasharray="3 3" strokeWidth="1.8"/>
        <path d="M-12 2H12" stroke={light} strokeDasharray="2 4" strokeWidth="1.4"/>
      </g>}
      {profile==='spire' && <g>
        <path d="M-6 114L-17 45L-28 8L-17 -12L-11 -64L-4 -68V-96H0V-66H11L17 -10L28 7L15 48L6 114Z" stroke={light} strokeWidth="1.2"/>
        {[-32,0,27].map((y,i)=><g key={y} transform={'translate(0 '+y+') scale('+(i===1?1:.62)+')'}>
          <path d="M-84 -5L-28 -12H27L84 -5L72 6L20 11H-21L-74 6Z" stroke={light} strokeWidth="1.4"/>
          <path d="M-69 -1H70" stroke="#ffe1a8" strokeDasharray="6 4 2 4" strokeWidth="2.4"/>
        </g>)}
        <path d="M-58 0V-31M44 0V-15M-2 59V81" stroke="#070f1e" strokeWidth="3"/>
        <circle cx="-1" cy="-96" r="3.2" fill="#ffe1a8"/>
      </g>}
      {profile==='drydock' && <g>
        {/* Heavy gantry frame around a docked capital berth */}
        <path d="M-96 -34H96V-20H-96ZM-96 20H96V34H-96Z" stroke={light} strokeWidth="1.3"/>
        {[-72,-36,0,36,72].map(x=><rect key={x} x={x-3} y="-22" width="6" height="44" fill="#091527" stroke={light} strokeWidth=".9" opacity=".9"/>)}
        <path d="M-64 -10L-34 -14H46L70 -4L64 8L40 13H-42L-68 6Z" fill="#0d1d34" stroke={light} strokeWidth="1.2"/>
        <path d="M-50 -2H52" stroke="#90eaff" strokeDasharray="5 5" strokeWidth="2"/>
        <path d="M-82 -27H82M-82 27H82" stroke="#ffe1a8" strokeDasharray="3 10" strokeWidth="1.8"/>
        <rect x="64" y="-50" width="12" height="18" stroke={light} strokeWidth="1"/>
        <circle cx="70" cy="-54" r="2.6" fill="#ff9f6d"/>
      </g>}
      {profile==='relay' && <g>
        {/* Deep-space solar array & dish relay */}
        <rect x="-8" y="-76" width="16" height="152" rx="3" stroke={light} strokeWidth="1.2"/>
        {[-52,-18,18,52].map(y=><g key={y}>
          <path d={`M-92 ${y-8}H-12V${y+8}H-92ZM12 ${y-8}H92V${y+8}H12Z`} fill="#0a1b31" stroke={light} strokeWidth="1.1"/>
          <path d={`M-84 ${y}H-18M18 ${y}H84`} stroke="#ffe1a8" strokeWidth="1.4" strokeDasharray="4 6" opacity=".85"/>
        </g>)}
        <path d="M-24 -76Q0 -106 24 -76Z" fill="#0c1c34" stroke={light} strokeWidth="1.5"/>
        <circle cx="0" cy="-94" r="3" fill="#fff2cf"/>
        <circle cx="0" cy="0" r="14" fill="#081326" stroke={light} strokeWidth="1.8"/>
        <circle cx="0" cy="0" r="4.5" fill={light}/>
      </g>}
    </g>
  </svg>;
}
