import { DirectoryContext } from './wayfinding';
import { hasEverydayChoice } from '../engine/yearChoices';
import React, { useState } from 'react';
import { ChevronDown, ChevronUp, Flame } from 'lucide-react';
import type { CharacterState, GameCatalog } from '../engine/types';
import { getAnnualApSummary, getRepeatedActionPreviews } from '../engine/actionPoints';
import { playDatapadTone } from '../engine/sound';
import { useCollapsiblePreference } from '../hooks/useCollapsiblePreference';

interface AnnualApAllowancesProps {
  state: CharacterState;
  catalog: GameCatalog;
  onTakeOvertime?: () => void;
  defaultOpen?: boolean;
}

export const AnnualApAllowances: React.FC<AnnualApAllowancesProps> = ({
  state,
  catalog,
  onTakeOvertime,
  defaultOpen = false,
}) => {
  const [open, toggleOpen] = useCollapsiblePreference('menu_ap_allowances', defaultOpen);
  const [confirmingOvertime, setConfirmingOvertime] = useState(false);

  const summary = getAnnualApSummary(state, catalog);
  const repeatedActions = summary.unlimited ? [] : getRepeatedActionPreviews(state, 4);
  const { overtime } = summary;
  const freeTotal =
    summary.freeCheckInRemaining + summary.freeMealRemaining + summary.freeTravelRemaining;
  const directory = React.useContext(DirectoryContext);
  const free = !summary.unlimited && summary.ap <= 0 && hasEverydayChoice(state)
    ? directory.find(d => d.id === 'jump-free-activities' && !d.locked) : undefined;
  const showOvertimeTrigger =
    Boolean(onTakeOvertime) &&
    state.alive &&
    !summary.unlimited &&
    summary.ap <= 0;

  return (
    <div className="rounded-lg border border-white/[0.08] bg-[#0B111A]/80 overflow-hidden">
      <button
        type="button"
        data-testid="ap-allowances-toggle"
        aria-expanded={open}
        onClick={() => {
          playDatapadTone('nav');
          toggleOpen();
        }}
        className="w-full min-h-[44px] px-2.5 py-2 flex items-center justify-between gap-2 text-left hover:bg-white/[0.03] transition-colors"
      >
        <div className="min-w-0 flex-1">
          <div className="text-[11px] font-medium text-[#CBD5E1] leading-tight">
            Annual Allowances
          </div>
          <div className="text-[10px] text-[#8DA0B5] font-mono-tabular leading-tight mt-0.5 truncate">
            {summary.unlimited
              ? 'Sandbox Unlimited'
              : `Routines ${freeTotal}/3 · Bonus ${summary.bonusUsed}/${summary.bonusCap} · OT ${summary.overtimeUsed}/${summary.overtimeMax}`}
          </div>
        </div>
        <span className="text-[#8DA0B5] shrink-0">
          {open ? (
            <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
          ) : (
            <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
          )}
        </span>
      </button>

      {open && (
        <div
          className="border-t border-white/[0.06] px-2.5 py-2 space-y-2 text-[11px] font-mono-tabular"
          data-testid="ap-allowances-body"
        >
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[#B6C7D9]">
            <span className={summary.freeCheckInRemaining > 0 ? 'text-[#7FE0AE]' : 'text-[#6E8094]'}>
              Check-in {summary.freeCheckInRemaining}/1 · 0 cr · 0 AP
            </span>
            <span className="text-white/20" aria-hidden="true">·</span>
            <span className={summary.freeMealRemaining > 0 ? 'text-[#7FE0AE]' : 'text-[#6E8094]'}>
              Meal {summary.freeMealRemaining}/1 · 0 AP (meal price applies)
            </span>
            <span className="text-white/20" aria-hidden="true">·</span>
            <span className={summary.freeTravelRemaining > 0 ? 'text-[#7FE0AE]' : 'text-[#6E8094]'}>
              Travel {summary.freeTravelRemaining}/1 · {summary.unlimited || summary.freeTravelRemaining > 0 ? '0 AP' : '1 AP next jump'} (fare applies)
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[10px] text-[#9FB0C3]">
            <span>
              Bonus AP {summary.bonusUsed}/{summary.bonusCap}
            </span>
            <span className="text-white/20" aria-hidden="true">·</span>
            <span className={summary.overtimeUsed > 0 ? 'text-[#F5A3A3]' : undefined}>
              Overtime {summary.overtimeUsed}/{summary.overtimeMax}
            </span>
            <span className="text-white/20" aria-hidden="true">·</span>
            <span>Repeats 100/65/35/15%</span>
          </div>

          {summary.overtimePenaltyActive && (
            <p className="text-[10px] text-[#F5A3A3] leading-snug">
              High strain active: next AP action runs at 75% gain.
            </p>
          )}

          {summary.freeTravelRemaining === 0 && !summary.unlimited && (
            <p className="text-[10px] text-[#94A3B8] leading-snug">
              Annual 0 AP voyage used. Extra jumps cost 1 AP; credit fares still apply.
            </p>
          )}

          {repeatedActions.length > 0 && (
            <div
              className="border-t border-white/[0.06] pt-1.5 space-y-1"
              data-testid="ap-repeat-breakdown"
            >
              <div className="text-[10px] text-[#8DA0B5]">Next-use efficiency</div>
              {repeatedActions.map((item) => (
                <div
                  key={item.key}
                  className="flex items-center justify-between gap-2 text-[10px] leading-tight"
                >
                  <span className="text-[#CBD5E1] truncate">{item.label}</span>
                  <span
                    className={`shrink-0 font-mono-tabular font-semibold ${
                      item.nextMultiplierPct <= 35
                        ? 'text-[#F5A3A3]'
                        : item.nextMultiplierPct <= 65
                          ? 'text-[#F4D18C]'
                          : 'text-[#9BEBC5]'
                    }`}
                  >
                    {item.uses}× · {item.nextMultiplierPct}% next
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {free && <button type="button" data-testid="ap-free-choices" onClick={free.action}
        className="w-full min-h-[44px] text-xs bg-[#102827] text-[#A7F3D0]">
        0 cr · 0 AP activities in My Life ›
      </button>}
      {showOvertimeTrigger && (
        <div className="border-t border-white/[0.06] px-2.5 py-2 space-y-2">
          {overtime.canTake && overtime.nextStep ? (
            confirmingOvertime ? (
              <div className="space-y-1.5" data-testid="overtime-confirm-panel">
                <p className="text-[10px] text-[#F5A3A3] font-mono-tabular leading-snug">
                  Overtime #{overtime.nextStep}: +{1} AP for −{overtime.healthCost} HP · −
                  {overtime.moraleCost} Morale
                  {overtime.nextStep === 2 ? ' · next action 75% gain' : ''}.
                </p>
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    data-testid="overtime-confirm-btn"
                    onClick={() => {
                      playDatapadTone('confirm');
                      setConfirmingOvertime(false);
                      onTakeOvertime?.();
                    }}
                    className="min-h-[44px] rounded-md border border-[#DC4C4C]/65 bg-[#2A1316] px-2 text-[11px] font-semibold text-[#FDE2E2] hover:bg-[#3A191D]"
                  >
                    Confirm
                  </button>
                  <button
                    type="button"
                    data-testid="overtime-cancel-btn"
                    onClick={() => {
                      playDatapadTone('nav');
                      setConfirmingOvertime(false);
                    }}
                    className="min-h-[44px] rounded-md border border-white/[0.12] bg-[#101824] px-2 text-[11px] font-medium text-[#CBD5E1] hover:bg-white/[0.06]"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                data-testid="overtime-trigger-btn"
                onClick={() => {
                  playDatapadTone('alert');
                  setConfirmingOvertime(true);
                }}
                className="w-full min-h-[44px] inline-flex items-center justify-between gap-2 rounded-md border border-[#DC4C4C]/45 bg-[#1E1013] px-2.5 text-[11px] font-semibold text-[#F5A3A3] hover:border-[#DC4C4C]/80 transition-colors"
              >
                <span className="inline-flex items-center gap-1.5 min-w-0">
                  <Flame className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span className="truncate">Take Overtime (+1 AP)</span>
                </span>
                <span className="text-[10px] font-mono-tabular text-[#E88B8B] shrink-0">
                  −{overtime.healthCost} HP · −{overtime.moraleCost} M
                </span>
              </button>
            )
          ) : (
            <p
              className="text-[10px] text-[#8DA0B5] leading-snug"
              data-testid="overtime-blocked-note"
            >
              {overtime.blockReason}
            </p>
          )}
        </div>
      )}
    </div>
  );
};
