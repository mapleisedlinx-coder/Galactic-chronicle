import React, { useEffect, useMemo, useState } from 'react';
import { ChevronDown, ChevronUp, Search, SlidersHorizontal, X } from 'lucide-react';
import type { CharacterState, GameCatalog } from '../engine/types';
import { getGlobalMenusState } from '../engine/collapsiblePrefs';
import { ensureGalacticExpansionState } from '../engine/galacticExpansion';
import { playDatapadTone } from '../engine/sound';
import {
  ALL_GAME_ACTION_IDS,
  ActionLauncherButton,
  GAME_ACTION_CATALOG,
  GAME_ACTION_CATEGORIES,
  type GameActionCategory,
  type GameActionId,
} from './ActionLauncherGrid';

export type GalacticHubActionId = GameActionId;

type HubFilterId = 'all' | GameActionCategory;

interface GalacticHubDrawerProps {
  open: boolean;
  state: CharacterState;
  catalog: GameCatalog;
  onSelectAction: (action: GalacticHubActionId) => void;
  onOpenSearch?: () => void;
  onOpenMenu?: () => void;
  onClose: () => void;
}

const DEFAULT_HUB_OPEN_CATEGORY: GameActionCategory = GAME_ACTION_CATEGORIES[0].id;

export const GalacticHubDrawer: React.FC<GalacticHubDrawerProps> = ({
  open,
  state,
  catalog,
  onSelectAction,
  onOpenSearch,
  onOpenMenu,
  onClose,
}) => {
  const [selectedCategory, setSelectedCategory] = useState<HubFilterId>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedCategories, setExpandedCategories] = useState<Record<string, boolean>>({
    [DEFAULT_HUB_OPEN_CATEGORY]: true,
  });
  const exp = useMemo(() => ensureGalacticExpansionState(state, catalog), [state, catalog]);

  useEffect(() => {
    if (open) {
      setSearchQuery('');
      const globalMode = getGlobalMenusState();
      if (globalMode === 'collapsed') {
        setExpandedCategories({});
      } else if (globalMode === 'open') {
        const allOpen: Record<string, boolean> = {};
        for (const cat of GAME_ACTION_CATEGORIES) allOpen[cat.id] = true;
        setExpandedCategories(allOpen);
      } else {
        setExpandedCategories({ [DEFAULT_HUB_OPEN_CATEGORY]: true });
      }
    }
  }, [open]);

  if (!open) return null;

  const trigger = (action: GalacticHubActionId) => {
    onClose();
    onSelectAction(action);
  };

  const normalizedQuery = searchQuery.trim().toLowerCase();
  const matchesQuery = (id: GameActionId) => {
    if (!normalizedQuery) return true;
    const meta = GAME_ACTION_CATALOG[id];
    return (
      meta.title.toLowerCase().includes(normalizedQuery) ||
      meta.hint.toLowerCase().includes(normalizedQuery) ||
      meta.keywords.toLowerCase().includes(normalizedQuery)
    );
  };

  const searchMatches = normalizedQuery ? ALL_GAME_ACTION_IDS.filter(matchesQuery) : [];

  const visibleCategories =
    selectedCategory === 'all'
      ? GAME_ACTION_CATEGORIES
      : GAME_ACTION_CATEGORIES.filter((cat) => cat.id === selectedCategory);

  const anyExpandedVisible = visibleCategories.some((cat) => Boolean(expandedCategories[cat.id]));
  const allExpandedVisible = visibleCategories.every((cat) => Boolean(expandedCategories[cat.id]));

  const toggleCategory = (catId: GameActionCategory) => {
    playDatapadTone('nav');
    setExpandedCategories((prev) => ({ ...prev, [catId]: !prev[catId] }));
  };

  const toggleExpandAllCategories = () => {
    playDatapadTone('nav');
    if (allExpandedVisible || anyExpandedVisible) {
      const next: Record<string, boolean> = { ...expandedCategories };
      for (const cat of visibleCategories) next[cat.id] = false;
      setExpandedCategories(next);
    } else {
      const next: Record<string, boolean> = { ...expandedCategories };
      for (const cat of visibleCategories) next[cat.id] = true;
      setExpandedCategories(next);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="All Actions Quick Menu"
      data-testid="galactic-hub-drawer"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#04070C]/85 sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-4xl max-h-[92dvh] flex flex-col rounded-t-3xl sm:rounded-2xl border border-white/12 holo-glass text-white overflow-hidden">
        {/* Mobile Grab Handle Affordance */}
        <div className="sm:hidden pt-2.5 pb-1 flex justify-center bg-[#0F1622]/70">
          <div className="w-10 h-1.5 rounded-full bg-[#334155]" aria-hidden="true" />
        </div>

        {/* Header */}
        <header className="shrink-0 border-b border-white/10 bg-[#0F1622]/80 px-4 py-3 sm:px-5 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="font-mono-tabular text-[11px] text-[#94A3B8] truncate">
              {state.name} · Gen {state.generation ?? exp.dynastyVault.generationNumber} ·{' '}
              {state.credits.toLocaleString()} cr
            </div>
            <h2 className="text-base sm:text-lg font-bold text-white truncate">
              Command Deck · All Actions
            </h2>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {!normalizedQuery && (
              <button
                type="button"
                data-testid="hub-expand-all-btn"
                onClick={toggleExpandAllCategories}
                className="min-h-[40px] px-2.5 rounded-lg border border-white/12 bg-[#101824] text-[11px] font-semibold text-[#CBD5E1] hover:text-white whitespace-nowrap"
              >
                {anyExpandedVisible ? 'Collapse All' : 'Expand All'}
              </button>
            )}
            <button
              type="button"
              data-testid="close-galactic-hub-btn"
              onClick={onClose}
              aria-label="Close All Actions Menu"
              className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-lg border border-[#243449] bg-[#101824] text-[#94A3B8] hover:text-white shrink-0"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </header>

        {/* Instant Filter Bar */}
        <div className="shrink-0 border-b border-white/10 bg-[#0D1520]/80 px-4 py-2.5 flex items-center gap-2">
          <Search className="w-4 h-4 text-[var(--theme-secondary,#4EA8DE)] shrink-0" aria-hidden="true" />
          <input
            type="text"
            data-testid="hub-search-input"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Instant filter: Forge, Exchange, Companions, Sabacc, Conquest..."
            className="flex-1 min-h-[38px] bg-transparent text-xs sm:text-sm text-white placeholder-[#64748B] outline-none"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="Clear filter"
              className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-lg text-[#94A3B8] hover:text-white"
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          )}
        </div>

        {/* Category Filter Strip */}
        <div
          role="tablist"
          aria-label="Filter actions by category"
          className="shrink-0 border-b border-white/10 bg-[#0D141F]/80 px-3 sm:px-5 py-2 flex items-center gap-1.5 overflow-x-auto no-scrollbar"
        >
          <button
            type="button"
            role="tab"
            aria-selected={selectedCategory === 'all'}
            data-testid="hub-filter-all"
            onClick={() => {
              playDatapadTone('nav');
              setSelectedCategory('all');
            }}
            className={`min-h-[40px] px-3 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
              selectedCategory === 'all'
                ? 'text-[#0B0F14] font-bold'
                : 'border border-white/10 bg-[#101824]/80 text-[#CBD5E1] hover:text-white'
            }`}
            style={
              selectedCategory === 'all'
                ? { backgroundColor: 'var(--theme-accent, #E0A43E)' }
                : undefined
            }
          >
            All ({ALL_GAME_ACTION_IDS.length})
          </button>
          {GAME_ACTION_CATEGORIES.map((cat) => {
            const count = ALL_GAME_ACTION_IDS.filter(
              (id) => GAME_ACTION_CATALOG[id].category === cat.id
            ).length;
            const active = selectedCategory === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                role="tab"
                aria-selected={active}
                data-testid={`hub-filter-${cat.id}`}
                onClick={() => {
                  playDatapadTone('nav');
                  setSelectedCategory(cat.id);
                  setExpandedCategories((prev) => ({ ...prev, [cat.id]: true }));
                }}
                className={`min-h-[40px] px-3 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                  active
                    ? 'text-[#0B0F14] font-bold'
                    : 'border border-white/10 bg-[#101824]/80 text-[#CBD5E1] hover:text-white'
                }`}
                style={
                  active ? { backgroundColor: 'var(--theme-accent, #E0A43E)' } : undefined
                }
              >
                {cat.shortLabel} ({count})
              </button>
            );
          })}
        </div>

        {/* Categorized & Filtered Action Buttons */}
        <div className="flex-1 min-h-0 max-h-[calc(92dvh-14.5rem)] overflow-y-auto overscroll-y-contain touch-pan-y p-4 sm:p-5 space-y-2.5">
          {normalizedQuery ? (
            <section className="space-y-2.5">
              <div className="flex items-baseline justify-between gap-2">
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#7DD3FC]">
                  Matching Actions
                </h3>
                <span className="font-mono-tabular text-[11px] text-[#64748B]">
                  {searchMatches.length} found
                </span>
              </div>
              {searchMatches.length === 0 ? (
                <div className="rounded-xl border border-[#1E2B3B] bg-[#0D141F] p-5 text-center text-xs text-[#94A3B8]">
                  No action matches &ldquo;{searchQuery}&rdquo;. Try clearing the filter or searching tabs via Search Everything.
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                  {searchMatches.map((actionId) => (
                    <ActionLauncherButton
                      key={actionId}
                      actionId={actionId}
                      state={state}
                      catalog={catalog}
                      onSelect={trigger}
                      testId={GAME_ACTION_CATALOG[actionId].drawerTestId}
                    />
                  ))}
                </div>
              )}
            </section>
          ) : (
            <>
              {visibleCategories.map((cat) => {
                const ids = ALL_GAME_ACTION_IDS.filter(
                  (id) => GAME_ACTION_CATALOG[id].category === cat.id
                );
                const isOpen = Boolean(expandedCategories[cat.id]);
                return (
                  <section
                    key={cat.id}
                    data-testid={`hub-category-section-${cat.id}`}
                    className="rounded-xl border border-white/10 bg-[#0D1520]/85 overflow-hidden"
                  >
                    <button
                      type="button"
                      aria-expanded={isOpen}
                      data-testid={`hub-category-toggle-${cat.id}`}
                      onClick={() => toggleCategory(cat.id)}
                      className="w-full min-h-[48px] px-3.5 py-2.5 flex items-center justify-between gap-3 text-left hover:bg-white/[0.03]"
                    >
                      <div className="min-w-0 flex items-baseline gap-2.5">
                        <h3 className={`text-xs font-bold uppercase tracking-wider truncate ${cat.accentClass}`}>
                          {cat.label}
                        </h3>
                        <span className="font-mono-tabular text-[11px] text-[#8FA0B5] shrink-0">
                          {ids.length} actions
                        </span>
                      </div>
                      <span
                        aria-hidden="true"
                        className="w-7 h-7 rounded-lg border border-white/10 bg-[#0A1019]/80 flex items-center justify-center text-[#9FB0C3] shrink-0"
                      >
                        {isOpen ? (
                          <ChevronUp className="w-3.5 h-3.5" />
                        ) : (
                          <ChevronDown className="w-3.5 h-3.5" />
                        )}
                      </span>
                    </button>
                    {isOpen && (
                      <div className="border-t border-white/[0.07] p-3 grid grid-cols-1 md:grid-cols-2 gap-2">
                        {ids.map((actionId) => (
                          <ActionLauncherButton
                            key={actionId}
                            actionId={actionId}
                            state={state}
                            catalog={catalog}
                            onSelect={trigger}
                            testId={GAME_ACTION_CATALOG[actionId].drawerTestId}
                          />
                        ))}
                      </div>
                    )}
                  </section>
                );
              })}
            </>
          )}
        </div>

        {/* Footer Utility Buttons */}
        {(onOpenSearch || onOpenMenu) && (
          <footer className="shrink-0 border-t border-[#1C2736] bg-[#0F1622] px-4 py-2.5 sm:px-5 flex items-center gap-2">
            {onOpenSearch && (
              <button
                type="button"
                onClick={() => {
                  playDatapadTone('nav');
                  onClose();
                  onOpenSearch();
                }}
                className="min-h-[44px] flex-1 rounded-lg border border-[#243449] bg-[#101824] hover:border-[#38BDF8] px-3 text-xs font-semibold text-[#CBD5E1] hover:text-white inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
              >
                <Search className="w-3.5 h-3.5 text-[#38BDF8] shrink-0" aria-hidden="true" />
                <span>Search Tabs &amp; Sub-Tabs</span>
              </button>
            )}
            {onOpenMenu && (
              <button
                type="button"
                onClick={() => {
                  playDatapadTone('nav');
                  onClose();
                  onOpenMenu();
                }}
                className="min-h-[44px] flex-1 rounded-lg border border-[#243449] bg-[#101824] hover:border-[#E0A43E] px-3 text-xs font-semibold text-[#CBD5E1] hover:text-white inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
              >
                <SlidersHorizontal className="w-3.5 h-3.5 text-[#E0A43E] shrink-0" aria-hidden="true" />
                <span>Save &amp; Settings</span>
              </button>
            )}
          </footer>
        )}
      </div>
    </div>
  );
};
