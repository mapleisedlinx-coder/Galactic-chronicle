import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Eye,
  EyeOff,
  Lock,
  Search,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import type { CharacterState, GameCatalog } from '../engine/types';
import { getLifeStageProfile } from '../engine/navigation';
import { playDatapadTone } from '../engine/sound';
import { useCollapsiblePreference } from '../hooks/useCollapsiblePreference';
import { CollapsibleSection } from './CollapsibleSection';
import {
  ALL_GAME_ACTION_IDS,
  GAME_ACTION_CATALOG,
  GAME_ACTION_CATEGORIES,
  getActionLockTag,
  type GameActionCategory,
  type GameActionId,
} from './ActionLauncherGrid';
import type { QuickJumpDestination } from './DatapadQuickJumpModal';

type CommandFilterId = 'all' | 'sections' | GameActionCategory;

interface TacticalCommandSheetProps {
  open: boolean;
  state: CharacterState;
  catalog: GameCatalog;
  destinations: QuickJumpDestination[];
  showAllUnlocked: boolean;
  onToggleShowAllUnlocked: () => void;
  onSelectAction: (actionId: GameActionId) => void;
  onOpenSystemMenu: () => void;
  onClose: () => void;
}

export const TacticalCommandSheet: React.FC<TacticalCommandSheetProps> = ({
  open,
  state,
  catalog,
  destinations,
  showAllUnlocked,
  onToggleShowAllUnlocked,
  onSelectAction,
  onOpenSystemMenu,
  onClose,
}) => {
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<CommandFilterId>('all');
  const [openAvailable, toggleAvailable] = useCollapsiblePreference('menu_cmd_available', true);
  const [openHubs, toggleHubs] = useCollapsiblePreference('menu_cmd_hubs', true);
  const [openLocked, toggleLocked] = useCollapsiblePreference('menu_cmd_locked', true);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const stageProfile = useMemo(
    () => getLifeStageProfile(state, showAllUnlocked),
    [state, showAllUnlocked]
  );

  useEffect(() => {
    if (open) {
      setQuery('');
      setFilter('all');
      window.setTimeout(() => {
        if (window.innerWidth >= 768) {
          inputRef.current?.focus();
        }
      }, 45);
    }
  }, [open]);

  const normalizedQuery = query.trim().toLowerCase();

  const { unlockedActions, lockedActions } = useMemo(() => {
    const unlocked: GameActionId[] = [];
    const locked: Array<{ id: GameActionId; lockTag: string }> = [];
    for (const id of ALL_GAME_ACTION_IDS) {
      const meta = GAME_ACTION_CATALOG[id];
      if (filter !== 'all' && filter !== 'sections' && meta.category !== filter) {
        continue;
      }
      if (normalizedQuery) {
        const hay = `${meta.title} ${meta.hint} ${meta.keywords}`.toLowerCase();
        if (!hay.includes(normalizedQuery)) continue;
      }
      const lockTag = getActionLockTag(id, state);
      if (lockTag) {
        locked.push({ id, lockTag });
      } else {
        unlocked.push(id);
      }
    }
    return { unlockedActions: unlocked, lockedActions: locked };
  }, [filter, normalizedQuery, state]);

  const matchingDestinations = useMemo(() => {
    if (filter !== 'all' && filter !== 'sections') return [];
    const visible = destinations.filter((d) => {
      if (
        d.actionId &&
        d.actionId in GAME_ACTION_CATALOG &&
        getActionLockTag(d.actionId as GameActionId, state) &&
        !showAllUnlocked &&
        !normalizedQuery
      ) {
        return false;
      }
      if (!normalizedQuery) return true;
      const hay = `${d.label} ${d.hint ?? ''} ${d.category} ${d.keywords}`.toLowerCase();
      return hay.includes(normalizedQuery);
    });
    if (!normalizedQuery && filter === 'all') {
      return visible.slice(0, 6);
    }
    return visible;
  }, [destinations, filter, normalizedQuery, showAllUnlocked, state]);

  if (!open) return null;

  const triggerAction = (actionId: GameActionId) => {
    playDatapadTone('nav');
    onClose();
    onSelectAction(actionId);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Tactical Command Sheet"
      data-testid="tactical-command-sheet"
      className="fixed inset-0 z-50 pt-safe-top flex items-end sm:items-center justify-center bg-black/80 sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-cinema-enter w-full sm:max-w-2xl max-h-[calc(100dvh-var(--safe-top,0px)-0.5rem)] sm:max-h-[90dvh] flex flex-col rounded-t-2xl sm:rounded-lg border border-white/[0.14] bg-[#0F1319] text-[#ECEFF4] overflow-hidden shadow-2xl">
        {/* Mobile drag affordance */}
        <div className="sm:hidden pt-2.5 pb-1 flex justify-center bg-[#0B0E12]">
          <div className="w-10 h-1 rounded-full bg-white/20" aria-hidden="true" />
        </div>

        {/* Sheet Header + Search Bar */}
        <div className="shrink-0 border-b border-white/[0.1] bg-[#0B0E12] px-4 py-3 space-y-2.5">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="font-mono-tabular text-[10px] text-[#D98A2B] tracking-[0.06em]">
                COMMAND SHEET · {stageProfile.label.toUpperCase()} · AGE {state.age}
              </div>
              <h2 className="font-display text-xl font-bold text-[#ECEFF4] truncate">
                Command Sheet
              </h2>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => {
                  playDatapadTone('nav');
                  onClose();
                  onOpenSystemMenu();
                }}
                className="min-h-[40px] px-2.5 rounded-md border border-white/[0.12] bg-[#11151B] text-xs font-semibold text-[#CBD5E1] inline-flex items-center gap-1.5 hover:border-[#D98A2B]"
              >
                <SlidersHorizontal className="w-3.5 h-3.5 text-[#D98A2B]" aria-hidden="true" />
                <span>System</span>
              </button>
              <button
                type="button"
                aria-label="Close Command Sheet"
                onClick={onClose}
                className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-md border border-white/[0.12] bg-[#11151B] text-[#96A3B3] hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Search Input */}
          <div className="flex items-center gap-2 rounded-md border border-white/[0.14] bg-[#090B0E] px-3">
            <Search className="w-4 h-4 text-[#6BA8D9] shrink-0" aria-hidden="true" />
            <input
              ref={inputRef}
              type="text"
              data-testid="command-sheet-search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search jobs, duels, Sabacc, Holomap, Forge, companions..."
              className="flex-1 min-h-[42px] bg-transparent text-sm text-[#ECEFF4] placeholder-[#64748B] outline-none"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                aria-label="Clear search"
                className="text-xs font-mono-tabular text-[#96A3B3] hover:text-white px-1"
              >
                Clear
              </button>
            )}
          </div>

          {/* Filter Strip + Upcoming Systems Preview Toggle */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="flex items-center gap-1 overflow-x-auto no-scrollbar py-0.5">
              {(
                [
                  { id: 'all', label: 'All' },
                  ...GAME_ACTION_CATEGORIES.map((c) => ({ id: c.id, label: c.shortLabel })),
                  { id: 'sections', label: 'Hubs' },
                ] as Array<{ id: CommandFilterId; label: string }>
              ).map((tab) => {
                const active = filter === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => {
                      playDatapadTone('nav');
                      setFilter(tab.id);
                    }}
                    className={`min-h-[36px] px-2.5 rounded-md text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                      active
                        ? 'bg-[#D98A2B] text-[#090B0E]'
                        : 'border border-white/[0.08] bg-[#11151B] text-[#96A3B3] hover:text-white'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              data-testid="toggle-upcoming-systems-btn"
              onClick={() => {
                playDatapadTone('nav');
                onToggleShowAllUnlocked();
              }}
              className={`min-h-[38px] px-2.5 rounded-md border text-[11px] font-semibold inline-flex items-center gap-1 whitespace-nowrap shrink-0 ${
                showAllUnlocked
                  ? 'border-[#6BA8D9] bg-[#6BA8D9]/15 text-[#BAE6FD]'
                  : 'border-white/[0.1] bg-[#11151B] text-[#96A3B3]'
              }`}
            >
              {showAllUnlocked ? (
                <Eye className="w-3.5 h-3.5" aria-hidden="true" />
              ) : (
                <EyeOff className="w-3.5 h-3.5" aria-hidden="true" />
              )}
              <span>{showAllUnlocked ? 'Sandbox: All Unlocked' : 'Ranked Gates: Auto'}</span>
            </button>
          </div>
        </div>

        {/* Scrollable Sheet Body */}
        <div className="flex-1 min-h-0 overflow-y-auto overscroll-y-contain touch-pan-y p-4 space-y-4">
          {stageProfile.nextUnlockSummary && !normalizedQuery && (
            <div className="rounded-md border border-white/[0.1] bg-[#141922] px-3 py-2 font-mono-tabular text-[11px] text-[#96A3B3]">
              <span className="text-[#D98A2B] font-semibold">NEXT UNLOCK · </span>
              {stageProfile.nextUnlockSummary}
            </div>
          )}

          {/* Available Stage-Ready Actions */}
          {filter !== 'sections' && unlockedActions.length > 0 && (
            <CollapsibleSection
              title="Available Actions"
              meta={`${unlockedActions.length} READY`}
              open={Boolean(normalizedQuery) || openAvailable}
              onToggle={toggleAvailable}
              compact
              testId="cmd-sheet-available-section"
            >
              <div className="p-2.5 grid grid-cols-1 sm:grid-cols-2 gap-2">
                {unlockedActions.map((actionId) => {
                  const meta = GAME_ACTION_CATALOG[actionId];
                  const Icon = meta.icon;
                  const liveStat = meta.getLiveStat(state, catalog);
                  return (
                    <button
                      key={actionId}
                      type="button"
                      data-testid={meta.drawerTestId}
                      onClick={() => triggerAction(actionId)}
                      className="min-h-[56px] text-left rounded-md border border-white/[0.1] bg-[#11151B] hover:border-[#D98A2B] hover:bg-[#171D26] px-3 py-2.5 flex items-center justify-between gap-2.5 transition-colors"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="w-8 h-8 rounded-md border border-white/[0.08] bg-[#090B0E] flex items-center justify-center shrink-0">
                          <Icon className={`w-4 h-4 ${meta.iconColorClass}`} aria-hidden="true" />
                        </span>
                        <div className="min-w-0">
                          <div className="text-sm font-semibold text-[#ECEFF4] truncate">
                            {meta.title}
                          </div>
                          <div className="text-[11px] text-[#96A3B3] truncate">
                            {liveStat ?? meta.hint}
                          </div>
                        </div>
                      </div>
                      <ArrowRight className="w-4 h-4 text-[#64748B] shrink-0" aria-hidden="true" />
                    </button>
                  );
                })}
              </div>
            </CollapsibleSection>
          )}

          {/* Direct Hub Jumps */}
          {matchingDestinations.length > 0 && (
            <CollapsibleSection
              title="Direct Hub Sections"
              meta={String(matchingDestinations.length)}
              metaAccentClass="text-[#6BA8D9]"
              open={Boolean(normalizedQuery) || openHubs}
              onToggle={toggleHubs}
              compact
              testId="cmd-sheet-hubs-section"
            >
              <div className="divide-y divide-white/[0.07] bg-[#11151B]">
                {matchingDestinations.map((dest) => (
                  <button
                    key={dest.id}
                    type="button"
                    data-testid={`quick-jump-item-${dest.id}`}
                    onClick={() => {
                      playDatapadTone('nav');
                      onClose();
                      dest.action();
                    }}
                    className="w-full min-h-[52px] px-3.5 py-2.5 flex items-center justify-between gap-3 text-left hover:bg-[#171D26] transition-colors"
                  >
                    <div className="min-w-0">
                      <div className="flex items-baseline gap-2">
                        <span className="text-sm font-semibold text-[#ECEFF4] truncate">
                          {dest.label}
                        </span>
                        <span className="font-mono-tabular text-[10px] text-[#6BA8D9] shrink-0">
                          {dest.category}
                        </span>
                      </div>
                      {dest.hint && (
                        <div className="text-[11px] text-[#96A3B3] truncate">{dest.hint}</div>
                      )}
                    </div>
                    <ArrowRight className="w-4 h-4 text-[#D98A2B] shrink-0" aria-hidden="true" />
                  </button>
                ))}
              </div>
            </CollapsibleSection>
          )}

          {/* Locked / Upcoming Actions (only shown when explicitly toggled or actively searched) */}
          {filter !== 'sections' &&
            lockedActions.length > 0 &&
            (showAllUnlocked || Boolean(normalizedQuery)) && (
              <CollapsibleSection
                title="Upcoming / Locked by Stage"
                meta={String(lockedActions.length)}
                metaAccentClass="text-[#64748B]"
                open={Boolean(normalizedQuery) || openLocked}
                onToggle={toggleLocked}
                compact
                testId="cmd-sheet-locked-section"
              >
                <div className="p-2.5 grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {lockedActions.map(({ id, lockTag }) => {
                    const meta = GAME_ACTION_CATALOG[id];
                    return (
                      <button
                        key={id}
                        type="button"
                        onClick={() => triggerAction(id)}
                        className="min-h-[50px] text-left rounded-md border border-white/[0.06] bg-[#0B0E12] px-3 py-2 flex items-center justify-between gap-2 opacity-70 hover:opacity-100"
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-[#CBD5E1] truncate">
                            {meta.title}
                          </div>
                          <div className="font-mono-tabular text-[10px] text-[#96A3B3]">
                            {lockTag}
                          </div>
                        </div>
                        <Lock className="w-3.5 h-3.5 text-[#64748B] shrink-0" aria-hidden="true" />
                      </button>
                    );
                  })}
                </div>
              </CollapsibleSection>
            )}

          {unlockedActions.length === 0 &&
            matchingDestinations.length === 0 &&
            (!showAllUnlocked || lockedActions.length === 0) && (
              <div className="py-10 text-center space-y-2">
                <div className="text-sm font-semibold text-[#CBD5E1]">
                  No matching commands for &ldquo;{query}&rdquo;
                </div>
                <p className="text-xs text-[#96A3B3]">
                  Try searching for Career, Map, Sabacc, Forge, Youth, or Relationships.
                </p>
              </div>
            )}
        </div>
      </div>
    </div>
  );
};
