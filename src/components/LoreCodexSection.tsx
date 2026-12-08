import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { BookOpen, ChevronDown, ChevronUp, Compass, Search, Sparkles } from 'lucide-react';
import type { CharacterState, GameCatalog, LoreCategory, LoreEntry } from '../engine/types';
import { filterLoreEntries, isLoreRelevantToCharacter } from '../engine/engine';
import { buildCodexAtlasSnapshot } from '../engine/codexAtlas';
import { CollapsibleSection } from './CollapsibleSection';
import { LoreCodexPlanetMap } from './LoreCodexPlanetMap';

interface LoreCodexSectionProps {
  state: CharacterState;
  catalog: GameCatalog;
  defaultOpen?: boolean;
  open?: boolean;
  onToggle?: () => void;
  focusedLoreId?: string | null;
  focusSignal?: number;
  onTravelPlanet?: (planetId: string) => void;
}

const CATEGORY_LABELS: Array<{ id: 'relevant' | 'all' | LoreCategory; label: string }> = [
  { id: 'relevant', label: 'Your Story' },
  { id: 'all', label: 'All Archives' },
  { id: 'eras', label: 'Eras' },
  { id: 'battles_legends', label: 'Battles & Legends' },
  { id: 'factions', label: 'Factions' },
  { id: 'worlds', label: 'Worlds' },
  { id: 'force_traditions', label: 'The Force' },
  { id: 'species_tech', label: 'Species & Tech' },
  { id: 'galactic_society', label: 'Society' },
  { id: 'underworld', label: 'Underworld' },
];

const CATEGORY_SHORT_NAME: Record<LoreCategory, string> = {
  eras: 'Era History',
  battles_legends: 'Battles & Legends',
  factions: 'Faction Doctrine',
  worlds: 'Planetary Atlas',
  force_traditions: 'Force Lore',
  species_tech: 'Species & Tech',
  galactic_society: 'Galactic Society',
  underworld: 'Underworld',
};

