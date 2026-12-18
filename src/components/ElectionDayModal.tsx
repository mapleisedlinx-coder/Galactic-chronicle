import React from 'react';
import { Award, CheckCircle2, Crown, XCircle } from 'lucide-react';
import type { PendingElectionResolution } from '../engine/types';
import { formatGalacticYear } from '../engine/engine';
import { SheetGrabHandle } from './UnifiedSheetModal';

interface ElectionDayModalProps {
  resolution: PendingElectionResolution;
  onDismiss: () => void;
}

export const ElectionDayModal: React.FC<ElectionDayModalProps> = ({
  resolution,
  onDismiss,
}) => {
  const { breakdown, won } = resolution;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/80 sm:px-3 sm:py-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="election-day-modal-title"
      data-testid="election-day-modal"
    >
      <div className="datapad-sheet-card w-full max-w-lg max-h-[90dvh] overflow-y-auto overscroll-y-contain rounded-t-3xl sm:rounded-2xl border border-[#2C3A4F] bg-[#0E141D] shadow-2xl pb-safe-bottom">
        <SheetGrabHandle className="bg-[#0E141D]" />
        {/* Top Outcome Header */}
        <div
          className={`px-5 py-4 border-b ${
            won
              ? 'border-[#4EBA87]/40 bg-gradient-to-b from-[#132920] to-[#0E141D]'
              : 'border-[#DC4C4C]/35 bg-gradient-to-b from-[#261317] to-[#0E141D]'
          }`}
        >
          <div className="flex items-center gap-2 font-mono-tabular text-[11px] uppercase tracking-wider">
            {won ? (
              <Crown className="w-4 h-4 text-[#4EBA87]" aria-hidden="true" />
            ) : (
              <XCircle className="w-4 h-4 text-[#F87171]" aria-hidden="true" />
            )}
            <span className={won ? 'text-[#4EBA87]' : 'text-[#F87171]'}>
              {resolution.decisionDayLabel} · {formatGalacticYear(resolution.year)} · Tier{' '}
              {resolution.tierRoman}
            </span>
          </div>
          <h2
            id="election-day-modal-title"
            className="text-lg sm:text-xl font-bold text-white mt-1 leading-snug"
          >
            {resolution.headline}
          </h2>
          <p className="text-xs text-[#B8C7D9] mt-1.5 leading-relaxed">
            {resolution.summary}
          </p>
        </div>

        <div className="p-5 space-y-4">
          {/* Final Share Split Bar */}
          <div className="space-y-2">
            <div className="flex items-center justify-between font-mono-tabular text-xs font-semibold">
              <span className="text-[#4EBA87]">
                Your Share: {breakdown.finalPlayerSharePct}%
              </span>
              <span className="text-[#F87171]">
                {resolution.rivalName}: {breakdown.finalRivalSharePct}%
              </span>
            </div>
            <div className="h-3.5 w-full rounded-md overflow-hidden bg-[#1E2937] flex">
              <div
                className="h-full bg-[#4EBA87]"
                style={{ width: `${breakdown.finalPlayerSharePct}%` }}
              />
              <div
                className="h-full bg-[#DC4C4C]"
                style={{ width: `${breakdown.finalRivalSharePct}%` }}
              />
            </div>
          </div>

          {/* Itemized Tally Breakdown */}
          <div className="rounded-xl border border-[#1E2937] bg-[#0A0F16] p-3.5 space-y-2">
            <div className="font-mono-tabular text-[11px] uppercase tracking-wider text-[#94A3B8]">
              Final Tally Breakdown
            </div>
            <div className="grid grid-cols-2 gap-x-4 gap-y-1.5 font-mono-tabular text-xs">
              <div className="text-[#94A3B8]">Base Campaign Polling</div>
              <div className="text-right text-[#E6EDF5]">{breakdown.basePolling}%</div>

              <div className="text-[#94A3B8]">Platform Fit</div>
              <div className="text-right text-[#4EBA87]">
                {breakdown.platformFit >= 0 ? '+' : ''}
                {breakdown.platformFit}%
              </div>

              <div className="text-[#94A3B8]">Debate Momentum</div>
              <div className="text-right text-[#4EA8DE]">+{breakdown.debateMomentum}%</div>

              <div className="text-[#94A3B8]">Standing & Fame</div>
              <div className="text-right text-[#E0A43E]">
                {breakdown.standingBonus >= 0 ? '+' : ''}
                {breakdown.standingBonus}%
              </div>

              {breakdown.incumbencyBonus > 0 && (
                <>
                  <div className="text-[#94A3B8]">Incumbency</div>
                  <div className="text-right text-[#4EBA87]">+{breakdown.incumbencyBonus}%</div>
                </>
              )}

              {breakdown.scandalPenalty > 0 && (
                <>
                  <div className="text-[#94A3B8]">Scandal Drag</div>
                  <div className="text-right text-[#F87171]">-{breakdown.scandalPenalty}%</div>
                </>
              )}
            </div>
          </div>

          {/* Mandate / Induction Result Card */}
          {won ? (
            <div className="rounded-xl border border-[#4EBA87]/40 bg-[#0F1E1A] p-3.5 space-y-1.5">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#9BEBC5]">
                <Award className="w-4 h-4 text-[#4EBA87] shrink-0" aria-hidden="true" />
                Active Job Assigned: {resolution.inductedJobTitle ?? resolution.officeTitle}
              </div>
              <div className="font-mono-tabular text-xs text-[#B8D4C7]">
                Term: {resolution.termYears} years · Full-Time Salary:{' '}
                {(resolution.equivalentSalary ?? resolution.annualStipend).toLocaleString()} cr/yr
              </div>
              {resolution.resignedPriorJobTitle && (
                <div className="text-xs text-[#F4D18C]">
                  Automatically resigned from prior post: {resolution.resignedPriorJobTitle}.
                </div>
              )}
            </div>
          ) : (
            <div className="rounded-xl border border-[#243245] bg-[#0B1119] p-3.5 text-xs text-[#A5B4C6]">
              Your campaign raised your galactic profile (+2 Charisma). Rebuild war chest or faction standing and contest the next cycle.
            </div>
          )}

          <button
            type="button"
            data-testid="election-day-dismiss-btn"
            onClick={onDismiss}
            className={`w-full min-h-[48px] rounded-lg border px-4 text-sm font-semibold flex items-center justify-center gap-2 transition-colors ${
              won
                ? 'border-[#4EBA87] bg-[#14362A] text-white hover:bg-[#1A4737]'
                : 'border-[#334155] bg-[#182231] text-[#E6EDF5] hover:border-[#E0A43E]'
            }`}
          >
            <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
            {won ? 'Assume Office' : 'Acknowledge Results'}
          </button>
        </div>
      </div>
    </div>
  );
};
