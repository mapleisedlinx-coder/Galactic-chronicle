import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Award, Check, ChevronRight, Crown, Shield, X } from 'lucide-react';
import type {
  CharacterState,
  GameCatalog,
  JobData,
  PromotionDilemma,
  PromotionTrackId,
} from '../engine/types';
import {
  BAND_THRESHOLD_META,
  formatGalacticYear,
  getFactionById,
  getTierImpactPercentage,
} from '../engine/engine';

export interface BandAscensionModalProps {
  state: CharacterState;
  catalog: GameCatalog;
  targetJob: JobData;
  dilemma: PromotionDilemma;
  initialChoiceId?: string;
  baseSigningBonus: number;
  salaryDelta: number;
  previousTier: number;
  mode: 'promote' | 'apply';
  onConfirm: (choiceId: string) => void;
  onCancel: () => void;
}

const TRACK_STYLES: Record<
  PromotionTrackId,
  {
    text: string;
    border: string;
    activeCard: string;
    button: string;
    subtleRule: string;
  }
> = {
  military: {
    text: 'text-[#E0A43E]',
    border: 'border-[#E0A43E]/60',
    activeCard: 'border-[#E0A43E] bg-[#1A1610]',
    button: 'bg-[#E0A43E] text-[#090D12] hover:bg-[#EBBA61]',
    subtleRule: 'border-[#E0A43E]/25',
  },
  senate: {
    text: 'text-[#38BDF8]',
    border: 'border-[#38BDF8]/60',
    activeCard: 'border-[#38BDF8] bg-[#0D1A26]',
    button: 'bg-[#38BDF8] text-[#090D12] hover:bg-[#7DD3FC]',
    subtleRule: 'border-[#38BDF8]/25',
  },
  force: {
    text: 'text-[#7DD3FC]',
    border: 'border-[#38BDF8]/60',
    activeCard: 'border-[#7DD3FC] bg-[#0E1A28]',
    button: 'bg-[#7DD3FC] text-[#090D12] hover:bg-[#BAE6FD]',
    subtleRule: 'border-[#7DD3FC]/25',
  },
  syndicate: {
    text: 'text-[#4EBA87]',
    border: 'border-[#4EBA87]/60',
    activeCard: 'border-[#4EBA87] bg-[#0E1D17]',
    button: 'bg-[#4EBA87] text-[#090D12] hover:bg-[#6EE7B7]',
    subtleRule: 'border-[#4EBA87]/25',
  },
  civilian: {
    text: 'text-[#E0A43E]',
    border: 'border-[#E0A43E]/55',
    activeCard: 'border-[#E0A43E] bg-[#1A1610]',
    button: 'bg-[#E0A43E] text-[#090D12] hover:bg-[#EBBA61]',
    subtleRule: 'border-[#E0A43E]/25',
  },
};