export const LoreCodexSection: React.FC<LoreCodexSectionProps> = ({
  state,
  catalog,
  defaultOpen = false,
  open: controlledOpen,
  onToggle: controlledToggle,
  focusedLoreId = null,
  focusSignal = 0,
  onTravelPlanet,
}) => {
  const [internalOpen, setInternalOpen] = useState(defaultOpen);
  const [category, setCategory] = useState<'relevant' | 'all' | LoreCategory>('relevant');
  const [query, setQuery] = useState('');
  const [expandedEntryIds, setExpandedEntryIds] = useState<Record<string, boolean>>({});
  const [selectedAtlasPlanetId, setSelectedAtlasPlanetId] = useState<string | null>(null);

  const isOpen = controlledOpen ?? internalOpen;
  const handleToggle = controlledToggle ?? (() => setInternalOpen((v) => !v));

  const totalEntries = catalog.lore?.length ?? 0;

  const atlasLookup = useMemo(
    () => buildCodexAtlasSnapshot(state, catalog).recordByPlanetId,
    [state, catalog]
  );

  const openAndScrollToLoreEntry = useCallback(
    (loreId: string) => {
      setQuery('');
      const relevantMatches = filterLoreEntries(catalog, {
        category: 'relevant',
        state,
      });
      const inRelevant = relevantMatches.some((entry) => entry.id === loreId);
      setCategory((prev) => {
        if (prev === 'worlds' || prev === 'all') return prev;
        return inRelevant ? 'relevant' : 'all';
      });
      setExpandedEntryIds((prev) => ({ ...prev, [loreId]: true }));

      window.setTimeout(() => {
        const target = document.querySelector(`[data-testid="lore-entry-${loreId}"]`);
        if (target) {
          target.scrollIntoView({ behavior: 'smooth', block: 'center' });
        } else {
          document
            .getElementById('galactic-codex')
            ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      }, 90);
    },
    [catalog, state]
  );

  useEffect(() => {
    if (!focusedLoreId || focusSignal <= 0) return;
    const matched = catalog.lore?.find((entry) => entry.id === focusedLoreId);
    if (matched?.planetIds?.[0]) {
      setSelectedAtlasPlanetId(matched.planetIds[0]);
    }
    openAndScrollToLoreEntry(focusedLoreId);
  }, [focusedLoreId, focusSignal, catalog.lore, openAndScrollToLoreEntry]);

  const entries = useMemo<LoreEntry[]>(() => {
    const filtered = filterLoreEntries(catalog, { category, query, state });
    // If 'relevant' + search query produces empty or if relevant has few items, still respect user's selection
    return filtered;
  }, [catalog, category, query, state]);

  const toggleEntry = (id: string) => {
    setExpandedEntryIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleFocusPlanetOnAtlas = (planetId: string) => {
    setSelectedAtlasPlanetId(planetId);
    document
      .querySelector('[data-testid="lore-codex-atlas"]')
      ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <CollapsibleSection
      id="galactic-codex"
      testId="lore-codex-section"
      title="Galactic Codex & Lore"
      subtitle="Historical archives, faction doctrines, planetary dossiers, and Force philosophy tied to your journey"
      meta={`${entries.length}/${totalEntries} Entries`}
      metaAccentClass="text-[#4EA8DE]"
      icon={<BookOpen className="w-5 h-5 text-[#4EA8DE]" aria-hidden="true" />}
      open={isOpen}
      onToggle={handleToggle}
      borderClass="border-[#24364B]"
    >
      <div className="p-4 sm:p-5 space-y-4">
        {/* Interactive Travel History & Planetary Control Codex Atlas */}
        <LoreCodexPlanetMap
          state={state}
          catalog={catalog}
          selectedPlanetId={selectedAtlasPlanetId}
          onSelectPlanet={(pid) => setSelectedAtlasPlanetId(pid)}
          onOpenLoreEntry={openAndScrollToLoreEntry}
          onTravelPlanet={onTravelPlanet}
        />

        {/* Search & Category Filters */}
        <div className="space-y-2.5">
          <div className="relative">
            <Search
              className="w-4 h-4 text-[#7B8BA0] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search eras, worlds, factions, figures..."
              aria-label="Search Galactic Codex lore"
              className="w-full min-h-[42px] rounded-xl border border-[#253142] bg-[#0D131B] pl-9 pr-3 text-xs sm:text-sm text-[#E6EDF5] placeholder:text-[#64748B] focus:border-[#4EA8DE] focus:outline-none"
            />
          </div>

          <div
            className="flex flex-wrap items-center gap-1 rounded-lg bg-[#0D131B] p-1 border border-[#1E2937]"
            role="tablist"
            aria-label="Filter codex lore by topic"
          >
            {CATEGORY_LABELS.map((cat) => {
              const active = category === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setCategory(cat.id)}
                  className={`min-h-[36px] px-3 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-[#213247] text-white font-semibold'
                      : 'text-[#94A3B8] hover:text-white'
                  }`}
                >
                  {cat.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Codex Entries List */}
        {entries.length === 0 ? (
          <div className="rounded-xl border border-[#1E2937] bg-[#0D131B] p-4 text-xs text-[#94A3B8]">
            No lore records matched your current filter. Try switching to <strong>All Archives</strong> or clearing the search box.
          </div>
        ) : (
          <div className="divide-y divide-[#1E2937] rounded-xl border border-[#1E2937] bg-[#0D131B] overflow-hidden">
            {entries.map((entry) => {
              const expanded = Boolean(expandedEntryIds[entry.id]);
              const relevant = isLoreRelevantToCharacter(entry, state);
              const linkedRecords = (entry.planetIds ?? [])
                .map((pid) => atlasLookup.get(pid))
                .filter((r): r is NonNullable<typeof r> => Boolean(r));
              const primaryWorld = linkedRecords[0];
              return (
                <article key={entry.id} data-testid={`lore-entry-${entry.id}`}>
                  <button
                    type="button"
                    onClick={() => toggleEntry(entry.id)}
                    aria-expanded={expanded}
                    className="w-full min-h-[48px] px-4 py-3 text-left flex items-start justify-between gap-3 hover:bg-[#131B26] transition-colors"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                        <span className="text-sm font-semibold text-white">{entry.title}</span>
                        <span className="font-mono-tabular text-[11px] text-[#7B8BA0]">
                          {CATEGORY_SHORT_NAME[entry.category]}
                        </span>
                        {relevant && (
                          <span className="inline-flex items-center gap-1 font-mono-tabular text-[11px] text-[#E0A43E]">
                            <Sparkles className="w-3 h-3 shrink-0" aria-hidden="true" />
                            Active Context
                          </span>
                        )}
                      </div>
                      <div className="font-mono-tabular text-[11px] text-[#4EA8DE] flex flex-wrap items-center gap-x-2 gap-y-0.5">
                        <span>{entry.subtitle}</span>
                        {primaryWorld && (
                          <span className="text-[#94A3B8]">
                            · {primaryWorld.controlStatusLabel} ·{' '}
                            {primaryWorld.visited ? 'Visited' : 'Unvisited'}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-[#A5B4C6] leading-relaxed">{entry.summary}</p>
                    </div>
                    <span className="pt-1 text-[#7B8BA0] shrink-0" aria-hidden="true">
                      {expanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                    </span>
                  </button>

                  {expanded && (
                    <div className="px-4 pb-4 pt-2 space-y-2.5 border-t border-[#182230] bg-[#0A1017]">
                      <p className="text-xs sm:text-sm text-[#CBD5E1] leading-relaxed">
                        {entry.body}
                      </p>
                      {entry.keyFigures.length > 0 && (
                        <div className="font-mono-tabular text-[11px] text-[#8FA0B5]">
                          Key Figures &amp; Institutions:{' '}
                          <span className="text-[#E0A43E]">{entry.keyFigures.join(' · ')}</span>
                        </div>
                      )}
                      {linkedRecords.length > 0 && (
                        <div className="flex flex-wrap items-center gap-2 pt-1">
                          {linkedRecords.map((rec) => (
                            <button
                              key={rec.planet.id}
                              type="button"
                              data-testid={`lore-entry-map-btn-${rec.planet.id}`}
                              onClick={() => handleFocusPlanetOnAtlas(rec.planet.id)}
                              className="min-h-[36px] px-2.5 rounded-lg border border-[#24364B] bg-[#101824] text-xs font-medium text-[#9ED8FF] hover:border-[#E0A43E] hover:text-white inline-flex items-center gap-1.5"
                            >
                              <Compass className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                              <span>
                                View {rec.planet.name} [{rec.planet.gridCoord ?? 'L-9'}] on Atlas
                              </span>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </div>
    </CollapsibleSection>
  );
};
