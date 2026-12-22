import { isDestination, type Workshop } from '../engine/workshop';
import './relay.css';

export function RelayArt({turns=2}:{turns?:number}) {
  return <svg width="76" height="58" viewBox="0 0 100 76" fill="none" aria-hidden="true">
    <path d="M11 22 62 8 90 21 90 53 40 69 11 54Z" fill="#0d1e2c" stroke="#92b1bf" strokeWidth="1.8"/>
    <path d="M11 22 40 36 90 21 62 8Z" fill="#36596e" stroke="#92b1bf"/>
    <path d="M40 36v33L11 54V22Z" fill="#244254" stroke="#a6c4d0"/>
    <path d="M18 31v10l14 7V38Z" fill="#051421" stroke="#7c9aaa"/>
    <path d="m20 35 10 5m-10-1 10 5" stroke={turns===2?'#8ef7d4':'#647d87'} strokeWidth="2"/>
    <path d="m49 42 31-10v15L49 57Z" stroke="#8fa9b7" fill="#091426"/>
    {Array.from({length:7},(_,i)=><path key={i} d={'M'+(52+i*4)+' '+(43-i*1.3)+'v10'}
      stroke={turns?'#ffad62':'#416178'} strokeWidth="2.4" strokeLinecap="round"/>)}
    <path d="M24 24 61 14 75 20 39 30Z" fill="#0c202e" stroke="#9eb7c4"/>
    <path d="M35 24 61 17" stroke={turns===2?'#8ef7d4':'#496978'} strokeWidth="3" strokeLinecap="round"/>
    <circle cx="24" cy="50" r="2.5" fill={turns===2?'#8ef7d4':'#ecac70'}/>
  </svg>;
}

export function RelayProgress({work}:{work?:Workshop}) {
  if (work?.stage==='declined') return null;
  const done=!!work && isDestination(work.stage);
  const n=done || work?.stage==='ready'?2:work?.stage==='wound'?1:0;
  return <div className="relay-progress" data-testid="relay-progress">
    <RelayArt turns={n}/>
    <div><strong>{done?'Relay delivered':n===2?'Relay ready':'Second Shift'}</strong>
      <div aria-hidden="true">{[1,2].map(i=><i key={i} className={i<=n?'lit':''}/>)}</div>
      <span>{n} of 2 shifts complete</span>
    </div>
  </div>;
}
