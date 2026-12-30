import { BookOpenCheck, GitBranch, Clock3 } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useGameState } from '../../context/GameStateContext';
import { careerArcViews, careerArcHistory, resolveCareerArc, type CareerArcView } from '../../engine/careerArcs';
import { careerArcTimeline } from '../../engine/careerArcs/context';
import type { CharacterState, GameCatalog } from '../../engine/types';
import { formatGalacticYear } from '../../engine/enginePrimitives';
import type { ExpansionCommitFn } from '../ExpansionPanels';

const stages: Record<CareerArcView['stage'], string> = {
  decision: 'Career decision',
  return: 'Consequences return',
  legacy: 'Career legacy',
  inherited: 'Inherited connection',
};

interface Props {
  state: CharacterState;
  catalog: GameCatalog;
  commit: ExpansionCommitFn;
}

/** One career-arc surface on the existing assignment screen. The same
 * validated tickets and validated resolver power the My Life agenda. */
export function CareerArcCard({state,catalog,commit}: Props) {
  const {latestStateRef} = useGameState();
  const views = useMemo(() => careerArcViews(state,catalog), [state,catalog]);
  const history = useMemo(() => careerArcHistory(state), [state]);
  const [receipt,setReceipt] = useState<{owner:string;year:number;timeline:string;text:string;success:boolean}>();
  const currentReceipt = receipt?.owner === state.id && receipt.year === state.currentYear && receipt.timeline === careerArcTimeline(state) ? receipt : undefined;
  if (!views.length && !history.length && !currentReceipt) return null;

  function choose(view:CareerArcView, choice:string) {
    // The ticket belongs to this displayed decision; the live state can already
    // have changed through My Life, another assignment, or a rapid second tap.
    const latest = latestStateRef.current;
    if (!latest) return;
    const result = resolveCareerArc(latest,catalog,view.ticket,choice);
    const nextReceipt={owner:latest.id,year:latest.currentYear,timeline:careerArcTimeline(latest),text:result.message,success:result.success};
    // A duplicate tap must not replace the first successful consequence with
    // a stale-ticket warning after it has already been applied.
    setReceipt(previous => !result.success && previous?.success && previous.owner===nextReceipt.owner &&
      previous.year===nextReceipt.year && previous.timeline===nextReceipt.timeline ? previous : nextReceipt);
    if (result.success && result.state !== latest) commit(result.state,result.message,'confirm');
  }

  return <section data-testid="career-arc-card" aria-label="Career journey"
    className="space-y-3 rounded-xl border border-[#B9965A]/45 bg-[#101A25] p-3 sm:p-4">
    <header className="flex items-start gap-2">
      <BookOpenCheck className="w-5 h-5 text-[#E0A43E] shrink-0 mt-0.5" aria-hidden="true"/>
      <div className="min-w-0">
        <h3 className="text-sm font-semibold text-[#F8FAFC]">Career journey</h3>
        <p className="mt-1 text-xs leading-relaxed text-[#B2C0D0]">Your professional decisions and their later consequences. These same moments are available in My Life.</p>
      </div>
    </header>
    {currentReceipt && <p role="status" aria-live="polite" data-testid="career-arc-receipt"
      className={'break-words rounded-lg px-3 py-2 text-xs leading-relaxed ' +
        (currentReceipt.success?'border border-[#4EBA87]/40 bg-[#10291F] text-[#A9E6C6]':'border border-[#E0A43E]/40 bg-[#2C2111] text-[#F4D18C]')}>
      {currentReceipt.text}
    </p>}
    {views.map(view => <article key={view.id} data-testid={'career-arc-view-'+view.id}
      data-stage={view.stage} className="min-w-0 space-y-2 border-t border-[#34475C] pt-3">
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <span className="inline-flex items-center gap-1 rounded border border-[#34475C] px-2 py-1 text-xs text-[#D5C192]">
          {view.stage==='return'?<Clock3 size={13} aria-hidden/>:<GitBranch size={13} aria-hidden/>}
          {stages[view.stage]}
        </span>
        <span className="text-xs text-[#94A3B8]">{view.dueYear===state.currentYear?'This year':'Available from '+formatGalacticYear(view.dueYear)}</span>
      </div>
      <h4 className="break-words text-sm font-semibold text-[#F8FAFC]">{view.title}</h4>
      <p className="break-words text-xs leading-relaxed text-[#CAD7E4]">{view.text}</p>
      {view.stage==='inherited' && <p className="text-xs leading-relaxed text-[#D5C192]">{view.scope}</p>}
      <div className="grid gap-2 md:grid-cols-2">
        {view.choices.map(choice => <button key={choice.id} type="button"
          data-testid={'career-arc-action-'+view.id+'-'+choice.id} disabled={!!choice.lock}
          className="min-h-[52px] w-full min-w-0 rounded-lg border border-[#34475C] bg-[#182739] p-3 text-left hover:border-[#E0A43E] focus-visible:outline-2 focus-visible:outline-[#E0A43E] disabled:cursor-not-allowed disabled:opacity-55"
          onClick={() => choose(view,choice.id)}>
          <span className="block break-words text-sm font-semibold text-[#F8FAFC]">{choice.label}</span>
          <span className="mt-1 block break-words text-xs leading-relaxed text-[#C3CFDF]">{choice.detail}</span>
          {choice.lock && <span className="mt-1 block break-words text-xs font-semibold text-[#F4D18C]">{choice.lock}</span>}
        </button>)}
      </div>
    </article>)}
    {!views.length && history.length > 0 && <p className="text-xs text-[#B2C0D0]">No new career-journey decision is ready right now. Your earlier decisions remain on the record.</p>}
    {history.length > 0 && <details data-testid="career-arc-history" className="min-w-0 rounded-lg border border-[#34475C] bg-[#0D141F]">
      <summary className="cursor-pointer px-3 py-3 text-xs font-semibold text-[#E2D9C3] min-h-[44px]">Career journey history · {history.length}</summary>
      <ol className="divide-y divide-[#34475C] px-3 pb-2">
        {history.map(entry => <li key={entry.id} data-testid={'career-arc-history-entry-'+entry.id} className="min-w-0 space-y-1 py-2">
          <strong className="block break-words text-xs text-[#F8FAFC]">{entry.title}</strong>
          <p className="text-xs text-[#94A3B8]">{entry.careerLabel} · {formatGalacticYear(entry.year)}</p>
          <p className="break-words text-xs leading-relaxed text-[#C3CFDF]">{entry.summary}</p>
        </li>)}
      </ol>
    </details>}
  </section>;
}
