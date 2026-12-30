import { personalAmbitionHistory, personalAmbitionSummary } from '../engine/personalAmbition';
import type { CharacterState, GameCatalog } from '../engine/types';

/** Read-only companion to the optional annual agenda moment: the player's
 * actual progress stays visible even after they answer that moment this year. */
export function PersonalAmbitionOverview({state,catalog}:{state:CharacterState;catalog:GameCatalog}) {
  const summary=personalAmbitionSummary(state,catalog);
  const history=personalAmbitionHistory(state);
  if(!summary&&!history.length)return null;
  return <aside className="col-span-full rounded-xl border border-white/10 bg-black/20 px-3 py-3 text-xs leading-relaxed text-[#94A3B8]"
    aria-label="Personal ambition journal" data-testid="personal-ambition-overview">
    <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-1">
      <span className="font-semibold text-[#E2EAF4]">Personal ambition</span>
      {summary&&<span data-testid="personal-ambition-progress">{summary.detail}</span>}
    </div>
    {summary&&<div className="mt-1">
      <p className="font-medium text-[#F8FAFC] break-words">{summary.title}</p>
      <progress className="mt-1 block h-2 w-full accent-cyan-400" max={summary.target} value={summary.current}
        aria-label={summary.title+' progress'} aria-valuetext={summary.detail}/>
      <p className="mt-1">{summary.ready?'Goal reached. Record it in Your year when the ambition moment is available.':summary.guidance}</p>
    </div>}
    {!summary&&<p className="mt-1">No current ambition. Choose a new one when your next ambition moment appears in Your year.</p>}
    {history.length>0&&<details className="mt-2">
      <summary className="cursor-pointer font-medium text-[#CBD5E1]" data-testid="personal-ambition-history">Past ambitions ({history.length})</summary>
      <ul className="mt-2 space-y-1" data-testid="personal-ambition-history-list">
        {[...history].reverse().map(r=><li key={r.id} className="break-words">
          <span className="text-[#E2EAF4]">{r.title}</span>{' · age '+r.startedAge+'–'+r.endedAge+' · '}
          <span>{r.outcome==='completed'?'Fulfilled':r.outcome==='revised'?'Revised':'Released'} ({r.progress.toLocaleString()}/{r.target.toLocaleString()} {r.units})</span>
        </li>)}
      </ul>
    </details>}
  </aside>;
}
