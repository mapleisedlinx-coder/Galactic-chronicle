import {SovereignPublicMandates} from './SovereignPublicMandates';
import type {GameActionId} from './ActionLauncherGrid';
import {SovereignDiplomacyPanel} from './SovereignDiplomacyPanel';
import {useState,useContext} from 'react';
import type {CharacterState,GameCatalog} from '../engine/types';
import {sovereignScenarioRecord,sovereignScenarioDefinition,sovereignAppointment} from '../engine/sovereignScenario/model';
import {SovereignOfficeExitPanel} from './SovereignOfficeExitPanel';
import {getSovereignTreasuryView,readSovereignTreasury} from '../engine/sovereignScenario/treasury';
import {formatGalacticYear} from '../engine/enginePrimitives';
import {DirectoryContext} from './wayfinding';
import {useGameState} from '../context/GameStateContext';
import {SovereignCouncilPanel} from './SovereignCouncilPanel';
import {SovereignGovernmentAgenda} from './SovereignGovernmentAgenda';
import {SovereigntyStatecraftDeck} from './SovereigntyStatecraftDeck';
import {getSovereigntyStatecraftOptions,executeSovereigntyStatecraftAction} from '../engine/engine';
import {SovereignTreasuryActions} from './SovereignTreasuryActions';
import {SovereignPublicAccount,money} from './SovereignPublicAccount';
import type {ExpansionCommitFn} from './ExpansionPanels';
const situations={established:'Established government',fragile:'Fragile government','inherited-crisis':'Inherited crisis'} as const;
export function SovereignScenarioPanel({state:s,catalog:c,commit,archiveOnly=false,onSelectAction}:{state:CharacterState;catalog:GameCatalog;commit?:ExpansionCommitFn;archiveOnly?:boolean;onSelectAction?:(id:GameActionId)=>void}){
 const r=sovereignScenarioRecord(s),d=sovereignScenarioDefinition(r?.templateId),appointment=sovereignAppointment(s,c),view=getSovereignTreasuryView(s,c),routes=useContext(DirectoryContext);
 const {latestStateRef}=useGameState();
 const [notice,setNotice]=useState('');
 if(archiveOnly&&(!r||r.endedYear===undefined))return null;
 const active=!!appointment;
 const jump=(key:string)=>routes.find(x=>x.id==='jump-'+key&&!x.locked)?.action;
 if(!r||!d)return <section data-testid="sovereign-command-room" className="rounded-xl border border-[#D79A58]/50 p-3 text-xs text-[#CBD5E1]">No valid recorded sovereign appointment is available. Public powers remain locked; continue ordinary life.{jump('year')&&<button type="button" data-testid="sovereign-private-life" onClick={jump('year')} className="block min-h-[44px] w-full rounded border border-white/20 mt-2 px-3 text-left text-white">Open ordinary My Life decisions</button>}</section>;
 const location=c.planets.find(p=>p.id===r.siteId)?.name??r.siteId,faction=c.factions.find(f=>f.id===r.factionId)?.name??r.factionId;
 if(archiveOnly&&view?.source==='earned'){
   const stored=readSovereignTreasury(s.sovereignTreasury,s);
   const prior=stored&&[stored,...(stored.prior??[])].find(x=>x.source!=='earned'&&x.jobId===r.jobId&&x.polity===r.factionId&&x.siteId===r.siteId&&x.startedYear===r.startedYear);
   return <section data-testid="sovereign-archive-panel" className="rounded-xl border border-[#41617A] bg-[#101B29] p-3 space-y-2 text-xs text-[#CBD5E1] break-words">
    <h2 className="text-white font-semibold">{d.title} · former scenario</h2><p>{faction} · {location} · Office ended {formatGalacticYear(r.endedYear!)}. Your later earned office is a separate appointment and public account.</p>
    {prior?<div data-testid="former-sovereign-public-account" className="rounded border border-white/15 p-2"><b className="text-white">Validated former institutional account · historical only</b><p>Retained public cash <strong data-testid="former-sovereign-public-cash">{money(prior.balance.cash)}</strong> · Former restitution due {money(prior.balance.restitutionDue)}. This is not current public spending capacity or private income. Actual settled history: {prior.history.length} receipt(s).</p></div>:<p>No validated former scenario account available in this save. No historical cash is invented.</p>}
    {view.active?<p>Your actual current governing room holds the separate current budget and any signed prior restitution repayment.</p>:<SovereignTreasuryActions state={s} catalog={c} commit={commit} archiveOnly/>}
   </section>;
 }
 return <section data-testid={archiveOnly?'sovereign-archive-panel':'sovereign-command-room'} className="rounded-xl border border-[#41617A] bg-[#101B29] p-3 sm:p-4 space-y-3 text-xs text-[#CBD5E1] min-w-0">
   <header><span className="text-[#93D5FF] font-semibold">{archiveOnly?'Former ruler · retained institutional record':'Isolated ruler scenario'}</span><h2 data-testid="sovereign-room-title" className="font-bold text-lg text-white break-words">{d.title}</h2><p>{faction} · {location} · {situations[r.situation]} · documented scenario appointment, Tier {d.rankTier}</p><p>{archiveOnly?'Office ended '+formatGalacticYear(r.endedYear!)+'. Public authority is no longer available.':active?'Actual office authority here is active.':'You do not currently exercise valid site-bound office authority. Personal life and travel remain available; public controls are locked.'}</p><p>Scenario appointment, not an earned promotion or a grant of every career power. Ordinary household and public resources remain separate.</p></header>
   {!archiveOnly&&active&&<SovereignGovernmentAgenda state={s} catalog={c} commit={commit}/>}
   <SovereignPublicAccount state={s} catalog={c} view={view}/>
   {!archiveOnly&&<SovereignCouncilPanel state={s} catalog={c} commit={commit}/>}
   {!archiveOnly&&active&&<SovereignDiplomacyPanel state={s} catalog={c} commit={commit} onOpenSummit={onSelectAction?()=>onSelectAction('diplomatic_summit'):undefined}/>}
   {!archiveOnly&&active&&commit&&<SovereigntyStatecraftDeck options={getSovereigntyStatecraftOptions(s,c)} catalog={c} defaultOpen={false} onExecute={(id,signature)=>{const latest=latestStateRef.current;if(!latest)return;const next=executeSovereigntyStatecraftAction(latest,id,c,undefined,signature);setNotice(next.message);if(next.outcome!=='blocked')commit(next.state,next.message,next.outcome==='success'?'victory':'hazard');}}/>}
   {!archiveOnly&&active&&<SovereignPublicMandates state={s} catalog={c} commit={commit} includeFortify collapsed/>}
   <SovereignTreasuryActions state={s} catalog={c} commit={commit} archiveOnly={archiveOnly}/>
   {!archiveOnly&&<SovereignOfficeExitPanel state={s} catalog={c} commit={commit}/>}
   {notice&&<p role="status" data-testid="sovereign-action-feedback">{notice}</p>}
 </section>;
}
