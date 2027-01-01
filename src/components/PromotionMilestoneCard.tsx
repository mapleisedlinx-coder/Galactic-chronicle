import {useGameState} from '../context/GameStateContext';
import {evaluatePinnedGoalProgress,setPinnedTodayGoal} from '../engine/todayDeck';
import {isScenarioCurrentJob} from '../engine/sovereignScenario/model';
import type {CharacterState,GameCatalog} from '../engine/types';
import type {ExpansionCommitFn} from './ExpansionPanels';

export function PromotionMilestoneCard({state,catalog,commit}:{state:CharacterState;catalog:GameCatalog;commit?:ExpansionCommitFn}){
 const {latestStateRef}=useGameState();
 if(!commit||!state.alive||state.prison||state.age<16||state.sandboxRules?.challenge!=null||isScenarioCurrentJob(state))return null;
 const pinned=state.pinnedTodayGoalId==='earn_promotion';
 const p=pinned?evaluatePinnedGoalProgress(state,'earn_promotion',catalog):undefined;
 const repin=p?.status==='complete'||p?.status==='reselect';
 const change=(goal:'earn_promotion'|null)=>{
  const current=latestStateRef.current;
  if(!current||current!==state)return;
  const next=setPinnedTodayGoal(current,goal);
  commit(next,goal?'Pinned actual next earned promotion.':'Cleared promotion goal.','nav');
 };
 if(!p)return <button type="button" data-testid="promotion-goal-pin" className="min-h-[44px] w-full rounded-lg border border-[#49617B] p-2 text-xs text-[#CBD5E1] text-left" onClick={()=>change('earn_promotion')}>Pin next earned promotion to My Life</button>;
 return <details className="rounded-lg border border-[#38586B] p-3 space-y-2 text-xs text-[#CBD5E1]" data-testid="promotion-milestone-card" data-status={p.status} open={p.status==='ready'||p.status==='reselect'||p.completed}>
  <summary tabIndex={0} className="min-h-[44px] cursor-pointer font-semibold text-white">Pinned promotion · {p.completed?'Earned':p.status==='ready'?'Ready for review':p.status==='reselect'?'Choose current posting':'Working toward it'}</summary>
  <p data-testid="promotion-goal-progress">{p.progressText}</p>
  {p.gaps?.length&&<ul className="list-disc pl-5" data-testid="promotion-goal-gaps">{p.gaps.map(gap=><li key={gap}>{gap}</li>)}</ul>}
  <p>{p.completed?'Recorded promotion from the real pinned appointment.':p.status==='ready'?'All current requirements are ready. Complete the actual promotion review; readiness alone does not count.':'Goal progress uses the real appointment and current requirements. No extra reward or action is granted for pinning.'}</p>
  <div className="flex flex-wrap gap-2">{repin&&<button type="button" data-testid="promotion-goal-repin" className="min-h-[44px] rounded border border-[#D9B978] p-2 text-[#F4D18C]" onClick={()=>change('earn_promotion')}>Pin next promotion from current role</button>}<button type="button" className="min-h-[44px] rounded border border-[#475569] p-2" data-testid="promotion-goal-unpin" onClick={()=>change(null)}>Unpin</button></div>
 </details>;
}
