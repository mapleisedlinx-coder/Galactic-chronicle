import { RegionalCauseArchive, RegionalCauseCard } from './RegionalCauseCard';
import React, { useMemo, useState } from 'react';
import { BookOpen, ChevronDown, ChevronUp, GitBranch, Newspaper, Radio, Volume2, VolumeX } from 'lucide-react';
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
import {
  isAmbienceEnabled,
  playDatapadTone,
  setAmbienceEnabled,
} from '../engine/sound';
import { useCollapsiblePreference } from '../hooks/useCollapsiblePreference';

interface HoloNetNewsFeedProps {
  state: CharacterState;
  catalog: GameCatalog;
  onOpenLoreInCodex?: (loreId: string) => void;
  open?: boolean;
  onToggle?: () => void;
  defaultOpen?: boolean;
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
  open: controlledOpen,
  onToggle,
  defaultOpen = false,
}) => {
  const [localOpen, toggleLocalOpen] = useCollapsiblePreference('story_holonet_news', defaultOpen);
  const [deskFilter, setDeskFilter] = useState<DeskFilter>('all');
  const [showAllHistory, setShowAllHistory] = useState(false);
  const [ambienceOn, setAmbienceOn] = useState<boolean>(() => isAmbienceEnabled());
  const isOpen = controlledOpen ?? localOpen;
  const handleToggle = () => {
    playDatapadTone('nav');
    if (onToggle) onToggle();
    else toggleLocalOpen();
  };

  const eraBroadcastNetwork = useMemo(() => {
    switch (state.eraId) {
      case 'high_republic':
        return { name: 'Starlight Beacon Wire', toneClass: 'text-[#FDE68A]' };
      case 'reign_of_empire':
      case 'age_of_rebellion':
        return { name: 'Imperial COMPNOR / Rebel Intercept', toneClass: 'text-[#FCA5A5]' };
      case 'clone_wars':
        return { name: 'Republic HoloNet Frontline', toneClass: 'text-[#7DD3FC]' };
      case 'new_republic':
        return { name: 'New Republic NewsNet', toneClass: 'text-[#6EE7B7]' };
      default:
        return { name: 'Galactic Subspace Relay', toneClass: 'text-[#56CCF2]' };
    }
  }, [state.eraId]);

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
  const divergences = state.canonDivergences ?? [];

  return (
    <section
      data-testid="holonet-news-feed"
      data-collapsed={isOpen ? 'false' : 'true'}
      aria-label="Holo-Net News"
      className="rounded-2xl border border-white/10 holo-glass text-[#E6EDF5] overflow-hidden"
    >
      {/* Collapsible Header */}
      <button
        type="button"
        aria-expanded={isOpen}
        onClick={handleToggle}
        className="w-full datapad-collapsible-header flex items-center justify-between gap-3 text-left transition-colors hover:bg-white/[0.03] focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--theme-accent,#E0A43E)]"
      >
        <div className="min-w-0 flex-1 space-y-0.5">
          <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
            <h3 className="font-display text-lg sm:text-xl font-bold tracking-wide text-white inline-flex items-center gap-2 min-w-0">
              <Newspaper className="w-5 h-5 text-[#56CCF2] shrink-0" aria-hidden="true" />
              <span className="truncate">Holo-Net News</span>
            </h3>
            <span className="font-mono-tabular text-[11px] sm:text-xs font-semibold text-[#56CCF2] whitespace-nowrap shrink-0">
              {filteredDispatches.length} {filteredDispatches.length === 1 ? 'Dispatch' : 'Dispatches'}
            </span>
          </div>
          <p className="text-xs text-[#9FB0C3] truncate">
            <span className={`font-mono-tabular font-semibold uppercase ${eraBroadcastNetwork.toneClass}`}>
              {eraBroadcastNetwork.name}
            </span>{' '}
            · Era broadcasts &amp; galactic dispatches
          </p>
        </div>
        <span
          aria-hidden="true"
          className="w-8 h-8 rounded-lg border border-white/10 bg-[#0A1019]/80 flex items-center justify-center text-[#9FB0C3] shrink-0"
        >
          {isOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
        </span>
      </button>

      {isOpen && (
      <div className="border-t border-white/[0.07]">
      <div className="px-4 sm:px-5 py-2 border-b border-white/[0.06] bg-white/[0.02] flex items-center justify-between gap-2">
        <span className="font-mono-tabular text-[11px] text-[#9FB0C3]">
          Subspace Receiver Audio
        </span>
        <button
          type="button"
          data-testid="holonet-ambience-toggle"
          aria-pressed={ambienceOn}
          onClick={() => {
            const next = !ambienceOn;
            setAmbienceEnabled(next);
            setAmbienceOn(next);
            playDatapadTone(next ? 'holonet' : 'nav');
          }}
          className={`min-h-[34px] inline-flex items-center gap-1.5 rounded-lg border px-2.5 text-[11px] font-semibold transition-colors whitespace-nowrap ${
            ambienceOn
              ? 'border-[#38BDF8]/60 bg-[#0D2336] text-[#7DD3FC]'
              : 'border-[#253142] bg-[#111720] text-[#94A3B8] hover:text-white'
          }`}
        >
          {ambienceOn ? <Volume2 className="w-3.5 h-3.5" aria-hidden="true" /> : <VolumeX className="w-3.5 h-3.5" aria-hidden="true" />}
          <span>{ambienceOn ? 'Ambience On' : 'Ambience'}</span>
        </button>
      </div>

      <div className="px-4 sm:px-5"><RegionalCauseCard state={state} catalog={catalog} planetId={state.currentPlanetId} compact pid="holonet-regional-cause"/><RegionalCauseArchive state={state} catalog={catalog} pid="holonet-regional-ledger"/></div>
      {divergences.length > 0 && (
        <div
          data-testid="holonet-canon-divergence-banner"
          className="px-4 sm:px-5 py-2 border-b border-[#38BDF8]/25 bg-[#0A1929] flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#BAE6FD]"
        >
          <span className="inline-flex items-center gap-1.5 font-semibold">
            <GitBranch className="w-3.5 h-3.5 text-[#38BDF8] shrink-0" aria-hidden="true" />
            <span>Divergent Timeline Active: {divergences.map((d) => d.shortLabel).join(' · ')}</span>
          </span>
          <span className="inline-flex items-center gap-1 font-mono-tabular text-[10px] text-[#7DD3FC]">
            <Radio className="w-3 h-3" aria-hidden="true" />
            Live Rewrite
          </span>
        </div>
      )}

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
      </div>
      )}
    </section>
  );
});
