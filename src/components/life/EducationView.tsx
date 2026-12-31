import { BookOpen, GraduationCap } from 'lucide-react';
import { actionCostLabel } from '../../engine/actionCostLabel';
import {
  enrollEducation, getEducationStatus, quoteEducationEnrollment, setEducationPaused, studyEducationYear,
} from '../../engine/simulation/education';
import { CollapsibleSection } from '../CollapsibleSection';
import type { useLifePanel } from './useLifePanel';

type Props = Pick<ReturnType<typeof useLifePanel>,
  | 'state' | 'catalog' | 'toggleSection' | 'isSectionVisible' | 'isSectionOpen' | 'runExpansion' | 'eduMult'
>;

export function EducationView({ panel }: { panel: Props }) {
  const { state, catalog, toggleSection, isSectionVisible, isSectionOpen, runExpansion, eduMult } = panel;
  if (!isSectionVisible('education')) return null;
  const status = getEducationStatus(state, catalog);
  const completed = (catalog.life.educationPrograms ?? []).filter(p => (state.completedEducationIds ?? []).includes(p.id));
  const programs = (catalog.life.educationPrograms ?? []).map(program => ({program, quote: quoteEducationEnrollment(state, program.id, catalog)}));
  const current = programs.filter(({program}) => state.age >= program.minAge || completed.some(p => p.id === program.id));
  const future = programs.filter(({program}) => !current.some(item => item.program.id === program.id));
  const renderProgram = ({program: prog, quote}: (typeof programs)[number]) => {
    const done = completed.some(p => p.id === prog.id), studying = status?.program?.id === prog.id;
    const sponsorDiscount = prog.cost - quote.cost - quote.scholarship;
    return (
      <article key={prog.id} className="rounded-xl border border-[#223042] bg-[#0D131B] p-3.5 flex flex-col justify-between gap-2.5 min-w-0" data-testid={`education-program-${prog.id}`}>
        <div className="min-w-0">
          <div className="flex items-start justify-between gap-2">
            <h4 className="text-sm font-semibold text-white break-words">{prog.name}</h4>
            <span className="font-mono-tabular text-[11px] text-[#4EBA87] shrink-0">+{prog.salaryBonusPct}% Pay</span>
          </div>
          <p className="text-xs text-[#CBD5E1] mt-1 leading-relaxed">{prog.description}</p>
          <p className="font-mono-tabular text-xs text-[#A9BACD] mt-1.5 leading-relaxed">
            {prog.years} {prog.years === 1 ? 'year' : 'years'} · Age {prog.minAge}+{prog.requiresForceSensitive ? ' · Force-sensitive only' : ''}
          </p>
          {!done && !studying && <p className="text-xs text-[#CBD5E1] mt-1 leading-relaxed" data-testid={`education-quote-${prog.id}`}>
            Tuition once: {actionCostLabel(state, quote.apCost, quote.cost)}
            {quote.scholarship > 0 && <span className="text-[#7FE0AE]"> · Scholarship −{quote.scholarship.toLocaleString()} cr</span>}
            {quote.sponsor && sponsorDiscount > 0 && <span className="text-[#7FE0AE]"> · {quote.sponsor.name} bursary −{sponsorDiscount.toLocaleString()} cr</span>}
          </p>}
          {!done && !studying && !quote.eligible && quote.reason && <p className="text-xs text-[#F4D18C] mt-1" data-testid={`education-block-${prog.id}`}>{quote.reason}</p>}
        </div>
        <button type="button" data-testid={`education-enroll-${prog.id}`} disabled={done || studying || !quote.eligible}
          onClick={() => runExpansion(enrollEducation(state, prog.id, catalog), 'promote')}
          className={`min-h-[44px] rounded-lg text-xs font-bold px-2 ${done ? 'bg-[#122B22] text-[#7FE0AE] border border-[#275442]' : studying ? 'bg-[#12263A] text-[#93D5FF] border border-[#2A4C6E]' : !quote.eligible ? 'bg-[#151D27] text-[#A9BACD] cursor-not-allowed' : 'bg-[#E0A43E] text-[#0B0F14] hover:bg-[#EBBA61]'}`}>
          {done ? 'Degree earned' : studying ? (status?.paused ? 'Enrolled · paused' : 'Enrolled') : quote.eligible ? `Enroll · ${actionCostLabel(state, quote.apCost, quote.cost)}` : 'Unavailable'}
        </button>
      </article>
    );
  };
  return (
    <CollapsibleSection id="life-academies" testId="life-education-section" title="Academies & education"
      subtitle="Earn qualifications through real study; pause and return if life interrupts."
      meta={`${completed.length}/${programs.length} degrees · +${Math.round((eduMult - 1) * 100)}% Pay`}
      metaAccentClass="text-[#7FE0AE]" icon={<GraduationCap className="w-5 h-5 text-[#4EBA87]" aria-hidden="true" />}
      open={isSectionOpen('education')} onToggle={() => toggleSection('education')}>
      <div className="p-4 sm:p-5 space-y-3" data-testid="education-content">
        {status && status.program ? (
          <section aria-label="Current education" data-testid="education-active" className="rounded-xl border border-[#4EA8DE]/40 bg-[#0F2030] p-3 space-y-2.5 min-w-0">
            <div className="flex items-start gap-2">
              <BookOpen className="w-5 h-5 text-[#93D5FF] shrink-0" aria-hidden="true" />
              <div className="min-w-0">
                <h4 className="text-sm font-semibold text-white">{status.program.name}</h4>
                <p className="text-xs text-[#93D5FF] leading-relaxed" data-testid="education-progress" aria-live="polite">{status.yearsCompleted} of {status.totalYears} years completed · {status.paused ? 'Paused' : `${status.yearsRemaining} remaining`}</p>
              </div>
            </div>
            <progress className="w-full h-2.5 accent-[#4EA8DE]" value={status.yearsCompleted} max={status.totalYears} aria-label="Years of study completed" />
            <p className="text-xs text-[#CBD5E1]" data-testid="education-paid">{status.tuitionPaid === undefined ? 'Legacy enrollment; exact tuition receipt unavailable.' : `${status.tuitionPaid.toLocaleString()} cr tuition already paid for this program.`} No additional tuition to resume.</p>
            <p className="text-xs leading-relaxed text-[#CBD5E1]" data-testid="education-next-year">
              {status.nextBlock ?? (status.studyRequired ? 'Study recorded for this year. Progress settles when you advance.' : 'This year of study settles when you advance, while eligible.')}
            </p>
            {status.studyRequired && !status.paused && (
              <div>
                <button type="button" data-testid="education-study-year" disabled={!!status.studyBlock}
                  onClick={() => runExpansion(studyEducationYear(state, catalog), 'confirm')}
                  className="w-full min-h-[44px] rounded-lg border border-[#4EA8DE]/50 bg-[#112D46] text-sm font-semibold text-[#BCE5FF] disabled:opacity-60">
                  {status.studiedThisYear ? 'Study complete this year' : `Study this year · ${actionCostLabel(state, 1, 0)}`}
                </button>
                {status.studyBlock && !status.studiedThisYear && <p className="text-xs text-[#F4D18C] mt-1">{status.studyBlock}</p>}
              </div>
            )}
            <div>
              <button type="button" data-testid={status.paused ? 'education-resume' : 'education-pause'}
                disabled={!!(status.paused ? status.resumeBlock : status.pauseBlock)}
                onClick={() => runExpansion(setEducationPaused(state, !status.paused, catalog), 'confirm')}
                className="w-full min-h-[44px] rounded-lg border border-white/20 bg-[#0A1724] px-3 text-xs font-semibold text-white disabled:opacity-60">
                {status.paused ? 'Resume study' : 'Pause study'} · 0 cr · 0 AP
              </button>
              {(status.paused ? status.resumeBlock : status.pauseBlock) && <p className="text-xs text-[#F4D18C] mt-1">{status.paused ? status.resumeBlock : status.pauseBlock}</p>}
              <p className="text-xs text-[#A9BACD] mt-1">Pausing retains completed years. Work, family and ordinary years remain available.</p>
            </div>
          </section>
        ) : state.age < 14 ? (
          <p data-testid="education-youth-alternative" className="text-sm text-[#CBD5E1] leading-relaxed">Formal degrees begin at age 14. For now, explore school projects, interests and age-appropriate learning in your youth chapters. You do not need to pay tuition to grow up.</p>
        ) : (
          <p className="text-xs text-[#CBD5E1] leading-relaxed">Tuition is paid once. Completing actual study earns the credential, not a guaranteed appointment or rank.</p>
        )}
        {current.length > 0 && <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">{current.map(renderProgram)}</div>}
        {future.length > 0 && <details className="rounded-lg border border-white/10 p-2.5">
          <summary className="min-h-[44px] py-2 text-sm font-semibold text-[#CBD5E1] cursor-pointer" data-testid="education-future-programs">Future qualifications ({future.length})</summary>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">{future.map(renderProgram)}</div>
        </details>}
      </div>
    </CollapsibleSection>
  );
}
