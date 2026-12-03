import React, { useMemo, useState } from 'react';
import { BookOpen, ChevronDown, ChevronUp, Newspaper } from 'lucide-react';
import type {
  CharacterState,
  GameCatalog,
  HoloNetNewsCategory,
} from '../engine/types';
import {
  HOLONET_CATEGORY_LABELS,
  formatGalacticYear,
  formatTurnsAgoLabel,
  getHoloNetNewsHistory,
} from '../engine/engine';

interface HoloNetNewsFeedProps {
  state: CharacterState;
  catalog: GameCatalog;
  onOpenLoreInCodex?: (loreId: string) => void;
}

type DeskFilter = 'all' | HoloNetNewsCategory;

const DESK_FILTERS: Array<{ id: DeskFilter; label: string }> = [
  { id: 'all', label: 'All Desks' },
  { id: 'conflict', label: 'Conflict' },
  { id: 'politics', label: 'Politics' },
  { id: 'economy', label: 'Economy' },
  { id: 'underworld', label: 'Underworld' },
  { id: 'culture', label: 'Culture & Science' },
];

const CATEGORY_TEXT_ACCENT: Record<HoloNetNewsCategory, string> = {
  conflict: 'text-[#F87171]',
  politics: 'text-[#E0A43E]',
  economy: 'text-[#4EBA87]',
  underworld: 'text-[#C4B5FD]',
  culture: 'text-[#38BDF8]',
};

