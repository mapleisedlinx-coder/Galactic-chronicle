import React, { useMemo, useState } from 'react';
import { AlertTriangle, BookOpen, ChevronDown, ChevronUp, Crown, Flame, GitBranch, ShieldCheck, Skull } from 'lucide-react';
import type { CharacterState, EraTransition, GameCatalog, JobData } from '../engine/types';
import {
  ADULT_AGE,
  MIN_DEFECTION_AGE,
  formatGalacticYear,
  getEraById,
  getFactionById,
  getLoreForEra,
  getTierAuthorityProfile,
  getTransitionOutcomeForCharacter,
  resolveTransitionContinuationJob,
} from '../engine/engine';
import { getEventEntranceClasses } from '../engine/eventAnimations';
import { resolveEraTransitionScene } from '../engine/animatedEventScenes';
import { AnimatedEventScene } from './AnimatedEventScene';
import { SheetGrabHandle } from './UnifiedSheetModal';
import { priorTransitionAppointment, transitionAuthorityReadiness, transitionCareerTerms } from '../engine/transitionTerms';
import {historicalTransitionReadiness} from '../engine/governance/historicalBoundary';
import {historicalApexGate,historicalThroneCost,historicalAppointment} from '../engine/governance/historicalAuthority';

interface TransitionAlertModalProps {
  transition: EraTransition;
  state: CharacterState;
  catalog: GameCatalog;
  targetEraJobs?: JobData[];
  loading?: boolean;
  onChoose: (choiceId: string) => void;
}

