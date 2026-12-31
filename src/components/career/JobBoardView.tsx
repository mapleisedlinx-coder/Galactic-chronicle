import { useState } from 'react';
import { focusPanel } from '../wayfinding';
import { History, Landmark, Vote } from 'lucide-react';
import { BandAscensionModal } from '../BandAscensionModal';
import { CollapsibleSection } from '../CollapsibleSection';
import { MobileJobBoardView } from '../../ui.js';
import { clearCareerGoal, pinCareerGoal } from '../../engine/careerGoalPlanner';
import { prepareCareerInterview } from '../../engine/simulation/employment';
import type { InterviewApproach } from '../../engine/careerNetwork';
import type { JobData } from '../../engine/types';
import {
  ADULT_AGE,
  formatGalacticYear,
  getDirectJobBandDilemma,
  getFactionById,
  getJobById,
  type DirectJobBandDilemmaContext,
} from '../../engine/engine';
import type { useCareerPanel } from './useCareerPanel';

type Props = Pick<ReturnType<typeof useCareerPanel>,
  | 'state'
  | 'catalog'
  | 'onApplyJob'
  | 'onTravelPlanet'
  | 'onCommitExpansionState'
  | 'jobsLoading'
  | 'activeSubTab'
  | 'setActiveSubTab'
  | 'openRegistry'
  | 'toggleRegistry'
  | 'openHistory'
  | 'toggleHistory'
  | 'playerTier'
  | 'electionOverview'
>;

export function JobBoardView({ panel }: { panel: Props }) {
  const {
    state,
    catalog,
    onApplyJob,
    onTravelPlanet,
    onCommitExpansionState,
    jobsLoading,
    activeSubTab,
    setActiveSubTab,
    openRegistry,
    toggleRegistry,
    openHistory,
    toggleHistory,
    playerTier,
    electionOverview,
  } = panel;

  const [pendingDirectBand, setPendingDirectBand] =
    useState<DirectJobBandDilemmaContext | null>(null);

  const handleApplyWithBandCheck = (jobId: string) => {
    const bandCtx = getDirectJobBandDilemma(state, jobId, catalog);
    if (bandCtx) {
      setPendingDirectBand(bandCtx);
      return;
    }
    onApplyJob(jobId);
  };

  const currentJobTier = getJobById(catalog, state.currentJobId)?.rankTier ?? 0;

  return (
    <>
      {pendingDirectBand && (
        <BandAscensionModal
          state={state}
          catalog={catalog}
          targetJob={pendingDirectBand.job}
          dilemma={pendingDirectBand.dilemma}
          baseSigningBonus={pendingDirectBand.baseSigningBonus}
          salaryDelta={pendingDirectBand.salaryDelta}
          previousTier={currentJobTier}
          mode="apply"
          onConfirm={(choiceId) => {
            const jobId = pendingDirectBand.job.id;
            setPendingDirectBand(null);
            onApplyJob(jobId, choiceId);
          }}
          onCancel={() => setPendingDirectBand(null)}
        />
      )}
      {activeSubTab === 'jobs' && (
      <>
      <CollapsibleSection
        testId="career-registry-section"
        title="Career Registry"
        subtitle="Find a role or plan your next career"
        meta={`Tier ${playerTier} Max`}
        icon={<Landmark className="w-5 h-5 text-[#4EA8DE]" aria-hidden="true" />}
        open={openRegistry}
        onToggle={toggleRegistry}
      >
        <MobileJobBoardView
          state={state}
          catalog={catalog}
          jobsLoading={jobsLoading}
          onApplyJob={handleApplyWithBandCheck}
          onPrepareInterview={(job:JobData,approach:InterviewApproach) => {
            if(!onCommitExpansionState)return;
            const next=prepareCareerInterview(state,job.id,catalog,approach);
            if(next!==state)onCommitExpansionState(next,'Interview prepared for '+job.title+'.','confirm');
          }}
          onTravelPlanet={onTravelPlanet}
          onTogglePinGoal={(job: JobData) => {
            if (!onCommitExpansionState) return;
            const isAlreadyPinned = state.pinnedCareerGoal?.jobId === job.id;
            const nextState = isAlreadyPinned
              ? clearCareerGoal(state)
              : pinCareerGoal(state, job);
            onCommitExpansionState(
              nextState,
              isAlreadyPinned
                ? `Unpinned career goal: ${job.title}.`
                : `Pinned career goal: ${job.title} (${job.salary.toLocaleString()} cr/yr).`,
              isAlreadyPinned ? 'nav' : 'confirm'
            );
          }}
        />
      </CollapsibleSection>
      {state.age >= ADULT_AGE && (
        <div className="rounded-xl border border-[#E0A43E]/35 bg-[#12161E] px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0 space-y-0.5">
            <div className="text-xs font-semibold text-[#F4D18C] flex items-center gap-1.5">
              <Vote className="w-3.5 h-3.5 text-[#E0A43E] shrink-0" aria-hidden="true" />
              Elected Offices & Appointments ({electionOverview.regime.label})
            </div>
            <div className="text-xs text-[#94A3B8]">
              Any adult citizen can declare candidacy from Municipal Councilor (Tier I) up to senior elected offices and Presiding Chancellor.
            </div>
          </div>
          <button
            type="button"
            data-testid="jobs-jump-elections-btn"
            onClick={() => {
              setActiveSubTab('duty');
              window.setTimeout(() => {
                const panel = document.getElementById('career-elections');
                if (panel) focusPanel(panel);
              }, 80);
            }}
            className="min-h-[44px] rounded-lg border border-[#E0A43E]/60 bg-[#211A0E] px-3.5 text-xs font-semibold text-[#FDE68A] hover:bg-[#2E2414] whitespace-nowrap"
          >
            Run for Office →
          </button>
        </div>
      )}

      {/* Career History Record */}
      {state.careerHistory.length > 0 && (
        <CollapsibleSection
          testId="career-history-section"
          title="Employment history"
          subtitle="Completed terms, commissions, and former posts"
          meta={`${state.careerHistory.length} Roles`}
          icon={<History className="w-5 h-5 text-[#94A3B8]" aria-hidden="true" />}
          open={openHistory}
          onToggle={toggleHistory}
        >
          <div className="px-4 sm:px-5 divide-y divide-[#1E2937]">
            {[...state.careerHistory].reverse().map((item, idx) => {
              const fac = getFactionById(catalog, item.factionId);
              return (
                <div
                  key={`${item.jobId}_${item.startYear}_${idx}`}
                  className="py-2.5 flex flex-wrap items-baseline justify-between gap-2 text-sm"
                >
                  <div>
                    <span className="font-medium text-[#E6EDF5]">{item.title}</span>
                    <span className="text-xs text-[#94A3B8]">
                      {' '}· {fac?.shortName ?? item.factionId}{item.source==='sovereign-scenario'?' · Scenario appointment (not earned promotion)':''}
                    </span>
                  </div>
                  <div className="font-mono-tabular text-xs text-[#7B8BA0]">
                    {formatGalacticYear(item.startYear)} –{' '}
                    {item.endYear === null ? 'Present' : formatGalacticYear(item.endYear)} ({item.yearsServed} yr{item.yearsServed === 1 ? '' : 's'})
                  </div>
                </div>
              );
            })}
          </div>
        </CollapsibleSection>
      )}
      </>
      )}
    </>
  );
}