export const HoloNetNewsFeed: React.FC<HoloNetNewsFeedProps> = React.memo(({
  state,
  catalog,
  onOpenLoreInCodex,
}) => {
  const [deskFilter, setDeskFilter] = useState<DeskFilter>('all');
  const [showAllHistory, setShowAllHistory] = useState(false);

  const allPastTurnDispatches = useMemo(
    () => getHoloNetNewsHistory(state, catalog),
    [state, catalog]
  );

  const filteredDispatches = useMemo(() => {
    if (deskFilter === 'all') return allPastTurnDispatches;
    return allPastTurnDispatches.filter((item) => item.category === deskFilter);
  }, [allPastTurnDispatches, deskFilter]);

  const visibleDispatches = useMemo(
    () => (showAllHistory ? filteredDispatches : filteredDispatches.slice(0, 4)),
    [filteredDispatches, showAllHistory]
  );

  const hiddenCount = Math.max(0, filteredDispatches.length - visibleDispatches.length);

  return (
    <section
      data-testid="holonet-news-feed"
      aria-label="Holo-Net News"
      className="rounded-2xl border border-white/10 holo-glass text-[#E6EDF5] overflow-hidden"
    >
      {/* Header */}
      <div className="px-4 sm:px-5 py-3.5 border-b border-white/[0.08] bg-white/[0.02] flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <Newspaper className="w-5 h-5 text-[#56CCF2] shrink-0" aria-hidden="true" />
          <div className="min-w-0">
            <h3 className="text-sm font-semibold text-white">Holo-Net News</h3>
            <p className="text-xs text-[#9FB0C3]">
              Galactic dispatches &amp; random sector headlines recorded across previous turns
            </p>
          </div>
        </div>
        <span className="font-mono-tabular text-xs text-[#9FB0C3] whitespace-nowrap shrink-0">
          {filteredDispatches.length} Past-Turn {filteredDispatches.length === 1 ? 'Dispatch' : 'Dispatches'}
        </span>
      </div>

      {/* Desk Filter Controls */}
      <div
        role="tablist"
        aria-label="Filter Holo-Net News by desk"
        className="px-4 sm:px-5 py-2 border-b border-[#1E2937] bg-[#0B1017] flex items-center gap-1.5 overflow-x-auto"
      >
        {DESK_FILTERS.map((desk) => {
          const active = deskFilter === desk.id;
          return (
            <button
              key={desk.id}
              type="button"
              role="tab"
              aria-selected={active}
              data-testid={`holonet-filter-${desk.id}`}
              onClick={() => setDeskFilter(desk.id)}
              className={`min-h-[32px] rounded-md px-2.5 text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 ${
                active
                  ? 'bg-[#38BDF8] text-[#0B0F14]'
                  : 'border border-[#253142] bg-[#111720] text-[#94A3B8] hover:text-white'
              }`}
            >
              {desk.label}
            </button>
          );
        })}
      </div>

      {/* Past-Turn Headlines List */}
      <div className="divide-y divide-[#1E2937]">
        {visibleDispatches.length === 0 ? (
          <div className="px-4 sm:px-5 py-5 flex flex-wrap items-center justify-between gap-2 text-xs text-[#94A3B8]">
            <span>No past-turn dispatches filed under this desk yet.</span>
            {deskFilter !== 'all' && (
              <button
                type="button"
                onClick={() => setDeskFilter('all')}
                className="min-h-[32px] rounded-md border border-[#253142] bg-[#111720] px-3 text-xs font-semibold text-[#38BDF8] hover:text-white whitespace-nowrap shrink-0"
              >
                Show All Desks
              </button>
            )}
          </div>
        ) : (
          visibleDispatches.map((item) => {
            const turnsAgoLabel = formatTurnsAgoLabel(state.currentYear, item.year);
            const categoryLabel = HOLONET_CATEGORY_LABELS[item.category] ?? item.category;
            return (
              <article
                key={item.id}
                data-testid="holonet-news-item"
                data-news-year={item.year}
                data-news-category={item.category}
                className="px-4 sm:px-5 py-3 space-y-1"
              >
                <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 font-mono-tabular text-[11px] text-[#7B8BA0]">
                  <span className="text-[#CBD5E1] font-semibold">{turnsAgoLabel}</span>
                  <span aria-hidden="true">·</span>
                  <span>{formatGalacticYear(item.year)}</span>
                  <span aria-hidden="true">·</span>
                  <span className="text-[#E0A43E]">{item.planetName}</span>
                  <span aria-hidden="true">·</span>
                  <span>{item.bureau}</span>
                  <span aria-hidden="true">·</span>
                  <span className={`font-semibold ${CATEGORY_TEXT_ACCENT[item.category]}`}>
                    {categoryLabel}
                  </span>
                </div>

                <h4 className="text-sm font-semibold text-[#F1F5F9] leading-snug">
                  {item.headline}
                </h4>

                <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-2">
                  <p className="text-xs text-[#A5B4C6] leading-relaxed">
                    {item.summary}
                  </p>
                  {item.relatedLoreId && onOpenLoreInCodex && (
                    <button
                      type="button"
                      onClick={() => onOpenLoreInCodex(item.relatedLoreId!)}
                      className="inline-flex items-center gap-1 text-[11px] font-mono-tabular font-semibold text-[#4EA8DE] hover:text-white transition-colors whitespace-nowrap shrink-0"
                    >
                      <BookOpen className="w-3 h-3 shrink-0" aria-hidden="true" />
                      <span>Codex Dossier</span>
                    </button>
                  )}
                </div>
              </article>
            );
          })
        )}
      </div>

      {/* Archive Expansion Footer */}
      {filteredDispatches.length > 4 && (
        <div className="px-4 sm:px-5 py-2.5 border-t border-[#1E2937] bg-[#0B1017] flex items-center justify-between gap-2">
          <span className="font-mono-tabular text-[11px] text-[#7B8BA0]">
            Showing {visibleDispatches.length} of {filteredDispatches.length} past-turn headlines
          </span>
          <button
            type="button"
            data-testid="holonet-toggle-history"
            onClick={() => setShowAllHistory((v) => !v)}
            className="inline-flex items-center gap-1 min-h-[32px] rounded-md border border-[#253142] bg-[#111720] px-3 text-xs font-semibold text-[#CBD5E1] hover:border-[#38BDF8] hover:text-white transition-colors whitespace-nowrap shrink-0"
          >
            <span>
              {showAllHistory
                ? 'Show Recent Only'
                : `Show Earlier Dispatches (${hiddenCount})`}
            </span>
            {showAllHistory ? (
              <ChevronUp className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            )}
          </button>
        </div>
      )}
    </section>
  );
});
