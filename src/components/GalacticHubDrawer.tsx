import React, { useMemo, useState } from 'react';
import { Search, SlidersHorizontal, X } from 'lucide-react';
import type { CharacterState, GameCatalog } from '../engine/types';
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

interface GalacticHubDrawerProps {
  open: boolean;
  state: CharacterState;
  catalog: GameCatalog;
  onSelectAction: (action: GalacticHubActionId) => void;
  onOpenSearch?: () => void;
  onOpenMenu?: () => void;
  onClose: () => void;
}

export const GalacticHubDrawer: React.FC<GalacticHubDrawerProps> = ({
  open,
  state,
  catalog,
  onSelectAction,
  onOpenSearch,
  onOpenMenu,
  onClose,
}) => {
  const [selectedCategory, setSelectedCategory] = useState<'all' | GameActionCategory>('all');
  const exp = useMemo(() => ensureGalacticExpansionState(state, catalog), [state, catalog]);

  if (!open) return null;

  const trigger = (action: GalacticHubActionId) => {
    onClose();
    onSelectAction(action);
  };

  const visibleCategories =
    selectedCategory === 'all'
      ? GAME_ACTION_CATEGORIES
      : GAME_ACTION_CATEGORIES.filter((cat) => cat.id === selectedCategory);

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
      <div className="w-full max-w-4xl max-h-[92dvh] flex flex-col rounded-t-3xl sm:rounded-2xl border border-[#243449] bg-[#0B111A] text-white overflow-hidden">
        {/* Mobile Grab Handle Affordance */}
        <div className="sm:hidden pt-2.5 pb-1 flex justify-center bg-[#0F1622]">
          <div className="w-10 h-1.5 rounded-full bg-[#334155]" aria-hidden="true" />
        </div>

        {/* Header */}
        <header className="shrink-0 border-b border-[#1C2736] bg-[#0F1622] px-4 py-3 sm:px-5 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="font-mono-tabular text-[11px] text-[#94A3B8] truncate">
              {state.name} · Gen {state.generation ?? exp.dynastyVault.generationNumber} ·{' '}
              {state.credits.toLocaleString()} cr
            </div>
            <h2 className="text-base sm:text-lg font-bold text-white truncate">
              All Actions Quick Menu
            </h2>
            <p className="text-xs text-[#8FA0B5] truncate">
              Every major activity, battle, ship tool, and legacy option in plain English
            </p>
          </div>
          <button
            type="button"
            data-testid="close-galactic-hub-btn"
            onClick={onClose}
            aria-label="Close All Actions Menu"
            className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-lg border border-[#243449] bg-[#101824] text-[#94A3B8] hover:text-white shrink-0"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </header>

        {/* Category Filter Strip */}
        <div
          role="tablist"
          aria-label="Filter actions by category"
          className="shrink-0 border-b border-[#1C2736] bg-[#0D141F] px-3 sm:px-5 py-2 flex items-center gap-1.5 overflow-x-auto"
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
                ? 'bg-[#E0A43E] text-[#0B0F14] font-bold'
                : 'border border-[#243449] bg-[#101824] text-[#CBD5E1] hover:text-white'
            }`}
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
                }}
                className={`min-h-[40px] px-3 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                  active
                    ? 'bg-[#E0A43E] text-[#0B0F14] font-bold'
                    : 'border border-[#243449] bg-[#101824] text-[#CBD5E1] hover:text-white'
                }`}
              >
                {cat.shortLabel} ({count})
              </button>
            );
          })}
        </div>

        {/* Categorized Plain-English Action Buttons */}
        <div className="flex-1 min-h-0 max-h-[calc(92dvh-12rem)] overflow-y-auto overscroll-y-contain touch-pan-y p-4 sm:p-5 space-y-5">
          {visibleCategories.map((cat) => {
            const ids = ALL_GAME_ACTION_IDS.filter(
              (id) => GAME_ACTION_CATALOG[id].category === cat.id
            );
            return (
              <section key={cat.id} className="space-y-2.5">
                <div className="flex items-baseline justify-between gap-2">
                  <h3 className={`text-xs font-bold uppercase tracking-wider ${cat.accentClass}`}>
                    {cat.label}
                  </h3>
                  <span className="font-mono-tabular text-[11px] text-[#64748B]">
                    {ids.length} actions
                  </span>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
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
              </section>
            );
          })}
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
                <span>Search Everything</span>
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
