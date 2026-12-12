import React, { useEffect, useMemo } from 'react';
import { Award, ChevronRight, FastForward, ShieldCheck, Sparkles, X } from 'lucide-react';
import type { CharacterState, GameCatalog, PendingPromotionOffer } from '../engine/types';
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
  onPromote: (targetJobId: string) => void;
  onDismiss: () => void;
}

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

  const primaryOption = eligibleOptions[0];
  const primaryTarget = primaryOption.targetJob;
  const sceneProfile = resolvePromotionScene(
    {
      title: primaryTarget.title,
      category: primaryTarget.rankLabel,
      rankTier: primaryTarget.rankTier,
      forceRequired: Boolean(primaryTarget.requirements?.force_sensitivity),
    },
    state.factionId
  );

  const isForce = sceneProfile.vfxPreset === 'kyber';
  const borderClass = isForce
    ? 'border-[#38BDF8]/65 shadow-[0_0_48px_rgba(56,189,248,0.22)]'
    : 'border-[#E0A43E]/65 shadow-[0_0_48px_rgba(224,164,62,0.22)]';
  const accentLineClass = isForce ? 'cinema-sweep-kyber' : 'cinema-sweep-gold';
  const kickerColor = isForce ? 'text-[#7DD3FC]' : 'text-[#F4D18C]';
  const hasFastTrack =
    Boolean(offer.fastTrackedByEvent) || eligibleOptions.some((o) => o.fastTrackActive);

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
        className={`cinema-enter-milestone w-full max-w-lg max-h-[90dvh] flex flex-col overflow-hidden rounded-t-2xl sm:rounded-2xl border holo-glass text-[#E6EDF5] ${borderClass}`}
      >
        <AnimatedEventScene
          profile={sceneProfile}
          heightClass="h-40 sm:h-48"
          imageOpacityClass="opacity-88"
          headerEffectClass={isForce ? 'cinema-header-kyber' : 'cinema-header-sunburst'}
          accentLineClass={accentLineClass}
          className="shrink-0 border-b border-white/10"
          lightboxTitle={primaryTarget.title}
          lightboxSubtitle={`${faction?.name ?? state.factionId} · ${formatGalacticYear(offer.year)}`}
          inspectCuePosition="bottom-right"
        >
          <div className="h-full flex flex-col justify-between p-4 sm:p-5">
            <div className="flex items-start justify-between gap-2">
              <div
                className={`inline-flex items-center gap-1.5 font-mono-tabular text-xs font-semibold ${kickerColor}`}
              >
                <Award className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>
                  Promotion Qualified · Tier {offer.fromTier} → Tier {primaryTarget.rankTier} ·{' '}
                  {formatGalacticYear(offer.year)}
                </span>
              </div>
              <button
                type="button"
                aria-label="Defer promotion offer"
                onClick={onDismiss}
                className="min-h-[44px] min-w-[44px] -mr-2 -mt-2 flex items-center justify-center rounded-lg text-[#CBD5E1] hover:bg-black/40 hover:text-white transition-colors"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <div className="space-y-1">
              <div className="font-mono-tabular text-xs text-[#CBD5E1]">
                {faction?.name ?? state.factionId} · From {offer.fromTitle}
              </div>
              <h2
                id="promotion-offer-modal-title"
                className="font-display text-2xl sm:text-3xl font-bold tracking-wide text-white leading-tight"
              >
                {eligibleOptions.length === 1
                  ? `Ready for ${primaryTarget.title}`
                  : 'Command Promotion Paths Open'}
              </h2>
            </div>
          </div>
        </AnimatedEventScene>

        <div className="flex-1 min-h-0 overflow-y-auto overscroll-y-contain touch-pan-y p-4 sm:p-5 space-y-4">
          <p className="text-xs sm:text-sm text-[#CBD5E1] leading-relaxed">
            Your annual service review confirmed you meet all stat, standing, and tenure benchmarks
            for advancement
            {eligibleOptions.length > 1
              ? '. Choose your next branch below:'
              : '.'}
          </p>

          {hasFastTrack && (
            <div
              data-testid="promotion-offer-fast-track-banner"
              className="rounded-xl border border-[#38BDF8]/45 bg-[#0C1D2E] px-3.5 py-2.5 flex items-start gap-2.5 text-xs text-[#BAE6FD]"
            >
              <FastForward className="w-4 h-4 text-[#38BDF8] shrink-0 mt-0.5" aria-hidden="true" />
              <div className="leading-snug">
                <strong className="text-white">Fast-Track Active:</strong>{' '}
                {state.activeTempEvent?.promotionFastTrack && state.activeTempEvent.title
                  ? `"${state.activeTempEvent.title}" lowered your tenure and standing thresholds.`
                  : state.underworldNetwork &&
                      (state.underworldNetwork.routesControlledCount >= 2 ||
                        state.underworldNetwork.monopolyCount >= 1) &&
                      eligibleOptions.some((o) =>
                        ['black_sun', 'hutt_cartel', 'crimson_dawn', 'pyke_syndicate', 'bounty_hunters_guild'].includes(
                          o.targetJob.faction
                        )
                      )
                    ? `Syndicate smuggling corridor dominance (${state.underworldNetwork.routesControlledCount} controlled lanes) accelerated your promotion review.`
                    : 'Your Duty Merit and service mastery shortened the tenure required for this promotion.'}
              </div>
            </div>
          )}

          <div className="space-y-3">
            {eligibleOptions.map((opt, idx) => {
              const target = opt.targetJob;
              const currentSalary = currentJob?.salary ?? 0;
              const salaryRaise = Math.max(0, target.salary - currentSalary);
              const signingBonus = opt.rewardPreview?.signingBonusCredits ?? 0;

              return (
                <div
                  key={target.id}
                  data-testid={`promotion-offer-option-${target.id}`}
                  className="rounded-xl border border-[#293B52] bg-[#0B121D]/95 p-3.5 sm:p-4 space-y-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="font-mono-tabular text-[11px] font-semibold text-[#E0A43E]">
                        Tier {target.rankTier} · {target.rankLabel}
                      </div>
                      <h3 className="font-display text-xl font-bold tracking-wide text-white leading-tight">
                        {target.title}
                      </h3>
                    </div>
                    <div className="text-right font-mono-tabular shrink-0">
                      <div className="text-sm font-bold text-[#6EE7B7]">
                        {target.salary.toLocaleString()} cr/yr
                      </div>
                      {salaryRaise > 0 && (
                        <div className="text-[11px] text-[#86EFAC]">
                          +{salaryRaise.toLocaleString()} raise
                        </div>
                      )}
                    </div>
                  </div>

                  {target.description && (
                    <p className="text-xs text-[#9FB0C3] leading-relaxed">{target.description}</p>
                  )}

                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 font-mono-tabular text-[11px] text-[#CBD5E1] border-t border-white/[0.07] pt-2.5">
                    <span className="inline-flex items-center gap-1 text-[#6EE7B7]">
                      <ShieldCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>All Stats Met</span>
                    </span>
                    {typeof opt.yearsServed === 'number' &&
                      typeof opt.effectiveYearsRequired === 'number' && (
                        <>
                          <span className="text-[#475569]" aria-hidden="true">
                            ·
                          </span>
                          <span>
                            Tenure {opt.yearsServed}/{opt.effectiveYearsRequired} yr
                          </span>
                        </>
                      )}
                    {typeof opt.currentRep === 'number' && typeof opt.reqRep === 'number' && (
                      <>
                        <span className="text-[#475569]" aria-hidden="true">
                          ·
                        </span>
                        <span>
                          Standing {opt.currentRep}/{opt.reqRep}
                        </span>
                      </>
                    )}
                    {signingBonus > 0 && (
                      <>
                        <span className="text-[#475569]" aria-hidden="true">
                          ·
                        </span>
                        <span className="text-[#F4D18C] inline-flex items-center gap-1">
                          <Sparkles className="w-3 h-3 shrink-0" aria-hidden="true" />
                          <span>+{signingBonus.toLocaleString()} cr bonus</span>
                        </span>
                      </>
                    )}
                  </div>

                  <button
                    type="button"
                    data-testid={
                      idx === 0
                        ? 'promotion-offer-accept-btn'
                        : `promotion-offer-accept-${target.id}`
                    }
                    onClick={() => onPromote(target.id)}
                    className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-b from-[#F0C468] to-[#D6942B] px-4 py-3 text-sm font-bold text-[#090D12] shadow-[0_4px_16px_rgba(224,164,62,0.28)] hover:from-[#F6D282] hover:to-[#E0A23A] active:scale-[0.99] transition-all"
                  >
                    <span>Promote to {target.title}</span>
                    <ChevronRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                  </button>
                </div>
              );
            })}
          </div>

          <button
            type="button"
            data-testid="promotion-offer-dismiss-btn"
            onClick={onDismiss}
            className="w-full min-h-[44px] rounded-xl border border-white/15 bg-white/[0.04] px-4 py-2.5 text-xs font-semibold text-[#CBD5E1] hover:border-white/30 hover:text-white transition-colors"
          >
            Not Now — Remain {offer.fromTitle}
          </button>
        </div>
      </div>
    </div>
  );
};
