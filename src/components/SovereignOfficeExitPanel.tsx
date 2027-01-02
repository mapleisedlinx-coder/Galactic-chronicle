import {useContext,useState} from 'react';
import type {CharacterState,GameCatalog} from '../engine/types';
import {sovereignOfficeExitQuote,leaveSovereignOffice} from '../engine/sovereignScenario/exit';
import {DirectoryContext} from './wayfinding';
import {useGameState} from '../context/GameStateContext';
import type {ExpansionCommitFn} from './ExpansionPanels';
import {money} from './SovereignPublicAccount';
export function SovereignOfficeExitPanel({state:s,catalog:c,commit}:{state:CharacterState;catalog:GameCatalog;commit?:ExpansionCommitFn}){
 const q=sovereignOfficeExitQuote(s,c),routes=useContext(DirectoryContext),{latestStateRef}=useGameState(),[selection,select]=useState<{ticket:string;mode:'abdicate'|'retire'}>(),[notice,setNotice]=useState('');
 const personal=routes.find(x=>x.id==='jump-year'&&!x.locked)?.action;
 const valid=selection&&q?.ticket===selection.ticket;
 return <section data-testid="sovereign-personal-office" className="rounded-lg border border-white/15 p-3 space-y-2 text-xs text-[#CBD5E1]">
  <h3 className="text-sm font-bold text-white">Your position and ordinary life</h3><p>Private relationships, health, household and estate are independent of the public institution.</p>
  {personal&&<button type="button" onClick={personal} data-testid="sovereign-private-life" className="min-h-[44px] w-full rounded border border-white/20 text-left px-3 text-white">Open ordinary My Life decisions</button>}
  {q&&<><button type="button" data-testid="sovereign-exit-review" onClick={()=>select({ticket:q.ticket,mode:'abdicate'})} disabled={!!q.reason||!commit} className="w-full min-h-[44px] rounded border border-[#D79A58]/50 px-3 text-left text-[#F4D18C] disabled:opacity-45">Review leaving office</button>{q.reason&&<p className="text-[#F4D18C]">{q.reason}</p>}
   {q.source==='earned'&&<><button type="button" data-testid="sovereign-retire-review" onClick={()=>select({ticket:q.ticket,mode:'retire'})} disabled={!q.retireEligible||!!q.reason||!commit} className="w-full min-h-[44px] rounded border border-white/20 text-left px-3 disabled:opacity-45">Review lawful retirement</button>{!q.retireEligible&&q.retireReason&&<p>{q.retireReason}</p>}</>}
  </>}
  {selection&&<div data-testid="sovereign-exit-terms" className="rounded-lg border border-[#D79A58]/55 p-3 space-y-2"><b className="text-white">{selection.mode==='retire'?'Retire from':'Leave'} {q?.title??'recorded office'}?</b><p>{q?.detail}</p><p>Private departure cost {money(q?.privateCost??0)}. Public resources stay with the institution. No office or rank is inherited by family.</p>{selection.mode==='retire'&&q&&<p>Actual eligible earned retirement bonus {money(q.retirementBonus)} · annual private pension {money(q.annualPension)}.</p>}
  {!valid&&<p role="status">Terms changed. Cancel and review the current office.</p>}
  <div className="flex flex-wrap gap-2"><button type="button" data-testid="sovereign-exit-confirm" disabled={!valid||!!q?.reason||(selection.mode==='retire'&&!q?.retireEligible)||!commit} onClick={()=>{const latest=latestStateRef.current;if(!latest||!commit)return;const r=leaveSovereignOffice(latest,c,selection.ticket,selection.mode);setNotice(r.message);select(undefined);if(r.success){commit(r.state,r.message,'confirm');personal?.();}}} className="min-h-[44px] px-3 py-2 rounded bg-[#765723] text-[#FFE9BE] font-bold disabled:opacity-45">Confirm departure</button><button type="button" data-testid="sovereign-exit-cancel" onClick={()=>select(undefined)} className="min-h-[44px] px-3 py-2 rounded border border-white/20">Stay in office</button></div></div>}
  {notice&&<p role="status" data-testid="sovereign-exit-feedback">{notice}</p>}
 </section>;
}
