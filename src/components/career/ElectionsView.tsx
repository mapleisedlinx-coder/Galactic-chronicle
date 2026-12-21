import { Vote } from 'lucide-react';
import { CollapsibleSection } from '../CollapsibleSection';
import { ElectionHubCard } from '../ElectionHubCard';
import { ADULT_AGE } from '../../engine/engine';
import type { useCareerPanel } from './useCareerPanel';

type Props = Pick<ReturnType<typeof useCareerPanel>,
  | 'state'
  | 'catalog'
  | 'onDeclareCandidacy'
  | 'onCampaignAction'
  | 'onWithdrawCampaign'
  | 'onCallElectionVote'
  | 'rallyCelebration'
  | 'openElections'
  | 'toggleElections'
  | 'currentJob'
  | 'electionOverview'
>;

export function ElectionsView({ panel }: { panel: Props }) {
  const {
    state,
    catalog,
    onDeclareCandidacy,
    onCampaignAction,
    onWithdrawCampaign,
    onCallElectionVote,
    rallyCelebration,
    openElections,
    toggleElections,
    currentJob,
    electionOverview,
  } = panel;

  return (
    <>
      {state.age >= ADULT_AGE &&
        onDeclareCandidacy &&
        onCampaignAction &&
        onWithdrawCampaign &&
        onCallElectionVote && (
          <CollapsibleSection
            id="career-elections"
            testId="career-elections-section"
            title="Run for Office & Elections"
            subtitle={
              electionOverview.state.activeCampaign
                ? `${electionOverview.state.activeCampaign.officeTitle} · Poll ${electionOverview.state.activeCampaign.playerPollPct}%`
                : electionOverview.state.heldOffice
                  ? `Holding: ${electionOverview.state.heldOffice.officeTitle} (${electionOverview.state.heldOffice.termYearsLeft} yr left)`
                  : `${electionOverview.regime.label} · Tiers I–VI`
            }
            meta={
              electionOverview.canVoteNow
                ? `${electionOverview.regime.decisionDayLabel} Ready`
                : electionOverview.isFinalTermYear
                  ? 'FINAL YR · RE-RUN'
                  : electionOverview.state.activeCampaign
                    ? `${Math.max(0, electionOverview.state.activeCampaign.electionYear - state.currentYear)} yr left`
                    : electionOverview.state.heldOffice
                      ? `${(
                          electionOverview.state.heldOffice.equivalentSalary ??
                          currentJob?.salary ??
                          electionOverview.state.heldOffice.annualStipend
                        ).toLocaleString()} cr/yr`
                      : 'Tiers I–VI'
            }
            metaAccentClass={
              electionOverview.isFinalTermYear
                ? 'text-[#F59E0B] font-semibold'
                : electionOverview.canVoteNow || electionOverview.state.heldOffice
                  ? 'text-[#4EBA87]'
                  : 'text-[#E0A43E]'
            }
            icon={<Vote className="w-5 h-5 text-[#E0A43E]" aria-hidden="true" />}
            open={openElections || electionOverview.isFinalTermYear}
            onToggle={toggleElections}
          >
            <ElectionHubCard
              state={state}
              catalog={catalog}
              onDeclareCandidacy={onDeclareCandidacy}
              onCampaignAction={onCampaignAction}
              onWithdrawCampaign={onWithdrawCampaign}
              onCallElectionVote={onCallElectionVote}
              rallyCelebration={rallyCelebration}
            />
          </CollapsibleSection>
        )}
    </>
  );
}