export const TransitionAlertModal: React.FC<TransitionAlertModalProps> = ({
  transition,
  state,
  catalog,
  targetEraJobs,
  loading = false,
  onChoose,
}) => {
  const targetIds=new Set((targetEraJobs??[]).map(j=>j.id));
  const hydratedCatalog=targetEraJobs?{...catalog,jobs:[...catalog.jobs.filter(j=>!targetIds.has(j.id)),...targetEraJobs]}:catalog;
  const boundary=historicalTransitionReadiness(state,transition,hydratedCatalog,targetEraJobs);
  const factionOutcome = getTransitionOutcomeForCharacter(transition,state,hydratedCatalog);
  const apexGate=historicalApexGate(state,hydratedCatalog);
  const throneCost=historicalThroneCost(historicalAppointment(state,hydratedCatalog)?.job);
  const tierAuthority = getTierAuthorityProfile(state, catalog);
  const currentFaction = getFactionById(catalog, state.factionId);
  const prior=priorTransitionAppointment(state,catalog);
  const readiness=transitionAuthorityReadiness(state.age,tierAuthority.rankTier,boundary.eligible?factionOutcome.choices:[]);
  const nextEra = getEraById(catalog, transition.to_era);
  const isMinor = state.age < ADULT_AGE;
  const guardianLed = state.age < MIN_DEFECTION_AGE;
  const [archiveOpen, setArchiveOpen] = useState(false);
  const sceneProfile = resolveEraTransitionScene(
    transition.title,
    transition.to_era,
    transition.global_announcement
  );
  const cinema = getEventEntranceClasses('transition');

  const transitionLore = useMemo(() => {
    const destLore = getLoreForEra(transition.to_era, catalog);
    const curLore = getLoreForEra(state.eraId, catalog);
    const titleLower = transition.title.toLowerCase();
    const combined = [...destLore, ...curLore];
    return (
      combined.find((entry) =>
        entry.tags?.some((tag) => titleLower.includes(tag.toLowerCase()))
      ) ??
      destLore.find((entry) => entry.category === 'battles_legends') ??
      destLore[0] ??
      curLore[0] ??
      null
    );
  }, [transition.to_era, transition.title, state.eraId, catalog]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="galactic-alert-title"
      data-testid="galactic-alert-modal"
      data-event-kind="galactic"
      data-cinema-theme={cinema.theme}
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#070406]/85 backdrop-blur-md p-0 sm:p-6"
    >
      <div
        key={transition.id}
        className={`${cinema.modalClass} datapad-sheet-card w-full max-w-2xl max-h-[92dvh] overflow-y-auto overscroll-y-contain touch-pan-y rounded-t-3xl sm:rounded-2xl border-2 border-[#D64545] bg-gradient-to-b from-[#200B10]/95 via-[#130C12]/95 to-[#0B1018]/98 text-[#F8FAFC] shadow-[0_0_55px_rgba(214,69,69,0.35)] pb-safe-bottom`}
      >
        <SheetGrabHandle />
        {/* Cinematic Red / Gold Animated Galactic Alert Header */}
        <AnimatedEventScene
          profile={sceneProfile}
          eraBannerFallback={nextEra?.bannerImage}
          heightClass="h-40 sm:h-48"
          imageOpacityClass="opacity-85"
          headerEffectClass={cinema.headerEffectClass}
          accentLineClass={cinema.accentLineClass}
          className="border-b border-white/10"
          lightboxTitle={transition.title}
          lightboxSubtitle={`Era Shift → ${nextEra?.name ?? transition.to_era} · ${formatGalacticYear(transition.trigger_year)}`}
        >
          <div className="h-full flex flex-col justify-end px-5 py-4 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="inline-flex items-center gap-2 font-mono-tabular text-xs font-bold tracking-widest uppercase text-[#F8D07A]">
                <AlertTriangle className="w-4 h-4 text-[#FF5C5C] shrink-0" aria-hidden="true" />
                Galactic Event · Priority Alert · {formatGalacticYear(transition.trigger_year)}
              </div>
              <span className="font-mono-tabular text-xs text-[#F5B0B0]">
                Era Shift → {nextEra?.name ?? transition.to_era}
              </span>
            </div>

            <h2
              id="galactic-alert-title"
              className="font-display text-2xl sm:text-3xl font-bold tracking-wide text-[#FFF4DC] leading-tight"
            >
              {transition.title}
            </h2>
          </div>
        </AnimatedEventScene>

        <div className="p-5 sm:p-6 space-y-5">
          {/* Galactic Broadcast */}
          <p className="text-sm sm:text-base leading-relaxed text-[#F1E6D6]">
            {transition.global_announcement}
          </p>

          <aside data-testid="historical-boundary-status" className="rounded-lg border border-white/10 p-3 text-xs text-[#CBD5E1] space-y-1">
            <b className="text-white">Historical era boundary · {formatGalacticYear(transition.trigger_year)}</b>
            <p>Ordinary history moves from {getEraById(hydratedCatalog,transition.from_era)?.name??transition.from_era} to {nextEra?.name??transition.to_era}. Personal choices do not claim control over history. This must be settled before continuing. Ordinary continuation and preservation cost no extra personal cash or AP; actual alternate-era authority has a separate quoted fee.</p>
            {!boundary.eligible&&<p role="status" className="text-[#F4D18C]">{boundary.reason??'Destination terms are not yet verified.'}</p>}
          </aside>
          {/* Faction-Specific Situation Briefing */}
          <div className="rounded-xl border border-[#E0A43E]/45 bg-[#1B1315] p-4 space-y-1">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="inline-flex items-center gap-1.5 font-mono-tabular text-xs font-semibold uppercase tracking-wider text-[#E0A43E]">
                <Flame className="w-3.5 h-3.5 shrink-0" />
                {currentFaction?.name ?? state.factionId} Directive
              </div>
              <span className="font-mono-tabular text-[11px] text-[#7DD3FC]">
                {guardianLed ? 'Household safety · Guardian-led' : tierAuthority.effectiveAuthorityTier>0 ? `Current Tier ${tierAuthority.effectiveAuthorityTier} authority · ${tierAuthority.impactPct}% impact` : !prior.unverified&&prior.title?'Current role · no political command':'No verified appointment authority'}
              </span>
            </div>
            <p className="text-sm text-[#E2E8F0] leading-relaxed">
              {factionOutcome.briefing}
            </p>
            {!guardianLed && <div
              data-testid="transition-tier-readiness"
              className="pt-2 border-t border-white/10 font-mono-tabular text-[11px] flex flex-wrap items-center gap-x-3 gap-y-1"
            >
              <span className={readiness.preservation?'text-[#4EBA87]':'text-[#CBD5E1]'}>
                Faction Survival (Tier 6+): <strong>{readiness.preservationText}</strong>
              </span>
              <span className="text-[#475569]" aria-hidden="true">·</span>
              <span className={readiness.divergence?'text-[#38BDF8]':'text-[#CBD5E1]'}>
                True Supremacy (Tier 15+): <strong>{readiness.divergenceText}</strong>
              </span>
              {apexGate.tier>=15&&apexGate.lock&&<p className="text-[#F4D18C] w-full">{apexGate.lock}</p>}
            </div>}
          </div>

          {/* Youth Safeguard Banner for Minors */}
          {isMinor && (
            <div
              data-testid="transition-youth-safeguard"
              className="rounded-xl border border-[#3B5978] bg-[#101B28] px-4 py-3 flex items-start gap-2.5"
            >
              <ShieldCheck className="w-4 h-4 text-[#7DD3FC] shrink-0 mt-0.5" aria-hidden="true" />
              <p className="text-xs sm:text-sm text-[#CBD5E1] leading-relaxed">
                <strong className="text-[#BAE6FD]">Youth Dependent (Age {state.age}):</strong>{' '}
                {guardianLed ? `Your guardians handle the transition. Independent allegiance unlocks at age ${MIN_DEFECTION_AGE}; military and career postings have their own age requirements.` : 'You may choose allegiance, but military and career postings remain locked until their required age.'}
              </p>
            </div>
          )}

          {!guardianLed && <section data-testid="transition-prior-appointment" className="rounded-xl border border-white/10 bg-[#101B28] p-3 text-xs space-y-1 break-words">
            <h3 className="text-sm font-bold text-white">Your life before this decision</h3>
            <p>{!prior.unverified&&prior.title?`${prior.title}${prior.rank===undefined?'':` (Tier ${prior.rank})`}${prior.station?` · verified employer on ${prior.station}`:''}`:'No documented appointment'}</p>
            <p>Current world: {catalog.planets.find(p=>p.id===state.currentPlanetId)?.name??'Not verified'}. Historical highest rank does not grant current command.</p>
          </section>}
          {/* Branching Survival / Allegiance / Timeline Divergence Choices */}
          <div className="space-y-3">
            <div className="font-mono-tabular text-xs uppercase tracking-wider text-[#F4B860]">
              {guardianLed ? 'Continue with your household' : 'Choose Your Fate in the New Era'}
            </div>
            {(boundary.eligible?factionOutcome.choices:[]).map((choice) => {
              const targetFaction = getFactionById(catalog, choice.new_faction_id);

              const isDivergence = Boolean(choice.isTimelineDivergence);
              const isPreservation = Boolean(choice.isFactionPreservation);
              const continuation = resolveTransitionContinuationJob(
                state,
                choice.new_job_id,
                choice.new_faction_id,
                hydratedCatalog,
                targetEraJobs,
                transition.to_era,choice.force_alignment_delta??0
              );

              const terms=transitionCareerTerms(state,hydratedCatalog,continuation);
              const youthSafeguard=state.age<16||Boolean(choice.new_job_id&&state.age<continuation.minAge);
              const showRisk=!isDivergence&&!isPreservation&&!youthSafeguard&&choice.death_chance>0;
              const highDeath=choice.death_chance>=20;
              const throneTier = Math.max(15, tierAuthority.rankTier);
              const throneRoman =
                throneTier >= 20
                  ? 'XX'
                  : throneTier === 19
                    ? 'XIX'
                    : throneTier === 18
                      ? 'XVIII'
                      : throneTier === 17
                        ? 'XVII'
                        : throneTier === 16
                          ? 'XVI'
                          : 'XV';

              let roleText = isMinor ? 'Youth Dependent' : 'No new appointment';
              let roleTone = 'text-[#E2E8F0]';
              if (isDivergence) {
                roleText = `If you survive, new alternate-era Tier ${throneRoman} appointment; actual title settles with the result`;
                roleTone = 'text-[#7DD3FC]';
              } else if (isPreservation) {
                roleText = prior.title&&prior.station?`${prior.title} · Current verified appointment retained`:'Review actual appointment continuity';
                roleTone = 'text-[#F8D07A]';
              } else if (choice.new_job_id) {
                if (continuation.eligible && continuation.job) {
                  roleText = `${continuation.job.title} (Tier ${continuation.job.rankTier})`;
                  roleTone = continuation.matchedFromCareer ? 'text-[#7DD3FC]' : 'text-[#E2E8F0]';
                } else if (state.age < continuation.minAge) {
                  roleText = `Youth Dependent (${continuation.job?.title ?? 'Posting'} requires Age ${continuation.minAge}+)`;
                  roleTone = 'text-[#93C5FD]';
                } else {
                  roleText = `Unassigned (${continuation.reason ?? 'Requirements unmet'})`;
                  roleTone = 'text-[#CBD5E1]';
                }
              }

              const retainedYears =
                isPreservation && prior.station
                  ? Math.max(0, state.yearsInCurrentJob ?? 0)
                  : continuation.eligible
                  ? continuation.preservedTenureYears
                  : 0;

              return (
                <button
                  key={choice.id}
                  type="button"
                  disabled={loading||!boundary.eligible}
                  onClick={() => onChoose(choice.id)}
                  data-testid={
                    isDivergence
                      ? 'transition-divergence-choice'
                      : isPreservation
                        ? 'transition-preservation-choice'
                        : guardianLed ? 'transition-guardian-choice' : 'transition-choice-'+choice.id
                  }
                  className={`w-full min-h-[56px] text-left rounded-xl p-4 transition-colors active:scale-[0.99] disabled:opacity-50 ${
                    isDivergence
                      ? 'border-2 border-[#38BDF8] bg-gradient-to-r from-[#102336] via-[#172338] to-[#241A10] hover:border-[#F8D07A] shadow-[0_0_25px_rgba(56,189,248,0.22)]'
                      : isPreservation
                        ? 'border-2 border-[#E0A43E] bg-gradient-to-r from-[#241A0F] via-[#1E1612] to-[#131822] hover:border-[#F8D07A] shadow-[0_0_20px_rgba(224,164,62,0.18)]'
                        : 'border border-[#5B2A2E] bg-[#1A1115] hover:border-[#E0A43E] hover:bg-[#26181A]'
                  }`}
                >
                  {isDivergence && (
                    <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 font-mono-tabular text-[11px] font-bold uppercase tracking-wider text-[#38BDF8]">
                        <GitBranch className="w-3.5 h-3.5 shrink-0" />
                        Alternate Era · Tier {choice.minRankTier ?? 15}+ Verified Authority
                      </span>
                      <span className="inline-flex items-center gap-1 font-mono-tabular text-[11px] text-[#F8D07A]">
                        <Crown className="w-3.5 h-3.5 shrink-0" />
                        Proposed Tier {throneRoman} · on survival
                      </span>
                    </div>
                  )}
                  {isDivergence&&<p className="mt-2 text-xs text-[#93D5FF]">This alters the current game worldline, not official history. Implementation {throneCost.toLocaleString()} cr · {state.sandboxRules?.unlimitedActions?0:1} AP. New appointment starts with fresh tenure/merit; no private payout. A separate timeline save must be made from the timelines archive.</p>}
                  {isPreservation && (
                    <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 font-mono-tabular text-[11px] font-bold uppercase tracking-wider text-[#F4D18C]">
                        <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                        Faction Survival · Tier {choice.minRankTier ?? 6}+ Command Continuity
                      </span>
                      <span className="inline-flex items-center gap-1 font-mono-tabular text-[11px] text-[#7DD3FC]">
                        Preservation only · no new rank
                      </span>
                    </div>
                  )}
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <span className="text-sm sm:text-base font-bold text-[#FFF6E5]">
                      {choice.label}
                    </span>
                    {showRisk && (
                      <span
                        className={`inline-flex items-center gap-1 font-mono-tabular text-xs font-semibold shrink-0 ${
                          highDeath ? 'text-[#FF7878]' : 'text-[#E0A43E]'
                        }`}
                      >
                        <Skull className="w-3.5 h-3.5 shrink-0" />
                        {choice.death_chance}% {isMinor?'Danger (guardian response)':'Authored fatality roll'}
                      </span>
                    )}
                  </div>
                  {youthSafeguard&&!isDivergence&&!isPreservation&&<p className="text-xs text-[#93D5FF]">Youth safeguard: adult fatality roll not applied.</p>}
                  <div className="font-mono-tabular text-xs text-[#C7B8B8] mt-1.5 flex flex-wrap gap-x-3 gap-y-1">
                    <span>
                      {guardianLed ? 'Household affiliation' : 'Allegiance'} →{' '}
                      <strong className="text-[#F4D18C]">
                        {targetFaction?.name ?? choice.new_faction_id}
                      </strong>
                    </span>
                    <span>
                      Role → <strong className={roleTone}>{boundary.eligible?roleText:'Awaiting verified destination terms'}</strong>
                    </span>
                    {isPreservation&&retainedYears > 0 && (
                      <span className="text-[#6EE7B7]">
                        Retains {retainedYears} yr{retainedYears === 1 ? '' : 's'} tenure
                      </span>
                    )}
                    {typeof choice.force_alignment_delta === 'number' &&
                      choice.force_alignment_delta !== 0 && (
                        <span
                          className={
                            choice.force_alignment_delta > 0
                              ? 'text-[#7DD3FC]'
                              : 'text-[#FF8585]'
                          }
                        >
                          Force {choice.force_alignment_delta > 0 ? '+Light' : '+Dark'}
                        </span>
                      )}
                    {Object.entries(choice.reputation_changes ?? {})
                      .filter(([, d]) => d !== 0)
                      .slice(0, 2)
                      .map(([fid, d]) => {
                        const fac = getFactionById(catalog, fid);
                        return (
                          <span key={fid} className={d > 0 ? 'text-[#4EBA87]' : 'text-[#FF8A8A]'}>
                            {d > 0 ? '+' : ''}{d} {fac?.shortName ?? fid} Rep
                          </span>
                        );
                      })}
                    {Object.entries(choice.stat_changes ?? {})
                      .filter(([, d]) => typeof d === 'number' && d !== 0)
                      .slice(0, 3)
                      .map(([k, d]) => (
                        <span key={k} className={(d ?? 0) > 0 ? 'text-[#7DD3FC]' : 'text-[#FF8A8A]'}>
                          {(d ?? 0) > 0 ? '+' : ''}{d} {k}
                        </span>
                      ))}
                  </div>
                  {boundary.eligible&&!isDivergence&&!isPreservation&&<div data-testid="transition-career-terms" className="mt-2 pt-2 border-t border-white/10 text-xs text-[#CBD5E1] space-y-1 break-words">
                    <p className="text-[#93D5FF]">{terms.location}</p>
                    {!guardianLed&&terms.kind==='unassigned'&&<p>{terms.posting}</p>}
                    <p>{terms.terms}</p>{terms.authority&&<p>{terms.authority}</p>}
                  </div>}
                </button>
              );
            })}
          </div>

          {transitionLore && (
            <div className="rounded-xl border border-[#4D262D] bg-[#160D11]">
              <button
                type="button"
                data-testid="transition-lore-toggle"
                aria-expanded={archiveOpen}
                onClick={() => setArchiveOpen((v) => !v)}
                className="w-full min-h-[44px] px-3.5 py-2 text-left flex items-center justify-between gap-2 text-xs font-medium text-[#F4D18C] hover:text-white transition-colors"
              >
                <span className="inline-flex items-center gap-2 min-w-0">
                  <BookOpen className="w-3.5 h-3.5 text-[#E0A43E] shrink-0" aria-hidden="true" />
                  <span className="truncate">
                    Historical Archive: <span className="text-white font-semibold">{transitionLore.title}</span>
                  </span>
                </span>
                {archiveOpen ? (
                  <ChevronUp className="w-4 h-4 text-[#C7B8B8] shrink-0" aria-hidden="true" />
                ) : (
                  <ChevronDown className="w-4 h-4 text-[#C7B8B8] shrink-0" aria-hidden="true" />
                )}
              </button>
              {archiveOpen && (
                <div className="px-3.5 pb-3.5 pt-2 border-t border-[#3B1E24] space-y-1.5 text-xs">
                  <div className="font-mono-tabular text-[11px] text-[#E0A43E]">
                    {transitionLore.subtitle}
                  </div>
                  <p className="text-[#E2E8F0] leading-relaxed">{transitionLore.body}</p>
                  {transitionLore.keyFigures.length > 0 && (
                    <div className="font-mono-tabular text-[11px] text-[#C7B8B8]">
                      Key Figures:{' '}
                      <span className="text-[#F8D07A]">{transitionLore.keyFigures.join(' · ')}</span>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

        </div>
      </div>
    </div>
  );
};