export const BandAscensionModal: React.FC<BandAscensionModalProps> = ({
  state,
  catalog,
  targetJob,
  dilemma,
  initialChoiceId,
  baseSigningBonus,
  salaryDelta,
  previousTier,
  mode,
  onConfirm,
  onCancel,
}) => {
  const defaultChoice =
    dilemma.choices.find((c) => c.id === initialChoiceId) ??
    dilemma.choices.find((c) => c.isDefault) ??
    dilemma.choices[0];

  const [selectedChoiceId, setSelectedChoiceId] = useState<string>(defaultChoice?.id ?? '');

  useEffect(() => {
    setSelectedChoiceId(defaultChoice?.id ?? '');
  }, [dilemma.id, defaultChoice?.id]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onCancel();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onCancel]);

  const activeChoice =
    dilemma.choices.find((c) => c.id === selectedChoiceId) ?? defaultChoice;

  const darkForce = dilemma.trackId === 'force' && (state.forceAlignment ?? 0) <= -20;
  const theme = darkForce
    ? {
        text: 'text-[#F87171]',
        border: 'border-[#F87171]/60',
        activeCard: 'border-[#F87171] bg-[#211014]',
        button: 'bg-[#F87171] text-[#090D12] hover:bg-[#FCA5A5]',
        subtleRule: 'border-[#F87171]/25',
      }
    : TRACK_STYLES[dilemma.trackId];

  const faction = getFactionById(catalog, targetJob.faction);
  const bandTier = dilemma.bandThresholdTier ?? 6;
  const bandMeta = BAND_THRESHOLD_META[bandTier];
  const highlights = dilemma.bandUnlockHighlights ?? bandMeta.unlockHighlights;
  const oldImpact = previousTier > 0 ? getTierImpactPercentage(previousTier) : 0;
  const newImpact = getTierImpactPercentage(targetJob.rankTier);

  const selectedBonus = activeChoice
    ? Math.max(250, Math.round((baseSigningBonus * activeChoice.signingBonusMult) / 50) * 50)
    : baseSigningBonus;

  const modalContent = (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="band-ascension-modal-title"
      data-testid="band-ascension-modal"
      onClick={onCancel}
      className="fixed inset-0 z-[70] flex items-end sm:items-center justify-center bg-black/80 backdrop-blur-md sm:p-6"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={`w-full max-w-3xl max-h-[92dvh] flex flex-col overflow-hidden rounded-t-2xl sm:rounded-2xl border bg-[#0D131D] text-[#E6EDF5] shadow-[0_24px_64px_rgba(0,0,0,0.65)] ${theme.border}`}
      >
        {/* Header */}
        <div className="shrink-0 border-b border-[#1E2937] bg-[#090E16] px-4 py-4 sm:px-6 sm:py-5">
          <div className="flex items-start justify-between gap-3">
            <div className="space-y-1 min-w-0">
              <div className={`inline-flex items-center gap-1.5 font-mono-tabular text-[11px] font-bold uppercase tracking-wider ${theme.text}`}>
                {bandTier === 15 ? (
                  <Crown className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                ) : bandTier === 14 ? (
                  <Award className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                ) : (
                  <Shield className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                )}
                <span>{dilemma.bandLabel ?? bandMeta.bandLabel}</span>
              </div>
              <h2
                id="band-ascension-modal-title"
                className="font-display text-xl sm:text-2xl font-bold tracking-wide text-white leading-tight"
              >
                {targetJob.title}
              </h2>
              <div className="font-mono-tabular text-xs text-[#94A3B8]">
                {faction?.name ?? targetJob.faction}
                <span className="text-[#475569] mx-1.5" aria-hidden="true">·</span>
                Tier {previousTier} → Tier {targetJob.rankTier}
                <span className="text-[#475569] mx-1.5" aria-hidden="true">·</span>
                {formatGalacticYear(state.currentYear)}
              </div>
            </div>
            <button
              type="button"
              aria-label="Cancel band ascension"
              onClick={onCancel}
              className="min-h-[44px] min-w-[44px] -mr-2 -mt-2 flex items-center justify-center rounded-lg text-[#94A3B8] hover:bg-white/[0.06] hover:text-white transition-colors"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>

          {/* Unboxed Band Unlock & Payoff Strip */}
          <div className={`mt-3.5 pt-3 border-t ${theme.subtleRule} space-y-1.5`}>
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 font-mono-tabular text-xs">
              <span className="font-semibold text-[#6EE7B7]">
                {targetJob.salary.toLocaleString()} cr/yr
                {salaryDelta > 0 ? ` (+${salaryDelta.toLocaleString()})` : ''}
              </span>
              <span className="text-[#475569]" aria-hidden="true">·</span>
              <span className="font-semibold text-[#F4D18C]" data-testid="band-ascension-bonus">
                +{selectedBonus.toLocaleString()} cr grant
              </span>
              {(oldImpact > 0 || newImpact > 0) && (
                <>
                  <span className="text-[#475569]" aria-hidden="true">·</span>
                  <span className="text-[#CBD5E1]">
                    Impact {oldImpact}% → {newImpact}%
                  </span>
                </>
              )}
            </div>
            <div className="font-mono-tabular text-[11px] text-[#9FB0C3] leading-relaxed">
              <span className="text-[#CBD5E1] font-semibold">Band Unlocks: </span>
              {highlights.join(' · ')}
            </div>
          </div>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 min-h-0 overflow-y-auto overscroll-y-contain touch-pan-y px-4 py-4 sm:px-6 sm:py-5 space-y-4">
          <div className="space-y-1">
            <div className={`font-mono-tabular text-[11px] font-bold uppercase tracking-wider ${theme.text}`}>
              {dilemma.title}
            </div>
            <p className="text-xs sm:text-sm text-[#CBD5E1] leading-relaxed">
              {dilemma.prompt}
            </p>
          </div>

          {/* 3 Track-Specific Stance Cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
            {dilemma.choices.map((choice) => {
              const isSelected = activeChoice?.id === choice.id;
              const choiceBonus = Math.max(
                250,
                Math.round((baseSigningBonus * choice.signingBonusMult) / 50) * 50
              );
              return (
                <button
                  key={choice.id}
                  type="button"
                  data-testid={`band-ascension-choice-${choice.id}`}
                  aria-pressed={isSelected}
                  onClick={() => setSelectedChoiceId(choice.id)}
                  className={`min-h-[48px] rounded-xl border p-3.5 text-left flex flex-col justify-between gap-3 transition-colors duration-150 ${
                    isSelected
                      ? theme.activeCard
                      : 'border-[#1E2937] bg-[#101824] hover:border-[#334155]'
                  }`}
                >
                  <div className="space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <span className="flex items-center gap-1.5 text-sm font-bold text-white leading-snug">
                        {isSelected && (
                          <Check className={`w-4 h-4 shrink-0 ${theme.text}`} aria-hidden="true" />
                        )}
                        <span>{choice.label}</span>
                      </span>
                    </div>
                    <p className="text-xs text-[#9FB0C3] leading-snug">{choice.tagline}</p>

                    <div className="space-y-1 pt-1 font-mono-tabular text-[11px] leading-snug">
                      <div className="font-semibold text-[#F4D18C]">
                        +{choiceBonus.toLocaleString()} cr grant
                      </div>
                      <div className="text-[#6EE7B7]">{choice.upsideSummary}</div>
                      <div className="text-[#FCA5A5]">{choice.tradeoffSummary}</div>
                      {choice.rivalTensionNote && (
                        <div className="text-[#F4D18C] text-[10px]">
                          Risk: {choice.rivalTensionNote}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Lasting Band Charter */}
                  <div className="pt-2.5 border-t border-white/[0.08] space-y-0.5">
                    <div className={`font-mono-tabular text-[10px] font-bold uppercase tracking-wider ${theme.text}`}>
                      Lasting Charter · Tier {bandMeta.roman}
                    </div>
                    <div className="text-xs font-semibold text-white leading-snug">
                      {choice.charterTitle ?? choice.label}
                    </div>
                    <div className="font-mono-tabular text-[11px] text-[#9FB0C3]">
                      {choice.charterPassiveSummary ?? choice.upsideSummary}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Footer */}
        <div className="shrink-0 border-t border-[#1E2937] bg-[#090E16] px-4 py-3.5 sm:px-6 flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2.5">
          <button
            type="button"
            data-testid="band-ascension-cancel-btn"
            onClick={onCancel}
            className="min-h-[44px] rounded-xl border border-[#253142] bg-transparent px-4 text-xs font-semibold text-[#94A3B8] hover:border-[#475569] hover:text-white transition-colors"
          >
            Cancel
          </button>
          <button
            type="button"
            data-testid="band-ascension-confirm-btn"
            disabled={!activeChoice}
            onClick={() => activeChoice && onConfirm(activeChoice.id)}
            className={`min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl px-5 text-xs sm:text-sm font-bold transition-colors disabled:opacity-50 ${theme.button}`}
          >
            <span>
              {activeChoice
                ? mode === 'apply'
                  ? `Swear "${activeChoice.charterTitle ?? activeChoice.label}" & Take Post`
                  : `Swear "${activeChoice.charterTitle ?? activeChoice.label}" & Ascend`
                : 'Confirm Ascension'}
            </span>
            <ChevronRight className="w-4 h-4 shrink-0" aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(modalContent, document.body) : modalContent;
};
