import { Weather, useSceneAudio } from './Weather';
import React, { useEffect } from 'react';
import { Award, Check, ChevronRight, Shield, X } from 'lucide-react';
import { formatGalacticYear } from '../engine/engine';
import { resolvePromotionScene } from '../engine/animatedEventScenes';
import { AnimatedEventScene } from './AnimatedEventScene';

export interface PromotionShowcaseData {
  id: number;
  previousTitle?: string | null;
  previousTier: number;
  newTitle: string;
  newTier: number;
  salary: number;
  salaryDelta: number;
  factionName: string;
  factionId: string;
  year: number;
  category?: string;
  department?: string;
  forceRequired?: boolean;
}

interface PromotionCommendationModalProps {
  location?: string;
  showcase: PromotionShowcaseData;
  onClose: () => void;
}

function getTierAuthorityNote(newTier: number): string | null {
  if (newTier >= 15) {
    return 'Sovereign Apex Authority · Eligible to command faction destiny and claim thrones.';
  }
  if (newTier >= 12) {
    return 'Supreme Command Authority · Eligible for Sovereign Throne era divergence choices.';
  }
  if (newTier >= 6) {
    return 'Senior Command Authority · Eligible for Faction Survival continuity during era shifts.';
  }
  return null;
}

export const PromotionCommendationModal: React.FC<PromotionCommendationModalProps> = ({
  showcase, location,
  onClose,
}) => {
  const cue={stage:'Ceremony',sky:'fair',light:'Day'} as const;
  useSceneAudio(cue,30);
  const sceneProfile = resolvePromotionScene(
    {
      title: showcase.newTitle,
      category: showcase.category,
      department: showcase.department,
      rankTier: showcase.newTier,
      forceRequired: showcase.forceRequired,
    },
    showcase.factionId
  );

  const authorityNote = getTierAuthorityNote(showcase.newTier);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || e.key === 'Enter') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const isForce = sceneProfile.vfxPreset === 'kyber';
  const borderClass = isForce
    ? 'border-[#38BDF8]/65 shadow-[0_0_48px_rgba(56,189,248,0.24)]'
    : 'border-[#E0A43E]/65 shadow-[0_0_48px_rgba(224,164,62,0.24)]';
  const accentLineClass = isForce ? 'cinema-sweep-kyber' : 'cinema-sweep-gold';
  const kickerColor = isForce ? 'text-[#7DD3FC]' : 'text-[#F4D18C]';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="promotion-commendation-title"
      data-testid="promotion-commendation-modal"
      data-cinema-theme={isForce ? 'force_vision' : 'career_crest'}
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-md sm:p-6"
    >
      <div
        key={showcase.id}
        onClick={(e) => e.stopPropagation()}
        className={`cinema-enter-milestone w-full max-w-lg max-h-[90dvh] overflow-y-auto overscroll-y-contain touch-pan-y rounded-t-2xl sm:rounded-2xl border holo-glass text-[#E6EDF5] ${borderClass}`}
      >
        <AnimatedEventScene
          environment={<><Weather cue={cue}/><div aria-hidden className="im-standards"/></>}
          profile={sceneProfile}
          heightClass="h-44 sm:h-52"
          imageOpacityClass="opacity-90"
          headerEffectClass={isForce ? 'cinema-header-kyber' : 'cinema-header-sunburst'}
          accentLineClass={accentLineClass}
          className="border-b border-white/10"
          lightboxTitle={showcase.newTitle}
          lightboxSubtitle={`${showcase.factionName} · Tier ${showcase.newTier} · ${formatGalacticYear(showcase.year)}`}
          inspectCuePosition="bottom-right"
        >
          <div className="h-full flex flex-col justify-between p-4 sm:p-5">
            <div className="flex items-start justify-between gap-2">
              <div
                className={`inline-flex items-center gap-1.5 font-mono-tabular text-xs font-semibold ${kickerColor}`}
              >
                <Award className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>
                  Rank Elevation · Tier {showcase.previousTier} → Tier {showcase.newTier} ·{' '}
                  {formatGalacticYear(showcase.year)}
                </span>
              </div>
              <button
                type="button"
                aria-label="Close promotion notice"
                onClick={onClose}
                className="min-h-[44px] min-w-[44px] -mr-2 -mt-2 flex items-center justify-center rounded-lg text-[#CBD5E1] hover:bg-black/40 hover:text-white transition-colors"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <div className="space-y-1">
              <div className="font-mono-tabular text-xs text-[#CBD5E1]">
                {location && location+' · '}{showcase.factionName}
              </div>
              <h2
                id="promotion-commendation-title"
                className="font-display text-3xl sm:text-4xl font-bold tracking-wide text-white leading-tight"
              >
                {showcase.newTitle}
              </h2>
            </div>
          </div>
        </AnimatedEventScene>

        <div className="p-5 space-y-4">
          <div className="grid grid-cols-2 gap-3 font-mono-tabular">
            <div className="rounded-xl border border-[#223247] bg-[#0B121D] p-3">
              <div className="text-[11px] text-[#8FA0B5]">Command Tier</div>
              <div className="mt-0.5 text-lg font-bold text-[#F4D18C] flex items-center gap-1">
                <span>Tier {showcase.previousTier}</span>
                <ChevronRight className="w-4 h-4 text-[#64748B]" aria-hidden="true" />
                <span className="text-white">Tier {showcase.newTier}</span>
              </div>
              {showcase.previousTitle && (
                <div className="text-[11px] text-[#7B8BA0] truncate mt-0.5">
                  From {showcase.previousTitle}
                </div>
              )}
            </div>

            <div className="rounded-xl border border-[#223247] bg-[#0B121D] p-3">
              <div className="text-[11px] text-[#8FA0B5]">Annual Stipend</div>
              <div className="mt-0.5 text-lg font-bold text-[#6EE7B7]">
                {showcase.salary.toLocaleString()} cr/yr
              </div>
              {showcase.salaryDelta > 0 && (
                <div className="text-[11px] text-[#86EFAC] mt-0.5">
                  +{showcase.salaryDelta.toLocaleString()} cr/yr raise
                </div>
              )}
            </div>
          </div>

          {authorityNote && (
            <div className="rounded-xl border border-[#2A3B52] bg-[#0D1624] px-3.5 py-2.5 flex items-start gap-2.5 text-xs text-[#CBD5E1]">
              <Shield className="w-4 h-4 text-[#E0A43E] shrink-0 mt-0.5" aria-hidden="true" />
              <span className="leading-relaxed">{authorityNote}</span>
            </div>
          )}

          <button
            type="button"
            data-testid="promotion-commendation-confirm-btn"
            onClick={onClose}
            className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#E0A43E] px-5 py-3 text-sm font-bold text-[#090D12] hover:bg-[#EBBA61] active:scale-[0.99] transition-all"
          >
            <Check className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Accept Commission</span>
          </button>
        </div>
      </div>
    </div>
  );
};
