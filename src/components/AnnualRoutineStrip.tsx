import React, { useMemo, useState } from 'react';
import { Check, FastForward, SlidersHorizontal, Zap } from 'lucide-react';
import {
  getEffectiveRoutineConfig,
  resolveTrainingTargetStat,
  updateAnnualRoutineConfig,
} from '../engine/annualRoutine';
import type {
  AnnualRoutineConfig,
  AnnualRoutineTrainFocus,
  CharacterState,
  GameCatalog,
} from '../engine/types';
import type { ExpansionCommitFn } from './ExpansionPanels';

interface AnnualRoutineStripProps {
  state: CharacterState;
  catalog: GameCatalog;
  disabled?: boolean;
  onRunRoutineAndAdvance?: () => void;
  onCommitExpansionState?: ExpansionCommitFn;
}

const TRAIN_FOCUS_OPTIONS: Array<{ id: AnnualRoutineTrainFocus; label: string }> = [
  { id: 'weakest', label: 'Smart (Goal / Lowest)' },
  { id: 'intellect', label: 'Intellect' },
  { id: 'combat', label: 'Combat' },
  { id: 'charisma', label: 'Charisma' },
  { id: 'force', label: 'Force' },
  { id: 'none', label: 'Skip Training' },
];

export const AnnualRoutineStrip: React.FC<AnnualRoutineStripProps> = React.memo(
  ({
    state,
    catalog,
    disabled = false,
    onRunRoutineAndAdvance,
    onCommitExpansionState,
  }) => {
    const [configOpen, setConfigOpen] = useState(false);
    const config = useMemo(() => getEffectiveRoutineConfig(state), [state]);
    const targetStat = useMemo(
      () => resolveTrainingTargetStat(state, catalog, config.autoTrainFocus),
      [state, catalog, config.autoTrainFocus]
    );

    if (!state.alive || !onRunRoutineAndAdvance) {
      return null;
    }

    const activePills: string[] = [];
    if (config.autoMedbay) activePills.push('Medbay');
    if (config.autoWorkShift && state.currentJobId) activePills.push('Job Shift');
    if (config.autoFamilyCheckIn) activePills.push('Family');
    if (targetStat) {
      activePills.push(`Train ${targetStat.toUpperCase()}`);
    }

    const handlePatchConfig = (patch: Partial<AnnualRoutineConfig>, label: string) => {
      if (!onCommitExpansionState) return;
      const next = updateAnnualRoutineConfig(state, patch);
      onCommitExpansionState(next, `Annual Routine updated: ${label}.`, 'nav');
    };

    return (
      <section
        data-testid="annual-routine-strip"
        aria-label="Annual Turn Routine Automation"
        className="rounded-lg border border-white/[0.11] bg-[#11151B] px-3.5 py-2.5 space-y-2.5"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div className="min-w-0 flex-1">
            <div className="inline-flex items-center gap-1.5 font-mono-tabular text-[10px] font-semibold uppercase tracking-wider text-[#4EBA87]">
              <Zap className="w-3.5 h-3.5 text-[#4EBA87] shrink-0" aria-hidden="true" />
              <span>Annual Routine · {state.actionsRemaining} AP Available</span>
            </div>
            <div className="font-mono-tabular text-xs text-[#CBD5E1] truncate">
              {activePills.length > 0
                ? activePills.join(' · ')
                : 'No routine steps enabled — tap Setup'}
            </div>
          </div>

          <div className="grid grid-cols-2 sm:flex items-center gap-2 w-full sm:w-auto shrink-0">
            <button
              type="button"
              data-testid="annual-routine-configure-btn"
              aria-expanded={configOpen}
              onClick={() => setConfigOpen((v) => !v)}
              className={`min-h-[44px] px-3 rounded-lg border text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap ${
                configOpen
                  ? 'border-[#E0A43E] bg-[#241B0E] text-[#F4D18C]'
                  : 'border-[#263244] bg-[#0D1219] text-[#CBD5E1] hover:border-[#3A4B63] hover:text-white'
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Setup</span>
            </button>

            <button
              type="button"
              data-testid="run-annual-routine-btn"
              disabled={disabled}
              onClick={onRunRoutineAndAdvance}
              className="min-h-[44px] px-3.5 rounded-lg bg-[#4EBA87] text-[#07120C] text-xs font-bold hover:bg-[#6EE7B7] disabled:opacity-40 disabled:cursor-not-allowed inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap"
            >
              <FastForward className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Routine +1 Yr</span>
            </button>
          </div>
        </div>

        {configOpen && (
          <div
            data-testid="annual-routine-config-drawer"
            className="border-t border-white/[0.08] pt-2.5 space-y-2.5"
          >
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5">
              <button
                type="button"
                data-testid="routine-toggle-medbay"
                onClick={() =>
                  handlePatchConfig(
                    { autoMedbay: !config.autoMedbay },
                    `Auto-Medbay ${!config.autoMedbay ? 'ON' : 'OFF'}`
                  )
                }
                className={`min-h-[44px] px-3 rounded-lg border text-left text-xs font-semibold flex items-center justify-between gap-2 transition-colors ${
                  config.autoMedbay
                    ? 'border-[#4EBA87]/60 bg-[#0F2119] text-[#A7F3D0]'
                    : 'border-[#253142] bg-[#0D131B] text-[#94A3B8]'
                }`}
              >
                <span>Auto-Medbay (&lt;60 HP)</span>
                {config.autoMedbay && <Check className="w-3.5 h-3.5 text-[#4EBA87] shrink-0" />}
              </button>

              <button
                type="button"
                data-testid="routine-toggle-work"
                onClick={() =>
                  handlePatchConfig(
                    { autoWorkShift: !config.autoWorkShift },
                    `Auto-Job Shift ${!config.autoWorkShift ? 'ON' : 'OFF'}`
                  )
                }
                className={`min-h-[44px] px-3 rounded-lg border text-left text-xs font-semibold flex items-center justify-between gap-2 transition-colors ${
                  config.autoWorkShift
                    ? 'border-[#4EBA87]/60 bg-[#0F2119] text-[#A7F3D0]'
                    : 'border-[#253142] bg-[#0D131B] text-[#94A3B8]'
                }`}
              >
                <span>Auto-Career Shift</span>
                {config.autoWorkShift && <Check className="w-3.5 h-3.5 text-[#4EBA87] shrink-0" />}
              </button>

              <button
                type="button"
                data-testid="routine-toggle-family"
                onClick={() =>
                  handlePatchConfig(
                    { autoFamilyCheckIn: !config.autoFamilyCheckIn },
                    `Family Check-In ${!config.autoFamilyCheckIn ? 'ON' : 'OFF'}`
                  )
                }
                className={`min-h-[44px] px-3 rounded-lg border text-left text-xs font-semibold flex items-center justify-between gap-2 transition-colors ${
                  config.autoFamilyCheckIn
                    ? 'border-[#4EBA87]/60 bg-[#0F2119] text-[#A7F3D0]'
                    : 'border-[#253142] bg-[#0D131B] text-[#94A3B8]'
                }`}
              >
                <span>Family Holo-Check-In</span>
                {config.autoFamilyCheckIn && (
                  <Check className="w-3.5 h-3.5 text-[#4EBA87] shrink-0" />
                )}
              </button>
            </div>

            <div className="space-y-1">
              <div className="font-mono-tabular text-[11px] text-[#94A3B8]">
                Remaining Action Point Training Focus:
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {TRAIN_FOCUS_OPTIONS.map((opt) => {
                  const selected = config.autoTrainFocus === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      data-testid={`routine-focus-${opt.id}`}
                      onClick={() =>
                        handlePatchConfig(
                          { autoTrainFocus: opt.id },
                          `Training Focus: ${opt.label}`
                        )
                      }
                      className={`min-h-[40px] px-3 rounded-lg border text-xs font-semibold transition-colors whitespace-nowrap ${
                        selected
                          ? 'border-[#E0A43E] bg-[#261D0E] text-[#F4D18C]'
                          : 'border-[#253142] bg-[#0D131B] text-[#CBD5E1] hover:text-white'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </section>
    );
  }
);

AnnualRoutineStrip.displayName = 'AnnualRoutineStrip';
