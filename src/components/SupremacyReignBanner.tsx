import React from 'react';
import { Crown, ScrollText } from 'lucide-react';
import type {
  SupremacyGalaxyReaction,
  SupremacyRoleCard,
  SupremacyThronePerks,
} from '../engine/types';

interface SupremacyReignBannerProps {
  roleCard: SupremacyRoleCard;
  thronePerks: SupremacyThronePerks;
  lastReaction?: SupremacyGalaxyReaction | null;
  onOpenCharter?: () => void;
  compact?: boolean;
}

export const SupremacyReignBanner: React.FC<SupremacyReignBannerProps> = ({
  roleCard,
  thronePerks,
  lastReaction,
  onOpenCharter,
  compact = false,
}) => {
  if (!thronePerks.isActive && !thronePerks.isThreshold) {
    return null;
  }

  const isTrueSupremacy = thronePerks.isActive;
  const reactionTone =
    lastReaction?.kind === 'pushback'
      ? 'text-[#F87171]'
      : lastReaction?.kind === 'tribute'
        ? 'text-[#4EBA87]'
        : 'text-[#7DD3FC]';

  if (compact) {
    return (
      <div
        data-testid="supremacy-compact-banner"
        className="flex flex-wrap items-center justify-between gap-2.5 border-t border-[#E0A43E]/35 pt-3 text-xs"
      >
        <div className="min-w-0 space-y-0.5">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 font-mono-tabular">
            <span className="inline-flex items-center gap-1.5 font-bold uppercase tracking-wider text-[#F4D18C]">
              <Crown className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              {isTrueSupremacy ? 'True Supremacy' : 'Threshold of Supremacy'}
            </span>
            <span className="text-[#475569]" aria-hidden="true">·</span>
            <span className="font-semibold text-[#F8FAFC]">{roleCard.seatTitle}</span>
          </div>
          <div className="font-mono-tabular text-[11px] text-[#94A3B8]">
            {isTrueSupremacy
              ? (thronePerks.annualStipendCredits>0?thronePerks.annualStipendCredits.toLocaleString()+' cr/yr · ':'')+'Actual AP bonus '+thronePerks.bonusAp+'/yr · no inherited office'
              : 'Tier 14 · historical career threshold; actual mandate evidence and jurisdiction still required'}
          </div>
        </div>
        {onOpenCharter && isTrueSupremacy && (
          <button
            type="button"
            data-testid="open-reign-charter-btn"
            onClick={onOpenCharter}
            className="min-h-[44px] rounded-lg border border-[#E0A43E]/55 bg-[#121A26] px-3 py-2 text-xs font-semibold text-[#F4D18C] hover:border-[#F4D18C] hover:text-white inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
          >
            <ScrollText className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>View Reign Charter</span>
          </button>
        )}
      </div>
    );
  }

  return (
    <div
      data-testid="supremacy-reign-banner"
      className="rounded-xl border border-[#E0A43E]/55 bg-[#121926] p-4 sm:p-5"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 space-y-1.5">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 font-mono-tabular text-[11px]">
            <span className="inline-flex items-center gap-1.5 font-bold uppercase tracking-wider text-[#F4D18C]">
              <Crown className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              {isTrueSupremacy
                ? `True Supremacy · Tier ${roleCard.tier}`
                : 'Threshold of Supremacy · Tier 14'}
            </span>
            <span className="text-[#475569]" aria-hidden="true">·</span>
            <span className="text-[#94A3B8]">{roleCard.trackLabel}</span>
            <span className="text-[#475569]" aria-hidden="true">·</span>
            <span className="text-[#F4D18C] font-semibold">{roleCard.impactPct}% Impact</span>
          </div>

          <h4 className="font-display text-xl font-bold tracking-wide text-[#F8FAFC]">
            {roleCard.seatTitle}
          </h4>

          <p className="font-mono-tabular text-xs text-[#CBD5E1]">
            {isTrueSupremacy
              ? (thronePerks.annualStipendCredits>0?thronePerks.annualStipendCredits.toLocaleString()+' cr/yr '+thronePerks.stipendName+' · ':'')+'Actual AP bonus '+thronePerks.bonusAp+'/yr · private family legacy, no inherited office'
              : thronePerks.perkSummary}
          </p>
        </div>

        {onOpenCharter && isTrueSupremacy && (
          <button
            type="button"
            data-testid="open-reign-charter-btn"
            onClick={onOpenCharter}
            className="min-h-[44px] rounded-lg border border-[#E0A43E]/60 bg-[#E0A43E]/15 px-3.5 py-2 text-xs font-semibold text-[#F4D18C] hover:bg-[#E0A43E] hover:text-[#090D12] inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
          >
            <ScrollText className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>View Reign Charter</span>
          </button>
        )}
      </div>

      {isTrueSupremacy && lastReaction && (
        <div
          data-testid="supremacy-last-reaction"
          className="mt-3.5 border-t border-[#1E2937] pt-3 text-xs space-y-1"
        >
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 font-mono-tabular">
            <span className="font-bold uppercase tracking-wider text-[#94A3B8]">
              Galaxy Reaction
            </span>
            <span className="text-[#475569]" aria-hidden="true">·</span>
            <span className={`font-semibold ${reactionTone}`}>{lastReaction.headline}</span>
            <span className="text-[#475569]" aria-hidden="true">·</span>
            <span className={lastReaction.tributeDelta >= 0 ? 'text-[#4EBA87]' : 'text-[#F87171]'}>
              {lastReaction.tributeDelta >= 0 ? '+' : ''}
              {lastReaction.tributeDelta.toLocaleString()} cr
            </span>
            <span className="text-[#475569]" aria-hidden="true">·</span>
            <span className={lastReaction.stabilityDelta >= 0 ? 'text-[#7DD3FC]' : 'text-[#F87171]'}>
              Stability {lastReaction.stabilityDelta >= 0 ? '+' : ''}
              {lastReaction.stabilityDelta}
            </span>
          </div>
          <p className="text-[#B2C0D0] leading-relaxed">{lastReaction.summary}</p>
        </div>
      )}
    </div>
  );
};
