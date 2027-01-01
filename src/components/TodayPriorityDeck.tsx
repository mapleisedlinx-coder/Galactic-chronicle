import { DirectoryContext, focusPanel } from './wayfinding';
import React, { useMemo, useState, useContext } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  ChevronDown,
  Compass,
  Pin,
  PinOff,
  Sparkles,
  Target,
} from 'lucide-react';
import type { CharacterState, GameCatalog, TodayGoalId } from '../engine/types';
import {
  TODAY_GOAL_OPTIONS,
  buildTodayPriorityDeck,
  getTodayGoalOption,
  evaluatePinnedGoalProgress,
  setPinnedTodayGoal,
  type TodayCardTarget,
  type TodayCardTier,
} from '../engine/todayDeck';
import { formatGalacticYear } from '../engine/enginePrimitives';
import { playDatapadTone } from '../engine/sound';
import { triggerDatapadHaptic } from '../engine/haptics';
import { useCollapsiblePreference } from '../hooks/useCollapsiblePreference';

interface TodayPriorityDeckProps {
  state: CharacterState;
  catalog: GameCatalog;
  onNavigate: (target: TodayCardTarget) => void;
  onCommitState?: (
    nextState: CharacterState,
    toastMsg: string,
    tone?: 'confirm' | 'hazard' | 'nav'
  ) => void;
}

const TIER_STYLES: Record<
  TodayCardTier,
  { border: string; bg: string; labelText: string }
> = {
  danger: {
    border: 'border-[#B93838]/65 hover:border-[#EF4444]',
    bg: 'bg-[#1A1014]',
    labelText: 'text-[#FCA5A5]',
  },
  decision: {
    border: 'border-[#B47B2B]/60 hover:border-[#E0A43E]',
    bg: 'bg-[#17130C]',
    labelText: 'text-[#FDE68A]',
  },
  story: {
    border: 'border-[#2D4D6E] hover:border-[#38BDF8]',
    bg: 'bg-[#0E1622]',
    labelText: 'text-[#7DD3FC]',
  },
  goal: {
    border: 'border-[#2E6B51] hover:border-[#4EBA87]',
    bg: 'bg-[#0D1B16]',
    labelText: 'text-[#86EFAC]',
  },
  routine: {
    border: 'border-[#243449] hover:border-[#4A6485]',
    bg: 'bg-[#0F1724]',
    labelText: 'text-[#9FB0C3]',
  },
};

