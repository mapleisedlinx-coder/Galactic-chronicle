import { BookOpen, ChevronRight, GraduationCap } from 'lucide-react';
import { activeFormative, formativeRecords, formativeSummary, formativeTemplates } from '../../engine/people/formative';
import { formatGalacticYear } from '../../engine/enginePrimitives';
import type { CharacterState, GameCatalog } from '../../engine/types';

export function FormativeDigest({ state, catalog, onOpenDetails }: {
  state: CharacterState;
  catalog: GameCatalog;
  onOpenDetails?: () => void;
}) {
  if (!state.alive || state.prison || state.sandboxRules?.challenge != null) return null;
  const summary = formativeSummary(state), stage = summary.stage;
  const records = formativeRecords(state).filter(r => r.status === 'completed' || r.status === 'declined');
  if (!stage && !records.length) return null;
  const offer = activeFormative(state, catalog);
  const completed = summary.last;
  return (
    <section aria-label="Growing Up Galactic" className="lc-panel lc-body space-y-2 min-w-0 col-span-full" style={{gridColumn:'1 / -1'}}
      data-testid="growing-up-stage" data-stage={stage?.id ?? 'adult'}>
      <span className="lc-kicker inline-flex items-center gap-1.5"><GraduationCap size={16} aria-hidden="true" /> Growing Up Galactic</span>
      <h3 className="text-base font-bold text-white" data-testid="growing-up-stage-name">{stage ? stage.label : 'Early life memories'}{stage && ` · Age ${stage.minAge}–${stage.maxAge}`}</h3>
      {stage ? (
        <p className="text-xs text-[#CBD5E1] leading-relaxed">{stage.id === 'early' ? 'Caregivers guide safe play, attachment and curiosity.' : stage.id === 'school' ? 'Explore friends, local learning and projects in your own time.' : stage.id === 'teen' ? 'Develop your own interests, boundaries and supervised skills.' : 'Prepare for further study, an eligible first job or independent adulthood.'} These formative moments are optional.</p>
      ) : <p className="text-xs text-[#CBD5E1]">Your formative decisions stay part of your recorded life.</p>}
      {offer && (offer.phase === 'chapter' || offer.phase === 'recall') && (
        <a href="#current-year" className="flex min-h-[44px] items-center justify-between gap-2 rounded-lg border border-[#34465B] bg-[#132032] p-2.5 text-xs text-[#CBD5E1]" data-testid="growing-up-agenda-link">
          <span><b className="block text-sm text-white">{offer.title}</b> {offer.phase === 'recall' ? 'Optional recall' : 'Optional formative moment'} with {offer.actor.name} in Your year</span><ChevronRight size={18} className="shrink-0" aria-hidden="true" />
        </a>
      )}
      {completed && <p className="text-xs text-[#CBD5E1]" data-testid="growing-up-last-memory">Last memory: {formativeTemplates[completed.theme].title} · age {completed.age}</p>}
      {stage && onOpenDetails && (
        <button type="button" onClick={onOpenDetails} className="min-h-[44px] inline-flex items-center justify-between gap-2 rounded-lg px-3 py-2 border border-white/15 text-xs font-semibold text-[#CBE3FF]" data-testid="growing-up-open-details">
          <BookOpen size={16} aria-hidden="true" /> Learning &amp; youth details <ChevronRight size={17} aria-hidden="true" />
        </button>
      )}
      {records.length > 0 && (
        <details className="rounded-lg border border-white/10 p-2.5" data-testid="growing-up-memory-archive">
          <summary className="cursor-pointer min-h-[44px] py-2 text-xs font-semibold text-[#CBD5E1]">Recorded formative choices ({records.length})</summary>
          <ol className="space-y-2 text-xs text-[#CBD5E1]">
            {records.map(record => (
              <li key={record.id} className="border-t border-white/10 pt-2 break-words" data-testid={`formative-record-${record.status}`}>
                <span className="font-semibold block text-white">{formativeTemplates[record.theme].title} · age {record.age}</span>
                <p className="text-[#A9BACD]">{formatGalacticYear(record.year)} · {catalog.planets.find(p=>p.id===record.planetId)?.name ?? 'World recorded in history'} · {record.actorName} ({record.actorRole})</p>
                <p>{record.status === 'declined' ? 'You chose not to take part.' : record.outcome ?? 'Recorded experience.'}</p>
                {record.recall && <p className="mt-1 text-[#93D5FF]">Later recall · {record.recall.text}</p>}
              </li>
            ))}
          </ol>
        </details>
      )}
    </section>
  );
}
