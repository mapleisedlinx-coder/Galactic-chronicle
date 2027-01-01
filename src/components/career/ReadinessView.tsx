import { Briefcase } from 'lucide-react';
import { CollapsibleSection } from '../CollapsibleSection';
import { CareerLifeDeskCard, MilitaryAndRegimeOverhaulCard } from '../LivingCareerOverhaulCards';
import type { useCareerPanel } from './useCareerPanel';

type Props = Pick<ReturnType<typeof useCareerPanel>,
  | 'state'
  | 'catalog'
  | 'onPromote'
  | 'onExecuteJobOperation'
  | 'onCommitExpansionState'
  | 'setActiveSubTab'
  | 'promoCheck'
  | 'tierAuthority'
  | 'eraForecast'
  | 'jobOperations'
  | 'dutyDisabled'
>;

export function ReadinessView({ panel }: { panel: Props }) {
  const {
    state,
    catalog,
    onPromote,
    onExecuteJobOperation,
    onCommitExpansionState,
    setActiveSubTab,
    promoCheck,
    tierAuthority,
    eraForecast,
    jobOperations,
    dutyDisabled,
  } = panel;

  return (
    <>
      <CollapsibleSection
        sectionKey="career_command_strip"
        defaultOpen={false}
        compact
        testId="career-command-strip"
        title="Command Readiness"
        meta={`Tier ${tierAuthority.rankTier} · ${state.sandboxRules?.unlimitedActions ? '∞ AP' : `${state.actionsRemaining}/${state.maxActionsPerYear} AP`}`}
        borderClass="border-[#223042]"
        bgClass="bg-[#0D131B]/95"
      >
        <div className="px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2.5">
          <div className="font-mono-tabular text-xs text-[#CBD5E1] flex flex-wrap items-center gap-x-2 gap-y-1">
            <span>
              Actions <strong className="text-[#E0A43E]">{state.sandboxRules?.unlimitedActions ? '∞' : `${state.actionsRemaining}/${state.maxActionsPerYear}`}</strong>
            </span>
            <span className="text-[#475569]" aria-hidden="true">·</span>
            <span>
              Rank <strong className="text-white">Tier {tierAuthority.rankTier}</strong> ({tierAuthority.impactPct}% Impact)
            </span>
            {eraForecast && !eraForecast.isDivergentTimeline && eraForecast.withinWarningWindow && (
              <>
                <span className="text-[#475569]" aria-hidden="true">·</span>
                <span className="text-[#F4D18C] font-semibold">
                  {eraForecast.transitionTitle} in {eraForecast.yearsRemaining} yr{eraForecast.yearsRemaining === 1 ? '' : 's'}
                </span>
              </>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
            {promoCheck.eligible && promoCheck.nextJob ? (
              <button
                type="button"
                disabled={Boolean(state.prison) || !state.alive}
                onClick={() => onPromote(promoCheck.nextJob!.id)}
                className="min-h-[44px] flex-1 sm:flex-none px-3.5 rounded-lg bg-[#4EBA87] text-xs font-bold text-[#0B0F14] hover:bg-[#6EE7B7] disabled:opacity-40 whitespace-nowrap"
              >
                Promote Now: {promoCheck.nextJob.title}
              </button>
            ) : jobOperations.length > 0 ? (
              <button
                type="button"
                disabled={dutyDisabled}
                onClick={() => onExecuteJobOperation(jobOperations[0].id)}
                className="min-h-[44px] flex-1 sm:flex-none px-3.5 rounded-lg border border-[#38BDF8]/55 bg-[#0F2233] text-xs font-semibold text-[#7DD3FC] hover:bg-[#16314A] disabled:opacity-40 whitespace-nowrap"
              >
                Run Routine Op (+{jobOperations[0].meritReward} Merit)
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setActiveSubTab('jobs')}
                className="min-h-[44px] flex-1 sm:flex-none px-3.5 rounded-lg bg-[#E0A43E] text-xs font-bold text-[#0B0F14] hover:bg-[#EBBA61] whitespace-nowrap"
              >
                Open Job Board
              </button>
            )}
          </div>
        </div>
      </CollapsibleSection>

      {/* BitLife Community Overhaul: Salary Renegotiation, Colleagues, Night Uni, Military 2.0 & Politics 2.0 */}
      {onCommitExpansionState && state.age >= 16 && (
        <CollapsibleSection
          id="career-living-overhaul"
          sectionKey="path_career_living_overhaul"
          defaultOpen={false}
          testId="career-living-overhaul-section"
          title="Pay, colleagues & night school"
          subtitle="Renegotiate pay, interact with peers, study nights without quitting, pick Military Specialization, or review decisions from a current eligible political office"
          icon={<Briefcase className="w-5 h-5 text-[#38BDF8]" aria-hidden="true" />}
        >
          <div className="p-4 sm:p-5 space-y-3">
            <CareerLifeDeskCard
              state={state}
              catalog={catalog}
              onCommitExpansionState={onCommitExpansionState}
            />
            <MilitaryAndRegimeOverhaulCard
              state={state}
              catalog={catalog}
              onCommitExpansionState={onCommitExpansionState}
            />
          </div>
        </CollapsibleSection>
      )}
    </>
  );
}