export const TodayPriorityDeck: React.FC<TodayPriorityDeckProps> = ({
  state,
  catalog,
  onNavigate,
  onCommitState,
}) => {
  const [isOpen, toggleOpen, setDeckOpen] = useCollapsiblePreference(
    'menu_today_priority_deck',
    true
  );
  const [goalPickerOpen, setGoalPickerOpen] = useState(false);

  const directory = useContext(DirectoryContext);
  const deck = useMemo(() => buildTodayPriorityDeck(state, catalog, 6), [state, catalog]);
  const pinnedOption = useMemo(
    () => getTodayGoalOption(state.pinnedTodayGoalId),
    [state.pinnedTodayGoalId]
  );

  const promotion=state.pinnedTodayGoalId==='earn_promotion'?evaluatePinnedGoalProgress(state,'earn_promotion',catalog):undefined;
  const handleSelectGoal = (goalId: TodayGoalId | null) => {
    if (!onCommitState) return;
    const next = setPinnedTodayGoal(state, goalId);
    playDatapadTone('nav');
    triggerDatapadHaptic('nav');
    const opt = getTodayGoalOption(goalId);
    onCommitState(
      next,
      opt ? `Pinned goal: ${opt.label}` : 'Cleared pinned Today goal.',
      'nav'
    );
    setGoalPickerOpen(false);
  };

  return (
    <section
      data-testid="today-priority-deck"
      data-collapsed={isOpen ? 'false' : 'true'}
      aria-label="Today Priority Deck"
      className="rounded-xl border border-[#243449] bg-[#0B121C] p-3.5 sm:p-4 space-y-3"
    >
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          data-testid="today-priority-deck-toggle"
          aria-expanded={isOpen}
          aria-label={`${isOpen ? 'Collapse' : 'Expand'} Today's Priorities`}
          onClick={() => {
            playDatapadTone('nav');
            toggleOpen();
          }}
          className="min-w-0 flex-1 min-h-[44px] px-1 py-0.5 rounded-lg flex items-center justify-between gap-2 text-left hover:bg-white/[0.03] transition-colors focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#E0A43E]"
        >
          <div className="min-w-0">
            <h2 className="text-sm font-semibold text-white">Today&apos;s Priorities</h2>
            <div className="font-mono-tabular text-[11px] text-[#94A3B8] truncate">
              {deck.cards.length} {deck.cards.length === 1 ? 'priority' : 'priorities'}<span className="hidden min-[400px]:inline"> · {formatGalacticYear(state.currentYear)}</span>
              {deck.overflowCount > 0 ? ` · +${deck.overflowCount} more` : ''}
            </div>
          </div>
          <span
            className="w-7 h-7 rounded-md border border-white/[0.12] bg-[#07090D] flex items-center justify-center text-[#A3B2C5] shrink-0"
            aria-hidden="true"
          >
            <ChevronDown
              className={`w-3.5 h-3.5 transition-transform duration-150 ${
                isOpen ? 'rotate-180' : 'rotate-0'
              }`}
            />
          </span>
        </button>

        {state.alive && !state.prison && onCommitState && (
          <button
            type="button"
            data-testid="today-pin-goal-toggle"
            aria-expanded={isOpen && goalPickerOpen}
            onClick={() => {
              playDatapadTone('nav');
              if (!isOpen) {
                setDeckOpen(true);
                setGoalPickerOpen(true);
              } else {
                setGoalPickerOpen((prev) => !prev);
              }
            }}
            className="min-h-[44px] px-3 rounded-lg border border-[#2C3F59] bg-[#101927] hover:border-[#E0A43E] text-xs font-semibold text-[#E2E8F0] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
          >
            <Pin className="w-3.5 h-3.5 text-[#E0A43E]" aria-hidden="true" />
            <span>{pinnedOption ? 'Change Goal' : 'Pin Goal'}</span>
          </button>
        )}
      </div>

      {isOpen && (
        <>
          {/* Inline Goal Pinner Drawer */}
          {goalPickerOpen && state.alive && !state.prison && onCommitState && (
            <div
              data-testid="today-goal-picker"
              className="rounded-lg border border-[#243449] bg-[#090F18] p-3 space-y-2.5"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-white">
                  Choose a Personal Goal to Pin on Today
                </span>
                {pinnedOption && (
                  <button
                    type="button"
                    data-testid="today-unpin-goal-btn"
                    onClick={() => handleSelectGoal(null)}
                    className="min-h-[44px] px-2.5 rounded-md border border-[#334155] bg-[#101824] text-[11px] font-semibold text-[#FCA5A5] hover:border-[#EF4444] inline-flex items-center gap-1"
                  >
                    <PinOff className="w-3 h-3" aria-hidden="true" />
                    <span>Unpin</span>
                  </button>
                )}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {TODAY_GOAL_OPTIONS.map((opt) => {
                  const active = state.pinnedTodayGoalId === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      data-testid={`today-goal-option-${opt.id}`}
                      aria-pressed={active}
                      onClick={() => handleSelectGoal(opt.id)}
                      className={`min-h-[48px] rounded-lg border p-2.5 text-left transition-colors ${
                        active
                          ? 'border-[#4EBA87] bg-[#0D1E18] text-white'
                          : 'border-[#243449] bg-[#0F1724] text-[#CBD5E1] hover:border-[#4A6485]'
                      }`}
                    >
                      <div className="text-xs font-semibold text-white">{opt.label}</div>
                      <div className="text-[11px] text-[#94A3B8]">{active&&opt.id==='earn_promotion'&&(promotion?.status==='complete'||promotion?.status==='reselect')?'Pin the next promotion from your current posting':opt.shortDesc}</div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* 4–6 Priority Cards Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {deck.cards.map((card) => {
              const style = TIER_STYLES[card.tier];
              const route = card.target.routeKey
                ? directory.find(d => d.id === 'jump-' + card.target.routeKey)
                : undefined;
              return (
                <button
                  key={card.id}
                  type="button"
                  data-testid={`today-card-${card.id}`}
                  disabled={Boolean(route?.locked)}
                  onClick={() => {
                    playDatapadTone('nav');
                    triggerDatapadHaptic('nav');
                    if (route) return route.action();
                    const anchor = card.target.scrollToId && document.querySelector<HTMLElement>(
                      '[data-testid="' + card.target.scrollToId + '"]',
                    );
                    if (anchor) return focusPanel(anchor);
                    onNavigate(card.target);
                  }}
                  className={`w-full disabled:opacity-70 min-h-[76px] rounded-xl border ${style.border} ${style.bg} p-3 text-left flex flex-col justify-between gap-2 transition-colors focus-visible:outline-2 focus-visible:outline-[#E0A43E]`}
                >
                  <div className="space-y-1 w-full min-w-0">
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <span
                        className={`font-semibold inline-flex items-center gap-1 whitespace-nowrap shrink-0 ${style.labelText}`}
                      >
                        {card.tier === 'danger' ? (
                          <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        ) : card.tier === 'goal' ? (
                          <Target className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        ) : card.tier === 'decision' ? (
                          <Sparkles className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        ) : (
                          <Compass className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        )}
                        <span>{card.tierLabel}</span>
                      </span>
                      <span className="font-mono-tabular text-[#94A3B8] min-w-0 truncate">
                        {card.meta}
                      </span>
                    </div>
                    <div className="text-sm font-semibold text-white leading-snug">
                      {card.title}
                    </div>
                    <p className="text-xs text-[#b8c9da] leading-snug line-clamp-3">
                      {card.detail}
                    </p>
                  </div>

                  <div className="flex items-center justify-end text-[11px] font-semibold text-[#E2E8F0] gap-1">
                    <span>{route?.locked || card.ctaLabel}</span>
                    <ArrowUpRight className="w-3.5 h-3.5 text-[#E0A43E] shrink-0" aria-hidden="true" />
                  </div>
                </button>
              );
            })}
          </div>
        </>
      )}
    </section>
  );
};
