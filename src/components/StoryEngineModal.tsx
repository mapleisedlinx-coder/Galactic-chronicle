import React, { useMemo, useState } from 'react';
import {
  Award,
  BookOpen,
  Flame,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import type {
  CharacterState,
  GameCatalog,
  HallOfLegendsEntry,
  LivingMemoryKind,
} from '../engine/types';
import {
  ensureStoryEngineState,
  formatGalacticYear,
  getLegacyScore,
  loadHallOfLegends,
  recordCharacterToHallOfLegends,
  removeHallOfLegendsEntry,
  toggleHallOfLegendsCameo,
} from '../engine/engine';
import type { ExpansionCommitFn } from './ExpansionPanels';
import { SheetGrabHandle } from './UnifiedSheetModal';
import { playDatapadTone } from '../engine/sound';

export type StoryEngineModalTab = 'memories' | 'scars' | 'legends';

interface StoryEngineModalProps {
  open: boolean;
  state: CharacterState;
  catalog: GameCatalog;
  initialTab?: StoryEngineModalTab;
  onCommitState?: ExpansionCommitFn;
  onClose: () => void;
  breadcrumbBar?: React.ReactNode;
}

const MODAL_TABS: Array<{
  id: StoryEngineModalTab;
  label: string;
  Icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'memories', label: 'Living Memories', Icon: BookOpen },
  { id: 'scars', label: 'Battle Scars & Marks', Icon: Flame },
  { id: 'legends', label: 'Hall of Legends', Icon: Award },
];

const MEMORY_FILTERS: Array<{ id: 'all' | LivingMemoryKind; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'triumph', label: 'Triumphs' },
  { id: 'bond', label: 'Bonds' },
  { id: 'betrayal', label: 'Betrayals' },
  { id: 'loss', label: 'Losses' },
  { id: 'scar', label: 'Scars' },
];

