import type {CharacterState,GameCatalog,HobbyId} from '../engine/types';
import {getHobbyTracks,readAnnualInterest,setAnnualInterest,getInterestContacts,shareAnnualInterest,practiceQuietInterest,getQuietInterestBlock,interestAvailability} from '../engine/daily/hobbies';
import {getUsualRoutine,getUsualRoutineOptions,pinUsualRoutine,runUsualRoutine} from '../engine/daily/routines';
import type {UsualRoutineId} from '../engine/model/lore';
type Result={state:CharacterState;success:boolean;message:string};
const btn='min-h-[44px] rounded-md border border-white/15 px-2 py-1.5 text-xs font-semibold text-[#DDE7EF] disabled:opacity-40';
export function UsualRoutineControls({state,catalog,run,surface=''}:{state:CharacterState;catalog:GameCatalog;run:(r:Result)=>void;surface?:string}) {
  const usual=getUsualRoutine(state,catalog),opts=getUsualRoutineOptions(state,catalog);
  return <div data-testid={surface+"usual-routine-controls"} className="space-y-2">
    <p className="text-xs text-[#A9B9CB]">Optional habit · No credits spent. Autopilot repeats only when eligible, at most once per year.</p>
    <label className="block text-xs font-semibold text-[#DDE7EF]">Usual routine
      <select data-testid={surface+"usual-routine-select"} className="block w-full min-h-[44px] mt-1 rounded-md bg-[#101C2C] text-[#DDE7EF] border border-white/15 px-2 text-xs"
        value={usual.routineId??''} onChange={e=>run(pinUsualRoutine(state,(e.target.value||null) as UsualRoutineId|null,catalog))}>
        <option value="">Off</option>
        {opts.map(o=><option key={o.id} value={o.id} disabled={!o.pinAllowed&&usual.routineId!==o.id}>{o.label} · {o.ap} AP · 0 cr{!o.pinAllowed&&o.reason?" · "+o.reason:""}</option>)}
      </select>
    </label>
    {usual.routineId&&<div className="flex flex-wrap items-center gap-2">
      <button type="button" data-testid={surface+"usual-routine-run"} disabled={usual.status!=='ready'} className={btn} onClick={()=>run(runUsualRoutine(state,catalog))}>Do once now</button>
      <span className="text-xs text-[#A9B9CB]">{usual.reason??'Ready this year'}</span>
      <button type="button" data-testid={surface+"usual-routine-off"} className={btn} onClick={()=>run(pinUsualRoutine(state,null,catalog))}>Opt out</button>
    </div>}
    {usual.recap&&<p data-testid={surface+"usual-routine-recap"} className="text-xs text-[#A9B9CB]">Last recap: {usual.recap}</p>}
  </div>;
}
export function LocalInterestsCard({state,catalog,run,surface=''}:{state:CharacterState;catalog:GameCatalog;run:(r:Result)=>void;surface?:string}) {
  const goal=readAnnualInterest(state);const hobbies=getHobbyTracks(catalog);
  const selected=hobbies.find(h=>h.id===goal?.hobbyId);
  const blocked=getQuietInterestBlock(state,catalog);
  return <details data-testid={surface+"annual-interest-card"} className="rounded-xl border border-white/10 bg-[#111B28] p-3 space-y-2">
    <summary className="min-h-[44px] cursor-pointer text-sm font-semibold flex items-center">Small joys & usual routines</summary>
    <div className="space-y-2">
      {!goal?<><p className="text-xs text-[#A9B9CB]">One optional interest each year; record a real practice here. No new currency, payout, or mandatory task.</p>
      <label className="block text-xs font-semibold text-[#DDE7EF]">Annual interest<select data-testid={surface+"annual-interest-select"} value="" className="block min-h-[44px] w-full mt-1 rounded-md bg-[#101C2C] border border-white/15 px-2"
      onChange={e=>{if(e.target.value)run(setAnnualInterest(state,e.target.value as HobbyId,catalog));}}>
      <option value="">None</option>{hobbies.map(h=>{const why=interestAvailability(state,catalog,h.id);return <option key={h.id} value={h.id} disabled={!!why}>{h.name}{why?' · '+why:''}</option>;})}
      </select></label></>:<p data-testid={surface+"annual-interest-status"} className="text-xs text-[#DDE7EF]"><b>{selected?.name??goal.hobbyId}</b> · {goal.status==='completed'?'Practice completed; recorded memento':goal.status==='declined'?'Declined this year':'0/1 practice sessions'}</p>}
      {goal?.status==='active'&&<><div className="flex flex-wrap gap-2"><button type="button" className={btn} data-testid={surface+"interest-practice"} disabled={!!blocked} onClick={()=>run(practiceQuietInterest(state,catalog))}>Quiet practice · 1 AP · 0 cr</button>
      <button type="button" className={btn} data-testid={surface+"interest-decline"} onClick={()=>run(setAnnualInterest(state,null,catalog))}>Decline</button></div>
      {blocked&&<p className="text-xs text-[#A9B9CB]">{blocked}</p>}
      {!blocked&&getInterestContacts(state).map(c=><button key={c.id} type="button" className={btn+' block w-full text-left'} data-testid={surface+'interest-share-'+c.id} onClick={()=>run(shareAnnualInterest(state,c.id,catalog))}>Share with {c.name} · 1 AP · 0 cr</button>)}
      </>}
      <UsualRoutineControls state={state} catalog={catalog} run={run} surface={surface}/>
    </div>
  </details>;
}
