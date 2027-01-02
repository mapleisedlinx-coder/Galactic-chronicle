import { useMemo, useState } from 'react';
import { ClipboardCheck } from 'lucide-react';
import { careerProjectView, resolveCareerProject } from '../../engine/careerWork';
import { useGameState } from '../../context/GameStateContext';
import type { CharacterState, GameCatalog } from '../../engine/types';
import type { ExpansionCommitFn } from '../ExpansionPanels';

const stageNames={offer:'Plan the work',active:'Assignment underway',review:'Review the actual evidence',completed:'Reviewed and recorded',closed:'Earlier appointment closed'} as const;

/** Same real appointment-specific project and action ticket used by the
 * engine; the UI never awards duty proof, qualification, merit or rank. */
export function CareerProjectCard({state,catalog,commit}:{state:CharacterState;catalog:GameCatalog;commit:ExpansionCommitFn}){
 const {latestStateRef}=useGameState();
 const view=useMemo(()=>careerProjectView(state,catalog),[state,catalog]);
 const [notice,setNotice]=useState<{owner:string;year:number;route:string;message:string}>();
 const route=state.timeline?.id??state.id;
 if(!view)return null;
 const feedback=notice?.owner===state.id&&notice.year===state.currentYear&&notice.route===route?notice.message:undefined;
 return <section data-testid="career-project-card" data-kind={view.kind} data-stage={view.stage} className="rounded-xl border border-[#41687D] bg-[#102331] p-3 space-y-2.5 min-w-0 text-xs" aria-label="Appointment-specific work">
   <div className="flex items-start gap-2"><ClipboardCheck size={20} className="text-[#93D5FF] shrink-0" aria-hidden="true"/>
    <div className="min-w-0 flex-1"><p className="text-[#93D5FF] font-semibold">{stageNames[view.stage]}</p><h3 className="text-sm font-bold text-white break-words">{view.title}</h3><p data-testid="career-project-appointment" className="text-[#CBD5E1] break-words">{view.appointmentTitle} · {view.employerName} · {view.planetName}</p></div>
   </div>
   <p data-testid="career-project-situation" className="text-[#E2E8F0] leading-relaxed break-words">{view.text}</p>
   <p data-testid="career-project-scope" className="text-[#A9CBDB] break-words">{view.scope}</p>
   <section data-testid="career-project-evidence" className="rounded-lg border border-white/15 bg-[#0B1722] p-2.5 space-y-1">
     <h4 className="font-semibold text-white">Actual work and evidence</h4>
     {view.evidence.length?<ul className="space-y-1 text-[#CBD5E1]">{view.evidence.map((e,i)=><li key={i} className="break-words">• {e}</li>)}</ul>:<p className="text-[#CBD5E1]">No recorded project evidence yet.</p>}
   </section>
   {view.choices.map(choice=><button type="button" key={choice.id} data-testid={'career-project-'+choice.id} disabled={!!choice.lock} className="w-full min-h-[48px] rounded-lg border border-[#42617A] bg-[#142B3A] hover:border-[#93D5FF] text-left px-3 py-2 text-white disabled:opacity-55 disabled:cursor-not-allowed" onClick={()=>{
     const latest=latestStateRef.current;
     if(!latest||latest!==state){setNotice({owner:state.id,year:state.currentYear,route,message:'Your appointment or project has changed. Review the fresh terms before deciding.'});return;}
     const next=resolveCareerProject(latest,catalog,view.ticket,choice.id);
     if(next===latest){setNotice({owner:state.id,year:state.currentYear,route,message:'This project decision is not available under the current terms.'});return;}
     const entry=next.chronicle.find(e=>!latest.chronicle.some(old=>old.id===e.id));
     const message=entry?.body??choice.label;setNotice({owner:state.id,year:state.currentYear,route,message});commit(next,message,'confirm');
   }}>
     <span className="block font-semibold text-sm break-words">{choice.label}</span>
     <span className="block text-xs text-[#CBD5E1] break-words mt-1">{choice.detail}</span>
     {choice.lock&&<span data-testid={'career-project-lock-'+choice.id} className="block text-[#F4D18C] text-xs break-words mt-1">{choice.lock}</span>}
   </button>)}
   {feedback&&<p role="status" data-testid="career-project-receipt" className="text-[#95E3CF] break-words">{feedback}</p>}
 </section>;
}
