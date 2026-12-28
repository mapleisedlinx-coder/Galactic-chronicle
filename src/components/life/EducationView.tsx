import { tuitionQuote } from '../../engine/sharedLife';
import { BookOpen, GraduationCap } from 'lucide-react';
import { enrollEducation } from '../../engine/engine';
import { CollapsibleSection } from '../CollapsibleSection';
import type { useLifePanel } from './useLifePanel';

type Props = Pick<ReturnType<typeof useLifePanel>,
  | 'state'
  | 'catalog'
  | 'toggleSection'
  | 'isSectionVisible'
  | 'isSectionOpen'
  | 'runExpansion'
  | 'eduMult'
>;

export function EducationView({ panel }: { panel: Props }) {
  const {
    state,
    catalog,
    toggleSection,
    isSectionVisible,
    isSectionOpen,
    runExpansion,
    eduMult,
  } = panel;

  return (
    <>
      {isSectionVisible('education') && (
        <CollapsibleSection
          id="life-academies"
          testId="life-education-section"
          title="Academies & Galactic Education"
          subtitle="Earn permanent degrees for stat mastery and lifetime career salary multipliers"
          meta={`${(state.completedEducationIds ?? []).length}/${(catalog.life.educationPrograms ?? []).length} Degrees · +${Math.round((eduMult - 1) * 100)}% Pay`}
          metaAccentClass="text-[#4EBA87]"
          icon={<GraduationCap className="w-5 h-5 text-[#4EBA87]" aria-hidden="true" />}
          open={isSectionOpen('education')}
          onToggle={() => toggleSection('education')}
        >
          <div className="p-4 sm:p-5 space-y-3">
            {state.activeEducation && (
              <div className="rounded-xl border border-[#4EA8DE]/40 bg-[#0F2030] p-3 text-xs flex items-center justify-between gap-2">
                <div>
                  <div className="font-semibold text-white">
                    Currently Studying: {state.activeEducation.programName}
                  </div>
                  <div className="text-[#93D5FF] font-mono-tabular mt-0.5">
                    {state.activeEducation.yearsRemaining} year(s) until graduation (progresses on Age Up)
                  </div>
                </div>
                <BookOpen className="w-5 h-5 text-[#4EA8DE] shrink-0" aria-hidden="true" />
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
              {(catalog.life.educationPrograms ?? []).map((prog) => {
                const done = (state.completedEducationIds ?? []).includes(prog.id);
                const studying = state.activeEducation?.programId === prog.id;
                const { sponsor, cost, scholarship } = tuitionQuote(state, prog.cost);
                const canAfford = state.credits >= cost;
                const ageOk = state.age >= prog.minAge;
                const forceOk = !prog.requiresForceSensitive || state.forceSensitive;
                const disabled =
                  done ||
                  Boolean(state.activeEducation) ||
                  !canAfford ||
                  !ageOk ||
                  !forceOk ||
                  Boolean(state.prison) ||
                  !state.alive;

                return (
                  <div
                    key={prog.id}
                    className="rounded-xl border border-[#223042] bg-[#0D131B] p-3.5 flex flex-col justify-between gap-2.5"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <div className="text-sm font-semibold text-white">{prog.name}</div>
                        <span className="font-mono-tabular text-[11px] text-[#4EBA87] shrink-0">
                          +{prog.salaryBonusPct}% Pay
                        </span>
                      </div>
                      <p className="text-xs text-[#94A3B8] mt-1">{prog.description}</p>
                      <div className="font-mono-tabular text-[11px] text-[#7B8BA0] mt-1.5">
                        {prog.years} yrs · Age {prog.minAge}+ · Tuition {cost.toLocaleString()} cr
                        {scholarship>0 && !done && !studying && <span className="text-[#4EBA87]"> · School scholarship −{scholarship} cr</span>}
                        {sponsor && !done && !studying && <span className="text-[#4EBA87]"> · {sponsor.name} saved you {prog.cost - cost - scholarship} cr</span>}
                        {prog.requiresForceSensitive ? ' · Force-Sensitive' : ''}
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={disabled}
                      onClick={() => runExpansion(enrollEducation(state, prog.id, catalog), 'promote')}
                      className={`min-h-[40px] rounded-lg text-xs font-bold ${
                        done
                          ? 'bg-[#122B22] text-[#4EBA87] border border-[#275442]'
                          : studying
                            ? 'bg-[#12263A] text-[#7DD3FC] border border-[#2A4C6E]'
                            : disabled
                              ? 'bg-[#151D27] text-[#5B6B7F] cursor-not-allowed'
                              : 'bg-[#E0A43E] text-[#0B0F14] hover:bg-[#EBBA61]'
                      }`}
                    >
                      {done
                        ? 'Degree Earned'
                        : studying
                          ? 'Enrolled'
                          : !forceOk
                            ? 'Requires Force Sensitivity'
                            : !ageOk
                              ? `Age ${prog.minAge}+`
                              : `Enroll (${cost.toLocaleString()} cr)`}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </CollapsibleSection>
      )}
    </>
  );
}