export const StoryEngineModal: React.FC<StoryEngineModalProps> = ({
  open,
  state,
  catalog,
  initialTab = 'memories',
  onClose,
  breadcrumbBar,
}) => {
  const [activeTab, setActiveTab] = useState<StoryEngineModalTab>(initialTab);
  const [memoryFilter, setMemoryFilter] = useState<'all' | LivingMemoryKind>('all');
  const [legends, setLegends] = useState<HallOfLegendsEntry[]>(() => loadHallOfLegends());
  const [localNotice, setLocalNotice] = useState<string | null>(null);

  React.useEffect(() => {
    if (open) {
      setActiveTab(initialTab);
      setLegends(loadHallOfLegends());
      setLocalNotice(null);
    }
  }, [open, initialTab]);

  const se = useMemo(() => ensureStoryEngineState(state), [state]);

  const filteredMemories = useMemo(() => {
    if (memoryFilter === 'all') return se.memories;
    return se.memories.filter((m) => m.kind === memoryFilter);
  }, [se.memories, memoryFilter]);

  if (!open) return null;

  const handleArchiveCurrentLegend = () => {
    const score = getLegacyScore(state, catalog);
    const archived = recordCharacterToHallOfLegends(state, catalog, score);
    setLegends(loadHallOfLegends());
    playDatapadTone('promote');
    setLocalNotice(
      `Archived ${archived.name} into the Galactic Hall of Legends (${score.toLocaleString()} pts). Future runs can encounter their legacy.`
    );
  };

  const handleToggleCameo = (entryId: string) => {
    const next = toggleHallOfLegendsCameo(entryId);
    setLegends(next);
    playDatapadTone('nav');
  };

  const handleRemoveLegend = (entryId: string) => {
    const next = removeHallOfLegendsEntry(entryId);
    setLegends(next);
    playDatapadTone('alert');
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="story-engine-modal-title"
      data-testid="story-engine-modal"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#04070D]/82 backdrop-blur-md sm:p-4"
    >
      <div className="datapad-sheet-card w-full max-w-4xl max-h-[92dvh] flex flex-col overflow-hidden rounded-t-3xl sm:rounded-2xl border border-[#2A3B52] bg-[#0B111A] text-[#E6EDF5] shadow-2xl pb-safe-bottom">
        <SheetGrabHandle className="bg-[#0E1622]" onDismiss={onClose} />
        {breadcrumbBar}
        {/* Header */}
        <div className="shrink-0 flex items-center justify-between gap-3 border-b border-[#1E2B3D] bg-[#0E1622] px-4 py-3.5 sm:px-5">
          <div className="min-w-0 space-y-0.5">
            <div className="font-mono-tabular text-[11px] font-semibold text-[#E0A43E] truncate">
              {se.memories.length} Memories · {se.scars.length} Battle Scars · {legends.length} Legends
            </div>
            <h2
              id="story-engine-modal-title"
              className="font-display text-xl sm:text-2xl font-bold tracking-wide text-white truncate"
            >
              Chronicle Archive &amp; Hall of Legends
            </h2>
          </div>
          <button
            type="button"
            aria-label="Close Chronicle Archive"
            onClick={onClose}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg border border-[#253447] bg-[#131E2C] text-[#94A3B8] hover:border-[#E0A43E] hover:text-white shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tabs */}
        <div
          role="tablist"
          aria-label="Chronicle Archive sections"
          className="shrink-0 flex items-center gap-1.5 overflow-x-auto border-b border-[#1A2535] bg-[#090E16] px-4 py-2 no-scrollbar"
        >
          {MODAL_TABS.map(({ id, label, Icon }) => {
            const active = activeTab === id;
            const count =
              id === 'memories'
                ? se.memories.length
                : id === 'scars'
                  ? se.scars.length
                  : legends.length;
            return (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={active}
                data-testid={`story-engine-tab-${id}`}
                onClick={() => {
                  playDatapadTone('nav');
                  setActiveTab(id);
                }}
                className={`min-h-[40px] inline-flex items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'border-[#E0A43E] bg-[#1C1A12] text-[#F4D18C]'
                    : 'border-[#1E2B3D] bg-[#0F1723] text-[#94A3B8] hover:border-[#344861] hover:text-white'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>{label}</span>
                {count > 0 && (
                  <span className="font-mono-tabular text-[11px] opacity-80">({count})</span>
                )}
              </button>
            );
          })}
        </div>

        {/* Body */}
        <div className="flex-1 min-h-0 overflow-y-auto overscroll-y-contain touch-pan-y p-4 sm:p-5 space-y-4">
          {localNotice && (
            <div
              data-testid="story-engine-notice"
              className="rounded-xl border border-[#2B435E] bg-[#0F1D2C] px-3.5 py-2.5 text-xs text-[#CFE6FA] leading-relaxed"
            >
              {localNotice}
            </div>
          )}

          {/* TAB 1: LIVING MEMORIES & CONSEQUENCE RIPPLES */}
          {activeTab === 'memories' && (
            <div className="space-y-5">
              {se.pendingRipples.length > 0 && (
                <section className="space-y-2">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <h3 className="text-sm font-bold text-white inline-flex items-center gap-1.5">
                      <Sparkles className="w-4 h-4 text-[#E0A43E]" aria-hidden="true" />
                      <span>Pending Consequence Ripples ({se.pendingRipples.length})</span>
                    </h3>
                    <span className="font-mono-tabular text-[11px] text-[#94A3B8]">
                      Major decisions echo years later
                    </span>
                  </div>
                  <div className="space-y-2">
                    {se.pendingRipples.map((ripple) => {
                      const yearsLeft = Math.max(1, ripple.triggerYear - state.currentYear);
                      return (
                        <div
                          key={ripple.id}
                          className="rounded-xl border border-[#1E2B3D] bg-[#0D1520] px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2"
                        >
                          <div className="min-w-0">
                            <div className="text-xs font-semibold text-white">{ripple.title}</div>
                            <div className="text-[11px] text-[#94A3B8]">
                              Origin: {ripple.originTitle}
                            </div>
                          </div>
                          <span className="font-mono-tabular text-[11px] text-[#F4D18C] whitespace-nowrap">
                            ~{yearsLeft} yr{yearsLeft === 1 ? '' : 's'} ({formatGalacticYear(ripple.triggerYear)})
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </section>
              )}

              <section className="space-y-2.5">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h3 className="text-sm font-bold text-white">
                    Living Memory Graph ({se.memories.length})
                  </h3>
                  <span className="font-mono-tabular text-[11px] text-[#94A3B8]">
                    Future events recall these people, worlds &amp; years
                  </span>
                </div>

                <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
                  {MEMORY_FILTERS.map((f) => {
                    const active = memoryFilter === f.id;
                    return (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => setMemoryFilter(f.id)}
                        className={`min-h-[34px] rounded-lg border px-2.5 text-[11px] font-semibold whitespace-nowrap shrink-0 ${
                          active
                            ? 'border-[#E0A43E] bg-[#1D1810] text-[#F4D18C]'
                            : 'border-[#1E2B3D] bg-[#0D1520] text-[#94A3B8] hover:text-white'
                        }`}
                      >
                        {f.label}
                      </button>
                    );
                  })}
                </div>

                <div className="space-y-2">
                  {filteredMemories.length === 0 ? (
                    <div className="rounded-xl border border-[#1E2B3D] bg-[#0D1520] p-4 text-xs text-[#94A3B8]">
                      No memories recorded in this category yet. Major milestones, duels, promotions, and turning points will be archived here.
                    </div>
                  ) : (
                    filteredMemories.slice(0, 24).map((mem) => (
                      <div
                        key={mem.id}
                        className="rounded-xl border border-[#1E2B3D] bg-[#0D1520] p-3 space-y-1"
                      >
                        <div className="flex flex-wrap items-baseline justify-between gap-2">
                          <span className="text-xs font-bold text-white">{mem.title}</span>
                          <span className="font-mono-tabular text-[11px] text-[#94A3B8]">
                            {formatGalacticYear(mem.year)} · Age {mem.age} · {mem.planetName}
                            {mem.callbackUsedCount > 0 ? ` · Referenced ${mem.callbackUsedCount}x` : ''}
                          </span>
                        </div>
                        <p className="text-xs text-[#A8B7C9] leading-snug">{mem.summary}</p>
                      </div>
                    ))
                  )}
                </div>
              </section>
            </div>
          )}

          {/* TAB 2: BATTLE SCARS & REPUTATION MARKS */}
          {activeTab === 'scars' && (
            <div className="space-y-3">
              <div className="space-y-0.5">
                <h3 className="text-sm font-bold text-white">
                  Battle Scars &amp; Reputation Marks ({se.scars.length})
                </h3>
                <p className="text-xs text-[#94A3B8]">
                  Close brushes with death, lightsaber duels, and infamous deeds leave lasting scars and marks recognized across the galaxy.
                </p>
              </div>
              {se.scars.length === 0 ? (
                <div className="rounded-xl border border-[#1E2B3D] bg-[#0D1520] p-4 text-xs text-[#94A3B8]">
                  No permanent scars or galactic marks yet. Survive high-stakes duels, underworld heat, or battlefield crises to earn lasting marks.
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                  {se.scars.map((scar) => (
                    <div
                      key={scar.id}
                      className="rounded-xl border border-[#352630] bg-[#161119] p-3.5 space-y-1"
                    >
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="text-xs font-bold text-[#F4D18C]">{scar.name}</span>
                        <span className="font-mono-tabular text-[11px] text-[#94A3B8]">
                          {formatGalacticYear(scar.acquiredYear)} · {scar.planetName}
                        </span>
                      </div>
                      <p className="text-xs text-[#CBD5E1] leading-snug">{scar.originNote}</p>
                      <div className="font-mono-tabular text-[11px] text-[#94A3B8]">
                        {scar.kind === 'physical_scar' ? 'Physical Scar' : 'Reputation Mark'}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* TAB 3: HALL OF LEGENDS */}
          {activeTab === 'legends' && (
            <div className="space-y-4">
              <div className="rounded-xl border border-[#243449] bg-[#0E1622] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-0.5">
                  <h3 className="text-sm font-bold text-white">Galactic Hall of Legends</h3>
                  <p className="text-xs text-[#94A3B8]">
                    Completed lives (and archived heroes) persist across playthroughs. Legends with Cameos enabled can surface in future runs through Holocron relics, cantina ballads, and historical echoes.
                  </p>
                </div>
                <button
                  type="button"
                  data-testid="archive-current-legend-btn"
                  onClick={handleArchiveCurrentLegend}
                  className="min-h-[44px] rounded-lg bg-[#E0A43E] px-4 text-xs font-bold text-[#0B0F14] hover:bg-[#EBBA61] whitespace-nowrap shrink-0"
                >
                  Archive Current Legend
                </button>
              </div>

              {legends.length === 0 ? (
                <div className="rounded-xl border border-[#1E2B3D] bg-[#0D1520] p-4 text-xs text-[#94A3B8]">
                  No legends archived yet. Finish a life, pass the torch to an heir, or click Archive Current Legend above to seed cross-run cameos.
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {legends.map((entry) => (
                    <div
                      key={entry.id}
                      data-testid={`legend-card-${entry.id}`}
                      className="rounded-xl border border-[#243449] bg-[#0E1622] p-3.5 space-y-2.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="text-sm font-bold text-white truncate">{entry.name}</div>
                          <div className="font-mono-tabular text-[11px] text-[#E0A43E]">
                            {entry.finalTitle} · {entry.legacyScore.toLocaleString()} pts
                          </div>
                        </div>
                        <button
                          type="button"
                          aria-label={`Remove ${entry.name} from Hall of Legends`}
                          onClick={() => handleRemoveLegend(entry.id)}
                          className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg border border-[#3B262B] bg-[#1C1216] text-[#F4A6A6] hover:border-[#F87171] shrink-0"
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      </div>

                      <div className="font-mono-tabular text-[11px] text-[#94A3B8]">
                        {entry.speciesName} · {entry.eraLabel} ({formatGalacticYear(entry.archivedYear)}) · {entry.signatureTrait}
                      </div>
                      <p className="text-xs text-[#CBD5E1] leading-snug">{entry.notableDeed}</p>

                      <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#1A2637]">
                        <span className="font-mono-tabular text-[11px] text-[#8FA0B5]">
                          Cameos Triggered: {entry.cameoCount}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleToggleCameo(entry.id)}
                          className={`min-h-[36px] rounded-lg border px-3 text-[11px] font-semibold whitespace-nowrap ${
                            entry.cameosEnabled
                              ? 'border-[#2B664E] bg-[#10241C] text-[#9BEBC5]'
                              : 'border-[#2A3748] bg-[#111924] text-[#94A3B8]'
                          }`}
                        >
                          {entry.cameosEnabled ? 'Cameos Enabled' : 'Cameos Paused'}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
