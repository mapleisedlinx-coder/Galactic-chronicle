import React, { useEffect, useMemo, useState } from 'react';
import { Award, Check, ChevronRight, FastForward, ShieldCheck, X } from 'lucide-react';
import type {
  CharacterState,
  GameCatalog,
  PendingPromotionOffer,
  PromotionTrackId,
} from '../engine/types';
import {
  formatGalacticYear,
  getFactionById,
  getJobById,
  getPromotionOptions,
} from '../engine/engine';
import { resolvePromotionScene } from '../engine/animatedEventScenes';
import { AnimatedEventScene } from './AnimatedEventScene';

interface PromotionOfferModalProps {
  state: CharacterState;
  catalog: GameCatalog;
  offer: PendingPromotionOffer;
  onPromote: (targetJobId: string, dilemmaChoiceId?: string) => void;
  onDismiss: () => void;
}

const TRACK_ACCENT_STYLES: Record<
  PromotionTrackId,
  { text: string; border: string; activeRow: string; button: string }
> = {
  military: {
    text: 'text-[#E0A43E]',
    border: 'border-[#E0A43E]/65 shadow-[0_0_48px_rgba(224,164,62,0.22)]',
    activeRow: 'bg-[#E0A43E]/12 border-[#E0A43E]',
    button:
      'bg-gradient-to-b from-[#F0C468] to-[#D6942B] text-[#090D12] hover:from-[#F6D282] hover:to-[#E0A23A]',
  },
  senate: {
    text: 'text-[#38BDF8]',
    border: 'border-[#38BDF8]/65 shadow-[0_0_48px_rgba(56,189,248,0.22)]',
    activeRow: 'bg-[#38BDF8]/12 border-[#38BDF8]',
    button:
      'bg-gradient-to-b from-[#7DD3FC] to-[#38BDF8] text-[#090D12] hover:from-[#BAE6FD] hover:to-[#7DD3FC]',
  },
  force: {
    text: 'text-[#7DD3FC]',
    border: 'border-[#38BDF8]/65 shadow-[0_0_48px_rgba(56,189,248,0.22)]',
    activeRow: 'bg-[#38BDF8]/12 border-[#7DD3FC]',
    button:
      'bg-gradient-to-b from-[#7DD3FC] to-[#38BDF8] text-[#090D12] hover:from-[#BAE6FD] hover:to-[#7DD3FC]',
  },
  syndicate: {
    text: 'text-[#4EBA87]',
    border: 'border-[#4EBA87]/65 shadow-[0_0_48px_rgba(78,186,135,0.22)]',
    activeRow: 'bg-[#4EBA87]/12 border-[#4EBA87]',
    button:
      'bg-gradient-to-b from-[#6EE7B7] to-[#4EBA87] text-[#090D12] hover:from-[#A7F3D0] hover:to-[#6EE7B7]',
  },
  civilian: {
    text: 'text-[#E0A43E]',
    border: 'border-[#E0A43E]/55 shadow-[0_0_48px_rgba(224,164,62,0.18)]',
    activeRow: 'bg-[#E0A43E]/12 border-[#E0A43E]',
    button:
      'bg-gradient-to-b from-[#F0C468] to-[#D6942B] text-[#090D12] hover:from-[#F6D282] hover:to-[#E0A23A]',
  },
};

