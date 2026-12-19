import { useId } from 'react';
import type { Bloodlines } from '../engine/bloodlines';

// Each deed brings a distinct part of the skyline to life. No canvas or network assets.
export function HouseSkyline({ house, active }: { house?: Bloodlines; active?: number }) {
  const uid = useId();
  function windows(wing: number) {
    const state = house?.grants.find(g => g.wing === wing)?.phase;
    return state === 'estranged' || state === 'contested' ? '#fc795d'
      : !state || state === 'promised' ? '#45556e' : '#ffe1a0';
  }
  return (
    <svg className="bl-sky" viewBox="0 0 480 174" aria-hidden="true">
      <defs>
        <linearGradient id={uid} x2="0" y2="1">
          <stop stopColor="#111d42" /><stop offset=".57" stopColor="#76476a"/>
          <stop offset=".9" stopColor="#f09870" />
        </linearGradient>
      </defs>
      <rect width="480" height="174" fill={'url(#' + uid + ')'} />
      <circle cx="360" cy="67" r="44" fill="#ffc49b" />
      <circle cx="360" cy="67" r="52" fill="none" stroke="#ffcea7" opacity=".32" />
      <path fill="#f2b695" opacity=".6" d="M234 63l75-4 23-5 49 3 36 5zM42 38l54-4 32 3z"/>
      {Array.from({length: 52}, (_, i) => <circle key={i} cx={i*107%479} cy={i*i*37%87}
        r={i%5===0 ? 1 : .56} fill="#fff3de"/>)}
      <path fill="#503758" d="M0 114l54-41 44 31 34-6 44 22 48-18 50 14 53-17 66 16 46-43 41 20v82H0Z"/>
      <path fill="#292643" d="M0 119l72-20 51 28 67-15 56 18 52-21 24 16 81-18 35 11 42-11v67H0Z"/>
      <g fill="#121a32">
        <path d="M0 137h480v37H0zM42 139v-23h105v23M163 140V92h24V66h24v25h58V66h24v26h21v48Z"/>
        <path d="M184 66l15-13 16 13m50 0 16-13 16 13M223 87l17-19 17 19Z"/>
        <path d="M191 56l8-44 8 44M274 56l7-44 8 44"/>
        <path d="M326 139v-32h26V88a33 33 0 0 1 66 0v19h24v32Z"/>
      </g>
      <path d="M350 89h70M385 56v-16" stroke={windows(2)} strokeWidth="2"/>
      {[60,96,133].map((x,i) => <g key={x} transform={'translate('+x+' '+(i===1? -9:1)+')'}>
        <path d="M0 121V78m0 31-12-13M0 102l11-17" stroke="#13182e" strokeWidth="4"/>
        <circle cy="86" r="21" fill="#232944" />
        {[[-12,82],[8,74],[3,90],[-6,98],[14,91]].map(([cx,cy])=>
          <circle key={cx} cx={cx} cy={cy} r="2.7" fill={windows(0)}/>)}
      </g>)}
      {[0,1,2].map(i => <g key={i} fill={windows(i)}>
        {Array.from({length:6},(_,k)=><rect key={k} x={55+i*145+k*15} y={121} width="8" height="12" rx="3"/>)}
        <path d={'M'+(37+i*145)+' 141h117'} stroke={active===i?'#fff5d9':'#485977'} strokeWidth={active===i?3:1}/>
      </g>)}
      <path d="M188 98h105M195 75h8m74 0h8" stroke={windows(1)} strokeWidth="3"/>
      <path fill="#070e20" d="M0 151l130-4 53 7 34-8h46l34 8 126-8 57 7v21H0Z"/>
      {house?.monument && <path fill="#ffe7ab" d="M240 87l9 39-9 21-9-21Zm-20 64h40v5h-40Z"/>}
    </svg>
  );
}
