import React, { useEffect, useMemo } from 'react';
import { Crown, X } from 'lucide-react';
import {
  buildSupremacyRoleCard,
  evaluateSupremacyGalaxyReaction,
  getSupremacyThronePerks,
} from '../engine/governance/supremacy';
import type { CharacterState, GameCatalog } from '../engine/types';

interface SupremacyAscensionModalProps {
  state: CharacterState;
  catalog: GameCatalog;
  milestoneTier: number;
  replayMode?: boolean;
  onClaim: () => void;
  onClose?: () => void;
}

export const SupremacyAscensionModal: React.FC<SupremacyAscensionModalProps> = ({
  state,
  catalog,
  milestoneTier,
  replayMode = false,
  onClaim,
  onClose,
}) => {
  const roleCard = useMemo(() => buildSupremacyRoleCard(state, catalog), [state, catalog]);
  const perks = useMemo(() => getSupremacyThronePerks(state, catalog), [state, catalog]);
  const previewReaction = useMemo(() => {
    if (replayMode && state.lastGalaxyReaction) return state.lastGalaxyReaction;
    return (
      state.lastGalaxyReaction ??
      evaluateSupremacyGalaxyReaction(state, catalog, 'ascension', state.currentYear, () => 0.65)
    );
  }, [replayMode, state, catalog]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        if (replayMode && onClose) onClose();
        else onClaim();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [replayMode, onClose, onClaim]);

  const reactionTone =
    previewReaction?.kind === 'pushback'
      ? 'text-[#F87171]'
      : previewReaction?.kind === 'tribute'
        ? 'text-[#4EBA87]'
        : 'text-[#7DD3FC]';

  const heading = replayMode
    ? 'Reign Charter'
    : milestoneTier === 15
      ? 'Ascended to True Supremacy'
      : milestoneTier >= 20
        ? 'Eternal Cosmic Apex'
        : `Sovereign Milestone · Tier ${milestoneTier}`;

  return (
    <div
      data-testid="supremacy-ascension-modal"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="supremacy-modal-title"
    >
      <div className="w-full max-w-2xl rounded-xl border border-[#E0A43E]/60 bg-[#0E141D] p-5 sm:p-6 shadow-2xl max-h-[90vh] overflow-y-auto">
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-1 min-w-0">
            <div className="flex flex-wrap items-center gap-x-2 font-mono-tabular text-[11px]">
              <span className="inline-flex items-center gap-1.5 font-bold uppercase tracking-wider text-[#F4D18C]">
                <Crown className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                {heading}
              </span>
              <span className="text-[#475569]" aria-hidden="true">·</span>
              <span className="text-[#94A3B8]">{roleCard.trackLabel}</span>
            </div>
            <h2
              id="supremacy-modal-title"
              className="font-display text-2xl font-bold tracking-wide text-[#F8FAFC]"
            >
              {roleCard.seatTitle}
            </h2>
          </div>

          {replayMode && onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close charter"
              className="min-h-[44px] min-w-[44px] rounded-lg border border-[#1E2937] text-[#94A3B8] hover:text-white hover:border-[#475569] inline-flex items-center justify-center shrink-0"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
        </div>

        <p className="mt-3 text-sm leading-relaxed text-[#CBD5E1]">
          {roleCard.plainSummary}
        </p>

        {/* Active Throne Perks */}
        <div className="mt-4 grid grid-cols-1 sm:grid-cols-3 gap-3 border-t border-[#1E2937] pt-4 font-mono-tabular">
          <div>
            <div className="text-[11px] uppercase tracking-wider text-[#8C9BAE]">
              {perks.stipendName}
            </div>
            <div className="mt-0.5 text-lg font-bold text-[#4EBA87]">
              +{perks.annualStipendCredits.toLocaleString()} cr/yr
            </div>
          </div>
          <div>
            <div className="text-[11px] uppercase tracking-wider text-[#8C9BAE]">
              Annual Actions
            </div>
            <div className="mt-0.5 text-lg font-bold text-[#F4D18C]">
              +{perks.bonusAp} AP/yr
            </div>
          </div>
          <div>
            <div className="text-[11px] uppercase tracking-wider text-[#8C9BAE]">
              Galactic Impact
            </div>
            <div className="mt-0.5 text-lg font-bold text-[#7DD3FC]">
              {roleCard.impactPct}%
            </div>
          </div>
        </div>

        {/* Dynasty Heir Prestige */}
        {perks.heirTitle && (
          <div className="mt-4 border-t border-[#1E2937] pt-3.5 text-xs space-y-1">
            <div className="font-mono-tabular font-bold uppercase tracking-wider text-[#F4D18C]">
              Dynasty Heir Prestige
            </div>
            <p className="text-[#CBD5E1] leading-relaxed">
              Your heirs automatically claim the title{' '}
              <strong className="text-[#F8FAFC]">{perks.heirTitle}</strong> and begin their career
              eligible for <strong className="text-[#F8FAFC]">Tier {perks.heirStartingTier}</strong>{' '}
              offices.
            </p>
          </div>
        )}

        {/* Live Galaxy Reaction */}
        {previewReaction && (
          <div
            data-testid="ascension-galaxy-reaction"
            className="mt-4 border-t border-[#1E2937] pt-3.5 text-xs space-y-1"
          >
            <div className="flex flex-wrap items-center gap-x-2 font-mono-tabular">
              <span className="font-bold uppercase tracking-wider text-[#94A3B8]">
                Galaxy Reaction
              </span>
              <span className="text-[#475569]" aria-hidden="true">·</span>
              <span className={`font-semibold ${reactionTone}`}>{previewReaction.headline}</span>
            </div>
            <p className="text-[#B2C0D0] leading-relaxed">{previewReaction.summary}</p>
            <div className="font-mono-tabular text-[11px] text-[#94A3B8]">
              {previewReaction.rivalFactionName} ·{' '}
              <span className={previewReaction.tributeDelta >= 0 ? 'text-[#4EBA87]' : 'text-[#F87171]'}>
                {previewReaction.tributeDelta >= 0 ? '+' : ''}
                {previewReaction.tributeDelta.toLocaleString()} cr
              </span>{' '}
              · Stability{' '}
              <span className={previewReaction.stabilityDelta >= 0 ? 'text-[#7DD3FC]' : 'text-[#F87171]'}>
                {previewReaction.stabilityDelta >= 0 ? '+' : ''}
                {previewReaction.stabilityDelta}
              </span>
            </div>
          </div>
        )}

        <div className="mt-5 border-t border-[#1E2937] pt-4 flex justify-end gap-2">
          <button
            type="button"
            data-testid="supremacy-claim-btn"
            onClick={replayMode && onClose ? onClose : onClaim}
            className="min-h-[44px] rounded-lg border border-[#E0A43E] bg-[#E0A43E] px-5 py-2.5 text-sm font-bold text-[#090D12] hover:bg-[#F4D18C] transition-colors"
          >
            {replayMode ? 'Close Charter' : 'Claim the Seat'}
          </button>
        </div>
      </div>
    </div>
  );
};
