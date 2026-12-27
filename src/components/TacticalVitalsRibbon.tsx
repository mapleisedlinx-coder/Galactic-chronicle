import React from 'react';
import { ChevronDown, ChevronUp, HeartPulse } from 'lucide-react';
import type { CharacterState, GameCatalog } from '../engine/types';
import type { EventImpactSignal } from '../engine/eventSignals';
import { MEDBAY_PATCH_COST } from '../engine/engine';
import { getLifeStageProfile } from '../engine/navigation';
import { playDatapadTone } from '../engine/sound';
import { useCollapsiblePreference } from '../hooks/useCollapsiblePreference';
import { getAnnualApSummary } from '../engine/actionPoints';
import { VitalsSidebar } from './VitalsSidebar';

interface TacticalVitalsRibbonProps {
  state: CharacterState;
  catalog: GameCatalog;
  showAllUnlocked: boolean;
  onAgeUp: () => void;
  onFastForward?: (years: number) => void;
  onMedbayTreat?: () => void;
  onTakeOvertime?: () => void;
  onOpenSuccessionPreview?: () => void;
  recentEventSignal?: EventImpactSignal | null;
}

export const TacticalVitalsRibbon: React.FC<TacticalVitalsRibbonProps> = React.memo(
  ({
    state,
    catalog,
    showAllUnlocked,
    onAgeUp,
    onFastForward,
    onMedbayTreat,
    onTakeOvertime,
    onOpenSuccessionPreview,
    recentEventSignal,
  }) => {
    const [expanded, toggleExpanded] = useCollapsiblePreference('menu_mobile_vitals_ribbon', false);
    const stage = getLifeStageProfile(state, showAllUnlocked);
    const health = state.stats.health;
    const morale = state.stats.morale;
    const heat = Math.max(state.galactic_heat ?? 0, state.crimeNotoriety ?? 0);
    const apSummary = getAnnualApSummary(state, catalog);
    const ap = apSummary.ap;
    const unlimited = apSummary.unlimited;
    const capacity = apSummary.capacity;
    const segments = unlimited ? 1 : Math.min(7, capacity);

    const healthLow = health <= 35 || Boolean(state.activeInjury);
    const moraleLow = morale <= 30;
    const canMedbay =
      Boolean(onMedbayTreat) &&
      state.alive &&
      !state.prison &&
      (unlimited || ap > 0) &&
      state.credits >= MEDBAY_PATCH_COST;

    return (
      <div
        className="lg:hidden aaa-cinema-card rounded-xl overflow-hidden transition-colors"
        data-testid="mobile-vitals-ribbon"
      >
        <div className="flex items-stretch">
          <button
            type="button"
            onClick={() => {
              playDatapadTone('nav');
              toggleExpanded();
            }}
            aria-expanded={expanded}
            className="flex-1 min-h-[48px] px-3 py-2 flex items-center justify-between gap-2 text-left hover:bg-white/[0.03]"
          >
            <div className="grid grid-cols-4 gap-2 flex-1 min-w-0 font-mono-tabular">
              {/* Health */}
              <div className="min-w-0">
                <div className="text-[10px] text-[#B6C7D9] leading-none">Health</div>
                <div
                  className={`text-xs font-bold leading-tight mt-0.5 ${
                    healthLow ? 'text-[#F5A3A3]' : 'text-[#7FE0AE]'
                  }`}
                >
                  {health}%
                </div>
                <div className="mt-1 h-1 w-full rounded-full bg-[#090B0E] overflow-hidden">
                  <div
                    className={`h-full ${healthLow ? 'bg-[#DC4C4C]' : 'bg-[#3FA372]'}`}
                    style={{ width: `${Math.max(0, Math.min(100, health))}%` }}
                  />
                </div>
              </div>

              {/* Morale */}
              <div className="min-w-0">
                <div className="text-[10px] text-[#B6C7D9] leading-none">Morale</div>
                <div
                  className={`text-xs font-bold leading-tight mt-0.5 ${
                    moraleLow ? 'text-[#F5A3A3]' : 'text-[#6BA8D9]'
                  }`}
                >
                  {morale}%
                </div>
                <div className="mt-1 h-1 w-full rounded-full bg-[#090B0E] overflow-hidden">
                  <div
                    className={`h-full ${moraleLow ? 'bg-[#DC4C4C]' : 'bg-[#6BA8D9]'}`}
                    style={{ width: `${Math.max(0, Math.min(100, morale))}%` }}
                  />
                </div>
              </div>

              {/* Stage or Galactic Heat */}
              <div className="min-w-0">
                <div className="text-[10px] text-[#B6C7D9] leading-none">
                  {stage.isYouth ? 'Stage' : 'Heat'}
                </div>
                <div
                  className={`text-xs font-bold leading-tight mt-0.5 truncate ${
                    !stage.isYouth && heat >= 50 ? 'text-[#F5A3A3]' : 'text-[#ECEFF4]'
                  }`}
                >
                  {stage.isYouth ? stage.shortLabel : `${heat}%`}
                </div>
                <div className="mt-1 h-1 w-full rounded-full bg-[var(--theme-canvas,#090B0E)] overflow-hidden">
                  <div
                    className={`h-full ${!stage.isYouth && heat >= 50 ? 'bg-[#DC4C4C]' : 'bg-[var(--theme-accent,#D98A2B)]'}`}
                    style={{
                      width: `${
                        stage.isYouth
                          ? Math.min(100, Math.round(((state.age + 1) / 17) * 100))
                          : Math.max(0, Math.min(100, heat))
                      }%`,
                    }}
                  />
                </div>
              </div>

              {/* Actions Remaining */}
              <div className="min-w-0">
                <div className="text-[10px] text-[#B6C7D9] leading-none">
                  {!unlimited && apSummary.overtimeUsed > 0 ? `OT ${apSummary.overtimeUsed}/${apSummary.overtimeMax}` : 'Actions'}
                </div>
                <div className={`text-xs font-bold leading-tight mt-0.5 ${!unlimited && ap === 0 ? 'text-[#F5A3A3]' : 'text-[var(--theme-accent,#D98A2B)]'}`}>
                  {unlimited ? '∞' : `${ap}/${capacity}`}
                </div>
                <div className="mt-1 flex items-center gap-0.5">
                  {Array.from({length:segments}, (_,i) => (
                    <span
                      key={i}
                      className={`h-1 flex-1 rounded-full ${
                        unlimited || i < Math.round(ap * segments / capacity) ? 'bg-[var(--theme-accent,#D98A2B)]' : 'bg-[var(--theme-canvas,#090B0E)]'
                      }`}
                    />
                  ))}
                </div>
              </div>
            </div>

            <span className="w-6 h-6 rounded border border-white/[0.1] bg-[#090B0E] flex items-center justify-center text-[#96A3B3] shrink-0">
              {expanded ? (
                <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
              ) : (
                <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
              )}
            </span>
          </button>

          {healthLow && canMedbay && (
            <button
              type="button"
              onClick={() => {
                playDatapadTone('confirm');
                onMedbayTreat?.();
              }}
              aria-label={`Quick Medbay Patch for ${unlimited ? '' : '1 AP and '}${MEDBAY_PATCH_COST} credits`}
              className="min-w-[44px] border-l border-white/[0.1] bg-[#241215] px-2.5 inline-flex items-center justify-center text-[#F5A3A3] hover:bg-[#31171B] shrink-0"
            >
              <HeartPulse className="w-4 h-4" aria-hidden="true" />
            </button>
          )}
        </div>

        {expanded && (
          <div className="border-t border-white/[0.08] p-3 bg-[var(--theme-surface-alt,#0D1015)]">
            <VitalsSidebar
              state={state}
              catalog={catalog}
              onAgeUp={onAgeUp}
              onFastForward={onFastForward}
              onMedbayTreat={onMedbayTreat}
              onTakeOvertime={onTakeOvertime}
              onOpenSuccessionPreview={onOpenSuccessionPreview}
              showDesktopAgeButton={false}
              recentEventSignal={recentEventSignal}
            />
          </div>
        )}
      </div>
    );
  }
);

TacticalVitalsRibbon.displayName = 'TacticalVitalsRibbon';
