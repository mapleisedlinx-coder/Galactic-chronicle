import React, { useMemo, useState } from 'react';
import { Check, FastForward, SlidersHorizontal, Zap } from 'lucide-react';
import {
  AUTOPILOT_PRESETS,
  applyAutopilotPreset,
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
  onRunSmartYears?: (years: number) => void;
  onCommitExpansionState?: ExpansionCommitFn;
}

const TRAIN_FOCUS_OPTIONS: Array<{ id: AnnualRoutineTrainFocus; label: string }> = [
  { id: 'weakest', label: 'Smart Goal' },
  { id: 'intellect', label: 'Intellect' },
  { id: 'combat', label: 'Combat' },
  { id: 'charisma', label: 'Charisma' },
  { id: 'force', label: 'Force' },
  { id: 'none', label: 'Skip' },
];

export const AnnualRoutineStrip: React.FC<AnnualRoutineStripProps> = React.memo(
  ({
    state,
    catalog,
    disabled = false,
    onRunRoutineAndAdvance,
    onRunSmartYears,
    onCommitExpansionState,
  }) => {
    const [configOpen, setConfigOpen] = useState(false);
    const config = useMemo(() => getEffectiveRoutineConfig(state), [state]);
    const targetStat = useMemo(
      () => resolveTrainingTargetStat(state, catalog, config.autoTrainFocus),
      [state, catalog, config.autoTrainFocus]
    );

    if (!state.alive || (!onRunRoutineAndAdvance && !onRunSmartYears)) {
      return null;
    }

    const activeSummaryParts: string[] = [];
    if (state.age <= 16 && config.autoYouthFocus) activeSummaryParts.push('Youth Drill');
    if (config.autoMedbay) activeSummaryParts.push('Medbay');
    if (config.autoWorkShift && state.currentJobId) activeSummaryParts.push('Job Shift');
    if (config.autoMentorCheckIn && state.mentorship?.activeMaster) activeSummaryParts.push('Master');
    if (config.autoShipErrand && (state.ownedStarshipIds?.length ?? 0) > 0) {
      activeSummaryParts.push('Ship Errand');
    }
    if (config.autoRacketCollect && (state.underworldCantina?.rackets.length ?? 0) > 0) {
      activeSummaryParts.push('Rackets');
    }
    if (config.autoHouseholdSteward && (state.realEstate?.properties.length ?? 0) > 0) {
      activeSummaryParts.push('Home');
    }
    if (config.autoFamilyCheckIn) activeSummaryParts.push('Family');
    if (targetStat) {
      activeSummaryParts.push(`Train ${targetStat.toUpperCase()}`);
    }

    const handlePatchConfig = (patch: Partial<AnnualRoutineConfig>, label: string) => {
      if (!onCommitExpansionState) return;
      const next = updateAnnualRoutineConfig(state, patch);
      onCommitExpansionState(next, `Autopilot updated: ${label}.`, 'nav');
    };

    const handleRunYears = (years: number) => {
      if (onRunSmartYears) {
        onRunSmartYears(years);
      } else if (years === 1 && onRunRoutineAndAdvance) {
        onRunRoutineAndAdvance();
      }
    };

    const toggleItems: Array<{
      testId: string;
      label: string;
      enabled: boolean;
      patch: Partial<AnnualRoutineConfig>;
    }> = [
      {
        testId: 'routine-toggle-medbay',
        label: 'Medbay (<60 HP)',
        enabled: Boolean(config.autoMedbay),
        patch: { autoMedbay: !config.autoMedbay },
      },
      {
        testId: 'routine-toggle-work',
        label: 'Career Shift',
        enabled: Boolean(config.autoWorkShift),
        patch: { autoWorkShift: !config.autoWorkShift },
      },
      {
        testId: 'routine-toggle-family',
        label: 'Family Check-In',
        enabled: Boolean(config.autoFamilyCheckIn),
        patch: { autoFamilyCheckIn: !config.autoFamilyCheckIn },
      },
      {
        testId: 'routine-toggle-youth',
        label: 'Youth Drill',
        enabled: Boolean(config.autoYouthFocus),
        patch: { autoYouthFocus: !config.autoYouthFocus },
      },
      {
        testId: 'routine-toggle-home',
        label: 'Home Upkeep',
        enabled: Boolean(config.autoHouseholdSteward),
        patch: { autoHouseholdSteward: !config.autoHouseholdSteward },
      },
      {
        testId: 'routine-toggle-ship',
        label: 'Safe Ship Errand',
        enabled: Boolean(config.autoShipErrand),
        patch: { autoShipErrand: !config.autoShipErrand },
      },
      {
        testId: 'routine-toggle-racket',
        label: 'Racket Tend',
        enabled: Boolean(config.autoRacketCollect),
        patch: { autoRacketCollect: !config.autoRacketCollect },
      },
      {
        testId: 'routine-toggle-mentor',
        label: 'Mentor Session',
        enabled: Boolean(config.autoMentorCheckIn),
        patch: { autoMentorCheckIn: !config.autoMentorCheckIn },
      },
    ];

    return (
      <section
        data-testid="annual-routine-strip"
        aria-label="Annual Autopilot and Multi-Year Simulation"
        className="rounded-lg border border-white/[0.11] bg-[#11151B] px-3.5 py-2.5 space-y-2.5"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div className="min-w-0 flex-1">
            <div className="inline-flex items-center gap-1.5 font-mono-tabular text-[10px] font-semibold text-[#4EBA87]">
              <Zap className="w-3.5 h-3.5 text-[#4EBA87] shrink-0" aria-hidden="true" />
              <span>
                Autopilot · {state.actionsRemaining} AP Left
                {config.presetId && config.presetId !== 'custom'
                  ? ` · ${AUTOPILOT_PRESETS.find((p) => p.id === config.presetId)?.shortLabel ?? 'Balanced'}`
                  : ' · Custom'}
              </span>
            </div>
            <div className="font-mono-tabular text-xs text-[#CBD5E1] truncate">
              {activeSummaryParts.length > 0
                ? activeSummaryParts.join(' · ')
                : 'No autopilot tasks selected — tap Setup'}
            </div>
          </div>

          <div className="flex items-center gap-1.5 w-full sm:w-auto shrink-0">
            <button
              type="button"
              data-testid="annual-routine-configure-btn"
              aria-expanded={configOpen}
              onClick={() => setConfigOpen((v) => !v)}
              className={`min-h-[44px] px-2.5 rounded-lg border text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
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
              onClick={() => handleRunYears(1)}
              className="flex-1 sm:flex-none min-h-[44px] px-3 rounded-lg bg-[#4EBA87] text-[#07120C] text-xs font-bold hover:bg-[#6EE7B7] disabled:opacity-40 disabled:cursor-not-allowed inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap"
            >
              <FastForward className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>+1 Yr</span>
            </button>

            {onRunSmartYears && (
              <>
                <button
                  type="button"
                  data-testid="run-smart-3yr-btn"
                  disabled={disabled}
                  onClick={() => handleRunYears(3)}
                  className="min-h-[44px] px-2.5 rounded-lg border border-[#4EBA87]/55 bg-[#0F2119] text-[#A7F3D0] text-xs font-bold hover:border-[#4EBA87] disabled:opacity-40 whitespace-nowrap shrink-0"
                >
                  +3 Yrs
                </button>
                <button
                  type="button"
                  data-testid="run-smart-5yr-btn"
                  disabled={disabled}
                  onClick={() => handleRunYears(5)}
                  className="min-h-[44px] px-2.5 rounded-lg border border-[#E0A43E]/55 bg-[#1D160D] text-[#F4D18C] text-xs font-bold hover:border-[#E0A43E] disabled:opacity-40 whitespace-nowrap shrink-0"
                >
                  +5 Yrs
                </button>
              </>
            )}
          </div>
        </div>

        {/* 1-Tap Autopilot Presets */}
        {onCommitExpansionState && (
          <div
            className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pt-0.5"
            role="group"
            aria-label="Autopilot presets"
          >
            {AUTOPILOT_PRESETS.map((preset) => {
              const selected = config.presetId === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  data-testid={`routine-preset-${preset.id}`}
                  onClick={() => {
                    const next = applyAutopilotPreset(state, preset.id);
                    onCommitExpansionState(next, `Autopilot preset: ${preset.label}.`, 'nav');
                  }}
                  className={`min-h-[36px] px-2.5 rounded-md border text-[11px] font-semibold whitespace-nowrap shrink-0 transition-colors ${
                    selected
                      ? 'border-[#4EBA87] bg-[#0F2119] text-[#A7F3D0]'
                      : 'border-white/[0.1] bg-[#0C1016] text-[#94A3B8] hover:text-white'
                  }`}
                >
                  {preset.shortLabel}
                </button>
              );
            })}
          </div>
        )}

        {configOpen && (
          <div
            data-testid="annual-routine-config-drawer"
            className="border-t border-white/[0.08] pt-2.5 space-y-2.5"
          >
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
              {toggleItems.map((item) => (
                <button
                  key={item.testId}
                  type="button"
                  data-testid={item.testId}
                  onClick={() =>
                    handlePatchConfig(item.patch, `${item.label} ${!item.enabled ? 'ON' : 'OFF'}`)
                  }
                  className={`min-h-[44px] px-2.5 rounded-lg border text-left text-xs font-semibold flex items-center justify-between gap-1.5 transition-colors ${
                    item.enabled
                      ? 'border-[#4EBA87]/60 bg-[#0F2119] text-[#A7F3D0]'
                      : 'border-[#253142] bg-[#0D131B] text-[#94A3B8]'
                  }`}
                >
                  <span className="truncate">{item.label}</span>
                  {item.enabled && <Check className="w-3.5 h-3.5 text-[#4EBA87] shrink-0" />}
                </button>
              ))}
            </div>

            <div className="space-y-1">
              <div className="font-mono-tabular text-[11px] text-[#94A3B8]">
                Remaining Action Point Training Focus (pauses automatically on events, promotions &amp; hazards):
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