export const PromotionOfferModal: React.FC<PromotionOfferModalProps> = ({
  state,
  catalog,
  offer,
  onPromote,
  onDismiss,
}) => {
  const currentJob = useMemo(
    () => getJobById(catalog, state.currentJobId),
    [catalog, state.currentJobId]
  );
  const faction = useMemo(
    () => getFactionById(catalog, state.factionId),
    [catalog, state.factionId]
  );

  const eligibleOptions = useMemo(() => {
    const all = getPromotionOptions(state, catalog).filter((opt) => opt.eligible);
    if (all.length === 0) return [];
    const matched = all.filter((opt) => offer.eligibleJobIds.includes(opt.targetJob.id));
    return matched.length > 0 ? matched : all;
  }, [state, catalog, offer.eligibleJobIds]);

  const [selectedJobId, setSelectedJobId] = useState<string>('');
  const [selectedChoiceByJob, setSelectedChoiceByJob] = useState<Record<string, string>>({});

  useEffect(() => {
    if (eligibleOptions.length === 0) return;
    if (!eligibleOptions.some((o) => o.targetJob.id === selectedJobId)) {
      setSelectedJobId(eligibleOptions[0].targetJob.id);
    }
  }, [eligibleOptions, selectedJobId]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onDismiss();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onDismiss]);

  if (eligibleOptions.length === 0) {
    return null;
  }

  const activeOption =
    eligibleOptions.find((o) => o.targetJob.id === selectedJobId) ?? eligibleOptions[0];
  const activeTarget = activeOption.targetJob;
  const preview = activeOption.rewardPreview;
  const dilemma = preview?.dilemma;
  const trackId: PromotionTrackId = activeOption.trackId ?? preview?.trackId ?? 'civilian';
  const trackLabel = activeOption.trackLabel ?? preview?.trackLabel ?? 'Career Track';
  const standingLabel = preview?.standingLabel;
  const darkForce = trackId === 'force' && state.forceAlignment <= -20;

  const trackStyle = darkForce
    ? {
        text: 'text-[#F87171]',
        border: 'border-[#F87171]/60 shadow-[0_0_48px_rgba(248,113,113,0.2)]',
        activeRow: 'bg-[#F87171]/12 border-[#F87171]',
        button:
          'bg-gradient-to-b from-[#FCA5A5] to-[#EF4444] text-[#090D12] hover:from-[#FECACA] hover:to-[#F87171]',
      }
    : TRACK_ACCENT_STYLES[trackId];

  const defaultChoice = dilemma
    ? (dilemma.choices.find((c) => c.isDefault) ?? dilemma.choices[0])
    : undefined;
  const activeChoice = dilemma
    ? (dilemma.choices.find((c) => c.id === selectedChoiceByJob[activeTarget.id]) ?? defaultChoice)
    : undefined;

  const currentSalary = currentJob?.salary ?? 0;
  const salaryRaise = preview?.salaryRaise ?? Math.max(0, activeTarget.salary - currentSalary);
  const baseSigningBonus = preview?.signingBonusCredits ?? 0;
  const adjustedSigningBonus = activeChoice
    ? Math.round((baseSigningBonus * activeChoice.signingBonusMult) / 50) * 50
    : baseSigningBonus;

  const sceneProfile = resolvePromotionScene(
    {
      title: activeTarget.title,
      category: activeTarget.rankLabel,
      rankTier: activeTarget.rankTier,
      forceRequired: Boolean(activeTarget.requirements?.force_sensitivity),
    },
    state.factionId
  );

  const isForceScene = sceneProfile.vfxPreset === 'kyber';
  const accentLineClass = isForceScene ? 'cinema-sweep-kyber' : 'cinema-sweep-gold';
  const hasFastTrack =
    Boolean(offer.fastTrackedByEvent) || eligibleOptions.some((o) => o.fastTrackActive);

  const fastTrackCopy =
    state.activeTempEvent?.promotionFastTrack && state.activeTempEvent.title
      ? `"${state.activeTempEvent.title}" lowered your tenure and standing thresholds.`
      : state.underworldNetwork &&
          (state.underworldNetwork.routesControlledCount >= 2 ||
            state.underworldNetwork.monopolyCount >= 1) &&
          eligibleOptions.some((o) =>
            [
              'black_sun',
              'hutt_cartel',
              'crimson_dawn',
              'pyke_syndicate',
              'bounty_hunters_guild',
            ].includes(o.targetJob.faction)
          )
        ? `Syndicate smuggling corridor dominance (${state.underworldNetwork.routesControlledCount} controlled lanes) accelerated your promotion review.`
        : 'Your Duty Merit and track mastery shortened the tenure required for this promotion.';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="promotion-offer-modal-title"
      data-testid="promotion-offer-modal"
      onClick={onDismiss}
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-md sm:p-6"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={`cinema-enter-milestone w-full max-w-xl max-h-[92dvh] flex flex-col overflow-hidden rounded-t-2xl sm:rounded-2xl border bg-[#0E141D] text-[#E6EDF5] ${trackStyle.border}`}
      >
        <AnimatedEventScene
          profile={sceneProfile}
          heightClass="h-36 sm:h-44"
          imageOpacityClass="opacity-85"
          headerEffectClass={isForceScene ? 'cinema-header-kyber' : 'cinema-header-sunburst'}
          accentLineClass={accentLineClass}
          className="shrink-0 border-b border-[#1E2937]"
          lightboxTitle={activeTarget.title}
          lightboxSubtitle={`${faction?.name ?? state.factionId} · ${formatGalacticYear(offer.year)}`}
          inspectCuePosition="bottom-right"
        >
          <div className="h-full flex flex-col justify-between p-4 sm:p-5">
            <div className="flex items-start justify-between gap-2">
              <div
                className={`inline-flex items-center gap-1.5 font-mono-tabular text-xs font-semibold ${trackStyle.text}`}
              >
                <Award className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>
                  {trackLabel}
                  {standingLabel ? ` · ${standingLabel}` : ''} · {formatGalacticYear(offer.year)}
                </span>
              </div>
              <button
                type="button"
                aria-label="Remind me about this promotion in three years"
                onClick={onDismiss}
                className="min-h-[44px] min-w-[44px] -mr-2 -mt-2 flex items-center justify-center rounded-lg text-[#CBD5E1] hover:bg-black/40 hover:text-white transition-colors"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <div className="space-y-0.5">
              <div className="font-mono-tabular text-xs text-[#CBD5E1]">
                Tier {offer.fromTier} → Tier {activeTarget.rankTier} · {faction?.name ?? state.factionId} · From {offer.fromTitle}
              </div>
              <h2
                id="promotion-offer-modal-title"
                className="font-display text-2xl sm:text-3xl font-bold tracking-wide text-white leading-tight"
              >
                {activeTarget.title}
              </h2>
            </div>
          </div>
        </AnimatedEventScene>

        <div className="flex-1 min-h-0 overflow-y-auto overscroll-y-contain touch-pan-y p-4 sm:p-5 space-y-4">
          {/* Branch selector when multiple promotion tracks/roles are eligible */}
          {eligibleOptions.length > 1 && (
            <div className="space-y-1.5">
              <div className="font-mono-tabular text-[11px] uppercase tracking-wider text-[#94A3B8]">
                Select Promotion Path ({eligibleOptions.length} Eligible)
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {eligibleOptions.map((opt) => {
                  const isActive = opt.targetJob.id === activeTarget.id;
                  return (
                    <button
                      key={opt.targetJob.id}
                      type="button"
                      data-testid={`promotion-offer-option-${opt.targetJob.id}`}
                      aria-pressed={isActive}
                      onClick={() => setSelectedJobId(opt.targetJob.id)}
                      className={`min-h-[48px] rounded-lg border px-3 py-2 text-left transition-colors ${
                        isActive
                          ? `${trackStyle.activeRow} text-white`
                          : 'border-[#1E2937] bg-[#121A26] text-[#CBD5E1] hover:border-[#334155]'
                      }`}
                    >
                      <div className="text-xs font-bold leading-snug">{opt.targetJob.title}</div>
                      <div className="font-mono-tabular text-[11px] text-[#94A3B8]">
                        {opt.trackLabel ?? opt.targetJob.rankLabel} · {opt.targetJob.salary.toLocaleString()} cr/yr
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {hasFastTrack && (
            <div
              data-testid="promotion-offer-fast-track-banner"
              className="flex items-start gap-2.5 border-l-2 border-[#38BDF8] pl-3 py-1 text-xs text-[#BAE6FD]"
            >
              <FastForward className="w-4 h-4 text-[#38BDF8] shrink-0 mt-0.5" aria-hidden="true" />
              <div className="leading-snug">
                <span className="font-semibold text-white">Fast-Track Active · </span>
                {fastTrackCopy}
              </div>
            </div>
          )}

          {/* Unboxed Rank Payoff Summary (single elevation, hairline separated) */}
          <div
            data-testid={`promotion-offer-option-${activeTarget.id}`}
            className="space-y-2.5 border-t border-[#1E2937] pt-3.5"
          >
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <div className="font-mono-tabular text-[11px] font-semibold uppercase tracking-wider text-[#94A3B8]">
                Rank Payoff &amp; Perks
              </div>
              <div className="font-mono-tabular text-sm font-bold text-[#6EE7B7]">
                {activeTarget.salary.toLocaleString()} cr/yr
                {salaryRaise > 0 && (
                  <span className="ml-1.5 text-xs font-medium text-[#86EFAC]">
                    (+{salaryRaise.toLocaleString()} raise)
                  </span>
                )}
              </div>
            </div>

            {activeTarget.description && (
              <p className="text-xs text-[#9FB0C3] leading-relaxed">{activeTarget.description}</p>
            )}

            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 font-mono-tabular text-[11px] text-[#CBD5E1]">
              <span className="inline-flex items-center gap-1 text-[#6EE7B7]">
                <ShieldCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>All Checks Met</span>
              </span>
              {typeof activeOption.yearsServed === 'number' &&
                typeof activeOption.effectiveYearsRequired === 'number' && (
                  <>
                    <span className="text-[#475569]" aria-hidden="true">·</span>
                    <span>
                      Tenure {activeOption.yearsServed}/{activeOption.effectiveYearsRequired} yr
                    </span>
                  </>
                )}
              {typeof activeOption.currentRep === 'number' &&
                typeof activeOption.reqRep === 'number' &&
                activeOption.reqRep > 0 && (
                  <>
                    <span className="text-[#475569]" aria-hidden="true">·</span>
                    <span>
                      Standing {activeOption.currentRep}/{activeOption.reqRep}
                    </span>
                  </>
                )}
              {adjustedSigningBonus > 0 && (
                <>
                  <span className="text-[#475569]" aria-hidden="true">·</span>
                  <span className="font-semibold text-[#F4D18C]" data-testid="promotion-offer-bonus">
                    +{adjustedSigningBonus.toLocaleString()} cr bonus
                  </span>
                </>
              )}
              {preview && (preview.currentImpactPct > 0 || preview.newImpactPct > 0) && (
                <>
                  <span className="text-[#475569]" aria-hidden="true">·</span>
                  <span>
                    Impact {preview.currentImpactPct}% → {preview.newImpactPct}%
                  </span>
                </>
              )}
            </div>

            {preview && (preview.perks?.length || preview.investitureCommendationName || preview.statGainSummary) && (
              <ul className="space-y-1 pt-1 font-mono-tabular text-[11px] text-[#CBD5E1]">
                {preview.statGainSummary && (
                  <li className="text-[#E2E8F0]">
                    Base Growth: {preview.statGainSummary} · +{preview.factionRepGain} Rep
                  </li>
                )}
                {preview.unlockedDutySummary && (
                  <li className="text-[#9FB0C3]">Duties: {preview.unlockedDutySummary}</li>
                )}
                {preview.investitureCommendationName && (
                  <li className={trackStyle.text}>
                    Regalia: {preview.investitureCommendationName}
                    {preview.commendationSummary ? ` (${preview.commendationSummary})` : ''}
                  </li>
                )}
                {preview.newlyUnlockedDirectivesCount > 0 && (
                  <li className="text-[#7DD3FC]">
                    Unlocks +{preview.newlyUnlockedDirectivesCount} galactic command directive
                    {preview.newlyUnlockedDirectivesCount === 1 ? '' : 's'}
                  </li>
                )}
              </ul>
            )}
          </div>

          {/* Pivotal Promotion Dilemma */}
          {dilemma && (
            <div
              data-testid="promotion-dilemma-section"
              className="space-y-2.5 border-t border-[#1E2937] pt-3.5"
            >
              <div className="space-y-0.5">
                {dilemma.bandLabel && (
                  <div
                    data-testid="promotion-band-threshold-label"
                    className="font-mono-tabular text-[11px] font-semibold text-[#F4D18C]"
                  >
                    {dilemma.bandLabel}
                  </div>
                )}
                <div className={`font-mono-tabular text-[11px] font-semibold uppercase tracking-wider ${trackStyle.text}`}>
                  {dilemma.title}
                </div>
                <p className="text-xs sm:text-sm text-[#E2E8F0] leading-snug">{dilemma.prompt}</p>
                {dilemma.bandUnlockHighlights && dilemma.bandUnlockHighlights.length > 0 && (
                  <div className="font-mono-tabular text-[11px] text-[#9FB0C3] pt-0.5">
                    Band Unlocks: {dilemma.bandUnlockHighlights.join(' · ')}
                  </div>
                )}
              </div>

              <div className="space-y-2">
                {dilemma.choices.map((choice) => {
                  const isSelected = activeChoice?.id === choice.id;
                  const choiceBonus = Math.round((baseSigningBonus * choice.signingBonusMult) / 50) * 50;
                  return (
                    <button
                      key={choice.id}
                      type="button"
                      data-testid={`dilemma-choice-${choice.id}`}
                      aria-pressed={isSelected}
                      onClick={() =>
                        setSelectedChoiceByJob((prev) => ({
                          ...prev,
                          [activeTarget.id]: choice.id,
                        }))
                      }
                      className={`w-full min-h-[56px] rounded-lg border p-3 text-left transition-colors space-y-1 ${
                        isSelected
                          ? trackStyle.activeRow
                          : 'border-[#1E2937] bg-[#121A26] hover:border-[#334155]'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 text-sm font-bold text-white leading-tight">
                            {isSelected && (
                              <Check className={`w-3.5 h-3.5 shrink-0 ${trackStyle.text}`} aria-hidden="true" />
                            )}
                            <span>{choice.label}</span>
                          </div>
                          <div className="text-[11px] text-[#94A3B8] leading-snug mt-0.5">
                            {choice.tagline}
                          </div>
                        </div>
                        <span className="font-mono-tabular text-xs font-semibold text-[#F4D18C] shrink-0">
                          +{choiceBonus.toLocaleString()} cr
                        </span>
                      </div>
                      <div className="font-mono-tabular text-[11px] leading-snug pt-0.5">
                        <span className="text-[#6EE7B7]">Upside: {choice.upsideSummary}</span>
                        <span className="text-[#475569] mx-1.5" aria-hidden="true"> · </span>
                        <span className="text-[#FCA5A5]">Trade-off: {choice.tradeoffSummary}</span>
                      </div>
                      {choice.charterTitle && (
                        <div className="font-mono-tabular text-[11px] leading-snug pt-0.5 border-t border-white/[0.06] mt-1">
                          <span className={`font-semibold ${trackStyle.text}`}>
                            Lasting Charter: {choice.charterTitle}
                          </span>
                          {choice.charterPassiveSummary ? (
                            <>
                              <span className="text-[#475569] mx-1.5" aria-hidden="true">·</span>
                              <span className="text-[#CBD5E1]">{choice.charterPassiveSummary}</span>
                            </>
                          ) : null}
                        </div>
                      )}
                      {choice.rivalTensionNote && (
                        <div className="font-mono-tabular text-[10px] text-[#F4D18C]">
                          Risk: {choice.rivalTensionNote}
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Action Footer */}
          <div className="space-y-2 border-t border-[#1E2937] pt-3.5">
            <button
              type="button"
              data-testid="promotion-offer-accept-btn"
              onClick={() => onPromote(activeTarget.id, activeChoice?.id)}
              className={`w-full min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-bold shadow-[0_4px_16px_rgba(0,0,0,0.28)] active:scale-[0.99] transition-all ${trackStyle.button}`}
            >
              <span>
                {activeChoice && dilemma?.bandThresholdTier
                  ? `Swear "${activeChoice.charterTitle ?? activeChoice.label}" & Ascend`
                  : activeChoice
                    ? `Confirm: ${activeChoice.label}`
                    : `Promote to ${activeTarget.title}`}
              </span>
              <ChevronRight className="w-4 h-4 shrink-0" aria-hidden="true" />
            </button>

            <button
              type="button"
              data-testid="promotion-offer-dismiss-btn"
              onClick={onDismiss}
              className="w-full min-h-[44px] rounded-xl border border-[#253142] bg-transparent px-4 py-2.5 text-xs font-semibold text-[#94A3B8] hover:border-[#475569] hover:text-white transition-colors"
            >
              Remind me in 3 years — remain {offer.fromTitle}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
