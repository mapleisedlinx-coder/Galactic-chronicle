import React, { useMemo, useState } from 'react';
import { ArrowUpRight, Compass, ScrollText, Sparkles } from 'lucide-react';
import type { CharacterState, ChronicleEntry, GameCatalog } from '../engine/types';
import {
  formatGalacticYear,
  getCurrentPlanet,
  getEraById,
  getLoreForEra,
  getLoreForPlanet,
  getTurnAdvisorHint,
} from '../engine/engine';
import { CollapsibleSection } from './CollapsibleSection';
import { HoloNetNewsFeed } from './HoloNetNewsFeed';
import { LoreCodexSection } from './LoreCodexSection';
import { VitalsSidebar } from './VitalsSidebar';

interface ChroniclePanelProps {
  state: CharacterState;
  catalog: GameCatalog;
  onAgeUp: () => void;
  onMedbayTreat?: () => void;
  onSelectTab?: (tab: 'chronicle' | 'career' | 'activities' | 'factions' | 'life') => void;
  focusCodexSignal?: number;
}

type ChronicleFilter = 'all' | 'events' | 'career' | 'faction' | 'life' | 'warning';

const CHRONICLE_FILTERS: Array<{ id: ChronicleFilter; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'events', label: 'Events' },
  { id: 'career', label: 'Career' },
  { id: 'faction', label: 'Factions' },
  { id: 'life', label: 'Life' },
  { id: 'warning', label: 'Hazards' },
];

const ENTRY_ACCENT: Record<ChronicleEntry['type'], string> = {
  milestone: 'text-[#E0A43E]',
  career: 'text-[#4EA8DE]',
  event: 'text-[#C4B5FD]',
  faction: 'text-[#E07A3E]',
  life: 'text-[#94A3B8]',
  warning: 'text-[#D65A5A]',
  death: 'text-[#D65A5A]',
};

const ENTRY_KIND_LABEL: Record<ChronicleEntry['type'], string> = {
  milestone: 'Galactic Event',
  career: 'Career',
  event: 'Encounter',
  faction: 'Allegiance',
  life: 'Chronicle',
  warning: 'Hazard',
  death: 'Final Record',
};

const ADVISOR_TONE_STYLES = {
  red: 'border-[#A8383B] bg-[#241015] text-[#FFB4B4]',
  green: 'border-[#2B664E] bg-[#10241C] text-[#9BEBC5]',
  amber: 'border-[#E0A43E]/45 bg-[#1B1710] text-[#F4D18C]',
  blue: 'border-[#2A4C6E] bg-[#101D2B] text-[#A8D8FF]',
} as const;

