import {youthDrillReady} from '../engine/youthEngine';
import {UsualRoutineControls} from './LocalInterestsCard';
import { isOutOfActions } from '../engine/actionPoints';
import React, { useMemo } from 'react';
import { Check, ChevronDown, FastForward, SlidersHorizontal, Zap } from 'lucide-react';
import {
  AUTOPILOT_PRESETS,
  applyAutopilotPreset,
  getEffectiveRoutineConfig,
  updateAnnualRoutineConfig,
} from '../engine/annualRoutine';
import type {
  AnnualRoutineConfig,
  AnnualRoutineTrainFocus,
  CharacterState,
  GameCatalog,
} from '../engine/types';
import { planTrainingSession, trainOnce, trainingFeesThisYear } from '../engine/training';
import { playDatapadTone } from '../engine/sound';
import { useCollapsiblePreference } from '../hooks/useCollapsiblePreference';
import { AutopilotReport } from './AutopilotReport';
import type { ExpansionCommitFn } from './ExpansionPanels';

interface AnnualRoutineStripProps {
  state: CharacterState;
  catalog: GameCatalog;
  disabled?: boolean;
  onRunRoutineAndAdvance?: () => void;
  onRunSmartYears?: (years: number) => void;
  onCommitExpansionState?: ExpansionCommitFn;
}

