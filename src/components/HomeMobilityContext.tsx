import type { AnnualHouseholdReceipt, CharacterState, GameCatalog } from '../engine/types';
import { careerAttendance } from '../engine/careerNetwork';
import { getLivedIdentity } from '../engine/livedIdentity';
import { hasPendingMobility } from '../engine/lifeAvailability';
import { ensureRealEstateState } from '../engine/realEstateHousehold';

const money=(amount:number)=>`${amount>0?'+':''}${amount.toLocaleString()} cr`;

export function EmploymentLocation({state:s,catalog:c,destinationId,scope}:{state:CharacterState;catalog:GameCatalog;destinationId?:string;scope:string}){
 const attendance=careerAttendance(s,c,destinationId);
 const station=attendance.station;
 const pending=!destinationId&&hasPendingMobility(s);
 if(!station)return s.currentJobId?<p data-testid={scope+'-employment'} className="text-xs break-words">Employer station is not verified for this appointment. Review your career records.</p>:null;
 const world=c.planets.find(p=>p.id===station.employer.planetId);
 if(!world)return null;
 return <div data-testid={scope+'-employment'} data-station={world.id} data-unpaid-away={String(attendance.unpaidAway)} className="rounded border border-white/15 p-2 space-y-1 text-xs break-words">
  <p><strong>Employer station:</strong> {station.employer.name} · {world.name}</p>
  <p>{station.job.title}{pending?' · Passage unresolved':attendance.here?(destinationId?' · Employer world upon arrival':' · At the employer world'):(destinationId?' · Away from employer world upon arrival':' · Away from the employer world')}</p>
  {attendance.unpaidAway?<p className="text-[#F4D18C]">{destinationId?'If you complete passage and remain away at annual settlement,':'If you remain away at annual settlement,'} this documented appointment receives unpaid leave: 0 ordinary salary and no tenure credit. A lawful return restores ordinary attendance eligibility, subject to current work requirements.</p>:attendance.dutyLock?<p className="text-[#F4D18C]">{attendance.dutyLock}</p>:null}
  {destinationId&&<p>Passenger travel does not transfer your appointment or guarantee a new job.</p>}
 </div>;
}

/** These are signed current-conditions forecast lines, not an invented move
 * price or a guarantee of future proceeds. Registration is quoted separately. */
export function ResidenceForecast({receipt,scope}:{receipt:AnnualHouseholdReceipt;scope:string}){
 const amount=(id:string)=>receipt.lines.filter(l=>l.sourceId===id).reduce((total,l)=>total+l.amount,0);
 return <details data-testid={scope+'-recurring'} className="rounded border border-white/15 p-2 text-xs space-y-1">
  <summary className="min-h-[44px] flex items-center cursor-pointer font-semibold">Recurring household forecast</summary>
  <p>Current conditions and existing commitments. These are signed annual line amounts, not a relocation fee or a guaranteed next-year result.</p>
  <dl className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-2 gap-y-1">
   {([['Living costs','living-cost'],['Housing rent','housing-rent'],['Net property yield / upkeep','property-net'],['Employment wages','salary'],['Partner household income','spouse-income']] as const).map(([label,id])=><div key={id} className="contents"><dt className="break-words">{label}</dt><dd data-testid={scope+'-forecast-'+id} className="text-right font-mono-tabular">{money(amount(id))}</dd></div>)}
  </dl>
 </details>;
}

export function HomeMobilityContext({state:s,catalog:c,receipt,scope}:{state:CharacterState;catalog:GameCatalog;receipt?:AnnualHouseholdReceipt;scope:string}){
 const lived=getLivedIdentity(s,c),pending=hasPendingMobility(s);
 const properties=ensureRealEstateState(s).properties;
 const offworld=properties.filter(p=>lived.residence&&p.planetId!==lived.residence.id);
 const listed=lived.residence?offworld:properties;
 return <section data-testid={scope+'-mobility'} className="rounded-lg border border-[#36556A] bg-[#10202E] p-3 text-xs space-y-2 break-words">
  <h4 className="text-sm font-bold text-[#FDE68A]">Home, station and work</h4>
  <p><strong>Current station:</strong> {lived.currentPlace?.name??'Not recorded'}{pending?' · Passage or landfall unresolved':lived.awayFromResidence?' · Away from home':''}</p>
  <p><strong>{lived.residence?.source==='recorded'?'Registered residence':'Starting home'}:</strong> {lived.residence?.name??'Not recorded'}</p>
  {pending&&<p className="text-[#F4D18C]">Settle the current journey before arranging a physical meeting or a household move.</p>}
  <p>A visit never moves your household, assets or employment. A registered move has its own exact terms and requires arrival first.</p>
  <EmploymentLocation state={s} catalog={c} scope={scope}/>
  {receipt&&<ResidenceForecast receipt={receipt} scope={scope}/>}
  {listed.length>0&&<details data-testid={scope+'-offworld-homes'} className="rounded border border-white/15 p-2 text-xs space-y-2"><summary className="min-h-[44px] flex items-center cursor-pointer font-semibold">{lived.residence?'Retained off-world properties':'Recorded property locations'} · {listed.length}</summary>
   <ul className="space-y-1">{listed.map(p=><li key={p.id} data-testid={scope+'-offworld-'+p.id}><b>{p.name}</b> · {c.planets.find(w=>w.id===p.planetId)?.name??'World not recorded'} · {p.ownership==='owned'?'Owned deed':'Lease'} · {p.mode==='rental'?'Rental':p.mode==='residence'?'Residential':'Retained'}</li>)}</ul>
   <p>These actual property records are not sold, moved or terminated by travel or registration. Review their contractual terms and upkeep in Real Estate &amp; Homes.</p>
  </details>}
 </section>;
}
