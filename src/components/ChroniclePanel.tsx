import React, { useMemo, useState } from 'react';
import { BookOpen, Compass, ScrollText } from 'lucide-react';
import type { CharacterState, ChronicleEntry, GameCatalog } from '../engine/types';
import {
  formatGalacticYear,
  getCurrentPlanet,
  getEraById,
  getLoreForEra,
  getLoreForPlanet,
} from '../engine/engine';
import { CollapsibleSection } from './CollapsibleSection';
import { LoreCodexSection } from './LoreCodexSection';
import { VitalsSidebar } from './VitalsSidebar';

interface ChroniclePanelProps {
  state: CharacterState;
  catalog: GameCatalog;
  onAgeUp: () => void;
  focusCodexSignal?: number;
}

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

export const ChroniclePanel: React.FC<ChroniclePanelProps> = ({
  state,
  catalog,
  onAgeUp,
  focusCodexSignal = 0,
}) => {
  const [openLog, setOpenLog] = useState(true);
  const [openEraBriefing, setOpenEraBriefing] = useState(false);
  const [openCodex, setOpenCodex] = useState(false);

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
          showDesktopAgeButton={false}
        />
      </div>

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
        meta={`${state.chronicle.length} Entries`}
        icon={<ScrollText className="w-5 h-5 text-[#E0A43E]" aria-hidden="true" />}
        open={openLog}
        onToggle={() => setOpenLog((v) => !v)}
      >
        <div className="divide-y divide-[#1E2937]">
          {state.chronicle.map((entry) => (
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
          ))}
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
};
