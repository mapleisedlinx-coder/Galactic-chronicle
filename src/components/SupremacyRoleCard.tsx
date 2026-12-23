import React from 'react';
import { Crown, ShieldAlert, Sparkles, Unlock } from 'lucide-react';
import type { SupremacyRoleCard as SupremacyRoleCardData } from '../engine/types';

interface SupremacyRoleCardProps {
  roleCard: SupremacyRoleCardData;
}

const SCALE_BANDS = [
  { id: 'local', label: 'T1–5', title: 'Local', min: 1, max: 5 },
  { id: 'sector', label: 'T6–13', title: 'Preserve', min: 6, max: 13 },
  { id: 'threshold', label: 'T14', title: 'Threshold', min: 14, max: 14 },
  { id: 'supreme', label: 'T15–20', title: 'Supremacy', min: 15, max: 20 },
] as const;

export const SupremacyRoleCard: React.FC<SupremacyRoleCardProps> = ({ roleCard }) => {
  const isHighlighted =
    roleCard.stage === 'threshold' ||
    roleCard.stage === 'supreme' ||
    roleCard.stage === 'apex';

  const stageTextColor =
    roleCard.stage === 'apex'
      ? 'text-[#7DD3FC]'
      : roleCard.stage === 'supreme'
        ? 'text-[#F4D18C]'
        : roleCard.stage === 'threshold'
          ? 'text-[#E0A43E]'
          : 'text-[#94A3B8]';

  return (
    <section
      data-testid="supremacy-role-card"
      className={`rounded-xl border p-4 sm:p-5 ${
        isHighlighted
          ? 'border-[#E0A43E]/45 bg-[#111722]'
          : 'border-[#1E2937] bg-[#0E141D]'
      }`}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 font-mono-tabular text-[11px]">
            <span className={`inline-flex items-center gap-1.5 font-bold uppercase tracking-wider ${stageTextColor}`}>
              {isHighlighted ? (
                <Crown className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              ) : (
                <Sparkles className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              )}
              {roleCard.stageLabel}
            </span>
            <span className="text-[#475569]" aria-hidden="true">·</span>
            <span className="text-[#94A3B8]">{roleCard.trackLabel}</span>
          </div>
          <h4 className="font-display text-lg font-bold tracking-wide text-[#F8FAFC]">
            {roleCard.seatTitle}
          </h4>
          <p className="text-sm leading-relaxed text-[#B2C0D0] max-w-3xl">
            {roleCard.plainSummary}
          </p>
        </div>

        <div className="text-right font-mono-tabular shrink-0">
          <div className="text-[11px] uppercase tracking-wider text-[#8C9BAE]">
            Galactic Impact
          </div>
          <div
            data-testid="supremacy-role-impact"
            className={`text-xl font-bold ${isHighlighted ? 'text-[#F4D18C]' : 'text-[#CBD5E1]'}`}
          >
            {roleCard.impactPct}%
          </div>
          <div className="text-[11px] text-[#64748B]">
            Tier {roleCard.tier} ({roleCard.tierRoman}/XX)
          </div>
        </div>
      </div>

      {/* Clear 4-band Tier 1–20 Scale highlighting T14 Threshold and T15+ True Supremacy */}
      <div className="mt-4 grid grid-cols-4 gap-1.5" aria-label="Supremacy tier scale">
        {SCALE_BANDS.map((band) => {
          const active = roleCard.tier >= band.min && roleCard.tier <= band.max;
          const reached = roleCard.tier > band.max;
          const isSupremacyBand = band.id === 'threshold' || band.id === 'supreme';
          return (
            <div
              key={band.id}
              data-testid={`supremacy-band-${band.id}`}
              className={`border-t-2 pt-1.5 font-mono-tabular ${
                active
                  ? isSupremacyBand
                    ? 'border-[#F4D18C] text-[#F4D18C]'
                    : 'border-[#38BDF8] text-[#7DD3FC]'
                  : reached
                    ? 'border-[#4EBA87]/70 text-[#94A3B8]'
                    : isSupremacyBand
                      ? 'border-[#E0A43E]/35 text-[#8C9BAE]'
                      : 'border-[#1E2937] text-[#64748B]'
              }`}
            >
              <div className="text-[11px] font-bold">{band.label}</div>
              <div className="text-[11px] font-sans leading-tight">
                {band.title}
                {active ? ' · Now' : ''}
              </div>
            </div>
          );
        })}
      </div>

      {/* Plain-language 4-part Role Breakdown using clean hairlines (no nested card clutter) */}
      <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-4 border-t border-[#1E2937] pt-4 text-sm">
        <div className="space-y-1.5">
          <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#7DD3FC]">
            <Unlock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            What You Control
          </div>
          <ul className="space-y-1 text-xs leading-relaxed text-[#CBD5E1]">
            {roleCard.powers.map((line, i) => (
              <li key={i}>• {line}</li>
            ))}
          </ul>
        </div>

        <div className="space-y-1.5">
          <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#4EBA87]">
            <Sparkles className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            Active Perks
          </div>
          <ul className="space-y-1 text-xs leading-relaxed text-[#CBD5E1]">
            {roleCard.perks.map((line, i) => (
              <li key={i}>• {line}</li>
            ))}
          </ul>
        </div>

        <div className="space-y-1.5 border-t border-[#1E2937] pt-3 sm:border-t-0 sm:pt-0">
          <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#E0A43E]">
            <ShieldAlert className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            Current Limits
          </div>
          <ul className="space-y-1 text-xs leading-relaxed text-[#B2C0D0]">
            {roleCard.limits.map((line, i) => (
              <li key={i}>• {line}</li>
            ))}
          </ul>
        </div>

        <div className="space-y-1.5 border-t border-[#1E2937] pt-3 sm:border-t-0 sm:pt-0">
          <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#F4D18C]">
            <Crown className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            Next Unlock
          </div>
          <div className="font-semibold text-xs text-[#F8FAFC]">
            {roleCard.nextMilestoneLabel}
          </div>
          <p className="text-xs leading-relaxed text-[#94A3B8]">
            {roleCard.nextUnlockSummary}
          </p>
        </div>
      </div>
    </section>
  );
};
