import {useState,useContext} from 'react';
import {careerAttendance} from '../engine/careerNetwork';
import {registeredResidenceId} from '../engine/settlements/model';
import type {CharacterState, GameCatalog} from '../engine/types';
import {mobilityCareerView,resolveCareerMobility,type MobilityCareerTicket} from '../engine/borderShiftImpact';
import type {VoyageTicket} from '../engine/frontier/hyperspace';
import {quoteCurrentVoyage} from '../engine/simulation/voyageQuote';
import {actionCostLabel} from '../engine/actionCostLabel';
import {DirectoryContext} from './wayfinding';
import type {ExpansionCommitFn} from './ExpansionPanels';

export function CareerMobilityCard({state:s,catalog:c,commit,travel}:{state:CharacterState;catalog:GameCatalog;commit?:ExpansionCommitFn;travel?:(id:string,ticket?:VoyageTicket)=>void}){
 const v=mobilityCareerView(s,c),routes=useContext(DirectoryContext),[selected,setSelected]=useState<MobilityCareerTicket>();
 const [notice,setNotice]=useState('');
 if(!v?.relevant||!commit)return null;
 const {station,impact,here}=v,planet=(id:string)=>c.planets.find(p=>p.id===id)?.name??id;
 const destination=planet(s.currentPlanetId),posting=planet(station.employer.planetId),residence=registeredResidenceId(s),attendance=careerAttendance(s,c);
 const route=here?undefined:quoteCurrentVoyage(s,station.employer.planetId,c);
 const target=v.candidateJobs.find(o=>o.job.id===selected?.targetJobId),expected=selected?.kind==='leave'?v.departureTicket:target?.ticket;
 const stable=selected&&expected&&JSON.stringify(expected)===JSON.stringify(selected);
 const jump=(key:string)=>routes.find(x=>x.id==='jump-'+key&&!x.locked)?.action;
 return <section data-testid="career-mobility-card" data-posting-id={station.employer.planetId} data-station-id={s.currentPlanetId} className="rounded-xl border border-[#D79A58]/55 bg-[#17120A] p-3 space-y-3 text-xs text-[#CBD5E1]">
   <h3 className="text-sm font-bold text-white">{impact.currentJobDisplaced?'Posting under administrative change':'Your posting is on another world'}</h3><p><b>{station.job.title}</b> · {station.employer.name} · {posting}. Your current location is {destination}. {residence?<>Registered residence: {planet(residence)}.</>:'No registered residence on record.'}</p>
   {attendance.unpaidAway&&<p data-testid="career-unpaid-away" className="text-[#F4D18C]">Your appointment remains yours. If you advance the year while away, ordinary salary and service tenure are paused; no physical duties are available until a lawful return. This is not a dismissal.</p>}
   {impact.currentJobDisplaced&&<p data-testid="career-border-displacement-card">Current controller: {impact.controllerName}. Your real appointment is affected by the new administration; this is not an automatic dismissal or affiliation change.</p>}
   {route&&<div className="rounded border border-white/15 p-2 space-y-1"><b>Return to the actual posting · {posting}</b><p>{route.reason||actionCostLabel(s,route.apCost,route.fare)}. A trip changes current location, not employment or registered residence. Returning to the actual work station restores ordinary duty and pay eligibility if the appointment remains lawful.</p>{travel&&<button type="button" data-testid="career-return-posting" disabled={!!route.reason} onClick={()=>travel(station.employer.planetId,route.ticket)} className="min-h-[46px] rounded-lg border border-white/20 px-3 py-2 font-semibold text-[#93D5FF] disabled:opacity-45">Confirm travel · {actionCostLabel(s,route.apCost,route.fare)}</button>}</div>}
   {v.reason&&<p className="text-[#F4D18C]">{v.reason} No protected service, business or office is transferred.</p>}
   <p className="text-white font-semibold">Lawful employment options at {destination}</p>
   {v.candidateJobs.length===0&&<p>No eligible matching local alternative currently quoted. You may keep your actual posting, review the existing job registry, or consider legal travel.</p>}
   <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
   {v.candidateJobs.map(({job,ticket})=><button key={job.id} type="button" data-testid={'career-mobility-apply-'+job.id} onClick={()=>setSelected(ticket)} className="rounded-lg min-h-[46px] border border-white/15 px-3 py-2 text-left bg-[#101B28]"><b className="block text-white">Apply · {job.title}</b><span>Tier {job.rankTier} · {job.salary.toLocaleString()} base annual cr · {destination}. New application; prior rank not transferred.</span></button>)}
   {v.departureTicket&&<button type="button" data-testid="career-displaced-action-go_independent" onClick={()=>setSelected(v.departureTicket)} className="rounded-lg min-h-[46px] border border-white/15 p-2 text-left bg-[#101B28]"><b className="block text-white">Leave this posting</b>Close the actual appointment, not your affiliation or household.</button>}
   {jump('jobs')&&<button type="button" onClick={jump('jobs')} className="min-h-[46px] rounded-lg border border-white/15 p-2 text-left">Review job registry</button>}{jump('atlas')&&<button type="button" onClick={jump('atlas')} className="min-h-[46px] rounded-lg border border-white/15 p-2 text-left">Review legal travel destinations</button>}
   </div>
   {selected&&<div data-testid="career-mobility-terms" className="rounded-lg border border-[#D79A58]/60 p-3 space-y-2"><b className="text-white">{selected.kind==='leave'?'Confirm closure of current appointment':'Confirm application to '+(target?.job.title??'previously selected job')}</b><p>Existing appointment: {station.job.title} at {posting}. {selected.kind==='apply'?'Destination: '+destination+'. ':''}Affiliation, actual residence and cash are unchanged. No authority or previous tier travels automatically.</p>{!stable&&<p role="status">The posting or destination changed. Cancel and review current options.</p>}<div className="flex flex-wrap gap-2"><button type="button" data-testid="career-mobility-confirm" disabled={!stable} onClick={()=>{const result=resolveCareerMobility(s,c,selected);setNotice(result.message);setSelected(undefined);commit(result.state,result.message,result.success?'confirm':'hazard');}} className="min-h-[46px] rounded-lg bg-[#725225] text-[#FFE9B8] px-3 py-2 disabled:opacity-45 font-bold">Confirm exact appointment choice</button><button type="button" data-testid="career-mobility-cancel" onClick={()=>setSelected(undefined)} className="min-h-[46px] rounded border border-white/15 p-2">Cancel · keep posting</button></div></div>}
   {notice&&<p role="status" data-testid="career-mobility-feedback">{notice}</p>}
 </section>;
}
