import React, { useMemo, useState } from 'react';
import { Flame, Shield, Sparkles, Trophy, Zap } from 'lucide-react';
import type { CharacterState, GameCatalog } from '../engine/types';
import {
  getMomentumState,
  getNextYearHooks,
  getStreakTierInfo,
  spinYearlyGambit,
} from '../engine/simulation/addictiveLoops';
import { playDatapadTone } from '../engine/sound';
import type { ExpansionCommitFn } from './ExpansionPanels';

interface MomentumHookCardProps {
  state: CharacterState;
  catalog: GameCatalog;
  commit: ExpansionCommitFn;
}

export const MomentumHookCard: React.FC<MomentumHookCardProps> = ({
  state,
  catalog,
  commit,
}) => {
  const [spinning, setSpinning] = useState(false);

  const momentum = useMemo(() => getMomentumState(state), [state]);
  const tier = useMemo(() => getStreakTierInfo(momentum.streak), [momentum.streak]);
  const hooks = useMemo(() => getNextYearHooks(state, catalog), [state, catalog]);

  if (!state.alive) return null;

  const alreadySpun = momentum.lastGambitYear === state.currentYear;
  const canSpin = !alreadySpun && !state.prison && !spinning;
  const stake =
    state.age < 18 || state.credits < 200
      ? 0
      : Math.min(Math.max(150, Math.round(state.credits * 0.08)), 3500);
  const lastResult = alreadySpun ? momentum.lastGambitResult : null;

  const handleSpin = () => {
    if (!canSpin) return;
    setSpinning(true);
    playDatapadTone('nav');
    window.setTimeout(() => {
      const outcome = spinYearlyGambit(state);
      setSpinning(false);
      if (!outcome.success) return;
      if (outcome.tier === 'jackpot') {
        playDatapadTone('jackpot');
      } else if (outcome.tier === 'hot') {
        playDatapadTone('streak_up');
      } else if (outcome.tier === 'win') {
        playDatapadTone('confirm');
      } else {
        playDatapadTone('alert');
      }
      commit(
        outcome.state,
        outcome.message,
        outcome.tier === 'jackpot' || outcome.tier === 'hot'
          ? 'confirm'
          : outcome.tier === 'bust'
            ? 'alert'
            : 'nav'
      );
    }, 320);
  };

  return (
    <section
      data-testid="momentum-hook-card"
      aria-label="Momentum streak and yearly Holo-Spin"
      className="col-span-full relative overflow-hidden rounded-2xl border bg-[#0C1420]/90 p-3.5 sm:p-4 space-y-3 transition-colors"
      style={{
        gridColumn: '1 / -1',
        borderColor:
          momentum.streak >= 4
            ? `${tier.accentHex}70`
            : momentum.streak >= 2
              ? `${tier.accentHex}45`
              : 'rgba(255,255,255,0.1)',
        boxShadow:
          momentum.streak >= 4 ? `0 0 26px ${tier.accentHex}22` : undefined,
      }}
    >
      {/* Subtle hot-streak ambient wash */}
      {momentum.streak >= 2 && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-16 opacity-35"
          style={{
            background: `radial-gradient(ellipse 80% 100% at 15% 0%, ${tier.accentHex}48, transparent 72%)`,
          }}
        />
      )}

      <div className="relative flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        {/* Streak status & multiplier */}
        <div className="min-w-0 flex-1 space-y-1.5">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span
              className="inline-flex items-center gap-1.5 font-mono-tabular text-xs font-bold uppercase tracking-wider whitespace-nowrap"
              style={{ color: tier.accentHex }}
              data-testid="momentum-streak-label"
            >
              <Flame className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>
                {momentum.streak > 0
                  ? `${tier.label} · x${momentum.streak}`
                  : 'Build a Streak'}
              </span>
            </span>
            <span className="font-mono-tabular text-[11px] font-semibold text-[#EDF3FA] whitespace-nowrap">
              {tier.multiplier.toFixed(2)}x reward bonus
            </span>
            {momentum.shields > 0 && (
              <span
                className="inline-flex items-center gap-1 font-mono-tabular text-[11px] font-semibold text-[#7DD3FC]"
                title="Automatically protects your streak against one hard setback"
              >
                <Shield className="w-3 h-3" aria-hidden="true" />
                {momentum.shields} Save{momentum.shields > 1 ? 's' : ''}
              </span>
            )}
          </div>

          <div className="flex items-center gap-2.5">
            <div className="h-1.5 flex-1 rounded-full bg-[#060A11] ring-1 ring-inset ring-white/[0.06] overflow-hidden">
              <div
                className="h-full rounded-full transition-[width] duration-300"
                style={{
                  width: `${Math.max(4, tier.progressPct)}%`,
                  background: `linear-gradient(90deg, ${tier.accentHex}BB 0%, ${tier.accentHex} 100%)`,
                }}
              />
            </div>
            <span className="font-mono-tabular text-[10px] text-[#8FA0B5] whitespace-nowrap">
              {tier.nextThreshold !== null
                ? `${tier.nextThreshold - momentum.streak} to ${tier.nextLabel}`
                : `Best: ${momentum.bestStreak}`}
            </span>
          </div>
        </div>

        {/* Tactile 1-click Yearly Holo-Spin Gambit */}
        <button
          type="button"
          data-testid="holo-spin-btn"
          disabled={!canSpin}
          onClick={handleSpin}
          className={`shrink-0 min-h-[44px] px-4 rounded-xl border text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-all whitespace-nowrap ${
            spinning
              ? 'border-[#FCD34D] bg-[#291F09] text-[#FEF08A] animate-pulse'
              : canSpin
                ? 'border-[#E0A43E]/75 bg-gradient-to-r from-[#2A1E0A] to-[#1D1508] text-[#FDE68A] hover:border-[#FCD34D] hover:brightness-110 shadow-[0_0_16px_rgba(224,164,62,0.2)]'
                : 'border-white/10 bg-[#0A1019] text-[#7B8BA0] cursor-not-allowed'
          }`}
        >
          {spinning ? (
            <>
              <Sparkles className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
              <span>Spinning…</span>
            </>
          ) : alreadySpun ? (
            <>
              <Trophy className="w-3.5 h-3.5" aria-hidden="true" />
              <span>
                {lastResult
                  ? `${lastResult.label} (${lastResult.creditsDelta >= 0 ? '+' : ''}${lastResult.creditsDelta.toLocaleString()} cr)`
                  : 'Spun · Next Year'}
              </span>
            </>
          ) : (
            <>
              <Zap className="w-3.5 h-3.5 text-[#FCD34D]" aria-hidden="true" />
              <span>
                {stake === 0
                  ? 'Free Holo-Spin'
                  : `Holo-Spin (${stake.toLocaleString()} cr)`}
              </span>
            </>
          )}
        </button>
      </div>

      {/* Live cliffhanger / near-miss teasers */}
      {hooks.length > 0 && (
        <div className="relative flex flex-wrap items-center gap-x-4 gap-y-1.5 border-t border-white/[0.07] pt-2.5 text-[11px]">
          {hooks.map((h) => (
            <div
              key={h.id}
              className="inline-flex items-center gap-1.5 min-w-0"
              title={h.detail}
            >
              <span
                className="h-1.5 w-1.5 rounded-full shrink-0"
                style={{ backgroundColor: h.accentHex }}
              />
              <span className="font-semibold text-[#E6EDF5] whitespace-nowrap">
                {h.label}
              </span>
              <span className="text-[#8FA0B5] truncate max-w-[340px]">
                {h.detail}
              </span>
            </div>
          ))}
        </div>
      )}
    </section>
  );
};
