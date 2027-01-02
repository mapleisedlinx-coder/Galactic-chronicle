import {checkDiplomaticSummitAccess} from '../engine/ageAndRoleGates';
import {useState} from 'react';
import type {CharacterState,GameCatalog} from '../engine/types';
import {getFactionDiplomacyOptions,executeFactionDiplomacy} from '../engine/governance/diplomacy';
import {formatGalacticYear} from '../engine/enginePrimitives';
import {useGameState} from '../context/GameStateContext';
import type {ExpansionCommitFn} from './ExpansionPanels';
export function SovereignDiplomacyPanel({state:s,catalog:c,commit,onOpenSummit}:{state:CharacterState;catalog:GameCatalog;commit?:ExpansionCommitFn;onOpenSummit?:()=>void}){
 const [target,setTarget]=useState(''),[notice,setNotice]=useState(''),{latestStateRef}=useGameState();
 const targets=c.factions.filter(f=>f.id!==s.factionId&&c.eras.find(e=>e.id===s.eraId)?.activeFactions.includes(f.id)&&getFactionDiplomacyOptions(s,f.id,c).length);
 const selected=targets.find(f=>f.id===target)??targets[0],options=selected?getFactionDiplomacyOptions(s,selected.id,c):[];
 return <details data-testid="sovereign-diplomatic-channels" className="rounded-lg border border-[#41617A] bg-[#101B29] p-3 space-y-2 text-xs text-[#CBD5E1] min-w-0 break-words"><summary className="min-h-[44px] flex items-center cursor-pointer text-sm font-semibold text-white">Diplomacy · review other polities</summary>
  <p>Actual signed policies apply only to their recorded jurisdictions and duration. Trade and coalition terms cannot be assumed without actual consent. Public costs do not pay your household.</p>
  {onOpenSummit&&<button type="button" data-testid="sovereign-open-summit" onClick={onOpenSummit} disabled={!checkDiplomaticSummitAccess(s,c).allowed} className="min-h-[44px] w-full rounded border border-white/20 text-left px-2 text-white disabled:opacity-45">Open actual summit negotiation · {checkDiplomaticSummitAccess(s,c).allowed?'available':checkDiplomaticSummitAccess(s,c).reason}</button>}
  {selected?<><label className="block">Current diplomatic target<select data-testid="sovereign-diplomatic-target" value={selected.id} onChange={e=>setTarget(e.target.value)} className="block w-full min-h-[44px] rounded border border-white/20 bg-[#091523] text-white px-2">{targets.map(f=><option key={f.id} value={f.id}>{f.name}</option>)}</select></label><div className="grid grid-cols-1 md:grid-cols-2 gap-2">
   {options.map(q=><article key={q.id} data-testid={'sovereign-diplomatic-quote-'+q.id} className="rounded border border-white/15 p-2 space-y-1"><b className="text-white">{q.title}</b><p>{q.description}</p><p>Recorded posture: {q.currentPosture}</p><p className="text-[#93D5FF]">Public {q.costCredits.toLocaleString()} cr · {q.actionCost} AP{q.siteId?' · '+(c.planets.find(p=>p.id===q.siteId)?.name??q.siteId):''}{q.expiresYear!==undefined?' · Effect through '+formatGalacticYear(q.expiresYear):''}</p>{q.lockReason&&<p className="text-[#F4D18C]">{q.lockReason}</p>}<button type="button" data-testid={'sovereign-diplomatic-action-'+q.id} disabled={!q.unlocked||!q.signature||!commit} onClick={()=>{const latest=latestStateRef.current;if(!latest||!commit||!q.signature)return;const r=executeFactionDiplomacy(latest,selected.id,q.id,c,undefined,q.signature);setNotice(r.message);if(r.success)commit(r.state,r.message,'confirm');}} className="w-full min-h-[44px] rounded border border-white/20 text-left px-2 font-semibold text-[#93D5FF] disabled:opacity-45">{q.unlocked?'Enact current terms':'Unavailable'}</button></article>)}</div></>:<p>No verified diplomatic target is currently available in this era.</p>}
  {notice&&<p role="status">{notice}</p>}
 </details>;
}
