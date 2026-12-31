import { youthTrackMinimumAge } from '../../engine/everydayLife';
import { useEffect, useState } from 'react';
import { FastForward, GraduationCap } from 'lucide-react';
import { ADULT_AGE, YOUTH_TRACKS, executeCreditSinkAction, getCreditSinkActionsForCharacter, selectYouthTrack } from '../../engine/engine';
import { apprenticeshipStatus, study } from '../../engine/fieldNotes';
import { fastForwardToYouthMilestone, getApprenticeshipShowcase } from '../../engine/youthFastTrack';
import { lifeDecisionBusy } from '../../engine/lifeAvailability';
import { actionCostLabel } from '../../engine/actionCostLabel';
import { formativeStage } from '../../engine/people/formative';
import { isParent } from '../../engine/sharedLife';
import { CollapsibleSection } from '../CollapsibleSection';
import type { useLifePanel } from './useLifePanel';

type Props = Pick<ReturnType<typeof useLifePanel>, 'state' | 'catalog' | 'onCommitExpansionState' | 'activeTile' | 'runExpansion'>;

export function ChildhoodView({ panel }: { panel: Props }) {
  const { state, catalog, onCommitExpansionState, activeTile, runExpansion } = panel;
  const [fastTrackReport, setFastTrackReport] = useState<string | null>(null);
  useEffect(() => setFastTrackReport(null), [state.id]);
  const stage = formativeStage(state);
  if (activeTile !== 'living' || !stage || !state.alive || state.prison) return null;
  const busy = lifeDecisionBusy(state);
  const hasCaregiver = state.relationships.some(r => r.alive !== false && !r.detained && (r.age ?? 0) >= 18 &&
    !!state.currentPlanetId && r.currentPlanetId === state.currentPlanetId && (isParent(r) || /guardian|mentor/i.test(r.role)));
  const supervisionBlock = state.age <= 5 && !hasCaregiver;
  const apprenticeship = getApprenticeshipShowcase(state, catalog);
  const reference = apprenticeshipStatus(state, catalog);
  const canFastForward = !busy && state.age < 16 && Boolean(onCommitExpansionState);
  const handleFastTrack = (targetAge: 12 | 16) => {
    if (!onCommitExpansionState || !canFastForward) return;
    const res = fastForwardToYouthMilestone(state, catalog, targetAge);
    const deltaBits = Object.entries(res.deltas).filter(([,amount]) => amount !== 0)
      .map(([key, amount]) => `${amount > 0 ? '+' : ''}${amount.toLocaleString()} ${key === 'credits' ? 'cr' : key}`);
    const summary = res.stoppedReason + (deltaBits.length ? ` (${deltaBits.join(' · ')})` : '');
    setFastTrackReport(summary);
    if (res.state !== state) onCommitExpansionState(res.state, summary, res.reachedTarget ? 'promote' : 'nav');
  };

  return (
    <CollapsibleSection id="life-youth-study" testId="growing-up-details" title="Growing Up Galactic"
      subtitle={`Age ${state.age} · ${stage.label} · Optional choices and learning`}
      defaultOpen={true}>
      <div className="p-3 space-y-3" data-testid="growing-up-details-content">
        <p className="text-sm text-[#CBD5E1] leading-relaxed">
          {state.age <= 5 ? 'Early memories come through care, safe play and familiar people. Ordinary years are always valid.' : state.age <= 11 ? 'Learn through projects, friendships and personal interests. Education is not a race.' : state.age <= 15 ? 'Explore interests and a lawful apprenticeship. Quiet years and other paths remain valid.' : 'Plan work, training or further education at your own pace. Ordinary career and travel age rules still apply.'}
        </p>
        {busy && <p className="rounded-lg bg-[#201A10] px-3 py-2 text-xs text-[#F4D18C]" data-testid="growing-up-block">Resolve the current decision before taking optional study or spending actions.</p>}

        {state.age >= 12 && state.age <= 17 && onCommitExpansionState && (
          <section id="youth-apprenticeship-panel" data-testid="youth-apprenticeship-panel" className="rounded-xl border border-[#2B3E57] bg-[#0D141F] p-3.5 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="inline-flex items-center gap-1.5 text-sm font-bold text-white"><GraduationCap className="w-4 h-4 text-[#38BDF8] shrink-0" aria-hidden="true" /> Apprenticeships</h3>
              <span className="font-mono-tabular text-xs text-[#93D5FF]" data-testid="apprenticeship-status">
                {reference.used ? 'Reference redeemed' : reference.referenceReady ? 'Reference ready' : reference.school ? 'Enrolled' : 'Not enrolled'}
              </span>
            </div>
            {reference.school ? (
              <div className="rounded-lg border border-[#24364A] bg-[#0A1018] p-3 text-xs space-y-1">
                <div className="font-semibold text-[#FDE68A]">{reference.school}</div>
                {reference.mentor && <p className="text-[#CBD5E1]">Recorded mentor: {reference.mentor.name}{reference.mentor.alive === false ? ' (deceased)' : ''}</p>}
                {reference.rival && <p className="text-[#CBD5E1]">Recorded school peer: {reference.rival.name}{reference.rival.alive === false ? ' (deceased)' : ''}</p>}
                {reference.mode && <p className="text-[#93D5FF]">{reference.mode === 'correspondence' ? 'Correspondence study' : 'Local enrollment'}{reference.sourcePlanet ? ` · ${catalog.planets.find(p=>p.id===reference.sourcePlanet)?.name ?? 'Recorded world'}` : ''}</p>}
                <p className="text-[#CBD5E1]" data-testid="apprenticeship-reference-reason">
                  {reference.reason ?? (reference.referenceReady ? 'A matching lawful Tier 1–2 appointment may redeem the reference for up to +10 promotion merit. All job requirements still apply.' : 'No reference available yet.')}
                </p>
                {apprenticeship.sampleMatchingCareers.length > 0 && <p className="text-[#93D5FF]">Illustrative roles in this era: {apprenticeship.sampleMatchingCareers.join(' · ')}. Not guaranteed openings.</p>}
              </div>
            ) : (
              <>
                <p className="text-xs text-[#CBD5E1]">Ages 12–15 can choose an apprenticeship. Age 16+ can follow a lawful job or other studies without a reference. No apprenticeship is mandatory.</p>
                {reference.reason && <p className="text-xs text-[#F4D18C]" data-testid="apprenticeship-reference-reason">{reference.reason}</p>}
                {apprenticeship.options.length > 0 && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {apprenticeship.options.map(opt => (
                      <button key={opt.id} type="button" data-testid={`apprenticeship-pick-${opt.id}`} disabled={!reference.eligible || busy}
                        onClick={() => {
                          const next = study(state, catalog, opt.id);
                          if (next !== state) onCommitExpansionState(next, `Joined ${opt.title}. The enrollment and contacts are recorded in your life history.`, 'promote');
                        }}
                        className="min-h-[64px] rounded-lg border border-[#25364C] bg-[#111926] hover:border-[#E0A43E] p-3 text-left space-y-1 transition-colors disabled:opacity-60">
                        <span className="block text-sm font-bold text-white">{opt.title}</span>
                        <span className="block text-xs text-[#E0A43E]">{actionCostLabel(state, 1, 0)}</span>
                        <span className="block text-xs text-[#CBD5E1]">Meet a mentor and peer; a valid reference can support a future matching appointment.</span>
                        {opt.sampleCareers.length > 0 && <span className="block text-xs text-[#93D5FF]">Example roles: {opt.sampleCareers.join(', ')}</span>}
                      </button>
                    ))}
                  </div>
                )}
              </>
            )}
          </section>
        )}

        {state.age >= 4 && state.age < 18 && (
          <details className="rounded-xl border border-[#243449] bg-[#0D131B] p-3 space-y-2.5">
            <summary data-testid="youth-study-focus-details" className="min-h-[44px] py-1 cursor-pointer text-sm font-semibold text-white">
              {state.age <= 5 ? 'Guardian-guided learning' : 'Youth study focus'} <span className="block font-normal text-xs text-[#93D5FF]">{YOUTH_TRACKS.find(t => t.id === state.youthTrackId)?.name ?? 'No focus selected'}</span>
            </summary>
            <p className="text-xs text-[#CBD5E1]">Optional focus for annual growth. This does not confer a degree or job.</p>
            {supervisionBlock && <p className="text-xs text-[#F4D18C]">No available local caregiver is recorded. You can grow up safely without choosing a focus now.</p>}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {YOUTH_TRACKS.map(track => {
                const active = state.youthTrackId === track.id;
                const minAge = youthTrackMinimumAge(track.id);
                const reason = state.age < minAge ? `Unlocks at age ${minAge}+` : track.requiresForceSensitive && !state.forceSensitive ? 'Requires Force sensitivity' : busy ? 'Resolve current decision first' : supervisionBlock ? 'Requires local caregiver' : undefined;
                return (
                  <button key={track.id} type="button" data-testid={`youth-academy-${track.id}`} disabled={!!reason || active}
                    aria-pressed={active} onClick={() => runExpansion(selectYouthTrack(state, track.id), 'promote')}
                    className={`min-h-[44px] rounded-lg border p-2.5 text-left transition-colors ${active ? 'border-[#38BDF8] bg-[#102436] text-white' : 'border-[#253142] bg-[#111720] text-[#CBD5E1] hover:border-[#E0A43E] disabled:opacity-60'}`}>
                    <span className="block font-semibold text-sm">{track.name}</span>
                    <span className="block text-xs text-[#CBD5E1]">{track.subtitle}</span>
                    <span className="block text-xs text-[#93D5FF] mt-1">{active ? 'Active' : reason ?? 'Free · 0 cr · 0 AP'}</span>
                  </button>
                );
              })}
            </div>
          </details>
        )}

        {state.age >= 5 && state.age < ADULT_AGE && onCommitExpansionState && !supervisionBlock && (
          <details data-testid="youth-credit-sinks-panel" className="rounded-xl border border-[#2A394D] bg-[#0D131B] p-3 space-y-2.5">
            <summary className="min-h-[44px] py-1 cursor-pointer text-sm font-semibold text-white">{state.age <= 5 ? 'Caregiver-guided pocket money' : 'Pocket money & allowance'} <span className="block font-normal text-xs text-[#E0A43E]">Cash: {state.credits.toLocaleString()} cr</span></summary>
            <p className="text-xs text-[#CBD5E1]">Optional purchases, not a school requirement.</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {getCreditSinkActionsForCharacter(state).map(({action, eligible, reasons, usedThisYear}) => (
                <button key={action.id} type="button" data-testid={`credit-sink-btn-${action.id}`} disabled={!eligible || busy}
                  onClick={() => runExpansion(executeCreditSinkAction(state, action.id), 'credits')}
                  className="min-h-[44px] rounded-lg border border-[#253142] bg-[#111720] p-2.5 text-left hover:border-[#E0A43E] disabled:opacity-60 transition-colors space-y-1">
                  <div className="flex items-baseline justify-between gap-1.5"><span className="text-xs font-semibold text-white">{action.title}</span><span className="font-mono-tabular text-xs text-[#F5A3A3] shrink-0">−{action.cost} cr</span></div>
                  <p className="text-xs text-[#CBD5E1] leading-snug">{action.description}</p>
                  <p className="text-xs text-[#F4D18C]">{busy ? 'Resolve current decision first' : usedThisYear ? 'Done this year' : eligible ? (action.riskChance ? `${action.riskChance}% risk of extra −${action.extraLossMin}–${action.extraLossMax} cr` : 'No additional loss risk') : reasons[0] ?? 'Unavailable'}</p>
                </button>
              ))}
            </div>
          </details>
        )}

        {state.age < 16 && onCommitExpansionState && (
          <details data-testid="youth-fast-forward-card" className="rounded-xl border border-[#8A6525]/60 bg-[#14120D] p-3.5 space-y-2.5">
            <summary className="min-h-[44px] py-1 cursor-pointer text-sm font-semibold text-[#F6C86E]" data-testid="youth-fast-forward-details"><FastForward className="w-4 h-4 inline mr-1" aria-hidden="true" /> Optional fast-track</summary>
            <p className="text-xs text-[#CBD5E1] leading-relaxed">Advance routine years without choosing optional youth chapters, pausing for blocking events or era shifts. You can also advance one year at a time.</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {state.age < 12 && <button type="button" data-testid="fast-forward-age-12-btn" disabled={!canFastForward} onClick={() => handleFastTrack(12)}
                className="min-h-[44px] px-3 rounded-lg border border-[#38BDF8]/50 bg-[#0E2030] text-xs font-semibold text-[#93D5FF] disabled:opacity-60">Advance toward age 12</button>}
              <button type="button" data-testid="fast-forward-age-16-btn" disabled={!canFastForward} onClick={() => handleFastTrack(16)}
                className="min-h-[44px] px-3 rounded-lg bg-[#E0A43E] text-[#090D12] text-xs font-bold disabled:opacity-60">Advance toward age 16</button>
            </div>
            {fastTrackReport && <p role="status" data-testid="youth-fast-forward-result" className="text-xs text-[#86EFAC] bg-[#0F1E18] border border-[#2D4539] rounded-lg px-2.5 py-2">{fastTrackReport}</p>}
          </details>
        )}
      </div>
    </CollapsibleSection>
  );
}
