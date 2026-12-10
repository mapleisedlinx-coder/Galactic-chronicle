import React, { useState } from 'react';
import { ChevronDown, ChevronUp, HeartPulse } from 'lucide-react';
import type { CharacterState, GameCatalog } from '../engine/types';
import type { EventImpactSignal } from '../engine/eventSignals';
import { MEDBAY_PATCH_COST } from '../engine/engine';
import { getLifeStageProfile } from '../engine/navigation';
import { playDatapadTone } from '../engine/sound';
import { VitalsSidebar } from './VitalsSidebar';

interface TacticalVitalsRibbonProps {
  state: CharacterState;
  catalog: GameCatalog;
  showAllUnlocked: boolean;
  onAgeUp: () => void;
  onFastForward?: (years: number) => void;
  onMedbayTreat?: () => void;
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
    recentEventSignal,
  }) => {
    const [expanded, setExpanded] = useState(false);
    const stage = getLifeStageProfile(state, showAllUnlocked);
    const health = state.stats.health;
    const morale = state.stats.morale;
    const heat = Math.max(state.galactic_heat ?? 0, state.crimeNotoriety ?? 0);
    const stress = state.storyEngine?.stress ?? 0;
    const ap = state.actionsRemaining;

    const healthLow = health <= 35 || Boolean(state.activeInjury);
    const moraleLow = morale <= 30;
    const canMedbay =
      Boolean(onMedbayTreat) &&
      state.alive &&
      !state.prison &&
      (Boolean(state.activeInjury) || health < 90) &&
      state.credits >= MEDBAY_PATCH_COST;

    return (
      <div
        className="lg:hidden rounded-lg border border-[var(--theme-border,rgba(214,224,236,0.12))] bg-[var(--theme-surface,#11151B)] overflow-hidden transition-colors"
        data-testid="mobile-vitals-ribbon"
      >
        <div className="flex items-stretch">
          <button
            type="button"
            onClick={() => {
              playDatapadTone('nav');
              setExpanded((v) => !v);
            }}
            aria-expanded={expanded}
            className="flex-1 min-h-[48px] px-3 py-2 flex items-center justify-between gap-2 text-left hover:bg-white/[0.03]"
          >
            <div className="grid grid-cols-4 gap-2 flex-1 min-w-0 font-mono-tabular">
              {/* Health */}
              <div className="min-w-0">
                <div className="text-[9px] text-[#64748B] leading-none">HLTH</div>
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
                <div className="text-[9px] text-[#64748B] leading-none">MORL</div>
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

              {/* Stage / Stress or Heat */}
              <div className="min-w-0">
                <div className="text-[9px] text-[#64748B] leading-none">
                  {stage.isYouth ? 'STAGE' : heat > 10 ? 'HEAT' : 'STRS'}
                </div>
                <div
                  className={`text-xs font-bold leading-tight mt-0.5 truncate ${
                    !stage.isYouth && (heat >= 50 || stress >= 70)
                      ? 'text-[#F5A3A3]'
                      : 'text-[#ECEFF4]'
                  }`}
                >
                  {stage.isYouth ? stage.shortLabel : heat > 10 ? `${heat}%` : `${stress}%`}
                </div>
                <div className="mt-1 h-1 w-full rounded-full bg-[var(--theme-canvas,#090B0E)] overflow-hidden">
                  <div
                    className="h-full bg-[var(--theme-accent,#D98A2B)]"
                    style={{
                      width: `${
                        stage.isYouth
                          ? Math.min(100, Math.round(((state.age + 1) / 17) * 100))
                          : Math.max(0, Math.min(100, heat > 10 ? heat : stress))
                      }%`,
                    }}
                  />
                </div>
              </div>

              {/* Actions Remaining */}
              <div className="min-w-0">
                <div className="text-[9px] text-[#64748B] leading-none">AP</div>
                <div className="text-xs font-bold leading-tight mt-0.5 text-[var(--theme-accent,#D98A2B)]">
                  {ap}/3
                </div>
                <div className="mt-1 flex items-center gap-0.5">
                  {[0, 1, 2].map((i) => (
                    <span
                      key={i}
                      className={`h-1 flex-1 rounded-full ${
                        i < ap ? 'bg-[var(--theme-accent,#D98A2B)]' : 'bg-[var(--theme-canvas,#090B0E)]'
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
              aria-label="Quick Medbay Patch"
              className="border-l border-white/[0.1] bg-[#241215] px-2.5 inline-flex items-center justify-center text-[#F5A3A3] hover:bg-[#31171B] shrink-0"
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
