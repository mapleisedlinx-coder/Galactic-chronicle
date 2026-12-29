import { youthTrackMinimumAge } from '../../engine/everydayLife';
import { useState } from 'react';
import { FastForward, GraduationCap } from 'lucide-react';
import {
  ADULT_AGE,
  YOUTH_TRACKS,
  executeCreditSinkAction,
  getCreditSinkActionsForCharacter,
  selectYouthTrack,
} from '../../engine/engine';
import { study } from '../../engine/fieldNotes';
import {
  fastForwardToYouthMilestone,
  getApprenticeshipShowcase,
} from '../../engine/youthFastTrack';
import { isOutOfActions } from '../../engine/actionPoints';
import { CollapsibleSection } from '../CollapsibleSection';
import type { useLifePanel } from './useLifePanel';

type Props = Pick<ReturnType<typeof useLifePanel>,
  | 'state'
  | 'catalog'
  | 'onCommitExpansionState'
  | 'activeTile'
  | 'runExpansion'
>;

export function ChildhoodView({ panel }: { panel: Props }) {
  const { state, catalog, onCommitExpansionState, activeTile, runExpansion } = panel;
  const [fastTrackReport, setFastTrackReport] = useState<string | null>(null);

  const apprenticeship = getApprenticeshipShowcase(state, catalog);
  const canFastForward =
    state.alive &&
    !state.prison &&
    state.age < 16 &&
    !state.pendingEventId &&
    !state.pendingTransitionId &&
    !state.pendingCareerMilestoneId &&
    Boolean(onCommitExpansionState);

  const handleFastTrack = (targetAge: 12 | 16) => {
    if (!onCommitExpansionState) return;
    const res = fastForwardToYouthMilestone(state, catalog, targetAge);
    const deltaBits: string[] = [];
    if (res.deltas.intellect) deltaBits.push(`${res.deltas.intellect > 0 ? '+' : ''}${res.deltas.intellect} INT`);
    if (res.deltas.combat) deltaBits.push(`${res.deltas.combat > 0 ? '+' : ''}${res.deltas.combat} CMB`);
    if (res.deltas.charisma) deltaBits.push(`${res.deltas.charisma > 0 ? '+' : ''}${res.deltas.charisma} CHA`);
    if (res.deltas.credits) deltaBits.push(`${res.deltas.credits > 0 ? '+' : ''}${res.deltas.credits.toLocaleString()} cr`);
    const summary =
      deltaBits.length > 0 ? `${res.stoppedReason} (${deltaBits.join(' · ')})` : res.stoppedReason;
    setFastTrackReport(summary);
    onCommitExpansionState(res.state, summary, res.reachedTarget ? 'promote' : 'nav');
  };

  return (
    <>
      {activeTile === 'living' && state.age < 18 && (
        <CollapsibleSection
          id="life-youth-study"
          title="Coming of age, apprenticeships & allowance"
          subtitle={
            state.age < 16
              ? 'Fast-forward early childhood, choose an Age 12–15 career apprenticeship, or set your academy focus'
              : 'Your youth study path and career reference status'
          }
          defaultOpen={true}
        >
          <div className="p-3 space-y-3">
            {/* Coming-of-Age Fast-Forward Accelerator */}
            {state.age < 16 && onCommitExpansionState && (
              <div
                data-testid="youth-fast-forward-card"
                className="rounded-xl border border-[#8A6525]/60 bg-[#14120D] p-3.5 space-y-2.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#F6C86E]">
                    <FastForward className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>Coming-of-Age Fast-Track (Age {state.age})</span>
                  </div>
                  <span className="font-mono-tabular text-[11px] text-[#94A3B8]">
                    Pauses automatically for major events &amp; era shifts
                  </span>
                </div>
                <p className="text-[11px] text-[#CBD5E1] leading-relaxed">
                  Want to reach apprenticeships or adult careers faster? Skip routine childhood years cleanly while preserving every branching milestone.
                </p>
                <div className="flex flex-wrap gap-2">
                  {state.age < 12 && (
                    <button
                      type="button"
                      data-testid="fast-forward-age-12-btn"
                      disabled={!canFastForward}
                      onClick={() => handleFastTrack(12)}
                      className="min-h-[44px] px-3.5 rounded-lg border border-[#38BDF8]/50 bg-[#0E2030] text-xs font-semibold text-[#93D5FF] hover:border-[#38BDF8] disabled:opacity-45"
                    >
                      Skip to Age 12 · Apprenticeships
                    </button>
                  )}
                  <button
                    type="button"
                    data-testid="fast-forward-age-16-btn"
                    disabled={!canFastForward}
                    onClick={() => handleFastTrack(16)}
                    className="min-h-[44px] px-3.5 rounded-lg bg-[#E0A43E] text-[#090D12] text-xs font-bold hover:bg-[#EBBA61] disabled:opacity-45"
                  >
                    Skip to Age 16 · Coming of Age
                  </button>
                </div>
                {fastTrackReport && (
                  <p className="text-[11px] text-[#86EFAC] bg-[#0F1E18] border border-[#2D4539] rounded-lg px-2.5 py-2">
                    {fastTrackReport}
                  </p>
                )}
              </div>
            )}

            {/* Ages 12-15 Career Apprenticeships & Age 16 Interview Reference */}
            {state.age >= 12 && state.age <= 17 && onCommitExpansionState && (
              <div
                id="youth-apprenticeship-panel"
                data-testid="youth-apprenticeship-panel"
                className="rounded-xl border border-[#2B3E57] bg-[#0D141F] p-3.5 space-y-2.5"
              >
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <div className="inline-flex items-center gap-1.5 text-xs font-bold text-white">
                    <GraduationCap className="w-4 h-4 text-[#38BDF8] shrink-0" aria-hidden="true" />
                    <span>Ages 12–15 Career Apprenticeship</span>
                  </div>
                  <span className="font-mono-tabular text-[11px] text-[#7DD3FC]">
                    {apprenticeship.phase === 'open'
                      ? '1 AP · Carries +10 Merit Reference to Age 16'
                      : apprenticeship.phase === 'enrolled'
                        ? `Enrolled: ${apprenticeship.activeSchoolTitle}`
                        : apprenticeship.phase === 'ready_to_redeem'
                          ? 'Reference Ready for Tier 1–2 Job Interview'
                          : 'Reference Redeemed'}
                  </span>
                </div>

                {apprenticeship.phase === 'open' && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {apprenticeship.options.map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        data-testid={`apprenticeship-pick-${opt.id}`}
                        disabled={isOutOfActions(state) || !state.alive || Boolean(state.prison)}
                        onClick={() => {
                          const next = study(state, catalog, opt.id);
                          if (next !== state) {
                            onCommitExpansionState(
                              next,
                              `Joined ${opt.title}. ${opt.mentor} will vouch for you at Age 16.`,
                              'promote'
                            );
                          }
                        }}
                        className="min-h-[64px] rounded-lg border border-[#25364C] bg-[#111926] hover:border-[#E0A43E] p-3 text-left space-y-1 transition-colors disabled:opacity-45"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold text-white">{opt.title}</span>
                          <span className="font-mono-tabular text-[10px] text-[#E0A43E]">1 AP</span>
                        </div>
                        <div className="text-[11px] text-[#CBD5E1]">
                          Mentor: {opt.mentor} · Rival: {opt.rival}
                        </div>
                        {opt.sampleCareers.length > 0 && (
                          <div className="text-[10px] text-[#7DD3FC] font-mono-tabular truncate">
                            Boosts: {opt.sampleCareers.join(', ')}
                          </div>
                        )}
                      </button>
                    ))}
                  </div>
                )}

                {(apprenticeship.phase === 'enrolled' ||
                  apprenticeship.phase === 'ready_to_redeem' ||
                  apprenticeship.phase === 'redeemed') && (
                  <div className="rounded-lg border border-[#24364A] bg-[#0A1018] p-3 text-xs space-y-1">
                    <div className="font-semibold text-[#FDE68A]">
                      {apprenticeship.activeSchoolTitle} · Mentor {apprenticeship.activeMentor}
                    </div>
                    <p className="text-[#CBD5E1] text-[11px]">
                      {apprenticeship.phase === 'redeemed'
                        ? `You redeemed ${apprenticeship.activeMentor}'s letter of reference (+10 Merit), and rival ${apprenticeship.activeRival} entered your career circle.`
                        : apprenticeship.phase === 'ready_to_redeem'
                          ? `Apply to a matching Tier 1–2 role on the Career Job Board to redeem ${apprenticeship.activeMentor}'s +10 Merit reference and meet rival ${apprenticeship.activeRival}.`
                          : `At Age 16, ${apprenticeship.activeMentor}'s reference grants +10 starting promotion merit on your first matching Tier 1–2 job while rival ${apprenticeship.activeRival} competes for the same seat.`}
                    </p>
                    {apprenticeship.sampleMatchingCareers.length > 0 && (
                      <div className="font-mono-tabular text-[10px] text-[#86EFAC]">
                        Eligible Tier 1–2 roles: {apprenticeship.sampleMatchingCareers.join(' · ')}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* Youth Study & Academy Focus (Ages 4-17) */}
            {state.age >= 4 && state.age < 18 && (
              <div className="rounded-xl border border-[#243449] bg-[#0D131B] p-3.5 space-y-2.5">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <span className="text-xs font-bold text-white">Youth &amp; Academy Path (Ages 4–17)</span>
                  <span className="font-mono-tabular text-[11px] text-[#38BDF8]">
                    Active: {YOUTH_TRACKS.find((t) => t.id === state.youthTrackId)?.name ?? 'None Selected'}
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {YOUTH_TRACKS.map((track) => {
                    const active = state.youthTrackId === track.id;
                    const ageLocked = state.age < youthTrackMinimumAge(track.id);
                    const locked = ageLocked || Boolean(track.requiresForceSensitive && !state.forceSensitive);
                    return (
                      <button
                        key={track.id}
                        type="button"
                        disabled={locked || active}
                        title={ageLocked ? `Unlocks at Age ${youthTrackMinimumAge(track.id)}+` : undefined}
                        onClick={() => runExpansion(selectYouthTrack(state, track.id), 'promote')}
                        className={`min-h-[44px] rounded-lg border p-2.5 text-left transition-colors ${
                          active
                            ? 'border-[#38BDF8] bg-[#102436] text-white'
                            : 'border-[#253142] bg-[#111720] text-[#CBD5E1] hover:border-[#E0A43E] disabled:opacity-40'
                        }`}
                      >
                        <div className="text-xs font-semibold">{track.name}</div>
                        <div className="text-[11px] text-[#94A3B8]">{track.subtitle}</div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Youth Allowance & Pocket-Money Spending (Ages 5-17) */}
            {state.age >= 5 && state.age < ADULT_AGE && onCommitExpansionState && (
              <div
                data-testid="youth-credit-sinks-panel"
                className="rounded-xl border border-[#2A394D] bg-[#0D131B] p-3.5 space-y-2.5"
              >
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <span className="text-xs font-bold text-white">
                    Youth Allowance &amp; Pocket-Money Spending (Ages 5–17)
                  </span>
                  <span className="font-mono-tabular text-[11px] text-[#E0A43E]">
                    Cash: {state.credits.toLocaleString()} cr
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {getCreditSinkActionsForCharacter(state).map(
                    ({ action, eligible, reasons, usedThisYear }) => (
                      <button
                        key={action.id}
                        type="button"
                        data-testid={`credit-sink-btn-${action.id}`}
                        disabled={!eligible}
                        onClick={() =>
                          runExpansion(executeCreditSinkAction(state, action.id), 'credits')
                        }
                        className="min-h-[44px] rounded-lg border border-[#253142] bg-[#111720] p-2.5 text-left hover:border-[#E0A43E] disabled:opacity-40 transition-colors space-y-1"
                      >
                        <div className="flex items-baseline justify-between gap-1.5">
                          <span className="text-xs font-semibold text-white">{action.title}</span>
                          <span className="font-mono-tabular text-[11px] text-[#F07171] shrink-0">
                            -{action.cost} cr
                          </span>
                        </div>
                        <p className="text-[11px] text-[#94A3B8] leading-snug">{action.description}</p>
                        <div className="font-mono-tabular text-[10px] text-[#E0A43E]">
                          {usedThisYear
                            ? 'Done this year'
                            : eligible
                              ? `${action.riskChance}% risk of extra -${action.extraLossMin}–${action.extraLossMax} cr`
                              : reasons[0] ?? 'Unavailable'}
                        </div>
                      </button>
                    )
                  )}
                </div>
              </div>
            )}
          </div>
        </CollapsibleSection>
      )}
    </>
  );
}