export const ChroniclePanel: React.FC<ChroniclePanelProps> = React.memo(({
  state,
  catalog,
  onAgeUp,
  onMedbayTreat,
  onSelectTab,
  focusCodexSignal = 0,
}) => {
  const [openLog, setOpenLog] = useState(true);
  const [openEraBriefing, setOpenEraBriefing] = useState(false);
  const [openCodex, setOpenCodex] = useState(false);
  const [logFilter, setLogFilter] = useState<ChronicleFilter>('all');

  React.useEffect(() => {
    if (focusCodexSignal > 0) {
      setOpenCodex(true);
    }
  }, [focusCodexSignal]);

  const era = getEraById(catalog, state.eraId);
  const planet = getCurrentPlanet(state, catalog);
  const eraLore = useMemo(() => getLoreForEra(state.eraId, catalog), [state.eraId, catalog]);
  const planetLore = useMemo(
    () => (planet ? getLoreForPlanet(planet.id, catalog) : []),
    [planet, catalog]
  );
  const advisor = useMemo(() => getTurnAdvisorHint(state, catalog), [state, catalog]);

  const filteredEntries = useMemo(() => {
    if (logFilter === 'all') return state.chronicle;
    return state.chronicle.filter((entry) => {
      if (logFilter === 'events') return entry.type === 'event' || entry.type === 'milestone';
      if (logFilter === 'warning') return entry.type === 'warning' || entry.type === 'death';
      return entry.type === logFilter;
    });
  }, [state.chronicle, logFilter]);

  const allExpanded = openLog && openEraBriefing && openCodex;
  const setAll = (next: boolean) => {
    setOpenLog(next);
    setOpenEraBriefing(next);
    setOpenCodex(next);
  };

  return (
    <div className="space-y-4">
      {/* Mobile-only Vitals Summary directly at top of Chronicle tab */}
      <div className="lg:hidden">
        <VitalsSidebar
          state={state}
          catalog={catalog}
          onAgeUp={onAgeUp}
          onMedbayTreat={onMedbayTreat}
          showDesktopAgeButton={false}
        />
      </div>

      {/* Turn Advisor Tactical Recommendation */}
      {advisor && (
        <div
          data-testid="turn-advisor-banner"
          className={`rounded-xl border px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 ${ADVISOR_TONE_STYLES[advisor.tone]}`}
        >
          <div className="min-w-0 space-y-0.5">
            <div className="inline-flex items-center gap-1.5 text-xs font-bold">
              <Sparkles className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Advisor: {advisor.title}</span>
            </div>
            <p className="text-xs opacity-90 leading-snug">{advisor.detail}</p>
          </div>
          {onSelectTab && advisor.targetTab && (
            <button
              type="button"
              onClick={() => onSelectTab(advisor.targetTab!)}
              className="min-h-[36px] inline-flex items-center justify-center gap-1 rounded-lg border border-current/30 bg-black/25 px-3 text-xs font-semibold hover:bg-black/40 whitespace-nowrap shrink-0"
            >
              <span>Open {advisor.targetTab[0].toUpperCase() + advisor.targetTab.slice(1)}</span>
              <ArrowUpRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            </button>
          )}
        </div>
      )}

      {/* Procedural HoloNet News Feed Synthesizing Recent High-Tier Impacts & Milestones */}
      <HoloNetNewsFeed state={state} catalog={catalog} />

      {/* Category Controls Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-1">
        <span className="font-mono-tabular text-xs text-[#94A3B8]">
          {era?.name ?? state.eraId} · {formatGalacticYear(state.currentYear)} · {state.actionsRemaining}/{state.maxActionsPerYear} actions left
        </span>
        <button
          type="button"
          onClick={() => setAll(!allExpanded)}
          className="min-h-[36px] rounded-lg border border-[#253142] bg-[#111720] px-3 text-xs font-semibold text-[#CBD5E1] hover:border-[#E0A43E] hover:text-white whitespace-nowrap"
        >
          {allExpanded ? 'Collapse All' : 'Expand All Categories'}
        </button>
      </div>

      {/* 1. Life Chronicle Log Feed */}
      <CollapsibleSection
        id="chronicle-log"
        testId="chronicle-log-section"
        title="Life Chronicle"
        subtitle={`${era?.name ?? state.eraId} · ${formatGalacticYear(state.currentYear)}`}
        meta={`${filteredEntries.length}/${state.chronicle.length} Entries`}
        icon={<ScrollText className="w-5 h-5 text-[#E0A43E]" aria-hidden="true" />}
        open={openLog}
        onToggle={() => setOpenLog((v) => !v)}
      >
        <div className="px-4 sm:px-5 py-2.5 border-b border-[#1E2937] bg-[#0D131B] flex flex-wrap gap-1.5">
          {CHRONICLE_FILTERS.map((f) => {
            const active = logFilter === f.id;
            return (
              <button
                key={f.id}
                type="button"
                onClick={() => setLogFilter(f.id)}
                data-testid={`chronicle-filter-${f.id}`}
                className={`min-h-[32px] rounded-md px-2.5 text-[11px] font-semibold transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-[#E0A43E] text-[#0B0F14]'
                    : 'border border-[#253142] bg-[#111720] text-[#94A3B8] hover:text-white'
                }`}
              >
                {f.label}
              </button>
            );
          })}
        </div>
        <div className="divide-y divide-[#1E2937]">
          {filteredEntries.length === 0 ? (
            <p className="px-4 sm:px-5 py-6 text-xs text-[#7B8BA0]">
              No entries recorded under this filter yet.
            </p>
          ) : (
            filteredEntries.map((entry) => (
              <article key={entry.id} className="px-4 sm:px-5 py-3.5 space-y-1">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h4 className="text-sm font-semibold text-[#F1F5F9]">{entry.title}</h4>
                  <span className="font-mono-tabular text-[11px] text-[#7B8BA0] whitespace-nowrap">
                    {formatGalacticYear(entry.year)} · Age {entry.age} ·{' '}
                    <span className={ENTRY_ACCENT[entry.type]}>{ENTRY_KIND_LABEL[entry.type]}</span>
                  </span>
                </div>
                <p className="text-sm text-[#B2C0D0] leading-relaxed">{entry.body}</p>
              </article>
            ))
          )}
        </div>
      </CollapsibleSection>

      {/* 2. Era & Planetary Context Briefing */}
      <CollapsibleSection
        id="era-world-briefing"
        testId="era-briefing-section"
        title="Era & Sector Lore Briefing"
        subtitle={`${era?.name ?? state.eraId} · Stationed on ${planet?.name ?? state.homeworld}`}
        meta={era?.currencyName ?? 'Holocron'}
        metaAccentClass="text-[#4EBA87]"
        icon={<Compass className="w-5 h-5 text-[#4EBA87]" aria-hidden="true" />}
        open={openEraBriefing}
        onToggle={() => setOpenEraBriefing((v) => !v)}
      >
        <div className="p-4 sm:p-5 space-y-4">
          {era && (
            <div className="space-y-1.5">
              <div className="text-xs font-semibold text-[#E0A43E]">
                {era.name} ({formatGalacticYear(era.startYear)} – {formatGalacticYear(era.endYear)})
              </div>
              <p className="text-xs sm:text-sm text-[#CBD5E1] leading-relaxed">{era.summary}</p>
              {eraLore[0] && (
                <p className="text-xs text-[#9FB0C3] leading-relaxed pt-1">{eraLore[0].body}</p>
              )}
            </div>
          )}

          {planet && (
            <div className="border-t border-[#1E2937] pt-3.5 space-y-1.5">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <span className="text-xs font-semibold text-[#4EA8DE]">
                  Current World: {planet.name} ({planet.region})
                </span>
                <span className="font-mono-tabular text-[11px] text-[#7B8BA0]">
                  Living {planet.cost_of_living.toLocaleString()} cr/yr · Crime {planet.crime_rate}%
                </span>
              </div>
              <p className="text-xs sm:text-sm text-[#CBD5E1] leading-relaxed">{planet.description}</p>
              {planetLore[0] && (
                <p className="text-xs text-[#9FB0C3] leading-relaxed pt-1">{planetLore[0].body}</p>
              )}
            </div>
          )}
        </div>
      </CollapsibleSection>

      {/* 3. Full Galactic Codex Lore Archive */}
      <LoreCodexSection
        state={state}
        catalog={catalog}
        open={openCodex}
        onToggle={() => setOpenCodex((v) => !v)}
      />
    </div>
  );
});