const TRAINING_BUDGETS = [
  { amount: 0, label: '0 cr fees (AP if needed)' },
  { amount: 250, label: '250 cr' },
  { amount: 1000, label: '1,000 cr' },
  { amount: null, label: 'No limit' },
];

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
    const [stripOpen, toggleStripOpen] = useCollapsiblePreference('menu_annual_routine', false);
    const [configOpen, toggleConfigOpen] = useCollapsiblePreference(
      'menu_annual_routine_setup',
      false
    );
    const config = useMemo(() => getEffectiveRoutineConfig(state), [state]);
    const session = useMemo(
      () => planTrainingSession(state, catalog, config.autoTrainFocus),
      [state, catalog, config.autoTrainFocus]
    );

    if (!state.alive || (!onRunRoutineAndAdvance && !onRunSmartYears)) {
      return null;
    }

    const activeSummaryParts: string[] = [];
    if (state.age >= 4 && state.age <= 16 && config.autoYouthFocus && youthDrillReady(state)) activeSummaryParts.push('Youth Drill');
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
    if (session) {
      activeSummaryParts.push(`Train ${session.stat}`);
    } else if (config.autoTrainFocus !== 'none') {
      activeSummaryParts.push('Training on hold');
    }
    const fees = trainingFeesThisYear(state);
    const budget = config.autoTrainBudget ?? null;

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
        label: 'Medbay (injury or <60 HP)',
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
        data-testid="annual-routine-strip" data-wf-section="Autopilot"
        data-collapsed={stripOpen ? 'false' : 'true'}
        aria-label="Annual Autopilot and Multi-Year Simulation"
        className="rounded-lg border border-white/[0.11] bg-[#11151B] px-3 py-2 space-y-2.5"
      >
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            data-testid="annual-routine-collapse-toggle"
            aria-expanded={stripOpen}
            aria-label={`${stripOpen ? 'Collapse' : 'Expand'} Annual Autopilot menu`}
            onClick={() => {
              playDatapadTone('nav');
              toggleStripOpen();
            }}
            className="min-w-0 flex-1 min-h-[44px] py-0.5 pr-1 rounded-md flex items-center justify-between gap-2 text-left hover:bg-white/[0.03] transition-colors focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--theme-accent,#D98A2B)]"
          >
            <div className="min-w-0 flex-1">
              <div className="inline-flex items-center gap-1.5 font-mono-tabular text-[10px] font-semibold text-[#4EBA87]">
                <Zap className="w-3.5 h-3.5 text-[#4EBA87] shrink-0" aria-hidden="true" />
                <span>
                  Autopilot · {state.sandboxRules?.unlimitedActions ? 'Unlimited AP' : `${state.actionsRemaining} AP Left`}
                  {config.presetId && config.presetId !== 'custom'
                    ? ` · ${AUTOPILOT_PRESETS.find((p) => p.id === config.presetId)?.shortLabel ?? 'Balanced'}`
                    : ' · Custom'}
                </span>
              </div>
              <div className="font-mono-tabular text-xs text-[#CBD5E1] truncate">
                {activeSummaryParts.length > 0
                  ? activeSummaryParts.join(' · ')
                  : 'No autopilot tasks selected — expand to set up'}
              </div>
            </div>

            <span
              className="w-7 h-7 rounded-md border border-white/[0.12] bg-[#07090D] flex items-center justify-center text-[#A3B2C5] shrink-0"
              aria-hidden="true"
            >
              <ChevronDown
                className={`w-3.5 h-3.5 transition-transform duration-150 ${
                  stripOpen ? 'rotate-180' : 'rotate-0'
                }`}
              />
            </span>
          </button>

          <button
            type="button"
            data-testid="run-annual-routine-btn"
            disabled={disabled}
            onClick={() => handleRunYears(1)}
            className="min-h-[44px] px-3 rounded-lg bg-[#4EBA87] text-[#07120C] text-xs font-bold hover:bg-[#6EE7B7] disabled:opacity-40 disabled:cursor-not-allowed inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
          >
            <FastForward className="hidden min-[380px]:block w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>+1 Yr</span>
          </button>
        </div>

        {stripOpen && (
          <div className="grid grid-cols-3 gap-1.5 w-full">
            <button
              type="button"
              data-testid="annual-routine-configure-btn"
              aria-expanded={configOpen}
              onClick={() => {
                playDatapadTone('nav');
                toggleConfigOpen();
              }}
              className={`min-h-[44px] px-2 rounded-lg border text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap ${
                configOpen
                  ? 'border-[#E0A43E] bg-[#241B0E] text-[#F4D18C]'
                  : 'border-[#263244] bg-[#0D1219] text-[#CBD5E1] hover:border-[#3A4B63] hover:text-white'
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Setup</span>
            </button>

            {onRunSmartYears && (
              <>
                <button
                  type="button"
                  data-testid="run-smart-3yr-btn"
                  disabled={disabled}
                  onClick={() => handleRunYears(3)}
                  className="min-h-[44px] px-2 rounded-lg border border-[#4EBA87]/55 bg-[#0F2119] text-[#A7F3D0] text-xs font-bold hover:border-[#4EBA87] disabled:opacity-40 whitespace-nowrap"
                >
                  +3 Yrs
                </button>
                <button
                  type="button"
                  data-testid="run-smart-5yr-btn"
                  disabled={disabled}
                  onClick={() => handleRunYears(5)}
                  className="min-h-[44px] px-2 rounded-lg border border-[#E0A43E]/55 bg-[#1D160D] text-[#F4D18C] text-xs font-bold hover:border-[#E0A43E] disabled:opacity-40 whitespace-nowrap"
                >
                  +5 Yrs
                </button>
              </>
            )}
          </div>
        )}

        {stripOpen&&onCommitExpansionState&&<UsualRoutineControls surface="autopilot-" state={state} catalog={catalog} run={r=>onCommitExpansionState(r.state,r.message,r.success?'confirm':'hazard')}/>}
        {/* 1-Tap Autopilot Presets */}
        {stripOpen && onCommitExpansionState && (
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
                  aria-pressed={selected}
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

        {stripOpen && <AutopilotReport state={state} />}

        {stripOpen && configOpen && (
          <div
            data-testid="annual-routine-config-drawer"
            className="border-t border-white/[0.08] pt-2.5 space-y-2.5"
          >
            <div className="space-y-2">
              <h4 className="text-xs font-semibold text-[#E2E8F0]">Training focus</h4>
              <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-6" role="group" aria-label="Training focus">
                {TRAIN_FOCUS_OPTIONS.map((opt) => {
                  const selected = config.autoTrainFocus === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      data-testid={`routine-focus-${opt.id}`}
                      aria-pressed={selected}
                      disabled={opt.id === 'force' && !state.forceSensitive}
                      onClick={() => handlePatchConfig({ autoTrainFocus: opt.id }, opt.label)}
                      className={`min-h-[44px] rounded-lg border text-xs font-semibold disabled:opacity-40 ${
                        selected
                          ? 'border-[#E0A43E] bg-[#261D0E] text-[#F4D18C]'
                          : 'border-[#253142] bg-[#0D131B] text-[#CBD5E1] hover:border-[#3A4B63]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
              <div className="flex flex-wrap items-center justify-between gap-1 pt-1 text-xs">
                <h4 className="font-semibold text-[#E2E8F0]">Yearly training budget</h4>
                <span className="font-mono-tabular text-[#A9B7C9]">{fees.toLocaleString()} cr spent</span>
              </div>
              <div className="grid grid-cols-4 gap-1.5" role="group" aria-label="Yearly training budget">
                {TRAINING_BUDGETS.map(({ amount, label }) => (
                  <button
                    key={label}
                    type="button"
                    data-testid={`routine-budget-${amount ?? 'unlimited'}`}
                    aria-pressed={budget === amount}
                    onClick={() => handlePatchConfig({ autoTrainBudget: amount }, `Training budget · ${label}`)}
                    className={`min-h-[44px] rounded-lg border text-xs font-semibold ${
                      budget === amount
                        ? 'border-[#6BA8D9] bg-[#101C2A] text-[#A8D8FF]'
                        : 'border-[#253142] bg-[#0D131B] text-[#CBD5E1] hover:border-[#3A4B63]'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <p className="text-[11px] leading-relaxed text-[#A9B7C9]">
                Autopilot and pinned goals share this budget. Other tasks have separate costs.
              </p>
              <div
                data-testid="training-preview"
                className="flex flex-col gap-2 rounded-lg border border-[#2B435D] bg-[#0C141E] p-3 sm:flex-row sm:items-center"
              >
                <div className="min-w-0 flex-1 space-y-1 text-xs text-[#B7C6D9]" aria-live="polite">
                  {session ? (
                    <>
                      <div className="font-mono-tabular text-[10px] uppercase tracking-wider text-[#8DC3EB]">
                        Next session · {session.stat}
                      </div>
                      <div className="font-semibold text-white">{session.name}</div>
                      <div>
                        1 AP · {session.cost.toLocaleString()} cr
                        {session.risky && <span className="text-[#F4D18C]"> · Risk of setback</span>}
                      </div>
                    </>
                  ) : config.autoTrainFocus === 'none' ? (
                    'Autopilot will skip training.'
                  ) : isOutOfActions(state) ? (
                    'Training resumes when your action points refresh.'
                  ) : (
                    'No session fits your current age, skill limits and budget. Try Smart Goal or another focus.'
                  )}
                </div>
                {session && onCommitExpansionState && (
                  <button
                    type="button"
                    data-testid="routine-train-once"
                    disabled={disabled}
                    onClick={() => {
                      const result = trainOnce(state, catalog, config.autoTrainFocus);
                      onCommitExpansionState(result.state, result.message, result.setback ? 'alert' : 'confirm');
                    }}
                    className="min-h-[44px] rounded-md bg-[#8DC3EB] px-3 text-xs font-bold text-[#07121E] disabled:opacity-40"
                  >
                    Train once
                  </button>
                )}
              </div>
            </div>
            <h4 className="text-xs font-semibold text-[#E2E8F0]">Tasks before training</h4>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
              {toggleItems.map((item) => (
                <button
                  key={item.testId}
                  type="button"
                  data-testid={item.testId}
                  aria-pressed={item.enabled}
                  onClick={() =>
                    handlePatchConfig(item.patch, `${item.label} ${!item.enabled ? 'ON' : 'OFF'}`)
                  }
                  className={`min-h-[44px] px-2.5 rounded-lg border text-left text-xs font-semibold flex items-center justify-between gap-1.5 transition-colors ${
                    item.enabled
                      ? 'border-[#4EBA87]/60 bg-[#0F2119] text-[#A7F3D0]'
                      : 'border-[#253142] bg-[#0D131B] text-[#94A3B8]'
                  }`}
                >
                  <span className="leading-tight">{item.label}</span>
                  {item.enabled && <Check className="w-3.5 h-3.5 text-[#4EBA87] shrink-0" />}
                </button>
              ))}
            </div>
          </div>
        )}
      </section>
    );
  }
);

AnnualRoutineStrip.displayName = 'AnnualRoutineStrip';
