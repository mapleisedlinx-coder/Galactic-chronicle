import { useId } from 'react';

// Stable per system. The two skylines are vector scenery behind the playable berths.
const skies=[
  ['#071129','#193558','#90eaff','#3869a3'],
  ['#110d27','#412852','#ffc599','#ad596f'],
  ['#031524','#114450','#92f3cf','#298e92'],
  ['#0a102e','#323568','#e0d5ff','#8269ba'],
];
export function OrbitalSky({system,banner=false}:{system:string;banner?:boolean}) {
  let seed=0;
  for(const letter of system) seed=(Math.imul(seed,31)+letter.charCodeAt(0))>>>0;
  const [dark,mid,light,land]=skies[(seed>>>2)%skies.length];
  const uid=useId().replace(/:/g,'');
  const ref=(id:string)=>'url(#'+uid+id+')';
  const ring=seed%2===0;
  return <svg viewBox="0 0 660 342" preserveAspectRatio="xMaxYMid slice" aria-hidden="true"
    data-profile={ring?'wheel':'spire'} data-testid="orbital-sky">
    <defs>
      <linearGradient id={uid+'sky'} x1="0" y1="0" x2="1" y2="1">
        <stop stopColor={dark}/><stop offset=".68" stopColor={mid}/><stop offset="1" stopColor={land}/>
      </linearGradient>
      <linearGradient id={uid+'limb'} x1=".48" x2=".55" y2=".24">
        <stop stopColor={light}/><stop offset=".12" stopColor={land}/><stop offset=".52" stopColor={mid}/><stop offset="1" stopColor={dark}/>
      </linearGradient>
      <radialGradient id={uid+'haze'}>
        <stop stopColor={light} stopOpacity=".72"/><stop offset="1" stopColor={light} stopOpacity="0"/>
      </radialGradient>
    </defs>
    <rect width="660" height="342" fill={ref('sky')}/>
    {Array.from({length:109},(_,i)=><circle key={i} cx={(i*211+seed)%660} cy={(i*i*13+seed)%309}
      fill="#fffcf3" r={i%9===0?1.05:.58} opacity={.3+i%5*.13}/>)}
    <circle cx="527" cy="722" r="512" fill={ref('limb')} stroke={light} strokeWidth="3"/>
    <circle cx="528" cy="211" r="170" fill={ref('haze')}/>
    <path d="M93 340Q316 170 670 217" stroke={light} opacity=".55" fill="none"/>
    <path d="M-10 32Q360 268 676 107" stroke={light} strokeDasharray="2 7" opacity=".65" fill="none"/>
    <g data-testid="orbital-station" transform={`translate(550 ${banner?159:112}) rotate(${ring?-19:12})`} fill="#071124">
      {ring?<g>
        <ellipse rx="85" ry="39" fill="none" stroke={light} strokeWidth="12"/>
        <ellipse cy="4" rx="85" ry="39" fill="none" stroke="#08132a" strokeWidth="16"/>
        <ellipse cy="5" rx="85" ry="39" fill="none" stroke={light} strokeWidth="3" strokeDasharray="4 9"/>
        <path d="M-85 -4H85V6H-85ZM-5 -40H5V43H-5ZM-50 31L46 -36L53 -31L-45 37Z"/>
        <path d="M-14 9L-9 -36H-3V-72H0V-35H9L16 10L6 27H-8Z" stroke={light}/>
        <rect x="-20" y="-17" width="40" height="13" rx="4"/><path d="M-15 -13H16" stroke={light} strokeDasharray="3 3"/>
      </g>:<g>
        <path d="M-6 113L-16 45L-27 8L-16 -11L-10 -64L-4 -67V-95H-1V-65H10L16 -10L27 7L14 48L6 114Z" stroke={light}/>
        {[-32,0,27].map((y,i)=><g key={y} transform={'translate(0 '+y+') scale('+(i===1?1:.6)+')'}>
          <path d="M-83 -5L-27 -12H26L82 -5L71 6L20 11H-21L-74 6Z" stroke={light} strokeWidth="1.4"/>
          <path d="M-69 -1H70" stroke={light} strokeDasharray="6 3 2 3" strokeWidth="3"/>
        </g>)}
        <path d="M-58 0V-31M44 0V-15M-2 59V81" stroke="#070f1e" strokeWidth="3"/>
      </g>}
    </g>
  </svg>;
}
