import React, { useEffect, useState } from 'react';
import { Award, CheckCircle2, Crown, Lock, RotateCcw, Trophy, X } from 'lucide-react';
import type { HallOfFameEntry } from '../engine/types';
import {
  clearHallOfFame,
  formatGalacticYear,
  getUnlockedHeirlooms,
} from '../engine/engine';

interface HallOfFameModalProps {
  open: boolean;
  entries: HallOfFameEntry[];
  onEntriesChange: (next: HallOfFameEntry[]) => void;
  onClose: () => void;
}

const OUTCOME_LABEL: Record<HallOfFameEntry['outcome'], string> = {
  ascended: 'Ascended Legend',
  retired: 'Honored Retirement',
  fallen: 'Chronicle Concluded',
};

export const HallOfFameModal: React.FC<HallOfFameModalProps> = ({
  open,
  entries,
  onEntriesChange,
  onClose,
}) => {
  const [confirmClear, setConfirmClear] = useState(false);

  useEffect(() => {
    if (!open) {
      setConfirmClear(false);
      return;
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const heirlooms = getUnlockedHeirlooms(entries);
  const unlockedCount = heirlooms.filter((h) => h.unlocked).length;

  const handleClear = () => {
    if (!confirmClear) {
      setConfirmClear(true);
      return;
    }
    const next = clearHallOfFame();
    onEntriesChange(next);
    setConfirmClear(false);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="hall-of-fame-title"
      data-testid="hall-of-fame-modal"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/85 sm:p-6"
    >
      <div className="w-full max-w-2xl max-h-[90dvh] overflow-y-auto rounded-t-2xl sm:rounded-2xl border border-[#2C3A4F] bg-[#111720] text-[#E6EDF5] shadow-2xl">
        {/* Header */}
        <div className="sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-[#1E2937] bg-[#111720]/95 px-5 py-4 backdrop-blur-md">
          <div>
            <div className="font-mono-tabular text-xs font-medium text-[#E0A43E] inline-flex items-center gap-1.5">
              <Trophy className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Cross-Life Archive · {entries.length} Legends Recorded</span>
            </div>
            <h2
              id="hall-of-fame-title"
              className="font-display text-2xl font-bold tracking-wide text-white"
            >
              Dynasty Hall of Fame &amp; Heirlooms
            </h2>
          </div>

          <button
            type="button"
            data-testid="close-hall-of-fame-btn"
            onClick={onClose}
            aria-label="Close Hall of Fame"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg text-[#94A3B8] hover:bg-[#19222E] hover:text-white shrink-0"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        <div className="p-5 space-y-6">
          {/* Dynasty Heirloom Perks */}
          <section aria-label="Dynasty heirloom perks" className="space-y-3">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h3 className="font-display text-lg font-bold tracking-wide text-white inline-flex items-center gap-1.5">
                <Crown className="w-4 h-4 text-[#E0A43E] shrink-0" aria-hidden="true" />
                <span>Dynasty Heirloom Perks ({unlockedCount}/{heirlooms.length})</span>
              </h3>
              <span className="font-mono-tabular text-xs text-[#94A3B8]">
                Equip unlocked relics when starting any new life
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {heirlooms.map(({ heirloom, unlocked }) => (
                <div
                  key={heirloom.id}
                  data-testid={`hof-heirloom-${heirloom.id}`}
                  className={`rounded-xl border p-3.5 space-y-1.5 ${
                    unlocked
                      ? 'border-[#E0A43E]/55 bg-[#19150E]'
                      : 'border-[#1E2937] bg-[#0B1017] opacity-80'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-white truncate">{heirloom.name}</div>
                      <div className="font-mono-tabular text-[11px] text-[#94A3B8]">
                        {heirloom.tagline}
                      </div>
                    </div>
                    <span
                      className={`font-mono-tabular text-[11px] font-semibold inline-flex items-center gap-1 shrink-0 ${
                        unlocked ? 'text-[#4EBA87]' : 'text-[#64748B]'
                      }`}
                    >
                      {unlocked ? (
                        <>
                          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          <span>Unlocked</span>
                        </>
                      ) : (
                        <>
                          <Lock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          <span>Locked</span>
                        </>
                      )}
                    </span>
                  </div>
                  <div className="font-mono-tabular text-xs text-[#E0A43E]">{heirloom.summary}</div>
                  <div className="text-[11px] text-[#8FA0B5]">{heirloom.unlockRequirementLabel}</div>
                </div>
              ))}
            </div>
          </section>

          {/* Past Legends Chronicle List */}
          <section aria-label="Archived past lives" className="space-y-3 border-t border-[#1E2937] pt-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-display text-lg font-bold tracking-wide text-white inline-flex items-center gap-1.5">
                <Award className="w-4 h-4 text-[#4EA8DE] shrink-0" aria-hidden="true" />
                <span>Archived Legends</span>
              </h3>

              {entries.length > 0 && (
                <button
                  type="button"
                  data-testid="reset-hall-of-fame-btn"
                  onClick={handleClear}
                  className="min-h-[36px] px-3 rounded-lg border border-[#5A2D35] bg-[#211317] text-xs font-semibold text-[#F4A6A6] hover:bg-[#2F1A20] inline-flex items-center gap-1.5 whitespace-nowrap"
                >
                  <RotateCcw className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>{confirmClear ? 'Confirm Clear Archive' : 'Clear Archive'}</span>
                </button>
              )}
            </div>

            {entries.length === 0 ? (
              <div className="rounded-xl border border-[#1E2937] bg-[#0D131B] p-4 text-xs text-[#94A3B8] leading-relaxed">
                No past lives archived yet. Completed chronicles automatically enter your Dynasty Hall of Fame upon passing or voluntary retirement, permanently unlocking Heirloom Perks for future runs.
              </div>
            ) : (
              <div className="divide-y divide-[#1E2937] rounded-xl border border-[#1E2937] bg-[#0D131B]">
                {entries.map((entry, index) => (
                  <div
                    key={entry.id}
                    data-testid={`hof-entry-${entry.id}`}
                    className="p-3.5 sm:px-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-baseline gap-x-2">
                        <span className="font-mono-tabular text-xs font-bold text-[#E0A43E]">
                          #{index + 1}
                        </span>
                        <span className="text-sm font-bold text-white">{entry.name}</span>
                        <span className="font-mono-tabular text-xs text-[#7DD3FC]">
                          {OUTCOME_LABEL[entry.outcome]}
                        </span>
                      </div>
                      <div className="font-mono-tabular text-xs text-[#94A3B8]">
                        {entry.highestJobTitle} (Tier {entry.highestRankTier}) · {entry.factionName} · {entry.eraName}
                      </div>
                      <div className="font-mono-tabular text-[11px] text-[#7B8BA0]">
                        {entry.speciesName} · Lived {entry.ageReached} yrs ({formatGalacticYear(entry.finalYear)}) · Peak{' '}
                        {entry.peakCredits.toLocaleString()} cr · {entry.ribbonsCount} Ribbons
                        {entry.completedArcsCount > 0 ? ` · ${entry.completedArcsCount} Story Arcs` : ''}
                        {entry.divergenceCount > 0 ? ` · ${entry.divergenceCount} Divergence` : ''}
                      </div>
                    </div>

                    <div className="text-left sm:text-right font-mono-tabular shrink-0">
                      <div className="text-base font-bold text-[#E0A43E]">
                        {entry.legacyScore.toLocaleString()}
                      </div>
                      <div className="text-[10px] uppercase tracking-wider text-[#7B8BA0]">
                        Legacy Score
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          <button
            type="button"
            onClick={onClose}
            className="w-full min-h-[44px] rounded-xl border border-[#2C3A4F] bg-[#16202C] text-sm font-semibold text-white hover:border-[#E0A43E]"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
